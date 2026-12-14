<?php
/**
 * Pixel Legends Online - Character REST API
 * Endpoints:
 *   GET  ?action=classes
 *   GET  ?action=profile
 *   GET  ?action=leaderboard
 *   POST ?action=create
 *   POST ?action=allocate_stat
 *   POST ?action=customize
 */

declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
ensureFashionColumns($pdo);
$action = getRequestAction();

function ensureFashionColumns(PDO $pdo): void
{
    static $checked = false;
    if ($checked) return;
    $checked = true;
    try {
        $cols = $pdo->query("SHOW COLUMNS FROM characters")->fetchAll(PDO::FETCH_COLUMN);
        if (is_array($cols)) {
            if (!in_array('fashion_body', $cols, true)) {
                $pdo->exec("ALTER TABLE characters ADD COLUMN fashion_body VARCHAR(32) NOT NULL DEFAULT 'body_villager'");
            }
            if (!in_array('fashion_head', $cols, true)) {
                $pdo->exec("ALTER TABLE characters ADD COLUMN fashion_head VARCHAR(32) NOT NULL DEFAULT 'head_hero'");
            }
            if (!in_array('fashion_weapon', $cols, true)) {
                $pdo->exec("ALTER TABLE characters ADD COLUMN fashion_weapon VARCHAR(32) NOT NULL DEFAULT 'cannon'");
            }
            if (!in_array('hero_class', $cols, true)) {
                $pdo->exec("ALTER TABLE characters ADD COLUMN hero_class VARCHAR(32) NOT NULL DEFAULT 'swordsman'");
            }
            if (!in_array('hero_skin', $cols, true)) {
                $pdo->exec("ALTER TABLE characters ADD COLUMN hero_skin VARCHAR(64) NOT NULL DEFAULT 'hero_swordsman'");
            }
            if (!in_array('unlocked_skins', $cols, true)) {
                $pdo->exec("ALTER TABLE characters ADD COLUMN unlocked_skins TEXT NULL");
            }
        }
        $uCols = $pdo->query("SHOW COLUMNS FROM users")->fetchAll(PDO::FETCH_COLUMN);
        if (is_array($uCols)) {
            if (!in_array('hero_class', $uCols, true)) {
                $pdo->exec("ALTER TABLE users ADD COLUMN hero_class VARCHAR(32) NOT NULL DEFAULT 'swordsman'");
            }
            if (!in_array('hero_skin', $uCols, true)) {
                $pdo->exec("ALTER TABLE users ADD COLUMN hero_skin VARCHAR(64) NOT NULL DEFAULT 'hero_swordsman'");
            }
            if (!in_array('unlocked_skins', $uCols, true)) {
                $pdo->exec("ALTER TABLE users ADD COLUMN unlocked_skins TEXT NULL");
            }
        }
    } catch (Throwable $e) {
        // Ignore non-fatal schema check
    }
}

if ($action === '') {
    $action = $_SERVER['REQUEST_METHOD'] === 'GET' ? 'profile' : 'create';
}

const EQUIPMENT_SLOTS = [
    'weapon', 'hat', 'cloth', 'eye', 'face', 'wing',
    'necklace', 'bracelet1', 'bracelet2', 'ring1', 'ring2'
];

