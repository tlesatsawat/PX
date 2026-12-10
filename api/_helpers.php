<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/db.php';

function ploMapCategoryToSlot(string $category): string
{
    return match (strtolower($category)) {
        'weapon' => 'weapon',
        'hat', 'helmet' => 'helmet',
        'cloth', 'armor' => 'armor',
        'bracelet', 'gloves' => 'gloves',
        'boots' => 'boots',
        'ring', 'ring1' => 'ring1',
        'ring2' => 'ring2',
        'necklace' => 'necklace',
        'wing', 'wings' => 'wings',
        'eye', 'face', 'title' => 'title',
        'pet_egg', 'pet', 'pet_slot' => 'pet_slot',
        default => '',
    };
}

function ploMapCategoryToType(string $category, string $code = ''): string
{
    $cat = strtolower($category);
    $c = strtolower($code);
    if ($cat === 'stone_enhance') {
        if (str_contains($c, 'lucky')) return 'lucky_stone';
        if (str_contains($c, 'protect')) return 'protect_stone';
        if (str_contains($c, 'shield')) return 'shield_stone';
        return 'enhance_stone';
    }
    if ($cat === 'stone_socket') {
        return 'gem';
    }
    if ($cat === 'consumable') {
        if (str_contains($c, 'lucky') || str_contains($c, 'charm')) return 'protect_stone';
        return 'consumable';
    }
    return ploMapCategoryToSlot($cat) ?: $cat;
}

function ploGetEnhanceMultipliers(PDO $pdo): array
{
    static $cache = null;
    if ($cache !== null) {
        return $cache;
    }
    $map = [0 => 1.0];
    try {
        foreach ($pdo->query('SELECT level, stat_multiplier FROM enhance_rates')->fetchAll() as $r) {
            $map[(int)$r['level']] = (float)$r['stat_multiplier'];
        }
    } catch (Throwable $e) {
    }
    $cache = $map;
    return $map;
}

