<?php
declare(strict_types=1);

/**
 * Pixel Legends Online - Team Battle Arena (1v1 - 4v4)
 * Rooms, slots, bots, ready state, team switching and waiting-room chat.
 */
require_once __DIR__ . '/_helpers.php';

$pdo = getDB();

function arenaEnsureTables(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS arena_rooms (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(80) NOT NULL,
            mode VARCHAR(8) NOT NULL DEFAULT '1v1',
            team_size TINYINT NOT NULL DEFAULT 1,
            map_id VARCHAR(32) NOT NULL DEFAULT 'grassland',
            password_hash VARCHAR(255) NULL,
            has_password TINYINT(1) NOT NULL DEFAULT 0,
            status ENUM('waiting','playing','finished') NOT NULL DEFAULT 'waiting',
            host_char_id INT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_arena_status (status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS arena_slots (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            room_id INT UNSIGNED NOT NULL,
            team ENUM('red','blue') NOT NULL,
            slot_idx TINYINT NOT NULL,
            char_id INT NULL,
            is_bot TINYINT(1) NOT NULL DEFAULT 0,
            bot_json TEXT NULL,
            ready TINYINT(1) NOT NULL DEFAULT 0,
            is_leader TINYINT(1) NOT NULL DEFAULT 0,
            UNIQUE KEY uniq_slot (room_id, team, slot_idx),
            INDEX idx_arena_slot_char (char_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS arena_chat (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            room_id INT UNSIGNED NOT NULL,
            char_id INT NULL,
            sender VARCHAR(40) NOT NULL,
            body VARCHAR(240) NOT NULL,
            kind VARCHAR(16) NOT NULL DEFAULT 'chat',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_arena_chat_room (room_id, id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
}

arenaEnsureTables($pdo);

const ARENA_BOT_NAMES = ['Nova', 'Blaze', 'Frost', 'Vega', 'Orion', 'Luna', 'Rex', 'Mira'];
const ARENA_BOT_CLASSES = ['warrior', 'mage', 'ranger', 'gunner'];
const ARENA_BOT_WEAPONS = ['cannon', 'axe', 'bow', 'staff', 'hammer', 'spear'];
const ARENA_BOT_BODIES = ['body_villager', 'body_knight', 'body_mage', 'body_ranger', 'body_gunner'];

function arenaTeamSize(string $mode): int
{
    $map = ['1v1' => 1, '2v2' => 2, '3v3' => 3, '4v4' => 4];
    return $map[strtolower($mode)] ?? 1;
}

function arenaRandomBot(PDO $pdo, int $baseLevel, int $fcHint = 0): array
{
    $name = ARENA_BOT_NAMES[random_int(0, count(ARENA_BOT_NAMES) - 1)];
    $suffix = (string) random_int(10, 99);
    $level = max(1, $baseLevel + random_int(-3, 3));
    $cls = ARENA_BOT_CLASSES[random_int(0, 3)];
    $weapon = ARENA_BOT_WEAPONS[random_int(0, count(ARENA_BOT_WEAPONS) - 1)];
    $fc = $fcHint > 0 ? (int) round($fcHint * (0.75 + random_int(0, 40) / 100)) : random_int(1500, 9000);
    return [
        'name' => 'AI ' . $name . $suffix,
        'level' => $level,
        'class_type' => $cls,
        'gender' => random_int(0, 1) ? 'male' : 'female',
        'skin_color' => '#f1c27d',
        'hair_color' => ['#1e1b18', '#f59e0b', '#e5e7eb', '#b91c1c'][random_int(0, 3)],
        'hair_style' => random_int(1, 5),
        'fashion_body' => ARENA_BOT_BODIES[random_int(0, count(ARENA_BOT_BODIES) - 1)],
        'fashion_head' => 'head_hero',
        'fashion_weapon' => $weapon,
        'combat_power' => $fc,
        'guild_name' => 'AI Legion',
        'is_bot' => 1,
    ];
}

function arenaRoomRow(PDO $pdo, int $roomId): ?array
{
    $stmt = $pdo->prepare('SELECT * FROM arena_rooms WHERE id = ? LIMIT 1');
    $stmt->execute([$roomId]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function arenaSlotRows(PDO $pdo, int $roomId): array
{
    $stmt = $pdo->prepare('SELECT * FROM arena_slots WHERE room_id = ? ORDER BY team, slot_idx');
    $stmt->execute([$roomId]);
    return $stmt->fetchAll();
}

function arenaEquippedMap(PDO $pdo, array $charIds): array
{
    if (!$charIds) return [];
    $ph = implode(',', array_fill(0, count($charIds), '?'));
    $stmt = $pdo->prepare("
        SELECT ci.character_id, ci.equip_slot, ci.enhance_level,
               i.code, i.name, i.category, i.rarity, i.pixel_sprite, i.icon_color, i.weapon_config
        FROM character_items ci JOIN items i ON i.id = ci.item_id
        WHERE ci.is_equipped = 1 AND ci.character_id IN ({$ph})
    ");
    $stmt->execute($charIds);
    $map = [];
    foreach ($stmt->fetchAll() as $r) {
        $slot = (string) ($r['equip_slot'] ?: ploEquipSlotForItem((string) $r['category'], (string) $r['code']));
        if ($slot === '') continue;
        $cid = (int) $r['character_id'];
        $map[$cid] = $map[$cid] ?? [];
        if ($slot === 'ring1' && isset($map[$cid]['ring1'])) $slot = 'ring2';
        $map[$cid][$slot] = [
            'code' => $r['code'],
            'name' => $r['name'],
            'category' => $r['category'],
            'slot_type' => $slot,
            'rarity' => $r['rarity'],
            'enhance_level' => (int) $r['enhance_level'],
            'pixel_sprite' => $r['pixel_sprite'],
            'icon_color' => $r['icon_color'],
        ];
    }
    return $map;
}

function arenaDeployedPetsMap(PDO $pdo, array $charIds): array
{
    if (!$charIds) return [];
    $ph = implode(',', array_fill(0, count($charIds), '?'));
    $map = [];
    try {
        $stmt = $pdo->prepare("
            SELECT cp.character_id, cp.id, cp.pet_code, cp.nickname, cp.level, cp.is_deployed,
                   p.name AS pet_name, p.element, p.pet_evolution_stages
            FROM character_pets cp
            LEFT JOIN pets p ON p.code = cp.pet_code
            WHERE cp.character_id IN ({$ph})
            ORDER BY cp.is_deployed DESC, cp.level DESC, cp.id ASC
        ");
        $stmt->execute($charIds);
        foreach ($stmt->fetchAll() as $r) {
            $cid = (int) $r['character_id'];
            if (!isset($map[$cid]) || (int) $r['is_deployed'] === 1) {
                $evo = null;
                if (!empty($r['pet_evolution_stages'])) {
                    $dec = json_decode((string) $r['pet_evolution_stages'], true);
                    if (is_array($dec)) $evo = $dec;
                }
                $map[$cid] = [
                    'id' => (int) $r['id'],
                    'pet_code' => (string) $r['pet_code'],
                    'name' => (string) ($r['nickname'] ?: ($r['pet_name'] ?: $r['pet_code'])),
                    'level' => (int) ($r['level'] ?: 1),
                    'element' => (string) ($r['element'] ?: 'neutral'),
                    'pet_evolution_stages' => $evo,
                ];
            }
        }
    } catch (Throwable $e) {
        return [];
    }
    return $map;
}

function arenaPlayerCards(PDO $pdo, array $charIds): array
{
    if (!$charIds) return [];
    $ph = implode(',', array_fill(0, count($charIds), '?'));
    $stmt = $pdo->prepare("
        SELECT c.id, c.name, c.level, c.class_type, c.gender, c.skin_color, c.hair_color, c.hair_style,
               c.fashion_body, c.fashion_head, c.fashion_weapon, c.power_rating, c.energy, c.max_energy,
               g.name AS guild_name
        FROM characters c LEFT JOIN guilds g ON g.id = c.guild_id
        WHERE c.id IN ({$ph})
    ");
    $stmt->execute($charIds);
    $cards = [];
    foreach ($stmt->fetchAll() as $r) {
        $cards[(int) $r['id']] = $r;
    }
    return $cards;
}

function arenaState(PDO $pdo, array $room): array
{
    $roomId = (int) $room['id'];
    $slots = arenaSlotRows($pdo, $roomId);
    $charIds = [];
    foreach ($slots as $s) {
        if ((int) $s['char_id'] > 0) $charIds[] = (int) $s['char_id'];
    }
    $cards = arenaPlayerCards($pdo, array_values(array_unique($charIds)));
    $equipped = arenaEquippedMap($pdo, array_values(array_unique($charIds)));
    $pets = arenaDeployedPetsMap($pdo, array_values(array_unique($charIds)));
    $myId = 0;
    try { $myId = (int) requireCharacter($pdo)['id']; } catch (Throwable $e) { $myId = 0; }

    $teams = ['red' => [], 'blue' => []];
    $teamSize = (int) $room['team_size'];
    foreach ($teams as $t => $_) {
        for ($i = 0; $i < $teamSize; $i++) {
            $teams[$t][$i] = ['team' => $t, 'slot' => $i, 'kind' => 'empty'];
        }
    }
    foreach ($slots as $s) {
        $t = (string) $s['team'];
        $i = (int) $s['slot_idx'];
        if (!isset($teams[$t][$i])) continue;
        if ((int) $s['is_bot'] === 1) {
            $bot = json_decode((string) $s['bot_json'], true) ?: [];
            $teams[$t][$i] = array_merge(['team' => $t, 'slot' => $i, 'kind' => 'bot', 'ready' => 1, 'equipped' => []], $bot);
            continue;
        }
        $cid = (int) $s['char_id'];
        if ($cid <= 0 || !isset($cards[$cid])) continue;
        $c = $cards[$cid];
        $teams[$t][$i] = [
            'team' => $t,
            'slot' => $i,
            'kind' => 'player',
            'char_id' => $cid,
            'name' => $c['name'],
            'level' => (int) $c['level'],
            'class_type' => $c['class_type'],
            'gender' => $c['gender'],
            'skin_color' => $c['skin_color'],
            'hair_color' => $c['hair_color'],
            'hair_style' => (int) $c['hair_style'],
            'fashion_body' => $c['fashion_body'],
            'fashion_head' => $c['fashion_head'],
            'fashion_weapon' => $c['fashion_weapon'],
            'combat_power' => (int) $c['power_rating'],
            'guild_name' => $c['guild_name'],
            'ready' => (int) $s['ready'] === 1,
            'is_leader' => (int) $s['is_leader'] === 1,
            'is_me' => $cid === $myId,
            'equipped' => $equipped[$cid] ?? [],
            'deployed_pet' => $pets[$cid] ?? null,
        ];
    }

    $mySlot = null;
    foreach ($teams as $t => $list) {
        foreach ($list as $i => $sl) {
            if (!empty($sl['is_me'])) $mySlot = ['team' => $t, 'slot' => $i];
        }
    }

    return [
        'room' => [
            'id' => $roomId,
            'name' => $room['name'],
            'mode' => $room['mode'],
            'team_size' => $teamSize,
            'map_id' => $room['map_id'],
            'has_password' => (int) $room['has_password'] === 1,
            'status' => $room['status'],
            'host_char_id' => (int) $room['host_char_id'],
        ],
        'teams' => $teams,
        'my_id' => $myId,
        'my_slot' => $mySlot,
        'is_leader' => (int) $room['host_char_id'] === $myId,
    ];
}

function arenaLog(PDO $pdo, int $roomId, ?int $charId, string $sender, string $body, string $kind = 'chat'): void
{
    $stmt = $pdo->prepare('INSERT INTO arena_chat (room_id, char_id, sender, body, kind) VALUES (?,?,?,?,?)');
    $stmt->execute([$roomId, $charId, mb_substr($sender, 0, 40), mb_substr($body, 0, 240), $kind]);
}

function arenaFindEmptySlot(PDO $pdo, int $roomId, string $team): ?int
{
    $stmt = $pdo->prepare("SELECT slot_idx FROM arena_slots WHERE room_id=? AND team=? AND char_id IS NULL AND is_bot=0 ORDER BY slot_idx");
    $stmt->execute([$roomId, $team]);
    $row = $stmt->fetch();
    return $row ? (int) $row['slot_idx'] : null;
}

function arenaFreeSlot(PDO $pdo, int $roomId, string $team, int $idx): void
{
    $stmt = $pdo->prepare('UPDATE arena_slots SET char_id=NULL, is_bot=0, bot_json=NULL, ready=0, is_leader=0 WHERE room_id=? AND team=? AND slot_idx=?');
    $stmt->execute([$roomId, $team, $idx]);
}

function arenaPlayerLevel(PDO $pdo, int $charId): array
{
    $stmt = $pdo->prepare('SELECT level, power_rating FROM characters WHERE id=?');
    $stmt->execute([$charId]);
    $r = $stmt->fetch() ?: ['level' => 1, 'power_rating' => 3000];
    return [(int) $r['level'], (int) $r['power_rating']];
}

function arenaCleanupStaleRooms(PDO $pdo): void
{
    try {
        $staleIds = $pdo->query("
            SELECT r.id
            FROM arena_rooms r
            WHERE r.status = 'finished'
               OR (r.status = 'playing' AND r.updated_at < (NOW() - INTERVAL 15 MINUTE))
               OR (r.status = 'waiting' AND r.updated_at < (NOW() - INTERVAL 30 MINUTE))
               OR NOT EXISTS (
                   SELECT 1 FROM arena_slots s
                   WHERE s.room_id = r.id AND s.char_id IS NOT NULL
               )
        ")->fetchAll(PDO::FETCH_COLUMN);
        if (!$staleIds) return;
        $in = implode(',', array_map('intval', $staleIds));
        if ($in !== '') {
            $pdo->exec("DELETE FROM arena_slots WHERE room_id IN ($in)");
            $pdo->exec("DELETE FROM arena_chat WHERE room_id IN ($in)");
            $pdo->exec("DELETE FROM arena_rooms WHERE id IN ($in)");
        }
    } catch (Throwable $e) {
        // Non-fatal cleanup
    }
}

$input = readJsonInput();
$action = strtolower((string) ($_GET['action'] ?? $input['action'] ?? 'list'));

try {
    switch ($action) {
        case 'list': {
            arenaCleanupStaleRooms($pdo);
            $rows = $pdo->query("
                SELECT r.*, hc.name AS host_name, COUNT(s.id) AS filled, SUM(s.char_id IS NOT NULL OR s.is_bot = 1) AS used
                FROM arena_rooms r
                LEFT JOIN characters hc ON hc.id = r.host_char_id
                LEFT JOIN arena_slots s ON s.room_id = r.id
                WHERE r.status IN ('waiting','playing')
                GROUP BY r.id ORDER BY r.status='waiting' DESC, r.id DESC LIMIT 40
            ")->fetchAll();
            $out = [];
            foreach ($rows as $r) {
                $out[] = [
                    'id' => (int) $r['id'],
                    'name' => $r['name'],
                    'mode' => $r['mode'],
                    'map_id' => $r['map_id'],
                    'status' => $r['status'],
                    'has_password' => (int) $r['has_password'] === 1,
                    'capacity' => (int) $r['team_size'] * 2,
                    'players' => (int) $r['used'],
                    'host_name' => (string) ($r['host_name'] ?? 'หัวหน้าห้อง'),
                ];
            }
            jsonResponse(['ok' => true, 'success' => true, 'rooms' => $out]);
        }

        case 'create': {
            arenaCleanupStaleRooms($pdo);
            $char = requireCharacter($pdo);
            // Remove any leftover waiting/playing rooms previously hosted by this player
            $oldStmt = $pdo->prepare('SELECT id FROM arena_rooms WHERE host_char_id = ?');
            $oldStmt->execute([(int) $char['id']]);
            $oldIds = $oldStmt->fetchAll(PDO::FETCH_COLUMN);
            if ($oldIds) {
                $inOld = implode(',', array_map('intval', $oldIds));
                $pdo->exec("DELETE FROM arena_slots WHERE room_id IN ($inOld)");
                $pdo->exec("DELETE FROM arena_chat WHERE room_id IN ($inOld)");
                $pdo->exec("DELETE FROM arena_rooms WHERE id IN ($inOld)");
            }
            $mode = strtolower((string) ($input['mode'] ?? '1v1'));
            $teamSize = arenaTeamSize($mode);
            $mode = $teamSize . 'v' . $teamSize;
            $name = trim((string) ($input['name'] ?? '')) ?: ('ห้องประลอง ' . $mode);
            $map = preg_replace('/[^a-z_]/', '', (string) ($input['map'] ?? 'grassland')) ?: 'grassland';
            $password = (string) ($input['password'] ?? '');
            $stmt = $pdo->prepare('INSERT INTO arena_rooms (name, mode, team_size, map_id, password_hash, has_password, host_char_id) VALUES (?,?,?,?,?,?,?)');
            $stmt->execute([mb_substr($name, 0, 80), $mode, $teamSize, $map, $password !== '' ? password_hash($password, PASSWORD_DEFAULT) : null, $password !== '' ? 1 : 0, (int) $char['id']]);
            $roomId = (int) $pdo->lastInsertId();
            $ins = $pdo->prepare('INSERT INTO arena_slots (room_id, team, slot_idx, char_id, ready, is_leader) VALUES (?,?,?,?,0,?)');
            for ($i = 0; $i < $teamSize; $i++) {
                $ins->execute([$roomId, 'red', $i, $i === 0 ? (int) $char['id'] : null, $i === 0 ? 1 : 0]);
                $ins->execute([$roomId, 'blue', $i, null, 0]);
            }
            arenaLog($pdo, $roomId, null, 'ระบบ', 'สร้างห้อง ' . $name . ' โหมด ' . $mode, 'system');
            jsonResponse(['ok' => true, 'success' => true, 'state' => arenaState($pdo, arenaRoomRow($pdo, $roomId))]);
        }

        case 'quick_match': {
            arenaCleanupStaleRooms($pdo);
            $char = requireCharacter($pdo);
            $mode = strtolower((string) ($input['mode'] ?? ''));
            $teamSize = $mode !== '' ? arenaTeamSize($mode) : null;
            $sql = "SELECT r.* FROM arena_rooms r
                    JOIN arena_slots s ON s.room_id = r.id AND s.char_id IS NULL AND s.is_bot = 0
                    WHERE r.status='waiting' AND r.has_password=0";
            $params = [];
            if ($teamSize !== null) { $sql .= ' AND r.team_size = ?'; $params[] = $teamSize; }
            $sql .= ' GROUP BY r.id ORDER BY r.id DESC LIMIT 1';
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $room = $stmt->fetch();

            if ($room) {
                $red = arenaFindEmptySlot($pdo, (int) $room['id'], 'red');
                $blue = arenaFindEmptySlot($pdo, (int) $room['id'], 'blue');
                $team = ($blue !== null && $red === null) ? 'blue' : ($red !== null ? 'red' : ($blue !== null ? 'blue' : null));
                if ($team !== null) {
                    $idx = $team === 'red' ? $red : $blue;
                    $pdo->prepare('UPDATE arena_slots SET char_id=? WHERE room_id=? AND team=? AND slot_idx=?')
                        ->execute([(int) $char['id'], (int) $room['id'], $team, $idx]);
                    jsonResponse(['ok' => true, 'success' => true, 'state' => arenaState($pdo, arenaRoomRow($pdo, (int) $room['id']))]);
                }
            }

            // No open room: open a waiting room and start 10s countdown for other players before auto-filling bots.
            $size = $teamSize ?? 2;
            $modeStr = $size . 'v' . $size;
            $name = 'จับคู่ด่วน ' . $modeStr;
            $stmt = $pdo->prepare('INSERT INTO arena_rooms (name, mode, team_size, map_id, host_char_id) VALUES (?,?,?,?,?)');
            $stmt->execute([$name, $modeStr, $size, 'grassland', (int) $char['id']]);
            $roomId = (int) $pdo->lastInsertId();
            $ins = $pdo->prepare('INSERT INTO arena_slots (room_id, team, slot_idx, char_id, is_bot, bot_json, ready, is_leader) VALUES (?,?,?,?,?,?,?,?)');
            for ($i = 0; $i < $size; $i++) {
                $ins->execute([$roomId, 'red', $i, $i === 0 ? (int) $char['id'] : null, 0, null, $i === 0 ? 1 : 0, $i === 0 ? 1 : 0]);
                $ins->execute([$roomId, 'blue', $i, null, 0, null, 0, 0]);
            }
            arenaLog($pdo, $roomId, null, 'ระบบ', 'กำลังจับคู่ด่วน รอผู้เล่นอื่น 10 วินาที...', 'system');
            jsonResponse([
                'ok' => true,
                'success' => true,
                'quick_match' => true,
                'quick_match_countdown' => 10,
                'state' => arenaState($pdo, arenaRoomRow($pdo, $roomId)),
            ]);
        }

        case 'join': {
            $char = requireCharacter($pdo);
            $roomId = (int) ($input['room_id'] ?? 0);
            $room = arenaRoomRow($pdo, $roomId);
            if (!$room) jsonError('ไม่พบห้องประลองนี้', 404);
            if ($room['status'] !== 'waiting') jsonError('ห้องนี้เริ่มต่อสู้แล้ว', 400);
            if ((int) $room['has_password'] === 1) {
                $pwd = (string) ($input['password'] ?? '');
                if (!password_verify($pwd, (string) $room['password_hash'])) jsonError('รหัสผ่านไม่ถูกต้อง', 403);
            }
            $exists = $pdo->prepare('SELECT team, slot_idx FROM arena_slots WHERE room_id=? AND char_id=? LIMIT 1');
            $exists->execute([$roomId, (int) $char['id']]);
            if (!$exists->fetch()) {
                $red = arenaFindEmptySlot($pdo, $roomId, 'red');
                $blue = arenaFindEmptySlot($pdo, $roomId, 'blue');
                $team = $red !== null ? 'red' : ($blue !== null ? 'blue' : null);
                if ($team === null) jsonError('ห้องเต็มแล้ว', 400);
                $idx = $team === 'red' ? $red : $blue;
                $pdo->prepare('UPDATE arena_slots SET char_id=? WHERE room_id=? AND team=? AND slot_idx=?')
                    ->execute([(int) $char['id'], $roomId, $team, $idx]);
                arenaLog($pdo, $roomId, (int) $char['id'], (string) $char['name'], 'เข้าร่วมห้อง', 'system');
            }
            jsonResponse(['ok' => true, 'success' => true, 'state' => arenaState($pdo, $room)]);
        }

        case 'status': {
            $roomId = (int) ($_GET['room_id'] ?? $input['room_id'] ?? 0);
            $room = arenaRoomRow($pdo, $roomId);
            if (!$room) jsonError('ไม่พบห้องประลองนี้', 404);
            $state = arenaState($pdo, $room);
            $since = (int) ($_GET['since'] ?? $input['since'] ?? 0);
            $cs = $pdo->prepare('SELECT id, sender, body, kind, char_id, created_at FROM arena_chat WHERE room_id=? AND id>? ORDER BY id LIMIT 60');
            $cs->execute([$roomId, $since]);
            $state['chat'] = $cs->fetchAll();
            jsonResponse(['ok' => true, 'success' => true] + $state);
        }

        case 'chat': {
            $char = requireCharacter($pdo);
            $roomId = (int) ($input['room_id'] ?? 0);
            $body = trim((string) ($input['body'] ?? ''));
            if ($body === '') jsonError('ข้อความว่าง', 400);
            arenaLog($pdo, $roomId, (int) $char['id'], (string) $char['name'], $body, 'chat');
            jsonResponse(['ok' => true, 'success' => true]);
        }

        case 'throw': {
            $char = requireCharacter($pdo);
            $roomId = (int) ($input['room_id'] ?? 0);
            $item = (string) ($input['item'] ?? 'water') === 'ash' ? 'ash' : 'water';
            $targetTeam = strtolower((string) ($input['target_team'] ?? 'blue')) === 'red' ? 'red' : 'blue';
            $targetSlot = max(0, min(3, (int) ($input['target_slot'] ?? 0)));
            $label = $item === 'ash' ? 'ปาระเบิดขี้เถ้าใส่' : 'ปาลูกโป่งน้ำใส่';
            $target = trim((string) ($input['target'] ?? 'เป้าหมาย'));
            arenaLog($pdo, $roomId, (int) $char['id'], (string) $char['name'], "[throw:{$item}:{$targetTeam}:{$targetSlot}] {$label} {$target}", 'throw');
            jsonResponse(['ok' => true, 'success' => true]);
        }

        case 'switch_team': {
            $char = requireCharacter($pdo);
            $roomId = (int) ($input['room_id'] ?? 0);
            $to = strtolower((string) ($input['team'] ?? '')) === 'red' ? 'red' : 'blue';
            $room = arenaRoomRow($pdo, $roomId);
            if (!$room) jsonError('ไม่พบห้อง', 404);
            if ($room['status'] !== 'waiting') jsonError('ห้องเริ่มต่อสู้แล้ว', 400);
            $stmt = $pdo->prepare('SELECT team, slot_idx FROM arena_slots WHERE room_id=? AND char_id=? LIMIT 1');
            $stmt->execute([$roomId, (int) $char['id']]);
            $cur = $stmt->fetch();
            if (!$cur) jsonError('คุณไม่ได้อยู่ในห้องนี้', 400);
            if ($cur['team'] === $to) jsonResponse(['ok' => true, 'success' => true, 'state' => arenaState($pdo, $room)]);
            $empty = arenaFindEmptySlot($pdo, $roomId, $to);
            if ($empty === null) jsonError('ทีมปลายทางเต็มแล้ว', 400);
            $pdo->prepare('UPDATE arena_slots SET char_id=NULL, ready=0, is_leader=0 WHERE room_id=? AND char_id=?')
                ->execute([$roomId, (int) $char['id']]);
            $pdo->prepare('UPDATE arena_slots SET char_id=?, is_bot=0, bot_json=NULL, ready=0 WHERE room_id=? AND team=? AND slot_idx=?')
                ->execute([(int) $char['id'], $roomId, $to, $empty]);
            jsonResponse(['ok' => true, 'success' => true, 'state' => arenaState($pdo, $room)]);
        }

        case 'add_bot': {
            $char = requireCharacter($pdo);
            $roomId = (int) ($input['room_id'] ?? 0);
            $room = arenaRoomRow($pdo, $roomId);
            if (!$room) jsonError('ไม่พบห้อง', 404);
            if ((int) $room['host_char_id'] !== (int) $char['id']) jsonError('เฉพาะหัวหน้าห้องเท่านั้น', 403);
            $team = strtolower((string) ($input['team'] ?? 'blue')) === 'red' ? 'red' : 'blue';
            $empty = arenaFindEmptySlot($pdo, $roomId, $team);
            if ($empty === null) jsonError('ทีมนี้เต็มแล้ว', 400);
            [$level, $fc] = arenaPlayerLevel($pdo, (int) $char['id']);
            $bot = arenaRandomBot($pdo, $level, $fc);
            $pdo->prepare('UPDATE arena_slots SET is_bot=1, bot_json=?, ready=1 WHERE room_id=? AND team=? AND slot_idx=?')
                ->execute([json_encode($bot, JSON_UNESCAPED_UNICODE), $roomId, $team, $empty]);
            arenaLog($pdo, $roomId, null, 'ระบบ', 'เพิ่มบอท ' . $bot['name'] . ' เข้าทีม' . ($team === 'red' ? 'แดง' : 'น้ำเงิน'), 'system');
            jsonResponse(['ok' => true, 'success' => true, 'state' => arenaState($pdo, $room)]);
        }

        case 'remove_bot': {
            $char = requireCharacter($pdo);
            $roomId = (int) ($input['room_id'] ?? 0);
            $room = arenaRoomRow($pdo, $roomId);
            if (!$room) jsonError('ไม่พบห้อง', 404);
            if ((int) $room['host_char_id'] !== (int) $char['id']) jsonError('เฉพาะหัวหน้าห้องเท่านั้น', 403);
            $team = strtolower((string) ($input['team'] ?? 'blue')) === 'red' ? 'red' : 'blue';
            $idx = (int) ($input['slot'] ?? 0);
            $pdo->prepare('UPDATE arena_slots SET char_id=NULL, is_bot=0, bot_json=NULL, ready=0 WHERE room_id=? AND team=? AND slot_idx=? AND is_bot=1')
                ->execute([$roomId, $team, $idx]);
            jsonResponse(['ok' => true, 'success' => true, 'state' => arenaState($pdo, $room)]);
        }

        case 'ready': {
            $char = requireCharacter($pdo);
            $roomId = (int) ($input['room_id'] ?? 0);
            $room = arenaRoomRow($pdo, $roomId);
            if (!$room) jsonError('ไม่พบห้อง', 404);
            $pdo->prepare('UPDATE arena_slots SET ready = 1 - ready WHERE room_id=? AND char_id=?')
                ->execute([$roomId, (int) $char['id']]);
            jsonResponse(['ok' => true, 'success' => true, 'state' => arenaState($pdo, $room)]);
        }

        case 'start': {
            $char = requireCharacter($pdo);
            $roomId = (int) ($input['room_id'] ?? 0);
            $room = arenaRoomRow($pdo, $roomId);
            if (!$room) jsonError('ไม่พบห้อง', 404);
            if ((int) $room['host_char_id'] !== (int) $char['id']) jsonError('เฉพาะหัวหน้าห้องเท่านั้น', 403);
            [$level, $fc] = arenaPlayerLevel($pdo, (int) $char['id']);
            $size = (int) $room['team_size'];
            foreach (['red', 'blue'] as $team) {
                for ($i = 0; $i < $size; $i++) {
                    $stmt = $pdo->prepare('SELECT id, char_id, is_bot FROM arena_slots WHERE room_id=? AND team=? AND slot_idx=?');
                    $stmt->execute([$roomId, $team, $i]);
                    $sl = $stmt->fetch();
                    if ($sl && ($sl['char_id'] !== null || (int) $sl['is_bot'] === 1)) continue;
                    $bot = arenaRandomBot($pdo, $level, $fc);
                    if ($sl) {
                        $pdo->prepare('UPDATE arena_slots SET is_bot=1, bot_json=?, ready=1 WHERE id=?')
                            ->execute([json_encode($bot, JSON_UNESCAPED_UNICODE), (int) $sl['id']]);
                    } else {
                        $pdo->prepare('INSERT INTO arena_slots (room_id, team, slot_idx, is_bot, bot_json, ready) VALUES (?,?,?,1,?,1)')
                            ->execute([$roomId, $team, $i, json_encode($bot, JSON_UNESCAPED_UNICODE)]);
                    }
                }
            }
            $pdo->prepare("UPDATE arena_rooms SET status='playing' WHERE id=?")->execute([$roomId]);
            $room['status'] = 'playing';
            arenaLog($pdo, $roomId, null, 'ระบบ', 'เริ่มการต่อสู้!', 'system');
            $state = arenaState($pdo, arenaRoomRow($pdo, $roomId));
            jsonResponse(['ok' => true, 'success' => true, 'state' => $state]);
        }

        case 'delete_room': {
            $roomId = (int) ($input['room_id'] ?? 0);
            if ($roomId > 0) {
                $pdo->prepare('DELETE FROM arena_slots WHERE room_id=?')->execute([$roomId]);
                $pdo->prepare('DELETE FROM arena_chat WHERE room_id=?')->execute([$roomId]);
                $pdo->prepare('DELETE FROM arena_rooms WHERE id=?')->execute([$roomId]);
            }
            jsonResponse(['ok' => true, 'success' => true, 'outcome' => 'delete_room']);
        }

        case 'player_exit': {
            $char = requireCharacter($pdo);
            $roomId = (int) ($input['room_id'] ?? 0);
            $mode = strtolower((string) ($input['mode'] ?? ''));
            $room = arenaRoomRow($pdo, $roomId);
            if (!$room) {
                jsonResponse(['ok' => true, 'success' => true, 'outcome' => 'delete_room']);
            }
            $teamSize = (int) ($room['team_size'] ?? 2);
            if ($mode === '') $mode = $teamSize . 'v' . $teamSize;

            $hStmt = $pdo->prepare('SELECT COUNT(*) AS n FROM arena_slots WHERE room_id=? AND char_id IS NOT NULL');
            $hStmt->execute([$roomId]);
            $humanCount = (int) ($hStmt->fetch()['n'] ?? 0);

            // Case 1: Solo vs AI / Bot room (only 1 human left or bot mode)
            if ($mode === 'bot' || $humanCount <= 1) {
                $pdo->prepare('DELETE FROM arena_slots WHERE room_id=?')->execute([$roomId]);
                $pdo->prepare('DELETE FROM arena_chat WHERE room_id=?')->execute([$roomId]);
                $pdo->prepare('DELETE FROM arena_rooms WHERE id=?')->execute([$roomId]);
                jsonResponse(['ok' => true, 'success' => true, 'outcome' => 'delete_room']);
            }

            // Find exiting player's team
            $tStmt = $pdo->prepare('SELECT team FROM arena_slots WHERE room_id=? AND char_id=? LIMIT 1');
            $tStmt->execute([$roomId, (int) $char['id']]);
            $exitTeam = (string) ($tStmt->fetchColumn() ?: 'blue');
            $winnerTeam = $exitTeam === 'red' ? 'blue' : 'red';

            // Case 2: Small PvP 1v1 / 2v2 -> Forfeit & force opponent win
            if ($mode === '1v1' || $mode === '2v2' || $teamSize <= 2) {
                $pdo->prepare("UPDATE arena_rooms SET status='finished' WHERE id=?")->execute([$roomId]);
                $pdo->prepare('UPDATE arena_slots SET char_id=NULL, ready=0 WHERE room_id=? AND char_id=?')
                    ->execute([$roomId, (int) $char['id']]);
                arenaLog($pdo, $roomId, (int) $char['id'], (string) $char['name'], json_encode([
                    'type' => 'forfeit',
                    'char_id' => (int) $char['id'],
                    'name' => (string) $char['name'],
                    'winner_team' => $winnerTeam,
                ], JSON_UNESCAPED_UNICODE), 'forfeit');
                jsonResponse(['ok' => true, 'success' => true, 'outcome' => 'force_opponent_win', 'winner_team' => $winnerTeam]);
            }

            // Case 3: Large Team Battle 3v3 / 4v4 -> Convert exiting player to Ghost Mode
            $pdo->prepare('UPDATE arena_slots SET char_id=NULL, ready=0 WHERE room_id=? AND char_id=?')
                ->execute([$roomId, (int) $char['id']]);
            arenaLog($pdo, $roomId, (int) $char['id'], (string) $char['name'], json_encode([
                'type' => 'ghost',
                'char_id' => (int) $char['id'],
                'name' => (string) $char['name'],
            ], JSON_UNESCAPED_UNICODE), 'ghost');
            jsonResponse(['ok' => true, 'success' => true, 'outcome' => 'convert_player_to_ghost', 'ghost_char_id' => (int) $char['id']]);
        }

        case 'poll_exit': {
            $roomId = (int) ($_GET['room_id'] ?? $input['room_id'] ?? 0);
            if ($roomId <= 0) {
                jsonResponse(['ok' => true, 'success' => true, 'room_status' => 'active', 'ghost_players' => []]);
            }
            $room = arenaRoomRow($pdo, $roomId);
            if (!$room) {
                jsonResponse(['ok' => true, 'success' => true, 'room_status' => 'closed', 'ghost_players' => []]);
            }
            $stmt = $pdo->prepare("SELECT kind, sender, body FROM arena_chat WHERE room_id=? AND kind IN ('forfeit','ghost') ORDER BY id ASC");
            $stmt->execute([$roomId]);
            $rows = $stmt->fetchAll();
            $forfeit = null;
            $ghosts = [];
            foreach ($rows as $row) {
                $payload = json_decode((string) $row['body'], true) ?: [];
                if ($row['kind'] === 'forfeit') {
                    $forfeit = $payload;
                } elseif ($row['kind'] === 'ghost') {
                    $ghosts[] = [
                        'char_id' => (int) ($payload['char_id'] ?? 0),
                        'name' => (string) ($payload['name'] ?? $row['sender']),
                    ];
                }
            }
            jsonResponse([
                'ok' => true,
                'success' => true,
                'room_status' => $forfeit ? 'opponent_forfeit' : (string) $room['status'],
                'forfeit' => $forfeit,
                'ghost_players' => $ghosts,
            ]);
        }

        case 'finish': {
            $roomId = (int) ($input['room_id'] ?? 0);
            if ($roomId > 0) {
                $pdo->prepare('DELETE FROM arena_slots WHERE room_id=?')->execute([$roomId]);
                $pdo->prepare('DELETE FROM arena_chat WHERE room_id=?')->execute([$roomId]);
                $pdo->prepare('DELETE FROM arena_rooms WHERE id=?')->execute([$roomId]);
            }
            jsonResponse(['ok' => true, 'success' => true]);
        }

        case 'leave': {
            $char = requireCharacter($pdo);
            $roomId = (int) ($input['room_id'] ?? 0);
            $room = arenaRoomRow($pdo, $roomId);
            if (!$room) jsonResponse(['ok' => true, 'success' => true]);
            $isHostLeavingPlaying = ((int) $room['host_char_id'] === (int) $char['id'] && $room['status'] === 'playing');
            $pdo->prepare('UPDATE arena_slots SET char_id=NULL, ready=0, is_leader=0 WHERE room_id=? AND char_id=?')
                ->execute([$roomId, (int) $char['id']]);
            $left = $pdo->prepare('SELECT COUNT(*) AS n FROM arena_slots WHERE room_id=? AND char_id IS NOT NULL');
            $left->execute([$roomId]);
            if ($isHostLeavingPlaying || (int) ($left->fetch()['n'] ?? 0) === 0) {
                $pdo->prepare('DELETE FROM arena_slots WHERE room_id=?')->execute([$roomId]);
                $pdo->prepare('DELETE FROM arena_chat WHERE room_id=?')->execute([$roomId]);
                $pdo->prepare('DELETE FROM arena_rooms WHERE id=?')->execute([$roomId]);
            } else {
                $pdo->prepare('UPDATE arena_rooms SET host_char_id = COALESCE((SELECT char_id FROM arena_slots WHERE room_id=? AND char_id IS NOT NULL ORDER BY team, slot_idx LIMIT 1), host_char_id) WHERE id=?')
                    ->execute([$roomId, $roomId]);
                $pdo->prepare('UPDATE arena_slots SET is_leader=0 WHERE room_id=?')->execute([$roomId]);
                $pdo->prepare('UPDATE arena_slots SET is_leader=1 WHERE room_id=? AND char_id=(SELECT host_char_id FROM arena_rooms WHERE id=?)')
                    ->execute([$roomId, $roomId]);
            }
            jsonResponse(['ok' => true, 'success' => true]);
        }

        default:
            jsonError('ไม่รู้จักคำสั่งนี้: ' . $action, 400);
    }
} catch (Throwable $e) {
    jsonError($e->getMessage(), 400);
}
