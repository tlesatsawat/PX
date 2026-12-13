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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(installHooks, 120));
  } else {
    setTimeout(installHooks, 120);
  }
  window.addEventListener('load', installHooks);
})();
