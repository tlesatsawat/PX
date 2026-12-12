<?php
/**
 * Pixel Legends Online - Phase 4: Users, Characters & Inventory Management API
 */

declare(strict_types=1);

require_once __DIR__ . '/auth.php';

/**
 * Resolve column mapping for users and characters tables across schema variants.
 *
 * @return array<string, string|null>
 */
function usersGetSchemaMap(PDO $pdo): array
{
    $userCols = adminGetColumns($pdo, 'users');
    $charCols = adminGetColumns($pdo, 'characters');
    $itemCols = adminGetColumns($pdo, 'items');
    $invTable = adminTableExists($pdo, 'character_items') ? 'character_items' : 'player_inventory';
    $invCols = adminGetColumns($pdo, $invTable);

    return [
        'user_banned_col' => adminPickColumn($userCols, ['is_banned', 'banned']),
        'user_status_col' => adminPickColumn($userCols, ['status']),
        'user_reason_col' => adminPickColumn($userCols, ['ban_reason']),
        'user_banned_at_col' => adminPickColumn($userCols, ['banned_at']),
        'char_name_col' => adminPickColumn($charCols, ['name', 'char_name', 'character_name'], 'name'),
        'char_class_col' => adminPickColumn($charCols, ['class_type', 'class', 'job', 'char_class'], 'class_type'),
        'char_max_hp_col' => adminPickColumn($charCols, ['max_hp', 'hp'], 'hp'),
        'char_coins_col' => adminPickColumn($charCols, ['gold', 'coins'], 'gold'),
        'char_gems_col' => adminPickColumn($charCols, ['gems', 'diamonds'], 'gems'),
        'char_inv_json_col' => adminPickColumn($charCols, ['inventory_json']),
        'char_updated_col' => adminPickColumn($charCols, ['updated_at']),
        'item_type_col' => adminPickColumn($itemCols, ['type', 'category'], 'category'),
        'item_atk_col' => adminPickColumn($itemCols, ['atk_bonus', 'base_atk'], 'base_atk'),
        'item_def_col' => adminPickColumn($itemCols, ['def_bonus', 'base_def'], 'base_def'),
        'item_hp_col' => adminPickColumn($itemCols, ['hp_bonus', 'base_hp'], 'base_hp'),
        'item_agi_col' => adminPickColumn($itemCols, ['agi_bonus', 'base_agi'], 'base_agi'),
        'item_luk_col' => adminPickColumn($itemCols, ['luk_bonus', 'base_luk'], 'base_luk'),
        'item_stack_col' => adminPickColumn($itemCols, ['max_stack']),
        'item_sprite_col' => adminPickColumn($itemCols, ['sprite_data', 'pixel_sprite', 'icon_data', 'image_url', 'icon']),
        'inv_table' => $invTable,
        'inv_char_col' => adminPickColumn($invCols, ['character_id', 'char_id'], 'character_id'),
        'inv_item_col' => adminPickColumn($invCols, ['item_id'], 'item_id'),
        'inv_qty_col' => adminPickColumn($invCols, ['quantity', 'qty', 'amount'], 'quantity'),
        'inv_enh_col' => adminPickColumn($invCols, ['enhance_level', 'upgrade_level']),
        'inv_eq_col' => adminPickColumn($invCols, ['is_equipped', 'equipped']),
    ];
}

/**
 * Count active arena / duel rooms across known room table variants.
 */
function usersCountActiveRooms(PDO $pdo): int
{
    $roomTables = ['duel_rooms', 'arena_rooms', 'battle_rooms', 'pvp_rooms', 'rooms'];
    foreach ($roomTables as $table) {
        if (!adminTableExists($pdo, $table)) {
            continue;
        }
        $cols = adminGetColumns($pdo, $table);
        if (in_array('status', $cols, true)) {
            $stmt = $pdo->query(
                "SELECT COUNT(*) FROM `{$table}` WHERE status IN ('waiting', 'active', 'playing', 'in_progress', 'matched', 'ready')"
            );
            return (int) $stmt->fetchColumn();
        }
        return (int) $pdo->query("SELECT COUNT(*) FROM `{$table}`")->fetchColumn();
    }
    return 0;
}

/**
 * Rebuild and persist character inventory_json from player_inventory + items.
 *
 * @return array<int, array<string, mixed>>
 */
