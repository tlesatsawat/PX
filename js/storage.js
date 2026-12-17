(function (global) {
  'use strict';

  const STORAGE_KEY = 'pixel_legends_pwa_v1';

  function createDefaultState() {
    return {
      team: ['tank', 'assassin', 'mage'],
      gold: 300,
      honorTokens: 50,
      stage: 1,
      maxStage: 1,
      ownedItems: ['wpn_iron_sword', 'arm_leather'],
      equipped: {
        tank: { weapon: null, armor: 'arm_leather', accessory: null },
        swordsman: { weapon: 'wpn_iron_sword', armor: null, accessory: null },
        mage: { weapon: null, armor: null, accessory: null },
        support: { weapon: null, armor: null, accessory: null },
        assassin: { weapon: null, armor: null, accessory: null }
      },
      muted: false
    };
  }

  function cloneState(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  let cachedState = null;

  function normalizeState(raw) {
    const def = createDefaultState();
    const s = Object.assign(def, raw || {});
    if (!Array.isArray(s.team) || s.team.length !== 3) {
      s.team = def.team.slice();
    }
    if (!Array.isArray(s.ownedItems)) {
      s.ownedItems = def.ownedItems.slice();
    }
    if (!s.equipped || typeof s.equipped !== 'object') {
      s.equipped = cloneState(def.equipped);
    }
    for (const cls of ['tank', 'swordsman', 'mage', 'support', 'assassin']) {
      if (!s.equipped[cls]) {
        s.equipped[cls] = { weapon: null, armor: null, accessory: null };
      }
    }
    s.gold = Math.max(0, Number(s.gold) || 0);
    s.honorTokens = Math.max(0, Number(s.honorTokens) || 0);
    s.maxStage = Math.max(1, Math.min(5, Number(s.maxStage) || 1));
    s.stage = Math.max(1, Math.min(s.maxStage, Number(s.stage) || 1));
    s.muted = Boolean(s.muted);
    return s;
  }

  function load() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      cachedState = normalizeState(raw ? JSON.parse(raw) : null);
    } catch (_) {
      cachedState = createDefaultState();
    }
    return cachedState;
  }

  function save(state) {
    cachedState = normalizeState(state);
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedState));
    } catch (_) {
      // Ignore storage quota errors in private browsing
    }
    return cachedState;
  }

  function get() {
    if (!cachedState) return load();
    return cachedState;
  }

  function update(mutator) {
    const current = cloneState(get());
    const next = mutator(current) || current;
    return save(next);
  }

  function reset() {
    const fresh = createDefaultState();
    return save(fresh);
  }

  global.GameStorage = {
    load,
    save,
    get,
    update,
    reset
  };
})(window);
