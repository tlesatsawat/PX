<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';

header('Content-Type: application/json; charset=utf-8');

const HERO_VALID_CLASSES = ['tank', 'swordsman', 'mage', 'support', 'assassin'];

function ensureHeroColumns(PDO $pdo): void {
    $cols = [
        'hero_class'     => "ALTER TABLE characters ADD COLUMN hero_class VARCHAR(32) NOT NULL DEFAULT 'swordsman'",
        'hero_skin'      => "ALTER TABLE characters ADD COLUMN hero_skin VARCHAR(64) NOT NULL DEFAULT ''",
        'unlocked_skins' => "ALTER TABLE characters ADD COLUMN unlocked_skins TEXT NULL",
        'skill_levels'   => "ALTER TABLE characters ADD COLUMN skill_levels TEXT NULL",
    ];
    foreach ($cols as $col => $sql) {
        try {
            $chk = $pdo->query("SHOW COLUMNS FROM characters LIKE '{$col}'")->fetch();
            if (!$chk) $pdo->exec($sql);
        } catch (Throwable $e) {
            // ignore if already exists
        }
    }
}

function getHeroCmsConfig(PDO $pdo): array {
    $defaults = [
        'skin_prices' => [
            'skin_01' => ['currency' => 'gems', 'price' => 120],
            'skin_02' => ['currency' => 'gems', 'price' => 80],
            'skin_03' => ['currency' => 'gems', 'price' => 80],
            'skin_04' => ['currency' => 'gems', 'price' => 150],
            'skin_05' => ['currency' => 'gold', 'price' => 3500],
            'skin_06' => ['currency' => 'gems', 'price' => 150],
            'skin_07' => ['currency' => 'gems', 'price' => 90],
            'skin_08' => ['currency' => 'gems', 'price' => 90],
            'skin_09' => ['currency' => 'gems', 'price' => 150],
            'skin_10' => ['currency' => 'gold', 'price' => 4500],
            'skin_11' => ['currency' => 'gems', 'price' => 150],
            'skin_12' => ['currency' => 'gold', 'price' => 3500],
            'skin_13' => ['currency' => 'gems', 'price' => 150],
            'skin_14' => ['currency' => 'gems', 'price' => 90],
            'skin_15' => ['currency' => 'gems', 'price' => 100],
            'skin_16' => ['currency' => 'gems', 'price' => 180],
        ],
        'class_multipliers' => [
            'tank' => 1.0,
            'swordsman' => 1.0,
            'mage' => 1.0,
            'support' => 1.0,
            'assassin' => 1.0,
        ],
    ];
    try {
        $stmt = $pdo->prepare("SELECT setting_value FROM server_settings WHERE setting_key = 'hero_cms_json' LIMIT 1");
        $stmt->execute();
        $raw = $stmt->fetchColumn();
        if ($raw) {
            $parsed = json_decode((string)$raw, true);
            if (is_array($parsed)) {
                if (!empty($parsed['skin_prices']) && is_array($parsed['skin_prices'])) {
                    $defaults['skin_prices'] = array_merge($defaults['skin_prices'], $parsed['skin_prices']);
                }
                if (!empty($parsed['class_multipliers']) && is_array($parsed['class_multipliers'])) {
                    $defaults['class_multipliers'] = array_merge($defaults['class_multipliers'], $parsed['class_multipliers']);
                }
            }
        }
    } catch (Throwable $e) {
        // table may not exist yet
    }
    return $defaults;
}

function parseJsonArr(?string $raw, array $fallback = []): array {
    if (!$raw) return $fallback;
    $d = json_decode($raw, true);
    return is_array($d) ? $d : $fallback;
}

