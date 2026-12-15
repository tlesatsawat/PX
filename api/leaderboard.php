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
        SELECT c.id, c.user_id, c.name, c.level, c.exp, c.wins, c.losses,
               c.class_type,
               COALESCE(c.hero_class, 'swordsman') AS hero_class,
               COALESCE(c.hero_skin, '') AS hero_skin,
               COALESCE(u.vip_level, 0) AS vip_level,
               COALESCE(g.name, '') AS guild_name
        FROM characters c
        LEFT JOIN users u ON u.id = c.user_id
        LEFT JOIN guild_members gm ON gm.character_id = c.id
        LEFT JOIN guilds g ON g.id = gm.guild_id
        ORDER BY {$orderBy}
        LIMIT 40
    ");
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

    $list = [];
    foreach ($rows as $r) {
        $full = function_exists('computeCharacterFullStats') ? computeCharacterFullStats($pdo, $r) : [];
        $fc = (int)($full['combat_power'] ?? ($r['level'] * 1200 + $r['wins'] * 150));
        $list[] = [
            'id' => (int)$r['id'],
            'name' => (string)$r['name'],
            'level' => (int)$r['level'],
            'wins' => (int)$r['wins'],
            'fc' => $fc,
            'hero_class' => (string)($r['hero_class'] ?: 'swordsman'),
            'hero_skin' => (string)($r['hero_skin'] ?: ('hero_' . ($r['hero_class'] ?: 'swordsman'))),
            'vip_level' => (int)$r['vip_level'],
            'guild_name' => (string)$r['guild_name'],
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
