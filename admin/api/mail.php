<?php
/**
 * Pixel Legends Online - Admin Mail Broadcast API
 * Actions: list | send | delete
 */
declare(strict_types=1);
@ini_set('display_errors', '0');

require_once __DIR__ . '/auth.php';

function adminEnsureMailSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS mails (
            id INT AUTO_INCREMENT PRIMARY KEY,
            recipient_id INT NOT NULL DEFAULT 0,
            sender_id INT NOT NULL DEFAULT 0,
            sender_name VARCHAR(64) NOT NULL DEFAULT 'GM System',
            mail_type VARCHAR(20) NOT NULL DEFAULT 'SYSTEM',
            title VARCHAR(160) NOT NULL,
            content TEXT NOT NULL,
            gold_amount INT NOT NULL DEFAULT 0,
            diamond_amount INT NOT NULL DEFAULT 0,
            attachments LONGTEXT NULL,
            is_read TINYINT(1) NOT NULL DEFAULT 0,
            is_claimed TINYINT(1) NOT NULL DEFAULT 0,
            expires_at DATETIME NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_recipient_exp (recipient_id, expires_at, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");
    $mCols = [];
    foreach ($pdo->query("SHOW COLUMNS FROM mails")->fetchAll() as $c) {
        $mCols[strtolower((string)$c['Field'])] = true;
    }
    if (!isset($mCols['sender_id'])) $pdo->exec("ALTER TABLE mails ADD COLUMN sender_id INT NOT NULL DEFAULT 0 AFTER recipient_id");
    if (!isset($mCols['mail_type'])) $pdo->exec("ALTER TABLE mails ADD COLUMN mail_type VARCHAR(20) NOT NULL DEFAULT 'SYSTEM' AFTER sender_name");
    if (!isset($mCols['gold_amount'])) $pdo->exec("ALTER TABLE mails ADD COLUMN gold_amount INT NOT NULL DEFAULT 0 AFTER content");
    if (!isset($mCols['diamond_amount'])) $pdo->exec("ALTER TABLE mails ADD COLUMN diamond_amount INT NOT NULL DEFAULT 0 AFTER gold_amount");
    if (!isset($mCols['attachments_json'])) $pdo->exec("ALTER TABLE mails ADD COLUMN attachments_json LONGTEXT NULL AFTER attachments");
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS mail_broadcast_states (
            mail_id INT NOT NULL,
            character_id INT NOT NULL,
            is_read TINYINT(1) NOT NULL DEFAULT 0,
            is_claimed TINYINT(1) NOT NULL DEFAULT 0,
            is_deleted TINYINT(1) NOT NULL DEFAULT 0,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (mail_id, character_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    ");
}

$input = adminReadInput();
$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? ($input['action'] ?? 'list'))));

