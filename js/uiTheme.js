/**
 * Pixel Legends Online - Hi-Bit UI Theme Asset Hot-Swap Loader
 * Fetches api/ui_assets.php once on load to activate assets/ui/*.png?v=ui_hibit
 * without emitting 404 requests for ungenerated assets.
 */
(function (global) {
  'use strict';

  const UI_VER = 'ui_hibit';

  const CSS_HOOKS = {
    'ui_modal_frame.png':     { cls: 'has-ui-modal-frame',     varName: '--ui-modal-frame-img' },
    'ui_header_banner.png':   { cls: 'has-ui-header-banner',   varName: '--ui-header-banner-img' },
    'ui_hof_stage.png':       { cls: 'has-ui-hof-stage',       varName: '--ui-hof-stage-img' },
    'ui_anvil_pedestal.png':  { cls: 'has-ui-anvil-pedestal',  varName: '--ui-anvil-pedestal-img' },
    'btn_gold_primary.png':   { cls: 'has-ui-btn-gold',        varName: '--ui-btn-gold-img' },
    'btn_gold_hover.png':     { cls: 'has-ui-btn-gold-hover',  varName: '--ui-btn-gold-hover-img' },
    'btn_crimson_action.png': { cls: 'has-ui-btn-crimson',     varName: '--ui-btn-crimson-img' },
    'btn_close_x.png':        { cls: 'has-ui-btn-close',       varName: '--ui-btn-close-img' },
    'ui_tab_active.png':      { cls: 'has-ui-tab-active',      varName: '--ui-tab-active-img' },
    'ui_tab_inactive.png':    { cls: 'has-ui-tab-inactive',    varName: '--ui-tab-inactive-img' },
    'ui_gauge_bar.png':       { cls: 'has-ui-gauge',           varName: '--ui-gauge-bar-img' },
    'slot_common.png':        { cls: 'has-ui-slot-common',     varName: '--ui-slot-common-img' },
    'slot_rare.png':          { cls: 'has-ui-slot-rare',       varName: '--ui-slot-rare-img' },
    'slot_epic.png':          { cls: 'has-ui-slot-epic',       varName: '--ui-slot-epic-img' },
    'slot_legendary.png':     { cls: 'has-ui-slot-legendary',  varName: '--ui-slot-legendary-img' },
  };

  let availableSet = new Set();

  function applyDomSwaps() {
    if (!availableSet.size) return;
    document.querySelectorAll('[data-ui-icon]').forEach((img) => {
      const name = img.getAttribute('data-ui-icon');
      if (name && availableSet.has(name)) {
        const targetSrc = `assets/ui/${name}?v=${UI_VER}`;
        if (img.getAttribute('src') !== targetSrc) {
          img.setAttribute('src', targetSrc);
        }
        img.style.imageRendering = 'pixelated';
      }
    });
  }

  function applyCssHooks() {
    const root = document.documentElement;
    const body = document.body;
    if (!root || !body) return;

    Object.keys(CSS_HOOKS).forEach((file) => {
      if (availableSet.has(file)) {
        const h = CSS_HOOKS[file];
        root.style.setProperty(h.varName, `url('assets/ui/${file}?v=${UI_VER}')`);
        body.classList.add(h.cls);
      }
    });
  }

  async function refresh() {
    try {
      const res = await fetch(`api/ui_assets.php?v=${UI_VER}`, { cache: 'no-store' });
      const data = await res.json();
      const list = Array.isArray(data.available) ? data.available : [];
      availableSet = new Set(list);
      applyCssHooks();
      applyDomSwaps();
      return list;
    } catch (_) {
      return [];
    }
  }

  function getIconSrc(uiFilename, fallbackSrc) {
    if (availableSet.has(uiFilename)) {
      return `assets/ui/${uiFilename}?v=${UI_VER}`;
    }
    return fallbackSrc;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', refresh);
  } else {
    refresh();
  }

  global.UiThemeSystem = {
    refresh,
    applyDomSwaps,
    getIconSrc,
    hasAsset: (name) => availableSet.has(name),
  };
})(typeof window !== 'undefined' ? window : globalThis);
