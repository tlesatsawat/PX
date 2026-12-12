<?php
declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$action = strtolower(trim(getRequestAction()));
if ($action === '') {
    $action = $_SERVER['REQUEST_METHOD'] === 'POST' ? 'buy' : 'list';
}

try {
    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];

    switch ($action) {
        case 'list': {
            $stmt = $pdo->query("SELECT * FROM items WHERE is_shop = 1 ORDER BY min_level ASC, id ASC");
            $items = [];
            foreach ($stmt->fetchAll() as $row) {
                $items[] = ploFormatItemRow($row);
            }
            jsonResponse([
                'ok' => true,
                'success' => true,
                'items' => $items,
            ]);
        }

        case 'buy': {
            $input = readJsonInput();
            $itemId = (int)($input['item_id'] ?? 0);
            $qty = max(1, min(999, (int)($input['quantity'] ?? 1)));
            if ($itemId <= 0) {
                jsonResponse(['success' => false, 'error' => 'ไม่พบสินค้าที่ต้องการซื้อ'], 400);
            }

            $pdo->beginTransaction();
            try {
                $cStmt = $pdo->prepare('SELECT * FROM characters WHERE id = ? FOR UPDATE');
                $cStmt->execute([$charId]);
                $lockedChar = $cStmt->fetch();

                $iStmt = $pdo->prepare('SELECT * FROM items WHERE id = ? AND is_shop = 1 LIMIT 1');
                $iStmt->execute([$itemId]);
                $item = $iStmt->fetch();
                if (!$item) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'สินค้านี้ไม่มีจำหน่ายในร้านค้า'], 404);
                }
                $maxPerTx = max(1, (int)($item['max_buy_per_tx'] ?? 99));
                if ($qty > $maxPerTx) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => "สินค้านี้ซื้อได้สูงสุด {$maxPerTx} ชิ้นต่อครั้ง"], 400);
                }

                $buyGold = (int)$item['buy_gold'];
                $buyGems = (int)$item['buy_gems'];
                $useGems = ($buyGems > 0 && $buyGold <= 0);
                $totalGoldCost = $useGems ? 0 : ($buyGold * $qty);
                $totalGemCost = $useGems ? ($buyGems * $qty) : 0;

                if ($totalGoldCost <= 0 && $totalGemCost <= 0) {
                    $totalGoldCost = 100 * $qty;
                }

                if ($totalGoldCost > 0 && (int)$lockedChar['gold'] < $totalGoldCost) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'เหรียญทองไม่เพียงพอ'], 400);
                }
                if ($totalGemCost > 0 && (int)$lockedChar['gems'] < $totalGemCost) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'เพชรไม่เพียงพอ'], 400);
                }

                $pdo->prepare('UPDATE characters SET gold = gold - ?, gems = gems - ? WHERE id = ?')
                    ->execute([$totalGoldCost, $totalGemCost, $charId]);

                $stackable = in_array((string)$item['category'], ['stone_enhance', 'stone_socket', 'consumable', 'material'], true);
                if ($stackable) {
                    $exStmt = $pdo->prepare('SELECT id FROM character_items WHERE character_id = ? AND item_id = ? AND is_equipped = 0 LIMIT 1 FOR UPDATE');
                    $exStmt->execute([$charId, $itemId]);
                    $exId = (int)$exStmt->fetchColumn();
                    if ($exId > 0) {
                        $pdo->prepare('UPDATE character_items SET quantity = quantity + ? WHERE id = ?')->execute([$qty, $exId]);
                    } else {
                        $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, ?, 0)')
                            ->execute([$charId, $itemId, $qty]);
                    }
                } else {
                    for ($n = 0; $n < $qty; $n++) {
                        $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped) VALUES (?, ?, 1, 0)')
                            ->execute([$charId, $itemId]);
                    }
                }

                if ($totalGoldCost > 0) {
                    ploTrackQuestProgress($pdo, $charId, 'SPEND_GOLD', $totalGoldCost);
                }

                $pdo->commit();
                jsonResponse([
                    'ok' => true,
                    'success' => true,
                    'message' => "ซื้อ {$item['name']} x{$qty} สำเร็จ!",
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        default:
            jsonResponse(['success' => false, 'error' => "ไม่รองรับคำสั่งร้านค้า: {$action}"], 400);
    }
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 400);
}
