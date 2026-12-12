<?php
/**
 * Pixel Legends Online - VIP System API (VIP 1 - VIP 12)
 * Auto-migrates VIP columns on characters and vip_logs table.
 */
declare(strict_types=1);
require_once __DIR__ . '/_helpers.php';

$pdo = getDB();

function vipEnsureSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;

    $cols = [];
    try {
        $stmt = $pdo->query('SHOW COLUMNS FROM characters');
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $c) {
            $cols[$c['Field']] = true;
        }
    } catch (Throwable $e) {
        return;
    }

    $alters = [
        'vip_level' => "ALTER TABLE characters ADD COLUMN vip_level TINYINT UNSIGNED NOT NULL DEFAULT 0",
        'vip_exp' => "ALTER TABLE characters ADD COLUMN vip_exp INT UNSIGNED NOT NULL DEFAULT 0",
        'vip_expire_at' => "ALTER TABLE characters ADD COLUMN vip_expire_at DATETIME NULL DEFAULT NULL",
        'vip_last_daily_claim' => "ALTER TABLE characters ADD COLUMN vip_last_daily_claim DATE NULL DEFAULT NULL",
        'vip_last_login_exp' => "ALTER TABLE characters ADD COLUMN vip_last_login_exp DATE NULL DEFAULT NULL",
    ];
    foreach ($alters as $name => $sql) {
        if (!isset($cols[$name])) {
            try { $pdo->exec($sql); } catch (Throwable $e) {}
        }
    }

    try {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS vip_logs (
                id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                character_id INT UNSIGNED NOT NULL,
                action_type VARCHAR(32) NOT NULL,
                tier TINYINT UNSIGNED NOT NULL DEFAULT 0,
                days INT NOT NULL DEFAULT 0,
                exp_delta INT NOT NULL DEFAULT 0,
                note VARCHAR(255) NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_vip_char (character_id),
                INDEX idx_vip_type (action_type)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");
    } catch (Throwable $e) {}
}

function vipTiers(): array
{
    return [
        1  => ['level' => 1,  'exp_req' => 0,     'battle_exp_pct' => 10, 'dungeon_gold_pct' => 10, 'extra_dungeon' => 1, 'free_megaphone' => 1, 'forge_discount_pct' => 5,  'forge_rate_bonus' => 1, 'chest_cost' => 100,  'daily_gold' => 500,   'daily_exp' => 100,  'aura' => false],
        2  => ['level' => 2,  'exp_req' => 300,   'battle_exp_pct' => 15, 'dungeon_gold_pct' => 12, 'extra_dungeon' => 1, 'free_megaphone' => 2, 'forge_discount_pct' => 7,  'forge_rate_bonus' => 1, 'chest_cost' => 150,  'daily_gold' => 800,   'daily_exp' => 150,  'aura' => false],
        3  => ['level' => 3,  'exp_req' => 800,   'battle_exp_pct' => 18, 'dungeon_gold_pct' => 14, 'extra_dungeon' => 2, 'free_megaphone' => 2, 'forge_discount_pct' => 8,  'forge_rate_bonus' => 2, 'chest_cost' => 200,  'daily_gold' => 1200,  'daily_exp' => 220,  'aura' => false],
        4  => ['level' => 4,  'exp_req' => 1200,  'battle_exp_pct' => 20, 'dungeon_gold_pct' => 15, 'extra_dungeon' => 2, 'free_megaphone' => 3, 'forge_discount_pct' => 10, 'forge_rate_bonus' => 2, 'chest_cost' => 280,  'daily_gold' => 1800,  'daily_exp' => 320,  'aura' => true],
        5  => ['level' => 5,  'exp_req' => 2000,  'battle_exp_pct' => 25, 'dungeon_gold_pct' => 18, 'extra_dungeon' => 3, 'free_megaphone' => 3, 'forge_discount_pct' => 12, 'forge_rate_bonus' => 3, 'chest_cost' => 360,  'daily_gold' => 2500,  'daily_exp' => 450,  'aura' => true],
        6  => ['level' => 6,  'exp_req' => 3200,  'battle_exp_pct' => 28, 'dungeon_gold_pct' => 20, 'extra_dungeon' => 3, 'free_megaphone' => 4, 'forge_discount_pct' => 14, 'forge_rate_bonus' => 3, 'chest_cost' => 450,  'daily_gold' => 3500,  'daily_exp' => 600,  'aura' => true],
        7  => ['level' => 7,  'exp_req' => 4800,  'battle_exp_pct' => 32, 'dungeon_gold_pct' => 24, 'extra_dungeon' => 3, 'free_megaphone' => 4, 'forge_discount_pct' => 16, 'forge_rate_bonus' => 4, 'chest_cost' => 580,  'daily_gold' => 4800,  'daily_exp' => 800,  'aura' => true],
        8  => ['level' => 8,  'exp_req' => 7000,  'battle_exp_pct' => 36, 'dungeon_gold_pct' => 28, 'extra_dungeon' => 4, 'free_megaphone' => 5, 'forge_discount_pct' => 18, 'forge_rate_bonus' => 4, 'chest_cost' => 720,  'daily_gold' => 6500,  'daily_exp' => 1050, 'aura' => true],
        9  => ['level' => 9,  'exp_req' => 10000, 'battle_exp_pct' => 40, 'dungeon_gold_pct' => 32, 'extra_dungeon' => 4, 'free_megaphone' => 6, 'forge_discount_pct' => 20, 'forge_rate_bonus' => 5, 'chest_cost' => 880,  'daily_gold' => 8500,  'daily_exp' => 1350, 'aura' => true],
        10 => ['level' => 10, 'exp_req' => 14000, 'battle_exp_pct' => 44, 'dungeon_gold_pct' => 35, 'extra_dungeon' => 4, 'free_megaphone' => 6, 'forge_discount_pct' => 22, 'forge_rate_bonus' => 6, 'chest_cost' => 1100, 'daily_gold' => 11000, 'daily_exp' => 1700, 'aura' => true],
        11 => ['level' => 11, 'exp_req' => 19000, 'battle_exp_pct' => 47, 'dungeon_gold_pct' => 38, 'extra_dungeon' => 5, 'free_megaphone' => 7, 'forge_discount_pct' => 24, 'forge_rate_bonus' => 7, 'chest_cost' => 1350, 'daily_gold' => 14000, 'daily_exp' => 2100, 'aura' => true],
        12 => ['level' => 12, 'exp_req' => 25000, 'battle_exp_pct' => 50, 'dungeon_gold_pct' => 40, 'extra_dungeon' => 5, 'free_megaphone' => 8, 'forge_discount_pct' => 25, 'forge_rate_bonus' => 8, 'chest_cost' => 1600, 'daily_gold' => 18000, 'daily_exp' => 2600, 'aura' => true],
    ];
}

