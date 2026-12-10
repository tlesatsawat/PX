<?php
/**
 * Pixel Legends Online - Community Webboard API
 * Endpoints:
 *   GET  ?action=list&category=&q=&page=1
 *   GET  ?action=detail&id=123
 *   POST ?action=create_post
 *   POST ?action=update_post
 *   POST ?action=delete_post
 *   POST ?action=toggle_pin
 *   POST ?action=toggle_lock
 *   POST ?action=add_comment
 *   POST ?action=delete_comment
 *   POST ?action=upload_image
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/db.php';
require_once __DIR__ . '/community_lib.php';

const BOARD_ALLOWED_CATEGORIES = ['general', 'guide', 'guild', 'trade', 'bug'];

$pdo = getDB();
communityEnsureTables($pdo);

$action = getRequestAction();
if ($action === '') {
    $action = 'list';
}

$viewerUser = getCurrentUser($pdo);
$viewerChar = $viewerUser ? getCharacterByUserId($pdo, (int) $viewerUser['id']) : null;
$isAdminViewer = !empty($_SESSION['admin_id']) || ($viewerUser && ($viewerUser['role'] ?? 'player') === 'admin');

function boardViewerPayload(?array $user, ?array $char, bool $isAdmin): array
{
    return [
        'authenticated' => $user !== null,
        'is_admin' => $isAdmin,
        'user_id' => $user ? (int) $user['id'] : null,
        'username' => $user ? (string) $user['username'] : null,
        'character' => $char ? [
            'id' => (int) $char['id'],
            'name' => (string) $char['name'],
            'class_type' => (string) $char['class_type'],
            'level' => (int) $char['level'],
        ] : null,
    ];
}

if ($action === 'list') {
    $category = trim((string) ($_GET['category'] ?? ''));
    $q = trim((string) ($_GET['q'] ?? ''));
    $page = max(1, (int) ($_GET['page'] ?? 1));
    $limit = 15;
    $offset = ($page - 1) * $limit;

    $where = [];
    $params = [];

    if ($category !== '' && in_array($category, BOARD_ALLOWED_CATEGORIES, true)) {
        $where[] = 'category = ?';
        $params[] = $category;
    }
    if ($q !== '') {
        $where[] = '(title LIKE ? OR author_name LIKE ?)';
        $like = '%' . $q . '%';
        $params[] = $like;
        $params[] = $like;
    }

    $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM board_posts {$whereSql}");
    $countStmt->execute($params);
    $total = (int) $countStmt->fetchColumn();

    $sql = "
        SELECT id, user_id, character_id, author_name, author_class, author_level,
               category, title, (image_url IS NOT NULL AND image_url <> '') AS has_image,
               is_pinned, is_locked, views, reply_count, created_at, updated_at
        FROM board_posts
        {$whereSql}
        ORDER BY is_pinned DESC, updated_at DESC, id DESC
        LIMIT {$limit} OFFSET {$offset}
    ";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    jsonResponse([
        'ok' => true,
        'posts' => $stmt->fetchAll(),
        'pagination' => [
            'page' => $page,
            'limit' => $limit,
            'total' => $total,
            'total_pages' => max(1, (int) ceil($total / $limit)),
        ],
        'viewer' => boardViewerPayload($viewerUser, $viewerChar, $isAdminViewer),
    ]);
}

if ($action === 'detail') {
    $id = (int) ($_GET['id'] ?? 0);
    if ($id <= 0) {
        jsonError('ไม่พบรหัสกระทู้', 400);
    }

    $stmt = $pdo->prepare('SELECT * FROM board_posts WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $post = $stmt->fetch();
    if (!$post) {
        jsonError('ไม่พบกระทู้ที่ต้องการหรือกระทู้อาจถูกลบแล้ว', 404);
    }

    $pdo->prepare('UPDATE board_posts SET views = views + 1 WHERE id = ?')->execute([$id]);
    $post['views'] = (int) $post['views'] + 1;

    $cStmt = $pdo->prepare('
        SELECT id, post_id, user_id, character_id, author_name, author_class, author_level, content, created_at
        FROM board_comments
        WHERE post_id = ?
        ORDER BY id ASC
    ');
    $cStmt->execute([$id]);

    jsonResponse([
        'ok' => true,
        'post' => $post,
        'comments' => $cStmt->fetchAll(),
        'viewer' => boardViewerPayload($viewerUser, $viewerChar, $isAdminViewer),
    ]);
}

if ($action === 'upload_image') {
    if (!$viewerUser) {
        jsonError('กรุณาเข้าสู่ระบบก่อนอัปโหลดรูปภาพ', 401);
    }
    if (empty($_FILES['image'])) {
        jsonError('กรุณาเลือกไฟล์รูปภาพ', 400);
    }
    try {
        $url = communitySaveUploadedImage($_FILES['image'], 'board');
        jsonResponse([
            'ok' => true,
            'url' => $url,
        ]);
    } catch (InvalidArgumentException $e) {
        jsonError($e->getMessage(), 400);
    } catch (Throwable $e) {
        jsonError($e->getMessage(), 500);
    }
}

if ($action === 'create_post') {
    $user = requireAuth($pdo);
    $char = getCharacterByUserId($pdo, (int) $user['id']);
    $input = readJsonInput();

    $title = trim((string) ($input['title'] ?? ''));
    $category = (string) ($input['category'] ?? 'general');
    if (!in_array($category, BOARD_ALLOWED_CATEGORIES, true)) {
        $category = 'general';
    }
    $imageUrl = communitySanitizeUrl(isset($input['image_url']) ? (string) $input['image_url'] : null, true);
    $content = communitySanitizeRichHtml((string) ($input['content'] ?? ''));

    if ($title === '' || mb_strlen($title) > 255) {
        jsonError('กรุณาระบุหัวข้อกระทู้ (1-255 ตัวอักษร)', 400);
    }
    if ($content === '') {
        jsonError('กรุณาระบุเนื้อหากระทู้', 400);
    }

    $authorName = $char ? (string) $char['name'] : (string) $user['username'];
    $authorClass = $char ? (string) $char['class_type'] : null;
    $authorLevel = $char ? (int) $char['level'] : 1;

    $stmt = $pdo->prepare('
        INSERT INTO board_posts (user_id, character_id, author_name, author_class, author_level, category, title, image_url, content)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ');
    $stmt->execute([
        (int) $user['id'],
        $char ? (int) $char['id'] : null,
        $authorName,
        $authorClass,
        $authorLevel,
        $category,
        $title,
        $imageUrl,
        $content,
    ]);

    jsonResponse([
        'ok' => true,
        'id' => (int) $pdo->lastInsertId(),
        'message' => 'ตั้งกระทู้ใหม่เรียบร้อยแล้ว',
    ], 201);
}

if ($action === 'update_post') {
    $user = requireAuth($pdo);
    $input = readJsonInput();
    $id = (int) ($input['id'] ?? 0);
    if ($id <= 0) {
        jsonError('ไม่พบรหัสกระทู้', 400);
    }

    $stmt = $pdo->prepare('SELECT * FROM board_posts WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $post = $stmt->fetch();
    if (!$post) {
        jsonError('ไม่พบกระทู้ที่ต้องการแก้ไข', 404);
    }

    $canEdit = $isAdminViewer || ((int) $post['user_id'] === (int) $user['id']);
    if (!$canEdit) {
        jsonError('คุณไม่มีสิทธิ์แก้ไขกระทู้นี้', 403);
    }

    $title = trim((string) ($input['title'] ?? ''));
    $category = (string) ($input['category'] ?? $post['category']);
    if (!in_array($category, BOARD_ALLOWED_CATEGORIES, true)) {
        $category = 'general';
    }
    $imageUrl = communitySanitizeUrl(isset($input['image_url']) ? (string) $input['image_url'] : null, true);
    $content = communitySanitizeRichHtml((string) ($input['content'] ?? ''));

    if ($title === '' || mb_strlen($title) > 255) {
        jsonError('กรุณาระบุหัวข้อกระทู้', 400);
    }
    if ($content === '') {
        jsonError('กรุณาระบุเนื้อหากระทู้', 400);
    }

    $pdo->prepare('UPDATE board_posts SET title = ?, category = ?, image_url = ?, content = ? WHERE id = ?')
        ->execute([$title, $category, $imageUrl, $content, $id]);

    jsonResponse([
        'ok' => true,
        'message' => 'แก้ไขกระทู้เรียบร้อยแล้ว',
    ]);
}

if ($action === 'delete_post') {
    $user = $viewerUser;
    if (!$user && !$isAdminViewer) {
        jsonError('กรุณาเข้าสู่ระบบก่อนดำเนินการ', 401);
    }
    $input = readJsonInput();
    $id = (int) ($input['id'] ?? 0);
    if ($id <= 0) {
        jsonError('ไม่พบรหัสกระทู้', 400);
    }

    $stmt = $pdo->prepare('SELECT id, user_id FROM board_posts WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $post = $stmt->fetch();
    if (!$post) {
        jsonError('ไม่พบกระทู้ที่ต้องการลบ', 404);
    }

    $canDelete = $isAdminViewer || ($user && (int) $post['user_id'] === (int) $user['id']);
    if (!$canDelete) {
        jsonError('คุณไม่มีสิทธิ์ลบกระทู้นี้', 403);
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare('DELETE FROM board_comments WHERE post_id = ?')->execute([$id]);
        $pdo->prepare('DELETE FROM board_posts WHERE id = ?')->execute([$id]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonError('ไม่สามารถลบกระทู้ได้: ' . $e->getMessage(), 500);
    }

    jsonResponse([
        'ok' => true,
        'message' => 'ลบกระทู้เรียบร้อยแล้ว',
    ]);
}

if ($action === 'toggle_pin' || $action === 'toggle_lock') {
    if (!$isAdminViewer) {
        jsonError('เฉพาะแอดมินเท่านั้นที่สามารถดำเนินการนี้ได้', 403);
    }
    $input = readJsonInput();
    $id = (int) ($input['id'] ?? 0);
    if ($id <= 0) {
        jsonError('ไม่พบรหัสกระทู้', 400);
    }
    $col = $action === 'toggle_pin' ? 'is_pinned' : 'is_locked';
    $pdo->prepare("UPDATE board_posts SET `{$col}` = IF(`{$col}` = 1, 0, 1) WHERE id = ?")->execute([$id]);
    jsonResponse(['ok' => true]);
}

if ($action === 'add_comment') {
    $user = requireAuth($pdo);
    $char = getCharacterByUserId($pdo, (int) $user['id']);
    $input = readJsonInput();

    $postId = (int) ($input['post_id'] ?? 0);
    if ($postId <= 0) {
        jsonError('ไม่พบรหัสกระทู้', 400);
    }

    $pStmt = $pdo->prepare('SELECT id, is_locked FROM board_posts WHERE id = ? LIMIT 1');
    $pStmt->execute([$postId]);
    $post = $pStmt->fetch();
    if (!$post) {
        jsonError('ไม่พบกระทู้', 404);
    }
    if ((int) $post['is_locked'] === 1 && !$isAdminViewer) {
        jsonError('กระทู้นี้ถูกล็อกไม่ให้แสดงความคิดเห็นเพิ่มเติม', 403);
    }

    $content = communitySanitizeRichHtml((string) ($input['content'] ?? ''));
    if ($content === '') {
        jsonError('กรุณาพิมพ์ความคิดเห็นก่อนส่ง', 400);
    }

    $authorName = $char ? (string) $char['name'] : (string) $user['username'];
    $authorClass = $char ? (string) $char['class_type'] : null;
    $authorLevel = $char ? (int) $char['level'] : 1;

    $pdo->beginTransaction();
    try {
        $pdo->prepare('
            INSERT INTO board_comments (post_id, user_id, character_id, author_name, author_class, author_level, content)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ')->execute([
            $postId,
            (int) $user['id'],
            $char ? (int) $char['id'] : null,
            $authorName,
            $authorClass,
            $authorLevel,
            $content,
        ]);
        $commentId = (int) $pdo->lastInsertId();

        $pdo->prepare('
            UPDATE board_posts
            SET reply_count = (SELECT COUNT(*) FROM board_comments WHERE post_id = ?),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        ')->execute([$postId, $postId]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonError('ไม่สามารถบันทึกความคิดเห็นได้: ' . $e->getMessage(), 500);
    }

    jsonResponse([
        'ok' => true,
        'comment_id' => $commentId,
        'message' => 'แสดงความคิดเห็นสำเร็จ',
    ], 201);
}

if ($action === 'delete_comment') {
    $user = $viewerUser;
    if (!$user && !$isAdminViewer) {
        jsonError('กรุณาเข้าสู่ระบบก่อนดำเนินการ', 401);
    }
    $input = readJsonInput();
    $commentId = (int) ($input['id'] ?? 0);
    if ($commentId <= 0) {
        jsonError('ไม่พบรหัสความคิดเห็น', 400);
    }

    $cStmt = $pdo->prepare('
        SELECT c.id, c.post_id, c.user_id, p.user_id AS post_owner_id
        FROM board_comments c
        JOIN board_posts p ON p.id = c.post_id
        WHERE c.id = ? LIMIT 1
    ');
    $cStmt->execute([$commentId]);
    $row = $cStmt->fetch();
    if (!$row) {
        jsonError('ไม่พบความคิดเห็นที่ต้องการลบ', 404);
    }

    $canDelete = $isAdminViewer
        || ($user && (int) $row['user_id'] === (int) $user['id'])
        || ($user && (int) $row['post_owner_id'] === (int) $user['id']);
    if (!$canDelete) {
        jsonError('คุณไม่มีสิทธิ์ลบความคิดเห็นนี้', 403);
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare('DELETE FROM board_comments WHERE id = ?')->execute([$commentId]);
        $pdo->prepare('
            UPDATE board_posts
            SET reply_count = (SELECT COUNT(*) FROM board_comments WHERE post_id = ?)
            WHERE id = ?
        ')->execute([(int) $row['post_id'], (int) $row['post_id']]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonError('ไม่สามารถลบความคิดเห็นได้', 500);
    }

    jsonResponse([
        'ok' => true,
        'message' => 'ลบความคิดเห็นเรียบร้อยแล้ว',
    ]);
}

jsonError('Unknown board action', 404);
