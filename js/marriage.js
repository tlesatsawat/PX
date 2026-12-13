/**
 * Pixel Legends Online - Mobile-First Landscape Marriage Hall Controller
 * Supports both Married Couple view and Single/Propose Mode with 2-step Divorce confirmation.
 */
(function () {
  'use strict';

  const V = 'marriage_mobile_128bit_v1';
  let activeTab = 'info';
  let divorceArmed = false;
  let state = {
    married: true,
    me: { name: 'Player', level: 16 },
    spouse: { name: 'Ciel_Star', level: 15 },
    ring_level: 8,
    intimacy: 4850,
    intimacy_cap: 5000,
    intimacy_level: 5,
    items: { ring: 1, rose: 5, giftbox: 2, potion: 3 },
    bonus: { hp: 1200, atk: 180, def: 150, luk: 120, fc: 3850 },
  };

  function getLocalChar() {
    if (window.GameState && window.GameState.character) return window.GameState.character;
    if (window.currentCharacter) return window.currentCharacter;
    return { name: 'Player', level: 16 };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function toast(msg) {
    if (typeof window.showToast === 'function') window.showToast(msg);
  }

  function ensureModal() {
    let modal = document.getElementById('marriage-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'marriage-modal';
    modal.className = 'hibit-modal-window';
    modal.style.display = 'none';
    modal.innerHTML = `
      <div class="mar-header">
        <div class="mar-title-ribbon">วิหารสมรส • MARRIAGE HALL</div>
        <button type="button" class="mar-close-btn" id="mar-close-x" aria-label="Close">×</button>
      </div>
      <div id="marriage-modal-body">
        <div class="mar-left-stage">
          <div class="mar-stage-banner" id="mar-stage-banner">คู่รักหวานชื่น<br><small>(Married Couple)</small></div>
          <div class="mar-couple-avatars" id="mar-couple-avatars"></div>
          <div class="mar-ring-row" id="mar-ring-row"></div>
          <div class="mar-intimacy-wrap">
            <div class="mar-intimacy-text" id="mar-intimacy-text">ค่าความสนิท: 4,850 / 5,000 (คู่รักนิรันดร์ Lv.5)</div>
            <div class="mar-intimacy-track"><div class="mar-intimacy-fill" id="mar-intimacy-fill"></div></div>
          </div>
          <button type="button" class="mar-btn-gold mar-stage-btn" id="mar-btn-primary">อัปเกรดแหวน<br><small>(Upgrade Ring)</small></button>
        </div>

        <div class="mar-right-panel">
          <div class="mar-tabs" id="mar-tabs">
            <button type="button" class="mar-tab active" data-tab="info">ข้อมูลคู่รัก<br><small>(Couple Info)</small></button>
            <button type="button" class="mar-tab" data-tab="wedding">จัดงานแต่งงาน<br><small>(Wedding)</small></button>
            <button type="button" class="mar-tab" data-tab="gifts">ของขวัญคู่รัก<br><small>(Couple Gifts)</small></button>
          </div>
          <div class="mar-tab-content" id="mar-tab-content"></div>
          <div class="mar-cmd-bar" id="mar-cmd-bar">
            <button type="button" class="mar-btn-rose" id="mar-btn-gift">ส่งของขวัญ<br><small>(Send Gift)</small></button>
            <button type="button" class="mar-btn-gold" id="mar-btn-wedding">จัดพิธีวิวาห์<br><small>(Hold Wedding)</small></button>
            <button type="button" class="mar-btn-divorce" id="mar-btn-divorce">หย่าร้าง<br><small>(Divorce)</small></button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('mar-close-x').addEventListener('click', close);
    document.getElementById('mar-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.mar-tab');
      if (!btn) return;
      activeTab = btn.dataset.tab || 'info';
      document.querySelectorAll('#mar-tabs .mar-tab').forEach((t) => t.classList.remove('active'));
      btn.classList.add('active');
      renderRightPanel();
    });
    document.getElementById('mar-btn-primary').addEventListener('click', () => {
      if (state.married) apiPost('upgrade_ring', {});
      else proposeFlow();
    });
    document.getElementById('mar-btn-gift').addEventListener('click', () => {
      if (!state.married) { proposeFlow(); return; }
      apiPost('use_item', { item: 'rose' });
    });
    document.getElementById('mar-btn-wedding').addEventListener('click', () => {
      if (!state.married) { proposeFlow(); return; }
      activeTab = 'wedding';
      document.querySelectorAll('#mar-tabs .mar-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === 'wedding'));
      renderRightPanel();
    });
    document.getElementById('mar-btn-divorce').addEventListener('click', () => {
      if (!state.married) return;
      const btn = document.getElementById('mar-btn-divorce');
      if (!divorceArmed) {
        divorceArmed = true;
        btn.innerHTML = 'ยืนยันหย่า?<br><small>(Tap Again)</small>';
        setTimeout(() => {
          divorceArmed = false;
          if (btn) btn.innerHTML = 'หย่าร้าง<br><small>(Divorce)</small>';
        }, 4000);
        return;
      }
      divorceArmed = false;
      apiPost('divorce', {});
    });

    return modal;
  }

  async function proposeFlow() {
    const target = await showGamePrompt('ขอแต่งงาน', 'กรอกชื่อเพื่อนหรือสมาชิกกิลด์ที่ต้องการขอแต่งงาน:', 'Ciel_Star');
    if (!target || !target.trim()) return;
    apiPost('propose', { spouse_name: target.trim() });
  }

  function renderLeft() {
    const banner = document.getElementById('mar-stage-banner');
    const avatars = document.getElementById('mar-couple-avatars');
    const ringRow = document.getElementById('mar-ring-row');
    const intText = document.getElementById('mar-intimacy-text');
    const intFill = document.getElementById('mar-intimacy-fill');
    const priBtn = document.getElementById('mar-btn-primary');

    if (state.married) {
      banner.innerHTML = 'คู่รักหวานชื่น<br><small>(Married Couple)</small>';
      avatars.innerHTML = `
        <div class="mar-avatar-slot"><img src="assets/icons/icon_profile.png" onerror="this.style.visibility='hidden'" alt="" /></div>
        <div class="mar-avatar-slot"><img src="assets/icons/icon_profile.png" onerror="this.style.visibility='hidden'" alt="" /></div>
      `;
      ringRow.innerHTML = `
        <span class="mar-pname">${escapeHtml(state.me.name)}</span>
        <div class="mar-ring-badge">
          <img src="assets/icons/marriage/ring_eternal_diamond.png?v=${V}" alt="" />
          <span class="mar-ring-lv">+${Number(state.ring_level) || 1}</span>
        </div>
        <span class="mar-pname">${escapeHtml(state.spouse.name)}</span>
      `;
      const pct = Math.max(4, Math.min(100, Math.round((state.intimacy / Math.max(1, state.intimacy_cap)) * 100)));
      intText.textContent = `ค่าความสนิท: ${Number(state.intimacy).toLocaleString()} / ${Number(state.intimacy_cap).toLocaleString()} (คู่รักนิรันดร์ Lv.${state.intimacy_level})`;
      intFill.style.width = pct + '%';
      priBtn.innerHTML = 'อัปเกรดแหวน<br><small>(Upgrade Ring)</small>';
    } else {
      banner.innerHTML = 'สถานะ: โสด<br><small>(Single)</small>';
      avatars.innerHTML = `
        <div class="mar-avatar-slot"><img src="assets/icons/icon_profile.png" onerror="this.style.visibility='hidden'" alt="" /></div>
        <div class="mar-avatar-slot is-empty">?</div>
      `;
      ringRow.innerHTML = `<span class="mar-pname">กำลังรอคู่แท้...</span>`;
      intText.textContent = 'ยังไม่ได้ผูกพันธสัญญาคู่รัก';
      intFill.style.width = '0%';
      priBtn.innerHTML = 'ขอแต่งงาน<br><small>(Propose)</small>';
    }
  }

  function renderRightPanel() {
    const content = document.getElementById('mar-tab-content');
    const divBtn = document.getElementById('mar-btn-divorce');
    if (divBtn) divBtn.disabled = !state.married;

    if (activeTab === 'wedding') {
      content.innerHTML = `
        <div class="mar-subpanel">
          <div class="mar-sub-title">เลือกแพ็กเกจพิธีวิวาห์ (Wedding Ceremony)</div>
          <div class="mar-wed-grid">
            <button type="button" class="mar-wed-card" data-tier="standard"><strong>พิธีทั่วไป</strong><small>+300 ความสนิท</small></button>
            <button type="button" class="mar-wed-card" data-tier="luxury"><strong>พิธีหรูหรา</strong><small>+600 ความสนิท</small></button>
            <button type="button" class="mar-wed-card" data-tier="royal"><strong>พิธีราชวงศ์</strong><small>+1,200 ความสนิท</small></button>
          </div>
        </div>
      `;
      content.querySelectorAll('.mar-wed-card').forEach((b) => {
        b.addEventListener('click', () => {
          if (!state.married) { proposeFlow(); return; }
          apiPost('wedding', { tier: b.dataset.tier });
        });
      });
      return;
    }

    if (activeTab === 'gifts') {
      content.innerHTML = `
        <div class="mar-subpanel">
          <div class="mar-sub-title">เลือกใช้ไอเทมเพิ่มค่าความสนิท (Couple Gifts)</div>
          <div class="mar-items-row">
            <button type="button" class="mar-item-slot" data-use="rose"><img src="assets/icons/marriage/item_rose_bouquet.png?v=${V}" alt="" /><span>กุหลาบ (+150)</span></button>
            <button type="button" class="mar-item-slot" data-use="giftbox"><img src="assets/icons/marriage/item_love_giftbox.png?v=${V}" alt="" /><span>กล่องของขวัญ (+400)</span></button>
            <button type="button" class="mar-item-slot" data-use="potion"><img src="assets/icons/marriage/item_love_potion.png?v=${V}" alt="" /><span>น้ำยาความรัก (+600)</span></button>
          </div>
        </div>
      `;
      content.querySelectorAll('.mar-item-slot').forEach((b) => {
        b.addEventListener('click', () => apiPost('use_item', { item: b.dataset.use }));
      });
      return;
    }

    const b = state.bonus || { hp: 0, atk: 0, def: 0, luk: 0, fc: 0 };
    const it = state.items || { ring: 1, rose: 0, giftbox: 0, potion: 0 };
    content.innerHTML = `
      <div class="mar-subpanel mar-stats-box">
        <div class="mar-sub-title">โบนัสสเตตัสคู่รัก (Couple Bonus Stats)</div>
        <div class="mar-stats-line">
          <span>HP +${Number(b.hp).toLocaleString()}</span>
          <span class="mar-sep">|</span>
          <span>ATK +${Number(b.atk).toLocaleString()}</span>
          <span class="mar-sep">|</span>
          <span>DEF +${Number(b.def).toLocaleString()}</span>
          <span class="mar-sep">|</span>
          <span>LUK +${Number(b.luk).toLocaleString()}</span>
        </div>
      </div>
      <div class="mar-subpanel mar-items-box">
        <div class="mar-sub-title">ไอเทมความสัมพันธ์ (Intimacy Items)</div>
        <div class="mar-items-row">
          <div class="mar-item-slot"><img src="assets/icons/marriage/ring_eternal_diamond.png?v=${V}" alt="" /><b>x${it.ring || 1}</b></div>
          <button type="button" class="mar-item-slot" data-use="rose"><img src="assets/icons/marriage/item_rose_bouquet.png?v=${V}" alt="" /><b>x${it.rose || 0}</b></button>
          <button type="button" class="mar-item-slot" data-use="giftbox"><img src="assets/icons/marriage/item_love_giftbox.png?v=${V}" alt="" /><b>x${it.giftbox || 0}</b></button>
          <button type="button" class="mar-item-slot" data-use="potion"><img src="assets/icons/marriage/item_love_potion.png?v=${V}" alt="" /><b>x${it.potion || 0}</b></button>
        </div>
        <div class="mar-fc-note">ความรักนิรันดร์มอบโบนัสพลังรบพิเศษ (FC +${Number(b.fc).toLocaleString()})</div>
      </div>
    `;
    content.querySelectorAll('.mar-item-slot[data-use]').forEach((el) => {
      el.addEventListener('click', () => apiPost('use_item', { item: el.dataset.use }));
    });
  }

  async function fetchStatus() {
    try {
      const res = await fetch('api/marriage.php?action=status', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok) {
          state = Object.assign({}, state, data);
        }
      }
    } catch (_) {
      const ch = getLocalChar();
      state.me = { name: ch.name || 'Player', level: ch.level || 16 };
    }
    renderLeft();
    renderRightPanel();
  }

  async function apiPost(action, payload) {
    try {
      const res = await fetch('api/marriage.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(Object.assign({ action }, payload)),
      });
      const data = await res.json();
      if (data && data.ok) {
        state = Object.assign({}, state, data);
        renderLeft();
        renderRightPanel();
        if (action === 'upgrade_ring') toast('อัปเกรดแหวนแต่งงานสำเร็จ');
        else if (action === 'use_item') toast('เพิ่มค่าความสนิทสำเร็จ');
        else if (action === 'wedding') toast('จัดพิธีวิวาห์สำเร็จ');
        else if (action === 'propose') toast('ผูกพันธสัญญาคู่รักสำเร็จ');
        else if (action === 'divorce') toast('ดำเนินการหย่าร้างเรียบร้อย');
      } else if (data && data.error) {
        toast(data.error);
      }
    } catch (_) {
      toast('ไม่สามารถเชื่อมต่อวิหารสมรสได้ในขณะนี้');
    }
  }

  function open() {
    divorceArmed = false;
    const modal = ensureModal();
    const ch = getLocalChar();
    state.me = { name: ch.name || state.me.name, level: ch.level || state.me.level };
    modal.style.display = 'flex';
    fetchStatus();
  }

  function close() {
    const modal = document.getElementById('marriage-modal');
    if (modal) modal.style.display = 'none';
  }

  window.MarriageUI = { open, close, refresh: fetchStatus };
})();
