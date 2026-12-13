<?php
declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$input = readJsonInput();
$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? ($input['action'] ?? 'list'))));

function ploDailyActivityChestDefs(): array
{
    return [
        20  => ['threshold' => 20,  'gold' => 500,  'diamond' => 20,  'stones' => 1, 'label' => 'หีบฝึกหัด (20)'],
        40  => ['threshold' => 40,  'gold' => 1000, 'diamond' => 35,  'stones' => 2, 'label' => 'หีบนักผจญภัย (40)'],
        60  => ['threshold' => 60,  'gold' => 1800, 'diamond' => 60,  'stones' => 3, 'label' => 'หีบอัศวิน (60)'],
        80  => ['threshold' => 80,  'gold' => 3000, 'diamond' => 100, 'stones' => 5, 'label' => 'หีบแม่ทัพ (80)'],
        100 => ['threshold' => 100, 'gold' => 6000, 'diamond' => 200, 'stones' => 8, 'label' => 'หีบตำนาน (100)'],
    ];
}

function ploSyncDynamicQuestProgress(PDO $pdo, array $char): void
{
    $charId = (int)$char['id'];
    $fullStats = computeCharacterFullStats($pdo, $char);
    $level = max(1, (int)($char['level'] ?? 1));
    $fc = max(0, (int)($fullStats['power_rating'] ?? 0));
    $wins = max(0, (int)($char['wins'] ?? 0));
    $vip = max(0, (int)($char['vip_level'] ?? 0));
    $maxEnh = 0;
    try {
        $maxEnh = (int)($pdo->query("SELECT COALESCE(MAX(enhance_level), 0) FROM character_items WHERE character_id = {$charId}")->fetchColumn() ?: 0);
    } catch (Throwable $e) {
    }

    $syncMap = [
        'DAILY_LOGIN'   => 1,
        'REACH_LEVEL'   => $level,
        'REACH_FC'      => $fc,
        'TOTAL_WINS'    => $wins,
        'REACH_VIP'     => $vip,
        'REACH_ENHANCE' => $maxEnh,
    ];

    $qStmt = $pdo->query("SELECT id, condition_type, target_count FROM quests WHERE is_active = 1 AND UPPER(condition_type) IN ('DAILY_LOGIN','REACH_LEVEL','REACH_FC','TOTAL_WINS','REACH_VIP','REACH_ENHANCE')");
    $ins = $pdo->prepare("INSERT IGNORE INTO character_quests (character_id, quest_id, progress, is_completed, is_claimed, last_reset_date) VALUES (?, ?, 0, 0, 0, CURDATE())");
    $upd = $pdo->prepare("
        UPDATE character_quests
        SET progress = GREATEST(progress, LEAST(?, ?)),
            is_completed = IF(GREATEST(progress, LEAST(?, ?)) >= ?, 1, is_completed),
            last_reset_date = COALESCE(last_reset_date, CURDATE())
        WHERE character_id = ? AND quest_id = ? AND is_claimed = 0
    ");

    foreach ($qStmt->fetchAll(PDO::FETCH_ASSOC) as $q) {
        $cond = strtoupper((string)$q['condition_type']);
        if (!isset($syncMap[$cond])) continue;
        $qid = (int)$q['id'];
        $target = max(1, (int)$q['target_count']);
        $val = (int)$syncMap[$cond];
        $ins->execute([$charId, $qid]);
        $upd->execute([$target, $val, $target, $val, $target, $charId, $qid]);
    }
}

function ploGetDailyActivityState(PDO $pdo, int $charId): array
{
    $ptsStmt = $pdo->prepare("
        SELECT COALESCE(SUM(COALESCE(q.activity_points, 20)), 0)
        FROM character_quests cq
        JOIN quests q ON q.id = cq.quest_id
        WHERE cq.character_id = ?
          AND (UPPER(q.category) = 'DAILY' OR q.is_daily = 1)
          AND cq.is_claimed = 1
          AND cq.last_reset_date = CURDATE()
    ");
    $ptsStmt->execute([$charId]);
    $points = min(100, max(0, (int)$ptsStmt->fetchColumn()));

    $cStmt = $pdo->prepare("SELECT threshold FROM daily_activity_claims WHERE character_id = ? AND claim_date = CURDATE()");
    $cStmt->execute([$charId]);
    $claimedSet = [];
    foreach ($cStmt->fetchAll(PDO::FETCH_COLUMN) as $th) {
        $claimedSet[(int)$th] = true;
    }

    $chests = [];
    $claimableChests = 0;
    foreach (ploDailyActivityChestDefs() as $th => $def) {
        $isClaimed = isset($claimedSet[$th]);
        $canClaim = !$isClaimed && $points >= $th;
        if ($canClaim) $claimableChests++;
        $chests[] = array_merge($def, [
            'is_claimed' => $isClaimed,
            'can_claim' => $canClaim,
        ]);
    }

    return [
        'points' => $points,
        'max_points' => 100,
        'chests' => $chests,
        'claimable_chests' => $claimableChests,
    ];
}

try {
    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];
    $userId = (int)$char['user_id'];
    ploEnsureStoryAndQuestSchema($pdo);
    ploResetDailyQuests($pdo, $charId);

    switch ($action) {
        case 'list': {
            ploSyncDynamicQuestProgress($pdo, $char);

            $itemMap = [];
            foreach ($pdo->query("SELECT id, name, rarity, category, pixel_sprite FROM items")->fetchAll() as $it) {
                $itemMap[(int)$it['id']] = $it;
            }

            $qRows = $pdo->query("
                SELECT q.*, i.name AS reward_item_name
                FROM quests q
                LEFT JOIN items i ON i.id = q.reward_item_id
                WHERE q.is_active = 1
                ORDER BY FIELD(UPPER(q.category), 'MAIN', 'DAILY', 'BOUNTY', 'ACHIEVEMENT', 'EVENT'), q.id ASC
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
                if ($catNorm === 'event') $catNorm = 'bounty';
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
                    'activity_points' => (int)($q['activity_points'] ?? ($catNorm === 'daily' ? 20 : 0)),
                    'go_target' => $q['go_target'] ?? null,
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

            $dailyActivity = ploGetDailyActivityState($pdo, $charId);
            $storyRow = ['story_chapter' => 1, 'story_stage' => 1];
            try {
                $uStmt = $pdo->prepare('SELECT story_chapter, story_stage FROM users WHERE id = ? LIMIT 1');
                $uStmt->execute([$userId]);
                $uRow = $uStmt->fetch(PDO::FETCH_ASSOC);
                if ($uRow) $storyRow = $uRow;
            } catch (Throwable $e) {
            }

            jsonResponse([
                'ok' => true,
                'success' => true,
                'quests' => $list,
                'claimable_count' => $claimableCount + $dailyActivity['claimable_chests'],
                'daily_activity' => $dailyActivity,
                'story' => [
                    'chapter' => max(1, min(7, (int)($storyRow['story_chapter'] ?? 1))),
                    'stage' => max(1, (int)($storyRow['story_stage'] ?? 1)),
                ],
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
            ploSyncDynamicQuestProgress($pdo, $char);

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

                $pdo->prepare('UPDATE character_quests SET is_claimed = 1, is_completed = 1, last_reset_date = CURDATE() WHERE character_id = ? AND quest_id = ?')
                    ->execute([$charId, $questId]);
                $pdo->commit();

                $msgParts = [];
                if ($rGold > 0) $msgParts[] = number_format($rGold) . ' เหรียญทอง';
                if ($rDiamond > 0) $msgParts[] = number_format($rDiamond) . ' เพชร';
                if ($rExp > 0) $msgParts[] = number_format($rExp) . ' EXP';
                if (!empty($rItems)) $msgParts[] = 'ไอเทมรางวัล x' . count($rItems);
                $msg = 'รับรางวัลสำเร็จ: ' . (implode(' • ', $msgParts) ?: 'เสร็จสิ้น');
                if ($levelsGained > 0) $msg .= " (เลื่อนระดับเป็น Lv.{$level}!)";

                jsonResponse([
                    'ok' => true,
                    'success' => true,
                    'leveled_up' => $levelsGained > 0,
                    'new_level' => $level,
                    'message' => $msg,
                    'daily_activity' => ploGetDailyActivityState($pdo, $charId),
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'claim_activity_chest': {
            $threshold = (int)($input['threshold'] ?? 0);
            $defs = ploDailyActivityChestDefs();
            if (!isset($defs[$threshold])) {
                jsonResponse(['success' => false, 'error' => 'ไม่พบหีบแต้มความขยันที่เลือก'], 400);
            }
            $def = $defs[$threshold];
            $actState = ploGetDailyActivityState($pdo, $charId);
            if ($actState['points'] < $threshold) {
                jsonResponse(['success' => false, 'error' => "แต้มความขยันยังไม่ถึง {$threshold} แต้ม (ปัจจุบัน {$actState['points']}/100)"], 400);
            }

            $pdo->beginTransaction();
            try {
                $chk = $pdo->prepare('SELECT id FROM daily_activity_claims WHERE character_id = ? AND claim_date = CURDATE() AND threshold = ? LIMIT 1 FOR UPDATE');
                $chk->execute([$charId, $threshold]);
                if ($chk->fetch()) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'รับหีบแต้มความขยันระดับนี้ไปแล้วในวันนี้'], 400);
                }

                $pdo->prepare('INSERT INTO daily_activity_claims (character_id, claim_date, threshold) VALUES (?, CURDATE(), ?)')
                    ->execute([$charId, $threshold]);
                $pdo->prepare('UPDATE characters SET gold = gold + ?, gems = gems + ? WHERE id = ?')
                    ->execute([$def['gold'], $def['diamond'], $charId]);

                $stoneId = (int)($pdo->query("SELECT id FROM items WHERE category = 'stone_enhance' ORDER BY id ASC LIMIT 1")->fetchColumn() ?: 0);
                if ($stoneId > 0 && $def['stones'] > 0) {
                    $ex = $pdo->prepare('SELECT id FROM character_items WHERE character_id = ? AND item_id = ? AND is_equipped = 0 LIMIT 1 FOR UPDATE');
                    $ex->execute([$charId, $stoneId]);
                    $exId = (int)$ex->fetchColumn();
                    if ($exId > 0) {
                        $pdo->prepare('UPDATE character_items SET quantity = quantity + ? WHERE id = ?')->execute([$def['stones'], $exId]);
                    } else {
                        $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, ?, 0)')
                            ->execute([$charId, $stoneId, $def['stones']]);
                    }
                }
                $pdo->commit();

                jsonResponse([
                    'ok' => true,
                    'success' => true,
                    'message' => "เปิด{$def['label']} สำเร็จ! ได้รับ " . number_format($def['gold']) . " Gold • {$def['diamond']} เพชร • หินตีบวก x{$def['stones']}",
                    'daily_activity' => ploGetDailyActivityState($pdo, $charId),
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        default:
            jsonResponse(['success' => false, 'error' => "Unknown quest action: {$action}"], 400);
    }
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 500);
}
