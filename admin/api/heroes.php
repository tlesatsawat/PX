<?php
/**
 * Pixel Legends Online - Admin Heroes & Skins CMS API
 * Manage skin prices (Gold/Gems), 5-class skill multipliers, and unlock skins for players.
 */
declare(strict_types=1);

require_once __DIR__ . '/auth.php';

$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? 'get')));

try {
    adminStartSession();
    adminRequireAuth();
    $pdo = adminGetPdo();

    if ($action === 'get') {
        $stmt = $pdo->prepare("SELECT setting_value FROM server_settings WHERE setting_key = 'hero_cms_json' LIMIT 1");
        $stmt->execute();
        $raw = $stmt->fetchColumn();
        $cms = $raw ? json_decode((string)$raw, true) : null;
        adminJsonResponse([
            'ok' => true,
            'cms' => is_array($cms) ? $cms : [
                'skin_prices' => [
                    'skin_01' => ['currency' => 'gems', 'price' => 120],
                    'skin_04' => ['currency' => 'gems', 'price' => 150],
                    'skin_06' => ['currency' => 'gems', 'price' => 150],
                    'skin_09' => ['currency' => 'gems', 'price' => 150],
                    'skin_11' => ['currency' => 'gems', 'price' => 150],
                    'skin_13' => ['currency' => 'gems', 'price' => 150],
                ],
                'class_multipliers' => [
                    'tank' => 1.0,
                    'swordsman' => 1.0,
                    'mage' => 1.0,
                    'support' => 1.0,
                    'assassin' => 1.0,
                ],
            ],
        ]);
    }

    if ($action === 'save') {
        $input = adminReadInput();
        $cms = $input['cms'] ?? null;
        if (!is_array($cms)) {
            adminJsonResponse(['ok' => false, 'error' => 'Invalid CMS payload'], 400);
        }
        $json = json_encode($cms, JSON_UNESCAPED_UNICODE);
        $pdo->prepare("INSERT INTO server_settings (setting_key, setting_value) VALUES ('hero_cms_json', ?)
                       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)")
            ->execute([$json]);
        adminJsonResponse(['ok' => true, 'message' => 'บันทึกการตั้งค่าอาชีพและราคาสกินสำเร็จ']);
    }

    if ($action === 'grant_skin') {
        $input = adminReadInput();
        $charName = trim((string)($input['character_name'] ?? ''));
        $skinId = trim((string)($input['skin_id'] ?? ''));
        if ($charName === '' || !preg_match('/^skin_\d{2}$/', $skinId)) {
            adminJsonResponse(['ok' => false, 'error' => 'กรุณาระบุชื่อตัวละครและรหัสสกิน (skin_01..skin_16)'], 400);
        }
        $st = $pdo->prepare("SELECT id, unlocked_skins FROM characters WHERE name = ? LIMIT 1");
        $st->execute([$charName]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            adminJsonResponse(['ok' => false, 'error' => 'ไม่พบตัวละครชื่อ: ' . $charName], 404);
        }
        $arr = $row['unlocked_skins'] ? json_decode((string)$row['unlocked_skins'], true) : [];
        if (!is_array($arr)) $arr = [];
        if (!in_array($skinId, $arr, true)) $arr[] = $skinId;
        $pdo->prepare("UPDATE characters SET unlocked_skins = ? WHERE id = ?")
            ->execute([json_encode(array_values(array_unique($arr)), JSON_UNESCAPED_UNICODE), (int)$row['id']]);
        adminJsonResponse(['ok' => true, 'message' => "ปลดล็อกสกิน {$skinId} ให้ {$charName} สำเร็จ!"]);
    }

    adminJsonResponse(['ok' => false, 'error' => 'Unsupported action: ' . $action], 400);
} catch (Throwable $e) {
    adminJsonResponse(['ok' => false, 'error' => $e->getMessage()], 500);
}
