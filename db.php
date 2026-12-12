<?php
/**
 * Pixel Legends Online - Database Connection, Schema Auto-Migration & Seed Data
 * PHP 8+ / MySQL (PDO + Transactions)
 */

declare(strict_types=1);

// Prevent direct accidental HTML error leakage in JSON APIs
ini_set('display_errors', '0');
error_reporting(E_ALL);

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 86400 * 7,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

// Database configuration (supports environment variables or hosting defaults)
define('DB_HOST', getenv('DB_HOST') ?: 'localhost');
define('DB_PORT', getenv('DB_PORT') ?: '3306');
define('DB_NAME', getenv('DB_NAME') ?: 'l8c0snvibeco_PXL');
define('DB_USER', getenv('DB_USER') ?: 'l8c0snvibeco_PXL');
define('DB_PASS', getenv('DB_PASS') !== false ? (string)getenv('DB_PASS') : 'QAp7hSTLu6emeJjcEM9f');
define('DB_CHARSET', 'utf8mb4');

/**
 * Returns singleton PDO instance and auto-creates schema & seed data on first run.
 */
function getDB(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];

    try {
        $dbName = preg_replace('/[^a-zA-Z0-9_]/', '', DB_NAME);
        $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=%s', DB_HOST, DB_PORT, $dbName, DB_CHARSET);

        try {
            $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
        } catch (PDOException $connectErr) {
            // Only attempt auto-creating database if server reports Unknown database (1049)
            if ((int)($connectErr->errorInfo[1] ?? 0) !== 1049) {
                throw $connectErr;
            }
            $dsnNoDb = sprintf('mysql:host=%s;port=%s;charset=%s', DB_HOST, DB_PORT, DB_CHARSET);
            $bootstrapPdo = new PDO($dsnNoDb, DB_USER, DB_PASS, $options);
            $bootstrapPdo->exec("CREATE DATABASE IF NOT EXISTS `{$dbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
            $bootstrapPdo = null;
            $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
        }

        ensureSchemaAndSeeds($pdo);
    } catch (PDOException $e) {
        jsonError('Database connection failed: ' . $e->getMessage(), 500);
    }

    return $pdo;
}

/**
 * Auto-creates all required tables and seeds starter data idempotently.
 */
