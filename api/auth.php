<?php
/**
 * Pixel Legends Online - Authentication REST API
 * Endpoints:
 *   GET/POST ?action=me
 *   POST     ?action=register
 *   POST     ?action=login
 *   POST     ?action=logout
 */

declare(strict_types=1);

require_once __DIR__ . '/_helpers.php';

$pdo = getDB();
$action = getRequestAction();

if ($action === '') {
    $action = $_SERVER['REQUEST_METHOD'] === 'GET' ? 'me' : 'login';
}

switch ($action) {
    case 'me':
        handleMe($pdo);
        break;
    case 'register':
        handleRegister($pdo);
        break;
    case 'login':
        handleLogin($pdo);
        break;
    case 'logout':
        handleLogout($pdo);
        break;
    case 'create_character':
        handleCreateCharacterFromAuth($pdo);
        break;
    case 'guest_login':
        handleGuestLogin($pdo);
        break;
    default:
        jsonError('Unknown auth action', 404);
}

function getServerSummary(PDO $pdo): array
{
    $rows = $pdo->query("SELECT setting_key, setting_value FROM server_settings")->fetchAll();
    $map = [];
    foreach ($rows as $r) {
        $map[$r['setting_key']] = $r['setting_value'];
    }
    return [
        'server_name'      => $map['server_name'] ?? 'Pixel Legends Online - S1',
        'maintenance_mode' => (int)($map['maintenance_mode'] ?? 0) === 1,
        'exp_rate'         => (float)($map['exp_rate'] ?? 1.0),
        'gold_rate'        => (float)($map['gold_rate'] ?? 1.0),
    ];
}

function createAuthSession(PDO $pdo, int $userId): string
{
    $token = bin2hex(random_bytes(32));
    $expiresAt = date('Y-m-d H:i:s', time() + 86400 * 7);

    // Clean expired sessions for this user
    $pdo->prepare("DELETE FROM user_sessions WHERE user_id = ? AND expires_at <= NOW()")->execute([$userId]);
    $pdo->prepare("INSERT INTO user_sessions (user_id, token, expires_at) VALUES (?, ?, ?)")
        ->execute([$userId, $token, $expiresAt]);

    $_SESSION['user_id'] = $userId;
    $_SESSION['auth_token'] = $token;

    setcookie('pl_token', $token, [
        'expires'  => time() + 86400 * 7,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);

    return $token;
}

function handleMe(PDO $pdo): void
{
    $server = getServerSummary($pdo);
    $user = getCurrentUser($pdo);
    if (!$user) {
        jsonResponse([
            'ok'            => true,
            'authenticated' => false,
            'user'          => null,
            'character'     => null,
            'server'        => $server,
        ]);
    }

    if ((int)$user['is_banned'] === 1) {
        jsonError('บัญชีของคุณถูกระงับ: ' . ($user['ban_reason'] ?: 'ติดต่อผู้ดูแลระบบ'), 403);
    }

    $char = getCharacterByUserId($pdo, (int)$user['id']);
    $stats = $char ? computeCharacterFullStats($pdo, $char) : null;

    jsonResponse([
        'ok'              => true,
        'authenticated'   => true,
        'user'            => [
            'id'       => (int)$user['id'],
            'username' => $user['username'],
            'email'    => $user['email'],
            'role'     => $user['role'],
        ],
        'needs_character' => $char === null,
        'character'       => $char ? array_merge($char, [
            'exp_next' => expRequiredForLevel((int)$char['level']),
            'stats'    => $stats,
        ]) : null,
        'server'          => $server,
    ]);
}

function handleRegister(PDO $pdo): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonError('Method not allowed', 405);
    }

    $input = readJsonInput();
    $username = trim((string)($input['username'] ?? ''));
    $password = (string)($input['password'] ?? '');
    $confirm  = (string)($input['confirm_password'] ?? $password);
    $email    = trim((string)($input['email'] ?? ''));

    if (!preg_match('/^[a-zA-Z0-9_]{3,24}$/', $username)) {
        jsonError('ชื่อผู้ใช้ต้องเป็นภาษาอังกฤษ ตัวเลข หรือ _ ความยาว 3-24 ตัวอักษร');
    }
    if (strlen($password) < 6 || strlen($password) > 72) {
        jsonError('รหัสผ่านต้องมีความยาว 6-72 ตัวอักษร');
    }
    if ($password !== $confirm) {
        jsonError('รหัสผ่านยืนยันไม่ตรงกัน');
    }
    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonError('รูปแบบอีเมลไม่ถูกต้อง');
    }

    $check = $pdo->prepare("SELECT id FROM users WHERE username = ? LIMIT 1");
    $check->execute([$username]);
    if ($check->fetch()) {
        jsonError('ชื่อผู้ใช้นี้ถูกใช้งานแล้ว', 409);
    }

    $pdo->beginTransaction();
    try {
        $hash = password_hash($password, PASSWORD_BCRYPT);
        $stmt = $pdo->prepare("INSERT INTO users (username, password_hash, email, role, last_login_at) VALUES (?, ?, ?, 'player', NOW())");
        $stmt->execute([$username, $hash, $email !== '' ? $email : null]);
        $userId = (int)$pdo->lastInsertId();

        $token = createAuthSession($pdo, $userId);
        $pdo->commit();

        jsonResponse([
            'ok'              => true,
            'message'         => 'สมัครสมาชิกสำเร็จ! กรุณาสร้างตัวละครของคุณ',
            'token'           => $token,
            'needs_character' => true,
            'user'            => [
                'id'       => $userId,
                'username' => $username,
                'email'    => $email !== '' ? $email : null,
                'role'     => 'player',
            ],
        ], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonError('ไม่สามารถสมัครสมาชิกได้: ' . $e->getMessage(), 500);
    }
}