function ploFormatItemRow(array $row, array $multMap = [], array $stoneMap = []): array
{
    $category = (string)($row['category'] ?? 'material');
    $code = (string)($row['code'] ?? '');
    $slotType = ploMapCategoryToSlot($category);
    $equipSlot = (string)($row['equip_slot'] ?? '');
    if ($equipSlot !== '') {
        $mapped = ploMapCategoryToSlot($equipSlot);
        $equipSlot = $mapped !== '' ? $mapped : $equipSlot;
    }

    $enh = (int)($row['enhance_level'] ?? 0);
    $mult = $multMap[$enh] ?? (1.0 + $enh * 0.12);

    $baseHp = (int)($row['base_hp'] ?? 0);
    $baseAtk = (int)($row['base_atk'] ?? 0);
    $baseDef = (int)($row['base_def'] ?? 0);
    $baseAgi = (int)($row['base_agi'] ?? 0);
    $baseLuk = (int)($row['base_luk'] ?? 0);
    $baseCrit = (float)($row['crit_rate'] ?? 0);

    $refAtk = (int)($row['refine_atk'] ?? 0);
    $refDef = (int)($row['refine_def'] ?? 0);
    $refAgi = (int)($row['refine_agi'] ?? 0);
    $refLuk = (int)($row['refine_luk'] ?? 0);

    $compHp = (int)round($baseHp * $mult);
    $compAtk = (int)round($baseAtk * $mult) + $refAtk;
    $compDef = (int)round($baseDef * $mult) + $refDef;
    $compAgi = (int)round($baseAgi * $mult) + $refAgi;
    $compLuk = (int)($row['base_luk'] ?? 0 ? round($baseLuk * $mult) : 0) + $refLuk;
    $compCrit = $baseCrit;

    $sockets = [];
    for ($i = 1; $i <= 3; $i++) {
        $col = "socket_{$i}";
        $sid = (int)($row[$col] ?? 0);
        if ($sid > 0 && isset($stoneMap[$sid])) {
            $st = $stoneMap[$sid];
            $compHp += (int)$st['base_hp'];
            $compAtk += (int)$st['base_atk'];
            $compDef += (int)$st['base_def'];
            $compAgi += (int)$st['base_agi'];
            $compLuk += (int)$st['base_luk'];
            $compCrit += (float)$st['crit_rate'];
            $sockets[] = [
                'slot_index' => $i,
                'is_unlocked' => 1,
                'gem_item_id' => $sid,
                'gem_name' => $st['name'],
                'gem_rarity' => $st['rarity'],
            ];
        } else {
            $sockets[] = [
                'slot_index' => $i,
                'is_unlocked' => $i <= 1 ? 1 : ($enh >= ($i * 3) ? 1 : 0),
                'gem_item_id' => null,
                'gem_name' => null,
            ];
        }
    }

    $refine = ($refAtk || $refDef || $refAgi || $refLuk) ? [
        'crit' => round($refAtk * 0.2, 1),
        'penetration' => round($refAtk * 0.3, 1),
        'dodge' => round($refAgi * 0.2, 1),
        'accuracy' => round($refLuk * 0.2, 1),
        'lifesteal' => round($refDef * 0.1, 1),
    ] : null;

    $shopCat = match ($category) {
        'weapon' => 'weapon',
        'hat', 'cloth', 'bracelet' => 'armor',
        'stone_enhance', 'stone_socket' => 'stone',
        'consumable' => 'consumable',
        'wing', 'eye', 'face', 'necklace', 'ring', 'pet_egg' => 'fashion',
        default => $category,
    };

    return [
        'id' => (int)$row['id'],
        'item_id' => (int)($row['item_id'] ?? $row['id']),
        'code' => $code,
        'name' => (string)$row['name'],
        'description' => (string)($row['description'] ?? ''),
        'category' => $shopCat,
        'raw_category' => $category,
        'type' => ploMapCategoryToType($category, $code),
        'slot_type' => $slotType,
        'equip_slot' => $equipSlot,
        'rarity' => (string)($row['rarity'] ?? 'common'),
        'quantity' => (int)($row['quantity'] ?? 1),
        'is_equipped' => (int)($row['is_equipped'] ?? 0),
        'enhance_level' => $enh,
        'refine_atk' => $refAtk,
        'refine_def' => $refDef,
        'refine_agi' => $refAgi,
        'refine_luk' => $refLuk,
        'is_locked' => (int)($row['is_locked'] ?? 0),
        'bag_slot' => isset($row['bag_slot']) ? (int)$row['bag_slot'] : null,
        'min_level' => (int)($row['min_level'] ?? 1),
        'price_coins' => (int)($row['buy_gold'] ?? 0),
        'price_gems' => (int)($row['buy_gems'] ?? 0),
        'buy_gold' => (int)($row['buy_gold'] ?? 0),
        'buy_gems' => (int)($row['buy_gems'] ?? 0),
        'sell_price' => (int)($row['sell_gold'] ?? 0),
        'bonus_hp' => $baseHp,
        'bonus_atk' => $baseAtk,
        'bonus_def' => $baseDef,
        'bonus_agi' => $baseAgi,
        'bonus_luk' => $baseLuk,
        'bonus_crit' => $baseCrit,
        'icon_color' => (string)($row['icon_color'] ?? '#f59e0b'),
        'pixel_sprite' => $row['pixel_sprite'] ?? null,
        'wear_sprite' => $row['wear_sprite'] ?? null,
        'weapon_config' => !empty($row['weapon_config']) ? (json_decode((string)$row['weapon_config'], true) ?: null) : null,
        'max_buy_per_tx' => max(1, (int)($row['max_buy_per_tx'] ?? 99)),
        'refine' => $refine,
        'sockets' => $sockets,
        'computed_stats' => [
            'hp' => $compHp,
            'atk' => $compAtk,
            'def' => $compDef,
            'agi' => $compAgi,
            'luk' => $compLuk,
            'crit' => round($compCrit, 2),
        ],
    ];
}

