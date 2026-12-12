<?php
/**
 * Pixel Legends Online - Admin Dynamic Quest CMS API
 * Actions: list | save | toggle | delete | seed
 */
declare(strict_types=1);

require_once __DIR__ . '/auth.php';

function adminEnsureQuestSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;

    $cols = [];
    foreach ($pdo->query("SHOW COLUMNS FROM quests")->fetchAll() as $r) {
        $cols[strtolower((string)$r['Field'])] = (string)$r['Type'];
    }
    if (isset($cols['quest_type']) && str_starts_with(strtolower($cols['quest_type']), 'enum')) {
        $pdo->exec("ALTER TABLE quests MODIFY COLUMN quest_type VARCHAR(40) NOT NULL DEFAULT 'KILL_MONSTER'");
    }
    if (!isset($cols['category'])) {
        $pdo->exec("ALTER TABLE quests ADD COLUMN category VARCHAR(24) NOT NULL DEFAULT 'DAILY' AFTER description");
        $pdo->exec("UPDATE quests SET category = IF(is_daily = 1, 'DAILY', 'MAIN')");
    }
    if (!isset($cols['condition_type'])) {
        $pdo->exec("ALTER TABLE quests ADD COLUMN condition_type VARCHAR(40) NOT NULL DEFAULT 'KILL_MONSTER' AFTER category");
        $pdo->exec("UPDATE quests SET condition_type = CASE quest_type WHEN 'pve_clear' THEN 'CLEAR_DUNGEON' WHEN 'battle_win' THEN 'WIN_PVP' WHEN 'enhance' THEN 'ENHANCE_ATTEMPT' ELSE UPPER(quest_type) END");
    }
    if (!isset($cols['target_id'])) {
        $pdo->exec("ALTER TABLE quests ADD COLUMN target_id VARCHAR(64) NULL AFTER target_count");
    }
    if (!isset($cols['rewards_json'])) {
        $pdo->exec("ALTER TABLE quests ADD COLUMN rewards_json LONGTEXT NULL AFTER target_id");
    }
}

$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? 'list')));

