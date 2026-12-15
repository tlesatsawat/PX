/**
 * Pixel Legends Online - Dungeon Lobby + DUNGEON ROOM (team waiting room)
 * Flow: Lobby (real DB rooms) -> pick dungeon/difficulty -> Create Room
 * -> DUNGEON ROOM modal waits here -> host starts (bots auto-fill on confirm).
 * Battle itself stays local in js/game.js (sandbox engine); bots there act
 * as allied teammates. No native alert()/confirm() is used.
 */
(function () {
  'use strict';

  const PER_PAGE = 6;
  const AVATAR_BASE = { skin_color: '#f1c27d', hair_color: '#8a5a2b', hair_style: 1, gender: 'male', class_type: 'gunner', fashion_body: null, fashion_head: null, fashion_weapon: 'cannon', equipped: {} };
  const BOT_FASHION = {
    gunner:   { hair_color: '#b45309', hair_style: 2, gender: 'female', class_type: 'gunner', fashion_body: 'body_knight', fashion_weapon: 'bow' },
    warrior:  { hair_color: '#374151', hair_style: 4, gender: 'male', class_type: 'warrior', fashion_body: 'body_knight', fashion_weapon: 'axe' },
    assassin: { hair_color: '#1f2937', hair_style: 3, gender: 'male', class_type: 'assassin', fashion_body: 'body_ninja', fashion_weapon: 'dagger' },
    mage:     { hair_color: '#7c3aed', hair_style: 5, gender: 'female', class_type: 'mage', fashion_body: 'body_mage', fashion_weapon: 'staff' },
  };

  let lobby = { category: 'all', hideFull: false, search: '', page: 1, rooms: [] };
  let room = null;          // current DUNGEON ROOM payload from the server
  let roomPoller = null;
  let chatDraft = '';

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function me() {
    const st = window.LobbyState || {};
    const c = st.character || {};
    return {
      id: Number(c.id || c.user_id || window.CURRENT_USER_ID || 0),
      name: c.name || 'Player',
      level: Number(c.level || 1),
      fc: Number(c.combat_power || st.stats?.combat_power || ((Number(c.level) || 1) * 4500)),
      gender: c.gender || 'male',
      hair_color: c.hair_color || '#8a5a2b',
      hair_style: Number(c.hair_style || 1),
      class_type: c.class_type || 'gunner',
      equipped: st.equipped || {},
    };
  }

  function lvlBadge(level) {
    if (typeof window.renderLevelBadge === 'function') return window.renderLevelBadge(Number(level) || 1, 'xs');
    return '<span class="dr-lv">Lv.' + esc(Number(level) || 1) + '</span>';
  }

  function confirmBox(title, message, confirmLabel) {
    if (typeof window.showRpgConfirm === 'function') {
      return window.showRpgConfirm(title, message);
    }
    // Fallback to the built-in RPG overlay (same look, custom labels below).
    const overlay = document.getElementById('rpg-confirm-overlay');
    if (!overlay) return Promise.resolve(false);
    const titleEl = document.getElementById('rpg-confirm-title');
    const msgEl = document.getElementById('rpg-confirm-message');
    const btns = overlay.querySelectorAll('.rpg-btn');
    const oldConfirm = btns[1] ? btns[1].textContent : '';
    const oldCancel = btns[0] ? btns[0].textContent : '';
    if (titleEl) titleEl.innerHTML = esc(title);
    if (msgEl) msgEl.innerHTML = String(message || '').replace(/\n/g, '<br>');
    if (btns[1]) btns[1].textContent = confirmLabel || 'ยืนยัน';
    if (btns[0]) btns[0].textContent = 'ยกเลิก';
    overlay.classList.add('active');
    return new Promise((resolve) => {
      const done = (v) => {
        overlay.classList.remove('active');
        if (btns[1]) btns[1].textContent = oldConfirm;
        if (btns[0]) btns[0].textContent = oldCancel;
        window.removeEventListener('click', onClick, true);
        resolve(Boolean(v));
      };
      const onClick = (e) => {
        if (e.target === btns[1]) done(true);
        else if (e.target === btns[0] || e.target.classList.contains('modal-close')) done(false);
      };
      window.addEventListener('click', onClick, true);
    });
  }

  function alertBox(title, message) {
    if (typeof window.showRpgAlert === 'function') { window.showRpgAlert(title, message); return; }
    const overlay = document.getElementById('rpg-notify-overlay');
    if (!overlay) return;
    const t = document.getElementById('rpg-notify-title');
    const m = document.getElementById('rpg-notify-message');
    if (t) t.textContent = title;
    if (m) m.innerHTML = String(message || '').replace(/\n/g, '<br>');
    overlay.classList.add('active');
  }

  async function api(action, payload) {
    const res = await fetch('api/dungeon_lobby.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(Object.assign({ action }, payload || {})),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) throw new Error(data.error || data.message || ('HTTP ' + res.status));
    return data;
  }

  /* ============================ LOBBY ============================ */
  function ensureLobbyModal() {
    let modal = document.getElementById('dungeon-lobby-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'dungeon-lobby-modal';
    modal.className = 'hibit-modal-window';
    modal.style.display = 'none';
    modal.innerHTML =
      '<div class="dl-header">' +
        '<div class="dl-title-ribbon">ลานดันเจี้ยน • DUNGEON LOBBY</div>' +
        '<button type="button" class="dl-close-btn" id="dl-close-x" aria-label="Close">×</button>' +
      '</div>' +
      '<div id="dungeon-lobby-body">' +
        '<div class="dl-toolbar">' +
          '<div class="dl-tabs" id="dl-tabs">' +
            '<button type="button" class="dl-tab active" data-cat="all">ทั้งหมด</button>' +
            '<button type="button" class="dl-tab" data-cat="forest">ป่ามรกต</button>' +
            '<button type="button" class="dl-tab" data-cat="sky">วิหารฟ้า</button>' +
            '<button type="button" class="dl-tab" data-cat="ocean">มหาสมุทร</button>' +
          '</div>' +
          '<div class="dl-tools">' +
            '<div class="dl-search-wrap"><input type="text" id="dl-search-input" placeholder="ค้นหาเลขห้อง..." /></div>' +
            '<label class="dl-hidefull"><input type="checkbox" id="dl-hide-full" /><span>ซ่อนห้องเต็ม</span></label>' +
            '<button type="button" class="dl-btn-refresh" id="dl-btn-refresh"><span>รีเฟรช<br><small>(Refresh)</small></span></button>' +
          '</div>' +
        '</div>' +
        '<div id="dungeon-room-grid"></div>' +
        '<div class="dl-footer">' +
          '<div class="dl-player-info" id="dl-player-info">ผู้เล่น: - | พลังรบ FC: -</div>' +
          '<div class="dl-pager" id="dl-pager"></div>' +
          '<div class="dl-actions">' +
            '<button type="button" class="dl-btn-create" id="dl-btn-create"><span>สร้างห้องดันเจี้ยน<br><small>(Create Room)</small></span></button>' +
            '<button type="button" class="dl-btn-quick" id="dl-btn-quick"><span>เข้าร่วมด่วน<br><small>(Quick Join)</small></span></button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    document.getElementById('dl-close-x').addEventListener('click', closeLobby);
    document.getElementById('dl-btn-refresh').addEventListener('click', () => fetchRooms());
    document.getElementById('dl-hide-full').addEventListener('change', (e) => { lobby.hideFull = !!e.target.checked; lobby.page = 1; fetchRooms(); });
    document.getElementById('dl-search-input').addEventListener('input', (e) => { lobby.search = e.target.value.trim(); lobby.page = 1; renderGrid(); });
    document.getElementById('dl-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.dl-tab'); if (!btn) return;
      document.querySelectorAll('#dl-tabs .dl-tab').forEach((t) => t.classList.remove('active'));
      btn.classList.add('active'); lobby.category = btn.dataset.cat || 'all'; lobby.page = 1; fetchRooms();
    });
    document.getElementById('dl-btn-create').addEventListener('click', () => openDungeonEntry());
    document.getElementById('dl-btn-quick').addEventListener('click', () => quickJoin());
    window.setDungeonLobbyPage = (p) => {
      const total = Math.max(1, Math.ceil(filteredRooms().length / PER_PAGE));
      lobby.page = Math.min(total, Math.max(1, parseInt(p, 10) || 1)); renderGrid();
    };
    return modal;
  }

  function filteredRooms() {
    let list = Array.isArray(lobby.rooms) ? lobby.rooms.slice() : [];
    if (lobby.category !== 'all') list = list.filter((r) => String(r.dungeon_id || '').indexOf(lobby.category) >= 0 || String(r.category || '') === lobby.category);
    if (lobby.hideFull) list = list.filter((r) => Number(r.player_count) < 4 && r.status === 'waiting');
    if (lobby.search) {
      const q = lobby.search.toLowerCase().replace(/^#/, '');
      list = list.filter((r) => String(r.id).includes(q) || String(r.title || '').toLowerCase().includes(q) || String(r.boss_name || '').toLowerCase().includes(q) || String(r.host_name || '').toLowerCase().includes(q));
    }
    return list;
  }

  function renderGrid() {
    const grid = document.getElementById('dungeon-room-grid'); if (!grid) return;
    const all = filteredRooms();
    const totalPages = Math.max(1, Math.ceil(all.length / PER_PAGE));
    if (lobby.page > totalPages) lobby.page = totalPages;
    const slice = all.slice((lobby.page - 1) * PER_PAGE, lobby.page * PER_PAGE);
    const pager = document.getElementById('dl-pager');
    if (pager) pager.innerHTML = (typeof window.renderPaginationBar === 'function')
      ? window.renderPaginationBar(lobby.page, totalPages, 'setDungeonLobbyPage')
      : ('หน้า ' + lobby.page + ' / ' + totalPages);

    if (!slice.length) {
      grid.innerHTML = '<div class="dl-empty-state"><div class="dl-empty-title">ยังไม่มีห้องที่เปิดรับผู้เล่นในขณะนี้</div>' +
        '<div class="dl-empty-sub">กดปุ่ม "สร้างห้องดันเจี้ยน" ด้านล่างเพื่อเริ่มต้นได้เลย!</div></div>';
      return;
    }
    const ds = window.DungeonDataStore;
    grid.innerHTML = slice.map((r) => {
      const pc = Math.max(1, Math.min(4, Number(r.player_count) || 1));
      const isFull = pc >= 4 || r.status !== 'waiting';
      const boss = ds && r.dungeon_id ? ds.getBoss((ds.getDungeon(r.dungeon_id) || {}).bossId) : null;
      const bossImg = boss && boss.sprite ? esc(boss.sprite) : 'assets/sprites/bosses/boss_cthulhu.png';
      const diffMeta = ds && ds.DIFFICULTY_META ? ds.DIFFICULTY_META[r.difficulty] : null;
      const diffLabel = diffMeta ? (diffMeta.label + ' (' + diffMeta.th + ')') : (r.difficulty || 'NORMAL');
      const btn = isFull
        ? '<button type="button" class="dl-btn-full" disabled>เต็ม<br><small>(Full)</small></button>'
        : '<button type="button" class="dl-btn-join" data-room-id="' + Number(r.id) + '">เข้าร่วม<br><small>(Join)</small></button>';
      return '<div class="dl-card ' + (isFull ? 'is-full' : 'is-waiting') + '">' +
        '<div class="dl-card-top"><span class="dl-card-title">#' + String(r.id).padStart(3, '0') + ' | ' + esc(r.title) + ' [' + esc(diffLabel) + ']' + (r.has_password ? ' (มีรหัสผ่าน)' : '') + '</span>' +
        '<span class="dl-card-slots"><span>' + pc + ' / 4</span></span></div>' +
        '<div class="dl-card-bot"><img class="dl-boss-img" src="' + bossImg + '" alt="" />' +
        '<div class="dl-card-meta">' +
          '<div class="dl-host">' + lvlBadge(r.host_level) + ' <span>' + esc(r.host_name) + '</span></div>' +
          '<div class="dl-boss">บอส: ' + esc(r.boss_name || '') + '</div>' +
          '<div class="dl-status ' + (isFull ? 'full' : 'wait') + '">' + (isFull ? 'ห้องเต็ม (Full)' : 'รอผู้เล่น (Waiting)') + '</div>' +
        '</div>' + btn + '</div></div>';
    }).join('');
    grid.querySelectorAll('.dl-btn-join').forEach((b) => b.addEventListener('click', () => joinRoom(Number(b.dataset.roomId))));
  }

  async function fetchRooms() {
    try {
      const res = await fetch('api/dungeon_lobby.php?action=list', { credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      lobby.rooms = (data && data.ok && Array.isArray(data.rooms)) ? data.rooms : [];
    } catch (_) { lobby.rooms = []; }
    renderGrid();
  }

  function openDungeonEntry() {
    closeLobby();
    if (typeof window.openDungeonModal === 'function') window.openDungeonModal();
    else {
      const legacy = document.getElementById('modal-dungeon');
      if (legacy) { legacy.style.display = 'flex'; legacy.classList.add('active'); }
    }
  }

  async function joinRoom(roomId) {
    try {
      const data = await api('join', { room_id: roomId });
      closeLobby();
      if (data.room) openRoom(data.room);
    } catch (err) {
      alertBox('เข้าร่วมห้องไม่สำเร็จ', err.message || 'กรุณาลองใหม่อีกครั้ง');
    }
  }

  async function quickJoin() {
    try {
      const data = await api('quick_join', {});
      if (data.room_id > 0) { joinRoom(data.room_id); return; }
      alertBox('ยังไม่มีห้องว่าง', 'ตอนนี้ยังไม่มีห้องที่เปิดรออยู่\nกด "สร้างห้องดันเจี้ยน" เพื่อเปิดห้องใหม่ได้เลย');
    } catch (err) {
      alertBox('เข้าร่วมด่วนไม่สำเร็จ', err.message || 'กรุณาลองใหม่อีกครั้ง');
    }
  }

  function openLobby() {
    const modal = ensureLobbyModal();
    const p = me();
    const info = document.getElementById('dl-player-info');
    if (info) info.innerHTML = lvlBadge(p.level) + ' <span>ผู้เล่น: ' + esc(p.name) + ' | พลังรบ FC: ' + p.fc.toLocaleString() + '</span>';
    modal.style.display = 'flex';
    fetchRooms();
  }
  function closeLobby() {
    const modal = document.getElementById('dungeon-lobby-modal');
    if (modal) modal.style.display = 'none';
  }

  /* ============================ DUNGEON ROOM ============================ */
  function ensureRoomModal() {
    let modal = document.getElementById('dungeon-room-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'dungeon-room-modal';
    modal.className = 'hibit-modal-window dr-modal';
    modal.style.display = 'none';
    modal.innerHTML =
      '<div class="dl-header dr-header">' +
        '<div class="dl-title-ribbon">ดันเจี้ยนทีม • DUNGEON ROOM</div>' +
        '<button type="button" class="dl-close-btn" id="dr-close-x" aria-label="Close">×</button>' +
      '</div>' +
      '<div id="dr-info-bar" class="dr-info-bar"></div>' +
      '<div id="dungeon-room-grid" class="dr-grid"></div>' +
      '<div class="dr-bottom-bar">' +
        '<div class="dr-chat-box">' +
          '<div id="dr-chat-log" class="dr-chat-log"></div>' +
          '<div class="dr-chat-row"><input type="text" id="dr-chat-input" maxlength="120" placeholder="พิมพ์ข้อความในห้อง..." />' +
          '<button type="button" id="dr-chat-send" class="dr-btn-small">ส่ง</button></div>' +
        '</div>' +
        '<div class="dr-rewards" id="dr-rewards"></div>' +
        '<div class="dr-actions">' +
          '<button type="button" id="dr-btn-settings" class="dr-btn-settings">ตั้งค่าห้อง<br><small>(Room Settings)</small></button>' +
          '<button type="button" id="dr-btn-ready" class="dr-btn-ready" style="display:none">กดพร้อม<br><small>(READY)</small></button>' +
          '<button type="button" id="dr-btn-start" class="dr-btn-start">เริ่มลุยดันเจี้ยน<br><small>(START DUNGEON)</small></button>' +
        '</div>' +
      '</div>' +
      '<div id="dr-settings-panel" class="dr-settings-panel" style="display:none">' +
        '<div class="dr-settings-card">' +
          '<div class="dr-settings-title">ตั้งค่าห้อง (Room Settings)</div>' +
          '<label>รหัสผ่านห้อง (ว่าง = สาธารณะ)<input type="text" id="dr-set-password" maxlength="20" placeholder="ไม่บังคับ" /></label>' +
          '<div class="dr-settings-hint">เปลี่ยนรหัสผ่านจะมีผลกับห้องถัดไป / สมาชิกใหม่ที่เข้าร่วม</div>' +
          '<div class="dr-settings-row"><button type="button" id="dr-set-close" class="dr-btn-small">ปิด</button>' +
          '<button type="button" id="dr-set-save" class="dr-btn-small dr-btn-gold">บันทึก</button></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    document.getElementById('dr-close-x').addEventListener('click', leaveRoom);
    document.getElementById('dr-chat-send').addEventListener('click', sendChat);
    const chatInput = document.getElementById('dr-chat-input');
    chatInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendChat(); } });
    chatInput.addEventListener('input', (e) => { chatDraft = e.target.value; });
    document.getElementById('dr-btn-start').addEventListener('click', hostStart);
    document.getElementById('dr-btn-ready').addEventListener('click', memberReady);
    const settingsPanel = document.getElementById('dr-settings-panel');
    document.getElementById('dr-btn-settings').addEventListener('click', () => {
      const pw = document.getElementById('dr-set-password');
      if (pw) pw.value = '';
      settingsPanel.style.display = settingsPanel.style.display === 'none' ? 'flex' : 'none';
    });
    document.getElementById('dr-set-close').addEventListener('click', () => { settingsPanel.style.display = 'none'; });
    document.getElementById('dr-set-save').addEventListener('click', saveSettings);
    return modal;
  }

  function saveSettings() {
    const panel = document.getElementById('dr-settings-panel');
    if (panel) panel.style.display = 'none';
    alertBox('บันทึกการตั้งค่าแล้ว', 'ห้องนี้ใช้รหัสผ่านเดิมในการเข้าร่วม\n(การเปลี่ยนด่าน/ความยากทำได้ก่อนสร้างห้อง)');
  }

  function isHost() { return room && Number(me().id) > 0 && Number(room.host_char_id) === Number(me().id); }
  function myMember() {
    if (!room || !Array.isArray(room.members)) return null;
    return room.members.find((m) => !m.is_bot && Number(m.char_id) === Number(me().id)) || null;
  }

  function avatarOpts(m) {
    const HC = window.HeroConfig;
    const rawCls = m.hero_class || m.class_type || m.cls || (m.is_bot ? 'swordsman' : (me().hero_class || me().class_type || 'swordsman'));
    const normCls = HC ? HC.normalizeClass(rawCls) : 'swordsman';
    if (m.is_bot) {
      const f = BOT_FASHION[m.cls] || BOT_FASHION.gunner;
      return Object.assign({}, AVATAR_BASE, f, { hero_class: normCls, class_type: normCls, equipped: {}, noEnhanceEffects: true, hideAura: true, showAura: false });
    }
    const p = me();
    return {
      skin_color: '#f1c27d', hair_color: p.hair_color, hair_style: p.hair_style,
      gender: p.gender, hero_class: normCls, class_type: normCls, fashion_body: null, fashion_head: null,
      fashion_weapon: 'cannon', equipped: p.equipped || {},
      noEnhanceEffects: true, hideAura: true, showAura: false,
    };
  }

  function drawAvatar(canvas, m) {
    if (!canvas || !window.PixelAuth || typeof window.PixelAuth.drawPixelAvatar !== 'function') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    window.PixelAuth.drawPixelAvatar(ctx, canvas.width / 2, canvas.height * 0.64, 2.25, avatarOpts(m), 1);
  }

  function kindLabel(m) {
    if (m.kind === 'host') return 'หัวหน้าห้อง (Host)';
    if (m.is_bot || m.kind === 'bot') return 'ผู้ช่วย AI (BOT)';
    return 'สมาชิก (Member)';
  }

  function renderRoom() {
    const modal = ensureRoomModal();
    if (!room) return;
    const ds = window.DungeonDataStore;
    const dungeon = room.dungeon || (ds && room.dungeon_id ? ds.getDungeon(room.dungeon_id) : null);
    const boss = dungeon && ds ? (ds.getBoss(dungeon.bossId) || {}) : {};
    const diffMeta = ds && ds.DIFFICULTY_META ? (ds.DIFFICULTY_META[room.difficulty] || ds.DIFFICULTY_META.normal) : { label: 'NORMAL', th: 'ปกติ', color: '#38bdf8' };
    const waveTotal = dungeon && dungeon.waves ? dungeon.waves.length : 3;

    const info = document.getElementById('dr-info-bar');
    if (info) {
      info.innerHTML =
        '<span class="dr-info-boss"><img src="' + esc(boss.sprite || 'assets/sprites/bosses/boss_demon_slime.png') + '" alt="" />' +
        '<span>บอส: <strong>' + esc(room.boss_name || boss.name || '') + '</strong></span></span>' +
        '<span class="dr-info-mid">ห้อง #' + String(room.id).padStart(3, '0') + ' | ดันเจี้ยน: ' + esc((dungeon && dungeon.name) || room.title || '') +
        ' | ด่าน 1/' + waveTotal + '</span>' +
        '<span class="dr-info-diff" style="color:' + esc(diffMeta.color || '#fbbf24') + '">ระดับความยาก: ' + esc(diffMeta.label) + ' (' + esc(diffMeta.th) + ')</span>';
    }

    const members = Array.isArray(room.members) ? room.members : [];
    const HC = window.HeroConfig;
    // Assign balanced Isekai roles to any bots missing explicit hero_class
    if (HC) {
      const humanClasses = members.filter((m) => !m.is_bot).map((m) => HC.normalizeClass(m.hero_class || m.class_type || (me().hero_class || me().class_type || 'swordsman')));
      const botsNeedingRole = members.filter((m) => m.is_bot && !m.hero_class);
      const missingRoles = HC.pickMissingClasses(humanClasses, botsNeedingRole.length);
      botsNeedingRole.forEach((b, i) => { b.hero_class = missingRoles[i] || 'swordsman'; b.class_type = b.hero_class; });
    }
    const partyClasses = members.map((m) => (HC ? HC.normalizeClass(m.hero_class || m.class_type || m.cls || (me().hero_class || 'swordsman')) : 'swordsman'));
    const hasSynergy = HC ? HC.hasPartySynergy(partyClasses) : false;

    const infoBarEl = document.getElementById('dr-info-bar');
    if (infoBarEl && hasSynergy) {
      infoBarEl.innerHTML += '<span class="dr-synergy-pill">สมดุลปาร์ตี้ Isekai: ATK/DEF/HP +10%</span>';
    }

    const grid = document.getElementById('dungeon-room-grid');
    const host = isHost();
    if (grid) {
      let html = '';
      for (let slot = 0; slot < 4; slot++) {
        const m = members[slot] || null;
        if (m) {
          const isBot = !!m.is_bot;
          const fc = Number(m.fc) || ((Number(m.level) || 1) * 4500);
          const ready = m.ready || m.kind === 'host' || isBot;
          const clsDef = HC ? HC.getClass(m.hero_class || m.class_type || m.cls || (isBot ? 'swordsman' : (me().hero_class || 'swordsman'))) : null;
          const rolePill = clsDef ? ('<span class="dr-role-badge" style="color:' + clsDef.color + ';border-color:' + clsDef.color + ';">' + clsDef.roleTag + '</span>') : '';
          html += '<div class="dr-card ' + (m.kind === 'host' ? 'is-host' : (isBot ? 'is-bot' : 'is-member')) + '">' +
            '<div class="dr-card-head">' + kindLabel(m) + (isBot ? ' <span class="dr-bot-tag">[BOT]</span>' : '') + '</div>' +
            ((host && slot > 0) ? '<button type="button" class="dr-kick" data-slot="' + slot + '" title="เตะออก">×</button>' : '') +
            '<div class="dr-name-row">' + lvlBadge(m.level) + '<span class="dr-name">' + esc(m.name) + '</span></div>' +
            rolePill +
            '<canvas class="dr-avatar" width="110" height="110" data-slot="' + slot + '"></canvas>' +
            '<div class="dr-fc">พลังรบ FC: ' + fc.toLocaleString() + '</div>' +
            '<div class="dr-ready ' + (ready ? 'on' : 'off') + '">' + (ready ? 'พร้อม (READY)' : 'ยังไม่พร้อม') + '</div>' +
            '<div class="dr-items">' +
              '<button type="button" class="dr-item" data-slot="' + slot + '" data-i="0" title="สกิลพกพา 1">1</button>' +
              '<button type="button" class="dr-item" data-slot="' + slot + '" data-i="1" title="สกิลพกพา 2">2</button>' +
              '<button type="button" class="dr-item" data-slot="' + slot + '" data-i="2" title="สกิลพกพา 3">3</button>' +
            '</div></div>';
        } else {
          html += '<div class="dr-card is-empty">' +
            '<div class="dr-card-head">ว่าง (Empty)</div>' +
            '<div class="dr-empty-figure">+</div>' +
            '<div class="dr-empty-btns">' +
              '<button type="button" class="dr-btn-small dr-invite" data-slot="' + slot + '">เชิญเพื่อน / ค้นหา</button>' +
              '<button type="button" class="dr-btn-small dr-btn-gold dr-addbot" data-slot="' + slot + '">+ เติมบอท AI</button>' +
            '</div>' +
            '<div class="dr-waiting">กำลังรอผู้เล่น...</div></div>';
        }
      }
      grid.innerHTML = html;
      grid.querySelectorAll('.dr-avatar').forEach((cv) => {
        const m = members[Number(cv.dataset.slot)];
        if (m) drawAvatar(cv, m);
      });
      grid.querySelectorAll('.dr-kick').forEach((b) => b.addEventListener('click', () => kickMember(Number(b.dataset.slot))));
      grid.querySelectorAll('.dr-addbot').forEach((b) => b.addEventListener('click', addBot));
      grid.querySelectorAll('.dr-invite').forEach((b) => b.addEventListener('click', () => {
        if (typeof window.openDungeonInviteModal === 'function') {
          window.openDungeonInviteModal(room);
        } else {
          alertBox('เชิญเพื่อน / ค้นหา', 'แชร์รหัสห้อง #' + String(room.id).padStart(3, '0') + ' ให้เพื่อน\nเพื่อนกดเข้าร่วมจากลานดันเจี้ยนได้เลย');
        }
      }));
      grid.querySelectorAll('.dr-item').forEach((b) => b.addEventListener('click', () => {
        if (!isHost() && Number(members[Number(b.dataset.slot)]?.char_id) !== Number(me().id)) return;
        alertBox('สกิลพกพา', 'ช่องสกิลที่ ' + (Number(b.dataset.i) + 1) + ' ของ ' + (members[Number(b.dataset.slot)]?.name || '') + '\nตั้งค่าได้ในกระเป๋าก่อนเริ่มลุยดันเจี้ยน');
      }));
    }

    const rewards = document.getElementById('dr-rewards');
    if (rewards && ds && dungeon) {
      const loot = ds.getLootPreview(dungeon, room.difficulty);
      rewards.innerHTML = '<strong>รางวัลคาดหวัง (Estimated Rewards)</strong>' +
        '<span>เหรียญทอง ' + Number(loot.goldMin || 0).toLocaleString() + ' - ' + Number(loot.goldMax || 0).toLocaleString() + '</span>' +
        '<span>หินตีบวก Lv.' + (loot.stoneLv || 1) + ' x' + (loot.stoneQty || 1) + '</span>' +
        '<span>EXP</span>' +
        (loot.drops || []).map((dname) => '<span>' + esc(dname) + '</span>').join('');
    }

    const chatLog = document.getElementById('dr-chat-log');
    if (chatLog) {
      const list = Array.isArray(room.chat) ? room.chat : [];
      chatLog.innerHTML = list.length
        ? list.map((c) => '<div><strong>' + esc(c.name) + ':</strong> ' + esc(c.text) + '</div>').join('')
        : '<div class="dr-chat-empty">ยังไม่มีข้อความในห้อง</div>';
      chatLog.scrollTop = chatLog.scrollHeight;
    }

    const startBtn = document.getElementById('dr-btn-start');
    const readyBtn = document.getElementById('dr-btn-ready');
    if (startBtn && readyBtn) {
      startBtn.style.display = host ? '' : 'none';
      readyBtn.style.display = host ? 'none' : '';
      const mine = myMember();
      if (!host && mine) readyBtn.textContent = mine.ready ? 'พร้อมแล้ว (READY)' : 'กดพร้อม (READY)';
    }
    void modal;
  }

  function openRoom(roomData) {
    room = roomData;
    const modal = ensureRoomModal();
    modal.style.display = 'flex';
    renderRoom();
    startPolling();
  }

  function closeRoomModal() {
    const modal = document.getElementById('dungeon-room-modal');
    if (modal) modal.style.display = 'none';
    stopPolling();
  }

  function startPolling() {
    stopPolling();
    roomPoller = setInterval(async () => {
      if (!room) { stopPolling(); return; }
      try {
        const data = await api('get', { room_id: room.id });
        if (data.room) {
          const prevStatus = room.status;
          room = data.room;
          renderRoom();
          const input = document.getElementById('dr-chat-input');
          if (input && document.activeElement !== input) input.value = chatDraft;
          if (prevStatus !== 'playing' && room.status === 'playing' && !isHost()) {
            startBattleFromRoom();
          }
        }
      } catch (_) { /* room may be closed */ }
    }, 3000);
  }
  function stopPolling() { if (roomPoller) { clearInterval(roomPoller); roomPoller = null; } }

  async function addBot() {
    if (!room) return;
    if (!isHost()) { alertBox('เฉพาะหัวหน้าห้อง', 'เฉพาะหัวหน้าห้องเท่านั้นที่เติมบอท AI ได้'); return; }
    try {
      const data = await api('add_bot', { room_id: room.id });
      if (data.room) { room = data.room; renderRoom(); }
    } catch (err) { alertBox('เติมบอทไม่สำเร็จ', err.message || 'กรุณาลองใหม่อีกครั้ง'); }
  }

  async function kickMember(slot) {
    if (!room || !isHost()) return;
    const target = (room.members || [])[slot];
    const ok = await confirmBox('เตะออกจากห้อง', 'ต้องการนำ "' + (target?.name || '') + '" ออกจากห้องนี้หรือไม่?', 'เตะออก');
    if (!ok) return;
    try {
      const data = await api('kick', { room_id: room.id, slot: slot });
      if (data.room) { room = data.room; renderRoom(); }
    } catch (err) { alertBox('เตะออกไม่สำเร็จ', err.message || 'กรุณาลองใหม่อีกครั้ง'); }
  }

  async function memberReady() {
    if (!room) return;
    try {
      const data = await api('ready', { room_id: room.id });
      if (data.room) { room = data.room; renderRoom(); }
    } catch (err) { alertBox('กดพร้อมไม่สำเร็จ', err.message || 'กรุณาลองใหม่อีกครั้ง'); }
  }

  async function sendChat() {
    const input = document.getElementById('dr-chat-input');
    const text = ((input && input.value) || chatDraft || '').trim();
    if (!text || !room) return;
    chatDraft = ''; if (input) input.value = '';
    try {
      const data = await api('chat', { room_id: room.id, text: text });
      if (data.room) { room = data.room; renderRoom(); }
    } catch (_) { chatDraft = text; }
  }

  async function hostStart() {
    if (!room || !isHost()) return;
    const members = Array.isArray(room.members) ? room.members : [];
    const humans = members.filter((m) => !m.is_bot).length;
    const unreadyHuman = members.some((m) => !m.is_bot && m.kind !== 'host' && !m.ready);
    if (unreadyHuman) {
      alertBox('ยังเริ่มไม่ได้', 'ยังมีสมาชิกที่ยังไม่กดพร้อม (READY)\nโปรดรอให้สมาชิกทุกคนกดพร้อมก่อน');
      return;
    }
    const fillBots = humans < 4;
    if (fillBots) {
      const ok = await confirmBox(
        'ยืนยันเริ่มลุยดันเจี้ยน',
        'ขณะนี้มีผู้เล่น ' + humans + '/4 คน ต้องการให้ระบบส่ง AI BOT เข้ามาเติมในช่องที่ว่างและเริ่มลุยดันเจี้ยนทันทีหรือไม่?',
        'เติมบอทและเริ่มเลย'
      );
      if (!ok) return;
    }
    try {
      const data = await api('start', { room_id: room.id, fill_bots: fillBots ? 1 : 0 });
      if (data.room) room = data.room;
      startBattleFromRoom();
    } catch (err) {
      alertBox('เริ่มลุยดันเจี้ยนไม่สำเร็จ', err.message || 'กรุณาลองใหม่อีกครั้ง');
    }
  }

  function startBattleFromRoom() {
    if (!room) return;
    const ds = window.DungeonDataStore;
    const resolvedId = room.dungeon_id || (room.dungeon && room.dungeon.id) || 'slime_forest';
    const baseDungeon = (ds && ds.getDungeon(resolvedId)) || room.dungeon || null;
    if (!baseDungeon) { alertBox('ไม่พบข้อมูลดันเจี้ยน', 'กรุณากลับไปเลือกด่านใหม่อีกครั้ง'); return; }
    const wavePlan = (ds && typeof ds.getDungeonWavePlan === 'function') ? ds.getDungeonWavePlan(baseDungeon.id) : null;
    const dungeon = Object.assign({}, baseDungeon, wavePlan ? {
      bossKey: wavePlan.bossKey,
      bossName: wavePlan.bossName,
      stageBg: wavePlan.stageBg,
      waves: wavePlan.waves,
    } : {});
    stopPolling();
    closeRoomModal();
    closeLobby();
    if (typeof window.closeModal === 'function') { window.closeModal('modal-dungeon'); window.closeModal('modal-create-room'); window.closeModal('modal-game-hall'); }
    if (typeof window.showScreen === 'function') window.showScreen('screen-game');
    const st = window.LobbyState || {};
    const allies = (room.members || []).slice(1).map((m) => ({
      name: m.name, level: Number(m.level) || 1, fc: Number(m.fc) || 0,
      isBot: !!m.is_bot, kind: m.kind || 'member', cls: m.cls || null,
      gender: m.is_bot ? ((BOT_FASHION[m.cls] || {}).gender || 'male') : me().gender,
      hair_color: m.is_bot ? ((BOT_FASHION[m.cls] || {}).hair_color || '#8a5a2b') : me().hair_color,
      hair_style: m.is_bot ? ((BOT_FASHION[m.cls] || {}).hair_style || 1) : me().hair_style,
      class_type: m.is_bot ? ((BOT_FASHION[m.cls] || {}).class_type || 'gunner') : me().class_type,
      skin_color: '#f1c27d',
      fashion_body: m.is_bot ? ((BOT_FASHION[m.cls] || {}).fashion_body || null) : null,
      fashion_head: null,
      fashion_weapon: m.is_bot ? ((BOT_FASHION[m.cls] || {}).fashion_weapon || 'cannon') : 'cannon',
      equipped: {},
    }));
    if (typeof window.startDungeonBattle === 'function') {
      window.startDungeonBattle(dungeon, room.difficulty, st.character || {}, st.equipped || {}, allies);
    }
  }

  async function leaveRoom() {
    if (!room) { closeRoomModal(); return; }
    const rid = room.id;
    closeRoomModal();
    room = null;
    try { await api('leave', { room_id: rid }); } catch (_) {}
  }

  /** Called from dungeonUI.js after the player picks dungeon + difficulty. */
  async function createRoomFor(dungeon, difficulty, bossName) {
    const data = await api('create', {
      dungeon: dungeon,
      difficulty: difficulty,
      boss_key: dungeon.bossId || '',
      boss_name: bossName || '',
      title: dungeon.name || '',
    });
    if (data.room) openRoom(data.room);
    return data;
  }

  window.DungeonLobbyUI = {
    open: openLobby,
    close: closeLobby,
    refresh: fetchRooms,
    createRoomFor: createRoomFor,
    openRoom: openRoom,
    closeRoom: closeRoomModal,
    getRoom: () => room,
    joinRoom: joinRoom,
  };
  window.openDungeonLobby = openLobby;
})();
