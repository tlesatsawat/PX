<?php
declare(strict_types=1);

/**
 * Pixel Legends Online - Marriage Hall API
 * Supports married couple status, intimacy gifts, ring upgrade, wedding ceremony,
 * single/propose mode, and confirmed divorce.
 */
require_once __DIR__ . '/_helpers.php';

$pdo = getDB();

function marEnsureSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS marriages (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            char_id INT NOT NULL UNIQUE,
            spouse_name VARCHAR(64) NOT NULL,
            spouse_level INT NOT NULL DEFAULT 1,
            ring_level TINYINT UNSIGNED NOT NULL DEFAULT 1,
            intimacy INT UNSIGNED NOT NULL DEFAULT 0,
            intimacy_level TINYINT UNSIGNED NOT NULL DEFAULT 1,
            roses INT UNSIGNED NOT NULL DEFAULT 5,
            giftboxes INT UNSIGNED NOT NULL DEFAULT 2,
            potions INT UNSIGNED NOT NULL DEFAULT 3,
            wedding_tier VARCHAR(24) NOT NULL DEFAULT 'standard',
            married_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
}

function marBuildBonus(int $ringLv, int $intLv): array
{
    return [
        'hp'  => 200 + $ringLv * 100 + $intLv * 40,
        'atk' => 20 + $ringLv * 15 + $intLv * 8,
        'def' => 15 + $ringLv * 12 + $intLv * 7,
        'luk' => 12 + $ringLv * 10 + $intLv * 5,
        'fc'  => 350 + $ringLv * 350 + $intLv * 140,
    ];
}

function marFormatPayload(PDO $pdo, array $char): array
{
    $cid = (int)$char['id'];
    $stmt = $pdo->prepare("SELECT * FROM marriages WHERE char_id = ? LIMIT 1");
    $stmt->execute([$cid]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        return [
            'ok' => true,
            'married' => false,
            'me' => ['id' => $cid, 'name' => (string)($char['name'] ?? 'Player'), 'level' => max(1, (int)($char['level'] ?? 1))],
            'bonus' => marBuildBonus(0, 0),
        ];
    }
    $ringLv = max(1, (int)$row['ring_level']);
    $intVal = (int)$row['intimacy'];
    $intLv = max(1, (int)floor($intVal / 1000) + 1);
    $nextCap = $intLv * 1000;
    return [
        'ok' => true,
        'married' => true,
        'me' => ['id' => $cid, 'name' => (string)($char['name'] ?? 'Player'), 'level' => max(1, (int)($char['level'] ?? 1))],
        'spouse' => ['name' => (string)$row['spouse_name'], 'level' => max(1, (int)$row['spouse_level'])],
        'ring_level' => $ringLv,
        'intimacy' => $intVal,
        'intimacy_cap' => $nextCap,
        'intimacy_level' => $intLv,
        'items' => [
            'ring' => 1,
            'rose' => (int)$row['roses'],
            'giftbox' => (int)$row['giftboxes'],
            'potion' => (int)$row['potions'],
        ],
        'wedding_tier' => (string)$row['wedding_tier'],
        'bonus' => marBuildBonus($ringLv, $intLv),
    ];
}

marEnsureSchema($pdo);
$char = requireCharacter($pdo);
$input = readJsonInput();
$action = (string)($input['action'] ?? $_GET['action'] ?? 'status');
$cid = (int)$char['id'];

if ($action === 'status') {
    jsonResponse(marFormatPayload($pdo, $char));
}

if ($action === 'propose') {
    $spouseName = trim((string)($input['spouse_name'] ?? 'Ciel_Star'));
    if ($spouseName === '') $spouseName = 'Ciel_Star';
    $spouseLv = max(1, min(99, (int)($input['spouse_level'] ?? (int)($char['level'] ?? 1))));
    $stmt = $pdo->prepare("
        INSERT INTO marriages (char_id, spouse_name, spouse_level, ring_level, intimacy, intimacy_level, roses, giftboxes, potions)
        VALUES (?, ?, ?, 1, 500, 1, 5, 2, 3)
        ON DUPLICATE KEY UPDATE spouse_name = VALUES(spouse_name), spouse_level = VALUES(spouse_level), updated_at = NOW()
    ");
    $stmt->execute([$cid, $spouseName, $spouseLv]);
    jsonResponse(marFormatPayload($pdo, $char));
}

if ($action === 'use_item' || $action === 'gift') {
    $itemType = (string)($input['item'] ?? 'rose');
    $map = [
        'rose'    => ['col' => 'roses',     'gain' => 150],
        'giftbox' => ['col' => 'giftboxes', 'gain' => 400],
        'potion'  => ['col' => 'potions',   'gain' => 600],
    ];
    if (!isset($map[$itemType])) {
        jsonError('ไม่พบไอเทมความสัมพันธ์ที่เลือก', 400);
    }
    $col = $map[$itemType]['col'];
    $gain = $map[$itemType]['gain'];
    $stmt = $pdo->prepare("UPDATE marriages SET {$col} = GREATEST(0, {$col} - 1), intimacy = intimacy + ?, intimacy_level = FLOOR((intimacy + ?) / 1000) + 1 WHERE char_id = ? AND {$col} > 0");
    $stmt->execute([$gain, $gain, $cid]);
    if ($stmt->rowCount() === 0) {
        jsonError('ไอเทมชนิดนี้หมดแล้ว หรือยังไม่ได้แต่งงาน', 400);
    }
    jsonResponse(marFormatPayload($pdo, $char));
}

if ($action === 'upgrade_ring') {
    $stmt = $pdo->prepare("UPDATE marriages SET ring_level = LEAST(15, ring_level + 1), intimacy = intimacy + 250 WHERE char_id = ?");
    $stmt->execute([$cid]);
    if ($stmt->rowCount() === 0) {
        jsonError('ยังไม่มีข้อมูลการสมรส', 400);
    }
    jsonResponse(marFormatPayload($pdo, $char));
}

if ($action === 'wedding') {
    $tier = in_array(($input['tier'] ?? 'standard'), ['standard', 'luxury', 'royal'], true)
        ? (string)$input['tier']
        : 'standard';
    $gain = $tier === 'royal' ? 1200 : ($tier === 'luxury' ? 600 : 300);
    $stmt = $pdo->prepare("UPDATE marriages SET wedding_tier = ?, intimacy = intimacy + ?, intimacy_level = FLOOR((intimacy + ?) / 1000) + 1 WHERE char_id = ?");
    $stmt->execute([$tier, $gain, $gain, $cid]);
    jsonResponse(marFormatPayload($pdo, $char));
}

if ($action === 'divorce') {
    $pdo->prepare("DELETE FROM marriages WHERE char_id = ?")->execute([$cid]);
    jsonResponse(marFormatPayload($pdo, $char));
}

jsonError('Unknown marriage action', 400);
