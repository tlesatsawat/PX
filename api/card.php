<?php
/**
 * Pixel Legends Online - DDTank Card Album API
 * action=list   -> unlocked cards + set bonus
 * action=unlock -> consume one card item from the bag and add it to the album
 */
declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$input = readJsonInput();
$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? ($input['action'] ?? 'list'))));

const PLO_CARD_BONUS = [
    3  => ['atk' => 150, 'def' => 150, 'hp' => 2000],
    5  => ['atk' => 300, 'def' => 300, 'hp' => 4000],
    10 => ['atk' => 600, 'def' => 600, 'hp' => 8000],
];

try {
    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];

    if ($action === 'unlock') {
        $invId = (int)($input['inventory_id'] ?? 0);
        if ($invId <= 0) {
            jsonResponse(['success' => false, 'error' => 'ไม่พบการ์ดที่ต้องการใช้'], 400);
        }
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare("\n                SELECT ci.*, i.code, i.name\n                FROM character_items ci\n                JOIN items i ON i.id = ci.item_id\n                WHERE ci.id = ? AND ci.character_id = ? AND ci.is_equipped = 0\n                LIMIT 1 FOR UPDATE\n            ");
            $stmt->execute([$invId, $charId]);
            $row = $stmt->fetch();
            if (!$row) {
                $pdo->rollBack();
                jsonResponse(['success' => false, 'error' => 'ไม่พบการ์ดในกระเป๋า'], 404);
            }
            $code = (string)$row['code'];
            if (!str_starts_with($code, 'card_') || $code === 'card_exp_2x' || $code === 'card_vip_7d') {
                $pdo->rollBack();
                jsonResponse(['success' => false, 'error' => 'ไอเทมนี้ไม่ใช่การ์ดสะสม'], 400);
            }

            $pdo->prepare("INSERT IGNORE INTO character_cards (character_id, card_code) VALUES (?, ?)")
                ->execute([$charId, $code]);

            if ((int)$row['quantity'] > 1) {
                $pdo->prepare("UPDATE character_items SET quantity = quantity - 1 WHERE id = ?")->execute([$invId]);
            } else {
                $pdo->prepare("DELETE FROM character_items WHERE id = ?")->execute([$invId]);
            }
            $pdo->commit();

            $bundle = ploBuildCharacterBundle($pdo, $char);
            jsonResponse([
                'ok' => true,
                'success' => true,
                'message' => "ปลดล็อก {$row['name']} เข้าสมุดการ์ดแล้ว",
                'cards' => ploCardAlbum($pdo, $charId),
                'bag' => $bundle['bag'],
            ]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    jsonResponse(['ok' => true, 'success' => true, 'cards' => ploCardAlbum($pdo, $charId)]);
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 400);
}

function ploCardAlbum(PDO $pdo, int $charId): array
{
    $rows = $pdo->prepare("SELECT card_code FROM character_cards WHERE character_id = ?");
    $rows->execute([$charId]);
    $codes = array_map(static fn($r) => (string)$r['card_code'], $rows->fetchAll());

    $all = [];
    $stmt = $pdo->prepare("SELECT code, name, description, pixel_sprite, rarity FROM items WHERE code LIKE 'card\\_%' AND code NOT IN ('card_exp_2x','card_vip_7d') ORDER BY id ASC");
    $stmt->execute();
    foreach ($stmt->fetchAll() as $r) {
        $all[] = [
            'code' => $r['code'],
            'name' => $r['name'],
            'description' => $r['description'],
            'sprite' => $r['pixel_sprite'],
            'rarity' => $r['rarity'],
            'unlocked' => in_array($r['code'], $codes, true),
        ];
    }

    $count = count($codes);
    $bonus = ['atk' => 0, 'def' => 0, 'hp' => 0];
    foreach (PLO_CARD_BONUS as $need => $b) {
        if ($count >= $need) {
            $bonus['atk'] += $b['atk'];
            $bonus['def'] += $b['def'];
            $bonus['hp'] += $b['hp'];
        }
    }

    return [
        'all' => $all,
        'unlocked' => $codes,
        'count' => $count,
        'total' => count($all),
        'bonus' => $bonus,
        'tiers' => array_keys(PLO_CARD_BONUS),
    ];
}
