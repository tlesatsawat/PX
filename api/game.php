<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

// Exact BoomZ / DDTank Physics & World Constants (identical to js/game.js)
const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;
const PITFALL_Y = 700.0;
const MAX_MOVE_PER_TURN = 680.0; // Naturally bounded by 1.5 Mana per 10px (100 Mana)
const MAX_CLIMB_HEIGHT = 12;
const POWER_MULTIPLIER = 11.5;
const GRAVITY = 480.0;
const WIND_MULTIPLIER = 28.0;
const SIM_DT = 1.0 / 240.0;
const MAX_SIM_TIME = 12.0;
const CHAR_HITBOX_RADIUS = 20.0;
const CHAR_HITBOX_OFFSET_Y = -20.0;
const MUZZLE_OFFSET_X = 16.0;
const MUZZLE_OFFSET_Y = -24.0;

/**
 * Send JSON response and terminate.
 */
function jsonResponse(array $data, int $statusCode = 200): void
{
    http_response_code($statusCode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Bootstrap PDO database connection from Phase 1 config if present, or fallback constants/env.
 */
function getGamePdo(): PDO
{
    static $cachedPdo = null;
    if ($cachedPdo instanceof PDO) {
        return $cachedPdo;
    }

    $candidates = [
        __DIR__ . '/../config/db.php',
        __DIR__ . '/../config/database.php',
        __DIR__ . '/../includes/db.php',
        __DIR__ . '/../includes/config.php',
        __DIR__ . '/../db.php',
        __DIR__ . '/../config.php',
    ];

    foreach ($candidates as $file) {
        if (is_file($file)) {
            require_once $file;
        }
    }

    if (isset($GLOBALS['pdo']) && $GLOBALS['pdo'] instanceof PDO) {
        $cachedPdo = $GLOBALS['pdo'];
        return $cachedPdo;
    }
    if (isset($GLOBALS['conn']) && $GLOBALS['conn'] instanceof PDO) {
        $cachedPdo = $GLOBALS['conn'];
        return $cachedPdo;
    }
    if (function_exists('getDB')) {
        $db = getDB();
        if ($db instanceof PDO) {
            $cachedPdo = $db;
            return $cachedPdo;
        }
    }
    if (function_exists('getPDO')) {
        $db = getPDO();
        if ($db instanceof PDO) {
            $cachedPdo = $db;
            return $cachedPdo;
        }
    }

    $host = defined('DB_HOST') ? DB_HOST : (getenv('DB_HOST') ?: '127.0.0.1');
    $name = defined('DB_NAME') ? DB_NAME : (getenv('DB_NAME') ?: 'boomz_game');
    $user = defined('DB_USER') ? DB_USER : (getenv('DB_USER') ?: 'root');
    $pass = defined('DB_PASS') ? DB_PASS : (getenv('DB_PASS') ?: '');
    $charset = defined('DB_CHARSET') ? DB_CHARSET : 'utf8mb4';

    $dsn = "mysql:host={$host};dbname={$name};charset={$charset}";
    $cachedPdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    return $cachedPdo;
}

/**
 * Parse JSON body + POST/GET parameters uniformly.
 */
function getRequestData(): array
{
    $data = array_merge($_GET, $_POST);
    $raw = file_get_contents('php://input');
    if (is_string($raw) && $raw !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            $data = array_merge($data, $decoded);
        }
    }
    return $data;
}

function tableExists(PDO $pdo, string $tableName): bool
{
    static $cache = [];
    if (array_key_exists($tableName, $cache)) {
        return $cache[$tableName];
    }
    $stmt = $pdo->prepare('SHOW TABLES LIKE ?');
    $stmt->execute([$tableName]);
    $cache[$tableName] = (bool)$stmt->fetchColumn();
    return $cache[$tableName];
}

function getTableColumns(PDO $pdo, string $tableName): array
{
    static $cache = [];
    if (isset($cache[$tableName])) {
        return $cache[$tableName];
    }
    if (!tableExists($pdo, $tableName)) {
        $cache[$tableName] = [];
        return [];
    }
    $stmt = $pdo->query("SHOW COLUMNS FROM `{$tableName}`");
    $cols = [];
    foreach ($stmt->fetchAll() as $row) {
        $cols[$row['Field']] = true;
    }
    $cache[$tableName] = $cols;
    return $cols;
}

/**
 * Normalize map identifier consistently across room.php, game.php, and game.js.
 */
function normalizeMapId($rawMapId): string
{
    $key = strtolower(trim((string)$rawMapId));
    $aliases = [
        '1' => 'green_valley',
        'forest' => 'green_valley',
        'valley' => 'green_valley',
        'green_valley' => 'green_valley',
        '2' => 'canyon_bridge',
        'canyon' => 'canyon_bridge',
        'canyon_bridge' => 'canyon_bridge',
        '3' => 'sky_fortress',
        'fortress' => 'sky_fortress',
        'sky_fortress' => 'sky_fortress',
    ];
    return $aliases[$key] ?? 'green_valley';
}

/**
 * Deterministic terrain surface Y at horizontal pixel X (matches js/game.js 100%).
 */
function getTerrainHeight(string $mapId, float $x): int
{
    $x = max(0.0, min((float)(CANVAS_WIDTH - 1), $x));
    $map = normalizeMapId($mapId);

    if ($map === 'canyon_bridge') {
        $gorge = exp(-pow(($x - 640.0) / 170.0, 2)) * 155.0;
        $y = 430.0 + $gorge - cos($x * 0.011) * 22.0;
    } elseif ($map === 'sky_fortress') {
        $peak = exp(-pow(($x - 640.0) / 120.0, 2)) * 95.0;
        $y = 460.0 - sin($x * 0.008) * 35.0 - $peak + cos($x * 0.02) * 14.0;
    } else {
        $y = 470.0 - sin($x * 0.0055) * 45.0 - cos($x * 0.013) * 24.0 + sin(($x - 640.0) * 0.003) * 18.0;
    }

    $yInt = (int)round($y);
    return max(180, min(660, $yInt));
}

/**
 * Check if pixel (x, y) is solid terrain after subtracting explosion craters from terrain_carves.
 */
function isSolid(string $mapId, float $x, float $y, array $carves): bool
{
    $ix = (int)round($x);
    $iy = (int)round($y);

    if ($ix < 0 || $ix >= CANVAS_WIDTH || $iy < 0 || $iy >= CANVAS_HEIGHT) {
        return false;
    }

    $surfaceY = getTerrainHeight($mapId, (float)$ix);
    if ($iy < $surfaceY) {
        return false;
    }

    foreach ($carves as $carve) {
        $cx = (float)($carve['x'] ?? 0);
        $cy = (float)($carve['y'] ?? 0);
        $cr = (float)($carve['r'] ?? 0);
        if ($cr <= 0.0) {
            continue;
        }
        $dx = $x - $cx;
        $dy = $y - $cy;
        if (($dx * $dx + $dy * $dy) <= ($cr * $cr)) {
            return false;
        }
    }

    return true;
}

/**
 * Find ground Y beneath or slightly above a character at X starting from startY.
 * Returns >= PITFALL_Y if character falls into the abyss.
 */
function findGroundY(string $mapId, float $x, float $startY, array $carves): float
{
    $ix = max(0, min(CANVAS_WIDTH - 1, (int)round($x)));
    $yStart = max(0, (int)floor($startY));

    // If embedded slightly inside solid ground, lift up to MAX_CLIMB_HEIGHT
    if (isSolid($mapId, (float)$ix, (float)$yStart, $carves)) {
        for ($up = 1; $up <= MAX_CLIMB_HEIGHT; $up++) {
            $checkY = $yStart - $up;
            if (!isSolid($mapId, (float)$ix, (float)$checkY, $carves)) {
                return (float)($checkY + 1);
            }
        }
        return (float)$yStart;
    }

    // Otherwise drop down until hitting solid ground or falling into pit
    for ($scanY = $yStart; $scanY < CANVAS_HEIGHT; $scanY++) {
        if (isSolid($mapId, (float)$ix, (float)$scanY, $carves)) {
            return (float)$scanY;
        }
    }

    return (float)CANVAS_HEIGHT;
}

/**
 * Aggregate player total combat stats (base + equipped items).
 */
function getPlayerCombatStats(PDO $pdo, int $userId): array
{
    $stmt = $pdo->prepare('SELECT id, username FROM `users` WHERE `id` = ? LIMIT 1');
    $stmt->execute([$userId]);
    $user = $stmt->fetch() ?: [];

    $char = function_exists('getCharacterByUserId') ? getCharacterByUserId($pdo, $userId) : null;
    if ($char && function_exists('computeCharacterFullStats')) {
        $full = computeCharacterFullStats($pdo, $char);
        $equippedMap = [];
        foreach ($full['equipped_items'] ?? [] as $eq) {
            $slot = (string)($eq['equip_slot'] ?: $eq['category'] ?? '');
            $equippedMap[$slot] = $eq;
        }
        return [
            'user_id' => $userId,
            'username' => (string)($user['username'] ?? ('Player#' . $userId)),
            'display_name' => (string)$char['name'],
            'gender' => (string)($char['gender'] ?? 'male'),
            'class_type' => (string)($char['class_type'] ?? 'gunner'),
            'skin_color' => (string)($char['skin_color'] ?? '#f1c27d'),
            'hair_style' => (int)($char['hair_style'] ?? 1),
            'hair_color' => (string)($char['hair_color'] ?? '#3b2f2f'),
            'fashion_body' => (string)($char['fashion_body'] ?? 'body_villager'),
            'fashion_head' => (string)($char['fashion_head'] ?? 'head_hero'),
            'fashion_weapon' => (string)($char['fashion_weapon'] ?? 'cannon'),
            'equipped' => $equippedMap,
            'level' => max(1, (int)$char['level']),
            'avatar' => 'default',
            'max_hp' => max(500, (int)$full['total_hp']),
            'atk' => max(10, (int)$full['total_atk']),
            'def' => max(0, (int)$full['total_def']),
            'agi' => max(0, (int)$full['total_agi']),
            'luck' => max(0, (int)$full['total_luk']),
            'crit_rate' => (float)$full['crit_rate'],
            'dodge_rate' => (float)$full['dodge_rate'],
            'penetration' => 0.0,
            'lifesteal' => (float)$full['lifesteal_rate'],
        ];
    }

    return [
        'user_id' => $userId,
        'username' => (string)($user['username'] ?? ('Player#' . $userId)),
        'display_name' => (string)($user['username'] ?? ('Player#' . $userId)),
        'level' => 1,
        'avatar' => 'default',
        'max_hp' => 1200,
        'atk' => 120,
        'def' => 60,
        'agi' => 35,
        'luck' => 25,
        'crit_rate' => 8.0,
        'dodge_rate' => 5.0,
        'penetration' => 0.0,
        'lifesteal' => 0.0,
    ];
}

/**
 * Validate and step movement along terrain from current position to client target position.
 * Prevents teleportation and wall-clipping without snapping valid movement back.
 */
function applyValidatedMove(
    string $mapId,
    float $curX,
    float $curY,
    float $targetX,
    float $targetY,
    float $moveUsed,
    array $carves
): array {
    $clampedTargetX = max(24.0, min((float)(CANVAS_WIDTH - 24), $targetX));
    $requestedDelta = $clampedTargetX - $curX;
    $remainingMove = max(0.0, MAX_MOVE_PER_TURN - $moveUsed);

    if (abs($requestedDelta) < 0.01) {
        $settledY = findGroundY($mapId, $curX, $curY, $carves);
        return [
            'x' => round($curX, 2),
            'y' => round($settledY, 2),
            'move_used' => round($moveUsed, 2),
            'fell' => $settledY >= PITFALL_Y,
        ];
    }

    // Clamp distance to remaining turn stamina (with 4px rounding tolerance)
    $maxDist = $remainingMove + 4.0;
    if (abs($requestedDelta) > $maxDist) {
        $clampedTargetX = $curX + ($requestedDelta > 0 ? $remainingMove : -$remainingMove);
    }

    $dir = ($clampedTargetX >= $curX) ? 1.0 : -1.0;
    $steps = (int)floor(abs($clampedTargetX - $curX));
    $simX = $curX;
    $simY = findGroundY($mapId, $simX, $curY, $carves);

    for ($i = 0; $i < $steps; $i++) {
        $nextX = $simX + $dir;
        if ($nextX < 24.0 || $nextX > (float)(CANVAS_WIDTH - 24)) {
            break;
        }

        // Check if terrain blocks higher than MAX_CLIMB_HEIGHT
        $foundSurface = null;
        if (!isSolid($mapId, $nextX, $simY - 1.0, $carves)) {
            // Flat or downhill: scan downward for ground
            $foundSurface = findGroundY($mapId, $nextX, $simY, $carves);
        } else {
            // Uphill: allow climbing up to MAX_CLIMB_HEIGHT pixels
            for ($climb = 1; $climb <= MAX_CLIMB_HEIGHT; $climb++) {
                $testY = $simY - (float)$climb;
                if (!isSolid($mapId, $nextX, $testY - 1.0, $carves)) {
                    $foundSurface = $testY;
                    break;
                }
            }
        }

        if ($foundSurface === null) {
            // Hit a wall steeper than 12px
            break;
        }

        $simX = $nextX;
        $simY = $foundSurface;
        if ($simY >= PITFALL_Y) {
            break;
        }
    }

    // Handle sub-pixel remainder if no wall blocked
    $remainder = abs($clampedTargetX - $curX) - $steps;
    if ($remainder > 0.01 && $simY < PITFALL_Y && abs($simX - ($curX + $dir * $steps)) < 0.5) {
        $finalTryX = max(24.0, min((float)(CANVAS_WIDTH - 24), $simX + $dir * $remainder));
        $tryY = findGroundY($mapId, $finalTryX, $simY, $carves);
        if (($simY - $tryY) <= MAX_CLIMB_HEIGHT) {
            $simX = $finalTryX;
            $simY = $tryY;
        }
    }

    $actualMoved = abs($simX - $curX);
    $newMoveUsed = min(MAX_MOVE_PER_TURN, $moveUsed + $actualMoved);

    return [
        'x' => round($simX, 2),
        'y' => round($simY, 2),
        'move_used' => round($newMoveUsed, 2),
        'fell' => $simY >= PITFALL_Y,
    ];
}

/**
 * Award EXP & Coins to user and handle level ups cleanly across Phase 1 user schema variants.
 */
function grantPlayerRewards(PDO $pdo, int $userId, int $expGain, int $coinGain, bool $isWin = false): array
{
    $stmt = $pdo->prepare('SELECT * FROM `characters` WHERE `user_id` = ? LIMIT 1 FOR UPDATE');
    $stmt->execute([$userId]);
    $char = $stmt->fetch();
    if (!$char) {
        return ['exp_gained' => 0, 'coins_gained' => 0, 'level' => 1, 'leveled_up' => false];
    }

    $level = max(1, (int)$char['level']);
    $exp = max(0, (int)$char['exp']) + $expGain;
    $gold = (int)$char['gold'] + $coinGain;

    $leveledUp = false;
    $need = function_exists('expRequiredForLevel') ? expRequiredForLevel($level) : ($level * 100);
    while ($exp >= $need) {
        $exp -= $need;
        $level++;
        $leveledUp = true;
        $need = function_exists('expRequiredForLevel') ? expRequiredForLevel($level) : ($level * 100);
    }

    $addHp = $leveledUp ? 80 : 0;
    $addStat = $leveledUp ? 5 : 0;
    $addWins = $isWin ? 1 : 0;
    $addLosses = $isWin ? 0 : 1;

    $pdo->prepare("
        UPDATE `characters`
        SET `exp` = ?, `level` = ?, `gold` = ?,
            `hp` = `hp` + ?, `atk` = `atk` + ?, `def` = `def` + ?, `agi` = `agi` + ?, `luk` = `luk` + ?,
            `wins` = `wins` + ?, `losses` = `losses` + ?
        WHERE `id` = ?
    ")->execute([$exp, $level, $gold, $addHp, $addStat, $addStat, $addStat, $addStat, $addWins, $addLosses, (int)$char['id']]);

    return [
        'exp_gained' => $expGain,
        'coins_gained' => $coinGain,
        'new_exp' => $exp,
        'new_coins' => $gold,
        'level' => $level,
        'leveled_up' => $leveledUp,
    ];
}

/**
 * Build an 8-card pool of common/normal rewards (enhance stones, potions, coins) — never rare/god gear.
 */
function buildNormalBattleCardDeck(PDO $pdo, bool $isWin): array
{
    $itemRows = $pdo->query("SELECT id, code, name FROM items WHERE code IN ('stone_enhance_basic', 'cons_hp_potion')")->fetchAll();
    $byCode = [];
    foreach ($itemRows as $ir) {
        $byCode[(string)$ir['code']] = $ir;
    }

    $stone = $byCode['stone_enhance_basic'] ?? null;
    $potion = $byCode['cons_hp_potion'] ?? null;

    $makeItem = static function (?array $item, string $fallbackName, string $icon, int $qty, int $fallbackGold): array {
        if ($item) {
            return [
                'kind' => 'item',
                'item_id' => (int)$item['id'],
                'code' => (string)$item['code'],
                'name' => (string)$item['name'],
                'qty' => $qty,
                'icon' => $icon,
            ];
        }
        return [
            'kind' => 'gold',
            'item_id' => 0,
            'code' => 'gold',
            'name' => 'เหรียญทอง',
            'qty' => $fallbackGold,
            'icon' => 'images/icon_coin.png',
        ];
    };

    if ($isWin) {
        $deck = [
            $makeItem($stone, 'หินตีบวก', 'images/icon_forge.png', 2, 180),
            $makeItem($stone, 'หินตีบวก', 'images/icon_forge.png', 1, 120),
            $makeItem($stone, 'หินตีบวก', 'images/icon_forge.png', 3, 250),
            $makeItem($potion, 'น้ำยาฟื้นพลังฉุกเฉิน', 'images/icon_stat_hp.png', 2, 160),
            $makeItem($potion, 'น้ำยาฟื้นพลังฉุกเฉิน', 'images/icon_stat_hp.png', 1, 100),
            ['kind' => 'gold', 'item_id' => 0, 'code' => 'gold', 'name' => 'เหรียญทอง', 'qty' => 150, 'icon' => 'images/icon_coin.png'],
            ['kind' => 'gold', 'item_id' => 0, 'code' => 'gold', 'name' => 'เหรียญทอง', 'qty' => 240, 'icon' => 'images/icon_coin.png'],
            ['kind' => 'gold', 'item_id' => 0, 'code' => 'gold', 'name' => 'เหรียญทอง', 'qty' => 350, 'icon' => 'images/icon_coin.png'],
        ];
    } else {
        $deck = [
            $makeItem($stone, 'หินตีบวก', 'images/icon_forge.png', 1, 80),
            $makeItem($stone, 'หินตีบวก', 'images/icon_forge.png', 1, 70),
            $makeItem($potion, 'น้ำยาฟื้นพลังฉุกเฉิน', 'images/icon_stat_hp.png', 1, 60),
            $makeItem($potion, 'น้ำยาฟื้นพลังฉุกเฉิน', 'images/icon_stat_hp.png', 1, 50),
            ['kind' => 'gold', 'item_id' => 0, 'code' => 'gold', 'name' => 'เหรียญทอง', 'qty' => 40, 'icon' => 'images/icon_coin.png'],
            ['kind' => 'gold', 'item_id' => 0, 'code' => 'gold', 'name' => 'เหรียญทอง', 'qty' => 60, 'icon' => 'images/icon_coin.png'],
            ['kind' => 'gold', 'item_id' => 0, 'code' => 'gold', 'name' => 'เหรียญทอง', 'qty' => 80, 'icon' => 'images/icon_coin.png'],
            ['kind' => 'gold', 'item_id' => 0, 'code' => 'gold', 'name' => 'เหรียญทอง', 'qty' => 110, 'icon' => 'images/icon_coin.png'],
        ];
    }

    shuffle($deck);
    return $deck;
}

/**
 * Grant a single drawn card reward (item or coins) inside an active transaction.
 */
function grantBattleCardReward(PDO $pdo, int $userId, array $card): void
{
    $cStmt = $pdo->prepare('SELECT id FROM characters WHERE user_id = ? LIMIT 1 FOR UPDATE');
    $cStmt->execute([$userId]);
    $charId = (int)$cStmt->fetchColumn();
    if ($charId <= 0) {
        return;
    }

    if (($card['kind'] ?? '') === 'item' && (int)($card['item_id'] ?? 0) > 0) {
        $itemId = (int)$card['item_id'];
        $qty = max(1, (int)($card['qty'] ?? 1));
        $find = $pdo->prepare('SELECT id FROM character_items WHERE character_id = ? AND item_id = ? AND is_equipped = 0 AND enhance_level = 0 LIMIT 1');
        $find->execute([$charId, $itemId]);
        $invId = (int)$find->fetchColumn();
        if ($invId > 0) {
            $pdo->prepare('UPDATE character_items SET quantity = quantity + ? WHERE id = ?')->execute([$qty, $invId]);
        } else {
            $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped, enhance_level) VALUES (?, ?, ?, 0, 0)')
                ->execute([$charId, $itemId, $qty]);
        }
    } else {
        $gold = max(0, (int)($card['qty'] ?? 0));
        if ($gold > 0) {
            $pdo->prepare('UPDATE characters SET gold = gold + ? WHERE id = ?')->execute([$gold, $charId]);
        }
    }
}

/**
 * Compute splash damage between attacker stats and target stats.
 */
function calculateHitDamage(
    array $attackerStats,
    array $targetStats,
    float $dmgMult,
    float $falloff
): array {
    $dodgeChance = max(0.02, min(0.45, ($targetStats['dodge_rate'] - $attackerStats['penetration'] * 0.25) / 100.0));
    if ((random_int(1, 10000) / 10000.0) <= $dodgeChance) {
        return [
            'damage' => 0,
            'is_crit' => false,
            'is_dodge' => true,
            'lifesteal_heal' => 0,
        ];
    }

    $penRatio = min(0.75, max(0.0, $attackerStats['penetration'] / 100.0));
    $effectiveDef = max(0.0, $targetStats['def'] * (1.0 - $penRatio));
    $mitigation = 100.0 / (100.0 + $effectiveDef * 0.85);
    $variance = random_int(95, 105) / 100.0;

    $rawDmg = $attackerStats['atk'] * $dmgMult * $falloff * $mitigation * $variance;

    $critChance = max(0.05, min(0.65, ($attackerStats['crit_rate'] + $attackerStats['luck'] * 0.12) / 100.0));
    $isCrit = (random_int(1, 10000) / 10000.0) <= $critChance;
    if ($isCrit) {
        $rawDmg *= 1.55;
    }

    $damage = max(1, (int)round($rawDmg));
    $lifestealHeal = 0;
    if ($attackerStats['lifesteal'] > 0.0) {
        $lsRatio = min(0.50, $attackerStats['lifesteal'] / 100.0);
        $lifestealHeal = (int)round($damage * $lsRatio);
    }

    return [
        'damage' => $damage,
        'is_crit' => $isCrit,
        'is_dodge' => false,
        'lifesteal_heal' => $lifestealHeal,
    ];
}

function gameDefaultPlayerSkillState(): array
{
    $ids = [
        'plus_one_attack', 'three_way_split', 'damage_boost_50',
        'crater_bomb', 'teleport_shot', 'freeze_trap',
        'emergency_heal', 'pow_ultimate',
    ];
    $skills = [];
    foreach ($ids as $id) {
        $skills[$id] = ['usedCount' => 0, 'currentCooldown' => 0];
    }
    return [
        'rage' => 0,
        'frozenTurns' => 0,
        'skills' => $skills,
    ];
}

function gameLoadSkillsState(array $session, int $hostId, int $guestId): array
{
    $decoded = !empty($session['skills_state']) ? json_decode((string)$session['skills_state'], true) : null;
    if (!is_array($decoded)) {
        $decoded = [];
    }
    if (empty($decoded[(string)$hostId])) {
        $decoded[(string)$hostId] = gameDefaultPlayerSkillState();
    }
    if (empty($decoded[(string)$guestId])) {
        $decoded[(string)$guestId] = gameDefaultPlayerSkillState();
    }
    return $decoded;
}

function gameSkillCatalogRules(): array
{
    return [
        'plus_one_attack' => ['category' => 'BASIC', 'mana' => 35, 'rage' => 0, 'max' => null, 'cd' => 0, 'instant' => false, 'exclusive' => false],
        'three_way_split' => ['category' => 'BASIC', 'mana' => 40, 'rage' => 0, 'max' => null, 'cd' => 0, 'instant' => false, 'exclusive' => false],
        'damage_boost_50' => ['category' => 'BASIC', 'mana' => 30, 'rage' => 0, 'max' => null, 'cd' => 0, 'instant' => false, 'exclusive' => false],
        'crater_bomb'     => ['category' => 'CONSUMABLE', 'mana' => 35, 'rage' => 0, 'max' => 3, 'cd' => 1, 'instant' => false, 'exclusive' => false],
        'teleport_shot'   => ['category' => 'CONSUMABLE', 'mana' => 50, 'rage' => 0, 'max' => 2, 'cd' => 2, 'instant' => false, 'exclusive' => true],
        'freeze_trap'     => ['category' => 'CONSUMABLE', 'mana' => 60, 'rage' => 0, 'max' => 1, 'cd' => 0, 'instant' => false, 'exclusive' => true],
        'emergency_heal'  => ['category' => 'CONSUMABLE', 'mana' => 30, 'rage' => 0, 'max' => 1, 'cd' => 0, 'instant' => true, 'exclusive' => false],
        'pow_ultimate'    => ['category' => 'ULTIMATE', 'mana' => 0, 'rage' => 100, 'max' => null, 'cd' => 0, 'instant' => false, 'exclusive' => true],
    ];
}

/**
 * Format full session payload for client state sync.
 */
function buildSessionStatePayload(PDO $pdo, array $session): array
{
    $hostId = (int)$session['host_id'];
    $guestId = (int)$session['guest_id'];
    $hostStats = getPlayerCombatStats($pdo, $hostId);
    $guestStats = getPlayerCombatStats($pdo, $guestId);
    $carves = json_decode((string)$session['terrain_carves'], true);
    if (!is_array($carves)) {
        $carves = [];
    }
    $lastSim = null;
    if (!empty($session['last_simulation'])) {
        $decoded = json_decode((string)$session['last_simulation'], true);
        if (is_array($decoded)) {
            $lastSim = $decoded;
        }
    }

    $windSpeed = (float)$session['wind_speed'];
    $windDir = (int)$session['wind_direction'] >= 0 ? 1 : -1;

    return [
        'id' => (int)$session['id'],
        'room_id' => (int)$session['room_id'],
        'map_id' => normalizeMapId($session['map_id']),
        'status' => (string)$session['status'],
        'turn_number' => (int)$session['turn_number'],
        'current_turn_user_id' => (int)$session['current_turn_user_id'],
        'winner_id' => $session['winner_id'] !== null ? (int)$session['winner_id'] : null,
        'wind_speed' => $windSpeed,
        'wind_direction' => $windDir,
        'wind' => round($windSpeed * $windDir, 1),
        'max_move' => MAX_MOVE_PER_TURN,
        'terrain_carves' => $carves,
        'last_simulation' => $lastSim,
        'skills_state' => gameLoadSkillsState($session, $hostId, $guestId),
        'players' => [
            'host' => [
                'user_id' => $hostId,
                'role' => 'host',
                'username' => $hostStats['username'],
                'display_name' => $hostStats['display_name'],
                'gender' => $hostStats['gender'] ?? 'male',
                'class_type' => $hostStats['class_type'] ?? 'gunner',
                'skin_color' => $hostStats['skin_color'] ?? '#f1c27d',
                'hair_style' => $hostStats['hair_style'] ?? 1,
                'hair_color' => $hostStats['hair_color'] ?? '#3b2f2f',
                'fashion_body' => $hostStats['fashion_body'] ?? 'body_villager',
                'fashion_head' => $hostStats['fashion_head'] ?? 'head_hero',
                'fashion_weapon' => $hostStats['fashion_weapon'] ?? 'cannon',
                'equipped' => $hostStats['equipped'] ?? [],
                'level' => $hostStats['level'],
                'avatar' => $hostStats['avatar'],
                'hp' => (int)$session['host_hp'],
                'max_hp' => (int)$session['host_max_hp'],
                'x' => (float)$session['host_x'],
                'y' => (float)$session['host_y'],
                'facing' => (int)$session['host_facing'] >= 0 ? 1 : -1,
                'delay' => (int)$session['host_delay'],
                'move_used' => (float)$session['host_move_used'],
                'stats' => $hostStats,
            ],
            'guest' => [
                'user_id' => $guestId,
                'role' => 'guest',
                'username' => $guestStats['username'],
                'display_name' => $guestStats['display_name'],
                'gender' => $guestStats['gender'] ?? 'male',
                'class_type' => $guestStats['class_type'] ?? 'gunner',
                'skin_color' => $guestStats['skin_color'] ?? '#f1c27d',
                'hair_style' => $guestStats['hair_style'] ?? 1,
                'hair_color' => $guestStats['hair_color'] ?? '#3b2f2f',
                'fashion_body' => $guestStats['fashion_body'] ?? 'body_villager',
                'fashion_head' => $guestStats['fashion_head'] ?? 'head_hero',
                'fashion_weapon' => $guestStats['fashion_weapon'] ?? 'cannon',
                'equipped' => $guestStats['equipped'] ?? [],
                'level' => $guestStats['level'],
                'avatar' => $guestStats['avatar'],
                'hp' => (int)$session['guest_hp'],
                'max_hp' => (int)$session['guest_max_hp'],
                'x' => (float)$session['guest_x'],
                'y' => (float)$session['guest_y'],
                'facing' => (int)$session['guest_facing'] >= 0 ? 1 : -1,
                'delay' => (int)$session['guest_delay'],
                'move_used' => (float)$session['guest_move_used'],
                'stats' => $guestStats,
            ],
        ],
    ];
}

/**
 * Load session by session_id or room_id (with optional row lock) and verify participant access.
 */
function loadAuthorizedSession(PDO $pdo, array $req, int $userId, bool $forUpdate = false): array
{
    $sessionId = (int)($req['session_id'] ?? 0);
    $roomId = (int)($req['room_id'] ?? 0);
    $lockSql = $forUpdate ? ' FOR UPDATE' : '';

    if ($sessionId > 0) {
        $stmt = $pdo->prepare("SELECT * FROM `game_sessions` WHERE `id` = ? LIMIT 1{$lockSql}");
        $stmt->execute([$sessionId]);
    } elseif ($roomId > 0) {
        $stmt = $pdo->prepare("SELECT * FROM `game_sessions` WHERE `room_id` = ? ORDER BY `id` DESC LIMIT 1{$lockSql}");
        $stmt->execute([$roomId]);
    } else {
        $stmt = $pdo->prepare("SELECT * FROM `game_sessions` WHERE (`host_id` = ? OR `guest_id` = ?) ORDER BY `id` DESC LIMIT 1{$lockSql}");
        $stmt->execute([$userId, $userId]);
    }

    $session = $stmt->fetch();
    if (!$session) {
        jsonResponse(['success' => false, 'message' => 'ไม่พบข้อมูลการแข่งขัน'], 404);
    }

    if ((int)$session['host_id'] !== $userId && (int)$session['guest_id'] !== $userId) {
        jsonResponse(['success' => false, 'message' => 'คุณไม่มีสิทธิ์เข้าถึงแมตช์นี้'], 403);
    }

    return $session;
}

try {
    $pdo = getGamePdo();
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `game_sessions` (
            `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            `room_id` INT UNSIGNED NOT NULL,
            `map_id` VARCHAR(32) NOT NULL DEFAULT 'green_valley',
            `host_id` INT UNSIGNED NOT NULL,
            `guest_id` INT UNSIGNED NOT NULL,
            `host_hp` INT NOT NULL,
            `host_max_hp` INT NOT NULL,
            `guest_hp` INT NOT NULL,
            `guest_max_hp` INT NOT NULL,
            `host_x` FLOAT NOT NULL DEFAULT 180,
            `host_y` FLOAT NOT NULL DEFAULT 420,
            `guest_x` FLOAT NOT NULL DEFAULT 1100,
            `guest_y` FLOAT NOT NULL DEFAULT 420,
            `host_facing` TINYINT NOT NULL DEFAULT 1,
            `guest_facing` TINYINT NOT NULL DEFAULT -1,
            `host_delay` INT NOT NULL DEFAULT 900,
            `guest_delay` INT NOT NULL DEFAULT 900,
            `host_move_used` FLOAT NOT NULL DEFAULT 0,
            `guest_move_used` FLOAT NOT NULL DEFAULT 0,
            `current_turn_user_id` INT UNSIGNED NOT NULL,
            `turn_number` INT UNSIGNED NOT NULL DEFAULT 1,
            `wind_speed` DECIMAL(4,1) NOT NULL DEFAULT 0.0,
            `wind_direction` TINYINT NOT NULL DEFAULT 1,
            `terrain_carves` LONGTEXT NOT NULL,
            `last_simulation` LONGTEXT DEFAULT NULL,
            `status` ENUM('active','finished') NOT NULL DEFAULT 'active',
            `winner_id` INT UNSIGNED DEFAULT NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX `idx_room_id` (`room_id`),
            INDEX `idx_status` (`status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");
    try {
        $gsCols = $pdo->query('SHOW COLUMNS FROM `game_sessions`')->fetchAll(PDO::FETCH_COLUMN);
        if (is_array($gsCols) && !in_array('skills_state', $gsCols, true)) {
            $pdo->exec('ALTER TABLE `game_sessions` ADD COLUMN `skills_state` LONGTEXT DEFAULT NULL AFTER `last_simulation`');
        }
    } catch (Throwable $e) {
        // Ignore if already exists
    }
    $userId = (int)($_SESSION['user_id'] ?? 0);
    if ($userId <= 0) {
        jsonResponse(['success' => false, 'message' => 'กรุณาเข้าสู่ระบบก่อนเล่นเกม'], 401);
    }

    $req = getRequestData();
    $action = strtolower(trim((string)($req['action'] ?? 'state')));

    switch ($action) {
        case 'state': {
            $session = loadAuthorizedSession($pdo, $req, $userId, false);
            jsonResponse([
                'success' => true,
                'session' => buildSessionStatePayload($pdo, $session),
            ]);
        }

        case 'move': {
            $pdo->beginTransaction();
            try {
                $session = loadAuthorizedSession($pdo, $req, $userId, true);
                if ($session['status'] !== 'active') {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'การแข่งขันจบลงแล้ว'], 409);
                }

                if ((int)$session['current_turn_user_id'] !== $userId) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ยังไม่ถึงเทิร์นของคุณ'], 403);
                }

                $isHost = (int)$session['host_id'] === $userId;
                $mapId = normalizeMapId($session['map_id']);
                $carves = json_decode((string)$session['terrain_carves'], true) ?: [];

                $curX = (float)($isHost ? $session['host_x'] : $session['guest_x']);
                $curY = (float)($isHost ? $session['host_y'] : $session['guest_y']);
                $moveUsed = (float)($isHost ? $session['host_move_used'] : $session['guest_move_used']);

                $targetX = isset($req['x']) ? (float)$req['x'] : $curX;
                $targetY = isset($req['y']) ? (float)$req['y'] : $curY;
                $facing = isset($req['facing']) && (int)$req['facing'] < 0 ? -1 : 1;

                $moved = applyValidatedMove($mapId, $curX, $curY, $targetX, $targetY, $moveUsed, $carves);

                if ($isHost) {
                    $stmt = $pdo->prepare('UPDATE `game_sessions` SET `host_x` = ?, `host_y` = ?, `host_facing` = ?, `host_move_used` = ? WHERE `id` = ?');
                } else {
                    $stmt = $pdo->prepare('UPDATE `game_sessions` SET `guest_x` = ?, `guest_y` = ?, `guest_facing` = ?, `guest_move_used` = ? WHERE `id` = ?');
                }
                $stmt->execute([$moved['x'], $moved['y'], $facing, $moved['move_used'], (int)$session['id']]);

                // If player walked straight into an abyss pit, end game immediately
                if ($moved['fell']) {
                    $winnerId = $isHost ? (int)$session['guest_id'] : (int)$session['host_id'];
                    $hpCol = $isHost ? 'host_hp' : 'guest_hp';
                    $pdo->prepare("UPDATE `game_sessions` SET `{$hpCol}` = 0, `status` = 'finished', `winner_id` = ? WHERE `id` = ?")
                        ->execute([$winnerId, (int)$session['id']]);
                    $pdo->prepare("UPDATE `pvp_rooms` SET `status` = 'finished' WHERE `id` = ?")
                        ->execute([(int)$session['room_id']]);
                    grantPlayerRewards($pdo, $winnerId, 120, 100, true);
                    grantPlayerRewards($pdo, $userId, 40, 30, false);
                }

                $pdo->commit();
                jsonResponse([
                    'success' => true,
                    'x' => $moved['x'],
                    'y' => $moved['y'],
                    'facing' => $facing,
                    'move_used' => $moved['move_used'],
                    'move_remaining' => round(max(0.0, MAX_MOVE_PER_TURN - $moved['move_used']), 2),
                    'fell' => $moved['fell'],
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        case 'cast_instant': {
            $pdo->beginTransaction();
            try {
                $session = loadAuthorizedSession($pdo, $req, $userId, true);
                if ($session['status'] !== 'active' || (int)$session['current_turn_user_id'] !== $userId) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ไม่สามารถใช้สกิลนอกเทิร์นของคุณ'], 403);
                }
                $skillId = trim((string)($req['skill_id'] ?? 'emergency_heal'));
                if ($skillId !== 'emergency_heal') {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ไม่รองรับสกิลกดใช้งานทันทีนี้'], 400);
                }
                $hostId = (int)$session['host_id'];
                $guestId = (int)$session['guest_id'];
                $isHost = ($hostId === $userId);
                $skillsState = gameLoadSkillsState($session, $hostId, $guestId);
                $pState = &$skillsState[(string)$userId];
                $usedCount = (int)($pState['skills']['emergency_heal']['usedCount'] ?? 0);
                if ($usedCount >= 1) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ใช้สกิล Emergency Heal ครบโควตาแล้ว'], 400);
                }
                $hpCol = $isHost ? 'host_hp' : 'guest_hp';
                $maxHpCol = $isHost ? 'host_max_hp' : 'guest_max_hp';
                $curHp = (int)$session[$hpCol];
                $maxHp = max(1, (int)$session[$maxHpCol]);
                $healAmt = max(1, (int)round($maxHp * 0.25));
                $newHp = min($maxHp, $curHp + $healAmt);

                $pState['skills']['emergency_heal']['usedCount'] = $usedCount + 1;
                $encodedSkills = json_encode($skillsState, JSON_UNESCAPED_UNICODE);
                $pdo->prepare("UPDATE `game_sessions` SET `{$hpCol}` = ?, `skills_state` = ? WHERE `id` = ?")
                    ->execute([$newHp, $encodedSkills, (int)$session['id']]);
                $pdo->commit();

                jsonResponse([
                    'success' => true,
                    'new_hp' => $newHp,
                    'healed' => $newHp - $curHp,
                    'skills_state' => $skillsState,
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
        }

        case 'shoot': {
            $pdo->beginTransaction();
            try {
                $session = loadAuthorizedSession($pdo, $req, $userId, true);
                if ($session['status'] !== 'active') {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'การแข่งขันจบลงแล้ว'], 409);
                }

                if ((int)$session['current_turn_user_id'] !== $userId) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ยังไม่ถึงเทิร์นของคุณ'], 403);
                }

                $hostId = (int)$session['host_id'];
                $guestId = (int)$session['guest_id'];
                $isHost = ($hostId === $userId);
                $opponentId = $isHost ? $guestId : $hostId;

                $mapId = normalizeMapId($session['map_id']);
                $carves = json_decode((string)$session['terrain_carves'], true);
                if (!is_array($carves)) {
                    $carves = [];
                }

                // 1. Validate shooter final position from client before firing (Anti-Desync)
                $curShooterX = (float)($isHost ? $session['host_x'] : $session['guest_x']);
                $curShooterY = (float)($isHost ? $session['host_y'] : $session['guest_y']);
                $moveUsed = (float)($isHost ? $session['host_move_used'] : $session['guest_move_used']);

                $finalX = isset($req['final_x']) ? (float)$req['final_x'] : $curShooterX;
                $finalY = isset($req['final_y']) ? (float)$req['final_y'] : $curShooterY;
                $facing = isset($req['facing']) && (int)$req['facing'] < 0 ? -1 : 1;

                $moved = applyValidatedMove($mapId, $curShooterX, $curShooterY, $finalX, $finalY, $moveUsed, $carves);

                $positions = [
                    $hostId => [
                        'x' => $isHost ? $moved['x'] : (float)$session['host_x'],
                        'y' => $isHost ? $moved['y'] : (float)$session['host_y'],
                        'facing' => $isHost ? $facing : ((int)$session['host_facing'] >= 0 ? 1 : -1),
                    ],
                    $guestId => [
                        'x' => !$isHost ? $moved['x'] : (float)$session['guest_x'],
                        'y' => !$isHost ? $moved['y'] : (float)$session['guest_y'],
                        'facing' => !$isHost ? $facing : ((int)$session['guest_facing'] >= 0 ? 1 : -1),
                    ],
                ];

                $hps = [
                    $hostId => (int)$session['host_hp'],
                    $guestId => (int)$session['guest_hp'],
                ];
                $maxHps = [
                    $hostId => (int)$session['host_max_hp'],
                    $guestId => (int)$session['guest_max_hp'],
                ];

                $statsByUser = [
                    $hostId => getPlayerCombatStats($pdo, $hostId),
                    $guestId => getPlayerCombatStats($pdo, $guestId),
                ];

                $angle = max(0.0, min(90.0, (float)($req['angle'] ?? 45.0)));
                $power = max(1.0, min(100.0, (float)($req['power'] ?? 50.0)));
                $skill = strtolower(trim((string)($req['skill'] ?? 'normal')));

                // Load Skill State & Validate Modifiers Pipeline
                $skillsState = gameLoadSkillsState($session, $hostId, $guestId);
                $rules = gameSkillCatalogRules();
                $shooterKey = (string)$userId;
                $oppKey = (string)$opponentId;

                $reqMods = is_array($req['modifiers'] ?? null) ? $req['modifiers'] : [];
                $requestedSkills = [];
                if (!empty($reqMods['skillsUsed']) && is_array($reqMods['skillsUsed'])) {
                    foreach ($reqMods['skillsUsed'] as $sid) {
                        $sidStr = trim((string)$sid);
                        if (isset($rules[$sidStr]) && !in_array($sidStr, $requestedSkills, true)) {
                            $requestedSkills[] = $sidStr;
                        }
                    }
                } elseif (in_array($skill, ['double', 'triple', 'power'], true)) {
                    $legacyMap = [
                        'double' => 'plus_one_attack',
                        'triple' => 'three_way_split',
                        'power' => 'damage_boost_50',
                    ];
                    $requestedSkills[] = $legacyMap[$skill];
                }

                // Server-side validation (Quota, Cooldown, Rage, Exclusivity, Mana cap)
                $walkManaUsed = round(($moved['move_used'] / 10.0) * 1.5, 2);
                $manaUsedByAttackSkills = 0.0;
                $hasExclusive = false;
                $hasNonInstant = false;

                foreach ($requestedSkills as $sid) {
                    $r = $rules[$sid];
                    $st = $skillsState[$shooterKey]['skills'][$sid] ?? ['usedCount' => 0, 'currentCooldown' => 0];
                    if ($r['max'] !== null && (int)$st['usedCount'] >= (int)$r['max']) {
                        $pdo->rollBack();
                        jsonResponse(['success' => false, 'message' => "สกิล {$sid} ใช้ครบโควตาแล้ว"], 400);
                    }
                    if ((int)$st['currentCooldown'] > 0) {
                        $pdo->rollBack();
                        jsonResponse(['success' => false, 'message' => "สกิล {$sid} ยังติดคูลดาวน์"], 400);
                    }
                    if ($r['category'] === 'ULTIMATE' && (int)$skillsState[$shooterKey]['rage'] < (int)$r['rage']) {
                        $pdo->rollBack();
                        jsonResponse(['success' => false, 'message' => 'เกจ Rage ยังไม่เต็ม 100'], 400);
                    }
                    if (($hasExclusive && !$r['instant']) || ($r['exclusive'] && $hasNonInstant)) {
                        $pdo->rollBack();
                        jsonResponse(['success' => false, 'message' => 'สกิลที่ใช้ขัดแย้งกับกติกา Exclusive'], 400);
                    }
                    if ($r['exclusive']) $hasExclusive = true;
                    if (!$r['instant']) {
                        $hasNonInstant = true;
                        $manaUsedByAttackSkills += (float)$r['mana'];
                    }
                }

                if (($walkManaUsed + $manaUsedByAttackSkills) > 100.5) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'Mana ไม่เพียงพอสำหรับการเดินและใช้สกิล'], 400);
                }

                // Derive active projectile modifiers strictly from validated rules
                $burstCount = 1;
                $splitOffsets = [0.0];
                $dmgMult = 1.0;
                $radiusMult = 1.0;
                $projScale = 1.0;
                $effectType = 'NORMAL';
                $itemDelay = 0;

                $castThisTurn = [];
                foreach ($requestedSkills as $sid) {
                    $r = $rules[$sid];
                    if (!$r['instant']) {
                        $skillsState[$shooterKey]['skills'][$sid]['usedCount'] = (int)($skillsState[$shooterKey]['skills'][$sid]['usedCount'] ?? 0) + 1;
                        if ((int)$r['cd'] > 0) {
                            $skillsState[$shooterKey]['skills'][$sid]['currentCooldown'] = (int)$r['cd'];
                            $castThisTurn[$sid] = true;
                        }
                    }
                    if ($sid === 'plus_one_attack') {
                        $burstCount = 2;
                        $itemDelay += 150;
                    } elseif ($sid === 'three_way_split') {
                        $splitOffsets = [0.0, 5.0, -5.0];
                        $dmgMult *= 0.5;
                        $itemDelay += 180;
                    } elseif ($sid === 'damage_boost_50') {
                        $dmgMult *= 1.5;
                        $itemDelay += 120;
                    } elseif ($sid === 'crater_bomb') {
                        $dmgMult *= 0.3;
                        $radiusMult *= 2.5;
                        $itemDelay += 140;
                    } elseif ($sid === 'teleport_shot') {
                        $effectType = 'TELEPORT';
                        $dmgMult = 0.0;
                        $radiusMult = 0.0;
                        $itemDelay += 140;
                    } elseif ($sid === 'freeze_trap') {
                        $effectType = 'FREEZE';
                        $itemDelay += 160;
                    } elseif ($sid === 'pow_ultimate') {
                        $skillsState[$shooterKey]['rage'] = max(0, (int)$skillsState[$shooterKey]['rage'] - 100);
                        $projScale = 2.0;
                        $dmgMult = 2.5;
                        $radiusMult = 1.8;
                        $itemDelay += 220;
                    }
                }

                // Resolve Active Weapon Modifiers (Custom Admin weapon_config OR Battle Axe / Heavy Cannon / Arcane Staff)
                $eqWeapon = $statsByUser[$userId]['equipped']['weapon'] ?? null;
                $eqWepCfg = (!empty($eqWeapon['weapon_config'])) ? (json_decode((string)$eqWeapon['weapon_config'], true) ?: null) : null;
                $reqWeaponId = strtolower(trim((string)($req['weapon_id'] ?? ($statsByUser[$userId]['fashion_weapon'] ?? 'cannon'))));
                if (!in_array($reqWeaponId, ['axe', 'cannon', 'staff'], true)) {
                    $reqWeaponId = 'cannon';
                }
                if ($effectType !== 'TELEPORT') {
                    if ($eqWepCfg && !empty($eqWepCfg['impact_effect'])) {
                        $imp = (string)$eqWepCfg['impact_effect'];
                        if ($imp === 'heavy_crater') {
                            $radiusMult *= 1.8;
                        } elseif ($imp === 'deep_slash') {
                            $dmgMult *= 1.3;
                            $radiusMult *= 0.72;
                        } elseif ($imp === 'arcane_wave') {
                            $dmgMult *= 1.05;
                            $radiusMult *= 1.35;
                        } elseif ($imp === 'flame_burst') {
                            $dmgMult *= 1.15;
                            $radiusMult *= 1.25;
                        }
                    } elseif ($reqWeaponId === 'axe') {
                        $dmgMult *= 1.3;
                        $radiusMult *= 0.72;
                    } elseif ($reqWeaponId === 'cannon') {
                        $radiusMult *= 1.8;
                    } elseif ($reqWeaponId === 'staff') {
                        $dmgMult *= 1.05;
                        $radiusMult *= 1.35;
                    }
                }

                $windSpeed = (float)$session['wind_speed'];
                $windDirection = (int)$session['wind_direction'] >= 0 ? 1 : -1;
                $windForce = $windSpeed * $windDirection * WIND_MULTIPLIER;

                $projectilesOut = [];
                $explosionsOut = [];
                $healsOut = [];
                $fallsOut = [];
                $teleportsOut = [];
                $freezesOut = [];

                // Check if shooter already fell off map during final move
                if ($moved['fell']) {
                    $hps[$userId] = 0;
                    $fallsOut[] = [
                        'user_id' => $userId,
                        'from_x' => $moved['x'],
                        'from_y' => $curShooterY,
                        'to_x' => $moved['x'],
                        'to_y' => (float)CANVAS_HEIGHT,
                        'died' => true,
                    ];
                } elseif ($skill === 'heal') {
                    // Legacy heal fallback: +25% max HP
                    $beforeHp = $hps[$userId];
                    $healAmt = max(1, (int)round($maxHps[$userId] * 0.25));
                    $hps[$userId] = min($maxHps[$userId], $beforeHp + $healAmt);
                    $healedAmount = $hps[$userId] - $beforeHp;
                    $healsOut[] = [
                        'user_id' => $userId,
                        'amount' => $healedAmount,
                        'new_hp' => $hps[$userId],
                        'x' => $positions[$userId]['x'],
                        'y' => $positions[$userId]['y'],
                    ];
                } else {
                    // Projectile simulation with exact dt = 1/240 sub-stepping
                    $shooterPos = $positions[$userId];
                    $launchX = $shooterPos['x'] + ($facing * MUZZLE_OFFSET_X);
                    $launchY = $shooterPos['y'] + MUZZLE_OFFSET_Y;
                    $shotSeq = 0;

                    for ($b = 0; $b < $burstCount; $b++) {
                        $delayStart = round($b * 0.350, 3);
                        foreach ($splitOffsets as $angleOffset) {
                            $shotAngle = max(0.0, min(90.0, $angle + $angleOffset));
                            $angleRad = deg2rad($shotAngle);
                            $launchSpeed = $power * POWER_MULTIPLIER;

                            $vx = cos($angleRad) * $launchSpeed * $facing;
                            $vy = -sin($angleRad) * $launchSpeed;

                            $px = $launchX;
                            $py = $launchY;
                            $t = 0.0;

                            $path = [
                                ['t' => 0.0, 'x' => round($px, 2), 'y' => round($py, 2)],
                            ];
                            $stepCount = 0;
                            $hitType = 'oob';
                            $impactX = $px;
                            $impactY = $py;
                            $directTargetId = null;

                            while ($t < MAX_SIM_TIME) {
                                $vx += $windForce * SIM_DT;
                                $vy += GRAVITY * SIM_DT;
                                $px += $vx * SIM_DT;
                                $py += $vy * SIM_DT;
                                $t += SIM_DT;
                                $stepCount++;

                                if ($stepCount % 6 === 0) {
                                    $path[] = ['t' => round($t, 4), 'x' => round($px, 2), 'y' => round($py, 2)];
                                }

                                if ($px < -120.0 || $px > (float)(CANVAS_WIDTH + 120) || $py > (float)(CANVAS_HEIGHT + 40)) {
                                    $hitType = 'oob';
                                    $impactX = $px;
                                    $impactY = $py;
                                    break;
                                }

                                // Check character collision (ignore shooter for first 0.10s to clear muzzle)
                                $hitChar = false;
                                foreach ([$hostId, $guestId] as $pid) {
                                    if ($hps[$pid] <= 0) {
                                        continue;
                                    }
                                    if ($pid === $userId && $t < 0.10) {
                                        continue;
                                    }
                                    $cx = $positions[$pid]['x'];
                                    $cy = $positions[$pid]['y'] + CHAR_HITBOX_OFFSET_Y;
                                    $dx = $px - $cx;
                                    $dy = $py - $cy;
                                    if (($dx * $dx + $dy * $dy) <= (CHAR_HITBOX_RADIUS * CHAR_HITBOX_RADIUS)) {
                                        $hitChar = true;
                                        $hitType = 'player';
                                        $directTargetId = $pid;
                                        $impactX = $px;
                                        $impactY = $py;
                                        break;
                                    }
                                }
                                if ($hitChar) {
                                    break;
                                }

                                // Check deterministic terrain collision
                                if ($py >= 0.0 && $px >= 0.0 && $px < (float)CANVAS_WIDTH && isSolid($mapId, $px, $py, $carves)) {
                                    $hitType = 'terrain';
                                    $impactX = $px;
                                    $impactY = $py;
                                    break;
                                }
                            }

                            $path[] = ['t' => round($t, 4), 'x' => round($impactX, 2), 'y' => round($impactY, 2)];

                            $projectilesOut[] = [
                                'index' => $shotSeq,
                                'delay_start' => $delayStart,
                                'angle' => round($shotAngle, 2),
                                'power' => round($power, 2),
                                'launch_x' => round($launchX, 2),
                                'launch_y' => round($launchY, 2),
                                'scale' => $projScale,
                                'effect_type' => $effectType,
                                'weapon_id' => $reqWeaponId,
                                'vx0' => round(cos($angleRad) * $launchSpeed * $facing, 4),
                                'vy0' => round(-sin($angleRad) * $launchSpeed, 4),
                                'wind_force' => round($windForce, 4),
                                'impact_type' => $hitType,
                                'impact_x' => round($impactX, 2),
                                'impact_y' => round($impactY, 2),
                                'impact_t' => round($t, 4),
                                'path' => $path,
                            ];

                            if ($hitType === 'terrain' || $hitType === 'player') {
                                if ($effectType === 'TELEPORT') {
                                    $safeX = max(28.0, min((float)(CANVAS_WIDTH - 28), $impactX));
                                    $safeY = findGroundY($mapId, $safeX, max(0.0, $impactY - 14.0), $carves);
                                    $positions[$userId]['x'] = round($safeX, 2);
                                    $positions[$userId]['y'] = round($safeY, 2);
                                    $teleportsOut[] = [
                                        'user_id' => $userId,
                                        'trigger_t' => round($delayStart + $t, 4),
                                        'to_x' => round($safeX, 2),
                                        'to_y' => round($safeY, 2),
                                    ];
                                    $explosionsOut[] = [
                                        'index' => $shotSeq,
                                        'trigger_t' => round($delayStart + $t, 4),
                                        'x' => round($impactX, 2),
                                        'y' => round($impactY, 2),
                                        'carve_radius' => 0,
                                        'splash_radius' => 36,
                                        'effect_type' => 'TELEPORT',
                                        'hits' => [],
                                    ];
                                } else {
                                    $carveR = round(42.0 * $radiusMult, 2);
                                    $splashR = round(56.0 * $radiusMult, 2);

                                    $carves[] = [
                                        'x' => round($impactX, 2),
                                        'y' => round($impactY, 2),
                                        'r' => $carveR,
                                    ];
                                    $isDeepSlash = ($eqWepCfg && ($eqWepCfg['impact_effect'] ?? '') === 'deep_slash') || (!$eqWepCfg && $reqWeaponId === 'axe');
                                    if ($isDeepSlash) {
                                        // Narrower and deeper vertical carve
                                        $carves[] = [
                                            'x' => round($impactX, 2),
                                            'y' => round($impactY + $carveR * 0.65, 2),
                                            'r' => round($carveR * 0.85, 2),
                                        ];
                                    }

                                    $hits = [];
                                    foreach ([$hostId, $guestId] as $pid) {
                                        if ($hps[$pid] <= 0) {
                                            continue;
                                        }
                                        $cx = $positions[$pid]['x'];
                                        $cy = $positions[$pid]['y'] + CHAR_HITBOX_OFFSET_Y;
                                        $dist = hypot($impactX - $cx, $impactY - $cy);
                                        $effectiveDist = max(0.0, $dist - 12.0);
                                        $isDirect = ($directTargetId === $pid);

                                        if ($isDirect || $effectiveDist <= $splashR) {
                                            $falloff = $isDirect ? 1.0 : max(0.35, 1.0 - ($effectiveDist / max(1.0, $splashR)) * 0.65);
                                            $dmgResult = calculateHitDamage(
                                                $statsByUser[$userId],
                                                $statsByUser[$pid],
                                                $dmgMult,
                                                $falloff
                                            );

                                            // Frozen targets take 50% reduced damage
                                            $pidFrozen = (int)($skillsState[(string)$pid]['frozenTurns'] ?? 0) > 0;
                                            if ($pidFrozen && !$dmgResult['is_dodge'] && $dmgResult['damage'] > 0) {
                                                $dmgResult['damage'] = max(1, (int)round($dmgResult['damage'] * 0.5));
                                            }

                                            if (!$dmgResult['is_dodge'] && $dmgResult['damage'] > 0) {
                                                $hps[$pid] = max(0, $hps[$pid] - $dmgResult['damage']);
                                                if ($pid !== $userId) {
                                                    $skillsState[$shooterKey]['rage'] = min(100, (int)$skillsState[$shooterKey]['rage'] + 20);
                                                    $skillsState[$oppKey]['rage'] = min(100, (int)$skillsState[$oppKey]['rage'] + 25);

                                                    if ($dmgResult['lifesteal_heal'] > 0 && $hps[$userId] > 0) {
                                                        $beforeLs = $hps[$userId];
                                                        $hps[$userId] = min($maxHps[$userId], $hps[$userId] + $dmgResult['lifesteal_heal']);
                                                        $actualLs = $hps[$userId] - $beforeLs;
                                                        if ($actualLs > 0) {
                                                            $healsOut[] = [
                                                                'user_id' => $userId,
                                                                'amount' => $actualLs,
                                                                'new_hp' => $hps[$userId],
                                                                'x' => $positions[$userId]['x'],
                                                                'y' => $positions[$userId]['y'],
                                                                'source' => 'lifesteal',
                                                            ];
                                                        }
                                                    }
                                                }
                                            }

                                            if ($effectType === 'FREEZE' && $pid !== $userId) {
                                                $skillsState[(string)$pid]['frozenTurns'] = 2;
                                                $freezesOut[] = [
                                                    'user_id' => $pid,
                                                    'turns' => 2,
                                                    'x' => $positions[$pid]['x'],
                                                    'y' => $positions[$pid]['y'],
                                                ];
                                            }

                                            $hits[] = [
                                                'user_id' => $pid,
                                                'damage' => $dmgResult['damage'],
                                                'is_crit' => $dmgResult['is_crit'],
                                                'is_dodge' => $dmgResult['is_dodge'],
                                                'new_hp' => $hps[$pid],
                                                'x' => $positions[$pid]['x'],
                                                'y' => $positions[$pid]['y'],
                                            ];
                                        }
                                    }

                                    $explosionsOut[] = [
                                        'index' => $shotSeq,
                                        'trigger_t' => round($delayStart + $t, 4),
                                        'x' => round($impactX, 2),
                                        'y' => round($impactY, 2),
                                        'carve_radius' => $carveR,
                                        'splash_radius' => $splashR,
                                        'effect_type' => $effectType,
                                        'weapon_id' => $reqWeaponId,
                                        'hits' => $hits,
                                    ];
                                }
                            }
                            $shotSeq++;
                        }
                    }

                    // 2. Simulate gravity drop for both players after terrain carving
                    foreach ([$hostId, $guestId] as $pid) {
                        $oldY = $positions[$pid]['y'];
                        $newY = findGroundY($mapId, $positions[$pid]['x'], $oldY, $carves);
                        if ($newY > $oldY + 0.5) {
                            $died = $newY >= PITFALL_Y;
                            if ($died) {
                                $hps[$pid] = 0;
                            }
                            $fallsOut[] = [
                                'user_id' => $pid,
                                'from_x' => round($positions[$pid]['x'], 2),
                                'from_y' => round($oldY, 2),
                                'to_x' => round($positions[$pid]['x'], 2),
                                'to_y' => round($newY, 2),
                                'died' => $died,
                            ];
                            $positions[$pid]['y'] = round($newY, 2);
                        }
                    }
                }

                // End-of-turn cooldown tick for skills NOT just cast this turn
                foreach ($skillsState[$shooterKey]['skills'] as $sid => &$skSt) {
                    if (empty($castThisTurn[$sid]) && (int)$skSt['currentCooldown'] > 0) {
                        $skSt['currentCooldown'] = (int)$skSt['currentCooldown'] - 1;
                    }
                }
                unset($skSt);

                // 3. Delay-Based Turn System: baseDelay + moveDelay + itemDelay
                $shooterAgi = $statsByUser[$userId]['agi'];
                $baseDelay = max(100, 300 - (int)floor($shooterAgi * 2));
                $moveDelay = (int)round($moved['move_used'] * 0.5);
                $addedDelay = $baseDelay + $moveDelay + $itemDelay;

                $hostDelay = (int)$session['host_delay'];
                $guestDelay = (int)$session['guest_delay'];
                if ($isHost) {
                    $hostDelay += $addedDelay;
                } else {
                    $guestDelay += $addedDelay;
                }

                $nextTurnUserId = ($hostDelay <= $guestDelay) ? $hostId : $guestId;

                // 4. Randomize next wind in [-4.0, +4.0]
                $newWindTenths = random_int(-40, 40);
                $newWindDir = $newWindTenths < 0 ? -1 : 1;
                $newWindSpeed = round(abs($newWindTenths) / 10.0, 1);

                // 5. Evaluate winner
                $winnerId = null;
                $newStatus = 'active';
                $rewards = null;
                if ($hps[$hostId] <= 0 && $hps[$guestId] <= 0) {
                    $winnerId = $opponentId;
                    $newStatus = 'finished';
                } elseif ($hps[$hostId] <= 0) {
                    $winnerId = $guestId;
                    $newStatus = 'finished';
                } elseif ($hps[$guestId] <= 0) {
                    $winnerId = $hostId;
                    $newStatus = 'finished';
                }

                $nextTurnNumber = (int)$session['turn_number'] + 1;

                $simulation = [
                    'turn_number' => (int)$session['turn_number'],
                    'shooter_id' => $userId,
                    'skill' => $requestedSkills[0] ?? $skill,
                    'weapon_id' => $reqWeaponId,
                    'facing' => $facing,
                    'angle' => round($angle, 2),
                    'power' => round($power, 2),
                    'shooter_pos' => $positions[$userId],
                    'projectiles' => $projectilesOut,
                    'explosions' => $explosionsOut,
                    'heals' => $healsOut,
                    'falls' => $fallsOut,
                    'teleports' => $teleportsOut,
                    'freezes' => $freezesOut,
                    'rage_updates' => [
                        'host' => (int)$skillsState[(string)$hostId]['rage'],
                        'guest' => (int)$skillsState[(string)$guestId]['rage'],
                    ],
                    'skills_state' => $skillsState,
                    'hp_updates' => [
                        'host' => $hps[$hostId],
                        'guest' => $hps[$guestId],
                        (string)$hostId => $hps[$hostId],
                        (string)$guestId => $hps[$guestId],
                    ],
                    'delays' => [
                        'host' => $hostDelay,
                        'guest' => $guestDelay,
                        'added' => $addedDelay,
                        'breakdown' => [
                            'base' => $baseDelay,
                            'move' => $moveDelay,
                            'item' => $itemDelay,
                        ],
                    ],
                    'next_turn' => $nextTurnUserId,
                    'new_wind' => [
                        'speed' => $newWindSpeed,
                        'direction' => $newWindDir,
                        'value' => round($newWindSpeed * $newWindDir, 1),
                    ],
                    'winner_id' => $winnerId,
                ];

                if ($newStatus === 'finished' && $winnerId !== null) {
                    $loserId = ($winnerId === $hostId) ? $guestId : $hostId;
                    $rewards = [
                        (string)$winnerId => grantPlayerRewards($pdo, $winnerId, 150, 120, true),
                        (string)$loserId => grantPlayerRewards($pdo, $loserId, 50, 40, false),
                    ];
                    $simulation['rewards'] = $rewards;

                    $pdo->prepare("UPDATE `pvp_rooms` SET `status` = 'finished' WHERE `id` = ?")
                        ->execute([(int)$session['room_id']]);
                }

                $stmtUpdate = $pdo->prepare("
                    UPDATE `game_sessions` SET
                        `host_hp` = ?, `guest_hp` = ?,
                        `host_x` = ?, `host_y` = ?, `host_facing` = ?,
                        `guest_x` = ?, `guest_y` = ?, `guest_facing` = ?,
                        `host_delay` = ?, `guest_delay` = ?,
                        `host_move_used` = 0, `guest_move_used` = 0,
                        `current_turn_user_id` = ?, `turn_number` = ?,
                        `wind_speed` = ?, `wind_direction` = ?,
                        `terrain_carves` = ?, `last_simulation` = ?, `skills_state` = ?,
                        `status` = ?, `winner_id` = ?
                    WHERE `id` = ?
                ");
                $stmtUpdate->execute([
                    $hps[$hostId], $hps[$guestId],
                    $positions[$hostId]['x'], $positions[$hostId]['y'], $positions[$hostId]['facing'],
                    $positions[$guestId]['x'], $positions[$guestId]['y'], $positions[$guestId]['facing'],
                    $hostDelay, $guestDelay,
                    $nextTurnUserId, $nextTurnNumber,
                    $newWindSpeed, $newWindDir,
                    json_encode($carves, JSON_UNESCAPED_UNICODE),
                    json_encode($simulation, JSON_UNESCAPED_UNICODE),
                    json_encode($skillsState, JSON_UNESCAPED_UNICODE),
                    $newStatus, $winnerId,
                    (int)$session['id'],
                ]);

                $pdo->commit();
                jsonResponse([
                    'success' => true,
                    'simulation' => $simulation,
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        case 'skip': {
            $pdo->beginTransaction();
            try {
                $session = loadAuthorizedSession($pdo, $req, $userId, true);
                if ($session['status'] !== 'active') {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'การแข่งขันจบลงแล้ว'], 409);
                }

                if ((int)$session['current_turn_user_id'] !== $userId) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'message' => 'ยังไม่ถึงเทิร์นของคุณ'], 403);
                }

                $hostId = (int)$session['host_id'];
                $guestId = (int)$session['guest_id'];
                $isHost = ($hostId === $userId);
                $stats = getPlayerCombatStats($pdo, $userId);

                $skillsState = gameLoadSkillsState($session, $hostId, $guestId);
                $userKey = (string)$userId;
                $fromFreeze = !empty($req['from_freeze']);
                if ($fromFreeze && (int)($skillsState[$userKey]['frozenTurns'] ?? 0) > 0) {
                    $skillsState[$userKey]['frozenTurns'] = max(0, (int)$skillsState[$userKey]['frozenTurns'] - 1);
                }
                foreach ($skillsState[$userKey]['skills'] as &$skSt) {
                    if ((int)$skSt['currentCooldown'] > 0) {
                        $skSt['currentCooldown'] = (int)$skSt['currentCooldown'] - 1;
                    }
                }
                unset($skSt);

                $moveUsed = (float)($isHost ? $session['host_move_used'] : $session['guest_move_used']);
                $baseDelay = max(80, 150 - (int)floor($stats['agi'] * 1));
                $moveDelay = (int)round($moveUsed * 0.5);
                $addedDelay = $baseDelay + $moveDelay;

                $hostDelay = (int)$session['host_delay'];
                $guestDelay = (int)$session['guest_delay'];
                if ($isHost) {
                    $hostDelay += $addedDelay;
                } else {
                    $guestDelay += $addedDelay;
                }

                $nextTurnUserId = ($hostDelay <= $guestDelay) ? $hostId : $guestId;

                $newWindTenths = random_int(-40, 40);
                $newWindDir = $newWindTenths < 0 ? -1 : 1;
                $newWindSpeed = round(abs($newWindTenths) / 10.0, 1);
                $nextTurnNumber = (int)$session['turn_number'] + 1;

                $simulation = [
                    'turn_number' => (int)$session['turn_number'],
                    'shooter_id' => $userId,
                    'skill' => $fromFreeze ? 'frozen_skip' : 'skip',
                    'projectiles' => [],
                    'explosions' => [],
                    'heals' => [],
                    'falls' => [],
                    'teleports' => [],
                    'freezes' => [],
                    'skills_state' => $skillsState,
                    'hp_updates' => [
                        'host' => (int)$session['host_hp'],
                        'guest' => (int)$session['guest_hp'],
                        (string)$hostId => (int)$session['host_hp'],
                        (string)$guestId => (int)$session['guest_hp'],
                    ],
                    'delays' => [
                        'host' => $hostDelay,
                        'guest' => $guestDelay,
                        'added' => $addedDelay,
                    ],
                    'next_turn' => $nextTurnUserId,
                    'new_wind' => [
                        'speed' => $newWindSpeed,
                        'direction' => $newWindDir,
                        'value' => round($newWindSpeed * $newWindDir, 1),
                    ],
                    'winner_id' => null,
                ];

                $stmtUpdate = $pdo->prepare("
                    UPDATE `game_sessions` SET
                        `host_delay` = ?, `guest_delay` = ?,
                        `host_move_used` = 0, `guest_move_used` = 0,
                        `current_turn_user_id` = ?, `turn_number` = ?,
                        `wind_speed` = ?, `wind_direction` = ?,
                        `last_simulation` = ?, `skills_state` = ?
                    WHERE `id` = ?
                ");
                $stmtUpdate->execute([
                    $hostDelay, $guestDelay,
                    $nextTurnUserId, $nextTurnNumber,
                    $newWindSpeed, $newWindDir,
                    json_encode($simulation, JSON_UNESCAPED_UNICODE),
                    json_encode($skillsState, JSON_UNESCAPED_UNICODE),
                    (int)$session['id'],
                ]);

                $pdo->commit();
                jsonResponse([
                    'success' => true,
                    'simulation' => $simulation,
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        case 'sandbox_complete': {
            $result = strtolower(trim((string)($req['result'] ?? 'win')));
            $turns = max(1, (int)($req['turns'] ?? 1));
            $damageDealt = max(0, (int)($req['damage_dealt'] ?? 0));
            $difficulty = strtolower(trim((string)($req['difficulty'] ?? 'normal')));

            $diffMult = ($difficulty === 'hard') ? 1.5 : (($difficulty === 'easy') ? 0.8 : 1.0);
            if ($result === 'win') {
                $expGain = (int)round((80 + min(60, $turns * 4) + min(40, floor($damageDealt / 50))) * $diffMult);
                $coinGain = (int)round((60 + min(40, $turns * 2)) * $diffMult);
            } else {
                $expGain = (int)round((25 + min(25, $turns * 2)) * $diffMult);
                $coinGain = (int)round((15 + min(20, $turns * 1)) * $diffMult);
            }

            $pdo->beginTransaction();
            try {
                $isWin = ($result === 'win');
                $rewards = grantPlayerRewards($pdo, $userId, $expGain, $coinGain, $isWin);

                $char = function_exists('getCharacterByUserId') ? getCharacterByUserId($pdo, $userId) : null;
                if ($char) {
                    $cid = (int)$char['id'];
                    $trackList = ['battle_play' => 1];
                    if ($isWin) {
                        $trackList['battle_win'] = 1;
                        $trackList['pve_clear'] = 1;
                    }
                    if ($damageDealt > 0) {
                        $trackList['damage_dealt'] = $damageDealt;
                    }
                    foreach ($trackList as $qt => $amt) {
                        $pdo->prepare("
                            UPDATE character_quests cq
                            JOIN quests q ON q.id = cq.quest_id
                            SET cq.progress = LEAST(q.target_count, cq.progress + ?),
                                cq.is_completed = IF(cq.progress + ? >= q.target_count, 1, cq.is_completed)
                            WHERE cq.character_id = ? AND q.quest_type = ? AND cq.is_claimed = 0
                        ")->execute([$amt, $amt, $cid, $qt]);
                    }
                }

                $pdo->commit();

                $drawToken = bin2hex(random_bytes(16));
                if (!isset($_SESSION['battle_draw_tokens']) || !is_array($_SESSION['battle_draw_tokens'])) {
                    $_SESSION['battle_draw_tokens'] = [];
                }
                $_SESSION['battle_draw_tokens'][$drawToken] = [
                    'user_id' => $userId,
                    'is_win' => $isWin,
                    'used' => false,
                ];

                jsonResponse([
                    'success' => true,
                    'message' => $result === 'win' ? 'เอาชนะ Bot สำเร็จ!' : 'จบการฝึกซ้อม Sandbox',
                    'result' => $result,
                    'rewards' => $rewards,
                    'draw_token' => $drawToken,
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        case 'battle_card_draw': {
            $mode = strtolower(trim((string)($req['mode'] ?? 'sandbox')));
            $cardIndex = (int)($req['card_index'] ?? -1);
            if ($cardIndex < 0 || $cardIndex > 7) {
                jsonResponse(['success' => false, 'message' => 'กรุณาเลือกการ์ดหมายเลข 1-8'], 400);
            }

            $isWin = false;
            $drawToken = '';
            $pvpClaimKey = '';

            if ($mode === 'pvp') {
                $session = loadAuthorizedSession($pdo, $req, $userId, false);
                if (($session['status'] ?? '') !== 'finished') {
                    jsonResponse(['success' => false, 'message' => 'การแข่งขันยังไม่จบสิ้น'], 400);
                }
                $pvpClaimKey = 'pvp_card_drawn_' . (int)$session['id'] . '_' . $userId;
                if (!empty($_SESSION[$pvpClaimKey])) {
                    jsonResponse(['success' => false, 'message' => 'คุณเปิดการ์ดรางวัลของรอบนี้ไปแล้ว'], 400);
                }
                $isWin = ((int)($session['winner_id'] ?? 0) === $userId);
            } else {
                $drawToken = trim((string)($req['draw_token'] ?? ''));
                $tokenInfo = $_SESSION['battle_draw_tokens'][$drawToken] ?? null;
                if (!$tokenInfo || (int)$tokenInfo['user_id'] !== $userId) {
                    jsonResponse(['success' => false, 'message' => 'ไม่พบสิทธิ์เปิดการ์ดรางวัล หรือหมดอายุแล้ว'], 400);
                }
                if (!empty($tokenInfo['used'])) {
                    jsonResponse(['success' => false, 'message' => 'คุณเปิดการ์ดรางวัลของรอบนี้ไปแล้ว'], 400);
                }
                $isWin = (bool)$tokenInfo['is_win'];
            }

            $deck = buildNormalBattleCardDeck($pdo, $isWin);
            $picked = $deck[$cardIndex];

            $pdo->beginTransaction();
            try {
                grantBattleCardReward($pdo, $userId, $picked);
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }

            if ($mode === 'pvp' && $pvpClaimKey !== '') {
                $_SESSION[$pvpClaimKey] = true;
            } elseif ($drawToken !== '' && isset($_SESSION['battle_draw_tokens'][$drawToken])) {
                $_SESSION['battle_draw_tokens'][$drawToken]['used'] = true;
            }

            jsonResponse([
                'success' => true,
                'picked_index' => $cardIndex,
                'picked_reward' => $picked,
                'all_cards' => $deck,
                'is_win' => $isWin,
            ]);
        }

        default:
            jsonResponse(['success' => false, 'message' => 'ไม่รองรับคำสั่งนี้: ' . $action], 400);
    }
} catch (Throwable $e) {
    jsonResponse([
        'success' => false,
        'message' => 'เกิดข้อผิดพลาดในระบบการต่อสู้: ' . $e->getMessage(),
    ], 500);
}