try {
    $admin = adminRequireAuth();
    $pdo = adminGetPdo();
    adminEnsureMailSchema($pdo);

    if ($action === 'targets') {
        $chars = $pdo->query("SELECT c.id, c.name, c.level, u.username FROM characters c LEFT JOIN users u ON u.id = c.user_id ORDER BY c.id DESC LIMIT 300")->fetchAll();
        $guilds = [];
        try {
            $guilds = $pdo->query("SELECT id, name, tag FROM guilds ORDER BY id DESC LIMIT 100")->fetchAll();
        } catch (Throwable $e) {}
        adminJsonResponse(['ok' => true, 'success' => true, 'characters' => $chars, 'guilds' => $guilds]);
    }

    if ($action === 'list' || $action === 'history') {
        $items = $pdo->query("SELECT id, code, name, category, rarity, pixel_sprite FROM items ORDER BY id DESC")->fetchAll();
        $itemMap = [];
        foreach ($items as $it) {
            $itemMap[(int)$it['id']] = $it;
        }

        $chars = $pdo->query("SELECT id, name, level FROM characters ORDER BY id DESC LIMIT 300")->fetchAll();
        $guilds = [];
        try {
            $guilds = $pdo->query("SELECT id, name, tag FROM guilds ORDER BY id DESC LIMIT 100")->fetchAll();
        } catch (Throwable $e) {
            $guilds = [];
        }

        $sql = "
            SELECT m.*, c.name AS recipient_char_name
            FROM mails m
            LEFT JOIN characters c ON m.recipient_id = c.id
            ORDER BY m.id DESC
            LIMIT 60
        ";
        $mails = [];
        foreach ($pdo->query($sql)->fetchAll() as $row) {
            $attRaw = $row['attachments'] ? json_decode((string)$row['attachments'], true) : [];
            if (!is_array($attRaw)) $attRaw = [];
            $resolvedItems = [];
            foreach (($attRaw['items'] ?? []) as $it) {
                $iid = (int)($it['item_id'] ?? 0);
                if ($iid <= 0) continue;
                $meta = $itemMap[$iid] ?? null;
                $resolvedItems[] = [
                    'item_id' => $iid,
                    'qty' => max(1, (int)($it['qty'] ?? 1)),
                    'enhance_level' => max(0, min(15, (int)($it['enhance_level'] ?? 0))),
                    'name' => $meta['name'] ?? ('Item #' . $iid),
                    'pixel_sprite' => $meta['pixel_sprite'] ?? null,
                ];
            }
            $mails[] = [
                'id' => (int)$row['id'],
                'recipient_id' => (int)$row['recipient_id'],
                'recipient_label' => (int)$row['recipient_id'] === 0
                    ? 'ทุกคนทั้งเซิร์ฟเวอร์ (All Players)'
                    : ($row['recipient_char_name'] ?: ('Character #' . (int)$row['recipient_id'])),
                'sender_name' => (string)$row['sender_name'],
                'title' => (string)$row['title'],
                'content' => (string)$row['content'],
                'attachments' => [
                    'gold' => max(0, (int)($attRaw['gold'] ?? 0)),
                    'diamond' => max(0, (int)($attRaw['diamond'] ?? 0)),
                    'items' => $resolvedItems,
                ],
                'is_read' => (int)$row['is_read'] === 1,
                'is_claimed' => (int)$row['is_claimed'] === 1,
                'expires_at' => (string)$row['expires_at'],
                'created_at' => (string)$row['created_at'],
            ];
        }

        adminJsonResponse([
            'ok' => true,
            'mails' => $mails,
            'characters' => $chars,
            'guilds' => $guilds,
            'items' => $items,
        ]);
    }

    if ($action === 'send') {
        $targetType = strtoupper(trim((string)($input['target_mode'] ?? $input['target_type'] ?? 'ALL')));
        $recipientName = trim((string)($input['recipient_name'] ?? ''));
        $recipientIdInput = (int)($input['recipient_id'] ?? 0);
        $senderName = trim((string)($input['sender_name'] ?? 'Admin'));
        if ($senderName === '') $senderName = 'Admin';
        $title = trim((string)($input['title'] ?? ''));
        $content = trim((string)($input['content'] ?? ''));
        $days = max(1, min(90, (int)($input['expire_days'] ?? 30)));

        if ($title === '') {
            adminJsonResponse(['ok' => false, 'error' => 'กรุณาระบุหัวข้อจดหมาย'], 400);
        }
        if ($content === '') {
            $content = 'ของขวัญและประกาศจากทีมงาน Pixel Legends Online';
        }

        $targetIds = [];
        $targetLabel = 'ผู้เล่นทุกคนทั้งเซิร์ฟเวอร์ (All Players)';
        if ($targetType === 'ALL') {
            $targetIds = [0];
        } elseif ($targetType === 'ONLINE') {
            $onRows = $pdo->query("SELECT id FROM characters WHERE updated_at >= DATE_SUB(NOW(), INTERVAL 15 MINUTE) LIMIT 500")->fetchAll();
            foreach ($onRows as $or) $targetIds[] = (int)$or['id'];
            if (!$targetIds) adminJsonResponse(['ok' => false, 'error' => 'ไม่มีผู้เล่นออนไลน์ใน 15 นาทีที่ผ่านมา'], 400);
            $targetLabel = 'ผู้เล่นออนไลน์ (' . count($targetIds) . ' คน)';
        } elseif ($targetType === 'GUILD') {
            $guildId = (int)($input['guild_id'] ?? 0);
            if ($guildId <= 0) adminJsonResponse(['ok' => false, 'error' => 'กรุณาเลือกกิลด์'], 400);
            $gmStmt = $pdo->prepare("SELECT character_id FROM guild_members WHERE guild_id = ?");
            $gmStmt->execute([$guildId]);
            foreach ($gmStmt->fetchAll() as $gm) $targetIds[] = (int)$gm['character_id'];
            if (!$targetIds) adminJsonResponse(['ok' => false, 'error' => 'กิลด์นี้ยังไม่มีสมาชิก'], 400);
            $targetLabel = 'สมาชิกกิลด์ #' . $guildId . ' (' . count($targetIds) . ' คน)';
        } else {
            // SINGLE or MULTI (comma-separated names or numeric IDs)
            $tokens = array_filter(array_map('trim', explode(',', $recipientName)));
            if ($recipientIdInput > 0) $tokens[] = (string)$recipientIdInput;
            if (!$tokens) adminJsonResponse(['ok' => false, 'error' => 'กรุณาระบุชื่อหรือ ID ตัวละครผู้รับ'], 400);
            $namesFound = [];
            foreach ($tokens as $tok) {
                if (ctype_digit($tok)) {
                    $st = $pdo->prepare("SELECT id, name FROM characters WHERE id = ? LIMIT 1");
                    $st->execute([(int)$tok]);
                } else {
                    $st = $pdo->prepare("SELECT id, name FROM characters WHERE name = ? LIMIT 1");
                    $st->execute([$tok]);
                }
                $row = $st->fetch();
                if ($row) {
                    $targetIds[] = (int)$row['id'];
                    $namesFound[] = (string)$row['name'];
                }
            }
            $targetIds = array_values(array_unique($targetIds));
            if (!$targetIds) adminJsonResponse(['ok' => false, 'error' => "ไม่พบตัวละครที่ระบุ ({$recipientName})"], 404);
            $targetLabel = implode(', ', array_slice($namesFound, 0, 4)) . (count($namesFound) > 4 ? ' ...' : '');
        }

        $itemCodeMap = [];
        foreach ($pdo->query("SELECT id, code FROM items")->fetchAll() as $ir) {
            $itemCodeMap[(int)$ir['id']] = (string)$ir['code'];
        }
        $gold = max(0, (int)($input['gold'] ?? $input['gold_amount'] ?? 0));
        $diamond = max(0, (int)($input['diamond'] ?? $input['diamond_amount'] ?? 0));
        $rawItems = is_array($input['items'] ?? null) ? $input['items'] : [];
        $cleanItems = [];
        foreach ($rawItems as $it) {
            if (count($cleanItems) >= 5) break;
            $iid = (int)($it['item_id'] ?? 0);
            $icode = trim((string)($it['item_code'] ?? ''));
            if ($iid <= 0 && $icode !== '') {
                $iid = (int)(array_search($icode, $itemCodeMap, true) ?: 0);
            }
            if ($iid <= 0) continue;
            if ($icode === '') $icode = $itemCodeMap[$iid] ?? '';
            $qty = max(1, min(999, (int)($it['qty'] ?? $it['quantity'] ?? 1)));
            $enh = max(0, min(15, (int)($it['enhance_level'] ?? 0)));
            $cleanItems[] = [
                'item_id' => $iid,
                'item_code' => $icode,
                'qty' => $qty,
                'quantity' => $qty,
                'enhance_level' => $enh,
            ];
        }

        $attJson = json_encode([
            'gold' => $gold,
            'diamond' => $diamond,
            'items' => $cleanItems,
        ], JSON_UNESCAPED_UNICODE);

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare("
                INSERT INTO mails (recipient_id, sender_id, sender_name, mail_type, title, content, gold_amount, diamond_amount, attachments, attachments_json, is_read, is_claimed, expires_at)
                VALUES (?, 0, ?, 'SYSTEM', ?, ?, ?, ?, ?, ?, 0, 0, DATE_ADD(NOW(), INTERVAL ? DAY))
            ");
            $mailId = 0;
            $sentCount = 0;
            foreach ($targetIds as $tid) {
                $stmt->execute([$tid, $senderName, $title, $content, $gold, $diamond, $attJson, $attJson, $days]);
                $mailId = (int)$pdo->lastInsertId();
                $sentCount++;
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }

        if (function_exists('adminLogAction')) {
            adminLogAction(
                $pdo,
                (int)($admin['id'] ?? 0),
                (string)($admin['username'] ?? 'admin'),
                'mail_send',
                'mail',
                (string)$mailId,
                ['target' => $targetLabel, 'title' => $title, 'sent_count' => $sentCount]
            );
        }

        adminJsonResponse([
            'ok' => true,
            'success' => true,
            'id' => $mailId,
            'sent_count' => $sentCount,
            'message' => "ส่งจดหมายถึง {$targetLabel} สำเร็จจำนวน {$sentCount} ฉบับ!",
        ]);
    }

    if ($action === 'delete' || $action === 'recall') {
        $id = (int)($input['id'] ?? $_GET['id'] ?? 0);
        if ($id <= 0) {
            adminJsonResponse(['ok' => false, 'success' => false, 'error' => 'ไม่พบรหัสจดหมาย'], 400);
        }
        $pdo->prepare("DELETE FROM mail_broadcast_states WHERE mail_id = ?")->execute([$id]);
        $pdo->prepare("DELETE FROM mails WHERE id = ?")->execute([$id]);
        adminJsonResponse(['ok' => true, 'success' => true, 'message' => 'ดึงจดหมายกลับ / ลบประวัติเรียบร้อยแล้ว']);
    }

    adminJsonResponse(['ok' => false, 'error' => "Unknown action: {$action}"], 400);
} catch (Throwable $e) {
    adminJsonResponse(['ok' => false, 'error' => $e->getMessage()], 500);
}
