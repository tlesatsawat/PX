<?php
/**
 * Pixel Legends Online - Hi-Bit UI Asset Manifest Scanner
 * Returns all PNG files present in assets/ui/ so the client can hot-swap
 * 9-slice frames, buttons, slots, and dock icons without 404 console errors.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache, must-revalidate');

$uiDir = dirname(__DIR__) . '/assets/ui';
$files = [];

if (is_dir($uiDir)) {
    $matched = glob($uiDir . '/*.png') ?: [];
    foreach ($matched as $path) {
        $files[] = basename($path);
    }
    sort($files);
}

echo json_encode([
    'ok' => true,
    'version' => 'ui_hibit',
    'available' => $files,
], JSON_UNESCAPED_UNICODE);
