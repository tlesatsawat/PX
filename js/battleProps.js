/**
 * Pixel Legends Online - DDTank Classic Battle Props (16 items)
 * Adds an in-battle prop bar. Each prop spends Mana and modifies this turn.
 */
(function (global) {
  'use strict';

  const PROPS = [
    { code: 'prop_plus_1', name: '+1 นัด', mana: 35, effect: 'burst2', color: '#38bdf8' },
    { code: 'prop_plus_2', name: '+2 นัด', mana: 55, effect: 'burst3', color: '#0ea5e9' },
    { code: 'prop_three_way', name: '3 ทิศทาง', mana: 45, effect: 'split3', color: '#22d3ee' },
    { code: 'prop_dmg_50', name: 'ดาเมจ +50%', mana: 40, effect: 'dmg50', color: '#f97316' },
    { code: 'prop_dmg_30', name: 'ดาเมจ +30%', mana: 25, effect: 'dmg30', color: '#fb923c' },
    { code: 'prop_dmg_20', name: 'ดาเมจ +20%', mana: 15, effect: 'dmg20', color: '#fbbf24' },
    { code: 'prop_guided_missile', name: 'จรวดนำวิถี', mana: 50, effect: 'guided', color: '#a855f7' },
    { code: 'prop_paper_plane', name: 'เครื่องบินวาร์ป', mana: 40, effect: 'teleport', color: '#e2e8f0' },
    { code: 'prop_stealth_single', name: 'ล่องหน', mana: 30, effect: 'stealth1', color: '#64748b' },
    { code: 'prop_stealth_team', name: 'หมอกล่องหนทีม', mana: 50, effect: 'stealth_team', color: '#94a3b8' },
    { code: 'prop_freeze_ice', name: 'แช่แข็ง', mana: 45, effect: 'freeze', color: '#67e8f9' },
    { code: 'prop_heal_single', name: 'ยาฟื้น +600', mana: 30, effect: 'heal600', color: '#4ade80' },
    { code: 'prop_heal_team', name: 'ฟื้นหมู่ +400', mana: 45, effect: 'heal_team', color: '#34d399' },
    { code: 'prop_wind_control', name: 'คุมลม', mana: 25, effect: 'wind', color: '#facc15' },
    { code: 'prop_dig_deep', name: 'เจาะปฐพี', mana: 35, effect: 'dig', color: '#a16207' },
    { code: 'prop_shield_wall', name: 'โล่พลัง', mana: 30, effect: 'shield', color: '#60a5fa' },
  ];

  const PROP_MAP = {};
  PROPS.forEach((p) => { PROP_MAP[p.code] = p; });

  const state = { owned: {}, usedThisTurn: {} };

  function ownedList() {
    const bag = (global.LobbyState && Array.isArray(global.LobbyState.bag)) ? global.LobbyState.bag : [];
    const map = {};
    bag.forEach((it) => {
      const code = String(it.code || '');
      if (!PROP_MAP[code]) return;
      map[code] = (map[code] || 0) + Math.max(1, Number(it.quantity || 1));
    });
    state.owned = map;
    return map;
  }

  function engine() {
    return global.BoomZGame || null;
  }

  function me() {
    const g = engine();
    return g && typeof g._me === 'function' ? g._me() : null;
  }

  function float(text, color) {
    const g = engine();
    const m = me();
    if (!g || !m) return;
    g.floatingTexts.push({
      x: m.x, y: m.y - 58, text, color: color || '#38bdf8', size: 18, life: 1.2, maxLife: 1.2,
    });
  }

  function heal(target, amount) {
    if (!target) return 0;
    const before = target.hp;
    target.hp = Math.min(target.max_hp, target.hp + amount);
    return target.hp - before;
  }

  function allies() {
    const g = engine();
    if (!g) return [];
    const list = g.players || g.playerStates || [];
    const mine = me();
    if (!mine || !Array.isArray(list)) return mine ? [mine] : [];
    return list.filter((p) => p && p.team === mine.team);
  }

  function canCast(code) {
    const prop = PROP_MAP[code];
    const m = me();
    if (!prop || !m || !m.skillRuntime) return { ok: false, reason: 'no_runtime' };
    if (state.usedThisTurn[code]) return { ok: false, reason: 'used_this_turn' };
    if ((state.owned[code] || 0) <= 0) return { ok: false, reason: 'not_owned' };
    const g = engine();
    if (g && (g.isCharging || g.isAnimating || g.isRequestPending)) return { ok: false, reason: 'busy' };
    if (g && typeof g._isMyTurn === 'function' && !g._isMyTurn()) return { ok: false, reason: 'not_my_turn' };
    const mana = Number(m.skillRuntime.currentMana || 0);
    if (mana < prop.mana) return { ok: false, reason: 'no_mana' };
    return { ok: true };
  }

  function cast(code) {
    const check = canCast(code);
    const g = engine();
    const m = me();
    if (!check.ok || !g || !m) {
      if (g && m) {
        const msg = check.reason === 'no_mana' ? 'Mana ไม่พอ!'
          : check.reason === 'not_owned' ? 'ไม่มีไอเทมนี้!'
          : check.reason === 'used_this_turn' ? 'ใช้ไปแล้วในเทิร์นนี้'
          : check.reason === 'not_my_turn' ? 'ยังไม่ถึงเทิร์นของคุณ'
          : 'ใช้ไม่ได้ตอนนี้';
        float(msg, '#f87171');
      }
      return false;
    }

    const prop = PROP_MAP[code];
    const rt = m.skillRuntime;
    const mods = rt.activeTurnModifiers || (rt.activeTurnModifiers = (global.SkillConfig
      ? global.SkillConfig.getDefaultModifiers()
      : { burstCount: 1, splitWays: 1, damageMultiplier: 1, radiusMultiplier: 1, projectileScale: 1, effectType: 'NORMAL', skillsUsed: [] }));

    rt.currentMana = Math.max(0, Number((rt.currentMana - prop.mana).toFixed(2)));
    state.usedThisTurn[code] = true;
    state.owned[code] = Math.max(0, (state.owned[code] || 0) - 1);

    switch (prop.effect) {
      case 'burst2':
        mods.burstCount = Math.max(Number(mods.burstCount || 1), 2);
        mods.burstDelayMs = 350;
        break;
      case 'burst3':
        mods.burstCount = Math.max(Number(mods.burstCount || 1), 3);
        mods.burstDelayMs = 300;
        break;
      case 'split3':
        mods.splitWays = Math.max(Number(mods.splitWays || 1), 3);
        break;
      case 'dmg50':
        mods.damageMultiplier = Number((Number(mods.damageMultiplier || 1) * 1.5).toFixed(4));
        break;
      case 'dmg30':
        mods.damageMultiplier = Number((Number(mods.damageMultiplier || 1) * 1.3).toFixed(4));
        break;
      case 'dmg20':
        mods.damageMultiplier = Number((Number(mods.damageMultiplier || 1) * 1.2).toFixed(4));
        break;
      case 'guided':
        mods.guided = true;
        break;
      case 'teleport':
        mods.effectType = 'TELEPORT';
        mods.damageMultiplier = 0;
        mods.radiusMultiplier = 0;
        break;
      case 'freeze':
        mods.effectType = 'FREEZE';
        break;
      case 'dig':
        mods.radiusMultiplier = Number((Number(mods.radiusMultiplier || 1) * 2).toFixed(4));
        break;
      case 'heal600': {
        const gained = heal(m, 600);
        if (global.SoundFX && global.SoundFX.playHeal) global.SoundFX.playHeal();
        float('+' + gained + ' HP', '#4ade80');
        break;
      }
      case 'heal_team': {
        allies().forEach((p) => heal(p, 400));
        float('TEAM +400 HP', '#34d399');
        break;
      }
      case 'stealth1':
        m.hidden_turns = 2;
        rt.hiddenTurns = 2;
        float('STEALTH 2 TURNS', '#94a3b8');
        break;
      case 'stealth_team':
        allies().forEach((p) => { p.hidden_turns = 2; if (p.skillRuntime) p.skillRuntime.hiddenTurns = 2; });
        float('TEAM STEALTH', '#94a3b8');
        break;
      case 'wind': {
        if (typeof g.wind === 'number') g.wind = -g.wind;
        else if (typeof g.windSpeed === 'number') g.windSpeed = -g.windSpeed;
        if (typeof g.windDirection === 'number') g.windDirection = -g.windDirection;
        float('WIND REVERSED', '#facc15');
        break;
      }
      case 'shield':
        m.shieldReduction = 0.4;
        m.shieldTurns = 2;
        float('SHIELD -40%', '#60a5fa');
        break;
      default:
        break;
    }

    consumeOnServer(code);
    render();
    if (typeof g._syncHtmlHud === 'function') g._syncHtmlHud();
    return true;
  }

  function consumeOnServer(code) {
    const bag = (global.LobbyState && Array.isArray(global.LobbyState.bag)) ? global.LobbyState.bag : [];
    const item = bag.find((it) => String(it.code || '') === code);
    if (!item || !item.id) return;
    const body = JSON.stringify({ inventory_id: item.id, quantity: 1 });
    try {
      fetch('api/inventory.php?action=use', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body,
      }).catch(() => {});
    } catch (e) { /* offline / sandbox */ }
    if (Number(item.quantity || 1) > 1) item.quantity = Number(item.quantity || 1) - 1;
  }

  function render() {
    const el = document.getElementById('battle-prop-bar');
    if (!el) return;
    const owned = ownedList();
    el.innerHTML = '';
    PROPS.forEach((prop) => {
      const qty = owned[prop.code] || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'prop-btn' + (qty <= 0 ? ' disabled' : '') + (state.usedThisTurn[prop.code] ? ' used' : '');
      btn.title = `${prop.name} • Mana ${prop.mana}` + (qty > 0 ? ` • มี ${qty}` : ' • ยังไม่มีไอเทม');
      btn.disabled = qty <= 0;
      btn.innerHTML = `
        <img src="assets/sprites/items/${prop.code}.png" alt="">
        <span class="prop-cost">${prop.mana}</span>
        <span class="prop-name">${prop.name}</span>
        ${qty > 0 ? `<span class="prop-qty">${qty}</span>` : ''}
      `;
      btn.onclick = () => cast(prop.code);
      el.appendChild(btn);
    });
  }

  function resetTurn() {
    state.usedThisTurn = {};
    render();
  }

  global.BattleProps = { PROPS, PROP_MAP, cast, canCast, render, resetTurn, ownedList };
})(typeof window !== 'undefined' ? window : globalThis);
