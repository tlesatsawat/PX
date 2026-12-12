<?php
/**
 * Pixel Legends Online - Player Mailbox & Store Gift API
 * Actions: list | read | claim | claim_all | delete | delete_read | send_gift
 */
declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$input = readJsonInput();
$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? ($input['action'] ?? 'list'))));

function ploParseAttachments(?string $raw, array $itemMap): array
{
    $att = $raw ? json_decode($raw, true) : null;
    if (!is_array($att)) $att = [];
    $gold = max(0, (int)($att['gold'] ?? 0));
    $diamond = max(0, (int)($att['diamond'] ?? 0));
    $items = [];
    foreach (($att['items'] ?? []) as $it) {
        $iid = (int)($it['item_id'] ?? 0);
        if ($iid <= 0) continue;
        $meta = $itemMap[$iid] ?? null;
        $items[] = [
            'item_id' => $iid,
            'qty' => max(1, (int)($it['qty'] ?? 1)),
            'enhance_level' => max(0, min(15, (int)($it['enhance_level'] ?? 0))),
            'name' => $meta['name'] ?? ('Item #' . $iid),
            'rarity' => $meta['rarity'] ?? 'common',
            'category' => $meta['category'] ?? 'consumable',
            'pixel_sprite' => $meta['pixel_sprite'] ?? null,
        ];
    }
    $hasAny = ($gold > 0 || $diamond > 0 || !empty($items));
    return ['gold' => $gold, 'diamond' => $diamond, 'items' => $items, 'has_any' => $hasAny];
}

function ploGrantMailAttachments(PDO $pdo, int $charId, int $bagLimit, array $att): array
{
    $itemsNeeded = count($att['items']);
    if ($itemsNeeded > 0) {
        $curUsed = (int)$pdo->query("SELECT COUNT(*) FROM character_items WHERE character_id = {$charId} AND is_equipped = 0")->fetchColumn();
        if (($curUsed + $itemsNeeded) > $bagLimit) {
            return ['ok' => false, 'reason' => 'กระเป๋าเต็ม! กรุณาเคลียร์ช่องเก็บของก่อนรับไอเทม'];
        }
    }

    if ($att['gold'] > 0 || $att['diamond'] > 0) {
        $pdo->prepare("UPDATE characters SET gold = gold + ?, gems = gems + ? WHERE id = ?")
            ->execute([$att['gold'], $att['diamond'], $charId]);
    }
    foreach ($att['items'] as $it) {
        $iid = (int)$it['item_id'];
        $qty = max(1, (int)$it['qty']);
        $enh = max(0, (int)$it['enhance_level']);
        if ($enh === 0 && in_array($it['category'], ['stone_enhance', 'stone_socket', 'consumable'], true)) {
            $ex = $pdo->prepare("SELECT id FROM character_items WHERE character_id = ? AND item_id = ? AND is_equipped = 0 AND enhance_level = 0 LIMIT 1 FOR UPDATE");
            $ex->execute([$charId, $iid]);
            $exId = (int)$ex->fetchColumn();
            if ($exId > 0) {
                $pdo->prepare("UPDATE character_items SET quantity = quantity + ? WHERE id = ?")->execute([$qty, $exId]);
                continue;
            }
        }
        $pdo->prepare("INSERT INTO character_items (character_id, item_id, quantity, is_equipped, enhance_level) VALUES (?, ?, ?, 0, ?)")
            ->execute([$charId, $iid, $qty, $enh]);
    }
    return ['ok' => true];
}

