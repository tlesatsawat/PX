<?php
/**
 * Pixel Legends Online - Phase 4: Item Catalog, Pixel Art Sprite & Procedural Generator API
 */

declare(strict_types=1);

require_once __DIR__ . '/auth.php';

const ITEM_ALLOWED_TYPES = [
    'weapon', 'armor', 'helmet', 'boots', 'wings', 'accessory',
    'eye', 'face', 'necklace', 'bracelet', 'ring',
    'stone_enhance', 'stone_socket', 'consumable', 'material', 'pet_egg',
];
const ITEM_ALLOWED_RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'ancient'];

/**
 * Validate and sanitize sprite Base64 Data URL or asset path.
 */
function itemsSanitizeSprite(?string $raw): ?string
{
    if ($raw === null) {
        return null;
    }
    $trimmed = trim($raw);
    if ($trimmed === '') {
        return null;
    }
    if (strlen($trimmed) > 1572864) {
        throw new InvalidArgumentException('ข้อมูลรูปภาพ Pixel Art มีขนาดใหญ่เกินไป (สูงสุด 1.5MB)');
    }
    if (preg_match('/^data:image\/(png|webp|gif);base64,[A-Za-z0-9+\/=]+$/', $trimmed)) {
        return $trimmed;
    }
    if (preg_match('/^[A-Za-z0-9_.\-\/]+\.(png|webp|gif|svg)$/i', $trimmed) && strpos($trimmed, '..') === false) {
        return $trimmed;
    }
    throw new InvalidArgumentException('รูปแบบรูปภาพสไปรท์ไม่ถูกต้อง (รองรับ Data URL PNG/WebP/GIF)');
}

/**
 * Build a procedural 16x16 pixel grid matching item type and rarity palette.
 *
 * @return array<int, array<int, string|null>>
 */
