<?php
/**
 * Pixel Legends Online - Admin Pet & Companion Pixel Art Manager API
 * Actions: list | save | toggle | delete | upload_asset
 */
declare(strict_types=1);

require_once __DIR__ . '/auth.php';

function adminEnsurePetSchema(PDO $pdo): void
{
    static $done = false;
    if ($done) return;
    $done = true;

    $cols = [];
    foreach ($pdo->query("SHOW COLUMNS FROM pets")->fetchAll() as $r) {
        $cols[] = strtolower((string)$r['Field']);
    }
    if (!in_array('pixel_sprite', $cols, true)) {
        $pdo->exec("ALTER TABLE pets ADD COLUMN pixel_sprite MEDIUMTEXT NULL AFTER icon_color");
    }
    if (!in_array('wear_sprite', $cols, true)) {
        $pdo->exec("ALTER TABLE pets ADD COLUMN wear_sprite MEDIUMTEXT NULL AFTER pixel_sprite");
    }
    if (!in_array('is_active', $cols, true)) {
        $pdo->exec("ALTER TABLE pets ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER wear_sprite");
    }
    if (!in_array('pet_evolution_stages', $cols, true)) {
        $pdo->exec("ALTER TABLE pets ADD COLUMN pet_evolution_stages MEDIUMTEXT NULL AFTER is_active");
    }
    try {
        $pdo->exec("ALTER TABLE pets MODIFY COLUMN rarity ENUM('common','uncommon','rare','epic','legendary','ancient') NOT NULL DEFAULT 'common'");
    } catch (Throwable $e) {
        // Ignore if already updated
    }

    try {
        $cpCols = [];
        foreach ($pdo->query("SHOW COLUMNS FROM character_pets")->fetchAll() as $r) {
            $cpCols[] = strtolower((string)$r['Field']);
        }
        if (!in_array('evolution_stage', $cpCols, true)) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN evolution_stage TINYINT NOT NULL DEFAULT 1");
        }
        if (!in_array('stars', $cpCols, true)) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN stars TINYINT NOT NULL DEFAULT 1");
        }
        if (!in_array('equip_claw', $cpCols, true)) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN equip_claw INT NOT NULL DEFAULT 0");
        }
        if (!in_array('equip_armor', $cpCols, true)) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN equip_armor INT NOT NULL DEFAULT 0");
        }
        if (!in_array('equip_collar', $cpCols, true)) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN equip_collar INT NOT NULL DEFAULT 0");
        }
        if (!in_array('is_deployed', $cpCols, true)) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN is_deployed TINYINT(1) NOT NULL DEFAULT 0");
        }

        // Backfill sprite paths for seeded Pet System species if empty
        $spriteBackfills = [
            'pet_chick_sun' => 'assets/sprites/pets/pet_chick_t1.png',
            'pet_slime_emerald' => 'assets/sprites/pets/pet_slime_t1.png',
            'pet_dragon_crimson' => 'assets/sprites/pets/pet_dragon_t1.png',
            'pet_monkey_fire' => 'assets/sprites/pets/pet_monkey_t1.png',
            'pet_slime_fire' => 'assets/sprites/pets/pet_slime_t1.png',
            'pet_baby_dragon' => 'assets/sprites/pets/pet_dragon_t1.png',
        ];
        $bfStmt = $pdo->prepare("UPDATE pets SET pixel_sprite = ?, wear_sprite = COALESCE(NULLIF(wear_sprite, ''), ?) WHERE code = ? AND (pixel_sprite IS NULL OR pixel_sprite = '')");
        foreach ($spriteBackfills as $pCode => $pPath) {
            $bfStmt->execute([$pPath, $pPath, $pCode]);
        }
    } catch (Throwable $e) {
        // Ignore if table doesn't exist yet
    }
}