try {
    $pdo = getDb();
    ensureHeroColumns($pdo);

    $action = strtolower(trim((string)($_GET['action'] ?? 'get_hero_profile')));
    $input = readJsonInput();
    if (!empty($input['action'])) {
        $action = strtolower(trim((string)$input['action']));
    }

    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];
    $cms = getHeroCmsConfig($pdo);

    $heroClass = strtolower(trim((string)($char['hero_class'] ?? 'swordsman')));
    if (!in_array($heroClass, HERO_VALID_CLASSES, true)) $heroClass = 'swordsman';
    $heroSkin = trim((string)($char['hero_skin'] ?? ''));
    if ($heroSkin === '') $heroSkin = 'hero_' . $heroClass;

    $unlockedSkins = parseJsonArr($char['unlocked_skins'] ?? null, []);
    // Always include the 5 base class skins + skin_01 starter free
    foreach (HERO_VALID_CLASSES as $vc) {
        $bk = 'hero_' . $vc;
        if (!in_array($bk, $unlockedSkins, true)) $unlockedSkins[] = $bk;
    }
    if (!in_array('skin_01', $unlockedSkins, true)) $unlockedSkins[] = 'skin_01';

    $skillLevels = parseJsonArr($char['skill_levels'] ?? null, []);

    if ($action === 'get_hero_profile') {
        echo json_encode([
            'ok' => true,
            'hero_class' => $heroClass,
            'hero_skin' => $heroSkin,
            'unlocked_skins' => array_values(array_unique($unlockedSkins)),
            'skill_levels' => $skillLevels,
            'gold' => (int)$char['gold'],
            'gems' => (int)$char['gems'],
            'skin_prices' => $cms['skin_prices'],
            'class_multipliers' => $cms['class_multipliers'],
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'switch_class') {
        $nextCls = strtolower(trim((string)($input['hero_class'] ?? '')));
        if (!in_array($nextCls, HERO_VALID_CLASSES, true)) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'สายอาชีพไม่ถูกต้อง'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $nextSkin = $heroSkin;
        if (!str_starts_with($nextSkin, 'skin_')) {
            $nextSkin = 'hero_' . $nextCls;
        }
        $pdo->prepare("UPDATE characters SET hero_class = ?, hero_skin = ? WHERE id = ?")
            ->execute([$nextCls, $nextSkin, $charId]);
        echo json_encode([
            'ok' => true,
            'hero_class' => $nextCls,
            'hero_skin' => $nextSkin,
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'unlock_skin') {
        $skinId = trim((string)($input['skin_id'] ?? ''));
        if (!preg_match('/^skin_\d{2}$/', $skinId)) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'รหัสสกินไม่ถูกต้อง'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        if (in_array($skinId, $unlockedSkins, true)) {
            echo json_encode([
                'ok' => true,
                'already_unlocked' => true,
                'unlocked_skins' => array_values(array_unique($unlockedSkins)),
                'gold' => (int)$char['gold'],
                'gems' => (int)$char['gems'],
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $priceInfo = $cms['skin_prices'][$skinId] ?? ['currency' => 'gems', 'price' => 100];
        $currency = ($priceInfo['currency'] ?? 'gems') === 'gold' ? 'gold' : 'gems';
        $price = max(0, (int)($priceInfo['price'] ?? 100));
        $curBal = (int)$char[$currency];
        if ($curBal < $price) {
            http_response_code(400);
            $label = $currency === 'gold' ? 'เหรียญทอง' : 'เพชร';
            echo json_encode(['ok' => false, 'error' => "{$label}ไม่เพียงพอ (ต้องการ " . number_format($price) . ")"], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $unlockedSkins[] = $skinId;
        $unlockedSkins = array_values(array_unique($unlockedSkins));
        $newBal = $curBal - $price;
        $pdo->prepare("UPDATE characters SET {$currency} = ?, unlocked_skins = ?, hero_skin = ? WHERE id = ?")
            ->execute([$newBal, json_encode($unlockedSkins, JSON_UNESCAPED_UNICODE), $skinId, $charId]);

        echo json_encode([
            'ok' => true,
            'skin_id' => $skinId,
            'hero_skin' => $skinId,
            'unlocked_skins' => $unlockedSkins,
            'gold' => $currency === 'gold' ? $newBal : (int)$char['gold'],
            'gems' => $currency === 'gems' ? $newBal : (int)$char['gems'],
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'equip_skin') {
        $skinId = trim((string)($input['skin_id'] ?? ''));
        if (!preg_match('/^(hero_[a-z]+|skin_\d{2})$/', $skinId)) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'รหัสสกินไม่ถูกต้อง'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        if (!in_array($skinId, $unlockedSkins, true)) {
            http_response_code(403);
            echo json_encode(['ok' => false, 'error' => 'ยังไม่ได้ปลดล็อกสกินนี้'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $pdo->prepare("UPDATE characters SET hero_skin = ? WHERE id = ?")->execute([$skinId, $charId]);
        echo json_encode(['ok' => true, 'hero_skin' => $skinId], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'upgrade_skill') {
        $skillId = trim((string)($input['skill_id'] ?? ''));
        if (!preg_match('/^[a-z]+_(basic|s1|s2|s3|ult)$/', $skillId)) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'รหัสสกิลไม่ถูกต้อง'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $curLv = max(1, min(5, (int)($skillLevels[$skillId] ?? 1)));
        if ($curLv >= 5) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'สกิลนี้ถึงเลเวลสูงสุด (Lv.5) แล้ว'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $costGold = $curLv * 800;
        if ((int)$char['gold'] < $costGold) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'เหรียญทองไม่เพียงพอ (ต้องการ ' . number_format($costGold) . ')'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $newLv = $curLv + 1;
        $skillLevels[$skillId] = $newLv;
        $newGold = (int)$char['gold'] - $costGold;
        $pdo->prepare("UPDATE characters SET gold = ?, skill_levels = ? WHERE id = ?")
            ->execute([$newGold, json_encode($skillLevels, JSON_UNESCAPED_UNICODE), $charId]);

        if (function_exists('ploTrackQuestProgress')) {
            try { ploTrackQuestProgress($pdo, $charId, 'UPGRADE_SKILL', 1, $skillId); } catch (Throwable $qe) {}
        }

        echo json_encode([
            'ok' => true,
            'skill_id' => $skillId,
            'new_level' => $newLv,
            'skill_levels' => $skillLevels,
            'gold' => $newGold,
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'ไม่รองรับคำสั่ง: ' . $action], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
}
