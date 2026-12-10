<?php
/**
 * Pixel Legends Online - Phase 4: Admin Authentication & Shared Bootstrap API
 * Separate Admin Session (PLO_ADMIN_SID), Role Verification, Audit Logging & Schema Guard.
 */

declare(strict_types=1);

if (!defined('PLO_ADMIN_LOADED')) {
    define('PLO_ADMIN_LOADED', true);
}

/**
 * Start or resume isolated Admin session.
 */
function adminStartSession(): void
{
    if (session_status() === PHP_SESSION_NONE) {
        $isSecure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443);

        session_name('PLO_ADMIN_SID');
        session_set_cookie_params([
            'lifetime' => 86400,
            'path' => '/',
            'domain' => '',
            'secure' => $isSecure,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
    }

    if (empty($_SESSION['admin_csrf_token'])) {
        $_SESSION['admin_csrf_token'] = bin2hex(random_bytes(32));
    }
}

/**
 * Send JSON HTTP response and exit.
 *
 * @param array<string, mixed> $payload
 */
function adminJsonResponse(array $payload, int $statusCode = 200): void
{
    if (!headers_sent()) {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        header('X-Content-Type-Options: nosniff');
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Read request body from JSON or POST form data.
 *
 * @return array<string, mixed>
 */
function adminReadInput(): array
{
    $raw = file_get_contents('php://input');
    if (is_string($raw) && trim($raw) !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            return $decoded;
        }
    }
    return is_array($_POST) ? $_POST : [];
}

/**
 * Get PDO connection, reusing existing Phase 1-3 DB config if present.
 */
function adminGetPdo(): PDO
{
    static $cachedPdo = null;
    if ($cachedPdo instanceof PDO) {
        return $cachedPdo;
    }

    $rootDir = dirname(__DIR__, 2);
    $candidateConfigs = [
        $rootDir . '/config/database.php',
        $rootDir . '/config/db.php',
        $rootDir . '/includes/db.php',
        $rootDir . '/api/db.php',
        $rootDir . '/api/config.php',
        $rootDir . '/db.php',
    ];

    foreach ($candidateConfigs as $cfgFile) {
        if (is_file($cfgFile) && is_readable($cfgFile)) {
            require_once $cfgFile;
            if (isset($GLOBALS['pdo']) && $GLOBALS['pdo'] instanceof PDO) {
                $cachedPdo = $GLOBALS['pdo'];
                break;
            }
            if (isset($GLOBALS['db']) && $GLOBALS['db'] instanceof PDO) {
                $cachedPdo = $GLOBALS['db'];
                break;
            }
            if (function_exists('getPDO')) {
                $maybe = getPDO();
                if ($maybe instanceof PDO) {
                    $cachedPdo = $maybe;
                    break;
                }
            }
            if (function_exists('getDB')) {
                $maybe = getDB();
                if ($maybe instanceof PDO) {
                    $cachedPdo = $maybe;
                    break;
                }
            }
        }
    }

    if (!$cachedPdo instanceof PDO) {
        $driver = getenv('DB_DRIVER') ?: (defined('DB_DRIVER') ? (string) constant('DB_DRIVER') : 'mysql');
        $dsn = getenv('DB_DSN') ?: (defined('DB_DSN') ? (string) constant('DB_DSN') : '');
        $host = getenv('DB_HOST') ?: (defined('DB_HOST') ? (string) constant('DB_HOST') : '127.0.0.1');
        $port = getenv('DB_PORT') ?: (defined('DB_PORT') ? (string) constant('DB_PORT') : '3306');
        $dbname = getenv('DB_NAME') ?: (defined('DB_NAME') ? (string) constant('DB_NAME') : 'pixel_legends_online');
        $user = getenv('DB_USER') ?: (defined('DB_USER') ? (string) constant('DB_USER') : 'root');
        $pass = getenv('DB_PASS') !== false ? (string) getenv('DB_PASS') : (defined('DB_PASS') ? (string) constant('DB_PASS') : '');
        $charset = getenv('DB_CHARSET') ?: (defined('DB_CHARSET') ? (string) constant('DB_CHARSET') : 'utf8mb4');

        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];

        if ($dsn !== '') {
            $cachedPdo = new PDO($dsn, $user, $pass, $options);
        } elseif ($driver === 'sqlite') {
            $sqlitePath = getenv('DB_SQLITE_PATH') ?: ($rootDir . '/storage/pixel_legends.sqlite');
            $sqliteDir = dirname($sqlitePath);
            if (!is_dir($sqliteDir)) {
                @mkdir($sqliteDir, 0755, true);
            }
            $cachedPdo = new PDO('sqlite:' . $sqlitePath, null, null, $options);
            $cachedPdo->exec('PRAGMA foreign_keys = ON');
        } else {
            $mysqlDsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=%s', $host, $port, $dbname, $charset);
            $cachedPdo = new PDO($mysqlDsn, $user, $pass, $options);
        }
    }

    $cachedPdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $cachedPdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    adminEnsureSchema($cachedPdo);

    return $cachedPdo;
}

/**
 * Check whether a table exists in the current database.
 */
function adminTableExists(PDO $pdo, string $table): bool
{
    static $cache = [];
    if (array_key_exists($table, $cache)) {
        return $cache[$table];
    }

    $driver = (string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    if ($driver === 'sqlite') {
        $stmt = $pdo->prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?");
        $stmt->execute([$table]);
        $cache[$table] = (bool) $stmt->fetchColumn();
    } else {
        $stmt = $pdo->prepare('SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ? LIMIT 1');
        $stmt->execute([$table]);
        $cache[$table] = (bool) $stmt->fetchColumn();
    }

    return $cache[$table];
}

/**
 * Return list of column names for a given table (cached).
 *
 * @return array<int, string>
 */
function adminGetColumns(PDO $pdo, string $table): array
{
    static $colCache = [];
    if (isset($colCache[$table])) {
        return $colCache[$table];
    }

    if (!adminTableExists($pdo, $table)) {
        $colCache[$table] = [];
        return [];
    }

    $driver = (string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    $cols = [];
    if ($driver === 'sqlite') {
        $stmt = $pdo->query('PRAGMA table_info(' . str_replace('`', '', $table) . ')');
        foreach ($stmt->fetchAll() as $row) {
            if (isset($row['name'])) {
                $cols[] = (string) $row['name'];
            }
        }
    } else {
        $stmt = $pdo->query('SHOW COLUMNS FROM `' . str_replace('`', '', $table) . '`');
        foreach ($stmt->fetchAll() as $row) {
            if (isset($row['Field'])) {
                $cols[] = (string) $row['Field'];
            }
        }
    }

    $colCache[$table] = $cols;
    return $cols;
}

/**
 * Pick the first existing column name from candidates.
 *
 * @param array<int, string> $columns
 * @param array<int, string> $candidates
 */
function adminPickColumn(array $columns, array $candidates, ?string $default = null): ?string
{
    foreach ($candidates as $candidate) {
        if (in_array($candidate, $columns, true)) {
            return $candidate;
        }
    }
    return $default;
}

/**
 * Ensure all required Phase 4 tables and default seed records exist safely.
 */
function adminEnsureSchema(PDO $pdo): void
{
    static $initialized = false;
    if ($initialized) {
        return;
    }
    $initialized = true;

    $driver = (string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    $autoInc = $driver === 'sqlite' ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'INT AUTO_INCREMENT PRIMARY KEY';
    $engineSuffix = $driver === 'sqlite' ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    $tinyInt = $driver === 'sqlite' ? 'INTEGER' : 'TINYINT(1)';
    $longText = $driver === 'sqlite' ? 'TEXT' : 'LONGTEXT';

    $pdo->exec("CREATE TABLE IF NOT EXISTS admins (
        id {$autoInc},
        username VARCHAR(64) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        display_name VARCHAR(100) NOT NULL DEFAULT 'Administrator',
        role VARCHAR(32) NOT NULL DEFAULT 'admin',
        is_active {$tinyInt} NOT NULL DEFAULT 1,
        last_login_at DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ){$engineSuffix}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS admin_logs (
        id {$autoInc},
        admin_id INT NULL,
        admin_username VARCHAR(64) NOT NULL,
        action VARCHAR(80) NOT NULL,
        target_type VARCHAR(64) NULL,
        target_id VARCHAR(64) NULL,
        details {$longText} NULL,
        ip_address VARCHAR(45) NULL,
        user_agent VARCHAR(255) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ){$engineSuffix}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS users (
        id {$autoInc},
        username VARCHAR(64) NOT NULL UNIQUE,
        email VARCHAR(150) NULL,
        password_hash VARCHAR(255) NOT NULL DEFAULT '',
        is_banned {$tinyInt} NOT NULL DEFAULT 0,
        ban_reason VARCHAR(255) NULL,
        banned_at DATETIME NULL,
        last_login_at DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ){$engineSuffix}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS characters (
        id {$autoInc},
        user_id INT NOT NULL,
        name VARCHAR(64) NOT NULL,
        class VARCHAR(32) NOT NULL DEFAULT 'warrior',
        level INT NOT NULL DEFAULT 1,
        exp INT NOT NULL DEFAULT 0,
        hp INT NOT NULL DEFAULT 100,
        max_hp INT NOT NULL DEFAULT 100,
        atk INT NOT NULL DEFAULT 15,
        def INT NOT NULL DEFAULT 10,
        agi INT NOT NULL DEFAULT 10,
        luk INT NOT NULL DEFAULT 5,
        coins INT NOT NULL DEFAULT 500,
        gems INT NOT NULL DEFAULT 10,
        inventory_json {$longText} NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NULL
    ){$engineSuffix}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS items (
        id {$autoInc},
        name VARCHAR(120) NOT NULL,
        type VARCHAR(32) NOT NULL DEFAULT 'weapon',
        rarity VARCHAR(32) NOT NULL DEFAULT 'common',
        description TEXT NULL,
        atk_bonus INT NOT NULL DEFAULT 0,
        def_bonus INT NOT NULL DEFAULT 0,
        hp_bonus INT NOT NULL DEFAULT 0,
        agi_bonus INT NOT NULL DEFAULT 0,
        luk_bonus INT NOT NULL DEFAULT 0,
        crit_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        price_coins INT NOT NULL DEFAULT 100,
        price_gems INT NOT NULL DEFAULT 0,
        max_stack INT NOT NULL DEFAULT 1,
        is_tradeable {$tinyInt} NOT NULL DEFAULT 1,
        is_shop_visible {$tinyInt} NOT NULL DEFAULT 1,
        sprite_data {$longText} NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NULL
    ){$engineSuffix}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS admin_items (
        id {$autoInc},
        item_id INT NULL,
        name VARCHAR(120) NOT NULL,
        type VARCHAR(32) NOT NULL DEFAULT 'weapon',
        rarity VARCHAR(32) NOT NULL DEFAULT 'common',
        description TEXT NULL,
        atk_bonus INT NOT NULL DEFAULT 0,
        def_bonus INT NOT NULL DEFAULT 0,
        hp_bonus INT NOT NULL DEFAULT 0,
        agi_bonus INT NOT NULL DEFAULT 0,
        luk_bonus INT NOT NULL DEFAULT 0,
        crit_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        price_coins INT NOT NULL DEFAULT 100,
        price_gems INT NOT NULL DEFAULT 0,
        max_stack INT NOT NULL DEFAULT 1,
        is_tradeable {$tinyInt} NOT NULL DEFAULT 1,
        is_shop_visible {$tinyInt} NOT NULL DEFAULT 1,
        sprite_data {$longText} NULL,
        created_by INT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NULL
    ){$engineSuffix}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS player_inventory (
        id {$autoInc},
        character_id INT NOT NULL,
        item_id INT NOT NULL,
        quantity INT NOT NULL DEFAULT 1,
        enhance_level INT NOT NULL DEFAULT 0,
        is_equipped {$tinyInt} NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ){$engineSuffix}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS enhancement_rates (
        level INT NOT NULL PRIMARY KEY,
        success_rate DECIMAL(5,2) NOT NULL DEFAULT 100.00,
        downgrade_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        break_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        cost_coins INT NOT NULL DEFAULT 100,
        updated_at DATETIME NULL
    ){$engineSuffix}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS server_config (
        config_key VARCHAR(80) NOT NULL PRIMARY KEY,
        config_value TEXT NULL,
        description VARCHAR(255) NULL,
        updated_at DATETIME NULL
    ){$engineSuffix}");

    $pdo->exec("CREATE TABLE IF NOT EXISTS duel_rooms (
        id {$autoInc},
        room_code VARCHAR(32) NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'waiting',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ){$engineSuffix}");

    // Seed default admin account (admin / admin123) if admins table is empty
    $adminCount = (int) $pdo->query('SELECT COUNT(*) FROM admins')->fetchColumn();
    if ($adminCount === 0) {
        $stmt = $pdo->prepare(
            'INSERT INTO admins (username, password_hash, display_name, role, is_active) VALUES (?, ?, ?, ?, 1)'
        );
        $stmt->execute([
            'admin',
            password_hash('admin123', PASSWORD_DEFAULT),
            'Super Admin',
            'super_admin',
        ]);
    }

    // Seed default enhancement rates (+0 to +14) if empty
    $rateCount = (int) $pdo->query('SELECT COUNT(*) FROM enhancement_rates')->fetchColumn();
    if ($rateCount === 0) {
        $defaultRates = [
            [0, 100.00, 0.00, 0.00, 50],
            [1, 95.00, 0.00, 0.00, 100],
            [2, 90.00, 0.00, 0.00, 150],
            [3, 85.00, 0.00, 0.00, 220],
            [4, 75.00, 5.00, 0.00, 320],
            [5, 65.00, 10.00, 0.00, 450],
            [6, 55.00, 15.00, 0.00, 620],
            [7, 45.00, 20.00, 2.00, 850],
            [8, 38.00, 22.00, 5.00, 1200],
            [9, 30.00, 25.00, 8.00, 1600],
            [10, 22.00, 28.00, 12.00, 2200],
            [11, 16.00, 30.00, 16.00, 3000],
            [12, 12.00, 32.00, 20.00, 4200],
            [13, 8.00, 34.00, 24.00, 5800],
            [14, 5.00, 35.00, 30.00, 8000],
        ];
        $stmt = $pdo->prepare(
            'INSERT INTO enhancement_rates (level, success_rate, downgrade_rate, break_rate, cost_coins, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)'
        );
        foreach ($defaultRates as $r) {
            $stmt->execute($r);
        }
    }

    // Seed default server_config values if missing
    $defaults = [
        'server_name' => ['Pixel Legends Online', 'ชื่อเซิร์ฟเวอร์ที่แสดงในหน้าเกม'],
        'maintenance_mode' => ['0', 'โหมดปิดปรับปรุงเซิร์ฟเวอร์ (0 = เปิดปกติ, 1 = ปิดปรับปรุง)'],
        'exp_rate' => ['1.0', 'ตัวคูณค่าประสบการณ์ (EXP Multiplier)'],
        'gold_rate' => ['1.0', 'ตัวคูณเหรียญทองดรอป (Gold Multiplier)'],
        'motd' => ['ยินดีต้อนรับสู่ Pixel Legends Online! ขอให้สนุกกับการผจญภัย', 'ประกาศข้อความประจำวันหน้าเกม (MOTD)'],
        'gemini_api_key' => ['', 'Google Gemini API Key สำหรับระบบ AI NPC / สร้างเควส'],
    ];

    $checkStmt = $pdo->prepare('SELECT COUNT(*) FROM server_config WHERE config_key = ?');
    $insertStmt = $pdo->prepare(
        'INSERT INTO server_config (config_key, config_value, description, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)'
    );
    foreach ($defaults as $key => [$val, $desc]) {
        $checkStmt->execute([$key]);
        if ((int) $checkStmt->fetchColumn() === 0) {
            $insertStmt->execute([$key, $val, $desc]);
        }
    }
}

/**
 * Record an audit log entry in admin_logs.
 *
 * @param mixed $details
 */
function adminLogAction(
    PDO $pdo,
    ?int $adminId,
    string $adminUsername,
    string $action,
    ?string $targetType = null,
    ?string $targetId = null,
    $details = null
): void {
    try {
        $encoded = null;
        if ($details !== null) {
            $encoded = is_string($details)
                ? $details
                : json_encode($details, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }
        $ip = $_SERVER['REMOTE_ADDR'] ?? null;
        $ua = isset($_SERVER['HTTP_USER_AGENT']) ? substr((string) $_SERVER['HTTP_USER_AGENT'], 0, 250) : null;

        $stmt = $pdo->prepare(
            'INSERT INTO admin_logs (admin_id, admin_username, action, target_type, target_id, details, ip_address, user_agent, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)'
        );
        $stmt->execute([$adminId, $adminUsername, $action, $targetType, $targetId, $encoded, $ip, $ua]);
    } catch (Throwable $e) {
        // Keep primary admin workflow resilient even if log insertion encounters schema mismatch
        error_log('Admin audit log error: ' . $e->getMessage());
    }
}

/**
 * Verify admin session, role permissions, and optional CSRF token.
 *
 * @param array<int, string> $allowedRoles
 * @return array<string, mixed>
 */
function adminRequireAuth(
    array $allowedRoles = ['super_admin', 'admin', 'gm', 'moderator'],
    bool $verifyCsrf = false
): array {
    adminStartSession();

    if (empty($_SESSION['admin_id'])) {
        adminJsonResponse([
            'success' => false,
            'error' => 'กรุณาเข้าสู่ระบบแอดมินก่อนดำเนินการ',
            'code' => 'UNAUTHORIZED',
        ], 401);
    }

    $pdo = adminGetPdo();
    $stmt = $pdo->prepare(
        'SELECT id, username, display_name, role, is_active FROM admins WHERE id = ? LIMIT 1'
    );
    $stmt->execute([(int) $_SESSION['admin_id']]);
    $admin = $stmt->fetch();

    if (!$admin || (int) $admin['is_active'] !== 1) {
        $_SESSION = [];
        session_destroy();
        adminJsonResponse([
            'success' => false,
            'error' => 'บัญชีแอดมินถูกระงับหรือไม่มีอยู่ในระบบ',
            'code' => 'UNAUTHORIZED',
        ], 401);
    }

    $role = (string) $admin['role'];
    if (!in_array($role, $allowedRoles, true)) {
        adminJsonResponse([
            'success' => false,
            'error' => 'สิทธิ์ของคุณ (' . $role . ') ไม่เพียงพอสำหรับคำสั่งนี้',
            'code' => 'FORBIDDEN',
        ], 403);
    }

    if ($verifyCsrf) {
        $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        $sessionToken = (string) ($_SESSION['admin_csrf_token'] ?? '');
        if ($headerToken === '' || $sessionToken === '' || !hash_equals($sessionToken, $headerToken)) {
            adminJsonResponse([
                'success' => false,
                'error' => 'CSRF Token ไม่ถูกต้อง กรุณารีเฟรชหน้าเว็บ',
                'code' => 'INVALID_CSRF',
            ], 403);
        }
    }

    return [
        'id' => (int) $admin['id'],
        'username' => (string) $admin['username'],
        'display_name' => (string) $admin['display_name'],
        'role' => $role,
        'csrf_token' => (string) $_SESSION['admin_csrf_token'],
    ];
}

// Direct HTTP request handling when auth.php is invoked as an API endpoint
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    adminStartSession();
    $action = (string) ($_GET['action'] ?? $_POST['action'] ?? 'check');
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

    try {
        $pdo = adminGetPdo();
    } catch (Throwable $e) {
        adminJsonResponse([
            'success' => false,
            'error' => 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้: ' . $e->getMessage(),
        ], 500);
    }

    if ($action === 'login' && $method === 'POST') {
        $input = adminReadInput();
        $username = trim((string) ($input['username'] ?? ''));
        $password = (string) ($input['password'] ?? '');

        if ($username === '' || $password === '') {
            adminJsonResponse([
                'success' => false,
                'error' => 'กรุณากรอกชื่อผู้ใช้และรหัสผ่านแอดมิน',
            ], 400);
        }

        $stmt = $pdo->prepare(
            'SELECT id, username, password_hash, display_name, role, is_active FROM admins WHERE username = ? LIMIT 1'
        );
        $stmt->execute([$username]);
        $admin = $stmt->fetch();

        if (!$admin || !password_verify($password, (string) $admin['password_hash'])) {
            adminLogAction($pdo, null, $username, 'login_failed', 'admin', null, ['reason' => 'invalid_credentials']);
            adminJsonResponse([
                'success' => false,
                'error' => 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง',
            ], 401);
        }

        if ((int) $admin['is_active'] !== 1) {
            adminLogAction($pdo, (int) $admin['id'], (string) $admin['username'], 'login_blocked', 'admin', (string) $admin['id'], ['reason' => 'inactive']);
            adminJsonResponse([
                'success' => false,
                'error' => 'บัญชีแอดมินนี้ถูกปิดใช้งาน',
            ], 403);
        }

        $allowedRoles = ['super_admin', 'admin', 'gm', 'moderator'];
        if (!in_array((string) $admin['role'], $allowedRoles, true)) {
            adminJsonResponse([
                'success' => false,
                'error' => 'บัญชีนี้ไม่มีสิทธิ์เข้าถึงระบบหลังบ้าน',
            ], 403);
        }

        session_regenerate_id(true);
        $_SESSION['admin_id'] = (int) $admin['id'];
        $_SESSION['admin_username'] = (string) $admin['username'];
        $_SESSION['admin_role'] = (string) $admin['role'];
        $_SESSION['admin_csrf_token'] = bin2hex(random_bytes(32));

        $pdo->prepare('UPDATE admins SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?')
            ->execute([(int) $admin['id']]);

        adminLogAction($pdo, (int) $admin['id'], (string) $admin['username'], 'login', 'admin', (string) $admin['id'], [
            'role' => $admin['role'],
        ]);

        adminJsonResponse([
            'success' => true,
            'message' => 'เข้าสู่ระบบแอดมินสำเร็จ',
            'admin' => [
                'id' => (int) $admin['id'],
                'username' => (string) $admin['username'],
                'display_name' => (string) $admin['display_name'],
                'role' => (string) $admin['role'],
                'csrf_token' => $_SESSION['admin_csrf_token'],
            ],
        ]);
    }

    if ($action === 'logout' && $method === 'POST') {
        $adminId = isset($_SESSION['admin_id']) ? (int) $_SESSION['admin_id'] : null;
        $adminUsername = (string) ($_SESSION['admin_username'] ?? 'unknown');

        if ($adminId !== null) {
            adminLogAction($pdo, $adminId, $adminUsername, 'logout', 'admin', (string) $adminId);
        }

        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(
                session_name(),
                '',
                time() - 42000,
                $params['path'],
                $params['domain'],
                (bool) $params['secure'],
                (bool) $params['httponly']
            );
        }
        session_destroy();

        adminJsonResponse([
            'success' => true,
            'message' => 'ออกจากระบบแอดมินเรียบร้อยแล้ว',
        ]);
    }

    if ($action === 'check' || $action === 'session') {
        if (empty($_SESSION['admin_id'])) {
            adminJsonResponse([
                'success' => true,
                'authenticated' => false,
                'admin' => null,
            ]);
        }

        $stmt = $pdo->prepare(
            'SELECT id, username, display_name, role, is_active FROM admins WHERE id = ? LIMIT 1'
        );
        $stmt->execute([(int) $_SESSION['admin_id']]);
        $admin = $stmt->fetch();

        if (!$admin || (int) $admin['is_active'] !== 1) {
            $_SESSION = [];
            adminJsonResponse([
                'success' => true,
                'authenticated' => false,
                'admin' => null,
            ]);
        }

        adminJsonResponse([
            'success' => true,
            'authenticated' => true,
            'admin' => [
                'id' => (int) $admin['id'],
                'username' => (string) $admin['username'],
                'display_name' => (string) $admin['display_name'],
                'role' => (string) $admin['role'],
                'csrf_token' => (string) $_SESSION['admin_csrf_token'],
            ],
        ]);
    }

    adminJsonResponse([
        'success' => false,
        'error' => 'ไม่พบคำสั่งที่ต้องการ (Invalid auth action)',
    ], 400);
}
