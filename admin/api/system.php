<?php
/**
 * Pixel Legends Online - Phase 4: Enhancement Rates, Server Config & Audit Logs API
 */

declare(strict_types=1);

require_once __DIR__ . '/auth.php';

/**
 * Default enhancement rate table for +0 to +14.
 *
 * @return array<int, array<string, float|int>>
 */
function systemDefaultEnhancementRates(): array
{
    return [
        ['level' => 0, 'success_rate' => 100.00, 'downgrade_rate' => 0.00, 'break_rate' => 0.00, 'cost_coins' => 50],
        ['level' => 1, 'success_rate' => 95.00, 'downgrade_rate' => 0.00, 'break_rate' => 0.00, 'cost_coins' => 100],
        ['level' => 2, 'success_rate' => 90.00, 'downgrade_rate' => 0.00, 'break_rate' => 0.00, 'cost_coins' => 150],
        ['level' => 3, 'success_rate' => 85.00, 'downgrade_rate' => 0.00, 'break_rate' => 0.00, 'cost_coins' => 220],
        ['level' => 4, 'success_rate' => 75.00, 'downgrade_rate' => 5.00, 'break_rate' => 0.00, 'cost_coins' => 320],
        ['level' => 5, 'success_rate' => 65.00, 'downgrade_rate' => 10.00, 'break_rate' => 0.00, 'cost_coins' => 450],
        ['level' => 6, 'success_rate' => 55.00, 'downgrade_rate' => 15.00, 'break_rate' => 0.00, 'cost_coins' => 620],
        ['level' => 7, 'success_rate' => 45.00, 'downgrade_rate' => 20.00, 'break_rate' => 2.00, 'cost_coins' => 850],
        ['level' => 8, 'success_rate' => 38.00, 'downgrade_rate' => 22.00, 'break_rate' => 5.00, 'cost_coins' => 1200],
        ['level' => 9, 'success_rate' => 30.00, 'downgrade_rate' => 25.00, 'break_rate' => 8.00, 'cost_coins' => 1600],
        ['level' => 10, 'success_rate' => 22.00, 'downgrade_rate' => 28.00, 'break_rate' => 12.00, 'cost_coins' => 2200],
        ['level' => 11, 'success_rate' => 16.00, 'downgrade_rate' => 30.00, 'break_rate' => 16.00, 'cost_coins' => 3000],
        ['level' => 12, 'success_rate' => 12.00, 'downgrade_rate' => 32.00, 'break_rate' => 20.00, 'cost_coins' => 4200],
        ['level' => 13, 'success_rate' => 8.00, 'downgrade_rate' => 34.00, 'break_rate' => 24.00, 'cost_coins' => 5800],
        ['level' => 14, 'success_rate' => 5.00, 'downgrade_rate' => 35.00, 'break_rate' => 30.00, 'cost_coins' => 8000],
    ];
}

/**
 * Upsert an enhancement rate row cleanly across MySQL and SQLite.
 */
function systemUpsertEnhancementRate(
    PDO $pdo,
    int $level,
    float $successRate,
    float $downgradeRate,
    float $breakRate,
    int $costCoins
): void {
    $check = $pdo->prepare('SELECT COUNT(*) FROM enhancement_rates WHERE level = ?');
    $check->execute([$level]);

    if ((int) $check->fetchColumn() > 0) {
        $upd = $pdo->prepare(
            'UPDATE enhancement_rates
             SET success_rate = ?, downgrade_rate = ?, break_rate = ?, cost_coins = ?, updated_at = CURRENT_TIMESTAMP
             WHERE level = ?'
        );
        $upd->execute([$successRate, $downgradeRate, $breakRate, $costCoins, $level]);
    } else {
        $ins = $pdo->prepare(
            'INSERT INTO enhancement_rates (level, success_rate, downgrade_rate, break_rate, cost_coins, updated_at)
             VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)'
        );
        $ins->execute([$level, $successRate, $downgradeRate, $breakRate, $costCoins]);
    }
}

/**
 * Upsert a server_config key-value entry.
 */
