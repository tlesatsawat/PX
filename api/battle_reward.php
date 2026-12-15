<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';

header('Content-Type: application/json; charset=utf-8');

try {
    $pdo = getDb();
    $action = strtolower(trim((string)($_GET['action'] ?? '')));
    $input = readJsonInput();
    if ($action === '' && !empty($input['action'])) {
        $action = strtolower(trim((string)$input['action']));
    }

    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];

    if ($action === 'claim_exp') {
        $isWin = !empty($input['is_win']);
        $difficulty = strtolower(trim((string)($input['difficulty'] ?? 'normal')));
        $mode = strtolower(trim((string)($input['mode'] ?? 'dungeon')));
        $ultimatesUsed = max(0, min(20, (int)($input['ultimates_used'] ?? 0)));

        // Server-side anti-cheat caps by difficulty
        $expCap = ['easy' => 600, 'normal' => 1100, 'hard' => 1800, 'heroic' => 3000][$difficulty] ?? 1100;
        $goldCap = ['easy' => 500, 'normal' => 900, 'hard' => 1500, 'heroic' => 2500][$difficulty] ?? 900;

        $expGain = max(0, min($expCap, (int)($input['exp_gain'] ?? ($isWin ? 350 : 60))));
        $repGain = max(0, min(250, (int)($input['rep_gain'] ?? ($isWin ? 15 : 3))));
        $goldGain = max(0, min($goldCap, (int)($input['gold_gain'] ?? ($isWin ? 350 : 50))));

        $newGold = (int)$char['gold'] + $goldGain;
        $newExp = (int)$char['exp'] + $expGain;
        $newLevel = (int)$char['level'];
        $newStatPts = (int)$char['stat_points'];
        $leveledUp = false;

        while ($newExp >= expRequiredForLevel($newLevel) && $newLevel < 99) {
            $newExp -= expRequiredForLevel($newLevel);
            $newLevel++;
            $newStatPts += 5;
            $leveledUp = true;
        }

        $winCol = $isWin ? 'wins = wins + 1' : 'losses = losses + 1';
        $pdo->prepare("UPDATE characters SET gold = ?, exp = ?, level = ?, stat_points = ?, {$winCol} WHERE id = ?")
            ->execute([$newGold, $newExp, $newLevel, $newStatPts, $charId]);

        // Track Daily & Achievement Quests (Dungeon Clear, Boss Kill, Team Battle Win, Ultimate Used)
        $dungeonId = trim((string)($input['dungeon_id'] ?? ''));
        $bossId = trim((string)($input['boss_id'] ?? ''));
        if (function_exists('ploTrackQuestProgress')) {
            try {
                if ($isWin && $mode === 'dungeon') ploTrackQuestProgress($pdo, $charId, 'CLEAR_DUNGEON', 1, $dungeonId);
                if ($isWin && $bossId !== '') ploTrackQuestProgress($pdo, $charId, 'KILL_BOSS', 1, $bossId);
                if ($isWin && ($mode === 'pvp' || $mode === 'team_battle')) ploTrackQuestProgress($pdo, $charId, 'WIN_PVP', 1, $mode);
                if ($ultimatesUsed > 0) ploTrackQuestProgress($pdo, $charId, 'USE_ULTIMATE', $ultimatesUsed, 'battle');
            } catch (Throwable $qe) {
                // Non-fatal
            }
        }

        echo json_encode([
            'ok' => true,
            'exp_gained' => $expGain,
            'rep_gained' => $repGain,
            'gold_gained' => $goldGain,
            'leveled_up' => $leveledUp,
            'character' => [
                'level' => $newLevel,
                'exp' => $newExp,
                'gold' => $newGold,
                'stat_points' => $newStatPts,
            ],
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'flip_card') {
        $difficulty = strtolower(trim((string)($input['difficulty'] ?? 'normal')));
        $mode = strtolower(trim((string)($input['mode'] ?? 'dungeon')));
        $diffMult = ['easy' => 1.0, 'normal' => 1.4, 'hard' => 2.0, 'heroic' => 3.0][$difficulty] ?? 1.2;

        // Curated 64x64 Pixel Art Reward Pool
        $roll = random_int(1, 100);
        $reward = null;

        if ($roll <= 32) {
            // Gold Pouch
            $amt = (int)round(random_int(350, 900) * $diffMult);
            $pdo->prepare("UPDATE characters SET gold = gold + ? WHERE id = ?")->execute([$amt, $charId]);
            $reward = [
                'type' => 'gold',
                'name' => 'เหรียญทอง',
                'qty' => $amt,
                'rarity' => $amt >= 1200 ? 'epic' : 'rare',
                'icon' => 'assets/ui/icons/coin_gold_64.png',
            ];
        } elseif ($roll <= 48) {
            // Diamonds
            $amt = (int)round(random_int(15, 45) * $diffMult);
            $pdo->prepare("UPDATE characters SET gems = gems + ? WHERE id = ?")->execute([$amt, $charId]);
            $reward = [
                'type' => 'gems',
                'name' => 'เพชรคริสตัล',
                'qty' => $amt,
                'rarity' => 'epic',
                'icon' => 'assets/ui/icons/coin_diamond_64.png',
            ];
        } elseif ($roll <= 78) {
            // Enhance Stone / Material -> insert into character_items
            $stoneRow = $pdo->query("SELECT id, name, rarity FROM items WHERE code = 'stone_enhance_basic' LIMIT 1")->fetch();
            $qty = max(1, (int)round(random_int(1, 3) * $diffMult));
            if ($stoneRow) {
                $exStmt = $pdo->prepare("SELECT id FROM character_items WHERE character_id = ? AND item_id = ? AND is_equipped = 0 LIMIT 1");
                $exStmt->execute([$charId, (int)$stoneRow['id']]);
                $exId = (int)$exStmt->fetchColumn();
                if ($exId > 0) {
                    $pdo->prepare("UPDATE character_items SET quantity = quantity + ? WHERE id = ?")->execute([$qty, $exId]);
                } else {
                    $pdo->prepare("INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, ?, 0)")
                        ->execute([$charId, (int)$stoneRow['id'], $qty]);
                }
            }
            $reward = [
                'type' => 'item',
                'name' => 'หินตีบวกวิญญาณ',
                'qty' => $qty,
                'rarity' => $qty >= 4 ? 'epic' : 'rare',
                'icon' => 'assets/ui/items/relic_02.png',
            ];
        } elseif ($roll <= 92) {
            // Random Equipment from items table -> character_items
            $itemRow = $pdo->query("SELECT id, code, name, rarity, slot_type FROM items WHERE slot_type IN ('weapon','armor','helmet','ring1','necklace','wings') ORDER BY RAND() LIMIT 1")->fetch();
            if ($itemRow) {
                $pdo->prepare("INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, 1, 0)")
                    ->execute([$charId, (int)$itemRow['id']]);
                $slot = strtolower((string)$itemRow['slot_type']);
                $icon = $slot === 'weapon'
                    ? sprintf('assets/ui/items/elem_%02d.png', random_int(1, 16))
                    : ($slot === 'armor' || $slot === 'helmet'
                        ? sprintf('assets/ui/items/shield_%02d.png', random_int(1, 12))
                        : sprintf('assets/ui/items/relic_%02d.png', random_int(1, 8)));
                $reward = [
                    'type' => 'item',
                    'name' => (string)$itemRow['name'],
                    'qty' => 1,
                    'rarity' => (string)($itemRow['rarity'] ?: 'rare'),
                    'icon' => $icon,
                ];
            }
        }

        if (!$reward) {
            // Rare Mythical Pet Egg / Bonus Gold
            $eggRow = $pdo->query("SELECT id, name, rarity FROM items WHERE code LIKE 'egg_%' ORDER BY RAND() LIMIT 1")->fetch();
            $eggs = ['griffin', 'kraken', 'nine_tailed_fox', 'phoenix', 'unicorn_white'];
            $eggPick = $eggs[array_rand($eggs)];
            if ($eggRow) {
                $pdo->prepare("INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, 1, 0)")
                    ->execute([$charId, (int)$eggRow['id']]);
                $reward = [
                    'type' => 'item',
                    'name' => (string)$eggRow['name'],
                    'qty' => 1,
                    'rarity' => 'legendary',
                    'icon' => "assets/ui/items/pet_egg_{$eggPick}.png",
                ];
            } else {
                $amt = (int)round(1200 * $diffMult);
                $pdo->prepare("UPDATE characters SET gold = gold + ? WHERE id = ?")->execute([$amt, $charId]);
                $reward = [
                    'type' => 'gold',
                    'name' => 'หีบสมบัติทองคำ',
                    'qty' => $amt,
                    'rarity' => 'legendary',
                    'icon' => 'assets/ui/icons/coin_gold_64.png',
                ];
            }
        }

        echo json_encode([
            'ok' => true,
            'reward' => $reward,
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'ไม่รองรับคำสั่ง: ' . $action], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
}
