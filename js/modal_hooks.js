/**
 * Pixel Legends Online - Unified 128-Bit Modal Routing
 * Routes Town Map clicks directly to the Mobile-First Hi-Bit 9-Slice modals:
 * MarriageUI, OnsenUI, DungeonLobbyUI, and MatchmakingUI.
 */
(function () {
  'use strict';

  function installHooks() {
    if (window._hibitHooksInstalled) return;
    window._hibitHooksInstalled = true;

    const origOpenDungeon = window.openDungeonModal;
    window._openDungeonRoomModal = function (reason) {
      if (typeof origOpenDungeon === 'function') origOpenDungeon(reason);
    };

    window.openMarriageModal = function () {
      if (window.MarriageUI && typeof window.MarriageUI.open === 'function') {
        window.MarriageUI.open();
      }
    };

    window.openSpaModal = function () {
      if (window.AuctionHouseUI && typeof window.AuctionHouseUI.open === 'function') {
        window.AuctionHouseUI.open();
      }
    };
    window.openAuctionModal = window.openSpaModal;

    window.openDungeonModal = function (mode) {
      if (mode && (String(mode).startsWith('join_') || mode === 'create' || mode === 'quick_join')) {
        if (typeof window._openDungeonRoomModal === 'function') window._openDungeonRoomModal(mode);
        return;
      }
      if (window.DungeonLobbyUI && typeof window.DungeonLobbyUI.open === 'function') {
        window.DungeonLobbyUI.open();
      } else if (typeof window._openDungeonRoomModal === 'function') {
        window._openDungeonRoomModal();
      }
    };
  }

  async function applySavedTownHotspots() {
    try {
      const res = await fetch('admin/api/hotspots.php?action=get', { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !data.ok || !Array.isArray(data.hotspots)) return;
      if (data.bg) {
        const mapEl = document.querySelector('.lobby-city-map');
        if (mapEl) mapEl.style.backgroundImage = `url('${data.bg}?v=auction_v4')`;
      }
      data.hotspots.forEach((h) => {
        const el = document.querySelector(`.city-building.${h.key}`);
        if (!el) return;
        el.style.left = Number(h.left) + '%';
        el.style.top = Number(h.top) + '%';
        el.style.width = Number(h.width) + '%';
        el.style.height = Number(h.height) + '%';
        if (h.key === 'spa') {
          el.setAttribute('title', 'ลานประมูลสินค้า • AUCTION HOUSE');
          const lbl = el.querySelector('.building-label');
          if (lbl) lbl.innerHTML = '<img src="assets/ui/icons/ic_auction.png" class="ui-icon ui-icon-sm" alt=""> ลานประมูลสินค้า';
        }
      });
    } catch (_) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(installHooks, 120);
      applySavedTownHotspots();
    });
  } else {
    setTimeout(installHooks, 120);
    applySavedTownHotspots();
  }
  window.addEventListener('load', installHooks);
})();
