<?php
/**
 * Pixel Legends Online - Admin Dungeon & Boss CMS API
 */
declare(strict_types=1);

require_once __DIR__ . '/auth.php';

$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? 'cms_get')));

try {
    adminStartSession();
    $pdo = adminGetPdo();

    if ($action === 'cms_get') {
        $stmt = $pdo->prepare("SELECT setting_value FROM server_settings WHERE setting_key = 'dungeon_cms_json' LIMIT 1");
        $stmt->execute();
        $raw = $stmt->fetchColumn();
        $cms = $raw ? json_decode((string)$raw, true) : null;
        adminJsonResponse([
            'ok' => true,
            'success' => true,
            'cms' => is_array($cms) ? $cms : null,
        ]);
    }

    if ($action === 'cms_save') {
        adminRequireAuth();
        $input = adminReadInput();
        $cms = $input['cms'] ?? null;
        if (!is_array($cms) || empty($cms['bosses']) || !isset($cms['dungeons'])) {
            adminJsonResponse(['success' => false, 'error' => 'ข้อมูล Dungeon CMS ไม่ถูกต้อง'], 400);
        }
        $encoded = json_encode($cms, JSON_UNESCAPED_UNICODE);
        $pdo->prepare("
            INSERT INTO server_settings (setting_key, setting_value)
            VALUES ('dungeon_cms_json', ?)
            ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)
        ")->execute([$encoded]);
        adminJsonResponse(['ok' => true, 'success' => true, 'message' => 'บันทึกการตั้งค่าดันเจี้ยนและบอสลงเซิร์ฟเวอร์แล้ว']);
    }

    if ($action === 'cms_reset') {
        adminRequireAuth();
        $pdo->prepare("DELETE FROM server_settings WHERE setting_key = 'dungeon_cms_json'")->execute();
        adminJsonResponse(['ok' => true, 'success' => true, 'message' => 'รีเซ็ตค่าเริ่มต้นดันเจี้ยนและบอสแล้ว']);
    }

    adminJsonResponse(['success' => false, 'error' => 'Unknown action'], 400);
} catch (Throwable $e) {
    adminJsonResponse(['success' => false, 'error' => $e->getMessage()], 500);
}
