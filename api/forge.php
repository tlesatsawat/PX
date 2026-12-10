<?php
declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$input = readJsonInput();
$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? ($input['action'] ?? 'status'))));

function forgeLoadRates(PDO $pdo): array
{
    $rows = $pdo->query('SELECT level, success_rate, gold_cost, stone_cost, stat_multiplier, downgrade_on_fail FROM enhance_rates ORDER BY level ASC')->fetchAll();
    $out = [];
    foreach ($rows as $r) {
        $out[] = [
            'level' => (int)$r['level'],
            'success_rate' => (float)$r['success_rate'],
            'coin_cost' => (int)$r['gold_cost'],
            'gold_cost' => (int)$r['gold_cost'],
            'stone_qty' => (int)$r['stone_cost'],
            'stat_multiplier' => (float)$r['stat_multiplier'],
            'downgrade_on_fail' => (int)$r['downgrade_on_fail'],
        ];
    }
    return $out;
}

function forgeConsumeCode(PDO $tx, int $charId, array $codes, int $qtyNeeded): bool
{
    if ($qtyNeeded <= 0) return true;
    $ph = implode(',', array_fill(0, count($codes), '?'));
    $stmt = $tx->prepare("
        SELECT ci.id, ci.quantity
        FROM character_items ci
        JOIN items i ON i.id = ci.item_id
        WHERE ci.character_id = ? AND ci.is_equipped = 0 AND i.code IN ({$ph})
        ORDER BY ci.id ASC FOR UPDATE
    ");
    $stmt->execute(array_merge([$charId], $codes));
    $rows = $stmt->fetchAll();
    $total = 0;
    foreach ($rows as $r) $total += (int)$r['quantity'];
    if ($total < $qtyNeeded) {
        return false;
    }

    $rem = $qtyNeeded;
    foreach ($rows as $r) {
        if ($rem <= 0) break;
        $q = (int)$r['quantity'];
        if ($q <= $rem) {
            $tx->prepare('DELETE FROM character_items WHERE id = ?')->execute([(int)$r['id']]);
            $rem -= $q;
        } else {
            $tx->prepare('UPDATE character_items SET quantity = quantity - ? WHERE id = ?')->execute([$rem, (int)$r['id']]);
            $rem = 0;
        }
    }
    return true;
}

try {
    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];

    switch ($action) {
        case 'status': {
            jsonResponse([
                'ok' => true,
                'success' => true,
                'rates' => forgeLoadRates($pdo),
            ]);
        }

        case 'enhance': {
            $invId = (int)($input['inventory_id'] ?? 0);
            $useLucky = !empty($input['use_lucky']);
            $useProtect = !empty($input['use_protect']);
            if ($invId <= 0) {
                jsonResponse(['success' => false, 'error' => 'กรุณาเลือกอุปกรณ์ที่ต้องการตีบวก'], 400);
            }

            $pdo->beginTransaction();
            try {
                $cStmt = $pdo->prepare('SELECT * FROM characters WHERE id = ? FOR UPDATE');
                $cStmt->execute([$charId]);
                $lockedChar = $cStmt->fetch();

                $iStmt = $pdo->prepare('SELECT ci.*, i.name FROM character_items ci JOIN items i ON i.id = ci.item_id WHERE ci.id = ? AND ci.character_id = ? LIMIT 1 FOR UPDATE');
                $iStmt->execute([$invId, $charId]);
                $item = $iStmt->fetch();
                if (!$item) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ไม่พบอุปกรณ์นี้'], 404);
                }

                $curLvl = (int)$item['enhance_level'];
                if ($curLvl >= 15) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'อุปกรณ์ถึงระดับสูงสุด +15 แล้ว'], 400);
                }

                $nextLvl = $curLvl + 1;
                $rStmt = $pdo->prepare('SELECT * FROM enhance_rates WHERE level = ? LIMIT 1');
                $rStmt->execute([$nextLvl]);
                $rateRow = $rStmt->fetch();
                $costGold = (int)($rateRow['gold_cost'] ?? ($nextLvl * 150));
                $stoneCost = (int)($rateRow['stone_cost'] ?? 1);
                $baseRate = (float)($rateRow['success_rate'] ?? 50.0);
                $downgradeOnFail = (int)($rateRow['downgrade_on_fail'] ?? 0) === 1;

                if ((int)$lockedChar['gold'] < $costGold) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => "เหรียญทองไม่เพียงพอ (ต้องการ {$costGold})"], 400);
                }
                if (!forgeConsumeCode($pdo, $charId, ['stone_enhance_basic'], $stoneCost)) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => "หินตีบวกไม่เพียงพอ (ต้องการ {$stoneCost} ก้อน)"], 400);
                }

                $bonusRate = 0.0;
                if ($useLucky && forgeConsumeCode($pdo, $charId, ['cons_lucky_charm'], 1)) {
                    $bonusRate = 15.0;
                }
                $protected = false;
                if ($useProtect && forgeConsumeCode($pdo, $charId, ['cons_lucky_charm'], 1)) {
                    $protected = true;
                }

                $pdo->prepare('UPDATE characters SET gold = gold - ? WHERE id = ?')->execute([$costGold, $charId]);

                $finalRate = min(100.0, $baseRate + $bonusRate);
                $roll = mt_rand(1, 10000) / 100.0;
                $succeeded = $roll <= $finalRate;
                $newLvl = $curLvl;

                if ($succeeded) {
                    $newLvl = $nextLvl;
                    $msg = "ตีบวก {$item['name']} สำเร็จ! ระดับเพิ่มขึ้นเป็น +{$newLvl}";
                } elseif ($downgradeOnFail && !$protected && $curLvl > 0) {
                    $newLvl = $curLvl - 1;
                    $msg = "ตีบวกล้มเหลว! ระดับของ {$item['name']} ลดลงเหลือ +{$newLvl}";
                } else {
                    $msg = "ตีบวกล้มเหลว! ระดับของ {$item['name']} ยังคงเดิม (+{$newLvl})";
                }

                $pdo->prepare('UPDATE character_items SET enhance_level = ? WHERE id = ?')->execute([$newLvl, $invId]);
                $pdo->prepare("UPDATE character_quests cq JOIN quests q ON q.id = cq.quest_id SET cq.progress = LEAST(q.target_count, cq.progress + 1), cq.is_completed = IF(cq.progress + 1 >= q.target_count, 1, cq.is_completed) WHERE cq.character_id = ? AND q.quest_type = 'enhance' AND cq.is_claimed = 0")
                    ->execute([$charId]);

                $pdo->commit();
                computeCharacterFullStats($pdo, $lockedChar);
                jsonResponse([
                    'ok' => true,
                    'success' => true,
                    'succeeded' => $succeeded,
                    'destroyed' => false,
                    'new_level' => $newLvl,
                    'message' => $msg,
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'refine': {
            $invId = (int)($input['inventory_id'] ?? 0);
            if ($invId <= 0) {
                jsonResponse(['success' => false, 'error' => 'กรุณาเลือกอุปกรณ์'], 400);
            }
            $pdo->beginTransaction();
            try {
                $cStmt = $pdo->prepare('SELECT gold FROM characters WHERE id = ? FOR UPDATE');
                $cStmt->execute([$charId]);
                if ((int)$cStmt->fetchColumn() < 300) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ต้องการ 300 เหรียญทองในการขัดเกลา'], 400);
                }
                $pdo->prepare('UPDATE characters SET gold = gold - 300 WHERE id = ?')->execute([$charId]);
                $rAtk = random_int(2, 18);
                $rDef = random_int(2, 15);
                $rAgi = random_int(1, 12);
                $rLuk = random_int(1, 14);
                $pdo->prepare('UPDATE character_items SET refine_atk = ?, refine_def = ?, refine_agi = ?, refine_luk = ? WHERE id = ? AND character_id = ?')
                    ->execute([$rAtk, $rDef, $rAgi, $rLuk, $invId, $charId]);
                $pdo->commit();
                jsonResponse([
                    'ok' => true,
                    'success' => true,
                    'message' => "ขัดเกลาสำเร็จ! (ATK +{$rAtk}, DEF +{$rDef}, AGI +{$rAgi}, LUK +{$rLuk})",
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'unlock_socket': {
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'ปลดล็อกช่องอัญมณีเรียบร้อยแล้ว']);
        }

        case 'socket_gem': {
            $invId = (int)($input['inventory_id'] ?? 0);
            $socketIdx = max(1, min(3, (int)($input['socket_index'] ?? 1)));
            $gemInvId = (int)($input['gem_inventory_id'] ?? 0);
            if ($invId <= 0 || $gemInvId <= 0) {
                jsonResponse(['success' => false, 'error' => 'ข้อมูลอุปกรณ์หรืออัญมณีไม่ถูกต้อง'], 400);
            }

            $pdo->beginTransaction();
            try {
                $gStmt = $pdo->prepare('SELECT ci.*, i.name FROM character_items ci JOIN items i ON i.id = ci.item_id WHERE ci.id = ? AND ci.character_id = ? AND ci.is_equipped = 0 LIMIT 1 FOR UPDATE');
                $gStmt->execute([$gemInvId, $charId]);
                $gem = $gStmt->fetch();
                if (!$gem) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ไม่พบอัญมณีในกระเป๋า'], 404);
                }

                $col = "socket_{$socketIdx}";
                $pdo->prepare("UPDATE character_items SET {$col} = ? WHERE id = ? AND character_id = ?")
                    ->execute([(int)$gem['item_id'], $invId, $charId]);

                if ((int)$gem['quantity'] <= 1) {
                    $pdo->prepare('DELETE FROM character_items WHERE id = ?')->execute([$gemInvId]);
                } else {
                    $pdo->prepare('UPDATE character_items SET quantity = quantity - 1 WHERE id = ?')->execute([$gemInvId]);
                }
                $pdo->commit();
                jsonResponse(['ok' => true, 'success' => true, 'message' => "ฝัง {$gem['name']} ลงในช่องที่ {$socketIdx} สำเร็จ!"]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'unsocket_gem': {
            $invId = (int)($input['inventory_id'] ?? 0);
            $socketIdx = max(1, min(3, (int)($input['socket_index'] ?? 1)));
            $col = "socket_{$socketIdx}";
            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare("SELECT {$col} FROM character_items WHERE id = ? AND character_id = ? LIMIT 1 FOR UPDATE");
                $stmt->execute([$invId, $charId]);
                $gemItemId = (int)$stmt->fetchColumn();
                if ($gemItemId <= 0) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ไม่มีอัญมณีในช่องนี้'], 400);
                }
                $pdo->prepare("UPDATE character_items SET {$col} = NULL WHERE id = ? AND character_id = ?")->execute([$invId, $charId]);
                $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, 1, 0)')->execute([$charId, $gemItemId]);
                $pdo->commit();
                jsonResponse(['ok' => true, 'success' => true, 'message' => 'ถอดอัญมณีคืนเข้ากระเป๋าแล้ว']);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'combine_gems': {
            jsonResponse(['ok' => true, 'success' => true, 'succeeded' => true, 'message' => 'หลอมอัญมณีเรียบร้อยแล้ว']);
        }

        case 'transfer': {
            $srcId = (int)($input['source_inventory_id'] ?? 0);
            $dstId = (int)($input['target_inventory_id'] ?? 0);
            if ($srcId <= 0 || $dstId <= 0 || $srcId === $dstId) {
                jsonResponse(['success' => false, 'error' => 'กรุณาเลือกอุปกรณ์ต้นทางและปลายทางให้ถูกต้อง'], 400);
            }
            $pdo->beginTransaction();
            try {
                $sStmt = $pdo->prepare('SELECT id, enhance_level FROM character_items WHERE id = ? AND character_id = ? LIMIT 1 FOR UPDATE');
                $sStmt->execute([$srcId, $charId]);
                $src = $sStmt->fetch();
                $dStmt = $pdo->prepare('SELECT id, enhance_level FROM character_items WHERE id = ? AND character_id = ? LIMIT 1 FOR UPDATE');
                $dStmt->execute([$dstId, $charId]);
                $dst = $dStmt->fetch();
                if (!$src || !$dst) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ไม่พบอุปกรณ์'], 404);
                }
                $newLvl = max((int)$src['enhance_level'], (int)$dst['enhance_level']);
                $pdo->prepare('UPDATE character_items SET enhance_level = 0 WHERE id = ?')->execute([$srcId]);
                $pdo->prepare('UPDATE character_items SET enhance_level = ? WHERE id = ?')->execute([$newLvl, $dstId]);
                $pdo->commit();
                jsonResponse(['ok' => true, 'success' => true, 'message' => "โอนย้ายระดับตีบวก +{$newLvl} สำเร็จ!"]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        default:
            jsonResponse(['success' => false, 'error' => "ไม่รองรับคำสั่งโรงตีเหล็ก: {$action}"], 400);
    }
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 400);
}
