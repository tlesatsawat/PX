<?php
declare(strict_types=1);

/**
 * Pixel Legends Online - Dungeon Lobby API
 * Auto-cleans finished/stale rooms on every list/refresh request.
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
            title VARCHAR(80) NOT NULL,
            category VARCHAR(32) NOT NULL DEFAULT 'dragon_castle',
            difficulty ENUM('Easy','Normal','Hard','Hell') NOT NULL DEFAULT 'Normal',
            boss_key VARCHAR(40) NOT NULL DEFAULT 'ignis_dragon',
            boss_name VARCHAR(80) NOT NULL DEFAULT 'มังกรเพลิงอิกนิส (Ignis Dragon)',
            host_char_id INT NOT NULL,
            host_name VARCHAR(64) NOT NULL,
            host_level INT NOT NULL DEFAULT 1,
            player_count TINYINT UNSIGNED NOT NULL DEFAULT 1,
            max_players TINYINT UNSIGNED NOT NULL DEFAULT 4,
            status ENUM('waiting','playing','finished') NOT NULL DEFAULT 'waiting',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_dlobby_status (status),
            INDEX idx_dlobby_cat (category)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
}

function dlobbyCleanupStaleRooms(PDO $pdo): void
{
    try {
        $pdo->exec("DELETE FROM dungeon_rooms WHERE host_char_id <= 0 OR host_name IN ('AaisLazopih','JohnKuvan','Ciel_Star','ลูกเจี๊ยบซิ่ง','Katarina','DragonLord')");
        $pdo->exec("DELETE FROM dungeon_rooms WHERE status = 'finished'");
        $pdo->exec("DELETE FROM dungeon_rooms WHERE status = 'waiting' AND updated_at < (NOW() - INTERVAL 5 MINUTE)");
        $pdo->exec("DELETE FROM dungeon_rooms WHERE status = 'playing' AND updated_at < (NOW() - INTERVAL 20 MINUTE)");
    } catch (Throwable $e) {
        // Ignore cleanup errors
    }
}

function dlobbyCatalog(): array
{
    return [
        ['category' => 'dragon_castle',  'boss_key' => 'ignis_dragon',   'boss_name' => 'มังกรเพลิงอิกนิส (Ignis Dragon)',   'title' => 'ลุยบอสมังกรไฟ'],
        ['category' => 'dragon_castle',  'boss_key' => 'crystal_golem',  'boss_name' => 'โกเลมคริสตัล (Crystal Golem)',     'title' => 'ฟาร์มหินตีบวก'],
        ['category' => 'ancient_temple', 'boss_key' => 'anubis_pharaoh', 'boss_name' => 'อานูบิสฟาโรห์ (Anubis Pharaoh)',   'title' => 'ฝ่าด่านอียิปต์โบราณ'],
        ['category' => 'clock_tower',    'boss_key' => 'frost_yeti',     'boss_name' => 'เยติหิมะ (Frost Yeti)',            'title' => 'ดันเจี้ยนหิมะมือใหม่'],
        ['category' => 'ancient_temple', 'boss_key' => 'night_witch',    'boss_name' => 'แม่มดราตรี (Night Witch)',         'title' => 'ล่าแม่มดราตรี'],
        ['category' => 'clock_tower',    'boss_key' => 'god_chronos',    'boss_name' => 'เทพโครนอส (God Chronos)',          'title' => 'ยอดเขาเทพโครนอส'],
    ];
}

dlobbyEnsureSchema($pdo);
$char = requireCharacter($pdo);
$input = readJsonInput();
$action = (string)($input['action'] ?? $_GET['action'] ?? 'list');

// Always clean up finished & stale rooms on list/refresh
dlobbyCleanupStaleRooms($pdo);

if ($action === 'list') {
    $cat = (string)($input['category'] ?? $_GET['category'] ?? 'all');
    $hideFull = !empty($input['hide_full']) || (($_GET['hide_full'] ?? '') === '1');
    $search = trim((string)($input['search'] ?? $_GET['search'] ?? ''));

    $sql = "SELECT * FROM dungeon_rooms WHERE status IN ('waiting','playing')";
    $params = [];
    if ($cat !== '' && $cat !== 'all') {
        $sql .= " AND category = ?";
        $params[] = $cat;
    }
    if ($hideFull) {
        $sql .= " AND player_count < max_players AND status = 'waiting'";
    }
    if ($search !== '') {
        $num = ltrim($search, '#');
        if (ctype_digit($num)) {
            $sql .= " AND id = ?";
            $params[] = (int)$num;
        } else {
            $sql .= " AND (title LIKE ? OR boss_name LIKE ? OR host_name LIKE ?)";
            $like = '%' . $search . '%';
            array_push($params, $like, $like, $like);
        }
    }
    $sql .= " ORDER BY (status = 'waiting' AND player_count < max_players) DESC, updated_at DESC LIMIT 48";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rooms = $stmt->fetchAll(PDO::FETCH_ASSOC);

    jsonResponse([
        'ok' => true,
        'rooms' => $rooms,
        'catalog' => dlobbyCatalog(),
        'cleaned' => true,
    ]);
}

if ($action === 'create') {
    $bossKey = (string)($input['boss_key'] ?? 'ignis_dragon');
    $diff = in_array(($input['difficulty'] ?? 'Normal'), ['Easy', 'Normal', 'Hard', 'Hell'], true)
        ? (string)$input['difficulty']
        : 'Normal';
    $meta = dlobbyCatalog()[0];
    foreach (dlobbyCatalog() as $item) {
        if ($item['boss_key'] === $bossKey) {
            $meta = $item;
            break;
        }
    }
    $title = trim((string)($input['title'] ?? '')) ?: $meta['title'];
    $stmt = $pdo->prepare("
        INSERT INTO dungeon_rooms (title, category, difficulty, boss_key, boss_name, host_char_id, host_name, host_level, player_count, max_players, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 4, 'waiting')
    ");
    $stmt->execute([
        $title,
        $meta['category'],
        $diff,
        $meta['boss_key'],
        $meta['boss_name'],
        (int)$char['id'],
        (string)($char['name'] ?? 'Player'),
        max(1, (int)($char['level'] ?? 1)),
    ]);
    $roomId = (int)$pdo->lastInsertId();
    jsonResponse(['ok' => true, 'room_id' => $roomId, 'boss_key' => $meta['boss_key'], 'difficulty' => $diff]);
}

if ($action === 'join' || $action === 'quick_join') {
    $roomId = (int)($input['room_id'] ?? 0);
    if ($action === 'quick_join' || $roomId <= 0) {
        $stmt = $pdo->query("SELECT id FROM dungeon_rooms WHERE status = 'waiting' AND player_count < max_players ORDER BY player_count DESC, updated_at DESC LIMIT 1");
        $row = $stmt ? $stmt->fetch(PDO::FETCH_ASSOC) : false;
        if ($row) {
            $roomId = (int)$row['id'];
        } else {
            // Auto-create a fresh waiting room
            $meta = dlobbyCatalog()[0];
            $ins = $pdo->prepare("
                INSERT INTO dungeon_rooms (title, category, difficulty, boss_key, boss_name, host_char_id, host_name, host_level, player_count, max_players, status)
                VALUES (?, ?, 'Normal', ?, ?, ?, ?, ?, 1, 4, 'waiting')
            ");
            $ins->execute([
                $meta['title'], $meta['category'], $meta['boss_key'], $meta['boss_name'],
                (int)$char['id'], (string)($char['name'] ?? 'Player'), max(1, (int)($char['level'] ?? 1)),
            ]);
            jsonResponse(['ok' => true, 'room_id' => (int)$pdo->lastInsertId(), 'created' => true]);
        }
    }

    $upd = $pdo->prepare("UPDATE dungeon_rooms SET player_count = LEAST(max_players, player_count + 1), updated_at = NOW() WHERE id = ? AND status = 'waiting' AND player_count < max_players");
    $upd->execute([$roomId]);
    if ($upd->rowCount() === 0) {
        jsonError('ห้องเต็มหรือกำลังต่อสู้อยู่แล้ว', 409);
    }
    jsonResponse(['ok' => true, 'room_id' => $roomId, 'joined' => true]);
}

if ($action === 'finish') {
    $roomId = (int)($input['room_id'] ?? 0);
    if ($roomId > 0) {
        $pdo->prepare("DELETE FROM dungeon_rooms WHERE id = ?")->execute([$roomId]);
    }
    dlobbyCleanupStaleRooms($pdo);
    jsonResponse(['ok' => true, 'deleted' => true]);
}

jsonError('Unknown dungeon lobby action', 400);
