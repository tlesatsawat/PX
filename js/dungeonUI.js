/**
 * Pixel Legends Online - Dungeon Lobby, Victory Loot Chest, Admin CMS & Play Screen Guard
 */
(function (global) {
  'use strict';

  const DungeonUIState = {
    selectedDungeonId: 'slime_forest',
    selectedDiff: 'easy',
    page: 1,
    adminUnlocked: false,
    adminTab: 'boss',
    editingBossId: 'boss_king_slime',
    editingDungeonId: null,
    draftWaves: [
      { wave: 1, enemies: [{ kind: 'minion', id: 'slime_green', count: 2 }] },
      { wave: 2, enemies: [{ kind: 'boss', id: 'boss_lava_demon', count: 1 }] },
    ],
  };

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* =========================================================================
     1. PLAY-ONLY ANTI-RIGHT-CLICK & ANTI-SELECTION GUARD
     ========================================================================= */
  function isPlayScreenActive() {
    const scr = document.getElementById('screen-game');
    return Boolean(scr && scr.classList.contains('active'));
  }

  function isEditableTarget(el) {
    if (!el || !el.tagName) return false;
    const tag = el.tagName.toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
  }

  document.addEventListener('contextmenu', (e) => {
    if (isPlayScreenActive() && !isEditableTarget(e.target)) {
      e.preventDefault();
    }
  });

  document.addEventListener('selectstart', (e) => {
    if (isPlayScreenActive() && !isEditableTarget(e.target)) {
      e.preventDefault();
      return false;
    }
    return true;
  });

  document.addEventListener('dragstart', (e) => {
    if (isPlayScreenActive() && !isEditableTarget(e.target)) {
      e.preventDefault();
      return false;
    }
    return true;
  });

  /* =========================================================================
     2. DUNGEON EXPEDITION LOBBY
     ========================================================================= */
  const DUNGEONS_PER_PAGE = 3; // Spacious 3x1 row -> 12 dungeons = 4 pages (1/4 .. 4/4)

  const FEATURED_12_ORDER = [
    'slime_forest',
    'sky_sanctuary',
    'ocean_palace',
    'stage_4_crystal',
    'stage_5_pirate',
    'stage_6_clockwork',
    'story_ch1_ant_nest',
    'story_ch2_sunken_bay',
    'story_ch3_elder_forest',
    'story_ch4_sky_citadel',
    'story_ch5_blood_temple',
    'story_ch6_celestial_throne',
  ];

  function getOrderedDungeons(ds) {
    const raw = ds.getDungeons(false) || [];
    const byId = new Map(raw.map((d) => [d.id, d]));
    const ordered = [];
    FEATURED_12_ORDER.forEach((id) => {
      if (byId.has(id)) ordered.push(byId.get(id));
    });
    return ordered.length > 0 ? ordered : raw;
  }

  function changeDungeonPage(page) {
    const ds = global.DungeonDataStore;
    const list = ds ? getOrderedDungeons(ds) : [];
    const totalPages = Math.max(1, Math.ceil(list.length / DUNGEONS_PER_PAGE));
    DungeonUIState.page = Math.min(totalPages, Math.max(1, parseInt(page, 10) || 1));
    const firstOnPage = list[(DungeonUIState.page - 1) * DUNGEONS_PER_PAGE];
    if (firstOnPage) {
      DungeonUIState.selectedDungeonId = firstOnPage.id;
      if (ds && !ds.isDifficultyUnlocked(firstOnPage, DungeonUIState.selectedDiff)) {
        DungeonUIState.selectedDiff = ds.getFirstUnlockedDifficulty(firstOnPage);
      }
    }
    renderDungeonModal();
  }

  function setDungeonPage(page) {
    changeDungeonPage(page);
  }

  async function openDungeonModal(preselectDungeonId) {
    if (!global.DungeonDataStore) return;
    await global.DungeonDataStore.syncFromServer();
    const list = getOrderedDungeons(global.DungeonDataStore);
    if (preselectDungeonId && list.find((d) => d.id === preselectDungeonId)) {
      DungeonUIState.selectedDungeonId = preselectDungeonId;
    } else if (!list.find((d) => d.id === DungeonUIState.selectedDungeonId) && list.length > 0) {
      DungeonUIState.selectedDungeonId = list[0].id;
    }
    const selIdx = list.findIndex((d) => d.id === DungeonUIState.selectedDungeonId);
    DungeonUIState.page = selIdx >= 0 ? Math.floor(selIdx / DUNGEONS_PER_PAGE) + 1 : 1;
    const cur = global.DungeonDataStore.getDungeon(DungeonUIState.selectedDungeonId);
    if (cur && !global.DungeonDataStore.isDifficultyUnlocked(cur, DungeonUIState.selectedDiff)) {
      DungeonUIState.selectedDiff = global.DungeonDataStore.getFirstUnlockedDifficulty(cur);
    }
    renderDungeonModal();
    if (typeof global.openModal === 'function') global.openModal('modal-dungeon');
  }

  function selectDungeonCard(id) {
    DungeonUIState.selectedDungeonId = id;
    const d = global.DungeonDataStore.getDungeon(id);
    if (d && !global.DungeonDataStore.isDifficultyUnlocked(d, DungeonUIState.selectedDiff)) {
      DungeonUIState.selectedDiff = global.DungeonDataStore.getFirstUnlockedDifficulty(d);
    }
    renderDungeonModal();
  }

  function selectDungeonDiff(diff) {
    const d = global.DungeonDataStore.getDungeon(DungeonUIState.selectedDungeonId);
    if (!d || !global.DungeonDataStore.isDifficultyUnlocked(d, diff)) return;
    DungeonUIState.selectedDiff = diff;
    renderDungeonModal();
  }

  function renderDungeonModal() {
    const ds = global.DungeonDataStore;
    if (!ds) return;
    const dungeons = getOrderedDungeons(ds);
    const grid = document.getElementById('dungeon-cards-grid');
    const diffRow = document.getElementById('dungeon-diff-row');
    const lootBox = document.getElementById('dungeon-loot-preview');
    const pagerEl = document.getElementById('dungeon-pagination-wrap') || document.getElementById('dungeon-pagination-bar');
    if (!grid || !diffRow || !lootBox) return;

    const totalPages = Math.max(1, Math.ceil(dungeons.length / DUNGEONS_PER_PAGE));
    if (!DungeonUIState.page || DungeonUIState.page < 1) DungeonUIState.page = 1;
    if (DungeonUIState.page > totalPages) DungeonUIState.page = totalPages;

    const startIdx = (DungeonUIState.page - 1) * DUNGEONS_PER_PAGE;
    const pageItems = dungeons.slice(startIdx, startIdx + DUNGEONS_PER_PAGE);

    if (pagerEl && typeof global.renderPaginationBar === 'function') {
      pagerEl.innerHTML = global.renderPaginationBar(DungeonUIState.page, totalPages, 'changeDungeonPage');
    }

    grid.innerHTML = pageItems.map((d) => {
      const boss = ds.getBoss(d.bossId) || {};
      const theme = ds.TERRAIN_THEMES[d.theme] || ds.TERRAIN_THEMES.forest;
      const minMeta = ds.DIFFICULTY_META[d.minDifficulty || 'easy'];
      const active = d.id === DungeonUIState.selectedDungeonId;
      const bossSprite = boss.sprite || d.bossSprite || 'assets/sprites/dungeons/boss_king_slime.png?v=boss_assets_v2';
      const stageBg = d.stageBg || '';
      return `
        <div class="dungeon-card ${active ? 'active' : ''}" onclick="selectDungeonCard('${esc(d.id)}')">
          <div class="dungeon-boss-stage">
            ${stageBg ? `<div class="dungeon-stage-thumb" style="background-image:url('${esc(stageBg)}');"></div>` : ''}
            <span class="dungeon-badge-pill">${esc(d.badge || 'DUNGEON')}</span>
            <img src="${esc(bossSprite)}" alt="${esc(boss.name || d.name || '')}" style="height:82px; width:auto; max-width:90%; object-fit:contain; image-rendering:pixelated; position:relative; z-index:2;">
          </div>
          <div class="dungeon-card-title">${esc(d.name)}</div>
          <div class="dungeon-card-desc">${esc(d.desc || '')}</div>
          <div class="dungeon-card-meta">
            <span>${esc(theme.name.split('(')[0].trim())}</span>
            <span style="color:${minMeta.color};">ขั้นต่ำ: ${minMeta.label}</span>
          </div>
        </div>
      `;
    }).join('');

    const cur = ds.getDungeon(DungeonUIState.selectedDungeonId) || pageItems[0] || dungeons[0];
    if (!cur) return;

    diffRow.innerHTML = ds.DIFFICULTY_ORDER.map((diffKey) => {
      const meta = ds.DIFFICULTY_META[diffKey];
      const unlocked = ds.isDifficultyUnlocked(cur, diffKey);
      const active = unlocked && DungeonUIState.selectedDiff === diffKey;
      return `
        <button type="button" class="diff-btn ${active ? 'active' : ''} ${!unlocked ? 'locked' : ''}"
          onclick="${unlocked ? `selectDungeonDiff('${diffKey}')` : ''}">
          <span style="color:${meta.color}; font-weight:800;">${meta.label}</span>
          ${unlocked
            ? `<span style="font-size:9.5px; color:var(--text-muted);">HP x${meta.hpMult}</span>`
            : `<span style="font-size:9.5px; color:#f87171; display:inline-flex; align-items:center; gap:2px;"><img src="images/icon_lock.png" class="ui-icon ui-icon-sm" alt=""> ล็อก</span>`}
        </button>
      `;
    }).join('');

    const loot = ds.getLootPreview(cur, DungeonUIState.selectedDiff);
    const diffMeta = ds.DIFFICULTY_META[DungeonUIState.selectedDiff];
    lootBox.innerHTML = `
      <strong style="color:${diffMeta.color}; white-space:nowrap;">${diffMeta.label} (${cur.waves.length}W):</strong>
      <span style="color:#fbbf24; white-space:nowrap;">ทอง ${Number(loot.goldMin).toLocaleString()}–${Number(loot.goldMax).toLocaleString()}</span>
      <span style="background:#1e293b; border:1px solid #38bdf8; border-radius:4px; padding:2px 6px; color:#bae6fd; white-space:nowrap; font-size:10px;">
        หินตีบวก Lv.${loot.stoneLv || 1} x${loot.stoneQty || 1}
      </span>
      ${(loot.drops || []).slice(0, 2).map((name) => `
        <span style="background:#261a3b; border:1px solid #f59e0b; border-radius:4px; padding:2px 6px; color:#fde047; white-space:nowrap; font-size:10px; overflow:hidden; text-overflow:ellipsis;">
          ${esc(name)}
        </span>
      `).join('')}
    `;
  }

  function launchSelectedDungeon() {
    const ds = global.DungeonDataStore;
    const d = ds && ds.getDungeon(DungeonUIState.selectedDungeonId);
    if (!d) return;
    if (!ds.isDifficultyUnlocked(d, DungeonUIState.selectedDiff)) return;

    const startNow = () => {
      if (typeof global.closeModal === 'function') global.closeModal('modal-dungeon');
      if (typeof global.showScreen === 'function') global.showScreen('screen-game');
      const st = global.LobbyState || {};
      if (typeof global.startDungeonBattle === 'function') {
        global.startDungeonBattle(d, DungeonUIState.selectedDiff, st.character || {}, st.equipped || {});
      }
    };

    const storyCh = d.storyChapter || (global.StoryCampaignUI && global.StoryCampaignUI.getChapterByDungeonId(d.id)?.chapter);
    if (storyCh && global.StoryCampaignUI && typeof global.StoryCampaignUI.playCutscene === 'function') {
      if (typeof global.closeModal === 'function') global.closeModal('modal-dungeon');
      global.StoryCampaignUI.playCutscene(storyCh, 'intro', startNow);
      return;
    }
    startNow();
  }

  /* =========================================================================
     3. VICTORY LOOT CHEST REWARDS
     ========================================================================= */
  async function showDungeonVictoryLoot(dungeon, diff) {
    const ds = global.DungeonDataStore;
    const loot = ds ? ds.getLootPreview(dungeon, diff) : { goldMin: 200, goldMax: 400, stoneLv: 1, stoneQty: 2, drops: [] };
    const headEl = document.getElementById('dungeon-loot-header');
    const listEl = document.getElementById('dungeon-loot-items');
    if (headEl) headEl.textContent = `${dungeon.name} [${String(diff).toUpperCase()}]`;
    if (listEl) listEl.innerHTML = '<div style="color:var(--text-muted);">กำลังเปิดหีบสมบัติและส่งไอเทมเข้าคลัง...</div>';

    const showLootBox = () => {
      if (typeof global.openModal === 'function') global.openModal('modal-dungeon-loot');
    };
    const storyCh = dungeon.storyChapter || (global.StoryCampaignUI && global.StoryCampaignUI.getChapterByDungeonId(dungeon.id)?.chapter) || 0;

    try {
      const headers = { 'Content-Type': 'application/json' };
      try {
        const tok = localStorage.getItem('pl_auth_token');
        if (tok) headers['Authorization'] = 'Bearer ' + tok;
      } catch (_) {}
      const res = await fetch('api/dungeon.php?action=claim_reward', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          dungeon_id: dungeon.id,
          boss_id: dungeon.bossId || '',
          story_chapter: storyCh,
          difficulty: diff,
          loot,
        }),
      });
      const data = await res.json();
      if (listEl && data && data.success) {
        const rows = [
          `<div style="display:flex;justify-content:space-between;background:#1a142a;padding:8px 12px;border-radius:6px;border:1px solid #fbbf24;">
            <span style="display:inline-flex;align-items:center;gap:6px;"><img src="images/icon_coin.png" class="ui-icon ui-icon-sm" alt=""> เหรียญทอง</span>
            <strong style="color:#fde047;">+${Number(data.gold_gained).toLocaleString()}</strong>
          </div>`,
          `<div style="display:flex;justify-content:space-between;background:#1a142a;padding:8px 12px;border-radius:6px;border:1px solid #38bdf8;">
            <span>EXP</span>
            <strong style="color:#7dd3fc;">+${Number(data.exp_gained).toLocaleString()} (Lv.${data.level})</strong>
          </div>`,
        ];
        (data.dropped_items || []).forEach((it) => {
          rows.push(`
            <div style="display:flex;justify-content:space-between;align-items:center;background:#231638;padding:8px 12px;border-radius:6px;border:1px solid #a855f7;">
              <span style="display:inline-flex;align-items:center;gap:8px;">
                <img src="${esc(it.pixel_sprite || 'assets/sprites/items/stone_enhance_basic.png')}" style="width:28px;height:28px;image-rendering:pixelated;" alt="">
                <strong style="color:#facc15;">${esc(it.name)}</strong>
              </span>
              <span style="color:#4ade80;">x${it.quantity || 1} (เข้ากระเป๋าแล้ว)</span>
            </div>
          `);
        });
        listEl.innerHTML = rows.join('');
        if (typeof global.refreshCharacterHUD === 'function') global.refreshCharacterHUD();
      }
    } catch (_) {
      if (listEl) listEl.innerHTML = '<div style="color:#fbbf24;">พิชิตบอสสำเร็จ! (โหมดออฟไลน์)</div>';
    }

    if (storyCh && global.StoryCampaignUI && typeof global.StoryCampaignUI.playCutscene === 'function') {
      global.StoryCampaignUI.playCutscene(storyCh, 'outro', showLootBox);
    } else {
      showLootBox();
    }
  }

  function closeDungeonLootToLobby() {
    if (typeof global.closeModal === 'function') global.closeModal('modal-dungeon-loot');
    if (typeof global.stopBattle === 'function') global.stopBattle();
    if (typeof global.showScreen === 'function') global.showScreen('screen-lobby');
    if (typeof global.refreshCharacterHUD === 'function') global.refreshCharacterHUD();
  }

  /* =========================================================================
     4. ADMIN CMS (BOSS EDITOR + SPECIAL DUNGEON BUILDER)
     ========================================================================= */
  async function openDungeonAdminPin() {
    if (!DungeonUIState.adminUnlocked) {
      const pin = typeof global.showGamePrompt === 'function'
        ? await global.showGamePrompt('ยืนยันสิทธิ์แอดมิน', 'กรุณากรอกรหัส PIN ผู้ดูแลระบบ (Default: 1234):', '', 'password')
        : null;
      if (pin === null) return;
      const expected = global.DungeonDataStore ? global.DungeonDataStore.getAdminPin() : '1234';
      if (pin.trim() !== expected) {
        if (typeof global.showRpgAlert === 'function') {
          global.showRpgAlert('รหัส PIN ไม่ถูกต้อง', 'ไม่สามารถเข้าสู่ Dungeon Admin CMS ได้', 'images/icon_alert.png');
        }
        return;
      }
      DungeonUIState.adminUnlocked = true;
    }
    if (global.DungeonDataStore) await global.DungeonDataStore.syncFromServer();
    renderDungeonAdminTab();
    if (typeof global.openModal === 'function') global.openModal('modal-dungeon-admin');
  }

  function switchDungeonAdminTab(tab) {
    DungeonUIState.adminTab = tab;
    document.getElementById('cms-tab-boss-btn')?.classList.toggle('active', tab === 'boss');
    document.getElementById('cms-tab-dungeon-btn')?.classList.toggle('active', tab === 'dungeon');
    renderDungeonAdminTab();
  }

  function renderDungeonAdminTab() {
    const box = document.getElementById('dungeon-cms-content');
    const ds = global.DungeonDataStore;
    if (!box || !ds) return;

    if (DungeonUIState.adminTab === 'boss') {
      const bosses = ds.getBosses();
      if (!ds.getBoss(DungeonUIState.editingBossId) && bosses[0]) {
        DungeonUIState.editingBossId = bosses[0].id;
      }
      const b = ds.getBoss(DungeonUIState.editingBossId);
      const sk = b.skills || {};
      box.innerHTML = `
        <div style="display:grid; grid-template-columns:220px 1fr; gap:14px;">
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${bosses.map((it) => `
              <button type="button" class="rpg-btn ${it.id === b.id ? 'rpg-btn-gold' : 'rpg-btn-ghost'}" style="justify-content:flex-start; gap:8px; text-align:left;" onclick="selectCmsBoss('${esc(it.id)}')">
                <img src="${esc(it.sprite)}" style="width:28px;height:28px;image-rendering:pixelated;" alt="">
                <span style="font-size:12px;">${esc(it.name)}</span>
              </button>
            `).join('')}
          </div>
          <div style="background:#130f20; border:1.5px solid var(--border-iron); border-radius:8px; padding:12px;">
            <div style="display:flex; gap:12px; align-items:center; margin-bottom:10px; flex-wrap:wrap;">
              <img id="cms-boss-img-prev" src="${esc(b.sprite)}" style="width:64px;height:64px;image-rendering:pixelated;background:#090710;border:1px solid var(--border-gold);border-radius:6px;" alt="">
              <div style="flex:1; min-width:180px;">
                <label style="font-size:11px;color:var(--text-muted);">ชื่อบอส (Boss Name)</label>
                <input id="cms-boss-name" class="rpg-input" value="${esc(b.name)}" style="margin-bottom:6px;">
                <div style="display:flex; gap:6px;">
                  <input id="cms-boss-sprite" class="rpg-input" value="${esc(b.sprite)}" placeholder="assets/sprites/dungeons/..." style="font-size:11px;">
                  <label class="rpg-btn rpg-btn-ghost" style="font-size:11px; margin:0; cursor:pointer;">อัปโหลด .png<input type="file" accept="image/png" style="display:none;" onchange="handleCmsBossUpload(this)"></label>
                </div>
              </div>
            </div>
            <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:8px; margin-bottom:10px;">
              ${ds.DIFFICULTY_ORDER.map((df) => {
                const st = (b.stats && b.stats[df]) || { maxHP: 1000, baseATK: 100, DEF: 30, accuracy: 70 };
                return `
                  <div style="background:#0d0a17; border:1px solid var(--border-iron); border-radius:6px; padding:8px;">
                    <div style="font-weight:700; font-size:11px; color:${ds.DIFFICULTY_META[df].color}; margin-bottom:4px;">${ds.DIFFICULTY_META[df].label}</div>
                    <label style="font-size:10px;">HP</label><input id="cms-hp-${df}" type="number" class="rpg-input" style="padding:3px 6px;font-size:12px;" value="${st.maxHP}">
                    <label style="font-size:10px;">ATK</label><input id="cms-atk-${df}" type="number" class="rpg-input" style="padding:3px 6px;font-size:12px;" value="${st.baseATK}">
                    <label style="font-size:10px;">DEF</label><input id="cms-def-${df}" type="number" class="rpg-input" style="padding:3px 6px;font-size:12px;" value="${st.DEF}">
                    <label style="font-size:10px;">Accuracy %</label><input id="cms-acc-${df}" type="number" min="0" max="100" class="rpg-input" style="padding:3px 6px;font-size:12px;" value="${st.accuracy}">
                  </div>
                `;
              }).join('')}
            </div>
            <div style="font-size:12px; font-weight:700; color:var(--text-gold); margin-bottom:6px;">สกิลประจำตัวของบอส (Boss Skills):</div>
            <div style="display:flex; gap:12px; flex-wrap:wrap; font-size:12px; margin-bottom:12px;">
              <label><input type="checkbox" id="cms-sk-three_way" ${sk.three_way ? 'checked' : ''}> ยิงกระจาย 3 ทาง</label>
              <label><input type="checkbox" id="cms-sk-mana_drain" ${sk.mana_drain ? 'checked' : ''}> พ่นพิษ/ช็อตลด Mana</label>
              <label><input type="checkbox" id="cms-sk-tsunami" ${sk.tsunami || sk.tsunami_wave ? 'checked' : ''}> คลื่นสึนามิ</label>
              <label><input type="checkbox" id="cms-sk-summon_slimes" ${sk.summon_slimes ? 'checked' : ''}> เรียกลูกน้องเพิ่ม</label>
              <label><input type="checkbox" id="cms-sk-enrage_double" ${sk.enrage_double ? 'checked' : ''}> โหมดคลั่ง (ยิงเบิ้ล)</label>
              <label>เมื่อเลือด &lt; <input type="number" id="cms-sk-enrage_pct" value="${sk.enrage_pct || 45}" style="width:50px;padding:2px 4px;" class="rpg-input">%</label>
            </div>
            <button type="button" class="rpg-btn rpg-btn-emerald" style="width:100%;" onclick="saveCmsBoss('${esc(b.id)}')">บันทึกค่าพลังบอส (Save)</button>
          </div>
        </div>
      `;
    } else {
      const dungeons = ds.getDungeons(true);
      const bosses = ds.getBosses();
      const minions = Object.values(ds.MONSTER_TEMPLATES);
      box.innerHTML = `
        <div style="display:grid; grid-template-columns:1fr 1.25fr; gap:14px;">
          <div style="display:flex; flex-direction:column; gap:8px; max-height:420px; overflow-y:auto;">
            <button type="button" class="rpg-btn rpg-btn-gold" onclick="startCreateSpecialDungeon()">+ สร้างดันเจี้ยนใหม่ (Create Special Dungeon)</button>
            ${dungeons.map((d) => `
              <div style="background:#130f20; border:1.5px solid var(--border-iron); border-radius:6px; padding:8px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div>
                  <div style="font-weight:700; font-size:12px; color:var(--text-gold);">${esc(d.name)}</div>
                  <div style="font-size:10px; color:var(--text-muted);">${esc(d.badge)} • ขั้นต่ำ ${esc(d.minDifficulty)} • ${d.waves.length} Waves</div>
                </div>
                <div style="display:flex; gap:4px;">
                  <button type="button" class="rpg-btn rpg-btn-ghost" style="font-size:11px; padding:4px 8px;" onclick="toggleDungeonVisible('${esc(d.id)}')">${d.visible !== false ? 'ซ่อน' : 'แสดง'}</button>
                  ${!d.isCore ? `<button type="button" class="rpg-btn rpg-btn-danger" style="font-size:11px; padding:4px 8px;" onclick="deleteCustomDungeon('${esc(d.id)}')">ลบ</button>` : ''}
                </div>
              </div>
            `).join('')}
          </div>
          <div style="background:#130f20; border:1.5px solid var(--border-gold); border-radius:8px; padding:12px;">
            <div style="font-weight:700; color:var(--text-gold); margin-bottom:8px;">+ สร้างดันเจี้ยนพิเศษ (Special Dungeon Creator)</div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px;">
              <div><label style="font-size:11px;">ชื่อดันเจี้ยน</label><input id="cms-dgn-name" class="rpg-input" placeholder="เช่น ดันเจี้ยนกิจกรรม: ราชาปีศาจลาวา"></div>
              <div><label style="font-size:11px;">ป้ายกำกับ</label>
                <select id="cms-dgn-badge" class="rpg-input">
                  <option value="EVENT">EVENT</option><option value="LIMITED">LIMITED</option><option value="BOSS RUSH">BOSS RUSH</option>
                </select>
              </div>
              <div><label style="font-size:11px;">ฉากหลัง / Terrain</label>
                <select id="cms-dgn-theme" class="rpg-input">
                  ${Object.values(ds.TERRAIN_THEMES).map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}
                </select>
              </div>
              <div><label style="font-size:11px;">ความยากเริ่มต้น (Min Difficulty)</label>
                <select id="cms-dgn-min" class="rpg-input">
                  <option value="easy">EASY</option><option value="normal">NORMAL</option><option value="hard">HARD</option><option value="heroic">HEROIC</option>
                </select>
              </div>
            </div>
            <div style="margin-bottom:8px;"><label style="font-size:11px;">คำอธิบายด่าน</label><input id="cms-dgn-desc" class="rpg-input" placeholder="คำอธิบายด่าน..."></div>

            <div style="font-size:12px; font-weight:700; color:#7dd3fc; margin-bottom:4px;">จัดทัพศัตรู (Wave Builder 1–5 Waves):</div>
            <div id="cms-wave-list" style="display:flex; flex-direction:column; gap:5px; margin-bottom:8px; max-height:140px; overflow-y:auto;">
              ${DungeonUIState.draftWaves.map((w, idx) => `
                <div style="display:flex; gap:6px; align-items:center; background:#0d0a17; padding:5px 8px; border-radius:5px; font-size:11px;">
                  <strong>Wave ${idx + 1}</strong>
                  <select class="rpg-input" style="padding:2px 6px;font-size:11px;" onchange="updateDraftWaveUnit(${idx}, this.value)">
                    <optgroup label="ลูกสมุน">${minions.map((m) => `<option value="minion:${m.id}" ${w.enemies[0]?.id === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</optgroup>
                    <optgroup label="บอสใหญ่">${bosses.map((b2) => `<option value="boss:${b2.id}" ${w.enemies[0]?.id === b2.id ? 'selected' : ''}>${esc(b2.name)}</option>`).join('')}</optgroup>
                  </select>
                  <input type="number" min="1" max="5" value="${w.enemies[0]?.count || 1}" style="width:48px;padding:2px 4px;font-size:11px;" class="rpg-input" onchange="updateDraftWaveCount(${idx}, this.value)">
                  ${DungeonUIState.draftWaves.length > 1 ? `<button type="button" class="rpg-btn rpg-btn-danger" style="padding:2px 6px;font-size:10px;" onclick="removeDraftWave(${idx})">×</button>` : ''}
                </div>
              `).join('')}
            </div>
            <button type="button" class="rpg-btn rpg-btn-ghost" style="font-size:11px; padding:4px 8px; margin-bottom:8px;" onclick="addDraftWave()">+ เพิ่ม Wave (สูงสุด 5)</button>

            <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; margin-bottom:10px;">
              <div><label style="font-size:10px;">Gold รางวัล</label><input id="cms-dgn-gold" type="number" class="rpg-input" value="1500"></div>
              <div><label style="font-size:10px;">หินตีบวก Lv.</label><input id="cms-dgn-stonelv" type="number" min="1" max="5" class="rpg-input" value="3"></div>
              <div><label style="font-size:10px;">ไอเทมดรอป (คั่นด้วย ,)</label><input id="cms-dgn-drops" class="rpg-input" value="ขวานศึกยักษ์, ปีกเพลิงสุริยัน"></div>
            </div>
            <button type="button" class="rpg-btn rpg-btn-emerald" style="width:100%;" onclick="saveNewSpecialDungeon()">บันทึกและเปิดดันเจี้ยนทันที!</button>
          </div>
        </div>
      `;
    }
  }

  function selectCmsBoss(id) {
    DungeonUIState.editingBossId = id;
    renderDungeonAdminTab();
  }

  function handleCmsBossUpload(input) {
    const f = input.files && input.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => {
      const inp = document.getElementById('cms-boss-sprite');
      const prev = document.getElementById('cms-boss-img-prev');
      if (inp) inp.value = ev.target.result;
      if (prev) prev.src = ev.target.result;
    };
    r.readAsDataURL(f);
  }

  function saveCmsBoss(bossId) {
    const ds = global.DungeonDataStore;
    const b = ds.getBoss(bossId);
    if (!b) return;
    b.name = (document.getElementById('cms-boss-name')?.value || b.name).trim();
    b.sprite = (document.getElementById('cms-boss-sprite')?.value || b.sprite).trim();
    ds.DIFFICULTY_ORDER.forEach((df) => {
      b.stats[df] = {
        maxHP: Math.max(100, Number(document.getElementById(`cms-hp-${df}`)?.value || 1000)),
        baseATK: Math.max(10, Number(document.getElementById(`cms-atk-${df}`)?.value || 100)),
        DEF: Math.max(0, Number(document.getElementById(`cms-def-${df}`)?.value || 20)),
        accuracy: Math.max(0, Math.min(100, Number(document.getElementById(`cms-acc-${df}`)?.value || 70))),
      };
    });
    b.skills = Object.assign(b.skills || {}, {
      three_way: Boolean(document.getElementById('cms-sk-three_way')?.checked),
      mana_drain: Boolean(document.getElementById('cms-sk-mana_drain')?.checked),
      tsunami: Boolean(document.getElementById('cms-sk-tsunami')?.checked),
      tsunami_wave: Boolean(document.getElementById('cms-sk-tsunami')?.checked),
      summon_slimes: Boolean(document.getElementById('cms-sk-summon_slimes')?.checked),
      enrage_double: Boolean(document.getElementById('cms-sk-enrage_double')?.checked),
      enrage_pct: Math.max(10, Math.min(90, Number(document.getElementById('cms-sk-enrage_pct')?.value || 45))),
    });
    ds.saveBoss(b);
    if (typeof global.showRpgAlert === 'function') {
      global.showRpgAlert('บันทึกสำเร็จ', `อัปเดตค่าพลังของ ${b.name} เรียบร้อยแล้ว`, 'images/icon_success.png');
    }
    renderDungeonAdminTab();
  }

  function startCreateSpecialDungeon() {
    DungeonUIState.draftWaves = [
      { wave: 1, enemies: [{ kind: 'minion', id: 'slime_spike', count: 2 }] },
      { wave: 2, enemies: [{ kind: 'boss', id: 'boss_lava_demon', count: 1 }] },
    ];
    renderDungeonAdminTab();
  }

  function addDraftWave() {
    if (DungeonUIState.draftWaves.length >= 5) return;
    DungeonUIState.draftWaves.push({ wave: DungeonUIState.draftWaves.length + 1, enemies: [{ kind: 'minion', id: 'slime_green', count: 2 }] });
    renderDungeonAdminTab();
  }

  function removeDraftWave(idx) {
    DungeonUIState.draftWaves.splice(idx, 1);
    renderDungeonAdminTab();
  }

  function updateDraftWaveUnit(idx, val) {
    const [kind, id] = val.split(':');
    if (DungeonUIState.draftWaves[idx]) {
      DungeonUIState.draftWaves[idx].enemies = [{ kind, id, count: DungeonUIState.draftWaves[idx].enemies[0]?.count || 1 }];
    }
  }

  function updateDraftWaveCount(idx, count) {
    if (DungeonUIState.draftWaves[idx]?.enemies[0]) {
      DungeonUIState.draftWaves[idx].enemies[0].count = Math.max(1, Math.min(5, Number(count) || 1));
    }
  }

  function saveNewSpecialDungeon() {
    const ds = global.DungeonDataStore;
    const name = (document.getElementById('cms-dgn-name')?.value || '').trim();
    if (!name) {
      if (typeof global.showRpgAlert === 'function') global.showRpgAlert('กรอกชื่อด่าน', 'กรุณาระบุชื่อดันเจี้ยนพิเศษ', 'images/icon_alert.png');
      return;
    }
    const minDiff = document.getElementById('cms-dgn-min')?.value || 'easy';
    const minIdx = ds.DIFFICULTY_ORDER.indexOf(minDiff);
    const enabledDiffs = ds.DIFFICULTY_ORDER.slice(minIdx);
    const lastWave = DungeonUIState.draftWaves[DungeonUIState.draftWaves.length - 1];
    const bossEntry = lastWave?.enemies.find((e) => e.kind === 'boss') || { id: 'boss_lava_demon' };
    const goldBase = Math.max(200, Number(document.getElementById('cms-dgn-gold')?.value || 1000));
    const stoneLv = Math.max(1, Math.min(5, Number(document.getElementById('cms-dgn-stonelv')?.value || 2)));
    const drops = (document.getElementById('cms-dgn-drops')?.value || '').split(',').map((s) => s.trim()).filter(Boolean);

    const lootTable = {};
    ds.DIFFICULTY_ORDER.forEach((df, i) => {
      const m = 1 + i * 0.5;
      lootTable[df] = {
        goldMin: Math.round(goldBase * m * 0.8),
        goldMax: Math.round(goldBase * m * 1.2),
        stoneLv: Math.min(5, stoneLv + (i >= 2 ? 1 : 0)),
        stoneQty: 2 + i,
        drops,
      };
    });

    const newDungeon = {
      id: 'custom_' + Date.now(),
      name,
      desc: (document.getElementById('cms-dgn-desc')?.value || 'ดันเจี้ยนกิจกรรมพิเศษจากทีมงาน').trim(),
      badge: document.getElementById('cms-dgn-badge')?.value || 'EVENT',
      theme: document.getElementById('cms-dgn-theme')?.value || 'volcano',
      minDifficulty: minDiff,
      enabledDifficulties: enabledDiffs,
      bossId: bossEntry.id,
      visible: true,
      isCore: false,
      waves: DungeonUIState.draftWaves.map((w, i) => ({ wave: i + 1, enemies: w.enemies })),
      lootTable,
    };

    ds.saveDungeon(newDungeon);
    renderDungeonAdminTab();
    if (document.getElementById('modal-dungeon')?.classList.contains('active')) renderDungeonModal();
    if (typeof global.showRpgAlert === 'function') global.showRpgAlert('สร้างดันเจี้ยนสำเร็จ!', `${name} พร้อมให้ผู้เล่นเข้าท้าทายแล้ว`, 'images/icon_success.png');
  }

  function toggleDungeonVisible(id) {
    const ds = global.DungeonDataStore;
    const d = ds.getDungeon(id);
    if (!d) return;
    d.visible = d.visible === false;
    ds.saveDungeon(d);
    renderDungeonAdminTab();
  }

  function deleteCustomDungeon(id) {
    global.DungeonDataStore.deleteDungeon(id);
    renderDungeonAdminTab();
  }

  async function exportDungeonCmsJson() {
    const txt = global.DungeonDataStore.exportJson();
    if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
    if (typeof global.showGamePrompt === 'function') {
      await global.showGamePrompt('สำรองข้อมูล Dungeon CMS', 'คัดลอก JSON สำรองข้อมูล (คัดลอกลงคลิปบอร์ดให้แล้ว):', txt);
    }
  }

  async function importDungeonCmsJson() {
    const txt = typeof global.showGamePrompt === 'function'
      ? await global.showGamePrompt('นำเข้าข้อมูล Dungeon CMS', 'วาง JSON ที่ต้องการนำเข้า:', '')
      : null;
    if (!txt) return;
    try {
      global.DungeonDataStore.importJson(txt);
      renderDungeonAdminTab();
      if (typeof global.showRpgAlert === 'function') global.showRpgAlert('นำเข้าสำเร็จ', 'อัปเดตข้อมูล Dungeon CMS เรียบร้อย', 'images/icon_success.png');
    } catch (e) {
      if (typeof global.showRpgAlert === 'function') global.showRpgAlert('JSON ไม่ถูกต้อง', e.message, 'images/icon_alert.png');
    }
  }

  function resetDungeonCmsDefault() {
    global.DungeonDataStore.resetDefault();
    renderDungeonAdminTab();
    if (typeof global.showRpgAlert === 'function') global.showRpgAlert('คืนค่าเริ่มต้นแล้ว', 'รีเซ็ตข้อมูลบอสและ 3 ดันเจี้ยนหลักเรียบร้อย', 'images/icon_success.png');
  }

  /* =========================================================================
     5. ROOM CREATION STAGE SELECTOR & RANDOMIZER (13 PVE STAGES + PVP)
     ========================================================================= */
  const RoomStageState = {
    mode: 'pve', // 'pve' | 'pvp'
    selectedStageId: 'random',
    selectedDiff: 'normal',
    isSpinning: false,
  };

  async function initRoomStageSelector() {
    if (global.DungeonDataStore) {
      await global.DungeonDataStore.syncFromServer();
    }
    renderRoomStageSelector();
  }

  function selectRoomMode(mode) {
    RoomStageState.mode = mode === 'pvp' ? 'pvp' : 'pve';
    renderRoomStageSelector();
  }

  function selectRoomStage(stageId) {
    if (RoomStageState.isSpinning) return;
    RoomStageState.selectedStageId = stageId;
    const ds = global.DungeonDataStore;
    if (stageId !== 'random' && ds) {
      const d = ds.getDungeon(stageId);
      if (d && !ds.isDifficultyUnlocked(d, RoomStageState.selectedDiff)) {
        RoomStageState.selectedDiff = ds.getFirstUnlockedDifficulty(d);
      }
    }
    renderRoomStageSelector();
  }

  function selectRoomDiff(diff) {
    if (RoomStageState.isSpinning) return;
    RoomStageState.selectedDiff = diff;
    const ds = global.DungeonDataStore;
    if (RoomStageState.selectedStageId !== 'random' && ds) {
      const d = ds.getDungeon(RoomStageState.selectedStageId);
      if (d && !ds.isDifficultyUnlocked(d, diff)) {
        RoomStageState.selectedStageId = 'random';
      }
    }
    renderRoomStageSelector();
  }

  function renderRoomStageSelector() {
    const pveSec = document.getElementById('room-pve-section');
    const pvpSec = document.getElementById('room-pvp-section');
    const btnPve = document.getElementById('btn-room-mode-pve');
    const btnPvp = document.getElementById('btn-room-mode-pvp');
    const btnSub = document.getElementById('btn-submit-create-room');
    if (!pveSec || !pvpSec) return;

    const isPve = RoomStageState.mode === 'pve';
    pveSec.style.display = isPve ? 'flex' : 'none';
    pvpSec.style.display = isPve ? 'none' : 'flex';
    if (btnPve) btnPve.className = isPve ? 'rpg-btn rpg-btn-gold' : 'rpg-btn rpg-btn-ghost';
    if (btnPvp) btnPvp.className = !isPve ? 'rpg-btn rpg-btn-gold' : 'rpg-btn rpg-btn-ghost';
    if (btnSub) btnSub.textContent = isPve ? (RoomStageState.selectedStageId === 'random' ? 'สุ่มด่าน & เริ่มสู้!' : 'เริ่มลุยด่าน PVE!') : 'สร้างห้อง PvP เลย';
    if (!isPve) return;

    const ds = global.DungeonDataStore;
    if (!ds) return;
    const allStages = ds.getDungeons(false);
    const diffBar = document.getElementById('room-diff-bar');
    if (diffBar) {
      diffBar.innerHTML = ds.DIFFICULTY_ORDER.map((dk) => {
        const meta = ds.DIFFICULTY_META[dk];
        const active = RoomStageState.selectedDiff === dk;
        return `<button type="button" class="diff-btn ${active ? 'active' : ''}" style="padding:4px 10px; font-size:11px; border-color:${active ? meta.color : ''}; color:${active ? meta.color : ''};" onclick="selectRoomDiff('${dk}')">${meta.label} (${meta.th})</button>`;
      }).join('');
    }

    const grid = document.getElementById('room-stage-grid');
    if (grid) {
      const randActive = RoomStageState.selectedStageId === 'random';
      const randCard = `
        <div id="room-stage-card-random" class="dungeon-card ${randActive ? 'active' : ''}" style="padding:8px; cursor:pointer; border-color:${randActive ? '#facc15' : ''};" onclick="selectRoomStage('random')">
          <div style="position:relative; height:68px; border-radius:6px; overflow:hidden; margin-bottom:6px; border:1px solid rgba(250,204,21,0.4);">
            <img src="assets/pve_stages/random_stage.png?v=4" style="width:100%; height:100%; object-fit:cover; image-rendering:pixelated;">
          </div>
          <div style="font-size:12px; font-weight:800; color:#fde047;">สุ่มด่าน (Random)</div>
          <div style="font-size:10px; color:var(--text-muted);">สุ่มจากด่านที่เล่นได้ในระดับ ${RoomStageState.selectedDiff.toUpperCase()}</div>
        </div>
      `;

      const stageCards = allStages.map((d) => {
        const boss = ds.getBoss(d.bossId) || {};
        const unlocked = ds.isDifficultyUnlocked(d, RoomStageState.selectedDiff);
        const active = RoomStageState.selectedStageId === d.id;
        const bgUrl = d.stageBg || 'assets/pve_stages/stage_1_bg.png';
        return `
          <div id="room-stage-card-${d.id}" class="dungeon-card ${active ? 'active' : ''}" style="padding:8px; cursor:pointer; opacity:${unlocked ? '1' : '0.45'};" onclick="selectRoomStage('${d.id}')">
            <div style="position:relative; height:68px; border-radius:6px; overflow:hidden; margin-bottom:6px; background:#0f172a;">
              <img src="${bgUrl}?v=4" style="width:100%; height:100%; object-fit:cover; image-rendering:pixelated;">
              <img src="${boss.sprite || 'assets/sprites/dungeons/boss_king_slime.png'}?v=4" style="position:absolute; right:4px; bottom:2px; width:46px; height:46px; image-rendering:pixelated; filter:drop-shadow(0 2px 4px #000);">
              <span style="position:absolute; left:4px; top:4px; font-size:9px; font-weight:800; background:rgba(15,23,42,0.85); color:#fde047; padding:1px 5px; border-radius:4px;">${d.badge || 'STAGE'}</span>
              ${!unlocked ? `<span style="position:absolute; left:4px; bottom:4px; font-size:9px; background:rgba(220,38,38,0.9); color:#fff; padding:1px 5px; border-radius:4px;">ขั้นต่ำ ${(d.minDifficulty || 'easy').toUpperCase()}</span>` : ''}
            </div>
            <div style="font-size:11px; font-weight:700; color:#f8fafc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${d.name}</div>
            <div style="font-size:10px; color:#94a3b8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${boss.name || ''}</div>
          </div>
        `;
      }).join('');

      grid.innerHTML = randCard + stageCards;
    }

    const preview = document.getElementById('room-stage-preview');
    if (preview) {
      if (RoomStageState.selectedStageId === 'random') {
        const eligible = ds.getEligibleDungeonsForDifficulty(RoomStageState.selectedDiff);
        preview.innerHTML = `
          <div style="font-weight:800; color:#fde047; margin-bottom:4px;">โหมดสุ่มด่านอัตโนมัติ (${RoomStageState.selectedDiff.toUpperCase()})</div>
          <div style="font-size:12px; color:#cbd5e1;">ระบบจะสุ่ม 1 ด่านจากทั้งหมด <strong>${eligible.length} ด่าน</strong> ที่เปิดให้เล่นระดับ ${RoomStageState.selectedDiff.toUpperCase()} พร้อมแอนิเมชันสล็อตก่อนเข้าต่อสู้</div>
        `;
      } else {
        const d = ds.getDungeon(RoomStageState.selectedStageId);
        if (d) {
          const loot = ds.getLootPreview(d, RoomStageState.selectedDiff);
          const drops = (loot.drops && loot.drops.length) ? loot.drops.join(', ') : 'ไอเทมพื้นฐาน + หินตีบวก';
          preview.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div>
                <div style="font-weight:800; color:#fde047;">${d.name}</div>
                <div style="font-size:11px; color:#94a3b8;">${d.desc || ''}</div>
              </div>
              <div style="font-size:11px; color:#38bdf8; text-align:right;">
                Gold ${loot.goldMin}-${loot.goldMax} • หินตีบวก Lv.${loot.stoneLv} x${loot.stoneQty}<br>
                <span style="color:#fde047;">ดรอป: ${drops}</span>
              </div>
            </div>
          `;
        }
      }
    }
  }

  function submitCreateOrLaunchRoom() {
    if (RoomStageState.mode === 'pvp') {
      if (typeof global.submitCreateRoom === 'function') global.submitCreateRoom();
      return;
    }
    const ds = global.DungeonDataStore;
    if (!ds || RoomStageState.isSpinning) return;

    const launchWith = (dungeonObj) => {
      if (typeof global.closeModal === 'function') global.closeModal('modal-create-room');
      if (typeof global.closeModal === 'function') global.closeModal('modal-game-hall');
      if (typeof global.showScreen === 'function') global.showScreen('screen-game');
      const st = global.LobbyState || {};
      if (typeof global.startDungeonBattle === 'function') {
        global.startDungeonBattle(dungeonObj, RoomStageState.selectedDiff, st.character || {}, st.equipped || {});
      }
    };

    if (RoomStageState.selectedStageId !== 'random') {
      const d = ds.getDungeon(RoomStageState.selectedStageId);
      if (d) launchWith(d);
      return;
    }

    // Slot-machine random stage animation across eligible stages for selected difficulty
    const eligible = ds.getEligibleDungeonsForDifficulty(RoomStageState.selectedDiff);
    if (!eligible.length) return;
    const chosen = eligible[Math.floor(Math.random() * eligible.length)];
    RoomStageState.isSpinning = true;
    const preview = document.getElementById('room-stage-preview');
    let tick = 0;
    const timer = setInterval(() => {
      const sample = eligible[tick % eligible.length];
      document.querySelectorAll('#room-stage-grid .dungeon-card').forEach((el) => el.classList.remove('active'));
      const el = document.getElementById('room-stage-card-' + sample.id);
      if (el) {
        el.classList.add('active');
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      if (preview) {
        preview.innerHTML = `<div style="font-weight:800; color:#fde047; font-size:14px;">กำลังสุ่มด่าน... ${sample.name}</div>`;
      }
      tick++;
      if (tick >= 12) {
        clearInterval(timer);
        document.querySelectorAll('#room-stage-grid .dungeon-card').forEach((c) => c.classList.remove('active'));
        const fin = document.getElementById('room-stage-card-' + chosen.id);
        if (fin) fin.classList.add('active');
        if (preview) {
          preview.innerHTML = `<div style="font-weight:800; color:#4ade80; font-size:15px;">สุ่มได้ด่าน: ${chosen.name}! กำลังเข้าสู่สมรภูมิ...</div>`;
        }
        setTimeout(() => {
          RoomStageState.isSpinning = false;
          launchWith(chosen);
        }, 550);
      }
    }, 95);
  }

  /* =========================================================================
     6. POWER BAR VISUAL MARKER, LANDSCAPE LOCK & PWA INSTALL GUIDE
     ========================================================================= */
  let deferredInstallPrompt = null;

  function initPowerBarMarker() {
    const track = document.getElementById('power-bar-track');
    const marker = document.getElementById('power-bar-marker');
    if (!track || !marker || track.dataset.markerBound) return;
    track.dataset.markerBound = '1';

    const placeMarker = (clientX) => {
      const rect = track.getBoundingClientRect();
      if (!rect.width) return;
      const pct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / rect.width) * 100)));
      marker.style.left = pct + '%';
      marker.setAttribute('data-pct', pct + '%');
      marker.style.display = 'block';
    };

    track.addEventListener('pointerdown', (e) => {
      if (e.button === 2) {
        marker.style.display = 'none';
        return;
      }
      placeMarker(e.clientX);
    });
    track.addEventListener('dblclick', () => {
      marker.style.display = 'none';
    });
  }

  function checkOrientationLock() {
    const overlay = document.getElementById('orientation-lock-overlay');
    if (!overlay) return;
    const isPortrait = window.innerHeight > window.innerWidth;
    const isMobileOrTablet = window.innerWidth <= 960 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    overlay.classList.toggle('active', Boolean(isPortrait && isMobileOrTablet));
  }

  function openPwaInstallGuide() {
    const wrap = document.getElementById('pwa-native-install-wrap');
    if (wrap) wrap.style.display = deferredInstallPrompt ? 'block' : 'none';
    if (typeof global.openModal === 'function') global.openModal('modal-pwa-guide');
    else {
      const m = document.getElementById('modal-pwa-guide');
      if (m) m.classList.add('active');
    }
  }

  async function triggerNativePwaInstall() {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try { await deferredInstallPrompt.userChoice; } catch (_) {}
    deferredInstallPrompt = null;
    const wrap = document.getElementById('pwa-native-install-wrap');
    if (wrap) wrap.style.display = 'none';
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const wrap = document.getElementById('pwa-native-install-wrap');
    if (wrap) wrap.style.display = 'block';
  });

  window.addEventListener('resize', checkOrientationLock);
  window.addEventListener('orientationchange', checkOrientationLock);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initPowerBarMarker();
      checkOrientationLock();
    });
  } else {
    initPowerBarMarker();
    checkOrientationLock();
  }

  Object.assign(global, {
    openDungeonModal,
    changeDungeonPage,
    setDungeonPage,
    selectDungeonCard,
    selectDungeonDiff,
    launchSelectedDungeon,
    showDungeonVictoryLoot,
    closeDungeonLootToLobby,
    openDungeonAdminPin,
    switchDungeonAdminTab,
    selectCmsBoss,
    handleCmsBossUpload,
    saveCmsBoss,
    startCreateSpecialDungeon,
    addDraftWave,
    removeDraftWave,
    updateDraftWaveUnit,
    updateDraftWaveCount,
    saveNewSpecialDungeon,
    toggleDungeonVisible,
    deleteCustomDungeon,
    exportDungeonCmsJson,
    importDungeonCmsJson,
    resetDungeonCmsDefault,
    initRoomStageSelector,
    selectRoomMode,
    selectRoomStage,
    selectRoomDiff,
    submitCreateOrLaunchRoom,
    openPwaInstallGuide,
    triggerNativePwaInstall,
  });
})(typeof window !== 'undefined' ? window : globalThis);
