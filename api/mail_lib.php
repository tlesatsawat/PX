<?php
/**
 * Pixel Legends Online - Player Mail shared library (admin + player APIs).
 * Table: player_mails (created lazily, attachments: gold/gems/item/pet via JSON).
 */
declare(strict_types=1);

function ploEnsureMailTables(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS player_mails (
            id INT AUTO_INCREMENT PRIMARY KEY,
            character_id INT NOT NULL,
            sender_name VARCHAR(80) NOT NULL DEFAULT 'ระบบเกม',
            title VARCHAR(150) NOT NULL,
            body TEXT NULL,
            attachment_type ENUM('none','gold','gems','item','pet','gold_item') NOT NULL DEFAULT 'none',
            attachment_data TEXT NULL,
            is_read TINYINT(1) NOT NULL DEFAULT 0,
            is_claimed TINYINT(1) NOT NULL DEFAULT 0,
            expires_at DATETIME NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            claimed_at DATETIME NULL,
            INDEX idx_mail_char (character_id, is_claimed),
            CONSTRAINT fk_mail_char FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );
}

/** Insert one mail row. $attachmentData: decoded array or null. */
function ploSendMail(PDO $pdo, int $charId, string $sender, string $title, string $body, string $type, ?array $attachmentData): int
{
    ploEnsureMailTables($pdo);
    $allowed = ['none', 'gold', 'gems', 'item', 'pet', 'gold_item'];
    if (!in_array($type, $allowed, true)) $type = 'none';
    $pdo->prepare('INSERT INTO player_mails (character_id, sender_name, title, body, attachment_type, attachment_data) VALUES (?,?,?,?,?,?)')
        ->execute([
            $charId,
            mb_substr(trim($sender) ?: 'ระบบเกม', 0, 80),
            mb_substr(trim($title), 0, 150),
            $body !== '' ? $body : null,
            $type,
            $attachmentData ? json_encode($attachmentData, JSON_UNESCAPED_UNICODE) : null,
        ]);
    return (int)$pdo->lastInsertId();
}

/** Grant the attachment of a mail to a character (inside caller's transaction). */
function ploGrantMailAttachment(PDO $pdo, array $mail, int $charId): void
{
    $type = (string)($mail['attachment_type'] ?? 'none');
    $data = !empty($mail['attachment_data']) ? (json_decode((string)$mail['attachment_data'], true) ?: []) : [];
    if ($type === 'gold' || $type === 'gold_item') {
        $gold = max(0, (int)($data['gold'] ?? 0));
        if ($gold > 0) $pdo->prepare('UPDATE characters SET gold = gold + ? WHERE id = ?')->execute([$gold, $charId]);
    }
    if ($type === 'gems') {
        $gems = max(0, (int)($data['gems'] ?? 0));
        if ($gems > 0) $pdo->prepare('UPDATE characters SET gems = gems + ? WHERE id = ?')->execute([$gems, $charId]);
    }
    if ($type === 'item' || $type === 'gold_item') {
        $itemId = (int)($data['item_id'] ?? 0);
        $qty = max(1, (int)($data['quantity'] ?? 1));
        $enh = max(0, min(15, (int)($data['enhance_level'] ?? 0)));
        if ($itemId > 0) {
            $pdo->prepare('INSERT INTO character_items (character_id, item_id, quantity, is_equipped, enhance_level) VALUES (?,?,?,0,?)')
                ->execute([$charId, $itemId, $qty, $enh]);
        }
    }
    if ($type === 'pet') {
        $petId = (int)($data['pet_id'] ?? 0);
        if ($petId > 0) {
            // Ensure optional columns exist before inserting with them.
            $extraCols = [];
            $extraVals = [];
            foreach (['is_deployed' => 0, 'stars' => 1, 'evolution_stage' => 1] as $col => $def) {
                try {
                    if ($pdo->query("SHOW COLUMNS FROM character_pets LIKE '{$col}'")->fetch()) {
                        $extraCols[] = $col;
                        $extraVals[] = $def;
                    }
                } catch (Throwable $e) {}
            }
            if ($extraCols) {
                // If character has no deployed pet yet, deploy this one.
                try {
                    $cnt = $pdo->prepare('SELECT COUNT(*) FROM character_pets WHERE character_id = ? AND is_deployed = 1');
                    $cnt->execute([$charId]);
                    if ((int)$cnt->fetchColumn() === 0) {
                        $di = array_search('is_deployed', $extraCols, true);
                        if ($di !== false) $extraVals[$di] = 1;
                    }
                } catch (Throwable $e) {}
                $cols = 'character_id, pet_id, level' . ($extraCols ? ', ' . implode(', ', $extraCols) : '');
                $ph = implode(',', array_fill(0, 3 + count($extraCols), '?'));
                $pdo->prepare("INSERT INTO character_pets ({$cols}) VALUES ({$ph})")
                    ->execute(array_merge([$charId, $petId, max(1, (int)($data['level'] ?? 1))], $extraVals));
            } else {
                $pdo->prepare('INSERT INTO character_pets (character_id, pet_id, level) VALUES (?,?,?)')
                    ->execute([$charId, $petId, max(1, (int)($data['level'] ?? 1))]);
            }
        }
    }
}
