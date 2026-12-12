<?php
declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$input = readJsonInput();
$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? ($input['action'] ?? 'list'))));

try {
    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];
    ploEnsureQuestSchema($pdo);
    ploResetDailyQuests($pdo, $charId);

    switch ($action) {
        case 'list': {
            $itemMap = [];
            foreach ($pdo->query("SELECT id, name, rarity, category, pixel_sprite FROM items")->fetchAll() as $it) {
                $itemMap[(int)$it['id']] = $it;
            }

            $qRows = $pdo->query("
                SELECT q.*, i.name AS reward_item_name
                FROM quests q
                LEFT JOIN items i ON i.id = q.reward_item_id
                WHERE q.is_active = 1
                ORDER BY FIELD(UPPER(q.category), 'DAILY', 'MAIN', 'EVENT'), q.id ASC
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
                    $pdo->prepare('INSERT IGNORE INTO character_quests (character_id, quest_id, progress, is_completed, is_claimed, last_reset_date) VALUES (?, ?, 0, 0, 0, CURDATE())')
                        ->execute([$charId, $qid]);
                    $pMap[$qid] = ['progress' => 0, 'is_completed' => 0, 'is_claimed' => 0];
                }
                $prog = (int)$pMap[$qid]['progress'];
                $target = max(1, (int)$q['target_count']);
                $isClaimed = (int)$pMap[$qid]['is_claimed'] === 1;
                $canClaim = !$isClaimed && $prog >= $target;
                if ($canClaim) $claimableCount++;

                $rewards = !empty($q['rewards_json']) ? json_decode((string)$q['rewards_json'], true) : null;
                if (!is_array($rewards)) {
                    $rewards = [
                        'gold' => (int)$q['reward_gold'],
                        'diamond' => (int)$q['reward_gems'],
                        'exp' => (int)$q['reward_exp'],
                        'items' => !empty($q['reward_item_id'])
                            ? [['item_id' => (int)$q['reward_item_id'], 'qty' => max(1, (int)$q['reward_item_qty'])]]
                            : [],
                    ];
                }
                $rewardItems = [];
                foreach (($rewards['items'] ?? []) as $ri) {
                    $iid = (int)($ri['item_id'] ?? 0);
                    if ($iid <= 0) continue;
                    $meta = $itemMap[$iid] ?? null;
                    $rewardItems[] = [
                        'item_id' => $iid,
                        'qty' => max(1, (int)($ri['qty'] ?? 1)),
                        'name' => $meta['name'] ?? ($ri['name'] ?? ('Item #' . $iid)),
                        'rarity' => $meta['rarity'] ?? 'common',
                        'pixel_sprite' => $meta['pixel_sprite'] ?? null,
                    ];
                }

                $catNorm = strtolower((string)($q['category'] ?: (((int)$q['is_daily'] === 1) ? 'daily' : 'main')));
                $condNorm = strtoupper((string)($q['condition_type'] ?: $q['quest_type']));

                $list[] = [
                    'id' => $qid,
                    'code' => $q['code'],
                    'title' => $q['title'],
                    'description' => $q['description'],
                    'category' => $catNorm,
                    'condition_type' => $condNorm,
                    'quest_type' => $q['quest_type'],
                    'progress' => min($prog, $target),
                    'target_count' => $target,
                    'target_id' => $q['target_id'] ?? null,
                    'rewards' => [
                        'gold' => (int)($rewards['gold'] ?? $q['reward_gold']),
                        'diamond' => (int)($rewards['diamond'] ?? $q['reward_gems']),
                        'exp' => (int)($rewards['exp'] ?? $q['reward_exp']),
                        'items' => $rewardItems,
                    ],
                    'reward_coins' => (int)($rewards['gold'] ?? $q['reward_gold']),
                    'reward_gold' => (int)($rewards['gold'] ?? $q['reward_gold']),
                    'reward_gems' => (int)($rewards['diamond'] ?? $q['reward_gems']),
                    'reward_exp' => (int)($rewards['exp'] ?? $q['reward_exp']),
                    'reward_item_id' => $rewardItems[0]['item_id'] ?? ($q['reward_item_id'] ? (int)$q['reward_item_id'] : null),
                    'reward_item_name' => $rewardItems[0]['name'] ?? $q['reward_item_name'],
                    'reward_item_qty' => $rewardItems[0]['qty'] ?? (int)$q['reward_item_qty'],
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
            $reqType = trim((string)($input['condition_type'] ?? $input['requirement_type'] ?? $input['quest_type'] ?? ''));
            $amount = max(1, (int)($input['amount'] ?? 1));
            $targetId = isset($input['target_id']) ? trim((string)$input['target_id']) : null;
            if ($reqType !== '') {
                ploTrackQuestProgress($pdo, $charId, $reqType, $amount, $targetId);
            }
            $cntStmt = $pdo->prepare("
                SELECT COUNT(*)
                FROM character_quests cq
                JOIN quests q ON q.id = cq.quest_id
                WHERE cq.character_id = ? AND q.is_active = 1 AND cq.is_claimed = 0 AND cq.progress >= q.target_count
            ");
            $cntStmt->execute([$charId]);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'claimable_count' => (int)$cntStmt->fetchColumn(),
            ]);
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

                $rewards = !empty($q['rewards_json']) ? json_decode((string)$q['rewards_json'], true) : null;
                $rGold = (int)($rewards['gold'] ?? $q['reward_gold']);
                $rDiamond = (int)($rewards['diamond'] ?? $q['reward_gems']);
                $rExp = (int)($rewards['exp'] ?? $q['reward_exp']);
                $rItems = is_array($rewards['items'] ?? null) ? $rewards['items'] : [];
                if (empty($rItems) && !empty($q['reward_item_id'])) {
                    $rItems[] = ['item_id' => (int)$q['reward_item_id'], 'qty' => max(1, (int)$q['reward_item_qty'])];
                }

                $cStmt = $pdo->prepare('SELECT * FROM characters WHERE id = ? FOR UPDATE');
                $cStmt->execute([$charId]);
                $lockedChar = $cStmt->fetch();

                $level = max(1, (int)$lockedChar['level']);
                $exp = (int)$lockedChar['exp'] + $rExp;
                $levelsGained = 0;
                while ($exp >= expRequiredForLevel($level) && $level < 999) {
                    $exp -= expRequiredForLevel($level);
                    $level++;
                    $levelsGained++;
                }

                $extraHp = $levelsGained * 80;
                $extraStat = $levelsGained * 5;
                $extraStatPts = $levelsGained * 5;
                $pdo->prepare('UPDATE characters SET gold = gold + ?, gems = gems + ?, exp = ?, level = ?, hp = hp + ?, atk = atk + ?, def = def + ?, agi = agi + ?, luk = luk + ?, stat_points = stat_points + ? WHERE id = ?')
                    ->execute([$rGold, $rDiamond, $exp, $level, $extraHp, $extraStat, $extraStat, $extraStat, $extraStat, $extraStatPts, $charId]);

                foreach ($rItems as $ri) {
                    $rItemId = (int)($ri['item_id'] ?? 0);
                    $rQty = max(1, (int)($ri['qty'] ?? 1));
                    if ($rItemId <= 0) continue;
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

                $pdo->prepare('UPDATE character_quests SET is_completed = 1, is_claimed = 1, last_reset_date = CURDATE() WHERE character_id = ? AND quest_id = ?')
                    ->execute([$charId, $questId]);

                $pdo->commit();
                jsonResponse([
                    'ok' => true,
                    'success' => true,
                    'leveled_up' => $leveledUp,
                    'message' => "รับรางวัล {$q['title']} สำเร็จ! (+{$rGold} Gold, +{$rDiamond} Gems, +{$rExp} EXP)",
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
