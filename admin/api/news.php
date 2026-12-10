<?php
/**
 * Pixel Legends Online - Admin News Box Management API
 * Endpoints:
 *   GET  ?action=list
 *   GET  ?action=get&id=...
 *   POST ?action=save
 *   POST ?action=delete
 *   POST ?action=upload_image
 */

declare(strict_types=1);

require_once __DIR__ . '/auth.php';
require_once dirname(__DIR__, 2) . '/api/community_lib.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$action = (string) ($_GET['action'] ?? $_POST['action'] ?? 'list');
$isMutating = $method === 'POST';

$admin = adminRequireAuth(['super_admin', 'admin', 'gm'], $isMutating);
$pdo = adminGetPdo();

const NEWS_ALLOWED_CATEGORIES = ['announcement', 'event', 'patch', 'maintenance'];

try {
    communityEnsureTables($pdo);

    if ($action === 'list' && $method === 'GET') {
        $stmt = $pdo->query('
            SELECT id, title, category, cover_image, content, is_pinned, is_published, author_name, views, created_at, updated_at
            FROM news_posts
            ORDER BY is_pinned DESC, created_at DESC, id DESC
        ');
        adminJsonResponse([
            'success' => true,
            'news' => $stmt->fetchAll(),
        ]);
    }

    if ($action === 'get' && $method === 'GET') {
        $id = (int) ($_GET['id'] ?? 0);
        if ($id <= 0) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบรหัสข่าวสาร'], 400);
        }
        $stmt = $pdo->prepare('SELECT * FROM news_posts WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $item = $stmt->fetch();
        if (!$item) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบข่าวสารที่ระบุ'], 404);
        }
        adminJsonResponse([
            'success' => true,
            'article' => $item,
        ]);
    }

    if ($action === 'upload_image' && $method === 'POST') {
        if (empty($_FILES['image'])) {
            adminJsonResponse(['success' => false, 'error' => 'กรุณาเลือกไฟล์รูปภาพที่ต้องการอัปโหลด'], 400);
        }
        $relPath = communitySaveUploadedImage($_FILES['image'], 'news');
        adminLogAction($pdo, $admin['id'], $admin['username'], 'upload_news_image', 'news', null, [
            'url' => $relPath,
        ]);
        adminJsonResponse([
            'success' => true,
            'url' => $relPath,
            'message' => 'อัปโหลดรูปภาพสำเร็จ',
        ]);
    }

    if ($action === 'save' && $method === 'POST') {
        $input = adminReadInput();
        $id = (int) ($input['id'] ?? 0);
        $title = trim((string) ($input['title'] ?? ''));
        $category = (string) ($input['category'] ?? 'announcement');
        if (!in_array($category, NEWS_ALLOWED_CATEGORIES, true)) {
            $category = 'announcement';
        }
        $coverRaw = isset($input['cover_image']) ? (string) $input['cover_image'] : null;
        $coverImage = communitySanitizeUrl($coverRaw, true);
        $rawContent = (string) ($input['content'] ?? '');
        $content = communitySanitizeRichHtml($rawContent);
        $isPinned = !empty($input['is_pinned']) ? 1 : 0;
        $isPublished = array_key_exists('is_published', $input) ? (!empty($input['is_published']) ? 1 : 0) : 1;
        $authorName = trim((string) ($admin['display_name'] ?? $admin['username'] ?? 'Admin'));

        if ($title === '' || mb_strlen($title) > 255) {
            adminJsonResponse(['success' => false, 'error' => 'กรุณาระบุหัวข้อข่าว (1-255 ตัวอักษร)'], 400);
        }
        if ($content === '') {
            adminJsonResponse(['success' => false, 'error' => 'กรุณาระบุเนื้อหาข่าวสาร'], 400);
        }

        if ($id > 0) {
            $stmt = $pdo->prepare('
                UPDATE news_posts
                SET title = ?, category = ?, cover_image = ?, content = ?, is_pinned = ?, is_published = ?, author_name = ?
                WHERE id = ?
            ');
            $stmt->execute([$title, $category, $coverImage, $content, $isPinned, $isPublished, $authorName, $id]);
            adminLogAction($pdo, $admin['id'], $admin['username'], 'update_news', 'news', (string) $id, [
                'title' => $title,
            ]);
            adminJsonResponse([
                'success' => true,
                'id' => $id,
                'message' => 'บันทึกการแก้ไขข่าว "' . $title . '" เรียบร้อยแล้ว',
            ]);
        }

        $stmt = $pdo->prepare('
            INSERT INTO news_posts (title, category, cover_image, content, is_pinned, is_published, author_name)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ');
        $stmt->execute([$title, $category, $coverImage, $content, $isPinned, $isPublished, $authorName]);
        $newId = (int) $pdo->lastInsertId();

        adminLogAction($pdo, $admin['id'], $admin['username'], 'create_news', 'news', (string) $newId, [
            'title' => $title,
        ]);

        adminJsonResponse([
            'success' => true,
            'id' => $newId,
            'message' => 'เผยแพร่ข่าวใหม่ "' . $title . '" เรียบร้อยแล้ว',
        ], 201);
    }

    if ($action === 'delete' && $method === 'POST') {
        $input = adminReadInput();
        $id = (int) ($input['id'] ?? 0);
        if ($id <= 0) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบรหัสข่าวที่ต้องการลบ'], 400);
        }

        $chk = $pdo->prepare('SELECT id, title FROM news_posts WHERE id = ? LIMIT 1');
        $chk->execute([$id]);
        $existing = $chk->fetch();
        if (!$existing) {
            adminJsonResponse(['success' => false, 'error' => 'ไม่พบข่าวสารที่ระบุ'], 404);
        }

        $pdo->prepare('DELETE FROM news_posts WHERE id = ?')->execute([$id]);
        adminLogAction($pdo, $admin['id'], $admin['username'], 'delete_news', 'news', (string) $id, [
            'title' => $existing['title'],
        ]);

        adminJsonResponse([
            'success' => true,
            'message' => 'ลบข่าว "' . $existing['title'] . '" เรียบร้อยแล้ว',
        ]);
    }

    adminJsonResponse(['success' => false, 'error' => 'ไม่พบคำสั่งที่ต้องการใน news API'], 400);
} catch (InvalidArgumentException $e) {
    adminJsonResponse(['success' => false, 'error' => $e->getMessage()], 400);
} catch (Throwable $e) {
    adminJsonResponse(['success' => false, 'error' => 'เกิดข้อผิดพลาด: ' . $e->getMessage()], 500);
}
