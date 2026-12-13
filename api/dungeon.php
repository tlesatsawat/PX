<?php
/**
 * Pixel Legends Online - Dungeon CMS & Victory Loot Reward API
 */
declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? 'cms_get')));

try {
    $pdo = getDB();

    if ($action === 'cms_get') {
        $stmt = $pdo->prepare("SELECT setting_value FROM server_settings WHERE setting_key = 'dungeon_cms_json' LIMIT 1");
        $stmt->execute();
        $raw = $stmt->fetchColumn();
        $cms = $raw ? json_decode((string)$raw, true) : null;
        jsonResponse([
            'ok' => true,
            'success' => true,
            'cms' => is_array($cms) ? $cms : null,
        ]);
    }

    if ($action === 'cms_save') {
        $input = readJsonInput();
        $pin = trim((string)($input['pin'] ?? ''));
        $isAdmin = !empty($_SESSION['admin_logged_in']) || ($pin === '1234');
        if (!$isAdmin) {
            jsonResponse(['success' => false, 'error' => 'รหัส PIN ผู้ดูแลระบบไม่ถูกต้อง'], 403);
        }
        $cms = $input['cms'] ?? null;
        if (!is_array($cms) || empty($cms['bosses']) || !isset($cms['dungeons'])) {
            jsonResponse(['success' => false, 'error' => 'ข้อมูล Dungeon CMS ไม่ถูกต้อง'], 400);
        }
        $encoded = json_encode($cms, JSON_UNESCAPED_UNICODE);
        $pdo->prepare("
            INSERT INTO server_settings (setting_key, setting_value)
            VALUES ('dungeon_cms_json', ?)
            ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)
        ")->execute([$encoded]);
        jsonResponse(['ok' => true, 'success' => true, 'message' => 'บันทึกการตั้งค่าดันเจี้ยนและบอสลงเซิร์ฟเวอร์แล้ว']);
    }

    if ($action === 'claim_reward') {
        $char = requireCharacter($pdo);
        $charId = (int)$char['id'];
        $userId = (int)$char['user_id'];
        ploEnsureStoryAndQuestSchema($pdo);
        $input = readJsonInput();

        $dungeonId = trim((string)($input['dungeon_id'] ?? 'slime_forest'));
        $bossId = trim((string)($input['boss_id'] ?? ''));
        $storyChapter = max(0, min(6, (int)($input['story_chapter'] ?? 0)));
        $difficulty = strtolower(trim((string)($input['difficulty'] ?? 'easy')));
        $loot = is_array($input['loot'] ?? null) ? $input['loot'] : [];

        $goldMin = max(100, (int)($loot['goldMin'] ?? 200));
        $goldMax = max($goldMin, (int)($loot['goldMax'] ?? 400));
        $goldGain = random_int($goldMin, $goldMax);

        $expMap = ['easy' => 140, 'normal' => 260, 'hard' => 450, 'heroic' => 800];
        $expGain = $expMap[$difficulty] ?? 150;

        $stoneLv = max(1, min(5, (int)($loot['stoneLv'] ?? 1)));
        $stoneQty = max(1, min(10, (int)($loot['stoneQty'] ?? $stoneLv)));

        $dropNames = is_array($loot['drops'] ?? null) ? $loot['drops'] : [];
        $dropChanceMap = ['easy' => 35, 'normal' => 55, 'hard' => 75, 'heroic' => 100];
        $dropChance = $dropChanceMap[$difficulty] ?? 40;

        $pdo->beginTransaction();
        try {
            // 1. Grant Gold & EXP + Level Up
            $newGold = (int)$char['gold'] + $goldGain;
            $newExp = (int)$char['exp'] + $expGain;
            $newLevel = (int)$char['level'];
            $newStatPts = (int)$char['stat_points'];
            while ($newExp >= expRequiredForLevel($newLevel) && $newLevel < 99) {
                $newExp -= expRequiredForLevel($newLevel);
                $newLevel++;
                $newStatPts += 5;
            }
            $pdo->prepare("UPDATE characters SET gold = ?, exp = ?, level = ?, stat_points = ?, wins = wins + 1 WHERE id = ?")
                ->execute([$newGold, $newExp, $newLevel, $newStatPts, $charId]);

            $droppedItems = [];

            // 2. Guaranteed Enhance Stone Lv.1-4 (100%)
            $stoneRow = $pdo->query("SELECT id, name, rarity, pixel_sprite FROM items WHERE code = 'stone_enhance_basic' LIMIT 1")->fetch();
            if ($stoneRow) {
                $exStmt = $pdo->prepare("SELECT id FROM character_items WHERE character_id = ? AND item_id = ? AND is_equipped = 0 LIMIT 1");
                $exStmt->execute([$charId, (int)$stoneRow['id']]);
                $exId = (int)$exStmt->fetchColumn();
                if ($exId > 0) {
                    $pdo->prepare("UPDATE character_items SET quantity = quantity + ? WHERE id = ?")->execute([$stoneQty, $exId]);
                } else {
                    $pdo->prepare("INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, ?, 0)")
                        ->execute([$charId, (int)$stoneRow['id'], $stoneQty]);
                }
                $droppedItems[] = [
                    'name' => "หินตีบวก Lv.{$stoneLv}",
                    'rarity' => $stoneLv >= 3 ? 'epic' : ($stoneLv >= 2 ? 'rare' : 'uncommon'),
                    'quantity' => $stoneQty,
                    'pixel_sprite' => $stoneRow['pixel_sprite'] ?: 'assets/sprites/items/stone_enhance_basic.png',
                ];
            }

            // 3. Roll Gear / Fashion Drop into Inventory
            if (!empty($dropNames) && random_int(1, 100) <= $dropChance) {
                $pickedName = (string)$dropNames[array_rand($dropNames)];
                $itemRow = findOrCreateDungeonDropItem($pdo, $pickedName, $difficulty);
                if ($itemRow) {
                    $pdo->prepare("INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, 1, 0)")
                        ->execute([$charId, (int)$itemRow['id']]);
                    $droppedItems[] = [
                        'id' => (int)$itemRow['id'],
                        'name' => $itemRow['name'],
                        'rarity' => $itemRow['rarity'],
                        'quantity' => 1,
                        'pixel_sprite' => $itemRow['pixel_sprite'],
                    ];
                }
            }

            ploTrackQuestProgress($pdo, $charId, 'CLEAR_DUNGEON', 1, $dungeonId);
            if ($bossId !== '') {
                ploTrackQuestProgress($pdo, $charId, 'KILL_BOSS', 1, $bossId);
            }

            // Advance Story Campaign Chapter on users if player defeated their current story chapter boss
            $storyUnlockedNext = false;
            $curStoryCh = 1;
            if ($storyChapter > 0) {
                $scStmt = $pdo->prepare("SELECT story_chapter, story_stage FROM users WHERE id = ? LIMIT 1");
                $scStmt->execute([$userId]);
                $scRow = $scStmt->fetch(PDO::FETCH_ASSOC);
                $curStoryCh = max(1, (int)($scRow['story_chapter'] ?? 1));
                if ($storyChapter >= $curStoryCh) {
                    $nextCh = min(7, $storyChapter + 1);
                    $pdo->prepare("UPDATE users SET story_chapter = ?, story_stage = 1 WHERE id = ?")->execute([$nextCh, $userId]);
                    $curStoryCh = $nextCh;
                    $storyUnlockedNext = true;
                }
            }

            $pdo->commit();
            jsonResponse([
                'ok' => true,
                'success' => true,
                'dungeon_id' => $dungeonId,
                'boss_id' => $bossId,
                'difficulty' => $difficulty,
                'gold_gained' => $goldGain,
                'exp_gained' => $expGain,
                'level' => $newLevel,
                'dropped_items' => $droppedItems,
                'story_chapter' => $curStoryCh,
                'story_unlocked_next' => $storyUnlockedNext,
            ]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    jsonResponse(['success' => false, 'error' => "Unknown action: {$action}"], 400);
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 500);
}

function findOrCreateDungeonDropItem(PDO $pdo, string $name, string $difficulty): ?array
{
    $stmt = $pdo->prepare("SELECT * FROM items WHERE name LIKE ? LIMIT 1");
    $stmt->execute(['%' . $name . '%']);
    $row = $stmt->fetch();
    if ($row) return $row;

    // Auto-create named dungeon drop item mapped to matching True Pixel Art sprite
    $cat = 'cloth';
    $sprite = 'assets/sprites/items/cloth_novice_robe.png';
    $wear = 'assets/sprites/items/wear_cloth_novice_robe.png';
    $atk = 15; $def = 20; $hp = 120;

    if (str_contains($name, 'หมวก') || str_contains($name, 'มงกุฎ')) {
        $cat = 'hat';
        $sprite = str_contains($name, 'ราชา') || str_contains($name, 'มงกุฎ')
            ? 'assets/sprites/items/hat_shadow_crown.png'
            : 'assets/sprites/items/hat_iron_helm.png';
        $wear = str_replace('items/', 'items/wear_', $sprite);
        $def = 45; $hp = 240;
    } elseif (str_contains($name, 'ปีก')) {
        $cat = 'wing';
        $sprite = str_contains($name, 'เพลิง') || str_contains($name, 'สุริยัน')
            ? 'assets/sprites/items/wing_angel_flame.png'
            : 'assets/sprites/items/wing_feather_light.png';
        $wear = str_replace('items/', 'items/wear_', $sprite);
        $atk = 38; $hp = 280;
    } elseif (str_contains($name, 'ขวาน') || str_contains($name, 'ปืน') || str_contains($name, 'คทา')) {
        $cat = 'weapon';
        if (str_contains($name, 'ขวาน')) {
            $sprite = 'assets/sprites/weapons/axe_hand.png';
            $wear = 'assets/sprites/weapons/axe_hand.png';
            $atk = 195;
        } elseif (str_contains($name, 'คทา')) {
            $sprite = 'assets/sprites/weapons/staff_hand.png';
            $wear = 'assets/sprites/weapons/staff_hand.png';
            $atk = 145;
        } else {
            $sprite = 'assets/sprites/items/wpn_crimson_bazooka.png';
            $wear = 'assets/sprites/items/wear_wpn_crimson_bazooka.png';
            $atk = 135;
        }
    } elseif (str_contains($name, 'เกราะ') || str_contains($name, 'ชุด')) {
        $cat = 'cloth';
        $sprite = str_contains($name, 'จ้าวสมุทร') || str_contains($name, 'อัศวิน')
            ? 'assets/sprites/items/cloth_obsidian_mail.png'
            : 'assets/sprites/items/cloth_novice_robe.png';
        $wear = str_replace('items/', 'items/wear_', $sprite);
        $def = 75; $hp = 420;
    }

    $rarity = match ($difficulty) {
        'heroic' => 'legendary',
        'hard' => 'epic',
        'normal' => 'rare',
        default => 'common',
    };
    $code = 'dgn_' . bin2hex(random_bytes(4));
    $ins = $pdo->prepare("
        INSERT INTO items (code, name, description, category, rarity, base_atk, base_def, base_hp, sell_gold, is_shop, pixel_sprite, wear_sprite, min_level)
        VALUES (?, ?, 'ไอเทมรางวัลหายากจากดันเจี้ยน', ?, ?, ?, ?, ?, 500, 0, ?, ?, 1)
    ");
    $ins->execute([$code, $name, $cat, $rarity, $atk, $def, $hp, $sprite, $wear]);
    $id = (int)$pdo->lastInsertId();
    $s2 = $pdo->prepare("SELECT * FROM items WHERE id = ? LIMIT 1");
    $s2->execute([$id]);
    return $s2->fetch() ?: null;
}
