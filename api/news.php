<?php
/**
 * Pixel Legends Online - Public News API
 * Endpoints:
 *   GET ?action=list&limit=10
 *   GET ?action=detail&id=123
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/db.php';
require_once __DIR__ . '/community_lib.php';

$pdo = getDB();
communityEnsureTables($pdo);

$action = getRequestAction();
if ($action === '') {
    $action = 'list';
}

if ($action === 'list') {
    $limit = max(1, min(30, (int) ($_GET['limit'] ?? 10)));
    $stmt = $pdo->prepare('
        SELECT id, title, category, is_pinned, author_name, views, created_at
        FROM news_posts
        WHERE is_published = 1
        ORDER BY is_pinned DESC, created_at DESC, id DESC
        LIMIT ?
    ');
    $stmt->bindValue(1, $limit, PDO::PARAM_INT);
    $stmt->execute();

    jsonResponse([
        'ok' => true,
        'news' => $stmt->fetchAll(),
    ]);
}

if ($action === 'detail') {
    $id = (int) ($_GET['id'] ?? 0);
    if ($id <= 0) {
        jsonError('ไม่พบรหัสข่าวสาร', 400);
    }

    $stmt = $pdo->prepare('
        SELECT id, title, category, cover_image, content, is_pinned, author_name, views, created_at, updated_at
        FROM news_posts
        WHERE id = ? AND is_published = 1
        LIMIT 1
    ');
    $stmt->execute([$id]);
    $article = $stmt->fetch();
    if (!$article) {
        jsonError('ไม่พบข่าวสารหรือข่าวนี้ยังไม่เผยแพร่', 404);
    }

    $pdo->prepare('UPDATE news_posts SET views = views + 1 WHERE id = ?')->execute([$id]);
    $article['views'] = (int) $article['views'] + 1;

    $recentStmt = $pdo->prepare('
        SELECT id, title, category, is_pinned, created_at
        FROM news_posts
        WHERE is_published = 1 AND id <> ?
        ORDER BY is_pinned DESC, created_at DESC, id DESC
        LIMIT 6
    ');
    $recentStmt->execute([$id]);

    jsonResponse([
        'ok' => true,
        'article' => $article,
        'recent' => $recentStmt->fetchAll(),
    ]);
}

jsonError('Unknown news action', 404);