function vipLevelFromExp(int $exp): int
{
    $lv = 1;
    foreach (vipTiers() as $t => $cfg) {
        if ($exp >= $cfg['exp_req']) $lv = $t;
    }
    return $lv;
}

function vipBuildPayload(PDO $pdo, array $char): array
{
    $cid = (int) $char['id'];
    $tiers = vipTiers();
    $expireAt = $char['vip_expire_at'] ?? null;
    $now = time();
    $expireTs = $expireAt ? strtotime((string) $expireAt) : 0;
    $isActive = $expireTs > $now && (int) ($char['vip_level'] ?? 0) > 0;
    $daysLeft = $isActive ? (int) ceil(($expireTs - $now) / 86400) : 0;

    $vipExp = (int) ($char['vip_exp'] ?? 0);
    $vipLevel = (int) ($char['vip_level'] ?? 0);
    $nextLevel = min(12, max(1, $vipLevel + 1));
    $nextExpReq = $tiers[$nextLevel]['exp_req'] ?? 25000;
    $today = date('Y-m-d');
    $dailyClaimed = ((string) ($char['vip_last_daily_claim'] ?? '')) === $today;

    $claimedChests = [];
    try {
        $stmt = $pdo->prepare("SELECT tier FROM vip_logs WHERE character_id=? AND action_type='buy_chest'");
        $stmt->execute([$cid]);
        foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $tr) {
            $claimedChests[] = (int) $tr;
        }
    } catch (Throwable $e) {}

    return [
        'vip_level' => $vipLevel,
        'vip_exp' => $vipExp,
        'next_level' => $nextLevel,
        'next_exp_req' => $nextExpReq,
        'vip_expire_at' => $expireAt,
        'is_active' => $isActive,
        'days_left' => $daysLeft,
        'daily_claimed' => $dailyClaimed,
        'claimed_chests' => array_values(array_unique($claimedChests)),
        'diamond' => (int) ($char['gems'] ?? 0),
        'gems' => (int) ($char['gems'] ?? 0),
        'gold' => (int) ($char['gold'] ?? 0),
        'active_bonus' => $isActive ? ($tiers[max(1, min(12, $vipLevel))] ?? null) : null,
        'tiers' => array_values($tiers),
    ];
}

