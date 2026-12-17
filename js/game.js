(function (global) {
  'use strict';

  const PLAYER_SLOTS_X = [0.34, 0.22, 0.10]; // Front, Mid, Back
  const ENEMY_SLOTS_X = [0.66, 0.78, 0.90];  // Front, Mid, Back
  const GROUND_Y_RATIO = 0.75;
  const GEAR_PER_PAGE = 4;

  const appState = {
    view: 'team',
    selectedDetailClass: 'tank',
    gearHeroClass: 'tank',
    gearPage: 1
  };

  let battle = null;
  let rafId = null;
  let lastTs = 0;

  function $(id) {
    return document.getElementById(id);
  }

  function clickSfx() {
    if (global.SoundManager) global.SoundManager.play('click');
  }

  function autoArrangeFormation(teamUnits) {
    const alive = teamUnits.filter((u) => u.hp > 0);
    const dead = teamUnits.filter((u) => u.hp <= 0);
    const { CLASSES } = global.HeroConfig;

    alive.sort((a, b) => {
      const ca = CLASSES[a.classId];
      const cb = CLASSES[b.classId];
      if (ca.rolePriority !== cb.rolePriority) {
        return ca.rolePriority - cb.rolePriority;
      }
      const tankScoreA = a.maxHp + a.def;
      const tankScoreB = b.maxHp + b.def;
      if (tankScoreB !== tankScoreA) return tankScoreB - tankScoreA;
      return a.slotSeed - b.slotSeed;
    });

    const slots = teamUnits[0] && teamUnits[0].side === 'player' ? PLAYER_SLOTS_X : ENEMY_SLOTS_X;
    const labels = ['Front', 'Mid', 'Back'];

    alive.forEach((unit, idx) => {
      unit.formationIndex = idx;
      unit.formationLabel = labels[idx] || 'Back';
      unit.targetXRatio = slots[Math.min(idx, slots.length - 1)];
    });

    dead.forEach((unit, idx) => {
      unit.formationIndex = alive.length + idx;
      unit.formationLabel = 'KO';
    });

    return alive;
  }

  function previewFormation(teamClasses, equippedMap) {
    const { CLASSES, getComputedStats } = global.HeroConfig;
    const mock = teamClasses.map((classId, idx) => {
      const stats = getComputedStats(classId, equippedMap);
      return {
        side: 'player',
        classId,
        maxHp: stats.hp,
        hp: stats.hp,
        def: stats.def,
        slotSeed: idx,
        cls: CLASSES[classId]
      };
    });
    autoArrangeFormation(mock);
    // Display Left-to-Right: Back (10%), Mid (22%), Front (34%)
    return [mock[2], mock[1], mock[0]].filter(Boolean).sort((a, b) => b.formationIndex - a.formationIndex);
  }

  function renderHeader() {
    const s = global.GameStorage.get();
    $('hdr-gold').textContent = s.gold;
    $('hdr-honor').textContent = s.honorTokens;
  }

  function switchView(viewName) {
    appState.view = viewName;
    ['team', 'gear', 'battle'].forEach((v) => {
      const el = $(`view-${v}`);
      if (el) el.classList.toggle('hidden', v !== viewName);
    });
    renderHeader();
    if (viewName === 'team') renderTeamView();
    if (viewName === 'gear') renderGearView();
  }

  /* ========================================================================
     VIEW 1: TEAM SELECT & AUTO-FORMATION
     ======================================================================== */
  function renderTeamView() {
    const s = global.GameStorage.get();
    const { CLASSES, CLASS_ORDER, STAGES, getComputedStats } = global.HeroConfig;
    const arranged = previewFormation(s.team, s.equipped);

    const previewEl = $('team-formation-preview');
    previewEl.innerHTML = '';
    const posTags = ['Back 10%', 'Mid 22%', 'Front 34%'];

    arranged.forEach((unit, idx) => {
      const slotDiv = document.createElement('div');
      slotDiv.className = 'formation-slot';

      const pos = document.createElement('div');
      pos.className = 'pos-tag';
      pos.textContent = posTags[idx] || unit.formationLabel;

      const ring = document.createElement('div');
      ring.className = 'fui-ring fui-ring-sm';
      ring.style.width = '50px';
      ring.style.height = '50px';
      ring.innerHTML = `<div class="fui-ring-bg"><img src="${global.SpriteAnimator.getPortraitSrc(unit.classId)}" alt=""></div><div class="fui-ring-overlay"></div>`;

      const name = document.createElement('div');
      name.className = 'hero-name';
      name.textContent = CLASSES[unit.classId].thName;

      const hp = document.createElement('div');
      hp.className = 'hero-hp';
      hp.textContent = `HP ${unit.maxHp}`;

      slotDiv.append(pos, ring, name, hp);
      slotDiv.addEventListener('click', () => {
        clickSfx();
        appState.selectedDetailClass = unit.classId;
        renderTeamView();
      });
      previewEl.appendChild(slotDiv);
    });

    const rosterEl = $('hero-roster-grid');
    rosterEl.innerHTML = '';
    CLASS_ORDER.forEach((classId, orderIdx) => {
      const cls = CLASSES[classId];
      const count = s.team.filter((id) => id === classId).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `fui-slot hero-pick-card${count > 0 ? ' is-picked' : ''}`;
      btn.innerHTML = `
        ${count > 0 ? `<span class="pick-badge">x${count}</span>` : ''}
        <img class="pick-sprite" src="${global.SpriteAnimator.getPortraitSrc(classId)}" alt="${cls.thName}">
        <span class="pick-title">${cls.thName}</span>
      `;
      btn.addEventListener('click', () => {
        clickSfx();
        appState.selectedDetailClass = classId;
        global.GameStorage.update((st) => {
          // Shift oldest pick out and append tapped hero so user can freely compose 3 heroes including duplicates
          st.team = [st.team[1], st.team[2], classId];
          return st;
        });
        renderTeamView();
      });
      if (orderIdx === 0 && !appState.selectedDetailClass) {
        appState.selectedDetailClass = classId;
      }
      rosterEl.appendChild(btn);
    });

    const detailCls = CLASSES[appState.selectedDetailClass] || CLASSES.tank;
    const stats = getComputedStats(detailCls.id, s.equipped);
    $('hero-detail-name').textContent = `${detailCls.thName} (${detailCls.roleLabel})`;
    $('hero-detail-stats').innerHTML = `
      <span class="stat-chip">HP ${stats.hp}</span>
      <span class="stat-chip">ATK ${stats.atk}</span>
      <span class="stat-chip">DEF ${stats.def}</span>
      <span class="stat-chip">SPD ${stats.spd}</span>
    `;

    const stg = STAGES.find((x) => x.id === s.stage) || STAGES[0];
    $('stage-name-label').textContent = stg.name;
    $('stage-reward-label').textContent = `รางวัล: ${stg.rewardGold} Gold • ${stg.rewardHonor} Honor`;
    $('btn-stage-prev').disabled = s.stage <= 1;
    $('btn-stage-next').disabled = s.stage >= s.maxStage;
  }

  /* ========================================================================
     VIEW 2: EQUIPMENT & PAGINATED SHOP
     ======================================================================== */
  function formatBonus(bonus) {
    const parts = [];
    if (bonus.hp) parts.push(`HP+${bonus.hp}`);
    if (bonus.atk) parts.push(`ATK+${bonus.atk}`);
    if (bonus.def) parts.push(`DEF+${bonus.def}`);
    if (bonus.spd) parts.push(`SPD+${bonus.spd}`);
    return parts.join(' ');
  }

  function renderGearView() {
    const s = global.GameStorage.get();
    const { CLASSES, CLASS_ORDER, EQUIPMENT, getEquipmentById } = global.HeroConfig;

    const tabsEl = $('gear-hero-tabs');
    tabsEl.innerHTML = '';
    CLASS_ORDER.forEach((clsId) => {
      const cls = CLASSES[clsId];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `fui-slot-sm gear-hero-tab${appState.gearHeroClass === clsId ? ' active' : ''}`;
      btn.innerHTML = `
        <img src="${global.SpriteAnimator.getPortraitSrc(clsId)}" alt="" style="width:28px;height:28px;image-rendering:pixelated;">
        <span>${cls.thName}</span>
      `;
      btn.addEventListener('click', () => {
        clickSfx();
        appState.gearHeroClass = clsId;
        renderGearView();
      });
      tabsEl.appendChild(btn);
    });

    const equippedForHero = s.equipped[appState.gearHeroClass] || {};
    const slotNames = { weapon: 'อาวุธ', armor: 'ชุดเกราะ', accessory: 'เครื่องประดับ' };
    const eqRow = $('gear-equipped-row');
    eqRow.innerHTML = '';
    ['weapon', 'armor', 'accessory'].forEach((slotKey) => {
      const itemId = equippedForHero[slotKey];
      const item = itemId ? getEquipmentById(itemId) : null;
      const box = document.createElement('button');
      box.type = 'button';
      box.className = 'fui-slot gear-slot-box';
      box.innerHTML = `
        <span class="gear-slot-type">${slotNames[slotKey]}</span>
        <span class="gear-slot-name">${item ? item.name : '- ว่าง -'}</span>
        <span class="gear-slot-bonus">${item ? formatBonus(item.bonus) : 'แตะช่องเพื่อถอด'}</span>
      `;
      box.addEventListener('click', () => {
        if (!item) return;
        clickSfx();
        global.GameStorage.update((st) => {
          st.equipped[appState.gearHeroClass][slotKey] = null;
          return st;
        });
        renderGearView();
      });
      eqRow.appendChild(box);
    });

    const totalPages = Math.max(1, Math.ceil(EQUIPMENT.length / GEAR_PER_PAGE));
    appState.gearPage = Math.max(1, Math.min(totalPages, appState.gearPage));
    const startIdx = (appState.gearPage - 1) * GEAR_PER_PAGE;
    const pageItems = EQUIPMENT.slice(startIdx, startIdx + GEAR_PER_PAGE);

    const listEl = $('gear-list-grid');
    listEl.innerHTML = '';
    pageItems.forEach((item) => {
      const owned = s.ownedItems.includes(item.id);
      const isEquippedHere = equippedForHero[item.slot] === item.id;

      const card = document.createElement('div');
      card.className = 'gear-item-card';

      const priceText = item.priceHonor > 0 ? `${item.priceGold}G + ${item.priceHonor}H` : `${item.priceGold}G`;
      const btnLabel = isEquippedHere ? 'สวมใส่อยู่' : owned ? 'สวมใส่' : `ซื้อ (${priceText})`;

      card.innerHTML = `
        <div>
          <div class="gear-item-head">
            <span class="gear-item-title">${item.name}</span>
            <span class="gear-item-slot">${slotNames[item.slot]}</span>
          </div>
          <div class="gear-item-stats">${formatBonus(item.bonus)}</div>
        </div>
      `;

      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'fui-btn-sm';
      actionBtn.style.width = '100%';
      actionBtn.textContent = btnLabel;
      actionBtn.disabled = isEquippedHere;

      actionBtn.addEventListener('click', () => {
        clickSfx();
        if (owned) {
          global.GameStorage.update((st) => {
            st.equipped[appState.gearHeroClass][item.slot] = item.id;
            return st;
          });
          renderGearView();
          return;
        }

        const curr = global.GameStorage.get();
        if (curr.gold < item.priceGold || curr.honorTokens < item.priceHonor) {
          global.UITheme.showGameAlert('ทรัพยากรไม่พอ', `ต้องการ ${priceText} เพื่อซื้อ ${item.name}`);
          return;
        }

        global.UITheme.showGameConfirm(
          'ยืนยันการซื้ออุปกรณ์',
          `ซื้อ "${item.name}" (${formatBonus(item.bonus)}) ราคา ${priceText}?`,
          () => {
            global.GameStorage.update((st) => {
              st.gold -= item.priceGold;
              st.honorTokens -= item.priceHonor;
              if (!st.ownedItems.includes(item.id)) st.ownedItems.push(item.id);
              st.equipped[appState.gearHeroClass][item.slot] = item.id;
              return st;
            });
            renderHeader();
            renderGearView();
          }
        );
      });

      card.appendChild(actionBtn);
      listEl.appendChild(card);
    });

    global.UITheme.renderPaginator($('gear-paginator'), appState.gearPage, totalPages, (nextPage) => {
      appState.gearPage = nextPage;
      renderGearView();
    });
  }

  /* ========================================================================
     VIEW 3: 3v3 FLAT 2D SIDE-VIEW TURN-ORDER BATTLE ENGINE
     ======================================================================== */
  function createUnit(uid, side, classId, slotSeed, scaleFactor, equippedMap) {
    const { CLASSES, getComputedStats } = global.HeroConfig;
    const cls = CLASSES[classId] || CLASSES.tank;
    const base = side === 'player' ? getComputedStats(classId, equippedMap) : Object.assign({}, cls.baseStats);

    const maxHp = Math.round(base.hp * scaleFactor);
    const atk = Math.round(base.atk * scaleFactor);
    const def = Math.round(base.def * scaleFactor);
    const spd = Math.round(base.spd * (side === 'enemy' ? Math.max(0.85, scaleFactor * 0.92) : 1));

    return {
      uid,
      side,
      classId,
      cls,
      slotSeed,
      maxHp,
      hp: maxHp,
      mp: 20,
      maxMp: 100,
      atk,
      def,
      spd,
      shield: 0,
      tauntTurns: 0,
      atkBuffTurns: 0,
      armorBreakTurns: 0,
      poisonTurns: 0,
      slowTurns: 0,
      formationIndex: 0,
      formationLabel: 'Front',
      targetXRatio: side === 'player' ? 0.34 : 0.66,
      xRatio: side === 'player' ? 0.34 : 0.66,
      hitFlash: 0,
      sprite: new global.SpriteAnimator.SpriteInstance(classId)
    };
  }

  function startBattle() {
    const s = global.GameStorage.get();
    const { STAGES } = global.HeroConfig;
    const stg = STAGES.find((x) => x.id === s.stage) || STAGES[0];

    const playerUnits = s.team.map((clsId, i) => createUnit(`p${i}`, 'player', clsId, i, 1.0, s.equipped));
    const enemyUnits = stg.enemies.map((clsId, i) => createUnit(`e${i}`, 'enemy', clsId, i, stg.scale, null));

    autoArrangeFormation(playerUnits);
    autoArrangeFormation(enemyUnits);
    playerUnits.forEach((u) => { u.xRatio = u.targetXRatio; });
    enemyUnits.forEach((u) => { u.xRatio = u.targetXRatio; });

    const allUnits = [...playerUnits, ...enemyUnits];
    const turnQueue = allUnits
      .slice()
      .sort((a, b) => b.spd - a.spd || (a.side === 'player' ? -1 : 1))
      .map((u) => u.uid);

    battle = {
      stage: stg,
      units: allUnits,
      turnQueue,
      activeUid: null,
      lockedTargetUid: null,
      busy: false,
      ended: false,
      time: 0,
      shakeTimer: 0,
      effects: [],
      floatingTexts: [],
      projectiles: [],
      bannerText: `${stg.name} — เริ่มการต่อสู้!`
    };

    switchView('battle');
    resizeCanvas();
    startLoop();
    beginNextTurn();
  }

  function getUnit(uid) {
    return battle ? battle.units.find((u) => u.uid === uid) || null : null;
  }

  function getAliveUnits(side) {
    return battle.units.filter((u) => u.side === side && u.hp > 0);
  }

  function getActiveEnemyTaunt() {
    return battle.units.find((u) => u.side === 'enemy' && u.hp > 0 && u.tauntTurns > 0) || null;
  }

  function ensureLockedTarget() {
    const taunter = getActiveEnemyTaunt();
    if (taunter) {
      battle.lockedTargetUid = taunter.uid;
      return taunter;
    }
    const curr = getUnit(battle.lockedTargetUid);
    if (curr && curr.side === 'enemy' && curr.hp > 0) return curr;

    const aliveEnemies = getAliveUnits('enemy').sort((a, b) => a.formationIndex - b.formationIndex);
    battle.lockedTargetUid = aliveEnemies[0] ? aliveEnemies[0].uid : null;
    return aliveEnemies[0] || null;
  }

  function addFloatingText(xRatio, yOffsetPx, text, color) {
    if (!battle) return;
    battle.floatingTexts.push({
      xRatio,
      yOffset: yOffsetPx,
      text,
      color: color || '#ffffff',
      age: 0,
      life: 1.05
    });
  }

  function spawnEffect(kind, xRatio, color) {
    if (!battle) return;
    battle.effects.push({
      kind,
      xRatio,
      color: color || '#ffe27a',
      age: 0,
      life: kind === 'beam' ? 0.52 : 0.42
    });
  }

  function checkBattleEnd() {
    if (!battle || battle.ended) return true;
    const pAlive = getAliveUnits('player');
    const eAlive = getAliveUnits('enemy');

    if (eAlive.length === 0) {
      battle.ended = true;
      battle.busy = true;
      const stg = battle.stage;
      global.GameStorage.update((st) => {
        st.gold += stg.rewardGold;
        st.honorTokens += stg.rewardHonor;
        if (stg.id >= st.maxStage && st.maxStage < 5) {
          st.maxStage = stg.id + 1;
          st.stage = st.maxStage;
        }
        return st;
      });
      renderHeader();
      if (global.SoundManager) global.SoundManager.play('heal');
      setTimeout(() => {
        global.UITheme.showGameAlert(
          'ชัยชนะ!',
          `ผ่าน ${stg.name}\nได้รับ ${stg.rewardGold} Gold และ ${stg.rewardHonor} Honor Tokens`,
          () => {
            stopLoop();
            battle = null;
            switchView('team');
          }
        );
      }, 450);
      return true;
    }

    if (pAlive.length === 0) {
      battle.ended = true;
      battle.busy = true;
      if (global.SoundManager) global.SoundManager.play('hurt');
      setTimeout(() => {
        global.UITheme.showGameAlert(
          'พ่ายแพ้!',
          'ทีมของคุณถูกโค่นล้ม ลองปรับทีมหรืออัปเกรดอุปกรณ์แล้วสู้ใหม่อีกครั้ง',
          () => {
            stopLoop();
            battle = null;
            switchView('team');
          }
        );
      }, 450);
      return true;
    }

    return false;
  }

  function beginNextTurn() {
    if (!battle || battle.ended) return;

    autoArrangeFormation(battle.units.filter((u) => u.side === 'player'));
    autoArrangeFormation(battle.units.filter((u) => u.side === 'enemy'));
    ensureLockedTarget();

    if (checkBattleEnd()) return;

    let nextUnit = null;
    for (let i = 0; i < battle.turnQueue.length; i++) {
      const uid = battle.turnQueue.shift();
      battle.turnQueue.push(uid);
      const cand = getUnit(uid);
      if (cand && cand.hp > 0) {
        nextUnit = cand;
        break;
      }
    }

    if (!nextUnit) return;
    battle.activeUid = nextUnit.uid;
    battle.busy = false;

    // Tick status effects at start of turn
    if (nextUnit.poisonTurns > 0) {
      const poisonDmg = Math.max(8, Math.round(nextUnit.maxHp * 0.12));
      nextUnit.hp = Math.max(0, nextUnit.hp - poisonDmg);
      nextUnit.poisonTurns -= 1;
      addFloatingText(nextUnit.xRatio, -92, `-${poisonDmg} พิษ`, '#c57aff');
      if (nextUnit.hp <= 0) {
        nextUnit.sprite.play('death', { loop: false, holdLastFrame: true });
        autoArrangeFormation(battle.units.filter((u) => u.side === nextUnit.side));
        renderBattleHUD();
        if (!checkBattleEnd()) {
          setTimeout(beginNextTurn, 500);
        }
        return;
      }
    }

    if (nextUnit.tauntTurns > 0) nextUnit.tauntTurns -= 1;
    if (nextUnit.atkBuffTurns > 0) nextUnit.atkBuffTurns -= 1;
    if (nextUnit.armorBreakTurns > 0) nextUnit.armorBreakTurns -= 1;
    if (nextUnit.slowTurns > 0) nextUnit.slowTurns -= 1;

    battle.bannerText =
      nextUnit.side === 'player'
        ? `เทิร์นของคุณ: ${nextUnit.cls.thName}`
        : `เทิร์นศัตรู: ${nextUnit.cls.thName}`;

    renderBattleHUD();

    if (nextUnit.side === 'enemy') {
      battle.busy = true;
      renderBattleHUD();
      setTimeout(() => runEnemyAI(nextUnit), 520);
    }
  }

  function applyDamage(attacker, target, multiplier, options) {
    if (!target || target.hp <= 0) return 0;
    const opts = options || {};
    const atkMult = attacker.atkBuffTurns > 0 ? 1.35 : 1.0;
    const effAtk = attacker.atk * atkMult * multiplier;
    const effDef = target.armorBreakTurns > 0 ? target.def * 0.5 : target.def;
    let dmg = Math.max(6, Math.round(effAtk - effDef * 0.45));
    if (opts.isCrit) dmg = Math.round(dmg * 1.45);

    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
    }

    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = 0.22;

    if (target.hp <= 0) {
      target.sprite.play('death', { loop: false, holdLastFrame: true });
      autoArrangeFormation(battle.units.filter((u) => u.side === target.side));
    } else {
      target.sprite.play('hurt', {
        loop: false,
        onComplete: () => {
          if (target.hp > 0) target.sprite.play('idle');
        }
      });
    }

    if (global.SoundManager) global.SoundManager.play('hurt');
    addFloatingText(
      target.xRatio,
      -84,
      opts.isCrit ? `CRIT -${dmg}!` : `-${dmg}`,
      opts.isCrit ? '#ffdf6b' : '#ff6b78'
    );
    return dmg;
  }

  function applyHeal(unit, amount) {
    if (!unit || unit.hp <= 0) return;
    const before = unit.hp;
    unit.hp = Math.min(unit.maxHp, unit.hp + amount);
    const healed = unit.hp - before;
    addFloatingText(unit.xRatio, -84, `+${healed} HP`, '#76ff9e');
  }

  function pushTurnToBack(targetUid) {
    const idx = battle.turnQueue.indexOf(targetUid);
    if (idx !== -1) {
      battle.turnQueue.splice(idx, 1);
      battle.turnQueue.push(targetUid);
    }
  }

  function runEnemyAI(enemy) {
    if (!battle || battle.ended || enemy.hp <= 0) return;
    const pAlive = getAliveUnits('player').sort((a, b) => a.formationIndex - b.formationIndex);
    if (pAlive.length === 0) return;

    const pTaunt = pAlive.find((u) => u.tauntTurns > 0);
    const target = pTaunt || pAlive[0];
    const skills = enemy.cls.skills;

    let chosen = skills[0];
    if (enemy.mp >= 100) {
      chosen = skills[3];
    } else if (enemy.mp >= 40 && Math.random() < 0.7) {
      chosen = skills[2];
    } else if (enemy.hp < enemy.maxHp * 0.45 && Math.random() < 0.45) {
      chosen = skills[1];
    }

    executeSkill(enemy, chosen, target);
  }

  function moveUnitX(unit, destXRatio, durationMs, onDone) {
    const startX = unit.xRatio;
    const startTime = performance.now();
    function step(now) {
      if (!battle || battle.ended) return;
      const t = Math.min(1, (now - startTime) / durationMs);
      unit.xRatio = startX + (destXRatio - startX) * t;
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        onDone();
      }
    }
    requestAnimationFrame(step);
  }

  function launchProjectile(fromUnit, toUnit, color, onHit) {
    battle.projectiles.push({
      xRatio: fromUnit.xRatio + (fromUnit.side === 'player' ? 0.04 : -0.04),
      targetXRatio: toUnit.xRatio,
      color,
      speed: 1.55,
      onHit
    });
  }

  function executeSkill(caster, skill, chosenTarget) {
    if (!battle || battle.ended) return;
    battle.busy = true;
    renderBattleHUD();

    if (skill.cost > 0) {
      caster.mp = Math.max(0, caster.mp - skill.cost);
    } else if (skill.gainMp > 0) {
      caster.mp = Math.min(caster.maxMp, caster.mp + skill.gainMp);
    }

    const allies = getAliveUnits(caster.side);
    const enemies = getAliveUnits(caster.side === 'player' ? 'enemy' : 'player').sort(
      (a, b) => a.formationIndex - b.formationIndex
    );
    const target = (chosenTarget && chosenTarget.hp > 0 ? chosenTarget : enemies[0]) || null;

    const finishTurn = () => {
      if (!battle || battle.ended) return;
      ensureLockedTarget();
      renderBattleHUD();
      if (!checkBattleEnd()) {
        setTimeout(beginNextTurn, 380);
      }
    };

    // Guard / Buff / Self-Heal
    if (skill.type === 'guard' || skill.type === 'atk_buff') {
      if (global.SoundManager) global.SoundManager.play('heal');
      caster.sprite.play('attack', {
        loop: false,
        onComplete: () => caster.sprite.play('idle')
      });
      if (skill.shieldAmount) {
        caster.shield += skill.shieldAmount;
        addFloatingText(caster.xRatio, -92, `+${skill.shieldAmount} โล่`, '#7cd4ff');
      }
      if (skill.healAmount) applyHeal(caster, skill.healAmount);
      if (skill.type === 'atk_buff') {
        caster.atkBuffTurns = 2;
        addFloatingText(caster.xRatio, -110, 'ATK +35%!', '#ffe066');
      }
      spawnEffect('aura', caster.xRatio, caster.cls.color);
      setTimeout(finishTurn, 520);
      return;
    }

    // Tank: Taunt + Team Shield
    if (skill.type === 'tank_taunt') {
      if (global.SoundManager) global.SoundManager.play('heal');
      caster.sprite.play('attack', {
        loop: false,
        onComplete: () => caster.sprite.play('idle')
      });
      caster.tauntTurns = 2;
      allies.forEach((ally) => {
        ally.shield += 34;
        spawnEffect('aura', ally.xRatio, '#6ec6ff');
        addFloatingText(ally.xRatio, -88, '+34 โล่', '#7cd4ff');
      });
      addFloatingText(caster.xRatio, -112, 'ยั่วยุ!', '#ffd55e');
      setTimeout(finishTurn, 620);
      return;
    }

    // Support: Team Heal + Cleanse
    if (skill.type === 'support_cleanse') {
      if (global.SoundManager) global.SoundManager.play('heal');
      caster.sprite.play('attack', {
        loop: false,
        onComplete: () => caster.sprite.play('idle')
      });
      allies.forEach((ally) => {
        ally.poisonTurns = 0;
        ally.slowTurns = 0;
        ally.armorBreakTurns = 0;
        applyHeal(ally, Math.round(caster.atk * 1.9 + 28));
        spawnEffect('aura', ally.xRatio, '#6dff9e');
      });
      setTimeout(finishTurn, 620);
      return;
    }

    // Support POW: Revive + Mass Heal
    if (skill.type === 'support_revive') {
      if (global.SoundManager) global.SoundManager.play('pow');
      caster.sprite.play('attack', {
        loop: false,
        onComplete: () => caster.sprite.play('idle')
      });
      const teamAll = battle.units.filter((u) => u.side === caster.side);
      teamAll.forEach((ally) => {
        if (ally.hp <= 0) {
          ally.hp = Math.round(ally.maxHp * 0.55);
          ally.sprite.play('idle', { force: true });
          addFloatingText(ally.xRatio, -98, 'คืนชีพ!', '#ffe675');
        } else {
          applyHeal(ally, Math.round(caster.atk * 2.5 + 45));
        }
        spawnEffect('aura', ally.xRatio, '#ffe675');
      });
      autoArrangeFormation(teamAll);
      setTimeout(finishTurn, 720);
      return;
    }

    // POW Ultimate: Piercing Flat 2D Plane Wave hitting all 3 enemies
    if (skill.type === 'pow_aoe') {
      if (global.SoundManager) global.SoundManager.play('pow');
      battle.shakeTimer = 0.35;
      caster.sprite.play('attack', {
        loop: false,
        onComplete: () => caster.sprite.play('idle')
      });
      spawnEffect('beam', caster.side === 'player' ? 0.65 : 0.35, caster.cls.color);
      setTimeout(() => {
        enemies.forEach((en) => {
          applyDamage(caster, en, skill.multiplier || 1.6, { isCrit: true });
          spawnEffect('slash', en.xRatio, caster.cls.color);
        });
        setTimeout(finishTurn, 540);
      }, 260);
      return;
    }

    if (!target) {
      finishTurn();
      return;
    }

    const hitTargetWithSkill = () => {
      if (skill.type === 'swordsman_break') {
        target.armorBreakTurns = 2;
        applyDamage(caster, target, 1.45, { isCrit: false });
        addFloatingText(target.xRatio, -108, 'เกราะแตก!', '#ffaa55');
        spawnEffect('slash', target.xRatio, '#ff9f43');
      } else if (skill.type === 'assassin_poison') {
        target.poisonTurns = 3;
        applyDamage(caster, target, 1.28, { isCrit: true });
        addFloatingText(target.xRatio, -108, 'ติดพิษ!', '#c87dff');
        spawnEffect('slash', target.xRatio, '#c87dff');
      } else if (skill.type === 'mage_frost') {
        target.slowTurns = 2;
        applyDamage(caster, target, 1.32, { isCrit: false });
        pushTurnToBack(target.uid);
        addFloatingText(target.xRatio, -108, 'แช่แข็ง! เทิร์นถอย', '#70ecff');
        spawnEffect('aura', target.xRatio, '#70ecff');
      } else {
        applyDamage(caster, target, 1.0, { isCrit: Math.random() < 0.15 });
        spawnEffect('slash', target.xRatio, caster.cls.color);
      }
    };

    // Ranged vs Melee animation along flat 2D X plane
    if (caster.cls.isRanged) {
      if (global.SoundManager) global.SoundManager.play('magic');
      caster.sprite.play('attack', {
        loop: false,
        onComplete: () => caster.sprite.play('idle')
      });
      launchProjectile(caster, target, caster.cls.color, () => {
        hitTargetWithSkill();
        setTimeout(finishTurn, 440);
      });
    } else {
      const originX = caster.xRatio;
      const stopOffset = caster.side === 'player' ? -0.09 : 0.09;
      caster.sprite.play('run', { loop: true });
      moveUnitX(caster, target.xRatio + stopOffset, 240, () => {
        if (global.SoundManager) global.SoundManager.play('slash');
        caster.sprite.play('attack', {
          loop: false,
          onComplete: () => {
            caster.sprite.play('run', { loop: true });
            moveUnitX(caster, originX, 220, () => {
              caster.sprite.play('idle');
              finishTurn();
            });
          }
        });
        setTimeout(hitTargetWithSkill, 140);
      });
    }
  }

  function renderBattleHUD() {
    if (!battle) return;
    $('battle-banner-pill').textContent = battle.bannerText;

    // Turn Order Bar
    const qEl = $('turn-queue-list');
    qEl.innerHTML = '';
    const orderedIds = battle.activeUid
      ? [battle.activeUid, ...battle.turnQueue.filter((id) => id !== battle.activeUid)]
      : battle.turnQueue;

    orderedIds.slice(0, 6).forEach((uid) => {
      const u = getUnit(uid);
      if (!u) return;
      const chip = document.createElement('div');
      chip.className = `turn-unit-chip side-${u.side}${u.uid === battle.activeUid ? ' is-active' : ''}${u.hp <= 0 ? ' is-dead' : ''}`;
      chip.innerHTML = `
        <div class="fui-ring fui-ring-sm" style="width:36px;height:36px;">
          <div class="fui-ring-bg"><img src="${global.SpriteAnimator.getPortraitSrc(u.classId)}" alt=""></div>
          <div class="fui-ring-overlay"></div>
        </div>
        <span class="side-dot"></span>
      `;
      qEl.appendChild(chip);
    });

    const active = getUnit(battle.activeUid) || getAliveUnits('player')[0];
    if (active) {
      $('active-hero-ring').innerHTML = `<div class="fui-ring-bg"><img src="${global.SpriteAnimator.getPortraitSrc(active.classId)}" alt=""></div><div class="fui-ring-overlay"></div>`;
      $('active-hero-name').textContent = `${active.cls.thName} (${active.formationLabel})`;
      $('active-hero-status').textContent =
        active.side === 'player' ? 'เลือกสกิลโจมตี' : 'ศัตรูกำลังออกท่า...';

      const hpPct = Math.max(0, Math.min(100, (active.hp / active.maxHp) * 100));
      const mpPct = Math.max(0, Math.min(100, (active.mp / active.maxMp) * 100));
      $('active-hp-fill').style.width = `${hpPct}%`;
      $('active-hp-text').textContent = `HP ${active.hp}/${active.maxHp}${active.shield > 0 ? ` (+${active.shield})` : ''}`;
      $('active-mp-fill').style.width = `${mpPct}%`;
      $('active-mp-text').textContent = `MP ${active.mp}/${active.maxMp}`;
    }

    // 2x2 Skill Buttons
    const grid = $('skill-grid');
    grid.innerHTML = '';
    const displayHero =
      active && active.side === 'player' ? active : getAliveUnits('player')[0] || battle.units[0];
    const canAct = Boolean(active && active.side === 'player' && !battle.busy && !battle.ended);

    displayHero.cls.skills.forEach((sk) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fui-btn skill-btn';
      const affordable = displayHero.mp >= sk.cost;
      btn.disabled = !canAct || !affordable;

      const tagText = sk.cost > 0 ? `${sk.cost} MP` : `+${sk.gainMp} MP`;
      btn.innerHTML = `
        <div class="skill-btn-head">
          <span>${sk.name}</span>
          <span class="skill-btn-tag${sk.cost > 0 ? ' is-cost' : ''}">${tagText}</span>
        </div>
        <div class="skill-btn-desc">${sk.desc}</div>
      `;

      btn.addEventListener('click', () => {
        if (!canAct || !affordable) return;
        clickSfx();
        const tgt = ensureLockedTarget();
        executeSkill(active, sk, tgt);
      });
      grid.appendChild(btn);
    });
  }

  /* ========================================================================
     CANVAS RENDER LOOP (Flat 2D Side-View Arena Y = 75%)
     ======================================================================== */
  function resizeCanvas() {
    const canvas = $('battle-canvas');
    if (!canvas || !canvas.parentElement) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(300, Math.round(rect.width * dpr));
    canvas.height = Math.max(200, Math.round(rect.height * dpr));
  }

  function drawArenaBackground(ctx, w, h, groundY, t) {
    ctx.imageSmoothingEnabled = false;

    // Pixel sky gradient bands
    const skyBands = ['#1a1936', '#25264f', '#363b72', '#4c5794', '#6d7ab5'];
    const bandH = groundY / skyBands.length;
    skyBands.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, Math.floor(i * bandH), w, Math.ceil(bandH) + 1);
    });

    // Moon & pixel stars
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(Math.round(w * 0.78), Math.round(h * 0.12), 26, 26);
    ctx.fillStyle = '#25264f';
    ctx.fillRect(Math.round(w * 0.80), Math.round(h * 0.11), 22, 22);

    ctx.fillStyle = 'rgba(255,248,220,0.75)';
    for (let i = 0; i < 14; i++) {
      const sx = Math.round(((i * 73 + 29) % 100) * 0.01 * w);
      const sy = Math.round(((i * 41 + 11) % 45) * 0.01 * h);
      const twinkle = Math.sin(t * 2.5 + i) > 0 ? 3 : 2;
      ctx.fillRect(sx, sy, twinkle, twinkle);
    }

    // Distant mountains
    ctx.fillStyle = '#2a3052';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(w * 0.18, groundY - h * 0.22);
    ctx.lineTo(w * 0.38, groundY - h * 0.08);
    ctx.lineTo(w * 0.58, groundY - h * 0.26);
    ctx.lineTo(w * 0.82, groundY - h * 0.11);
    ctx.lineTo(w, groundY - h * 0.19);
    ctx.lineTo(w, groundY);
    ctx.closePath();
    ctx.fill();

    // Flat 2D Ground Plane at Y = 75%
    ctx.fillStyle = '#4e7c44';
    ctx.fillRect(0, groundY, w, 10);
    ctx.fillStyle = '#6da458';
    for (let gx = 0; gx < w; gx += 18) {
      ctx.fillRect(gx, groundY, 9, 4);
    }

    ctx.fillStyle = '#3c2e28';
    ctx.fillRect(0, groundY + 10, w, h - groundY - 10);
    ctx.fillStyle = '#4d3b32';
    for (let gx = 0; gx < w; gx += 32) {
      ctx.fillRect(gx + 4, groundY + 18, 20, 6);
      ctx.fillRect(gx + 16, groundY + 34, 16, 6);
    }
  }

  function updateAndDrawBattle(dt) {
    const canvas = $('battle-canvas');
    if (!canvas || !battle) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const groundY = Math.round(h * GROUND_Y_RATIO);

    battle.time += dt;
    if (battle.shakeTimer > 0) battle.shakeTimer = Math.max(0, battle.shakeTimer - dt);

    ctx.save();
    if (battle.shakeTimer > 0) {
      const mag = 6 * (battle.shakeTimer / 0.35);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    drawArenaBackground(ctx, w, h, groundY, battle.time);

    // Smooth X auto-formation lerp when not busy dashing
    battle.units.forEach((u) => {
      if (u.hp > 0 && !battle.busy) {
        u.xRatio += (u.targetXRatio - u.xRatio) * Math.min(1, dt * 8);
      }
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
      u.sprite.update(dt);
    });

    const spriteScale = Math.max(1.25, Math.min(2.2, w / 360));
    const taunter = getActiveEnemyTaunt();

    // Draw all 6 units standing on flat groundY
    battle.units.forEach((u) => {
      const ux = Math.round(u.xRatio * w);
      const isTurn = u.uid === battle.activeUid && u.hp > 0;
      const isTarget = u.uid === battle.lockedTargetUid && u.hp > 0;

      // Golden ring under active unit's feet
      if (isTurn) {
        const pulse = 1 + Math.sin(battle.time * 7) * 0.08;
        ctx.save();
        ctx.strokeStyle = '#ffd84d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(ux, groundY + 4, 24 * pulse, 8 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Red target reticle around locked enemy
      if (isTarget) {
        const pulse = 1 + Math.sin(battle.time * 9) * 0.1;
        const cy = groundY - Math.round(36 * spriteScale);
        ctx.save();
        ctx.strokeStyle = taunter ? '#ffb84d' : '#ff4757';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ux, cy, 22 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ux - 28 * pulse, cy);
        ctx.lineTo(ux - 16 * pulse, cy);
        ctx.moveTo(ux + 16 * pulse, cy);
        ctx.lineTo(ux + 28 * pulse, cy);
        ctx.stroke();
        ctx.restore();
      }

      // Shadow under feet
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(ux, groundY + 3, 20, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Draw hero/enemy sprite (enemies flipped horizontally via ctx.scale(-1, 1))
      u.sprite.draw(ctx, ux, groundY, spriteScale, u.side === 'enemy', u.hitFlash > 0);

      // Overhead mini HP & MP bars
      if (u.hp > 0) {
        const barW = Math.round(44 * Math.min(1.4, spriteScale * 0.75));
        const barX = Math.round(ux - barW / 2);
        const barY = Math.round(groundY - 76 * spriteScale);

        ctx.fillStyle = '#120e1a';
        ctx.fillRect(barX - 1, barY - 1, barW + 2, 11);
        ctx.fillStyle = u.side === 'player' ? '#3cd070' : '#ff4d5a';
        ctx.fillRect(barX, barY, Math.round(barW * (u.hp / u.maxHp)), 5);
        ctx.fillStyle = '#3ca4ff';
        ctx.fillRect(barX, barY + 6, Math.round(barW * (u.mp / u.maxMp)), 3);

        if (u.tauntTurns > 0) {
          ctx.fillStyle = '#ffd966';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('TAUNT', ux, barY - 4);
        }
      }
    });

    // Projectiles along flat 2D plane
    for (let i = battle.projectiles.length - 1; i >= 0; i--) {
      const p = battle.projectiles[i];
      const dir = p.targetXRatio >= p.xRatio ? 1 : -1;
      p.xRatio += dir * p.speed * dt;
      const px = Math.round(p.xRatio * w);
      const py = Math.round(groundY - 34 * spriteScale);

      ctx.fillStyle = p.color;
      ctx.fillRect(px - 10, py - 4, 20, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 4, py - 2, 8, 4);

      if ((dir > 0 && p.xRatio >= p.targetXRatio) || (dir < 0 && p.xRatio <= p.targetXRatio)) {
        const cb = p.onHit;
        battle.projectiles.splice(i, 1);
        if (cb) cb();
      }
    }

    // Visual effects
    for (let i = battle.effects.length - 1; i >= 0; i--) {
      const ef = battle.effects[i];
      ef.age += dt;
      const prog = ef.age / ef.life;
      if (prog >= 1) {
        battle.effects.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = 1 - prog;
      const ex = Math.round(ef.xRatio * w);
      const ey = Math.round(groundY - 34 * spriteScale);

      if (ef.kind === 'beam') {
        const beamH = Math.round(36 * (1 - prog * 0.5));
        ctx.fillStyle = ef.color;
        ctx.fillRect(0, ey - beamH / 2, w, beamH);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, ey - beamH / 4, w, beamH / 2);
      } else if (ef.kind === 'aura') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ex, ey, 14 + prog * 28, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ex - 20, ey - 20);
        ctx.lineTo(ex + 20, ey + 20);
        ctx.moveTo(ex + 20, ey - 20);
        ctx.lineTo(ex - 20, ey + 20);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Floating combat numbers
    for (let i = battle.floatingTexts.length - 1; i >= 0; i--) {
      const ft = battle.floatingTexts[i];
      ft.age += dt;
      if (ft.age >= ft.life) {
        battle.floatingTexts.splice(i, 1);
        continue;
      }
      const alpha = 1 - ft.age / ft.life;
      const fx = Math.round(ft.xRatio * w);
      const fy = Math.round(groundY + ft.yOffset - ft.age * 36);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.fillText(ft.text, fx + 1, fy + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, fx, fy);
      ctx.restore();
    }

    ctx.restore();
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    updateAndDrawBattle(dt);
    rafId = requestAnimationFrame(loop);
  }

  function startLoop() {
    stopLoop();
    lastTs = 0;
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  /* ========================================================================
     SETTINGS MODAL (Checkboxes + Save Reset)
     ======================================================================== */
  function openSettingsModal() {
    const root = $('modal-root');
    root.innerHTML = '';

    const backdrop = document.createElement('div');
    backdrop.className = 'fui-modal-backdrop';

    const box = document.createElement('div');
    box.className = 'fui-panel fui-modal-box';

    const isMuted = global.SoundManager.isMuted();
    box.innerHTML = `
      <div class="fui-modal-header">
        <span class="fui-modal-title">ตั้งค่าระบบ</span>
        <button type="button" class="fui-btn-close" id="set-close"></button>
      </div>
      <div class="settings-row">
        <span>เสียงเอฟเฟกต์ 8-bit</span>
        <button type="button" class="fui-check${isMuted ? '' : ' checked'}" id="set-sound-toggle" aria-label="เปิดปิดเสียง"></button>
      </div>
      <div class="settings-row" style="border-bottom:none;">
        <span>รีเซ็ตข้อมูลเซฟ</span>
        <button type="button" class="fui-btn-sm" id="set-reset-save">ล้างเซฟ</button>
      </div>
    `;

    backdrop.appendChild(box);
    root.appendChild(backdrop);

    $('set-close').addEventListener('click', () => {
      clickSfx();
      root.innerHTML = '';
    });

    const toggleBtn = $('set-sound-toggle');
    toggleBtn.addEventListener('click', () => {
      const nextMuted = global.SoundManager.toggleMute();
      toggleBtn.classList.toggle('checked', !nextMuted);
      if (!nextMuted) clickSfx();
    });

    $('set-reset-save').addEventListener('click', () => {
      clickSfx();
      global.UITheme.showGameConfirm('รีเซ็ตข้อมูล', 'ต้องการลบความก้าวหน้าและเริ่มใหม่ทั้งหมดหรือไม่?', () => {
        global.GameStorage.reset();
        renderHeader();
        switchView('team');
      });
    });
  }

  /* ========================================================================
     EVENT BINDINGS & BOOTSTRAP
     ======================================================================== */
  function bindEvents() {
    $('btn-open-settings').addEventListener('click', () => {
      clickSfx();
      openSettingsModal();
    });

    $('btn-to-gear').addEventListener('click', () => {
      clickSfx();
      switchView('gear');
    });

    $('btn-gear-back').addEventListener('click', () => {
      clickSfx();
      switchView('team');
    });

    $('btn-stage-prev').addEventListener('click', () => {
      clickSfx();
      global.GameStorage.update((st) => {
        st.stage = Math.max(1, st.stage - 1);
        return st;
      });
      renderTeamView();
    });

    $('btn-stage-next').addEventListener('click', () => {
      clickSfx();
      global.GameStorage.update((st) => {
        st.stage = Math.min(st.maxStage, st.stage + 1);
        return st;
      });
      renderTeamView();
    });

    $('btn-start-battle').addEventListener('click', () => {
      clickSfx();
      startBattle();
    });

    $('btn-retreat').addEventListener('click', () => {
      clickSfx();
      global.UITheme.showGameConfirm('ถอยทัพ', 'ต้องการออกจากสนามรบกลับหน้าจัดทีมหรือไม่?', () => {
        stopLoop();
        battle = null;
        switchView('team');
      });
    });

    // Hybrid Auto-Lock + Tap to Switch enemy target on canvas
    $('battle-canvas').addEventListener('pointerdown', (ev) => {
      if (!battle || battle.ended) return;
      const rect = ev.currentTarget.getBoundingClientRect();
      const nx = (ev.clientX - rect.left) / rect.width;
      const ny = (ev.clientY - rect.top) / rect.height;
      if (ny < 0.2 || ny > 0.92) return;

      const aliveEnemies = getAliveUnits('enemy');
      let best = null;
      let bestDist = 0.11;
      aliveEnemies.forEach((en) => {
        const d = Math.abs(en.xRatio - nx);
        if (d < bestDist) {
          bestDist = d;
          best = en;
        }
      });

      if (!best) return;
      const taunter = getActiveEnemyTaunt();
      if (taunter && best.uid !== taunter.uid) {
        addFloatingText(taunter.xRatio, -110, 'TAUNTED!', '#ffb84d');
        battle.lockedTargetUid = taunter.uid;
        return;
      }

      clickSfx();
      battle.lockedTargetUid = best.uid;
    });

    window.addEventListener('resize', () => {
      if (appState.view === 'battle') resizeCanvas();
    });
  }

  function init() {
    global.GameStorage.load();
    global.SpriteAnimator.preloadAll();
    bindEvents();
    switchView('team');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
