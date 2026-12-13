/**
 * Pixel Legends Online - Real-Time Auction House UI (128-Bit 9-Slice Mobile-First Landscape)
 * 3 Tabs: Browse Auctions (3x2 = 6/page + live countdown), Create Auction (bag picker), My Bids & Sales.
 */
(function () {
  'use strict';

  const V = 'auction_update_v1';
  const PER_PAGE = 6;
  let state = {
    tab: 'browse',
    category: 'all',
    search: '',
    page: 1,
    auctions: [],
    myAuctions: [],
    myCharId: 0,
    selectedInvId: 0,
    countdownTimer: null,
  };

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function toast(msg) {
    if (typeof window.showToast === 'function') window.showToast(msg);
    else if (typeof window.showRpgAlert === 'function') window.showRpgAlert('ลานประมูลสินค้า', msg, 'assets/ui/icons/ic_auction.png');
  }

  function fmtCountdown(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = String(Math.floor(s / 3600)).padStart(2, '0');
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const r = String(s % 60).padStart(2, '0');
    return `${h}:${m}:${r}`;
  }

  function rarityColor(r) {
    const k = String(r || 'common').toLowerCase();
    if (k === 'legendary') return '#facc15';
    if (k === 'epic') return '#c084fc';
    if (k === 'rare') return '#60a5fa';
    if (k === 'uncommon') return '#4ade80';
    return '#e2e8f0';
  }

  function ensureModal() {
    let modal = document.getElementById('auction-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'auction-modal';
    modal.className = 'hibit-modal-window';
    modal.style.display = 'none';
    modal.innerHTML = `
      <div class="auc-header">
        <div class="auc-title-ribbon">
          <img src="assets/ui/icons/ic_auction.png?v=${V}" alt="" />
          <span>ลานประมูลสินค้า • AUCTION HOUSE</span>
        </div>
        <button type="button" class="auc-close-btn" id="auc-close-x" aria-label="Close">×</button>
      </div>
      <div id="auction-modal-body">
        <div class="auc-top-tabs">
          <div class="auc-tabs-group" id="auc-main-tabs">
            <button type="button" class="auc-tab active" data-tab="browse">สินค้ากำลังประมูล<small>(Browse)</small></button>
            <button type="button" class="auc-tab" data-tab="create">ลงขายประมูล<small>(Create)</small></button>
            <button type="button" class="auc-tab" data-tab="mine">การประมูลของฉัน<small>(My Bids &amp; Sales)</small></button>
          </div>
          <div class="auc-balances">
            <span><img src="assets/ui/icons/ic_gold.png" alt="" /><strong id="auc-gold">0</strong></span>
            <span><img src="assets/ui/icons/ic_diamond.png" alt="" /><strong id="auc-gems">0</strong></span>
          </div>
        </div>
        <div class="auc-content" id="auc-content"></div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('auc-close-x').addEventListener('click', close);
    document.getElementById('auc-main-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.auc-tab');
      if (!btn) return;
      state.tab = btn.dataset.tab || 'browse';
      state.page = 1;
      document.querySelectorAll('#auc-main-tabs .auc-tab').forEach((b) => b.classList.toggle('active', b === btn));
      if (state.tab === 'browse') loadBrowse();
      else if (state.tab === 'mine') loadMine();
      else renderCreateTab();
    });

    return modal;
  }

  function syncBalances(gold, gems) {
    const ch = (window.LobbyState && window.LobbyState.character) || window.currentCharacter || {};
    const g = gold !== undefined ? gold : (ch.gold ?? ch.coins ?? 0);
    const d = gems !== undefined ? gems : (ch.gems ?? 0);
    const gEl = document.getElementById('auc-gold');
    const dEl = document.getElementById('auc-gems');
    if (gEl) gEl.textContent = Number(g).toLocaleString();
    if (dEl) dEl.textContent = Number(d).toLocaleString();
  }

  async function apiPost(payload) {
    const res = await fetch('api/auction.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || 'ดำเนินการไม่สำเร็จ');
    return data;
  }

  async function loadBrowse() {
    const box = document.getElementById('auc-content');
    if (box) box.innerHTML = '<div class="auc-loading">กำลังโหลดรายการประมูล...</div>';
    try {
      const qs = new URLSearchParams({ action: 'list_auctions', category: state.category, q: state.search });
      const res = await fetch('api/auction.php?' + qs.toString(), { credentials: 'include' });
      const data = await res.json();
      state.auctions = (data && data.ok && Array.isArray(data.auctions)) ? data.auctions : [];
      if (data && data.ok) syncBalances(data.gold, data.gems);
    } catch (_) {
      state.auctions = [];
    }
    renderBrowseTab();
  }

  async function loadMine() {
    const box = document.getElementById('auc-content');
    if (box) box.innerHTML = '<div class="auc-loading">กำลังโหลดประวัติการประมูลของคุณ...</div>';
    try {
      const res = await fetch('api/auction.php?action=my_auctions', { credentials: 'include' });
      const data = await res.json();
      state.myAuctions = (data && data.ok && Array.isArray(data.auctions)) ? data.auctions : [];
      state.myCharId = Number((data && data.my_char_id) || 0);
    } catch (_) {
      state.myAuctions = [];
    }
    renderMineTab();
  }

  function renderBrowseTab() {
    const box = document.getElementById('auc-content');
    if (!box) return;
    const totalPages = Math.max(1, Math.ceil(state.auctions.length / PER_PAGE));
    if (state.page > totalPages) state.page = totalPages;
    const slice = state.auctions.slice((state.page - 1) * PER_PAGE, state.page * PER_PAGE);

    const cats = [
      ['all', 'ทั้งหมด'],
      ['weapon', 'อาวุธ'],
      ['cloth', 'เสื้อผ้า'],
      ['stone', 'หินตีบวก'],
      ['rare', 'ไอเทมแรร์'],
      ['pet', 'สัตว์เลี้ยง'],
    ];

    box.innerHTML = `
      <div class="auc-filter-bar">
        <div class="auc-cats">
          ${cats.map(([k, lbl]) => `<button type="button" class="auc-cat-btn ${state.category === k ? 'active' : ''}" data-cat="${k}">${lbl}</button>`).join('')}
        </div>
        <div class="auc-search-tools">
          <input type="text" id="auc-search-inp" placeholder="ค้นหาชื่อไอเทม..." value="${escapeHtml(state.search)}" />
          <button type="button" class="auc-btn-mini" id="auc-refresh-btn">รีเฟรช</button>
        </div>
      </div>

      <div class="auc-grid-3x2">
        ${slice.length ? slice.map((a) => {
          const d = a.item_data || {};
          const enh = Number(d.enhance_level || 0);
          const isDia = a.currency_type === 'diamond';
          const ic = isDia ? 'assets/ui/icons/ic_diamond.png' : 'assets/ui/icons/ic_gold.png';
          const curBid = Number(a.current_bid || 0) > 0 ? Number(a.current_bid) : Number(a.start_bid);
          const minNext = Number(a.current_bid || 0) > 0 ? Math.ceil(curBid * 1.05) : curBid;
          return `
            <div class="auc-card ${a.is_system ? 'is-system' : ''}">
              <div class="auc-card-head">
                <span class="auc-card-title" style="color:${rarityColor(d.rarity)};" title="${escapeHtml(a.item_name)}">
                  ${escapeHtml(a.item_name)}${enh > 0 ? ` +${enh}` : ''}
                </span>
                <span class="auc-timer" data-sec="${Number(a.seconds_left || 0)}">${fmtCountdown(a.seconds_left)}</span>
              </div>
              <div class="auc-card-seller">${a.is_system ? '<b class="auc-sys-tag">หลวง</b> ' : ''}${escapeHtml(a.seller_name)}</div>
              <div class="auc-prices-row">
                <span>บิดปัจจุบัน: <img src="${ic}" alt="" /><b>${curBid.toLocaleString()}</b></span>
                <span>ซื้อทันที: <img src="${ic}" alt="" /><b>${Number(a.buyout_price).toLocaleString()}</b></span>
              </div>
              <div class="auc-card-actions">
                <button type="button" class="auc-btn-bid" data-id="${a.id}" data-min="${minNext}">เสนอราคา</button>
                <button type="button" class="auc-btn-buyout" data-id="${a.id}" data-price="${a.buyout_price}">ซื้อทันที</button>
              </div>
            </div>
          `;
        }).join('') : `<div class="auc-empty">ยังไม่มีสินค้ากำลังประมูลในหมวดนี้ — กดแท็บ "ลงขายประมูล" เพื่อตั้งประมูลได้เลย!</div>`}
      </div>

      <div class="auc-pager">
        <button type="button" class="auc-page-btn" id="auc-prev">◀</button>
        <span>หน้า ${state.page} / ${totalPages}</span>
        <button type="button" class="auc-page-btn" id="auc-next">▶</button>
      </div>
    `;

    box.querySelectorAll('.auc-cat-btn').forEach((b) => {
      b.addEventListener('click', () => { state.category = b.dataset.cat; state.page = 1; loadBrowse(); });
    });
    const sInp = document.getElementById('auc-search-inp');
    if (sInp) sInp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { state.search = sInp.value.trim(); state.page = 1; loadBrowse(); } });
    const refBtn = document.getElementById('auc-refresh-btn');
    if (refBtn) refBtn.addEventListener('click', () => { state.search = sInp ? sInp.value.trim() : ''; loadBrowse(); });
    document.getElementById('auc-prev').addEventListener('click', () => { if (state.page > 1) { state.page -= 1; renderBrowseTab(); } });
    document.getElementById('auc-next').addEventListener('click', () => { if (state.page < totalPages) { state.page += 1; renderBrowseTab(); } });

    box.querySelectorAll('.auc-btn-bid').forEach((b) => {
      b.addEventListener('click', async () => {
        const minVal = Number(b.dataset.min || 100);
        const raw = window.prompt(`กรอกราคาที่ต้องการเสนอ (ขั้นต่ำ ${minVal.toLocaleString()}):`, String(minVal));
        if (!raw) return;
        const val = Math.floor(Number(raw));
        if (!val || val < minVal) { toast(`ต้องเสนอราคาขั้นต่ำ ${minVal.toLocaleString()}`); return; }
        try {
          const r = await apiPost({ action: 'place_bid', auction_id: Number(b.dataset.id), bid_amount: val });
          toast(r.message || 'เสนอราคาสำเร็จ');
          if (typeof window.refreshCharacterHUD === 'function') window.refreshCharacterHUD();
          loadBrowse();
        } catch (err) { toast(err.message); }
      });
    });

    box.querySelectorAll('.auc-btn-buyout').forEach((b) => {
      b.addEventListener('click', async () => {
        const p = Number(b.dataset.price || 0);
        if (!window.confirm(`ยืนยันซื้อทันทีในราคา ${p.toLocaleString()} ?`)) return;
        try {
          const r = await apiPost({ action: 'buyout', auction_id: Number(b.dataset.id) });
          toast(r.message || 'ซื้อทันทีสำเร็จ');
          if (typeof window.refreshCharacterHUD === 'function') window.refreshCharacterHUD();
          loadBrowse();
        } catch (err) { toast(err.message); }
      });
    });
  }

  function renderCreateTab() {
    const box = document.getElementById('auc-content');
    if (!box) return;
    const bag = (window.LobbyState && Array.isArray(window.LobbyState.bag)) ? window.LobbyState.bag.filter((i) => !i.is_equipped) : [];
    const sel = bag.find((i) => Number(i.id) === Number(state.selectedInvId)) || bag[0] || null;
    if (sel) state.selectedInvId = Number(sel.id);

    box.innerHTML = `
      <div class="auc-create-layout">
        <div class="auc-create-form">
          <div class="auc-form-title">ตั้งรายการประมูลใหม่</div>
          <div class="auc-sel-preview">
            ${sel ? `<strong style="color:${rarityColor(sel.rarity)};">${escapeHtml(sel.name)}${Number(sel.enhance_level || 0) > 0 ? ' +' + sel.enhance_level : ''}</strong>` : '<span>กรุณาเลือกไอเทมจากกระเป๋าฝั่งขวา</span>'}
          </div>
          <div class="auc-field-row">
            <label>สกุลเงิน</label>
            <select id="auc-currency"><option value="gold">เหรียญทอง (Gold)</option><option value="diamond">เพชร (Diamond)</option></select>
          </div>
          <div class="auc-field-row">
            <label>ราคาเริ่มต้น (Start Bid)</label>
            <input type="number" id="auc-start-bid" value="1000" min="10" />
          </div>
          <div class="auc-field-row">
            <label>ราคาซื้อทันที (Buyout)</label>
            <input type="number" id="auc-buyout-price" value="3000" min="10" />
          </div>
          <div class="auc-field-row">
            <label>ระยะเวลาประมูล</label>
            <select id="auc-duration"><option value="12">12 ชั่วโมง</option><option value="24" selected>24 ชั่วโมง</option><option value="48">48 ชั่วโมง</option></select>
          </div>
          <div class="auc-fee-note">ค่าธรรมเนียมลงประมูล 2% (ขั้นต่ำ 50 ทอง) • ภาษีตลาด 5% เมื่อขายออก</div>
          <button type="button" class="auc-submit-btn" id="auc-submit-create" ${sel ? '' : 'disabled'}>ยืนยันลงขายประมูล</button>
        </div>

        <div class="auc-bag-picker">
          <div class="auc-form-title">เลือกไอเทมในกระเป๋า (ที่ไม่ได้สวมใส่)</div>
          <div class="auc-bag-grid">
            ${bag.length ? bag.map((it) => `
              <button type="button" class="auc-bag-slot ${Number(it.id) === Number(state.selectedInvId) ? 'active' : ''}" data-inv-id="${it.id}">
                <strong style="color:${rarityColor(it.rarity)};">${escapeHtml(it.name)}</strong>
                <small>${Number(it.enhance_level || 0) > 0 ? '+' + it.enhance_level + ' • ' : ''}×${Number(it.quantity || 1)}</small>
              </button>
            `).join('') : '<div class="auc-empty">ไม่มีไอเทมว่างในกระเป๋า</div>'}
          </div>
        </div>
      </div>
    `;

    box.querySelectorAll('.auc-bag-slot').forEach((b) => {
      b.addEventListener('click', () => { state.selectedInvId = Number(b.dataset.invId); renderCreateTab(); });
    });

    const sub = document.getElementById('auc-submit-create');
    if (sub) {
      sub.addEventListener('click', async () => {
        if (!state.selectedInvId) return;
        const startBid = Math.max(10, Math.floor(Number(document.getElementById('auc-start-bid').value) || 0));
        const buyout = Math.max(startBid, Math.floor(Number(document.getElementById('auc-buyout-price').value) || 0));
        const dur = Number(document.getElementById('auc-duration').value || 24);
        const cur = document.getElementById('auc-currency').value || 'gold';
        try {
          const r = await apiPost({
            action: 'create_auction',
            character_item_id: state.selectedInvId,
            start_bid: startBid,
            buyout_price: buyout,
            duration_hours: dur,
            currency_type: cur,
          });
          toast(r.message || 'ลงขายประมูลสำเร็จ');
          state.selectedInvId = 0;
          if (typeof window.refreshCharacterHUD === 'function') await window.refreshCharacterHUD();
          state.tab = 'browse';
          document.querySelectorAll('#auc-main-tabs .auc-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'browse'));
          loadBrowse();
        } catch (err) { toast(err.message); }
      });
    }
  }

  function renderMineTab() {
    const box = document.getElementById('auc-content');
    if (!box) return;
    const rows = state.myAuctions || [];
    box.innerHTML = `
      <div class="auc-mine-list">
        ${rows.length ? rows.map((a) => {
          const d = a.item_data || {};
          const isSeller = Number(a.seller_id) === Number(state.myCharId);
          const isWinner = Number(a.highest_bidder_id) === Number(state.myCharId);
          const canClaimItem = a.status === 'sold_bid' && isWinner && !a.buyer_claimed;
          const canClaimMoney = a.status === 'sold_bid' && isSeller && !a.seller_claimed;
          const canReclaim = a.status === 'expired' && isSeller && !a.seller_claimed;
          let statusTxt = a.status === 'active'
            ? (isWinner ? 'คุณนำอยู่' : (isSeller ? 'กำลังเปิดประมูล' : 'ถูกแซงราคาแล้ว'))
            : (a.status === 'sold_buyout' ? 'ขายออก (ซื้อทันที)' : (a.status === 'sold_bid' ? 'จบการประมูลแล้ว' : 'หมดเวลาไม่มีผู้บิด'));
          return `
            <div class="auc-mine-row">
              <div class="auc-mine-info">
                <strong style="color:${rarityColor(d.rarity)};">${escapeHtml(a.item_name)}</strong>
                <small>${isSeller ? 'ผู้ขาย' : 'ผู้ประมูล'} • ${statusTxt} • บิดล่าสุด: ${Number(a.current_bid || a.start_bid).toLocaleString()}</small>
              </div>
              <div class="auc-mine-act">
                ${(canClaimItem || canClaimMoney || canReclaim)
                  ? `<button type="button" class="auc-btn-claim" data-id="${a.id}">${canClaimItem ? 'รับไอเทม' : (canClaimMoney ? 'รับเงิน' : 'รับของคืน')}</button>`
                  : `<span class="auc-done-tag">${a.status === 'active' ? fmtCountdown(a.seconds_left) : 'เรียบร้อย'}</span>`}
              </div>
            </div>
          `;
        }).join('') : '<div class="auc-empty">ยังไม่มีประวัติการประมูลหรือการลงขายของคุณ</div>'}
      </div>
    `;

    box.querySelectorAll('.auc-btn-claim').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          const r = await apiPost({ action: 'claim_auction', auction_id: Number(b.dataset.id) });
          toast(r.message || 'รับรายการสำเร็จ');
          if (typeof window.refreshCharacterHUD === 'function') window.refreshCharacterHUD();
          loadMine();
        } catch (err) { toast(err.message); }
      });
    });
  }

  function startCountdown() {
    stopCountdown();
    state.countdownTimer = setInterval(() => {
      document.querySelectorAll('#auction-modal .auc-timer').forEach((el) => {
        const cur = Math.max(0, Number(el.dataset.sec || 0) - 1);
        el.dataset.sec = String(cur);
        el.textContent = fmtCountdown(cur);
      });
    }, 1000);
  }

  function stopCountdown() {
    if (state.countdownTimer) { clearInterval(state.countdownTimer); state.countdownTimer = null; }
  }

  function open() {
    const modal = ensureModal();
    modal.style.display = 'flex';
    syncBalances();
    state.tab = 'browse';
    state.page = 1;
    document.querySelectorAll('#auc-main-tabs .auc-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'browse'));
    startCountdown();
    loadBrowse();
  }

  function close() {
    stopCountdown();
    const modal = document.getElementById('auction-modal');
    if (modal) modal.style.display = 'none';
  }

  window.AuctionHouseUI = { open, close, refresh: loadBrowse };
  window.openAuctionModal = open;
})();