try {
    $admin = adminRequireAuth();
    $pdo = adminGetPdo();
    adminEnsureQuestSchema($pdo);

    if ($action === 'list') {
        $catFilter = strtoupper(trim((string)($_GET['category'] ?? 'ALL')));
        $sql = "SELECT * FROM quests";
        $params = [];
        if (in_array($catFilter, ['DAILY', 'MAIN', 'EVENT'], true)) {
            $sql .= " WHERE UPPER(category) = ?";
            $params[] = $catFilter;
        }
        $sql .= " ORDER BY FIELD(UPPER(category), 'DAILY', 'MAIN', 'EVENT'), id DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $items = $pdo->query("SELECT id, code, name, category, rarity, pixel_sprite FROM items ORDER BY id DESC")->fetchAll();
        $itemMap = [];
        foreach ($items as $it) {
            $itemMap[(int)$it['id']] = $it;
        }

        $quests = [];
        foreach ($rows as $r) {
            $rewards = !empty($r['rewards_json']) ? json_decode((string)$r['rewards_json'], true) : null;
            if (!is_array($rewards)) {
                $rewards = [
                    'gold' => (int)$r['reward_gold'],
                    'diamond' => (int)$r['reward_gems'],
                    'exp' => (int)$r['reward_exp'],
                    'items' => !empty($r['reward_item_id'])
                        ? [['item_id' => (int)$r['reward_item_id'], 'qty' => max(1, (int)$r['reward_item_qty'])]]
                        : [],
                ];
            }
            $enrichedItems = [];
            foreach (($rewards['items'] ?? []) as $ri) {
                $iid = (int)($ri['item_id'] ?? 0);
                if ($iid <= 0) continue;
                $m = $itemMap[$iid] ?? null;
                $enrichedItems[] = [
                    'item_id' => $iid,
                    'qty' => max(1, (int)($ri['qty'] ?? 1)),
                    'name' => $m['name'] ?? ('Item #' . $iid),
                    'rarity' => $m['rarity'] ?? 'common',
                    'pixel_sprite' => $m['pixel_sprite'] ?? null,
                ];
            }
            $quests[] = [
                'id' => (int)$r['id'],
                'code' => $r['code'],
                'title' => $r['title'],
                'description' => $r['description'],
                'category' => strtoupper((string)($r['category'] ?: 'DAILY')),
                'condition_type' => strtoupper((string)($r['condition_type'] ?: $r['quest_type'])),
                'target_count' => max(1, (int)$r['target_count']),
                'target_id' => $r['target_id'] ?: '',
                'rewards' => [
                    'gold' => (int)($rewards['gold'] ?? 0),
                    'diamond' => (int)($rewards['diamond'] ?? 0),
                    'exp' => (int)($rewards['exp'] ?? 0),
                    'items' => $enrichedItems,
                ],
                'is_active' => (int)$r['is_active'] === 1 ? 1 : 0,
            ];
        }

        adminJsonResponse([
            'ok' => true,
            'success' => true,
            'quests' => $quests,
            'items' => $items,
        ]);
    }

    if ($action === 'save') {
        $input = adminReadInput();
        $id = (int)($input['id'] ?? 0);
        $title = trim((string)($input['title'] ?? ''));
        $desc = trim((string)($input['description'] ?? ''));
        $category = strtoupper(trim((string)($input['category'] ?? 'DAILY')));
        if (!in_array($category, ['DAILY', 'MAIN', 'EVENT'], true)) $category = 'DAILY';

        $condType = strtoupper(trim((string)($input['condition_type'] ?? 'KILL_MONSTER')));
        $allowedConds = ['KILL_MONSTER', 'CLEAR_DUNGEON', 'WIN_PVP', 'ENHANCE_ATTEMPT', 'FEED_PET', 'SPEND_GOLD'];
        if (!in_array($condType, $allowedConds, true)) $condType = 'KILL_MONSTER';

        $targetCount = max(1, (int)($input['target_count'] ?? 1));
        $targetId = trim((string)($input['target_id'] ?? ''));
        if ($targetId === '') $targetId = null;

        $isActive = !empty($input['is_active']) ? 1 : 0;
        $rewards = is_array($input['rewards'] ?? null) ? $input['rewards'] : [];
        $rGold = max(0, (int)($rewards['gold'] ?? 0));
        $rDiamond = max(0, (int)($rewards['diamond'] ?? 0));
        $rExp = max(0, (int)($rewards['exp'] ?? 0));

        $cleanItems = [];
        foreach (($rewards['items'] ?? []) as $ri) {
            $iid = (int)($ri['item_id'] ?? 0);
            $qty = max(1, (int)($ri['qty'] ?? 1));
            if ($iid > 0) $cleanItems[] = ['item_id' => $iid, 'qty' => $qty];
        }
        $rewardsJson = json_encode([
            'gold' => $rGold,
            'diamond' => $rDiamond,
            'exp' => $rExp,
            'items' => $cleanItems,
        ], JSON_UNESCAPED_UNICODE);

        $firstItemId = !empty($cleanItems) ? $cleanItems[0]['item_id'] : null;
        $firstItemQty = !empty($cleanItems) ? $cleanItems[0]['qty'] : 1;
        $isDaily = $category === 'DAILY' ? 1 : 0;

        if ($title === '') {
            adminJsonResponse(['success' => false, 'error' => 'กรุณากรอกชื่อภารกิจ'], 400);
        }

        if ($id > 0) {
            $pdo->prepare("
                UPDATE quests
                SET title = ?, description = ?, category = ?, condition_type = ?, quest_type = ?,
                    target_count = ?, target_id = ?, rewards_json = ?,
                    reward_gold = ?, reward_gems = ?, reward_exp = ?, reward_item_id = ?, reward_item_qty = ?,
                    is_daily = ?, is_active = ?
                WHERE id = ?
            ")->execute([
                $title, $desc, $category, $condType, $condType,
                $targetCount, $targetId, $rewardsJson,
                $rGold, $rDiamond, $rExp, $firstItemId, $firstItemQty,
                $isDaily, $isActive, $id,
            ]);
            adminLogAction($pdo, 'quest_update', "Updated quest #{$id}: {$title}");
            adminJsonResponse(['ok' => true, 'success' => true, 'id' => $id, 'message' => 'บันทึกการแก้ไขภารกิจเรียบร้อย']);
        } else {
            $code = 'q_' . strtolower($condType) . '_' . bin2hex(random_bytes(3));
            $pdo->prepare("
                INSERT INTO quests (code, title, description, category, condition_type, quest_type, target_count, target_id, rewards_json, reward_gold, reward_gems, reward_exp, reward_item_id, reward_item_qty, is_daily, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ")->execute([
                $code, $title, $desc, $category, $condType, $condType,
                $targetCount, $targetId, $rewardsJson,
                $rGold, $rDiamond, $rExp, $firstItemId, $firstItemQty,
                $isDaily, $isActive,
            ]);
            $newId = (int)$pdo->lastInsertId();
            adminLogAction($pdo, 'quest_create', "Created quest #{$newId}: {$title}");
            adminJsonResponse(['ok' => true, 'success' => true, 'id' => $newId, 'message' => 'สร้างภารกิจใหม่เรียบร้อย']);
        }
    }

    if ($action === 'toggle') {
        $input = adminReadInput();
        $id = (int)($input['id'] ?? 0);
        $pdo->prepare("UPDATE quests SET is_active = IF(is_active = 1, 0, 1) WHERE id = ?")->execute([$id]);
        adminJsonResponse(['ok' => true, 'success' => true]);
    }

    if ($action === 'delete') {
        $input = adminReadInput();
        $id = (int)($input['id'] ?? 0);
        $pdo->prepare("DELETE FROM quests WHERE id = ?")->execute([$id]);
        adminLogAction($pdo, 'quest_delete', "Deleted quest #{$id}");
        adminJsonResponse(['ok' => true, 'success' => true, 'message' => 'ลบภารกิจแล้ว']);
    }

    if ($action === 'seed') {
        $stoneId = (int)$pdo->query("SELECT id FROM items WHERE category = 'stone_enhance' ORDER BY id ASC LIMIT 1")->fetchColumn();
        $defaults = [
            ['q_seed_slime_hunter', 'นักล่าสไลม์มือใหม่', 'กำจัดมอนสเตอร์ลูกสมุนในดันเจี้ยนครบ 5 ตัว', 'DAILY', 'KILL_MONSTER', 5, null, 400, 15, 180],
            ['q_seed_dungeon_clear', 'ผู้พิชิตดันเจี้ยนรายวัน', 'ผ่านด่านดันเจี้ยนใดก็ได้ครบ 2 ครั้ง', 'DAILY', 'CLEAR_DUNGEON', 2, null, 600, 25, 250],
            ['q_seed_enhance_daily', 'จอมตีบวกผู้ไม่ย่อท้อ', 'กดตีบวกอุปกรณ์ที่โรงตีเหล็กครบ 3 ครั้ง', 'DAILY', 'ENHANCE_ATTEMPT', 3, null, 350, 20, 150],
            ['q_seed_pet_feed', 'ผู้ดูแลสัตว์เลี้ยงแสนรัก', 'ให้อาหารสัตว์เลี้ยงคู่ใจครบ 2 ครั้ง', 'DAILY', 'FEED_PET', 2, null, 300, 15, 120],
            ['q_seed_gold_spender', 'นักช้อปแห่งเมืองหลวง', 'ใช้จ่ายเหรียญทองในร้านค้าครบ 1,000 เหรียญ', 'DAILY', 'SPEND_GOLD', 1000, null, 500, 30, 200],
            ['q_seed_pvp_champion', 'ราชาสังเวียนประลอง', 'ชนะการประลอง PvP ครบ 5 ครั้ง', 'MAIN', 'WIN_PVP', 5, null, 1500, 100, 800],
            ['q_seed_king_slime', 'ปราบราชาสไลม์มงกุฎทอง', 'พิชิตด่านป่าเยลลี่มรกต (Slime Forest) ให้สำเร็จ', 'EVENT', 'CLEAR_DUNGEON', 1, 'slime_forest', 2000, 120, 1000],
        ];
        $inserted = 0;
        foreach ($defaults as $d) {
            [$code, $title, $desc, $cat, $cond, $cnt, $tgt, $gold, $dia, $exp] = $d;
            $rItems = $stoneId > 0 ? [['item_id' => $stoneId, 'qty' => 2]] : [];
            $rJson = json_encode(['gold' => $gold, 'diamond' => $dia, 'exp' => $exp, 'items' => $rItems], JSON_UNESCAPED_UNICODE);
            $isDaily = $cat === 'DAILY' ? 1 : 0;
            $stmt = $pdo->prepare("
                INSERT IGNORE INTO quests (code, title, description, category, condition_type, quest_type, target_count, target_id, rewards_json, reward_gold, reward_gems, reward_exp, reward_item_id, reward_item_qty, is_daily, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
            ");
            $stmt->execute([$code, $title, $desc, $cat, $cond, $cond, $cnt, $tgt, $rJson, $gold, $dia, $exp, $stoneId ?: null, $stoneId ? 2 : 1, $isDaily]);
            if ($stmt->rowCount() > 0) $inserted++;
        }
        adminJsonResponse(['ok' => true, 'success' => true, 'inserted' => $inserted, 'message' => "สร้างภารกิจเริ่มต้นเพิ่ม {$inserted} รายการเรียบร้อย!"]);
    }

    adminJsonResponse(['success' => false, 'error' => 'Unknown action'], 400);
} catch (Throwable $e) {
    adminJsonResponse(['success' => false, 'error' => $e->getMessage()], 500);
}