try {
    $char = requireCharacter($pdo);
    $charId = (int)$char['id'];
    $bagLimit = max(20, (int)($char['bag_slots'] ?? 40));
    ploEnsureMailSchema($pdo);

    if ($action === 'check_unread') {
        $stmt = $pdo->prepare("
            SELECT m.id, m.title, m.attachments,
                   COALESCE(mbs.is_read, m.is_read) AS eff_read,
                   COALESCE(mbs.is_claimed, m.is_claimed) AS eff_claimed
            FROM mails m
            LEFT JOIN mail_broadcast_states mbs ON m.recipient_id = 0 AND mbs.mail_id = m.id AND mbs.character_id = ?
            WHERE (m.recipient_id = ? OR m.recipient_id = 0)
              AND m.expires_at > NOW()
              AND COALESCE(mbs.is_deleted, 0) = 0
            ORDER BY m.id DESC
            LIMIT 100
        ");
        $stmt->execute([$charId, $charId]);
        $unreadCount = 0;
        $unclaimedCount = 0;
        $badgeCount = 0;
        $latestMailId = 0;
        $latestTitle = '';

        foreach ($stmt->fetchAll() as $row) {
            $mid = (int)$row['id'];
            if ($latestMailId === 0) {
                $latestMailId = $mid;
                $latestTitle = (string)$row['title'];
            }
            $isRead = (int)$row['eff_read'] === 1;
            $isClaimed = (int)$row['eff_claimed'] === 1;
            $hasAtt = false;
            if (!empty($row['attachments'])) {
                $attDecoded = json_decode((string)$row['attachments'], true);
                if (is_array($attDecoded)) {
                    $hasAtt = ((int)($attDecoded['gold'] ?? 0) > 0)
                        || ((int)($attDecoded['diamond'] ?? 0) > 0)
                        || !empty($attDecoded['items']);
                }
            }
            $canClaim = $hasAtt && !$isClaimed;
            if (!$isRead) $unreadCount++;
            if ($canClaim) $unclaimedCount++;
            if (!$isRead || $canClaim) $badgeCount++;
        }

        jsonResponse([
            'ok' => true,
            'success' => true,
            'unread_count' => $unreadCount,
            'unclaimed_count' => $unclaimedCount,
            'badge_count' => $badgeCount,
            'latest_mail_id' => $latestMailId,
            'latest_title' => $latestTitle,
        ]);
    }

    $itemMap = [];
    foreach ($pdo->query("SELECT id, name, rarity, category, pixel_sprite FROM items")->fetchAll() as $r) {
        $itemMap[(int)$r['id']] = $r;
    }

    if ($action === 'list') {
        $stmt = $pdo->prepare("
            SELECT m.*,
                   COALESCE(mbs.is_read, m.is_read) AS eff_read,
                   COALESCE(mbs.is_claimed, m.is_claimed) AS eff_claimed,
                   COALESCE(mbs.is_deleted, 0) AS eff_deleted
            FROM mails m
            LEFT JOIN mail_broadcast_states mbs ON m.recipient_id = 0 AND mbs.mail_id = m.id AND mbs.character_id = ?
            WHERE (m.recipient_id = ? OR m.recipient_id = 0)
              AND m.expires_at > NOW()
              AND COALESCE(mbs.is_deleted, 0) = 0
            ORDER BY m.id DESC
            LIMIT 60
        ");
        $stmt->execute([$charId, $charId]);
        $mails = [];
        $badgeCount = 0;
        $unreadCount = 0;
        $unclaimedCount = 0;

        foreach ($stmt->fetchAll() as $row) {
            $att = ploParseAttachments($row['attachments'], $itemMap);
            $isRead = (int)$row['eff_read'] === 1;
            $isClaimed = (int)$row['eff_claimed'] === 1;
            $canClaim = $att['has_any'] && !$isClaimed;
            if (!$isRead) $unreadCount++;
            if ($canClaim) $unclaimedCount++;
            if (!$isRead || $canClaim) $badgeCount++;

            $secLeft = max(0, strtotime((string)$row['expires_at']) - time());
            $daysLeft = max(1, (int)ceil($secLeft / 86400));

            $mails[] = [
                'id' => (int)$row['id'],
                'recipient_id' => (int)$row['recipient_id'],
                'sender_name' => (string)$row['sender_name'],
                'title' => (string)$row['title'],
                'content' => (string)$row['content'],
                'attachments' => $att,
                'has_attachments' => $att['has_any'],
                'is_read' => $isRead,
                'is_claimed' => $isClaimed,
                'can_claim' => $canClaim,
                'days_left' => $daysLeft,
                'created_at' => (string)$row['created_at'],
            ];
        }

        jsonResponse([
            'ok' => true,
            'success' => true,
            'mails' => $mails,
            'badge_count' => $badgeCount,
            'unread_count' => $unreadCount,
            'unclaimed_count' => $unclaimedCount,
            'latest_mail_id' => !empty($mails) ? (int)$mails[0]['id'] : 0,
            'latest_title' => !empty($mails) ? (string)$mails[0]['title'] : '',
        ]);
    }

    if ($action === 'read') {
        $mailId = (int)($input['mail_id'] ?? 0);
        if ($mailId <= 0) jsonResponse(['success' => false, 'error' => 'ไม่พบรหัสจดหมาย'], 400);

        $m = $pdo->prepare("SELECT id, recipient_id FROM mails WHERE id = ? LIMIT 1");
        $m->execute([$mailId]);
        $row = $m->fetch();
        if (!$row || ((int)$row['recipient_id'] !== 0 && (int)$row['recipient_id'] !== $charId)) {
            jsonResponse(['success' => false, 'error' => 'ไม่มีสิทธิ์เข้าถึงจดหมายนี้'], 403);
        }

        if ((int)$row['recipient_id'] === 0) {
            $pdo->prepare("
                INSERT INTO mail_broadcast_states (mail_id, character_id, is_read)
                VALUES (?, ?, 1)
                ON DUPLICATE KEY UPDATE is_read = 1
            ")->execute([$mailId, $charId]);
        } else {
            $pdo->prepare("UPDATE mails SET is_read = 1 WHERE id = ? AND recipient_id = ?")->execute([$mailId, $charId]);
        }
        jsonResponse(['ok' => true, 'success' => true]);
    }

    if ($action === 'claim') {
        $mailId = (int)($input['mail_id'] ?? 0);
        if ($mailId <= 0) jsonResponse(['success' => false, 'error' => 'ไม่พบรหัสจดหมาย'], 400);

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare("SELECT * FROM mails WHERE id = ? AND (recipient_id = ? OR recipient_id = 0) LIMIT 1 FOR UPDATE");
            $stmt->execute([$mailId, $charId]);
            $row = $stmt->fetch();
            if (!$row) {
                $pdo->rollBack();
                jsonResponse(['success' => false, 'error' => 'ไม่พบจดหมาย'], 404);
            }

            $isBroad = (int)$row['recipient_id'] === 0;
            if ($isBroad) {
                $s2 = $pdo->prepare("SELECT is_claimed FROM mail_broadcast_states WHERE mail_id = ? AND character_id = ? FOR UPDATE");
                $s2->execute([$mailId, $charId]);
                if ((int)$s2->fetchColumn() === 1) {
                    $pdo->rollBack();
                    jsonResponse(['success' => false, 'error' => 'รับของรางวัลในจดหมายนี้ไปแล้ว'], 400);
                }
            } elseif ((int)$row['is_claimed'] === 1) {
                $pdo->rollBack();
                jsonResponse(['success' => false, 'error' => 'รับของรางวัลในจดหมายนี้ไปแล้ว'], 400);
            }

            $att = ploParseAttachments($row['attachments'], $itemMap);
            if (!$att['has_any']) {
                $pdo->rollBack();
                jsonResponse(['success' => false, 'error' => 'จดหมายนี้ไม่มีของรางวัลแนบ'], 400);
            }

            $resGrant = ploGrantMailAttachments($pdo, $charId, $bagLimit, $att);
            if (!$resGrant['ok']) {
                $pdo->rollBack();
                jsonResponse(['success' => false, 'error' => $resGrant['reason']], 400);
            }

            if ($isBroad) {
                $pdo->prepare("
                    INSERT INTO mail_broadcast_states (mail_id, character_id, is_read, is_claimed)
                    VALUES (?, ?, 1, 1)
                    ON DUPLICATE KEY UPDATE is_read = 1, is_claimed = 1
                ")->execute([$mailId, $charId]);
            } else {
                $pdo->prepare("UPDATE mails SET is_read = 1, is_claimed = 1 WHERE id = ?")->execute([$mailId]);
            }

            $pdo->commit();
            jsonResponse(['ok' => true, 'success' => true, 'message' => 'รับของรางวัลจากตู้จดหมายเข้ากระเป๋าสำเร็จ!']);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    if ($action === 'claim_all') {
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare("
                SELECT m.*, COALESCE(mbs.is_claimed, m.is_claimed) AS eff_claimed, COALESCE(mbs.is_deleted, 0) AS eff_deleted
                FROM mails m
                LEFT JOIN mail_broadcast_states mbs ON m.recipient_id = 0 AND mbs.mail_id = m.id AND mbs.character_id = ?
                WHERE (m.recipient_id = ? OR m.recipient_id = 0)
                  AND m.expires_at > NOW()
                  AND COALESCE(mbs.is_deleted, 0) = 0
                ORDER BY m.id ASC
                FOR UPDATE
            ");
            $stmt->execute([$charId, $charId]);

            $claimedCount = 0;
            $stoppedByFullBag = false;
            foreach ($stmt->fetchAll() as $row) {
                if ((int)$row['eff_claimed'] === 1) continue;
                $att = ploParseAttachments($row['attachments'], $itemMap);
                if (!$att['has_any']) continue;

                $resGrant = ploGrantMailAttachments($pdo, $charId, $bagLimit, $att);
                if (!$resGrant['ok']) {
                    $stoppedByFullBag = true;
                    break;
                }
                if ((int)$row['recipient_id'] === 0) {
                    $pdo->prepare("
                        INSERT INTO mail_broadcast_states (mail_id, character_id, is_read, is_claimed)
                        VALUES (?, ?, 1, 1)
                        ON DUPLICATE KEY UPDATE is_read = 1, is_claimed = 1
                    ")->execute([(int)$row['id'], $charId]);
                } else {
                    $pdo->prepare("UPDATE mails SET is_read = 1, is_claimed = 1 WHERE id = ?")->execute([(int)$row['id']]);
                }
                $claimedCount++;
            }

            $pdo->commit();
            $msg = $stoppedByFullBag
                ? ($claimedCount > 0 ? "รับได้ {$claimedCount} ฉบับ (กระเป๋าเต็ม! กรุณาเคลียร์ช่องก่อนรับส่วนที่เหลือ)" : 'กระเป๋าเต็ม! กรุณาเคลียร์ช่องเก็บของก่อนรับไอเทม')
                : ($claimedCount > 0 ? "รับของรางวัลทั้งหมด ({$claimedCount} ฉบับ) เรียบร้อย!" : 'ไม่มีจดหมายที่รอรับรางวัล');
            jsonResponse(['ok' => true, 'success' => true, 'claimed_count' => $claimedCount, 'partial_bag_full' => $stoppedByFullBag, 'message' => $msg]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    if ($action === 'delete') {
        $mailId = (int)($input['mail_id'] ?? 0);
        $stmt = $pdo->prepare("
            SELECT m.*, COALESCE(mbs.is_claimed, m.is_claimed) AS eff_claimed
            FROM mails m
            LEFT JOIN mail_broadcast_states mbs ON m.recipient_id = 0 AND mbs.mail_id = m.id AND mbs.character_id = ?
            WHERE m.id = ? AND (m.recipient_id = ? OR m.recipient_id = 0) LIMIT 1
        ");
        $stmt->execute([$charId, $mailId, $charId]);
        $row = $stmt->fetch();
        if (!$row) jsonResponse(['success' => false, 'error' => 'ไม่พบจดหมาย'], 404);

        $att = ploParseAttachments($row['attachments'], $itemMap);
        if ($att['has_any'] && (int)$row['eff_claimed'] === 0) {
            jsonResponse(['success' => false, 'error' => 'ไม่สามารถลบจดหมายที่ยังไม่ได้รับของรางวัลแนบได้'], 400);
        }

        if ((int)$row['recipient_id'] === 0) {
            $pdo->prepare("
                INSERT INTO mail_broadcast_states (mail_id, character_id, is_read, is_deleted)
                VALUES (?, ?, 1, 1)
                ON DUPLICATE KEY UPDATE is_deleted = 1
            ")->execute([$mailId, $charId]);
        } else {
            $pdo->prepare("DELETE FROM mails WHERE id = ? AND recipient_id = ?")->execute([$mailId, $charId]);
        }
        jsonResponse(['ok' => true, 'success' => true, 'message' => 'ลบจดหมายแล้ว']);
    }

    if ($action === 'delete_read') {
        $stmt = $pdo->prepare("
            SELECT m.*, COALESCE(mbs.is_read, m.is_read) AS eff_read, COALESCE(mbs.is_claimed, m.is_claimed) AS eff_claimed
            FROM mails m
            LEFT JOIN mail_broadcast_states mbs ON m.recipient_id = 0 AND mbs.mail_id = m.id AND mbs.character_id = ?
            WHERE (m.recipient_id = ? OR m.recipient_id = 0)
        ");
        $stmt->execute([$charId, $charId]);
        $deleted = 0;
        foreach ($stmt->fetchAll() as $row) {
            if ((int)$row['eff_read'] !== 1) continue;
            $att = ploParseAttachments($row['attachments'], $itemMap);
            if ($att['has_any'] && (int)$row['eff_claimed'] === 0) continue;

            if ((int)$row['recipient_id'] === 0) {
                $pdo->prepare("
                    INSERT INTO mail_broadcast_states (mail_id, character_id, is_read, is_deleted)
                    VALUES (?, ?, 1, 1)
                    ON DUPLICATE KEY UPDATE is_deleted = 1
                ")->execute([(int)$row['id'], $charId]);
            } else {
                $pdo->prepare("DELETE FROM mails WHERE id = ?")->execute([(int)$row['id']]);
            }
            $deleted++;
        }
        jsonResponse(['ok' => true, 'success' => true, 'deleted' => $deleted, 'message' => "ลบจดหมายที่อ่านแล้ว {$deleted} ฉบับ (เก็บฉบับที่ยังไม่รับของไว้ปลอดภัย)"]);
    }

    if ($action === 'send_gift') {
        $recipientName = trim((string)($input['recipient_name'] ?? ''));
        $itemId = (int)($input['item_id'] ?? 0);
        $qty = max(1, (int)($input['quantity'] ?? 1));
        $giftMsg = trim((string)($input['message'] ?? ''));

        if ($recipientName === '' || $itemId <= 0) {
            jsonResponse(['success' => false, 'error' => 'กรุณาระบุชื่อเพื่อนและสินค้าที่ต้องการส่งของขวัญ'], 400);
        }

        $rStmt = $pdo->prepare("SELECT id, name FROM characters WHERE name = ? LIMIT 1");
        $rStmt->execute([$recipientName]);
        $recipient = $rStmt->fetch();
        if (!$recipient) {
            jsonResponse(['success' => false, 'error' => "ไม่พบตัวละครชื่อ {$recipientName}"], 404);
        }
        if ((int)$recipient['id'] === $charId) {
            jsonResponse(['success' => false, 'error' => 'ไม่สามารถส่งของขวัญให้ตัวเองได้'], 400);
        }

        $iStmt = $pdo->prepare("SELECT * FROM items WHERE id = ? AND is_shop = 1 LIMIT 1");
        $iStmt->execute([$itemId]);
        $item = $iStmt->fetch();
        if (!$item) jsonResponse(['success' => false, 'error' => 'ไม่พบสินค้านี้ในร้านค้า'], 404);

        $maxPerTx = max(1, (int)($item['max_buy_per_tx'] ?? 99));
        if ($qty > $maxPerTx) {
            jsonResponse(['success' => false, 'error' => "ส่งได้สูงสุด {$maxPerTx} ชิ้นต่อครั้ง"], 400);
        }

        $buyGold = (int)$item['buy_gold'];
        $buyGems = (int)$item['buy_gems'];
        $useGems = ($buyGems > 0 && $buyGold <= 0);
        $totalGoldCost = $useGems ? 0 : ($buyGold * $qty);
        $totalGemCost = $useGems ? ($buyGems * $qty) : 0;

        $pdo->beginTransaction();
        try {
            $cStmt = $pdo->prepare("SELECT gold, gems, name FROM characters WHERE id = ? FOR UPDATE");
            $cStmt->execute([$charId]);
            $bal = $cStmt->fetch();
            if ($totalGoldCost > 0 && (int)$bal['gold'] < $totalGoldCost) {
                $pdo->rollBack();
                jsonResponse(['success' => false, 'error' => 'เหรียญทองไม่เพียงพอ'], 400);
            }
            if ($totalGemCost > 0 && (int)$bal['gems'] < $totalGemCost) {
                $pdo->rollBack();
                jsonResponse(['success' => false, 'error' => 'เพชรไม่เพียงพอ'], 400);
            }

            $pdo->prepare("UPDATE characters SET gold = gold - ?, gems = gems - ? WHERE id = ?")
                ->execute([$totalGoldCost, $totalGemCost, $charId]);
            if ($totalGoldCost > 0) {
                ploTrackQuestProgress($pdo, $charId, 'SPEND_GOLD', $totalGoldCost);
            }

            $attJson = json_encode([
                'gold' => 0,
                'diamond' => 0,
                'items' => [['item_id' => $itemId, 'qty' => $qty, 'enhance_level' => 0]],
            ], JSON_UNESCAPED_UNICODE);

            $bodyText = ($giftMsg !== '' ? $giftMsg : "เพื่อนของคุณ {$bal['name']} ส่งของขวัญจากร้านค้ามาให้!");
            $pdo->prepare("
                INSERT INTO mails (recipient_id, sender_name, title, content, attachments, is_read, is_claimed, expires_at)
                VALUES (?, ?, ?, ?, ?, 0, 0, DATE_ADD(NOW(), INTERVAL 30 DAY))
            ")->execute([
                (int)$recipient['id'],
                (string)$bal['name'],
                "ของขวัญจาก {$bal['name']}: {$item['name']} x{$qty}",
                $bodyText,
                $attJson,
            ]);

            $pdo->commit();
            jsonResponse(['ok' => true, 'success' => true, 'message' => "ส่งของขวัญ {$item['name']} x{$qty} ให้ {$recipient['name']} สำเร็จ!"]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    jsonResponse(['success' => false, 'error' => "Unknown action: {$action}"], 400);
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'error' => $e->getMessage()], 500);
}
