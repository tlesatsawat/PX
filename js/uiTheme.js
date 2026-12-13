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


/* ==================== GLOBAL 128-BIT CUSTOM MODAL ENGINE ==================== */
(function (global) {
  'use strict';

  const V = 'global_modal_v2';
  const IS_ADMIN = typeof location !== 'undefined' && /\/admin(\/|$)/.test(location.pathname || '');
  const ASSET_BASE = IS_ADMIN ? '../assets/ui/' : 'assets/ui/';

  function ensureStyles() {
    if (document.getElementById('gm128-modal-styles')) return;
    const style = document.createElement('style');
    style.id = 'gm128-modal-styles';
    style.textContent = `
      .gm128-backdrop {
        position: fixed !important;
        inset: 0 !important;
        z-index: 99999 !important;
        background: rgba(8, 5, 18, 0.78) !important;
        backdrop-filter: blur(2px);
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        padding: 14px !important;
        box-sizing: border-box !important;
      }
      .gm128-box {
        width: min(92vw, 430px) !important;
        max-height: 88vh !important;
        display: flex !important;
        flex-direction: column !important;
        gap: 12px !important;
        padding: 12px 16px 14px !important;
        box-sizing: border-box !important;
        border-style: solid !important;
        border-width: 14px !important;
        border-color: transparent !important;
        border-image-source: url('${ASSET_BASE}128bit/modal_frame_128.png?v=${V}') !important;
        border-image-slice: 32 fill !important;
        border-image-width: 14px !important;
        border-image-repeat: stretch !important;
        background: transparent !important;
        box-shadow: 0 22px 60px rgba(0, 0, 0, 0.9) !important;
        color: #f8fafc !important;
        font-family: 'Chakra Petch', 'Kanit', system-ui, sans-serif !important;
        image-rendering: pixelated;
      }
      .gm128-head {
        display: flex;
        align-items: center;
        gap: 8px;
        border-bottom: 1px solid rgba(234, 179, 8, 0.4);
        padding-bottom: 8px;
      }
      .gm128-head img {
        width: 24px;
        height: 24px;
        flex-shrink: 0;
        image-rendering: pixelated;
      }
      .gm128-title {
        font-size: 15px;
        font-weight: 900;
        color: #fef08a;
        text-shadow: 0 2px 3px #000;
        flex: 1;
        min-width: 0;
      }
      .gm128-msg {
        font-size: 13.5px;
        line-height: 1.5;
        color: #f1f5f9;
        word-break: break-word;
        white-space: pre-wrap;
        max-height: 44vh;
        overflow-y: auto;
      }
      .gm128-input-wrap {
        border-style: solid;
        border-width: 6px;
        border-color: transparent;
        border-image-source: url('${ASSET_BASE}128bit/input_slot_128.png?v=${V}');
        border-image-slice: 12 fill;
        border-image-width: 6px;
        border-image-repeat: stretch;
        padding: 2px 6px;
      }
      .gm128-input {
        width: 100%;
        height: 30px;
        background: transparent;
        border: none;
        outline: none;
        color: #fef08a;
        font-size: 14px;
        font-weight: 700;
        font-family: inherit;
      }
      .gm128-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 10px;
        margin-top: 2px;
      }
      .gm128-btn {
        min-width: 96px;
        height: 36px;
        padding: 0 14px;
        border-style: solid;
        border-width: 6px;
        border-color: transparent;
        border-image-slice: 12 fill;
        border-image-width: 6px;
        border-image-repeat: stretch;
        background: transparent;
        font-family: inherit;
        font-size: 13px;
        font-weight: 900;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
      }
      .gm128-btn:hover { filter: brightness(1.12); }
      .gm128-btn-gold {
        border-image-source: url('${ASSET_BASE}128bit/btn_gold_128.png?v=${V}');
        color: #1e102a;
      }
      .gm128-btn-crimson {
        border-image-source: url('${ASSET_BASE}128bit/btn_crimson_128.png?v=${V}');
        color: #fef08a;
        text-shadow: 0 1px 2px #000;
      }
      .gm128-btn-emerald {
        border-image-source: url('${ASSET_BASE}128bit/btn_emerald_128.png?v=${V}');
        color: #ffffff;
        text-shadow: 0 1px 2px #000;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function iconForType(type) {
    const t = String(type || 'info').toLowerCase();
    if (t === 'success' || t === 'ok') return `${ASSET_BASE}icons/ic_check.png`;
    if (t === 'error' || t === 'danger' || t === 'warn') return `${ASSET_BASE}icons/ic_cancel.png`;
    return `${ASSET_BASE}icons/ic_bell.png`;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function openDialog({ title, message, type, mode, confirmLabel, cancelLabel, defaultValue, inputType }) {
    ensureStyles();
    return new Promise((resolve) => {
      let settled = false;
      const backdrop = document.createElement('div');
      backdrop.className = 'gm128-backdrop';
      backdrop.style.zIndex = '99999';

      const iconUrl = iconForType(type);
      const isPrompt = mode === 'prompt';
      const isConfirm = mode === 'confirm';

      backdrop.innerHTML = `
        <div class="gm128-box" role="dialog" aria-modal="true">
          <div class="gm128-head">
            <img src="${iconUrl}" alt="" />
            <div class="gm128-title">${esc(title)}</div>
          </div>
          <div class="gm128-msg">${esc(message)}</div>
          ${isPrompt ? `<div class="gm128-input-wrap"><input class="gm128-input" type="${esc(inputType || 'text')}" value="${esc(defaultValue || '')}" /></div>` : ''}
          <div class="gm128-actions">
            ${(isConfirm || isPrompt) ? `<button type="button" class="gm128-btn gm128-btn-crimson" data-act="cancel">${esc(cancelLabel || 'ยกเลิก')}</button>` : ''}
            <button type="button" class="gm128-btn ${(isConfirm || isPrompt) ? 'gm128-btn-emerald' : 'gm128-btn-gold'}" data-act="ok">${esc(confirmLabel || 'ตกลง')}</button>
          </div>
        </div>
      `;

      const inp = backdrop.querySelector('.gm128-input');
      const okBtn = backdrop.querySelector('[data-act="ok"]');
      const cancelBtn = backdrop.querySelector('[data-act="cancel"]');

      function finish(val) {
        if (settled) return;
        settled = true;
        window.removeEventListener('keydown', onKey, true);
        if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        resolve(val);
      }

      function onKey(e) {
        if (e.key === 'Escape') {
          e.preventDefault();
          finish(isPrompt ? null : (isConfirm ? false : undefined));
        } else if (e.key === 'Enter') {
          e.preventDefault();
          finish(isPrompt ? (inp ? inp.value : '') : (isConfirm ? true : undefined));
        }
      }

      if (okBtn) okBtn.addEventListener('click', () => finish(isPrompt ? (inp ? inp.value : '') : (isConfirm ? true : undefined)));
      if (cancelBtn) cancelBtn.addEventListener('click', () => finish(isPrompt ? null : false));
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) finish(isPrompt ? null : (isConfirm ? false : undefined));
      });
      window.addEventListener('keydown', onKey, true);

      document.body.appendChild(backdrop);
      if (inp) {
        inp.focus();
        inp.select();
      } else if (okBtn) {
        okBtn.focus();
      }
    });
  }

  global.showGameAlert = function (titleOrMsg, message, type = 'info') {
    const hasTwo = message !== undefined;
    return openDialog({
      title: hasTwo ? titleOrMsg : 'แจ้งเตือนระบบ',
      message: hasTwo ? message : titleOrMsg,
      type,
      mode: 'alert',
      confirmLabel: 'ตกลง',
    });
  };

  global.showGameConfirm = function (titleOrMsg, message, confirmLabel = 'ตกลง', cancelLabel = 'ยกเลิก') {
    const hasTwo = message !== undefined;
    return openDialog({
      title: hasTwo ? titleOrMsg : 'ยืนยันการดำเนินการ',
      message: hasTwo ? message : titleOrMsg,
      type: 'info',
      mode: 'confirm',
      confirmLabel,
      cancelLabel,
    });
  };

  global.showGamePrompt = function (titleOrMsg, message, defaultValue = '', inputType = 'text') {
    const hasTwo = message !== undefined && typeof message === 'string' && arguments.length >= 2;
    return openDialog({
      title: hasTwo ? titleOrMsg : 'กรอกข้อมูล',
      message: hasTwo ? message : titleOrMsg,
      type: 'info',
      mode: 'prompt',
      confirmLabel: 'ตกลง',
      cancelLabel: 'ยกเลิก',
      defaultValue: hasTwo ? defaultValue : '',
      inputType,
    });
  };

  /* ==================== PROGRESSIVE 7-TIER LEVEL FRAME ENGINE ==================== */
  const LV_FRAME_VER = 'lv_frame_v1';
  const LV_FRAME_DIR = IS_ADMIN ? '../assets/ui/level_frames/' : 'assets/ui/level_frames/';
  const LV_TIER_NAMES = {
    1: 'Bronze Novice (Lv.1-9)',
    2: 'Silver Knight (Lv.10-19)',
    3: 'Royal Gold (Lv.20-29)',
    4: 'Platinum Ruby (Lv.30-44)',
    5: 'Imperial Emerald (Lv.45-59)',
    6: 'Mythic Amethyst (Lv.60-79)',
    7: 'Eternal Dragon Sovereign (Lv.80+)',
  };
  const lvFrameImgCache = {};

  global.getLevelFrameTier = function (level) {
    const lv = Math.max(1, parseInt(level, 10) || 1);
    if (lv >= 80) return 7;
    if (lv >= 60) return 6;
    if (lv >= 45) return 5;
    if (lv >= 30) return 4;
    if (lv >= 20) return 3;
    if (lv >= 10) return 2;
    return 1;
  };

  global.getLevelFrameInfo = function (level) {
    const lv = Math.max(1, parseInt(level, 10) || 1);
    const tier = global.getLevelFrameTier(lv);
    return {
      level: lv,
      tier,
      name: LV_TIER_NAMES[tier] || LV_TIER_NAMES[1],
      src: `${LV_FRAME_DIR}lv_frame_tier_${tier}.png?v=${LV_FRAME_VER}`,
    };
  };

  global.getLevelFrameImage = function (levelOrTier, isTier = false) {
    const tier = isTier ? Math.max(1, Math.min(7, parseInt(levelOrTier, 10) || 1)) : global.getLevelFrameTier(levelOrTier);
    if (!lvFrameImgCache[tier] && typeof Image !== 'undefined') {
      const img = new Image();
      img.src = `${LV_FRAME_DIR}lv_frame_tier_${tier}.png?v=${LV_FRAME_VER}`;
      lvFrameImgCache[tier] = img;
    }
    return lvFrameImgCache[tier] || null;
  };

  global.renderLevelBadge = function (level, size = 'md') {
    const info = global.getLevelFrameInfo(level);
    const sz = ['xs', 'sm', 'md', 'lg'].includes(String(size)) ? String(size) : 'md';
    const digits = String(info.level).length;
    const digitCls = digits >= 3 ? ' is-3digit' : (digits === 1 ? ' is-1digit' : '');
    return `<div class="hibit-lv-badge hibit-lv-${sz} lv-tier-${info.tier}${digitCls}" data-level="${info.level}" data-tier="${info.tier}" title="Level ${info.level} • ${info.name}"><img src="${info.src}" alt="LV ${info.level}"><span class="hibit-lv-num">${info.level}</span></div>`;
  };

  /* ==================== GLOBAL HI-BIT PAGINATION COMPONENT ==================== */
  global.renderPaginationBar = function (currentPage, totalPages, onPageChangeFnName) {
    const total = Math.max(1, parseInt(totalPages, 10) || 1);
    const cur = Math.min(total, Math.max(1, parseInt(currentPage, 10) || 1));
    const fn = String(onPageChangeFnName || '').replace(/[^a-zA-Z0-9_$.]/g, '');
    const prevDisabled = cur <= 1 ? 'disabled' : '';
    const nextDisabled = cur >= total ? 'disabled' : '';

    let dotStart = 1;
    let dotEnd = total;
    if (total > 7) {
      dotStart = Math.max(1, cur - 3);
      dotEnd = Math.min(total, dotStart + 6);
      if (dotEnd - dotStart < 6) dotStart = Math.max(1, dotEnd - 6);
    }

    let dotsHtml = '';
    for (let i = dotStart; i <= dotEnd; i++) {
      dotsHtml += `<button type="button" class="hibit-page-dot ${i === cur ? 'active' : ''}" onclick="${fn}(${i})" aria-label="หน้า ${i}" title="หน้า ${i}"></button>`;
    }

    return `
      <div class="hibit-pagination-bar">
        <button type="button" class="hibit-page-btn" ${prevDisabled} onclick="${fn}(${Math.max(1, cur - 1)})" aria-label="หน้าก่อนหน้า">&#9664;</button>
        <span class="hibit-page-text">หน้า ${cur} / ${total}</span>
        <div class="hibit-page-dots">${dotsHtml}</div>
        <button type="button" class="hibit-page-btn" ${nextDisabled} onclick="${fn}(${Math.min(total, cur + 1)})" aria-label="หน้าถัดไป">&#9654;</button>
      </div>
    `;
  };
})(typeof window !== 'undefined' ? window : globalThis);