function getClassTemplates(): array
{
    return [
        'gunner' => [
            'id'          => 'gunner',
            'name'        => 'มือปืนจักรกล (Artillery Gunner)',
            'description' => 'สมดุลรอบด้าน แรงยิงเสถียร แม่นยำสูง เหมาะกับการคำนวณลมและองศา',
            'hp'          => 1200,
            'atk'         => 130,
            'def'         => 60,
            'agi'         => 38,
            'luk'         => 30,
            'color'       => '#f59e0b',
        ],
        'warrior' => [
            'id'          => 'warrior',
            'name'        => 'อัศวินปืนครก (Iron Vanguard)',
            'description' => 'พลังชีวิตและเกราะหนาที่สุด ทนทานต่อแรงระเบิดและเจาะหลุมลึก',
            'hp'          => 1500,
            'atk'         => 115,
            'def'         => 95,
            'agi'         => 26,
            'luk'         => 22,
            'color'       => '#ef4444',
        ],
        'mage' => [
            'id'          => 'mage',
            'name'        => 'จอมเวทอาร์เคน (Arcane Bombardier)',
            'description' => 'พลังโจมตีเวทและคริติคอลรุนแรง ปิดเกมไวในเทิร์นเดียว',
            'hp'          => 1050,
            'atk'         => 155,
            'def'         => 48,
            'agi'         => 34,
            'luk'         => 42,
            'color'       => '#8b5cf6',
        ],
        'ranger' => [
            'id'          => 'ranger',
            'name'        => 'พรานสายลม (Wind Ranger)',
            'description' => 'ค่า AGI สูงสุด ค่า Delay ต่ำมาก ได้เทิร์นถี่และหลบหลีกเก่ง',
            'hp'          => 1120,
            'atk'         => 122,
            'def'         => 52,
            'agi'         => 55,
            'luk'         => 36,
            'color'       => '#10b981',
        ],
    ];
}

switch ($action) {
    case 'classes':
        jsonResponse([
            'ok'      => true,
            'classes' => array_values(getClassTemplates()),
            'slots'   => EQUIPMENT_SLOTS,
        ]);
        break;

    case 'profile':
        handleProfile($pdo);
        break;

    case 'create':
        handleCreateCharacter($pdo);
        break;

    case 'allocate_stat':
        handleAllocateStat($pdo);
        break;

    case 'customize':
        handleCustomize($pdo);
        break;

    case 'change_class':
        handleChangeClass($pdo);
        break;

    case 'change_skin':
        handleChangeSkin($pdo);
        break;

    case 'leaderboard':
        handleLeaderboard($pdo);
        break;

    default:
        jsonError('Unknown character action', 404);
}

function buildEquipmentSlotMap(array $equippedItems): array
{
    $slotMap = [];
    foreach (EQUIPMENT_SLOTS as $slot) {
        $slotMap[$slot] = null;
    }
    foreach ($equippedItems as $item) {
        $slot = (string)($item['equip_slot'] ?? '');
        if ($slot !== '' && array_key_exists($slot, $slotMap)) {
            $slotMap[$slot] = $item;
        }
    }
    return $slotMap;
}

function handleProfile(PDO $pdo): void
{
    $char = requireCharacter($pdo);
    $stats = computeCharacterFullStats($pdo, $char);
    $slotMap = buildEquipmentSlotMap($stats['equipped_items']);

    jsonResponse([
        'ok'        => true,
        'character' => array_merge($char, [
            'exp_next' => expRequiredForLevel((int)$char['level']),
            'stats'    => $stats,
            'slots'    => $slotMap,
        ]),
    ]);
}

