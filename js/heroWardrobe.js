/**
 * Pixel Legends Online - Hero Class & Skin Wardrobe (Hi-Bit 128-Bit Zero-Scroll 100dvh)
 * Left: Live 60fps SpriteAnimator preview (Idle / Walk / Attack) + Effect Aura
 * Right Top: 5-Class Switcher + 5 Skills with Lv.1-5 Upgrade
 * Right Bottom: Paginated Skin Collection (Equip / Unlock with Gold or Gems)
 */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  let state = {
    heroClass: 'swordsman',
    heroSkin: 'hero_swordsman',
    unlockedSkins: ['hero_tank', 'hero_swordsman', 'hero_mage', 'hero_support', 'hero_assassin', 'skin_01'],
    skillLevels: {},
    skinPrices: {},
    gold: 0,
    gems: 0,
    previewAnim: 'idle',
    skinPage: 1,
    rafId: null,
    animator: null,
    lastTs: 0,
  };

  function closeWardrobe() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    const el = document.getElementById('hero-wardrobe-overlay');
    if (el) el.remove();
  }

  function startPreviewLoop() {
    if (state.rafId) cancelAnimationFrame(state.rafId);
    const key = state.heroSkin || ('hero_' + state.heroClass);
    const cat = key.startsWith('skin_') ? 'skins' : 'heroes';
    state.animator = new global.SpriteAnimator(cat, key);
    state.animator.play(state.previewAnim, { loop: state.previewAnim !== 'attack', force: true });
    state.lastTs = performance.now();

    const tick = (now) => {
      const cv = document.getElementById('hw-preview-canvas');
      if (!cv) { state.rafId = null; return; }
      const dt = Math.min(0.05, Math.max(0.001, (now - state.lastTs) / 1000));
      state.lastTs = now;
      if (state.animator) {
        if (state.previewAnim === 'attack' && state.animator.finished) {
          state.animator.play('attack', { loop: false, force: true });
        }
        state.animator.update(dt);
      }
      const ctx = cv.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.imageSmoothingEnabled = false;
        const eq = (global.LobbyState && global.LobbyState.equipped) || {};
        const timeSec = now / 1000;
        if (global.EnhanceEffects && typeof global.EnhanceEffects.drawBehindEffects === 'function') {
          global.EnhanceEffects.drawBehindEffects(ctx, cv.width / 2, cv.height * 0.56, 66, eq, timeSec, { facing: 1 });
        }
        if (state.animator) {
          state.animator.draw(ctx, cv.width / 2, cv.height * 0.88, { scale: 1.55 });
        }
        if (global.EnhanceEffects && typeof global.EnhanceEffects.drawFrontEffects === 'function') {
          global.EnhanceEffects.drawFrontEffects(ctx, cv.width / 2, cv.height * 0.56, 66, eq, timeSec, { facing: 1 });
        }
      }
      state.rafId = requestAnimationFrame(tick);
    };
    state.rafId = requestAnimationFrame(tick);
  }

  function renderWardrobeBody() {
    const root = document.getElementById('hw-body-root');
    if (!root || !global.HeroConfig) return;
    const HC = global.HeroConfig;
    const clsDef = HC.getClass(state.heroClass);

    const classTabsHtml = HC.CLASS_ORDER.map((cid) => {
      const c = HC.HERO_CLASSES[cid];
      const active = cid === state.heroClass;
      return `<button type="button" class="hw-cls-tab ${active ? 'active' : ''}" data-cls="${cid}" style="--cls-col:${c.color};">
        <span>${esc(c.nameTh)}</span>
        <small>${c.roleTag}</small>
      </button>`;
    }).join('');

    const skillsHtml = clsDef.skills.map((s) => {
      const lv = Math.max(1, Math.min(5, Number(state.skillLevels[s.id] || 1)));
      const cost = lv * 800;
      const effMult = (s.mult * (1 + (lv - 1) * 0.12)).toFixed(2);
      const effMp = Math.max(0, (s.mpCost || 0) - (lv >= 3 ? 5 : 0));
      const rangeLbl = (s.target === 'ally_all' || s.target === 'ally_single') ? 'ทีม'
        : (s.target === 'enemy_all' ? 'หมู่' : (['mage', 'support'].includes(clsDef.id) ? 'ระยะไกล' : 'ประชิด'));
      return `
        <div class="hw-skill-card">
          <img src="${esc(s.icon)}?v=isekai_complete_v1" alt="" class="hw-skill-ico">
          <div class="hw-skill-meta">
            <div class="hw-skill-name">${esc(s.name)} <span class="hw-skill-lv">Lv.${lv}</span></div>
            <div class="hw-skill-sub">${rangeLbl} • ${s.isUltimate ? 'RAGE 100' : (effMp > 0 ? `${effMp} MP` : '+20 MP')} • x${effMult}</div>
          </div>
          <button type="button" class="rpg-btn rpg-btn-gold hw-upg-btn" data-skill="${esc(s.id)}" ${lv >= 5 ? 'disabled' : ''}>
            ${lv >= 5 ? 'MAX' : `อัป (${cost.toLocaleString()}G)`}
          </button>
        </div>
      `;
    }).join('');

    const skinsObj = (global.ASSET_MANIFEST && global.ASSET_MANIFEST.skins) || {};
    const allSkins = [
      { id: 'hero_' + state.heroClass, name: 'ชุดพื้นฐาน', rarity: 'common' },
      ...Object.values(skinsObj),
    ];
    const PER_PAGE = 6;
    const totalPages = Math.max(1, Math.ceil(allSkins.length / PER_PAGE));
    if (state.skinPage > totalPages) state.skinPage = totalPages;
    const slice = allSkins.slice((state.skinPage - 1) * PER_PAGE, state.skinPage * PER_PAGE);
    const rCol = { legendary: '#facc15', epic: '#c084fc', rare: '#38bdf8', common: '#cbd5e1' };

    const skinsHtml = slice.map((sk) => {
      const isEquipped = sk.id === state.heroSkin;
      const isUnlocked = sk.id.startsWith('hero_') || state.unlockedSkins.includes(sk.id);
      const isSkin = sk.id.startsWith('skin_');
      const pInfo = state.skinPrices[sk.id] || { currency: 'gems', price: 100 };
      const col = rCol[sk.rarity] || '#cbd5e1';
      const btnText = isEquipped ? 'สวมใส่อยู่'
        : (isUnlocked ? 'เปลี่ยนใส่' : `ปลดล็อก ${Number(pInfo.price).toLocaleString()}${pInfo.currency === 'gold' ? 'G' : 'D'}`);
      return `
        <div class="hw-skin-card ${isEquipped ? 'is-equipped' : ''}" style="border-color:${isEquipped ? '#4ade80' : col + '77'};">
          <canvas class="sprite-sheet-canvas hw-skin-cv" width="60" height="60"
            data-sprite-cat="${isSkin ? 'skins' : 'heroes'}" data-sprite-key="${esc(sk.id)}" data-sprite-anim="idle"></canvas>
          <div class="hw-skin-name">${esc(sk.name)}</div>
          <button type="button" class="hw-skin-btn ${isEquipped ? 'is-on' : (isUnlocked ? 'is-owned' : 'is-buy')}"
            data-skin-action="${isUnlocked ? 'equip' : 'unlock'}" data-skin-id="${esc(sk.id)}" ${isEquipped ? 'disabled' : ''}>
            ${btnText}
          </button>
        </div>
      `;
    }).join('');

    root.innerHTML = `
      <div class="hw-left-col">
        <div class="hw-currency-bar">
          <span><img src="assets/ui/icons/ic_gold.png" alt=""> ${Number(state.gold).toLocaleString()}</span>
          <span><img src="assets/ui/icons/ic_diamond.png" alt=""> ${Number(state.gems).toLocaleString()}</span>
        </div>
        <div class="hw-stage-box">
          <canvas id="hw-preview-canvas" width="180" height="180"></canvas>
          <div class="hw-stage-title" style="color:${clsDef.color};">${esc(clsDef.nameTh)} ${clsDef.roleTag}</div>
        </div>
        <div class="hw-anim-btns">
          <button type="button" class="hw-anim-btn ${state.previewAnim === 'idle' ? 'active' : ''}" data-anim="idle">Idle</button>
          <button type="button" class="hw-anim-btn ${state.previewAnim === 'walk' ? 'active' : ''}" data-anim="walk">Walk</button>
          <button type="button" class="hw-anim-btn ${state.previewAnim === 'attack' ? 'active' : ''}" data-anim="attack">Attack</button>
        </div>
      </div>
      <div class="hw-right-col">
        <div class="hw-cls-bar">${classTabsHtml}</div>
        <div class="hw-skills-grid">${skillsHtml}</div>
        <div class="hw-skins-section">
          <div class="hw-skins-head">
            <span>คลังสกินตัวละคร (${allSkins.length} ชุด • True Motion)</span>
            <div class="hw-pager">
              <button type="button" class="hw-pg-btn" id="hw-pg-prev" ${state.skinPage <= 1 ? 'disabled' : ''}>◀</button>
              <span>หน้า ${state.skinPage} / ${totalPages}</span>
              <button type="button" class="hw-pg-btn" id="hw-pg-next" ${state.skinPage >= totalPages ? 'disabled' : ''}>▶</button>
            </div>
          </div>
          <div class="hw-skins-grid">${skinsHtml}</div>
        </div>
      </div>
    `;

    // Bind events
    root.querySelectorAll('.hw-anim-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.previewAnim = b.dataset.anim || 'idle';
        root.querySelectorAll('.hw-anim-btn').forEach((x) => x.classList.toggle('active', x === b));
        if (state.animator) state.animator.play(state.previewAnim, { loop: state.previewAnim !== 'attack', force: true });
      });
    });

    root.querySelectorAll('.hw-cls-tab').forEach((b) => {
      b.addEventListener('click', async () => {
        const cid = b.dataset.cls;
        if (!cid || cid === state.heroClass) return;
        try {
          const res = await fetch('api/hero.php?action=switch_class', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
            body: JSON.stringify({ hero_class: cid }),
          });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || 'เปลี่ยนอาชีพไม่สำเร็จ');
          state.heroClass = data.hero_class;
          state.heroSkin = data.hero_skin;
          if (global.LobbyState && global.LobbyState.character) {
            global.LobbyState.character.hero_class = data.hero_class;
            global.LobbyState.character.hero_skin = data.hero_skin;
            global.currentUser = global.LobbyState.character;
          }
          if (typeof global.refreshCharacterHUD === 'function') global.refreshCharacterHUD();
          if (typeof global.renderInventoryModal === 'function') global.renderInventoryModal();
          renderWardrobeBody();
          startPreviewLoop();
        } catch (err) {
          if (typeof global.showGameAlert === 'function') global.showGameAlert('แจ้งเตือน', err.message, 'error');
        }
      });
    });

    root.querySelectorAll('.hw-upg-btn').forEach((b) => {
      b.addEventListener('click', async () => {
        const sid = b.dataset.skill;
        try {
          const res = await fetch('api/hero.php?action=upgrade_skill', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
            body: JSON.stringify({ skill_id: sid }),
          });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || 'อัปเกรดไม่สำเร็จ');
          state.skillLevels = data.skill_levels || state.skillLevels;
          state.gold = data.gold;
          if (global.LobbyState && global.LobbyState.character) {
            global.LobbyState.character.gold = data.gold;
            global.LobbyState.character.skill_levels = state.skillLevels;
          }
          if (typeof global.refreshCharacterHUD === 'function') global.refreshCharacterHUD();
          renderWardrobeBody();
        } catch (err) {
          if (typeof global.showGameAlert === 'function') global.showGameAlert('อัปเกรดไม่สำเร็จ', err.message, 'error');
        }
      });
    });

    root.querySelectorAll('.hw-skin-btn').forEach((b) => {
      b.addEventListener('click', async () => {
        const act = b.dataset.skinAction;
        const sid = b.dataset.skinId;
        try {
          const endpoint = act === 'unlock' ? 'api/hero.php?action=unlock_skin' : 'api/hero.php?action=equip_skin';
          const res = await fetch(endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
            body: JSON.stringify({ skin_id: sid }),
          });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || 'ดำเนินการไม่สำเร็จ');
          if (data.unlocked_skins) state.unlockedSkins = data.unlocked_skins;
          if (data.hero_skin) state.heroSkin = data.hero_skin;
          if (data.gold !== undefined) state.gold = data.gold;
          if (data.gems !== undefined) state.gems = data.gems;
          if (global.LobbyState && global.LobbyState.character) {
            global.LobbyState.character.hero_skin = state.heroSkin;
            global.LobbyState.character.gold = state.gold;
            global.LobbyState.character.gems = state.gems;
            global.currentUser = global.LobbyState.character;
          }
          if (typeof global.refreshCharacterHUD === 'function') global.refreshCharacterHUD();
          if (typeof global.renderInventoryModal === 'function') global.renderInventoryModal();
          renderWardrobeBody();
          startPreviewLoop();
        } catch (err) {
          if (typeof global.showGameAlert === 'function') global.showGameAlert('แจ้งเตือน', err.message, 'error');
        }
      });
    });

    const prev = document.getElementById('hw-pg-prev');
    const next = document.getElementById('hw-pg-next');
    if (prev) prev.addEventListener('click', () => { state.skinPage = Math.max(1, state.skinPage - 1); renderWardrobeBody(); });
    if (next) next.addEventListener('click', () => { state.skinPage = Math.min(totalPages, state.skinPage + 1); renderWardrobeBody(); });

    if (global.SpriteAnimator && typeof global.SpriteAnimator.startDomLoop === 'function') {
      global.SpriteAnimator.startDomLoop();
    }
  }

  async function openHeroWardrobeModal() {
    closeWardrobe();
    const overlay = document.createElement('div');
    overlay.id = 'hero-wardrobe-overlay';
    overlay.className = 'pb-overlay';
    overlay.innerHTML = `
      <div class="pb-modal-frame hw-modal">
        <div class="pb-corner-gem tl"></div><div class="pb-corner-gem tr"></div>
        <div class="pb-corner-gem bl"></div><div class="pb-corner-gem br"></div>
        <div class="hw-header">
          <span class="pb-ribbon-title">อาชีพ & คลังสกิน • HERO CLASS & SKIN WARDROBE</span>
          <button type="button" class="rpg-btn rpg-btn-danger hw-close-btn" id="hw-close-btn">X</button>
        </div>
        <div id="hw-body-root" class="hw-body-grid">กำลังโหลดข้อมูลอาชีพและสกิน...</div>
      </div>
    `;
    document.body.appendChild(overlay);
    document.getElementById('hw-close-btn').addEventListener('click', closeWardrobe);

    try {
      const res = await fetch('api/hero.php?action=get_hero_profile', { credentials: 'include' });
      const data = await res.json();
      if (data && data.ok) {
        state.heroClass = data.hero_class || 'swordsman';
        state.heroSkin = data.hero_skin || ('hero_' + state.heroClass);
        state.unlockedSkins = data.unlocked_skins || state.unlockedSkins;
        state.skillLevels = data.skill_levels || {};
        state.skinPrices = data.skin_prices || {};
        state.gold = Number(data.gold || 0);
        state.gems = Number(data.gems || 0);
      }
    } catch (_) {}

    renderWardrobeBody();
    startPreviewLoop();
  }

  global.openHeroWardrobeModal = openHeroWardrobeModal;
  global.openClassChangeModal = openHeroWardrobeModal;
})(typeof window !== 'undefined' ? window : globalThis);

