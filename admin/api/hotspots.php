<?php
/**
 * Pixel Legends Online - Admin Town Map Hotspot Editor API
 * GET  ?action=get  -> public read of saved hotspots (used by play.html & editor)
 * POST ?action=save -> admin-authenticated save into server_settings (`town_hotspots_json`)
 */
declare(strict_types=1);

require_once __DIR__ . '/auth.php';

$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? 'get')));

function hotspotDefaults(): array
{
    return [
        ['key' => 'guild',      'label' => 'ห้องโถงกิลด์',         'left' => 8.5,  'top' => 0.0,  'width' => 18.0, 'height' => 38.5],
        ['key' => 'marriage',   'label' => 'โบสถ์แต่งงาน',         'left' => 40.5, 'top' => 11.0, 'width' => 11.5, 'height' => 28.0],
        ['key' => 'blacksmith', 'label' => 'โรงตีเหล็ก',           'left' => 59.5, 'top' => 22.5, 'width' => 19.5, 'height' => 26.5],
        ['key' => 'laboratory', 'label' => 'ห้องทดลอง',            'left' => 80.0, 'top' => 31.5, 'width' => 15.0, 'height' => 25.0],
        ['key' => 'arena',      'label' => 'ลานประลอง',            'left' => 35.5, 'top' => 44.5, 'width' => 24.0, 'height' => 26.0],
        ['key' => 'adventure',  'label' => 'ดันเจี้ยน',            'left' => 69.0, 'top' => 49.0, 'width' => 8.5,  'height' => 20.5],
        ['key' => 'shop',       'label' => 'ร้านค้า',              'left' => 9.5,  'top' => 39.0, 'width' => 22.0, 'height' => 16.5],
        ['key' => 'pet-house',  'label' => 'บ้านสัตว์เลี้ยง',      'left' => 4.5,  'top' => 55.0, 'width' => 16.0, 'height' => 14.0],
        ['key' => 'hall-fame',  'label' => 'หอเกียรติยศ',          'left' => 10.0, 'top' => 70.0, 'width' => 18.0, 'height' => 24.0],
        ['key' => 'spa',        'label' => 'ลานประมูลสินค้า',      'left' => 60.0, 'top' => 73.5, 'width' => 33.5, 'height' => 26.5],
    ];
}

try {
    adminStartSession();
    $pdo = adminGetPdo();

    if ($action === 'get') {
        $stmt = $pdo->prepare("SELECT setting_value FROM server_settings WHERE setting_key = 'town_hotspots_json' LIMIT 1");
        $stmt->execute();
        $raw = $stmt->fetchColumn();
        $saved = $raw ? json_decode((string)$raw, true) : null;
        adminJsonResponse([
            'ok' => true,
            'success' => true,
            'bg' => is_array($saved) && !empty($saved['bg']) ? (string)$saved['bg'] : 'Lobby_V5.jpeg',
            'hotspots' => (is_array($saved) && !empty($saved['hotspots'])) ? $saved['hotspots'] : hotspotDefaults(),
            'defaults' => hotspotDefaults(),
        ]);
    }

    if ($action === 'save') {
        adminRequireAuth();
        $input = adminReadInput();
        $hotspots = $input['hotspots'] ?? null;
        $bg = trim((string)($input['bg'] ?? 'Lobby_V5.jpeg'));
        if (!is_array($hotspots) || count($hotspots) === 0) {
            adminJsonResponse(['success' => false, 'error' => 'ข้อมูลตำแหน่ง Hotspot ไม่ถูกต้อง'], 400);
        }
        $clean = [];
        foreach ($hotspots as $h) {
            $key = preg_replace('/[^a-z0-9\-]/', '', strtolower((string)($h['key'] ?? '')));
            if ($key === '') continue;
            $clean[] = [
                'key'    => $key,
                'label'  => mb_substr(trim((string)($h['label'] ?? $key)), 0, 50),
                'left'   => round(max(0.0, min(98.0, (float)($h['left'] ?? 0))), 2),
                'top'    => round(max(0.0, min(98.0, (float)($h['top'] ?? 0))), 2),
                'width'  => round(max(2.0, min(100.0, (float)($h['width'] ?? 10))), 2),
                'height' => round(max(2.0, min(100.0, (float)($h['height'] ?? 10))), 2),
            ];
        }
        $payload = json_encode(['bg' => $bg ?: 'Lobby_V5.jpeg', 'hotspots' => $clean], JSON_UNESCAPED_UNICODE);
        $pdo->prepare("
            INSERT INTO server_settings (setting_key, setting_value)
            VALUES ('town_hotspots_json', ?)
            ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)
        ")->execute([$payload]);

        adminJsonResponse([
            'ok' => true,
            'success' => true,
            'message' => 'บันทึกพิกัดอาคารบนแผนที่เมืองเรียบร้อยแล้ว (มีผลในเกมทันที)',
            'hotspots' => $clean,
        ]);
    }

    adminJsonResponse(['success' => false, 'error' => 'Unknown action'], 400);
} catch (Throwable $e) {
    adminJsonResponse(['success' => false, 'error' => $e->getMessage()], 500);
}
