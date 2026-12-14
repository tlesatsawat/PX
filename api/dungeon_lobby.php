<?php
declare(strict_types=1);

/**
 * Pixel Legends Online - Dungeon Team Room API
 * Rooms wait in the DUNGEON ROOM screen before battle. The host can fill
 * empty slots with AI BOT members, then start. Members toggle READY.
 */
require_once __DIR__ . '/_helpers.php';

$pdo = getDB();

function dlobbyEnsureSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS dungeon_rooms (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(80) NOT NULL DEFAULT '',
            dungeon_id VARCHAR(64) NOT NULL DEFAULT '',
            category VARCHAR(32) NOT NULL DEFAULT 'dragon_castle',
            difficulty VARCHAR(16) NOT NULL DEFAULT 'normal',
            boss_key VARCHAR(40) NOT NULL DEFAULT 'ignis_dragon',
            boss_name VARCHAR(120) NOT NULL DEFAULT '',
            host_char_id INT NOT NULL DEFAULT 0,
            host_name VARCHAR(64) NOT NULL DEFAULT '',
            host_level INT NOT NULL DEFAULT 1,
            player_count TINYINT UNSIGNED NOT NULL DEFAULT 1,
            max_players TINYINT UNSIGNED NOT NULL DEFAULT 4,
            password_hash VARCHAR(255) DEFAULT NULL,
            status ENUM('waiting','playing','finished','closed') NOT NULL DEFAULT 'waiting',
            dungeon_json LONGTEXT NULL,
            members_json LONGTEXT NULL,
            chat_json LONGTEXT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_dlobby_status (status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
    // Existing older table: add the columns this flow needs.
    foreach ([
        "ADD COLUMN dungeon_id VARCHAR(64) NOT NULL DEFAULT ''",
        "ADD COLUMN password_hash VARCHAR(255) DEFAULT NULL",
        "ADD COLUMN dungeon_json LONGTEXT NULL",
        "ADD COLUMN members_json LONGTEXT NULL",
        "ADD COLUMN chat_json LONGTEXT NULL",
    ] as $ddl) {
        try { $pdo->exec("ALTER TABLE dungeon_rooms " . $ddl); } catch (Throwable $e) { /* column exists */ }
    }
    try { $pdo->exec("ALTER TABLE dungeon_rooms MODIFY difficulty VARCHAR(16) NOT NULL DEFAULT 'normal'"); } catch (Throwable $e) {}
    try { $pdo->exec("ALTER TABLE dungeon_rooms MODIFY status ENUM('waiting','playing','finished','closed') NOT NULL DEFAULT 'waiting'"); } catch (Throwable $e) {}
}

function dlobbyCleanup(PDO $pdo): void
{
    try {
        $pdo->exec("DELETE FROM dungeon_rooms WHERE status='finished' AND updated_at < (NOW() - INTERVAL 20 MINUTE)");
        $pdo->exec("DELETE FROM dungeon_rooms WHERE status='waiting' AND updated_at < (NOW() - INTERVAL 30 MINUTE)");
        $pdo->exec("DELETE FROM dungeon_rooms WHERE status='playing' AND updated_at < (NOW() - INTERVAL 60 MINUTE)");
    } catch (Throwable $e) {}
}

function dlobbyRoomRow(PDO $pdo, int $roomId): ?array
{
    $s = $pdo->prepare("SELECT * FROM dungeon_rooms WHERE id=? LIMIT 1");
    $s->execute([$roomId]);
    $row = $s->fetch(PDO::FETCH_ASSOC);
    return $row ?: null;
}

function dlobbyHostMember(array $room): array
{
    return [
        'slot' => 0, 'kind' => 'host', 'char_id' => (int)$room['host_char_id'],
        'name' => (string)$room['host_name'], 'level' => (int)($room['host_level'] ?? 1),
        'fc' => 0, 'ready' => true, 'is_bot' => false,
    ];
}

/** @return array{0:array,1:bool} members list + whether it changed */
function dlobbyMembers(array $room): array
{
    $raw = $room['members_json'] ?? null;
    $list = $raw ? json_decode((string)$raw, true) : null;
    if (!is_array($list) || !$list) {
        return [[dlobbyHostMember($room)], true];
    }
    // Always keep the host in slot 0 (host may have re-created the room).
    $host = dlobbyHostMember($room);
    $list[0] = $host;
    return [array_values($list), false];
}

function dlobbySaveMembers(PDO $pdo, int $roomId, array $members): void
{
    $humanBot = 0;
    foreach ($members as $m) { if (!empty($m['is_bot'])) $humanBot++; }
    $count = count($members);
    $s = $pdo->prepare("UPDATE dungeon_rooms SET members_json=?, player_count=? WHERE id=?");
    $s->execute([json_encode($members, JSON_UNESCAPED_UNICODE), $count, $roomId]);
}

function dlobbyChat(array $room): array
{
    $raw = $room['chat_json'] ?? null;
    $list = $raw ? json_decode((string)$raw, true) : null;
    return is_array($list) ? array_slice($list, -40) : [];
}

function dlobbyPushChat(PDO $pdo, int $roomId, array $room, string $name, string $text): void
{
    $chat = dlobbyChat($room);
    $chat[] = ['name' => $name, 'text' => mb_substr(trim($text), 0, 120), 'ts' => time()];
    $chat = array_slice($chat, -40);
    $pdo->prepare("UPDATE dungeon_rooms SET chat_json=? WHERE id=?")
        ->execute([json_encode($chat, JSON_UNESCAPED_UNICODE), $roomId]);
}

function dlobbyBotPool(): array
{
    return [
        ['name' => 'อารียา นักธนู', 'level' => 18, 'fc' => 48500, 'cls' => 'gunner'],
        ['name' => 'ธอร์นหัวแข็ง', 'level' => 21, 'fc' => 52300, 'cls' => 'warrior'],
        ['name' => 'มิลค์จอมยิง', 'level' => 16, 'fc' => 44900, 'cls' => 'gunner'],
        ['name' => 'ไคเรนเงาล่า', 'level' => 24, 'fc' => 58750, 'cls' => 'assassin'],
        ['name' => 'โนราแสงทอง', 'level' => 19, 'fc' => 50120, 'cls' => 'mage'],
        ['name' => 'บราอุมเหล็กกล้า', 'level' => 22, 'fc' => 53480, 'cls' => 'warrior'],
        ['name' => 'ลูน่าเวทมนตร์', 'level' => 17, 'fc' => 46200, 'cls' => 'mage'],
        ['name' => 'ซีเฟอร์นักซุ่ม', 'level' => 20, 'fc' => 51230, 'cls' => 'assassin'],
    ];
}

function dlobbyPublicRoom(array $room, bool $withMembers = false): array
{
    [$members] = dlobbyMembers($room);
    $out = [
        'id' => (int)$room['id'],
        'title' => (string)($room['title'] ?? ''),
        'dungeon_id' => (string)($room['dungeon_id'] ?? ''),
        'category' => (string)($room['category'] ?? ''),
        'difficulty' => strtolower((string)($room['difficulty'] ?? 'normal')),
        'boss_key' => (string)($room['boss_key'] ?? ''),
        'boss_name' => (string)($room['boss_name'] ?? ''),
        'has_password' => !empty($room['password_hash']),
        'host_char_id' => (int)$room['host_char_id'],
        'host_name' => (string)$room['host_name'],
        'host_level' => (int)($room['host_level'] ?? 1),
        'player_count' => count($members),
        'max_players' => 4,
        'status' => (string)$room['status'],
        'created_at' => (string)($room['created_at'] ?? ''),
        'updated_at' => (string)($room['updated_at'] ?? ''),
    ];
    if ($withMembers) {
        $out['members'] = $members;
        $out['chat'] = dlobbyChat($room);
        $d = $room['dungeon_json'] ?? null;
        $out['dungeon'] = $d ? json_decode((string)$d, true) : null;
    }
    return $out;
}

dlobbyEnsureSchema($pdo);
$char = requireCharacter($pdo);
$myId = (int)$char['id'];
$input = readJsonInput();
$action = strtolower((string)($input['action'] ?? $_GET['action'] ?? 'list'));
dlobbyCleanup($pdo);

if ($action === 'list') {
    $stmt = $pdo->query("SELECT * FROM dungeon_rooms WHERE status IN ('waiting','playing') ORDER BY (status='waiting') DESC, updated_at DESC LIMIT 48");
    $rooms = [];
    foreach (($stmt ? $stmt->fetchAll(PDO::FETCH_ASSOC) : []) as $r) {
        $rooms[] = dlobbyPublicRoom($r, false);
    }
    jsonResponse(['ok' => true, 'success' => true, 'rooms' => $rooms]);
}

if ($action === 'create') {
    $dungeon = is_array($input['dungeon'] ?? null) ? $input['dungeon'] : null;
    if (!$dungeon || empty($dungeon['id'])) {
        jsonError('กรุณาเลือกดันเจี้ยนก่อนสร้างห้อง', 400);
    }
    $diff = strtolower((string)($input['difficulty'] ?? 'normal'));
    if (!in_array($diff, ['easy', 'normal', 'hard', 'heroic'], true)) $diff = 'normal';
    $password = trim((string)($input['password'] ?? ''));
    $title = trim((string)($input['title'] ?? '')) ?: ((string)($dungeon['name'] ?? 'ดันเจี้ยนทีม'));
    $bossName = (string)($input['boss_name'] ?? '');
    $members = [[
        'slot' => 0, 'kind' => 'host', 'char_id' => $myId,
        'name' => (string)($char['name'] ?? 'Player'), 'level' => max(1, (int)($char['level'] ?? 1)),
        'fc' => (int)($char['combat_power'] ?? 0), 'ready' => true, 'is_bot' => false,
    ]];
    $stmt = $pdo->prepare("
        INSERT INTO dungeon_rooms
            (title, dungeon_id, category, difficulty, boss_key, boss_name, host_char_id, host_name, host_level, player_count, max_players, status, password_hash, dungeon_json, members_json, chat_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 4, 'waiting', ?, ?, ?, ?)
    ");
    $stmt->execute([
        $title,
        (string)$dungeon['id'],
        (string)($dungeon['theme'] ?? ''),
        $diff,
        (string)($input['boss_key'] ?? ($dungeon['bossId'] ?? '')),
        $bossName,
        $myId,
        (string)($char['name'] ?? 'Player'),
        max(1, (int)($char['level'] ?? 1)),
        $password !== '' ? password_hash($password, PASSWORD_DEFAULT) : null,
        json_encode($dungeon, JSON_UNESCAPED_UNICODE),
        json_encode($members, JSON_UNESCAPED_UNICODE),
        json_encode([], JSON_UNESCAPED_UNICODE),
    ]);
    $roomId = (int)$pdo->lastInsertId();
    $row = dlobbyRoomRow($pdo, $roomId);
    jsonResponse(['ok' => true, 'success' => true, 'room' => $row ? dlobbyPublicRoom($row, true) : null, 'room_id' => $roomId]);
}

if ($action === 'quick_join') {
    $stmt = $pdo->query("SELECT id FROM dungeon_rooms WHERE status='waiting' AND player_count < 4 ORDER BY player_count DESC, updated_at DESC LIMIT 1");
    $row = $stmt ? $stmt->fetch(PDO::FETCH_ASSOC) : false;
    if (!$row) {
        jsonResponse(['ok' => true, 'success' => true, 'room_id' => 0, 'empty' => true]);
    }
    jsonResponse(['ok' => true, 'success' => true, 'room_id' => (int)$row['id']]);
}

if ($action === 'join') {
    $roomId = (int)($input['room_id'] ?? 0);
    $room = $roomId > 0 ? dlobbyRoomRow($pdo, $roomId) : null;
    if (!$room || ($room['status'] ?? '') !== 'waiting') {
        jsonError('ไม่พบห้องนี้แล้ว', 404);
    }
    if (!empty($room['password_hash'])) {
        $pw = (string)($input['password'] ?? '');
        if (!password_verify($pw, (string)$room['password_hash'])) {
            jsonError('รหัสผ่านห้องไม่ถูกต้อง', 403);
        }
    }
    [$members] = dlobbyMembers($room);
    foreach ($members as $m) {
        if ((int)($m['char_id'] ?? 0) === $myId) {
            jsonResponse(['ok' => true, 'success' => true, 'room' => dlobbyPublicRoom($room, true), 'already' => true]);
        }
    }
    if (count($members) >= 4) {
        jsonError('ห้องเต็มแล้ว', 409);
    }
    $members[] = [
        'slot' => count($members), 'kind' => 'member', 'char_id' => $myId,
        'name' => (string)($char['name'] ?? 'Player'), 'level' => max(1, (int)($char['level'] ?? 1)),
        'fc' => (int)($char['combat_power'] ?? 0), 'ready' => false, 'is_bot' => false,
    ];
    dlobbySaveMembers($pdo, $roomId, $members);
    dlobbyPushChat($pdo, $roomId, $room, (string)($char['name'] ?? 'Player'), 'เข้าร่วมห้องแล้ว');
    $row = dlobbyRoomRow($pdo, $roomId);
    jsonResponse(['ok' => true, 'success' => true, 'room' => $row ? dlobbyPublicRoom($row, true) : null]);
}

if ($action === 'get' || $action === 'room_state') {
    $roomId = (int)($input['room_id'] ?? $_GET['room_id'] ?? 0);
    $room = $roomId > 0 ? dlobbyRoomRow($pdo, $roomId) : null;
    if (!$room) jsonError('ไม่พบห้องนี้แล้ว', 404);
    jsonResponse(['ok' => true, 'success' => true, 'room' => dlobbyPublicRoom($room, true)]);
}

if ($action === 'add_bot') {
    $roomId = (int)($input['room_id'] ?? 0);
    $room = $roomId > 0 ? dlobbyRoomRow($pdo, $roomId) : null;
    if (!$room) jsonError('ไม่พบห้องนี้แล้ว', 404);
    if ((int)$room['host_char_id'] !== $myId) jsonError('เฉพาะหัวหน้าห้องเท่านั้นที่เติมบอทได้', 403);
    if (($room['status'] ?? '') !== 'waiting') jsonError('ห้องเริ่มเล่นแล้ว', 409);
    [$members] = dlobbyMembers($room);
    if (count($members) >= 4) jsonError('ห้องเต็มแล้ว', 409);
    $used = array_column($members, 'name');
    $pick = null;
    foreach (dlobbyBotPool() as $b) {
        if (!in_array($b['name'], $used, true)) { $pick = $b; break; }
    }
    if (!$pick) $pick = dlobbyBotPool()[array_rand(dlobbyBotPool())];
    $lvl = max(1, (int)($char['level'] ?? 1));
    $pick['level'] = max(1, $lvl + random_int(-2, 3));
    $pick['fc'] = (int)round($pick['fc'] * (0.9 + $lvl / 100));
    $members[] = [
        'slot' => count($members), 'kind' => 'bot', 'char_id' => 0,
        'name' => $pick['name'], 'level' => $pick['level'], 'fc' => $pick['fc'],
        'cls' => $pick['cls'], 'ready' => true, 'is_bot' => true,
    ];
    dlobbySaveMembers($pdo, $roomId, $members);
    dlobbyPushChat($pdo, $roomId, $room, 'ระบบ', $pick['name'] . ' เข้าห้องในฐานะผู้ช่วย AI');
    $row = dlobbyRoomRow($pdo, $roomId);
    jsonResponse(['ok' => true, 'success' => true, 'room' => $row ? dlobbyPublicRoom($row, true) : null, 'bot' => $pick]);
}

if ($action === 'kick') {
    $roomId = (int)($input['room_id'] ?? 0);
    $slot = (int)($input['slot'] ?? -1);
    $room = $roomId > 0 ? dlobbyRoomRow($pdo, $roomId) : null;
    if (!$room) jsonError('ไม่พบห้องนี้แล้ว', 404);
    if ((int)$room['host_char_id'] !== $myId) jsonError('เฉพาะหัวหน้าห้องเท่านั้น', 403);
    [$members] = dlobbyMembers($room);
    if ($slot <= 0 || $slot >= count($members)) jsonError('สล็อตไม่ถูกต้อง', 400);
    $removed = $members[$slot];
    array_splice($members, $slot, 1);
    foreach ($members as $i => $m) $members[$i]['slot'] = $i;
    dlobbySaveMembers($pdo, $roomId, $members);
    dlobbyPushChat($pdo, $roomId, $room, 'ระบบ', 'นำ ' . (string)($removed['name'] ?? '') . ' ออกจากห้องแล้ว');
    $row = dlobbyRoomRow($pdo, $roomId);
    jsonResponse(['ok' => true, 'success' => true, 'room' => $row ? dlobbyPublicRoom($row, true) : null]);
}

if ($action === 'ready') {
    $roomId = (int)($input['room_id'] ?? 0);
    $room = $roomId > 0 ? dlobbyRoomRow($pdo, $roomId) : null;
    if (!$room) jsonError('ไม่พบห้องนี้แล้ว', 404);
    [$members] = dlobbyMembers($room);
    $found = false;
    foreach ($members as $i => $m) {
        if ((int)($m['char_id'] ?? 0) === $myId && empty($m['is_bot'])) {
            $members[$i]['ready'] = true;
            $found = true;
        }
    }
    if (!$found) jsonError('คุณไม่ได้อยู่ในห้องนี้', 403);
    dlobbySaveMembers($pdo, $roomId, $members);
    $row = dlobbyRoomRow($pdo, $roomId);
    jsonResponse(['ok' => true, 'success' => true, 'room' => $row ? dlobbyPublicRoom($row, true) : null]);
}

if ($action === 'start') {
    $roomId = (int)($input['room_id'] ?? 0);
    $room = $roomId > 0 ? dlobbyRoomRow($pdo, $roomId) : null;
    if (!$room) jsonError('ไม่พบห้องนี้แล้ว', 404);
    if ((int)$room['host_char_id'] !== $myId) jsonError('เฉพาะหัวหน้าห้องเท่านั้นที่เริ่มได้', 403);
    [$members] = dlobbyMembers($room);

    $fillBots = !empty($input['fill_bots']);
    while ($fillBots && count($members) < 4) {
        $used = array_column($members, 'name');
        $pick = null;
        foreach (dlobbyBotPool() as $b) {
            if (!in_array($b['name'], $used, true)) { $pick = $b; break; }
        }
        if (!$pick) $pick = dlobbyBotPool()[array_rand(dlobbyBotPool())];
        $lvl = (int)$room['host_level'];
        $members[] = [
            'slot' => count($members), 'kind' => 'bot', 'char_id' => 0,
            'name' => $pick['name'], 'level' => max(1, $lvl + random_int(-2, 3)),
            'fc' => (int)round($pick['fc'] * (0.9 + $lvl / 100)), 'cls' => $pick['cls'],
            'ready' => true, 'is_bot' => true,
        ];
    }

    foreach ($members as $m) {
        if (empty($m['is_bot']) && ($m['kind'] ?? '') !== 'host' && empty($m['ready'])) {
            jsonError('ยังมีสมาชิกที่ยังไม่กดพร้อม (READY)', 409);
        }
    }

    dlobbySaveMembers($pdo, $roomId, $members);
    $pdo->prepare("UPDATE dungeon_rooms SET status='playing', updated_at=NOW() WHERE id=?")->execute([$roomId]);
    $row = dlobbyRoomRow($pdo, $roomId);
    jsonResponse(['ok' => true, 'success' => true, 'room' => $row ? dlobbyPublicRoom($row, true) : null]);
}

if ($action === 'chat') {
    $roomId = (int)($input['room_id'] ?? 0);
    $room = $roomId > 0 ? dlobbyRoomRow($pdo, $roomId) : null;
    if (!$room) jsonError('ไม่พบห้องนี้แล้ว', 404);
    dlobbyPushChat($pdo, $roomId, $room, (string)($char['name'] ?? 'Player'), (string)($input['text'] ?? ''));
    $row = dlobbyRoomRow($pdo, $roomId);
    jsonResponse(['ok' => true, 'success' => true, 'room' => $row ? dlobbyPublicRoom($row, true) : null]);
}

if ($action === 'leave' || $action === 'finish') {
    $roomId = (int)($input['room_id'] ?? 0);
    $room = $roomId > 0 ? dlobbyRoomRow($pdo, $roomId) : null;
    if ($room) {
        if ((int)$room['host_char_id'] === $myId) {
            $pdo->prepare("UPDATE dungeon_rooms SET status='closed', updated_at=NOW() WHERE id=?")->execute([$roomId]);
        } else {
            [$members] = dlobbyMembers($room);
            $members = array_values(array_filter($members, fn ($m) => (int)($m['char_id'] ?? 0) !== $myId));
            foreach ($members as $i => $m) $members[$i]['slot'] = $i;
            if ($members) dlobbySaveMembers($pdo, $roomId, $members);
            else $pdo->prepare("DELETE FROM dungeon_rooms WHERE id=?")->execute([$roomId]);
        }
    }
    jsonResponse(['ok' => true, 'success' => true]);
}

jsonError('Unknown dungeon lobby action', 400);
