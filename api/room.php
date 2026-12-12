<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

/**
 * Send JSON response and terminate.
 */
function jsonResponse(array $data, int $statusCode = 200): void
{
    http_response_code($statusCode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Bootstrap PDO database connection from Phase 1 config if present, or fallback constants/env.
 */
function getRoomPdo(): PDO
{
    static $cachedPdo = null;
    if ($cachedPdo instanceof PDO) {
        return $cachedPdo;
    }

    $candidates = [
        __DIR__ . '/../config/db.php',
        __DIR__ . '/../config/database.php',
        __DIR__ . '/../includes/db.php',
        __DIR__ . '/../includes/config.php',
        __DIR__ . '/../db.php',
        __DIR__ . '/../config.php',
    ];

    foreach ($candidates as $file) {
        if (is_file($file)) {
            require_once $file;
        }
    }

    if (isset($GLOBALS['pdo']) && $GLOBALS['pdo'] instanceof PDO) {
        $cachedPdo = $GLOBALS['pdo'];
        return $cachedPdo;
    }
    if (isset($GLOBALS['conn']) && $GLOBALS['conn'] instanceof PDO) {
        $cachedPdo = $GLOBALS['conn'];
        return $cachedPdo;
    }
    if (function_exists('getDB')) {
        $db = getDB();
        if ($db instanceof PDO) {
            $cachedPdo = $db;
            return $cachedPdo;
        }
    }
    if (function_exists('getPDO')) {
        $db = getPDO();
        if ($db instanceof PDO) {
            $cachedPdo = $db;
            return $cachedPdo;
        }
    }

    $host = defined('DB_HOST') ? DB_HOST : (getenv('DB_HOST') ?: '127.0.0.1');
    $name = defined('DB_NAME') ? DB_NAME : (getenv('DB_NAME') ?: 'boomz_game');
    $user = defined('DB_USER') ? DB_USER : (getenv('DB_USER') ?: 'root');
    $pass = defined('DB_PASS') ? DB_PASS : (getenv('DB_PASS') ?: '');
    $charset = defined('DB_CHARSET') ? DB_CHARSET : 'utf8mb4';

    $dsn = "mysql:host={$host};dbname={$name};charset={$charset}";
    $cachedPdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    return $cachedPdo;
}

/**
 * Ensure pvp_rooms and game_sessions tables exist with required columns.
 */
function ensureRoomTables(PDO $pdo): void
{
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `pvp_rooms` (
            `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            `name` VARCHAR(80) NOT NULL,
            `host_id` INT UNSIGNED NOT NULL,
            `guest_id` INT UNSIGNED DEFAULT NULL,
            `password_hash` VARCHAR(255) DEFAULT NULL,
            `has_password` TINYINT(1) NOT NULL DEFAULT 0,
            `map_id` VARCHAR(32) NOT NULL DEFAULT 'green_valley',
            `status` ENUM('waiting','playing','finished') NOT NULL DEFAULT 'waiting',
            `host_ready` TINYINT(1) NOT NULL DEFAULT 1,
            `guest_ready` TINYINT(1) NOT NULL DEFAULT 1,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX `idx_status` (`status`),
            INDEX `idx_host` (`host_id`),
            INDEX `idx_guest` (`guest_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `game_sessions` (
            `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            `room_id` INT UNSIGNED NOT NULL,
            `map_id` VARCHAR(32) NOT NULL DEFAULT 'green_valley',
            `host_id` INT UNSIGNED NOT NULL,
            `guest_id` INT UNSIGNED NOT NULL,
            `host_hp` INT NOT NULL,
            `host_max_hp` INT NOT NULL,
            `guest_hp` INT NOT NULL,
            `guest_max_hp` INT NOT NULL,
            `host_x` FLOAT NOT NULL DEFAULT 180,
            `host_y` FLOAT NOT NULL DEFAULT 420,
            `guest_x` FLOAT NOT NULL DEFAULT 1100,
            `guest_y` FLOAT NOT NULL DEFAULT 420,
            `host_facing` TINYINT NOT NULL DEFAULT 1,
            `guest_facing` TINYINT NOT NULL DEFAULT -1,
            `host_delay` INT NOT NULL DEFAULT 900,
            `guest_delay` INT NOT NULL DEFAULT 900,
            `host_move_used` FLOAT NOT NULL DEFAULT 0,
            `guest_move_used` FLOAT NOT NULL DEFAULT 0,
            `current_turn_user_id` INT UNSIGNED NOT NULL,
            `turn_number` INT UNSIGNED NOT NULL DEFAULT 1,
            `wind_speed` DECIMAL(4,1) NOT NULL DEFAULT 0.0,
            `wind_direction` TINYINT NOT NULL DEFAULT 1,
            `terrain_carves` LONGTEXT NOT NULL,
            `last_simulation` LONGTEXT DEFAULT NULL,
            `status` ENUM('active','finished') NOT NULL DEFAULT 'active',
            `winner_id` INT UNSIGNED DEFAULT NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX `idx_room_id` (`room_id`),
            INDEX `idx_status` (`status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");
}

/**
 * Parse JSON body + POST/GET parameters uniformly.
 */
function getRequestData(): array
{
    $data = array_merge($_GET, $_POST);
    $raw = file_get_contents('php://input');
    if (is_string($raw) && $raw !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            $data = array_merge($data, $decoded);
        }
    }
    return $data;
}

/**
 * Normalize map identifier consistently across room.php, game.php, and game.js.
 */
function normalizeMapId($rawMapId): string
{
    $key = strtolower(trim((string)$rawMapId));
    $aliases = [
        '1' => 'green_valley',
        'forest' => 'green_valley',
        'valley' => 'green_valley',
        'green_valley' => 'green_valley',
        '2' => 'canyon_bridge',
        'canyon' => 'canyon_bridge',
        'canyon_bridge' => 'canyon_bridge',
        '3' => 'sky_fortress',
        'fortress' => 'sky_fortress',
        'sky_fortress' => 'sky_fortress',
    ];
    return $aliases[$key] ?? 'green_valley';
}

/**
 * Exact deterministic terrain height function matching api/game.php and js/game.js.
 */
function getTerrainHeight(string $mapId, float $x): int
{
    $x = max(0.0, min(1279.0, $x));
    $map = normalizeMapId($mapId);

    if ($map === 'canyon_bridge') {
        $gorge = exp(-pow(($x - 640.0) / 170.0, 2)) * 155.0;
        $y = 430.0 + $gorge - cos($x * 0.011) * 22.0;
    } elseif ($map === 'sky_fortress') {
        $peak = exp(-pow(($x - 640.0) / 120.0, 2)) * 95.0;
        $y = 460.0 - sin($x * 0.008) * 35.0 - $peak + cos($x * 0.02) * 14.0;
    } else {
        $y = 470.0 - sin($x * 0.0055) * 45.0 - cos($x * 0.013) * 24.0 + sin(($x - 640.0) * 0.003) * 18.0;
    }

    $yInt = (int)round($y);
    return max(180, min(660, $yInt));
}

/**
 * Check if a table exists in the current database.
 */
function tableExists(PDO $pdo, string $tableName): bool
{
    static $cache = [];
    if (array_key_exists($tableName, $cache)) {
        return $cache[$tableName];
    }
    $stmt = $pdo->prepare('SHOW TABLES LIKE ?');
    $stmt->execute([$tableName]);
    $cache[$tableName] = (bool)$stmt->fetchColumn();
    return $cache[$tableName];
}

/**
 * Get list of columns for a table.
 */
function getTableColumns(PDO $pdo, string $tableName): array
{
    static $cache = [];
    if (isset($cache[$tableName])) {
        return $cache[$tableName];
    }
    if (!tableExists($pdo, $tableName)) {
        $cache[$tableName] = [];
        return [];
    }
    $stmt = $pdo->query("SHOW COLUMNS FROM `{$tableName}`");
    $cols = [];
    foreach ($stmt->fetchAll() as $row) {
        $cols[$row['Field']] = true;
    }
    $cache[$tableName] = $cols;
    return $cols;
}

/**
 * Compute total player combat stats (base stats + equipped gear bonuses).
 */
function getPlayerTotalStats(PDO $pdo, int $userId): ?array
{
    $stmt = $pdo->prepare('SELECT id, username FROM `users` WHERE `id` = ? LIMIT 1');
    $stmt->execute([$userId]);
    $user = $stmt->fetch();
    if (!$user) {
        return null;
    }

    $char = function_exists('getCharacterByUserId') ? getCharacterByUserId($pdo, $userId) : null;
    if ($char && function_exists('computeCharacterFullStats')) {
        $full = computeCharacterFullStats($pdo, $char);
        $weaponName = 'ปืนใหญ่พื้นฐาน';
        $equippedMap = [];
        foreach ($full['equipped_items'] ?? [] as $eq) {
            $slot = (string)($eq['equip_slot'] ?: $eq['category'] ?? '');
            $equippedMap[$slot] = $eq;
            if ($slot === 'weapon') {
                $weaponName = (string)$eq['name'];
            }
        }
        return [
            'id' => (int)$char['id'],
            'user_id' => $userId,
            'name' => (string)$char['name'],
            'username' => (string)$user['username'],
            'display_name' => (string)$char['name'],
            'gender' => (string)($char['gender'] ?? 'male'),
            'class_type' => (string)($char['class_type'] ?? 'gunner'),
            'skin_color' => (string)($char['skin_color'] ?? '#f1c27d'),
            'hair_style' => (int)($char['hair_style'] ?? 1),
            'hair_color' => (string)($char['hair_color'] ?? '#3b2f2f'),
            'fashion_body' => (string)($char['fashion_body'] ?? 'body_villager'),
            'fashion_head' => (string)($char['fashion_head'] ?? 'head_hero'),
            'fashion_weapon' => (string)($char['fashion_weapon'] ?? 'cannon'),
            'level' => max(1, (int)$char['level']),
            'combat_power' => (int)$full['power_rating'],
            'power' => (int)$full['power_rating'],
            'weapon_name' => $weaponName,
            'equipped' => $equippedMap,
            'active_pet' => $full['active_pet'] ?? null,
            'avatar' => 'default',
            'max_hp' => max(500, (int)$full['total_hp']),
            'atk' => max(10, (int)$full['total_atk']),
            'def' => max(0, (int)$full['total_def']),
            'agi' => max(0, (int)$full['total_agi']),
            'luck' => max(0, (int)$full['total_luk']),
            'crit_rate' => (float)$full['crit_rate'],
            'dodge_rate' => (float)$full['dodge_rate'],
            'penetration' => 0.0,
            'lifesteal' => (float)$full['lifesteal_rate'],
            'initial_delay' => max(100, (int)$full['base_delay']),
        ];
    }

    return [
        'id' => $userId,
        'user_id' => $userId,
        'name' => (string)$user['username'],
        'username' => (string)$user['username'],
        'display_name' => (string)$user['username'],
        'level' => 1,
        'combat_power' => 150,
        'power' => 150,
        'weapon_name' => 'อาวุธประจำกาย',
        'equipped' => [],
        'avatar' => 'default',
        'max_hp' => 1200,
        'atk' => 120,
        'def' => 60,
        'agi' => 35,
        'luck' => 25,
        'crit_rate' => 8.0,
        'dodge_rate' => 5.0,
        'penetration' => 0.0,
        'lifesteal' => 0.0,
        'initial_delay' => 825,
    ];
}

try {
    $pdo = getRoomPdo();
    ensureRoomTables($pdo);

    $userId = (int)($_SESSION['user_id'] ?? 0);
    if ($userId <= 0) {
        jsonResponse(['success' => false, 'message' => 'กรุณาเข้าสู่ระบบก่อนใช้งานห้องประลอง'], 401);
    }

    $req = getRequestData();
    $action = strtolower(trim((string)($req['action'] ?? 'list')));

    switch ($action) {
        case 'list': {
            $stmt = $pdo->query("
                SELECT
                    r.id,
                    r.name,
                    r.host_id,
                    r.guest_id,
                    r.has_password,
                    r.map_id,
                    r.status,
                    r.created_at,
                    COALESCE(c.name, u.username) AS host_name,
                    COALESCE(c.level, 1) AS host_level,
                    gs.id AS session_id
                FROM `pvp_rooms` r
                INNER JOIN `users` u ON u.id = r.host_id
                LEFT JOIN `characters` c ON c.user_id = r.host_id
                LEFT JOIN `game_sessions` gs ON gs.room_id = r.id AND gs.status = 'active'
                WHERE r.status IN ('waiting', 'playing')
                ORDER BY r.status = 'waiting' DESC, r.id DESC
                LIMIT 50
            ");
            $rooms = [];
            foreach ($stmt->fetchAll() as $row) {
                $playerCount = $row['guest_id'] !== null ? 2 : 1;
                $rooms[] = [
                    'id' => (int)$row['id'],
                    'name' => (string)$row['name'],
                    'host_id' => (int)$row['host_id'],
                    'host_name' => (string)$row['host_name'],
                    'host_level' => (int)$row['host_level'],
                    'guest_id' => $row['guest_id'] !== null ? (int)$row['guest_id'] : null,
                    'player_count' => $playerCount,
                    'max_players' => 2,
                    'has_password' => (bool)$row['has_password'],
                    'map_id' => normalizeMapId($row['map_id']),
                    'map' => normalizeMapId($row['map_id']),
                    'status' => (string)$row['status'],
                    'session_id' => $row['session_id'] !== null ? (int)$row['session_id'] : null,
                    'created_at' => $row['created_at'],
                ];
            }
            jsonResponse(['success' => true, 'rooms' => $rooms]);
        }

        case 'create': {
            $name = trim((string)($req['name'] ?? ''));
            if ($name === '') {
                $name = 'Arena #' . random_int(100, 999);
            }
            if (mb_strlen($name) > 80) {
                $name = mb_substr($name, 0, 80);
            }

            $password = (string)($req['password'] ?? '');
            $hasPassword = $password !== '' ? 1 : 0;
            $passwordHash = $hasPassword ? password_hash($password, PASSWORD_DEFAULT) : null;
            $mapId = normalizeMapId($req['map_id'] ?? $req['map'] ?? 'green_valley');

            $pdo->beginTransaction();
            try {
                // Close any stale waiting rooms owned by this user and detach as guest from waiting rooms
                $stmtClose = $pdo->prepare("DELETE FROM `pvp_rooms` WHERE `host_id` = ? AND `status` = 'waiting'");
                $stmtClose->execute([$userId]);

                $stmtLeave = $pdo->prepare("UPDATE `pvp_rooms` SET `guest_id` = NULL WHERE `guest_id` = ? AND `status` = 'waiting'");
                $stmtLeave->execute([$userId]);

                $stmtCheckActive = $pdo->prepare("
                    SELECT `id` FROM `pvp_rooms`
                    WHERE (`host_id` = ? OR `guest_id` = ?) AND `status` = 'playing'
                    LIMIT 1
                ");
                $stmtCheckActive->execute([$userId, $userId]);
                if ($stmtCheckActive->fetch()) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'คุณกำลังอยู่ในแมตช์ที่กำลังแข่งขันอยู่'], 409);
                }

                $stmtInsert = $pdo->prepare("
                    INSERT INTO `pvp_rooms` (`name`, `host_id`, `password_hash`, `has_password`, `map_id`, `status`, `host_ready`, `guest_ready`)
                    VALUES (?, ?, ?, ?, ?, 'waiting', 1, 1)
                ");
                $stmtInsert->execute([$name, $userId, $passwordHash, $hasPassword, $mapId]);
                $roomId = (int)$pdo->lastInsertId();

                $pdo->commit();
                $hostStats = getPlayerTotalStats($pdo, $userId);
                jsonResponse([
                    'success' => true,
                    'message' => 'สร้างห้องประลองสำเร็จ',
                    'room_id' => $roomId,
                    'map_id' => $mapId,
                    'has_password' => (bool)$hasPassword,
                    'room' => [
                        'id' => $roomId,
                        'name' => $name,
                        'host_id' => $userId,
                        'guest_id' => null,
                        'map_id' => $mapId,
                        'map' => $mapId,
                        'status' => 'waiting',
                        'host' => $hostStats,
                        'guest' => null,
                    ],
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        case 'join': {
            $roomId = (int)($req['room_id'] ?? 0);
            $password = (string)($req['password'] ?? '');
            if ($roomId <= 0) {
                jsonResponse(['success' => false, 'message' => 'รหัสห้องไม่ถูกต้อง'], 400);
            }

            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare('SELECT * FROM `pvp_rooms` WHERE `id` = ? FOR UPDATE');
                $stmt->execute([$roomId]);
                $room = $stmt->fetch();

                if (!$room) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ไม่พบห้องประลองนี้'], 404);
                }

                if ((int)$room['host_id'] === $userId || (int)$room['guest_id'] === $userId) {
                    $pdo->commit();
                    jsonResponse([
                        'success' => true,
                        'message' => 'อยู่ในห้องแล้ว',
                        'room_id' => $roomId,
                        'room' => [
                            'id' => $roomId,
                            'name' => (string)$room['name'],
                            'map_id' => normalizeMapId($room['map_id']),
                            'map' => normalizeMapId($room['map_id']),
                            'status' => (string)$room['status'],
                            'host' => getPlayerTotalStats($pdo, (int)$room['host_id']),
                            'guest' => $room['guest_id'] ? getPlayerTotalStats($pdo, (int)$room['guest_id']) : null,
                        ],
                    ]);
                }

                if ($room['status'] !== 'waiting') {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ห้องนี้เริ่มเกมไปแล้ว'], 409);
                }

                if ($room['guest_id'] !== null) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ห้องเต็มแล้ว'], 409);
                }

                if ((int)$room['has_password'] === 1) {
                    $hash = (string)($room['password_hash'] ?? '');
                    if ($password === '' || !password_verify($password, $hash)) {
                        $pdo->rollBack();
                        jsonResponse(['success' => false, 'message' => 'รหัสผ่านห้องไม่ถูกต้อง'], 403);
                    }
                }

                // Leave any previous waiting room
                $stmtCleanHost = $pdo->prepare("DELETE FROM `pvp_rooms` WHERE `host_id` = ? AND `status` = 'waiting' AND `id` <> ?");
                $stmtCleanHost->execute([$userId, $roomId]);
                $stmtCleanGuest = $pdo->prepare("UPDATE `pvp_rooms` SET `guest_id` = NULL WHERE `guest_id` = ? AND `status` = 'waiting' AND `id` <> ?");
                $stmtCleanGuest->execute([$userId, $roomId]);

                $stmtJoin = $pdo->prepare("UPDATE `pvp_rooms` SET `guest_id` = ?, `guest_ready` = 1 WHERE `id` = ?");
                $stmtJoin->execute([$userId, $roomId]);

                $pdo->commit();
                jsonResponse([
                    'success' => true,
                    'message' => 'เข้าร่วมห้องสำเร็จ',
                    'room_id' => $roomId,
                    'room' => [
                        'id' => $roomId,
                        'name' => (string)$room['name'],
                        'map_id' => normalizeMapId($room['map_id']),
                        'map' => normalizeMapId($room['map_id']),
                        'status' => 'waiting',
                        'host' => getPlayerTotalStats($pdo, (int)$room['host_id']),
                        'guest' => getPlayerTotalStats($pdo, $userId),
                    ],
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        case 'leave': {
            $roomId = (int)($req['room_id'] ?? 0);
            $pdo->beginTransaction();
            try {
                if ($roomId > 0) {
                    $stmt = $pdo->prepare('SELECT * FROM `pvp_rooms` WHERE `id` = ? FOR UPDATE');
                    $stmt->execute([$roomId]);
                } else {
                    $stmt = $pdo->prepare("SELECT * FROM `pvp_rooms` WHERE (`host_id` = ? OR `guest_id` = ?) AND `status` IN ('waiting','playing') ORDER BY `id` DESC LIMIT 1 FOR UPDATE");
                    $stmt->execute([$userId, $userId]);
                }
                $room = $stmt->fetch();

                if (!$room) {
                    $pdo->commit();
                    jsonResponse(['success' => true, 'message' => 'ออกจากห้องแล้ว']);
                }

                $rid = (int)$room['id'];
                $isHost = (int)$room['host_id'] === $userId;
                $isGuest = $room['guest_id'] !== null && (int)$room['guest_id'] === $userId;

                if (!$isHost && !$isGuest) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'คุณไม่ได้อยู่ในห้องนี้'], 403);
                }

                if ($room['status'] === 'waiting') {
                    if ($isHost) {
                        if ($room['guest_id'] !== null) {
                            $newHostId = (int)$room['guest_id'];
                            $stmtTransfer = $pdo->prepare('UPDATE `pvp_rooms` SET `host_id` = ?, `guest_id` = NULL, `host_ready` = 1 WHERE `id` = ?');
                            $stmtTransfer->execute([$newHostId, $rid]);
                        } else {
                            $stmtDel = $pdo->prepare('DELETE FROM `pvp_rooms` WHERE `id` = ?');
                            $stmtDel->execute([$rid]);
                        }
                    } else {
                        $stmtDetach = $pdo->prepare('UPDATE `pvp_rooms` SET `guest_id` = NULL, `guest_ready` = 1 WHERE `id` = ?');
                        $stmtDetach->execute([$rid]);
                    }
                } elseif ($room['status'] === 'playing') {
                    // Forfeit active match if player leaves mid-game
                    $winnerId = $isHost ? (int)$room['guest_id'] : (int)$room['host_id'];
                    $stmtEndRoom = $pdo->prepare("UPDATE `pvp_rooms` SET `status` = 'finished' WHERE `id` = ?");
                    $stmtEndRoom->execute([$rid]);

                    $stmtEndSession = $pdo->prepare("
                        UPDATE `game_sessions`
                        SET `status` = 'finished', `winner_id` = ?
                        WHERE `room_id` = ? AND `status` = 'active'
                    ");
                    $stmtEndSession->execute([$winnerId, $rid]);
                }

                $pdo->commit();
                jsonResponse(['success' => true, 'message' => 'ออกจากห้องเรียบร้อย']);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        case 'status': {
            $roomId = (int)($req['room_id'] ?? 0);
            if ($roomId > 0) {
                $stmt = $pdo->prepare('SELECT * FROM `pvp_rooms` WHERE `id` = ? LIMIT 1');
                $stmt->execute([$roomId]);
            } else {
                $stmt = $pdo->prepare("
                    SELECT * FROM `pvp_rooms`
                    WHERE (`host_id` = ? OR `guest_id` = ?) AND `status` IN ('waiting', 'playing')
                    ORDER BY `id` DESC LIMIT 1
                ");
                $stmt->execute([$userId, $userId]);
            }

            $room = $stmt->fetch();
            if (!$room) {
                jsonResponse(['success' => false, 'message' => 'ไม่พบห้องประลอง'], 404);
            }

            $hostStats = getPlayerTotalStats($pdo, (int)$room['host_id']);
            $guestStats = $room['guest_id'] !== null ? getPlayerTotalStats($pdo, (int)$room['guest_id']) : null;

            $stmtSess = $pdo->prepare('SELECT `id`, `status`, `winner_id` FROM `game_sessions` WHERE `room_id` = ? ORDER BY `id` DESC LIMIT 1');
            $stmtSess->execute([(int)$room['id']]);
            $sessionRow = $stmtSess->fetch();

            jsonResponse([
                'success' => true,
                'room' => [
                    'id' => (int)$room['id'],
                    'name' => (string)$room['name'],
                    'host_id' => (int)$room['host_id'],
                    'guest_id' => $room['guest_id'] !== null ? (int)$room['guest_id'] : null,
                    'has_password' => (bool)$room['has_password'],
                    'map_id' => normalizeMapId($room['map_id']),
                    'map' => normalizeMapId($room['map_id']),
                    'status' => (string)$room['status'],
                    'host_ready' => (bool)$room['host_ready'],
                    'guest_ready' => (bool)$room['guest_ready'],
                    'is_host' => (int)$room['host_id'] === $userId,
                    'session_id' => $sessionRow ? (int)$sessionRow['id'] : null,
                    'session_status' => $sessionRow ? (string)$sessionRow['status'] : null,
                    'winner_id' => ($sessionRow && $sessionRow['winner_id'] !== null) ? (int)$sessionRow['winner_id'] : null,
                    'host' => $hostStats,
                    'guest' => $guestStats,
                ],
            ]);
        }

        case 'ready': {
            $roomId = (int)($req['room_id'] ?? 0);
            $stmt = $pdo->prepare('UPDATE `pvp_rooms` SET `guest_ready` = 1 - `guest_ready` WHERE `id` = ? AND `guest_id` = ?');
            $stmt->execute([$roomId, $userId]);
            jsonResponse(['success' => true, 'message' => 'อัปเดตสถานะพร้อมแล้ว']);
        }

        case 'start': {
            $roomId = (int)($req['room_id'] ?? 0);
            if ($roomId <= 0) {
                jsonResponse(['success' => false, 'message' => 'กรุณาระบุห้องประลอง'], 400);
            }

            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare('SELECT * FROM `pvp_rooms` WHERE `id` = ? FOR UPDATE');
                $stmt->execute([$roomId]);
                $room = $stmt->fetch();

                if (!$room) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ไม่พบห้องประลอง'], 404);
                }

                if ((int)$room['host_id'] !== $userId) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'เฉพาะหัวหน้าห้องเท่านั้นที่สามารถเริ่มเกมได้'], 403);
                }

                if ($room['status'] !== 'waiting') {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ห้องนี้ไม่อยู่ในสถานะรอเริ่มเกม'], 409);
                }

                if ($room['guest_id'] === null) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ต้องมีผู้เล่น 2 คนจึงจะเริ่มประลองได้'], 400);
                }

                $hostId = (int)$room['host_id'];
                $guestId = (int)$room['guest_id'];
                $mapId = normalizeMapId($req['map_id'] ?? $room['map_id']);

                $hostStats = getPlayerTotalStats($pdo, $hostId);
                $guestStats = getPlayerTotalStats($pdo, $guestId);
                if (!$hostStats || !$guestStats) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ไม่พบข้อมูลตัวละครผู้เล่น'], 404);
                }

                // Initial Delay = 1000 - AGI * 5; lower delay goes first
                $hostDelay = (int)$hostStats['initial_delay'];
                $guestDelay = (int)$guestStats['initial_delay'];
                $firstTurnUserId = ($hostDelay <= $guestDelay) ? $hostId : $guestId;

                // Randomize initial wind in range [-4.0, +4.0] at 0.1 precision
                $windTenths = random_int(-40, 40);
                $windDirection = $windTenths < 0 ? -1 : 1;
                $windSpeed = round(abs($windTenths) / 10.0, 1);

                // Deterministic initial spawn coordinates on terrain
                $hostX = 180.0;
                $guestX = 1100.0;
                $hostY = (float)getTerrainHeight($mapId, $hostX);
                $guestY = (float)getTerrainHeight($mapId, $guestX);

                $stmtSess = $pdo->prepare("
                    INSERT INTO `game_sessions` (
                        `room_id`, `map_id`, `host_id`, `guest_id`,
                        `host_hp`, `host_max_hp`, `guest_hp`, `guest_max_hp`,
                        `host_x`, `host_y`, `guest_x`, `guest_y`,
                        `host_facing`, `guest_facing`,
                        `host_delay`, `guest_delay`,
                        `host_move_used`, `guest_move_used`,
                        `current_turn_user_id`, `turn_number`,
                        `wind_speed`, `wind_direction`,
                        `terrain_carves`, `status`
                    ) VALUES (
                        ?, ?, ?, ?,
                        ?, ?, ?, ?,
                        ?, ?, ?, ?,
                        1, -1,
                        ?, ?,
                        0, 0,
                        ?, 1,
                        ?, ?,
                        '[]', 'active'
                    )
                ");
                $stmtSess->execute([
                    $roomId, $mapId, $hostId, $guestId,
                    $hostStats['max_hp'], $hostStats['max_hp'],
                    $guestStats['max_hp'], $guestStats['max_hp'],
                    $hostX, $hostY, $guestX, $guestY,
                    $hostDelay, $guestDelay,
                    $firstTurnUserId,
                    $windSpeed, $windDirection,
                ]);
                $sessionId = (int)$pdo->lastInsertId();

                $stmtUpdateRoom = $pdo->prepare("UPDATE `pvp_rooms` SET `status` = 'playing', `map_id` = ? WHERE `id` = ?");
                $stmtUpdateRoom->execute([$mapId, $roomId]);

                $pdo->commit();

                jsonResponse([
                    'success' => true,
                    'message' => 'เริ่มการประลองแล้ว!',
                    'room_id' => $roomId,
                    'session_id' => $sessionId,
                    'room' => [
                        'id' => $roomId,
                        'name' => (string)$room['name'],
                        'map_id' => $mapId,
                        'status' => 'playing',
                        'session_id' => $sessionId,
                        'host' => $hostStats,
                        'guest' => $guestStats,
                    ],
                    'session' => [
                        'id' => $sessionId,
                        'map_id' => $mapId,
                        'host_id' => $hostId,
                        'guest_id' => $guestId,
                        'host_max_hp' => $hostStats['max_hp'],
                        'guest_max_hp' => $guestStats['max_hp'],
                        'host_delay' => $hostDelay,
                        'guest_delay' => $guestDelay,
                        'current_turn_user_id' => $firstTurnUserId,
                        'wind_speed' => $windSpeed,
                        'wind_direction' => $windDirection,
                        'wind' => round($windSpeed * $windDirection, 1),
                    ],
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        default:
            jsonResponse(['success' => false, 'message' => 'ไม่รองรับคำสั่งนี้: ' . $action], 400);
    }
} catch (Throwable $e) {
    jsonResponse([
        'success' => false,
        'message' => 'เกิดข้อผิดพลาดในระบบห้องประลอง: ' . $e->getMessage(),
    ], 500);
}