function handleCreateCharacter(PDO $pdo): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonError('Method not allowed', 405);
    }

    $user = requireAuth($pdo);
    $existing = getCharacterByUserId($pdo, (int)$user['id']);
    if ($existing) {
        jsonError('บัญชีนี้มีตัวละครอยู่แล้ว', 409);
    }

    $input = readJsonInput();
    $name = trim((string)($input['name'] ?? ''));
    $classType = (string)($input['class_type'] ?? 'gunner');
    $gender = (string)($input['gender'] ?? 'male');
    $skinColor = (string)($input['skin_color'] ?? '#f1c27d');
    $hairStyle = (int)($input['hair_style'] ?? 1);
    $hairColor = (string)($input['hair_color'] ?? '#3b2f2f');

    $nameLen = mb_strlen($name, 'UTF-8');
    if ($nameLen < 2 || $nameLen > 20) {
        jsonError('ชื่อตัวละครต้องมีความยาว 2-20 ตัวอักษร');
    }
    if (preg_match('/[<>"\'\\\\\/]/', $name)) {
        jsonError('ชื่อตัวละครมีอักขระต้องห้าม');
    }

    $templates = getClassTemplates();
    if (!isset($templates[$classType])) {
        jsonError('สายอาชีพไม่ถูกต้อง');
    }
    if (!in_array($gender, ['male', 'female'], true)) {
        $gender = 'male';
    }
    if (!preg_match('/^#[0-9a-fA-F]{6}$/', $skinColor)) {
        $skinColor = '#f1c27d';
    }
    if (!preg_match('/^#[0-9a-fA-F]{6}$/', $hairColor)) {
        $hairColor = '#3b2f2f';
    }
    $hairStyle = max(1, min(6, $hairStyle));

    // Check duplicate character name
    $dupStmt = $pdo->prepare("SELECT id FROM characters WHERE name = ? LIMIT 1");
    $dupStmt->execute([$name]);
    if ($dupStmt->fetch()) {
        jsonError('ชื่อตัวละครนี้ถูกใช้งานแล้ว กรุณาเลือกชื่ออื่น', 409);
    }

    $tpl = $templates[$classType];
    ploEnsureStarterSchemas($pdo);
    $starterCfg = ploLoadStarterConfig($pdo);

    $pdo->beginTransaction();
    try {
        $ins = $pdo->prepare("
            INSERT INTO characters (
                user_id, name, class_type, gender, skin_color, hair_style, hair_color,
                level, exp, gold, gems, hp, atk, def, agi, luk, stat_points
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 5)
        ");
        $ins->execute([
            (int)$user['id'],
            $name,
            $classType,
            $gender,
            $skinColor,
            $hairStyle,
            $hairColor,
            (int)$starterCfg['starter_gold'],
            (int)$starterCfg['starter_diamonds'],
            $tpl['hp'],
            $tpl['atk'],
            $tpl['def'],
            $tpl['agi'],
            $tpl['luk'],
        ]);
        $charId = (int)$pdo->lastInsertId();

        ploApplyStarterConfig($pdo, $charId, $classType);

        $pdo->commit();

        $char = getCharacterByUserId($pdo, (int)$user['id']);
        $stats = computeCharacterFullStats($pdo, $char);
        $slotMap = buildEquipmentSlotMap($stats['equipped_items']);

        jsonResponse([
            'ok'        => true,
            'message'   => 'สร้างตัวละครสำเร็จ! ยินดีต้อนรับสู่ Pixel Legends Online',
            'character' => array_merge($char, [
                'exp_next' => expRequiredForLevel((int)$char['level']),
                'stats'    => $stats,
                'slots'    => $slotMap,
            ]),
        ], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonError('สร้างตัวละครไม่สำเร็จ: ' . $e->getMessage(), 500);
    }
}

function handleAllocateStat(PDO $pdo): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonError('Method not allowed', 405);
    }

    $char = requireCharacter($pdo);
    $input = readJsonInput();
    $stat = (string)($input['stat'] ?? '');
    $amount = max(1, (int)($input['amount'] ?? 1));

    $allowed = [
        'hp'  => ['column' => 'hp',  'gain' => 30],
        'atk' => ['column' => 'atk', 'gain' => 3],
        'def' => ['column' => 'def', 'gain' => 3],
        'agi' => ['column' => 'agi', 'gain' => 2],
        'luk' => ['column' => 'luk', 'gain' => 2],
    ];
    if (!isset($allowed[$stat])) {
        jsonError('ค่าสถานะไม่ถูกต้อง');
    }

    $pdo->beginTransaction();
    try {
        $lockStmt = $pdo->prepare("SELECT * FROM characters WHERE id = ? FOR UPDATE");
        $lockStmt->execute([(int)$char['id']]);
        $locked = $lockStmt->fetch();

        if (!$locked || (int)$locked['stat_points'] < $amount) {
            $pdo->rollBack();
            jsonError('แต้มสถานะคงเหลือไม่เพียงพอ');
        }

        $col = $allowed[$stat]['column'];
        $gain = $allowed[$stat]['gain'] * $amount;

        $upd = $pdo->prepare("UPDATE characters SET {$col} = {$col} + ?, stat_points = stat_points - ? WHERE id = ?");
        $upd->execute([$gain, $amount, (int)$char['id']]);
        $pdo->commit();

        $updated = getCharacterByUserId($pdo, (int)$locked['user_id']);
        $stats = computeCharacterFullStats($pdo, $updated);

        jsonResponse([
            'ok'        => true,
            'message'   => "อัปเกรด {$stat} +{$gain} สำเร็จ",
            'character' => array_merge($updated, [
                'exp_next' => expRequiredForLevel((int)$updated['level']),
                'stats'    => $stats,
                'slots'    => buildEquipmentSlotMap($stats['equipped_items']),
            ]),
        ]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonError('ไม่สามารถอัปเกรดค่าสถานะได้: ' . $e->getMessage(), 500);
    }
}