/* =========================================================================
   Online Player Invite Modal (api/room_sync.php) & Top 20 Leaderboard Modal (api/leaderboard.php)
   ========================================================================= */
(function (global) {
  'use strict';
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  async function openDungeonInviteModal(room) {
    const old = document.getElementById('dungeon-invite-overlay');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.id = 'dungeon-invite-overlay';
    ov.className = 'pb-overlay';
    ov.innerHTML = `
      <div class="pb-modal-frame hw-modal" style="max-width:680px; height:min(86dvh,400px);">
        <div class="pb-corner-gem tl"></div><div class="pb-corner-gem tr"></div>
        <div class="pb-corner-gem bl"></div><div class="pb-corner-gem br"></div>
        <div class="hw-header">
          <span class="pb-ribbon-title">เชิญผู้เล่นออนไลน์เข้าห้อง #${String((room && room.id) || 0).padStart(3, '0')}</span>
          <button type="button" class="rpg-btn rpg-btn-danger hw-close-btn" id="di-close-btn">X</button>
        </div>
        <div id="di-list" class="hw-invite-list">กำลังค้นหาผู้เล่นออนไลน์...</div>
      </div>
    `;
    document.body.appendChild(ov);
    document.getElementById('di-close-btn').addEventListener('click', () => ov.remove());

    try {
      const res = await fetch('api/room_sync.php?action=online_players', { credentials: 'include' });
      const data = await res.json();
      const players = (data && data.players) || [];
      const box = document.getElementById('di-list');
      if (!box) return;
      if (!players.length) {
        box.innerHTML = '<div style="text-align:center;color:#94a3b8;padding:24px;">ยังไม่มีผู้เล่นอื่นออนไลน์ในขณะนี้ (ระบบจะเติมผู้ช่วย AI BOT ให้อัตโนมัติเมื่อเริ่มเกม)</div>';
        return;
      }
      box.innerHTML = players.map((p) => `
        <div class="hw-invite-row">
          <div>
            <strong style="color:#fde047;">${esc(p.name)}</strong>
            <span style="color:#94a3b8;font-size:11px;margin-left:6px;">Lv.${p.level} • [${esc(String(p.hero_class || 'swordsman').toUpperCase())}] ${p.guild_name ? '• ' + esc(p.guild_name) : ''}</span>
          </div>
          <button type="button" class="rpg-btn rpg-btn-gold hw-inv-send" data-cid="${p.id}">ส่งคำเชิญ</button>
        </div>
      `).join('');
      box.querySelectorAll('.hw-inv-send').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          btn.textContent = 'ส่งแล้ว';
          try {
            await fetch('api/room_sync.php?action=send_invite', {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
              body: JSON.stringify({ room_id: room ? room.id : 0, to_char_id: Number(btn.dataset.cid), room_title: (room && room.title) || 'ห้องดันเจี้ยน' }),
            });
          } catch (_) {}
        });
      });
    } catch (_) {}
  }

  async function openIsekaiLeaderboardModal(initialCat = 'fc') {
    const old = document.getElementById('isekai-lb-overlay');
    if (old) old.remove();
    let curCat = initialCat;
    const ov = document.createElement('div');
    ov.id = 'isekai-lb-overlay';
    ov.className = 'pb-overlay';
    ov.innerHTML = `
      <div class="pb-modal-frame hw-modal">
        <div class="pb-corner-gem tl"></div><div class="pb-corner-gem tr"></div>
        <div class="pb-corner-gem bl"></div><div class="pb-corner-gem br"></div>
        <div class="hw-header">
          <span class="pb-ribbon-title">หอเกียรติยศ • TOP 20 LEADERBOARD</span>
          <div style="display:flex;gap:6px;margin-left:auto;margin-right:10px;">
            <button type="button" class="hw-anim-btn active" data-lbcat="fc">พลังรบ (FC)</button>
            <button type="button" class="hw-anim-btn" data-lbcat="level">เลเวล (LV)</button>
            <button type="button" class="hw-anim-btn" data-lbcat="dungeon">เจ้าแห่งดันเจี้ยน</button>
          </div>
          <button type="button" class="rpg-btn rpg-btn-danger hw-close-btn" id="ilb-close-btn">X</button>
        </div>
        <div id="ilb-body" class="hw-invite-list">กำลังโหลดอันดับ...</div>
      </div>
    `;
    document.body.appendChild(ov);
    document.getElementById('ilb-close-btn').addEventListener('click', () => ov.remove());

    const loadCat = async (cat) => {
      curCat = cat;
      ov.querySelectorAll('[data-lbcat]').forEach((b) => b.classList.toggle('active', b.dataset.lbcat === cat));
      const body = document.getElementById('ilb-body');
      if (!body) return;
      body.innerHTML = '<div style="text-align:center;color:#cbd5e1;padding:24px;">กำลังโหลดอันดับ...</div>';
      try {
        const res = await fetch(`api/leaderboard.php?category=${encodeURIComponent(cat)}`, { credentials: 'include' });
        const data = await res.json();
        const rows = (data && data.leaderboard) || [];
        body.innerHTML = rows.map((r, i) => {
          const isSkin = String(r.hero_skin || '').startsWith('skin_');
          const sKey = isSkin ? r.hero_skin : ('hero_' + (r.hero_class || 'swordsman'));
          const statText = cat === 'dungeon' ? `ชนะ ${r.wins} ครั้ง` : (cat === 'level' ? `Lv.${r.level}` : `FC ${Number(r.fc).toLocaleString()}`);
          return `
            <div class="hw-invite-row">
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="min-width:26px;font-weight:900;color:${i < 3 ? '#facc15' : '#94a3b8'};">#${i + 1}</span>
                <canvas class="sprite-sheet-canvas" width="38" height="38" data-sprite-cat="${isSkin ? 'skins' : 'heroes'}" data-sprite-key="${esc(sKey)}" data-sprite-anim="idle"></canvas>
                <div>
                  <strong style="color:#fef08a;">${esc(r.name)}</strong>
                  ${r.vip_level > 0 ? `<span style="background:#b45309;color:#fff;font-size:9px;padding:1px 5px;border-radius:4px;margin-left:4px;">VIP ${r.vip_level}</span>` : ''}
                  <div style="font-size:10.5px;color:#94a3b8;">Lv.${r.level} • [${esc(String(r.hero_class).toUpperCase())}] ${r.guild_name ? '• ' + esc(r.guild_name) : ''}</div>
                </div>
              </div>
              <div style="font-weight:900;color:#4ade80;font-size:13px;">${statText}</div>
            </div>
          `;
        }).join('') || '<div style="text-align:center;color:#94a3b8;padding:24px;">ยังไม่มีข้อมูลอันดับ</div>';
        if (global.SpriteAnimator && typeof global.SpriteAnimator.startDomLoop === 'function') {
          global.SpriteAnimator.startDomLoop();
        }
      } catch (_) {}
    };

    ov.querySelectorAll('[data-lbcat]').forEach((b) => b.addEventListener('click', () => loadCat(b.dataset.lbcat)));
    loadCat(curCat);
  }

  global.openDungeonInviteModal = openDungeonInviteModal;
  global.openIsekaiLeaderboardModal = openIsekaiLeaderboardModal;
})(typeof window !== 'undefined' ? window : globalThis);
