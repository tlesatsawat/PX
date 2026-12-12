<?php
declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$action = strtolower(trim(getRequestAction()));

const PET_MAX_LEVEL = 60;
const PET_EVOLVE_LEVEL = 15;
const PET_LUK_CAP = 1000;

$PET_FOOD_EXP = [
    'pet_food_berry' => 100,
    'pet_food_cake' => 500,
];
$PET_GEAR_SLOTS = [
    'claw' => 'pet_gear_claw',
    'armor' => 'pet_gear_armor',
    'collar' => 'pet_gear_collar',
];

function petLoadOwned(PDO $pdo, int $charId): array
{
    $stmt = $pdo->prepare("
        SELECT cp.*, p.code AS pet_code, p.name AS pet_name, p.element, p.rarity,
               p.bonus_hp, p.bonus_atk, p.bonus_def, p.bonus_agi, p.bonus_luk,
               p.skill_name, p.skill_desc, p.icon_color, p.pixel_sprite, p.wear_sprite, p.is_active
        FROM character_pets cp
        JOIN pets p ON p.id = cp.pet_id
        WHERE cp.character_id = ?
        ORDER BY cp.is_deployed DESC, cp.id ASC
    ");
    $stmt->execute([$charId]);
    return $stmt->fetchAll();
}

function petComputeBonus(array $pet): array
{
    $level = max(1, (int)($pet['level'] ?? 1));
    $stage = max(1, min(2, (int)($pet['evolution_stage'] ?? 1)));
    $stars = max(1, min(5, (int)($pet['stars'] ?? 1)));
    $mult = (1.0 + (($level - 1) * 0.10)) * ($stage === 2 ? 1.6 : 1.0) * (1.0 + (($stars - 1) * 0.15));
    return [
        'hp' => (int)round((int)($pet['bonus_hp'] ?? 0) * $mult),
        'atk' => (int)round((int)($pet['bonus_atk'] ?? 0) * $mult),
        'def' => (int)round((int)($pet['bonus_def'] ?? 0) * $mult),
        'agi' => (int)round((int)($pet['bonus_agi'] ?? 0) * $mult),
        'luk' => (int)round((int)($pet['bonus_luk'] ?? 0) * $mult),
    ];
}

function petFormatRow(array $pet): array
{
    return [
        'id' => (int)$pet['id'],
        'char_pet_id' => (int)$pet['id'],
        'pet_id' => (int)$pet['pet_id'],
        'pet_code' => $pet['pet_code'],
        'code' => $pet['pet_code'],
        'name' => $pet['pet_name'],
        'pet_name' => $pet['pet_name'],
        'nickname' => $pet['nickname'] ?? null,
        'display_name' => ($pet['nickname'] ?? null) ?: $pet['pet_name'],
        'level' => (int)$pet['level'],
        'exp' => (int)$pet['exp'],
        'exp_next' => expRequiredForLevel(max(1, (int)$pet['level'])),
        'evolution_stage' => (int)($pet['evolution_stage'] ?? 1),
        'stars' => (int)($pet['stars'] ?? 1),
        'is_deployed' => (int)($pet['is_deployed'] ?? 0),
        'equip_claw' => (int)($pet['equip_claw'] ?? 0),
        'equip_armor' => (int)($pet['equip_armor'] ?? 0),
        'equip_collar' => (int)($pet['equip_collar'] ?? 0),
        'element' => $pet['element'],
        'rarity' => $pet['rarity'],
        'bonus' => petComputeBonus($pet),
        'skill_name' => $pet['skill_name'],
        'skill_desc' => $pet['skill_desc'],
        'icon_color' => $pet['icon_color'],
        'pixel_sprite' => $pet['pixel_sprite'] ?? null,
        'wear_sprite' => $pet['wear_sprite'] ?? null,
        'is_active' => isset($pet['is_active']) ? (int)$pet['is_active'] : 1,
    ];
}

function petConsumeItem(PDO $pdo, int $charId, int $itemId, int $qty): bool
{
    $stmt = $pdo->prepare('SELECT id, quantity FROM character_items WHERE character_id = ? AND item_id = ? AND is_equipped = 0 ORDER BY id ASC LIMIT 1 FOR UPDATE');
    $stmt->execute([$charId, $itemId]);
    $row = $stmt->fetch();
    if (!$row || (int)$row['quantity'] < $qty) {
        return false;
    }
    if ((int)$row['quantity'] <= $qty) {
        $pdo->prepare('DELETE FROM character_items WHERE id = ?')->execute([(int)$row['id']]);
    } else {
        $pdo->prepare('UPDATE character_items SET quantity = quantity - ? WHERE id = ?')->execute([$qty, (int)$row['id']]);
    }
    return true;
}

try {
    ploEnsurePetSchema($pdo);
    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];
    $input = readJsonInput();

    switch ($action) {
        case 'get_pets': {
            // Auto-grant starter chick for brand-new players.
            $count = (int)$pdo->query("SELECT COUNT(*) FROM character_pets WHERE character_id = {$charId}")->fetchColumn();
            if ($count === 0) {
                $petStmt = $pdo->prepare("SELECT id FROM pets WHERE code = 'pet_chick_sun' LIMIT 1");
                $petStmt->execute();
                $petId = (int)$petStmt->fetchColumn();
                if ($petId > 0) {
                    $ins = $pdo->prepare("INSERT INTO character_pets (character_id, pet_id, nickname, level, exp, evolution_stage, stars, is_deployed) VALUES (?, ?, NULL, 1, 0, 1, 1, 1)");
                    $ins->execute([$charId, $petId]);
                    $newId = (int)$pdo->lastInsertId();
                    $pdo->prepare('UPDATE characters SET active_pet_id = ? WHERE id = ?')->execute([$newId, $charId]);
                    $char['active_pet_id'] = $newId;
                }
            }
            $pets = array_map('petFormatRow', petLoadOwned($pdo, $charId));
            $stats = computeCharacterFullStats($pdo, $char);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'pets' => $pets,
                'active_pet_id' => !empty($char['active_pet_id']) ? (int)$char['active_pet_id'] : null,
                'pet_bonus' => $stats['pet_bonus'] ?? null,
                'luk_cap' => PET_LUK_CAP,
            ]);
        }

        case 'deploy_pet': {
            $petCharId = (int)($input['pet_id'] ?? $input['char_pet_id'] ?? $input['character_pet_id'] ?? 0);
            $undeploy = !empty($input['undeploy']);
            $pdo->beginTransaction();
            try {
                if ($undeploy) {
                    $pdo->prepare('UPDATE character_pets SET is_deployed = 0 WHERE character_id = ?')->execute([$charId]);
                    $pdo->prepare('UPDATE characters SET active_pet_id = NULL WHERE id = ?')->execute([$charId]);
                    $pdo->commit();
                    computeCharacterFullStats($pdo, $charId);
                    jsonResponse(['ok' => true, 'success' => true, 'message' => 'พักสัตว์เลี้ยงเรียบร้อย']);
                }
                if ($petCharId <= 0) {
                    throw new Exception('ไม่พบสัตว์เลี้ยงที่เลือก');
                }
                $own = $pdo->prepare('SELECT id FROM character_pets WHERE id = ? AND character_id = ? LIMIT 1 FOR UPDATE');
                $own->execute([$petCharId, $charId]);
                if (!$own->fetch()) {
                    throw new Exception('สัตว์เลี้ยงตัวนี้ไม่ใช่ของคุณ');
                }
                $pdo->prepare('UPDATE character_pets SET is_deployed = 0 WHERE character_id = ?')->execute([$charId]);
                $pdo->prepare('UPDATE character_pets SET is_deployed = 1 WHERE id = ?')->execute([$petCharId]);
                $pdo->prepare('UPDATE characters SET active_pet_id = ? WHERE id = ?')->execute([$petCharId, $charId]);
                $pdo->commit();
                computeCharacterFullStats($pdo, $charId);
                jsonResponse(['ok' => true, 'success' => true, 'message' => 'นำสัตว์เลี้ยงออกรบเรียบร้อย', 'active_pet_id' => $petCharId]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'feed_pet': {
            $petCharId = (int)($input['pet_id'] ?? $input['char_pet_id'] ?? $input['character_pet_id'] ?? 0);
            $foodCode = (string)($input['food_code'] ?? $input['item_code'] ?? '');
            $itemIdIn = (int)($input['item_id'] ?? 0);
            $qty = max(1, min(99, (int)($input['quantity'] ?? $input['qty'] ?? 1)));
            if (!isset($PET_FOOD_EXP[$foodCode])) {
                if ($itemIdIn > 0) {
                    $s = $pdo->prepare('SELECT code FROM items WHERE id = ? LIMIT 1');
                    $s->execute([$itemIdIn]);
                    $foodCode = (string)$s->fetchColumn();
                }
            }
            if ($petCharId <= 0 || !isset($PET_FOOD_EXP[$foodCode])) {
                throw new Exception('ข้อมูลสัตว์เลี้ยงหรืออาหารไม่ถูกต้อง');
            }
            $expGain = $PET_FOOD_EXP[$foodCode] * $qty;

            $pdo->beginTransaction();
            try {
                $pStmt = $pdo->prepare('SELECT * FROM character_pets WHERE id = ? AND character_id = ? LIMIT 1 FOR UPDATE');
                $pStmt->execute([$petCharId, $charId]);
                $pet = $pStmt->fetch();
                if (!$pet) throw new Exception('ไม่พบสัตว์เลี้ยงตัวนี้');

                $iStmt = $pdo->prepare('SELECT id FROM items WHERE code = ? LIMIT 1');
                $iStmt->execute([$foodCode]);
                $foodItemId = (int)$iStmt->fetchColumn();
                if ($foodItemId <= 0 || !petConsumeItem($pdo, $charId, $foodItemId, $qty)) {
                    throw new Exception('ไม่มีอาหารสัตว์เลี้ยงเพียงพอในกระเป๋า');
                }

                $level = (int)$pet['level'];
                $exp = (int)$pet['exp'] + $expGain;
                while ($level < PET_MAX_LEVEL) {
                    $need = expRequiredForLevel($level);
                    if ($exp < $need) break;
                    $exp -= $need;
                    $level++;
                }
                if ($level >= PET_MAX_LEVEL) { $level = PET_MAX_LEVEL; $exp = 0; }
                $pdo->prepare('UPDATE character_pets SET level = ?, exp = ? WHERE id = ?')->execute([$level, $exp, $petCharId]);
                $pdo->commit();
                ploTrackQuestProgress($pdo, $charId, 'FEED_PET', $qty);
                computeCharacterFullStats($pdo, $charId);
                jsonResponse([
                    'ok' => true, 'success' => true,
                    'message' => "ให้อาหารสำเร็จ +{$expGain} EXP",
                    'pet_id' => $petCharId, 'level' => $level, 'exp' => $exp,
                    'exp_next' => expRequiredForLevel($level), 'exp_gained' => $expGain,
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'evolve_pet': {
            $petCharId = (int)($input['pet_id'] ?? $input['char_pet_id'] ?? $input['character_pet_id'] ?? 0);
            if ($petCharId <= 0) throw new Exception('ไม่พบสัตว์เลี้ยงที่เลือก');
            $pdo->beginTransaction();
            try {
                $pStmt = $pdo->prepare('SELECT * FROM character_pets WHERE id = ? AND character_id = ? LIMIT 1 FOR UPDATE');
                $pStmt->execute([$petCharId, $charId]);
                $pet = $pStmt->fetch();
                if (!$pet) throw new Exception('ไม่พบสัตว์เลี้ยงตัวนี้');
                if ((int)($pet['evolution_stage'] ?? 1) >= 2) throw new Exception('สัตว์เลี้ยงวิวัฒนาการถึงขั้นสูงสุดแล้ว');
                if ((int)$pet['level'] < PET_EVOLVE_LEVEL) throw new Exception('ต้องเลเวล ' . PET_EVOLVE_LEVEL . ' ขึ้นไปจึงจะวิวัฒนาการได้');

                $stoneStmt = $pdo->prepare("SELECT id FROM items WHERE code = 'pet_evo_stone' LIMIT 1");
                $stoneStmt->execute();
                $stoneId = (int)$stoneStmt->fetchColumn();
                if ($stoneId <= 0 || !petConsumeItem($pdo, $charId, $stoneId, 1)) {
                    throw new Exception('ไม่มีหินวิวัฒนาการสัตว์เลี้ยงในกระเป๋า');
                }
                $newStars = min(5, max(1, (int)($pet['stars'] ?? 1)) + 1);
                $pdo->prepare('UPDATE character_pets SET evolution_stage = 2, stars = ? WHERE id = ?')->execute([$newStars, $petCharId]);
                $pdo->commit();
                computeCharacterFullStats($pdo, $charId);
                jsonResponse([
                    'ok' => true, 'success' => true,
                    'message' => 'วิวัฒนาการสำเร็จ! สัตว์เลี้ยงกลายเป็นร่าง 2',
                    'pet_id' => $petCharId, 'evolution_stage' => 2, 'stars' => $newStars,
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'equip_pet_gear': {
            $petCharId = (int)($input['pet_id'] ?? $input['char_pet_id'] ?? $input['character_pet_id'] ?? 0);
            $slot = strtolower(trim((string)($input['slot'] ?? '')));
            $itemIdIn = (int)($input['item_id'] ?? 0);
            $unequip = !empty($input['unequip']);
            if ($petCharId <= 0 || !isset($PET_GEAR_SLOTS[$slot])) {
                throw new Exception('ข้อมูลอุปกรณ์สัตว์เลี้ยงไม่ถูกต้อง');
            }
            $code = $PET_GEAR_SLOTS[$slot];
            $pdo->beginTransaction();
            try {
                $pStmt = $pdo->prepare('SELECT * FROM character_pets WHERE id = ? AND character_id = ? LIMIT 1 FOR UPDATE');
                $pStmt->execute([$petCharId, $charId]);
                $pet = $pStmt->fetch();
                if (!$pet) throw new Exception('ไม่พบสัตว์เลี้ยงตัวนี้');

                $col = 'equip_' . $slot;
                $current = (int)($pet[$col] ?? 0);
                if ($current > 0) {
                    $ex = $pdo->prepare('SELECT id FROM character_items WHERE character_id = ? AND item_id = ? AND is_equipped = 0 LIMIT 1');
                    $ex->execute([$charId, $current]);
                    $exId = (int)$ex->fetchColumn();
                    if ($exId > 0) {
                        $pdo->prepare('UPDATE character_items SET quantity = quantity + 1 WHERE id = ?')->execute([$exId]);
                    } else {
                        $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, 1, 0)')->execute([$charId, $current]);
                    }
                    $current = 0;
                    $pdo->prepare("UPDATE character_pets SET {$col} = 0 WHERE id = ?")->execute([$petCharId]);
                }
                if (!$unequip) {
                    $iStmt = $pdo->prepare('SELECT id FROM items WHERE code = ? LIMIT 1');
                    $iStmt->execute([$code]);
                    $gearId = (int)$iStmt->fetchColumn();
                    if ($itemIdIn > 0 && $itemIdIn !== $gearId) {
                        throw new Exception('อุปกรณ์ชิ้นนี้ไม่ตรงช่องที่เลือก');
                    }
                    if ($gearId <= 0 || !petConsumeItem($pdo, $charId, $gearId, 1)) {
                        throw new Exception('ไม่มีอุปกรณ์สัตว์เลี้ยงชิ้นนี้ในกระเป๋า');
                    }
                    $pdo->prepare("UPDATE character_pets SET {$col} = ? WHERE id = ?")->execute([$gearId, $petCharId]);
                    $current = $gearId;
                }
                $pdo->commit();
                computeCharacterFullStats($pdo, $charId);
                jsonResponse([
                    'ok' => true, 'success' => true,
                    'message' => $unequip ? 'ถอดอุปกรณ์สัตว์เลี้ยงเรียบร้อย' : 'สวมอุปกรณ์สัตว์เลี้ยงเรียบร้อย',
                    'pet_id' => $petCharId, 'slot' => $slot, 'equip_' . $slot => $current,
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'rename_pet': {
            $petCharId = (int)($input['pet_id'] ?? $input['char_pet_id'] ?? $input['character_pet_id'] ?? 0);
            $nickname = trim((string)($input['nickname'] ?? ''));
            if ($petCharId <= 0 || $nickname === '') throw new Exception('กรุณาใส่ชื่อเล่นสัตว์เลี้ยง');
            if (mb_strlen($nickname) > 40) $nickname = mb_substr($nickname, 0, 40);
            $own = $pdo->prepare('SELECT id FROM character_pets WHERE id = ? AND character_id = ? LIMIT 1');
            $own->execute([$petCharId, $charId]);
            if (!$own->fetch()) throw new Exception('สัตว์เลี้ยงตัวนี้ไม่ใช่ของคุณ');
            $pdo->prepare('UPDATE character_pets SET nickname = ? WHERE id = ?')->execute([$nickname, $petCharId]);
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'เปลี่ยนชื่อสัตว์เลี้ยงเรียบร้อย', 'nickname' => $nickname]);
        }

        default:
            jsonResponse(['success' => false, 'error' => "ไม่รองรับคำสั่งสัตว์เลี้ยง: {$action}"], 400);
    }
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 400);
}
