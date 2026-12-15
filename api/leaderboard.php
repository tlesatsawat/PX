<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';

header('Content-Type: application/json; charset=utf-8');

try {
    $pdo = getDb();
    $cat = strtolower(trim((string)($_GET['category'] ?? 'fc')));

    $orderBy = 'c.level DESC, c.wins DESC';
    if ($cat === 'dungeon' || $cat === 'wins') {
        $orderBy = 'c.wins DESC, c.level DESC';
    } elseif ($cat === 'level') {
        $orderBy = 'c.level DESC, c.exp DESC';
    }

    $stmt = $pdo->query("
        SELECT c.*,
               COALESCE(g.name, '') AS guild_name
        FROM characters c
        LEFT JOIN guild_members gm ON gm.character_id = c.id
        LEFT JOIN guilds g ON g.id = gm.guild_id
        ORDER BY {$orderBy}
        LIMIT 40
    ");
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

    $list = [];
    foreach ($rows as $r) {
        $full = function_exists('computeCharacterFullStats') ? computeCharacterFullStats($pdo, $r) : [];
        $fc = (int)($full['combat_power'] ?? ((int)$r['level'] * 1200 + (int)($r['wins'] ?? 0) * 150));
        $hCls = (string)($r['hero_class'] ?? 'swordsman');
        if ($hCls === '') $hCls = 'swordsman';
        $hSkin = (string)($r['hero_skin'] ?? '');
        if ($hSkin === '') $hSkin = 'hero_' . $hCls;
        $list[] = [
            'id' => (int)$r['id'],
            'name' => (string)$r['name'],
            'level' => (int)$r['level'],
            'wins' => (int)($r['wins'] ?? 0),
            'fc' => $fc,
            'hero_class' => $hCls,
            'hero_skin' => $hSkin,
            'vip_level' => (int)($r['vip_level'] ?? 0),
            'guild_name' => (string)($r['guild_name'] ?? ''),
        ];
    }

    if ($cat === 'fc') {
        usort($list, fn($a, $b) => $b['fc'] <=> $a['fc']);
    }

    echo json_encode([
        'ok' => true,
        'category' => $cat,
        'leaderboard' => array_slice($list, 0, 20),
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
}
