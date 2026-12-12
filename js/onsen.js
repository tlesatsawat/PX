/**
 * Pixel Legends Online - Mobile-First Landscape Onsen Controller
 * Real-time soak timer, 1-minute EXP ticker, floating props, and 4 social activities.
 */
(function () {
  'use strict';

  const V = 'onsen_mobile_128bit_v1';
  let soakTimer = null;
  let elapsedSec = 0;
  let state = {
    room_no: 3,
    players_in_room: 12,
    max_players: 20,
    exp_per_min: 1250,
    gold: 0,
    gems: 0,
    name: 'Player',
    level: 16,
  };

  function fmtTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return m + ':' + s;
  }

  function getLocalChar() {
    if (window.GameState && window.GameState.character) return window.GameState.character;
    if (window.currentCharacter) return window.currentCharacter;
    return { name: 'Player', level: 16, gold: 0, gems: 0 };
  }

  function addFeed(msg) {
    const feed = document.getElementById('onsen-feed');
    if (!feed) return;
    const line = document.createElement('div');
    line.textContent = msg;
    feed.appendChild(line);
    while (feed.children.length > 3) feed.removeChild(feed.firstChild);
  }

  function spawnDuckSplash() {
    const stage = document.getElementById('onsen-stage');
    if (!stage) return;
    const duck = document.createElement('img');
    duck.src = `assets/icons/onsen/prop_floating_duck.png?v=${V}`;
    duck.className = 'onsen-splash-duck';
    duck.style.left = (28 + Math.random() * 44) + '%';
    duck.style.top = (58 + Math.random() * 14) + '%';
    stage.appendChild(duck);
    setTimeout(() => duck.remove(), 2400);
  }

  function ensureModal() {
    let modal = document.getElementById('onsen-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'onsen-modal';
    modal.className = 'hibit-modal-window';
    modal.style.display = 'none';
    modal.innerHTML = `
      <div class="onsen-header">
        <div class="onsen-title-ribbon">บ่อน้ำพุร้อน • ONSEN</div>
        <button type="button" class="onsen-close-btn" id="onsen-close-x" aria-label="Close">×</button>
      </div>
      <div id="onsen-modal-body">
        <div class="onsen-stage" id="onsen-stage">
          <div class="onsen-hud-tl">
            <img class="onsen-avatar-thumb" src="assets/icons/icon_profile.png" onerror="this.style.visibility='hidden'" alt="" />
            <div class="onsen-tl-meta">
              <div class="onsen-tl-name" id="onsen-tl-name">Player Lv.16</div>
              <div class="onsen-tl-time">เวลาแช่น้ำพุร้อน: <span id="onsen-timer">00:00</span> นาที</div>
              <div class="onsen-tl-exp" id="onsen-exp-rate">+1,250 EXP / นาที</div>
            </div>
          </div>

          <div class="onsen-hud-tr">
            <button type="button" class="onsen-room-badge" id="onsen-room-btn">
              ห้องน้ำพุร้อน #03<br><small>(12/20 คน)</small>
            </button>
            <button type="button" class="onsen-exit-btn" id="onsen-exit-btn">
              <img src="assets/icons/onsen/icon_exit_door.png?v=${V}" alt="" />
              <span>ออกจากบ่อ<br><small>(Exit)</small></span>
            </button>
          </div>

          <div class="onsen-pool-actors">
            <img class="onsen-prop prop-bucket" src="assets/icons/onsen/prop_wooden_bucket.png?v=${V}" alt="" />
            <div class="onsen-soaker s1">
              <img class="onsen-towel" src="assets/icons/onsen/prop_towel_head.png?v=${V}" alt="" />
              <img class="onsen-char" src="assets/icons/icon_profile.png" onerror="this.style.visibility='hidden'" alt="" />
            </div>
            <div class="onsen-soaker s2">
              <img class="onsen-towel" src="assets/icons/onsen/prop_towel_head.png?v=${V}" alt="" />
              <img class="onsen-char" src="assets/icons/icon_profile.png" onerror="this.style.visibility='hidden'" alt="" />
            </div>
            <img class="onsen-prop prop-duck" src="assets/icons/onsen/prop_floating_duck.png?v=${V}" alt="" />
          </div>

          <div class="onsen-hud-bl" id="onsen-feed">
            <div>[ระบบ] กำลังพักผ่อนในบ่อน้ำพุร้อน...</div>
          </div>

          <div class="onsen-hud-br">
            <div class="onsen-curr"><img src="assets/icons/onsen/icon_gold_coin.png?v=${V}" alt="" />เหรียญทอง: <strong id="onsen-gold">0</strong></div>
            <div class="onsen-curr"><img src="assets/icons/onsen/icon_diamond.png?v=${V}" alt="" />เพชร: <strong id="onsen-gems">0</strong></div>
          </div>
        </div>

        <div class="onsen-dock">
          <button type="button" class="onsen-act-btn" id="onsen-act-rub">
            <img src="assets/icons/onsen/icon_back_rub.png?v=${V}" alt="" />
            <span>ขัดหลังให้เพื่อน<br><small>(Back Rub)</small></span>
          </button>
          <button type="button" class="onsen-act-btn" id="onsen-act-tea">
            <img src="assets/icons/onsen/icon_serve_tea.png?v=${V}" alt="" />
            <span>เสิร์ฟน้ำชา/เครื่องดื่ม<br><small>(Serve Drinks)</small></span>
          </button>
          <button type="button" class="onsen-act-btn" id="onsen-act-duck">
            <img src="assets/icons/onsen/icon_rubber_duck.png?v=${V}" alt="" />
            <span>โยนเป็ดยาง<br><small>(Rubber Duck)</small></span>
          </button>
          <button type="button" class="onsen-act-btn" id="onsen-act-chat">
            <img src="assets/icons/onsen/icon_social_chat.png?v=${V}" alt="" />
            <span>แชท/อิโมติคอน<br><small>(Social)</small></span>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('onsen-close-x').addEventListener('click', close);
    document.getElementById('onsen-exit-btn').addEventListener('click', close);
    document.getElementById('onsen-room-btn').addEventListener('click', () => postAction('switch_room', {}));
    document.getElementById('onsen-act-rub').addEventListener('click', () => postAction('back_rub', {}));
    document.getElementById('onsen-act-tea').addEventListener('click', () => postAction('serve_tea', {}));
    document.getElementById('onsen-act-duck').addEventListener('click', () => {
      spawnDuckSplash();
      postAction('rubber_duck', {});
    });
    document.getElementById('onsen-act-chat').addEventListener('click', () => {
      const msg = window.prompt('พิมพ์ข้อความแชทในบ่อน้ำพุร้อน:');
      if (msg && msg.trim()) addFeed(`[${state.name}] ${msg.trim()}`);
    });

    return modal;
  }

  function renderHud() {
    document.getElementById('onsen-tl-name').textContent = `${state.name} Lv.${state.level}`;
    document.getElementById('onsen-exp-rate').textContent = `+${Number(state.exp_per_min).toLocaleString()} EXP / นาที`;
    document.getElementById('onsen-room-btn').innerHTML = `ห้องน้ำพุร้อน #${String(state.room_no).padStart(2, '0')}<br><small>(${state.players_in_room}/${state.max_players} คน)</small>`;
    document.getElementById('onsen-gold').textContent = Number(state.gold).toLocaleString();
    document.getElementById('onsen-gems').textContent = Number(state.gems).toLocaleString();
  }

  async function fetchStatus() {
    try {
      const res = await fetch('api/onsen.php?action=status', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok) {
          state = Object.assign({}, state, data);
        }
      }
    } catch (_) {
      const ch = getLocalChar();
      state.name = ch.name || 'Player';
      state.level = ch.level || 16;
      state.gold = ch.gold || 0;
      state.gems = ch.gems || 0;
    }
    renderHud();
  }

  async function postAction(action, payload) {
    try {
      const res = await fetch('api/onsen.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(Object.assign({ action }, payload)),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok) {
        state = Object.assign({}, state, data);
        renderHud();
        if (data.message) addFeed(data.message);
      }
    } catch (_) {}
  }

  function startTimer() {
    stopTimer();
    elapsedSec = 0;
    soakTimer = setInterval(() => {
      elapsedSec += 1;
      const el = document.getElementById('onsen-timer');
      if (el) el.textContent = fmtTime(elapsedSec);
      if (elapsedSec > 0 && elapsedSec % 60 === 0) {
        postAction('tick_exp', {});
      }
    }, 1000);
  }

  function stopTimer() {
    if (soakTimer) { clearInterval(soakTimer); soakTimer = null; }
  }

  function open() {
    const modal = ensureModal();
    const ch = getLocalChar();
    state.name = ch.name || state.name;
    state.level = ch.level || state.level;
    state.gold = ch.gold || state.gold;
    state.gems = ch.gems || state.gems;
    modal.style.display = 'flex';
    fetchStatus();
    startTimer();
  }

  function close() {
    stopTimer();
    const modal = document.getElementById('onsen-modal');
    if (modal) modal.style.display = 'none';
  }

  window.OnsenUI = { open, close };
})();
