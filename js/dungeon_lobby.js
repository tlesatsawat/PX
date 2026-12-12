/**
 * Pixel Legends Online - Mobile-First Landscape Dungeon Lobby UI Controller
 * 2x3 zero-scroll grid with Hi-Bit 9-slice frames and boss portraits.
 */
(function () {
  'use strict';

  const BOSS_LIST = [
    { id: 108, title: 'ลุยบอสมังกรไฟ', category: 'dragon_castle', difficulty: 'Hard', boss_key: 'ignis_dragon', boss_name: 'มังกรเพลิงอิกนิส (Ignis Dragon)', host_name: 'AaisLazopih', host_level: 16, player_count: 3, max_players: 4, status: 'waiting' },
    { id: 104, title: 'ฟาร์มหินตีบวก', category: 'dragon_castle', difficulty: 'Normal', boss_key: 'crystal_golem', boss_name: 'โกเลมคริสตัล (Crystal Golem)', host_name: 'JohnKuvan', host_level: 15, player_count: 2, max_players: 4, status: 'waiting' },
    { id: 99, title: 'ฝ่าด่านอียิปต์โบราณ', category: 'ancient_temple', difficulty: 'Hell', boss_key: 'anubis_pharaoh', boss_name: 'อานูบิสฟาโรห์ (Anubis Pharaoh)', host_name: 'Ciel_Star', host_level: 15, player_count: 4, max_players: 4, status: 'full' },
    { id: 87, title: 'ดันเจี้ยนหิมะมือใหม่', category: 'clock_tower', difficulty: 'Easy', boss_key: 'frost_yeti', boss_name: 'เยติหิมะ (Frost Yeti)', host_name: 'ลูกเจี๊ยบซิ่ง', host_level: 14, player_count: 1, max_players: 4, status: 'waiting' },
    { id: 76, title: 'ล่าแม่มดราตรี', category: 'ancient_temple', difficulty: 'Hard', boss_key: 'night_witch', boss_name: 'แม่มดราตรี (Night Witch)', host_name: 'Katarina', host_level: 14, player_count: 2, max_players: 4, status: 'waiting' },
    { id: 65, title: 'ยอดเขาเทพโครนอส', category: 'clock_tower', difficulty: 'Hell', boss_key: 'god_chronos', boss_name: 'เทพโครนอส (God Chronos)', host_name: 'DragonLord', host_level: 13, player_count: 3, max_players: 4, status: 'waiting' },
  ];

  const PER_PAGE = 6;
  let state = {
    category: 'all',
    hideFull: false,
    search: '',
    page: 1,
    rooms: [],
  };

  function getLocalChar() {
    if (window.GameState && window.GameState.character) return window.GameState.character;
    if (window.currentCharacter) return window.currentCharacter;
    return { name: 'Player', level: 1, power: 10000 };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function ensureModal() {
    let modal = document.getElementById('dungeon-lobby-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'dungeon-lobby-modal';
    modal.className = 'hibit-modal-window';
    modal.style.display = 'none';
    modal.innerHTML = `
      <div class="dl-header">
        <div class="dl-title-ribbon">ลานดันเจี้ยน • DUNGEON LOBBY</div>
        <button type="button" class="dl-close-btn" id="dl-close-x" aria-label="Close">×</button>
      </div>
      <div id="dungeon-lobby-body">
        <div class="dl-toolbar">
          <div class="dl-tabs" id="dl-tabs">
            <button type="button" class="dl-tab active" data-cat="all">ทั้งหมด</button>
            <button type="button" class="dl-tab" data-cat="dragon_castle">ปราสาทมังกร</button>
            <button type="button" class="dl-tab" data-cat="ancient_temple">วิหารเทพโบราณ</button>
            <button type="button" class="dl-tab" data-cat="clock_tower">หอคอยจักรกล</button>
          </div>
          <div class="dl-tools">
            <div class="dl-search-wrap">
              <input type="text" id="dl-search-input" placeholder="ค้นหาเลขห้อง..." />
              <img src="assets/icons/bosses/icon_search_gold.png?v=dlobby_mobile_128bit_v1" alt="" />
            </div>
            <label class="dl-hidefull">
              <input type="checkbox" id="dl-hide-full" />
              <span>ซ่อนห้องเต็ม</span>
            </label>
            <button type="button" class="dl-btn-refresh" id="dl-btn-refresh">
              <img src="assets/icons/bosses/icon_refresh_gold.png?v=dlobby_mobile_128bit_v1" alt="" />
              <span>รีเฟรช<br><small>(Refresh)</small></span>
            </button>
          </div>
        </div>

        <div id="dungeon-room-grid"></div>

        <div class="dl-footer">
          <div class="dl-player-info" id="dl-player-info">ผู้เล่น: - | พลังรบ FC: -</div>
          <div class="dl-pager">
            <button type="button" class="dl-page-btn" id="dl-prev">◀</button>
            <span id="dl-page-label">หน้า 1 / 1</span>
            <button type="button" class="dl-page-btn" id="dl-next">▶</button>
          </div>
          <div class="dl-actions">
            <button type="button" class="dl-btn-create" id="dl-btn-create">
              <img src="assets/icons/bosses/icon_hammer_create.png?v=dlobby_mobile_128bit_v1" alt="" />
              <span>สร้างห้องดันเจี้ยน<br><small>(Create Room)</small></span>
            </button>
            <button type="button" class="dl-btn-quick" id="dl-btn-quick">
              <img src="assets/icons/bosses/icon_lightning_quick.png?v=dlobby_mobile_128bit_v1" alt="" />
              <span>เข้าร่วมด่วน<br><small>(Quick Join)</small></span>
            </button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('dl-close-x').addEventListener('click', () => close());
    document.getElementById('dl-btn-refresh').addEventListener('click', () => fetchRooms());
    document.getElementById('dl-hide-full').addEventListener('change', (e) => {
      state.hideFull = !!e.target.checked;
      state.page = 1;
      fetchRooms();
    });
    document.getElementById('dl-search-input').addEventListener('input', (e) => {
      state.search = e.target.value.trim();
      state.page = 1;
      renderGrid();
    });
    document.getElementById('dl-prev').addEventListener('click', () => {
      if (state.page > 1) { state.page -= 1; renderGrid(); }
    });
    document.getElementById('dl-next').addEventListener('click', () => {
      const totalPages = Math.max(1, Math.ceil(filteredRooms().length / PER_PAGE));
      if (state.page < totalPages) { state.page += 1; renderGrid(); }
    });
    document.getElementById('dl-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.dl-tab');
      if (!btn) return;
      document.querySelectorAll('#dl-tabs .dl-tab').forEach((t) => t.classList.remove('active'));
      btn.classList.add('active');
      state.category = btn.dataset.cat || 'all';
      state.page = 1;
      fetchRooms();
    });
    document.getElementById('dl-btn-create').addEventListener('click', () => openDungeonEntry('create'));
    document.getElementById('dl-btn-quick').addEventListener('click', () => quickJoin());

    return modal;
  }

  function filteredRooms() {
    let list = state.rooms.length ? state.rooms : BOSS_LIST;
    if (state.category !== 'all') {
      list = list.filter((r) => r.category === state.category);
    }
    if (state.hideFull) {
      list = list.filter((r) => Number(r.player_count) < Number(r.max_players) && r.status === 'waiting');
    }
    if (state.search) {
      const q = state.search.toLowerCase().replace(/^#/, '');
      list = list.filter((r) =>
        String(r.id).includes(q) ||
        String(r.title || '').toLowerCase().includes(q) ||
        String(r.boss_name || '').toLowerCase().includes(q)
      );
    }
    return list;
  }

  function renderGrid() {
    const grid = document.getElementById('dungeon-room-grid');
    if (!grid) return;
    const all = filteredRooms();
    const totalPages = Math.max(1, Math.ceil(all.length / PER_PAGE));
    if (state.page > totalPages) state.page = totalPages;
    const slice = all.slice((state.page - 1) * PER_PAGE, state.page * PER_PAGE);
    document.getElementById('dl-page-label').textContent = `หน้า ${state.page} / ${totalPages}`;

    grid.innerHTML = slice.map((r) => {
      const pc = Math.max(1, Math.min(4, Number(r.player_count) || 1));
      const mp = Math.max(1, Number(r.max_players) || 4);
      const isFull = pc >= mp || r.status !== 'waiting';
      const idStr = '#' + String(r.id).padStart(3, '0');
      const bossKey = r.boss_key || 'ignis_dragon';
      const cardCls = isFull ? 'dl-card is-full' : 'dl-card is-waiting';
      const statusText = isFull ? 'ห้องเต็ม (Full)' : 'รอผู้เล่น (Waiting)';
      const btnHtml = isFull
        ? `<button type="button" class="dl-btn-full" disabled>เต็ม<br><small>(Full)</small></button>`
        : `<button type="button" class="dl-btn-join" data-room-id="${Number(r.id)}">เข้าร่วม<br><small>(Join)</small></button>`;
      return `
        <div class="${cardCls}">
          <div class="dl-card-top">
            <span class="dl-card-title">${idStr} | ${escapeHtml(r.title)} [${escapeHtml(r.difficulty || 'Normal')}]</span>
            <span class="dl-card-slots">
              <img src="assets/icons/bosses/party_slots_${pc}of4.png?v=dlobby_mobile_128bit_v1" alt="" />
              <span>${pc} / ${mp}</span>
            </span>
          </div>
          <div class="dl-card-bot">
            <img class="dl-boss-img" src="assets/icons/bosses/boss_${escapeHtml(bossKey)}.png?v=dlobby_mobile_128bit_v1" alt="" />
            <div class="dl-card-meta">
              <div class="dl-host">${escapeHtml(r.host_name)} (Lv.${Number(r.host_level) || 1})</div>
              <div class="dl-boss">บอส: ${escapeHtml(r.boss_name)}</div>
              <div class="dl-status ${isFull ? 'full' : 'wait'}">${statusText}</div>
            </div>
            ${btnHtml}
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.dl-btn-join').forEach((btn) => {
      btn.addEventListener('click', () => joinRoom(Number(btn.dataset.roomId)));
    });
  }

  async function fetchRooms() {
    try {
      const params = new URLSearchParams({
        action: 'list',
        category: state.category,
        hide_full: state.hideFull ? '1' : '0',
      });
      const res = await fetch('api/dungeon_lobby.php?' + params.toString(), { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok && Array.isArray(data.rooms) && data.rooms.length > 0) {
          state.rooms = data.rooms;
        } else {
          state.rooms = [];
        }
      }
    } catch (_) {
      state.rooms = [];
    }
    renderGrid();
  }

  function openDungeonEntry(reason) {
    close();
    if (typeof window.openDungeonModal === 'function') {
      window.openDungeonModal(reason);
    } else if (window.DungeonUI && typeof window.DungeonUI.open === 'function') {
      window.DungeonUI.open();
    } else {
      const legacy = document.getElementById('modal-dungeon');
      if (legacy) legacy.style.display = 'flex';
    }
  }

  async function joinRoom(roomId) {
    try {
      await fetch('api/dungeon_lobby.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'join', room_id: roomId }),
      });
    } catch (_) {}
    openDungeonEntry('join_' + roomId);
  }

  async function quickJoin() {
    try {
      await fetch('api/dungeon_lobby.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'quick_join' }),
      });
    } catch (_) {}
    openDungeonEntry('quick_join');
  }

  function open() {
    const modal = ensureModal();
    const ch = getLocalChar();
    const pwr = Number(ch.power || ch.combat_power || ((Number(ch.level) || 1) * 4500));
    document.getElementById('dl-player-info').textContent =
      `ผู้เล่น: ${ch.name || 'Player'} (Lv.${Number(ch.level) || 1}) | พลังรบ FC: ${pwr.toLocaleString()}`;
    modal.style.display = 'flex';
    fetchRooms();
  }

  function close() {
    const modal = document.getElementById('dungeon-lobby-modal');
    if (modal) modal.style.display = 'none';
  }

  window.DungeonLobbyUI = { open, close, refresh: fetchRooms };
})();
