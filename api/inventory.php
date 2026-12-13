<?php
declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$input = readJsonInput();
$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? ($input['action'] ?? 'status'))));

try {
    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];

    switch ($action) {
        case 'status': {
            $bundle = ploBuildCharacterBundle($pdo, $char);
            jsonResponse(array_merge(['ok' => true, 'success' => true], $bundle));
        }

        case 'equip': {
            $invId = (int)($input['inventory_id'] ?? 0);
            if ($invId <= 0) {
                jsonResponse(['success' => false, 'error' => 'ไม่พบไอเทมที่ต้องการสวมใส่'], 400);
            }

            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare("
                    SELECT ci.*, i.name, i.category, i.min_level
                    FROM character_items ci
                    JOIN items i ON i.id = ci.item_id
                    WHERE ci.id = ? AND ci.character_id = ?
                    LIMIT 1 FOR UPDATE
                ");
                $stmt->execute([$invId, $charId]);
                $item = $stmt->fetch();
                if (!$item) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ไม่พบไอเทมในกระเป๋า'], 404);
                }

                $slot = ploMapCategoryToSlot((string)$item['category']);
                if ($slot === '') {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ไอเทมนี้ไม่สามารถสวมใส่ได้'], 400);
                }
                if ((int)$char['level'] < (int)$item['min_level']) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => "ต้องมีเลเวลอย่างน้อย {$item['min_level']}"], 400);
                }

                if ($slot === 'ring1') {
                    $r1 = $pdo->prepare("SELECT id FROM character_items WHERE character_id = ? AND is_equipped = 1 AND equip_slot = 'ring1' AND id <> ? LIMIT 1");
                    $r1->execute([$charId, $invId]);
                    if ($r1->fetch()) {
                        $r2 = $pdo->prepare("SELECT id FROM character_items WHERE character_id = ? AND is_equipped = 1 AND equip_slot = 'ring2' AND id <> ? LIMIT 1");
                        $r2->execute([$charId, $invId]);
                        if (!$r2->fetch()) {
                            $slot = 'ring2';
                        }
                    }
                }

                // Unequip any existing item in that slot (including legacy raw category slot names)
                $rawSlots = [$slot];
                if ($slot === 'helmet') $rawSlots[] = 'hat';
                if ($slot === 'armor') $rawSlots[] = 'cloth';
                if ($slot === 'wings') $rawSlots[] = 'wing';
                if ($slot === 'gloves') $rawSlots[] = 'bracelet';
                if ($slot === 'ring1') $rawSlots[] = 'ring';

                $ph = implode(',', array_fill(0, count($rawSlots), '?'));
                $unStmt = $pdo->prepare("UPDATE character_items SET is_equipped = 0, equip_slot = NULL WHERE character_id = ? AND is_equipped = 1 AND equip_slot IN ({$ph})");
                $unStmt->execute(array_merge([$charId], $rawSlots));

                $pdo->prepare("UPDATE character_items SET is_equipped = 1, equip_slot = ? WHERE id = ? AND character_id = ?")
                    ->execute([$slot, $invId, $charId]);

                $pdo->commit();
                $freshChar = getCharacterByUserId($pdo, (int)$char['user_id']) ?: $char;
                computeCharacterFullStats($pdo, $freshChar);

                jsonResponse([
                    'ok' => true,
                    'success' => true,
                    'message' => "สวมใส่ {$item['name']} เรียบร้อยแล้ว",
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'unequip': {
            $invId = (int)($input['inventory_id'] ?? 0);
            if ($invId <= 0) {
                jsonResponse(['success' => false, 'error' => 'ไม่พบไอเทมที่ต้องการถอด'], 400);
            }
            $pdo->prepare("UPDATE character_items SET is_equipped = 0, equip_slot = NULL WHERE id = ? AND character_id = ?")
                ->execute([$invId, $charId]);
            $freshChar = getCharacterByUserId($pdo, (int)$char['user_id']) ?: $char;
            computeCharacterFullStats($pdo, $freshChar);

            jsonResponse(['ok' => true, 'success' => true, 'message' => 'ถอดอุปกรณ์เรียบร้อยแล้ว']);
        }

        case 'use':
        case 'use_item': {
            $invId = (int)($input['inventory_id'] ?? $input['user_item_id'] ?? $input['character_item_id'] ?? 0);
            $qty = max(1, (int)($input['quantity'] ?? 1));
            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare("
                    SELECT ci.*, i.name, i.code, i.category, i.rarity, i.base_hp
                    FROM character_items ci
                    JOIN items i ON i.id = ci.item_id
                    WHERE ci.id = ? AND ci.character_id = ? AND ci.is_equipped = 0
                    LIMIT 1 FOR UPDATE
                ");
                $stmt->execute([$invId, $charId]);
                $item = $stmt->fetch();
                if (!$item || (int)$item['quantity'] < $qty) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ไม่พบไอเทมหรือจำนวนไม่พอ'], 400);
                }

                $code = strtolower(trim((string)($item['code'] ?? '')));
                $cat = strtolower(trim((string)($item['category'] ?? '')));

                // 1) Egg / Pet Egg -> redirect/handle hatch directly
                if (str_starts_with($code, 'egg_') || $cat === 'pet_egg') {
                    $pdo->rollBack();
                    jsonResponse([
                        'success' => false,
                        'redirect_action' => 'open_egg',
                        'error' => 'กรุณาใช้คำสั่ง open_egg สำหรับไข่สัตว์เลี้ยง',
                    ], 400);
                }

                // 2) Pet Food -> feed active/deployed pet & auto level-up
                $foodExpMap = [
                    'pet_food_berry' => 100,
                    'pet_food_honey' => 300,
                    'pet_food_cake' => 800,
                    'pet_food_ambrosia' => 2500,
                ];
                if (str_starts_with($code, 'pet_food_') || isset($foodExpMap[$code])) {
                    ploEnsurePetSchema($pdo);
                    $petStmt = $pdo->prepare('
                        SELECT cp.*, p.name AS pet_name
                        FROM character_pets cp
                        JOIN pets p ON p.id = cp.pet_id
                        WHERE cp.character_id = ? AND cp.is_deployed = 1
                        LIMIT 1 FOR UPDATE
                    ');
                    $petStmt->execute([$charId]);
                    $activePet = $petStmt->fetch();
                    if (!$activePet) {
                        $pdo->rollBack();
                        jsonResponse(['success' => false, 'error' => 'ยังไม่มีสัตว์เลี้ยงออกรบ กรุณาเลือกสัตว์เลี้ยงออกรบในหน้าบ้านสัตว์เลี้ยงก่อน'], 400);
                    }
                    $expEach = $foodExpMap[$code] ?? 150;
                    $expGain = $expEach * $qty;
                    $level = max(1, (int)$activePet['level']);
                    $exp = (int)$activePet['exp'] + $expGain;
                    while ($level < 60) {
                        $need = expRequiredForLevel($level);
                        if ($exp < $need) break;
                        $exp -= $need;
                        $level++;
                    }
                    if ($level >= 60) { $level = 60; $exp = 0; }

                    $newQty = (int)$item['quantity'] - $qty;
                    if ($newQty <= 0) {
                        $pdo->prepare('DELETE FROM character_items WHERE id = ?')->execute([$invId]);
                    } else {
                        $pdo->prepare('UPDATE character_items SET quantity = ? WHERE id = ?')->execute([$newQty, $invId]);
                    }
                    $pdo->prepare('UPDATE character_pets SET level = ?, exp = ? WHERE id = ?')->execute([$level, $exp, (int)$activePet['id']]);
                    $pdo->commit();
                    ploTrackQuestProgress($pdo, $charId, 'FEED_PET', $qty);
                    computeCharacterFullStats($pdo, getCharacterByUserId($pdo, (int)$char['user_id']) ?: $char);

                    $petDisplay = ($activePet['nickname'] ?: $activePet['pet_name']);
                    jsonResponse([
                        'ok' => true,
                        'success' => true,
                        'used_type' => 'pet_food',
                        'message' => "ให้อาหาร {$petDisplay} สำเร็จ! +{$expGain} EXP (Lv.{$level})",
                    ]);
                }

                // 3) Rename Card -> update character name
                if (str_contains($code, 'rename') && !str_contains($code, 'guild')) {
                    $newName = trim((string)($input['new_name'] ?? ''));
                    if ($newName === '' || mb_strlen($newName) < 2 || mb_strlen($newName) > 20) {
                        $pdo->rollBack();
                        jsonResponse(['success' => false, 'error' => 'กรุณาระบุชื่อตัวละครใหม่ความยาว 2–20 ตัวอักษร'], 400);
                    }
                    $dup = $pdo->prepare('SELECT id FROM characters WHERE name = ? AND id <> ? LIMIT 1');
                    $dup->execute([$newName, $charId]);
                    if ($dup->fetch()) {
                        $pdo->rollBack();
                        jsonResponse(['success' => false, 'error' => 'ชื่อตัวละครนี้ถูกใช้งานแล้ว กรุณาเลือกชื่ออื่น'], 400);
                    }
                    $newQty = (int)$item['quantity'] - 1;
                    if ($newQty <= 0) {
                        $pdo->prepare('DELETE FROM character_items WHERE id = ?')->execute([$invId]);
                    } else {
                        $pdo->prepare('UPDATE character_items SET quantity = ? WHERE id = ?')->execute([$newQty, $invId]);
                    }
                    $pdo->prepare('UPDATE characters SET name = ? WHERE id = ?')->execute([$newName, $charId]);
                    $pdo->commit();
                    jsonResponse([
                        'ok' => true,
                        'success' => true,
                        'used_type' => 'rename_card',
                        'new_name' => $newName,
                        'message' => "เปลี่ยนชื่อตัวละครเป็น {$newName} เรียบร้อยแล้ว!",
                    ]);
                }

                // 4) Chest / Box / Random Box -> roll gold, diamonds & enhancement stone
                if (str_contains($code, 'chest') || str_contains($code, 'box') || str_contains($code, 'gift') || $cat === 'chest') {
                    $rarity = strtolower((string)($item['rarity'] ?? 'common'));
                    $mult = match ($rarity) {
                        'legendary' => 5,
                        'epic' => 3,
                        'rare' => 2,
                        default => 1,
                    };
                    $gainGold = random_int(400, 1200) * $mult * $qty;
                    $gainGems = (random_int(1, 100) <= (30 + $mult * 10)) ? (random_int(5, 25) * $mult * $qty) : 0;

                    $newQty = (int)$item['quantity'] - $qty;
                    if ($newQty <= 0) {
                        $pdo->prepare('DELETE FROM character_items WHERE id = ?')->execute([$invId]);
                    } else {
                        $pdo->prepare('UPDATE character_items SET quantity = ? WHERE id = ?')->execute([$newQty, $invId]);
                    }
                    $pdo->prepare('UPDATE characters SET gold = gold + ?, gems = gems + ? WHERE id = ?')
                        ->execute([$gainGold, $gainGems, $charId]);

                    // Bonus random enhancement stone
                    $stoneRow = $pdo->query("SELECT id, name FROM items WHERE category = 'stone_enhance' ORDER BY RAND() LIMIT 1")->fetch();
                    $bonusText = '';
                    if ($stoneRow) {
                        $stId = (int)$stoneRow['id'];
                        $stQty = max(1, $mult);
                        $ex = $pdo->prepare('SELECT id FROM character_items WHERE character_id = ? AND item_id = ? AND is_equipped = 0 LIMIT 1');
                        $ex->execute([$charId, $stId]);
                        $exId = (int)$ex->fetchColumn();
                        if ($exId > 0) {
                            $pdo->prepare('UPDATE character_items SET quantity = quantity + ? WHERE id = ?')->execute([$stQty, $exId]);
                        } else {
                            $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, ?, 0)')->execute([$charId, $stId, $stQty]);
                        }
                        $bonusText = " + {$stoneRow['name']} x{$stQty}";
                    }
                    $pdo->commit();
                    $rewardSummary = number_format($gainGold) . ' Gold' . ($gainGems > 0 ? " + {$gainGems} เพชร" : '') . $bonusText;
                    jsonResponse([
                        'ok' => true,
                        'success' => true,
                        'used_type' => 'chest',
                        'message' => "เปิด {$item['name']} สำเร็จ! ได้รับ {$rewardSummary}",
                    ]);
                }

                // 5) EXP Book / Scroll -> grant character EXP
                if (str_contains($code, 'exp_book') || str_contains($code, 'exp_scroll') || $code === 'card_exp_2x') {
                    $expGain = 500 * $qty;
                    $newQty = (int)$item['quantity'] - $qty;
                    if ($newQty <= 0) {
                        $pdo->prepare('DELETE FROM character_items WHERE id = ?')->execute([$invId]);
                    } else {
                        $pdo->prepare('UPDATE character_items SET quantity = ? WHERE id = ?')->execute([$newQty, $invId]);
                    }
                    $curLv = max(1, (int)($char['level'] ?? 1));
                    $curExp = (int)($char['exp'] ?? 0) + $expGain;
                    while ($curLv < 99) {
                        $need = expRequiredForLevel($curLv);
                        if ($curExp < $need) break;
                        $curExp -= $need;
                        $curLv++;
                    }
                    $pdo->prepare('UPDATE characters SET level = ?, exp = ? WHERE id = ?')->execute([$curLv, $curExp, $charId]);
                    $pdo->commit();
                    jsonResponse([
                        'ok' => true,
                        'success' => true,
                        'used_type' => 'exp_book',
                        'message' => "ใช้งาน {$item['name']} สำเร็จ! ได้รับ +{$expGain} EXP (Lv.{$curLv})",
                    ]);
                }

                // 6) Default Consumable / Stamina Potion -> restore energy
                $newQty = (int)$item['quantity'] - $qty;
                if ($newQty <= 0) {
                    $pdo->prepare('DELETE FROM character_items WHERE id = ?')->execute([$invId]);
                } else {
                    $pdo->prepare('UPDATE character_items SET quantity = ? WHERE id = ?')->execute([$newQty, $invId]);
                }

                $maxEnergy = max(100, (int)($char['max_energy'] ?? 100));
                $gainEnergy = 25 * $qty;
                $newEnergy = min($maxEnergy, (int)($char['energy'] ?? 100) + $gainEnergy);
                $pdo->prepare('UPDATE characters SET energy = ? WHERE id = ?')->execute([$newEnergy, $charId]);

                $pdo->commit();
                jsonResponse([
                    'ok' => true,
                    'success' => true,
                    'used_type' => 'potion',
                    'message' => "ใช้งาน {$item['name']} สำเร็จ! ฟื้นฟูพลังงานเป็น {$newEnergy}/{$maxEnergy}",
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'lock':
        case 'unlock': {
            $invId = (int)($input['inventory_id'] ?? 0);
            $lockVal = $action === 'lock' ? 1 : 0;
            $pdo->prepare('UPDATE character_items SET is_locked = ? WHERE id = ? AND character_id = ?')
                ->execute([$lockVal, $invId, $charId]);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'message' => $lockVal ? 'ล็อกไอเทมเรียบร้อยแล้ว' : 'ปลดล็อกไอเทมเรียบร้อยแล้ว',
            ]);
        }

        case 'sort': {
            $stmt = $pdo->prepare("
                SELECT ci.id
                FROM character_items ci
                JOIN items i ON i.id = ci.item_id
                WHERE ci.character_id = ? AND ci.is_equipped = 0
                ORDER BY FIELD(i.rarity, 'legendary', 'epic', 'rare', 'uncommon', 'common'), ci.enhance_level DESC, i.name ASC
            ");
            $stmt->execute([$charId]);
            $rows = $stmt->fetchAll();
            $slot = 1;
            $upd = $pdo->prepare('UPDATE character_items SET bag_slot = ? WHERE id = ?');
            foreach ($rows as $r) {
                $upd->execute([$slot++, (int)$r['id']]);
            }
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'จัดเรียงกระเป๋าเรียบร้อยแล้ว']);
        }

        case 'expand': {
            $curMax = max(20, (int)($char['bag_slots'] ?? 40));
            if ($curMax >= 120) {
                jsonResponse(['success' => false, 'error' => 'ความจุกระเป๋าเต็มขีดจำกัดสูงสุดแล้ว (120 ช่อง)'], 400);
            }
            if ((int)$char['gems'] < 50) {
                jsonResponse(['success' => false, 'error' => 'เพชรไม่เพียงพอ (ต้องใช้ 50 เพชร)'], 400);
            }
            $newMax = min(120, $curMax + 6);
            $pdo->prepare('UPDATE characters SET gems = gems - 50, bag_slots = ? WHERE id = ?')->execute([$newMax, $charId]);
            jsonResponse(['ok' => true, 'success' => true, 'message' => "ขยายช่องกระเป๋าเป็น {$newMax} ช่องเรียบร้อยแล้ว!"]);
        }

        case 'cleanup': {
            $del = $pdo->prepare('DELETE FROM character_items WHERE character_id = ? AND is_equipped = 0 AND expires_at IS NOT NULL AND expires_at < NOW()');
            $del->execute([$charId]);
            $cnt = $del->rowCount();
            jsonResponse(['ok' => true, 'success' => true, 'message' => "ล้างไอเทมหมดอายุ {$cnt} รายการเรียบร้อย"]);
        }

        case 'sell': {
            $invId = (int)($input['inventory_id'] ?? 0);
            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare("
                    SELECT ci.*, i.name, i.sell_gold
                    FROM character_items ci
                    JOIN items i ON i.id = ci.item_id
                    WHERE ci.id = ? AND ci.character_id = ? AND ci.is_equipped = 0
                    LIMIT 1 FOR UPDATE
                ");
                $stmt->execute([$invId, $charId]);
                $item = $stmt->fetch();
                if (!$item) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ไม่พบไอเทมสำหรับขาย'], 404);
                }
                if ((int)($item['is_locked'] ?? 0) === 1) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ไอเทมถูกล็อกอยู่ กรุณาปลดล็อกก่อนขาย'], 400);
                }
                $gain = max(10, (int)$item['sell_gold']) * max(1, (int)$item['quantity']);
                $pdo->prepare('DELETE FROM character_items WHERE id = ?')->execute([$invId]);
                $pdo->prepare('UPDATE characters SET gold = gold + ? WHERE id = ?')->execute([$gain, $charId]);
                $pdo->commit();
                jsonResponse(['ok' => true, 'success' => true, 'message' => "ขาย {$item['name']} ได้รับ {$gain} เหรียญทอง"]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        default:
            jsonResponse(['success' => false, 'error' => "ไม่รองรับ action: {$action}"], 400);
    }
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 400);
}
