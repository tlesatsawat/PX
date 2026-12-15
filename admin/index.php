<?php
/**
 * Pixel Legends Online - Phase 4: Admin Panel & Pixel Art Editor UI
 */

declare(strict_types=1);

require_once __DIR__ . '/api/auth.php';
adminStartSession();

$isLoggedIn = !empty($_SESSION['admin_id']);
$csrfToken = (string) ($_SESSION['admin_csrf_token'] ?? '');
?>
<!DOCTYPE html>
<html lang="th">
<head>
  <script src="../js/uiTheme.js?v=global_modal_v2"></script>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="icon" type="image/png" href="../images/icon-192.png">
    <link rel="apple-touch-icon" href="../images/icon-192.png">
    <title>Pixel Legends Online — ระบบหลังบ้านแอดมิน (Phase 4)</title>
    <meta name="csrf-token" content="<?php echo htmlspecialchars($csrfToken, ENT_QUOTES, 'UTF-8'); ?>">
    <style>
        :root {
            --bg-main: #0b0f19;
            --bg-panel: #111827;
            --bg-card: #161f32;
            --bg-input: #0d1322;
            --bg-hover: #1e293b;
            --border: #263248;
            --border-light: #334155;
            --text-primary: #f1f5f9;
            --text-secondary: #94a3b8;
            --text-muted: #64748b;
            --accent: #6366f1;
            --accent-hover: #4f46e5;
            --accent-glow: rgba(99, 102, 241, 0.25);
            --emerald: #10b981;
            --amber: #f59e0b;
            --rose: #f43f5e;
            --sky: #38bdf8;
            --purple: #a855f7;
            --radius: 12px;
            --radius-sm: 8px;
            --shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
        }

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }

        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans Thai", Roboto, sans-serif;
            background: radial-gradient(circle at top right, #161f38 0%, var(--bg-main) 55%);
            color: var(--text-primary);
            min-height: 100vh;
            line-height: 1.5;
            font-size: 14px;
        }

        .hidden { display: none !important; }

        /* Scrollbar */
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-track { background: var(--bg-main); }
        ::-webkit-scrollbar-thumb { background: var(--border-light); border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: var(--text-muted); }

        /* Buttons */
        .btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            padding: 8px 14px;
            border-radius: var(--radius-sm);
            border: 1px solid transparent;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.16s ease;
            color: var(--text-primary);
            background: var(--bg-hover);
            text-decoration: none;
            white-space: nowrap;
        }
        .btn:hover { filter: brightness(1.12); transform: translateY(-1px); }
        .btn:active { transform: translateY(0); }
        .btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
        .btn-primary { background: var(--accent); border-color: var(--accent); box-shadow: 0 4px 14px var(--accent-glow); }
        .btn-primary:hover { background: var(--accent-hover); }
        .btn-success { background: #059669; border-color: #10b981; }
        .btn-warning { background: #d97706; border-color: #f59e0b; }
        .btn-danger { background: #e11d48; border-color: #f43f5e; }
        .btn-purple { background: #7e22ce; border-color: #a855f7; }
        .btn-outline { background: transparent; border-color: var(--border-light); color: var(--text-secondary); }
        .btn-outline:hover { background: var(--bg-hover); color: var(--text-primary); }
        .btn-sm { padding: 5px 10px; font-size: 12px; }

        /* Inputs */
        input, select, textarea {
            width: 100%;
            background: var(--bg-input);
            border: 1px solid var(--border);
            color: var(--text-primary);
            border-radius: var(--radius-sm);
            padding: 9px 12px;
            font-size: 13px;
            font-family: inherit;
            transition: border-color 0.15s, box-shadow 0.15s;
        }
        input:focus, select:focus, textarea:focus {
            outline: none;
            border-color: var(--accent);
            box-shadow: 0 0 0 3px var(--accent-glow);
        }
        label {
            display: block;
            font-size: 12px;
            font-weight: 600;
            color: var(--text-secondary);
            margin-bottom: 5px;
        }

        /* Login View */
        .login-screen {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: radial-gradient(circle at 50% 25%, rgba(99, 102, 241, 0.16), transparent 60%);
        }
        .login-card {
            width: 100%;
            max-width: 420px;
            background: var(--bg-panel);
            border: 1px solid var(--border);
            border-radius: 16px;
            padding: 32px;
            box-shadow: var(--shadow);
        }
        .login-logo {
            display: flex;
            align-items: center;
            gap: 12px;
            margin-bottom: 24px;
        }
        .pixel-badge-icon {
            width: 46px;
            height: 46px;
            border-radius: 12px;
            background: linear-gradient(135deg, var(--accent), var(--purple));
            display: grid;
            place-items: center;
            font-size: 22px;
            box-shadow: 0 6px 20px var(--accent-glow);
        }
        .login-logo h1 { font-size: 20px; font-weight: 700; }
        .login-logo p { font-size: 12px; color: var(--text-secondary); }
        .form-group { margin-bottom: 16px; }
        .alert-error {
            background: rgba(244, 63, 94, 0.14);
            border: 1px solid rgba(244, 63, 94, 0.4);
            color: #fda4af;
            padding: 10px 12px;
            border-radius: var(--radius-sm);
            font-size: 13px;
            margin-bottom: 16px;
        }
        .login-hint {
            margin-top: 16px;
            padding: 10px 12px;
            background: rgba(56, 189, 248, 0.08);
            border: 1px solid rgba(56, 189, 248, 0.25);
            border-radius: var(--radius-sm);
            font-size: 12px;
            color: #bae6fd;
        }

        /* Main Shell Layout */
        .app-shell {
            display: flex;
            min-height: 100vh;
        }
        .sidebar {
            width: 268px;
            background: var(--bg-panel);
            border-right: 1px solid var(--border);
            display: flex;
            flex-direction: column;
            flex-shrink: 0;
            position: sticky;
            top: 0;
            height: 100vh;
        }
        .sidebar-header {
            padding: 20px;
            border-bottom: 1px solid var(--border);
            display: flex;
            align-items: center;
            gap: 12px;
        }
        .sidebar-header h2 { font-size: 15px; font-weight: 700; letter-spacing: 0.3px; }
        .sidebar-header span { font-size: 11px; color: var(--sky); display: block; }

        .sidebar-nav {
            padding: 14px 12px;
            flex: 1;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
            gap: 6px;
        }
        .nav-item {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 11px 14px;
            border-radius: 10px;
            color: var(--text-secondary);
            background: transparent;
            border: 1px solid transparent;
            cursor: pointer;
            text-align: left;
            font-size: 13.5px;
            font-weight: 600;
            transition: all 0.15s;
            width: 100%;
        }
        .nav-item:hover {
            background: var(--bg-hover);
            color: var(--text-primary);
        }
        .nav-item.active {
            background: rgba(99, 102, 241, 0.16);
            border-color: rgba(99, 102, 241, 0.45);
            color: #c7d2fe;
        }
        .nav-icon { font-size: 16px; width: 22px; text-align: center; }

        .sidebar-footer {
            padding: 16px;
            border-top: 1px solid var(--border);
            background: rgba(13, 19, 34, 0.65);
        }
        .admin-profile {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 12px;
        }
        .admin-profile strong { display: block; font-size: 13px; }
        .role-pill {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 700;
            background: rgba(168, 85, 247, 0.2);
            color: #d8b4fe;
            border: 1px solid rgba(168, 85, 247, 0.4);
            text-transform: uppercase;
        }
        .sidebar-actions { display: flex; gap: 8px; }
        .sidebar-actions .btn { flex: 1; }

        .main-content {
            flex: 1;
            min-width: 0;
            padding: 24px 28px;
            overflow-y: auto;
        }

        .page-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 12px;
            margin-bottom: 22px;
        }
        .page-header h1 { font-size: 22px; font-weight: 700; }
        .page-header p { font-size: 13px; color: var(--text-secondary); }

        /* Cards & Panels */
        .card {
            background: var(--bg-card);
            border: 1px solid var(--border);
            border-radius: var(--radius);
            padding: 20px;
            box-shadow: 0 4px 18px rgba(0, 0, 0, 0.22);
        }
        .card-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 16px;
            padding-bottom: 12px;
            border-bottom: 1px solid var(--border);
        }
        .card-title { font-size: 15px; font-weight: 700; display: flex; align-items: center; gap: 8px; }

        /* Stats Grid */
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
            gap: 16px;
            margin-bottom: 22px;
        }
        .stat-card {
            background: var(--bg-card);
            border: 1px solid var(--border);
            border-radius: var(--radius);
            padding: 18px;
            position: relative;
            overflow: hidden;
        }
        .stat-card::after {
            content: "";
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 3px;
            background: var(--stat-color, var(--accent));
        }
        .stat-label { font-size: 12px; color: var(--text-secondary); margin-bottom: 6px; font-weight: 600; }
        .stat-value { font-size: 26px; font-weight: 800; letter-spacing: -0.5px; }
        .stat-sub { font-size: 11.5px; color: var(--text-muted); margin-top: 4px; }

        .grid-2 {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 20px;
        }
        .grid-3 {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 12px;
        }
        .grid-4 {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 12px;
        }

        /* Toolbar */
        .toolbar {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            align-items: center;
            margin-bottom: 16px;
        }
        .toolbar .search-box { flex: 1; min-width: 220px; }
        .toolbar .filter-select { width: auto; min-width: 150px; }

        /* Tables */
        .table-wrap {
            overflow-x: auto;
            border: 1px solid var(--border);
            border-radius: var(--radius-sm);
            background: var(--bg-panel);
        }
        table {
            width: 100%;
            border-collapse: collapse;
            font-size: 13px;
        }
        th, td {
            padding: 11px 13px;
            text-align: left;
            border-bottom: 1px solid var(--border);
            vertical-align: middle;
        }
        th {
            background: #0f1626;
            color: var(--text-secondary);
            font-size: 12px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            white-space: nowrap;
        }
        tr:last-child td { border-bottom: none; }
        tbody tr:hover { background: rgba(30, 41, 59, 0.55); }

        /* Badges */
        .badge {
            display: inline-flex;
            align-items: center;
            padding: 2px 9px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 700;
            border: 1px solid transparent;
            white-space: nowrap;
        }
        .badge-active { background: rgba(16, 185, 129, 0.16); color: #6ee7b7; border-color: rgba(16, 185, 129, 0.4); }
        .badge-banned { background: rgba(244, 63, 94, 0.16); color: #fda4af; border-color: rgba(244, 63, 94, 0.4); }
        .rarity-common { background: rgba(148, 163, 184, 0.18); color: #cbd5e1; border-color: rgba(148, 163, 184, 0.4); }
        .rarity-uncommon { background: rgba(16, 185, 129, 0.18); color: #6ee7b7; border-color: rgba(16, 185, 129, 0.4); }
        .rarity-rare { background: rgba(59, 130, 246, 0.18); color: #93c5fd; border-color: rgba(59, 130, 246, 0.45); }
        .rarity-epic { background: rgba(168, 85, 247, 0.2); color: #d8b4fe; border-color: rgba(168, 85, 247, 0.45); }
        .rarity-legendary { background: rgba(245, 158, 11, 0.2); color: #fde047; border-color: rgba(245, 158, 11, 0.5); }
        .rarity-ancient { background: rgba(244, 63, 94, 0.2); color: #fda4af; border-color: rgba(244, 63, 94, 0.5); }

        .sprite-thumb {
            width: 38px;
            height: 38px;
            border-radius: 8px;
            background: #0b101d;
            border: 1px solid var(--border-light);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            flex-shrink: 0;
        }
        .sprite-thumb img {
            width: 32px;
            height: 32px;
            image-rendering: pixelated;
            object-fit: contain;
        }

        /* Pixel Art Studio Layout */
        .item-studio-grid {
            display: grid;
            grid-template-columns: 390px 1fr;
            gap: 20px;
            margin-bottom: 22px;
        }
        .pixel-canvas-stage {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 12px;
            background: #0a0e18;
            border: 1px solid var(--border);
            border-radius: var(--radius-sm);
            padding: 16px;
        }
        .canvas-stack {
            position: relative;
            width: 320px;
            height: 320px;
            background-image:
                linear-gradient(45deg, #161e2e 25%, transparent 25%),
                linear-gradient(-45deg, #161e2e 25%, transparent 25%),
                linear-gradient(45deg, transparent 75%, #161e2e 75%),
                linear-gradient(-45deg, transparent 75%, #161e2e 75%);
            background-size: 20px 20px;
            background-position: 0 0, 0 10px, 10px -10px, -10px 0;
            background-color: #0f1523;
            border: 2px solid var(--border-light);
            border-radius: 6px;
            cursor: crosshair;
            touch-action: none;
            user-select: none;
        }
        .canvas-stack canvas {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            image-rendering: pixelated;
        }
        #pixelGridCanvas {
            pointer-events: none;
        }
        .pixel-tools-row {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            justify-content: center;
            width: 100%;
        }
        .tool-btn {
            padding: 6px 10px;
            border-radius: 7px;
            border: 1px solid var(--border-light);
            background: var(--bg-card);
            color: var(--text-secondary);
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.14s;
        }
        .tool-btn:hover { color: var(--text-primary); background: var(--bg-hover); }
        .tool-btn.active {
            background: var(--accent);
            border-color: var(--accent);
            color: #fff;
        }
        .palette-bar {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            align-items: center;
            justify-content: center;
            width: 100%;
        }
        .color-swatch {
            width: 24px;
            height: 24px;
            border-radius: 6px;
            border: 2px solid rgba(255, 255, 255, 0.18);
            cursor: pointer;
            transition: transform 0.12s;
        }
        .color-swatch:hover { transform: scale(1.12); }
        .color-swatch.active { border-color: #fff; box-shadow: 0 0 0 2px var(--accent); }
        .color-picker-input {
            width: 36px;
            height: 28px;
            padding: 2px;
            border-radius: 6px;
            cursor: pointer;
        }
        .preview-strip {
            display: flex;
            align-items: center;
            justify-content: space-between;
            width: 100%;
            background: var(--bg-panel);
            border: 1px solid var(--border);
            border-radius: var(--radius-sm);
            padding: 8px 12px;
        }
        .preview-boxes {
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .preview-box-lg {
            width: 48px;
            height: 48px;
            background: #0b0f19;
            border: 1px solid var(--border-light);
            border-radius: 6px;
            display: grid;
            place-items: center;
        }
        .preview-box-lg img { width: 42px; height: 42px; image-rendering: pixelated; }
        .preview-box-sm {
            width: 24px;
            height: 24px;
            background: #0b0f19;
            border: 1px solid var(--border-light);
            border-radius: 4px;
            display: grid;
            place-items: center;
        }
        .preview-box-sm img { width: 16px; height: 16px; image-rendering: pixelated; }

        /* Pagination */
        .pagination {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-top: 14px;
            font-size: 12.5px;
            color: var(--text-secondary);
        }
        .pagination-controls { display: flex; gap: 6px; }

        /* Modals */
        .modal-backdrop {
            position: fixed;
            inset: 0;
            background: rgba(5, 8, 16, 0.78);
            backdrop-filter: blur(4px);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 1000;
            padding: 16px;
        }
        .modal {
            width: 100%;
            max-width: 560px;
            max-height: 92vh;
            overflow-y: auto;
            background: var(--bg-panel);
            border: 1px solid var(--border-light);
            border-radius: 14px;
            box-shadow: var(--shadow);
        }
        .modal-header {
            padding: 16px 20px;
            border-bottom: 1px solid var(--border);
            display: flex;
            align-items: center;
            justify-content: space-between;
        }
        .modal-header h3 { font-size: 16px; font-weight: 700; }
        .modal-close {
            background: transparent;
            border: none;
            color: var(--text-secondary);
            font-size: 20px;
            cursor: pointer;
            padding: 2px 6px;
        }
        .modal-close:hover { color: var(--text-primary); }
        .modal-body { padding: 20px; }
        .modal-footer {
            padding: 14px 20px;
            border-top: 1px solid var(--border);
            display: flex;
            justify-content: flex-end;
            gap: 10px;
        }

        /* Toast Notifications */
        .toast-container {
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 2000;
            display: flex;
            flex-direction: column;
            gap: 10px;
            max-width: 360px;
        }
        .toast {
            padding: 12px 16px;
            border-radius: 10px;
            font-size: 13px;
            font-weight: 600;
            box-shadow: var(--shadow);
            border: 1px solid var(--border-light);
            background: var(--bg-card);
            color: var(--text-primary);
            animation: slideIn 0.2s ease-out;
        }
        .toast-success { border-color: rgba(16, 185, 129, 0.6); background: #064e3b; color: #d1fae5; }
        .toast-error { border-color: rgba(244, 63, 94, 0.6); background: #4c0519; color: #ffe4e6; }
        .toast-info { border-color: rgba(56, 189, 248, 0.6); background: #0c4a6e; color: #e0f2fe; }
        @keyframes slideIn {
            from { opacity: 0; transform: translateX(20px); }
            to { opacity: 1; transform: translateX(0); }
        }

        .rate-input {
            width: 96px;
            padding: 6px 8px;
            text-align: right;
        }
        .checkbox-inline {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            cursor: pointer;
            font-size: 13px;
            color: var(--text-primary);
            margin-bottom: 0;
        }
        .checkbox-inline input[type="checkbox"] {
            width: 16px;
            height: 16px;
            accent-color: var(--accent);
        }

        /* News Rich Editor */
        .news-studio-grid {
            display: grid;
            grid-template-columns: minmax(360px, 520px) 1fr;
            gap: 20px;
            align-items: start;
        }
        .news-editor-toolbar {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            padding: 8px;
            background: var(--bg-card);
            border: 1px solid var(--border);
            border-bottom: none;
            border-radius: var(--radius-sm) var(--radius-sm) 0 0;
        }
        .news-editor-area {
            min-height: 240px;
            max-height: 440px;
            overflow-y: auto;
            padding: 14px;
            background: var(--bg-input);
            border: 1px solid var(--border);
            border-radius: 0 0 var(--radius-sm) var(--radius-sm);
            color: var(--text-primary);
            line-height: 1.65;
            font-size: 14px;
            outline: none;
        }
        .news-editor-area:focus {
            border-color: var(--accent);
            box-shadow: 0 0 0 3px var(--accent-glow);
        }
        .news-editor-area a {
            color: var(--sky);
            text-decoration: underline;
        }
        .news-editor-area img {
            max-width: 100%;
            height: auto;
            border-radius: 8px;
            margin: 8px 0;
            border: 1px solid var(--border-light);
            display: block;
        }
        .news-editor-area ul, .news-editor-area ol {
            padding-left: 22px;
            margin: 6px 0;
        }
        .news-cover-preview {
            margin-top: 8px;
            border: 1px dashed var(--border-light);
            border-radius: 8px;
            padding: 8px;
            background: var(--bg-input);
            text-align: center;
        }
        .news-cover-preview img {
            max-width: 100%;
            max-height: 140px;
            border-radius: 6px;
            object-fit: cover;
        }

        .adm-ico { width: 18px; height: 18px; object-fit: contain; image-rendering: pixelated; vertical-align: middle; flex-shrink: 0; }
        .adm-ico-lg { width: 24px; height: 24px; object-fit: contain; image-rendering: pixelated; }
        .nav-item { display: flex; align-items: center; gap: 8px; }
        .nav-group-label { font-size: 10px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: var(--text-muted); padding: 10px 12px 4px; opacity: 0.78; }
        @media (max-width: 1080px) {
            .item-studio-grid { grid-template-columns: 1fr; }
            .news-studio-grid { grid-template-columns: 1fr; }
            .grid-2 { grid-template-columns: 1fr; }
        }
        @media (max-width: 820px) {
            .app-shell { flex-direction: column; }
            .sidebar { width: 100%; height: auto; position: static; }
            .sidebar-nav { flex-direction: row; flex-wrap: wrap; }
            .nav-item { width: auto; flex: 1 1 160px; }
            .main-content { padding: 16px; }
            .grid-3, .grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
    </style>
</head>
<body>
    <div id="toastContainer" class="toast-container"></div>

    <!-- Admin Login Screen -->
    <section id="loginScreen" class="login-screen <?php echo $isLoggedIn ? 'hidden' : ''; ?>">
        <div class="login-card">
            <div class="login-logo">
                <div class="pixel-badge-icon"><img src="../assets/ui/icons/ic_crown_64.png" class="adm-ico-lg" alt=""></div>
                <div>
                    <h1>Pixel Legends Online</h1>
                    <p>Admin Control Center — Phase 4</p>
                </div>
            </div>

            <div id="loginError" class="alert-error hidden"></div>

            <form id="loginForm">
                <div class="form-group">
                    <label for="loginUsername">ชื่อผู้ใช้แอดมิน (Username)</label>
                    <input type="text" id="loginUsername" name="username" autocomplete="username" placeholder="กรอกชื่อผู้ใช้" required>
                </div>
                <div class="form-group">
                    <label for="loginPassword">รหัสผ่าน (Password)</label>
                    <input type="password" id="loginPassword" name="password" autocomplete="current-password" placeholder="กรอกรหัสผ่าน" required>
                </div>
                <button type="submit" id="loginSubmitBtn" class="btn btn-primary" style="width:100%; padding:11px;">
                    เข้าสู่ระบบหลังบ้าน
                </button>
            </form>

            <div class="login-hint">
                บัญชีเริ่มต้น: <strong>admin</strong> / รหัสผ่าน: <strong>admin123</strong> (แยก Session อิสระ <code>PLO_ADMIN_SID</code>)
            </div>
        </div>
    </section>

    <!-- Authenticated Admin Workspace -->
    <div id="adminShell" class="app-shell <?php echo $isLoggedIn ? '' : 'hidden'; ?>">
        <aside class="sidebar">
            <div class="sidebar-header">
                <div class="pixel-badge-icon" style="width:38px;height:38px;"><img src="../assets/ui/icons/ic_crown_64.png" class="adm-ico-lg" alt=""></div>
                <div>
                    <h2>PIXEL LEGENDS</h2>
                    <span>Admin Control Panel</span>
                </div>
            </div>

            <nav class="sidebar-nav" id="sidebarNav">
                <div class="nav-group-label">หลัก (Core)</div>
                <button type="button" class="nav-item active" data-tab="dashboard">
                    <img src="../assets/ui/icons/ic_trophy_64.png" class="adm-ico" alt=""> ภาพรวม (Dashboard)
                </button>
                <button type="button" class="nav-item" data-tab="users">
                    <img src="../images/icon_friends.png" class="adm-ico" alt=""> ผู้เล่น &amp; ตัวละคร
                </button>
                <button type="button" class="nav-item" data-tab="items">
                    <img src="../assets/ui/icons/ic_bag_64.png" class="adm-ico" alt=""> คลังไอเทม &amp; Pixel Art
                </button>
                <button type="button" class="nav-item" data-tab="pets">
                    <img src="../assets/ui/icons/ic_pet_64.png" class="adm-ico" alt=""> จัดการสัตว์เลี้ยง (Pets)
                </button>
                <button type="button" class="nav-item" data-tab="heroes">
                    <img src="../assets/ui/icons/ic_crown_64.png" class="adm-ico" alt=""> อาชีพ &amp; คลังสกิน (Heroes)
                </button>
                <div class="nav-group-label">เนื้อหาเกม (Content)</div>
                <button type="button" class="nav-item" data-tab="dungeons">
                    <img src="../images/icon_portal.png" class="adm-ico" alt=""> ดันเจี้ยน &amp; บอส PVE
                </button>
                <button type="button" class="nav-item" data-tab="quests">
                    <img src="../assets/ui/icons/ic_quest_64.png" class="adm-ico" alt=""> จัดการภารกิจ (Quests)
                </button>
                <button type="button" class="nav-item" data-tab="rates">
                    <img src="../assets/ui/icons/ic_anvil_64.png" class="adm-ico" alt=""> สมดุล &amp; เรทตีบวก
                </button>
                <div class="nav-group-label">สื่อสาร &amp; ระบบ (System)</div>
                <button type="button" class="nav-item" data-tab="mail">
                    <img src="../assets/ui/icons/ic_mail_64.png" class="adm-ico" alt=""> ส่งจดหมาย / แจกของ (Mail)
                </button>
                <button type="button" class="nav-item" data-tab="news">
                    <img src="../assets/ui/icons/ic_bell_64.png" class="adm-ico" alt=""> ข่าวสาร (News Box)
                </button>
                <button type="button" class="nav-item" data-tab="starter">
                    <img src="../assets/ui/icons/ic_crown_64.png" class="adm-ico" alt=""> ตั้งค่าตัวละครเริ่มต้น (Starter)
                </button>
                <button type="button" class="nav-item" data-tab="system">
                    <img src="../assets/ui/icons/ic_settings_64.png" class="adm-ico" alt=""> ตั้งค่าเซิร์ฟเวอร์ &amp; Logs
                </button>
                <a href="hotspot-editor.html" class="nav-item" style="text-decoration:none;">
                    <img src="../assets/ui/icons/ic_admin_edit_64.png" class="adm-ico" alt=""> แก้ไขจุดคลิกแผนที่เมือง (Hotspots)
                </a>
            </nav>

            <div class="sidebar-footer">
                <div class="admin-profile">
                    <div>
                        <strong id="adminDisplayName">-</strong>
                        <span id="adminUsernameLabel" style="font-size:11px;color:var(--text-muted);">@-</span>
                    </div>
                    <span id="adminRoleBadge" class="role-pill">ADMIN</span>
                </div>
                <div class="sidebar-actions">
                    <a href="../" class="btn btn-outline btn-sm" title="กลับหน้าเกม"><img src="../images/icon_battle.png" class="adm-ico" alt=""> หน้าเกม</a>
                    <button type="button" id="logoutBtn" class="btn btn-danger btn-sm">ออกจากระบบ</button>
                </div>
            </div>
        </aside>

        <main class="main-content">
            <!-- TAB 1: DASHBOARD -->
            <section id="tab-dashboard" class="tab-panel">
                <div class="page-header">
                    <div>
                        <h1>ภาพรวมเซิร์ฟเวอร์ (Dashboard)</h1>
                        <p>สถิติผู้เล่น ตัวละคร ห้องประลอง และเศรษฐกิจในเกมแบบเรียลไทม์</p>
                    </div>
                    <button type="button" id="refreshDashboardBtn" class="btn btn-outline">&#8635; รีเฟรชข้อมูล</button>
                </div>

                <div class="stats-grid">
                    <div class="stat-card" style="--stat-color:#6366f1;">
                        <div class="stat-label">บัญชีผู้เล่นทั้งหมด</div>
                        <div class="stat-value" id="statTotalUsers">0</div>
                        <div class="stat-sub">ถูกแบน: <span id="statBannedUsers">0</span> บัญชี</div>
                    </div>
                    <div class="stat-card" style="--stat-color:#10b981;">
                        <div class="stat-label">ตัวละครทั้งหมด</div>
                        <div class="stat-value" id="statTotalChars">0</div>
                        <div class="stat-sub">พร้อมออกผจญภัย</div>
                    </div>
                    <div class="stat-card" style="--stat-color:#38bdf8;">
                        <div class="stat-label">ห้องประลองที่กำลังเล่นอยู่</div>
                        <div class="stat-value" id="statActiveRooms">0</div>
                        <div class="stat-sub">Arena / Duel Rooms</div>
                    </div>
                    <div class="stat-card" style="--stat-color:#a855f7;">
                        <div class="stat-label">ไอเทมในระบบ</div>
                        <div class="stat-value" id="statTotalItems">0</div>
                        <div class="stat-sub">คลังไอเทมทั้งหมด</div>
                    </div>
                    <div class="stat-card" style="--stat-color:#f59e0b;">
                        <div class="stat-label">เหรียญทองรวมทั้งเซิร์ฟเวอร์</div>
                        <div class="stat-value" id="statTotalCoins">0</div>
                        <div class="stat-sub">Gold Circulation</div>
                    </div>
                    <div class="stat-card" style="--stat-color:#f43f5e;">
                        <div class="stat-label">เพชรรวมทั้งเซิร์ฟเวอร์</div>
                        <div class="stat-value" id="statTotalGems">0</div>
                        <div class="stat-sub">Premium Gems</div>
                    </div>
                </div>

                <div class="grid-2">
                    <div class="card">
                        <div class="card-header">
                            <div class="card-title">&#127942; อันดับตัวละครเลเวลสูงสุด</div>
                        </div>
                        <div class="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>ตัวละคร</th>
                                        <th>ผู้เล่น</th>
                                        <th>Lv.</th>
                                        <th>Coins / Gems</th>
                                    </tr>
                                </thead>
                                <tbody id="dashTopCharsBody">
                                    <tr><td colspan="4" style="text-align:center;color:var(--text-muted);">กำลังโหลด...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-header">
                            <div class="card-title">&#128220; กิจกรรมแอดมินล่าสุด</div>
                        </div>
                        <div class="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>เวลา</th>
                                        <th>แอดมิน</th>
                                        <th>คำสั่ง</th>
                                        <th>เป้าหมาย</th>
                                    </tr>
                                </thead>
                                <tbody id="dashRecentLogsBody">
                                    <tr><td colspan="4" style="text-align:center;color:var(--text-muted);">กำลังโหลด...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </section>

            <!-- TAB 2: USERS & CHARACTERS -->
            <section id="tab-users" class="tab-panel hidden">
                <div class="page-header">
                    <div>
                        <h1>จัดการผู้เล่น &amp; ตัวละคร</h1>
                        <p>ค้นหาผู้เล่น แบน/ปลดแบน ปรับสเตตัสตัวละคร และเสกไอเทมเข้ากระเป๋าทันที</p>
                    </div>
                </div>

                <div class="card">
                    <div class="toolbar">
                        <input type="text" id="userSearchInput" class="search-box" placeholder="ค้นหาจาก Username, Email หรือชื่อตัวละคร...">
                        <select id="userStatusFilter" class="filter-select">
                            <option value="all">สถานะทั้งหมด</option>
                            <option value="active">ปกติ (Active)</option>
                            <option value="banned">ถูกแบน (Banned)</option>
                        </select>
                        <button type="button" id="userSearchBtn" class="btn btn-primary">&#128269; ค้นหา</button>
                    </div>

                    <div class="table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>ผู้เล่น (User)</th>
                                    <th>ตัวละคร (Character)</th>
                                    <th>สเตตัส (Stats)</th>
                                    <th>ทรัพย์สิน</th>
                                    <th>สถานะ</th>
                                    <th>จัดการ</th>
                                </tr>
                            </thead>
                            <tbody id="usersTableBody">
                                <tr><td colspan="6" style="text-align:center;color:var(--text-muted);">กำลังโหลดข้อมูล...</td></tr>
                            </tbody>
                        </table>
                    </div>

                    <div class="pagination">
                        <span id="usersPageInfo">แสดง 0 รายการ</span>
                        <div class="pagination-controls">
                            <button type="button" id="usersPrevBtn" class="btn btn-outline btn-sm">ก่อนหน้า</button>
                            <button type="button" id="usersNextBtn" class="btn btn-outline btn-sm">ถัดไป</button>
                        </div>
                    </div>
                </div>
            </section>

            <!-- TAB 3: ITEMS & PIXEL ART EDITOR -->
            <section id="tab-items" class="tab-panel hidden">
                <div class="page-header">
                    <div>
                        <h1>คลังไอเทม &amp; เครื่องมือวาด Pixel Art</h1>
                        <p>วาดสไปรท์ 16×16 หรือ 32×32 นำเข้ารูปแปลงพิกเซล หรือสุ่มสร้างไอเทมลงร้านค้าทันที</p>
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        <button type="button" id="itemResetFormBtn" class="btn btn-outline">+ สร้างไอเทมใหม่</button>
                        <button type="button" id="itemProceduralBtn" class="btn btn-purple"><img src="../assets/ui/icons/ic_admin_plus_64.png" class="adm-ico" alt=""> สุ่มสร้างไอเทมอัตโนมัติ</button>
                    </div>
                </div>

                <div class="item-studio-grid">
                    <!-- Left: Pixel Art Canvas Editor -->
                    <div class="card">
                        <div class="card-header">
                            <div class="card-title">&#127912; Pixel Art Canvas Editor</div>
                            <select id="pixelGridSize" style="width:auto;padding:5px 10px;">
                                <option value="16">16 × 16 px</option>
                                <option value="32">32 × 32 px</option>
                                <option value="64">64 × 64 px</option>
                                <option value="128" selected>128 × 128 px (Hi-Bit)</option>
                            </select>
                        </div>

                        <div class="pixel-canvas-stage">
                            <div class="canvas-stack" id="pixelCanvasStack">
                                <canvas id="pixelDrawCanvas" width="16" height="16"></canvas>
                                <canvas id="pixelGridCanvas" width="320" height="320"></canvas>
                            </div>

                            <div class="pixel-tools-row">
                                <button type="button" class="tool-btn active" data-tool="pencil" title="ดินสอ"><img src="../assets/ui/icons/ic_admin_edit_64.png" class="adm-ico" alt=""> ดินสอ</button>
                                <button type="button" class="tool-btn" data-tool="eraser" title="ยางลบ">&#9003; ยางลบ</button>
                                <button type="button" class="tool-btn" data-tool="bucket" title="ถังสี">&#129699; ถังสี</button>
                                <button type="button" class="tool-btn" data-tool="eyedropper" title="ดูดสี">&#128137; ดูดสี</button>
                                <button type="button" class="tool-btn" id="pixelMirrorBtn" title="วาดสมมาตรซ้าย-ขวา">&#8644; สมมาตร</button>
                                <button type="button" class="tool-btn active" id="pixelGridToggleBtn" title="แสดง/ซ่อนตาราง"># ตาราง</button>
                            </div>

                            <div class="pixel-tools-row">
                                <button type="button" class="tool-btn" id="pixelUndoBtn">&#8630; ย้อนกลับ</button>
                                <button type="button" class="tool-btn" id="pixelClearBtn">&#128465; ล้างกระดาน</button>
                                <label class="tool-btn" for="pixelImportInput" style="margin:0;">&#128247; นำเข้ารูปภาพ</label>
                                <input type="file" id="pixelImportInput" accept="image/*" class="hidden">
                                <button type="button" class="tool-btn" id="pixelAssetBrowserBtn">คลังสไปรท์ 128×128</button>
                            </div>
                            <div id="pixelAssetBrowserDrawer" class="hidden" style="background:rgba(15,23,42,0.8);border:1px solid rgba(56,189,248,0.35);border-radius:8px;padding:8px;margin-top:4px;">
                                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                                    <span style="font-size:11.5px;font-weight:700;color:#7dd3fc;">เลือกไฟล์ Pixel Art ในเกมมาโหลดลง Canvas</span>
                                    <button type="button" class="tool-btn" id="pixelAssetCloseBtn" style="padding:2px 8px;font-size:11px;">ปิด</button>
                                </div>
                                <div id="pixelAssetGrid" style="display:grid;grid-template-columns:repeat(auto-fill, minmax(60px, 1fr));gap:6px;max-height:175px;overflow-y:auto;"></div>
                            </div>

                            <div class="palette-bar" id="pixelPaletteBar">
                                <input type="color" id="pixelColorPicker" class="color-picker-input" value="#f59e0b" title="เลือกสีเอง">
                            </div>

                            <div class="preview-strip">
                                <div class="preview-boxes">
                                    <div class="preview-box-lg">
                                        <img id="pixelPreviewLg" alt="Preview">
                                    </div>
                                    <div class="preview-box-sm">
                                        <img id="pixelPreviewSm" alt="1x">
                                    </div>
                                    <div>
                                        <div style="font-size:12px;font-weight:700;">ตัวอย่างสไปรท์</div>
                                        <div id="pixelMetaText" style="font-size:11px;color:var(--text-muted);">16×16 Base64 PNG</div>
                                    </div>
                                </div>
                            </div>

                            <!-- Wearable Overlay Editor (128x128 Hi-Bit Paper Doll Placement) -->
                            <div id="wearableEditorSection" style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(148,163,184,0.2);">
                                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
                                    <span style="font-size:12px;font-weight:700;color:#fbbf24;">มุมมองตอนสวมใส่ (Wearable View 128×128 Hi-Bit)</span>
                                    <div style="display:flex;gap:4px;">
                                        <button type="button" class="tool-btn" id="wearGuidePresetBtn" style="padding:3px 8px;font-size:11px;">หุ่น: Legend (ช)</button>
                                        <button type="button" class="tool-btn active" id="wearGuideToggleBtn" style="padding:3px 8px;font-size:11px;">แสดงตัวละครตัวอย่าง</button>
                                    </div>
                                </div>
                                <div style="display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap;">
                                    <canvas id="wearPreviewCanvas" width="256" height="256" title="คลิกลากเพื่อย้ายตำแหน่ง • เลื่อนลูกกลิ้งเมาส์เพื่อย่อ/ขยาย" style="width:192px;height:192px;image-rendering:pixelated;background:radial-gradient(circle at 50% 50%, #1e293b 0%, #090d16 85%);border:1.5px solid #475569;border-radius:8px;flex-shrink:0;cursor:grab;touch-action:none;"></canvas>
                                    <div style="flex:1;min-width:150px;display:flex;flex-direction:column;gap:6px;">
                                        <button type="button" class="tool-btn" id="wearCopyFromIconBtn" style="justify-content:center;">ดึงรูปจากไอคอนมาสวมใส่</button>
                                        <label class="tool-btn" for="wearImportInput" style="margin:0;justify-content:center;">นำเข้ารูปสวมใส่ (128×128)</label>
                                        <input type="file" id="wearImportInput" accept="image/*" class="hidden">
                                        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;">
                                            <button type="button" class="tool-btn" data-wear-move="-4,0">←</button>
                                            <button type="button" class="tool-btn" data-wear-move="0,-4">↑</button>
                                            <button type="button" class="tool-btn" data-wear-move="0,4">↓</button>
                                            <button type="button" class="tool-btn" data-wear-move="4,0">→</button>
                                        </div>
                                        <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
                                            <button type="button" class="tool-btn" id="wearScaleDownBtn">เล็กลง (-)</button>
                                            <button type="button" class="tool-btn" id="wearScaleUpBtn">ใหญ่ขึ้น (+)</button>
                                        </div>
                                        <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
                                            <button type="button" class="tool-btn" id="wearRotLeftBtn">หมุนซ้าย 15°</button>
                                            <button type="button" class="tool-btn" id="wearRotRightBtn">หมุนขวา 15°</button>
                                        </div>
                                        <button type="button" class="tool-btn" id="wearClearBtn" style="color:#fca5a5;">ล้างรูปตอนสวมใส่</button>
                                        <div id="wearStatusText" style="font-size:11px;color:var(--text-muted);">ลากรูปบนตัวละครได้อิสระ • เลื่อนลูกกลิ้งเพื่อย่อ/ขยาย</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Right: Item Editor Form -->
                    <div class="card">
                        <div class="card-header">
                            <div class="card-title" id="itemFormTitle">&#128230; ข้อมูลไอเทมใหม่</div>
                            <span id="editingItemIdBadge" class="badge rarity-rare hidden">ID: #0</span>
                        </div>

                        <form id="itemForm">
                            <input type="hidden" id="itemIdField" value="">
                            <div class="grid-2" style="gap:12px;">
                                <div class="form-group">
                                    <label for="itemName">ชื่อไอเทม</label>
                                    <input type="text" id="itemName" required placeholder="เช่น ดาบเพลิงมังกร">
                                </div>
                                <div class="grid-2" style="gap:10px;">
                                    <div class="form-group">
                                        <label for="itemType">ประเภท (Type)</label>
                                        <select id="itemType">
                                            <option value="weapon">Weapon (อาวุธ)</option>
                                            <option value="armor">Armor (เสื้อผ้า/เกราะ)</option>
                                            <option value="helmet">Helmet (หมวก)</option>
                                            <option value="boots">Boots (รองเท้า)</option>
                                            <option value="wings">Wings (ปีก)</option>
                                            <option value="eye">Eye (ดวงตา/แว่น)</option>
                                            <option value="face">Face (ใบหน้า/หน้ากาก)</option>
                                            <option value="necklace">Necklace (สร้อยคอ)</option>
                                            <option value="bracelet">Bracelet (กำไลข้อมือ)</option>
                                            <option value="ring">Ring (แหวน)</option>
                                            <option value="accessory">Accessory (เครื่องประดับทั่วไป)</option>
                                            <option value="stone_enhance">Enhance Stone (หินตีบวก)</option>
                                            <option value="stone_socket">Socket Gem (รูน/อัญมณีหลอม)</option>
                                            <option value="pet_egg">Pet / Pet Egg (สัตว์เลี้ยง/ไข่)</option>
                                            <option value="consumable">Consumable (ยา/ยันต์กันแตก)</option>
                                            <option value="material">Material (วัตถุดิบ)</option>
                                        </select>
                                    </div>
                                    <div class="form-group">
                                        <label for="itemRarity">ความหายาก (Rarity)</label>
                                        <select id="itemRarity">
                                            <option value="common">Common (ธรรมดา)</option>
                                            <option value="uncommon">Uncommon (ไม่ธรรมดา)</option>
                                            <option value="rare">Rare (หายาก)</option>
                                            <option value="epic">Epic (มหากาพย์)</option>
                                            <option value="legendary">Legendary (ตำนาน)</option>
                                            <option value="ancient">Ancient (บรรพกาล)</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <div class="form-group">
                                <label for="itemDescription">คำอธิบายไอเทม</label>
                                <textarea id="itemDescription" rows="2" placeholder="รายละเอียดคุณสมบัติและตำนานของไอเทม..."></textarea>
                            </div>

                            <div class="grid-3" style="margin-bottom:12px;">
                                <div>
                                    <label for="itemAtk">ATK Bonus</label>
                                    <input type="number" id="itemAtk" min="0" value="0">
                                </div>
                                <div>
                                    <label for="itemDef">DEF Bonus</label>
                                    <input type="number" id="itemDef" min="0" value="0">
                                </div>
                                <div>
                                    <label for="itemHp">HP Bonus</label>
                                    <input type="number" id="itemHp" min="0" value="0">
                                </div>
                                <div>
                                    <label for="itemAgi">AGI Bonus</label>
                                    <input type="number" id="itemAgi" min="0" value="0">
                                </div>
                                <div>
                                    <label for="itemLuk">LUK Bonus</label>
                                    <input type="number" id="itemLuk" min="0" value="0">
                                </div>
                                <div>
                                    <label for="itemCrit">Crit Rate (%)</label>
                                    <input type="number" id="itemCrit" min="0" max="100" step="0.1" value="0">
                                </div>
                            </div>

                            <div class="grid-2" style="gap:12px;margin-bottom:14px;">
                                <div>
                                    <label for="itemPriceCoins">ราคา (Coins)</label>
                                    <input type="number" id="itemPriceCoins" min="0" value="100">
                                </div>
                                <div>
                                    <label for="itemPriceGems">ราคา (Gems)</label>
                                    <input type="number" id="itemPriceGems" min="0" value="0">
                                </div>
                                <div>
                                    <label for="itemMaxStack">ซ้อนสูงสุด (Max Stack)</label>
                                    <input type="number" id="itemMaxStack" min="1" max="9999" value="1">
                                </div>
                                <div>
                                    <label for="itemMaxBuyPerTx">ซื้อได้สูงสุด/ครั้ง (Max Buy)</label>
                                    <input type="number" id="itemMaxBuyPerTx" min="1" max="999" value="99">
                                </div>
                            </div>

                            <!-- Weapon Shooting & Animation Config (Visible when Type = weapon) -->
                            <div id="weaponConfigSection" style="background:rgba(15,23,42,0.55);border:1px solid rgba(251,191,36,0.35);border-radius:8px;padding:12px;margin-bottom:14px;">
                                <div style="font-size:12px;font-weight:700;color:#fbbf24;margin-bottom:10px;">การยิงและแอนิเมชันอาวุธ (Weapon Combat Config)</div>
                                <div class="grid-2" style="gap:10px;margin-bottom:10px;">
                                    <div>
                                        <label for="wpnShootStyle">รูปแบบการยิง</label>
                                        <select id="wpnShootStyle">
                                            <option value="bullet">ยิงกระสุน (ปืน/ปืนใหญ่)</option>
                                            <option value="throw_spin">ขว้างอาวุธหมุน (ดาบ/ขวาน)</option>
                                            <option value="magic_orb">ปล่อยพลังเวท (คทา/เวทมนตร์)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label for="wpnSpinSpeed">การหมุนกลางอากาศ</label>
                                        <select id="wpnSpinSpeed">
                                            <option value="0">ไม่หมุน (0°/เฟรม)</option>
                                            <option value="10">หมุนช้า (10°/เฟรม)</option>
                                            <option value="20">หมุนปานกลาง (20°/เฟรม)</option>
                                            <option value="35">หมุนเร็ว (35°/เฟรม)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label for="wpnTrailEffect">เอฟเฟกต์ระหว่างบิน (Trail)</label>
                                        <select id="wpnTrailEffect">
                                            <option value="smoke_sparks">ควันและประกายไฟ</option>
                                            <option value="slash_sparks">ประกายแสงคมดาบ/ขวาน</option>
                                            <option value="arcane_sparkles">ละอองแสงเวทมนตร์สีฟ้า</option>
                                            <option value="flame_trail">เปลวไฟลุกโชน</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label for="wpnImpactEffect">เอฟเฟกต์ระเบิด (Impact)</label>
                                        <select id="wpnImpactEffect">
                                            <option value="standard">ระเบิดมาตรฐาน</option>
                                            <option value="heavy_crater">ระเบิดหลุมยักษ์ (Radius 1.8x)</option>
                                            <option value="deep_slash">เจาะหลุมลึก + แรง (DMG 1.3x)</option>
                                            <option value="arcane_wave">คลื่นพลังเวทสีฟ้าวงกว้าง</option>
                                            <option value="flame_burst">ระเบิดเพลิงกระจายไฟ</option>
                                        </select>
                                    </div>
                                </div>
                                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
                                    <img id="wpnBulletPreview" src="../assets/sprites/weapons/cannon_bullet.png" alt="" style="width:36px;height:36px;image-rendering:pixelated;background:#090d16;border:1px solid #475569;border-radius:4px;padding:2px;">
                                    <button type="button" class="tool-btn" id="wpnCopyIconBulletBtn">ใช้รูปไอเทมเป็นกระสุน</button>
                                    <label class="tool-btn" for="wpnBulletImportInput" style="margin:0;">นำเข้ารูปกระสุน</label>
                                    <input type="file" id="wpnBulletImportInput" accept="image/*" class="hidden">
                                    <button type="button" class="tool-btn" id="wpnClearBulletBtn">ใช้กระสุนมาตรฐาน</button>
                                </div>
                                <label class="checkbox-inline" style="font-size:12px;">
                                    <input type="checkbox" id="wpnHideHand"> ซ่อนอาวุธในมือระหว่างบิน (เหมาะกับการขว้างดาบ/ขวาน)
                                </label>
                            </div>

                            <div style="display:flex;gap:20px;flex-wrap:wrap;margin-bottom:18px;">
                                <label class="checkbox-inline">
                                    <input type="checkbox" id="itemTradeable" checked> แลกเปลี่ยนได้ (Tradeable)
                                </label>
                                <label class="checkbox-inline">
                                    <input type="checkbox" id="itemShopVisible" checked> แสดงในร้านค้าในเกม
                                </label>
                            </div>

                            <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
                                <button type="button" id="itemCancelEditBtn" class="btn btn-outline hidden">ยกเลิกการแก้ไข</button>
                                <button type="submit" id="itemSaveBtn" class="btn btn-success">&#128190; บันทึกไอเทม &amp; รูป Pixel Art</button>
                            </div>
                        </form>
                    </div>
                </div>

                <!-- Item Catalog List -->
                <div class="card">
                    <div class="card-header">
                        <div class="card-title">&#128450; รายการไอเทมทั้งหมดในระบบ</div>
                    </div>

                    <div class="toolbar">
                        <input type="text" id="itemSearchInput" class="search-box" placeholder="ค้นหาชื่อไอเทมหรือคำอธิบาย...">
                        <select id="itemFilterType" class="filter-select">
                            <option value="">ทุกประเภท</option>
                            <option value="weapon">Weapon (อาวุธ)</option>
                            <option value="armor">Armor (เกราะ/ชุด)</option>
                            <option value="helmet">Helmet (หมวก)</option>
                            <option value="boots">Boots (รองเท้า)</option>
                            <option value="wings">Wings (ปีก)</option>
                            <option value="eye">Eye (แว่น/ตา)</option>
                            <option value="face">Face (หน้ากาก)</option>
                            <option value="necklace">Necklace (สร้อยคอ)</option>
                            <option value="bracelet">Bracelet (กำไล)</option>
                            <option value="ring">Ring (แหวน)</option>
                            <option value="accessory">Accessory</option>
                            <option value="stone_enhance">หินตีบวก (Enhance)</option>
                            <option value="stone_socket">อัญมณี (Gem/Socket)</option>
                            <option value="pet_egg">สัตว์เลี้ยง (Pet Slot)</option>
                            <option value="consumable">Consumable</option>
                            <option value="material">Material</option>
                        </select>
                        <select id="itemFilterRarity" class="filter-select">
                            <option value="">ทุกระดับ</option>
                            <option value="common">Common</option>
                            <option value="uncommon">Uncommon</option>
                            <option value="rare">Rare</option>
                            <option value="epic">Epic</option>
                            <option value="legendary">Legendary</option>
                            <option value="ancient">Ancient</option>
                        </select>
                        <button type="button" id="itemSearchBtn" class="btn btn-primary">&#128269; กรอง</button>
                    </div>

                    <div class="table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>ID / สไปรท์</th>
                                    <th>ชื่อไอเทม</th>
                                    <th>ประเภท / ระดับ</th>
                                    <th>โบนัสสเตตัส</th>
                                    <th>ราคา</th>
                                    <th>จัดการ</th>
                                </tr>
                            </thead>
                            <tbody id="itemsTableBody">
                                <tr><td colspan="6" style="text-align:center;color:var(--text-muted);">กำลังโหลดคลังไอเทม...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>

            <!-- TAB 4: ENHANCEMENT RATES -->
            <section id="tab-rates" class="tab-panel hidden">
                <div class="page-header">
                    <div>
                        <h1>ปรับสมดุล &amp; เรทตีบวก (+0 ถึง +14)</h1>
                        <p>กำหนดโอกาสสำเร็จ ลดขั้น แตกสลาย และค่าใช้จ่ายเหรียญทองต่อระดับตีบวกแบบเรียลไทม์</p>
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        <button type="button" id="resetRatesBtn" class="btn btn-outline">&#8634; รีเซ็ตค่ามาตรฐาน</button>
                        <button type="button" id="saveRatesBtn" class="btn btn-primary">&#128190; บันทึกเรทตีบวกทั้งหมด</button>
                    </div>
                </div>

                <div class="card">
                    <div class="table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>ระดับปัจจุบัน</th>
                                    <th>สำเร็จ (Success %)</th>
                                    <th>ลดขั้น (Downgrade %)</th>
                                    <th>แตกสลาย (Break %)</th>
                                    <th>คงเดิม (Keep %)</th>
                                    <th>ค่าตีบวก (Coins)</th>
                                    <th>ความถูกต้อง</th>
                                </tr>
                            </thead>
                            <tbody id="ratesTableBody">
                                <tr><td colspan="7" style="text-align:center;color:var(--text-muted);">กำลังโหลดตารางเรทตีบวก...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>

            <!-- TAB 5: SERVER CONFIG & AUDIT LOGS -->
            <section id="tab-system" class="tab-panel hidden">
                <div class="page-header">
                    <div>
                        <h1>ตั้งค่าเซิร์ฟเวอร์ &amp; บันทึกการทำงานแอดมิน</h1>
                        <p>ควบคุมค่าตัวคูณเซิร์ฟเวอร์ โหมดปิดปรับปรุง ประกาศ MOTD และตรวจสอบ Audit Logs</p>
                    </div>
                </div>

                <div class="grid-2" style="grid-template-columns: minmax(320px, 430px) 1fr;">
                    <div class="card">
                        <div class="card-header">
                            <div class="card-title"><img src="../assets/ui/icons/ic_settings_64.png" class="adm-ico" alt=""> ตั้งค่าเซิร์ฟเวอร์ (server_config)</div>
                        </div>
                        <form id="serverConfigForm">
                            <div class="form-group">
                                <label for="cfgServerName">ชื่อเซิร์ฟเวอร์ (server_name)</label>
                                <input type="text" id="cfgServerName" required>
                            </div>
                            <div class="form-group">
                                <label for="cfgMaintenanceMode">โหมดปิดปรับปรุง (maintenance_mode)</label>
                                <select id="cfgMaintenanceMode">
                                    <option value="0">เปิดให้บริการปกติ (Online)</option>
                                    <option value="1">ปิดปรับปรุงเซิร์ฟเวอร์ (Maintenance Mode)</option>
                                </select>
                            </div>
                            <div class="grid-2" style="gap:12px;">
                                <div class="form-group">
                                    <label for="cfgExpRate">ตัวคูณ EXP (exp_rate)</label>
                                    <input type="number" id="cfgExpRate" step="0.1" min="0.1" max="100" value="1.0">
                                </div>
                                <div class="form-group">
                                    <label for="cfgGoldRate">ตัวคูณ Gold (gold_rate)</label>
                                    <input type="number" id="cfgGoldRate" step="0.1" min="0.1" max="100" value="1.0">
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="cfgMotd">ประกาศหน้าเกม (motd)</label>
                                <textarea id="cfgMotd" rows="3"></textarea>
                            </div>
                            <div class="form-group">
                                <label for="cfgGeminiKey">Gemini API Key (gemini_api_key)</label>
                                <div style="display:flex;gap:8px;">
                                    <input type="password" id="cfgGeminiKey" placeholder="AIza...">
                                    <button type="button" id="toggleGeminiKeyBtn" class="btn btn-outline btn-sm">แสดง</button>
                                </div>
                            </div>
                            <button type="submit" id="saveConfigBtn" class="btn btn-primary" style="width:100%;">
                                &#128190; บันทึกการตั้งค่าเซิร์ฟเวอร์
                            </button>
                        </form>
                    </div>

                    <div class="card">
                        <div class="card-header">
                            <div class="card-title">&#128203; บันทึกการทำงานแอดมิน (admin_logs)</div>
                            <button type="button" id="refreshLogsBtn" class="btn btn-outline btn-sm">&#8635; รีเฟรช</button>
                        </div>

                        <div class="toolbar">
                            <input type="text" id="logsSearchInput" class="search-box" placeholder="ค้นหาชื่อแอดมิน, action, หรือรายละเอียด...">
                            <select id="logsActionFilter" class="filter-select">
                                <option value="">ทุกคำสั่ง</option>
                            </select>
                            <button type="button" id="logsFilterBtn" class="btn btn-primary btn-sm">ค้นหา</button>
                        </div>

                        <div class="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>เวลา</th>
                                        <th>แอดมิน</th>
                                        <th>การกระทำ</th>
                                        <th>เป้าหมาย</th>
                                        <th>รายละเอียด</th>
                                    </tr>
                                </thead>
                                <tbody id="logsTableBody">
                                    <tr><td colspan="5" style="text-align:center;color:var(--text-muted);">กำลังโหลดประวัติ...</td></tr>
                                </tbody>
                            </table>
                        </div>

                        <div class="pagination">
                            <span id="logsPageInfo">แสดง 0 รายการ</span>
                            <div class="pagination-controls">
                                <button type="button" id="logsPrevBtn" class="btn btn-outline btn-sm">ก่อนหน้า</button>
                                <button type="button" id="logsNextBtn" class="btn btn-outline btn-sm">ถัดไป</button>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- TAB 6: NEWS BOX MANAGEMENT -->
            <section id="tab-news" class="tab-panel hidden">
                <div class="page-header">
                    <div>
                        <h1>จัดการข่าวสารหน้าแรก (News Box)</h1>
                        <p>หัวข้อข่าวจะแสดงใน News Box หน้าแรก และเมื่อผู้เล่นคลิกจะเปิดอ่านข้อความ รูปภาพ และลิงก์ในหน้าข่าว (ไม่มีช่องคอมเมนต์)</p>
                    </div>
                    <div style="display:flex; gap:8px;">
                        <a href="../board.html" target="_blank" rel="noopener" class="btn btn-outline">&#128172; ดูหน้าเว็บบอร์ด</a>
                        <button type="button" id="newNewsBtn" class="btn btn-primary">+ เขียนข่าวใหม่</button>
                    </div>
                </div>

                <div class="news-studio-grid">
                    <div class="card">
                        <div class="card-header">
                            <div class="card-title" id="newsFormHeading">&#128221; สร้าง / แก้ไขข่าวสาร</div>
                            <button type="button" id="resetNewsFormBtn" class="btn btn-outline btn-sm">ล้างฟอร์ม</button>
                        </div>
                        <form id="newsForm">
                            <input type="hidden" id="newsIdField" value="0">
                            <div class="form-group">
                                <label for="newsTitleInput">หัวข้อข่าว (แสดงใน News Box หน้าแรก)</label>
                                <input type="text" id="newsTitleInput" maxlength="255" placeholder="เช่น อัปเดตแพทช์ 1.2 กิจกรรมล่าบอส!" required>
                            </div>

                            <div class="grid-2">
                                <div class="form-group">
                                    <label for="newsCategoryInput">หมวดหมู่ข่าว</label>
                                    <select id="newsCategoryInput">
                                        <option value="announcement">ประกาศทั่วไป</option>
                                        <option value="event">กิจกรรม (Event)</option>
                                        <option value="patch">อัปเดตแพทช์</option>
                                        <option value="maintenance">ปิดปรับปรุง</option>
                                    </select>
                                </div>
                                <div class="form-group" style="display:flex; flex-direction:column; justify-content:flex-end; gap:8px;">
                                    <label class="checkbox-inline">
                                        <input type="checkbox" id="newsPinnedInput"> ปักหมุดด้านบนสุด
                                    </label>
                                    <label class="checkbox-inline">
                                        <input type="checkbox" id="newsPublishedInput" checked> เผยแพร่ขึ้นหน้าแรก
                                    </label>
                                </div>
                            </div>

                            <div class="form-group">
                                <label for="newsCoverInput">รูปภาพปกข่าว (URL หรืออัปโหลดไฟล์)</label>
                                <div style="display:flex; gap:8px; align-items:center;">
                                    <input type="text" id="newsCoverInput" placeholder="https://... หรือ uploads/news/...">
                                    <label for="newsCoverFileInput" class="btn btn-outline btn-sm" style="margin:0; cursor:pointer; flex-shrink:0;">อัปโหลดรูปปก</label>
                                    <input type="file" id="newsCoverFileInput" accept="image/png,image/jpeg,image/gif,image/webp" class="hidden">
                                </div>
                                <div id="newsCoverPreview" class="news-cover-preview hidden">
                                    <img id="newsCoverPreviewImg" src="" alt="Cover Preview">
                                </div>
                            </div>

                            <div class="form-group">
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                                    <label style="margin:0;">เนื้อหาข่าว (รองรับข้อความ รูปภาพ และฝังลิงก์)</label>
                                    <button type="button" id="toggleNewsHtmlBtn" class="btn btn-outline btn-sm" style="padding:3px 8px; font-size:11px;">&lt;/&gt; โหมด HTML</button>
                                </div>
                                <div class="news-editor-toolbar" id="newsEditorToolbar">
                                    <button type="button" class="btn btn-outline btn-sm" data-cmd="bold" title="ตัวหนา"><b>B</b></button>
                                    <button type="button" class="btn btn-outline btn-sm" data-cmd="italic" title="ตัวเอียง"><i>I</i></button>
                                    <button type="button" class="btn btn-outline btn-sm" data-cmd="formatBlock" data-val="H2" title="หัวข้อย่อย">H2</button>
                                    <button type="button" class="btn btn-outline btn-sm" data-cmd="insertUnorderedList" title="รายการ">• รายการ</button>
                                    <button type="button" id="newsInsertLinkBtn" class="btn btn-primary btn-sm">&#128279; ฝังลิงก์ในข้อความ</button>
                                    <button type="button" id="newsInsertImgBtn" class="btn btn-success btn-sm">&#128444; แทรกรูปในเนื้อหา</button>
                                </div>
                                <div id="newsContentEditor" class="news-editor-area" contenteditable="true" data-placeholder="พิมพ์รายละเอียดข่าวสาร แทรกรูปภาพ หรือฝังลิงก์ได้ที่นี่..."></div>
                                <textarea id="newsContentSource" rows="10" class="hidden" style="border-radius:0 0 8px 8px; font-family:monospace;"></textarea>
                            </div>

                            <button type="submit" id="saveNewsBtn" class="btn btn-primary" style="width:100%;">
                                &#128190; บันทึกและเผยแพร่ข่าวสาร
                            </button>
                        </form>
                    </div>

                    <div class="card">
                        <div class="card-header">
                            <div class="card-title">&#128240; รายการข่าวสารทั้งหมด</div>
                            <button type="button" id="refreshNewsBtn" class="btn btn-outline btn-sm">&#8635; รีเฟรช</button>
                        </div>

                        <div class="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>หัวข้อข่าว</th>
                                        <th>หมวดหมู่</th>
                                        <th>สถานะ</th>
                                        <th>ผู้ชม</th>
                                        <th>จัดการ</th>
                                    </tr>
                                </thead>
                                <tbody id="newsTableBody">
                                    <tr><td colspan="5" style="text-align:center;color:var(--text-muted);">กำลังโหลดข่าวสาร...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Tab: Dungeons & Boss CMS -->
            <section id="tab-dungeons" class="tab-panel hidden">
                <div class="topbar">
                    <div>
                        <h1>จัดการดันเจี้ยนและบอส PVE (Dungeon &amp; Boss CMS)</h1>
                        <p>แก้ไขค่าพลังบอส 13 ด่านหลัก สกิลบอส และสร้างด่านกิจกรรมพิเศษ</p>
                    </div>
                </div>
                <div id="dungeonAdminMount"></div>
            </section>

            <!-- Tab: Dynamic Quest Manager -->
            <section id="tab-quests" class="tab-panel hidden">
                <div class="topbar">
                    <div>
                        <h1>จัดการภารกิจ &amp; รางวัล (Dynamic Quest CMS)</h1>
                        <p>เพิ่ม แก้ไข เปิด/ปิดภารกิจรายวัน ภารกิจหลัก และกิจกรรม พร้อมระบบสุ่มไอเทมรางวัล</p>
                    </div>
                </div>
                <div id="questAdminMount"></div>
            </section>

            <!-- Tab: Mail Broadcast -->
            <section id="tab-mail" class="tab-panel hidden">
                <div class="topbar">
                    <div>
                        <h1>ส่งจดหมาย / แจกของรางวัล (Mail Broadcast)</h1>
                        <p>ส่งจดหมายชดเชยหรือแจก Gold / Diamond / ไอเทมตีบวก ให้ผู้เล่นรายบุคคลหรือทั้งเซิร์ฟเวอร์</p>
                    </div>
                </div>
                <div id="mailAdminMount"></div>
            </section>

            <!-- Tab: Pet & Companion Pixel Art Manager -->
            <section id="tab-pets" class="tab-panel hidden">
                <div class="topbar">
                    <div>
                        <h1>จัดการสัตว์เลี้ยง &amp; Pixel Art คู่หู (Pet Manager)</h1>
                        <p>อัปโหลดหรือผูกไฟล์สไปรท์ 128×128 จาก Free Buff ใน assets/sprites/pets/ และตั้งค่าสเตตัส/ราคาขายในเกม</p>
                    </div>
                </div>
                <div id="petAdminMount"></div>
            </section>

            <!-- Tab: Starter Character Configuration -->
            <section id="tab-starter" class="tab-panel hidden">
                <div class="topbar">
                    <div>
                        <h1>ตั้งค่าตัวละครเริ่มต้น (Starter Character Config)</h1>
                        <p>กำหนดเลเวล VIP เหรียญทอง เพชร อุปกรณ์สวมใส่ 5 ช่อง ไอเทมในกระเป๋า สัตว์เลี้ยง และจดหมายต้อนรับสำหรับผู้เล่นใหม่และ Guest Play</p>
                    </div>
                </div>
                <div id="starterAdminMount"></div>
            </section>
            <!-- TAB: HEROES & SKINS CMS -->
            <section class="tab-panel" id="tab-heroes">
                <div class="panel-card">
                    <h2 style="color:#fde047;margin-bottom:10px;">จัดการอาชีพ 5 สาย &amp; คลังสกิน (Heroes &amp; Skins CMS)</h2>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
                        <div style="background:rgba(15,8,34,0.6);padding:12px;border-radius:8px;border:1px solid rgba(245,197,66,0.3);">
                            <h3 style="color:#fbbf24;margin-bottom:8px;">ปลดล็อกสกินให้ผู้เล่น</h3>
                            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                                <input type="text" id="admHeroCharName" placeholder="ชื่อตัวละคร (เช่น iTle)" class="form-input" style="flex:1;">
                                <select id="admHeroSkinId" class="form-input">
                                    <option value="skin_01">skin_01 (Hallokin)</option>
                                    <option value="skin_02">skin_02 (Emerald Mystic)</option>
                                    <option value="skin_03">skin_03 (Crimson Mystic)</option>
                                    <option value="skin_04">skin_04 (Royal Guardian)</option>
                                    <option value="skin_06">skin_06 (Solar Hero)</option>
                                    <option value="skin_09">skin_09 (Frost Archmage)</option>
                                    <option value="skin_11">skin_11 (Celestial Cleric)</option>
                                    <option value="skin_13">skin_13 (Blood Moon)</option>
                                    <option value="skin_16">skin_16 (Gold Queen)</option>
                                </select>
                                <button type="button" class="btn-primary" onclick="admGrantHeroSkin()">ปลดล็อกสกิน</button>
                            </div>
                        </div>
                        <div style="background:rgba(15,8,34,0.6);padding:12px;border-radius:8px;border:1px solid rgba(245,197,66,0.3);">
                            <h3 style="color:#fbbf24;margin-bottom:8px;">ตั้งค่าตัวคูณสกิล &amp; ราคาสกิน (JSON)</h3>
                            <textarea id="admHeroCmsJson" rows="6" class="form-input" style="width:100%;font-family:monospace;font-size:12px;"></textarea>
                            <div style="margin-top:8px;display:flex;gap:8px;align-items:center;">
                                <button type="button" class="btn-secondary" onclick="admLoadHeroCms()">โหลดค่าปัจจุบัน</button>
                                <button type="button" class="btn-primary" onclick="admSaveHeroCms()">บันทึกการตั้งค่า</button>
                                <span id="admHeroMsg" style="font-size:12px;color:#4ade80;"></span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
            <script>
            function admSetHeroMsg(txt, err){ const el = document.getElementById('admHeroMsg'); if(el){ el.style.color = err ? '#f87171' : '#4ade80'; el.textContent = txt; } }
            async function admLoadHeroCms(){
              const r = await fetch('api/heroes.php?action=get', {credentials:'include'});
              const d = await r.json();
              if (d && d.ok){ document.getElementById('admHeroCmsJson').value = JSON.stringify(d.cms, null, 2); admSetHeroMsg('โหลดค่าล่าสุดแล้ว'); }
            }
            async function admSaveHeroCms(){
              try {
                const cms = JSON.parse(document.getElementById('admHeroCmsJson').value);
                const r = await fetch('api/heroes.php?action=save', {method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({cms})});
                const d = await r.json();
                admSetHeroMsg(d.message || d.error || 'บันทึกแล้ว', !d.ok);
              } catch(e){ admSetHeroMsg('JSON ไม่ถูกต้อง: ' + e.message, true); }
            }
            async function admGrantHeroSkin(){
              const character_name = document.getElementById('admHeroCharName').value.trim();
              const skin_id = document.getElementById('admHeroSkinId').value;
              const r = await fetch('api/heroes.php?action=grant_skin', {method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({character_name, skin_id})});
              const d = await r.json();
              admSetHeroMsg(d.message || d.error || 'สำเร็จ', !d.ok);
            }
            </script>
        </main>
    </div>

    <!-- Modal: Edit Character -->
    <div id="editCharModal" class="modal-backdrop hidden">
        <div class="modal">
            <div class="modal-header">
                <h3><img src="../assets/ui/icons/ic_admin_edit_64.png" class="adm-ico" alt=""> แก้ไขข้อมูลตัวละคร: <span id="editCharTitleName">-</span></h3>
                <button type="button" class="modal-close" data-close-modal="editCharModal">&times;</button>
            </div>
            <form id="editCharForm">
                <div class="modal-body">
                    <input type="hidden" id="editCharId">
                    <div class="grid-3">
                        <div class="form-group">
                            <label for="editCharLevel">Level เป้าหมาย</label>
                            <input type="number" id="editCharLevel" min="1" max="999" required>
                        </div>
                        <div class="form-group">
                            <label for="editCharExp">EXP ปัจจุบัน</label>
                            <input type="number" id="editCharExp" min="0" value="0">
                        </div>
                        <div class="form-group">
                            <label for="editCharAddExp">+เติม EXP เพิ่ม</label>
                            <input type="number" id="editCharAddExp" min="0" value="0" placeholder="เช่น 5000">
                        </div>
                    </div>
                    <div id="editCharExpHint" style="font-size:11.5px;color:#7dd3fc;background:rgba(14,165,233,0.1);border:1px solid rgba(56,189,248,0.3);border-radius:6px;padding:6px 10px;margin:-4px 0 10px;">
                        เมื่อเพิ่ม Level ระบบจะคำนวณและเติม EXP ให้เลื่อนระดับถึงเลเวลที่กำหนดอัตโนมัติ (หรือกรอก "+เติม EXP เพิ่ม" เพื่อให้เลเวลอัปตามจริง)
                    </div>
                    <div class="grid-2">
                        <div class="form-group">
                            <label for="editCharHp">HP</label>
                            <input type="number" id="editCharHp" min="0" required>
                        </div>
                        <div class="form-group">
                            <label for="editCharMaxHp">Max HP</label>
                            <input type="number" id="editCharMaxHp" min="1" required>
                        </div>
                    </div>
                    <div class="grid-4">
                        <div class="form-group">
                            <label for="editCharAtk">ATK</label>
                            <input type="number" id="editCharAtk" min="0" required>
                        </div>
                        <div class="form-group">
                            <label for="editCharDef">DEF</label>
                            <input type="number" id="editCharDef" min="0" required>
                        </div>
                        <div class="form-group">
                            <label for="editCharAgi">AGI</label>
                            <input type="number" id="editCharAgi" min="0" required>
                        </div>
                        <div class="form-group">
                            <label for="editCharLuk">LUK</label>
                            <input type="number" id="editCharLuk" min="0" required>
                        </div>
                    </div>
                    <div class="grid-2">
                        <div class="form-group">
                            <label for="editCharCoins">เหรียญทอง (Coins)</label>
                            <input type="number" id="editCharCoins" min="0" required>
                        </div>
                        <div class="form-group">
                            <label for="editCharGems">เพชร (Gems)</label>
                            <input type="number" id="editCharGems" min="0" required>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-outline" data-close-modal="editCharModal">ยกเลิก</button>
                    <button type="submit" class="btn btn-primary">บันทึกข้อมูลตัวละคร</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Modal: Give Item -->
    <div id="giveItemModal" class="modal-backdrop hidden">
        <div class="modal">
            <div class="modal-header">
                <h3>&#127873; ส่งไอเทมเข้าตัวละคร: <span id="giveItemCharName">-</span></h3>
                <button type="button" class="modal-close" data-close-modal="giveItemModal">&times;</button>
            </div>
            <form id="giveItemForm">
                <div class="modal-body">
                    <input type="hidden" id="giveItemCharId">
                    <div class="form-group">
                        <label for="giveItemSelect">เลือกไอเทมที่ต้องการเสก</label>
                        <select id="giveItemSelect" required></select>
                    </div>
                    <div class="grid-2">
                        <div class="form-group">
                            <label for="giveItemQty">จำนวน (Quantity)</label>
                            <input type="number" id="giveItemQty" min="1" max="9999" value="1" required>
                        </div>
                        <div class="form-group">
                            <label for="giveItemEnhance">ระดับตีบวก (+0 ถึง +15)</label>
                            <input type="number" id="giveItemEnhance" min="0" max="15" value="0" required>
                        </div>
                    </div>
                    <div style="margin-top:8px;">
                        <label>ไอเทมปัจจุบันในกระเป๋าตัวละคร (ซิงค์กับ inventory_json)</label>
                        <div id="giveItemCurrentInv" style="max-height:170px;overflow-y:auto;background:var(--bg-input);border:1px solid var(--border);border-radius:8px;padding:10px;font-size:12px;color:var(--text-secondary);">
                            กำลังโหลด...
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-outline" data-close-modal="giveItemModal">ปิด</button>
                    <button type="submit" class="btn btn-success"><img src="../assets/ui/icons/ic_mail_64.png" class="adm-ico" alt=""> ส่งไอเทมเข้ากระเป๋าทันที</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Modal: Ban User -->
    <div id="banUserModal" class="modal-backdrop hidden">
        <div class="modal" style="max-width:460px;">
            <div class="modal-header">
                <h3>&#128683; แบนผู้เล่น: <span id="banModalUsername">-</span></h3>
                <button type="button" class="modal-close" data-close-modal="banUserModal">&times;</button>
            </div>
            <form id="banUserForm">
                <div class="modal-body">
                    <input type="hidden" id="banModalUserId">
                    <div class="form-group">
                        <label for="banReasonInput">ระบุเหตุผลการแบน</label>
                        <textarea id="banReasonInput" rows="3" required placeholder="เช่น ใช้โปรแกรมช่วยเล่น / ปั่นป่วนผู้เล่นอื่น"></textarea>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button type="button" class="btn btn-outline btn-sm ban-preset" data-reason="ใช้โปรแกรมช่วยเล่นหรือบอท (Cheating/Botting)">ใช้โปร/บอท</button>
                        <button type="button" class="btn btn-outline btn-sm ban-preset" data-reason="ใช้คำหยาบคายหรือคุกคามผู้เล่นอื่น">คำหยาบ/คุกคาม</button>
                        <button type="button" class="btn btn-outline btn-sm ban-preset" data-reason="อาศัยช่องโหว่ของระบบ (Bug Exploit)">ปั๊มของ/บั๊ก</button>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-outline" data-close-modal="banUserModal">ยกเลิก</button>
                    <button type="submit" class="btn btn-danger">ยืนยันการแบนบัญชี</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Modal: Insert Link into News -->
    <div id="insertNewsLinkModal" class="modal-backdrop hidden">
        <div class="modal" style="max-width:460px;">
            <div class="modal-header">
                <h3>&#128279; ฝังลิงก์ลงในข้อความข่าว</h3>
                <button type="button" class="modal-close" data-close-modal="insertNewsLinkModal">&times;</button>
            </div>
            <form id="insertNewsLinkForm">
                <div class="modal-body">
                    <div class="form-group">
                        <label for="newsLinkTextInput">ข้อความที่แสดง (Link Text)</label>
                        <input type="text" id="newsLinkTextInput" placeholder="เช่น คลิกดูรายละเอียดกิจกรรมที่นี่" required>
                    </div>
                    <div class="form-group">
                        <label for="newsLinkUrlInput">ลิงก์ปลายทาง (URL)</label>
                        <input type="text" id="newsLinkUrlInput" placeholder="https://... หรือ board.html" required>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-outline" data-close-modal="insertNewsLinkModal">ยกเลิก</button>
                    <button type="submit" class="btn btn-primary">แทรกลิงก์</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Modal: Insert Image into News Content -->
    <div id="insertNewsImageModal" class="modal-backdrop hidden">
        <div class="modal" style="max-width:480px;">
            <div class="modal-header">
                <h3>&#128444; แทรกรูปภาพในเนื้อหาข่าว</h3>
                <button type="button" class="modal-close" data-close-modal="insertNewsImageModal">&times;</button>
            </div>
            <form id="insertNewsImageForm">
                <div class="modal-body">
                    <div class="form-group">
                        <label for="newsInlineImgFile">อัปโหลดไฟล์รูปภาพจากเครื่อง (PNG / JPG / GIF / WebP)</label>
                        <input type="file" id="newsInlineImgFile" accept="image/png,image/jpeg,image/gif,image/webp">
                    </div>
                    <div class="form-group">
                        <label for="newsInlineImgUrl">หรือวางลิงก์รูปภาพ (Image URL)</label>
                        <input type="text" id="newsInlineImgUrl" placeholder="https://... หรือ uploads/news/...">
                    </div>
                    <div class="form-group">
                        <label for="newsInlineImgAlt">คำอธิบายรูปภาพ (ไม่บังคับ)</label>
                        <input type="text" id="newsInlineImgAlt" placeholder="ภาพกิจกรรม">
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-outline" data-close-modal="insertNewsImageModal">ยกเลิก</button>
                    <button type="submit" id="insertNewsImgConfirmBtn" class="btn btn-success">แทรกรูปภาพ</button>
                </div>
            </form>
        </div>
    </div>

    <script src="../js/dungeonConfig.js?v=boss_story_quest_v1"></script>
    <script src="js/dungeons_admin.js?v=boss_story_quest_v1"></script>
    <script src="js/quests_admin.js?v=boss_story_quest_v1"></script>
    <script src="js/mail_admin.js?v=starter_cfg_v1"></script>
    <script src="js/pets_admin.js?v=starter_cfg_v1"></script>
    <script src="js/starter_admin.js?v=starter_cfg_v1"></script>
    <script src="js/admin.js?v=starter_cfg_v1"></script>
</body>
</html>
