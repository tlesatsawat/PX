<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';

header('Content-Type: application/json; charset=utf-8');

try {
    $pdo = getDb();
    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];

    $action = strtolower(trim((string)($_GET['action'] ?? 'online_players')));
    $input = readJsonInput();
    if (!empty($input['action'])) {
        $action = strtolower(trim((string)$input['action']));
    }

    // Ensure invites table exists
    $pdo->exec("CREATE TABLE IF NOT EXISTS room_invites (
        id INT AUTO_INCREMENT PRIMARY KEY,
        room_id INT NOT NULL,
        from_char_id INT NOT NULL,
        to_char_id INT NOT NULL,
        room_title VARCHAR(120) NOT NULL DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    if ($action === 'online_players') {
        $stmt = $pdo->prepare("
            SELECT c.*, COALESCE(g.name, '') AS guild_name
            FROM characters c
            LEFT JOIN guild_members gm ON gm.character_id = c.id
            LEFT JOIN guilds g ON g.id = gm.guild_id
            WHERE c.id <> ?
            ORDER BY c.level DESC, c.id DESC
            LIMIT 20
        ");
        $stmt->execute([$charId]);
        $rawRows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $rows = array_map(fn($r) => [
            'id' => (int)$r['id'],
            'name' => (string)$r['name'],
            'level' => (int)$r['level'],
            'hero_class' => (string)($r['hero_class'] ?? 'swordsman'),
            'hero_skin' => (string)($r['hero_skin'] ?? ''),
            'guild_name' => (string)($r['guild_name'] ?? ''),
        ], $rawRows);
        echo json_encode(['ok' => true, 'players' => $rows], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'update_settings') {
        $roomId = (int)($input['room_id'] ?? 0);
        $dungeonId = trim((string)($input['dungeon_id'] ?? ''));
        $difficulty = strtolower(trim((string)($input['difficulty'] ?? 'normal')));
        $password = trim((string)($input['password'] ?? ''));
        if ($roomId <= 0) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'ไม่พบรหัสห้อง'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $room = $pdo->prepare("SELECT * FROM dungeon_rooms WHERE id = ? LIMIT 1");
        $room->execute([$roomId]);
        $r = $room->fetch(PDO::FETCH_ASSOC);
        if (!$r || (int)$r['host_character_id'] !== $charId) {
            http_response_code(403);
            echo json_encode(['ok' => false, 'error' => 'เฉพาะหัวหน้าห้องเท่านั้นที่แก้ไขการตั้งค่าได้'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        if (!in_array($difficulty, ['easy', 'normal', 'hard', 'heroic'], true)) $difficulty = 'normal';
        $sets = ['difficulty = ?'];
        $params = [$difficulty];
        if ($dungeonId !== '') {
            $sets[] = 'dungeon_id = ?';
            $params[] = $dungeonId;
        }
        if (array_key_exists('password', $input)) {
            $sets[] = 'password = ?';
            $params[] = $password;
        }
        $params[] = $roomId;
        $pdo->prepare("UPDATE dungeon_rooms SET " . implode(', ', $sets) . " WHERE id = ?")->execute($params);
        echo json_encode(['ok' => true, 'room_id' => $roomId, 'dungeon_id' => $dungeonId ?: $r['dungeon_id'], 'difficulty' => $difficulty], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'send_invite') {
        $roomId = (int)($input['room_id'] ?? 0);
        $toCharId = (int)($input['to_char_id'] ?? 0);
        $title = trim((string)($input['room_title'] ?? 'ห้องดันเจี้ยน'));
        if ($roomId <= 0 || $toCharId <= 0) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'ข้อมูลคำเชิญไม่ครบถ้วน'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $pdo->prepare("INSERT INTO room_invites (room_id, from_char_id, to_char_id, room_title) VALUES (?, ?, ?, ?)")
            ->execute([$roomId, $charId, $toCharId, $title]);
        echo json_encode(['ok' => true, 'message' => 'ส่งคำเชิญเข้าปาร์ตี้เรียบร้อยแล้ว!'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'ไม่รองรับคำสั่ง: ' . $action], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
}