function usersSyncInventoryJson(PDO $pdo, int $characterId, array $map): array
{
    $invTable = $map['inv_table'] ?? 'character_items';
    $invCharCol = $map['inv_char_col'] ?? 'character_id';
    $invItemCol = $map['inv_item_col'] ?? 'item_id';
    $invQtyCol = $map['inv_qty_col'] ?? 'quantity';
    $invEnhCol = $map['inv_enh_col'];
    $invEqCol = $map['inv_eq_col'];
    $spriteCol = $map['item_sprite_col'];

    $typeCol = $map['item_type_col'] ?? 'category';
    $atkCol = $map['item_atk_col'] ?? 'base_atk';
    $defCol = $map['item_def_col'] ?? 'base_def';
    $hpCol = $map['item_hp_col'] ?? 'base_hp';
    $agiCol = $map['item_agi_col'] ?? 'base_agi';
    $lukCol = $map['item_luk_col'] ?? 'base_luk';

    $enhSelect = $invEnhCol ? "pi.`{$invEnhCol}` AS enhance_level" : '0 AS enhance_level';
    $eqSelect = $invEqCol ? "pi.`{$invEqCol}` AS is_equipped" : '0 AS is_equipped';
    $spriteSelect = $spriteCol ? "i.`{$spriteCol}` AS sprite_data" : 'NULL AS sprite_data';

    $sql = "SELECT pi.id AS inv_id, pi.`{$invItemCol}` AS item_id, pi.`{$invQtyCol}` AS quantity,
                   {$enhSelect}, {$eqSelect},
                   i.name, i.`{$typeCol}` AS type, i.rarity, i.`{$atkCol}` AS atk_bonus, i.`{$defCol}` AS def_bonus, i.`{$hpCol}` AS hp_bonus,
                   i.`{$agiCol}` AS agi_bonus, i.`{$lukCol}` AS luk_bonus, {$spriteSelect}
            FROM `{$invTable}` pi
            LEFT JOIN items i ON i.id = pi.`{$invItemCol}`
            WHERE pi.`{$invCharCol}` = ?
            ORDER BY pi.id DESC";

    $stmt = $pdo->prepare($sql);
    $stmt->execute([$characterId]);
    $rows = $stmt->fetchAll();

    $normalized = [];
    foreach ($rows as $row) {
        $normalized[] = [
            'inv_id' => (int) $row['inv_id'],
            'item_id' => (int) $row['item_id'],
            'name' => (string) ($row['name'] ?? ('Item #' . $row['item_id'])),
            'type' => (string) ($row['type'] ?? 'material'),
            'rarity' => (string) ($row['rarity'] ?? 'common'),
            'quantity' => (int) $row['quantity'],
            'enhance_level' => (int) $row['enhance_level'],
            'is_equipped' => (bool) ((int) $row['is_equipped']),
            'atk_bonus' => (int) ($row['atk_bonus'] ?? 0),
            'def_bonus' => (int) ($row['def_bonus'] ?? 0),
            'hp_bonus' => (int) ($row['hp_bonus'] ?? 0),
            'agi_bonus' => (int) ($row['agi_bonus'] ?? 0),
            'luk_bonus' => (int) ($row['luk_bonus'] ?? 0),
            'sprite_data' => $row['sprite_data'] ?? null,
        ];
    }

    if ($map['char_inv_json_col']) {
        $jsonCol = $map['char_inv_json_col'];
        $upd = $pdo->prepare("UPDATE characters SET `{$jsonCol}` = ? WHERE id = ?");
        $upd->execute([json_encode($normalized, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $characterId]);
    }

    return $normalized;
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$action = (string) ($_GET['action'] ?? $_POST['action'] ?? 'list');
$isMutating = $method === 'POST';

$admin = adminRequireAuth(['super_admin', 'admin', 'gm', 'moderator'], $isMutating);
$pdo = adminGetPdo();

try {
    $map = usersGetSchemaMap($pdo);
    if ($action === 'dashboard' && $method === 'GET') {
        $totalUsers = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();

        $bannedUsers = 0;
        if ($map['user_banned_col']) {
            $col = $map['user_banned_col'];
            $bannedUsers = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE `{$col}` = 1")->fetchColumn();
        } elseif ($map['user_status_col']) {
            $col = $map['user_status_col'];
            $bannedUsers = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE `{$col}` = 'banned'")->fetchColumn();
        }

        $totalCharacters = (int) $pdo->query('SELECT COUNT(*) FROM characters')->fetchColumn();
        $activeRooms = usersCountActiveRooms($pdo);
        $totalItems = (int) $pdo->query('SELECT COUNT(*) FROM items')->fetchColumn();

        $coinsCol = $map['char_coins_col'] ?? 'coins';
        $gemsCol = $map['char_gems_col'] ?? 'gems';
        $totals = $pdo->query(
            "SELECT COALESCE(SUM(`{$coinsCol}`), 0) AS total_coins, COALESCE(SUM(`{$gemsCol}`), 0) AS total_gems FROM characters"
        )->fetch();

        $charNameCol = $map['char_name_col'] ?? 'name';
        $charClassCol = $map['char_class_col'] ?? 'class';
        $topStmt = $pdo->query(
            "SELECT c.id, c.`{$charNameCol}` AS char_name, c.`{$charClassCol}` AS char_class,
                    c.level, c.`{$coinsCol}` AS coins, c.`{$gemsCol}` AS gems, u.username
             FROM characters c
             LEFT JOIN users u ON u.id = c.user_id
             ORDER BY c.level DESC, c.`{$coinsCol}` DESC
             LIMIT 5"
        );
        $topCharacters = $topStmt->fetchAll();

        $recentLogs = $pdo->query(
            'SELECT id, admin_username, action, target_type, target_id, details, created_at
             FROM admin_logs ORDER BY id DESC LIMIT 8'
        )->fetchAll();

        adminJsonResponse([
            'success' => true,
            'stats' => [
                'total_users' => $totalUsers,
                'banned_users' => $bannedUsers,
                'total_characters' => $totalCharacters,
                'active_rooms' => $activeRooms,
                'total_items' => $totalItems,
                'total_coins' => (int) ($totals['total_coins'] ?? 0),
                'total_gems' => (int) ($totals['total_gems'] ?? 0),
            ],
            'top_characters' => $topCharacters,
            'recent_logs' => $recentLogs,
        ]);
    }

    if ($action === 'list' && $method === 'GET') {
        $q = trim((string) ($_GET['q'] ?? ''));
        $statusFilter = (string) ($_GET['status'] ?? 'all');
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $limit = min(100, max(5, (int) ($_GET['limit'] ?? 25)));
        $offset = ($page - 1) * $limit;

        $charNameCol = $map['char_name_col'] ?? 'name';
        $charClassCol = $map['char_class_col'] ?? 'class_type';
        $maxHpCol = $map['char_max_hp_col'] ?? 'hp';
        $coinsCol = $map['char_coins_col'] ?? 'gold';
        $gemsCol = $map['char_gems_col'] ?? 'gems';
        $bannedCol = $map['user_banned_col'];
        $statusCol = $map['user_status_col'];
        $reasonCol = $map['user_reason_col'];
        $bannedAtCol = $map['user_banned_at_col'];

        $bannedExpr = $bannedCol
            ? "COALESCE(u.`{$bannedCol}`, 0)"
            : ($statusCol ? "CASE WHEN u.`{$statusCol}` = 'banned' THEN 1 ELSE 0 END" : '0');
        $reasonExpr = $reasonCol ? "u.`{$reasonCol}`" : 'NULL';
        $bannedAtExpr = $bannedAtCol ? "u.`{$bannedAtCol}`" : 'NULL';

        $where = [];
        $params = [];

        if ($q !== '') {
            $where[] = "(u.username LIKE ? OR COALESCE(u.email, '') LIKE ? OR COALESCE(c.`{$charNameCol}`, '') LIKE ?)";
            $like = '%' . $q . '%';
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
        }

        if ($statusFilter === 'banned') {
            if ($bannedCol) {
                $where[] = "COALESCE(u.`{$bannedCol}`, 0) = 1";
            } elseif ($statusCol) {
                $where[] = "u.`{$statusCol}` = 'banned'";
            }
        } elseif ($statusFilter === 'active') {
            if ($bannedCol) {
                $where[] = "COALESCE(u.`{$bannedCol}`, 0) = 0";
            } elseif ($statusCol) {
                $where[] = "COALESCE(u.`{$statusCol}`, 'active') <> 'banned'";
            }
        }

        $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

        $countSql = "SELECT COUNT(*)
                     FROM users u
                     LEFT JOIN characters c ON c.user_id = u.id
                     {$whereSql}";
        $countStmt = $pdo->prepare($countSql);
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT u.id AS user_id, u.username, u.email,
                       {$bannedExpr} AS is_banned,
                       {$reasonExpr} AS ban_reason,
                       {$bannedAtExpr} AS banned_at,
                       u.created_at AS user_created_at,
                       c.id AS character_id,
                       c.`{$charNameCol}` AS char_name,
                       c.`{$charClassCol}` AS char_class,
                       COALESCE(c.level, 1) AS level,
                       COALESCE(c.exp, 0) AS exp,
                       COALESCE(c.hp, 100) AS hp,
                       COALESCE(c.`{$maxHpCol}`, 100) AS max_hp,
                       COALESCE(c.atk, 10) AS atk,
                       COALESCE(c.def, 10) AS def,
                       COALESCE(c.agi, 10) AS agi,
                       COALESCE(c.luk, 5) AS luk,
                       COALESCE(c.`{$coinsCol}`, 0) AS coins,
                       COALESCE(c.`{$gemsCol}`, 0) AS gems
                FROM users u
                LEFT JOIN characters c ON c.user_id = u.id
                {$whereSql}
                ORDER BY u.id DESC
                LIMIT {$limit} OFFSET {$offset}";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();
        foreach ($rows as &$r) {
            $lvl = max(1, (int) ($r['level'] ?? 1));
            $r['exp'] = max(0, (int) ($r['exp'] ?? 0));
            $r['exp_next'] = function_exists('expRequiredForLevel') ? expRequiredForLevel($lvl) : ($lvl * 100);
        }
        unset($r);

        adminJsonResponse([
            'success' => true,
            'users' => $rows,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $limit)),
            ],
        ]);
    }

    if ($action === 'detail' && $method === 'GET') {
        $characterId = (int) ($_GET['character_id'] ?? 0);
        $userId = (int) ($_GET['user_id'] ?? 0);

        if ($characterId <= 0 && $userId <= 0) {
            adminJsonResponse(['success' => false, 'error' => 'กรุณาระบุ user_id หรือ character_id'], 400);
        }

        $charNameCol = $map['char_name_col'] ?? 'name';
        $maxHpCol = $map['char_max_hp_col'] ?? 'hp';
        $coinsCol = $map['char_coins_col'] ?? 'gold';
        $gemsCol = $map['char_gems_col'] ?? 'gems';
        $bannedCol = $map['user_banned_col'];
        $reasonCol = $map['user_reason_col'];

        $bannedExpr = $bannedCol ? "COALESCE(u.`{$bannedCol}`, 0)" : '0';
        $reasonExpr = $reasonCol ? "u.`{$reasonCol}`" : 'NULL';

        $whereField = $characterId > 0 ? 'c.id = ?' : 'u.id = ?';
        $whereVal = $characterId > 0 ? $characterId : $userId;

        $stmt = $pdo->prepare(
            "SELECT u.id AS user_id, u.username, u.email, {$bannedExpr} AS is_banned, {$reasonExpr} AS ban_reason,
                    c.id AS character_id, c.`{$charNameCol}` AS char_name, c.level, COALESCE(c.exp, 0) AS exp, c.hp, c.`{$maxHpCol}` AS max_hp,
                    c.atk, c.def, c.agi, c.luk, c.`{$coinsCol}` AS coins, c.`{$gemsCol}` AS gems
             FROM users u
             LEFT JOIN characters c ON c.user_id = u.id
             WHERE {$whereField}
             LIMIT 1"
        );
        $stmt->execute([$whereVal]);
        $record = $stmt->fetch();

        if (!$record) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบข้อมูลผู้เล่นหรือตัวละคร'], 404);
        }

        $inventory = [];
        if (!empty($record['character_id'])) {
            $inventory = usersSyncInventoryJson($pdo, (int) $record['character_id'], $map);
        }

        adminJsonResponse([
            'success' => true,
            'detail' => $record,
            'inventory' => $inventory,
        ]);
    }

    if ($action === 'ban' && $method === 'POST') {
        $input = adminReadInput();
        $userId = (int) ($input['user_id'] ?? 0);
        $reason = trim((string) ($input['reason'] ?? 'ละเมิดกฎของเซิร์ฟเวอร์'));

        if ($userId <= 0) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบ user_id ที่ต้องการแบน'], 400);
        }

        $uStmt = $pdo->prepare('SELECT id, username FROM users WHERE id = ? LIMIT 1');
        $uStmt->execute([$userId]);
        $targetUser = $uStmt->fetch();
        if (!$targetUser) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบบัญชีผู้เล่นในระบบ'], 404);
        }

        $sets = [];
        $params = [];
        if ($map['user_banned_col']) {
            $sets[] = "`{$map['user_banned_col']}` = 1";
        }
        if ($map['user_status_col']) {
            $sets[] = "`{$map['user_status_col']}` = 'banned'";
        }
        if ($map['user_reason_col']) {
            $sets[] = "`{$map['user_reason_col']}` = ?";
            $params[] = $reason;
        }
        if ($map['user_banned_at_col']) {
            $sets[] = "`{$map['user_banned_at_col']}` = CURRENT_TIMESTAMP";
        }

        if ($sets) {
            $params[] = $userId;
            $pdo->prepare('UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($params);
        }

        adminLogAction($pdo, $admin['id'], $admin['username'], 'ban_user', 'user', (string) $userId, [
            'username' => $targetUser['username'],
            'reason' => $reason,
        ]);

        adminJsonResponse([
            'success' => true,
            'message' => 'แบนผู้เล่น ' . $targetUser['username'] . ' เรียบร้อยแล้ว',
        ]);
    }

    if ($action === 'unban' && $method === 'POST') {
        $input = adminReadInput();
        $userId = (int) ($input['user_id'] ?? 0);

        if ($userId <= 0) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบ user_id ที่ต้องการปลดแบน'], 400);
        }

        $uStmt = $pdo->prepare('SELECT id, username FROM users WHERE id = ? LIMIT 1');
        $uStmt->execute([$userId]);
        $targetUser = $uStmt->fetch();
        if (!$targetUser) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบบัญชีผู้เล่นในระบบ'], 404);
        }

        $sets = [];
        if ($map['user_banned_col']) {
            $sets[] = "`{$map['user_banned_col']}` = 0";
        }
        if ($map['user_status_col']) {
            $sets[] = "`{$map['user_status_col']}` = 'active'";
        }
        if ($map['user_reason_col']) {
            $sets[] = "`{$map['user_reason_col']}` = NULL";
        }
        if ($map['user_banned_at_col']) {
            $sets[] = "`{$map['user_banned_at_col']}` = NULL";
        }

        if ($sets) {
            $pdo->prepare('UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute([$userId]);
        }

        adminLogAction($pdo, $admin['id'], $admin['username'], 'unban_user', 'user', (string) $userId, [
            'username' => $targetUser['username'],
        ]);

        adminJsonResponse([
            'success' => true,
            'message' => 'ปลดแบนผู้เล่น ' . $targetUser['username'] . ' เรียบร้อยแล้ว',
        ]);
    }

    if ($action === 'update_character' && $method === 'POST') {
        if (!in_array($admin['role'], ['super_admin', 'admin', 'gm'], true)) {
            adminJsonResponse(['success' => false, 'error' => 'สิทธิ์ของคุณไม่สามารถแก้ไขสเตตัสตัวละครได้'], 403);
        }

        $input = adminReadInput();
        $characterId = (int) ($input['character_id'] ?? 0);
        if ($characterId <= 0) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบ character_id'], 400);
        }

        $coinsCol = $map['char_coins_col'] ?? 'gold';
        $gemsCol = $map['char_gems_col'] ?? 'gems';
        $charNameCol = $map['char_name_col'] ?? 'name';
        $maxHpCol = $map['char_max_hp_col'] ?? 'hp';
        $hasMaxHpCol = ($maxHpCol === 'max_hp');

        $charCols = adminGetColumns($pdo, 'characters');
        $hasStatPtsCol = in_array('stat_points', $charCols, true);
        $statPtsExpr = $hasStatPtsCol ? ', COALESCE(stat_points, 0) AS stat_points' : '';

        $beforeStmt = $pdo->prepare(
            "SELECT id, `{$charNameCol}` AS char_name, level, COALESCE(exp, 0) AS exp, hp, `{$maxHpCol}` AS max_hp, atk, def, agi, luk,
                    `{$coinsCol}` AS coins, `{$gemsCol}` AS gems {$statPtsExpr}
             FROM characters WHERE id = ? LIMIT 1"
        );
        $beforeStmt->execute([$characterId]);
        $before = $beforeStmt->fetch();
        if (!$before) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบตัวละครที่ต้องการแก้ไข'], 404);
        }

        $beforeLevel = max(1, (int) $before['level']);
        $beforeExp = max(0, (int) ($before['exp'] ?? 0));
        $targetLevel = max(1, min(999, (int) ($input['level'] ?? $beforeLevel)));
        $addExp = max(0, (int) ($input['add_exp'] ?? 0));
        $expProvided = array_key_exists('exp', $input) && $input['exp'] !== '' && $input['exp'] !== null;
        $rawInputExp = $expProvided ? max(0, (int) $input['exp']) : $beforeExp;

        $expGrantedForLevel = 0;
        $curLevel = $beforeLevel;
        $curExp = $beforeExp;
        $levelsGained = 0;

        if ($targetLevel > $beforeLevel) {
            // Convert target level increase into real cumulative EXP progression
            $expGrantedForLevel = function_exists('expCumulativeToReachLevel')
                ? expCumulativeToReachLevel($beforeLevel, $beforeExp, $targetLevel)
                : 0;
            $curExp = $beforeExp + $expGrantedForLevel + $addExp;
            while ($curLevel < 999) {
                $need = function_exists('expRequiredForLevel') ? expRequiredForLevel($curLevel) : ($curLevel * 100);
                if ($curExp < $need) {
                    break;
                }
                $curExp -= $need;
                $curLevel++;
                $levelsGained++;
            }
        } elseif ($targetLevel < $beforeLevel) {
            $curLevel = $targetLevel;
            $curExp = ($rawInputExp !== $beforeExp ? $rawInputExp : 0) + $addExp;
            while ($curLevel < 999) {
                $need = function_exists('expRequiredForLevel') ? expRequiredForLevel($curLevel) : ($curLevel * 100);
                if ($curExp < $need) {
                    break;
                }
                $curExp -= $need;
                $curLevel++;
                $levelsGained++;
            }
        } else {
            // Same target level: allow setting EXP directly or adding EXP, rolling over into level ups cleanly!
            $curLevel = $beforeLevel;
            $curExp = $rawInputExp + $addExp;
            while ($curLevel < 999) {
                $need = function_exists('expRequiredForLevel') ? expRequiredForLevel($curLevel) : ($curLevel * 100);
                if ($curExp < $need) {
                    break;
                }
                $curExp -= $need;
                $curLevel++;
                $levelsGained++;
            }
        }
        if ($curLevel >= 999) {
            $curLevel = 999;
            $curExp = 0;
        }
        $level = $curLevel;
        $exp = $curExp;

        // If levels were gained via EXP progression, award standard stat growth unless Admin explicitly edited those stats
        $reqMaxHp = max(1, (int) ($input['max_hp'] ?? $before['max_hp']));
        $reqHp = $hasMaxHpCol ? max(0, min($reqMaxHp, (int) ($input['hp'] ?? $reqMaxHp))) : max(1, (int) ($input['hp'] ?? $reqMaxHp));
        $reqAtk = max(0, (int) ($input['atk'] ?? $before['atk']));
        $reqDef = max(0, (int) ($input['def'] ?? $before['def']));
        $reqAgi = max(0, (int) ($input['agi'] ?? $before['agi']));
        $reqLuk = max(0, (int) ($input['luk'] ?? $before['luk']));

        $autoHp = $levelsGained * 80;
        $autoStat = $levelsGained * 5;
        $maxHp = ($levelsGained > 0 && $reqMaxHp === (int) $before['max_hp']) ? ($reqMaxHp + $autoHp) : $reqMaxHp;
        $hp = ($levelsGained > 0 && $reqHp === (int) $before['hp']) ? ($reqHp + $autoHp) : $reqHp;
        $atk = ($levelsGained > 0 && $reqAtk === (int) $before['atk']) ? ($reqAtk + $autoStat) : $reqAtk;
        $def = ($levelsGained > 0 && $reqDef === (int) $before['def']) ? ($reqDef + $autoStat) : $reqDef;
        $agi = ($levelsGained > 0 && $reqAgi === (int) $before['agi']) ? ($reqAgi + $autoStat) : $reqAgi;
        $luk = ($levelsGained > 0 && $reqLuk === (int) $before['luk']) ? ($reqLuk + $autoStat) : $reqLuk;
        $statPoints = $hasStatPtsCol ? max(0, (int) ($before['stat_points'] ?? 0) + ($levelsGained * 5)) : 0;

        $coins = max(0, (int) ($input['coins'] ?? $before['coins']));
        $gems = max(0, (int) ($input['gems'] ?? $before['gems']));

        $updatedClause = $map['char_updated_col'] ? ", `{$map['char_updated_col']}` = CURRENT_TIMESTAMP" : '';
        $statPtsSet = $hasStatPtsCol ? ', stat_points = ?' : '';
        if ($hasMaxHpCol) {
            $updSql = "UPDATE characters
                       SET level = ?, exp = ?, hp = ?, max_hp = ?, atk = ?, def = ?, agi = ?, luk = ?,
                           `{$coinsCol}` = ?, `{$gemsCol}` = ? {$statPtsSet} {$updatedClause}
                       WHERE id = ?";
            $execArgs = [$level, $exp, $hp, $maxHp, $atk, $def, $agi, $luk, $coins, $gems];
            if ($hasStatPtsCol) $execArgs[] = $statPoints;
            $execArgs[] = $characterId;
            $pdo->prepare($updSql)->execute($execArgs);
        } else {
            $updSql = "UPDATE characters
                       SET level = ?, exp = ?, hp = ?, atk = ?, def = ?, agi = ?, luk = ?,
                           `{$coinsCol}` = ?, `{$gemsCol}` = ? {$statPtsSet} {$updatedClause}
                       WHERE id = ?";
            $execArgs = [$level, $exp, $hp, $atk, $def, $agi, $luk, $coins, $gems];
            if ($hasStatPtsCol) $execArgs[] = $statPoints;
            $execArgs[] = $characterId;
            $pdo->prepare($updSql)->execute($execArgs);
        }

        $totalExpGiven = $expGrantedForLevel + $addExp;
        adminLogAction($pdo, $admin['id'], $admin['username'], 'update_character', 'character', (string) $characterId, [
            'char_name' => $before['char_name'],
            'before' => [
                'level' => $beforeLevel,
                'exp' => $beforeExp,
                'hp' => (int) $before['hp'],
                'max_hp' => (int) $before['max_hp'],
                'atk' => (int) $before['atk'],
                'def' => (int) $before['def'],
                'agi' => (int) $before['agi'],
                'luk' => (int) $before['luk'],
                'coins' => (int) $before['coins'],
                'gems' => (int) $before['gems'],
            ],
            'after' => compact('level', 'exp', 'hp', 'maxHp', 'atk', 'def', 'agi', 'luk', 'coins', 'gems'),
            'exp_added_total' => $totalExpGiven,
        ]);

        $msg = 'อัปเดตข้อมูลตัวละคร ' . $before['char_name'] . ' สำเร็จ';
        if ($levelsGained > 0 || $totalExpGiven > 0) {
            $msg .= " (Lv.{$beforeLevel} → Lv.{$level}" . ($totalExpGiven > 0 ? ', เติม +' . number_format($totalExpGiven) . ' EXP' : '') . ", EXP คงเหลือ {$exp})";
        }
        adminJsonResponse([
            'success' => true,
            'message' => $msg,
            'level' => $level,
            'exp' => $exp,
        ]);
    }

    if ($action === 'give_item' && $method === 'POST') {
        if (!in_array($admin['role'], ['super_admin', 'admin', 'gm'], true)) {
            adminJsonResponse(['success' => false, 'error' => 'สิทธิ์ของคุณไม่สามารถเสกไอเทมได้'], 403);
        }

        $input = adminReadInput();
        $characterId = (int) ($input['character_id'] ?? 0);
        $itemId = (int) ($input['item_id'] ?? 0);
        $quantity = max(1, min(9999, (int) ($input['quantity'] ?? 1)));
        $enhanceLevel = max(0, min(15, (int) ($input['enhance_level'] ?? 0)));

        if ($characterId <= 0 || $itemId <= 0) {
            adminJsonResponse(['success' => false, 'error' => 'กรุณาเลือกตัวละครและไอเทมให้ถูกต้อง'], 400);
        }

        $charNameCol = $map['char_name_col'] ?? 'name';
        $cStmt = $pdo->prepare("SELECT id, `{$charNameCol}` AS char_name FROM characters WHERE id = ? LIMIT 1");
        $cStmt->execute([$characterId]);
        $char = $cStmt->fetch();
        if (!$char) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบตัวละครเป้าหมาย'], 404);
        }

        $stackCol = $map['item_stack_col'];
        $stackSelect = $stackCol ? "i.`{$stackCol}` AS max_stack" : '99 AS max_stack';
        $iStmt = $pdo->prepare("SELECT id, name, {$stackSelect} FROM items i WHERE id = ? LIMIT 1");
        $iStmt->execute([$itemId]);
        $item = $iStmt->fetch();
        if (!$item) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบไอเทมที่เลือกในคลังไอเทม'], 404);
        }

        $invTable = $map['inv_table'] ?? 'character_items';
        $invCharCol = $map['inv_char_col'] ?? 'character_id';
        $invItemCol = $map['inv_item_col'] ?? 'item_id';
        $invQtyCol = $map['inv_qty_col'] ?? 'quantity';
        $invEnhCol = $map['inv_enh_col'];
        $invEqCol = $map['inv_eq_col'];

        $pdo->beginTransaction();
        try {
            $maxStack = max(1, (int) ($item['max_stack'] ?? 1));
            $existing = false;

            if ($maxStack > 1) {
                $enhWhere = $invEnhCol ? "AND `{$invEnhCol}` = ?" : '';
                $eqWhere = $invEqCol ? "AND `{$invEqCol}` = 0" : '';
                $findParams = [$characterId, $itemId];
                if ($invEnhCol) {
                    $findParams[] = $enhanceLevel;
                }
                $findStmt = $pdo->prepare(
                    "SELECT id, `{$invQtyCol}` AS quantity FROM `{$invTable}`
                     WHERE `{$invCharCol}` = ? AND `{$invItemCol}` = ? {$enhWhere} {$eqWhere} LIMIT 1"
                );
                $findStmt->execute($findParams);
                $existing = $findStmt->fetch();
            }

            if ($existing) {
                $newQty = (int) $existing['quantity'] + $quantity;
                $pdo->prepare("UPDATE `{$invTable}` SET `{$invQtyCol}` = ? WHERE id = ?")
                    ->execute([$newQty, (int) $existing['id']]);
            } else {
                $cols = [$invCharCol, $invItemCol, $invQtyCol];
                $vals = [$characterId, $itemId, $quantity];
                if ($invEnhCol) {
                    $cols[] = $invEnhCol;
                    $vals[] = $enhanceLevel;
                }
                if ($invEqCol) {
                    $cols[] = $invEqCol;
                    $vals[] = 0;
                }
                $colList = '`' . implode('`, `', $cols) . '`';
                $placeholders = implode(', ', array_fill(0, count($vals), '?'));
                $pdo->prepare("INSERT INTO `{$invTable}` ({$colList}) VALUES ({$placeholders})")
                    ->execute($vals);
            }

            $inventory = usersSyncInventoryJson($pdo, $characterId, $map);
            $pdo->commit();
        } catch (Throwable $txErr) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $txErr;
        }

        adminLogAction($pdo, $admin['id'], $admin['username'], 'give_item', 'character', (string) $characterId, [
            'char_name' => $char['char_name'],
            'item_id' => $itemId,
            'item_name' => $item['name'],
            'quantity' => $quantity,
            'enhance_level' => $enhanceLevel,
        ]);

        adminJsonResponse([
            'success' => true,
            'message' => sprintf('ส่ง %s x%d ให้ตัวละคร %s สำเร็จ', $item['name'], $quantity, $char['char_name']),
            'inventory_count' => count($inventory),
        ]);
    }

    adminJsonResponse(['success' => false, 'error' => 'ไม่พบคำสั่งที่ต้องการใน users API'], 400);
} catch (Throwable $e) {
    adminJsonResponse([
        'success' => false,
        'error' => 'เกิดข้อผิดพลาด: ' . $e->getMessage(),
    ], 500);
}