function adminSanitizePetSprite(?string $raw): ?string
{
    if ($raw === null) return null;
    $t = trim($raw);
    if ($t === '') return null;
    if (strlen($t) > 1572864) {
        throw new InvalidArgumentException('ไฟล์ภาพสัตว์เลี้ยงมีขนาดเกิน 1.5MB');
    }
    if (preg_match('/^data:image\/(png|webp|gif);base64,[A-Za-z0-9+\/=]+$/', $t)) {
        return $t;
    }
    if (preg_match('/^[A-Za-z0-9_.\-\/]+\.(png|webp|gif|svg)$/i', $t) && strpos($t, '..') === false) {
        return $t;
    }
    throw new InvalidArgumentException('รูปแบบภาพ Pixel Art ไม่ถูกต้อง');
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$input = $method === 'POST' ? adminReadInput() : [];
$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? ($input['action'] ?? 'list'))));
$isMutating = $method === 'POST';

try {
    $admin = adminRequireAuth(['super_admin', 'admin', 'gm', 'moderator'], $isMutating);
    $pdo = adminGetPdo();
    adminEnsurePetSchema($pdo);

    if ($action === 'list') {
        $sql = "
            SELECT p.*,
                   (SELECT COUNT(*) FROM character_pets cp WHERE cp.pet_id = p.id) AS owner_count
            FROM pets p
            ORDER BY p.id DESC
        ";
        $pets = [];
        foreach ($pdo->query($sql)->fetchAll() as $r) {
            $pets[] = [
                'id' => (int)$r['id'],
                'code' => (string)$r['code'],
                'name' => (string)$r['name'],
                'element' => (string)$r['element'],
                'rarity' => (string)$r['rarity'],
                'bonus_hp' => (int)$r['bonus_hp'],
                'bonus_atk' => (int)$r['bonus_atk'],
                'bonus_def' => (int)$r['bonus_def'],
                'bonus_agi' => (int)$r['bonus_agi'],
                'bonus_luk' => (int)$r['bonus_luk'],
                'skill_name' => (string)$r['skill_name'],
                'skill_desc' => (string)$r['skill_desc'],
                'buy_gold' => (int)$r['buy_gold'],
                'buy_gems' => (int)$r['buy_gems'],
                'icon_color' => (string)($r['icon_color'] ?: '#f97316'),
                'pixel_sprite' => $r['pixel_sprite'] ?: null,
                'wear_sprite' => $r['wear_sprite'] ?: null,
                'is_active' => (int)($r['is_active'] ?? 1),
                'owner_count' => (int)($r['owner_count'] ?? 0),
            ];
        }

        $rootDir = dirname(__DIR__, 2);
        $assetFiles = [];
        foreach (['pets', 'items', 'dungeons'] as $sub) {
            $dir = $rootDir . '/assets/sprites/' . $sub;
            if (!is_dir($dir)) continue;
            $scan = @scandir($dir) ?: [];
            foreach ($scan as $f) {
                if ($f === '.' || $f === '..' || !preg_match('/\.(png|webp|gif)$/i', $f)) continue;
                $assetFiles[] = [
                    'group' => $sub,
                    'name' => $f,
                    'path' => "assets/sprites/{$sub}/{$f}",
                ];
            }
        }

        adminJsonResponse([
            'ok' => true,
            'success' => true,
            'pets' => $pets,
            'assets' => $assetFiles,
        ]);
    }

    if ($action === 'upload_asset' && $method === 'POST') {
        if (!in_array($admin['role'], ['super_admin', 'admin', 'gm'], true)) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่มีสิทธิ์อัปโหลดไฟล์'], 403);
        }
        $dataUrl = trim((string)($input['data_url'] ?? ''));
        $rawName = trim((string)($input['filename'] ?? 'pet_' . time()));
        if (!preg_match('/^data:image\/png;base64,([A-Za-z0-9+\/=]+)$/', $dataUrl, $m)) {
            adminJsonResponse(['success' => false, 'error' => 'รองรับเฉพาะไฟล์ PNG Base64'], 400);
        }
        $bytes = base64_decode($m[1], true);
        if ($bytes === false || strlen($bytes) > 1572864) {
            adminJsonResponse(['success' => false, 'error' => 'ไฟล์ PNG เสียหายหรือใหญ่เกิน 1.5MB'], 400);
        }
        $base = preg_replace('/[^a-zA-Z0-9_\-]/', '_', pathinfo($rawName, PATHINFO_FILENAME)) ?: ('pet_' . bin2hex(random_bytes(3)));
        $filename = strtolower($base) . '.png';
        $destDir = dirname(__DIR__, 2) . '/assets/sprites/pets';
        if (!is_dir($destDir)) {
            @mkdir($destDir, 0755, true);
        }
        $destPath = $destDir . '/' . $filename;
        if (file_put_contents($destPath, $bytes) === false) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่สามารถเขียนไฟล์ลง assets/sprites/pets ได้'], 500);
        }
        $relPath = 'assets/sprites/pets/' . $filename;
        adminJsonResponse([
            'ok' => true,
            'success' => true,
            'path' => $relPath,
            'message' => "อัปโหลดสไปรท์ไปที่ {$relPath} สำเร็จ",
        ]);
    }

    if ($action === 'save' && $method === 'POST') {
        if (!in_array($admin['role'], ['super_admin', 'admin', 'gm'], true)) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่มีสิทธิ์แก้ไขข้อมูลสัตว์เลี้ยง'], 403);
        }
        $id = (int)($input['id'] ?? 0);
        $name = trim((string)($input['name'] ?? ''));
        if ($name === '' || mb_strlen($name) > 80) {
            adminJsonResponse(['success' => false, 'error' => 'กรุณาระบุชื่อสัตว์เลี้ยง (1-80 ตัวอักษร)'], 400);
        }

        $allowedEl = ['fire', 'water', 'earth', 'wind', 'light', 'dark'];
        $allowedRar = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'ancient'];
        $element = in_array((string)($input['element'] ?? 'fire'), $allowedEl, true) ? (string)$input['element'] : 'fire';
        $rarity = in_array((string)($input['rarity'] ?? 'common'), $allowedRar, true) ? (string)$input['rarity'] : 'common';
        $bonusHp = max(0, (int)($input['bonus_hp'] ?? 0));
        $bonusAtk = max(0, (int)($input['bonus_atk'] ?? 0));
        $bonusDef = max(0, (int)($input['bonus_def'] ?? 0));
        $bonusAgi = max(0, (int)($input['bonus_agi'] ?? 0));
        $bonusLuk = max(0, (int)($input['bonus_luk'] ?? 0));
        $skillName = trim((string)($input['skill_name'] ?? 'พลังคู่ใจ'));
        if ($skillName === '') $skillName = 'พลังคู่ใจ';
        $skillDesc = trim((string)($input['skill_desc'] ?? 'ช่วยเพิ่มค่าสเตตัสให้เจ้าของ'));
        if ($skillDesc === '') $skillDesc = 'ช่วยเพิ่มค่าสเตตัสให้เจ้าของ';
        $buyGold = max(0, (int)($input['buy_gold'] ?? 0));
        $buyGems = max(0, (int)($input['buy_gems'] ?? 0));
        $iconColor = trim((string)($input['icon_color'] ?? '#f97316'));
        if (!preg_match('/^#[0-9a-fA-F]{3,8}$/', $iconColor)) $iconColor = '#f97316';
        $pixelSprite = adminSanitizePetSprite(isset($input['pixel_sprite']) ? (string)$input['pixel_sprite'] : null);
        $wearSprite = adminSanitizePetSprite(isset($input['wear_sprite']) ? (string)$input['wear_sprite'] : null);
        if ($wearSprite === null && $pixelSprite !== null) {
            $wearSprite = $pixelSprite;
        }
        $isActive = array_key_exists('is_active', $input) ? (!empty($input['is_active']) ? 1 : 0) : 1;
        $evoRaw = $input['pet_evolution_stages'] ?? null;
        $evoJson = null;
        if (is_string($evoRaw) && trim($evoRaw) !== '') {
            $dec = json_decode($evoRaw, true);
            if (is_array($dec)) $evoRaw = $dec;
        }
        if (is_array($evoRaw)) {
            $cleanStages = [];
            foreach ($evoRaw as $st) {
                if (!is_array($st)) continue;
                $minLv = max(1, min(999, (int)($st['min_level'] ?? 1)));
                $sp = adminSanitizePetSprite(isset($st['sprite']) ? (string)$st['sprite'] : null) ?? '';
                $skName = trim((string)($st['skill_name'] ?? ''));
                $skDesc = trim((string)($st['skill_desc'] ?? ''));
                if ($sp === '' && $skName === '') continue;
                $cleanStages[] = [
                    'min_level' => $minLv,
                    'sprite' => $sp,
                    'skill_name' => $skName,
                    'skill_desc' => $skDesc,
                ];
            }
            usort($cleanStages, fn($a, $b) => $a['min_level'] <=> $b['min_level']);
            $evoJson = count($cleanStages) > 0 ? json_encode($cleanStages, JSON_UNESCAPED_UNICODE) : null;
        }

        if ($id > 0) {
            $stmt = $pdo->prepare("
                UPDATE pets
                SET name = ?, element = ?, rarity = ?, bonus_hp = ?, bonus_atk = ?, bonus_def = ?, bonus_agi = ?, bonus_luk = ?,
                    skill_name = ?, skill_desc = ?, buy_gold = ?, buy_gems = ?, icon_color = ?, pixel_sprite = ?, wear_sprite = ?, is_active = ?, pet_evolution_stages = ?
                WHERE id = ?
            ");
            $stmt->execute([
                $name, $element, $rarity, $bonusHp, $bonusAtk, $bonusDef, $bonusAgi, $bonusLuk,
                $skillName, $skillDesc, $buyGold, $buyGems, $iconColor, $pixelSprite, $wearSprite, $isActive, $evoJson, $id,
            ]);
            adminLogAction($pdo, (int)$admin['id'], (string)$admin['username'], 'update_pet', 'pet', (string)$id, ['name' => $name]);
            adminJsonResponse(['ok' => true, 'success' => true, 'id' => $id, 'message' => "อัปเดตสัตว์เลี้ยง {$name} สำเร็จ!"]);
        } else {
            $rawCode = trim((string)($input['code'] ?? ''));
            $code = $rawCode !== '' ? preg_replace('/[^a-zA-Z0-9_]/', '_', strtolower($rawCode)) : ('pet_' . bin2hex(random_bytes(4)));
            $stmt = $pdo->prepare("
                INSERT INTO pets (code, name, element, rarity, bonus_hp, bonus_atk, bonus_def, bonus_agi, bonus_luk,
                                  skill_name, skill_desc, buy_gold, buy_gems, icon_color, pixel_sprite, wear_sprite, is_active, pet_evolution_stages)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");
            $stmt->execute([
                $code, $name, $element, $rarity, $bonusHp, $bonusAtk, $bonusDef, $bonusAgi, $bonusLuk,
                $skillName, $skillDesc, $buyGold, $buyGems, $iconColor, $pixelSprite, $wearSprite, $isActive, $evoJson,
            ]);
            $newId = (int)$pdo->lastInsertId();
            adminLogAction($pdo, (int)$admin['id'], (string)$admin['username'], 'create_pet', 'pet', (string)$newId, ['name' => $name]);
            adminJsonResponse(['ok' => true, 'success' => true, 'id' => $newId, 'message' => "สร้างสัตว์เลี้ยง {$name} สำเร็จ!"]);
        }
    }

    if ($action === 'toggle' && $method === 'POST') {
        $id = (int)($input['id'] ?? 0);
        $pdo->prepare("UPDATE pets SET is_active = IF(is_active = 1, 0, 1) WHERE id = ?")->execute([$id]);
        adminJsonResponse(['ok' => true, 'success' => true, 'message' => 'เปลี่ยนสถานะการแสดงผลสัตว์เลี้ยงแล้ว']);
    }

    if ($action === 'delete' && $method === 'POST') {
        $id = (int)($input['id'] ?? 0);
        if ($id <= 0) adminJsonResponse(['success' => false, 'error' => 'ไม่พบรหัสสัตว์เลี้ยง'], 400);
        $pdo->prepare("UPDATE characters c JOIN character_pets cp ON cp.id = c.active_pet_id SET c.active_pet_id = NULL WHERE cp.pet_id = ?")->execute([$id]);
        $pdo->prepare("DELETE FROM pets WHERE id = ?")->execute([$id]);
        adminJsonResponse(['ok' => true, 'success' => true, 'message' => 'ลบสัตว์เลี้ยงออกจากระบบแล้ว']);
    }

    adminJsonResponse(['success' => false, 'error' => "Unknown action: {$action}"], 400);
} catch (Throwable $e) {
    adminJsonResponse(['success' => false, 'error' => $e->getMessage()], 500);
}
