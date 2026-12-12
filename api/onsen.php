<?php
declare(strict_types=1);

/**
 * Pixel Legends Online - Onsen Hot Spring API
 * Grants real EXP every 60s of soaking, scaled by VIP level with a daily free limit.
 */
require_once __DIR__ . '/_helpers.php';

$pdo = getDB();

function onsenEnsureSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS onsen_logs (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            char_id INT NOT NULL,
            log_date DATE NOT NULL,
            minutes_used INT UNSIGNED NOT NULL DEFAULT 0,
            tea_buff_until DATETIME NULL,
            room_no TINYINT UNSIGNED NOT NULL DEFAULT 3,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uk_onsen_char_date (char_id, log_date)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
}

onsenEnsureSchema($pdo);
$char = requireCharacter($pdo);
$input = readJsonInput();
$action = (string)($input['action'] ?? $_GET['action'] ?? 'status');

$cid = (int)$char['id'];
$lv = max(1, (int)($char['level'] ?? 1));
$vipLv = max(0, (int)($char['vip_level'] ?? 0));
$today = date('Y-m-d');

$maxDailyMinutes = 60 + $vipLv * 15; // Free 60m + 15m per VIP level
$baseExpPerMin = 500 + $lv * 40 + $vipLv * 80;

$pdo->prepare("INSERT IGNORE INTO onsen_logs (char_id, log_date, minutes_used, room_no) VALUES (?, ?, 0, 3)")
    ->execute([$cid, $today]);
$stmt = $pdo->prepare("SELECT * FROM onsen_logs WHERE char_id = ? AND log_date = ? LIMIT 1");
$stmt->execute([$cid, $today]);
$log = $stmt->fetch(PDO::FETCH_ASSOC) ?: ['minutes_used' => 0, 'tea_buff_until' => null, 'room_no' => 3];

$teaActive = !empty($log['tea_buff_until']) && strtotime((string)$log['tea_buff_until']) > time();
$expPerMin = $teaActive ? (int)round($baseExpPerMin * 1.2) : $baseExpPerMin;

if ($action === 'status') {
    jsonResponse([
        'ok' => true,
        'room_no' => (int)($log['room_no'] ?? 3),
        'players_in_room' => 12,
        'max_players' => 20,
        'minutes_used' => (int)$log['minutes_used'],
        'max_minutes' => $maxDailyMinutes,
        'exp_per_min' => $expPerMin,
        'tea_buff_active' => $teaActive,
        'gold' => (int)($char['gold'] ?? 0),
        'gems' => (int)($char['gems'] ?? 0),
        'name' => (string)($char['name'] ?? 'Player'),
        'level' => $lv,
    ]);
}

if ($action === 'tick_exp') {
    $used = (int)$log['minutes_used'];
    if ($used >= $maxDailyMinutes) {
        jsonResponse([
            'ok' => true,
            'capped' => true,
            'exp_gained' => 0,
            'message' => 'ครบเวลาแช่น้ำพุร้อนสูงสุดของวันนี้แล้ว',
        ]);
    }
    $pdo->prepare("UPDATE onsen_logs SET minutes_used = minutes_used + 1 WHERE char_id = ? AND log_date = ?")
        ->execute([$cid, $today]);
    $pdo->prepare("UPDATE characters SET exp = exp + ? WHERE id = ?")
        ->execute([$expPerMin, $cid]);
    jsonResponse([
        'ok' => true,
        'exp_gained' => $expPerMin,
        'minutes_used' => $used + 1,
        'max_minutes' => $maxDailyMinutes,
        'message' => '[ระบบ] ได้รับ +' . number_format($expPerMin) . ' EXP! กำลังพักผ่อน...',
    ]);
}

if ($action === 'back_rub') {
    $gain = (int)round($expPerMin * 0.5);
    $pdo->prepare("UPDATE characters SET exp = exp + ? WHERE id = ?")->execute([$gain, $cid]);
    jsonResponse(['ok' => true, 'exp_gained' => $gain, 'message' => 'ขัดหลังให้เพื่อนสำเร็จ! ได้รับ +' . number_format($gain) . ' EXP']);
}

if ($action === 'serve_tea') {
    $until = date('Y-m-d H:i:s', time() + 600);
    $pdo->prepare("UPDATE onsen_logs SET tea_buff_until = ? WHERE char_id = ? AND log_date = ?")->execute([$until, $cid, $today]);
    jsonResponse(['ok' => true, 'tea_buff_active' => true, 'exp_per_min' => (int)round($baseExpPerMin * 1.2), 'message' => 'เสิร์ฟน้ำชาแล้ว! บัฟ EXP +20% นาน 10 นาที']);
}

if ($action === 'rubber_duck') {
    $goldGain = random_int(50, 250);
    $pdo->prepare("UPDATE characters SET gold = gold + ? WHERE id = ?")->execute([$goldGain, $cid]);
    jsonResponse(['ok' => true, 'gold_gained' => $goldGain, 'gold' => (int)($char['gold'] ?? 0) + $goldGain, 'message' => 'โยนเป็ดยาง! ได้รับเหรียญทอง +' . number_format($goldGain)]);
}

if ($action === 'switch_room') {
    $roomNo = max(1, min(10, (int)($input['room_no'] ?? ((((int)$log['room_no']) % 10) + 1))));
    $pdo->prepare("UPDATE onsen_logs SET room_no = ? WHERE char_id = ? AND log_date = ?")->execute([$roomNo, $cid, $today]);
    jsonResponse(['ok' => true, 'room_no' => $roomNo, 'players_in_room' => random_int(6, 18), 'max_players' => 20]);
}

jsonError('Unknown onsen action', 400);