vipEnsureSchema($pdo);
$input = readJsonInput();
$action = strtolower(trim((string) ($_REQUEST['action'] ?? $_GET['action'] ?? $_POST['action'] ?? $input['action'] ?? 'status')));
if ($action === '') $action = 'status';

try {
    switch ($action) {
        case 'status': {
            $char = requireCharacter($pdo);
            $cid = (int) $char['id'];
            $today = date('Y-m-d');
            $expireTs = !empty($char['vip_expire_at']) ? strtotime((string) $char['vip_expire_at']) : 0;
            $isActive = $expireTs > time() && (int) ($char['vip_level'] ?? 0) > 0;

            // Auto-grant +10 daily login VIP EXP while active
            if ($isActive && ((string) ($char['vip_last_login_exp'] ?? '')) !== $today) {
                $newExp = (int) ($char['vip_exp'] ?? 0) + 10;
                $newLv = max((int) $char['vip_level'], vipLevelFromExp($newExp));
                $pdo->prepare('UPDATE characters SET vip_exp=?, vip_level=?, vip_last_login_exp=? WHERE id=?')
                    ->execute([$newExp, $newLv, $today, $cid]);
                $pdo->prepare('INSERT INTO vip_logs (character_id, action_type, tier, exp_delta, note) VALUES (?,?,?,?,?)')
                    ->execute([$cid, 'daily_login', $newLv, 10, 'Daily login VIP EXP']);
                $char['vip_exp'] = $newExp;
                $char['vip_level'] = $newLv;
                $char['vip_last_login_exp'] = $today;
            }

            jsonResponse(['ok' => true, 'success' => true, 'vip' => vipBuildPayload($pdo, $char)]);
        }

        case 'buy': {
            $char = requireCharacter($pdo);
            $cid = (int) $char['id'];
            $days = (int) ($input['days'] ?? 30);
            $packages = [
                30  => ['cost' => 200, 'exp' => 300],
                90  => ['cost' => 540, 'exp' => 900],
                180 => ['cost' => 990, 'exp' => 1900],
            ];
            if (!isset($packages[$days])) {
                jsonError('แพ็กเกจ VIP ไม่ถูกต้อง (เลือก 30 / 90 / 180 วัน)', 400);
            }
            $pkg = $packages[$days];
            $diamond = (int) ($char['gems'] ?? 0);
            if ($diamond < $pkg['cost']) {
                jsonError('เพชรไม่เพียงพอ (ต้องใช้ ' . number_format($pkg['cost']) . ' เพชร)', 400);
            }

            $baseTs = (!empty($char['vip_expire_at']) && strtotime((string) $char['vip_expire_at']) > time())
                ? strtotime((string) $char['vip_expire_at'])
                : time();
            $newExpire = date('Y-m-d H:i:s', $baseTs + ($days * 86400));
            $newExp = (int) ($char['vip_exp'] ?? 0) + $pkg['exp'];
            $newLv = max(1, max((int) ($char['vip_level'] ?? 0), vipLevelFromExp($newExp)));

            $pdo->prepare('UPDATE characters SET gems = gems - ?, vip_exp=?, vip_level=?, vip_expire_at=? WHERE id=?')
                ->execute([$pkg['cost'], $newExp, $newLv, $newExpire, $cid]);
            $pdo->prepare('INSERT INTO vip_logs (character_id, action_type, tier, days, exp_delta, note) VALUES (?,?,?,?,?,?)')
                ->execute([$cid, 'purchase', $newLv, $days, $pkg['exp'], 'ซื้อแพ็กเกจ VIP ' . $days . ' วัน']);

            $fresh = requireCharacter($pdo);
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'เปิดใช้งาน VIP ' . $days . ' วันสำเร็จ!', 'vip' => vipBuildPayload($pdo, $fresh)]);
        }

        case 'claim_daily': {
            $char = requireCharacter($pdo);
            $cid = (int) $char['id'];
            $today = date('Y-m-d');
            $expireTs = !empty($char['vip_expire_at']) ? strtotime((string) $char['vip_expire_at']) : 0;
            $lv = (int) ($char['vip_level'] ?? 0);
            if ($lv <= 0 || $expireTs <= time()) {
                jsonError('กรุณาเปิดใช้งาน VIP ก่อนรับรางวัลประจำวัน', 400);
            }
            if (((string) ($char['vip_last_daily_claim'] ?? '')) === $today) {
                jsonError('คุณรับของขวัญประจำวัน VIP ของวันนี้แล้ว', 400);
            }
            $tiers = vipTiers();
            $cfg = $tiers[max(1, min(12, $lv))];
            $pdo->prepare('UPDATE characters SET gold = gold + ?, exp = exp + ?, vip_last_daily_claim=? WHERE id=?')
                ->execute([$cfg['daily_gold'], $cfg['daily_exp'], $today, $cid]);
            $pdo->prepare('INSERT INTO vip_logs (character_id, action_type, tier, note) VALUES (?,?,?,?)')
                ->execute([$cid, 'claim_daily', $lv, 'รับรางวัลรายวัน VIP Lv.' . $lv]);

            $fresh = requireCharacter($pdo);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'message' => 'รับรางวัล VIP Lv.' . $lv . ' สำเร็จ! (+' . number_format($cfg['daily_gold']) . ' ทอง, +' . number_format($cfg['daily_exp']) . ' EXP)',
                'vip' => vipBuildPayload($pdo, $fresh),
            ]);
        }

        case 'buy_chest': {
            $char = requireCharacter($pdo);
            $cid = (int) $char['id'];
            $tier = (int) ($input['tier'] ?? 0);
            $tiers = vipTiers();
            if (!isset($tiers[$tier])) jsonError('ระดับหีบ VIP ไม่ถูกต้อง', 400);
            if ((int) ($char['vip_level'] ?? 0) < $tier) {
                jsonError('ระดับ VIP ของคุณยังไม่ถึง Lv.' . $tier, 400);
            }
            $chk = $pdo->prepare("SELECT COUNT(*) FROM vip_logs WHERE character_id=? AND action_type='buy_chest' AND tier=?");
            $chk->execute([$cid, $tier]);
            if ((int) $chk->fetchColumn() > 0) {
                jsonError('คุณซื้อหีบ VIP Lv.' . $tier . ' ไปแล้ว', 400);
            }
            $cost = $tiers[$tier]['chest_cost'];
            if ((int) ($char['gems'] ?? 0) < $cost) {
                jsonError('เพชรไม่เพียงพอ (ต้องใช้ ' . number_format($cost) . ' เพชร)', 400);
            }
            $bonusGold = $tiers[$tier]['daily_gold'] * 5;
            $pdo->prepare('UPDATE characters SET gems = gems - ?, gold = gold + ? WHERE id=?')
                ->execute([$cost, $bonusGold, $cid]);
            $pdo->prepare('INSERT INTO vip_logs (character_id, action_type, tier, note) VALUES (?,?,?,?)')
                ->execute([$cid, 'buy_chest', $tier, 'ซื้อหีบ VIP Lv.' . $tier]);

            $fresh = requireCharacter($pdo);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'message' => 'เปิดหีบ VIP Lv.' . $tier . ' สำเร็จ! รับ ' . number_format($bonusGold) . ' ทอง',
                'vip' => vipBuildPayload($pdo, $fresh),
            ]);
        }

        case 'admin_set': {
            if (session_status() === PHP_SESSION_NONE) @session_start();
            if (empty($_SESSION['admin_id']) && empty($_SESSION['is_admin'])) {
                jsonError('Unauthorized (Admin only)', 401);
            }
            $targetCharId = (int) ($input['character_id'] ?? 0);
            $newLv = max(0, min(12, (int) ($input['vip_level'] ?? 0)));
            $newExp = max(0, (int) ($input['vip_exp'] ?? 0));
            $days = (int) ($input['days'] ?? 30);
            if ($targetCharId <= 0) jsonError('Invalid character_id', 400);
            $newExpire = ($newLv > 0 && $days > 0) ? date('Y-m-d H:i:s', time() + ($days * 86400)) : null;
            $pdo->prepare('UPDATE characters SET vip_level=?, vip_exp=?, vip_expire_at=? WHERE id=?')
                ->execute([$newLv, $newExp, $newExpire, $targetCharId]);
            $pdo->prepare('INSERT INTO vip_logs (character_id, action_type, tier, days, exp_delta, note) VALUES (?,?,?,?,?,?)')
                ->execute([$targetCharId, 'admin_set', $newLv, $days, $newExp, 'Admin updated VIP']);
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'อัปเดตสถานะ VIP สำเร็จ']);
        }

        default:
            jsonError('Unknown VIP action: ' . $action, 400);
    }
} catch (Throwable $e) {
    jsonError($e->getMessage(), 400);
}