function handleCustomize(PDO $pdo): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonError('Method not allowed', 405);
    }

    $char = requireCharacter($pdo);
    $input = readJsonInput();

    $gender = in_array(($input['gender'] ?? $char['gender']), ['male', 'female'], true)
        ? (string)($input['gender'] ?? $char['gender'])
        : $char['gender'];

    $skinColor = (string)($input['skin_color'] ?? $char['skin_color']);
    if (!preg_match('/^#[0-9a-fA-F]{6}$/', $skinColor)) {
        $skinColor = $char['skin_color'];
    }

    $hairColor = (string)($input['hair_color'] ?? $char['hair_color']);
    if (!preg_match('/^#[0-9a-fA-F]{6}$/', $hairColor)) {
        $hairColor = $char['hair_color'];
    }

    $hairStyle = max(1, min(6, (int)($input['hair_style'] ?? $char['hair_style'])));

    $validBodies = ['body_villager', 'body_knight', 'body_wizard'];
    $validHeads = ['head_hero', 'head_knight', 'head_wizard'];
    $validWeapons = ['axe', 'cannon', 'staff'];

    $fashionBody = in_array(($input['fashion_body'] ?? ($char['fashion_body'] ?? 'body_villager')), $validBodies, true)
        ? (string)($input['fashion_body'] ?? $char['fashion_body'])
        : ($char['fashion_body'] ?? 'body_villager');
    $fashionHead = in_array(($input['fashion_head'] ?? ($char['fashion_head'] ?? 'head_hero')), $validHeads, true)
        ? (string)($input['fashion_head'] ?? $char['fashion_head'])
        : ($char['fashion_head'] ?? 'head_hero');
    $fashionWeapon = in_array(($input['fashion_weapon'] ?? ($char['fashion_weapon'] ?? 'cannon')), $validWeapons, true)
        ? (string)($input['fashion_weapon'] ?? $char['fashion_weapon'])
        : ($char['fashion_weapon'] ?? 'cannon');

    $stmt = $pdo->prepare("UPDATE characters SET gender = ?, skin_color = ?, hair_style = ?, hair_color = ?, fashion_body = ?, fashion_head = ?, fashion_weapon = ? WHERE id = ?");
    $stmt->execute([$gender, $skinColor, $hairStyle, $hairColor, $fashionBody, $fashionHead, $fashionWeapon, (int)$char['id']]);

    $updated = getCharacterByUserId($pdo, (int)$char['user_id']);
    $stats = computeCharacterFullStats($pdo, $updated);

    jsonResponse([
        'ok'        => true,
        'message'   => 'อัปเดตรูปลักษณ์ตัวละครแล้ว',
        'character' => array_merge($updated, [
            'exp_next' => expRequiredForLevel((int)$updated['level']),
            'stats'    => $stats,
            'slots'    => buildEquipmentSlotMap($stats['equipped_items']),
        ]),
    ]);
}

