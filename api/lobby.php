<?php
declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$action = strtolower(trim(getRequestAction()));
if ($action === '') {
    $action = 'chat_list';
}

try {
    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];

    switch ($action) {
        case 'chat_list': {
            $stmt = $pdo->query("
                SELECT id, channel, character_id, sender_name, message, created_at
                FROM chat_messages
                WHERE channel = 'world'
                ORDER BY id DESC
                LIMIT 40
            ");
            $rows = array_reverse($stmt->fetchAll());
            if (empty($rows)) {
                $rows = [[
                    'id' => 0,
                    'sender_name' => 'ระบบ',
                    'message' => 'ยินดีต้อนรับสู่ Pixel Legends Online! คลิกที่อาคารต่างๆ เพื่อเริ่มผจญภัยได้เลย',
                    'is_system' => true,
                ]];
            } else {
                foreach ($rows as &$r) {
                    $r['is_system'] = ((int)$r['character_id'] === 0);
                }
                unset($r);
            }
            jsonResponse([
                'ok' => true,
                'success' => true,
                'messages' => $rows,
            ]);
        }

        case 'chat_send': {
            $input = readJsonInput();
            $msg = trim((string)($input['message'] ?? ''));
            if ($msg === '') {
                jsonResponse(['success' => false, 'error' => 'กรุณากรอกข้อความ'], 400);
            }
            $msg = mb_substr($msg, 0, 220, 'UTF-8');
            $stmt = $pdo->prepare("INSERT INTO chat_messages (channel, character_id, sender_name, message) VALUES ('world', ?, ?, ?)");
            $stmt->execute([$charId, (string)$char['name'], $msg]);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'message' => 'ส่งข้อความสำเร็จ',
            ]);
        }

        case 'ranking': {
            $stmt = $pdo->query("
                SELECT c.*, g.name AS guild_name
                FROM characters c
                LEFT JOIN guilds g ON g.id = c.guild_id
                ORDER BY c.power_rating DESC, c.level DESC, c.id ASC
                LIMIT 500
            ");
            $rawRows = $stmt->fetchAll();
            $rows = [];
            foreach ($rawRows as $idx => $r) {
                $item = [
                    'id' => (int)$r['id'],
                    'name' => (string)$r['name'],
                    'level' => (int)$r['level'],
                    'class_type' => (string)$r['class_type'],
                    'gender' => (string)($r['gender'] ?? 'male'),
                    'skin_color' => (string)($r['skin_color'] ?? '#f1c27d'),
                    'hair_style' => (int)($r['hair_style'] ?? 1),
                    'hair_color' => (string)($r['hair_color'] ?? '#3b2f2f'),
                    'fashion_body' => (string)($r['fashion_body'] ?? 'body_villager'),
                    'fashion_head' => (string)($r['fashion_head'] ?? 'head_hero'),
                    'fashion_weapon' => (string)($r['fashion_weapon'] ?? 'cannon'),
                    'combat_power' => (int)$r['power_rating'],
                    'power' => (int)$r['power_rating'],
                    'wins' => (int)$r['wins'],
                    'losses' => (int)$r['losses'],
                    'guild_name' => $r['guild_name'],
                ];
                // Attach #1 Champion equipped gear so Podium renders accurate weapon & aura
                if ($idx === 0) {
                    $champBundle = ploBuildCharacterBundle($pdo, $r);
                    $item['equipped'] = $champBundle['equipped'] ?? [];
                    $item['active_pet'] = $champBundle['character']['active_pet'] ?? null;
                    $item['combat_power'] = (int)($champBundle['character']['combat_power'] ?? $item['combat_power']);
                    $item['power'] = $item['combat_power'];
                }
                $rows[] = $item;
            }
            jsonResponse([
                'ok' => true,
                'success' => true,
                'total' => count($rows),
                'ranking' => $rows,
            ]);
        }

        case 'player_profile': {
            $targetCharId = (int)($_GET['char_id'] ?? $_POST['char_id'] ?? 0);
            $targetName = trim((string)($_GET['name'] ?? $_POST['name'] ?? ''));
            if ($targetCharId > 0) {
                $tStmt = $pdo->prepare("SELECT * FROM characters WHERE id = ? LIMIT 1");
                $tStmt->execute([$targetCharId]);
            } elseif ($targetName !== '') {
                $tStmt = $pdo->prepare("SELECT * FROM characters WHERE name = ? LIMIT 1");
                $tStmt->execute([$targetName]);
            } else {
                jsonResponse(['success' => false, 'error' => 'กรุณาระบุผู้เล่นที่ต้องการดูข้อมูล'], 400);
            }
            $targetChar = $tStmt->fetch();
            if (!$targetChar) {
                jsonResponse(['success' => false, 'error' => 'ไม่พบข้อมูลตัวละครนี้'], 404);
            }

            $bundle = ploBuildCharacterBundle($pdo, $targetChar);
            $fc = $bundle['character'];
            $fs = $bundle['stats'];
            jsonResponse([
                'ok' => true,
                'success' => true,
                'profile' => [
                    'character' => [
                        'id' => (int)$fc['id'],
                        'name' => (string)$fc['name'],
                        'level' => (int)$fc['level'],
                        'class_type' => (string)$fc['class_type'],
                        'gender' => (string)($fc['gender'] ?? 'male'),
                        'skin_color' => (string)($fc['skin_color'] ?? '#f1c27d'),
                        'hair_style' => (int)($fc['hair_style'] ?? 1),
                        'hair_color' => (string)($fc['hair_color'] ?? '#3b2f2f'),
                        'fashion_body' => (string)($fc['fashion_body'] ?? 'body_villager'),
                        'fashion_head' => (string)($fc['fashion_head'] ?? 'head_hero'),
                        'fashion_weapon' => (string)($fc['fashion_weapon'] ?? 'cannon'),
                        'active_pet' => $fc['active_pet'] ?? null,
                        'wins' => (int)($fc['wins'] ?? 0),
                        'losses' => (int)($fc['losses'] ?? 0),
                        'guild_name' => $fc['guild_name'] ?? null,
                        'combat_power' => (int)($fc['combat_power'] ?? 0),
                    ],
                    'stats' => [
                        'hp' => (int)($fs['hp'] ?? $fs['total_hp'] ?? 0),
                        'atk' => (int)($fs['atk'] ?? $fs['total_atk'] ?? 0),
                        'def' => (int)($fs['def'] ?? $fs['total_def'] ?? 0),
                        'agi' => (int)($fs['agi'] ?? $fs['total_agi'] ?? 0),
                        'luk' => (int)($fs['luk'] ?? $fs['total_luk'] ?? 0),
                        'crit' => (float)($fs['crit'] ?? $fs['crit_rate'] ?? 5),
                        'combat_power' => (int)($fs['combat_power'] ?? $fs['power_rating'] ?? 0),
                    ],
                    'equipped' => $bundle['equipped'] ?? [],
                ],
            ]);
        }

        case 'shop_list': {
            $stmt = $pdo->query("SELECT * FROM items WHERE is_shop = 1 ORDER BY min_level ASC, id ASC");
            $items = [];
            foreach ($stmt->fetchAll() as $row) {
                $items[] = ploFormatItemRow($row);
            }
            jsonResponse(['ok' => true, 'success' => true, 'items' => $items]);
        }

        case 'buy_item': {
            $input = readJsonInput();
            $itemId = (int)($input['item_id'] ?? 0);
            $qty = max(1, min(99, (int)($input['quantity'] ?? 1)));
            $iStmt = $pdo->prepare('SELECT * FROM items WHERE id = ? AND is_shop = 1 LIMIT 1');
            $iStmt->execute([$itemId]);
            $item = $iStmt->fetch();
            if (!$item) {
                jsonResponse(['success' => false, 'error' => 'ไม่พบสินค้านี้'], 404);
            }
            $useGems = ((int)$item['buy_gems'] > 0 && (int)$item['buy_gold'] <= 0);
            $goldCost = $useGems ? 0 : ((int)$item['buy_gold'] * $qty);
            $gemCost = $useGems ? ((int)$item['buy_gems'] * $qty) : 0;

            $pdo->beginTransaction();
            try {
                $cStmt = $pdo->prepare('SELECT gold, gems FROM characters WHERE id = ? FOR UPDATE');
                $cStmt->execute([$charId]);
                $bal = $cStmt->fetch();
                if ($goldCost > 0 && (int)$bal['gold'] < $goldCost) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'เหรียญทองไม่เพียงพอ'], 400);
                }
                if ($gemCost > 0 && (int)$bal['gems'] < $gemCost) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'เพชรไม่เพียงพอ'], 400);
                }
                $pdo->prepare('UPDATE characters SET gold = gold - ?, gems = gems - ? WHERE id = ?')
                    ->execute([$goldCost, $gemCost, $charId]);
                $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, ?, 0)')
                    ->execute([$charId, $itemId, $qty]);
                if ($goldCost > 0) {
                    ploTrackQuestProgress($pdo, $charId, 'SPEND_GOLD', $goldCost);
                }
                $pdo->commit();
                jsonResponse(['ok' => true, 'success' => true, 'message' => "ซื้อ {$item['name']} สำเร็จ!"]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'feed_pet': {
            ploEnsurePetSchema($pdo);
            ploTrackQuestProgress($pdo, $charId, 'FEED_PET', 1);
            $activePetId = (int)($char['active_pet_id'] ?? 0);
            if ($activePetId > 0) {
                $cpStmt = $pdo->prepare('SELECT cp.*, p.name FROM character_pets cp JOIN pets p ON p.id = cp.pet_id WHERE cp.id = ? AND cp.character_id = ? LIMIT 1');
                $cpStmt->execute([$activePetId, $charId]);
                $cp = $cpStmt->fetch();
                if ($cp) {
                    $lvl = max(1, (int)$cp['level']);
                    $exp = max(0, (int)$cp['exp']) + 35;
                    $leveled = false;
                    while ($lvl < 99 && $exp >= max(100, $lvl * 100)) {
                        $exp -= max(100, $lvl * 100);
                        $lvl++;
                        $leveled = true;
                    }
                    $pdo->prepare('UPDATE character_pets SET level = ?, exp = ? WHERE id = ?')->execute([$lvl, $exp, $activePetId]);
                    applyCharacterExpGain($pdo, $char, 15);
                    computeCharacterFullStats($pdo, $charId);
                    $msg = "ให้อาหาร {$cp['name']} สำเร็จ (+35 Pet EXP" . ($leveled ? " • เลเวลอัปเป็น Lv.{$lvl}!" : ')');
                    jsonResponse(['ok' => true, 'success' => true, 'pet_level' => $lvl, 'pet_exp' => $exp, 'message' => $msg]);
                }
            }
            $expRes = applyCharacterExpGain($pdo, $char, 15);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'level' => $expRes['level'],
                'exp' => $expRes['exp'],
                'message' => 'ให้อาหารสัตว์เลี้ยงเรียบร้อย (+15 EXP' . ($expRes['leveled_up'] ? " • เลเวลอัปเป็น Lv.{$expRes['level']}!" : ', นับความคืบหน้าภารกิจแล้ว') . ')',
            ]);
        }

        case 'create_guild': {
            $input = readJsonInput();
            $name = trim((string)($input['name'] ?? ''));
            if (mb_strlen($name, 'UTF-8') < 2 || mb_strlen($name, 'UTF-8') > 30) {
                jsonResponse(['success' => false, 'error' => 'ชื่อกิลด์ต้องยาว 2-30 ตัวอักษร'], 400);
            }
            if (!empty($char['guild_id'])) {
                jsonResponse(['success' => false, 'error' => 'คุณสังกัดกิลด์อยู่แล้ว'], 400);
            }

            $pdo->beginTransaction();
            try {
                $cStmt = $pdo->prepare('SELECT gold FROM characters WHERE id = ? FOR UPDATE');
                $cStmt->execute([$charId]);
                $gold = (int)$cStmt->fetchColumn();
                if ($gold < 2000) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ต้องใช้ 2,000 เหรียญทองในการก่อตั้งกิลด์'], 400);
                }

                $dup = $pdo->prepare('SELECT id FROM guilds WHERE name = ? LIMIT 1');
                $dup->execute([$name]);
                if ($dup->fetch()) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ชื่อกิลด์นี้ถูกใช้แล้ว'], 409);
                }

                $tag = strtoupper(substr(preg_replace('/[^a-zA-Z0-9]/', '', $name) ?: 'G' . random_int(10, 99), 0, 5));
                $tagCheck = $pdo->prepare('SELECT id FROM guilds WHERE tag = ? LIMIT 1');
                $tagCheck->execute([$tag]);
                if ($tagCheck->fetch()) {
                    $tag = substr($tag, 0, 3) . random_int(10, 99);
                }

                $pdo->prepare('INSERT INTO guilds (name, tag, leader_char_id, level, exp, funds_gold) VALUES (?, ?, ?, 1, 0, 0)')
                    ->execute([$name, $tag, $charId]);
                $guildId = (int)$pdo->lastInsertId();
                $pdo->prepare("INSERT INTO guild_members (guild_id, character_id, role) VALUES (?, ?, 'leader')")
                    ->execute([$guildId, $charId]);
                $pdo->prepare('UPDATE characters SET gold = gold - 2000, guild_id = ? WHERE id = ?')
                    ->execute([$guildId, $charId]);
                $pdo->commit();

                jsonResponse([
                    'ok' => true,
                    'success' => true,
                    'message' => "ก่อตั้งกิลด์ {$name} [{$tag}] สำเร็จ!",
                    'guild_id' => $guildId,
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'spa_recover': {
            $maxEnergy = max(100, (int)($char['max_energy'] ?? 100));
            $curEnergy = (int)($char['energy'] ?? 100);
            $newEnergy = min($maxEnergy, $curEnergy + 20);
            $pdo->prepare('UPDATE characters SET energy = ? WHERE id = ?')
                ->execute([$newEnergy, $charId]);
            $expRes = applyCharacterExpGain($pdo, $char, 15);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'energy' => $newEnergy,
                'level' => $expRes['level'],
                'exp' => $expRes['exp'],
                'message' => "แช่น้ำพุร้อนเรียบร้อย! พลังงานฟื้นฟูเป็น {$newEnergy}/{$maxEnergy} และได้รับ +15 EXP" . ($expRes['leveled_up'] ? " (เลเวลอัปเป็น Lv.{$expRes['level']}!)" : ''),
            ]);
        }

        case 'propose': {
            $input = readJsonInput();
            $targetName = trim((string)($input['target_name'] ?? ''));
            if ($targetName === '') {
                jsonResponse(['success' => false, 'error' => 'กรุณาระบุชื่อตัวละครที่ต้องการขอแต่งงาน'], 400);
            }
            if (mb_strtolower($targetName, 'UTF-8') === mb_strtolower((string)$char['name'], 'UTF-8')) {
                jsonResponse(['success' => false, 'error' => 'ไม่สามารถแต่งงานกับตัวเองได้'], 400);
            }
            $tStmt = $pdo->prepare('SELECT id, name, spouse_name FROM characters WHERE name = ? LIMIT 1');
            $tStmt->execute([$targetName]);
            $target = $tStmt->fetch();
            if (!$target) {
                jsonResponse(['success' => false, 'error' => "ไม่พบตัวละครชื่อ {$targetName} ในอาณาจักร"], 404);
            }
            if (!empty($target['spouse_name'])) {
                jsonResponse(['success' => false, 'error' => "{$target['name']} มีคู่สมรสอยู่แล้ว"], 409);
            }
            $pdo->prepare('UPDATE characters SET spouse_name = ? WHERE id = ?')->execute([$target['name'], $charId]);
            $pdo->prepare('UPDATE characters SET spouse_name = ? WHERE id = ?')->execute([$char['name'], (int)$target['id']]);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'message' => "ยินดีด้วย! คุณและ {$target['name']} ได้เข้าพิธีแต่งงานศักดิ์สิทธิ์เรียบร้อยแล้ว",
            ]);
        }

        case 'pet_list': {
            ploEnsurePetSchema($pdo);
            $shopStmt = $pdo->prepare('SELECT * FROM pets WHERE is_active = 1 OR id IN (SELECT pet_id FROM character_pets WHERE character_id = ?) ORDER BY id ASC');
            $shopStmt->execute([$charId]);
            $allPets = $shopStmt->fetchAll();

            $ownedStmt = $pdo->prepare('
                SELECT cp.*, p.code, p.name, p.element, p.rarity,
                       p.bonus_hp, p.bonus_atk, p.bonus_def, p.bonus_agi, p.bonus_luk,
                       p.skill_name, p.skill_desc, p.icon_color, p.pixel_sprite, p.wear_sprite, p.is_active
                FROM character_pets cp
                JOIN pets p ON p.id = cp.pet_id
                WHERE cp.character_id = ?
                ORDER BY cp.level DESC, cp.id ASC
            ');
            $ownedStmt->execute([$charId]);
            $owned = $ownedStmt->fetchAll();
            foreach ($owned as &$ow) {
                $ow['exp_next'] = expRequiredForLevel(max(1, (int)$ow['level']));
            }
            unset($ow);

            jsonResponse([
                'ok' => true,
                'success' => true,
                'pets' => $allPets,
                'owned' => $owned,
                'active_pet_id' => $char['active_pet_id'] ? (int)$char['active_pet_id'] : null,
                'gold' => (int)($char['gold'] ?? 0),
                'gems' => (int)($char['gems'] ?? 0),
            ]);
        }

        case 'buy_pet': {
            ploEnsurePetSchema($pdo);
            $input = readJsonInput();
            $petId = (int)($input['pet_id'] ?? 0);
            if ($petId <= 0) {
                jsonResponse(['success' => false, 'error' => 'ไม่พบรหัสสัตว์เลี้ยงที่ต้องการซื้อ'], 400);
            }

            $pdo->beginTransaction();
            try {
                $pStmt = $pdo->prepare('SELECT * FROM pets WHERE id = ? AND is_active = 1 LIMIT 1');
                $pStmt->execute([$petId]);
                $pet = $pStmt->fetch();
                if (!$pet) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ไม่พบสัตว์เลี้ยงนี้ในร้านค้า'], 404);
                }

                $costGold = max(0, (int)$pet['buy_gold']);
                $costGems = max(0, (int)$pet['buy_gems']);
                if ($costGold <= 0 && $costGems <= 0) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'สัตว์เลี้ยงนี้ไม่มีวางขายในร้าน (ต้องหาจากกิจกรรมหรือดันเจี้ยน)'], 400);
                }

                $ownCheck = $pdo->prepare('SELECT id FROM character_pets WHERE character_id = ? AND pet_id = ? LIMIT 1');
                $ownCheck->execute([$charId, $petId]);
                if ($ownCheck->fetch()) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'คุณมีสัตว์เลี้ยงตัวนี้อยู่แล้ว!'], 400);
                }

                $cLock = $pdo->prepare('SELECT id, gold, gems, active_pet_id FROM characters WHERE id = ? LIMIT 1 FOR UPDATE');
                $cLock->execute([$charId]);
                $cRow = $cLock->fetch();
                if ((int)$cRow['gold'] < $costGold) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => "เหรียญทองไม่เพียงพอ (ต้องการ {$costGold} Gold)"], 400);
                }
                if ((int)$cRow['gems'] < $costGems) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => "เพชรไม่เพียงพอ (ต้องการ {$costGems} Diamond)"], 400);
                }

                $pdo->prepare('UPDATE characters SET gold = gold - ?, gems = gems - ? WHERE id = ?')->execute([$costGold, $costGems, $charId]);
                $shouldDeploy = empty($cRow['active_pet_id']) ? 1 : 0;
                $pdo->prepare('INSERT INTO character_pets (character_id, pet_id, nickname, level, exp, evolution_stage, stars, is_deployed) VALUES (?, ?, NULL, 1, 0, 1, 1, ?)')
                    ->execute([$charId, $petId, $shouldDeploy]);
                $newCharPetId = (int)$pdo->lastInsertId();

                if ($shouldDeploy === 1) {
                    $pdo->prepare('UPDATE characters SET active_pet_id = ? WHERE id = ?')->execute([$newCharPetId, $charId]);
                }

                computeCharacterFullStats($pdo, $charId);
                $pdo->commit();
                if ($costGold > 0) ploTrackQuestProgress($pdo, $charId, 'SPEND_GOLD', $costGold);

                jsonResponse([
                    'ok' => true,
                    'success' => true,
                    'character_pet_id' => $newCharPetId,
                    'message' => "รับเลี้ยง {$pet['name']} เข้าร่วมทีมสำเร็จ!",
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'equip_pet': {
            ploEnsurePetSchema($pdo);
            $input = readJsonInput();
            $charPetId = (int)($input['character_pet_id'] ?? 0);
            if ($charPetId <= 0) {
                $pdo->prepare('UPDATE character_pets SET is_deployed = 0 WHERE character_id = ?')->execute([$charId]);
                $pdo->prepare('UPDATE characters SET active_pet_id = NULL WHERE id = ?')->execute([$charId]);
                computeCharacterFullStats($pdo, $charId);
                jsonResponse(['ok' => true, 'success' => true, 'message' => 'เก็บสัตว์เลี้ยงคู่ใจชั่วคราวแล้ว']);
            }

            $check = $pdo->prepare('SELECT cp.id, p.name FROM character_pets cp JOIN pets p ON p.id = cp.pet_id WHERE cp.id = ? AND cp.character_id = ? LIMIT 1');
            $check->execute([$charPetId, $charId]);
            $ownedPet = $check->fetch();
            if (!$ownedPet) {
                jsonResponse(['success' => false, 'error' => 'ไม่พบสัตว์เลี้ยงนี้ในครอบครองของคุณ'], 404);
            }

            $pdo->prepare('UPDATE character_pets SET is_deployed = 0 WHERE character_id = ?')->execute([$charId]);
            $pdo->prepare('UPDATE character_pets SET is_deployed = 1 WHERE id = ?')->execute([$charPetId]);
            $pdo->prepare('UPDATE characters SET active_pet_id = ? WHERE id = ?')->execute([$charPetId, $charId]);
            computeCharacterFullStats($pdo, $charId);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'active_pet_id' => $charPetId,
                'message' => "พา {$ownedPet['name']} ออกรบพร้อมกันแล้ว!",
            ]);
        }

        default:
            jsonResponse(['success' => false, 'error' => "ไม่รองรับคำสั่ง Lobby: {$action}"], 400);
    }
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 400);
}
