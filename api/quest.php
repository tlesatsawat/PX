<?php
declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$input = readJsonInput();
$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? ($input['action'] ?? 'list'))));

try {
    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];

    switch ($action) {
        case 'list': {
            $qRows = $pdo->query("
                SELECT q.*, i.name AS reward_item_name
                FROM quests q
                LEFT JOIN items i ON i.id = q.reward_item_id
                WHERE q.is_active = 1
                ORDER BY q.is_daily DESC, q.id ASC
            ")->fetchAll();

            $pStmt = $pdo->prepare('SELECT * FROM character_quests WHERE character_id = ?');
            $pStmt->execute([$charId]);
            $pMap = [];
            foreach ($pStmt->fetchAll() as $p) {
                $pMap[(int)$p['quest_id']] = $p;
            }

            $list = [];
            $claimableCount = 0;
            foreach ($qRows as $q) {
                $qid = (int)$q['id'];
                if (!isset($pMap[$qid])) {
                    $pdo->prepare('INSERT IGNORE INTO character_quests (character_id, quest_id, progress, is_completed, is_claimed) VALUES (?, ?, 0, 0, 0)')
                        ->execute([$charId, $qid]);
                    $pMap[$qid] = ['progress' => 0, 'is_completed' => 0, 'is_claimed' => 0];
                }
                $prog = (int)$pMap[$qid]['progress'];
                $target = max(1, (int)$q['target_count']);
                $isClaimed = (int)$pMap[$qid]['is_claimed'] === 1;
                $canClaim = !$isClaimed && $prog >= $target;
                if ($canClaim) {
                    $claimableCount++;
                }

                $list[] = [
                    'id' => $qid,
                    'code' => $q['code'],
                    'title' => $q['title'],
                    'description' => $q['description'],
                    'category' => ((int)$q['is_daily'] === 1) ? 'daily' : 'main',
                    'quest_type' => $q['quest_type'],
                    'progress' => min($prog, $target),
                    'target_count' => $target,
                    'reward_coins' => (int)$q['reward_gold'],
                    'reward_gold' => (int)$q['reward_gold'],
                    'reward_gems' => (int)$q['reward_gems'],
                    'reward_exp' => (int)$q['reward_exp'],
                    'reward_item_id' => $q['reward_item_id'] ? (int)$q['reward_item_id'] : null,
                    'reward_item_name' => $q['reward_item_name'],
                    'reward_item_qty' => (int)$q['reward_item_qty'],
                    'can_claim' => $canClaim,
                    'is_claimed' => $isClaimed,
                ];
            }

            jsonResponse([
                'ok' => true,
                'success' => true,
                'quests' => $list,
                'claimable_count' => $claimableCount,
            ]);
        }

        case 'track': {
            $reqType = trim((string)($input['requirement_type'] ?? $input['quest_type'] ?? ''));
            $amount = max(1, (int)($input['amount'] ?? 1));
            if ($reqType !== '') {
                $qStmt = $pdo->prepare('SELECT id, target_count FROM quests WHERE is_active = 1 AND quest_type = ?');
                $qStmt->execute([$reqType]);
                foreach ($qStmt->fetchAll() as $q) {
                    $qid = (int)$q['id'];
                    $target = max(1, (int)$q['target_count']);
                    $pdo->prepare('INSERT IGNORE INTO character_quests (character_id, quest_id, progress, is_completed, is_claimed) VALUES (?, ?, 0, 0, 0)')
                        ->execute([$charId, $qid]);
                    $pdo->prepare('UPDATE character_quests SET progress = LEAST(?, progress + ?), is_completed = IF(progress + ? >= ?, 1, is_completed) WHERE character_id = ? AND quest_id = ? AND is_claimed = 0')
                        ->execute([$target, $amount, $amount, $target, $charId, $qid]);
                }
            }
            jsonResponse(['ok' => true, 'success' => true]);
        }

        case 'claim': {
            $questId = (int)($input['quest_id'] ?? 0);
            if ($questId <= 0) {
                jsonResponse(['success' => false, 'error' => 'ไม่พบรหัสภารกิจ'], 400);
            }

            $pdo->beginTransaction();
            try {
                $qStmt = $pdo->prepare('SELECT * FROM quests WHERE id = ? LIMIT 1');
                $qStmt->execute([$questId]);
                $q = $qStmt->fetch();
                if (!$q) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ไม่พบภารกิจนี้'], 404);
                }

                $cqStmt = $pdo->prepare('SELECT * FROM character_quests WHERE character_id = ? AND quest_id = ? LIMIT 1 FOR UPDATE');
                $cqStmt->execute([$charId, $questId]);
                $cq = $cqStmt->fetch();
                if (!$cq || (int)$cq['is_claimed'] === 1) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'รับรางวัลภารกิจนี้ไปแล้ว'], 400);
                }
                if ((int)$cq['progress'] < (int)$q['target_count']) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'ภารกิจยังไม่สำเร็จตามเงื่อนไข'], 400);
                }

                $cStmt = $pdo->prepare('SELECT * FROM characters WHERE id = ? FOR UPDATE');
                $cStmt->execute([$charId]);
                $lockedChar = $cStmt->fetch();

                $level = max(1, (int)$lockedChar['level']);
                $exp = (int)$lockedChar['exp'] + (int)$q['reward_exp'];
                $leveledUp = false;
                while ($exp >= expRequiredForLevel($level)) {
                    $exp -= expRequiredForLevel($level);
                    $level++;
                    $leveledUp = true;
                }

                $extraHp = $leveledUp ? 80 : 0;
                $extraStat = $leveledUp ? 5 : 0;
                $pdo->prepare('UPDATE characters SET gold = gold + ?, gems = gems + ?, exp = ?, level = ?, hp = hp + ?, atk = atk + ?, def = def + ?, agi = agi + ?, luk = luk + ? WHERE id = ?')
                    ->execute([(int)$q['reward_gold'], (int)$q['reward_gems'], $exp, $level, $extraHp, $extraStat, $extraStat, $extraStat, $extraStat, $charId]);

                if (!empty($q['reward_item_id'])) {
                    $rItemId = (int)$q['reward_item_id'];
                    $rQty = max(1, (int)$q['reward_item_qty']);
                    $ex = $pdo->prepare('SELECT id FROM character_items WHERE character_id = ? AND item_id = ? AND is_equipped = 0 LIMIT 1 FOR UPDATE');
                    $ex->execute([$charId, $rItemId]);
                    $exId = (int)$ex->fetchColumn();
                    if ($exId > 0) {
                        $pdo->prepare('UPDATE character_items SET quantity = quantity + ? WHERE id = ?')->execute([$rQty, $exId]);
                    } else {
                        $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, ?, 0)')
                            ->execute([$charId, $rItemId, $rQty]);
                    }
                }

                $pdo->prepare('UPDATE character_quests SET is_completed = 1, is_claimed = 1 WHERE character_id = ? AND quest_id = ?')
                    ->execute([$charId, $questId]);

                $pdo->commit();
                jsonResponse([
                    'ok' => true,
                    'success' => true,
                    'leveled_up' => $leveledUp,
                    'message' => "รับรางวัล {$q['title']} สำเร็จ! (+{$q['reward_gold']} Gold, +{$q['reward_gems']} Gems, +{$q['reward_exp']} EXP)",
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        default:
            jsonResponse(['success' => false, 'error' => "ไม่รองรับคำสั่งภารกิจ: {$action}"], 400);
    }
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 400);
}