function ensureSchemaAndSeeds(PDO $pdo): void
{
    $tablesSql = [
        "CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            email VARCHAR(120) NULL,
            role ENUM('player','admin') NOT NULL DEFAULT 'player',
            is_banned TINYINT(1) NOT NULL DEFAULT 0,
            ban_reason VARCHAR(255) NULL,
            last_login_at DATETIME NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS user_sessions (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            token VARCHAR(64) NOT NULL UNIQUE,
            expires_at DATETIME NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_user_sessions_user (user_id),
            CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS guilds (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(40) NOT NULL UNIQUE,
            tag VARCHAR(8) NOT NULL UNIQUE,
            leader_char_id INT NULL,
            level INT NOT NULL DEFAULT 1,
            exp INT NOT NULL DEFAULT 0,
            funds_gold BIGINT NOT NULL DEFAULT 0,
            notice VARCHAR(255) NOT NULL DEFAULT 'ยินดีต้อนรับสู่กิลด์!',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS pets (
            id INT AUTO_INCREMENT PRIMARY KEY,
            code VARCHAR(50) NOT NULL UNIQUE,
            name VARCHAR(80) NOT NULL,
            element ENUM('fire','water','earth','wind','light','dark') NOT NULL DEFAULT 'fire',
            rarity ENUM('common','uncommon','rare','epic','legendary','ancient') NOT NULL DEFAULT 'common',
            bonus_hp INT NOT NULL DEFAULT 0,
            bonus_atk INT NOT NULL DEFAULT 0,
            bonus_def INT NOT NULL DEFAULT 0,
            bonus_agi INT NOT NULL DEFAULT 0,
            bonus_luk INT NOT NULL DEFAULT 0,
            skill_name VARCHAR(80) NOT NULL,
            skill_desc VARCHAR(255) NOT NULL,
            buy_gold INT NOT NULL DEFAULT 0,
            buy_gems INT NOT NULL DEFAULT 0,
            icon_color VARCHAR(20) NOT NULL DEFAULT '#f97316',
            pixel_sprite MEDIUMTEXT NULL,
            wear_sprite MEDIUMTEXT NULL,
            is_active TINYINT(1) NOT NULL DEFAULT 1
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS characters (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL UNIQUE,
            name VARCHAR(40) NOT NULL UNIQUE,
            class_type ENUM('warrior','mage','ranger','gunner') NOT NULL DEFAULT 'gunner',
            gender ENUM('male','female') NOT NULL DEFAULT 'male',
            skin_color VARCHAR(20) NOT NULL DEFAULT '#f1c27d',
            hair_style INT NOT NULL DEFAULT 1,
            hair_color VARCHAR(20) NOT NULL DEFAULT '#3b2f2f',
            level INT NOT NULL DEFAULT 1,
            exp INT NOT NULL DEFAULT 0,
            gold BIGINT NOT NULL DEFAULT 5000,
            gems INT NOT NULL DEFAULT 300,
            hp INT NOT NULL DEFAULT 1200,
            atk INT NOT NULL DEFAULT 120,
            def INT NOT NULL DEFAULT 60,
            agi INT NOT NULL DEFAULT 35,
            luk INT NOT NULL DEFAULT 25,
            stat_points INT NOT NULL DEFAULT 5,
            power_rating INT NOT NULL DEFAULT 0,
            wins INT NOT NULL DEFAULT 0,
            losses INT NOT NULL DEFAULT 0,
            guild_id INT NULL,
            active_pet_id INT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_characters_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            CONSTRAINT fk_characters_guild FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS character_pets (
            id INT AUTO_INCREMENT PRIMARY KEY,
            character_id INT NOT NULL,
            pet_id INT NOT NULL,
            nickname VARCHAR(40) NULL,
            level INT NOT NULL DEFAULT 1,
            exp INT NOT NULL DEFAULT 0,
            evolution_stage TINYINT NOT NULL DEFAULT 1,
            stars TINYINT NOT NULL DEFAULT 1,
            equip_claw INT NOT NULL DEFAULT 0,
            equip_armor INT NOT NULL DEFAULT 0,
            equip_collar INT NOT NULL DEFAULT 0,
            is_deployed TINYINT(1) NOT NULL DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_char_pets_char (character_id),
            CONSTRAINT fk_char_pets_char FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
            CONSTRAINT fk_char_pets_pet FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS guild_members (
            id INT AUTO_INCREMENT PRIMARY KEY,
            guild_id INT NOT NULL,
            character_id INT NOT NULL UNIQUE,
            role ENUM('leader','officer','member') NOT NULL DEFAULT 'member',
            contribution BIGINT NOT NULL DEFAULT 0,
            joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_gm_guild FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE,
            CONSTRAINT fk_gm_char FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS items (
            id INT AUTO_INCREMENT PRIMARY KEY,
            code VARCHAR(60) NOT NULL UNIQUE,
            name VARCHAR(100) NOT NULL,
            description TEXT NULL,
            category ENUM('weapon','hat','cloth','eye','face','wing','necklace','bracelet','ring','stone_enhance','stone_socket','consumable','material','pet_egg') NOT NULL,
            rarity ENUM('common','uncommon','rare','epic','legendary') NOT NULL DEFAULT 'common',
            base_atk INT NOT NULL DEFAULT 0,
            base_def INT NOT NULL DEFAULT 0,
            base_agi INT NOT NULL DEFAULT 0,
            base_luk INT NOT NULL DEFAULT 0,
            base_hp INT NOT NULL DEFAULT 0,
            crit_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
            dodge_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
            lifesteal_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
            buy_gold INT NOT NULL DEFAULT 0,
            buy_gems INT NOT NULL DEFAULT 0,
            sell_gold INT NOT NULL DEFAULT 0,
            is_shop TINYINT(1) NOT NULL DEFAULT 1,
            pixel_sprite MEDIUMTEXT NULL,
            wear_sprite MEDIUMTEXT NULL,
            weapon_config TEXT NULL,
            max_buy_per_tx INT NOT NULL DEFAULT 99,
            icon_color VARCHAR(20) NOT NULL DEFAULT '#f59e0b',
            min_level INT NOT NULL DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS character_items (
            id INT AUTO_INCREMENT PRIMARY KEY,
            character_id INT NOT NULL,
            item_id INT NOT NULL,
            quantity INT NOT NULL DEFAULT 1,
            is_equipped TINYINT(1) NOT NULL DEFAULT 0,
            equip_slot VARCHAR(20) NULL,
            enhance_level INT NOT NULL DEFAULT 0,
            refine_atk INT NOT NULL DEFAULT 0,
            refine_def INT NOT NULL DEFAULT 0,
            refine_agi INT NOT NULL DEFAULT 0,
            refine_luk INT NOT NULL DEFAULT 0,
            socket_1 INT NULL,
            socket_2 INT NULL,
            socket_3 INT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_ci_char (character_id),
            INDEX idx_ci_equipped (character_id, is_equipped),
            CONSTRAINT fk_ci_char FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
            CONSTRAINT fk_ci_item FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS enhance_rates (
            level INT PRIMARY KEY,
            success_rate DECIMAL(5,2) NOT NULL,
            gold_cost INT NOT NULL,
            stone_cost INT NOT NULL,
            stat_multiplier DECIMAL(6,3) NOT NULL,
            downgrade_on_fail TINYINT(1) NOT NULL DEFAULT 0
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS quests (
            id INT AUTO_INCREMENT PRIMARY KEY,
            code VARCHAR(60) NOT NULL UNIQUE,
            title VARCHAR(120) NOT NULL,
            description VARCHAR(255) NOT NULL,
            category VARCHAR(24) NOT NULL DEFAULT 'DAILY',
            condition_type VARCHAR(40) NOT NULL DEFAULT 'KILL_MONSTER',
            quest_type VARCHAR(40) NOT NULL DEFAULT 'KILL_MONSTER',
            target_count INT NOT NULL DEFAULT 1,
            target_id VARCHAR(64) NULL,
            rewards_json LONGTEXT NULL,
            reward_gold INT NOT NULL DEFAULT 0,
            reward_gems INT NOT NULL DEFAULT 0,
            reward_exp INT NOT NULL DEFAULT 0,
            reward_item_id INT NULL,
            reward_item_qty INT NOT NULL DEFAULT 1,
            is_daily TINYINT(1) NOT NULL DEFAULT 1,
            is_active TINYINT(1) NOT NULL DEFAULT 1
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS character_quests (
            id INT AUTO_INCREMENT PRIMARY KEY,
            character_id INT NOT NULL,
            quest_id INT NOT NULL,
            progress INT NOT NULL DEFAULT 0,
            is_completed TINYINT(1) NOT NULL DEFAULT 0,
            is_claimed TINYINT(1) NOT NULL DEFAULT 0,
            last_reset_date DATE NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uq_char_quest (character_id, quest_id),
            CONSTRAINT fk_cq_char FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
            CONSTRAINT fk_cq_quest FOREIGN KEY (quest_id) REFERENCES quests(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS rooms (
            id INT AUTO_INCREMENT PRIMARY KEY,
            room_code VARCHAR(16) NOT NULL UNIQUE,
            title VARCHAR(80) NOT NULL,
            mode ENUM('pvp','pve') NOT NULL DEFAULT 'pvp',
            map_id VARCHAR(40) NOT NULL DEFAULT 'sky_citadel',
            password_hash VARCHAR(255) NULL,
            max_players INT NOT NULL DEFAULT 2,
            status ENUM('waiting','playing','finished') NOT NULL DEFAULT 'waiting',
            host_char_id INT NOT NULL,
            bot_difficulty ENUM('easy','normal','hard','boss') NOT NULL DEFAULT 'normal',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_rooms_status (status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS room_players (
            id INT AUTO_INCREMENT PRIMARY KEY,
            room_id INT NOT NULL,
            character_id INT NULL,
            is_bot TINYINT(1) NOT NULL DEFAULT 0,
            bot_name VARCHAR(40) NULL,
            team TINYINT NOT NULL DEFAULT 1,
            slot_index TINYINT NOT NULL DEFAULT 0,
            is_ready TINYINT(1) NOT NULL DEFAULT 0,
            joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_rp_room (room_id),
            CONSTRAINT fk_rp_room FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS matches (
            id INT AUTO_INCREMENT PRIMARY KEY,
            room_id INT NOT NULL,
            map_id VARCHAR(40) NOT NULL,
            status ENUM('active','finished') NOT NULL DEFAULT 'active',
            turn_number INT NOT NULL DEFAULT 1,
            current_actor_key VARCHAR(40) NOT NULL,
            wind_speed DECIMAL(4,2) NOT NULL DEFAULT 0.00,
            wind_direction TINYINT NOT NULL DEFAULT 1,
            players_state MEDIUMTEXT NOT NULL,
            terrain_carves MEDIUMTEXT NOT NULL,
            last_simulation MEDIUMTEXT NULL,
            winner_team TINYINT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_matches_room (room_id),
            CONSTRAINT fk_matches_room FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS chat_messages (
            id INT AUTO_INCREMENT PRIMARY KEY,
            channel ENUM('world','room','guild') NOT NULL DEFAULT 'world',
            room_id INT NULL,
            guild_id INT NULL,
            character_id INT NOT NULL,
            sender_name VARCHAR(40) NOT NULL,
            message VARCHAR(255) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_chat_channel (channel, id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS server_settings (
            setting_key VARCHAR(60) PRIMARY KEY,
            setting_value VARCHAR(255) NOT NULL,
            description VARCHAR(255) NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS mails (
            id INT AUTO_INCREMENT PRIMARY KEY,
            recipient_id INT NOT NULL DEFAULT 0,
            sender_id INT NOT NULL DEFAULT 0,
            sender_name VARCHAR(60) NOT NULL DEFAULT 'GM System',
            mail_type VARCHAR(20) NOT NULL DEFAULT 'SYSTEM',
            title VARCHAR(140) NOT NULL,
            content TEXT NOT NULL,
            gold_amount INT NOT NULL DEFAULT 0,
            diamond_amount INT NOT NULL DEFAULT 0,
            attachments LONGTEXT NULL,
            is_read TINYINT(1) NOT NULL DEFAULT 0,
            is_claimed TINYINT(1) NOT NULL DEFAULT 0,
            expires_at DATETIME NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_mails_recipient (recipient_id, expires_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS mail_broadcast_states (
            id INT AUTO_INCREMENT PRIMARY KEY,
            mail_id INT NOT NULL,
            character_id INT NOT NULL,
            is_read TINYINT(1) NOT NULL DEFAULT 0,
            is_claimed TINYINT(1) NOT NULL DEFAULT 0,
            is_deleted TINYINT(1) NOT NULL DEFAULT 0,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uq_mbc (mail_id, character_id),
            CONSTRAINT fk_mbc_mail FOREIGN KEY (mail_id) REFERENCES mails(id) ON DELETE CASCADE,
            CONSTRAINT fk_mbc_char FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    ];

    foreach ($tablesSql as $sql) {
        $pdo->exec($sql);
    }

    ensureExtraColumns($pdo);
    seedInitialData($pdo);
}

/**
 * Idempotently ensures optional gameplay columns exist on characters and character_items.
 */
function ensureExtraColumns(PDO $pdo): void
{
    $charCols = [];
    foreach ($pdo->query("SHOW COLUMNS FROM characters")->fetchAll() as $c) {
        $charCols[$c['Field']] = true;
    }
    if (!isset($charCols['energy'])) {
        $pdo->exec("ALTER TABLE characters ADD COLUMN energy INT NOT NULL DEFAULT 100");
    }
    if (!isset($charCols['max_energy'])) {
        $pdo->exec("ALTER TABLE characters ADD COLUMN max_energy INT NOT NULL DEFAULT 100");
    }
    if (!isset($charCols['bag_slots'])) {
        $pdo->exec("ALTER TABLE characters ADD COLUMN bag_slots INT NOT NULL DEFAULT 40");
    }
    if (!isset($charCols['spouse_name'])) {
        $pdo->exec("ALTER TABLE characters ADD COLUMN spouse_name VARCHAR(40) NULL");
    }

    $ciCols = [];
    foreach ($pdo->query("SHOW COLUMNS FROM character_items")->fetchAll() as $c) {
        $ciCols[$c['Field']] = true;
    }
    if (!isset($ciCols['bag_slot'])) {
        $pdo->exec("ALTER TABLE character_items ADD COLUMN bag_slot INT NULL");
    }
    if (!isset($ciCols['is_locked'])) {
        $pdo->exec("ALTER TABLE character_items ADD COLUMN is_locked TINYINT(1) NOT NULL DEFAULT 0");
    }
    if (!isset($ciCols['expires_at'])) {
        $pdo->exec("ALTER TABLE character_items ADD COLUMN expires_at DATETIME NULL");
    }

    // Pet System columns on character_pets (evolution, stars, pet gear, deployed flag)
    try {
        $cpCols = [];
        foreach ($pdo->query("SHOW COLUMNS FROM character_pets")->fetchAll() as $c) {
            $cpCols[strtolower((string)$c['Field'])] = true;
        }
        if (!isset($cpCols['evolution_stage'])) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN evolution_stage TINYINT NOT NULL DEFAULT 1");
        }
        if (!isset($cpCols['stars'])) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN stars TINYINT NOT NULL DEFAULT 1");
        }
        if (!isset($cpCols['equip_claw'])) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN equip_claw INT NOT NULL DEFAULT 0");
        }
        if (!isset($cpCols['equip_armor'])) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN equip_armor INT NOT NULL DEFAULT 0");
        }
        if (!isset($cpCols['equip_collar'])) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN equip_collar INT NOT NULL DEFAULT 0");
        }
        if (!isset($cpCols['is_deployed'])) {
            $pdo->exec("ALTER TABLE character_pets ADD COLUMN is_deployed TINYINT(1) NOT NULL DEFAULT 0");
        }
    } catch (Throwable $e) {
        // Ignore if table doesn't exist yet
    }
}

/**
 * Seeds admin account, enhance rates (+1..+15), starter items, pets, quests, and server config.
 */
function seedInitialData(PDO $pdo): void
{
    // 1. Seed Server Settings
    $settingsCount = (int)$pdo->query("SELECT COUNT(*) FROM server_settings")->fetchColumn();
    if ($settingsCount === 0) {
        $stmt = $pdo->prepare("INSERT IGNORE INTO server_settings (setting_key, setting_value, description) VALUES (?, ?, ?)");
        $defaults = [
            ['server_name', 'Pixel Legends Online - S1', 'ชื่อเซิร์ฟเวอร์'],
            ['exp_rate', '1.0', 'ตัวคูณค่าประสบการณ์'],
            ['gold_rate', '1.0', 'ตัวคูณเงิน Gold'],
            ['enhance_bonus_rate', '0', 'โบนัสเรทตีบวกเพิ่มทั้งเซิร์ฟเวอร์ (%)'],
            ['starter_gold', '5000', 'Gold เริ่มต้นสำหรับผู้เล่นใหม่'],
            ['starter_gems', '300', 'Gems เริ่มต้นสำหรับผู้เล่นใหม่'],
            ['maintenance_mode', '0', 'ปิดปรับปรุงเซิร์ฟเวอร์ (0=เปิด, 1=ปิด)'],
        ];
        foreach ($defaults as $row) {
            $stmt->execute($row);
        }
    }

    // 2. Seed Admin Account (admin / admin123)
    $adminExists = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE username = 'admin'")->fetchColumn();
    if ($adminExists === 0) {
        $pdo->beginTransaction();
        try {
            $hash = password_hash('admin123', PASSWORD_BCRYPT);
            $stmt = $pdo->prepare("INSERT INTO users (username, password_hash, email, role) VALUES (?, ?, ?, 'admin')");
            $stmt->execute(['admin', $hash, 'admin@pixellegends.local']);
            $adminUserId = (int)$pdo->lastInsertId();

            $charStmt = $pdo->prepare("
                INSERT INTO characters (user_id, name, class_type, gender, skin_color, hair_style, hair_color, level, gold, gems, hp, atk, def, agi, luk)
                VALUES (?, 'GameMaster', 'gunner', 'male', '#f1c27d', 2, '#f59e0b', 50, 999999, 99999, 5000, 500, 300, 120, 100)
            ");
            $charStmt->execute([$adminUserId]);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
        }
    }

    // 3. Seed Enhance Rates (+1 to +15)
    $rateCount = (int)$pdo->query("SELECT COUNT(*) FROM enhance_rates")->fetchColumn();
    if ($rateCount === 0) {
        $rates = [
            [1,  100.00, 100,  1, 1.080, 0],
            [2,   95.00, 150,  1, 1.160, 0],
            [3,   85.00, 220,  2, 1.250, 0],
            [4,   75.00, 320,  2, 1.350, 0],
            [5,   65.00, 450,  3, 1.470, 0],
            [6,   55.00, 620,  3, 1.600, 1],
            [7,   45.00, 850,  4, 1.750, 1],
            [8,   38.00, 1150, 4, 1.920, 1],
            [9,   30.00, 1500, 5, 2.120, 1],
            [10,  24.00, 2000, 6, 2.350, 1],
            [11,  18.00, 2600, 7, 2.620, 1],
            [12,  14.00, 3400, 8, 2.950, 1],
            [13,  10.00, 4400, 10, 3.350, 1],
            [14,   7.00, 5600, 12, 3.820, 1],
            [15,   5.00, 7500, 15, 4.400, 1],
        ];
        $stmt = $pdo->prepare("INSERT INTO enhance_rates (level, success_rate, gold_cost, stone_cost, stat_multiplier, downgrade_on_fail) VALUES (?, ?, ?, ?, ?, ?)");
        foreach ($rates as $r) {
            $stmt->execute($r);
        }
    }

    // 4. Seed Items (Weapons, Armor, 11-Slot Gear, Enhance Stones, Socket Gems, Consumables)
    $itemCount = (int)$pdo->query("SELECT COUNT(*) FROM items")->fetchColumn();
    if ($itemCount === 0) {
        $items = [
            // Weapons
            ['wpn_brass_cannon', 'ปืนใหญ่ทองเหลือง (Brass Cannon)', 'อาวุธปืนใหญ่มาตรฐานสำหรับนักแม่นปืนฝึกหัด ยิงแม่นยำและสมดุล', 'weapon', 'common', 45, 5, 5, 5, 60, 4.00, 0.00, 0.00, 500, 0, 150, 1, '#d97706', 1],
            ['wpn_iron_mortar', 'ครกเหล็กทะลวงฟ้า (Iron Mortar)', 'ปืนครกพลังทำลายล้างสูง เจาะหลุมกว้าง', 'weapon', 'uncommon', 75, 10, 4, 8, 90, 6.00, 0.00, 0.00, 1800, 0, 540, 1, '#64748b', 3],
            ['wpn_crimson_bazooka', 'บาซูก้าเพลิงโลกันตร์ (Crimson Bazooka)', 'อาวุธระดับแรร์ที่อัดแน่นด้วยเปลวเพลิงแห่งนรก', 'weapon', 'rare', 115, 15, 8, 14, 150, 9.50, 0.00, 2.50, 4500, 120, 1350, 1, '#ef4444', 5],
            ['wpn_arcane_grimoire', 'คัมภีร์ดาราเวท (Arcane Grimoire)', 'ปล่อยลูกแก้วเวทมนตร์ติดตามเป้าหมาย พร้อมความเร็วสูง', 'weapon', 'epic', 165, 22, 18, 24, 220, 12.00, 3.00, 4.00, 0, 320, 2800, 1, '#8b5cf6', 8],
            ['wpn_dragon_slayer', 'ปืนใหญ่มังกรทมิฬ (Dragonfang Cannon)', 'สุดยอดศาสตราวุธระดับตำนาน พลังทำลายและดูดเลือดมหาศาล', 'weapon', 'legendary', 240, 35, 24, 35, 350, 18.00, 5.00, 7.50, 0, 780, 6000, 1, '#f59e0b', 12],

            // Hats
            ['hat_leather_cap', 'หมวกหนังนักรบ', 'หมวกหนังน้ำหนักเบา ป้องกันพื้นฐาน', 'hat', 'common', 5, 22, 4, 4, 110, 0.00, 1.00, 0.00, 400, 0, 120, 1, '#92400e', 1],
            ['hat_iron_helm', 'หมวกเกราะอัศวินเหล็ก', 'หมวกเหล็กกล้า ป้องกันแรงระเบิดได้ดี', 'hat', 'rare', 12, 55, 6, 10, 240, 1.50, 2.00, 0.00, 2400, 70, 720, 1, '#94a3b8', 4],
            ['hat_shadow_crown', 'มงกุฎรัตติกาล', 'เพิ่มพลังโจมตีและอัตราคริติคอลอย่างรุนแรง', 'hat', 'epic', 28, 85, 14, 22, 380, 5.50, 3.50, 0.00, 0, 260, 2000, 1, '#a855f7', 8],

            // Cloth / Armor
            ['cloth_novice_robe', 'ชุดผ้าคลุมนักผจญภัย', 'เสื้อคลุมสวมใส่สบาย คล่องตัว', 'cloth', 'common', 6, 28, 6, 5, 160, 0.00, 1.50, 0.00, 450, 0, 135, 1, '#3b82f6', 1],
            ['cloth_obsidian_mail', 'เกราะออบซิเดียน', 'เกราะหนักเสริมพลังป้องกันและพลังชีวิตสูงสุด', 'cloth', 'rare', 15, 75, 8, 12, 360, 2.00, 2.50, 0.00, 3000, 90, 900, 1, '#334155', 5],
            ['cloth_phoenix_vest', 'ชุดเกราะฟีนิกซ์', 'อาภรณ์แห่งไฟ ฟื้นฟูพลังชีวิตจากการโจมตี', 'cloth', 'legendary', 35, 130, 20, 28, 650, 6.00, 5.00, 4.00, 0, 550, 4500, 1, '#f97316', 10],

            // Eye / Face / Wing
            ['eye_scout_goggles', 'แว่นส่องทางไกล', 'ช่วยเล็งทิศทางลม เพิ่มค่าความแม่นยำและคริติคอล', 'eye', 'uncommon', 15, 10, 10, 14, 70, 4.50, 1.50, 0.00, 1200, 35, 360, 1, '#06b6d4', 2],
            ['eye_crimson_monocle', 'แว่นตาเดี่ยวเนตรมาร', 'เพิ่มคริติคอลและความเสียหายอย่างมาก', 'eye', 'epic', 38, 18, 18, 30, 140, 9.00, 3.00, 0.00, 0, 240, 1800, 1, '#e11d48', 7],
            ['face_bandit_mask', 'ผ้าปิดปากนักล่า', 'ช่วยหลบหลีกการโจมตีและเพิ่มความเร็ว', 'face', 'uncommon', 12, 16, 16, 12, 85, 2.00, 4.00, 0.00, 1100, 30, 330, 1, '#475569', 2],
            ['face_oni_mask', 'หน้ากากยักษ์อสูร', 'ข่มขวัญศัตรู เพิ่มพลังโจมตีและดูดเลือด', 'face', 'epic', 42, 32, 15, 22, 190, 5.00, 4.50, 3.00, 0, 280, 2100, 1, '#dc2626', 8],
            ['wing_feather_light', 'ปีกขนนกขาว', 'เพิ่มความคล่องตัวและลดค่า Delay ต่อเทิร์น', 'wing', 'rare', 18, 25, 28, 18, 180, 3.00, 6.00, 0.00, 3500, 110, 1050, 1, '#e2e8f0', 4],
            ['wing_angel_flame', 'ปีกเทวทูตเพลิง', 'ปีกแห่งตำนาน เพิ่มความเร็วและพลังโจมตีมหาศาล', 'wing', 'legendary', 55, 60, 45, 40, 420, 8.00, 10.00, 2.00, 0, 620, 4800, 1, '#fbbf24', 10],

            // Accessories: Necklace, Bracelet, Ring
            ['neck_silver_pendant', 'สร้อยคอเงินแท้', 'เพิ่มพลังชีวิตและป้องกันพื้นฐาน', 'necklace', 'common', 10, 15, 6, 8, 140, 1.00, 1.00, 0.00, 800, 0, 240, 1, '#cbd5e1', 1],
            ['neck_heart_ruby', 'สร้อยหัวใจทับทิม', 'เพิ่มพลังชีวิตสูงสุดและดูดเลือด', 'necklace', 'epic', 30, 45, 14, 24, 420, 4.00, 3.00, 5.00, 0, 290, 2200, 1, '#f43f5e', 7],
            ['brac_steel_band', 'กำไลเหล็กกล้า', 'เพิ่มพลังโจมตีและป้องกัน', 'bracelet', 'uncommon', 20, 18, 8, 10, 90, 2.50, 1.50, 0.00, 1300, 40, 390, 1, '#64748b', 2],
            ['brac_lightning', 'กำไลสายฟ้าฟาด', 'เพิ่มความเร็ว AGI และอัตราคริติคอล', 'bracelet', 'epic', 44, 30, 26, 28, 170, 7.50, 4.50, 0.00, 0, 270, 2000, 1, '#eab308', 7],
            ['ring_lucky_clover', 'แหวนใบโคลเวอร์', 'เพิ่มค่าโชค LUK และโอกาสคริติคอล', 'ring', 'uncommon', 16, 12, 10, 22, 80, 5.00, 2.50, 0.00, 1400, 45, 420, 1, '#22c55e', 2],
            ['ring_emperor_gold', 'แหวนจักรพรรดิทองคำ', 'สุดยอดแหวนแห่งราชา เพิ่มทุกสเตตัสอย่างโดดเด่น', 'ring', 'legendary', 60, 45, 25, 48, 280, 10.00, 5.00, 3.50, 0, 520, 4000, 1, '#f59e0b', 10],

            // Enhance & Socket Stones
            ['stone_enhance_basic', 'หินตีบวก (Enhance Stone)', 'ใช้สำหรับตีบวกอุปกรณ์ตั้งแต่ +1 ถึง +15 ในโรงตีเหล็ก', 'stone_enhance', 'rare', 0, 0, 0, 0, 0, 0.00, 0.00, 0.00, 300, 10, 80, 1, '#38bdf8', 1],
            ['stone_atk_1', 'ผลึกเพลิง (ATK +15)', 'อัญมณีฝังช่องอุปกรณ์ เพิ่มพลังโจมตี +15', 'stone_socket', 'rare', 15, 0, 0, 0, 0, 1.00, 0.00, 0.00, 900, 30, 250, 1, '#ef4444', 1],
            ['stone_def_1', 'ผลึกปฐพี (DEF +15)', 'อัญมณีฝังช่องอุปกรณ์ เพิ่มพลังป้องกัน +15 และ HP +60', 'stone_socket', 'rare', 0, 15, 0, 0, 60, 0.00, 0.00, 0.00, 900, 30, 250, 1, '#eab308', 1],
            ['stone_agi_1', 'ผลึกวายุ (AGI +12)', 'อัญมณีฝังช่องอุปกรณ์ เพิ่มความเร็ว +12 และหลบหลีก +1.5%', 'stone_socket', 'rare', 0, 0, 12, 0, 0, 0.00, 1.50, 0.00, 900, 30, 250, 1, '#10b981', 1],
            ['stone_luk_1', 'ผลึกโชคชะตา (LUK +15)', 'อัญมณีฝังช่องอุปกรณ์ เพิ่มโชค +15 และคริติคอล +2.5%', 'stone_socket', 'rare', 0, 0, 0, 15, 0, 2.50, 0.00, 0.00, 900, 30, 250, 1, '#a855f7', 1],

            // Consumables
            ['cons_hp_potion', 'น้ำยาฟื้นพลังฉุกเฉิน', 'ฟื้นฟูพลังชีวิต (ใช้ในระบบกระเป๋า/เควส)', 'consumable', 'common', 0, 0, 0, 0, 250, 0.00, 0.00, 0.00, 150, 0, 40, 1, '#ec4899', 1],
            ['cons_lucky_charm', 'ยันต์กันแตกตีบวก', 'ช่วยป้องกันไอเทมลดระดับเมื่อตีบวกล้มเหลว', 'consumable', 'epic', 0, 0, 0, 0, 0, 0.00, 0.00, 0.00, 0, 45, 300, 1, '#facc15', 1],
        ];

        $stmt = $pdo->prepare("
            INSERT INTO items (
                code, name, description, category, rarity,
                base_atk, base_def, base_agi, base_luk, base_hp,
                crit_rate, dodge_rate, lifesteal_rate,
                buy_gold, buy_gems, sell_gold, is_shop, icon_color, min_level
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        foreach ($items as $it) {
            $stmt->execute($it);
        }
    }

    // 4b. Backfill True Pixel Art sprites on seeded items if missing
    try {
        $missingCount = (int)$pdo->query("SELECT COUNT(*) FROM items WHERE pixel_sprite IS NULL OR pixel_sprite = ''")->fetchColumn();
        if ($missingCount > 0) {
            $knownCodes = [
                'wpn_brass_cannon', 'wpn_iron_mortar', 'wpn_crimson_bazooka', 'wpn_arcane_grimoire', 'wpn_dragon_slayer',
                'hat_leather_cap', 'hat_iron_helm', 'hat_shadow_crown',
                'cloth_novice_robe', 'cloth_obsidian_mail', 'cloth_phoenix_vest',
                'eye_scout_goggles', 'eye_crimson_monocle', 'face_bandit_mask', 'face_oni_mask',
                'wing_feather_light', 'wing_angel_flame',
                'neck_silver_pendant', 'neck_heart_ruby', 'brac_steel_band', 'brac_lightning',
                'ring_lucky_clover', 'ring_emperor_gold',
                'stone_enhance_basic', 'stone_atk_1', 'stone_def_1', 'stone_agi_1', 'stone_luk_1',
                'cons_hp_potion', 'cons_lucky_charm',
                'pet_food_berry', 'pet_food_cake', 'pet_evo_stone', 'pet_gear_claw', 'pet_gear_armor', 'pet_gear_collar',
            ];
            $updSprite = $pdo->prepare("UPDATE items SET pixel_sprite = ?, wear_sprite = COALESCE(NULLIF(wear_sprite, ''), ?) WHERE code = ? AND (pixel_sprite IS NULL OR pixel_sprite = '')");
            foreach ($knownCodes as $kc) {
                $isPetItem = str_starts_with($kc, 'pet_');
                $pxPath = $isPetItem ? "assets/sprites/pets/{$kc}.png" : "assets/sprites/items/{$kc}.png";
                $hasWear = preg_match('/^(wpn_|hat_|cloth_|wing_)/', $kc) === 1;
                $wrPath = $hasWear ? "assets/sprites/items/wear_{$kc}.png" : null;
                $updSprite->execute([$pxPath, $wrPath, $kc]);
            }
        }
    } catch (Throwable $e) {
        // Ignore if columns not yet created
    }

    // 4c. Seed Pet System items (food / evo stone / pet gear) idempotently
    try {
        $petItems = [
            ['pet_food_berry', 'ผลเบอร์รี่เวทมนตร์', 'อาหารสัตว์เลี้ยง เพิ่ม EXP +100', 'consumable', 'common', 0, 0, 0, 0, 0, 300, 0, 90, '#ec4899'],
            ['pet_food_cake', 'เค้กคริสตัล', 'อาหารสัตว์เลี้ยง เพิ่ม EXP +500', 'consumable', 'uncommon', 0, 0, 0, 0, 0, 1200, 0, 360, '#f472b6'],
            ['pet_evo_stone', 'หินวิวัฒนาการสัตว์เลี้ยง', 'ใช้วิวัฒนาการสัตว์เลี้ยง Lv.15+ เป็นร่าง 2', 'material', 'epic', 0, 0, 0, 0, 0, 0, 60, 2000, '#a855f7'],
            ['pet_gear_claw', 'กรงเล็บเขี้ยวทอง', 'อุปกรณ์สัตว์เลี้ยง เพิ่ม ATK', 'material', 'rare', 20, 0, 0, 0, 0, 2500, 0, 750, '#fbbf24'],
            ['pet_gear_armor', 'เกราะเกล็ดมังกร', 'อุปกรณ์สัตว์เลี้ยง เพิ่ม HP และ DEF', 'material', 'rare', 0, 15, 0, 0, 150, 2500, 0, 750, '#38bdf8'],
            ['pet_gear_collar', 'ปลอกคออัญมณีแซฟไฟร์', 'อุปกรณ์สัตว์เลี้ยง เพิ่ม AGI และ LUK', 'material', 'rare', 0, 0, 10, 15, 0, 2500, 0, 750, '#3b82f6'],
        ];
        $piStmt = $pdo->prepare("
            INSERT IGNORE INTO items (code, name, description, category, rarity, base_atk, base_def, base_agi, base_luk, base_hp, crit_rate, dodge_rate, lifesteal_rate, buy_gold, buy_gems, sell_gold, is_shop, pixel_sprite, icon_color, min_level)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.00, 0.00, 0.00, ?, ?, ?, 1, ?, ?, 1)
            ON DUPLICATE KEY UPDATE pixel_sprite = IF(pixel_sprite IS NULL OR pixel_sprite = '', VALUES(pixel_sprite), pixel_sprite)
        ");
        foreach ($petItems as $pi) {
            $piStmt->execute([$pi[0], $pi[1], $pi[2], $pi[3], $pi[4], $pi[5], $pi[6], $pi[7], $pi[8], $pi[9], $pi[10], $pi[11], $pi[12], "assets/sprites/pets/{$pi[0]}.png", $pi[13]]);
        }
    } catch (Throwable $e) {
        // Ignore pet item seed errors on legacy installs
    }

    // 4d. Upgrade pets table with pixel_sprite, wear_sprite, is_active & full rarity enum
    try {
        $petCols = [];
        foreach ($pdo->query("SHOW COLUMNS FROM pets")->fetchAll() as $pc) {
            $petCols[] = strtolower((string)$pc['Field']);
        }
        if (!in_array('pixel_sprite', $petCols, true)) {
            $pdo->exec("ALTER TABLE pets ADD COLUMN pixel_sprite MEDIUMTEXT NULL AFTER icon_color");
        }
        if (!in_array('wear_sprite', $petCols, true)) {
            $pdo->exec("ALTER TABLE pets ADD COLUMN wear_sprite MEDIUMTEXT NULL AFTER pixel_sprite");
        }
        if (!in_array('is_active', $petCols, true)) {
            $pdo->exec("ALTER TABLE pets ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER wear_sprite");
        }
        $pdo->exec("ALTER TABLE pets MODIFY COLUMN rarity ENUM('common','uncommon','rare','epic','legendary','ancient') NOT NULL DEFAULT 'common'");
    } catch (Throwable $e) {
        // Ignore if already migrated
    }

    // 5. Seed Pets
    $petCount = (int)$pdo->query("SELECT COUNT(*) FROM pets")->fetchColumn();
    if ($petCount === 0) {
        $pets = [
            ['pet_slime_fire', 'สไลม์เพลิงน้อย', 'fire', 'common', 100, 15, 5, 5, 5, 'ลูกไฟจิ๋ว', 'เพิ่ม ATK +15 และ HP +100', 1500, 0, '#f97316'],
            ['pet_spirit_wind', 'ภูตสายลม', 'wind', 'rare', 160, 20, 12, 22, 12, 'สายลมหนุน', 'เพิ่ม AGI +22 และหลบหลีก', 0, 180, '#22d3ee'],
            ['pet_baby_dragon', 'ลูกมังกรทองคำ', 'light', 'legendary', 380, 55, 35, 25, 30, 'คำรามมังกร', 'เพิ่มสเตตัสทั้งหมดอย่างมหาศาล', 0, 550, '#fbbf24'],
        ];
        $stmt = $pdo->prepare("
            INSERT INTO pets (code, name, element, rarity, bonus_hp, bonus_atk, bonus_def, bonus_agi, bonus_luk, skill_name, skill_desc, buy_gold, buy_gems, icon_color)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        foreach ($pets as $p) {
            $stmt->execute($p);
        }
    }

    // 5b. Seed 4 Pet System species with Hi-Bit sprite defaults (INSERT IGNORE keeps legacy pets intact)
    try {
        $newPets = [
            ['pet_chick_sun', 'ลูกเจี๊ยบสุริยัน', 'fire', 'common', 120, 18, 8, 10, 8, 'ฝนขนนกเพลิง', 'เพิ่มดาเมจยิงเทิร์นนี้ +35% และเผาไหม้ศัตรู', 0, 120, '#fbbf24', 'assets/sprites/pets/pet_chick_t1.png', 'assets/sprites/pets/pet_chick_t1.png'],
            ['pet_slime_emerald', 'ภูตสไลม์มรกต', 'earth', 'uncommon', 220, 12, 20, 8, 10, 'พรแห่งพงไพร', 'ฟื้นฟู HP 20% และล้างสถานะผิดปกติ', 0, 180, '#34d399', 'assets/sprites/pets/pet_slime_t1.png', 'assets/sprites/pets/pet_slime_t1.png'],
            ['pet_dragon_crimson', 'ลูกมังกรอเวจี', 'fire', 'epic', 280, 45, 25, 18, 12, 'ลมหายใจมังกรเพลิง', 'ระเบิดวงกว้าง ดาเมจ +25% รัศมี x1.6', 0, 420, '#f87171', 'assets/sprites/pets/pet_dragon_t1.png', 'assets/sprites/pets/pet_dragon_t1.png'],
            ['pet_monkey_fire', 'วานรเทพอัคคี', 'fire', 'epic', 240, 38, 18, 32, 22, 'กระบองยักษ์ทลายปฐพี', 'คริติคอล 100% และทะลุเกราะในเทิร์นนั้น', 0, 380, '#f59e0b', 'assets/sprites/pets/pet_monkey_t1.png', 'assets/sprites/pets/pet_monkey_t1.png'],
        ];
        $npStmt = $pdo->prepare("
            INSERT INTO pets (code, name, element, rarity, bonus_hp, bonus_atk, bonus_def, bonus_agi, bonus_luk, skill_name, skill_desc, buy_gold, buy_gems, icon_color, pixel_sprite, wear_sprite)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                pixel_sprite = COALESCE(NULLIF(pixel_sprite, ''), VALUES(pixel_sprite)),
                wear_sprite = COALESCE(NULLIF(wear_sprite, ''), VALUES(wear_sprite))
        ");
        foreach ($newPets as $pp) {
            $npStmt->execute($pp);
        }
    } catch (Throwable $e) {
        // Ignore if pets table not ready
    }

    // 6. Seed Quests
    $questCount = (int)$pdo->query("SELECT COUNT(*) FROM quests")->fetchColumn();
    if ($questCount === 0) {
        $stoneId = (int)$pdo->query("SELECT id FROM items WHERE code = 'stone_enhance_basic' LIMIT 1")->fetchColumn();
        $quests = [
            ['q_first_battle', 'ก้าวแรกสู่สมรภูมิ', 'เข้าร่วมการต่อสู้ในโหมดใดก็ได้ 1 ครั้ง', 'battle_play', 1, 800, 30, 120, $stoneId ?: null, 3, 1, 1],
            ['q_win_3', 'ผู้พิชิตอารีน่า', 'เอาชนะการต่อสู้ (PvP หรือ PvE) 3 ครั้ง', 'battle_win', 3, 2000, 80, 350, $stoneId ?: null, 5, 1, 1],
            ['q_pve_boss', 'ปราบมอนสเตอร์ Sandbox', 'เอาชนะโหมดผจญภัย Sandbox PvE 2 ครั้ง', 'pve_clear', 2, 1500, 60, 250, $stoneId ?: null, 4, 1, 1],
            ['q_forge_master', 'ช่างตีเหล็กฝึกหัด', 'ทำการตีบวกอุปกรณ์ในโรงตีเหล็ก 2 ครั้ง', 'enhance', 2, 1000, 40, 180, $stoneId ?: null, 3, 1, 1],
            ['q_heavy_hitter', 'จอมทำลายล้าง', 'สร้างความเสียหายสะสมครบ 2,500 หน่วย', 'damage_dealt', 2500, 2500, 100, 400, $stoneId ?: null, 6, 1, 1],
        ];
        $stmt = $pdo->prepare("
            INSERT INTO quests (code, title, description, quest_type, target_count, reward_gold, reward_gems, reward_exp, reward_item_id, reward_item_qty, is_daily, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        foreach ($quests as $q) {
            $stmt->execute($q);
        }
    }
}

/* ============================================================================
 * HTTP / JSON / Auth Helper Functions
 * ============================================================================ */

if (!function_exists('jsonResponse')) {
    function jsonResponse(array $data, int $status = 200): never
    {
        if (!headers_sent()) {
            http_response_code($status);
            header('Content-Type: application/json; charset=utf-8');
            header('Cache-Control: no-store, no-cache, must-revalidate');
        }
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
}

function jsonError(string $message, int $status = 400, array $extra = []): never
{
    jsonResponse(array_merge(['ok' => false, 'error' => $message], $extra), $status);
}

function readJsonInput(): array
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        $cached = $_POST ?: [];
        return $cached;
    }
    $decoded = json_decode($raw, true);
    $cached = is_array($decoded) ? $decoded : ($_POST ?: []);
    return $cached;
}

function getRequestAction(): string
{
    $input = readJsonInput();
    return (string)($_GET['action'] ?? $_POST['action'] ?? ($input['action'] ?? ''));
}

function extractAuthToken(): ?string
{
    $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/Bearer\s+([a-f0-9]{32,128})/i', $authHeader, $m)) {
        return $m[1];
    }
    if (!empty($_SESSION['auth_token'])) {
        return (string)$_SESSION['auth_token'];
    }
    if (!empty($_COOKIE['pl_token'])) {
        return (string)$_COOKIE['pl_token'];
    }
    return null;
}

/**
 * Returns authenticated user row, or null.
 */
function getCurrentUser(PDO $pdo): ?array
{
    $token = extractAuthToken();
    if ($token !== null) {
        $stmt = $pdo->prepare("
            SELECT u.id, u.username, u.email, u.role, u.is_banned, u.ban_reason, u.created_at
            FROM user_sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ? AND s.expires_at > NOW()
            LIMIT 1
        ");
        $stmt->execute([$token]);
        $user = $stmt->fetch();
        if ($user) {
            return $user;
        }
    }

    if (!empty($_SESSION['user_id'])) {
        $stmt = $pdo->prepare("
            SELECT id, username, email, role, is_banned, ban_reason, created_at
            FROM users WHERE id = ? LIMIT 1
        ");
        $stmt->execute([(int)$_SESSION['user_id']]);
        $user = $stmt->fetch();
        if ($user) {
            return $user;
        }
    }

    return null;
}

function requireAuth(PDO $pdo): array
{
    $user = getCurrentUser($pdo);
    if (!$user) {
        jsonError('กรุณาเข้าสู่ระบบก่อนดำเนินการ', 401);
    }
    if ((int)$user['is_banned'] === 1) {
        $reason = $user['ban_reason'] ?: 'บัญชีถูกระงับการใช้งาน';
        jsonError('บัญชีของคุณถูกระงับ: ' . $reason, 403);
    }
    return $user;
}

function requireAdmin(PDO $pdo): array
{
    $user = requireAuth($pdo);
    if (($user['role'] ?? '') !== 'admin') {
        jsonError('สิทธิ์ไม่เพียงพอ (สำหรับผู้ดูแลระบบเท่านั้น)', 403);
    }
    return $user;
}

function getCharacterByUserId(PDO $pdo, int $userId): ?array
{
    $stmt = $pdo->prepare("SELECT * FROM characters WHERE user_id = ? LIMIT 1");
    $stmt->execute([$userId]);
    $char = $stmt->fetch();
    return $char ?: null;
}

function requireCharacter(PDO $pdo): array
{
    $user = requireAuth($pdo);
    $char = getCharacterByUserId($pdo, (int)$user['id']);
    if (!$char) {
        jsonError('ยังไม่มีตัวละคร กรุณาสร้างตัวละครก่อน', 404, ['needs_character' => true]);
    }
    return $char;
}

/**
 * Computes full derived combat stats for a character including:
 * base stats, 11-slot equipped items + enhance multiplier + refine stats + socket stones + active pet + guild bonus.
 *
 * @param array|int $char Character row array or character ID
 */
function computeCharacterFullStats(PDO $pdo, $char): array
{
    if (!is_array($char)) {
        $cid = (int)$char;
        $cStmt = $pdo->prepare('SELECT * FROM characters WHERE id = ? LIMIT 1');
        $cStmt->execute([$cid]);
        $char = $cStmt->fetch();
        if (!$char) {
            return [
                'total_hp' => 1200,
                'total_atk' => 120,
                'total_def' => 60,
                'total_agi' => 35,
                'total_luk' => 25,
                'crit_rate' => 5.0,
                'dodge_rate' => 2.0,
                'lifesteal_rate' => 0.0,
                'power_rating' => 0,
                'base_delay' => 825,
                'equipped_items' => [],
                'active_pet' => null,
                'pet_bonus' => ['hp' => 0, 'atk' => 0, 'def' => 0, 'agi' => 0, 'luk' => 0],
                'guild' => null,
            ];
        }
    }
    $charId = (int)$char['id'];

    $hp = (int)$char['hp'];
    $atk = (int)$char['atk'];
    $def = (int)$char['def'];
    $agi = (int)$char['agi'];
    $luk = (int)$char['luk'];
    $critRate = 5.0 + ($luk * 0.18);
    $dodgeRate = 2.0 + ($agi * 0.12);
    $lifestealRate = 0.0;

    // Fetch enhance multipliers
    $rateRows = $pdo->query("SELECT level, stat_multiplier FROM enhance_rates")->fetchAll();
    $multMap = [0 => 1.0];
    foreach ($rateRows as $r) {
        $multMap[(int)$r['level']] = (float)$r['stat_multiplier'];
    }

    // Fetch equipped items + socket stones
    try {
        $cols = $pdo->query("SHOW COLUMNS FROM items")->fetchAll(PDO::FETCH_COLUMN);
        if (is_array($cols)) {
            if (!in_array('wear_sprite', $cols, true)) {
                $pdo->exec("ALTER TABLE items ADD COLUMN wear_sprite MEDIUMTEXT NULL");
            }
            if (!in_array('weapon_config', $cols, true)) {
                $pdo->exec("ALTER TABLE items ADD COLUMN weapon_config TEXT NULL");
            }
            if (!in_array('max_buy_per_tx', $cols, true)) {
                $pdo->exec("ALTER TABLE items ADD COLUMN max_buy_per_tx INT NOT NULL DEFAULT 99");
            }
        }
    } catch (Throwable $e) {}
    $stmt = $pdo->prepare("
        SELECT ci.*, i.code, i.name, i.category, i.rarity,
               i.base_atk, i.base_def, i.base_agi, i.base_luk, i.base_hp,
               i.crit_rate, i.dodge_rate, i.lifesteal_rate, i.icon_color, i.pixel_sprite, i.wear_sprite, i.weapon_config
        FROM character_items ci
        JOIN items i ON i.id = ci.item_id
        WHERE ci.character_id = ? AND ci.is_equipped = 1
    ");
    $stmt->execute([$charId]);
    $equipped = $stmt->fetchAll();

    // Load socket stone definitions once
    $stoneIds = [];
    foreach ($equipped as $eq) {
        foreach (['socket_1', 'socket_2', 'socket_3'] as $sk) {
            if (!empty($eq[$sk])) {
                $stoneIds[] = (int)$eq[$sk];
            }
        }
    }
    $stoneMap = [];
    if (!empty($stoneIds)) {
        $stoneIds = array_values(array_unique($stoneIds));
        $placeholders = implode(',', array_fill(0, count($stoneIds), '?'));
        $sStmt = $pdo->prepare("SELECT * FROM items WHERE id IN ({$placeholders})");
        $sStmt->execute($stoneIds);
        foreach ($sStmt->fetchAll() as $st) {
            $stoneMap[(int)$st['id']] = $st;
        }
    }

    foreach ($equipped as $eq) {
        $enh = (int)$eq['enhance_level'];
        $mult = $multMap[$enh] ?? (1.0 + $enh * 0.12);

        $hp  += (int)round(((int)$eq['base_hp']) * $mult);
        $atk += (int)round(((int)$eq['base_atk']) * $mult) + (int)$eq['refine_atk'];
        $def += (int)round(((int)$eq['base_def']) * $mult) + (int)$eq['refine_def'];
        $agi += (int)round(((int)$eq['base_agi']) * $mult) + (int)$eq['refine_agi'];
        $luk += (int)round(((int)$eq['base_luk']) * $mult) + (int)$eq['refine_luk'];

        $critRate      += (float)$eq['crit_rate'];
        $dodgeRate     += (float)$eq['dodge_rate'];
        $lifestealRate += (float)$eq['lifesteal_rate'];

        foreach (['socket_1', 'socket_2', 'socket_3'] as $sk) {
            $sid = (int)($eq[$sk] ?? 0);
            if ($sid > 0 && isset($stoneMap[$sid])) {
                $st = $stoneMap[$sid];
                $hp  += (int)$st['base_hp'];
                $atk += (int)$st['base_atk'];
                $def += (int)$st['base_def'];
                $agi += (int)$st['base_agi'];
                $luk += (int)$st['base_luk'];
                $critRate      += (float)$st['crit_rate'];
                $dodgeRate     += (float)$st['dodge_rate'];
                $lifestealRate += (float)$st['lifesteal_rate'];
            }
        }
    }

    // Active Pet Bonus (level scaling + evolution x1.6 + stars + pet gear)
    $activePet = null;
    $petBonus = ['hp' => 0, 'atk' => 0, 'def' => 0, 'agi' => 0, 'luk' => 0];
    if (!empty($char['active_pet_id'])) {
        $pStmt = $pdo->prepare("
            SELECT cp.id AS char_pet_id, cp.nickname, cp.level AS pet_level, cp.exp AS pet_exp,
                   cp.evolution_stage, cp.stars, cp.equip_claw, cp.equip_armor, cp.equip_collar, cp.is_deployed,
                   p.*
            FROM character_pets cp
            JOIN pets p ON p.id = cp.pet_id
            WHERE cp.id = ? AND cp.character_id = ?
            LIMIT 1
        ");
        $pStmt->execute([(int)$char['active_pet_id'], $charId]);
        $activePet = $pStmt->fetch() ?: null;
        if ($activePet) {
            $pLevel = max(1, (int)$activePet['pet_level']);
            $pStage = max(1, min(2, (int)($activePet['evolution_stage'] ?? 1)));
            $pStars = max(1, min(5, (int)($activePet['stars'] ?? 1)));
            $pMult = (1.0 + (($pLevel - 1) * 0.10)) * ($pStage === 2 ? 1.6 : 1.0) * (1.0 + (($pStars - 1) * 0.15));
            $petBonus['hp']  = (int)round((int)$activePet['bonus_hp'] * $pMult);
            $petBonus['atk'] = (int)round((int)$activePet['bonus_atk'] * $pMult);
            $petBonus['def'] = (int)round((int)$activePet['bonus_def'] * $pMult);
            $petBonus['agi'] = (int)round((int)$activePet['bonus_agi'] * $pMult);
            $petBonus['luk'] = (int)round((int)$activePet['bonus_luk'] * $pMult);

            $gearIds = [];
            foreach (['equip_claw', 'equip_armor', 'equip_collar'] as $gk) {
                if (!empty($activePet[$gk])) {
                    $gearIds[] = (int)$activePet[$gk];
                }
            }
            if (!empty($gearIds)) {
                $placeholders = implode(',', array_fill(0, count($gearIds), '?'));
                $gStmt = $pdo->prepare("SELECT id, base_hp, base_atk, base_def, base_agi, base_luk FROM items WHERE id IN ({$placeholders})");
                $gStmt->execute($gearIds);
                foreach ($gStmt->fetchAll() as $g) {
                    $petBonus['hp']  += (int)$g['base_hp'];
                    $petBonus['atk'] += (int)$g['base_atk'];
                    $petBonus['def'] += (int)$g['base_def'];
                    $petBonus['agi'] += (int)$g['base_agi'];
                    $petBonus['luk'] += (int)$g['base_luk'];
                }
            }

            $hp  += $petBonus['hp'];
            $atk += $petBonus['atk'];
            $def += $petBonus['def'];
            $agi += $petBonus['agi'];
            $luk += $petBonus['luk'];
        }
    }

    // Guild passive bonus (+2% per guild level)
    $guildInfo = null;
    if (!empty($char['guild_id'])) {
        $gStmt = $pdo->prepare("SELECT id, name, tag, level FROM guilds WHERE id = ? LIMIT 1");
        $gStmt->execute([(int)$char['guild_id']]);
        $guildInfo = $gStmt->fetch() ?: null;
        if ($guildInfo) {
            $gBonus = 1.0 + ((int)$guildInfo['level'] * 0.02);
            $hp  = (int)round($hp * $gBonus);
            $atk = (int)round($atk * $gBonus);
            $def = (int)round($def * $gBonus);
        }
    }

    $rawLuk = $luk;
    $luk = min(1000, max(0, $luk));

    // Power rating formula
    $powerRating = (int)round(
        ($hp * 0.45) + ($atk * 3.5) + ($def * 2.8) + ($agi * 2.4) + ($luk * 2.2) +
        ($critRate * 15) + ($dodgeRate * 12) + ($lifestealRate * 18)
    );

    if ((int)$char['power_rating'] !== $powerRating) {
        $upd = $pdo->prepare("UPDATE characters SET power_rating = ? WHERE id = ?");
        $upd->execute([$powerRating, $charId]);
    }

    return [
        'total_hp'       => $hp,
        'total_atk'      => $atk,
        'total_def'      => $def,
        'total_agi'      => $agi,
        'total_luk'      => $luk,
        'raw_luk'        => $rawLuk,
        'crit_rate'      => round(min(75.0, $critRate), 2),
        'dodge_rate'     => round(min(50.0, $dodgeRate), 2),
        'lifesteal_rate' => round(min(40.0, $lifestealRate), 2),
        'power_rating'   => $powerRating,
        'base_delay'     => max(250, 1000 - ($agi * 5)),
        'equipped_items' => $equipped,
        'active_pet'     => $activePet,
        'pet_bonus'      => $petBonus,
        'guild'          => $guildInfo,
    ];
}

/**
 * Grants starter gear + stones to a newly created character inside an existing transaction.
 */
function grantStarterEquipment(PDO $pdo, int $charId, string $classType): void
{
    $starterMap = [
        'gunner'  => 'wpn_brass_cannon',
        'warrior' => 'wpn_iron_mortar',
        'mage'    => 'wpn_brass_cannon',
        'ranger'  => 'wpn_brass_cannon',
    ];
    $weaponCode = $starterMap[$classType] ?? 'wpn_brass_cannon';

    $codes = [
        $weaponCode           => ['equip' => 1, 'slot' => 'weapon', 'qty' => 1],
        'hat_leather_cap'     => ['equip' => 1, 'slot' => 'hat',    'qty' => 1],
        'cloth_novice_robe'   => ['equip' => 1, 'slot' => 'cloth',  'qty' => 1],
        'stone_enhance_basic' => ['equip' => 0, 'slot' => null,     'qty' => 10],
        'cons_hp_potion'      => ['equip' => 0, 'slot' => null,     'qty' => 5],
    ];

    $findStmt = $pdo->prepare("SELECT id FROM items WHERE code = ? LIMIT 1");
    $insStmt = $pdo->prepare("
        INSERT INTO character_items (character_id, item_id, quantity, is_equipped, equip_slot, enhance_level)
        VALUES (?, ?, ?, ?, ?, 0)
    ");

    foreach ($codes as $code => $cfg) {
        $findStmt->execute([$code]);
        $itemId = (int)$findStmt->fetchColumn();
        if ($itemId > 0) {
            $insStmt->execute([$charId, $itemId, $cfg['qty'], $cfg['equip'], $cfg['slot']]);
        }
    }
}

/**
 * Helper to compute EXP needed for next level.
 */
function expRequiredForLevel(int $level): int
{
    return (int)(100 * pow(max(1, $level), 1.55));
}

/**
 * Computes total EXP needed to reach $targetLevel cleanly (starting at 0 EXP in $targetLevel).
 */
function expCumulativeToReachLevel(int $fromLevel, int $fromExp, int $targetLevel): int
{
    $lvl = max(1, $fromLevel);
    $exp = max(0, $fromExp);
    $target = max($lvl, $targetLevel);
    if ($target <= $lvl) {
        return 0;
    }
    $totalNeeded = 0;
    for ($l = $lvl; $l < $target; $l++) {
        $need = expRequiredForLevel($l);
        $totalNeeded += ($l === $lvl) ? max(0, $need - $exp) : $need;
    }
    return $totalNeeded;
}

/**
 * Applies EXP gain (or promotes overflow EXP when $expGain === 0), performing full multi-level rollovers
 * and awarding +80 HP, +5 ATK/DEF/AGI/LUK, and +5 stat_points per level gained.
 */
function applyCharacterExpGain(PDO $pdo, array $char, int $expGain, int $extraCoins = 0, ?bool $isWin = null): array
{
    $charId = (int)($char['id'] ?? 0);
    $level = max(1, (int)($char['level'] ?? 1));
    $exp = max(0, (int)($char['exp'] ?? 0)) + max(0, $expGain);

    $levelsGained = 0;
    while ($level < 999) {
        $need = expRequiredForLevel($level);
        if ($exp < $need) {
            break;
        }
        $exp -= $need;
        $level++;
        $levelsGained++;
    }
    if ($level >= 999) {
        $level = 999;
        $exp = 0;
    }

    $addHp = $levelsGained * 80;
    $addStat = $levelsGained * 5;
    $addStatPts = $levelsGained * 5;
    $addWins = ($isWin === true) ? 1 : 0;
    $addLosses = ($isWin === false) ? 1 : 0;

    if ($charId > 0 && ($expGain > 0 || $levelsGained > 0 || $extraCoins !== 0 || $isWin !== null)) {
        $pdo->prepare("
            UPDATE `characters`
            SET `exp` = ?, `level` = ?, `gold` = GREATEST(0, `gold` + ?),
                `hp` = `hp` + ?, `atk` = `atk` + ?, `def` = `def` + ?, `agi` = `agi` + ?, `luk` = `luk` + ?,
                `stat_points` = `stat_points` + ?,
                `wins` = `wins` + ?, `losses` = `losses` + ?
            WHERE `id` = ?
        ")->execute([
            $exp, $level, $extraCoins,
            $addHp, $addStat, $addStat, $addStat, $addStat,
            $addStatPts,
            $addWins, $addLosses,
            $charId,
        ]);
    }

    return [
        'level' => $level,
        'exp' => $exp,
        'exp_next' => expRequiredForLevel($level),
        'levels_gained' => $levelsGained,
        'leveled_up' => $levelsGained > 0,
        'hp_gain' => $addHp,
        'stat_gain' => $addStat,
    ];
}
