/**
 * Pixel Legends Online - Mobile-First Landscape Matchmaking Modal Controller
 * Uses Hi-Bit 9-slice frames & icons from assets/ui/matchmaking/ and assets/icons/matchmaking/.
 * Auto-matches balanced AI opponents after 15-20s if queue isn't full.
 */
(function () {
  'use strict';

  const TIPS = [
    'เคล็ดลับ: การยิงมุมสูง (65°-75°) ช่วยลดผลกระทบจากลมพัดแรงได้ดีขึ้น!',
    'เคล็ดลับ: ใช้สกิล +50% Damage คู่กับ 3-Way Spread ในเทิร์นสำคัญเพื่อปิดเกมไว',
    'เคล็ดลับ: ยิ่งพลังรบใกล้เคียงกัน ฝ่ายที่คุมลมและ Delay เทิร์นได้ดีกว่าจะชนะ',
    'เคล็ดลับ: กดเชิญเพื่อนหรือสมาชิกกิลด์ระหว่างรอคิวเพื่อเข้าทีมเดียวกันทันที'
  ];

  let mmTimer = null;
  let mmPollTimer = null;
  let mmElapsed = 0;
  let mmMode = '2v2';
  let mmMatched = false;

  function fmtTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return m + ':' + s;
  }

  function fmtPowerShort(p) {
    const n = Math.max(1000, Number(p) || 1000);
    return Math.round(n / 1000) + 'k';
  }

  function getLocalChar() {
    if (window.GameState && window.GameState.character) return window.GameState.character;
    if (window.currentCharacter) return window.currentCharacter;
    return { name: 'Player', level: 1, power: 10000, weapon_name: 'Golden Dragon Cannon', weapon_enhance: 0 };
  }

  function ensureModal() {
    let modal = document.getElementById('matchmaking-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'matchmaking-modal';
    modal.className = 'hibit-modal-window';
    modal.style.display = 'none';
    modal.innerHTML = `
      <div class="mm-header">
        <div class="mm-title-ribbon">จับคู่ต่อสู้ • MATCHMAKING</div>
        <button type="button" class="mm-close-btn" id="mm-close-x" aria-label="Close">×</button>
      </div>
      <div id="matchmaking-body">
        <div class="mm-sub-header" id="mm-rules-bar">
          โหมดประลอง: <strong id="mm-mode-label">ทีมประลอง 2v2</strong>
          <span class="mm-sep">|</span>
          แผนที่: <strong>สุ่มแผนที่ (Random Map)</strong>
          <span class="mm-sep">|</span>
          คัดเลือกตามระดับพลังรบ
        </div>

        <div class="mm-main-grid">
          <div class="mm-allies-col" id="mm-allies-col"></div>

          <div class="mm-center-col">
            <div class="mm-dial-wrap">
              <img src="assets/ui/matchmaking/mm_runic_dial.png?v=mm_mobile_128bit_v1" class="mm-dial-ring" alt="" />
              <div class="mm-dial-core">
                <div class="mm-timer-val" id="mm-timer-val">00:00</div>
                <div class="mm-est-label">เวลาเฉลี่ย (Estimated Time):</div>
                <div class="mm-est-val" id="mm-est-val">00:45</div>
              </div>
            </div>
            <div class="mm-status-line" id="mm-status-line">กำลังจับคู่คู่ต่อสู้ที่เหมาะสม...</div>
            <div class="mm-queue-title" id="mm-queue-title">ผู้เล่นในคิว: 1 / 4 คน (Players in Queue)</div>
            <div class="mm-queue-grid" id="mm-queue-grid"></div>
          </div>

          <div class="mm-opponent-col">
            <div class="mm-opponent-card">
              <div class="mm-opp-title">ค้นหาทีมคู่ต่อสู้</div>
              <div class="mm-opp-sub">(Finding Opponents...)</div>
              <div class="mm-opp-power">พลังรบเฉลี่ยที่จับคู่:<br><strong id="mm-power-range">130k - 150k</strong></div>
            </div>
          </div>
        </div>

        <div class="mm-footer-bar">
          <div class="mm-tip-box">
            <img src="assets/icons/matchmaking/icon_tip_bubble.png?v=mm_mobile_128bit_v1" class="mm-tip-icon" alt="" />
            <span id="mm-tip-text">${TIPS[0]}</span>
          </div>
          <div class="mm-queue-pill">
            จับคู่ข้ามเซิร์ฟเวอร์เปิดใช้งานอยู่<br><small>(Cross-server queue active)</small>
          </div>
          <button type="button" class="mm-btn-cancel" id="mm-btn-cancel">ยกเลิกการจับคู่<br><small>(CANCEL)</small></button>
          <button type="button" class="mm-btn-invite" id="mm-btn-invite">เชิญกิลด์/เพื่อน<br><small>(Invite)</small></button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('mm-close-x').addEventListener('click', () => cancel());
    document.getElementById('mm-btn-cancel').addEventListener('click', () => cancel());
    document.getElementById('mm-btn-invite').addEventListener('click', () => {
      if (typeof window.openGuildModal === 'function') {
        window.openGuildModal();
      } else if (typeof window.showToast === 'function') {
        window.showToast('ส่งคำเชิญไปยังกิลด์และเพื่อนออนไลน์แล้ว');
      }
    });

    return modal;
  }

  function renderAllies(queue, teamSize) {
    const col = document.getElementById('mm-allies-col');
    if (!col) return;
    const ch = getLocalChar();
    const myName = ch.name || 'Player';
    const myLv = Number(ch.level) || 1;
    const myPower = Number(ch.power || ch.combat_power || myLv * 4500);
    const wName = ch.weapon_name || 'Golden Dragon Cannon';
    const wEnh = Number(ch.weapon_enhance || 0);

    const list = (queue && queue.length ? queue : [{ name: myName, level: myLv, power: myPower }]).slice(0, teamSize);
    col.innerHTML = list.map((p, idx) => {
      const isHost = idx === 0;
      const cls = isHost ? 'mm-ally-card is-host' : 'mm-ally-card is-member';
      const roleText = isHost ? 'หัวหน้าทีม' : 'สมาชิก';
      const pwr = Number(p.power) || myPower;
      return `
        <div class="${cls}">
          <div class="mm-ally-avatar">
            <img src="assets/icons/icon_profile.png" onerror="this.style.visibility='hidden'" alt="" />
          </div>
          <div class="mm-ally-name">${escapeHtml(p.name || myName)}</div>
          <div class="mm-ally-lv">${typeof window.renderLevelBadge === 'function' ? window.renderLevelBadge(Number(p.level) || myLv, 'sm') : `(Lv.${Number(p.level) || myLv})`}</div>
          <div class="mm-ally-weapon">${escapeHtml(isHost ? wName + (wEnh ? ' (+' + wEnh + ')' : '') : 'Battle Weapon')}</div>
          <div class="mm-ally-role">${roleText}</div>
          <div class="mm-ally-power">พลังรบ: ${pwr.toLocaleString()}</div>
        </div>
      `;
    }).join('');
  }

  function renderQueueList(queue, totalNeeded) {
    const title = document.getElementById('mm-queue-title');
    const grid = document.getElementById('mm-queue-grid');
    if (!title || !grid) return;
    const q = Array.isArray(queue) ? queue : [];
    title.textContent = `ผู้เล่นในคิว: ${Math.min(q.length, totalNeeded)} / ${totalNeeded} คน (Players in Queue)`;
    let html = '';
    for (let i = 0; i < totalNeeded; i++) {
      if (i < q.length) {
        const qLvBadge = typeof window.renderLevelBadge === 'function' ? window.renderLevelBadge(q[i].level, 'xs') : `(Lv.${q[i].level})`;
        html += `<div class="mm-q-item ready"><img src="assets/icons/matchmaking/icon_check_queue.png?v=mm_mobile_128bit_v1" alt="" />${qLvBadge}<span>${escapeHtml(q[i].name)}</span></div>`;
      } else {
        html += `<div class="mm-q-item searching"><img src="assets/icons/matchmaking/icon_search_queue.png?v=mm_mobile_128bit_v1" alt="" /><span>กำลังค้นหา...</span></div>`;
      }
    }
    grid.innerHTML = html;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function stopTimers() {
    if (mmTimer) { clearInterval(mmTimer); mmTimer = null; }
    if (mmPollTimer) { clearInterval(mmPollTimer); mmPollTimer = null; }
  }

  function triggerMatched(data) {
    if (mmMatched) return;
    mmMatched = true;
    stopTimers();
    const status = document.getElementById('mm-status-line');
    if (status) {
      status.textContent = 'พบคู่ต่อสู้แล้ว! กำลังเข้าสู่ฉากต่อสู้...';
      status.classList.add('is-matched');
    }
    setTimeout(() => {
      const modal = document.getElementById('matchmaking-modal');
      if (modal) modal.style.display = 'none';
      if (typeof window.Lobby !== 'undefined' && typeof window.Lobby.arenaQuickMatch === 'function') {
        window.Lobby.arenaQuickMatch();
      } else if (typeof window.arenaQuickMatch === 'function') {
        window.arenaQuickMatch();
      }
    }, 900);
  }

  async function pollServer() {
    try {
      const res = await fetch('api/matchmaking.php?action=poll', { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.ok) return;
      if (data.status === 'cancelled') return;
      renderAllies(data.queue, Number(data.team_size) || 2);
      renderQueueList(data.queue, Number(data.total_needed) || 4);
      if (data.status === 'matched') triggerMatched(data);
    } catch (_) {
      // Fallback local countdown continues seamlessly
    }
  }

  async function open(mode = '2v2') {
    stopTimers();
    mmMode = ['1v1', '2v2', '3v3', '4v4'].includes(mode) ? mode : '2v2';
    mmElapsed = 0;
    mmMatched = false;

    const modal = ensureModal();
    modal.style.display = 'flex';

    const teamSize = Math.max(1, Math.min(4, Number(mmMode[0]) || 2));
    const totalNeeded = teamSize * 2;
    const ch = getLocalChar();
    const myPower = Number(ch.power || ch.combat_power || ((Number(ch.level) || 1) * 4500));

    document.getElementById('mm-mode-label').textContent = `ทีมประลอง ${mmMode}`;
    document.getElementById('mm-timer-val').textContent = '00:00';
    document.getElementById('mm-power-range').textContent = `${fmtPowerShort(myPower * 0.9)} - ${fmtPowerShort(myPower * 1.1)}`;
    document.getElementById('mm-tip-text').textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
    const status = document.getElementById('mm-status-line');
    status.textContent = 'กำลังจับคู่คู่ต่อสู้ที่เหมาะสม...';
    status.classList.remove('is-matched');

    renderAllies([{ name: ch.name || 'Player', level: ch.level || 1, power: myPower }], teamSize);
    renderQueueList([{ name: ch.name || 'Player', level: ch.level || 1, power: myPower }], totalNeeded);

    try {
      const res = await fetch('api/matchmaking.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'join', mode: mmMode }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok) {
          renderAllies(data.queue, teamSize);
          renderQueueList(data.queue, totalNeeded);
        }
      }
    } catch (_) {}

    mmTimer = setInterval(() => {
      mmElapsed += 1;
      const el = document.getElementById('mm-timer-val');
      if (el) el.textContent = fmtTime(mmElapsed);
      if (mmElapsed >= 18 && !mmMatched) {
        triggerMatched({ status: 'matched' });
      }
    }, 1000);

    mmPollTimer = setInterval(pollServer, 3000);
  }

  async function cancel() {
    stopTimers();
    const modal = document.getElementById('matchmaking-modal');
    if (modal) modal.style.display = 'none';
    try {
      await fetch('api/matchmaking.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'cancel' }),
      });
    } catch (_) {}
  }

  window.MatchmakingUI = { open, cancel };
})();
