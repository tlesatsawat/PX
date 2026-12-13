<?php
declare(strict_types=1);

/**
 * Pixel Legends Online - Real-Time Auction House API
 * Supports Browse, Place Bid (+5% min + instant outbid refund), Instant Buyout (5% tax),
 * Create Auction from character_items, Claim Won/Expired items, and 6-hour System Event Auctions.
 */
require_once __DIR__ . '/_helpers.php';

$pdo = getDB();

function auctionEnsureSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS auctions (
            id INT AUTO_INCREMENT PRIMARY KEY,
            seller_id INT NOT NULL DEFAULT 0,
            seller_name VARCHAR(64) NOT NULL DEFAULT '[ระบบ - ลานประมูลหลวง]',
            item_id INT NOT NULL DEFAULT 0,
            category VARCHAR(32) NOT NULL DEFAULT 'weapon',
            item_name VARCHAR(120) NOT NULL DEFAULT '',
            item_data TEXT NOT NULL,
            start_bid BIGINT NOT NULL,
            current_bid BIGINT NOT NULL DEFAULT 0,
            highest_bidder_id INT NULL DEFAULT NULL,
            highest_bidder_name VARCHAR(64) NULL DEFAULT NULL,
            buyout_price BIGINT NOT NULL,
            currency_type ENUM('gold','diamond') NOT NULL DEFAULT 'gold',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            duration_hours INT NOT NULL DEFAULT 24,
            expires_at DATETIME NOT NULL,
            status ENUM('active','sold_bid','sold_buyout','expired','claimed') NOT NULL DEFAULT 'active',
            buyer_claimed TINYINT(1) NOT NULL DEFAULT 0,
            seller_claimed TINYINT(1) NOT NULL DEFAULT 0,
            is_system TINYINT(1) NOT NULL DEFAULT 0,
            INDEX idx_auc_status_exp (status, expires_at),
            INDEX idx_auc_cat (category, status),
            INDEX idx_auc_seller (seller_id),
            INDEX idx_auc_bidder (highest_bidder_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS auction_bids (
            id INT AUTO_INCREMENT PRIMARY KEY,
            auction_id INT NOT NULL,
            bidder_id INT NOT NULL,
            bidder_name VARCHAR(64) NOT NULL DEFAULT '',
            bid_amount BIGINT NOT NULL,
            bid_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_ab_auc (auction_id),
            INDEX idx_ab_bidder (bidder_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
}

function auctionMapCategory(string $cat, string $code = ''): string
{
    $c = strtolower($cat);
    $cd = strtolower($code);
    if ($c === 'weapon') return 'weapon';
    if (in_array($c, ['hat', 'cloth', 'eye', 'face', 'wing', 'armor', 'fashion'], true)) return 'cloth';
    if (in_array($c, ['stone_enhance', 'stone_socket', 'stone', 'gem'], true)) return 'stone';
    if ($c === 'pet_egg' || str_starts_with($cd, 'pet_') || str_starts_with($cd, 'egg_')) return 'pet';
    return 'rare';
}

function auctionCurrencyCol(string $currencyType): string
{
    return $currencyType === 'diamond' ? 'gems' : 'gold';
}

function auctionExpireFinished(PDO $pdo): void
{
    try {
        $pdo->exec("UPDATE auctions SET status = 'sold_bid' WHERE status = 'active' AND expires_at <= NOW() AND highest_bidder_id IS NOT NULL");
        $pdo->exec("UPDATE auctions SET status = 'expired' WHERE status = 'active' AND expires_at <= NOW() AND highest_bidder_id IS NULL");
    } catch (Throwable $e) {
        // Ignore transient cleanup issues
    }
}

function auctionSeedSystemEvents(PDO $pdo): void
{
    try {
        $recent = (int) $pdo->query("SELECT COUNT(*) FROM auctions WHERE is_system = 1 AND status = 'active' AND created_at > (NOW() - INTERVAL 6 HOUR)")->fetchColumn();
        if ($recent >= 2) return;

        $stmt = $pdo->query("SELECT * FROM items WHERE rarity IN ('legendary','epic','rare') ORDER BY RAND() LIMIT 3");
        $picked = $stmt ? $stmt->fetchAll(PDO::FETCH_ASSOC) : [];
        if (!$picked) {
            $stmt2 = $pdo->query("SELECT * FROM items ORDER BY id DESC LIMIT 3");
            $picked = $stmt2 ? $stmt2->fetchAll(PDO::FETCH_ASSOC) : [];
        }
        $ins = $pdo->prepare("
            INSERT INTO auctions (seller_id, seller_name, item_id, category, item_name, item_data, start_bid, current_bid, buyout_price, currency_type, duration_hours, expires_at, status, is_system)
            VALUES (0, '[ระบบ - ลานประมูลหลวง]', ?, ?, ?, ?, ?, 0, ?, ?, 6, DATE_ADD(NOW(), INTERVAL 6 HOUR), 'active', 1)
        ");
        foreach ($picked as $idx => $it) {
            $rarity = strtolower((string)($it['rarity'] ?? 'rare'));
            $isLegend = $rarity === 'legendary';
            $cur = $isLegend ? 'diamond' : 'gold';
            $startBid = $isLegend ? 250 : (5000 + $idx * 2500);
            $buyout = $isLegend ? 1200 : ($startBid * 3);
            $itemData = [
                'item_id' => (int)$it['id'],
                'code' => (string)($it['code'] ?? ''),
                'name' => (string)$it['name'],
                'category' => (string)($it['category'] ?? 'weapon'),
                'rarity' => $rarity,
                'enhance_level' => $isLegend ? 9 : 5,
                'atk' => (int)($it['base_atk'] ?? $it['atk'] ?? 0),
                'def' => (int)($it['base_def'] ?? $it['def'] ?? 0),
                'agi' => (int)($it['base_agi'] ?? $it['agi'] ?? 0),
                'luk' => (int)($it['base_luk'] ?? $it['luk'] ?? 0),
                'hp' => (int)($it['base_hp'] ?? $it['hp'] ?? 0),
                'pixel_sprite' => isset($it['pixel_sprite']) ? (string)$it['pixel_sprite'] : '',
                'icon_color' => isset($it['icon_color']) ? (string)$it['icon_color'] : '#f59e0b',
                'description' => (string)($it['description'] ?? 'ไอเทมลิมิเต็ดจากลานประมูลหลวง'),
            ];
            $ins->execute([
                (int)$it['id'],
                auctionMapCategory((string)($it['category'] ?? ''), (string)($it['code'] ?? '')),
                (string)$it['name'],
                json_encode($itemData, JSON_UNESCAPED_UNICODE),
                $startBid,
                $buyout,
                $cur,
            ]);
        }
    } catch (Throwable $e) {
        // Do not block listing if seeding fails
    }
}

function auctionGrantItemToChar(PDO $pdo, int $charId, array $itemData): void
{
    $itemId = (int)($itemData['item_id'] ?? 0);
    if ($itemId <= 0) return;
    $enh = (int)($itemData['enhance_level'] ?? 0);
    $pdo->prepare("
        INSERT INTO character_items (character_id, item_id, quantity, is_equipped, enhance_level, refine_atk, refine_def, refine_agi, refine_luk, socket_1, socket_2, socket_3)
        VALUES (?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, ?)
    ")->execute([
        $charId,
        $itemId,
        $enh,
        (int)($itemData['refine_atk'] ?? 0),
        (int)($itemData['refine_def'] ?? 0),
        (int)($itemData['refine_agi'] ?? 0),
        (int)($itemData['refine_luk'] ?? 0),
        !empty($itemData['socket_1']) ? (int)$itemData['socket_1'] : null,
        !empty($itemData['socket_2']) ? (int)$itemData['socket_2'] : null,
        !empty($itemData['socket_3']) ? (int)$itemData['socket_3'] : null,
    ]);
}

function auctionFormatRow(array $r): array
{
    $data = json_decode((string)($r['item_data'] ?? '{}'), true);
    if (!is_array($data)) $data = [];
    $expTs = strtotime((string)($r['expires_at'] ?? 'now')) ?: time();
    return [
        'id' => (int)$r['id'],
        'seller_id' => (int)$r['seller_id'],
        'seller_name' => (string)$r['seller_name'],
        'item_id' => (int)$r['item_id'],
        'category' => (string)$r['category'],
        'item_name' => (string)$r['item_name'],
        'item_data' => $data,
        'start_bid' => (int)$r['start_bid'],
        'current_bid' => (int)$r['current_bid'],
        'highest_bidder_id' => $r['highest_bidder_id'] !== null ? (int)$r['highest_bidder_id'] : null,
        'highest_bidder_name' => $r['highest_bidder_name'] !== null ? (string)$r['highest_bidder_name'] : null,
        'buyout_price' => (int)$r['buyout_price'],
        'currency_type' => (string)$r['currency_type'],
        'duration_hours' => (int)$r['duration_hours'],
        'expires_at' => (string)$r['expires_at'],
        'seconds_left' => max(0, $expTs - time()),
        'status' => (string)$r['status'],
        'buyer_claimed' => (int)($r['buyer_claimed'] ?? 0),
        'seller_claimed' => (int)($r['seller_claimed'] ?? 0),
        'is_system' => (int)($r['is_system'] ?? 0),
    ];
}

auctionEnsureSchema($pdo);
auctionExpireFinished($pdo);
auctionSeedSystemEvents($pdo);

$char = requireCharacter($pdo);
$cid = (int)$char['id'];
$cname = (string)($char['name'] ?? 'Player');
$input = readJsonInput();
$action = strtolower((string)($input['action'] ?? $_GET['action'] ?? 'list_auctions'));

if ($action === 'list_auctions') {
    $cat = strtolower(trim((string)($input['category'] ?? $_GET['category'] ?? 'all')));
    $q = trim((string)($input['q'] ?? $_GET['q'] ?? ''));

    $sql = "SELECT * FROM auctions WHERE status = 'active' AND expires_at > NOW()";
    $params = [];
    if ($cat !== '' && $cat !== 'all') {
        $sql .= " AND category = ?";
        $params[] = $cat;
    }
    if ($q !== '') {
        $sql .= " AND (item_name LIKE ? OR seller_name LIKE ?)";
        $like = '%' . $q . '%';
        $params[] = $like;
        $params[] = $like;
    }
    $sql .= " ORDER BY is_system DESC, expires_at ASC LIMIT 60";
    $st = $pdo->prepare($sql);
    $st->execute($params);
    $rows = array_map('auctionFormatRow', $st->fetchAll(PDO::FETCH_ASSOC));

    jsonResponse([
        'ok' => true,
        'auctions' => $rows,
        'gold' => (int)($char['gold'] ?? 0),
        'gems' => (int)($char['gems'] ?? 0),
        'server_time' => time(),
    ]);
}

if ($action === 'my_auctions') {
    $st = $pdo->prepare("
        SELECT DISTINCT a.* FROM auctions a
        LEFT JOIN auction_bids b ON b.auction_id = a.id AND b.bidder_id = ?
        WHERE a.seller_id = ? OR a.highest_bidder_id = ? OR b.bidder_id = ?
        ORDER BY a.id DESC LIMIT 60
    ");
    $st->execute([$cid, $cid, $cid, $cid]);
    $rows = array_map('auctionFormatRow', $st->fetchAll(PDO::FETCH_ASSOC));
    jsonResponse(['ok' => true, 'auctions' => $rows, 'my_char_id' => $cid]);
}

if ($action === 'create_auction') {
    $invId = (int)($input['character_item_id'] ?? 0);
    $startBid = max(10, (int)($input['start_bid'] ?? 0));
    $buyout = max($startBid, (int)($input['buyout_price'] ?? 0));
    $dur = in_array((int)($input['duration_hours'] ?? 24), [12, 24, 48], true) ? (int)$input['duration_hours'] : 24;
    $currency = ($input['currency_type'] ?? 'gold') === 'diamond' ? 'diamond' : 'gold';

    if ($invId <= 0) jsonError('กรุณาเลือกไอเทมจากกระเป๋า', 400);

    $pdo->beginTransaction();
    try {
        $st = $pdo->prepare("
            SELECT i.*, ci.id AS ci_id, ci.character_id, ci.item_id AS ci_item_id, ci.quantity, ci.is_equipped,
                   ci.enhance_level, ci.refine_atk, ci.refine_def, ci.refine_agi, ci.refine_luk,
                   ci.socket_1, ci.socket_2, ci.socket_3
            FROM character_items ci
            JOIN items i ON i.id = ci.item_id
            WHERE ci.id = ? AND ci.character_id = ? AND ci.is_equipped = 0
            FOR UPDATE
        ");
        $st->execute([$invId, $cid]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            $pdo->rollBack();
            jsonError('ไม่พบไอเทมในกระเป๋า หรือไอเทมกำลังถูกสวมใส่อยู่', 400);
        }

        $fee = max(50, (int)round($startBid * 0.02));
        $curGold = (int)$pdo->query("SELECT gold FROM characters WHERE id = {$cid} FOR UPDATE")->fetchColumn();
        if ($curGold < $fee) {
            $pdo->rollBack();
            jsonError('เหรียญทองไม่พอสำหรับค่าธรรมเนียมลงประมูล (' . number_format($fee) . ' ทอง)', 400);
        }

        if ((int)($row['quantity'] ?? 1) > 1) {
            $pdo->prepare("UPDATE character_items SET quantity = quantity - 1 WHERE id = ?")->execute([$invId]);
        } else {
            $pdo->prepare("DELETE FROM character_items WHERE id = ?")->execute([$invId]);
        }
        $pdo->prepare("UPDATE characters SET gold = gold - ? WHERE id = ?")->execute([$fee, $cid]);

        $realItemId = (int)($row['ci_item_id'] ?? $row['item_id'] ?? $row['id'] ?? 0);
        $itemData = [
            'item_id' => $realItemId,
            'code' => (string)($row['code'] ?? ''),
            'name' => (string)($row['name'] ?? ''),
            'category' => (string)($row['category'] ?? 'material'),
            'rarity' => (string)($row['rarity'] ?? 'common'),
            'enhance_level' => (int)($row['enhance_level'] ?? 0),
            'refine_atk' => (int)($row['refine_atk'] ?? 0),
            'refine_def' => (int)($row['refine_def'] ?? 0),
            'refine_agi' => (int)($row['refine_agi'] ?? 0),
            'refine_luk' => (int)($row['refine_luk'] ?? 0),
            'socket_1' => !empty($row['socket_1']) ? (int)$row['socket_1'] : null,
            'socket_2' => !empty($row['socket_2']) ? (int)$row['socket_2'] : null,
            'socket_3' => !empty($row['socket_3']) ? (int)$row['socket_3'] : null,
            'atk' => (int)($row['base_atk'] ?? $row['atk'] ?? 0),
            'def' => (int)($row['base_def'] ?? $row['def'] ?? 0),
            'agi' => (int)($row['base_agi'] ?? $row['agi'] ?? 0),
            'luk' => (int)($row['base_luk'] ?? $row['luk'] ?? 0),
            'hp' => (int)($row['base_hp'] ?? $row['hp'] ?? 0),
            'pixel_sprite' => isset($row['pixel_sprite']) ? (string)$row['pixel_sprite'] : '',
            'icon_color' => isset($row['icon_color']) ? (string)$row['icon_color'] : '#f59e0b',
            'description' => (string)($row['description'] ?? ''),
        ];

        $pdo->prepare("
            INSERT INTO auctions (seller_id, seller_name, item_id, category, item_name, item_data, start_bid, current_bid, buyout_price, currency_type, duration_hours, expires_at, status, is_system)
            VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR), 'active', 0)
        ")->execute([
            $cid,
            $cname,
            $realItemId,
            auctionMapCategory((string)($row['category'] ?? ''), (string)($row['code'] ?? '')),
            (string)($row['name'] ?? ''),
            json_encode($itemData, JSON_UNESCAPED_UNICODE),
            $startBid,
            $buyout,
            $currency,
            $dur,
            $dur,
        ]);
        $aucId = (int)$pdo->lastInsertId();
        $pdo->commit();
        jsonResponse(['ok' => true, 'auction_id' => $aucId, 'fee' => $fee, 'message' => 'ลงขายประมูลสำเร็จ!']);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        jsonError($e->getMessage(), 400);
    }
}

if ($action === 'place_bid') {
    $aucId = (int)($input['auction_id'] ?? 0);
    $amount = (int)($input['bid_amount'] ?? 0);
    if ($aucId <= 0) jsonError('ไม่พบรหัสรายการประมูล', 400);

    $pdo->beginTransaction();
    try {
        $st = $pdo->prepare("SELECT * FROM auctions WHERE id = ? FOR UPDATE");
        $st->execute([$aucId]);
        $auc = $st->fetch(PDO::FETCH_ASSOC);
        if (!$auc || $auc['status'] !== 'active' || strtotime((string)$auc['expires_at']) <= time()) {
            $pdo->rollBack();
            jsonError('รายการประมูลนี้สิ้นสุดแล้ว', 400);
        }
        if ((int)$auc['seller_id'] === $cid) {
            $pdo->rollBack();
            jsonError('ไม่สามารถประมูลสินค้าของตัวเองได้', 400);
        }
        $minBid = (int)$auc['current_bid'] > 0
            ? (int)ceil((int)$auc['current_bid'] * 1.05)
            : (int)$auc['start_bid'];
        if ($amount < $minBid) {
            $pdo->rollBack();
            jsonError('ต้องเสนอราคาขั้นต่ำ ' . number_format($minBid), 400);
        }

        $col = auctionCurrencyCol((string)$auc['currency_type']);
        $bal = (int)$pdo->query("SELECT {$col} FROM characters WHERE id = {$cid} FOR UPDATE")->fetchColumn();
        if ($bal < $amount) {
            $pdo->rollBack();
            jsonError(($col === 'gems' ? 'เพชร' : 'เหรียญทอง') . 'ไม่เพียงพอ', 400);
        }

        // Deduct from new bidder
        $pdo->prepare("UPDATE characters SET {$col} = {$col} - ? WHERE id = ?")->execute([$amount, $cid]);

        // Instant refund to previous highest bidder
        if (!empty($auc['highest_bidder_id']) && (int)$auc['current_bid'] > 0) {
            $pdo->prepare("UPDATE characters SET {$col} = {$col} + ? WHERE id = ?")
                ->execute([(int)$auc['current_bid'], (int)$auc['highest_bidder_id']]);
        }

        $pdo->prepare("UPDATE auctions SET current_bid = ?, highest_bidder_id = ?, highest_bidder_name = ? WHERE id = ?")
            ->execute([$amount, $cid, $cname, $aucId]);
        $pdo->prepare("INSERT INTO auction_bids (auction_id, bidder_id, bidder_name, bid_amount) VALUES (?,?,?,?)")
            ->execute([$aucId, $cid, $cname, $amount]);

        $pdo->commit();
        jsonResponse(['ok' => true, 'message' => 'เสนอราคา ' . number_format($amount) . ' สำเร็จ!']);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        jsonError($e->getMessage(), 400);
    }
}

if ($action === 'buyout') {
    $aucId = (int)($input['auction_id'] ?? 0);
    if ($aucId <= 0) jsonError('ไม่พบรหัสรายการประมูล', 400);

    $pdo->beginTransaction();
    try {
        $st = $pdo->prepare("SELECT * FROM auctions WHERE id = ? FOR UPDATE");
        $st->execute([$aucId]);
        $auc = $st->fetch(PDO::FETCH_ASSOC);
        if (!$auc || $auc['status'] !== 'active' || strtotime((string)$auc['expires_at']) <= time()) {
            $pdo->rollBack();
            jsonError('รายการนี้ถูกซื้อไปแล้วหรือหมดเวลา', 400);
        }
        if ((int)$auc['seller_id'] === $cid) {
            $pdo->rollBack();
            jsonError('ไม่สามารถซื้อสินค้าของตัวเองได้', 400);
        }
        $price = (int)$auc['buyout_price'];
        $col = auctionCurrencyCol((string)$auc['currency_type']);
        $bal = (int)$pdo->query("SELECT {$col} FROM characters WHERE id = {$cid} FOR UPDATE")->fetchColumn();
        if ($bal < $price) {
            $pdo->rollBack();
            jsonError(($col === 'gems' ? 'เพชร' : 'เหรียญทอง') . 'ไม่เพียงพอสำหรับการซื้อทันที', 400);
        }

        // Deduct buyer
        $pdo->prepare("UPDATE characters SET {$col} = {$col} - ? WHERE id = ?")->execute([$price, $cid]);

        // Refund previous highest bidder if any
        if (!empty($auc['highest_bidder_id']) && (int)$auc['current_bid'] > 0) {
            $pdo->prepare("UPDATE characters SET {$col} = {$col} + ? WHERE id = ?")
                ->execute([(int)$auc['current_bid'], (int)$auc['highest_bidder_id']]);
        }

        // Pay seller immediately minus 5% market tax (if not system auction)
        $payout = (int)floor($price * 0.95);
        if ((int)$auc['seller_id'] > 0) {
            $pdo->prepare("UPDATE characters SET {$col} = {$col} + ? WHERE id = ?")->execute([$payout, (int)$auc['seller_id']]);
        }

        // Grant item directly to buyer
        $itemData = json_decode((string)$auc['item_data'], true) ?: [];
        auctionGrantItemToChar($pdo, $cid, $itemData);

        $pdo->prepare("UPDATE auctions SET status = 'sold_buyout', current_bid = ?, highest_bidder_id = ?, highest_bidder_name = ?, buyer_claimed = 1, seller_claimed = 1 WHERE id = ?")
            ->execute([$price, $cid, $cname, $aucId]);

        $pdo->commit();
        jsonResponse(['ok' => true, 'message' => 'ซื้อทันทีสำเร็จ! ไอเทมถูกส่งเข้ากระเป๋าแล้ว']);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        jsonError($e->getMessage(), 400);
    }
}

if ($action === 'claim_auction') {
    $aucId = (int)($input['auction_id'] ?? 0);
    if ($aucId <= 0) jsonError('ไม่พบรหัสรายการประมูล', 400);

    $pdo->beginTransaction();
    try {
        $st = $pdo->prepare("SELECT * FROM auctions WHERE id = ? FOR UPDATE");
        $st->execute([$aucId]);
        $auc = $st->fetch(PDO::FETCH_ASSOC);
        if (!$auc) {
            $pdo->rollBack();
            jsonError('ไม่พบรายการประมูล', 404);
        }

        $itemData = json_decode((string)$auc['item_data'], true) ?: [];
        $col = auctionCurrencyCol((string)$auc['currency_type']);
        $msg = '';

        if ($auc['status'] === 'sold_bid' && (int)$auc['highest_bidder_id'] === $cid && (int)$auc['buyer_claimed'] === 0) {
            auctionGrantItemToChar($pdo, $cid, $itemData);
            $pdo->prepare("UPDATE auctions SET buyer_claimed = 1 WHERE id = ?")->execute([$aucId]);
            $msg = 'รับไอเทมที่ชนะประมูลเข้ากระเป๋าเรียบร้อย!';
        } elseif ($auc['status'] === 'sold_bid' && (int)$auc['seller_id'] === $cid && (int)$auc['seller_claimed'] === 0) {
            $payout = (int)floor((int)$auc['current_bid'] * 0.95);
            $pdo->prepare("UPDATE characters SET {$col} = {$col} + ? WHERE id = ?")->execute([$payout, $cid]);
            $pdo->prepare("UPDATE auctions SET seller_claimed = 1 WHERE id = ?")->execute([$aucId]);
            $msg = 'รับเงินจากการขายประมูล (' . number_format($payout) . ' หลังหักภาษี 5%) เรียบร้อย!';
        } elseif ($auc['status'] === 'expired' && (int)$auc['seller_id'] === $cid && (int)$auc['seller_claimed'] === 0) {
            auctionGrantItemToChar($pdo, $cid, $itemData);
            $pdo->prepare("UPDATE auctions SET seller_claimed = 1, status = 'claimed' WHERE id = ?")->execute([$aucId]);
            $msg = 'รับไอเทมที่หมดเวลาประมูลคืนเข้ากระเป๋าเรียบร้อย!';
        } else {
            $pdo->rollBack();
            jsonError('ไม่มีรายการที่สามารถกดรับได้ในขณะนี้', 400);
        }

        $pdo->commit();
        jsonResponse(['ok' => true, 'message' => $msg]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        jsonError($e->getMessage(), 400);
    }
}

jsonError('Unknown auction action', 400);
