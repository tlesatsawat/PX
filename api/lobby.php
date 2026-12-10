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
                SELECT c.id, c.name, c.level, c.class_type, c.power_rating, c.wins, c.losses, g.name AS guild_name
                FROM characters c
                LEFT JOIN guilds g ON g.id = c.guild_id
                ORDER BY c.power_rating DESC, c.level DESC, c.id ASC
                LIMIT 25
            ");
            $rows = [];
            foreach ($stmt->fetchAll() as $r) {
                $rows[] = [
                    'id' => (int)$r['id'],
                    'name' => (string)$r['name'],
                    'level' => (int)$r['level'],
                    'class_type' => (string)$r['class_type'],
                    'combat_power' => (int)$r['power_rating'],
                    'power' => (int)$r['power_rating'],
                    'wins' => (int)$r['wins'],
                    'losses' => (int)$r['losses'],
                    'guild_name' => $r['guild_name'],
                ];
            }
            jsonResponse([
                'ok' => true,
                'success' => true,
                'ranking' => $rows,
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
                $pdo->commit();
                jsonResponse(['ok' => true, 'success' => true, 'message' => "ซื้อ {$item['name']} สำเร็จ!"]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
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
            $pdo->prepare('UPDATE characters SET energy = ?, exp = exp + 15 WHERE id = ?')
                ->execute([$newEnergy, $charId]);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'energy' => $newEnergy,
                'message' => "แช่น้ำพุร้อนเรียบร้อย! พลังงานฟื้นฟูเป็น {$newEnergy}/{$maxEnergy} และได้รับ +15 EXP",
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
            $allPets = $pdo->query('SELECT * FROM pets ORDER BY id ASC')->fetchAll();
            $ownedStmt = $pdo->prepare('SELECT cp.*, p.name, p.element, p.rarity, p.bonus_hp, p.bonus_atk, p.bonus_def, p.bonus_agi, p.bonus_luk, p.skill_name, p.skill_desc, p.icon_color FROM character_pets cp JOIN pets p ON p.id = cp.pet_id WHERE cp.character_id = ?');
            $ownedStmt->execute([$charId]);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'pets' => $allPets,
                'owned' => $ownedStmt->fetchAll(),
                'active_pet_id' => $char['active_pet_id'] ? (int)$char['active_pet_id'] : null,
            ]);
        }

        default:
            jsonResponse(['success' => false, 'error' => "ไม่รองรับคำสั่ง Lobby: {$action}"], 400);
    }
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 400);
}
