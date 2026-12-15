<?php
declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$action = strtolower(trim(getRequestAction()));
if ($action === '') {
    $action = $_SERVER['REQUEST_METHOD'] === 'POST' ? 'buy' : 'list';
}

try {
    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];

    switch ($action) {
        case 'list': {
            // Auto-seed curated 64x64 Pixel Art shop items if any core category is missing
            $curatedSeeds = [
                // 1. Weapons (Stat-Only Gear)
                ['wpn_sun_blade', 'ดาบผู้กล้าสุริยัน', 'weapon', 'weapon', 'epic', 1, 2500, 0, 120, 15, 50, 8, 6, 'assets/ui/items/elem_01.png', 'อาวุธดาบเพลิงสุริยัน เพิ่มพลังโจมตีและคริติคอล (เพิ่มสเตตัส)'],
                ['wpn_iron_axe', 'ขวานศึกปราการเหล็ก', 'weapon', 'weapon', 'rare', 1, 1800, 0, 95, 35, 120, 4, 3, 'assets/ui/items/elem_04.png', 'ขวานศึกหนักเพิ่ม ATK และ DEF สำหรับสายแทงก์ (เพิ่มสเตตัส)'],
                ['wpn_astral_staff', 'คทาจอมปราชญ์ดาราจักร', 'weapon', 'weapon', 'epic', 1, 2600, 0, 135, 10, 60, 6, 8, 'assets/ui/items/elem_07.png', 'คทาเวทมนตร์ดาราจักรเสริมพลังเวทขั้นสูง (เพิ่มสเตตัส)'],
                ['wpn_moon_bow', 'ธนูสายลมจันทรา', 'weapon', 'weapon', 'rare', 1, 1900, 0, 105, 10, 40, 12, 10, 'assets/ui/items/bow_03.png', 'ธนูความเร็วสูงเพิ่ม SPD และ CRIT (เพิ่มสเตตัส)'],
                ['wpn_shadow_dagger', 'มีดสั้นนักล่าเงา', 'weapon', 'weapon', 'legendary', 1, 0, 120, 165, 12, 80, 18, 15, 'assets/ui/items/elem_12.png', 'มีดสั้นระดับตำนานเพิ่มคริติคอลมหาศาล (เพิ่มสเตตัส)'],
                // 2. Armor & Helmet (Stat-Only Gear)
                ['arm_holy_plate', 'เกราะอัศวินศักดิ์สิทธิ์', 'armor', 'armor', 'epic', 1, 2200, 0, 20, 95, 450, 4, 2, 'assets/ui/items/shield_01.png', 'เกราะเหล็กศักดิ์สิทธิ์เพิ่ม HP และ DEF สูงมาก (เพิ่มสเตตัส)'],
                ['hat_ancient_mage', 'หมวกจอมเวทโบราณ', 'armor', 'helmet', 'rare', 1, 1400, 0, 35, 45, 220, 6, 5, 'assets/ui/items/shield_05.png', 'หมวกเวทมนตร์โบราณเพิ่มพลังโจมตีและป้องกัน (เพิ่มสเตตัส)'],
                ['arm_shadow_vest', 'เกราะเบาเงาจันทรา', 'armor', 'armor', 'rare', 1, 1650, 0, 30, 60, 280, 14, 8, 'assets/ui/items/shield_08.png', 'เกราะเบานักฆ่าเพิ่มความเร็วและคริติคอล (เพิ่มสเตตัส)'],
                ['arm_stone_aegis', 'โล่ปราการศิลา', 'armor', 'gloves', 'epic', 1, 2400, 0, 15, 110, 500, 2, 2, 'assets/ui/items/shield_11.png', 'เกราะแขนปราการศิลาเพิ่ม DEF มหาศาล (เพิ่มสเตตัส)'],
                // 3. Enhance Stones & Gems
                ['stone_enhance_lv1', 'หินตีบวก Lv.1', 'stone', 'stone_enhance', 'common', 1, 250, 0, 0, 0, 0, 0, 0, 'assets/ui/items/relic_01.png', 'ใช้ตีบวกอุปกรณ์ระดับ +1 ถึง +5'],
                ['stone_enhance_lv3', 'หินตีบวก Lv.3', 'stone', 'stone_enhance', 'rare', 1, 900, 0, 0, 0, 0, 0, 0, 'assets/ui/items/relic_02.png', 'หินตีบวกคุณภาพสูง เพิ่มโอกาสสำเร็จ'],
                ['gem_ruby_atk', 'อัญมณีทับทิม (+ATK)', 'stone', 'stone_socket', 'epic', 1, 1500, 0, 45, 0, 0, 0, 4, 'assets/ui/items/relic_03.png', 'ฝังลงอุปกรณ์เพื่อเพิ่มพลังโจมตี ATK +45'],
                ['gem_sapphire_def', 'อัญมณีแซฟไฟร์ (+DEF)', 'stone', 'stone_socket', 'epic', 1, 1500, 0, 0, 45, 180, 0, 0, 'assets/ui/items/relic_04.png', 'ฝังลงอุปกรณ์เพื่อเพิ่ม DEF +45 และ HP +180'],
                // 4. Consumables
                ['cons_stamina_pot', 'ยาฟื้นฟูพลังงาน', 'consumable', 'consumable', 'uncommon', 1, 300, 0, 0, 0, 0, 0, 0, 'assets/ui/items/relic_05.png', 'ฟื้นฟูพลังงานและ HP เต็มหลอดทันที'],
                ['cons_mystery_chest', 'กล่องสุ่มสมบัติลึกลับ', 'consumable', 'consumable', 'epic', 1, 1200, 0, 0, 0, 0, 0, 0, 'assets/ui/items/relic_07.png', 'เปิดสุ่มรับอุปกรณ์หายากหรือหินตีบวกระดับสูง'],
                ['cons_blessing_scroll', 'ใบประกันการตีบวก', 'consumable', 'consumable', 'rare', 1, 0, 25, 0, 0, 0, 0, 0, 'assets/ui/items/relic_08.png', 'ป้องกันอุปกรณ์ลดระดับเมื่อตีบวกไม่สำเร็จ'],
                // 5. Wings & Fashion (Stat-Only + Aura)
                ['wing_golden_seraph', 'ปีกทูตสวรรค์แสงทอง', 'fashion', 'wings', 'legendary', 1, 0, 180, 95, 85, 650, 15, 12, 'assets/ui/items/relic_06.png', 'ปีกแสงทองมอบสเตตัสและพลังรบ FC มหาศาล (เพิ่มสเตตัส)'],
                ['ring_sovereign', 'แหวนแห่งราชันย์', 'fashion', 'ring1', 'epic', 1, 3200, 0, 65, 35, 250, 10, 10, 'assets/ui/items/relic_03.png', 'แหวนทองคำโบราณเพิ่ม ATK และ CRIT (เพิ่มสเตตัส)'],
                ['neck_dragon_soul', 'สร้อยคอวิญญาณมังกร', 'fashion', 'necklace', 'epic', 1, 3500, 0, 75, 45, 320, 8, 8, 'assets/ui/items/relic_04.png', 'สร้อยคอวิญญาณมังกรเสริมพลังทุกด้าน (เพิ่มสเตตัส)'],
                // 6. Pets & Eggs
                ['egg_mythical_phoenix', 'ไข่วิหคเพลิงสุริยัน', 'pet', 'consumable', 'legendary', 1, 0, 150, 0, 0, 0, 0, 0, 'assets/ui/items/pet_egg_phoenix.png', 'ฟักรับสัตว์เลี้ยงวิหคเพลิงในตำนาน'],
                ['egg_mythical_griffin', 'ไข่กริฟฟินเวหา', 'pet', 'consumable', 'epic', 1, 4500, 0, 0, 0, 0, 0, 0, 'assets/ui/items/pet_egg_griffin.png', 'ฟักรับสัตว์เลี้ยงกริฟฟินผู้พิทักษ์'],
                ['egg_mythical_fox', 'ไข่จิ้งจอกเก้าหาง', 'pet', 'consumable', 'epic', 1, 4800, 0, 0, 0, 0, 0, 0, 'assets/ui/items/pet_egg_nine_tailed_fox.png', 'ฟักรับสัตว์เลี้ยงจิ้งจอกเก้าหาง'],
                ['egg_mythical_unicorn', 'ไข่ยูนิคอร์นแสงจันทร์', 'pet', 'consumable', 'rare', 1, 3200, 0, 0, 0, 0, 0, 0, 'assets/ui/items/pet_egg_unicorn_white.png', 'ฟักรับสัตว์เลี้ยงยูนิคอร์นศักดิ์สิทธิ์'],
            ];
            try {
                $chkStmt = $pdo->prepare("SELECT id FROM items WHERE code = ? LIMIT 1");
                $insStmt = $pdo->prepare("INSERT INTO items (code, name, category, slot_type, rarity, min_level, buy_gold, buy_gems, bonus_atk, bonus_def, bonus_hp, bonus_agi, bonus_luck, pixel_sprite, description, is_shop) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)");
                foreach ($curatedSeeds as $sd) {
                    $chkStmt->execute([$sd[0]]);
                    if (!$chkStmt->fetchColumn()) {
                        $insStmt->execute($sd);
                    }
                }
            } catch (Throwable $se) {
                // Non-fatal if schema differs
            }

            $stmt = $pdo->query("SELECT * FROM items WHERE is_shop = 1 ORDER BY min_level ASC, id ASC");
            $items = [];
            foreach ($stmt->fetchAll() as $row) {
                $items[] = ploFormatItemRow($row);
            }
            jsonResponse([
                'ok' => true,
                'success' => true,
                'items' => $items,
            ]);
        }

        case 'buy': {
            $input = readJsonInput();
            $itemId = (int)($input['item_id'] ?? 0);
            $qty = max(1, min(999, (int)($input['quantity'] ?? 1)));
            if ($itemId <= 0) {
                jsonResponse(['success' => false, 'error' => 'ไม่พบสินค้าที่ต้องการซื้อ'], 400);
            }

            $pdo->beginTransaction();
            try {
                $cStmt = $pdo->prepare('SELECT * FROM characters WHERE id = ? FOR UPDATE');
                $cStmt->execute([$charId]);
                $lockedChar = $cStmt->fetch();

                $iStmt = $pdo->prepare('SELECT * FROM items WHERE id = ? AND is_shop = 1 LIMIT 1');
                $iStmt->execute([$itemId]);
                $item = $iStmt->fetch();
                if (!$item) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'สินค้านี้ไม่มีจำหน่ายในร้านค้า'], 404);
                }
                $maxPerTx = max(1, (int)($item['max_buy_per_tx'] ?? 99));
                if ($qty > $maxPerTx) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => "สินค้านี้ซื้อได้สูงสุด {$maxPerTx} ชิ้นต่อครั้ง"], 400);
                }

                $buyGold = (int)$item['buy_gold'];
                $buyGems = (int)$item['buy_gems'];
                $useGems = ($buyGems > 0 && $buyGold <= 0);
                $totalGoldCost = $useGems ? 0 : ($buyGold * $qty);
                $totalGemCost = $useGems ? ($buyGems * $qty) : 0;

                if ($totalGoldCost <= 0 && $totalGemCost <= 0) {
                    $totalGoldCost = 100 * $qty;
                }

                if ($totalGoldCost > 0 && (int)$lockedChar['gold'] < $totalGoldCost) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'เหรียญทองไม่เพียงพอ'], 400);
                }
                if ($totalGemCost > 0 && (int)$lockedChar['gems'] < $totalGemCost) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'เพชรไม่เพียงพอ'], 400);
                }

                $pdo->prepare('UPDATE characters SET gold = gold - ?, gems = gems - ? WHERE id = ?')
                    ->execute([$totalGoldCost, $totalGemCost, $charId]);

                $stackable = in_array((string)$item['category'], ['stone_enhance', 'stone_socket', 'consumable', 'material'], true);
                if ($stackable) {
                    $exStmt = $pdo->prepare('SELECT id FROM character_items WHERE character_id = ? AND item_id = ? AND is_equipped = 0 LIMIT 1 FOR UPDATE');
                    $exStmt->execute([$charId, $itemId]);
                    $exId = (int)$exStmt->fetchColumn();
                    if ($exId > 0) {
                        $pdo->prepare('UPDATE character_items SET quantity = quantity + ? WHERE id = ?')->execute([$qty, $exId]);
                    } else {
                        $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, ?, 0)')
                            ->execute([$charId, $itemId, $qty]);
                    }
                } else {
                    for ($n = 0; $n < $qty; $n++) {
                        $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, 1, 0)')
                            ->execute([$charId, $itemId]);
                    }
                }

                if ($totalGoldCost > 0) {
                    ploTrackQuestProgress($pdo, $charId, 'SPEND_GOLD', $totalGoldCost);
                }

                $pdo->commit();
                jsonResponse([
                    'ok' => true,
                    'success' => true,
                    'message' => "ซื้อ {$item['name']} x{$qty} สำเร็จ!",
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        default:
            jsonResponse(['success' => false, 'error' => "ไม่รองรับคำสั่งร้านค้า: {$action}"], 400);
    }
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 400);
}