function handleLogin(PDO $pdo): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonError('Method not allowed', 405);
    }

    $input = readJsonInput();
    $username = trim((string)($input['username'] ?? ''));
    $password = (string)($input['password'] ?? '');

    if ($username === '' || $password === '') {
        jsonError('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน');
    }

    $stmt = $pdo->prepare("SELECT * FROM users WHERE username = ? LIMIT 1");
    $stmt->execute([$username]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, (string)$user['password_hash'])) {
        jsonError('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 401);
    }

    if ((int)$user['is_banned'] === 1) {
        jsonError('บัญชีนี้ถูกระงับการใช้งาน: ' . ($user['ban_reason'] ?: 'ติดต่อผู้ดูแลระบบ'), 403);
    }

    // Check maintenance mode for non-admin users
    $maint = (int)$pdo->query("SELECT setting_value FROM server_settings WHERE setting_key = 'maintenance_mode' LIMIT 1")->fetchColumn();
    if ($maint === 1 && $user['role'] !== 'admin') {
        jsonError('เซิร์ฟเวอร์กำลังปิดปรับปรุงชั่วคราว', 503);
    }

    $pdo->prepare("UPDATE users SET last_login_at = NOW() WHERE id = ?")->execute([(int)$user['id']]);
    $token = createAuthSession($pdo, (int)$user['id']);

    $char = getCharacterByUserId($pdo, (int)$user['id']);
    $stats = $char ? computeCharacterFullStats($pdo, $char) : null;

    jsonResponse([
        'ok'              => true,
        'message'         => 'เข้าสู่ระบบสำเร็จ',
        'token'           => $token,
        'needs_character' => $char === null,
        'user'            => [
            'id'       => (int)$user['id'],
            'username' => $user['username'],
            'email'    => $user['email'],
            'role'     => $user['role'],
        ],
        'character'       => $char ? array_merge($char, [
            'exp_next' => expRequiredForLevel((int)$char['level']),
            'stats'    => $stats,
        ]) : null,
    ]);
}

function handleLogout(PDO $pdo): void
{
    $token = extractAuthToken();
    if ($token !== null) {
        $pdo->prepare("DELETE FROM user_sessions WHERE token = ?")->execute([$token]);
    }
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        setcookie(session_name(), '', time() - 3600, '/');
    }
    setcookie('pl_token', '', time() - 3600, '/');

    jsonResponse(['ok' => true, 'message' => 'ออกจากระบบเรียบร้อยแล้ว']);
}

