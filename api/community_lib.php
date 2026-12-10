<?php
/**
 * Pixel Legends Online - Shared Community Helper Library (News Box + Webboard)
 */

declare(strict_types=1);

/**
 * Ensure news_posts, board_posts, and board_comments tables exist and seed initial data once.
 */
function communityEnsureTables(PDO $pdo): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS news_posts (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            category VARCHAR(40) NOT NULL DEFAULT 'announcement',
            cover_image LONGTEXT NULL,
            content LONGTEXT NOT NULL,
            is_pinned TINYINT(1) NOT NULL DEFAULT 0,
            is_published TINYINT(1) NOT NULL DEFAULT 1,
            author_name VARCHAR(80) NOT NULL DEFAULT 'Admin',
            views INT NOT NULL DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_news_pub_pin (is_published, is_pinned, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS board_posts (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            character_id INT NULL,
            author_name VARCHAR(64) NOT NULL,
            author_class VARCHAR(32) NULL,
            author_level INT NOT NULL DEFAULT 1,
            category VARCHAR(40) NOT NULL DEFAULT 'general',
            title VARCHAR(255) NOT NULL,
            image_url LONGTEXT NULL,
            content LONGTEXT NOT NULL,
            is_pinned TINYINT(1) NOT NULL DEFAULT 0,
            is_locked TINYINT(1) NOT NULL DEFAULT 0,
            views INT NOT NULL DEFAULT 0,
            reply_count INT NOT NULL DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_board_cat_pin (category, is_pinned, created_at),
            INDEX idx_board_user (user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS board_comments (
            id INT AUTO_INCREMENT PRIMARY KEY,
            post_id INT NOT NULL,
            user_id INT NOT NULL,
            character_id INT NULL,
            author_name VARCHAR(64) NOT NULL,
            author_class VARCHAR(32) NULL,
            author_level INT NOT NULL DEFAULT 1,
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_comment_post (post_id, id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    // Seed initial news posts if empty
    $newsCount = (int) $pdo->query('SELECT COUNT(*) FROM news_posts')->fetchColumn();
    if ($newsCount === 0) {
        $insNews = $pdo->prepare('
            INSERT INTO news_posts (title, category, cover_image, content, is_pinned, is_published, author_name)
            VALUES (?, ?, ?, ?, ?, 1, ?)
        ');
        $insNews->execute([
            'เปิดให้บริการ Pixel Legends Online Season I อย่างเป็นทางการ!',
            'announcement',
            'Lobby_V4.png',
            '<p>ยินดีต้อนรับเหล่านักรบทุกท่านเข้าสู่โลกของ <strong>Pixel Legends Online</strong> เกม 2D Artillery Turn-Based MMORPG!</p>'
            . '<p>สามารถร่วมพูดคุย แชร์เทคนิคการยิง หาเพื่อนลงดันเจี้ยน หรือประกาศรับสมัครสมาชิกกิลด์ได้ที่ <a href="board.html">เว็บบอร์ดชุมชน (Webboard)</a></p>'
            . '<ul><li>ระบบฟิสิกส์ Artillery คำนวณลม องศา และเจาะพื้นสมจริง</li><li>โรงตีเหล็ก +0 ถึง +15 พร้อมระบบฝังหินและสัตว์เลี้ยง</li><li>เข้าสู่เมืองเพื่อประลอง PvP และล่าบอส PvE ได้ทันที!</li></ul>',
            1,
            'Super Admin',
        ]);
        $insNews->execute([
            'อัปเดตใหม่: ระบบเว็บบอร์ดชุมชน & กิจกรรมต้อนรับผู้เล่นใหม่',
            'event',
            null,
            '<p>ทีมงานได้เปิดใช้งานระบบ <strong>เว็บบอร์ดชุมชน</strong> เพื่อให้นักรบทุกคนสามารถตั้งกระทู้พูดคุย ซื้อขายไอเทม และแลกเปลี่ยนไกด์การเล่นได้แล้ววันนี้</p>'
            . '<p>คลิกเข้าชมได้ที่นี่: <a href="board.html">เข้าสู่เว็บบอร์ดชุมชน</a></p>',
            0,
            'Super Admin',
        ]);
    }

    // Seed welcome webboard post if empty
    $boardCount = (int) $pdo->query('SELECT COUNT(*) FROM board_posts')->fetchColumn();
    if ($boardCount === 0) {
        $insBoard = $pdo->prepare('
            INSERT INTO board_posts (user_id, character_id, author_name, author_class, author_level, category, title, image_url, content, is_pinned)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ');
        $insBoard->execute([
            1,
            1,
            'GameMaster',
            'gunner',
            50,
            'general',
            'ยินดีต้อนรับสู่เว็บบอร์ด Pixel Legends Online — พูดคุย แนะนำตัวกันได้เลย!',
            null,
            '<p>สวัสดีเหล่านักรบทุกคนครับ! กระทู้นี้เปิดไว้สำหรับแนะนำตัว พูดคุยทั่วไป ถาม-ตอบเทคนิคการคำนวณลม องศา หรือหาตี้ลงสนามรบ</p><p>สามารถกดแสดงความคิดเห็นด้านล่างได้เลยครับ!</p>',
            1,
        ]);
    }
}

/**
 * Validate and sanitize URL (supports http/https, safe relative paths, and optional image data URLs).
 */
function communitySanitizeUrl(?string $raw, bool $allowDataImage = false): ?string
{
    if ($raw === null) {
        return null;
    }
    $url = trim($raw);
    if ($url === '') {
        return null;
    }

    if ($allowDataImage && preg_match('/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+\/=]+$/i', $url)) {
        if (strlen($url) > 1572864) {
            return null;
        }
        return $url;
    }

    // Block dangerous schemes
    if (preg_match('/^\s*(javascript|vbscript|data):/i', $url)) {
        return null;
    }

    if (preg_match('#^https?://[^\s<>"\']+$#i', $url)) {
        return $url;
    }

    // Allow clean relative site URLs (e.g. uploads/news/a.png, board.html?id=1, news.html?id=2)
    if (strpos($url, '..') === false && preg_match('/^[A-Za-z0-9_.\-\/?=&%#]+$/', $url)) {
        return $url;
    }

    return null;
}

/**
 * Convert plain text with [label](url) / bare URLs to HTML if no HTML tags are present.
 */
function communityPlainTextToHtml(string $text): string
{
    $escaped = htmlspecialchars($text, ENT_QUOTES, 'UTF-8');

    // Convert [label](url)
    $escaped = preg_replace_callback(
        '/\[([^\]]+)\]\(([^)\s]+)\)/',
        static function (array $m): string {
            $label = $m[1];
            $rawUrl = html_entity_decode($m[2], ENT_QUOTES, 'UTF-8');
            $safeUrl = communitySanitizeUrl($rawUrl, false);
            if ($safeUrl === null) {
                return $label;
            }
            $href = htmlspecialchars($safeUrl, ENT_QUOTES, 'UTF-8');
            $isExt = preg_match('#^https?://#i', $safeUrl) === 1;
            $target = $isExt ? ' target="_blank" rel="noopener noreferrer"' : '';
            return '<a href="' . $href . '"' . $target . '>' . $label . '</a>';
        },
        $escaped
    ) ?? $escaped;

    // Convert bare https:// or http:// URLs not already inside href="..."
    $escaped = preg_replace_callback(
        '/(?<!href=")(https?:\/\/[^\s<>"\']+)/i',
        static function (array $m): string {
            $rawUrl = html_entity_decode($m[1], ENT_QUOTES, 'UTF-8');
            $safeUrl = communitySanitizeUrl($rawUrl, false);
            if ($safeUrl === null) {
                return $m[1];
            }
            $href = htmlspecialchars($safeUrl, ENT_QUOTES, 'UTF-8');
            return '<a href="' . $href . '" target="_blank" rel="noopener noreferrer">' . $href . '</a>';
        },
        $escaped
    ) ?? $escaped;

    return '<p>' . nl2br($escaped, false) . '</p>';
}

/**
 * Sanitize rich HTML content safely for News & Webboard posts (allows safe formatting, <a> links, <img>).
 */
function communitySanitizeRichHtml(string $raw): string
{
    $trimmed = trim($raw);
    if ($trimmed === '') {
        return '';
    }

    $hasHtmlTags = preg_match('/<(p|div|br|b|strong|i|em|u|s|ul|ol|li|h1|h2|h3|h4|blockquote|a|img|span|hr)\b/i', $trimmed) === 1;
    if (!$hasHtmlTags) {
        return communityPlainTextToHtml($trimmed);
    }

    // Also support markdown [label](url) pasted inside rich HTML text nodes cleanly
    if (!class_exists('DOMDocument')) {
        $allowed = '<p><br><b><strong><i><em><u><s><ul><ol><li><h2><h3><blockquote><a><img><span><div><hr>';
        $clean = strip_tags($trimmed, $allowed);
        $clean = preg_replace('/\son\w+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $clean) ?? $clean;
        $clean = preg_replace('/(href|src)\s*=\s*["\']?\s*(javascript|vbscript):[^"\'>\s]*/i', '$1="#"', $clean) ?? $clean;
        return $clean;
    }

    $prevErrors = libxml_use_internal_errors(true);
    $dom = new DOMDocument('1.0', 'UTF-8');
    $wrapped = '<?xml encoding="utf-8" ?><div id="community_root">' . $trimmed . '</div>';
    $dom->loadHTML($wrapped, LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD);
    libxml_clear_errors();
    libxml_use_internal_errors($prevErrors);

    $allowedTags = [
        'p', 'br', 'b', 'strong', 'i', 'em', 'u', 's',
        'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4',
        'blockquote', 'a', 'img', 'span', 'div', 'hr',
    ];
    $dropCompletely = ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'textarea', 'button', 'svg'];

    $root = $dom->getElementById('community_root');
    if (!$root) {
        return communityPlainTextToHtml(strip_tags($trimmed));
    }

    $cleanNode = static function (DOMNode $node) use (&$cleanNode, $dom, $allowedTags, $dropCompletely): void {
        if ($node->nodeType !== XML_ELEMENT_NODE) {
            return;
        }
        /** @var DOMElement $el */
        $el = $node;
        $tag = strtolower($el->tagName);

        if ($tag !== 'div' || $el->getAttribute('id') !== 'community_root') {
            if (in_array($tag, $dropCompletely, true)) {
                $el->parentNode?->removeChild($el);
                return;
            }
            if (!in_array($tag, $allowedTags, true)) {
                // Unwrap unknown tag keeping text/children
                $frag = $dom->createDocumentFragment();
                while ($el->firstChild) {
                    $frag->appendChild($el->firstChild);
                }
                $el->parentNode?->replaceChild($frag, $el);
                return;
            }
        }

        // Copy child list before recursive traversal
        $children = [];
        foreach ($el->childNodes as $child) {
            $children[] = $child;
        }
        foreach ($children as $child) {
            $cleanNode($child);
        }

        if ($tag === 'div' && $el->getAttribute('id') === 'community_root') {
            return;
        }

        // Strip all existing attributes except whitelisted
        $attrsToKeep = [];
        if ($tag === 'a') {
            $safeHref = communitySanitizeUrl($el->getAttribute('href'), false);
            if ($safeHref !== null) {
                $attrsToKeep['href'] = $safeHref;
                if (preg_match('#^https?://#i', $safeHref)) {
                    $attrsToKeep['target'] = '_blank';
                }
                $attrsToKeep['rel'] = 'noopener noreferrer';
            } else {
                $attrsToKeep['href'] = '#';
            }
        } elseif ($tag === 'img') {
            $safeSrc = communitySanitizeUrl($el->getAttribute('src'), true);
            if ($safeSrc === null) {
                $el->parentNode?->removeChild($el);
                return;
            }
            $attrsToKeep['src'] = $safeSrc;
            $alt = trim($el->getAttribute('alt'));
            if ($alt !== '') {
                $attrsToKeep['alt'] = mb_substr($alt, 0, 120);
            }
        }

        while ($el->attributes->length > 0) {
            $el->removeAttributeNode($el->attributes->item(0));
        }
        foreach ($attrsToKeep as $k => $v) {
            $el->setAttribute($k, $v);
        }
    };

    $cleanNode($root);

    $out = '';
    foreach ($root->childNodes as $child) {
        $out .= $dom->saveHTML($child);
    }

    return trim($out);
}

/**
 * Validate and store an uploaded image into uploads/{subdir}/.
 */
function communitySaveUploadedImage(array $file, string $subdir): string
{
    $err = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($err !== UPLOAD_ERR_OK) {
        throw new InvalidArgumentException('อัปโหลดไฟล์รูปภาพไม่สำเร็จ (รหัสข้อผิดพลาด ' . $err . ')');
    }

    $size = (int) ($file['size'] ?? 0);
    if ($size <= 0 || $size > 5 * 1024 * 1024) {
        throw new InvalidArgumentException('ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB');
    }

    $tmpPath = (string) ($file['tmp_name'] ?? '');
    if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
        throw new InvalidArgumentException('ไม่พบไฟล์ชั่วคราวจากการอัปโหลด');
    }

    $info = @getimagesize($tmpPath);
    if (!$info || empty($info[2])) {
        throw new InvalidArgumentException('ไฟล์ที่อัปโหลดไม่ใช่รูปภาพที่รองรับ (PNG, JPG, GIF, WebP)');
    }

    $extMap = [
        IMAGETYPE_PNG  => 'png',
        IMAGETYPE_JPEG => 'jpg',
        IMAGETYPE_GIF  => 'gif',
        IMAGETYPE_WEBP => 'webp',
    ];
    $ext = $extMap[$info[2]] ?? null;
    if ($ext === null) {
        throw new InvalidArgumentException('รองรับเฉพาะไฟล์ PNG, JPG, GIF และ WebP เท่านั้น');
    }

    $cleanSubdir = preg_replace('/[^a-z0-9_-]/i', '', $subdir) ?: 'misc';
    $rootDir = dirname(__DIR__);
    $targetDir = $rootDir . '/uploads/' . $cleanSubdir;
    if (!is_dir($targetDir) && !@mkdir($targetDir, 0755, true) && !is_dir($targetDir)) {
        throw new RuntimeException('ไม่สามารถสร้างโฟลเดอร์สำหรับบันทึกรูปภาพได้');
    }

    $filename = $cleanSubdir . '_' . date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
    $destPath = $targetDir . '/' . $filename;
    if (!@move_uploaded_file($tmpPath, $destPath)) {
        throw new RuntimeException('ไม่สามารถบันทึกไฟล์รูปภาพลงเซิร์ฟเวอร์ได้');
    }

    return 'uploads/' . $cleanSubdir . '/' . $filename;
}
