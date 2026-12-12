<?php
/**
 * Pixel Legends Online - Hall of Fame Leaderboard API
 * Tabs: power | level | guild | charm
 */
declare(strict_types=1);
require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$tab = strtolower(trim((string) ($_GET['tab'] ?? $_POST['tab'] ?? 'power')));

try {
    $meChar = null;
    try { $meChar = requireCharacter($pdo); } catch (Throwable $e) { $meChar = null; }
    $myId = $meChar ? (int) $meChar['id'] : 0;

    $rows = [];
    if ($tab === 'guild') {
        try {
            $sql = "
                SELECT g.id, g.name AS guild_name, g.level AS guild_level,
                       COUNT(gm.character_id) AS member_count,
                       COALESCE(SUM(c.power_rating), 0) AS combat_power,
                       COALESCE(MAX(c.level), g.level) AS level
                FROM guilds g
                LEFT JOIN guild_members gm ON gm.guild_id = g.id
                LEFT JOIN characters c ON c.id = gm.character_id
                GROUP BY g.id
                ORDER BY combat_power DESC, g.level DESC, g.id ASC
                LIMIT 50
            ";
            $stmt = $pdo->query($sql);
            $i = 1;
            foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $rows[] = [
                    'id' => (int) $r['id'],
                    'rank' => $i++,
                    'name' => (string) $r['guild_name'],
                    'guild_name' => (string) $r['guild_name'],
                    'guild_level' => (int) ($r['guild_level'] ?? 1),
                    'level' => (int) ($r['guild_level'] ?? 1),
                    'member_count' => (int) ($r['member_count'] ?? 0),
                    'combat_power' => (int) ($r['combat_power'] ?? 0),
                    'wins' => (int) ($r['member_count'] ?? 0),
                ];
            }
        } catch (Throwable $e) {
            $rows = [];
        }
        jsonResponse(['ok' => true, 'success' => true, 'tab' => 'guild', 'ranking' => $rows, 'my_rank' => null]);
    }

    $orderBy = $tab === 'level'
        ? 'c.level DESC, c.exp DESC, c.power_rating DESC'
        : ($tab === 'charm'
            ? 'c.wins DESC, c.power_rating DESC, c.level DESC'
            : 'c.power_rating DESC, c.level DESC, c.id ASC');

    $sql = "
        SELECT c.id, c.name, c.level, c.class_type, c.gender, c.skin_color, c.hair_color, c.hair_style,
               c.fashion_body, c.fashion_head, c.fashion_weapon,
               c.power_rating, c.wins, c.losses,
               g.name AS guild_name
        FROM characters c
        LEFT JOIN guild_members gm ON gm.character_id = c.id
        LEFT JOIN guilds g ON g.id = gm.guild_id
        ORDER BY {$orderBy}
        LIMIT 60
    ";
    $stmt = $pdo->query($sql);
    $myRank = null;
    $i = 1;
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $cid = (int) $r['id'];
        if ($myId > 0 && $cid === $myId) $myRank = $i;
        $rows[] = [
            'id' => $cid,
            'rank' => $i++,
            'name' => (string) $r['name'],
            'level' => (int) ($r['level'] ?? 1),
            'class_type' => (string) ($r['class_type'] ?? 'gunner'),
            'gender' => (string) ($r['gender'] ?? 'male'),
            'skin_color' => (string) ($r['skin_color'] ?? '#f1c27d'),
            'hair_color' => (string) ($r['hair_color'] ?? '#3b2f2f'),
            'hair_style' => (int) ($r['hair_style'] ?? 1),
            'fashion_body' => $r['fashion_body'],
            'fashion_head' => $r['fashion_head'],
            'fashion_weapon' => $r['fashion_weapon'],
            'combat_power' => (int) ($r['power_rating'] ?? 0),
            'wins' => (int) ($r['wins'] ?? 0),
            'losses' => (int) ($r['losses'] ?? 0),
            'charm' => (int) ($r['wins'] ?? 0),
            'guild_name' => $r['guild_name'] ? (string) $r['guild_name'] : null,
            'equipped' => [],
        ];
    }

    jsonResponse(['ok' => true, 'success' => true, 'tab' => $tab, 'ranking' => $rows, 'my_rank' => $myRank]);
} catch (Throwable $e) {
    jsonError($e->getMessage(), 400);
}
