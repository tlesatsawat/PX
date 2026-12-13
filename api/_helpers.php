<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/db.php';

function ploEquipSlotForItem(string $category, string $code = ''): string
{
    $c = strtolower($code);
    if (str_starts_with($c, 'bubble_')) return 'bubble';
    if ($c === 'item_proposal_ring') return 'wedding';
    return ploMapCategoryToSlot($category);
}

function ploMapCategoryToSlot(string $category): string
{
    return match (strtolower($category)) {
        'weapon' => 'weapon',
        'bubble' => 'bubble',
        'wedding' => 'wedding',
        'hat', 'helmet' => 'helmet',
        'cloth', 'armor' => 'armor',
        'bracelet', 'gloves' => 'gloves',
        'boots' => 'boots',
        'ring', 'ring1' => 'ring1',
        'ring2' => 'ring2',
        'necklace' => 'necklace',
        'wing', 'wings' => 'wings',
        'eye', 'face', 'title' => 'title',
        'pet_egg', 'pet', 'pet_slot' => 'pet_slot',
        default => '',
    };
}

function ploMapCategoryToType(string $category, string $code = ''): string
{
    $cat = strtolower($category);
    $c = strtolower($code);
    if ($cat === 'stone_enhance') {
        if (str_contains($c, 'lucky')) return 'lucky_stone';
        if (str_contains($c, 'protect')) return 'protect_stone';
        if (str_contains($c, 'shield')) return 'shield_stone';
        return 'enhance_stone';
    }
    if ($cat === 'stone_socket') {
        return 'gem';
    }
    if ($cat === 'consumable') {
        if (str_contains($c, 'lucky') || str_contains($c, 'charm')) return 'protect_stone';
        return 'consumable';
    }
    return ploMapCategoryToSlot($cat) ?: $cat;
}

function ploGetEnhanceMultipliers(PDO $pdo): array
{
    static $cache = null;
    if ($cache !== null) {
        return $cache;
    }
    $map = [0 => 1.0];
    try {
        foreach ($pdo->query('SELECT level, stat_multiplier FROM enhance_rates')->fetchAll() as $r) {
            $map[(int)$r['level']] = (float)$r['stat_multiplier'];
        }
    } catch (Throwable $e) {
    }
    $cache = $map;
    return $map;
}

function ploFormatItemRow(array $row, array $multMap = [], array $stoneMap = []): array
{
    $category = (string)($row['category'] ?? 'material');
    $code = (string)($row['code'] ?? '');
    $slotType = ploMapCategoryToSlot($category);
    $equipSlot = (string)($row['equip_slot'] ?? '');
    if ($equipSlot !== '') {
        $mapped = ploMapCategoryToSlot($equipSlot);
        $equipSlot = $mapped !== '' ? $mapped : $equipSlot;
    }

    $enh = (int)($row['enhance_level'] ?? 0);
    $mult = $multMap[$enh] ?? (1.0 + $enh * 0.12);

    $baseHp = (int)($row['base_hp'] ?? 0);
    $baseAtk = (int)($row['base_atk'] ?? 0);
    $baseDef = (int)($row['base_def'] ?? 0);
    $baseAgi = (int)($row['base_agi'] ?? 0);
    $baseLuk = (int)($row['base_luk'] ?? 0);
    $baseCrit = (float)($row['crit_rate'] ?? 0);

    $refAtk = (int)($row['refine_atk'] ?? 0);
    $refDef = (int)($row['refine_def'] ?? 0);
    $refAgi = (int)($row['refine_agi'] ?? 0);
    $refLuk = (int)($row['refine_luk'] ?? 0);

    $compHp = (int)round($baseHp * $mult);
    $compAtk = (int)round($baseAtk * $mult) + $refAtk;
    $compDef = (int)round($baseDef * $mult) + $refDef;
    $compAgi = (int)round($baseAgi * $mult) + $refAgi;
    $compLuk = (int)($row['base_luk'] ?? 0 ? round($baseLuk * $mult) : 0) + $refLuk;
    $compCrit = $baseCrit;

    $sockets = [];
    for ($i = 1; $i <= 3; $i++) {
        $col = "socket_{$i}";
        $sid = (int)($row[$col] ?? 0);
        if ($sid > 0 && isset($stoneMap[$sid])) {
            $st = $stoneMap[$sid];
            $compHp += (int)$st['base_hp'];
            $compAtk += (int)$st['base_atk'];
            $compDef += (int)$st['base_def'];
            $compAgi += (int)$st['base_agi'];
            $compLuk += (int)$st['base_luk'];
            $compCrit += (float)$st['crit_rate'];
            $sockets[] = [
                'slot_index' => $i,
                'is_unlocked' => 1,
                'gem_item_id' => $sid,
                'gem_name' => $st['name'],
                'gem_rarity' => $st['rarity'],
            ];
        } else {
            $sockets[] = [
                'slot_index' => $i,
                'is_unlocked' => $i <= 1 ? 1 : ($enh >= ($i * 3) ? 1 : 0),
                'gem_item_id' => null,
                'gem_name' => null,
            ];
        }
    }

    $refine = ($refAtk || $refDef || $refAgi || $refLuk) ? [
        'crit' => round($refAtk * 0.2, 1),
        'penetration' => round($refAtk * 0.3, 1),
        'dodge' => round($refAgi * 0.2, 1),
        'accuracy' => round($refLuk * 0.2, 1),
        'lifesteal' => round($refDef * 0.1, 1),
    ] : null;

    $shopCat = match ($category) {
        'weapon' => 'weapon',
        'hat', 'cloth', 'bracelet' => 'armor',
        'stone_enhance', 'stone_socket' => 'stone',
        'consumable' => 'consumable',
        'wing', 'eye', 'face', 'necklace', 'ring', 'pet_egg' => 'fashion',
        default => $category,
    };
    if (str_starts_with(strtolower($code), 'pet_')) {
        $shopCat = 'pet';
    }

    return [
        'id' => (int)$row['id'],
        'item_id' => (int)($row['item_id'] ?? $row['id']),
        'code' => $code,
        'name' => (string)$row['name'],
        'description' => (string)($row['description'] ?? ''),
        'category' => $shopCat,
        'raw_category' => $category,
        'type' => ploMapCategoryToType($category, $code),
        'slot_type' => $slotType,
        'equip_slot' => $equipSlot,
        'rarity' => (string)($row['rarity'] ?? 'common'),
        'quantity' => (int)($row['quantity'] ?? 1),
        'is_equipped' => (int)($row['is_equipped'] ?? 0),
        'enhance_level' => $enh,
        'refine_atk' => $refAtk,
        'refine_def' => $refDef,
        'refine_agi' => $refAgi,
        'refine_luk' => $refLuk,
        'is_locked' => (int)($row['is_locked'] ?? 0),
        'bag_slot' => isset($row['bag_slot']) ? (int)$row['bag_slot'] : null,
        'min_level' => (int)($row['min_level'] ?? 1),
        'price_coins' => (int)($row['buy_gold'] ?? 0),
        'price_gems' => (int)($row['buy_gems'] ?? 0),
        'buy_gold' => (int)($row['buy_gold'] ?? 0),
        'buy_gems' => (int)($row['buy_gems'] ?? 0),
        'sell_price' => (int)($row['sell_gold'] ?? 0),
        'bonus_hp' => $baseHp,
        'bonus_atk' => $baseAtk,
        'bonus_def' => $baseDef,
        'bonus_agi' => $baseAgi,
        'bonus_luk' => $baseLuk,
        'bonus_crit' => $baseCrit,
        'icon_color' => (string)($row['icon_color'] ?? '#f59e0b'),
        'pixel_sprite' => $row['pixel_sprite'] ?? null,
        'wear_sprite' => $row['wear_sprite'] ?? null,
        'weapon_config' => !empty($row['weapon_config']) ? (json_decode((string)$row['weapon_config'], true) ?: null) : null,
        'evolution_stages' => !empty($row['evolution_stages']) ? (json_decode((string)$row['evolution_stages'], true) ?: null) : null,
        'max_buy_per_tx' => max(1, (int)($row['max_buy_per_tx'] ?? 99)),
        'refine' => $refine,
        'sockets' => $sockets,
        'computed_stats' => [
            'hp' => $compHp,
            'atk' => $compAtk,
            'def' => $compDef,
            'agi' => $compAgi,
            'luk' => $compLuk,
            'crit' => round($compCrit, 2),
        ],
    ];
}

