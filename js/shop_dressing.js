/**
 * Pixel Legends Online - Shop Dressing Room & 2x2 Zero-Scroll Pagination
 */
(function () {
  'use strict';

  const PER_PAGE = 4;
  let shopPage = 1;
  let tryOverrides = {};
  let hideHat = false;
  let hideWings = false;

  function getChar() {
    if (window.LobbyState && window.LobbyState.character) return window.LobbyState.character;
    if (window.GameState && window.GameState.character) return window.GameState.character;
    if (window.currentCharacter) return window.currentCharacter;
    return { gender: 'male', skin_color: '#f5cba7', hair_color: '#2c1b18', hair_style: 1 };
  }

  function drawDressingCharacter() {
    const canvas = document.getElementById('shop-dressing-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!window.WeaponConfig || typeof window.WeaponConfig.drawCharacter !== 'function') return;

    const base = Object.assign({}, getChar(), tryOverrides, {
      facing: 1,
      timeSec: performance.now() / 1000,
    });
    if (hideHat) base.fashion_head = null;
    if (hideWings) base.fashion_wing = null;
    const opts = Object.assign({
      gender: base.gender || 'male',
      skin_color: base.skin_color || '#f5cba7',
      hair_color: base.hair_color || '#2c1b18',
      hair_style: base.hair_style || 1,
      fashion_body: base.fashion_body || null,
      fashion_head: base.fashion_head || null,
      fashion_weapon: base.fashion_weapon || null,
      facing: 1,
      timeSec: performance.now() / 1000,
    }, base);
    window.WeaponConfig.drawCharacter(ctx, canvas.width / 2, canvas.height * 0.64, 3.0, opts, Math.floor(performance.now() / 16));
  }

  function applyPagination() {
    const grid = document.getElementById('shop-items-grid');
    if (!grid) return;
    const cards = Array.from(grid.children);
    const totalPages = Math.max(1, Math.ceil(cards.length / PER_PAGE));
    if (shopPage > totalPages) shopPage = totalPages;
    const start = (shopPage - 1) * PER_PAGE;
    const end = start + PER_PAGE;
    cards.forEach((c, idx) => {
      c.style.display = (idx >= start && idx < end) ? '' : 'none';
    });
    const lbl = document.getElementById('shop-page-label');
    if (lbl) lbl.textContent = `${shopPage} / ${totalPages}`;
  }

  function bindShopHooks() {
    const grid = document.getElementById('shop-items-grid');
    if (grid && !grid._shopObs) {
      grid._shopObs = new MutationObserver(() => {
        shopPage = 1;
        applyPagination();
      });
      grid._shopObs.observe(grid, { childList: true });
    }

    const prev = document.getElementById('shop-page-prev');
    const next = document.getElementById('shop-page-next');
    if (prev && !prev._bound) {
      prev._bound = true;
      prev.addEventListener('click', () => {
        if (shopPage > 1) { shopPage -= 1; applyPagination(); }
      });
    }
    if (next && !next._bound) {
      next._bound = true;
      next.addEventListener('click', () => {
        const g = document.getElementById('shop-items-grid');
        const total = g ? Math.max(1, Math.ceil(g.children.length / PER_PAGE)) : 1;
        if (shopPage < total) { shopPage += 1; applyPagination(); }
      });
    }

    const resetBtn = document.getElementById('shop-dress-reset');
    const randBtn = document.getElementById('shop-dress-random');
    const hatChk = document.getElementById('shop-hide-hat');
    const wingChk = document.getElementById('shop-hide-wings');
    if (resetBtn && !resetBtn._bound) {
      resetBtn._bound = true;
      resetBtn.addEventListener('click', () => {
        tryOverrides = {};
        hideHat = false;
        hideWings = false;
        if (hatChk) hatChk.checked = false;
        if (wingChk) wingChk.checked = false;
        drawDressingCharacter();
      });
    }
    if (randBtn && !randBtn._bound) {
      randBtn._bound = true;
      randBtn.addEventListener('click', () => {
        const bodies = ['cloth_novice', 'cloth_knight', 'cloth_mage', 'cloth_summer'];
        const heads = ['head_hero', 'hat_straw', 'hat_crown', 'hat_wizard'];
        tryOverrides.fashion_body = bodies[Math.floor(Math.random() * bodies.length)];
        tryOverrides.fashion_head = heads[Math.floor(Math.random() * heads.length)];
        drawDressingCharacter();
      });
    }
    if (hatChk && !hatChk._bound) {
      hatChk._bound = true;
      hatChk.addEventListener('change', () => { hideHat = !!hatChk.checked; drawDressingCharacter(); });
    }
    if (wingChk && !wingChk._bound) {
      wingChk._bound = true;
      wingChk.addEventListener('change', () => { hideWings = !!wingChk.checked; drawDressingCharacter(); });
    }
  }

  setInterval(() => {
    const modal = document.getElementById('modal-shop');
    if (modal && (modal.classList.contains('active') || modal.style.display === 'flex')) {
      bindShopHooks();
      drawDressingCharacter();
    }
  }, 250);

  window.ShopDressingUI = { refresh: drawDressingCharacter, paginate: applyPagination };
})();
