/**
 * Pixel Legends Online - VIP System Frontend (VIP 1 - VIP 12)
 * Zero Emoji Policy: Pixel Art PNG icons only.
 */
(function (global) {
  'use strict';

  const VipState = {
    data: null,
    tab: 'main',
    previewLv: 1,
    loading: false,
  };

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function tierClass(lv) {
    const n = Number(lv || 0);
    if (n >= 10) return 'vip-t4';
    if (n >= 7) return 'vip-t3';
    if (n >= 4) return 'vip-t2';
    if (n >= 1) return 'vip-t1';
    return 'vip-t0';
  }

  function getBadgeHtml(lv) {
    const n = Number(lv || 0);
    if (n <= 0) return '';
    return `<span class="vip-badge ${tierClass(n)}" title="VIP ระดับ ${n}"><img src="images/icon_star.png" class="vip-badge-ico" alt="">VIP ${n}</span>`;
  }

  function getBonus(lv) {
    const tiers = (VipState.data && Array.isArray(VipState.data.tiers)) ? VipState.data.tiers : [];
    return tiers.find((t) => Number(t.level) === Number(lv)) || null;
  }

  async function vipFetch(action, payload = null) {
    const opts = {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    };
    try {
      const tok = localStorage.getItem('pl_auth_token');
      if (tok) opts.headers['Authorization'] = 'Bearer ' + tok;
    } catch (_) {}
    const url = payload ? 'api/vip.php' : `api/vip.php?action=${encodeURIComponent(action)}`;
    if (payload) {
      opts.method = 'POST';
      opts.body = JSON.stringify({ action, ...payload });
    }
    const res = await fetch(url, opts);
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || data.message || 'VIP API error');
    return data;
  }

  function updateLobbyVipBadge() {
    const el = document.getElementById('lobby-vip-badge');
    if (!el || !VipState.data) return;
    const lv = Number(VipState.data.vip_level || 0);
    const active = Boolean(VipState.data.is_active && lv > 0);
    if (active) {
      el.className = `vip-badge ${tierClass(lv)}`;
      el.innerHTML = `<img src="images/icon_star.png" class="vip-badge-ico" alt="">VIP ${lv}`;
    } else {
      el.className = 'vip-badge vip-t0';
      el.innerHTML = `<img src="images/icon_star.png" class="vip-badge-ico" alt="">VIP`;
    }
  }

  async function refreshVipStatus() {
    try {
      const data = await vipFetch('status');
      VipState.data = data.vip;
      if (VipState.previewLv < 1 || VipState.previewLv > 12) {
        VipState.previewLv = Math.max(1, Number(data.vip.vip_level || 1));
      }
      updateLobbyVipBadge();
      return data.vip;
    } catch (_) {
      return null;
    }
  }

  async function openVipModal() {
    if (typeof global.openModal === 'function') global.openModal('modal-vip');
    const body = document.getElementById('vip-modal-body');
    if (body) body.innerHTML = '<div style="text-align:center;padding:30px;color:#cbd5e1;">กำลังโหลดข้อมูลระบบ VIP...</div>';
    await refreshVipStatus();
    if (VipState.data && VipState.data.vip_level > 0) {
      VipState.previewLv = Number(VipState.data.vip_level);
    } else {
      VipState.previewLv = 1;
    }
    renderVipModal();
  }

  function switchVipTab(tab) {
    VipState.tab = tab;
    renderVipModal();
  }

  function selectVipPreview(lv) {
    VipState.previewLv = Math.max(1, Math.min(12, Number(lv || 1)));
    renderVipModal();
  }

  async function claimVipDaily() {
    try {
      const data = await vipFetch('claim_daily', {});
      VipState.data = data.vip;
      updateLobbyVipBadge();
      if (typeof global.refreshCharacterHUD === 'function') global.refreshCharacterHUD();
      if (typeof global.showRpgAlert === 'function') global.showRpgAlert('รางวัลประจำวัน VIP', data.message, 'images/icon_trophy.png');
      renderVipModal();
    } catch (err) {
      if (typeof global.showRpgAlert === 'function') global.showRpgAlert('แจ้งเตือน VIP', err.message, 'images/icon_alert.png');
    }
  }

  async function buyVipPackage(days) {
    try {
      const data = await vipFetch('buy', { days: Number(days) });
      VipState.data = data.vip;
      VipState.previewLv = Math.max(1, Number(data.vip.vip_level || 1));
      updateLobbyVipBadge();
      if (typeof global.refreshCharacterHUD === 'function') global.refreshCharacterHUD();
      if (typeof global.showRpgAlert === 'function') global.showRpgAlert('เปิดใช้งาน VIP สำเร็จ', data.message, 'images/icon_star.png');
      renderVipModal();
    } catch (err) {
      if (typeof global.showRpgAlert === 'function') global.showRpgAlert('เปิดใช้งาน VIP ไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function buyVipChest(tier) {
    try {
      const data = await vipFetch('buy_chest', { tier: Number(tier) });
      VipState.data = data.vip;
      if (typeof global.refreshCharacterHUD === 'function') global.refreshCharacterHUD();
      if (typeof global.showRpgAlert === 'function') global.showRpgAlert('หีบ VIP', data.message, 'images/icon_trophy.png');
      renderVipModal();
    } catch (err) {
      if (typeof global.showRpgAlert === 'function') global.showRpgAlert('ซื้อหีบ VIP ไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  function renderVipModal() {
    const body = document.getElementById('vip-modal-body');
    const d = VipState.data;
    if (!body || !d) return;

    const ch = (global.LobbyState && global.LobbyState.character) || {};
    const curLv = Number(d.vip_level || 0);
    const curExp = Number(d.vip_exp || 0);
    const nextExp = Math.max(1, Number(d.next_exp_req || 300));
    const pct = Math.min(100, Math.round((curExp / nextExp) * 100));
    const tiers = Array.isArray(d.tiers) ? d.tiers : [];
    const sel = tiers.find((t) => Number(t.level) === Number(VipState.previewLv)) || tiers[0] || {
      level: 1, battle_exp_pct: 10, dungeon_gold_pct: 10, extra_dungeon: 1, free_megaphone: 1, forge_discount_pct: 5, forge_rate_bonus: 1, daily_gold: 500, daily_exp: 100, chest_cost: 100, aura: false
    };
    const nextSel = tiers.find((t) => Number(t.level) === Number(sel.level) + 1) || sel;

    const leftNav = [
      { key: 'main', label: 'VIP เปิด/ต่ออายุ', icon: 'images/icon_star.png' },
      { key: 'chest', label: 'หีบ VIP', icon: 'images/icon_trophy.png' },
      { key: 'rules', label: 'กติกาเติบโต VIP', icon: 'images/icon_quest.png' },
      { key: 'table', label: 'สิทธิประโยชน์ VIP', icon: 'images/icon_shield.png' },
    ].map((n) => `
      <button type="button" class="vip-nav-btn ${VipState.tab === n.key ? 'active' : ''}" onclick="VipSystem.switchVipTab('${n.key}')">
        <img src="${n.icon}" class="ui-icon ui-icon-sm" alt=""> <span>${n.label}</span>
      </button>`).join('');

    let rightHtml = '';
    if (VipState.tab === 'main') {
      const showcase = tiers.map((t) => {
        const isCurrent = Number(t.level) === curLv && d.is_active;
        const isSel = Number(t.level) === Number(sel.level);
        return `<button type="button" class="vip-step-card ${isCurrent ? 'is-current' : ''} ${isSel ? 'is-selected' : ''}" onclick="VipSystem.selectVipPreview(${t.level})">
          <div class="vip-step-lv">VIP ${t.level}${isCurrent ? ' (ปัจจุบัน)' : ''}</div>
          <img src="images/icon_star.png" class="vip-step-ico" alt="">
        </button>`;
      }).join('');

      rightHtml = `
        <div class="vip-banner-head">
          <div>
            <div class="vip-banner-title">สิทธิประโยชน์ VIP ระดับ ${sel.level} (VIP Level ${sel.level} Privileges)</div>
            <div class="vip-banner-sub">เปิดใช้งานวันนี้ รับสิทธิพิเศษและชุดของขวัญประจำวันทันที!</div>
          </div>
          <div class="vip-crown-pill ${tierClass(sel.level)}">VIP ${sel.level}</div>
        </div>
        <div class="vip-content-grid">
          <div class="vip-card-box">
            <div class="vip-box-title">ชุดของขวัญประจำวัน VIP ${sel.level}</div>
            <div class="vip-gift-grid">
              <div class="vip-gift-slot"><img src="images/icon_coin.png" alt=""><span>${Number(sel.daily_gold).toLocaleString()}</span></div>
              <div class="vip-gift-slot"><img src="images/icon_star.png" alt=""><span>+${sel.daily_exp} EXP</span></div>
              <div class="vip-gift-slot"><img src="images/icon_forge.png" alt=""><span>หิน x${Math.min(10, Math.ceil(sel.level / 2) + 2)}</span></div>
              <div class="vip-gift-slot"><img src="images/icon_trophy.png" alt=""><span>กล่อง x1</span></div>
            </div>
            <button type="button" class="rpg-btn ${d.daily_claimed ? 'rpg-btn-ghost' : 'rpg-btn-emerald'}" style="width:100%;margin-top:6px;" ${d.daily_claimed ? 'disabled' : 'onclick="VipSystem.claimVipDaily()"'}>
              ${d.daily_claimed ? 'รับรางวัลแล้ว (Claimed)' : 'รับรางวัล (Claim)'}
            </button>
          </div>
          <div class="vip-card-box">
            <div class="vip-box-title">สิทธิพิเศษ VIP ${sel.level}</div>
            <ul class="vip-perk-list">
              <li>เพิ่ม EXP การต่อสู้ <strong>+${sel.battle_exp_pct}%</strong></li>
              <li>เพิ่มทองจากดันเจี้ยน <strong>+${sel.dungeon_gold_pct}%</strong></li>
              <li>สิทธิ์ท้าทายดันเจี้ยนเพิ่ม <strong>+${sel.extra_dungeon} ครั้ง/วัน</strong></li>
              <li>ฟรี โทรโข่งโลก <strong>x${sel.free_megaphone} ชิ้น/วัน</strong></li>
              <li>ลดค่าธรรมเนียมตีบวก <strong>-${sel.forge_discount_pct}%</strong></li>
              <li>${sel.aura ? 'ปลดล็อกออร่าและชื่อสีทอง VIP' : 'ป้ายมงกุฎ VIP เหนือหัวตัวละคร'}</li>
            </ul>
          </div>
        </div>
        <div class="vip-showcase-wrap">
          <div class="vip-showcase-title">VIP Level Progression Showcase (คลิกดูระดับ 1–12)</div>
          <div class="vip-showcase-strip">${showcase}</div>
        </div>
        <div class="vip-action-footer">
          <div class="vip-next-hint">VIP ${nextSel.level}: EXP +${nextSel.battle_exp_pct}% / ทอง +${nextSel.dungeon_gold_pct}%</div>
          <div class="vip-pkg-btns">
            <span class="inv-cur-pill"><img src="images/icon_gem.png" class="ui-icon ui-icon-sm" alt=""><strong>${Number(d.diamond || 0).toLocaleString()}</strong></span>
            <button type="button" class="rpg-btn rpg-btn-danger" onclick="VipSystem.buyVipPackage(30)">30 วัน (200)</button>
            <button type="button" class="rpg-btn rpg-btn-gold" onclick="VipSystem.buyVipPackage(90)">90 วัน (540)</button>
            <button type="button" class="rpg-btn rpg-btn-azure" onclick="VipSystem.buyVipPackage(180)">180 วัน (990)</button>
          </div>
        </div>`;
    } else if (VipState.tab === 'chest') {
      const claimedSet = new Set(d.claimed_chests || []);
      rightHtml = `
        <div class="vip-banner-head"><div class="vip-banner-title">หีบแพ็กเกจ VIP พิเศษ (ซื้อได้ครั้งเดียวต่อระดับ)</div></div>
        <div class="vip-chest-grid">
          ${tiers.map((t) => {
            const unlocked = curLv >= t.level;
            const bought = claimedSet.has(t.level);
            return `<div class="vip-chest-card">
              <img src="images/icon_trophy.png" class="vip-chest-ico" alt="">
              <div class="vip-chest-meta">
                <strong>หีบ VIP ${t.level}</strong>
                <span>รับ ${Number(t.daily_gold * 5).toLocaleString()} ทอง</span>
              </div>
              <button type="button" class="rpg-btn ${bought ? 'rpg-btn-ghost' : (unlocked ? 'rpg-btn-gold' : 'rpg-btn-ghost')}" style="padding:4px 8px;font-size:11px;" ${(bought || !unlocked) ? 'disabled' : `onclick="VipSystem.buyVipChest(${t.level})"`}>
                ${bought ? 'ซื้อแล้ว' : (unlocked ? `${t.chest_cost} เพชร` : `ต้อง VIP ${t.level}`)}
              </button>
            </div>`;
          }).join('')}
        </div>`;
    } else if (VipState.tab === 'rules') {
      rightHtml = `
        <div class="vip-banner-head"><div class="vip-banner-title">กติกาการเติบโต VIP (VIP Growth Rules)</div></div>
        <div class="vip-card-box">
          <ul class="vip-perk-list">
            <li>เปิดใช้งานหรือต่ออายุ VIP 30 วัน รับ <strong>+300 VIP EXP</strong> (90 วัน: +900, 180 วัน: +1,900)</li>
            <li>ล็อกอินประจำวันขณะสถานะ VIP เปิดอยู่ รับอัตโนมัติ <strong>+10 VIP EXP / วัน</strong></li>
            <li>ระดับ VIP เพิ่มขึ้นอัตโนมัติเมื่อสะสม VIP EXP ถึงเกณฑ์แต่ละระดับ (VIP 1 ถึง VIP 12)</li>
            <li>เมื่อหมดอายุ สิทธิพิเศษชั่วคราวจะถูกพักไว้จนกว่าจะต่ออายุ โดยระดับที่สะสมไว้จะไม่หาย</li>
          </ul>
        </div>`;
    } else {
      rightHtml = `
        <div class="vip-banner-head"><div class="vip-banner-title">ตารางเปรียบเทียบสิทธิประโยชน์ VIP 1 – 12</div></div>
        <div class="vip-table-wrap">
          <table class="vip-compare-table">
            <thead><tr><th>ระดับ</th><th>EXP เกณฑ์</th><th>EXP ต่อสู้</th><th>ทองดันเจี้ยน</th><th>รอบเพิ่ม</th><th>ลดค่าตีบวก</th><th>โทรโข่ง</th></tr></thead>
            <tbody>
              ${tiers.map((t) => `<tr class="${Number(t.level) === curLv ? 'is-cur' : ''}">
                <td><strong>VIP ${t.level}</strong></td>
                <td>${Number(t.exp_req).toLocaleString()}</td>
                <td>+${t.battle_exp_pct}%</td>
                <td>+${t.dungeon_gold_pct}%</td>
                <td>+${t.extra_dungeon}</td>
                <td>-${t.forge_discount_pct}%</td>
                <td>x${t.free_megaphone}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    }

    body.innerHTML = `
      <div class="vip-master-detail">
        <div class="vip-left-pane">
          <div class="vip-profile-card">
            <canvas id="vip-char-canvas" width="96" height="96" class="vip-char-cv"></canvas>
            <div class="vip-profile-info">
              <strong class="vip-char-name">${esc(ch.name || 'Hero')}</strong>
              <span class="vip-badge ${tierClass(curLv)}"><img src="images/icon_star.png" class="vip-badge-ico" alt="">VIP Lv.${curLv}</span>
            </div>
          </div>
          <div class="vip-exp-wrap">
            <div class="vip-exp-track"><div class="vip-exp-fill" style="width:${pct}%"></div></div>
            <div class="vip-exp-text">${curExp.toLocaleString()} / ${nextExp.toLocaleString()} to VIP ${d.next_level}</div>
          </div>
          <div class="vip-nav-list">${leftNav}</div>
          <div class="vip-left-footer">
            <div class="vip-expire-text">${d.is_active ? `คงเหลือ ${d.days_left} วัน` : 'ยังไม่ได้เปิดใช้งาน VIP'}</div>
            <button type="button" class="rpg-btn rpg-btn-gold" style="width:100%;padding:6px 8px;font-size:12px;" onclick="VipSystem.switchVipTab('main')">ต่ออายุ VIP (Renew VIP)</button>
          </div>
        </div>
        <div class="vip-right-pane">${rightHtml}</div>
      </div>`;

    const cv = document.getElementById('vip-char-canvas');
    if (cv && global.PixelAuth && typeof global.PixelAuth.drawPixelAvatar === 'function') {
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.imageSmoothingEnabled = false;
      global.PixelAuth.drawPixelAvatar(ctx, 48, 72, 1.85, {
        ...ch,
        equipped: (global.LobbyState && global.LobbyState.equipped) || {},
        noEnhanceEffects: false,
      }, 0);
    }
  }

  global.VipSystem = {
    openVipModal,
    switchVipTab,
    selectVipPreview,
    claimVipDaily,
    buyVipPackage,
    buyVipChest,
    refreshVipStatus,
    getBadgeHtml,
    getBonus,
    state: VipState,
  };
  global.openVipModal = openVipModal;

  // Global pixel art icon fallback (prevents broken images)
  document.addEventListener('error', (ev) => {
    const t = ev.target;
    if (t && t.tagName === 'IMG' && !t.dataset.fallbackApplied) {
      const src = t.getAttribute('src') || '';
      if (src.includes('icon_')) {
        t.dataset.fallbackApplied = '1';
        t.src = 'assets/icons/icon_star.png';
      }
    }
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(refreshVipStatus, 1200));
  } else {
    setTimeout(refreshVipStatus, 1200);
  }
})(window);