function itemsGenerateProceduralPixelGrid(string $type, string $rarity): array
{
    $palettes = [
        'common'    => ['#94a3b8', '#cbd5e1', '#475569', '#78350f', '#e2e8f0'],
        'uncommon'  => ['#10b981', '#6ee7b7', '#065f46', '#78350f', '#d1fae5'],
        'rare'      => ['#3b82f6', '#93c5fd', '#1e3a8a', '#92400e', '#dbeafe'],
        'epic'      => ['#a855f7', '#d8b4fe', '#581c87', '#f59e0b', '#f3e8ff'],
        'legendary' => ['#f59e0b', '#fde047', '#b45309', '#dc2626', '#fef9c3'],
        'ancient'   => ['#f43f5e', '#fda4af', '#881337', '#fbbf24', '#ffe4e6'],
    ];
    $pal = $palettes[$rarity] ?? $palettes['common'];
    [$main, $highlight, $shadow, $accent, $glow] = $pal;

    $grid = array_fill(0, 16, array_fill(0, 16, null));
    $set = static function (int $x, int $y, string $color) use (&$grid): void {
        if ($x >= 0 && $x < 16 && $y >= 0 && $y < 16) {
            $grid[$y][$x] = $color;
        }
    };

    if ($type === 'weapon') {
        // Diagonal pixel sword/blade with glowing tip and crossguard
        for ($i = 2; $i <= 10; $i++) {
            $x = 13 - $i;
            $y = $i;
            $set($x, $y, $main);
            $set($x - 1, $y, $highlight);
            $set($x, $y + 1, $shadow);
        }
        $set(12, 2, $glow);
        $set(13, 2, $highlight);
        $set(13, 3, $glow);
        // Crossguard & hilt
        for ($d = -2; $d <= 2; $d++) {
            $set(4 + $d, 11 + $d, $accent);
        }
        $set(3, 12, $shadow);
        $set(2, 13, $accent);
        $set(1, 14, $glow);
    } elseif ($type === 'armor') {
        // Chestplate silhouette (symmetric)
        $rows = [
            3 => [4, 5, 10, 11],
            4 => [3, 4, 5, 6, 9, 10, 11, 12],
            5 => [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
            6 => [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
            7 => [4, 5, 6, 7, 8, 9, 10, 11],
            8 => [4, 5, 6, 7, 8, 9, 10, 11],
            9 => [4, 5, 6, 7, 8, 9, 10, 11],
            10 => [5, 6, 7, 8, 9, 10],
            11 => [5, 6, 7, 8, 9, 10],
            12 => [4, 5, 6, 9, 10, 11],
        ];
        foreach ($rows as $y => $xs) {
            foreach ($xs as $x) {
                $color = ($x <= 4 || $y <= 4) ? $highlight : (($x >= 11 || $y >= 11) ? $shadow : $main);
                $set($x, $y, $color);
            }
        }
        $set(7, 6, $glow);
        $set(8, 6, $glow);
        $set(7, 7, $accent);
        $set(8, 7, $accent);
    } elseif ($type === 'helmet') {
        for ($y = 3; $y <= 11; $y++) {
            for ($x = 4; $x <= 11; $x++) {
                if ($y === 3 && ($x === 4 || $x === 11)) {
                    continue;
                }
                if ($y >= 8 && $y <= 10 && $x >= 6 && $x <= 9) {
                    $set($x, $y, '#0f172a');
                } else {
                    $set($x, $y, $x < 7 ? $highlight : ($x > 9 ? $shadow : $main));
                }
            }
        }
        $set(7, 2, $glow);
        $set(8, 2, $accent);
    } elseif ($type === 'boots') {
        for ($y = 4; $y <= 12; $y++) {
            for ($x = 4; $x <= 8; $x++) {
                $set($x, $y, $x === 4 ? $highlight : $main);
            }
        }
        for ($y = 10; $y <= 12; $y++) {
            for ($x = 8; $x <= 12; $x++) {
                $set($x, $y, $y === 12 ? $shadow : $main);
            }
        }
        $set(5, 4, $accent);
        $set(6, 4, $accent);
        $set(7, 4, $glow);
    } elseif ($type === 'accessory') {
        // Ring / amulet with center gem
        for ($y = 4; $y <= 12; $y++) {
            for ($x = 4; $x <= 11; $x++) {
                $dist = abs($x - 7.5) + abs($y - 8.5);
                if ($dist >= 3.0 && $dist <= 4.5) {
                    $set($x, $y, $y < 8 ? $highlight : $accent);
                }
            }
        }
        $set(7, 4, $glow);
        $set(8, 4, $glow);
        $set(7, 5, $main);
        $set(8, 5, $main);
    } elseif ($type === 'consumable') {
        // Magic Potion Flask
        for ($x = 6; $x <= 9; $x++) {
            $set($x, 2, '#92400e');
            $set($x, 3, '#cbd5e1');
            $set($x, 4, '#e2e8f0');
        }
        for ($y = 5; $y <= 13; $y++) {
            $half = $y <= 6 ? 2 : ($y >= 12 ? 3 : 4);
            for ($x = 7 - $half; $x <= 8 + $half; $x++) {
                $isBorder = ($x === 7 - $half || $x === 8 + $half || $y === 13);
                if ($isBorder) {
                    $set($x, $y, '#cbd5e1');
                } elseif ($y >= 8) {
                    $set($x, $y, ($x <= 6 && $y <= 10) ? $glow : $main);
                } else {
                    $set($x, $y, 'rgba(226,232,240,0.45)');
                }
            }
        }
    } elseif ($type === 'wings') {
        // Symmetric Pixel Art Angel / Feather Wings
        for ($side = -1; $side <= 1; $side += 2) {
            $cx = 7.5;
            $spans = [4 => 4, 5 => 5, 6 => 5, 7 => 4, 8 => 4, 9 => 3, 10 => 2];
            foreach ($spans as $y => $len) {
                for ($d = 1; $d <= $len; $d++) {
                    $x = (int) round($cx + $side * $d);
                    $col = ($d === $len) ? $glow : (($y >= 9) ? $shadow : $main);
                    $set($x, $y, $col);
                }
            }
        }
        $set(7, 6, $highlight);
        $set(8, 6, $highlight);
    } else {
        // Crystal / Material shard
        $coords = [
            4 => [7, 8],
            5 => [6, 7, 8, 9],
            6 => [5, 6, 7, 8, 9, 10],
            7 => [4, 5, 6, 7, 8, 9, 10, 11],
            8 => [4, 5, 6, 7, 8, 9, 10, 11],
            9 => [5, 6, 7, 8, 9, 10],
            10 => [6, 7, 8, 9],
            11 => [7, 8],
        ];
        foreach ($coords as $y => $xs) {
            foreach ($xs as $x) {
                $set($x, $y, $x <= 7 ? $highlight : ($y >= 9 ? $shadow : $main));
            }
        }
        $set(7, 6, $glow);
        $set(7, 7, $glow);
    }

    return $grid;
}

/**
 * Generate procedural item attributes, Thai/Fantasy name, and pixel grid.
 *
 * @return array<string, mixed>
 */
function itemsBuildProcedural(string $requestedType = '', string $requestedRarity = ''): array
{
    $type = in_array($requestedType, ITEM_ALLOWED_TYPES, true)
        ? $requestedType
        : ITEM_ALLOWED_TYPES[array_rand(ITEM_ALLOWED_TYPES)];

    $rarity = in_array($requestedRarity, ITEM_ALLOWED_RARITIES, true)
        ? $requestedRarity
        : ITEM_ALLOWED_RARITIES[array_rand(ITEM_ALLOWED_RARITIES)];

    $rarityScale = [
        'common'    => 1.0,
        'uncommon'  => 1.7,
        'rare'      => 2.8,
        'epic'      => 4.5,
        'legendary' => 7.5,
        'ancient'   => 12.0,
    ];
    $scale = $rarityScale[$rarity] ?? 1.0;

    $prefixes = [
        'common'    => ['เหล็กกล้า', 'ฝึกหัด', 'ธรรมดา', 'ทนทาน'],
        'uncommon'  => ['คมกริบ', 'พายุหมุน', 'วายุ', 'เสริมแกร่ง'],
        'rare'      => ['อัศวิน', 'จันทรา', 'เพลิงฟ้า', 'แสงเงิน'],
        'epic'      => ['มังกรดำ', 'สุริยัน', 'รัตติกาล', 'อสูรคลั่ง'],
        'legendary' => ['จักรพรรดิ', 'เทพเจ้า', 'ดาราจักร', 'นิรันดร์กาล'],
        'ancient'   => ['บรรพกาล', 'ปฐมบท', 'จักรวาลไร้สิ้นสุด', 'อาณาจักรสาบสูญ'],
    ];

    $bases = [
        'weapon'        => ['ดาบยาว', 'เคียวพิฆาต', 'คทาเวท', 'ธนูพายุ', 'หอกมังกร'],
        'armor'         => ['เกราะอก', 'เสื้อคลุมเวท', 'เกราะเกล็ด', 'ชุดนักรบ'],
        'helmet'        => ['หมวกเกราะ', 'มงกุฎนักปราชญ์', 'หน้ากากเงา', 'หมวกปีก'],
        'boots'         => ['รองเท้าบูท', 'เกราะขา', 'รองเท้าสายลม', 'สนับแข้ง'],
        'wings'         => ['ปีกขนนก', 'ปีกเทวทูต', 'ปีกมังกร', 'ปีกแสงดาว'],
        'accessory'     => ['แหวนพลัง', 'สร้อยคอศิลา', 'เครื่องราง', 'ต่างหูเวท'],
        'eye'           => ['แว่นตานักสืบ', 'โมโนเคิล', 'แว่นอัศวิน'],
        'face'          => ['หน้ากากโอนิ', 'ผ้าปิดหน้าเงา', 'หน้ากากเหล็ก'],
        'necklace'      => ['สร้อยคอกล้า', 'จี้ทับทิม', 'สร้อยเวท'],
        'bracelet'      => ['กำไลเหล็ก', 'กำไลสายฟ้า', 'กำไลมังกร'],
        'ring'          => ['แหวนนำโชค', 'แหวนจักรพรรดิ', 'แหวนศิลา'],
        'stone_enhance' => ['หินตีบวก', 'ศิลาเสริมแกร่ง', 'หินอสูรตีเหล็ก'],
        'stone_socket'  => ['อัญมณีเจาะรู', 'พลอยเสริมพลัง', 'คริสตัลธาตุ'],
        'consumable'    => ['น้ำยาฟื้นฟู', 'ยาชูกำลัง', 'เอลิกเซอร์', 'โอสถศักดิ์สิทธิ์'],
        'material'      => ['ผลึกเวทมนตร์', 'แร่มิธริล', 'แกนพลังงาน', 'เศษศิลาโบราณ'],
        'pet_egg'       => ['ไข่สัตว์เลี้ยง', 'ศิลาอัญเชิญสหาย', 'ไข่มังกรน้อย'],
    ];

    $suffixes = [
        'common'    => ['แห่งการเริ่มต้น', 'รุ่นมาตรฐาน'],
        'uncommon'  => ['แห่งนักเดินทาง', 'แห่งความเร็ว'],
        'rare'      => ['แห่งผู้พิทักษ์', 'แห่งแสงดาว'],
        'epic'      => ['แห่งจอมราชันย์', 'แห่งสายฟ้า'],
        'legendary' => ['แห่งตำนาน', 'ผู้พิชิตสวรรค์'],
        'ancient'   => ['แห่งจุดกำเนิดโลก', 'เหนือกาลเวลา'],
    ];

    $pList = $prefixes[$rarity];
    $bList = $bases[$type];
    $sList = $suffixes[$rarity];
    $name = sprintf(
        '%s%s %s',
        $bList[array_rand($bList)],
        $pList[array_rand($pList)],
        $sList[array_rand($sList)]
    );

    $atk = 0;
    $def = 0;
    $hp = 0;
    $agi = 0;
    $luk = 0;
    $crit = 0.0;
    $maxStack = 1;

    if ($type === 'weapon') {
        $atk = (int) round(random_int(8, 16) * $scale);
        $agi = (int) round(random_int(1, 5) * $scale);
        $crit = round(min(35.0, random_int(2, 8) * ($scale * 0.45)), 2);
    } elseif ($type === 'armor') {
        $def = (int) round(random_int(7, 15) * $scale);
        $hp = (int) round(random_int(25, 60) * $scale);
    } elseif ($type === 'helmet') {
        $def = (int) round(random_int(4, 10) * $scale);
        $hp = (int) round(random_int(15, 40) * $scale);
        $luk = (int) round(random_int(1, 4) * $scale);
    } elseif ($type === 'boots') {
        $def = (int) round(random_int(3, 8) * $scale);
        $agi = (int) round(random_int(4, 10) * $scale);
    } elseif ($type === 'wings') {
        $atk = (int) round(random_int(5, 12) * $scale);
        $agi = (int) round(random_int(6, 14) * $scale);
        $hp = (int) round(random_int(20, 50) * $scale);
        $crit = round(min(20.0, random_int(1, 5) * ($scale * 0.35)), 2);
    } elseif ($type === 'accessory') {
        $atk = (int) round(random_int(2, 6) * $scale);
        $agi = (int) round(random_int(2, 6) * $scale);
        $luk = (int) round(random_int(3, 9) * $scale);
        $crit = round(min(25.0, random_int(1, 6) * ($scale * 0.4)), 2);
    } elseif ($type === 'consumable') {
        $hp = (int) round(random_int(40, 100) * $scale);
        $maxStack = 99;
    } else {
        $maxStack = 999;
    }

    $priceCoins = (int) round((random_int(80, 220)) * ($scale * 1.4));
    $priceGems = in_array($rarity, ['epic', 'legendary', 'ancient'], true)
        ? (int) round(random_int(5, 25) * ($scale * 0.6))
        : 0;

    $rarityTh = [
        'common' => 'ธรรมดา',
        'uncommon' => 'ไม่ธรรมดา',
        'rare' => 'หายาก',
        'epic' => 'มหากาพย์',
        'legendary' => 'ตำนาน',
        'ancient' => 'บรรพกาล',
    ][$rarity];

    $description = sprintf(
        'ไอเทมระดับ%sที่ถูกหลอมขึ้นด้วยพลังลึกลับ ช่วยเสริมความแข็งแกร่งให้ผู้ครอบครองในสมรภูมิ Pixel Legends',
        $rarityTh
    );

    return [
        'name' => $name,
        'type' => $type,
        'rarity' => $rarity,
        'description' => $description,
        'atk_bonus' => $atk,
        'def_bonus' => $def,
        'hp_bonus' => $hp,
        'agi_bonus' => $agi,
        'luk_bonus' => $luk,
        'crit_rate' => $crit,
        'price_coins' => $priceCoins,
        'price_gems' => $priceGems,
        'max_stack' => $maxStack,
        'is_tradeable' => 1,
        'is_shop_visible' => 1,
        'pixel_grid' => itemsGenerateProceduralPixelGrid($type, $rarity),
    ];
}

/**
 * Normalize item payload from request input.
 *
 * @param array<string, mixed> $input
 * @return array<string, mixed>
 */
function itemsValidatePayload(array $input): array
{
    $name = trim((string) ($input['name'] ?? ''));
    if ($name === '' || mb_strlen($name) > 120) {
        throw new InvalidArgumentException('กรุณาระบุชื่อไอเทม (1-120 ตัวอักษร)');
    }

    $type = (string) ($input['type'] ?? 'weapon');
    if (!in_array($type, ITEM_ALLOWED_TYPES, true)) {
        throw new InvalidArgumentException('ประเภทไอเทมไม่ถูกต้อง');
    }

    $rarity = (string) ($input['rarity'] ?? 'common');
    if (!in_array($rarity, ITEM_ALLOWED_RARITIES, true)) {
        throw new InvalidArgumentException('ระดับความหายากไม่ถูกต้อง');
    }

    $spriteData = itemsSanitizeSprite(isset($input['sprite_data']) ? (string) $input['sprite_data'] : null);
    $wearSprite = itemsSanitizeSprite(isset($input['wear_sprite']) ? (string) $input['wear_sprite'] : null);

    $weaponConfigJson = null;
    if ($type === 'weapon' && isset($input['weapon_config']) && is_array($input['weapon_config'])) {
        $wc = $input['weapon_config'];
        $allowedStyles = ['bullet', 'throw_spin', 'magic_orb'];
        $allowedTrails = ['smoke_sparks', 'slash_sparks', 'arcane_sparkles', 'flame_trail'];
        $allowedImpacts = ['standard', 'heavy_crater', 'deep_slash', 'arcane_wave', 'flame_burst'];
        $bulletSprite = itemsSanitizeSprite(isset($wc['bullet_sprite']) ? (string) $wc['bullet_sprite'] : null);
        $cleanWc = [
            'shoot_style' => in_array((string)($wc['shoot_style'] ?? 'bullet'), $allowedStyles, true) ? (string)$wc['shoot_style'] : 'bullet',
            'trail_effect' => in_array((string)($wc['trail_effect'] ?? 'smoke_sparks'), $allowedTrails, true) ? (string)$wc['trail_effect'] : 'smoke_sparks',
            'spin_speed' => max(0, min(60, (int)($wc['spin_speed'] ?? 0))),
            'impact_effect' => in_array((string)($wc['impact_effect'] ?? 'standard'), $allowedImpacts, true) ? (string)$wc['impact_effect'] : 'standard',
            'hide_hand_on_fly' => !empty($wc['hide_hand_on_fly']) ? 1 : 0,
            'bullet_sprite' => $bulletSprite,
        ];
        $weaponConfigJson = json_encode($cleanWc, JSON_UNESCAPED_UNICODE);
    }

    return [
        'name' => $name,
        'type' => $type,
        'rarity' => $rarity,
        'description' => trim((string) ($input['description'] ?? '')),
        'atk_bonus' => max(0, (int) ($input['atk_bonus'] ?? 0)),
        'def_bonus' => max(0, (int) ($input['def_bonus'] ?? 0)),
        'hp_bonus' => max(0, (int) ($input['hp_bonus'] ?? 0)),
        'agi_bonus' => max(0, (int) ($input['agi_bonus'] ?? 0)),
        'luk_bonus' => max(0, (int) ($input['luk_bonus'] ?? 0)),
        'crit_rate' => round(max(0.0, min(100.0, (float) ($input['crit_rate'] ?? 0))), 2),
        'price_coins' => max(0, (int) ($input['price_coins'] ?? 100)),
        'price_gems' => max(0, (int) ($input['price_gems'] ?? 0)),
        'max_stack' => max(1, min(9999, (int) ($input['max_stack'] ?? 1))),
        'max_buy_per_tx' => max(1, min(999, (int) ($input['max_buy_per_tx'] ?? 99))),
        'is_tradeable' => !empty($input['is_tradeable']) ? 1 : 0,
        'is_shop_visible' => array_key_exists('is_shop_visible', $input) ? (!empty($input['is_shop_visible']) ? 1 : 0) : 1,
        'sprite_data' => $spriteData,
        'wear_sprite' => $wearSprite,
        'weapon_config' => $weaponConfigJson,
    ];
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$action = (string) ($_GET['action'] ?? $_POST['action'] ?? 'list');
$isMutating = $method === 'POST' && $action !== 'generate_procedural';

$admin = adminRequireAuth(['super_admin', 'admin', 'gm', 'moderator'], $isMutating);
$pdo = adminGetPdo();

function itemsMapRowToAdminFormat(array $row): array
{
    $rawCat = (string) ($row['type'] ?? $row['category'] ?? 'material');
    $type = match ($rawCat) {
        'cloth', 'armor' => 'armor',
        'hat', 'helmet' => 'helmet',
        'wing', 'wings' => 'wings',
        'eye' => 'eye',
        'face' => 'face',
        'necklace' => 'necklace',
        'bracelet' => 'bracelet',
        'ring', 'accessory' => 'ring',
        'stone_enhance' => 'stone_enhance',
        'stone_socket' => 'stone_socket',
        'pet_egg', 'pet', 'pet_slot' => 'pet_egg',
        'consumable' => 'consumable',
        'weapon' => 'weapon',
        'boots' => 'boots',
        default => 'material',
    };
    $rarity = (string) ($row['rarity'] ?? 'common');
    return [
        'id' => (int) $row['id'],
        'code' => $row['code'] ?? null,
        'name' => (string) $row['name'],
        'type' => $type,
        'raw_category' => $rawCat,
        'rarity' => $rarity,
        'description' => (string) ($row['description'] ?? ''),
        'atk_bonus' => (int) ($row['atk_bonus'] ?? $row['base_atk'] ?? 0),
        'def_bonus' => (int) ($row['def_bonus'] ?? $row['base_def'] ?? 0),
        'hp_bonus' => (int) ($row['hp_bonus'] ?? $row['base_hp'] ?? 0),
        'agi_bonus' => (int) ($row['agi_bonus'] ?? $row['base_agi'] ?? 0),
        'luk_bonus' => (int) ($row['luk_bonus'] ?? $row['base_luk'] ?? 0),
        'crit_rate' => (float) ($row['crit_rate'] ?? 0),
        'price_coins' => (int) ($row['price_coins'] ?? $row['buy_gold'] ?? 0),
        'price_gems' => (int) ($row['price_gems'] ?? $row['buy_gems'] ?? 0),
        'max_stack' => (int) ($row['max_stack'] ?? (in_array($rawCat, ['stone_enhance', 'stone_socket', 'consumable', 'material'], true) ? 99 : 1)),
        'is_tradeable' => (int) ($row['is_tradeable'] ?? 1),
        'is_shop_visible' => (int) ($row['is_shop_visible'] ?? $row['is_shop'] ?? 1),
        'sprite_data' => $row['sprite_data'] ?? $row['pixel_sprite'] ?? null,
        'wear_sprite' => $row['wear_sprite'] ?? null,
        'weapon_config' => !empty($row['weapon_config']) ? (json_decode((string) $row['weapon_config'], true) ?: null) : null,
        'max_buy_per_tx' => max(1, (int) ($row['max_buy_per_tx'] ?? 99)),
        'created_at' => $row['created_at'] ?? null,
    ];
}

function itemsMapAdminTypeToDbCategory(string $type): string
{
    return match ($type) {
        'weapon' => 'weapon',
        'armor', 'boots' => 'cloth',
        'helmet' => 'hat',
        'wings' => 'wing',
        'eye' => 'eye',
        'face' => 'face',
        'necklace' => 'necklace',
        'bracelet' => 'bracelet',
        'ring', 'accessory' => 'ring',
        'stone_enhance' => 'stone_enhance',
        'stone_socket' => 'stone_socket',
        'pet_egg' => 'pet_egg',
        'consumable' => 'consumable',
        default => 'material',
    };
}

try {
    $itemCols = adminGetColumns($pdo, 'items');
    $isDbPhpSchema = in_array('category', $itemCols, true) && !in_array('type', $itemCols, true);

    if ($isDbPhpSchema) {
        try {
            if (!in_array('pixel_sprite', $itemCols, true)) {
                $pdo->exec('ALTER TABLE items ADD COLUMN pixel_sprite MEDIUMTEXT NULL');
                $itemCols[] = 'pixel_sprite';
            }
            if (!in_array('wear_sprite', $itemCols, true)) {
                $pdo->exec('ALTER TABLE items ADD COLUMN wear_sprite MEDIUMTEXT NULL');
                $itemCols[] = 'wear_sprite';
            }
            if (!in_array('weapon_config', $itemCols, true)) {
                $pdo->exec('ALTER TABLE items ADD COLUMN weapon_config TEXT NULL');
                $itemCols[] = 'weapon_config';
            }
            if (!in_array('max_buy_per_tx', $itemCols, true)) {
                $pdo->exec('ALTER TABLE items ADD COLUMN max_buy_per_tx INT NOT NULL DEFAULT 99');
                $itemCols[] = 'max_buy_per_tx';
            }
            $pdo->exec("ALTER TABLE items MODIFY COLUMN rarity ENUM('common','uncommon','rare','epic','legendary','ancient') NOT NULL DEFAULT 'common'");
        } catch (Throwable $migErr) {
            // Non-fatal if already migrated or restricted
        }
    }
    $hasPixelSpriteCol = in_array('pixel_sprite', $itemCols, true);
    $hasWearSpriteCol = in_array('wear_sprite', $itemCols, true);
    $hasWeaponConfigCol = in_array('weapon_config', $itemCols, true);
    $hasMaxBuyCol = in_array('max_buy_per_tx', $itemCols, true);

    if ($isDbPhpSchema && $hasPixelSpriteCol && in_array($action, ['list', 'get'], true)) {
        try {
            $missing = (int) $pdo->query("SELECT COUNT(*) FROM items WHERE pixel_sprite IS NULL OR pixel_sprite = ''")->fetchColumn();
            if ($missing > 0) {
                $knownCodes = [
                    'wpn_brass_cannon', 'wpn_iron_mortar', 'wpn_crimson_bazooka', 'wpn_arcane_grimoire', 'wpn_dragon_slayer',
                    'hat_leather_cap', 'hat_iron_helm', 'hat_shadow_crown',
                    'cloth_novice_robe', 'cloth_obsidian_mail', 'cloth_phoenix_vest',
                    'eye_scout_goggles', 'eye_crimson_monocle', 'face_bandit_mask', 'face_oni_mask',
                    'wing_feather_light', 'wing_angel_flame',
                    'neck_silver_pendant', 'neck_heart_ruby', 'brac_steel_band', 'brac_lightning',
                    'ring_lucky_clover', 'ring_emperor_gold',
                    'stone_enhance_basic', 'stone_atk_1', 'stone_def_1', 'stone_agi_1', 'stone_luk_1',
                    'cons_hp_potion', 'cons_lucky_charm',
                ];
                $upd = $pdo->prepare(
                    $hasWearSpriteCol
                        ? "UPDATE items SET pixel_sprite = ?, wear_sprite = COALESCE(NULLIF(wear_sprite, ''), ?) WHERE code = ? AND (pixel_sprite IS NULL OR pixel_sprite = '')"
                        : "UPDATE items SET pixel_sprite = ? WHERE code = ? AND (pixel_sprite IS NULL OR pixel_sprite = '')"
                );
                foreach ($knownCodes as $kc) {
                    $pxPath = "assets/sprites/items/{$kc}.png";
                    if ($hasWearSpriteCol) {
                        $wrPath = preg_match('/^(wpn_|hat_|cloth_|wing_)/', $kc) === 1 ? "assets/sprites/items/wear_{$kc}.png" : null;
                        $upd->execute([$pxPath, $wrPath, $kc]);
                    } else {
                        $upd->execute([$pxPath, $kc]);
                    }
                }
            }
        } catch (Throwable $bfErr) {
            // Ignore backfill errors
        }
    }

    if ($action === 'list' && $method === 'GET') {
        $q = trim((string) ($_GET['q'] ?? ''));
        $type = trim((string) ($_GET['type'] ?? ''));
        $rarity = trim((string) ($_GET['rarity'] ?? ''));

        $where = [];
        $params = [];

        if ($q !== '') {
            $where[] = "(name LIKE ? OR COALESCE(description, '') LIKE ?)";
            $like = '%' . $q . '%';
            $params[] = $like;
            $params[] = $like;
        }
        if ($type !== '' && in_array($type, ITEM_ALLOWED_TYPES, true)) {
            if ($isDbPhpSchema) {
                $catList = match ($type) {
                    'weapon' => ['weapon'],
                    'armor', 'boots' => ['cloth'],
                    'helmet' => ['hat'],
                    'wings' => ['wing'],
                    'eye' => ['eye'],
                    'face' => ['face'],
                    'necklace' => ['necklace'],
                    'bracelet' => ['bracelet'],
                    'ring' => ['ring'],
                    'accessory' => ['ring', 'necklace', 'bracelet', 'eye', 'face'],
                    'stone_enhance' => ['stone_enhance'],
                    'stone_socket' => ['stone_socket'],
                    'pet_egg' => ['pet_egg'],
                    'consumable' => ['consumable'],
                    'material' => ['material'],
                    default => [$type],
                };
                $ph = implode(',', array_fill(0, count($catList), '?'));
                $where[] = "category IN ({$ph})";
                array_push($params, ...$catList);
            } else {
                $where[] = 'type = ?';
                $params[] = $type;
            }
        }
        if ($rarity !== '' && in_array($rarity, ITEM_ALLOWED_RARITIES, true)) {
            $where[] = 'rarity = ?';
            $params[] = $rarity;
        }

        $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';
        $stmt = $pdo->prepare("SELECT * FROM items {$whereSql} ORDER BY id DESC");
        $stmt->execute($params);
        $mapped = array_map('itemsMapRowToAdminFormat', $stmt->fetchAll());

        adminJsonResponse([
            'success' => true,
            'items' => $mapped,
        ]);
    }

    if ($action === 'asset_list' && $method === 'GET') {
        $rootDir = dirname(__DIR__, 2);
        $folders = ['items', 'weapons', 'pets', 'body', 'head'];
        $assets = [];
        foreach ($folders as $sub) {
            $dir = $rootDir . '/assets/sprites/' . $sub;
            if (!is_dir($dir)) continue;
            $files = @scandir($dir) ?: [];
            foreach ($files as $f) {
                if ($f === '.' || $f === '..' || !preg_match('/\.(png|webp|gif)$/i', $f)) continue;
                $assets[] = [
                    'group' => $sub,
                    'name' => $f,
                    'path' => 'assets/sprites/' . $sub . '/' . $f,
                ];
            }
        }
        adminJsonResponse([
            'success' => true,
            'assets' => $assets,
        ]);
    }

    if ($action === 'get' && $method === 'GET') {
        $id = (int) ($_GET['id'] ?? 0);
        if ($id <= 0) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบ ID ไอเทม'], 400);
        }

        $stmt = $pdo->prepare('SELECT * FROM items WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $item = $stmt->fetch();
        if (!$item) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบไอเทมนี้ในระบบ'], 404);
        }

        adminJsonResponse(['success' => true, 'item' => itemsMapRowToAdminFormat($item)]);
    }

    if ($action === 'generate_procedural') {
        $input = $method === 'POST' ? adminReadInput() : $_GET;
        $type = trim((string) ($input['type'] ?? ''));
        $rarity = trim((string) ($input['rarity'] ?? ''));

        $generated = itemsBuildProcedural($type, $rarity);
        adminJsonResponse([
            'success' => true,
            'generated' => $generated,
        ]);
    }

    if ($action === 'create' && $method === 'POST') {
        if (!in_array($admin['role'], ['super_admin', 'admin', 'gm'], true)) {
            adminJsonResponse(['success' => false, 'error' => 'สิทธิ์ของคุณไม่สามารถสร้างไอเทมได้'], 403);
        }

        $input = adminReadInput();
        $data = itemsValidatePayload($input);

        $pdo->beginTransaction();
        try {
            if ($isDbPhpSchema) {
                $dbCat = itemsMapAdminTypeToDbCategory($data['type']);
                $code = 'adm_' . preg_replace('/[^a-z0-9_]/', '', strtolower($data['type'])) . '_' . bin2hex(random_bytes(4));
                if ($hasPixelSpriteCol) {
                    $stmt = $pdo->prepare(
                        'INSERT INTO items (code, name, description, category, rarity, base_atk, base_def, base_agi, base_luk, base_hp,
                                            crit_rate, buy_gold, buy_gems, sell_gold, is_shop, pixel_sprite)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                    );
                    $stmt->execute([
                        $code,
                        $data['name'],
                        $data['description'],
                        $dbCat,
                        $data['rarity'],
                        $data['atk_bonus'],
                        $data['def_bonus'],
                        $data['agi_bonus'],
                        $data['luk_bonus'],
                        $data['hp_bonus'],
                        $data['crit_rate'],
                        $data['price_coins'],
                        $data['price_gems'],
                        (int) floor($data['price_coins'] * 0.3),
                        $data['is_shop_visible'],
                        $data['sprite_data'],
                    ]);
                } else {
                    $stmt = $pdo->prepare(
                        'INSERT INTO items (code, name, description, category, rarity, base_atk, base_def, base_agi, base_luk, base_hp,
                                            crit_rate, buy_gold, buy_gems, sell_gold, is_shop)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                    );
                    $stmt->execute([
                        $code,
                        $data['name'],
                        $data['description'],
                        $dbCat,
                        $data['rarity'],
                        $data['atk_bonus'],
                        $data['def_bonus'],
                        $data['agi_bonus'],
                        $data['luk_bonus'],
                        $data['hp_bonus'],
                        $data['crit_rate'],
                        $data['price_coins'],
                        $data['price_gems'],
                        (int) floor($data['price_coins'] * 0.3),
                        $data['is_shop_visible'],
                    ]);
                }
            } else {
                $stmt = $pdo->prepare(
                    'INSERT INTO items (name, type, rarity, description, atk_bonus, def_bonus, hp_bonus,
                                        agi_bonus, luk_bonus, crit_rate, price_coins, price_gems,
                                        max_stack, is_tradeable, is_shop_visible, sprite_data, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)'
                );
                $stmt->execute([
                    $data['name'],
                    $data['type'],
                    $data['rarity'],
                    $data['description'],
                    $data['atk_bonus'],
                    $data['def_bonus'],
                    $data['hp_bonus'],
                    $data['agi_bonus'],
                    $data['luk_bonus'],
                    $data['crit_rate'],
                    $data['price_coins'],
                    $data['price_gems'],
                    $data['max_stack'],
                    $data['is_tradeable'],
                    $data['is_shop_visible'],
                    $data['sprite_data'],
                ]);
            }
            $itemId = (int) $pdo->lastInsertId();
            if ($itemId > 0) {
                if ($hasWearSpriteCol) {
                    $pdo->prepare('UPDATE items SET wear_sprite = ? WHERE id = ?')->execute([$data['wear_sprite'], $itemId]);
                }
                if ($hasWeaponConfigCol) {
                    $pdo->prepare('UPDATE items SET weapon_config = ? WHERE id = ?')->execute([$data['weapon_config'], $itemId]);
                }
                if ($hasMaxBuyCol) {
                    $pdo->prepare('UPDATE items SET max_buy_per_tx = ? WHERE id = ?')->execute([$data['max_buy_per_tx'], $itemId]);
                }
            }

            $adminStmt = $pdo->prepare(
                'INSERT INTO admin_items (item_id, name, type, rarity, description, atk_bonus, def_bonus, hp_bonus,
                                          agi_bonus, luk_bonus, crit_rate, price_coins, price_gems,
                                          max_stack, is_tradeable, is_shop_visible, sprite_data, created_by, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)'
            );
            $adminStmt->execute([
                $itemId,
                $data['name'],
                $data['type'],
                $data['rarity'],
                $data['description'],
                $data['atk_bonus'],
                $data['def_bonus'],
                $data['hp_bonus'],
                $data['agi_bonus'],
                $data['luk_bonus'],
                $data['crit_rate'],
                $data['price_coins'],
                $data['price_gems'],
                $data['max_stack'],
                $data['is_tradeable'],
                $data['is_shop_visible'],
                $data['sprite_data'],
                $admin['id'],
            ]);

            $pdo->commit();
        } catch (Throwable $txErr) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $txErr;
        }

        adminLogAction($pdo, $admin['id'], $admin['username'], 'create_item', 'item', (string) $itemId, [
            'name' => $data['name'],
            'type' => $data['type'],
            'rarity' => $data['rarity'],
            'has_sprite' => $data['sprite_data'] !== null,
        ]);

        adminJsonResponse([
            'success' => true,
            'message' => 'สร้างไอเทม ' . $data['name'] . ' และบันทึกลงคลังเกมเรียบร้อยแล้ว',
            'item_id' => $itemId,
        ], 201);
    }

    if ($action === 'update' && $method === 'POST') {
        if (!in_array($admin['role'], ['super_admin', 'admin', 'gm'], true)) {
            adminJsonResponse(['success' => false, 'error' => 'สิทธิ์ของคุณไม่สามารถแก้ไขไอเทมได้'], 403);
        }

        $input = adminReadInput();
        $itemId = (int) ($input['id'] ?? 0);
        if ($itemId <= 0) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบ ID ไอเทมที่ต้องการแก้ไข'], 400);
        }

        $check = $pdo->prepare('SELECT id, name FROM items WHERE id = ? LIMIT 1');
        $check->execute([$itemId]);
        $existing = $check->fetch();
        if (!$existing) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบไอเทมนี้ในระบบ'], 404);
        }

        $data = itemsValidatePayload($input);

        $pdo->beginTransaction();
        try {
            if ($isDbPhpSchema) {
                $dbCat = itemsMapAdminTypeToDbCategory($data['type']);
                if ($hasPixelSpriteCol) {
                    $stmt = $pdo->prepare(
                        'UPDATE items
                         SET name = ?, category = ?, rarity = ?, description = ?, base_atk = ?, base_def = ?, base_hp = ?,
                             base_agi = ?, base_luk = ?, crit_rate = ?, buy_gold = ?, buy_gems = ?, is_shop = ?, pixel_sprite = ?
                         WHERE id = ?'
                    );
                    $stmt->execute([
                        $data['name'],
                        $dbCat,
                        $data['rarity'],
                        $data['description'],
                        $data['atk_bonus'],
                        $data['def_bonus'],
                        $data['hp_bonus'],
                        $data['agi_bonus'],
                        $data['luk_bonus'],
                        $data['crit_rate'],
                        $data['price_coins'],
                        $data['price_gems'],
                        $data['is_shop_visible'],
                        $data['sprite_data'],
                        $itemId,
                    ]);
                } else {
                    $stmt = $pdo->prepare(
                        'UPDATE items
                         SET name = ?, category = ?, rarity = ?, description = ?, base_atk = ?, base_def = ?, base_hp = ?,
                             base_agi = ?, base_luk = ?, crit_rate = ?, buy_gold = ?, buy_gems = ?, is_shop = ?
                         WHERE id = ?'
                    );
                    $stmt->execute([
                        $data['name'],
                        $dbCat,
                        $data['rarity'],
                        $data['description'],
                        $data['atk_bonus'],
                        $data['def_bonus'],
                        $data['hp_bonus'],
                        $data['agi_bonus'],
                        $data['luk_bonus'],
                        $data['crit_rate'],
                        $data['price_coins'],
                        $data['price_gems'],
                        $data['is_shop_visible'],
                        $itemId,
                    ]);
                }
            } else {
                $stmt = $pdo->prepare(
                    'UPDATE items
                     SET name = ?, type = ?, rarity = ?, description = ?, atk_bonus = ?, def_bonus = ?, hp_bonus = ?,
                         agi_bonus = ?, luk_bonus = ?, crit_rate = ?, price_coins = ?, price_gems = ?,
                         max_stack = ?, is_tradeable = ?, is_shop_visible = ?, sprite_data = ?, updated_at = CURRENT_TIMESTAMP
                     WHERE id = ?'
                );
                $stmt->execute([
                    $data['name'],
                    $data['type'],
                    $data['rarity'],
                    $data['description'],
                    $data['atk_bonus'],
                    $data['def_bonus'],
                    $data['hp_bonus'],
                    $data['agi_bonus'],
                    $data['luk_bonus'],
                    $data['crit_rate'],
                    $data['price_coins'],
                    $data['price_gems'],
                    $data['max_stack'],
                    $data['is_tradeable'],
                    $data['is_shop_visible'],
                    $data['sprite_data'],
                    $itemId,
                ]);
            }

            $mirrorCheck = $pdo->prepare('SELECT id FROM admin_items WHERE item_id = ? LIMIT 1');
            if ($hasWearSpriteCol) {
                $pdo->prepare('UPDATE items SET wear_sprite = ? WHERE id = ?')->execute([$data['wear_sprite'], $itemId]);
            }
            if ($hasWeaponConfigCol) {
                $pdo->prepare('UPDATE items SET weapon_config = ? WHERE id = ?')->execute([$data['weapon_config'], $itemId]);
            }
            if ($hasMaxBuyCol) {
                $pdo->prepare('UPDATE items SET max_buy_per_tx = ? WHERE id = ?')->execute([$data['max_buy_per_tx'], $itemId]);
            }
            $mirrorCheck->execute([$itemId]);
            if ($mirrorCheck->fetchColumn()) {
                $pdo->prepare(
                    'UPDATE admin_items
                     SET name = ?, type = ?, rarity = ?, description = ?, atk_bonus = ?, def_bonus = ?, hp_bonus = ?,
                         agi_bonus = ?, luk_bonus = ?, crit_rate = ?, price_coins = ?, price_gems = ?,
                         max_stack = ?, is_tradeable = ?, is_shop_visible = ?, sprite_data = ?, updated_at = CURRENT_TIMESTAMP
                     WHERE item_id = ?'
                )->execute([
                    $data['name'],
                    $data['type'],
                    $data['rarity'],
                    $data['description'],
                    $data['atk_bonus'],
                    $data['def_bonus'],
                    $data['hp_bonus'],
                    $data['agi_bonus'],
                    $data['luk_bonus'],
                    $data['crit_rate'],
                    $data['price_coins'],
                    $data['price_gems'],
                    $data['max_stack'],
                    $data['is_tradeable'],
                    $data['is_shop_visible'],
                    $data['sprite_data'],
                    $itemId,
                ]);
            } else {
                $pdo->prepare(
                    'INSERT INTO admin_items (item_id, name, type, rarity, description, atk_bonus, def_bonus, hp_bonus,
                                              agi_bonus, luk_bonus, crit_rate, price_coins, price_gems,
                                              max_stack, is_tradeable, is_shop_visible, sprite_data, created_by, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)'
                )->execute([
                    $itemId,
                    $data['name'],
                    $data['type'],
                    $data['rarity'],
                    $data['description'],
                    $data['atk_bonus'],
                    $data['def_bonus'],
                    $data['hp_bonus'],
                    $data['agi_bonus'],
                    $data['luk_bonus'],
                    $data['crit_rate'],
                    $data['price_coins'],
                    $data['price_gems'],
                    $data['max_stack'],
                    $data['is_tradeable'],
                    $data['is_shop_visible'],
                    $data['sprite_data'],
                    $admin['id'],
                ]);
            }

            $pdo->commit();
        } catch (Throwable $txErr) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $txErr;
        }

        adminLogAction($pdo, $admin['id'], $admin['username'], 'update_item', 'item', (string) $itemId, [
            'name' => $data['name'],
            'type' => $data['type'],
            'rarity' => $data['rarity'],
        ]);

        adminJsonResponse([
            'success' => true,
            'message' => 'อัปเดตไอเทม ' . $data['name'] . ' สำเร็จ',
            'item_id' => $itemId,
        ]);
    }

    if ($action === 'delete' && $method === 'POST') {
        if (!in_array($admin['role'], ['super_admin', 'admin'], true)) {
            adminJsonResponse(['success' => false, 'error' => 'เฉพาะ Admin หรือ Super Admin เท่านั้นที่ลบไอเทมได้'], 403);
        }

        $input = adminReadInput();
        $itemId = (int) ($input['id'] ?? 0);
        if ($itemId <= 0) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบ ID ไอเทมที่ต้องการลบ'], 400);
        }

        $check = $pdo->prepare('SELECT id, name FROM items WHERE id = ? LIMIT 1');
        $check->execute([$itemId]);
        $item = $check->fetch();
        if (!$item) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบไอเทมนี้ในระบบ'], 404);
        }

        $pdo->beginTransaction();
        try {
            if (adminTableExists($pdo, 'character_items')) {
                $pdo->prepare('DELETE FROM character_items WHERE item_id = ?')->execute([$itemId]);
            }
            if (adminTableExists($pdo, 'player_inventory')) {
                $pdo->prepare('DELETE FROM player_inventory WHERE item_id = ?')->execute([$itemId]);
            }
            $pdo->prepare('DELETE FROM admin_items WHERE item_id = ?')->execute([$itemId]);
            $pdo->prepare('DELETE FROM items WHERE id = ?')->execute([$itemId]);
            $pdo->commit();
        } catch (Throwable $txErr) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $txErr;
        }

        adminLogAction($pdo, $admin['id'], $admin['username'], 'delete_item', 'item', (string) $itemId, [
            'name' => $item['name'],
        ]);

        adminJsonResponse([
            'success' => true,
            'message' => 'ลบไอเทม ' . $item['name'] . ' ออกจากระบบเรียบร้อยแล้ว',
        ]);
    }

    adminJsonResponse(['success' => false, 'error' => 'ไม่พบคำสั่งที่ต้องการใน items API'], 400);
} catch (InvalidArgumentException $e) {
    adminJsonResponse(['success' => false, 'error' => $e->getMessage()], 400);
} catch (Throwable $e) {
    adminJsonResponse(['success' => false, 'error' => 'เกิดข้อผิดพลาด: ' . $e->getMessage()], 500);
}