function ploBuildCharacterBundle(PDO $pdo, array $char): array
{
    ploEnsurePetSchema($pdo);
    $curLvl = max(1, (int)($char['level'] ?? 1));
    $curExp = max(0, (int)($char['exp'] ?? 0));
    if ($curLvl < 999 && function_exists('applyCharacterExpGain') && $curExp >= expRequiredForLevel($curLvl)) {
        applyCharacterExpGain($pdo, $char, 0);
        $rStmt = $pdo->prepare('SELECT * FROM characters WHERE id = ? LIMIT 1');
        $rStmt->execute([(int)$char['id']]);
        $reloaded = $rStmt->fetch();
        if ($reloaded) {
            $char = $reloaded;
        }
    }
    $charId = (int)$char['id'];
    $fullStats = computeCharacterFullStats($pdo, $char);
    $multMap = ploGetEnhanceMultipliers($pdo);

    $stmt = $pdo->prepare("
        SELECT ci.*, i.code, i.name, i.description, i.category, i.rarity,
               i.base_atk, i.base_def, i.base_agi, i.base_luk, i.base_hp,
               i.crit_rate, i.dodge_rate, i.lifesteal_rate,
               i.buy_gold, i.buy_gems, i.sell_gold, i.icon_color, i.pixel_sprite, i.wear_sprite, i.weapon_config, i.max_buy_per_tx, i.min_level
        FROM character_items ci
        JOIN items i ON i.id = ci.item_id
        WHERE ci.character_id = ?
        ORDER BY ci.is_equipped DESC, COALESCE(ci.bag_slot, ci.id) ASC, ci.id ASC
    ");
    $stmt->execute([$charId]);
    $rawRows = $stmt->fetchAll();

    $stoneIds = [];
    foreach ($rawRows as $r) {
        for ($i = 1; $i <= 3; $i++) {
            $sid = (int)($r["socket_{$i}"] ?? 0);
            if ($sid > 0) $stoneIds[] = $sid;
        }
    }
    $stoneMap = [];
    if ($stoneIds) {
        $stoneIds = array_values(array_unique($stoneIds));
        $ph = implode(',', array_fill(0, count($stoneIds), '?'));
        $sStmt = $pdo->prepare("SELECT * FROM items WHERE id IN ({$ph})");
        $sStmt->execute($stoneIds);
        foreach ($sStmt->fetchAll() as $st) {
            $stoneMap[(int)$st['id']] = $st;
        }
    }

    $items = [];
    $equipped = [];
    $bag = [];
    foreach ($rawRows as $r) {
        $formatted = ploFormatItemRow($r, $multMap, $stoneMap);
        $items[] = $formatted;
        if ((int)$formatted['is_equipped'] === 1) {
            $slotKey = $formatted['equip_slot'] ?: $formatted['slot_type'];
            if ($slotKey === 'ring1' && isset($equipped['ring1']) && !isset($equipped['ring2'])) {
                $slotKey = 'ring2';
            }
            $equipped[$slotKey] = $formatted;
        } else {
            $bag[] = $formatted;
        }
    }

    $guildName = null;
    if (!empty($fullStats['guild']['name'])) {
        $guildName = $fullStats['guild']['name'];
    }

    $frontendChar = array_merge($char, [
        'coins' => (int)$char['gold'],
        'gold' => (int)$char['gold'],
        'gems' => (int)$char['gems'],
        'energy' => (int)($char['energy'] ?? 100),
        'max_energy' => (int)($char['max_energy'] ?? 100),
        'bag_slots' => (int)($char['bag_slots'] ?? 40),
        'combat_power' => (int)$fullStats['power_rating'],
        'power' => (int)$fullStats['power_rating'],
        'guild_name' => $guildName,
        'active_pet' => $fullStats['active_pet'] ?? null,
        'exp_next' => expRequiredForLevel((int)$char['level']),
    ]);

    $frontendStats = array_merge($fullStats, [
        'hp' => $fullStats['total_hp'],
        'atk' => $fullStats['total_atk'],
        'def' => $fullStats['total_def'],
        'agi' => $fullStats['total_agi'],
        'luk' => min(1000, max(0, (int)$fullStats['total_luk'])),
        'raw_luk' => (int)($fullStats['raw_luk'] ?? $fullStats['total_luk']),
        'crit' => $fullStats['crit_rate'],
        'combat_power' => $fullStats['power_rating'],
        'pet_bonus' => $fullStats['pet_bonus'] ?? null,
    ]);

    return [
        'character' => $frontendChar,
        'equipped' => $equipped,
        'bag' => $bag,
        'items' => $items,
        'stats' => $frontendStats,
        'capacity' => [
            'used' => count($bag),
            'max' => max(20, (int)($char['bag_slots'] ?? 40)),
        ],
    ];
}

function ploEnsureQuestSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;

    $cols = [];
    foreach ($pdo->query("SHOW COLUMNS FROM quests")->fetchAll() as $r) {
        $cols[strtolower((string)$r['Field'])] = (string)$r['Type'];
    }
    if (isset($cols['quest_type']) && str_starts_with(strtolower($cols['quest_type']), 'enum')) {
        $pdo->exec("ALTER TABLE quests MODIFY COLUMN quest_type VARCHAR(40) NOT NULL DEFAULT 'KILL_MONSTER'");
    }
    if (!isset($cols['category'])) {
        $pdo->exec("ALTER TABLE quests ADD COLUMN category VARCHAR(24) NOT NULL DEFAULT 'DAILY' AFTER description");
        $pdo->exec("UPDATE quests SET category = IF(is_daily = 1, 'DAILY', 'MAIN')");
    }
    if (!isset($cols['condition_type'])) {
        $pdo->exec("ALTER TABLE quests ADD COLUMN condition_type VARCHAR(40) NOT NULL DEFAULT 'KILL_MONSTER' AFTER category");
        $pdo->exec("UPDATE quests SET condition_type = CASE quest_type WHEN 'pve_clear' THEN 'CLEAR_DUNGEON' WHEN 'battle_win' THEN 'WIN_PVP' WHEN 'enhance' THEN 'ENHANCE_ATTEMPT' ELSE UPPER(quest_type) END");
    }
    if (!isset($cols['target_id'])) {
        $pdo->exec("ALTER TABLE quests ADD COLUMN target_id VARCHAR(64) NULL AFTER target_count");
    }
    if (!isset($cols['rewards_json'])) {
        $pdo->exec("ALTER TABLE quests ADD COLUMN rewards_json LONGTEXT NULL AFTER target_id");
    }

    $cqCols = [];
    foreach ($pdo->query("SHOW COLUMNS FROM character_quests")->fetchAll() as $r) {
        $cqCols[strtolower((string)$r['Field'])] = true;
    }
    if (!isset($cqCols['last_reset_date'])) {
        $pdo->exec("ALTER TABLE character_quests ADD COLUMN last_reset_date DATE NULL AFTER is_claimed");
    }
}