function systemUpsertConfig(PDO $pdo, string $key, string $value, ?string $description = null): void
{
    $check = $pdo->prepare('SELECT COUNT(*) FROM server_config WHERE config_key = ?');
    $check->execute([$key]);

    if ((int) $check->fetchColumn() > 0) {
        $upd = $pdo->prepare(
            'UPDATE server_config SET config_value = ?, updated_at = CURRENT_TIMESTAMP WHERE config_key = ?'
        );
        $upd->execute([$value, $key]);
    } else {
        $ins = $pdo->prepare(
            'INSERT INTO server_config (config_key, config_value, description, updated_at)
             VALUES (?, ?, ?, CURRENT_TIMESTAMP)'
        );
        $ins->execute([$key, $value, $description]);
    }
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$action = (string) ($_GET['action'] ?? $_POST['action'] ?? 'get_server_config');
$isMutating = $method === 'POST';

$admin = adminRequireAuth(['super_admin', 'admin', 'gm', 'moderator'], $isMutating);
$pdo = adminGetPdo();

try {
    if ($action === 'get_enhancement_rates' && $method === 'GET') {
        $rows = $pdo->query(
            'SELECT level, success_rate, downgrade_rate, break_rate, cost_coins, updated_at
             FROM enhancement_rates
             WHERE level BETWEEN 0 AND 14
             ORDER BY level ASC'
        )->fetchAll();

        adminJsonResponse([
            'success' => true,
            'rates' => $rows,
        ]);
    }

    if ($action === 'save_enhancement_rates' && $method === 'POST') {
        if (!in_array($admin['role'], ['super_admin', 'admin'], true)) {
            adminJsonResponse(['success' => false, 'error' => 'เฉพาะ Super Admin หรือ Admin เท่านั้นที่ปรับเรทตีบวกได้'], 403);
        }

        $input = adminReadInput();
        $rates = $input['rates'] ?? null;
        if (!is_array($rates) || count($rates) === 0) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบข้อมูลเรทตีบวกที่ต้องการบันทึก'], 400);
        }

        $validated = [];
        foreach ($rates as $row) {
            if (!is_array($row)) {
                continue;
            }
            $level = (int) ($row['level'] ?? -1);
            if ($level < 0 || $level > 14) {
                adminJsonResponse(['success' => false, 'error' => "ระดับตีบวก +{$level} ไม่อยู่ในช่วง 0-14"], 400);
            }

            $success = round((float) ($row['success_rate'] ?? 0), 2);
            $downgrade = round((float) ($row['downgrade_rate'] ?? 0), 2);
            $break = round((float) ($row['break_rate'] ?? 0), 2);
            $cost = max(0, (int) ($row['cost_coins'] ?? 100));

            if ($success < 0 || $downgrade < 0 || $break < 0) {
                adminJsonResponse(['success' => false, 'error' => "ระดับ +{$level}: เปอร์เซ็นต์ต้องไม่ติดลบ"], 400);
            }
            if (($success + $downgrade + $break) > 100.001) {
                adminJsonResponse([
                    'success' => false,
                    'error' => "ระดับ +{$level}: ผลรวมของ สำเร็จ + ลดขั้น + แตกสลาย ต้องไม่เกิน 100%",
                ], 400);
            }

            $validated[$level] = [
                'level' => $level,
                'success_rate' => $success,
                'downgrade_rate' => $downgrade,
                'break_rate' => $break,
                'cost_coins' => $cost,
            ];
        }

        if (empty($validated)) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่มีข้อมูลเรทตีบวกที่ถูกต้อง'], 400);
        }

        $pdo->beginTransaction();
        try {
            foreach ($validated as $r) {
                systemUpsertEnhancementRate(
                    $pdo,
                    $r['level'],
                    $r['success_rate'],
                    $r['downgrade_rate'],
                    $r['break_rate'],
                    $r['cost_coins']
                );
            }
            $pdo->commit();
        } catch (Throwable $txErr) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $txErr;
        }

        adminLogAction($pdo, $admin['id'], $admin['username'], 'update_enhancement_rates', 'enhancement_rates', '0-14', [
            'updated_levels' => count($validated),
        ]);

        adminJsonResponse([
            'success' => true,
            'message' => 'บันทึกเรทตีบวก +0 ถึง +14 เรียบร้อยแล้ว',
        ]);
    }

    if ($action === 'reset_enhancement_rates' && $method === 'POST') {
        if (!in_array($admin['role'], ['super_admin', 'admin'], true)) {
            adminJsonResponse(['success' => false, 'error' => 'สิทธิ์ของคุณไม่เพียงพอสำหรับรีเซ็ตเรทตีบวก'], 403);
        }

        $defaults = systemDefaultEnhancementRates();
        $pdo->beginTransaction();
        try {
            foreach ($defaults as $r) {
                systemUpsertEnhancementRate(
                    $pdo,
                    (int) $r['level'],
                    (float) $r['success_rate'],
                    (float) $r['downgrade_rate'],
                    (float) $r['break_rate'],
                    (int) $r['cost_coins']
                );
            }
            $pdo->commit();
        } catch (Throwable $txErr) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $txErr;
        }

        adminLogAction($pdo, $admin['id'], $admin['username'], 'reset_enhancement_rates', 'enhancement_rates', '0-14');

        adminJsonResponse([
            'success' => true,
            'message' => 'รีเซ็ตเรทตีบวกเป็นค่ามาตรฐานเรียบร้อยแล้ว',
            'rates' => $defaults,
        ]);
    }

    if ($action === 'get_server_config' && $method === 'GET') {
        $rows = $pdo->query(
            'SELECT config_key, config_value, description, updated_at FROM server_config ORDER BY config_key ASC'
        )->fetchAll();

        $config = [];
        foreach ($rows as $row) {
            $config[(string) $row['config_key']] = (string) ($row['config_value'] ?? '');
        }

        adminJsonResponse([
            'success' => true,
            'config' => $config,
            'rows' => $rows,
        ]);
    }

    if ($action === 'save_server_config' && $method === 'POST') {
        if (!in_array($admin['role'], ['super_admin', 'admin'], true)) {
            adminJsonResponse(['success' => false, 'error' => 'เฉพาะ Super Admin หรือ Admin เท่านั้นที่แก้ไขการตั้งค่าเซิร์ฟเวอร์ได้'], 403);
        }

        $input = adminReadInput();
        $serverName = trim((string) ($input['server_name'] ?? 'Pixel Legends Online'));
        if ($serverName === '') {
            adminJsonResponse(['success' => false, 'error' => 'กรุณาระบุชื่อเซิร์ฟเวอร์'], 400);
        }

        $maintenanceMode = !empty($input['maintenance_mode']) && (string) $input['maintenance_mode'] !== '0' ? '1' : '0';
        $expRate = max(0.1, min(100.0, round((float) ($input['exp_rate'] ?? 1.0), 2)));
        $goldRate = max(0.1, min(100.0, round((float) ($input['gold_rate'] ?? 1.0), 2)));
        $motd = trim((string) ($input['motd'] ?? ''));
        $geminiKey = trim((string) ($input['gemini_api_key'] ?? ''));

        $updates = [
            'server_name' => [$serverName, 'ชื่อเซิร์ฟเวอร์ที่แสดงในหน้าเกม'],
            'maintenance_mode' => [$maintenanceMode, 'โหมดปิดปรับปรุงเซิร์ฟเวอร์ (0 = เปิดปกติ, 1 = ปิดปรับปรุง)'],
            'exp_rate' => [number_format($expRate, 2, '.', ''), 'ตัวคูณค่าประสบการณ์ (EXP Multiplier)'],
            'gold_rate' => [number_format($goldRate, 2, '.', ''), 'ตัวคูณเหรียญทองดรอป (Gold Multiplier)'],
            'motd' => [$motd, 'ประกาศข้อความประจำวันหน้าเกม (MOTD)'],
            'gemini_api_key' => [$geminiKey, 'Google Gemini API Key สำหรับระบบ AI NPC / สร้างเควส'],
        ];

        $pdo->beginTransaction();
        try {
            foreach ($updates as $k => [$val, $desc]) {
                systemUpsertConfig($pdo, $k, $val, $desc);
            }
            $pdo->commit();
        } catch (Throwable $txErr) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $txErr;
        }

        $maskedKey = $geminiKey !== ''
            ? ('***' . substr($geminiKey, -4))
            : '(empty)';

        adminLogAction($pdo, $admin['id'], $admin['username'], 'update_server_config', 'server_config', 'global', [
            'server_name' => $serverName,
            'maintenance_mode' => $maintenanceMode,
            'exp_rate' => $expRate,
            'gold_rate' => $goldRate,
            'motd' => $motd,
            'gemini_api_key' => $maskedKey,
        ]);

        adminJsonResponse([
            'success' => true,
            'message' => 'บันทึกการตั้งค่าเซิร์ฟเวอร์เรียบร้อยแล้ว',
        ]);
    }

    if ($action === 'get_logs' && $method === 'GET') {
        $q = trim((string) ($_GET['q'] ?? ''));
        $actionFilter = trim((string) ($_GET['action_filter'] ?? ''));
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $limit = min(100, max(10, (int) ($_GET['limit'] ?? 30)));
        $offset = ($page - 1) * $limit;

        $where = [];
        $params = [];

        if ($q !== '') {
            $where[] = "(admin_username LIKE ? OR action LIKE ? OR COALESCE(target_id, '') LIKE ? OR COALESCE(details, '') LIKE ?)";
            $like = '%' . $q . '%';
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
        }

        if ($actionFilter !== '') {
            $where[] = 'action = ?';
            $params[] = $actionFilter;
        }

        $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM admin_logs {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $stmt = $pdo->prepare(
            "SELECT id, admin_id, admin_username, action, target_type, target_id, details, ip_address, created_at
             FROM admin_logs
             {$whereSql}
             ORDER BY id DESC
             LIMIT {$limit} OFFSET {$offset}"
        );
        $stmt->execute($params);
        $logs = $stmt->fetchAll();

        $actionsList = $pdo->query('SELECT DISTINCT action FROM admin_logs ORDER BY action ASC')->fetchAll(PDO::FETCH_COLUMN);

        adminJsonResponse([
            'success' => true,
            'logs' => $logs,
            'actions' => $actionsList,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $limit)),
            ],
        ]);
    }

    if ($action === 'get_starter_config' && $method === 'GET') {
        $legacyGold = 50000;
        $legacyGems = 1000;
        try {
            $gVal = $pdo->query("SELECT setting_value FROM server_settings WHERE setting_key = 'starter_gold' LIMIT 1")->fetchColumn();
            if ($gVal !== false && $gVal !== null && $gVal !== '') $legacyGold = max(0, (int) $gVal);
            $dVal = $pdo->query("SELECT setting_value FROM server_settings WHERE setting_key = 'starter_gems' LIMIT 1")->fetchColumn();
            if ($dVal !== false && $dVal !== null && $dVal !== '') $legacyGems = max(0, (int) $dVal);
        } catch (Throwable $e) {
        }

        $items = $pdo->query("SELECT id, code, name, category, rarity, pixel_sprite FROM items ORDER BY category ASC, id ASC")->fetchAll(PDO::FETCH_ASSOC);
        $codeIds = [];
        foreach ($items as $it) {
            $codeIds[(string) ($it['code'] ?? '')] = (int) $it['id'];
        }
        $defaultBag = [];
        if (!empty($codeIds['stone_enhance_basic'])) {
            $defaultBag[] = ['item_id' => $codeIds['stone_enhance_basic'], 'qty' => 10, 'enhance' => 0];
        }
        if (!empty($codeIds['cons_hp_potion'])) {
            $defaultBag[] = ['item_id' => $codeIds['cons_hp_potion'], 'qty' => 5, 'enhance' => 0];
        }

        $defaults = [
            'starter_level' => 1,
            'starter_exp' => 0,
            'starter_vip_level' => 0,
            'starter_gold' => $legacyGold,
            'starter_diamonds' => $legacyGems,
            'starter_stamina' => 100,
            'starter_equipment' => [
                'weapon' => ['item_id' => $codeIds['wpn_brass_cannon'] ?? 0, 'enhance' => 0],
                'cloth' => ['item_id' => $codeIds['cloth_novice_robe'] ?? 0, 'enhance' => 0],
                'hat' => ['item_id' => $codeIds['hat_leather_cap'] ?? 0, 'enhance' => 0],
                'accessory' => ['item_id' => 0, 'enhance' => 0],
                'wing' => ['item_id' => 0, 'enhance' => 0],
            ],
            'starter_bag_items' => $defaultBag,
            'starter_pet_id' => 0,
            'starter_mail_title' => 'ยินดีต้อนรับสู่ Pixel Legends Online!',
            'starter_mail_body' => 'ขอต้อนรับนักรบหน้าใหม่! ของขวัญและอุปกรณ์เริ่มต้นพร้อมใช้งานแล้ว ขอให้สนุกกับการผจญภัย!',
        ];
        $raw = $pdo->query("SELECT setting_value FROM server_settings WHERE setting_key = 'starter_config_json' LIMIT 1")->fetchColumn();
        $saved = $raw ? json_decode((string) $raw, true) : null;
        if (is_array($saved)) {
            $equipIn = is_array($saved['starter_equipment'] ?? null) ? $saved['starter_equipment'] : [];
            $cleanEquip = [];
            foreach (['weapon', 'cloth', 'hat', 'accessory', 'wing'] as $slot) {
                $row = is_array($equipIn[$slot] ?? null) ? $equipIn[$slot] : [];
                $cleanEquip[$slot] = [
                    'item_id' => max(0, (int) ($row['item_id'] ?? 0)),
                    'enhance' => max(0, min(15, (int) ($row['enhance'] ?? 0))),
                ];
            }
            $bagIn = is_array($saved['starter_bag_items'] ?? null) ? $saved['starter_bag_items'] : [];
            $cleanBag = [];
            foreach ($bagIn as $b) {
                $iid = max(0, (int) ($b['item_id'] ?? 0));
                if ($iid > 0) {
                    $cleanBag[] = [
                        'item_id' => $iid,
                        'qty' => max(1, min(9999, (int) ($b['qty'] ?? 1))),
                        'enhance' => max(0, min(15, (int) ($b['enhance'] ?? 0))),
                    ];
                }
            }
            $cfg = [
                'starter_level' => max(1, min(99, (int) ($saved['starter_level'] ?? $defaults['starter_level']))),
                'starter_exp' => max(0, (int) ($saved['starter_exp'] ?? $defaults['starter_exp'])),
                'starter_vip_level' => max(0, min(12, (int) ($saved['starter_vip_level'] ?? $defaults['starter_vip_level']))),
                'starter_gold' => max(0, (int) ($saved['starter_gold'] ?? $defaults['starter_gold'])),
                'starter_diamonds' => max(0, (int) ($saved['starter_diamonds'] ?? $defaults['starter_diamonds'])),
                'starter_stamina' => max(1, min(999, (int) ($saved['starter_stamina'] ?? $defaults['starter_stamina']))),
                'starter_equipment' => $cleanEquip,
                'starter_bag_items' => $cleanBag,
                'starter_pet_id' => max(0, (int) ($saved['starter_pet_id'] ?? 0)),
                'starter_mail_title' => trim((string) ($saved['starter_mail_title'] ?? '')),
                'starter_mail_body' => trim((string) ($saved['starter_mail_body'] ?? '')),
            ];
        } else {
            $cfg = $defaults;
        }

        $pets = [];
        try {
            $pets = $pdo->query("SELECT id, code, name, element FROM pets ORDER BY id ASC")->fetchAll(PDO::FETCH_ASSOC);
        } catch (Throwable $e) {
            $pets = [];
        }

        adminJsonResponse([
            'ok' => true,
            'success' => true,
            'config' => $cfg,
            'items' => $items,
            'pets' => $pets,
        ]);
    }

    if ($action === 'save_starter_config' && $method === 'POST') {
        $in = adminReadInput();
        $c = is_array($in['config'] ?? null) ? $in['config'] : $in;

        $equipIn = is_array($c['starter_equipment'] ?? null) ? $c['starter_equipment'] : [];
        $cleanEquip = [];
        foreach (['weapon', 'cloth', 'hat', 'accessory', 'wing'] as $slot) {
            $row = is_array($equipIn[$slot] ?? null) ? $equipIn[$slot] : [];
            $cleanEquip[$slot] = [
                'item_id' => max(0, (int) ($row['item_id'] ?? 0)),
                'enhance' => max(0, min(15, (int) ($row['enhance'] ?? 0))),
            ];
        }

        $bagIn = is_array($c['starter_bag_items'] ?? null) ? $c['starter_bag_items'] : [];
        $cleanBag = [];
        foreach ($bagIn as $b) {
            $iid = max(0, (int) ($b['item_id'] ?? 0));
            $qty = max(1, min(9999, (int) ($b['qty'] ?? 1)));
            $enh = max(0, min(15, (int) ($b['enhance'] ?? 0)));
            if ($iid > 0) {
                $cleanBag[] = ['item_id' => $iid, 'qty' => $qty, 'enhance' => $enh];
            }
        }

        $clean = [
            'starter_level' => max(1, min(99, (int) ($c['starter_level'] ?? 1))),
            'starter_exp' => max(0, (int) ($c['starter_exp'] ?? 0)),
            'starter_vip_level' => max(0, min(12, (int) ($c['starter_vip_level'] ?? 0))),
            'starter_gold' => max(0, (int) ($c['starter_gold'] ?? 50000)),
            'starter_diamonds' => max(0, (int) ($c['starter_diamonds'] ?? 1000)),
            'starter_stamina' => max(1, min(999, (int) ($c['starter_stamina'] ?? 100))),
            'starter_equipment' => $cleanEquip,
            'starter_bag_items' => $cleanBag,
            'starter_pet_id' => max(0, (int) ($c['starter_pet_id'] ?? 0)),
            'starter_mail_title' => mb_substr(trim((string) ($c['starter_mail_title'] ?? '')), 0, 140),
            'starter_mail_body' => mb_substr(trim((string) ($c['starter_mail_body'] ?? '')), 0, 1000),
        ];

        if (!in_array($admin['role'], ['super_admin', 'admin'], true)) {
            adminJsonResponse(['success' => false, 'error' => 'เฉพาะ Super Admin หรือ Admin เท่านั้นที่แก้ไขการตั้งค่าตัวละครเริ่มต้นได้'], 403);
        }

        try {
            $pdo->exec("
                CREATE TABLE IF NOT EXISTS server_settings (
                    setting_key VARCHAR(60) PRIMARY KEY,
                    setting_value LONGTEXT NOT NULL,
                    description VARCHAR(255) NULL,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            ");
            $col = $pdo->query("SHOW COLUMNS FROM server_settings LIKE 'setting_value'")->fetch(PDO::FETCH_ASSOC);
            if ($col && stripos((string) ($col['Type'] ?? ''), 'text') === false) {
                $pdo->exec("ALTER TABLE server_settings MODIFY setting_value LONGTEXT NOT NULL");
            }
        } catch (Throwable $e) {
        }

        $up = $pdo->prepare("INSERT INTO server_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)");
        $up->execute(['starter_config_json', json_encode($clean, JSON_UNESCAPED_UNICODE)]);
        $up->execute(['starter_gold', (string) $clean['starter_gold']]);
        $up->execute(['starter_gems', (string) $clean['starter_diamonds']]);

        if (function_exists('adminLogAction')) {
            try {
                adminLogAction($pdo, $admin['id'], $admin['username'], 'save_starter_config', 'system', 'starter_config', [
                    'level' => $clean['starter_level'],
                    'vip_level' => $clean['starter_vip_level'],
                    'gold' => $clean['starter_gold'],
                    'diamonds' => $clean['starter_diamonds'],
                    'bag_items' => count($clean['starter_bag_items']),
                    'pet_id' => $clean['starter_pet_id'],
                ]);
            } catch (Throwable $e) {
            }
        }

        adminJsonResponse([
            'ok' => true,
            'success' => true,
            'config' => $clean,
            'message' => 'บันทึกการตั้งค่าตัวละครเริ่มต้นสำเร็จ! ตัวละครใหม่ทุกคนจะได้รับค่านี้ทันที',
        ]);
    }

    adminJsonResponse(['success' => false, 'error' => 'ไม่พบคำสั่งที่ต้องการใน system API'], 400);
} catch (Throwable $e) {
    adminJsonResponse([
        'success' => false,
        'error' => 'เกิดข้อผิดพลาด: ' . $e->getMessage(),
    ], 500);
}