function ploBuildCharacterBundle(PDO $pdo, array $char): array
{
    $charId = (int)$char['id'];
    $fullStats = computeCharacterFullStats($pdo, $char);
    $multMap = ploGetEnhanceMultipliers($pdo);

    $stmt = $pdo->prepare("
        SELECT ci.*, i.code, i.name, i.description, i.category, i.rarity,
               i.base_atk, i.base_def, i.base_agi, i.base_luk, i.base_hp,
               i.crit_rate, i.dodge_rate, i.lifesteal_rate,
               i.buy_gold, i.buy_gems, i.sell_gold, i.icon_color, i.pixel_sprite, i.wear_sprite, i.weapon_config, i.max_buy_per_tx, i.min_level
        FROM character_items ci
        JOIN items i ON i.id = ci.item_id
        WHERE ci.character_id = ?
        ORDER BY ci.is_equipped DESC, COALESCE(ci.bag_slot, ci.id) ASC, ci.id ASC
    ");
    $stmt->execute([$charId]);
    $rawRows = $stmt->fetchAll();

    $stoneIds = [];
    foreach ($rawRows as $r) {
        for ($i = 1; $i <= 3; $i++) {
            $sid = (int)($r["socket_{$i}"] ?? 0);
            if ($sid > 0) $stoneIds[] = $sid;
        }
    }
    $stoneMap = [];
    if ($stoneIds) {
        $stoneIds = array_values(array_unique($stoneIds));
        $ph = implode(',', array_fill(0, count($stoneIds), '?'));
        $sStmt = $pdo->prepare("SELECT * FROM items WHERE id IN ({$ph})");
        $sStmt->execute($stoneIds);
        foreach ($sStmt->fetchAll() as $st) {
            $stoneMap[(int)$st['id']] = $st;
        }
    }

    $items = [];
    $equipped = [];
    $bag = [];
    foreach ($rawRows as $r) {
        $formatted = ploFormatItemRow($r, $multMap, $stoneMap);
        $items[] = $formatted;
        if ((int)$formatted['is_equipped'] === 1) {
            $slotKey = $formatted['equip_slot'] ?: $formatted['slot_type'];
            if ($slotKey === 'ring1' && isset($equipped['ring1']) && !isset($equipped['ring2'])) {
                $slotKey = 'ring2';
            }
            $equipped[$slotKey] = $formatted;
        } else {
            $bag[] = $formatted;
        }
    }

    $guildName = null;
    if (!empty($fullStats['guild']['name'])) {
        $guildName = $fullStats['guild']['name'];
    }

    $frontendChar = array_merge($char, [
        'coins' => (int)$char['gold'],
        'gold' => (int)$char['gold'],
        'gems' => (int)$char['gems'],
        'energy' => (int)($char['energy'] ?? 100),
        'max_energy' => (int)($char['max_energy'] ?? 100),
        'bag_slots' => (int)($char['bag_slots'] ?? 40),
        'combat_power' => (int)$fullStats['power_rating'],
        'power' => (int)$fullStats['power_rating'],
        'guild_name' => $guildName,
        'exp_next' => expRequiredForLevel((int)$char['level']),
    ]);

    $frontendStats = array_merge($fullStats, [
        'hp' => $fullStats['total_hp'],
        'atk' => $fullStats['total_atk'],
        'def' => $fullStats['total_def'],
        'agi' => $fullStats['total_agi'],
        'luk' => $fullStats['total_luk'],
        'crit' => $fullStats['crit_rate'],
        'combat_power' => $fullStats['power_rating'],
    ]);

    return [
        'character' => $frontendChar,
        'equipped' => $equipped,
        'bag' => $bag,
        'items' => $items,
        'stats' => $frontendStats,
        'capacity' => [
            'used' => count($bag),
            'max' => max(20, (int)($char['bag_slots'] ?? 40)),
        ],
    ];
}
