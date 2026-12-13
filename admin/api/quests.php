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
        if (in_array($catFilter, ['MAIN', 'DAILY', 'BOUNTY', 'ACHIEVEMENT', 'EVENT'], true)) {
            $sql .= " WHERE UPPER(category) = ?";
            $params[] = $catFilter;
        }
        $sql .= " ORDER BY FIELD(UPPER(category), 'MAIN', 'DAILY', 'BOUNTY', 'ACHIEVEMENT', 'EVENT'), id DESC";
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
        if (!in_array($category, ['MAIN', 'DAILY', 'BOUNTY', 'ACHIEVEMENT', 'EVENT'], true)) $category = 'DAILY';

        $condType = strtoupper(trim((string)($input['condition_type'] ?? 'KILL_MONSTER')));
        $allowedConds = ['KILL_MONSTER', 'KILL_BOSS', 'CLEAR_DUNGEON', 'WIN_PVP', 'ENHANCE_ATTEMPT', 'FEED_PET', 'SPEND_GOLD', 'DAILY_LOGIN', 'REACH_LEVEL', 'REACH_FC', 'REACH_ENHANCE', 'TOTAL_WINS', 'REACH_VIP'];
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
            try { adminLogAction($pdo, $admin['id'], $admin['username'], 'quest_update', 'quest', (string)$id, ['title' => $title]); } catch (Throwable $e) {}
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
            try { adminLogAction($pdo, $admin['id'], $admin['username'], 'quest_create', 'quest', (string)$newId, ['title' => $title]); } catch (Throwable $e) {}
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
        try { adminLogAction($pdo, $admin['id'], $admin['username'], 'quest_delete', 'quest', (string)$id); } catch (Throwable $e) {}
        adminJsonResponse(['ok' => true, 'success' => true, 'message' => 'ลบภารกิจแล้ว']);
    }

    if ($action === 'seed') {
        $stoneId = (int)$pdo->query("SELECT id FROM items WHERE category = 'stone_enhance' ORDER BY id ASC LIMIT 1")->fetchColumn();
        $defaults = [
            ['q_story_ch1', 'บทที่ 1: วิกฤตรังมดใต้พิภพ', 'บุกรังมดใต้พิภพและปราบจักรพรรดิมดเพลิง คาร์มิน 1 ครั้ง', 'MAIN', 'CLEAR_DUNGEON', 1, 'story_ch1_ant_nest', 2000, 80, 800],
            ['q_story_ch2', 'บทที่ 2: ขุมทรัพย์อ่าวเรืออับปาง', 'ทวงคืนแผนที่ศิลาแห่งแสงจากราชันย์โจรสลัด บาร์บอสซ่า 1 ครั้ง', 'MAIN', 'CLEAR_DUNGEON', 1, 'story_ch2_sunken_bay', 3200, 120, 1400],
            ['q_story_ch3', 'บทที่ 3: เสียงกระซิบแห่งป่าต้องห้าม', 'ปลดปล่อยราชินีภูตพฤกษา ซิลวาเนีย จากคำสาปความมืด 1 ครั้ง', 'MAIN', 'CLEAR_DUNGEON', 1, 'story_ch3_elder_forest', 4800, 160, 2200],
            ['q_story_ch4', 'บทที่ 4: กบฏหอคอยจักรกลลอยฟ้า', 'บุกยึดหอคอยลอยฟ้าและหยุดยั้งจักรกล โอเมก้าไททัน 1 ครั้ง', 'MAIN', 'CLEAR_DUNGEON', 1, 'story_ch4_sky_citadel', 6500, 220, 3200],
            ['q_story_ch5', 'บทที่ 5: พิธีกรรมจันทราสีเลือด', 'ขัดขวางจอมมารเงาจันทรา มัลคอร์ ไม่ให้ปลุกผนึกหายนะ 1 ครั้ง', 'MAIN', 'CLEAR_DUNGEON', 1, 'story_ch5_blood_temple', 9000, 300, 4500],
            ['q_story_ch6', 'บทที่ 6: มหาสงครามบัลลังก์บรรพกาล', 'พิชิตเทพมังกรบรรพกาล บาฮามุท เพื่อกอบกู้อาณาจักร 1 ครั้ง', 'MAIN', 'CLEAR_DUNGEON', 1, 'story_ch6_celestial_throne', 15000, 500, 8000],
            ['q_bounty_queen_ant', 'ล่าค่าหัว: จักรพรรดิมดเพลิง คาร์มิน', 'สังหารบอส Queen Ant Carmin 1 ครั้ง', 'BOUNTY', 'KILL_BOSS', 1, 'boss_queen_ant', 3000, 120, 1200],
            ['q_bounty_pirate_king', 'ล่าค่าหัว: ราชันย์โจรสลัด บาร์บอสซ่า', 'สังหารบอส Ironbeard Pirate King 1 ครั้ง', 'BOUNTY', 'KILL_BOSS', 1, 'boss_pirate_king', 4500, 160, 1800],
            ['q_bounty_forest_queen', 'ล่าค่าหัว: ราชินีภูตพฤกษา ซิลวาเนีย', 'สังหารบอส Sylphina Forest Queen 1 ครั้ง', 'BOUNTY', 'KILL_BOSS', 1, 'boss_forest_queen', 6000, 220, 2500],
            ['q_bounty_mecha_titan', 'ล่าค่าหัว: จักรกลสังหาร โอเมก้าไททัน', 'สังหารบอส Omega Mecha Titan 1 ครั้ง', 'BOUNTY', 'KILL_BOSS', 1, 'boss_mecha_titan', 8500, 280, 3600],
            ['q_bounty_shadow_lord', 'ล่าค่าหัว: จอมมารเงาจันทรา มัลคอร์', 'สังหารบอส Shadow Lord Malakor 1 ครั้ง', 'BOUNTY', 'KILL_BOSS', 1, 'boss_shadow_lord', 12000, 380, 5000],
            ['q_bounty_bahamut', 'ล่าค่าหัวตำนาน: เทพมังกร บาฮามุท', 'สังหารบอส Primordial Dragon Bahamut 1 ครั้ง', 'BOUNTY', 'KILL_BOSS', 1, 'boss_bahamut', 20000, 600, 10000],
            ['q_daily_login', 'รายงานตัวนักรบประจำวัน', 'ล็อกอินเข้าสู่เกมประจำวันนี้', 'DAILY', 'DAILY_LOGIN', 1, null, 500, 20, 200],
            ['q_daily_pvp2', 'เจ้าสังเวียนรายวัน', 'ชนะการประลอง PvP ครบ 2 ครั้งในวันนี้', 'DAILY', 'WIN_PVP', 2, null, 1000, 40, 400],
            ['q_daily_dgn2', 'ผู้พิชิตดันเจี้ยนรายวัน', 'ลงดันเจี้ยนและผ่านด่านใดก็ได้ครบ 2 ครั้ง', 'DAILY', 'CLEAR_DUNGEON', 2, null, 1000, 40, 450],
            ['q_daily_enh1', 'ตีบวกเสริมพลังประจำวัน', 'กดตีบวกอุปกรณ์ที่โรงตีเหล็ก 1 ครั้ง', 'DAILY', 'ENHANCE_ATTEMPT', 1, null, 700, 25, 250],
            ['q_daily_market1', 'พ่อค้าและนักประมูล', 'ซื้อของในร้านค้าหรือเข้าร่วมประมูล 1 ครั้ง', 'DAILY', 'SPEND_GOLD', 1, null, 800, 30, 300],
            ['q_ach_lv20', 'นักรบผู้ช่ำชอง (Lv.20)', 'พัฒนาเลเวลตัวละครถึงเลเวล 20', 'ACHIEVEMENT', 'REACH_LEVEL', 20, null, 5000, 200, 1500],
            ['q_ach_lv50', 'ตำนานแห่งอาณาจักร (Lv.50)', 'พัฒนาเลเวลตัวละครถึงเลเวล 50', 'ACHIEVEMENT', 'REACH_LEVEL', 50, null, 20000, 600, 5000],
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
