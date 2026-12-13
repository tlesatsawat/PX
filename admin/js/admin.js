/**
 * Pixel Legends Online - Phase 4: Admin Panel Controller & HTML5 Pixel Art Editor
 */
(function () {
    'use strict';

    const state = {
        admin: null,
        csrfToken: document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        activeTab: 'dashboard',
        usersPage: 1,
        usersTotalPages: 1,
        usersMap: new Map(),
        itemsList: [],
        itemsMap: new Map(),
        ratesList: [],
        newsList: [],
        newsMap: new Map(),
        newsSavedRange: null,
        newsSourceMode: false,
        logsPage: 1,
        logsTotalPages: 1,
    };

    const $ = (id) => document.getElementById(id);

    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatNumber(n) {
        return Number(n || 0).toLocaleString('th-TH');
    }

    function showToast(message, type = 'info') {
        const container = $('toastContainer');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(20px)';
            toast.style.transition = 'all 0.2s ease';
            setTimeout(() => toast.remove(), 220);
        }, 3400);
    }
    window.AdminToast = showToast;

    async function apiFetch(url, options = {}) {
        const method = (options.method || 'GET').toUpperCase();
        const headers = Object.assign({}, options.headers || {});

        if (method !== 'GET' && state.csrfToken) {
            headers['X-CSRF-Token'] = state.csrfToken;
        }
        if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
            headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(options.body);
        }

        const res = await fetch(url, {
            method,
            headers,
            body: options.body,
            credentials: 'same-origin',
        });

        let data;
        try {
            data = await res.json();
        } catch (_err) {
            throw new Error(`เซิร์ฟเวอร์ตอบกลับผิดพลาด (HTTP ${res.status})`);
        }

        if (res.status === 401 && data && data.code === 'UNAUTHORIZED') {
            handleLoggedOutUI();
            throw new Error(data.error || 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
        }

        if (!res.ok || !data.success) {
            throw new Error((data && data.error) || `เกิดข้อผิดพลาด (HTTP ${res.status})`);
        }

        return data;
    }

    /* ============================================================
     * Auth & Navigation
     * ============================================================ */
    function handleLoggedInUI(admin) {
        state.admin = admin;
        if (admin.csrf_token) {
            state.csrfToken = admin.csrf_token;
            const metaCsrf = document.querySelector('meta[name="csrf-token"]');
            if (metaCsrf) metaCsrf.setAttribute('content', admin.csrf_token);
        }
        $('adminDisplayName').textContent = admin.display_name || admin.username;
        $('adminUsernameLabel').textContent = '@' + admin.username;
        $('adminRoleBadge').textContent = (admin.role || 'admin').toUpperCase();
        $('loginScreen').classList.add('hidden');
        $('adminShell').classList.remove('hidden');
        switchTab(state.activeTab || 'dashboard');
    }

    function handleLoggedOutUI() {
        state.admin = null;
        $('adminShell').classList.add('hidden');
        $('loginScreen').classList.remove('hidden');
    }

    async function checkSession() {
        try {
            const data = await apiFetch('api/auth.php?action=check');
            if (data.authenticated && data.admin) {
                handleLoggedInUI(data.admin);
            } else {
                handleLoggedOutUI();
            }
        } catch (err) {
            handleLoggedOutUI();
            showToast(err.message, 'error');
        }
    }

    function switchTab(tabName) {
        state.activeTab = tabName;
        document.querySelectorAll('#sidebarNav .nav-item').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });
        document.querySelectorAll('.tab-panel').forEach((panel) => {
            panel.classList.toggle('hidden', panel.id !== `tab-${tabName}`);
        });

        if (tabName === 'dashboard') loadDashboard();
        else if (tabName === 'users') loadUsers();
        else if (tabName === 'items') loadItems();
        else if (tabName === 'rates') loadRates();
        else if (tabName === 'news') loadNews();
        else if (tabName === 'dungeons') {
            if (window.DungeonAdminPanel && typeof window.DungeonAdminPanel.init === 'function') {
                window.DungeonAdminPanel.init();
            }
        }
        else if (tabName === 'quests') {
            if (window.QuestAdminPanel && typeof window.QuestAdminPanel.init === 'function') {
                window.QuestAdminPanel.init();
            }
        }
        else if (tabName === 'mail') {
            if (window.MailAdminPanel && typeof window.MailAdminPanel.init === 'function') {
                window.MailAdminPanel.init();
            }
        }
        else if (tabName === 'pets') {
            if (window.PetAdminPanel && typeof window.PetAdminPanel.init === 'function') {
                window.PetAdminPanel.init();
            }
        }
        else if (tabName === 'starter') {
            if (window.StarterAdminPanel && typeof window.StarterAdminPanel.init === 'function') {
                window.StarterAdminPanel.init();
            }
        }
        else if (tabName === 'system') {
            loadSystemConfig();
            loadLogs();
        }
    }

    /* ============================================================
     * Modals
     * ============================================================ */
    function openModal(id) {
        const el = $(id);
        if (el) el.classList.remove('hidden');
    }

    function closeModal(id) {
        const el = $(id);
        if (el) el.classList.add('hidden');
    }

    /* ============================================================
     * Tab 1: Dashboard
     * ============================================================ */
    async function loadDashboard() {
        try {
            const data = await apiFetch('api/users.php?action=dashboard');
            const s = data.stats || {};
            $('statTotalUsers').textContent = formatNumber(s.total_users);
            $('statBannedUsers').textContent = formatNumber(s.banned_users);
            $('statTotalChars').textContent = formatNumber(s.total_characters);
            $('statActiveRooms').textContent = formatNumber(s.active_rooms);
            $('statTotalItems').textContent = formatNumber(s.total_items);
            $('statTotalCoins').textContent = formatNumber(s.total_coins);
            $('statTotalGems').textContent = formatNumber(s.total_gems);

            const topBody = $('dashTopCharsBody');
            const topChars = data.top_characters || [];
            if (topChars.length === 0) {
                topBody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);">ยังไม่มีข้อมูลตัวละคร</td></tr>';
            } else {
                topBody.innerHTML = topChars.map((c) => `
                    <tr>
                        <td><strong>${escapeHtml(c.char_name)}</strong> <span style="color:var(--text-muted);font-size:11px;">(${escapeHtml(c.char_class || '-')})</span></td>
                        <td>${escapeHtml(c.username || '-')}</td>
                        <td><span class="badge rarity-rare">Lv.${escapeHtml(c.level)}</span></td>
                        <td>${formatNumber(c.coins)} G / ${formatNumber(c.gems)} &#128142;</td>
                    </tr>
                `).join('');
            }

            const logsBody = $('dashRecentLogsBody');
            const logs = data.recent_logs || [];
            if (logs.length === 0) {
                logsBody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);">ยังไม่มีบันทึกกิจกรรม</td></tr>';
            } else {
                logsBody.innerHTML = logs.map((l) => `
                    <tr>
                        <td style="font-size:11.5px;color:var(--text-secondary);white-space:nowrap;">${escapeHtml(l.created_at)}</td>
                        <td><strong>${escapeHtml(l.admin_username)}</strong></td>
                        <td><span class="badge rarity-epic">${escapeHtml(l.action)}</span></td>
                        <td style="font-size:12px;">${escapeHtml(l.target_type || '')} ${l.target_id ? '#' + escapeHtml(l.target_id) : ''}</td>
                    </tr>
                `).join('');
            }
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    /* ============================================================
     * Tab 2: Users & Characters
     * ============================================================ */
    async function loadUsers(page = state.usersPage) {
        state.usersPage = page;
        const q = encodeURIComponent(($('userSearchInput')?.value || '').trim());
        const status = encodeURIComponent($('userStatusFilter')?.value || 'all');

        try {
            const data = await apiFetch(`api/users.php?action=list&q=${q}&status=${status}&page=${page}&limit=20`);
            const rows = data.users || [];
            const pag = data.pagination || { page: 1, total_pages: 1, total: 0 };
            state.usersTotalPages = pag.total_pages || 1;
            state.usersMap.clear();

            const tbody = $('usersTableBody');
            if (rows.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">ไม่พบผู้เล่นที่ค้นหา</td></tr>';
            } else {
                tbody.innerHTML = rows.map((u) => {
                    state.usersMap.set(Number(u.user_id), u);
                    const isBanned = Number(u.is_banned) === 1;
                    const hasChar = Boolean(u.character_id);
                    const statusHtml = isBanned
                        ? `<span class="badge badge-banned">ถูกแบน</span><div style="font-size:11px;color:#fda4af;margin-top:3px;">${escapeHtml(u.ban_reason || '')}</div>`
                        : '<span class="badge badge-active">ปกติ</span>';

                    const charHtml = hasChar
                        ? `<strong>${escapeHtml(u.char_name)}</strong><div style="font-size:11.5px;color:var(--text-secondary);">Lv.${escapeHtml(u.level)} • ${escapeHtml(u.char_class || 'warrior')}</div>`
                        : '<span style="color:var(--text-muted);">ยังไม่สร้างตัวละคร</span>';

                    const statsHtml = hasChar
                        ? `<div style="font-size:12px;">HP ${formatNumber(u.hp)}/${formatNumber(u.max_hp)}</div>
                           <div style="font-size:11px;color:var(--text-secondary);">ATK ${u.atk} | DEF ${u.def} | AGI ${u.agi} | LUK ${u.luk}</div>`
                        : '-';

                    const walletHtml = hasChar
                        ? `<div style="font-size:12px;color:#fde047;">${formatNumber(u.coins)} Coins</div>
                           <div style="font-size:12px;color:#38bdf8;">${formatNumber(u.gems)} Gems</div>`
                        : '-';

                    const charBtns = hasChar
                        ? `<button type="button" class="btn btn-outline btn-sm" data-user-action="edit-char" data-uid="${u.user_id}">แก้ไขตัวละคร</button>
                           <button type="button" class="btn btn-purple btn-sm" data-user-action="give-item" data-uid="${u.user_id}">ส่งไอเทม</button>`
                        : '';

                    const banBtn = isBanned
                        ? `<button type="button" class="btn btn-success btn-sm" data-user-action="unban" data-uid="${u.user_id}">ปลดแบน</button>`
                        : `<button type="button" class="btn btn-danger btn-sm" data-user-action="ban" data-uid="${u.user_id}">แบน</button>`;

                    return `
                        <tr>
                            <td>
                                <strong>${escapeHtml(u.username)}</strong> <span style="color:var(--text-muted);font-size:11px;">#${u.user_id}</span>
                                <div style="font-size:11.5px;color:var(--text-secondary);">${escapeHtml(u.email || '-')}</div>
                            </td>
                            <td>${charHtml}</td>
                            <td>${statsHtml}</td>
                            <td>${walletHtml}</td>
                            <td>${statusHtml}</td>
                            <td><div style="display:flex;gap:6px;flex-wrap:wrap;">${charBtns}${banBtn}</div></td>
                        </tr>
                    `;
                }).join('');
            }

            $('usersPageInfo').textContent = `หน้า ${pag.page} / ${pag.total_pages} (ทั้งหมด ${formatNumber(pag.total)} รายการ)`;
            $('usersPrevBtn').disabled = pag.page <= 1;
            $('usersNextBtn').disabled = pag.page >= pag.total_pages;
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    function expReqForLevel(lvl) {
        return Math.floor(100 * Math.pow(Math.max(1, Number(lvl || 1)), 1.55));
    }

    function updateEditCharExpHint() {
        const hintEl = $('editCharExpHint');
        if (!hintEl) return;
        const baseLvl = Math.max(1, Number(hintEl.dataset.baseLevel || 1));
        const baseExp = Math.max(0, Number(hintEl.dataset.baseExp || 0));
        const targetLvl = Math.max(1, Math.min(999, Number($('editCharLevel')?.value || 1)));
        let expInput = Math.max(0, Number($('editCharExp')?.value || 0));
        const addExp = Math.max(0, Number($('editCharAddExp')?.value || 0));

        if (targetLvl > baseLvl) {
            let needed = 0;
            for (let l = baseLvl; l < targetLvl; l++) {
                const req = expReqForLevel(l);
                needed += (l === baseLvl) ? Math.max(0, req - baseExp) : req;
            }
            const totalGrant = needed + addExp;
            let simLvl = baseLvl;
            let simExp = baseExp + totalGrant;
            while (simLvl < 999 && simExp >= expReqForLevel(simLvl)) {
                simExp -= expReqForLevel(simLvl);
                simLvl++;
            }
            hintEl.textContent = `เพิ่มเลเวล Lv.${baseLvl} → Lv.${simLvl} จะเติมให้ +${formatNumber(totalGrant)} EXP (เหลือ ${formatNumber(simExp)} / ${formatNumber(expReqForLevel(simLvl))} EXP)`;
            return;
        }
        let simLvl = targetLvl;
        let simExp = (targetLvl < baseLvl && expInput === baseExp ? 0 : expInput) + addExp;
        while (simLvl < 999 && simExp >= expReqForLevel(simLvl)) {
            simExp -= expReqForLevel(simLvl);
            simLvl++;
        }
        hintEl.textContent = `EXP หลังบันทึก: ${formatNumber(simExp)} / ${formatNumber(expReqForLevel(simLvl))} (Lv.${simLvl})`;
    }

    function openEditCharModal(user) {
        $('editCharId').value = user.character_id;
        $('editCharTitleName').textContent = user.char_name || user.username;
        $('editCharLevel').value = user.level ?? 1;
        if ($('editCharExp')) $('editCharExp').value = user.exp ?? 0;
        if ($('editCharAddExp')) $('editCharAddExp').value = 0;
        const hintEl = $('editCharExpHint');
        if (hintEl) {
            hintEl.dataset.baseLevel = String(user.level ?? 1);
            hintEl.dataset.baseExp = String(user.exp ?? 0);
        }
        $('editCharHp').value = user.hp ?? 100;
        $('editCharMaxHp').value = user.max_hp ?? 100;
        $('editCharAtk').value = user.atk ?? 10;
        $('editCharDef').value = user.def ?? 10;
        $('editCharAgi').value = user.agi ?? 10;
        $('editCharLuk').value = user.luk ?? 5;
        $('editCharCoins').value = user.coins ?? 0;
        $('editCharGems').value = user.gems ?? 0;
        updateEditCharExpHint();
        openModal('editCharModal');
    }

    async function openGiveItemModal(user) {
        $('giveItemCharId').value = user.character_id;
        $('giveItemCharName').textContent = user.char_name || user.username;
        $('giveItemQty').value = 1;
        $('giveItemEnhance').value = 0;

        if (state.itemsList.length === 0) {
            await loadItems();
        }

        const select = $('giveItemSelect');
        if (state.itemsList.length === 0) {
            select.innerHTML = '<option value="">-- ยังไม่มีไอเทมในระบบ --</option>';
        } else {
            select.innerHTML = state.itemsList.map((it) => (
                `<option value="${it.id}">[#${it.id}] ${escapeHtml(it.name)} (${escapeHtml(it.rarity)} / ${escapeHtml(it.type)})</option>`
            )).join('');
        }

        openModal('giveItemModal');
        await refreshGiveItemInventory(user.character_id);
    }

    async function refreshGiveItemInventory(characterId) {
        const box = $('giveItemCurrentInv');
        box.textContent = 'กำลังโหลดข้อมูลกระเป๋า...';
        try {
            const data = await apiFetch(`api/users.php?action=detail&character_id=${characterId}`);
            const inv = data.inventory || [];
            if (inv.length === 0) {
                box.innerHTML = '<span style="color:var(--text-muted);">กระเป๋าว่างเปล่า</span>';
                return;
            }
            box.innerHTML = inv.map((entry) => `
                <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--border);">
                    <span>${escapeHtml(entry.name)} ${entry.enhance_level > 0 ? `<strong style="color:#fde047;">+${entry.enhance_level}</strong>` : ''}</span>
                    <span>x${formatNumber(entry.quantity)}</span>
                </div>
            `).join('');
        } catch (err) {
            box.textContent = err.message;
        }
    }

    /* ============================================================
     * Tab 3: HTML5 Canvas Pixel Art Editor & Item Catalog
     * ============================================================ */
    const PIXEL_PALETTE = [
        '#000000', '#1e293b', '#64748b', '#cbd5e1', '#ffffff',
        '#ef4444', '#f97316', '#f59e0b', '#fde047', '#84cc16',
        '#10b981', '#06b6d4', '#3b82f6', '#6366f1', '#a855f7', '#ec4899',
    ];

    class PixelArtEditor {
        constructor() {
            this.drawCanvas = $('pixelDrawCanvas');
            this.gridCanvas = $('pixelGridCanvas');
            this.stackEl = $('pixelCanvasStack');
            this.drawCtx = this.drawCanvas.getContext('2d', { willReadFrequently: true });
            this.gridCtx = this.gridCanvas.getContext('2d');

            this.size = 128;
            this.tool = 'pencil';
            this.color = '#f59e0b';
            this.mirrorX = false;
            this.showGrid = true;
            this.isDrawing = false;
            this.lastCell = null;
            this.undoStack = [];
            this.maxUndo = 30;
            this.externalAssetPath = '';

            this.initPalette();
            this.bindEvents();
            const selSize = Number($('pixelGridSize')?.value || 128);
            const initSize = [16, 32, 64, 128].includes(selSize) ? selSize : 128;
            this.setGridSize(initSize, false);
            this.drawGridOverlay();
            this.updatePreviews();
        }

        initPalette() {
            const bar = $('pixelPaletteBar');
            const picker = $('pixelColorPicker');
            PIXEL_PALETTE.forEach((hex, idx) => {
                const sw = document.createElement('button');
                sw.type = 'button';
                sw.className = 'color-swatch' + (hex === this.color ? ' active' : '');
                sw.style.background = hex;
                sw.title = hex;
                sw.dataset.color = hex;
                sw.addEventListener('click', () => this.setColor(hex));
                bar.insertBefore(sw, picker);
                if (idx === 0) sw.dataset.first = '1';
            });
            picker.addEventListener('input', (e) => this.setColor(e.target.value));
        }

        setColor(hex) {
            this.color = hex;
            $('pixelColorPicker').value = hex;
            document.querySelectorAll('.color-swatch').forEach((sw) => {
                sw.classList.toggle('active', sw.dataset.color.toLowerCase() === hex.toLowerCase());
            });
            if (this.tool === 'eraser') {
                this.setTool('pencil');
            }
        }

        setTool(toolName) {
            this.tool = toolName;
            document.querySelectorAll('.pixel-tools-row .tool-btn[data-tool]').forEach((btn) => {
                btn.classList.toggle('active', btn.dataset.tool === toolName);
            });
        }

        pushUndo() {
            this.externalAssetPath = '';
            const snap = this.drawCtx.getImageData(0, 0, this.size, this.size);
            this.undoStack.push(snap);
            if (this.undoStack.length > this.maxUndo) {
                this.undoStack.shift();
            }
        }

        undo() {
            if (this.undoStack.length === 0) {
                showToast('ไม่มีประวัติให้ย้อนกลับแล้ว', 'info');
                return;
            }
            const snap = this.undoStack.pop();
            if (snap.width !== this.size) {
                this.setGridSize(snap.width, false);
                $('pixelGridSize').value = String(snap.width);
            }
            this.drawCtx.putImageData(snap, 0, 0);
            this.updatePreviews();
        }

        clear(saveUndo = true) {
            if (saveUndo) this.pushUndo();
            this.externalAssetPath = '';
            this.drawCtx.clearRect(0, 0, this.size, this.size);
            this.updatePreviews();
        }

        setGridSize(newSize, preserveArtwork = true) {
            const allowed = [16, 32, 64, 128];
            const targetSize = allowed.includes(Number(newSize)) ? Number(newSize) : 128;
            let backupCanvas = null;
            if (preserveArtwork && this.drawCanvas.width > 0 && this.hasAnyPixel()) {
                backupCanvas = document.createElement('canvas');
                backupCanvas.width = this.drawCanvas.width;
                backupCanvas.height = this.drawCanvas.height;
                const bctx = backupCanvas.getContext('2d');
                bctx.imageSmoothingEnabled = false;
                bctx.drawImage(this.drawCanvas, 0, 0);
            }

            this.size = targetSize;
            this.drawCanvas.width = targetSize;
            this.drawCanvas.height = targetSize;
            this.drawCtx.imageSmoothingEnabled = false;

            if (backupCanvas) {
                this.drawCtx.clearRect(0, 0, targetSize, targetSize);
                this.drawCtx.drawImage(backupCanvas, 0, 0, targetSize, targetSize);
            }
            if ($('pixelGridSize')) $('pixelGridSize').value = String(targetSize);
            this.undoStack = [];
            this.drawGridOverlay();
            this.updatePreviews();
        }

        drawGridOverlay() {
            const ctx = this.gridCtx;
            const w = this.gridCanvas.width;
            const h = this.gridCanvas.height;
            ctx.clearRect(0, 0, w, h);
            if (!this.showGrid) return;

            const step = w / this.size;
            const cellStride = this.size >= 128 ? 8 : (this.size >= 64 ? 4 : 1);
            ctx.strokeStyle = this.size >= 64 ? 'rgba(148, 163, 184, 0.24)' : 'rgba(148, 163, 184, 0.22)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let i = cellStride; i < this.size; i += cellStride) {
                const pos = Math.round(i * step) + 0.5;
                ctx.moveTo(pos, 0);
                ctx.lineTo(pos, h);
                ctx.moveTo(0, pos);
                ctx.lineTo(w, pos);
            }
            ctx.stroke();

            if (this.size >= 64) {
                ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
                ctx.beginPath();
                ctx.moveTo(Math.round(w / 2) + 0.5, 0);
                ctx.lineTo(Math.round(w / 2) + 0.5, h);
                ctx.moveTo(0, Math.round(h / 2) + 0.5);
                ctx.lineTo(w, Math.round(h / 2) + 0.5);
                ctx.stroke();
            }
        }

        getCellFromPointer(evt) {
            const rect = this.stackEl.getBoundingClientRect();
            const relX = Math.max(0, Math.min(rect.width - 0.01, evt.clientX - rect.left));
            const relY = Math.max(0, Math.min(rect.height - 0.01, evt.clientY - rect.top));
            const x = Math.floor((relX / rect.width) * this.size);
            const y = Math.floor((relY / rect.height) * this.size);
            return { x, y };
        }

        paintPixel(x, y) {
            if (x < 0 || y < 0 || x >= this.size || y >= this.size) return;
            const applyAt = (px, py) => {
                if (this.tool === 'eraser') {
                    this.drawCtx.clearRect(px, py, 1, 1);
                } else {
                    this.drawCtx.fillStyle = this.color;
                    this.drawCtx.fillRect(px, py, 1, 1);
                }
            };

            applyAt(x, y);
            if (this.mirrorX) {
                const mx = this.size - 1 - x;
                if (mx !== x) applyAt(mx, y);
            }
        }

        paintLine(x0, y0, x1, y1) {
            let dx = Math.abs(x1 - x0);
            let dy = Math.abs(y1 - y0);
            let sx = x0 < x1 ? 1 : -1;
            let sy = y0 < y1 ? 1 : -1;
            let err = dx - dy;

            while (true) {
                this.paintPixel(x0, y0);
                if (x0 === x1 && y0 === y1) break;
                const e2 = 2 * err;
                if (e2 > -dy) {
                    err -= dy;
                    x0 += sx;
                }
                if (e2 < dx) {
                    err += dx;
                    y0 += sy;
                }
            }
        }

        hexToRgba(hex) {
            const clean = hex.replace('#', '');
            const num = parseInt(clean, 16);
            return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
        }

        rgbaToHex(r, g, b) {
            return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
        }

        floodFill(startX, startY) {
            const img = this.drawCtx.getImageData(0, 0, this.size, this.size);
            const data = img.data;
            const w = this.size;
            const idx = (startY * w + startX) * 4;
            const target = [data[idx], data[idx + 1], data[idx + 2], data[idx + 3]];
            const fill = this.hexToRgba(this.color);

            if (
                target[0] === fill[0] &&
                target[1] === fill[1] &&
                target[2] === fill[2] &&
                target[3] === fill[3]
            ) {
                return;
            }

            const matchesTarget = (pIdx) => (
                data[pIdx] === target[0] &&
                data[pIdx + 1] === target[1] &&
                data[pIdx + 2] === target[2] &&
                data[pIdx + 3] === target[3]
            );

            const queue = [[startX, startY]];
            const visited = new Uint8Array(w * w);

            while (queue.length > 0) {
                const [cx, cy] = queue.shift();
                if (cx < 0 || cy < 0 || cx >= w || cy >= w) continue;
                const flat = cy * w + cx;
                if (visited[flat]) continue;
                const pIdx = flat * 4;
                if (!matchesTarget(pIdx)) continue;

                visited[flat] = 1;
                data[pIdx] = fill[0];
                data[pIdx + 1] = fill[1];
                data[pIdx + 2] = fill[2];
                data[pIdx + 3] = fill[3];

                queue.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
            }

            this.drawCtx.putImageData(img, 0, 0);
        }

        pickColor(x, y) {
            const px = this.drawCtx.getImageData(x, y, 1, 1).data;
            if (px[3] === 0) {
                showToast('พิกเซลนี้โปร่งใส (ไม่มีสี)', 'info');
                return;
            }
            const hex = this.rgbaToHex(px[0], px[1], px[2]);
            this.setColor(hex);
            this.setTool('pencil');
        }

        importImageFile(file) {
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const maxDim = Math.max(img.width, img.height);
                    if (maxDim >= 96 && this.size < 128) {
                        this.setGridSize(128, false);
                    } else if (maxDim >= 48 && this.size < 64) {
                        this.setGridSize(64, false);
                    }
                    this.pushUndo();
                    this.externalAssetPath = '';
                    this.drawCtx.clearRect(0, 0, this.size, this.size);
                    this.drawCtx.imageSmoothingEnabled = false;

                    // Preserve aspect ratio centered inside square grid
                    const ratio = Math.min(this.size / img.width, this.size / img.height);
                    const dw = Math.max(1, Math.round(img.width * ratio));
                    const dh = Math.max(1, Math.round(img.height * ratio));
                    const dx = Math.floor((this.size - dw) / 2);
                    const dy = Math.floor((this.size - dh) / 2);

                    this.drawCtx.drawImage(img, dx, dy, dw, dh);
                    this.updatePreviews();
                    showToast(`นำเข้าสไปรท์ Pixel Art ${this.size}×${this.size} สำเร็จ`, 'success');
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        }

        loadFromDataUrl(dataUrl) {
            if (!dataUrl) {
                this.clear(false);
                return;
            }
            const isPath = !dataUrl.startsWith('data:') && !dataUrl.startsWith('http');
            const resolved = (!dataUrl.startsWith('data:') && !dataUrl.startsWith('http') && !dataUrl.startsWith('../') && !dataUrl.startsWith('/'))
                ? ('../' + dataUrl)
                : dataUrl;
            const img = new Image();
            img.onload = () => {
                const maxDim = Math.max(img.width, img.height);
                const targetSize = maxDim >= 96 ? 128 : (maxDim >= 48 ? 64 : (maxDim >= 24 ? 32 : 16));
                this.setGridSize(targetSize, false);
                this.externalAssetPath = isPath ? dataUrl.replace(/^\.\.\//, '') : '';
                this.drawCtx.clearRect(0, 0, this.size, this.size);
                this.drawCtx.imageSmoothingEnabled = false;
                this.drawCtx.drawImage(img, 0, 0, this.size, this.size);
                this.updatePreviews();
            };
            img.src = resolved;
        }

        loadFromPixelGrid(grid) {
            if (!Array.isArray(grid) || grid.length === 0) return;
            const srcSize = grid.length;
            this.pushUndo();
            this.drawCtx.clearRect(0, 0, this.size, this.size);
            const scale = this.size / srcSize;

            for (let y = 0; y < srcSize; y++) {
                const row = grid[y];
                if (!Array.isArray(row)) continue;
                for (let x = 0; x < row.length; x++) {
                    const color = row[x];
                    if (!color) continue;
                    this.drawCtx.fillStyle = color;
                    this.drawCtx.fillRect(
                        Math.floor(x * scale),
                        Math.floor(y * scale),
                        Math.ceil(scale),
                        Math.ceil(scale)
                    );
                }
            }
            this.updatePreviews();
        }

        hasAnyPixel() {
            const data = this.drawCtx.getImageData(0, 0, this.size, this.size).data;
            for (let i = 3; i < data.length; i += 4) {
                if (data[i] > 0) return true;
            }
            return false;
        }

        exportDataUrl() {
            if (this.externalAssetPath) return this.externalAssetPath;
            if (!this.hasAnyPixel()) return '';
            return this.drawCanvas.toDataURL('image/png');
        }

        updatePreviews() {
            const url = this.drawCanvas.toDataURL('image/png');
            $('pixelPreviewLg').src = url;
            $('pixelPreviewSm').src = url;
            const bytes = Math.round((url.length * 3) / 4);
            const pathTag = this.externalAssetPath ? ` • ${this.externalAssetPath}` : '';
            $('pixelMetaText').textContent = `${this.size}×${this.size} PNG • ${(bytes / 1024).toFixed(1)} KB${pathTag}`;
        }

        bindEvents() {
            this.stackEl.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                this.stackEl.setPointerCapture(e.pointerId);
                const cell = this.getCellFromPointer(e);

                if (this.tool === 'eyedropper') {
                    this.pickColor(cell.x, cell.y);
                    return;
                }
                if (this.tool === 'bucket') {
                    this.pushUndo();
                    this.floodFill(cell.x, cell.y);
                    this.updatePreviews();
                    return;
                }

                this.pushUndo();
                this.isDrawing = true;
                this.lastCell = cell;
                this.paintPixel(cell.x, cell.y);
                this.updatePreviews();
            });

            this.stackEl.addEventListener('pointermove', (e) => {
                if (!this.isDrawing) return;
                const cell = this.getCellFromPointer(e);
                if (this.lastCell) {
                    this.paintLine(this.lastCell.x, this.lastCell.y, cell.x, cell.y);
                } else {
                    this.paintPixel(cell.x, cell.y);
                }
                this.lastCell = cell;
                this.updatePreviews();
            });

            const stopDraw = () => {
                this.isDrawing = false;
                this.lastCell = null;
            };
            this.stackEl.addEventListener('pointerup', stopDraw);
            this.stackEl.addEventListener('pointercancel', stopDraw);

            document.querySelectorAll('.pixel-tools-row .tool-btn[data-tool]').forEach((btn) => {
                btn.addEventListener('click', () => this.setTool(btn.dataset.tool));
            });

            $('pixelMirrorBtn').addEventListener('click', (e) => {
                this.mirrorX = !this.mirrorX;
                e.currentTarget.classList.toggle('active', this.mirrorX);
            });

            $('pixelGridToggleBtn').addEventListener('click', (e) => {
                this.showGrid = !this.showGrid;
                e.currentTarget.classList.toggle('active', this.showGrid);
                this.drawGridOverlay();
            });

            $('pixelUndoBtn').addEventListener('click', () => this.undo());
            $('pixelClearBtn').addEventListener('click', () => this.clear(true));

            $('pixelGridSize').addEventListener('change', (e) => {
                this.setGridSize(Number(e.target.value), true);
            });

            $('pixelImportInput').addEventListener('change', (e) => {
                const file = e.target.files?.[0];
                if (file) this.importImageFile(file);
                e.target.value = '';
            });
        }
    }

    class WearableOverlayEditor {
        constructor() {
            this.canvas = $('wearPreviewCanvas');
            this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
            this.guideEnabled = true;
            this.guidePreset = 'legend_boy';
            this.rawImg = null;
            this.externalWearPath = '';
            this.bakedDataUrl = '';
            this.offsetX = 36;
            this.offsetY = 36;
            this.drawSize = 56;
            this.rotationDeg = 0;

            this.isDragging = false;
            this.dragStartClientX = 0;
            this.dragStartClientY = 0;
            this.dragStartOffX = 0;
            this.dragStartOffY = 0;

            this.guideBody = new Image();
            this.guideHead = new Image();
            this.guideHair = new Image();
            this.guideBody.onload = () => this.render();
            this.guideHead.onload = () => this.render();
            this.guideHair.onload = () => this.render();
            this._applyGuidePreset('legend_boy');

            this.bind();
        }

        _applyGuidePreset(preset) {
            this.guidePreset = preset;
            const btn = $('wearGuidePresetBtn');
            if (preset === 'legend_girl') {
                this.guideBody.src = '../assets/sprites/body/body_legend_girl.png';
                this.guideHead.src = '../assets/sprites/head/head_legend_girl.png';
                this.guideHair.removeAttribute('src');
                if (btn) btn.textContent = 'หุ่น: Legend (ญ)';
            } else if (preset === 'classic') {
                this.guideBody.src = '../assets/sprites/body/body_villager.png';
                this.guideHead.src = '../assets/sprites/head/head_base_m.png';
                this.guideHair.src = '../assets/sprites/hair/hair_1.png';
                if (btn) btn.textContent = 'หุ่น: Classic 128px';
            } else {
                this.guideBody.src = '../assets/sprites/body/body_legend_boy.png';
                this.guideHead.src = '../assets/sprites/head/head_legend_boy.png';
                this.guideHair.removeAttribute('src');
                if (btn) btn.textContent = 'หุ่น: Legend (ช)';
            }
        }

        bind() {
            $('wearGuidePresetBtn')?.addEventListener('click', () => {
                const order = ['legend_boy', 'legend_girl', 'classic'];
                const next = order[(order.indexOf(this.guidePreset) + 1) % order.length];
                this._applyGuidePreset(next);
                this.render();
            });
            $('wearGuideToggleBtn')?.addEventListener('click', (e) => {
                this.guideEnabled = !this.guideEnabled;
                e.currentTarget.classList.toggle('active', this.guideEnabled);
                this.render();
            });
            $('wearCopyFromIconBtn')?.addEventListener('click', () => {
                if (!pixelEditor) return;
                const url = pixelEditor.drawCanvas.toDataURL('image/png');
                this.externalWearPath = '';
                this.setSourceFromIcon(url, $('itemType')?.value || 'weapon');
            });
            $('wearImportInput')?.addEventListener('change', (e) => {
                const f = e.target.files && e.target.files[0];
                if (!f) return;
                const r = new FileReader();
                r.onload = (ev) => {
                    this.externalWearPath = '';
                    this.loadBakedDataUrl(ev.target.result);
                };
                r.readAsDataURL(f);
                e.target.value = '';
            });
            document.querySelectorAll('[data-wear-move]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const [dx, dy] = btn.dataset.wearMove.split(',').map(Number);
                    if (!this.rawImg) return;
                    this.externalWearPath = '';
                    this.offsetX += dx;
                    this.offsetY += dy;
                    this.rebakeFromRaw();
                });
            });
            $('wearScaleDownBtn')?.addEventListener('click', () => {
                if (!this.rawImg) return;
                this.externalWearPath = '';
                this.drawSize = Math.max(12, this.drawSize - 8);
                this.rebakeFromRaw();
            });
            $('wearScaleUpBtn')?.addEventListener('click', () => {
                if (!this.rawImg) return;
                this.externalWearPath = '';
                this.drawSize = Math.min(144, this.drawSize + 8);
                this.rebakeFromRaw();
            });
            $('wearRotLeftBtn')?.addEventListener('click', () => {
                if (!this.rawImg) return;
                this.externalWearPath = '';
                this.rotationDeg = (this.rotationDeg - 15) % 360;
                this.rebakeFromRaw();
            });
            $('wearRotRightBtn')?.addEventListener('click', () => {
                if (!this.rawImg) return;
                this.externalWearPath = '';
                this.rotationDeg = (this.rotationDeg + 15) % 360;
                this.rebakeFromRaw();
            });
            $('wearClearBtn')?.addEventListener('click', () => {
                this.clear();
            });
            $('itemType')?.addEventListener('change', () => {
                this.updateVisibility();
                this.render();
            });

            if (this.canvas) {
                this.canvas.addEventListener('pointerdown', (e) => {
                    if (!this.rawImg) return;
                    this.isDragging = true;
                    this.externalWearPath = '';
                    this.dragStartClientX = e.clientX;
                    this.dragStartClientY = e.clientY;
                    this.dragStartOffX = this.offsetX;
                    this.dragStartOffY = this.offsetY;
                    this.canvas.style.cursor = 'grabbing';
                    if (this.canvas.setPointerCapture) {
                        try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
                    }
                    this.render();
                });

                this.canvas.addEventListener('pointermove', (e) => {
                    if (!this.isDragging || !this.rawImg) return;
                    const rect = this.canvas.getBoundingClientRect();
                    const scaleTo128 = 128 / Math.max(1, rect.width);
                    const dx = Math.round((e.clientX - this.dragStartClientX) * scaleTo128);
                    const dy = Math.round((e.clientY - this.dragStartClientY) * scaleTo128);
                    this.offsetX = Math.max(-48, Math.min(128, this.dragStartOffX + dx));
                    this.offsetY = Math.max(-48, Math.min(128, this.dragStartOffY + dy));
                    this.render();
                });

                const finishDrag = (e) => {
                    if (!this.isDragging) return;
                    this.isDragging = false;
                    this.canvas.style.cursor = 'grab';
                    if (e && this.canvas.releasePointerCapture) {
                        try { this.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
                    }
                    this.rebakeFromRaw();
                };
                this.canvas.addEventListener('pointerup', finishDrag);
                this.canvas.addEventListener('pointercancel', finishDrag);

                this.canvas.addEventListener('wheel', (e) => {
                    if (!this.rawImg) return;
                    e.preventDefault();
                    this.externalWearPath = '';
                    const delta = e.deltaY < 0 ? 4 : -4;
                    this.drawSize = Math.max(12, Math.min(144, this.drawSize + delta));
                    this.rebakeFromRaw();
                }, { passive: false });
            }

            this.updateVisibility();
        }

        updateVisibility() {
            const sec = $('wearableEditorSection');
            if (!sec) return;
            const t = $('itemType')?.value || 'weapon';
            const wearable = [
                'weapon', 'armor', 'helmet', 'wings',
                'accessory', 'eye', 'face', 'necklace', 'bracelet', 'ring', 'pet_egg'
            ].includes(t);
            sec.style.display = wearable ? 'block' : 'none';
        }

        defaultAnchorForType(type) {
            switch (type) {
                case 'helmet': return { x: 32, y: 10, size: 64 };
                case 'eye':
                case 'face': return { x: 36, y: 26, size: 56 };
                case 'armor': return { x: 30, y: 52, size: 68 };
                case 'wings': return { x: 10, y: 38, size: 76 };
                case 'necklace':
                case 'bracelet':
                case 'ring':
                case 'accessory':
                case 'pet_egg': return { x: 20, y: 66, size: 48 };
                case 'weapon':
                default: return { x: 58, y: 34, size: 64 };
            }
        }

        setSourceFromIcon(dataUrl, type) {
            if (!dataUrl) return;
            const img = new Image();
            img.onload = () => {
                this.rawImg = img;
                this.externalWearPath = '';
                const anc = this.defaultAnchorForType(type);
                this.offsetX = anc.x;
                this.offsetY = anc.y;
                this.drawSize = anc.size;
                this.rotationDeg = 0;
                this.rebakeFromRaw();
            };
            img.src = dataUrl;
        }

        loadBakedDataUrl(dataUrl) {
            if (!dataUrl) {
                this.clear();
                return;
            }
            const isPath = !dataUrl.startsWith('data:') && !dataUrl.startsWith('http');
            const resolved = (!dataUrl.startsWith('data:') && !dataUrl.startsWith('http') && !dataUrl.startsWith('../') && !dataUrl.startsWith('/'))
                ? ('../' + dataUrl)
                : dataUrl;
            const img = new Image();
            img.onload = () => {
                this.rawImg = img;
                this.externalWearPath = isPath ? dataUrl.replace(/^\.\.\//, '') : '';
                this.offsetX = 0;
                this.offsetY = 0;
                this.drawSize = 128;
                this.rotationDeg = 0;
                this.rebakeFromRaw();
            };
            img.src = resolved;
        }

        _drawRawTransformed(targetCtx, mult) {
            if (!this.rawImg) return;
            const x = Math.round(this.offsetX * mult);
            const y = Math.round(this.offsetY * mult);
            const sz = Math.round(this.drawSize * mult);
            targetCtx.save();
            targetCtx.imageSmoothingEnabled = false;
            if (this.rotationDeg) {
                targetCtx.translate(x + sz / 2, y + sz / 2);
                targetCtx.rotate((this.rotationDeg * Math.PI) / 180);
                targetCtx.drawImage(this.rawImg, -sz / 2, -sz / 2, sz, sz);
            } else {
                targetCtx.drawImage(this.rawImg, x, y, sz, sz);
            }
            targetCtx.restore();
        }

        rebakeFromRaw() {
            if (!this.rawImg) {
                this.bakedDataUrl = '';
                this.render();
                return;
            }
            const off = document.createElement('canvas');
            off.width = 128;
            off.height = 128;
            const octx = off.getContext('2d');
            octx.imageSmoothingEnabled = false;
            octx.clearRect(0, 0, 128, 128);
            this._drawRawTransformed(octx, 1);
            this.bakedDataUrl = off.toDataURL('image/png');
            this.render();
        }

        clear() {
            this.rawImg = null;
            this.externalWearPath = '';
            this.bakedDataUrl = '';
            this.rotationDeg = 0;
            this.render();
        }

        exportDataUrl() {
            if (this.externalWearPath) return this.externalWearPath;
            return this.bakedDataUrl || '';
        }

        render() {
            const st = $('wearStatusText');
            if (st) {
                st.textContent = this.rawImg
                    ? `กรอบ 128×128: (${this.offsetX}, ${this.offsetY}) • ขนาด ${this.drawSize}px • หมุน ${this.rotationDeg}°`
                    : 'กด "ดึงรูปจากไอคอนมาสวมใส่" แล้วลากจัดตำแหน่งบนตัวละครได้เลย';
            }
            if (!this.ctx || !this.canvas) return;
            const ctx = this.ctx;
            const w = this.canvas.width;
            const h = this.canvas.height;
            const mult = w / 128;
            ctx.imageSmoothingEnabled = false;
            ctx.clearRect(0, 0, w, h);

            const type = $('itemType')?.value || 'weapon';

            if (type === 'wings' && this.rawImg) {
                this._drawRawTransformed(ctx, mult);
            }

            if (this.guideEnabled) {
                ctx.save();
                ctx.globalAlpha = 0.6;
                if (this.guideBody.complete && this.guideBody.naturalWidth > 0) ctx.drawImage(this.guideBody, 0, 0, w, h);
                if (this.guideHead.complete && this.guideHead.naturalWidth > 0) ctx.drawImage(this.guideHead, 0, 0, w, h);
                if (this.guidePreset === 'classic' && this.guideHair.complete && this.guideHair.naturalWidth > 0) {
                    ctx.drawImage(this.guideHair, 0, 0, w, h);
                }
                ctx.restore();
            }

            if (type !== 'wings' && this.rawImg) {
                this._drawRawTransformed(ctx, mult);
            }

            // Selection dashed box around draggable wearable item
            if (this.rawImg) {
                ctx.save();
                ctx.strokeStyle = this.isDragging ? '#facc15' : 'rgba(56, 189, 248, 0.7)';
                ctx.lineWidth = 1.5;
                ctx.setLineDash([4, 3]);
                ctx.strokeRect(
                    Math.round(this.offsetX * mult) + 0.5,
                    Math.round(this.offsetY * mult) + 0.5,
                    Math.round(this.drawSize * mult),
                    Math.round(this.drawSize * mult)
                );
                ctx.restore();
            }
        }
    }

    let pixelEditor = null;
    let wearEditor = null;
    let customBulletDataUrl = '';

    function syncWeaponConfigVisibility() {
        const sec = $('weaponConfigSection');
        if (!sec) return;
        const t = $('itemType')?.value || 'weapon';
        sec.style.display = t === 'weapon' ? 'block' : 'none';
    }

    function updateBulletPreviewImg() {
        const img = $('wpnBulletPreview');
        if (!img) return;
        if (customBulletDataUrl) {
            img.src = customBulletDataUrl;
        } else {
            const st = $('wpnShootStyle')?.value || 'bullet';
            img.src = st === 'throw_spin'
                ? '../assets/sprites/weapons/axe_bullet.png'
                : (st === 'magic_orb' ? '../assets/sprites/weapons/staff_bullet.png' : '../assets/sprites/weapons/cannon_bullet.png');
        }
    }

    function resetItemForm() {
        $('itemIdField').value = '';
        $('itemForm').reset();
        $('itemPriceCoins').value = 100;
        $('itemPriceGems').value = 0;
        $('itemMaxStack').value = 1;
        if ($('itemMaxBuyPerTx')) $('itemMaxBuyPerTx').value = 99;
        customBulletDataUrl = '';
        if ($('wpnShootStyle')) $('wpnShootStyle').value = 'bullet';
        if ($('wpnSpinSpeed')) $('wpnSpinSpeed').value = '0';
        if ($('wpnTrailEffect')) $('wpnTrailEffect').value = 'smoke_sparks';
        if ($('wpnImpactEffect')) $('wpnImpactEffect').value = 'standard';
        if ($('wpnHideHand')) $('wpnHideHand').checked = false;
        syncWeaponConfigVisibility();
        updateBulletPreviewImg();
        $('itemTradeable').checked = true;
        $('itemShopVisible').checked = true;
        $('itemFormTitle').innerHTML = '&#128230; ข้อมูลไอเทมใหม่';
        $('editingItemIdBadge').classList.add('hidden');
        $('itemCancelEditBtn').classList.add('hidden');
        $('itemSaveBtn').innerHTML = '&#128190; บันทึกไอเทม &amp; รูป Pixel Art';
        if (pixelEditor) pixelEditor.clear(false);
        if (wearEditor) {
            wearEditor.clear();
            wearEditor.updateVisibility();
        }
    }

    function loadItemIntoForm(item) {
        $('itemIdField').value = item.id;
        $('itemName').value = item.name || '';
        $('itemType').value = item.type || 'weapon';
        $('itemRarity').value = item.rarity || 'common';
        $('itemDescription').value = item.description || '';
        $('itemAtk').value = item.atk_bonus ?? 0;
        $('itemDef').value = item.def_bonus ?? 0;
        $('itemHp').value = item.hp_bonus ?? 0;
        $('itemAgi').value = item.agi_bonus ?? 0;
        $('itemLuk').value = item.luk_bonus ?? 0;
        $('itemCrit').value = item.crit_rate ?? 0;
        $('itemPriceCoins').value = item.price_coins ?? 100;
        $('itemPriceGems').value = item.price_gems ?? 0;
        $('itemMaxStack').value = item.max_stack ?? 1;
        if ($('itemMaxBuyPerTx')) $('itemMaxBuyPerTx').value = item.max_buy_per_tx ?? 99;
        const wc = item.weapon_config || {};
        customBulletDataUrl = wc.bullet_sprite || '';
        if ($('wpnShootStyle')) $('wpnShootStyle').value = wc.shoot_style || 'bullet';
        if ($('wpnSpinSpeed')) $('wpnSpinSpeed').value = String(wc.spin_speed ?? 0);
        if ($('wpnTrailEffect')) $('wpnTrailEffect').value = wc.trail_effect || 'smoke_sparks';
        if ($('wpnImpactEffect')) $('wpnImpactEffect').value = wc.impact_effect || 'standard';
        if ($('wpnHideHand')) $('wpnHideHand').checked = Number(wc.hide_hand_on_fly) === 1;
        syncWeaponConfigVisibility();
        updateBulletPreviewImg();
        $('itemTradeable').checked = Number(item.is_tradeable) === 1;
        $('itemShopVisible').checked = Number(item.is_shop_visible) === 1;

        $('itemFormTitle').innerHTML = '<img src="../assets/ui/icons/ic_admin_edit_64.png" style="width:16px;height:16px;image-rendering:pixelated;vertical-align:middle;" alt=""> แก้ไขไอเทม: ' + escapeHtml(item.name);
        $('editingItemIdBadge').textContent = `ID: #${item.id}`;
        $('editingItemIdBadge').classList.remove('hidden');
        $('itemCancelEditBtn').classList.remove('hidden');
        $('itemSaveBtn').innerHTML = '&#128190; อัปเดตไอเทม';

        if (pixelEditor) {
            pixelEditor.loadFromDataUrl(item.sprite_data || '');
        }
        if (wearEditor) {
            wearEditor.updateVisibility();
            wearEditor.loadBakedDataUrl(item.wear_sprite || '');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    async function loadItems() {
        const q = encodeURIComponent(($('itemSearchInput')?.value || '').trim());
        const type = encodeURIComponent($('itemFilterType')?.value || '');
        const rarity = encodeURIComponent($('itemFilterRarity')?.value || '');

        try {
            const data = await apiFetch(`api/items.php?action=list&q=${q}&type=${type}&rarity=${rarity}`);
            const items = data.items || [];
            state.itemsList = items;
            state.itemsMap.clear();

            const tbody = $('itemsTableBody');
            if (items.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">ยังไม่มีไอเทมในระบบ ลองวาดหรือกดสุ่มสร้างไอเทมอัตโนมัติ</td></tr>';
                return;
            }

            tbody.innerHTML = items.map((it) => {
                state.itemsMap.set(Number(it.id), it);
                const rawSrc = it.sprite_data || '';
                const imgSrc = (rawSrc && !rawSrc.startsWith('data:') && !rawSrc.startsWith('http') && !rawSrc.startsWith('../') && !rawSrc.startsWith('/'))
                    ? ('../' + rawSrc)
                    : rawSrc;
                const spriteHtml = imgSrc
                    ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(it.name)}" style="image-rendering:pixelated;">`
                    : '<span style="font-size:16px;">&#128230;</span>';

                const bonuses = [];
                if (Number(it.atk_bonus) > 0) bonuses.push(`ATK +${it.atk_bonus}`);
                if (Number(it.def_bonus) > 0) bonuses.push(`DEF +${it.def_bonus}`);
                if (Number(it.hp_bonus) > 0) bonuses.push(`HP +${it.hp_bonus}`);
                if (Number(it.agi_bonus) > 0) bonuses.push(`AGI +${it.agi_bonus}`);
                if (Number(it.luk_bonus) > 0) bonuses.push(`LUK +${it.luk_bonus}`);
                if (Number(it.crit_rate) > 0) bonuses.push(`CRIT +${it.crit_rate}%`);

                return `
                    <tr>
                        <td>
                            <div style="display:flex;align-items:center;gap:10px;">
                                <div class="sprite-thumb">${spriteHtml}</div>
                                <span style="color:var(--text-muted);font-weight:700;">#${it.id}</span>
                            </div>
                        </td>
                        <td>
                            <strong>${escapeHtml(it.name)}</strong>
                            <div style="font-size:11.5px;color:var(--text-secondary);max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                                ${escapeHtml(it.description || '-')}
                            </div>
                        </td>
                        <td>
                            <span class="badge rarity-${escapeHtml(it.rarity)}">${escapeHtml(it.rarity)}</span>
                            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${escapeHtml(it.type)} • Stack ${it.max_stack}</div>
                        </td>
                        <td style="font-size:12px;">${bonuses.length ? escapeHtml(bonuses.join(' • ')) : '<span style="color:var(--text-muted);">-</span>'}</td>
                        <td>
                            <div style="font-size:12px;color:#fde047;">${formatNumber(it.price_coins)} Coins</div>
                            ${Number(it.price_gems) > 0 ? `<div style="font-size:12px;color:#38bdf8;">${formatNumber(it.price_gems)} Gems</div>` : ''}
                        </td>
                        <td>
                            <div style="display:flex;gap:6px;">
                                <button type="button" class="btn btn-outline btn-sm" data-item-action="edit" data-id="${it.id}">แก้ไข</button>
                                <button type="button" class="btn btn-danger btn-sm" data-item-action="delete" data-id="${it.id}">ลบ</button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    async function handleProceduralGenerate() {
        try {
            const data = await apiFetch('api/items.php?action=generate_procedural', { method: 'POST', body: {} });
            const g = data.generated;
            $('itemIdField').value = '';
            $('itemName').value = g.name;
            $('itemType').value = g.type;
            $('itemRarity').value = g.rarity;
            $('itemDescription').value = g.description;
            $('itemAtk').value = g.atk_bonus;
            $('itemDef').value = g.def_bonus;
            $('itemHp').value = g.hp_bonus;
            $('itemAgi').value = g.agi_bonus;
            $('itemLuk').value = g.luk_bonus;
            $('itemCrit').value = g.crit_rate;
            $('itemPriceCoins').value = g.price_coins;
            $('itemPriceGems').value = g.price_gems;
            $('itemMaxStack').value = g.max_stack;
            $('itemTradeable').checked = Number(g.is_tradeable) === 1;
            $('itemShopVisible').checked = Number(g.is_shop_visible) === 1;

            if (pixelEditor && g.pixel_grid) {
                pixelEditor.loadFromPixelGrid(g.pixel_grid);
            }
            showToast(`สุ่มสร้างไอเทมระดับ ${g.rarity.toUpperCase()} พร้อมสไปรท์สำเร็จ!`, 'success');
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    /* ============================================================
     * Tab 4: Enhancement Rates
     * ============================================================ */
    function renderRatesTable(rates) {
        const tbody = $('ratesTableBody');
        tbody.innerHTML = rates.map((r) => {
            const s = Number(r.success_rate);
            const d = Number(r.downgrade_rate);
            const b = Number(r.break_rate);
            const keep = Math.max(0, 100 - (s + d + b)).toFixed(2);
            const valid = (s + d + b) <= 100.001;

            return `
                <tr data-rate-level="${r.level}">
                    <td><strong>+${r.level} &rarr; +${r.level + 1}</strong></td>
                    <td><input type="number" class="rate-input rate-success" step="0.1" min="0" max="100" value="${s}"></td>
                    <td><input type="number" class="rate-input rate-downgrade" step="0.1" min="0" max="100" value="${d}"></td>
                    <td><input type="number" class="rate-input rate-break" step="0.1" min="0" max="100" value="${b}"></td>
                    <td class="rate-keep-cell">${keep}%</td>
                    <td><input type="number" class="rate-input rate-cost" step="10" min="0" value="${Number(r.cost_coins || 0)}"></td>
                    <td class="rate-status-cell">
                        ${valid ? '<span class="badge badge-active">OK</span>' : '<span class="badge badge-banned">เกิน 100%</span>'}
                    </td>
                </tr>
            `;
        }).join('');

        tbody.querySelectorAll('input.rate-input').forEach((inp) => {
            inp.addEventListener('input', (e) => {
                const tr = e.target.closest('tr');
                const s = parseFloat(tr.querySelector('.rate-success').value) || 0;
                const d = parseFloat(tr.querySelector('.rate-downgrade').value) || 0;
                const b = parseFloat(tr.querySelector('.rate-break').value) || 0;
                const sum = s + d + b;
                const keep = Math.max(0, 100 - sum).toFixed(2);
                tr.querySelector('.rate-keep-cell').textContent = `${keep}%`;
                tr.querySelector('.rate-status-cell').innerHTML = sum <= 100.001
                    ? '<span class="badge badge-active">OK</span>'
                    : '<span class="badge badge-banned">เกิน 100%</span>';
            });
        });
    }

    async function loadRates() {
        try {
            const data = await apiFetch('api/system.php?action=get_enhancement_rates');
            state.ratesList = data.rates || [];
            renderRatesTable(state.ratesList);
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    async function saveRates() {
        const rows = Array.from(document.querySelectorAll('#ratesTableBody tr[data-rate-level]'));
        const payload = rows.map((tr) => ({
            level: Number(tr.dataset.rateLevel),
            success_rate: parseFloat(tr.querySelector('.rate-success').value) || 0,
            downgrade_rate: parseFloat(tr.querySelector('.rate-downgrade').value) || 0,
            break_rate: parseFloat(tr.querySelector('.rate-break').value) || 0,
            cost_coins: parseInt(tr.querySelector('.rate-cost').value, 10) || 0,
        }));

        try {
            const data = await apiFetch('api/system.php?action=save_enhancement_rates', {
                method: 'POST',
                body: { rates: payload },
            });
            showToast(data.message, 'success');
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    /* ============================================================
     * Tab 5: Server Config & Audit Logs
     * ============================================================ */
    async function loadSystemConfig() {
        try {
            const data = await apiFetch('api/system.php?action=get_server_config');
            const cfg = data.config || {};
            $('cfgServerName').value = cfg.server_name || 'Pixel Legends Online';
            $('cfgMaintenanceMode').value = cfg.maintenance_mode === '1' ? '1' : '0';
            $('cfgExpRate').value = cfg.exp_rate || '1.0';
            $('cfgGoldRate').value = cfg.gold_rate || '1.0';
            $('cfgMotd').value = cfg.motd || '';
            $('cfgGeminiKey').value = cfg.gemini_api_key || '';
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    async function loadLogs(page = state.logsPage) {
        state.logsPage = page;
        const q = encodeURIComponent(($('logsSearchInput')?.value || '').trim());
        const actionFilter = encodeURIComponent($('logsActionFilter')?.value || '');

        try {
            const data = await apiFetch(`api/system.php?action=get_logs&q=${q}&action_filter=${actionFilter}&page=${page}&limit=25`);
            const logs = data.logs || [];
            const pag = data.pagination || { page: 1, total_pages: 1, total: 0 };
            state.logsTotalPages = pag.total_pages || 1;

            const actionSelect = $('logsActionFilter');
            const currentFilter = actionSelect.value;
            const actions = data.actions || [];
            if (actions.length > 0) {
                actionSelect.innerHTML = '<option value="">ทุกคำสั่ง</option>' + actions.map((a) => (
                    `<option value="${escapeHtml(a)}" ${a === currentFilter ? 'selected' : ''}>${escapeHtml(a)}</option>`
                )).join('');
            }

            const tbody = $('logsTableBody');
            if (logs.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">ไม่พบบันทึกการทำงาน</td></tr>';
            } else {
                tbody.innerHTML = logs.map((l) => `
                    <tr>
                        <td style="font-size:11.5px;color:var(--text-secondary);white-space:nowrap;">${escapeHtml(l.created_at)}</td>
                        <td><strong>${escapeHtml(l.admin_username)}</strong></td>
                        <td><span class="badge rarity-rare">${escapeHtml(l.action)}</span></td>
                        <td style="font-size:12px;">${escapeHtml(l.target_type || '-')} ${l.target_id ? '#' + escapeHtml(l.target_id) : ''}</td>
                        <td style="font-size:11.5px;color:var(--text-secondary);max-width:260px;word-break:break-word;">${escapeHtml(l.details || '-')}</td>
                    </tr>
                `).join('');
            }

            $('logsPageInfo').textContent = `หน้า ${pag.page} / ${pag.total_pages} (ทั้งหมด ${formatNumber(pag.total)} รายการ)`;
            $('logsPrevBtn').disabled = pag.page <= 1;
            $('logsNextBtn').disabled = pag.page >= pag.total_pages;
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    /* ============================================================
     * News Box Management
     * ============================================================ */
    const NEWS_CATEGORY_LABELS = {
        announcement: 'ประกาศทั่วไป',
        event: 'กิจกรรม',
        patch: 'อัปเดตแพทช์',
        maintenance: 'ปิดปรับปรุง',
    };

    function toAdminImgSrc(url) {
        if (!url) return '';
        const u = String(url).trim();
        if (/^(https?:|data:|\/|\.\.\/)/i.test(u)) return u;
        return '../' + u;
    }

    function toRootUrl(url) {
        if (!url) return '';
        return String(url).trim().replace(/^\.\.\//, '');
    }

    function rewriteEditorImgsForAdmin(html) {
        const div = document.createElement('div');
        div.innerHTML = html || '';
        div.querySelectorAll('img').forEach((img) => {
            const src = img.getAttribute('src');
            if (src) img.setAttribute('src', toAdminImgSrc(src));
        });
        return div.innerHTML;
    }

    function rewriteEditorImgsForSave(html) {
        const div = document.createElement('div');
        div.innerHTML = html || '';
        div.querySelectorAll('img').forEach((img) => {
            const src = img.getAttribute('src');
            if (src) img.setAttribute('src', toRootUrl(src));
        });
        return div.innerHTML;
    }

    function updateNewsCoverPreview(url) {
        const wrap = $('newsCoverPreview');
        const img = $('newsCoverPreviewImg');
        if (!wrap || !img) return;
        const clean = (url || '').trim();
        if (!clean) {
            wrap.classList.add('hidden');
            img.src = '';
            return;
        }
        img.src = toAdminImgSrc(clean);
        wrap.classList.remove('hidden');
    }

    function saveEditorSelection() {
        const editor = $('newsContentEditor');
        const sel = window.getSelection();
        if (!editor || !sel || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (editor.contains(range.commonAncestorContainer)) {
            state.newsSavedRange = range.cloneRange();
        }
    }

    function restoreEditorSelection() {
        const editor = $('newsContentEditor');
        if (!editor) return;
        editor.focus();
        const sel = window.getSelection();
        if (state.newsSavedRange && sel) {
            sel.removeAllRanges();
            sel.addRange(state.newsSavedRange);
        }
    }

    function insertHtmlIntoNewsEditor(html) {
        if (state.newsSourceMode) {
            const ta = $('newsContentSource');
            const start = ta.selectionStart || ta.value.length;
            const end = ta.selectionEnd || ta.value.length;
            ta.value = ta.value.slice(0, start) + html + ta.value.slice(end);
            return;
        }
        restoreEditorSelection();
        if (document.queryCommandSupported && document.queryCommandSupported('insertHTML')) {
            document.execCommand('insertHTML', false, html);
        } else {
            $('newsContentEditor').innerHTML += html;
        }
        saveEditorSelection();
    }

    function resetNewsForm() {
        $('newsIdField').value = '0';
        $('newsTitleInput').value = '';
        $('newsCategoryInput').value = 'announcement';
        $('newsPinnedInput').checked = false;
        $('newsPublishedInput').checked = true;
        $('newsCoverInput').value = '';
        updateNewsCoverPreview('');
        $('newsContentEditor').innerHTML = '';
        $('newsContentSource').value = '';
        if (state.newsSourceMode) {
            toggleNewsHtmlSource(false);
        }
        $('newsFormHeading').textContent = 'สร้าง / แก้ไขข่าวสาร';
    }

    function loadNewsIntoForm(item) {
        $('newsIdField').value = String(item.id);
        $('newsTitleInput').value = item.title || '';
        $('newsCategoryInput').value = item.category || 'announcement';
        $('newsPinnedInput').checked = Number(item.is_pinned) === 1;
        $('newsPublishedInput').checked = Number(item.is_published) === 1;
        $('newsCoverInput').value = item.cover_image || '';
        updateNewsCoverPreview(item.cover_image || '');
        if (state.newsSourceMode) {
            toggleNewsHtmlSource(false);
        }
        $('newsContentEditor').innerHTML = rewriteEditorImgsForAdmin(item.content || '');
        $('newsContentSource').value = item.content || '';
        $('newsFormHeading').textContent = `แก้ไขข่าว #${item.id}`;
        $('newsTitleInput').focus();
    }

    function toggleNewsHtmlSource(forceMode) {
        const nextMode = typeof forceMode === 'boolean' ? forceMode : !state.newsSourceMode;
        const editor = $('newsContentEditor');
        const source = $('newsContentSource');
        const btn = $('toggleNewsHtmlBtn');
        if (nextMode) {
            source.value = rewriteEditorImgsForSave(editor.innerHTML);
            editor.classList.add('hidden');
            source.classList.remove('hidden');
            btn.textContent = 'โหมดมุมมองจริง';
        } else {
            editor.innerHTML = rewriteEditorImgsForAdmin(source.value);
            source.classList.add('hidden');
            editor.classList.remove('hidden');
            btn.textContent = '</> โหมด HTML';
        }
        state.newsSourceMode = nextMode;
    }

    async function uploadNewsImageFile(file) {
        const fd = new FormData();
        fd.append('image', file);
        const res = await apiFetch('api/news.php?action=upload_image', {
            method: 'POST',
            body: fd,
        });
        return res.url;
    }

    async function loadNews() {
        try {
            const data = await apiFetch('api/news.php?action=list');
            const rows = data.news || [];
            state.newsList = rows;
            state.newsMap = new Map(rows.map((r) => [Number(r.id), r]));

            const tbody = $('newsTableBody');
            if (!rows.length) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">ยังไม่มีข่าวสาร</td></tr>';
                return;
            }

            tbody.innerHTML = rows.map((n) => {
                const catLabel = NEWS_CATEGORY_LABELS[n.category] || n.category;
                const pinBadge = Number(n.is_pinned) ? '<span class="badge rarity-legendary" style="margin-right:4px;">ปักหมุด</span>' : '';
                const pubBadge = Number(n.is_published)
                    ? '<span class="badge status-active">เผยแพร่</span>'
                    : '<span class="badge status-banned">ซ่อน</span>';
                return `
                    <tr>
                        <td>
                            ${pinBadge}
                            <a href="../news.html?id=${Number(n.id)}" target="_blank" rel="noopener" style="color:var(--text-primary); font-weight:600; text-decoration:none;">
                                ${escapeHtml(n.title)}
                            </a>
                            <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">${escapeHtml(n.created_at || '')}</div>
                        </td>
                        <td><span class="badge rarity-rare">${escapeHtml(catLabel)}</span></td>
                        <td>${pubBadge}</td>
                        <td>${formatNumber(n.views || 0)}</td>
                        <td>
                            <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                <a href="../news.html?id=${Number(n.id)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">ดูหน้าข่าว</a>
                                <button type="button" class="btn btn-primary btn-sm" data-news-action="edit" data-id="${Number(n.id)}">แก้ไข</button>
                                <button type="button" class="btn btn-danger btn-sm" data-news-action="delete" data-id="${Number(n.id)}">ลบ</button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    /* ============================================================
     * Event Wiring
     * ============================================================ */
    function bindGlobalEvents() {
        // Login Form
        $('loginForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const errBox = $('loginError');
            errBox.classList.add('hidden');
            const btn = $('loginSubmitBtn');
            btn.disabled = true;

            try {
                const data = await apiFetch('api/auth.php?action=login', {
                    method: 'POST',
                    body: {
                        username: $('loginUsername').value.trim(),
                        password: $('loginPassword').value,
                    },
                });
                showToast(data.message || 'เข้าสู่ระบบสำเร็จ', 'success');
                handleLoggedInUI(data.admin);
            } catch (err) {
                errBox.textContent = err.message;
                errBox.classList.remove('hidden');
            } finally {
                btn.disabled = false;
            }
        });

        // Logout
        $('logoutBtn').addEventListener('click', async () => {
            try {
                await apiFetch('api/auth.php?action=logout', { method: 'POST', body: {} });
                showToast('ออกจากระบบเรียบร้อยแล้ว', 'info');
            } catch (_e) {
                // Always switch UI out even on error
            }
            handleLoggedOutUI();
        });

        // Sidebar Tabs
        document.querySelectorAll('#sidebarNav .nav-item').forEach((btn) => {
            btn.addEventListener('click', () => switchTab(btn.dataset.tab));
        });

        // Modal Close Buttons
        document.querySelectorAll('[data-close-modal]').forEach((btn) => {
            btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
        });

        // Dashboard Refresh
        $('refreshDashboardBtn').addEventListener('click', loadDashboard);

        // Users Search & Pagination
        $('userSearchBtn').addEventListener('click', () => loadUsers(1));
        $('userSearchInput').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') loadUsers(1);
        });
        $('userStatusFilter').addEventListener('change', () => loadUsers(1));
        $('usersPrevBtn').addEventListener('click', () => {
            if (state.usersPage > 1) loadUsers(state.usersPage - 1);
        });
        $('usersNextBtn').addEventListener('click', () => {
            if (state.usersPage < state.usersTotalPages) loadUsers(state.usersPage + 1);
        });

        // Users Table Delegated Actions
        $('usersTableBody').addEventListener('click', async (e) => {
            const btn = e.target.closest('[data-user-action]');
            if (!btn) return;
            const uid = Number(btn.dataset.uid);
            const user = state.usersMap.get(uid);
            if (!user) return;

            const act = btn.dataset.userAction;
            if (act === 'edit-char') {
                openEditCharModal(user);
            } else if (act === 'give-item') {
                await openGiveItemModal(user);
            } else if (act === 'ban') {
                $('banModalUserId').value = user.user_id;
                $('banModalUsername').textContent = user.username;
                $('banReasonInput').value = '';
                openModal('banUserModal');
            } else if (act === 'unban') {
                if (!(await showGameConfirm('ยืนยันการปลดแบน', `ต้องการปลดแบนผู้เล่น "${user.username}" ใช่หรือไม่?`))) return;
                try {
                    const res = await apiFetch('api/users.php?action=unban', {
                        method: 'POST',
                        body: { user_id: uid },
                    });
                    showToast(res.message, 'success');
                    loadUsers(state.usersPage);
                } catch (err) {
                    showToast(err.message, 'error');
                }
            }
        });

        // Ban Presets & Form
        document.querySelectorAll('.ban-preset').forEach((btn) => {
            btn.addEventListener('click', () => {
                $('banReasonInput').value = btn.dataset.reason || '';
            });
        });
        $('banUserForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const res = await apiFetch('api/users.php?action=ban', {
                    method: 'POST',
                    body: {
                        user_id: Number($('banModalUserId').value),
                        reason: $('banReasonInput').value.trim(),
                    },
                });
                closeModal('banUserModal');
                showToast(res.message, 'success');
                loadUsers(state.usersPage);
            } catch (err) {
                showToast(err.message, 'error');
            }
        });

        // Edit Character Form
        ['editCharLevel', 'editCharExp', 'editCharAddExp'].forEach((id) => {
            $(id)?.addEventListener('input', updateEditCharExpHint);
        });

        $('editCharForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const res = await apiFetch('api/users.php?action=update_character', {
                    method: 'POST',
                    body: {
                        character_id: Number($('editCharId').value),
                        level: Number($('editCharLevel').value),
                        exp: Number($('editCharExp')?.value || 0),
                        add_exp: Number($('editCharAddExp')?.value || 0),
                        hp: Number($('editCharHp').value),
                        max_hp: Number($('editCharMaxHp').value),
                        atk: Number($('editCharAtk').value),
                        def: Number($('editCharDef').value),
                        agi: Number($('editCharAgi').value),
                        luk: Number($('editCharLuk').value),
                        coins: Number($('editCharCoins').value),
                        gems: Number($('editCharGems').value),
                    },
                });
                closeModal('editCharModal');
                showToast(res.message, 'success');
                loadUsers(state.usersPage);
            } catch (err) {
                showToast(err.message, 'error');
            }
        });

        // Give Item Form
        $('giveItemForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const charId = Number($('giveItemCharId').value);
            const itemId = Number($('giveItemSelect').value);
            if (!itemId) {
                showToast('กรุณาเลือกไอเทมที่ต้องการส่ง', 'error');
                return;
            }
            try {
                const res = await apiFetch('api/users.php?action=give_item', {
                    method: 'POST',
                    body: {
                        character_id: charId,
                        item_id: itemId,
                        quantity: Number($('giveItemQty').value),
                        enhance_level: Number($('giveItemEnhance').value),
                    },
                });
                showToast(res.message, 'success');
                await refreshGiveItemInventory(charId);
            } catch (err) {
                showToast(err.message, 'error');
            }
        });

        // Item Studio & Catalog Events
        $('itemResetFormBtn').addEventListener('click', resetItemForm);
        $('itemCancelEditBtn').addEventListener('click', resetItemForm);
        $('itemProceduralBtn').addEventListener('click', handleProceduralGenerate);

        $('itemForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const itemId = $('itemIdField').value.trim();
            const action = itemId ? 'update' : 'create';
            const spriteData = pixelEditor ? pixelEditor.exportDataUrl() : '';
            const wearSprite = wearEditor ? wearEditor.exportDataUrl() : '';
            const typeVal = $('itemType').value;
            const weaponConfig = typeVal === 'weapon' ? {
                shoot_style: $('wpnShootStyle')?.value || 'bullet',
                spin_speed: Number($('wpnSpinSpeed')?.value || 0),
                trail_effect: $('wpnTrailEffect')?.value || 'smoke_sparks',
                impact_effect: $('wpnImpactEffect')?.value || 'standard',
                hide_hand_on_fly: $('wpnHideHand')?.checked ? 1 : 0,
                bullet_sprite: customBulletDataUrl || '',
            } : null;

            try {
                const res = await apiFetch(`api/items.php?action=${action}`, {
                    method: 'POST',
                    body: {
                        id: itemId ? Number(itemId) : undefined,
                        name: $('itemName').value.trim(),
                        type: typeVal,
                        rarity: $('itemRarity').value,
                        description: $('itemDescription').value.trim(),
                        atk_bonus: Number($('itemAtk').value),
                        def_bonus: Number($('itemDef').value),
                        hp_bonus: Number($('itemHp').value),
                        agi_bonus: Number($('itemAgi').value),
                        luk_bonus: Number($('itemLuk').value),
                        crit_rate: Number($('itemCrit').value),
                        price_coins: Number($('itemPriceCoins').value),
                        price_gems: Number($('itemPriceGems').value),
                        max_stack: Number($('itemMaxStack').value),
                        max_buy_per_tx: Number($('itemMaxBuyPerTx')?.value || 99),
                        is_tradeable: $('itemTradeable').checked ? 1 : 0,
                        is_shop_visible: $('itemShopVisible').checked ? 1 : 0,
                        sprite_data: spriteData,
                        wear_sprite: wearSprite,
                        weapon_config: weaponConfig,
                    },
                });
                showToast(res.message, 'success');
                resetItemForm();
                loadItems();
            } catch (err) {
                showToast(err.message, 'error');
            }
        });

        $('itemSearchBtn').addEventListener('click', loadItems);
        $('itemSearchInput').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') loadItems();
        });
        $('itemFilterType').addEventListener('change', loadItems);
        $('itemFilterRarity').addEventListener('change', loadItems);

        $('itemsTableBody').addEventListener('click', async (e) => {
            const btn = e.target.closest('[data-item-action]');
            if (!btn) return;
            const id = Number(btn.dataset.id);
            const item = state.itemsMap.get(id);
            if (!item) return;

            if (btn.dataset.itemAction === 'edit') {
                loadItemIntoForm(item);
            } else if (btn.dataset.itemAction === 'delete') {
                if (!(await showGameConfirm('ยืนยันการลบไอเทม', `ยืนยันการลบไอเทม "${item.name}" (#${id}) ออกจากระบบถาวร?`))) return;
                try {
                    const res = await apiFetch('api/items.php?action=delete', {
                        method: 'POST',
                        body: { id },
                    });
                    showToast(res.message, 'success');
                    if (Number($('itemIdField').value) === id) {
                        resetItemForm();
                    }
                    loadItems();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            }
        });

        // Enhancement Rates
        $('saveRatesBtn').addEventListener('click', saveRates);
        $('resetRatesBtn').addEventListener('click', async () => {
            if (!(await showGameConfirm('รีเซ็ตเรทตีบวก', 'รีเซ็ตตารางเรทตีบวก +0 ถึง +14 กลับเป็นค่ามาตรฐาน?'))) return;
            try {
                const res = await apiFetch('api/system.php?action=reset_enhancement_rates', {
                    method: 'POST',
                    body: {},
                });
                showToast(res.message, 'success');
                renderRatesTable(res.rates || []);
            } catch (err) {
                showToast(err.message, 'error');
            }
        });

        // Server Config & Logs
        $('toggleGeminiKeyBtn').addEventListener('click', (e) => {
            const input = $('cfgGeminiKey');
            const isHidden = input.type === 'password';
            input.type = isHidden ? 'text' : 'password';
            e.currentTarget.textContent = isHidden ? 'ซ่อน' : 'แสดง';
        });

        $('serverConfigForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const res = await apiFetch('api/system.php?action=save_server_config', {
                    method: 'POST',
                    body: {
                        server_name: $('cfgServerName').value.trim(),
                        maintenance_mode: $('cfgMaintenanceMode').value,
                        exp_rate: parseFloat($('cfgExpRate').value) || 1.0,
                        gold_rate: parseFloat($('cfgGoldRate').value) || 1.0,
                        motd: $('cfgMotd').value.trim(),
                        gemini_api_key: $('cfgGeminiKey').value.trim(),
                    },
                });
                showToast(res.message, 'success');
                loadLogs(1);
            } catch (err) {
                showToast(err.message, 'error');
            }
        });

        $('refreshLogsBtn').addEventListener('click', () => loadLogs(1));
        $('logsFilterBtn').addEventListener('click', () => loadLogs(1));
        $('logsSearchInput').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') loadLogs(1);
        });
        $('logsActionFilter').addEventListener('change', () => loadLogs(1));
        $('logsPrevBtn').addEventListener('click', () => {
            if (state.logsPage > 1) loadLogs(state.logsPage - 1);
        });
        $('logsNextBtn').addEventListener('click', () => {
            if (state.logsPage < state.logsTotalPages) loadLogs(state.logsPage + 1);
        });

        // News Box Management
        $('refreshNewsBtn').addEventListener('click', loadNews);
        $('newNewsBtn').addEventListener('click', resetNewsForm);
        $('resetNewsFormBtn').addEventListener('click', resetNewsForm);

        $('newsCoverInput').addEventListener('input', (e) => {
            updateNewsCoverPreview(e.target.value);
        });

        $('newsCoverFileInput').addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
                const url = await uploadNewsImageFile(file);
                $('newsCoverInput').value = url;
                updateNewsCoverPreview(url);
                showToast('อัปโหลดรูปปกข่าวสำเร็จ', 'success');
            } catch (err) {
                showToast(err.message, 'error');
            } finally {
                e.target.value = '';
            }
        });

        $('newsContentEditor').addEventListener('keyup', saveEditorSelection);
        $('newsContentEditor').addEventListener('mouseup', saveEditorSelection);

        $('toggleNewsHtmlBtn').addEventListener('click', () => toggleNewsHtmlSource());

        document.querySelectorAll('#newsEditorToolbar [data-cmd]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (state.newsSourceMode) toggleNewsHtmlSource(false);
                restoreEditorSelection();
                document.execCommand(btn.dataset.cmd, false, btn.dataset.val || null);
                saveEditorSelection();
            });
        });

        $('newsInsertLinkBtn').addEventListener('click', () => {
            saveEditorSelection();
            const selText = window.getSelection ? String(window.getSelection().toString() || '').trim() : '';
            $('newsLinkTextInput').value = selText;
            $('newsLinkUrlInput').value = '';
            openModal('insertNewsLinkModal');
        });

        $('insertNewsLinkForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const text = $('newsLinkTextInput').value.trim();
            const url = $('newsLinkUrlInput').value.trim();
            if (!text || !url) return;
            const html = `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(text)}</a>&nbsp;`;
            closeModal('insertNewsLinkModal');
            insertHtmlIntoNewsEditor(html);
        });

        $('newsInsertImgBtn').addEventListener('click', () => {
            saveEditorSelection();
            $('newsInlineImgFile').value = '';
            $('newsInlineImgUrl').value = '';
            $('newsInlineImgAlt').value = '';
            openModal('insertNewsImageModal');
        });

        $('insertNewsImageForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = $('insertNewsImgConfirmBtn');
            btn.disabled = true;
            try {
                let url = $('newsInlineImgUrl').value.trim();
                const file = $('newsInlineImgFile').files?.[0];
                if (file) {
                    url = await uploadNewsImageFile(file);
                }
                if (!url) {
                    showToast('กรุณาเลือกไฟล์รูปภาพหรือระบุลิงก์รูปภาพ', 'error');
                    return;
                }
                const alt = $('newsInlineImgAlt').value.trim();
                const displaySrc = state.newsSourceMode ? toRootUrl(url) : toAdminImgSrc(url);
                const html = `<p><img src="${escapeHtml(displaySrc)}" alt="${escapeHtml(alt)}"></p>`;
                closeModal('insertNewsImageModal');
                insertHtmlIntoNewsEditor(html);
            } catch (err) {
                showToast(err.message, 'error');
            } finally {
                btn.disabled = false;
            }
        });

        $('newsForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const rawContent = state.newsSourceMode
                ? $('newsContentSource').value
                : rewriteEditorImgsForSave($('newsContentEditor').innerHTML);
            const btn = $('saveNewsBtn');
            btn.disabled = true;
            try {
                const res = await apiFetch('api/news.php?action=save', {
                    method: 'POST',
                    body: {
                        id: Number($('newsIdField').value || 0),
                        title: $('newsTitleInput').value.trim(),
                        category: $('newsCategoryInput').value,
                        cover_image: toRootUrl($('newsCoverInput').value.trim()),
                        content: rawContent,
                        is_pinned: $('newsPinnedInput').checked,
                        is_published: $('newsPublishedInput').checked,
                    },
                });
                showToast(res.message, 'success');
                resetNewsForm();
                loadNews();
            } catch (err) {
                showToast(err.message, 'error');
            } finally {
                btn.disabled = false;
            }
        });

        $('newsTableBody').addEventListener('click', async (e) => {
            const btn = e.target.closest('[data-news-action]');
            if (!btn) return;
            const id = Number(btn.dataset.id);
            const item = state.newsMap.get(id);
            if (!item) return;

            if (btn.dataset.newsAction === 'edit') {
                loadNewsIntoForm(item);
            } else if (btn.dataset.newsAction === 'delete') {
                if (!(await showGameConfirm('ยืนยันการลบข่าว', `ยืนยันการลบข่าว "${item.title}" ถาวร?`))) return;
                try {
                    const res = await apiFetch('api/news.php?action=delete', {
                        method: 'POST',
                        body: { id },
                    });
                    showToast(res.message, 'success');
                    if (Number($('newsIdField').value) === id) {
                        resetNewsForm();
                    }
                    loadNews();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        pixelEditor = new PixelArtEditor();
        wearEditor = new WearableOverlayEditor();
        syncWeaponConfigVisibility();
        updateBulletPreviewImg();

        $('itemType')?.addEventListener('change', syncWeaponConfigVisibility);
        $('wpnShootStyle')?.addEventListener('change', (e) => {
            const st = e.target.value;
            if (st === 'throw_spin') {
                if ($('wpnSpinSpeed')) $('wpnSpinSpeed').value = '20';
                if ($('wpnTrailEffect')) $('wpnTrailEffect').value = 'slash_sparks';
                if ($('wpnImpactEffect')) $('wpnImpactEffect').value = 'deep_slash';
                if ($('wpnHideHand')) $('wpnHideHand').checked = true;
            } else if (st === 'magic_orb') {
                if ($('wpnSpinSpeed')) $('wpnSpinSpeed').value = '10';
                if ($('wpnTrailEffect')) $('wpnTrailEffect').value = 'arcane_sparkles';
                if ($('wpnImpactEffect')) $('wpnImpactEffect').value = 'arcane_wave';
                if ($('wpnHideHand')) $('wpnHideHand').checked = false;
            } else {
                if ($('wpnSpinSpeed')) $('wpnSpinSpeed').value = '0';
                if ($('wpnTrailEffect')) $('wpnTrailEffect').value = 'smoke_sparks';
                if ($('wpnImpactEffect')) $('wpnImpactEffect').value = 'standard';
                if ($('wpnHideHand')) $('wpnHideHand').checked = false;
            }
            updateBulletPreviewImg();
        });
        $('wpnCopyIconBulletBtn')?.addEventListener('click', () => {
            if (!pixelEditor) return;
            customBulletDataUrl = pixelEditor.exportDataUrl();
            updateBulletPreviewImg();
        });
        $('wpnBulletImportInput')?.addEventListener('change', (e) => {
            const f = e.target.files && e.target.files[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = (ev) => {
                customBulletDataUrl = ev.target.result;
                updateBulletPreviewImg();
            };
            r.readAsDataURL(f);
            e.target.value = '';
        });
        $('wpnClearBulletBtn')?.addEventListener('click', () => {
            customBulletDataUrl = '';
            updateBulletPreviewImg();
        });

        // In-Game 128x128 Asset Browser inside Item Studio
        $('pixelAssetBrowserBtn')?.addEventListener('click', async () => {
            const drawer = $('pixelAssetBrowserDrawer');
            const grid = $('pixelAssetGrid');
            if (!drawer || !grid) return;
            drawer.classList.toggle('hidden');
            if (drawer.classList.contains('hidden')) return;
            grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;font-size:11px;color:var(--text-muted);padding:8px;">กำลังโหลดคลังสไปรท์...</div>';
            try {
                const data = await apiFetch('api/items.php?action=asset_list');
                const assets = data.assets || [];
                if (!assets.length) {
                    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;font-size:11px;color:var(--text-muted);">ไม่พบไฟล์ภาพ</div>';
                    return;
                }
                grid.innerHTML = assets.map((a) => `
                    <button type="button" data-pick-asset="${escapeHtml(a.path)}" title="${escapeHtml(a.path)}"
                        style="display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px;background:rgba(30,41,59,0.85);border:1px solid rgba(148,163,184,0.28);border-radius:6px;cursor:pointer;color:#cbd5e1;">
                        <img src="../${escapeHtml(a.path)}" alt="${escapeHtml(a.name)}" style="width:40px;height:40px;object-fit:contain;image-rendering:pixelated;">
                        <span style="font-size:9px;max-width:54px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(a.name)}</span>
                    </button>
                `).join('');
                grid.querySelectorAll('[data-pick-asset]').forEach((btn) => {
                    btn.addEventListener('click', () => {
                        const p = btn.getAttribute('data-pick-asset');
                        if (pixelEditor && p) {
                            pixelEditor.loadFromDataUrl(p);
                            showToast(`โหลด ${p} เข้า Canvas แล้ว`, 'success');
                        }
                    });
                });
            } catch (err) {
                grid.innerHTML = `<div style="grid-column:1/-1;color:#f87171;font-size:11px;">${escapeHtml(err.message)}</div>`;
            }
        });
        $('pixelAssetCloseBtn')?.addEventListener('click', () => {
            $('pixelAssetBrowserDrawer')?.classList.add('hidden');
        });

        bindGlobalEvents();
        checkSession();
    });
})();
