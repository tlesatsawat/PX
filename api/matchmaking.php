<?php
declare(strict_types=1);

/**
 * Pixel Legends Online - Matchmaking Queue API
 * Supports join / poll / cancel / invite_list for 1v1-4v4 mobile-first matchmaking.
 * Auto-matches balanced AI opponents when wait time exceeds 15-20 seconds.
 */
require_once __DIR__ . '/_helpers.php';

$pdo = getDB();

function mmEnsureTable(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS matchmaking_queue (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            char_id INT NOT NULL UNIQUE,
            name VARCHAR(64) NOT NULL,
            level INT NOT NULL DEFAULT 1,
            power INT NOT NULL DEFAULT 1000,
            mode VARCHAR(8) NOT NULL DEFAULT '2v2',
            status ENUM('waiting','matched','cancelled') NOT NULL DEFAULT 'waiting',
            joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_mm_mode_status (mode, status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
    // Cleanup stale entries older than 5 minutes
    try {
        $pdo->exec("DELETE FROM matchmaking_queue WHERE updated_at < (NOW() - INTERVAL 5 MINUTE)");
    } catch (Throwable $e) {
        // Ignore cleanup errors
    }
}

mmEnsureTable($pdo);

$user = requireAuth();
$char = getCharacter($user['id']);
if (!$char) {
    jsonError('Character not found', 404);
}

$input = getJsonInput();
$action = (string)($input['action'] ?? $_GET['action'] ?? 'poll');
$mode = in_array(($input['mode'] ?? $_GET['mode'] ?? '2v2'), ['1v1', '2v2', '3v3', '4v4'], true)
    ? (string)($input['mode'] ?? $_GET['mode'] ?? '2v2')
    : '2v2';

$teamSize = max(1, min(4, (int)$mode[0]));
$totalNeeded = $teamSize * 2;
$charId = (int)$char['id'];
$charName = (string)($char['name'] ?? $user['username'] ?? 'Player');
$charLevel = max(1, (int)($char['level'] ?? 1));
$charPower = max(1000, (int)($char['power'] ?? $char['combat_power'] ?? ($charLevel * 4500)));

if ($action === 'join') {
    $stmt = $pdo->prepare("
        INSERT INTO matchmaking_queue (char_id, name, level, power, mode, status, joined_at, updated_at)
        VALUES (?, ?, ?, ?, ?, 'waiting', NOW(), NOW())
        ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            level = VALUES(level),
            power = VALUES(power),
            mode = VALUES(mode),
            status = 'waiting',
            joined_at = NOW(),
            updated_at = NOW()
    ");
    $stmt->execute([$charId, $charName, $charLevel, $charPower, $mode]);

    $qStmt = $pdo->prepare("SELECT char_id, name, level, power, UNIX_TIMESTAMP(NOW()) - UNIX_TIMESTAMP(joined_at) AS elapsed FROM matchmaking_queue WHERE mode = ? AND status = 'waiting' ORDER BY joined_at ASC LIMIT ?");
    $qStmt->bindValue(1, $mode, PDO::PARAM_STR);
    $qStmt->bindValue(2, $totalNeeded, PDO::PARAM_INT);
    $qStmt->execute();
    $players = $qStmt->fetchAll(PDO::FETCH_ASSOC);

    jsonResponse([
        'ok' => true,
        'status' => 'waiting',
        'mode' => $mode,
        'team_size' => $teamSize,
        'total_needed' => $totalNeeded,
        'estimated_seconds' => 45,
        'elapsed_seconds' => 0,
        'power_range' => [
            'min' => (int)floor($charPower * 0.9 / 1000) * 1000,
            'max' => (int)ceil($charPower * 1.1 / 1000) * 1000,
        ],
        'queue' => $players,
    ]);
}

if ($action === 'cancel') {
    $stmt = $pdo->prepare("DELETE FROM matchmaking_queue WHERE char_id = ?");
    $stmt->execute([$charId]);
    jsonResponse(['ok' => true, 'status' => 'cancelled']);
}

if ($action === 'poll') {
    $upd = $pdo->prepare("UPDATE matchmaking_queue SET updated_at = NOW() WHERE char_id = ?");
    $upd->execute([$charId]);

    $meStmt = $pdo->prepare("SELECT mode, UNIX_TIMESTAMP(NOW()) - UNIX_TIMESTAMP(joined_at) AS elapsed FROM matchmaking_queue WHERE char_id = ? LIMIT 1");
    $meStmt->execute([$charId]);
    $meRow = $meStmt->fetch(PDO::FETCH_ASSOC);
    if (!$meRow) {
        jsonResponse(['ok' => true, 'status' => 'cancelled', 'queue' => []]);
    }
    $mode = (string)$meRow['mode'];
    $teamSize = max(1, min(4, (int)$mode[0]));
    $totalNeeded = $teamSize * 2;
    $elapsed = max(0, (int)$meRow['elapsed']);

    $qStmt = $pdo->prepare("SELECT char_id, name, level, power FROM matchmaking_queue WHERE mode = ? AND status = 'waiting' ORDER BY joined_at ASC LIMIT ?");
    $qStmt->bindValue(1, $mode, PDO::PARAM_STR);
    $qStmt->bindValue(2, $totalNeeded, PDO::PARAM_INT);
    $qStmt->execute();
    $players = $qStmt->fetchAll(PDO::FETCH_ASSOC);

    $matched = count($players) >= $totalNeeded || $elapsed >= 18;
    $opponents = [];
    if ($matched) {
        $botNames = ['Vega', 'Aria', 'Kael', 'Luna', 'Riven', 'Sora', 'Nyx', 'Orion'];
        $oppCount = $teamSize;
        for ($i = 0; $i < $oppCount; $i++) {
            $variance = 0.92 + (($i * 7 + $charId) % 16) / 100.0;
            $opponents[] = [
                'id' => -100 - $i,
                'name' => 'AI ' . $botNames[($i + $charId) % count($botNames)] . (($charLevel * 3 + $i * 11) % 99),
                'level' => max(1, $charLevel + ($i % 2 === 0 ? 0 : -1)),
                'power' => (int)round($charPower * $variance),
                'is_bot' => true,
            ];
        }
        $del = $pdo->prepare("DELETE FROM matchmaking_queue WHERE char_id = ?");
        $del->execute([$charId]);
    }

    jsonResponse([
        'ok' => true,
        'status' => $matched ? 'matched' : 'waiting',
        'mode' => $mode,
        'team_size' => $teamSize,
        'total_needed' => $totalNeeded,
        'elapsed_seconds' => $elapsed,
        'estimated_seconds' => 45,
        'queue' => $players,
        'opponents' => $opponents,
    ]);
}

jsonError('Unknown matchmaking action', 400);
