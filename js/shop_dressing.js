/**
 * Pixel Legends Online - Shop Dressing Room Fallback Helper
 * Ensures character preview renders via WeaponConfig.drawPaperDoll even before lobby loop paints.
 */
(function () {
  'use strict';

  function drawFallback() {
    const modal = document.getElementById('modal-shop');
    if (!modal || (!modal.classList.contains('active') && modal.style.display !== 'flex')) return;
    const canvas = document.getElementById('shop-dressing-canvas');
    if (!canvas) return;
    if (typeof window.renderShopPreview === 'function') {
      window.renderShopPreview();
      return;
    }
    if (!window.WeaponConfig || typeof window.WeaponConfig.drawPaperDoll !== 'function') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const ch = (window.LobbyState && window.LobbyState.character) || window.currentCharacter || {};
    window.WeaponConfig.drawPaperDoll(ctx, canvas.width * 0.5, canvas.height * 0.58, 3.6, {
      gender: ch.gender || 'male',
      skin_color: ch.skin_color || '#f1c27d',
      hair_color: ch.hair_color || '#3b2f2f',
      hair_style: Number(ch.hair_style || 1),
      fashion_body: ch.fashion_body,
      fashion_head: ch.fashion_head,
      fashion_weapon: ch.fashion_weapon,
      equipped: (window.LobbyState && window.LobbyState.equipped) || {},
      facing: 1,
      timeSec: performance.now() / 1000,
    }, 0);
  }

  window.ShopDressingUI = { refresh: drawFallback };
})();
