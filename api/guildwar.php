<?php
declare(strict_types=1);

/**
 * Pixel Legends Online - Guild War & Guild Hall (GvG)
 * Party matchmaking, real combat reporting, applications/invites, emblems, notice, rename card & shop.
 */
require_once __DIR__ . '/_helpers.php';

$pdo = getDB();

function gwEnsureTables(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS guild_war_scores (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id INT NOT NULL,
            week_start DATE NOT NULL,
            points INT NOT NULL DEFAULT 0,
            exp_gained INT NOT NULL DEFAULT 0,
            wins INT NOT NULL DEFAULT 0,
            losses INT NOT NULL DEFAULT 0,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uniq_gw_week (guild_id, week_start),
            INDEX idx_gw_points (week_start, points)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS guild_war_matches (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id INT NOT NULL,
            char_id INT NOT NULL,
            mode VARCHAR(8) NOT NULL DEFAULT '2v2',
            opponent_name VARCHAR(80) NOT NULL,
            result ENUM('win','lose') NOT NULL,
            points INT NOT NULL DEFAULT 0,
            tokens INT NOT NULL DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_gwm_guild (guild_id, id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS guild_war_shop (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            item_id INT NULL,
            item_code VARCHAR(60) NOT NULL,
            name VARCHAR(120) NOT NULL,
            description VARCHAR(255) NOT NULL DEFAULT '',
            icon VARCHAR(120) NOT NULL DEFAULT 'images/icon_trophy.png',
            cost_tokens INT NOT NULL DEFAULT 10,
            stock INT NOT NULL DEFAULT 99,
            UNIQUE KEY uniq_gw_shop_item (item_code)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS guild_war_parties (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id INT NOT NULL,
            mode VARCHAR(8) NOT NULL DEFAULT '2v2',
            character_id INT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uniq_gwp_char (character_id),
            INDEX idx_gwp_guild (guild_id, mode)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS guild_applications (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id INT NOT NULL,
            character_id INT NOT NULL,
            status ENUM('pending','accepted','rejected') NOT NULL DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uniq_ga_req (guild_id, character_id),
            INDEX idx_ga_guild (guild_id, status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS guild_invites (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            guild_id INT NOT NULL,
            inviter_char_id INT NOT NULL,
            target_char_id INT NOT NULL,
            status ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uniq_gi_req (guild_id, target_char_id),
            INDEX idx_gi_target (target_char_id, status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $cols = [];
    foreach ($pdo->query('SHOW COLUMNS FROM characters')->fetchAll() as $c) $cols[$c['Field']] = true;
    if (!isset($cols['guild_war_tokens'])) {
        $pdo->exec('ALTER TABLE characters ADD COLUMN guild_war_tokens INT NOT NULL DEFAULT 0');
    }

    $gCols = [];
    foreach ($pdo->query('SHOW COLUMNS FROM guilds')->fetchAll() as $c) $gCols[$c['Field']] = true;
    if (!isset($gCols['emblem_id'])) {
        $pdo->exec('ALTER TABLE guilds ADD COLUMN emblem_id TINYINT NOT NULL DEFAULT 1');
    }

    $shopCols = [];
    foreach ($pdo->query('SHOW COLUMNS FROM guild_war_shop')->fetchAll() as $c) $shopCols[$c['Field']] = true;
    if (!isset($shopCols['item_id'])) {
        $pdo->exec('ALTER TABLE guild_war_shop ADD COLUMN item_id INT NULL AFTER id');
    }

    // Ensure real rename card exists in items table
    $pdo->exec("
        INSERT IGNORE INTO items (code, name, description, category, rarity, base_hp, base_atk, buy_gold, buy_gems, sell_gold, is_shop, pixel_sprite)
        VALUES ('item_rename_guild', 'บัตรเปลี่ยนชื่อกิลด์', 'ใช้สำหรับเปลี่ยนชื่อกิลด์ในหอเกียรติยศกิลด์ (ใช้ 1 ใบต่อครั้ง)', 'consumable', 'epic', 0, 0, 0, 150, 0, 1, 'images/icon_guild.png')
    ");

    seedGuildWarShop($pdo);
    seedDefaultGuilds($pdo);
}

function seedDefaultGuilds(PDO $pdo): void
{
    try {
        $gCount = (int) $pdo->query('SELECT COUNT(*) FROM guilds')->fetchColumn();
        if ($gCount >= 3) return;
        $defaults = [
            ['Legion of Ash', 'ASH', 4, 3400, 125000, 'ยินดีต้อนรับนักรบเปลวไฟ! เปิดรับสมาชิกทุกสาย', 1],
            ['Silver Fang', 'SLV', 3, 2200, 88000, 'กิลด์สายลุยดันเจี้ยนและสงครามกิลด์ 2v2 / 3v3', 2],
            ['Crimson Oath', 'CRM', 3, 2600, 96000, 'ร่วมสาบานสู่ชัยชนะแห่ง Pixel Legends!', 3],
            ['Storm Wardens', 'STM', 2, 1400, 52000, 'เปิดรับผู้เล่นใหม่ ใจดี ช่วยกันลงด่านบอสทุกวัน', 4],
        ];
        $week = gwWeekStart();
        $insG = $pdo->prepare('INSERT IGNORE INTO guilds (name, tag, leader_char_id, level, exp, funds_gold, notice, emblem_id) VALUES (?,?,0,?,?,?,?,?)');
        $insS = $pdo->prepare('INSERT IGNORE INTO guild_war_scores (guild_id, week_start, points, exp_gained, wins, losses) VALUES (?,?,?,?,?,?)');
        foreach ($defaults as $idx => [$name, $tag, $lv, $exp, $funds, $notice, $emblem]) {
            $insG->execute([$name, $tag, $lv, $exp, $funds, $notice, $emblem]);
            $gid = (int) $pdo->lastInsertId();
            if ($gid > 0) {
                $insS->execute([$gid, $week, 120 - ($idx * 18), $exp, 6 - $idx, 1 + $idx]);
            }
        }
    } catch (Throwable $e) {
        // Ignore if schema differs
    }
}

function seedGuildWarShop(PDO $pdo): void
{
    // Remove legacy placeholder codes if present
    $pdo->exec("DELETE FROM guild_war_shop WHERE item_code LIKE 'guild_item_%'");
    $count = (int) $pdo->query('SELECT COUNT(*) AS n FROM guild_war_shop')->fetch()['n'];
    if ($count > 0) return;

    $catalog = [
        ['stone_enhance_basic', 25, 'assets/sprites/items/stone_enhance_basic.png'],
        ['stone_atk_1', 35, 'assets/sprites/items/stone_atk_1.png'],
        ['cons_lucky_charm', 45, 'assets/sprites/items/cons_lucky_charm.png'],
        ['item_rename_guild', 80, 'images/icon_guild.png'],
        ['ring_emperor_gold', 150, 'assets/sprites/items/ring_emperor_gold.png'],
        ['cloth_phoenix_vest', 180, 'assets/sprites/items/cloth_phoenix_vest.png'],
        ['wing_angel_flame', 220, 'assets/sprites/items/wing_angel_flame.png'],
    ];
    $findStmt = $pdo->prepare('SELECT id, code, name, description, pixel_sprite FROM items WHERE code = ? LIMIT 1');
    $ins = $pdo->prepare('INSERT IGNORE INTO guild_war_shop (item_id, item_code, name, description, icon, cost_tokens) VALUES (?,?,?,?,?,?)');
    foreach ($catalog as [$code, $cost, $fallbackIcon]) {
        $findStmt->execute([$code]);
        $row = $findStmt->fetch();
        if (!$row) continue;
        $icon = !empty($row['pixel_sprite']) ? (string) $row['pixel_sprite'] : $fallbackIcon;
        $ins->execute([(int) $row['id'], $row['code'], $row['name'], (string) $row['description'], $icon, $cost]);
    }
}

gwEnsureTables($pdo);

function gwWeekStart(): string
{
    $d = new DateTimeImmutable('now', new DateTimeZone('Asia/Bangkok'));
    return $d->modify('monday this week')->format('Y-m-d');
}

function gwGuildOf(PDO $pdo, int $charId): ?array
{
    $stmt = $pdo->prepare('SELECT g.*, gm.role AS my_role FROM guild_members gm JOIN guilds g ON g.id = gm.guild_id WHERE gm.character_id = ? LIMIT 1');
    $stmt->execute([$charId]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function gwEmblemPath(array $guild): string
{
    $eid = (int) ($guild['emblem_id'] ?? 0);
    if ($eid < 1 || $eid > 8) {
        $eid = (((int) $guild['id']) % 8) + 1;
    }
    return 'assets/ui/arena/guild_emblem_' . $eid . '.png';
}

function gwRank(PDO $pdo, int $guildId, string $week): ?int
{
    $rows = $pdo->prepare('SELECT guild_id FROM guild_war_scores WHERE week_start = ? ORDER BY points DESC, wins DESC LIMIT 200');
    $rows->execute([$week]);
    $i = 1;
    foreach ($rows->fetchAll() as $r) {
        if ((int) $r['guild_id'] === $guildId) return $i;
        $i++;
    }
    return null;
}

function gwAddScore(PDO $pdo, int $guildId, int $points, int $exp, bool $win): void
{
    $week = gwWeekStart();
    $pdo->prepare('INSERT INTO guild_war_scores (guild_id, week_start, points, exp_gained, wins, losses) VALUES (?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE points = points + VALUES(points), exp_gained = exp_gained + VALUES(exp_gained),
        wins = wins + VALUES(wins), losses = losses + VALUES(losses)')
        ->execute([$guildId, $week, $points, $exp, $win ? 1 : 0, $win ? 0 : 1]);
    $pdo->prepare('UPDATE guilds SET exp = exp + ? WHERE id = ?')->execute([$exp, $guildId]);
    $pdo->prepare('UPDATE guilds SET level = GREATEST(1, FLOOR(exp / 1000) + 1) WHERE id = ?')->execute([$guildId]);
}

function gwLoadParty(PDO $pdo, int $guildId): array
{
    $stmt = $pdo->prepare('
        SELECT p.mode, c.id AS char_id, c.name, c.level, c.power_rating, c.gender, c.skin_color, c.hair_color, c.hair_style,
               c.fashion_body, c.fashion_head, c.fashion_weapon, gm.role
        FROM guild_war_parties p
        JOIN characters c ON c.id = p.character_id
        LEFT JOIN guild_members gm ON gm.character_id = c.id AND gm.guild_id = p.guild_id
        WHERE p.guild_id = ?
        ORDER BY p.id ASC
    ');
    $stmt->execute([$guildId]);
    return $stmt->fetchAll();
}

$input = readJsonInput();
$action = strtolower((string) ($_GET['action'] ?? $input['action'] ?? 'overview'));
$week = gwWeekStart();

try {
    switch ($action) {
        case 'guild_war':
        case 'overview': {
            $char = requireCharacter($pdo);
            $charId = (int) $char['id'];
            $guild = gwGuildOf($pdo, $charId);
            $tokens = (int) ($pdo->query('SELECT guild_war_tokens FROM characters WHERE id = ' . $charId)->fetch()['guild_war_tokens'] ?? 0);

            $lb = $pdo->prepare("
                SELECT g.id, g.name, g.tag, g.level, g.exp, g.emblem_id, s.points, s.wins, s.losses
                FROM guild_war_scores s JOIN guilds g ON g.id = s.guild_id
                WHERE s.week_start = ? ORDER BY s.points DESC, s.wins DESC LIMIT 20
            ");
            $lb->execute([$week]);
            $leaderboard = [];
            $rank = 1;
            foreach ($lb->fetchAll() as $r) {
                $leaderboard[] = [
                    'rank' => $rank++,
                    'guild_id' => (int) $r['id'],
                    'name' => $r['name'],
                    'tag' => $r['tag'],
                    'level' => (int) $r['level'],
                    'points' => (int) $r['points'],
                    'wins' => (int) $r['wins'],
                    'losses' => (int) $r['losses'],
                    'emblem' => gwEmblemPath($r),
                    'is_mine' => $guild && (int) $guild['id'] === (int) $r['id'],
                ];
            }

            $members = [];
            $applications = [];
            $party = [];
            $recent = [];
            $publicGuilds = [];
            $myInvites = [];

            if ($guild) {
                $gid = (int) $guild['id'];
                $ms = $pdo->prepare('
                    SELECT c.id, c.name, c.level, c.power_rating, gm.role, gm.contribution
                    FROM guild_members gm JOIN characters c ON c.id = gm.character_id
                    WHERE gm.guild_id = ? ORDER BY FIELD(gm.role, "leader","officer","member"), c.power_rating DESC
                ');
                $ms->execute([$gid]);
                foreach ($ms->fetchAll() as $m) {
                    $members[] = [
                        'char_id' => (int) $m['id'],
                        'name' => $m['name'],
                        'level' => (int) $m['level'],
                        'fc' => (int) $m['power_rating'],
                        'role' => $m['role'],
                        'contribution' => (int) $m['contribution'],
                    ];
                }
                $rs = $pdo->prepare('SELECT * FROM guild_war_matches WHERE guild_id = ? ORDER BY id DESC LIMIT 10');
                $rs->execute([$gid]);
                $recent = $rs->fetchAll();
                $party = gwLoadParty($pdo, $gid);

                if (in_array((string) ($guild['my_role'] ?? ''), ['leader', 'officer'], true)) {
                    $appStmt = $pdo->prepare("
                        SELECT ga.id, ga.character_id, c.name, c.level, c.power_rating, ga.created_at
                        FROM guild_applications ga
                        JOIN characters c ON c.id = ga.character_id
                        WHERE ga.guild_id = ? AND ga.status = 'pending'
                        ORDER BY ga.id DESC LIMIT 30
                    ");
                    $appStmt->execute([$gid]);
                    $applications = $appStmt->fetchAll();
                }
            } else {
                $pgStmt = $pdo->query("
                    SELECT g.id, g.name, g.tag, g.level, g.emblem_id, g.notice, COUNT(gm.id) AS member_count,
                           EXISTS(SELECT 1 FROM guild_applications ga WHERE ga.guild_id = g.id AND ga.character_id = {$charId} AND ga.status = 'pending') AS applied
                    FROM guilds g
                    LEFT JOIN guild_members gm ON gm.guild_id = g.id
                    GROUP BY g.id
                    ORDER BY g.level DESC, member_count DESC LIMIT 30
                ");
                foreach ($pgStmt->fetchAll() as $pg) {
                    $publicGuilds[] = [
                        'id' => (int) $pg['id'],
                        'name' => $pg['name'],
                        'tag' => $pg['tag'],
                        'level' => (int) $pg['level'],
                        'member_count' => (int) $pg['member_count'],
                        'notice' => (string) ($pg['notice'] ?? ''),
                        'emblem' => gwEmblemPath($pg),
                        'applied' => (bool) $pg['applied'],
                    ];
                }
                $invStmt = $pdo->prepare("
                    SELECT gi.id, gi.guild_id, g.name AS guild_name, g.tag, g.level, c.name AS inviter_name
                    FROM guild_invites gi
                    JOIN guilds g ON g.id = gi.guild_id
                    JOIN characters c ON c.id = gi.inviter_char_id
                    WHERE gi.target_char_id = ? AND gi.status = 'pending'
                    ORDER BY gi.id DESC LIMIT 10
                ");
                $invStmt->execute([$charId]);
                $myInvites = $invStmt->fetchAll();
            }

            $shop = [];
            foreach ($pdo->query('SELECT * FROM guild_war_shop ORDER BY cost_tokens ASC')->fetchAll() as $s) {
                $shop[] = [
                    'id' => (int) $s['id'],
                    'item_id' => (int) ($s['item_id'] ?? 0),
                    'code' => $s['item_code'],
                    'name' => $s['name'],
                    'description' => $s['description'],
                    'icon' => $s['icon'],
                    'cost' => (int) $s['cost_tokens'],
                    'stock' => (int) $s['stock'],
                ];
            }

            jsonResponse([
                'ok' => true,
                'success' => true,
                'week' => $week,
                'guild' => $guild ? [
                    'id' => (int) $guild['id'],
                    'name' => $guild['name'],
                    'tag' => $guild['tag'],
                    'level' => (int) $guild['level'],
                    'exp' => (int) $guild['exp'],
                    'exp_next' => max(1000, ((int) $guild['level']) * 1000),
                    'funds_gold' => (int) $guild['funds_gold'],
                    'notice' => $guild['notice'],
                    'emblem_id' => (int) ($guild['emblem_id'] ?? 1),
                    'emblem' => gwEmblemPath($guild),
                    'my_role' => (string) ($guild['my_role'] ?? 'member'),
                    'is_leader' => (int) $guild['leader_char_id'] === $charId,
                    'rank' => gwRank($pdo, (int) $guild['id'], $week),
                ] : null,
                'tokens' => $tokens,
                'leaderboard' => $leaderboard,
                'members' => $members,
                'recent' => $recent,
                'party' => $party,
                'applications' => $applications,
                'public_guilds' => $publicGuilds,
                'my_invites' => $myInvites,
                'shop' => $shop,
            ]);
        }

        case 'party_join': {
            $char = requireCharacter($pdo);
            $guild = gwGuildOf($pdo, (int) $char['id']);
            if (!$guild) jsonError('คุณต้องสังกัดกิลด์ก่อน', 400);
            $mode = strtolower((string) ($input['mode'] ?? '2v2')) === '3v3' ? '3v3' : '2v2';
            $pdo->prepare('INSERT INTO guild_war_parties (guild_id, mode, character_id) VALUES (?,?,?)
                ON DUPLICATE KEY UPDATE guild_id = VALUES(guild_id), mode = VALUES(mode)')
                ->execute([(int) $guild['id'], $mode, (int) $char['id']]);
            jsonResponse(['ok' => true, 'success' => true, 'party' => gwLoadParty($pdo, (int) $guild['id']), 'message' => "เข้าร่วมปาร์ตี้สงครามกิลด์ {$mode} แล้ว"]);
        }

        case 'party_leave': {
            $char = requireCharacter($pdo);
            $pdo->prepare('DELETE FROM guild_war_parties WHERE character_id = ?')->execute([(int) $char['id']]);
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'ออกจากปาร์ตี้แล้ว']);
        }

        case 'party_start': {
            $char = requireCharacter($pdo);
            $guild = gwGuildOf($pdo, (int) $char['id']);
            if (!$guild) jsonError('คุณต้องสังกัดกิลด์ก่อนเข้าสู่สงครามกิลด์', 400);
            $mode = strtolower((string) ($input['mode'] ?? '2v2')) === '3v3' ? '3v3' : '2v2';
            $teamSize = $mode === '3v3' ? 3 : 2;
            $gid = (int) $guild['id'];
            $party = gwLoadParty($pdo, $gid);

            // Ensure current player is in blue team
            $blue = [];
            $seenIds = [];
            foreach ($party as $p) {
                if (count($blue) >= $teamSize) break;
                $seenIds[(int) $p['char_id']] = true;
                $blue[] = [
                    'user_id' => (int) $p['char_id'],
                    'char_id' => (int) $p['char_id'],
                    'name' => $p['name'],
                    'display_name' => $p['name'],
                    'level' => (int) $p['level'],
                    'combat_power' => (int) $p['power_rating'],
                    'gender' => $p['gender'] ?? 'male',
                    'skin_color' => $p['skin_color'] ?? '#f1c27d',
                    'hair_color' => $p['hair_color'] ?? '#1e1b18',
                    'hair_style' => (int) ($p['hair_style'] ?? 1),
                    'fashion_body' => $p['fashion_body'] ?? 'body_villager',
                    'fashion_head' => $p['fashion_head'] ?? 'head_hero',
                    'fashion_weapon' => $p['fashion_weapon'] ?? 'cannon',
                    'isBot' => ((int) $p['char_id'] !== (int) $char['id']),
                ];
            }
            if (empty($seenIds[(int) $char['id']])) {
                array_unshift($blue, [
                    'user_id' => (int) $char['id'],
                    'char_id' => (int) $char['id'],
                    'name' => $char['name'],
                    'display_name' => $char['name'],
                    'level' => (int) $char['level'],
                    'combat_power' => (int) ($char['power_rating'] ?? 1500),
                    'gender' => $char['gender'] ?? 'male',
                    'skin_color' => $char['skin_color'] ?? '#f1c27d',
                    'hair_color' => $char['hair_color'] ?? '#1e1b18',
                    'hair_style' => (int) ($char['hair_style'] ?? 1),
                    'fashion_body' => $char['fashion_body'] ?? 'body_villager',
                    'fashion_head' => $char['fashion_head'] ?? 'head_hero',
                    'fashion_weapon' => $char['fashion_weapon'] ?? 'cannon',
                    'isBot' => false,
                ]);
                $blue = array_slice($blue, 0, $teamSize);
            }
            while (count($blue) < $teamSize) {
                $idx = count($blue) + 1;
                $blue[] = [
                    'user_id' => 9000 + $idx,
                    'name' => $guild['tag'] . ' Ally#' . $idx,
                    'display_name' => $guild['tag'] . ' Ally#' . $idx,
                    'level' => max(1, (int) $char['level']),
                    'combat_power' => (int) ($char['power_rating'] ?? 1500),
                    'isBot' => true,
                ];
            }

            // Pick a rival guild from DB or fallback
            $rvStmt = $pdo->prepare('SELECT id, name, tag, level FROM guilds WHERE id <> ? ORDER BY RAND() LIMIT 1');
            $rvStmt->execute([$gid]);
            $rivalGuild = $rvStmt->fetch();
            $rivalName = $rivalGuild ? ($rivalGuild['name'] . ' [' . $rivalGuild['tag'] . ']') : ('Crimson Oath #' . random_int(10, 99));
            $red = [];
            for ($i = 0; $i < $teamSize; $i++) {
                $red[] = [
                    'user_id' => -100 - $i,
                    'name' => ($rivalGuild ? $rivalGuild['tag'] : 'Rival') . ' Guard#' . ($i + 1),
                    'display_name' => ($rivalGuild ? $rivalGuild['tag'] : 'Rival') . ' Guard#' . ($i + 1),
                    'level' => max(1, (int) $char['level'] + random_int(-1, 2)),
                    'combat_power' => max(1000, (int) round(((int) ($char['power_rating'] ?? 1500)) * 0.95)),
                    'isBot' => true,
                ];
            }
            jsonResponse([
                'ok' => true,
                'success' => true,
                'mode' => $mode,
                'opponent' => $rivalName,
                'teams' => ['blue' => $blue, 'red' => $red],
            ]);
        }

        case 'battle_finish':
        case 'battle': {
            $char = requireCharacter($pdo);
            $guild = gwGuildOf($pdo, (int) $char['id']);
            if (!$guild) jsonError('คุณต้องสังกัดกิลด์ก่อนเข้าสู่สงครามกิลด์', 400);
            $mode = strtolower((string) ($input['mode'] ?? '2v2')) === '3v3' ? '3v3' : '2v2';
            $rival = trim((string) ($input['opponent'] ?? 'Rival Guild')) ?: 'Rival Guild';
            $win = !empty($input['win']) || (($input['result'] ?? '') === 'win');

            $points = $win ? (24 + ($mode === '3v3' ? 8 : 4)) : 5;
            $tokens = $win ? ($mode === '3v3' ? 14 : 10) : 3;
            $exp = $win ? 120 : 35;

            gwAddScore($pdo, (int) $guild['id'], $points, $exp, $win);
            $pdo->prepare('UPDATE characters SET guild_war_tokens = guild_war_tokens + ? WHERE id = ?')->execute([$tokens, (int) $char['id']]);
            $pdo->prepare('INSERT INTO guild_war_matches (guild_id, char_id, mode, opponent_name, result, points, tokens) VALUES (?,?,?,?,?,?,?)')
                ->execute([(int) $guild['id'], (int) $char['id'], $mode, $rival, $win ? 'win' : 'lose', $points, $tokens]);
            $pdo->prepare('DELETE FROM guild_war_parties WHERE guild_id = ?')->execute([(int) $guild['id']]);

            jsonResponse([
                'ok' => true,
                'success' => true,
                'result' => $win ? 'win' : 'lose',
                'mode' => $mode,
                'opponent' => $rival,
                'points' => $points,
                'tokens' => $tokens,
                'exp' => $exp,
                'message' => $win
                    ? "ชนะสงครามกิลด์ {$mode}! ได้รับ {$points} แต้ม, EXP กิลด์ {$exp} และ {$tokens} เหรียญตรา"
                    : "แพ้สงครามกิลด์ {$mode} ได้รับ {$points} แต้ม และ {$tokens} เหรียญตราปลอบใจ",
            ]);
        }

        case 'apply_guild': {
            $char = requireCharacter($pdo);
            $charId = (int) $char['id'];
            if (gwGuildOf($pdo, $charId)) jsonError('คุณสังกัดกิลด์อยู่แล้ว', 400);
            $guildId = (int) ($input['guild_id'] ?? 0);
            $g = $pdo->prepare('SELECT id, name FROM guilds WHERE id = ? LIMIT 1');
            $g->execute([$guildId]);
            $gRow = $g->fetch();
            if (!$gRow) jsonError('ไม่พบกิลด์ที่ต้องการสมัคร', 404);
            $pdo->prepare("INSERT INTO guild_applications (guild_id, character_id, status) VALUES (?,?,'pending')
                ON DUPLICATE KEY UPDATE status = 'pending'")
                ->execute([$guildId, $charId]);
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'ส่งคำขอเข้าร่วมกิลด์ ' . $gRow['name'] . ' แล้ว']);
        }

        case 'handle_application': {
            $char = requireCharacter($pdo);
            $guild = gwGuildOf($pdo, (int) $char['id']);
            if (!$guild || !in_array((string) ($guild['my_role'] ?? ''), ['leader', 'officer'], true)) {
                jsonError('เฉพาะหัวหน้ากิลด์หรือรองหัวหน้าเท่านั้น', 403);
            }
            $appId = (int) ($input['application_id'] ?? 0);
            $decision = ($input['decision'] ?? '') === 'accept' ? 'accepted' : 'rejected';
            $stmt = $pdo->prepare("SELECT * FROM guild_applications WHERE id = ? AND guild_id = ? AND status = 'pending' LIMIT 1");
            $stmt->execute([$appId, (int) $guild['id']]);
            $app = $stmt->fetch();
            if (!$app) jsonError('ไม่พบคำขอเข้าร่วมนี้', 404);

            $pdo->prepare('UPDATE guild_applications SET status = ? WHERE id = ?')->execute([$decision, $appId]);
            if ($decision === 'accepted') {
                $targetId = (int) $app['character_id'];
                if (!gwGuildOf($pdo, $targetId)) {
                    $pdo->prepare("INSERT IGNORE INTO guild_members (guild_id, character_id, role) VALUES (?,?,'member')")->execute([(int) $guild['id'], $targetId]);
                    $pdo->prepare('UPDATE characters SET guild_id = ? WHERE id = ?')->execute([(int) $guild['id'], $targetId]);
                }
            }
            jsonResponse(['ok' => true, 'success' => true, 'message' => $decision === 'accepted' ? 'รับสมาชิกเข้ากิลด์แล้ว' : 'ปฏิเสธคำขอแล้ว']);
        }

        case 'invite_player': {
            $char = requireCharacter($pdo);
            $guild = gwGuildOf($pdo, (int) $char['id']);
            if (!$guild || !in_array((string) ($guild['my_role'] ?? ''), ['leader', 'officer'], true)) {
                jsonError('เฉพาะหัวหน้ากิลด์หรือรองหัวหน้าเท่านั้น', 403);
            }
            $targetName = trim((string) ($input['name'] ?? ''));
            if ($targetName === '') jsonError('กรุณาระบุชื่อตัวละคร', 400);
            $st = $pdo->prepare('SELECT id, name, guild_id FROM characters WHERE name = ? LIMIT 1');
            $st->execute([$targetName]);
            $target = $st->fetch();
            if (!$target) jsonError('ไม่พบผู้เล่นชื่อ ' . $targetName, 404);
            if (!empty($target['guild_id'])) jsonError('ผู้เล่นนี้มีกิลด์อยู่แล้ว', 400);
            $pdo->prepare("INSERT INTO guild_invites (guild_id, inviter_char_id, target_char_id, status) VALUES (?,?,?,'pending')
                ON DUPLICATE KEY UPDATE status = 'pending', inviter_char_id = VALUES(inviter_char_id)")
                ->execute([(int) $guild['id'], (int) $char['id'], (int) $target['id']]);
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'ส่งคำเชิญถึง ' . $target['name'] . ' แล้ว']);
        }

        case 'respond_invite': {
            $char = requireCharacter($pdo);
            $charId = (int) $char['id'];
            $invId = (int) ($input['invite_id'] ?? 0);
            $accept = !empty($input['accept']);
            $st = $pdo->prepare("SELECT * FROM guild_invites WHERE id = ? AND target_char_id = ? AND status = 'pending' LIMIT 1");
            $st->execute([$invId, $charId]);
            $inv = $st->fetch();
            if (!$inv) jsonError('ไม่พบคำเชิญเข้ากิลด์', 404);
            $pdo->prepare('UPDATE guild_invites SET status = ? WHERE id = ?')->execute([$accept ? 'accepted' : 'declined', $invId]);
            if ($accept && !gwGuildOf($pdo, $charId)) {
                $pdo->prepare("INSERT IGNORE INTO guild_members (guild_id, character_id, role) VALUES (?,?,'member')")->execute([(int) $inv['guild_id'], $charId]);
                $pdo->prepare('UPDATE characters SET guild_id = ? WHERE id = ?')->execute([(int) $inv['guild_id'], $charId]);
            }
            jsonResponse(['ok' => true, 'success' => true, 'message' => $accept ? 'เข้าร่วมกิลด์สำเร็จ!' : 'ปฏิเสธคำเชิญแล้ว']);
        }

        case 'set_emblem': {
            $char = requireCharacter($pdo);
            $guild = gwGuildOf($pdo, (int) $char['id']);
            if (!$guild || !in_array((string) ($guild['my_role'] ?? ''), ['leader', 'officer'], true)) {
                jsonError('เฉพาะหัวหน้ากิลด์หรือรองหัวหน้าเท่านั้น', 403);
            }
            $eid = max(1, min(8, (int) ($input['emblem_id'] ?? 1)));
            $pdo->prepare('UPDATE guilds SET emblem_id = ? WHERE id = ?')->execute([$eid, (int) $guild['id']]);
            jsonResponse(['ok' => true, 'success' => true, 'emblem_id' => $eid, 'message' => 'เปลี่ยนตราสัญลักษณ์กิลด์แล้ว']);
        }

        case 'update_notice': {
            $char = requireCharacter($pdo);
            $guild = gwGuildOf($pdo, (int) $char['id']);
            if (!$guild || !in_array((string) ($guild['my_role'] ?? ''), ['leader', 'officer'], true)) {
                jsonError('เฉพาะหัวหน้ากิลด์หรือรองหัวหน้าเท่านั้น', 403);
            }
            $notice = mb_substr(trim((string) ($input['notice'] ?? '')), 0, 240);
            $pdo->prepare('UPDATE guilds SET notice = ? WHERE id = ?')->execute([$notice, (int) $guild['id']]);
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'อัปเดตประกาศกิลด์แล้ว']);
        }

        case 'buy': {
            $char = requireCharacter($pdo);
            $guild = gwGuildOf($pdo, (int) $char['id']);
            if (!$guild) jsonError('สินค้ากิลด์สำหรับสมาชิกกิลด์เท่านั้น', 400);
            $shopId = (int) ($input['shop_id'] ?? 0);
            $stmt = $pdo->prepare('SELECT * FROM guild_war_shop WHERE id = ?');
            $stmt->execute([$shopId]);
            $item = $stmt->fetch();
            if (!$item) jsonError('ไม่พบสินค้านี้', 404);
            $cost = (int) $item['cost_tokens'];
            $tokens = (int) ($pdo->query('SELECT guild_war_tokens FROM characters WHERE id = ' . (int) $char['id'])->fetch()['guild_war_tokens'] ?? 0);
            if ($tokens < $cost) jsonError('เหรียญตราเกียรติยศไม่พอ', 400);

            $itemStmt = $pdo->prepare('SELECT id FROM items WHERE id = ? OR code = ? LIMIT 1');
            $itemStmt->execute([(int) ($item['item_id'] ?? 0), (string) $item['item_code']]);
            $itemRow = $itemStmt->fetch();
            if (!$itemRow) jsonError('ไม่พบข้อมูลไอเทมจริงในฐานข้อมูล', 404);

            $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?,?,1,0)')
                ->execute([(int) $char['id'], (int) $itemRow['id']]);
            $pdo->prepare('UPDATE characters SET guild_war_tokens = guild_war_tokens - ? WHERE id = ?')->execute([$cost, (int) $char['id']]);
            $pdo->prepare('UPDATE guild_war_shop SET stock = GREATEST(0, stock - 1) WHERE id = ?')->execute([$shopId]);

            jsonResponse([
                'ok' => true,
                'success' => true,
                'message' => 'แลก ' . $item['name'] . ' สำเร็จ (ใช้ ' . $cost . ' เหรียญตรา)',
                'tokens' => $tokens - $cost,
            ]);
        }

        case 'rename_guild': {
            $char = requireCharacter($pdo);
            $charId = (int) $char['id'];
            $guild = gwGuildOf($pdo, $charId);
            if (!$guild) jsonError('คุณไม่ได้อยู่ในกิลด์', 400);
            if ((int) $guild['leader_char_id'] !== $charId) jsonError('เฉพาะหัวหน้ากิลด์เท่านั้น', 403);
            $newName = trim((string) ($input['name'] ?? ''));
            if (mb_strlen($newName) < 2 || mb_strlen($newName) > 40) jsonError('ชื่อกิลด์ต้องยาว 2-40 ตัวอักษร', 400);
            $dup = $pdo->prepare('SELECT id FROM guilds WHERE name = ? AND id <> ? LIMIT 1');
            $dup->execute([$newName, (int) $guild['id']]);
            if ($dup->fetch()) jsonError('ชื่อกิลด์นี้ถูกใช้แล้ว', 400);

            // Enforce >= 1 item_rename_guild in inventory (character_items, or user_inventory if exists)
            $cardStmt = $pdo->prepare("
                SELECT ci.id, ci.quantity
                FROM character_items ci
                JOIN items i ON i.id = ci.item_id
                WHERE ci.character_id = ? AND i.code = 'item_rename_guild' AND ci.quantity > 0
                ORDER BY ci.id ASC LIMIT 1
            ");
            $cardStmt->execute([$charId]);
            $card = $cardStmt->fetch();
            $usedTable = 'character_items';
            if (!$card) {
                try {
                    $uiStmt = $pdo->prepare("SELECT id, quantity FROM user_inventory WHERE (user_id = ? OR character_id = ?) AND item_code = 'item_rename_guild' AND quantity > 0 LIMIT 1");
                    $uiStmt->execute([(int) ($char['user_id'] ?? $charId), $charId]);
                    $card = $uiStmt->fetch();
                    if ($card) $usedTable = 'user_inventory';
                } catch (Throwable $e) {}
            }
            if (!$card) {
                jsonError('คุณต้องมี "บัตรเปลี่ยนชื่อกิลด์ (item_rename_guild)" อย่างน้อย 1 ใบในกระเป๋าก่อน', 400);
            }

            if ((int) $card['quantity'] > 1) {
                $pdo->prepare("UPDATE {$usedTable} SET quantity = quantity - 1 WHERE id = ?")->execute([(int) $card['id']]);
            } else {
                $pdo->prepare("DELETE FROM {$usedTable} WHERE id = ?")->execute([(int) $card['id']]);
            }
            $pdo->prepare('UPDATE guilds SET name = ? WHERE id = ?')->execute([$newName, (int) $guild['id']]);
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'ใช้บัตรเปลี่ยนชื่อกิลด์เป็น ' . $newName . ' สำเร็จ']);
        }

        case 'donate': {
            $char = requireCharacter($pdo);
            $guild = gwGuildOf($pdo, (int) $char['id']);
            if (!$guild) jsonError('คุณไม่ได้อยู่ในกิลด์', 400);
            $amount = max(100, min(1000000, (int) ($input['amount'] ?? 1000)));
            $gold = (int) ($pdo->query('SELECT gold FROM characters WHERE id = ' . (int) $char['id'])->fetch()['gold'] ?? 0);
            if ($gold < $amount) jsonError('เหรียญทองไม่พอ', 400);
            $pdo->prepare('UPDATE characters SET gold = gold - ? WHERE id = ?')->execute([$amount, (int) $char['id']]);
            $pdo->prepare('UPDATE guilds SET funds_gold = funds_gold + ? WHERE id = ?')->execute([$amount, (int) $guild['id']]);
            $pdo->prepare('UPDATE guild_members SET contribution = contribution + ? WHERE character_id = ?')->execute([$amount, (int) $char['id']]);
            gwAddScore($pdo, (int) $guild['id'], 0, (int) floor($amount / 20), false);
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'บริจาค ' . number_format($amount) . ' เหรียญเข้ากองทุนกิลด์สำเร็จ']);
        }

        case 'list': {
            requireCharacter($pdo);
            $q = trim((string) ($input['q'] ?? $_GET['q'] ?? ''));
            $sql = 'SELECT g.id, g.name, g.tag, g.level, g.exp, g.funds_gold, g.notice,
                           (SELECT COUNT(*) FROM guild_members m WHERE m.guild_id = g.id) AS member_count
                    FROM guilds g';
            $params = [];
            if ($q !== '') { $sql .= ' WHERE g.name LIKE ? OR g.tag LIKE ?'; $params = ['%' . $q . '%', '%' . $q . '%']; }
            $sql .= ' ORDER BY g.level DESC, g.exp DESC LIMIT 50';
            $st = $pdo->prepare($sql);
            $st->execute($params);
            jsonResponse(['ok' => true, 'guilds' => $st->fetchAll()]);
        }

        case 'create': {
            $char = requireCharacter($pdo);
            $cid = (int) $char['id'];
            if (gwGuildOf($pdo, $cid)) jsonError('คุณอยู่ในกิลด์แล้ว', 400);
            $name = trim((string) ($input['name'] ?? ''));
            $tag = strtoupper(trim((string) ($input['tag'] ?? '')));
            if (mb_strlen($name) < 3 || mb_strlen($name) > 40) jsonError('ชื่อกิลด์ต้องยาว 3-40 ตัวอักษร', 400);
            if ($tag === '') $tag = strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $name) ?: 'GLD', 0, 4));
            if (!preg_match('/^[A-Z0-9]{2,8}$/', $tag)) jsonError('Tag กิลด์ต้องเป็น A-Z/0-9 2-8 ตัว', 400);
            $cost = 50000;
            $gold = (int) $pdo->query('SELECT gold FROM characters WHERE id = ' . $cid)->fetchColumn();
            if ($gold < $cost) jsonError('ต้องใช้ ' . number_format($cost) . ' เหรียญทองในการสร้างกิลด์', 400);
            $pdo->beginTransaction();
            try {
                $pdo->prepare('INSERT INTO guilds (name, tag, leader_char_id) VALUES (?,?,?)')->execute([$name, $tag, $cid]);
                $gid = (int) $pdo->lastInsertId();
                $pdo->prepare('INSERT INTO guild_members (guild_id, character_id, role) VALUES (?,?,\'leader\')')->execute([$gid, $cid]);
                $pdo->prepare('UPDATE characters SET gold = gold - ? WHERE id = ?')->execute([$cost, $cid]);
                $pdo->commit();
            } catch (Throwable $e) {
                $pdo->rollBack();
                jsonError('ชื่อหรือ Tag กิลด์ซ้ำ กรุณาเปลี่ยนใหม่', 400);
            }
            jsonResponse(['ok' => true, 'success' => true, 'guild_id' => $gid, 'message' => 'ก่อตั้งกิลด์ ' . $name . ' สำเร็จ!']);
        }

        case 'join': {
            $char = requireCharacter($pdo);
            $cid = (int) $char['id'];
            if (gwGuildOf($pdo, $cid)) jsonError('คุณอยู่ในกิลด์แล้ว', 400);
            $gid = (int) ($input['guild_id'] ?? 0);
            $cnt = (int) $pdo->query('SELECT COUNT(*) FROM guild_members WHERE guild_id = ' . $gid)->fetchColumn();
            $lv = (int) $pdo->query('SELECT level FROM guilds WHERE id = ' . $gid)->fetchColumn();
            if ($lv <= 0) jsonError('ไม่พบกิลด์', 404);
            if ($cnt >= 20 + $lv * 5) jsonError('กิลด์เต็มแล้ว', 400);
            $pdo->prepare('INSERT INTO guild_members (guild_id, character_id, role) VALUES (?,?,\'member\')')->execute([$gid, $cid]);
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'เข้าร่วมกิลด์สำเร็จ']);
        }

        case 'leave': {
            $char = requireCharacter($pdo);
            $cid = (int) $char['id'];
            $guild = gwGuildOf($pdo, $cid);
            if (!$guild) jsonError('คุณไม่ได้อยู่ในกิลด์', 400);
            $gid = (int) $guild['id'];
            $pdo->prepare('DELETE FROM guild_members WHERE character_id = ?')->execute([$cid]);
            if ($guild['my_role'] === 'leader') {
                $next = $pdo->query("SELECT character_id FROM guild_members WHERE guild_id = $gid ORDER BY FIELD(role,'officer','member'), contribution DESC LIMIT 1")->fetchColumn();
                if ($next) {
                    $pdo->prepare("UPDATE guild_members SET role='leader' WHERE character_id = ?")->execute([(int) $next]);
                    $pdo->prepare('UPDATE guilds SET leader_char_id = ? WHERE id = ?')->execute([(int) $next, $gid]);
                } else {
                    $pdo->prepare('DELETE FROM guilds WHERE id = ?')->execute([$gid]);
                }
            }
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'ออกจากกิลด์เรียบร้อย']);
        }

        case 'manage_member': {
            $char = requireCharacter($pdo);
            $guild = gwGuildOf($pdo, (int) $char['id']);
            if (!$guild || !in_array($guild['my_role'], ['leader', 'officer'], true)) jsonError('ไม่มีสิทธิ์จัดการสมาชิก', 403);
            $target = (int) ($input['character_id'] ?? 0);
            $op = (string) ($input['op'] ?? '');
            $st = $pdo->prepare('SELECT role FROM guild_members WHERE character_id = ? AND guild_id = ?');
            $st->execute([$target, (int) $guild['id']]);
            $tRole = $st->fetchColumn();
            if (!$tRole || $target === (int) $char['id']) jsonError('ไม่พบสมาชิกเป้าหมาย', 404);
            if ($tRole === 'leader' || ($guild['my_role'] === 'officer' && $tRole === 'officer')) jsonError('ไม่มีสิทธิ์จัดการสมาชิกระดับนี้', 403);
            if ($op === 'kick') {
                $pdo->prepare('DELETE FROM guild_members WHERE character_id = ?')->execute([$target]);
            } elseif ($op === 'promote' && $guild['my_role'] === 'leader') {
                $pdo->prepare("UPDATE guild_members SET role='officer' WHERE character_id = ?")->execute([$target]);
            } elseif ($op === 'demote' && $guild['my_role'] === 'leader') {
                $pdo->prepare("UPDATE guild_members SET role='member' WHERE character_id = ?")->execute([$target]);
            } elseif ($op === 'transfer' && $guild['my_role'] === 'leader') {
                $pdo->prepare("UPDATE guild_members SET role='officer' WHERE character_id = ?")->execute([(int) $char['id']]);
                $pdo->prepare("UPDATE guild_members SET role='leader' WHERE character_id = ?")->execute([$target]);
                $pdo->prepare('UPDATE guilds SET leader_char_id = ? WHERE id = ?')->execute([$target, (int) $guild['id']]);
            } else {
                jsonError('คำสั่งจัดการสมาชิกไม่ถูกต้อง', 400);
            }
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'อัปเดตสมาชิกเรียบร้อย']);
        }

        case 'members': {
            $char = requireCharacter($pdo);
            $guild = gwGuildOf($pdo, (int) $char['id']);
            if (!$guild) jsonResponse(['ok' => true, 'members' => []]);
            $st = $pdo->prepare('SELECT c.id AS character_id, c.name, c.level, c.power_rating, gm.role, gm.contribution
                                 FROM guild_members gm JOIN characters c ON c.id = gm.character_id
                                 WHERE gm.guild_id = ? ORDER BY FIELD(gm.role,\'leader\',\'officer\',\'member\'), gm.contribution DESC');
            $st->execute([(int) $guild['id']]);
            jsonResponse(['ok' => true, 'members' => $st->fetchAll(), 'my_role' => $guild['my_role']]);
        }

        case 'guild_quests': {
            $char = requireCharacter($pdo);
            $cid = (int) $char['id'];
            $guild = gwGuildOf($pdo, $cid);
            if (!$guild) jsonError('คุณไม่ได้อยู่ในกิลด์', 400);
            $pdo->exec('CREATE TABLE IF NOT EXISTS guild_quest_claims (
                id INT AUTO_INCREMENT PRIMARY KEY, character_id INT NOT NULL, quest_key VARCHAR(32) NOT NULL,
                claim_date DATE NOT NULL, UNIQUE KEY uk_gq (character_id, quest_key, claim_date)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
            $quests = [
                'daily_checkin' => ['title' => 'เช็กอินกิลด์ประจำวัน', 'gexp' => 50, 'contrib' => 100],
                'donate_gold'   => ['title' => 'บริจาคทองให้กิลด์ 1,000', 'gexp' => 120, 'contrib' => 300, 'cost' => 1000],
                'war_ready'     => ['title' => 'เตรียมพร้อมสงครามกิลด์', 'gexp' => 80, 'contrib' => 200],
            ];
            $today = date('Y-m-d');
            $claimKey = (string) ($input['claim'] ?? '');
            if ($claimKey !== '') {
                if (!isset($quests[$claimKey])) jsonError('ไม่พบภารกิจ', 404);
                $q = $quests[$claimKey];
                if (!empty($q['cost'])) {
                    $gold = (int) $pdo->query('SELECT gold FROM characters WHERE id = ' . $cid)->fetchColumn();
                    if ($gold < $q['cost']) jsonError('เหรียญทองไม่พอ', 400);
                }
                $ins = $pdo->prepare('INSERT IGNORE INTO guild_quest_claims (character_id, quest_key, claim_date) VALUES (?,?,?)');
                $ins->execute([$cid, $claimKey, $today]);
                if ($ins->rowCount() === 0) jsonError('รับรางวัลภารกิจนี้ไปแล้ววันนี้', 400);
                if (!empty($q['cost'])) {
                    $pdo->prepare('UPDATE characters SET gold = gold - ? WHERE id = ?')->execute([$q['cost'], $cid]);
                    $pdo->prepare('UPDATE guilds SET funds_gold = funds_gold + ? WHERE id = ?')->execute([$q['cost'], (int) $guild['id']]);
                }
                $pdo->prepare('UPDATE guilds SET exp = exp + ?, level = GREATEST(level, FLOOR((exp + ?) / 5000) + 1) WHERE id = ?')->execute([$q['gexp'], $q['gexp'], (int) $guild['id']]);
                $pdo->prepare('UPDATE guild_members SET contribution = contribution + ? WHERE character_id = ?')->execute([$q['contrib'], $cid]);
            }
            $st = $pdo->prepare('SELECT quest_key FROM guild_quest_claims WHERE character_id = ? AND claim_date = ?');
            $st->execute([$cid, $today]);
            $done = array_flip($st->fetchAll(PDO::FETCH_COLUMN));
            $out = [];
            foreach ($quests as $k => $q) { $out[] = $q + ['key' => $k, 'claimed' => isset($done[$k])]; }
            jsonResponse(['ok' => true, 'quests' => $out, 'message' => $claimKey ? 'รับรางวัลภารกิจกิลด์สำเร็จ' : null]);
        }

        case 'guild_vault': {
            $char = requireCharacter($pdo);
            $cid = (int) $char['id'];
            $guild = gwGuildOf($pdo, $cid);
            if (!$guild) jsonError('คุณไม่ได้อยู่ในกิลด์', 400);
            $gid = (int) $guild['id'];
            $op = (string) ($input['op'] ?? 'view');
            $amount = max(0, (int) ($input['amount'] ?? 0));
            if ($op === 'deposit' && $amount > 0) {
                $gold = (int) $pdo->query('SELECT gold FROM characters WHERE id = ' . $cid)->fetchColumn();
                if ($gold < $amount) jsonError('เหรียญทองไม่พอ', 400);
                $pdo->prepare('UPDATE characters SET gold = gold - ? WHERE id = ?')->execute([$amount, $cid]);
                $pdo->prepare('UPDATE guilds SET funds_gold = funds_gold + ? WHERE id = ?')->execute([$amount, $gid]);
            } elseif ($op === 'withdraw' && $amount > 0) {
                if ($guild['my_role'] !== 'leader') jsonError('เฉพาะหัวหน้ากิลด์ที่ถอนคลังได้', 403);
                if ((int) $guild['funds_gold'] < $amount) jsonError('ทองในคลังกิลด์ไม่พอ', 400);
                $pdo->prepare('UPDATE guilds SET funds_gold = funds_gold - ? WHERE id = ?')->execute([$amount, $gid]);
                $pdo->prepare('UPDATE characters SET gold = gold + ? WHERE id = ?')->execute([$amount, $cid]);
            }
            $funds = (int) $pdo->query('SELECT funds_gold FROM guilds WHERE id = ' . $gid)->fetchColumn();
            jsonResponse(['ok' => true, 'funds_gold' => $funds, 'my_role' => $guild['my_role']]);
        }

        case 'guild_shop': {
            requireCharacter($pdo);
            $items = $pdo->query('SELECT * FROM guild_war_shop ORDER BY id ASC')->fetchAll();
            jsonResponse(['ok' => true, 'items' => $items]);
        }

        default:
            jsonError('ไม่รู้จักคำสั่งนี้: ' . $action, 400);
    }
} catch (Throwable $e) {
    jsonError($e->getMessage(), 400);
}