function handleCreateCharacterFromAuth(PDO $pdo): void
{
    $user = requireAuth($pdo);
    $existing = getCharacterByUserId($pdo, (int)$user['id']);
    if ($existing) {
        $stats = computeCharacterFullStats($pdo, $existing);
        jsonResponse([
            'ok' => true,
            'success' => true,
            'character' => array_merge($existing, [
                'coins' => (int)$existing['gold'],
                'combat_power' => (int)$stats['power_rating'],
                'stats' => $stats,
            ]),
        ]);
    }

    $input = readJsonInput();
    $name = trim((string)($input['character_name'] ?? $input['name'] ?? ''));
    $gender = (($input['gender'] ?? 'male') === 'female') ? 'female' : 'male';
    $rawHeroClass = strtolower(trim((string)($input['hero_class'] ?? $input['class_type'] ?? 'swordsman')));
    $isekaiStats = [
        'tank'      => ['hp' => 2300, 'atk' => 125, 'def' => 145, 'agi' => 92,  'luk' => 8,  'legacy' => 'warrior'],
        'swordsman' => ['hp' => 1800, 'atk' => 180, 'def' => 98,  'agi' => 110, 'luk' => 18, 'legacy' => 'warrior'],
        'mage'      => ['hp' => 1400, 'atk' => 210, 'def' => 70,  'agi' => 105, 'luk' => 20, 'legacy' => 'mage'],
        'support'   => ['hp' => 1680, 'atk' => 130, 'def' => 88,  'agi' => 114, 'luk' => 10, 'legacy' => 'mage'],
        'assassin'  => ['hp' => 1480, 'atk' => 200, 'def' => 74,  'agi' => 135, 'luk' => 35, 'legacy' => 'ranger'],
    ];
    if (!isset($isekaiStats[$rawHeroClass])) {
        $rawHeroClass = 'swordsman';
    }
    $clsStat = $isekaiStats[$rawHeroClass];
    $classType = $clsStat['legacy'];
    $heroSkin = 'hero_' . $rawHeroClass;
    $defaultUnlocked = json_encode(['hero_tank', 'hero_swordsman', 'hero_mage', 'hero_support', 'hero_assassin', 'skin_01'], JSON_UNESCAPED_UNICODE);

    if (mb_strlen($name, 'UTF-8') < 2 || mb_strlen($name, 'UTF-8') > 20) {
        jsonError('ชื่อตัวละครต้องมีความยาว 2-20 ตัวอักษร');
    }

    $dup = $pdo->prepare('SELECT id FROM characters WHERE name = ? LIMIT 1');
    $dup->execute([$name]);
    if ($dup->fetch()) {
        jsonError('ชื่อตัวละครนี้ถูกใช้งานแล้ว', 409);
    }

    // Ensure Isekai hero columns exist on characters table
    foreach ([
        'hero_class'     => "ALTER TABLE characters ADD COLUMN hero_class VARCHAR(32) NOT NULL DEFAULT 'swordsman'",
        'hero_skin'      => "ALTER TABLE characters ADD COLUMN hero_skin VARCHAR(64) NOT NULL DEFAULT ''",
        'unlocked_skins' => "ALTER TABLE characters ADD COLUMN unlocked_skins TEXT NULL",
        'skill_levels'   => "ALTER TABLE characters ADD COLUMN skill_levels TEXT NULL",
    ] as $col => $ddl) {
        try {
            if (!$pdo->query("SHOW COLUMNS FROM characters LIKE '{$col}'")->fetch()) $pdo->exec($ddl);
        } catch (Throwable $ce) {}
    }

    ploEnsureStarterSchemas($pdo);
    $starterCfg = ploLoadStarterConfig($pdo);

    $pdo->beginTransaction();
    try {
        $ins = $pdo->prepare("
            INSERT INTO characters (user_id, name, class_type, hero_class, hero_skin, unlocked_skins, gender, level, exp, gold, gems, hp, atk, def, agi, luk, stat_points)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 5)
        ");
        $ins->execute([
            (int)$user['id'], $name, $classType, $rawHeroClass, $heroSkin, $defaultUnlocked, $gender,
            (int)$starterCfg['starter_gold'], (int)$starterCfg['starter_diamonds'],
            $clsStat['hp'], $clsStat['atk'], $clsStat['def'], $clsStat['agi'], $clsStat['luk']
        ]);
        $charId = (int)$pdo->lastInsertId();
        ploApplyStarterConfig($pdo, $charId, $classType);
        $pdo->commit();

        $char = getCharacterByUserId($pdo, (int)$user['id']);
        $stats = computeCharacterFullStats($pdo, $char);
        jsonResponse([
            'ok' => true,
            'success' => true,
            'character' => array_merge($char, [
                'coins' => (int)$char['gold'],
                'combat_power' => (int)$stats['power_rating'],
                'stats' => $stats,
            ]),
        ], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonError('สร้างตัวละครไม่สำเร็จ: ' . $e->getMessage(), 500);
    }
}

function handleGuestLogin(PDO $pdo): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonError('Method not allowed', 405);
    }

    $maint = (int)$pdo->query("SELECT setting_value FROM server_settings WHERE setting_key = 'maintenance_mode' LIMIT 1")->fetchColumn();
    if ($maint === 1) {
        jsonError('เซิร์ฟเวอร์กำลังปิดปรับปรุงชั่วคราว', 503);
    }

    ploEnsureStarterSchemas($pdo);
    $starterCfg = ploLoadStarterConfig($pdo);

    // Pick unique guest username & character name
    $username = '';
    $charName = '';
    $uCheck = $pdo->prepare('SELECT id FROM users WHERE username = ? LIMIT 1');
    $cCheck = $pdo->prepare('SELECT id FROM characters WHERE name = ? LIMIT 1');
    for ($attempt = 0; $attempt < 15; $attempt++) {
        $randNum = random_int(10000, 999999);
        $candUser = 'guest_' . $randNum;
        $candChar = 'Guest_' . ($randNum % 100000);
        $uCheck->execute([$candUser]);
        if ($uCheck->fetch()) continue;
        $cCheck->execute([$candChar]);
        if ($cCheck->fetch()) continue;
        $username = $candUser;
        $charName = $candChar;
        break;
    }
    if ($username === '' || $charName === '') {
        $suffix = bin2hex(random_bytes(3));
        $username = 'guest_' . $suffix;
        $charName = 'Guest_' . $suffix;
    }

    $classType = 'gunner';
    $gender = 'male';
    $rawPass = bin2hex(random_bytes(12));
    $hash = password_hash($rawPass, PASSWORD_BCRYPT);

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare("INSERT INTO users (username, password_hash, email, role, last_login_at) VALUES (?, ?, NULL, 'player', NOW())");
        $stmt->execute([$username, $hash]);
        $userId = (int)$pdo->lastInsertId();

        $token = createAuthSession($pdo, $userId);

        $ins = $pdo->prepare("
            INSERT INTO characters (user_id, name, class_type, gender, level, exp, gold, gems, hp, atk, def, agi, luk, stat_points)
            VALUES (?, ?, ?, ?, 1, 0, ?, ?, 1200, 130, 60, 38, 30, 5)
        ");
        $ins->execute([$userId, $charName, $classType, $gender, (int)$starterCfg['starter_gold'], (int)$starterCfg['starter_diamonds']]);
        $charId = (int)$pdo->lastInsertId();

        ploApplyStarterConfig($pdo, $charId, $classType);
        $pdo->commit();

        $char = getCharacterByUserId($pdo, $userId);
        $stats = computeCharacterFullStats($pdo, $char);

        jsonResponse([
            'ok' => true,
            'success' => true,
            'message' => 'สร้างบัญชีทดลองเล่นสำเร็จ! ยินดีต้อนรับสู่ Pixel Legends Online',
            'token' => $token,
            'needs_character' => false,
            'user' => [
                'id' => $userId,
                'username' => $username,
                'email' => null,
                'role' => 'player',
            ],
            'character' => array_merge($char, [
                'coins' => (int)$char['gold'],
                'combat_power' => (int)$stats['power_rating'],
                'exp_next' => expRequiredForLevel((int)$char['level']),
                'stats' => $stats,
            ]),
        ], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonError('ไม่สามารถสร้างบัญชีทดลองเล่นได้: ' . $e->getMessage(), 500);
    }
}