function handleChangeClass(PDO $pdo): void
{
    $char = requireCharacter($pdo);
    $input = readJsonInput();
    $allowed = ['tank', 'swordsman', 'mage', 'support', 'assassin'];
    $heroClass = strtolower(trim((string)($input['hero_class'] ?? 'swordsman')));
    if (!in_array($heroClass, $allowed, true)) {
        jsonError('อาชีพที่เลือกไม่ถูกต้อง (รองรับ: tank, swordsman, mage, support, assassin)', 400);
    }
    $heroSkin = trim((string)($input['hero_skin'] ?? ('hero_' . $heroClass)));
    if ($heroSkin === '' || strlen($heroSkin) > 64) {
        $heroSkin = 'hero_' . $heroClass;
    }

    $pdo->prepare("UPDATE characters SET hero_class = ?, hero_skin = ? WHERE id = ?")
        ->execute([$heroClass, $heroSkin, (int)$char['id']]);
    try {
        $pdo->prepare("UPDATE users SET hero_class = ?, hero_skin = ? WHERE id = ?")
            ->execute([$heroClass, $heroSkin, (int)$char['user_id']]);
    } catch (Throwable $e) {
        // Non-fatal if users column differs
    }

    $updated = getCharacterByUserId($pdo, (int)$char['user_id']);
    $stats = computeCharacterFullStats($pdo, $updated);
    jsonResponse([
        'ok'        => true,
        'success'   => true,
        'message'   => 'เปลี่ยนอาชีพผู้กล้าเรียบร้อยแล้ว!',
        'character' => array_merge($updated, [
            'exp_next' => expRequiredForLevel((int)$updated['level']),
            'stats'    => $stats,
            'slots'    => buildEquipmentSlotMap($stats['equipped_items']),
        ]),
    ]);
}

function handleChangeSkin(PDO $pdo): void
{
    $char = requireCharacter($pdo);
    $input = readJsonInput();
    $heroSkin = trim((string)($input['hero_skin'] ?? ''));
    if ($heroSkin === '' || !preg_match('/^(hero_[a-z_]+|skin_\d{2,3})$/', $heroSkin)) {
        jsonError('รหัสสกินไม่ถูกต้อง', 400);
    }

    $unlocked = [];
    if (!empty($char['unlocked_skins'])) {
        $dec = json_decode((string)$char['unlocked_skins'], true);
        if (is_array($dec)) $unlocked = $dec;
    }
    if (!in_array($heroSkin, $unlocked, true)) {
        $unlocked[] = $heroSkin;
    }
    $unlockedJson = json_encode(array_values($unlocked), JSON_UNESCAPED_UNICODE);

    $pdo->prepare("UPDATE characters SET hero_skin = ?, unlocked_skins = ? WHERE id = ?")
        ->execute([$heroSkin, $unlockedJson, (int)$char['id']]);
    try {
        $pdo->prepare("UPDATE users SET hero_skin = ?, unlocked_skins = ? WHERE id = ?")
            ->execute([$heroSkin, $unlockedJson, (int)$char['user_id']]);
    } catch (Throwable $e) {
        // Non-fatal
    }

    $updated = getCharacterByUserId($pdo, (int)$char['user_id']);
    $stats = computeCharacterFullStats($pdo, $updated);
    jsonResponse([
        'ok'        => true,
        'success'   => true,
        'message'   => 'เปลี่ยนสกินตัวละครเรียบร้อยแล้ว!',
        'character' => array_merge($updated, [
            'exp_next' => expRequiredForLevel((int)$updated['level']),
            'stats'    => $stats,
            'slots'    => buildEquipmentSlotMap($stats['equipped_items']),
        ]),
    ]);
}

function handleLeaderboard(PDO $pdo): void
{
    $stmt = $pdo->query("
        SELECT c.id, c.name, c.class_type, c.level, c.power_rating, c.wins, c.losses, g.tag AS guild_tag
        FROM characters c
        LEFT JOIN guilds g ON g.id = c.guild_id
        ORDER BY c.power_rating DESC, c.level DESC
        LIMIT 20
    ");
    jsonResponse([
        'ok'          => true,
        'leaderboard' => $stmt->fetchAll(),
    ]);
}