function ploResetDailyQuests(PDO $pdo, int $charId): void
{
    ploEnsureQuestSchema($pdo);
    $pdo->prepare("
        UPDATE character_quests cq
        JOIN quests q ON q.id = cq.quest_id
        SET cq.progress = 0,
            cq.is_completed = 0,
            cq.is_claimed = 0,
            cq.last_reset_date = CURDATE()
        WHERE cq.character_id = ?
          AND (UPPER(q.category) = 'DAILY' OR q.is_daily = 1)
          AND (cq.last_reset_date IS NULL OR cq.last_reset_date < CURDATE())
    ")->execute([$charId]);
}

function ploTrackQuestProgress(PDO $pdo, int $charId, string $conditionType, int $amount = 1, ?string $targetId = null): void
{
    $cond = strtoupper(trim($conditionType));
    if ($cond === '' || $charId <= 0) return;
    $amt = max(1, $amount);

    ploEnsureQuestSchema($pdo);
    ploResetDailyQuests($pdo, $charId);

    $aliases = match ($cond) {
        'CLEAR_DUNGEON', 'PVE_CLEAR' => ['CLEAR_DUNGEON', 'PVE_CLEAR', 'pve_clear'],
        'WIN_PVP', 'BATTLE_WIN'      => ['WIN_PVP', 'BATTLE_WIN', 'battle_win'],
        'ENHANCE_ATTEMPT', 'ENHANCE' => ['ENHANCE_ATTEMPT', 'ENHANCE', 'enhance'],
        default                      => [$cond, strtolower($cond)],
    };
    $ph = implode(',', array_fill(0, count($aliases), '?'));
    $stmt = $pdo->prepare("SELECT id, target_count, target_id FROM quests WHERE is_active = 1 AND (condition_type IN ({$ph}) OR quest_type IN ({$ph}))");
    $stmt->execute(array_merge($aliases, $aliases));

    $tgtNorm = $targetId !== null ? trim($targetId) : '';
    foreach ($stmt->fetchAll() as $q) {
        $qTargetId = trim((string)($q['target_id'] ?? ''));
        if ($qTargetId !== '' && strcasecmp($qTargetId, $tgtNorm) !== 0) {
            continue;
        }
        $qid = (int)$q['id'];
        $target = max(1, (int)$q['target_count']);
        $pdo->prepare("INSERT IGNORE INTO character_quests (character_id, quest_id, progress, is_completed, is_claimed, last_reset_date) VALUES (?, ?, 0, 0, 0, CURDATE())")
            ->execute([$charId, $qid]);
        $pdo->prepare("
            UPDATE character_quests
            SET progress = LEAST(?, progress + ?),
                is_completed = IF(progress + ? >= ?, 1, is_completed),
                last_reset_date = COALESCE(last_reset_date, CURDATE())
            WHERE character_id = ? AND quest_id = ? AND is_claimed = 0
        ")->execute([$target, $amt, $amt, $target, $charId, $qid]);
    }
}

function ploEnsurePetSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;

    try {
        $cols = [];
        foreach ($pdo->query("SHOW COLUMNS FROM pets")->fetchAll() as $r) {
            $cols[] = strtolower((string)$r['Field']);
        }
        if (!in_array('pixel_sprite', $cols, true)) {
            $pdo->exec("ALTER TABLE pets ADD COLUMN pixel_sprite MEDIUMTEXT NULL AFTER icon_color");
        }
        if (!in_array('wear_sprite', $cols, true)) {
            $pdo->exec("ALTER TABLE pets ADD COLUMN wear_sprite MEDIUMTEXT NULL AFTER pixel_sprite");
        }
        if (!in_array('is_active', $cols, true)) {
            $pdo->exec("ALTER TABLE pets ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER wear_sprite");
        }
        $pdo->exec("ALTER TABLE pets MODIFY COLUMN rarity ENUM('common','uncommon','rare','epic','legendary','ancient') NOT NULL DEFAULT 'common'");

        $cpCols = [];
        foreach ($pdo->query("SHOW COLUMNS FROM character_pets")->fetchAll() as $r) {
            $cpCols[] = strtolower((string)$r['Field']);
        }
        if (!in_array('evolution_stage', $cpCols, true)) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN evolution_stage TINYINT NOT NULL DEFAULT 1");
        }
        if (!in_array('stars', $cpCols, true)) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN stars TINYINT NOT NULL DEFAULT 1");
        }
        if (!in_array('equip_claw', $cpCols, true)) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN equip_claw INT NOT NULL DEFAULT 0");
        }
        if (!in_array('equip_armor', $cpCols, true)) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN equip_armor INT NOT NULL DEFAULT 0");
        }
        if (!in_array('equip_collar', $cpCols, true)) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN equip_collar INT NOT NULL DEFAULT 0");
        }
        if (!in_array('is_deployed', $cpCols, true)) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN is_deployed TINYINT(1) NOT NULL DEFAULT 0");
        }
    } catch (Throwable $e) {
        // Ignore non-fatal schema drift
    }
}

function ploEnsureMailSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS mails (
            id INT AUTO_INCREMENT PRIMARY KEY,
            recipient_id INT NOT NULL DEFAULT 0,
            sender_id INT NOT NULL DEFAULT 0,
            sender_name VARCHAR(60) NOT NULL DEFAULT 'GM System',
            mail_type VARCHAR(20) NOT NULL DEFAULT 'SYSTEM',
            title VARCHAR(140) NOT NULL,
            content TEXT NOT NULL,
            gold_amount INT NOT NULL DEFAULT 0,
            diamond_amount INT NOT NULL DEFAULT 0,
            attachments LONGTEXT NULL,
            is_read TINYINT(1) NOT NULL DEFAULT 0,
            is_claimed TINYINT(1) NOT NULL DEFAULT 0,
            expires_at DATETIME NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_mails_recipient (recipient_id, expires_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
    $mCols = [];
    foreach ($pdo->query("SHOW COLUMNS FROM mails")->fetchAll() as $c) {
        $mCols[strtolower((string)$c['Field'])] = true;
    }
    if (!isset($mCols['sender_id'])) {
        $pdo->exec("ALTER TABLE mails ADD COLUMN sender_id INT NOT NULL DEFAULT 0 AFTER recipient_id");
    }
    if (!isset($mCols['mail_type'])) {
        $pdo->exec("ALTER TABLE mails ADD COLUMN mail_type VARCHAR(20) NOT NULL DEFAULT 'SYSTEM' AFTER sender_name");
    }
    if (!isset($mCols['gold_amount'])) {
        $pdo->exec("ALTER TABLE mails ADD COLUMN gold_amount INT NOT NULL DEFAULT 0 AFTER content");
    }
    if (!isset($mCols['diamond_amount'])) {
        $pdo->exec("ALTER TABLE mails ADD COLUMN diamond_amount INT NOT NULL DEFAULT 0 AFTER gold_amount");
    }
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS mail_broadcast_states (
            id INT AUTO_INCREMENT PRIMARY KEY,
            mail_id INT NOT NULL,
            character_id INT NOT NULL,
            is_read TINYINT(1) NOT NULL DEFAULT 0,
            is_claimed TINYINT(1) NOT NULL DEFAULT 0,
            is_deleted TINYINT(1) NOT NULL DEFAULT 0,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uq_mbc (mail_id, character_id),
            CONSTRAINT fk_mbc_mail FOREIGN KEY (mail_id) REFERENCES mails(id) ON DELETE CASCADE,
            CONSTRAINT fk_mbc_char FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
}

/**
 * Ensures all columns/tables touched by Starter Character Configuration exist.
 * MUST be called OUTSIDE any PDO transaction (MySQL ALTER/CREATE commits implicitly).
 */
function ploEnsureStarterSchemas(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;

    try {
        $cols = [];
        foreach ($pdo->query("SHOW COLUMNS FROM characters")->fetchAll(PDO::FETCH_ASSOC) as $c) {
            $cols[strtolower((string)$c['Field'])] = true;
        }
        $alters = [
            'energy' => "ALTER TABLE characters ADD COLUMN energy INT NOT NULL DEFAULT 100",
            'max_energy' => "ALTER TABLE characters ADD COLUMN max_energy INT NOT NULL DEFAULT 100",
            'vip_level' => "ALTER TABLE characters ADD COLUMN vip_level TINYINT UNSIGNED NOT NULL DEFAULT 0",
            'vip_exp' => "ALTER TABLE characters ADD COLUMN vip_exp INT UNSIGNED NOT NULL DEFAULT 0",
            'vip_expire_at' => "ALTER TABLE characters ADD COLUMN vip_expire_at DATETIME NULL DEFAULT NULL",
        ];
        foreach ($alters as $col => $sql) {
            if (!isset($cols[$col])) {
                try { $pdo->exec($sql); } catch (Throwable $e) {}
            }
        }
    } catch (Throwable $e) {
    }

    try { ploEnsurePetSchema($pdo); } catch (Throwable $e) {}
    try { ploEnsureMailSchema($pdo); } catch (Throwable $e) {}
}

/**
 * Default Starter Character Configuration (resolves built-in starter item IDs if present).
 */
function ploGetDefaultStarterConfig(PDO $pdo): array
{
    $legacyGold = 50000;
    $legacyGems = 1000;
    try {
        $gVal = $pdo->query("SELECT setting_value FROM server_settings WHERE setting_key = 'starter_gold' LIMIT 1")->fetchColumn();
        if ($gVal !== false && $gVal !== null && $gVal !== '') $legacyGold = max(0, (int)$gVal);
        $dVal = $pdo->query("SELECT setting_value FROM server_settings WHERE setting_key = 'starter_gems' LIMIT 1")->fetchColumn();
        if ($dVal !== false && $dVal !== null && $dVal !== '') $legacyGems = max(0, (int)$dVal);
    } catch (Throwable $e) {
    }

    $codeIds = [];
    try {
        $stmt = $pdo->query("SELECT id, code FROM items WHERE code IN ('wpn_brass_cannon','cloth_novice_robe','hat_leather_cap','stone_enhance_basic','cons_hp_potion')");
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $codeIds[(string)$r['code']] = (int)$r['id'];
        }
    } catch (Throwable $e) {
    }

    $defaultBag = [];
    if (!empty($codeIds['stone_enhance_basic'])) {
        $defaultBag[] = ['item_id' => $codeIds['stone_enhance_basic'], 'qty' => 10, 'enhance' => 0];
    }
    if (!empty($codeIds['cons_hp_potion'])) {
        $defaultBag[] = ['item_id' => $codeIds['cons_hp_potion'], 'qty' => 5, 'enhance' => 0];
    }

    return [
        'starter_level' => 1,
        'starter_exp' => 0,
        'starter_vip_level' => 0,
        'starter_gold' => $legacyGold,
        'starter_diamonds' => $legacyGems,
        'starter_stamina' => 100,
        'starter_equipment' => [
            'weapon' => ['item_id' => $codeIds['wpn_brass_cannon'] ?? 0, 'enhance' => 0],
            'cloth' => ['item_id' => $codeIds['cloth_novice_robe'] ?? 0, 'enhance' => 0],
            'hat' => ['item_id' => $codeIds['hat_leather_cap'] ?? 0, 'enhance' => 0],
            'accessory' => ['item_id' => 0, 'enhance' => 0],
            'wing' => ['item_id' => 0, 'enhance' => 0],
        ],
        'starter_bag_items' => $defaultBag,
        'starter_pet_id' => 0,
        'starter_mail_title' => 'ยินดีต้อนรับสู่ Pixel Legends Online!',
        'starter_mail_body' => 'ขอต้อนรับนักรบหน้าใหม่! ของขวัญและอุปกรณ์เริ่มต้นพร้อมใช้งานแล้ว ขอให้สนุกกับการผจญภัย!',
    ];
}

/**
 * Loads saved starter config from server_settings.starter_config_json (or defaults).
 */
function ploLoadStarterConfig(PDO $pdo, ?bool &$hasSaved = null): array
{
    $defaults = ploGetDefaultStarterConfig($pdo);
    $hasSaved = false;
    try {
        $raw = $pdo->query("SELECT setting_value FROM server_settings WHERE setting_key = 'starter_config_json' LIMIT 1")->fetchColumn();
        if ($raw) {
            $saved = json_decode((string)$raw, true);
            if (is_array($saved)) {
                $hasSaved = true;
                $equipIn = is_array($saved['starter_equipment'] ?? null) ? $saved['starter_equipment'] : [];
                $cleanEquip = [];
                foreach (['weapon', 'cloth', 'hat', 'accessory', 'wing'] as $slot) {
                    $row = is_array($equipIn[$slot] ?? null) ? $equipIn[$slot] : [];
                    $cleanEquip[$slot] = [
                        'item_id' => max(0, (int)($row['item_id'] ?? 0)),
                        'enhance' => max(0, min(15, (int)($row['enhance'] ?? 0))),
                    ];
                }
                $bagIn = is_array($saved['starter_bag_items'] ?? null) ? $saved['starter_bag_items'] : [];
                $cleanBag = [];
                foreach ($bagIn as $b) {
                    $iid = max(0, (int)($b['item_id'] ?? 0));
                    if ($iid > 0) {
                        $cleanBag[] = [
                            'item_id' => $iid,
                            'qty' => max(1, min(9999, (int)($b['qty'] ?? 1))),
                            'enhance' => max(0, min(15, (int)($b['enhance'] ?? 0))),
                        ];
                    }
                }
                return [
                    'starter_level' => max(1, min(99, (int)($saved['starter_level'] ?? $defaults['starter_level']))),
                    'starter_exp' => max(0, (int)($saved['starter_exp'] ?? $defaults['starter_exp'])),
                    'starter_vip_level' => max(0, min(12, (int)($saved['starter_vip_level'] ?? $defaults['starter_vip_level']))),
                    'starter_gold' => max(0, (int)($saved['starter_gold'] ?? $defaults['starter_gold'])),
                    'starter_diamonds' => max(0, (int)($saved['starter_diamonds'] ?? $defaults['starter_diamonds'])),
                    'starter_stamina' => max(1, min(999, (int)($saved['starter_stamina'] ?? $defaults['starter_stamina']))),
                    'starter_equipment' => $cleanEquip,
                    'starter_bag_items' => $cleanBag,
                    'starter_pet_id' => max(0, (int)($saved['starter_pet_id'] ?? 0)),
                    'starter_mail_title' => trim((string)($saved['starter_mail_title'] ?? '')),
                    'starter_mail_body' => trim((string)($saved['starter_mail_body'] ?? '')),
                ];
            }
        }
    } catch (Throwable $e) {
    }
    return $defaults;
}

/**
 * Applies the Admin Starter Character Configuration to a newly inserted character.
 * Call ploEnsureStarterSchemas($pdo) BEFORE beginning the transaction.
 */
function ploApplyStarterConfig(PDO $pdo, int $charId, string $classType = 'gunner'): array
{
    $hasSaved = false;
    $cfg = ploLoadStarterConfig($pdo, $hasSaved);

    $level = max(1, min(99, (int)$cfg['starter_level']));
    $exp = max(0, (int)$cfg['starter_exp']);
    $vipLevel = max(0, min(12, (int)$cfg['starter_vip_level']));
    $gold = max(0, (int)$cfg['starter_gold']);
    $diamonds = max(0, (int)$cfg['starter_diamonds']);
    $stamina = max(1, min(999, (int)$cfg['starter_stamina']));

    $extraLevels = max(0, $level - 1);
    $statPoints = 5 + ($extraLevels * 5);
    $addHp = $extraLevels * 45;
    $addAtk = $extraLevels * 6;
    $addDef = $extraLevels * 4;
    $addAgi = $extraLevels * 2;
    $addLuk = $extraLevels * 2;

    $charCols = [];
    foreach ($pdo->query("SHOW COLUMNS FROM characters")->fetchAll(PDO::FETCH_ASSOC) as $c) {
        $charCols[strtolower((string)$c['Field'])] = true;
    }

    $sets = [
        "level = ?",
        "exp = ?",
        "gold = ?",
        "gems = ?",
        "stat_points = ?",
        "hp = hp + ?",
        "atk = atk + ?",
        "def = def + ?",
        "agi = agi + ?",
        "luk = luk + ?",
    ];
    $params = [$level, $exp, $gold, $diamonds, $statPoints, $addHp, $addAtk, $addDef, $addAgi, $addLuk];

    if (isset($charCols['energy'])) {
        $sets[] = "energy = ?";
        $params[] = $stamina;
    }
    if (isset($charCols['max_energy'])) {
        $sets[] = "max_energy = GREATEST(max_energy, ?)";
        $params[] = $stamina;
    }
    if (isset($charCols['vip_level'])) {
        $sets[] = "vip_level = ?";
        $params[] = $vipLevel;
    }
    if (isset($charCols['vip_exp'])) {
        $vipExpMap = [0 => 0, 1 => 0, 2 => 300, 3 => 800, 4 => 1200, 5 => 2000, 6 => 3200, 7 => 4800, 8 => 7000, 9 => 10000, 10 => 14000, 11 => 19000, 12 => 25000];
        $sets[] = "vip_exp = ?";
        $params[] = $vipExpMap[$vipLevel] ?? 0;
    }
    if (isset($charCols['vip_expire_at'])) {
        if ($vipLevel > 0) {
            $sets[] = "vip_expire_at = DATE_ADD(NOW(), INTERVAL 365 DAY)";
        } else {
            $sets[] = "vip_expire_at = NULL";
        }
    }

    $params[] = $charId;
    $pdo->prepare("UPDATE characters SET " . implode(', ', $sets) . " WHERE id = ?")->execute($params);

    // 1. Starter Equipped Gear (5 slots)
    $slotFallback = [
        'weapon' => 'weapon',
        'cloth' => 'armor',
        'hat' => 'helmet',
        'accessory' => 'ring1',
        'wing' => 'wings',
    ];
    $findItemStmt = $pdo->prepare("SELECT id, code, category FROM items WHERE id = ? LIMIT 1");
    $insItemStmt = $pdo->prepare("
        INSERT INTO character_items (character_id, item_id, quantity, is_equipped, equip_slot, enhance_level)
        VALUES (?, ?, ?, ?, ?, ?)
    ");

    $equippedAdded = 0;
    $usedSlots = [];
    foreach ($slotFallback as $slotKey => $fallbackEquipSlot) {
        $slotCfg = $cfg['starter_equipment'][$slotKey] ?? ['item_id' => 0, 'enhance' => 0];
        $itemId = (int)($slotCfg['item_id'] ?? 0);
        $enh = max(0, min(15, (int)($slotCfg['enhance'] ?? 0)));
        if ($itemId <= 0) continue;

        $findItemStmt->execute([$itemId]);
        $itemRow = $findItemStmt->fetch(PDO::FETCH_ASSOC);
        if (!$itemRow) continue;

        $equipSlot = ploEquipSlotForItem((string)$itemRow['category'], (string)$itemRow['code']);
        if ($equipSlot === '') {
            $equipSlot = $fallbackEquipSlot;
        }
        if ($equipSlot === 'ring1' && isset($usedSlots['ring1'])) {
            $equipSlot = 'ring2';
        }
        $usedSlots[$equipSlot] = true;
        $insItemStmt->execute([$charId, $itemId, 1, 1, $equipSlot, $enh]);
        $equippedAdded++;
    }

    // Legacy fallback only if Admin has never saved starter_config_json AND nothing was equipped
    if (!$hasSaved && $equippedAdded === 0 && function_exists('grantStarterEquipment')) {
        grantStarterEquipment($pdo, $charId, $classType);
    } else {
        // 2. Starter Bag Items
        foreach (($cfg['starter_bag_items'] ?? []) as $bagRow) {
            $itemId = (int)($bagRow['item_id'] ?? 0);
            $qty = max(1, min(9999, (int)($bagRow['qty'] ?? 1)));
            $enh = max(0, min(15, (int)($bagRow['enhance'] ?? 0)));
            if ($itemId <= 0) continue;

            $findItemStmt->execute([$itemId]);
            if (!$findItemStmt->fetch(PDO::FETCH_ASSOC)) continue;

            $insItemStmt->execute([$charId, $itemId, $qty, 0, null, $enh]);
        }
    }

    // 3. Starter Pet (auto-deploy)
    $petId = (int)($cfg['starter_pet_id'] ?? 0);
    if ($petId > 0) {
        try {
            $pStmt = $pdo->prepare("SELECT id, name FROM pets WHERE id = ? LIMIT 1");
            $pStmt->execute([$petId]);
            $petRow = $pStmt->fetch(PDO::FETCH_ASSOC);
            if ($petRow) {
                $cpCols = [];
                foreach ($pdo->query("SHOW COLUMNS FROM character_pets")->fetchAll(PDO::FETCH_ASSOC) as $c) {
                    $cpCols[strtolower((string)$c['Field'])] = true;
                }
                if (isset($cpCols['is_deployed'])) {
                    $pdo->prepare("INSERT INTO character_pets (character_id, pet_id, nickname, level, exp, is_deployed) VALUES (?, ?, ?, 1, 0, 1)")
                        ->execute([$charId, $petId, (string)$petRow['name']]);
                } else {
                    $pdo->prepare("INSERT INTO character_pets (character_id, pet_id, nickname, level, exp) VALUES (?, ?, ?, 1, 0)")
                        ->execute([$charId, $petId, (string)$petRow['name']]);
                }
                $charPetId = (int)$pdo->lastInsertId();
                if ($charPetId > 0) {
                    $pdo->prepare("UPDATE characters SET active_pet_id = ? WHERE id = ?")->execute([$charPetId, $charId]);
                }
            }
        } catch (Throwable $e) {
            // Non-fatal if pets table unavailable
        }
    }

    // 4. Welcome Mail
    $mailTitle = trim((string)($cfg['starter_mail_title'] ?? ''));
    $mailBody = trim((string)($cfg['starter_mail_body'] ?? ''));
    if ($mailTitle !== '') {
        try {
            $pdo->prepare("
                INSERT INTO mails (recipient_id, sender_id, sender_name, mail_type, title, content, gold_amount, diamond_amount, attachments, is_read, is_claimed, expires_at)
                VALUES (?, 0, 'GM System', 'SYSTEM', ?, ?, 0, 0, NULL, 0, 0, DATE_ADD(NOW(), INTERVAL 30 DAY))
            ")->execute([$charId, mb_substr($mailTitle, 0, 140), $mailBody !== '' ? $mailBody : $mailTitle]);
        } catch (Throwable $e) {
            // Non-fatal
        }
    }

    // 5. Initialize active quests
    try {
        $qStmt = $pdo->query("SELECT id FROM quests WHERE is_active = 1");
        $insQ = $pdo->prepare("INSERT IGNORE INTO character_quests (character_id, quest_id, progress, is_completed, is_claimed) VALUES (?, ?, 0, 0, 0)");
        foreach ($qStmt->fetchAll(PDO::FETCH_ASSOC) as $q) {
            $insQ->execute([$charId, (int)$q['id']]);
        }
    } catch (Throwable $e) {
    }

    return $cfg;
}

/**
 * Ensures Story Campaign columns (users.story_chapter, story_stage),
 * Daily Activity Chest claims table, extended quests columns, and seeds the
 * 6-chapter Story Campaign + Daily + 6 Boss Bounties + Achievements quests.
 * MUST be called OUTSIDE any PDO transaction.
 */
function ploEnsureStoryAndQuestSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;

    ploEnsureQuestSchema($pdo);

    try {
        $uCols = [];
        foreach ($pdo->query("SHOW COLUMNS FROM users")->fetchAll(PDO::FETCH_ASSOC) as $c) {
            $uCols[strtolower((string)$c['Field'])] = true;
        }
        if (!isset($uCols['story_chapter'])) {
            $pdo->exec("ALTER TABLE users ADD COLUMN story_chapter INT NOT NULL DEFAULT 1");
        }
        if (!isset($uCols['story_stage'])) {
            $pdo->exec("ALTER TABLE users ADD COLUMN story_stage INT NOT NULL DEFAULT 1");
        }
    } catch (Throwable $e) {
    }

    try {
        $qCols = [];
        foreach ($pdo->query("SHOW COLUMNS FROM quests")->fetchAll(PDO::FETCH_ASSOC) as $c) {
            $qCols[strtolower((string)$c['Field'])] = true;
        }
        if (!isset($qCols['activity_points'])) {
            $pdo->exec("ALTER TABLE quests ADD COLUMN activity_points INT NOT NULL DEFAULT 20");
        }
        if (!isset($qCols['go_target'])) {
            $pdo->exec("ALTER TABLE quests ADD COLUMN go_target VARCHAR(64) NULL");
        }
    } catch (Throwable $e) {
    }

    try {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS daily_activity_claims (
                id INT AUTO_INCREMENT PRIMARY KEY,
                character_id INT NOT NULL,
                claim_date DATE NOT NULL,
                threshold INT NOT NULL,
                claimed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE KEY uq_dac (character_id, claim_date, threshold),
                INDEX idx_dac_char_date (character_id, claim_date)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");
    } catch (Throwable $e) {
    }

    ploSeedStoryAndQuests($pdo);
}

function ploSeedStoryAndQuests(PDO $pdo): void
{
    try {
        $stoneId = (int)($pdo->query("SELECT id FROM items WHERE category = 'stone_enhance' ORDER BY id ASC LIMIT 1")->fetchColumn() ?: 0);
        // [code, title, desc, category, cond, target_count, target_id, gold, gems, exp, item_qty, activity_pts, go_target]
        $catalog = [
            // MAIN STORY (Chapters 1-6 + Enhance milestone)
            ['q_story_ch1', 'บทที่ 1: วิกฤตรังมดใต้พิภพ', 'บุกรังมดใต้พิภพและปราบจักรพรรดิมดเพลิง คาร์มิน 1 ครั้ง', 'MAIN', 'CLEAR_DUNGEON', 1, 'story_ch1_ant_nest', 2000, 80, 800, 3, 0, 'dungeon:story_ch1_ant_nest'],
            ['q_story_enhance5', 'เสริมแกร่งศาสตรา (+5)', 'ตีบวกอุปกรณ์ชิ้นใดก็ได้ให้ถึงระดับ +5 ที่โรงตีเหล็ก', 'MAIN', 'REACH_ENHANCE', 5, null, 1500, 60, 500, 2, 0, 'blacksmith'],
            ['q_story_ch2', 'บทที่ 2: ขุมทรัพย์อ่าวเรืออับปาง', 'ทวงคืนแผนที่ศิลาแห่งแสงจากราชันย์โจรสลัด บาร์บอสซ่า 1 ครั้ง', 'MAIN', 'CLEAR_DUNGEON', 1, 'story_ch2_sunken_bay', 3200, 120, 1400, 4, 0, 'dungeon:story_ch2_sunken_bay'],
            ['q_story_ch3', 'บทที่ 3: เสียงกระซิบแห่งป่าต้องห้าม', 'ปลดปล่อยราชินีภูตพฤกษา ซิลวาเนีย จากคำสาปความมืด 1 ครั้ง', 'MAIN', 'CLEAR_DUNGEON', 1, 'story_ch3_elder_forest', 4800, 160, 2200, 5, 0, 'dungeon:story_ch3_elder_forest'],
            ['q_story_ch4', 'บทที่ 4: กบฏหอคอยจักรกลลอยฟ้า', 'บุกยึดหอคอยลอยฟ้าและหยุดยั้งจักรกล โอเมก้าไททัน 1 ครั้ง', 'MAIN', 'CLEAR_DUNGEON', 1, 'story_ch4_sky_citadel', 6500, 220, 3200, 6, 0, 'dungeon:story_ch4_sky_citadel'],
            ['q_story_ch5', 'บทที่ 5: พิธีกรรมจันทราสีเลือด', 'ขัดขวางจอมมารเงาจันทรา มัลคอร์ ไม่ให้ปลุกผนึกหายนะ 1 ครั้ง', 'MAIN', 'CLEAR_DUNGEON', 1, 'story_ch5_blood_temple', 9000, 300, 4500, 8, 0, 'dungeon:story_ch5_blood_temple'],
            ['q_story_ch6', 'บทที่ 6: มหาสงครามบัลลังก์บรรพกาล', 'พิชิตเทพมังกรบรรพกาล บาฮามุท เพื่อกอบกู้อาณาจักร 1 ครั้ง', 'MAIN', 'CLEAR_DUNGEON', 1, 'story_ch6_celestial_throne', 15000, 500, 8000, 12, 0, 'dungeon:story_ch6_celestial_throne'],

            // DAILY QUESTS (Reset 00:00, 5 x 20 pts = 100 Activity Points)
            ['q_daily_login', 'รายงานตัวนักรบประจำวัน', 'ล็อกอินเข้าสู่เกม Pixel Legends Online ประจำวันนี้', 'DAILY', 'DAILY_LOGIN', 1, null, 500, 20, 200, 1, 20, ''],
            ['q_daily_pvp2', 'เจ้าสังเวียนรายวัน', 'ชนะการประลองโหมด PvP ครบ 2 ครั้งในวันนี้', 'DAILY', 'WIN_PVP', 2, null, 1000, 40, 400, 2, 20, 'arena'],
            ['q_daily_dgn2', 'ผู้พิชิตดันเจี้ยนรายวัน', 'ลงดันเจี้ยนและผ่านด่านใดก็ได้ครบ 2 ครั้งในวันนี้', 'DAILY', 'CLEAR_DUNGEON', 2, null, 1000, 40, 450, 2, 20, 'dungeon'],
            ['q_daily_enh1', 'ตีบวกเสริมพลังประจำวัน', 'กดตีบวกอุปกรณ์ที่โรงตีเหล็กอย่างน้อย 1 ครั้ง', 'DAILY', 'ENHANCE_ATTEMPT', 1, null, 700, 25, 250, 2, 20, 'blacksmith'],
            ['q_daily_market1', 'พ่อค้าและนักประมูล', 'ซื้อไอเทมในร้านค้าหรือเข้าร่วมประมูลที่ลานประมูล 1 ครั้ง', 'DAILY', 'SPEND_GOLD', 1, null, 800, 30, 300, 1, 20, 'auction'],

            // BOSS BOUNTIES (6 New Bosses)
            ['q_bounty_queen_ant', 'ล่าค่าหัว: จักรพรรดิมดเพลิง คาร์มิน', 'สังหารบอส Queen Ant Carmin ในรังมดใต้พิภพ 1 ครั้ง', 'BOUNTY', 'KILL_BOSS', 1, 'boss_queen_ant', 3000, 120, 1200, 4, 0, 'dungeon:story_ch1_ant_nest'],
            ['q_bounty_pirate_king', 'ล่าค่าหัว: ราชันย์โจรสลัด บาร์บอสซ่า', 'สังหารบอส Ironbeard Pirate King ในอ่าวเรืออับปาง 1 ครั้ง', 'BOUNTY', 'KILL_BOSS', 1, 'boss_pirate_king', 4500, 160, 1800, 5, 0, 'dungeon:story_ch2_sunken_bay'],
            ['q_bounty_forest_queen', 'ล่าค่าหัว: ราชินีภูตพฤกษา ซิลวาเนีย', 'สังหารบอส Sylphina Forest Queen ในป่าต้องห้ามเอลเดอร์ 1 ครั้ง', 'BOUNTY', 'KILL_BOSS', 1, 'boss_forest_queen', 6000, 220, 2500, 6, 0, 'dungeon:story_ch3_elder_forest'],
            ['q_bounty_mecha_titan', 'ล่าค่าหัว: จักรกลสังหาร โอเมก้าไททัน', 'สังหารบอส Omega Mecha Titan ในหอคอยจักรกลลอยฟ้า 1 ครั้ง', 'BOUNTY', 'KILL_BOSS', 1, 'boss_mecha_titan', 8500, 280, 3600, 8, 0, 'dungeon:story_ch4_sky_citadel'],
            ['q_bounty_shadow_lord', 'ล่าค่าหัว: จอมมารเงาจันทรา มัลคอร์', 'สังหารบอส Shadow Lord Malakor ในวิหารจันทราสีเลือด 1 ครั้ง', 'BOUNTY', 'KILL_BOSS', 1, 'boss_shadow_lord', 12000, 380, 5000, 10, 0, 'dungeon:story_ch5_blood_temple'],
            ['q_bounty_bahamut', 'ล่าค่าหัวตำนาน: เทพมังกร บาฮามุท', 'สังหารบอส Primordial Dragon Bahamut ที่บัลลังก์สวรรค์ล่มสลาย 1 ครั้ง', 'BOUNTY', 'KILL_BOSS', 1, 'boss_bahamut', 20000, 600, 10000, 15, 0, 'dungeon:story_ch6_celestial_throne'],

            // ACHIEVEMENTS (Long-term milestones)
            ['q_ach_lv20', 'นักรบผู้ช่ำชอง (Lv.20)', 'พัฒนาเลเวลตัวละครของคุณให้ถึงเลเวล 20', 'ACHIEVEMENT', 'REACH_LEVEL', 20, null, 5000, 200, 1500, 5, 0, 'dungeon'],
            ['q_ach_lv50', 'ตำนานแห่งอาณาจักร (Lv.50)', 'พัฒนาเลเวลตัวละครของคุณให้ถึงเลเวล 50', 'ACHIEVEMENT', 'REACH_LEVEL', 50, null, 20000, 600, 5000, 12, 0, 'dungeon'],
            ['q_ach_fc10k', 'พลังรบทะลุหมื่น (FC 10,000+)', 'เสริมแกร่งอุปกรณ์และสัตว์เลี้ยงจนพลังรบ FC ถึง 10,000', 'ACHIEVEMENT', 'REACH_FC', 10000, null, 8000, 250, 2000, 6, 0, 'blacksmith'],
            ['q_ach_pvp10', 'จ้าวยุทธภพสังเวียน (ชนะ 10 ครั้ง)', 'สะสมชัยชนะในโหมดต่อสู้ครบ 10 ครั้ง', 'ACHIEVEMENT', 'TOTAL_WINS', 10, null, 10000, 300, 3000, 8, 0, 'arena'],
            ['q_ach_vip1', 'เกียรติยศสมาชิก VIP', 'ปลดล็อกสิทธิ์ VIP ตั้งแต่ระดับ VIP 1 ขึ้นไป', 'ACHIEVEMENT', 'REACH_VIP', 1, null, 5000, 150, 1000, 4, 0, 'vip'],
        ];

        $ins = $pdo->prepare("
            INSERT IGNORE INTO quests (
                code, title, description, category, condition_type, quest_type,
                target_count, target_id, rewards_json, reward_gold, reward_gems, reward_exp,
                reward_item_id, reward_item_qty, is_daily, is_active, activity_points, go_target
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
        ");
        foreach ($catalog as $q) {
            [$code, $title, $desc, $cat, $cond, $cnt, $tid, $gold, $gems, $exp, $iqty, $apts, $go] = $q;
            $rItems = ($stoneId > 0 && $iqty > 0) ? [['item_id' => $stoneId, 'qty' => $iqty]] : [];
            $rJson = json_encode(['gold' => $gold, 'diamond' => $gems, 'exp' => $exp, 'items' => $rItems], JSON_UNESCAPED_UNICODE);
            $ins->execute([
                $code, $title, $desc, $cat, $cond, $cond,
                $cnt, $tid, $rJson, $gold, $gems, $exp,
                $stoneId > 0 ? $stoneId : null, $iqty,
                $cat === 'DAILY' ? 1 : 0, $apts, $go !== '' ? $go : null,
            ]);
        }
    } catch (Throwable $e) {
    }
}
