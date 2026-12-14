/**
 * Pixel Legends Online — Isekai Anime Fantasy • Turn-Based Skill Party RPG Battle Engine
 * - 4v4 / 4vBoss 2D Side-Scrolling Party Formation (Front/Back rows)
 * - Speed / Delay Turn Queue (No Wind, No Angle, No Power Bar, No Terrain Destruction)
 * - 5-Slot Class Skill Command Deck (Basic + Skill 1-3 + Ultimate at 100 Rage)
 * - Interactive Click-to-Target (Enemies & Allies) + Taunt Lock + Curated SpriteAnimator & VFX
 * - Party Role Synergy (+10% ATK/DEF/HP when Tank + DPS + Support are present)
 */
(function (global) {
  'use strict';

  const W = 1280;
  const H = 720;

  const CURATED_BOSS_KEYS = [
    'boss_demon_slime',
    'boss_minotaur',
    'boss_gorgon',
    'boss_frost_guardian',
    'boss_evil_wizard',
    'boss_cthulhu',
  ];
  const CURATED_MONSTER_KEYS = [
    'monster_goblin',
    'monster_mushroom',
    'monster_skeleton',
    'monster_flying_eye',
  ];

  const BOSS_MAP_BY_DUNGEON = {
    slime_forest: 'boss_demon_slime',
    sky_sanctuary: 'boss_gorgon',
    ocean_palace: 'boss_cthulhu',
    stage_4_crystal: 'boss_frost_guardian',
    stage_5_pirate: 'boss_minotaur',
    stage_6_clockwork: 'boss_evil_wizard',
    story_ch1_ant_nest: 'boss_demon_slime',
    story_ch2_sunken_bay: 'boss_minotaur',
    story_ch3_elder_forest: 'boss_gorgon',
    story_ch4_sky_citadel: 'boss_frost_guardian',
    story_ch5_blood_temple: 'boss_evil_wizard',
    story_ch6_celestial_throne: 'boss_cthulhu',
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  class IsekaiTurnBattle {
    constructor(opts = {}) {
      this.opts = opts;
      this.mode = opts.mode || 'dungeon'; // dungeon | team_battle | sandbox
      this.dungeon = opts.dungeon || null;
      this.difficulty = opts.difficulty || 'normal';
      this.onMatchEnd = typeof opts.onMatchEnd === 'function' ? opts.onMatchEnd : null;
      this.stageBg = (opts.dungeon && opts.dungeon.stageBg) || opts.stageBg || 'assets/pve_stages/stage_elder_forest.png';

      this.allies = [];
      this.enemies = [];
      this.vfxList = [];
      this.floatingTexts = [];
      this.round = 1;
      this.status = 'active'; // active | finished
      this.winnerSide = null; // 'ally' | 'enemy'
      this.activeUnit = null;
      this.selectedEnemyId = null;
      this.selectedAllyId = null;
      this.pendingSkill = null;
      this.isBusy = false;
      this.screenShake = 0;
      this.synergyActive = false;
      this.totalDamageDealt = 0;
      this.totalHealDone = 0;

      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.rafId = null;
      this.lastTime = performance.now();
      this.timers = [];

      this._onCanvasClick = this._onCanvasClick.bind(this);
      this._onKeyDown = this._onKeyDown.bind(this);
      this._loop = this._loop.bind(this);
    }

    start() {
      if (!this.canvas || !this.ctx) return;
      this.canvas.width = W;
      this.canvas.height = H;
      const sg = document.getElementById('screen-game');
      if (sg) {
        sg.classList.add('isekai-turn-mode');
        sg.classList.remove('hud-cinematic-hidden');
      }
      this._buildTeams();
      this._mountBattleUI();
      this._bindEvents();
      this._pickNextTurn();
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this._loop);
      if (global.AudioEngine && typeof global.AudioEngine.playBGM === 'function') {
        global.AudioEngine.playBGM('battle');
      }
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.timers.forEach((t) => clearTimeout(t));
      this.timers = [];
      if (this.canvas) this.canvas.removeEventListener('click', this._onCanvasClick);
      global.removeEventListener('keydown', this._onKeyDown);
      const sg = document.getElementById('screen-game');
      if (sg) sg.classList.remove('isekai-turn-mode', 'hud-cinematic-hidden');
      const deck = document.getElementById('isekai-skill-deck');
      if (deck) deck.remove();
      const qbar = document.getElementById('isekai-turn-queue');
      if (qbar) qbar.remove();
    }

    _schedule(fn, ms) {
      const id = setTimeout(() => {
        if (this.status !== 'active' && !this._allowAfterEnd) return;
        fn();
      }, ms);
      this.timers.push(id);
      return id;
    }

    _buildTeams() {
      const HC = global.HeroConfig;
      const myChar = this.opts.character || (global.LobbyState && global.LobbyState.character) || {};
      const st = (global.LobbyState && global.LobbyState.stats) || {};
      const myClass = HC.normalizeClass(myChar.hero_class || myChar.class_type || 'swordsman');
      const myDef = HC.getClass(myClass);

      const playerBaseHp = Math.max(myDef.baseStats.hp, Number(st.total_hp || st.hp || myChar.hp || 2000));
      const playerBaseAtk = Math.max(myDef.baseStats.atk, Number(st.total_atk || st.atk || myChar.atk || 220));
      const playerBaseDef = Math.max(myDef.baseStats.def, Number(st.total_def || st.def || myChar.def || 100));

      const rawAllies = Array.isArray(this.opts.allies) ? this.opts.allies.slice(0, 3) : [];
      // Smart AI Role Fill if fewer than 3 allies
      const existingClasses = [myClass, ...rawAllies.map((a) => HC.normalizeClass(a.hero_class || a.class_type || a.cls))];
      const needCount = Math.max(0, 3 - rawAllies.length);
      const autoClasses = HC.pickMissingClasses(existingClasses, needCount);
      autoClasses.forEach((clsId, idx) => {
        rawAllies.push(HC.makeSmartBotMember(clsId, Number(myChar.level || 15), Number(st.combat_power || 50000), idx));
      });

      const allAllyClasses = [myClass, ...rawAllies.map((a) => HC.normalizeClass(a.hero_class || a.class_type || a.cls))];
      this.synergyActive = HC.hasPartySynergy(allAllyClasses);
      const synMult = this.synergyActive ? 1.10 : 1.0;

      const allSkinKeys = (global.ASSET_MANIFEST && global.ASSET_MANIFEST.skins) ? Object.keys(global.ASSET_MANIFEST.skins) : [];
      const makeHeroUnit = (id, name, level, clsId, isPlayer, hp, atk, def, explicitSkin = '') => {
        const cDef = HC.getClass(clsId);
        const maxHp = Math.round(hp * synMult);
        const skinKey = explicitSkin || (!isPlayer && allSkinKeys.length ? allSkinKeys[Math.floor(Math.random() * allSkinKeys.length)] : '');
        const hasSkin = Boolean(skinKey && global.ASSET_MANIFEST && global.ASSET_MANIFEST.skins && global.ASSET_MANIFEST.skins[skinKey]);
        const animator = hasSkin
          ? new global.SpriteAnimator('skins', skinKey)
          : new global.SpriteAnimator('heroes', cDef.heroKey);
        const portraitUrl = hasSkin ? global.ASSET_MANIFEST.skins[skinKey].portrait : cDef.portrait;
        return {
          id,
          side: 'ally',
          isPlayer,
          isBot: !isPlayer,
          name,
          level: Math.max(1, Number(level || 1)),
          heroClass: cDef.id,
          heroSkin: hasSkin ? skinKey : cDef.heroKey,
          portraitUrl,
          classDef: cDef,
          hp: maxHp,
          maxHp,
          mp: 60,
          maxMp: 100,
          rage: 0,
          maxRage: 100,
          atk: Math.round(atk * synMult),
          def: Math.round(def * synMult),
          spd: cDef.baseStats.spd,
          crit: cDef.baseStats.crit,
          delay: Math.max(50, 1000 - cDef.baseStats.spd * 4),
          statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
          animator,
          scale: 1.45,
          x: 240,
          y: 440,
        };
      };

      const units = [
        makeHeroUnit('ally_0', myChar.name || 'ผู้กล้า', myChar.level || 1, myClass, true, playerBaseHp, playerBaseAtk, playerBaseDef, myChar.hero_skin || ''),
      ];
      rawAllies.slice(0, 3).forEach((a, i) => {
        const clsId = HC.normalizeClass(a.hero_class || a.class_type || a.cls || 'swordsman');
        const cDef = HC.getClass(clsId);
        const scaleHp = Math.round(playerBaseHp * (cDef.roleGroup === 'tank' ? 1.15 : 0.85));
        const scaleAtk = Math.round(playerBaseAtk * (cDef.roleGroup === 'dps' ? 0.92 : 0.72));
        const scaleDef = Math.round(playerBaseDef * (cDef.roleGroup === 'tank' ? 1.2 : 0.85));
        units.push(makeHeroUnit('ally_' + (i + 1), a.name || cDef.nameTh, a.level || myChar.level || 1, clsId, false, scaleHp, scaleAtk, scaleDef));
      });

      // Position allies in crisp 2D Front/Back formation on the left
      const frontSlots = [{ x: 385, y: 455 }, { x: 355, y: 575 }];
      const backSlots  = [{ x: 220, y: 430 }, { x: 185, y: 555 }];
      let fi = 0, bi = 0;
      units.forEach((u) => {
        if (u.classDef.row === 'front' && fi < frontSlots.length) {
          u.x = frontSlots[fi].x; u.y = frontSlots[fi].y; fi++;
        } else if (bi < backSlots.length) {
          u.x = backSlots[bi].x; u.y = backSlots[bi].y; bi++;
        } else {
          const slot = frontSlots[fi % frontSlots.length];
          u.x = slot.x; u.y = slot.y; fi++;
        }
      });
      this.allies = units;

      // Build Enemy Team (Right Side)
      const diffMult = this.difficulty === 'heroic' ? 1.55 : (this.difficulty === 'hard' ? 1.25 : (this.difficulty === 'easy' ? 0.75 : 1.0));
      if (this.mode === 'team_battle' && Array.isArray(this.opts.enemyTeam) && this.opts.enemyTeam.length > 0) {
        const eFront = [{ x: 895, y: 455 }, { x: 925, y: 575 }];
        const eBack  = [{ x: 1060, y: 430 }, { x: 1095, y: 555 }];
        let efi = 0, ebi = 0;
        const enemyClasses = HC.pickMissingClasses([], Math.min(4, Math.max(1, this.opts.enemyTeam.length)));
        this.enemies = this.opts.enemyTeam.slice(0, 4).map((e, idx) => {
          const clsId = HC.normalizeClass(e.hero_class || e.class_type || enemyClasses[idx] || 'swordsman');
          const cDef = HC.getClass(clsId);
          const maxHp = Math.round(playerBaseHp * (cDef.roleGroup === 'tank' ? 1.05 : 0.82));
          const pos = (cDef.row === 'front' && efi < eFront.length) ? eFront[efi++] : (ebi < eBack.length ? eBack[ebi++] : eFront[0]);
          return {
            id: 'enemy_' + idx,
            side: 'enemy',
            isBoss: false,
            name: e.name || ('คู่แข่ง ' + (idx + 1)),
            level: Number(e.level || myChar.level || 1),
            heroClass: cDef.id,
            classDef: cDef,
            hp: maxHp,
            maxHp,
            mp: 60,
            maxMp: 100,
            rage: 0,
            maxRage: 100,
            atk: Math.round(playerBaseAtk * 0.78),
            def: Math.round(playerBaseDef * 0.8),
            spd: Math.max(85, cDef.baseStats.spd - 4),
            crit: cDef.baseStats.crit,
            delay: Math.max(80, 1000 - cDef.baseStats.spd * 4 + 30),
            statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
            animator: new global.SpriteAnimator('heroes', cDef.heroKey),
            scale: 1.45,
            x: pos.x,
            y: pos.y,
          };
        });
      } else {
        // Dungeon / PvE: 1 Curated Boss (192x192) + 2 Curated Minion Monsters (96x96)
        const dId = (this.dungeon && this.dungeon.id) || 'slime_forest';
        const bossKey = BOSS_MAP_BY_DUNGEON[dId] || CURATED_BOSS_KEYS[0];
        const bossName = (this.dungeon && this.dungeon.name) || 'ราชาปีศาจสไลม์';
        const bossHp = Math.round(playerBaseHp * 2.6 * diffMult);
        const bossAtk = Math.round(playerBaseAtk * 0.92 * diffMult);
        const bossDef = Math.round(playerBaseDef * 0.9 * diffMult);

        const mKey1 = CURATED_MONSTER_KEYS[0];
        const mKey2 = CURATED_MONSTER_KEYS[2];
        const minHp = Math.round(playerBaseHp * 0.85 * diffMult);

        this.enemies = [
          {
            id: 'enemy_boss',
            side: 'enemy',
            isBoss: true,
            name: bossName,
            level: Number(myChar.level || 15) + 3,
            heroClass: 'swordsman',
            classDef: HC.getClass('swordsman'),
            hp: bossHp,
            maxHp: bossHp,
            mp: 100,
            maxMp: 100,
            rage: 0,
            maxRage: 100,
            atk: bossAtk,
            def: bossDef,
            spd: 98,
            crit: 14,
            delay: 640,
            statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
            animator: new global.SpriteAnimator('bosses', bossKey),
            scale: 1.35,
            x: 1015,
            y: 535,
          },
          {
            id: 'enemy_m1',
            side: 'enemy',
            isBoss: false,
            name: 'ก๊อบลินนักรบ',
            level: Number(myChar.level || 15),
            heroClass: 'assassin',
            classDef: HC.getClass('assassin'),
            hp: minHp,
            maxHp: minHp,
            mp: 60,
            maxMp: 100,
            rage: 0,
            maxRage: 100,
            atk: Math.round(bossAtk * 0.65),
            def: Math.round(bossDef * 0.65),
            spd: 104,
            crit: 12,
            delay: 590,
            statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
            animator: new global.SpriteAnimator('monsters', mKey1),
            scale: 1.45,
            x: 845,
            y: 445,
          },
          {
            id: 'enemy_m2',
            side: 'enemy',
            isBoss: false,
            name: 'โครงกระดูกองครักษ์',
            level: Number(myChar.level || 15),
            heroClass: 'tank',
            classDef: HC.getClass('tank'),
            hp: Math.round(minHp * 1.1),
            maxHp: Math.round(minHp * 1.1),
            mp: 60,
            maxMp: 100,
            rage: 0,
            maxRage: 100,
            atk: Math.round(bossAtk * 0.6),
            def: Math.round(bossDef * 0.8),
            spd: 92,
            crit: 8,
            delay: 680,
            statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
            animator: new global.SpriteAnimator('monsters', mKey2),
            scale: 1.45,
            x: 845,
            y: 585,
          },
        ];
      }

      this.selectedEnemyId = this.enemies[0] ? this.enemies[0].id : null;
      this.selectedAllyId = this.allies[0] ? this.allies[0].id : null;
    }

    _mountBattleUI() {
      const sg = document.getElementById('screen-game');
      if (!sg) return;

      const oldQ = document.getElementById('isekai-turn-queue');
      if (oldQ) oldQ.remove();
      const qBar = document.createElement('div');
      qBar.id = 'isekai-turn-queue';
      qBar.className = 'isekai-turn-queue';
      sg.appendChild(qBar);

      const oldDeck = document.getElementById('isekai-skill-deck');
      if (oldDeck) oldDeck.remove();
      const deck = document.createElement('div');
      deck.id = 'isekai-skill-deck';
      deck.className = 'isekai-skill-deck';
      sg.appendChild(deck);

      this._renderTopQueue();
      this._renderSkillDeck();
    }

    _bindEvents() {
      if (this.canvas) this.canvas.addEventListener('click', this._onCanvasClick);
      global.addEventListener('keydown', this._onKeyDown);
    }

    _onKeyDown(e) {
      if (this.status !== 'active' || this.isBusy || !this.activeUnit || !this.activeUnit.isPlayer) return;
      const k = String(e.key || '');
      if (['1', '2', '3', '4', '5'].includes(k)) {
        const idx = Number(k) - 1;
        const skill = this.activeUnit.classDef.skills[idx];
        if (skill) this.triggerPlayerSkill(skill.id);
      }
    }

    _onCanvasClick(e) {
      if (this.status !== 'active') return;
      const rect = this.canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;

      // Check enemies
      for (const en of this.enemies) {
        if (en.hp <= 0) continue;
        const hitR = en.isBoss ? 95 : 58;
        if (Math.hypot(mx - en.x, my - (en.y - 52)) <= hitR) {
          const taunter = this.enemies.find((u) => u.hp > 0 && u.statuses.taunt > 0);
          this.selectedEnemyId = taunter ? taunter.id : en.id;
          this._spawnFloatingText(en.x, en.y - 115, 'LOCK TARGET', '#fde047', 13);
          this._renderSkillDeck();
          return;
        }
      }
      // Check allies (for heal/buff targeting)
      for (const al of this.allies) {
        if (al.hp <= 0) continue;
        if (Math.hypot(mx - al.x, my - (al.y - 46)) <= 55) {
          this.selectedAllyId = al.id;
          this._spawnFloatingText(al.x, al.y - 105, 'ALLY SELECTED', '#4ade80', 13);
          this._renderSkillDeck();
          return;
        }
      }
    }

    _livingAllies() { return this.allies.filter((u) => u.hp > 0); }
    _livingEnemies() { return this.enemies.filter((u) => u.hp > 0); }

    _allLivingUnits() {
      return [...this._livingAllies(), ...this._livingEnemies()].sort((a, b) => a.delay - b.delay);
    }

    _pickNextTurn() {
      if (this.status !== 'active') return;
      const livingAllies = this._livingAllies();
      const livingEnemies = this._livingEnemies();
      if (livingEnemies.length === 0) {
        this._finishBattle('ally');
        return;
      }
      if (livingAllies.length === 0) {
        this._finishBattle('enemy');
        return;
      }

      const ordered = this._allLivingUnits();
      const next = ordered[0];
      const minDelay = next.delay;
      ordered.forEach((u) => { u.delay = Math.max(0, u.delay - minDelay); });
      this.activeUnit = next;
      this.round += 1;

      // Burn DoT tick at start of turn
      if (next.statuses.burn > 0) {
        const burnDmg = Math.max(25, Math.round(next.maxHp * 0.05));
        next.hp = Math.max(0, next.hp - burnDmg);
        next.statuses.burn -= 1;
        this._spawnFloatingText(next.x, next.y - 80, `-${burnDmg} BURN`, '#fb923c', 16);
        if (next.hp <= 0) {
          next.animator.play('death', { loop: false });
          this._schedule(() => this._pickNextTurn(), 550);
          return;
        }
      }

      // Tick down buffs
      if (next.statuses.taunt > 0) next.statuses.taunt -= 1;
      if (next.statuses.shield > 0) next.statuses.shield -= 1;
      if (next.statuses.atkUp > 0) next.statuses.atkUp -= 1;

      // Frozen skip
      if (next.statuses.frozen > 0) {
        next.statuses.frozen -= 1;
        this._spawnFloatingText(next.x, next.y - 90, 'FROZEN!', '#7dd3fc', 18);
        next.delay += Math.max(80, Math.round(10000 / Math.max(50, next.spd)));
        this._renderTopQueue();
        this._schedule(() => this._pickNextTurn(), 650);
        return;
      }

      // Ensure valid target selection
      const taunter = livingEnemies.find((e) => e.statuses.taunt > 0);
      if (taunter) {
        this.selectedEnemyId = taunter.id;
      } else if (!livingEnemies.some((e) => e.id === this.selectedEnemyId)) {
        this.selectedEnemyId = livingEnemies[0].id;
      }
      if (!livingAllies.some((a) => a.id === this.selectedAllyId)) {
        this.selectedAllyId = livingAllies[0].id;
      }

      this._renderTopQueue();
      this._renderSkillDeck();

      if (!next.isPlayer) {
        this.isBusy = true;
        this._schedule(() => this._executeAiTurn(next), 600);
      } else {
        this.isBusy = false;
      }
    }

    _executeAiTurn(unit) {
      if (this.status !== 'active' || unit.hp <= 0) {
        this.isBusy = false;
        this._pickNextTurn();
        return;
      }
      const skills = unit.classDef.skills;
      const enemiesOfUnit = unit.side === 'ally' ? this._livingEnemies() : this._livingAllies();
      const alliesOfUnit = unit.side === 'ally' ? this._livingAllies() : this._livingEnemies();
      if (!enemiesOfUnit.length) { this._pickNextTurn(); return; }

      let chosen = skills[0];
      const ult = skills[4];
      if (ult && unit.rage >= 100) {
        chosen = ult;
      } else if (unit.heroClass === 'support') {
        const injured = alliesOfUnit.filter((a) => a.hp / a.maxHp < 0.72);
        if (injured.length >= 2 && unit.mp >= skills[2].mpCost) chosen = skills[2];
        else if (injured.length === 1 && unit.mp >= skills[1].mpCost) chosen = skills[1];
        else if (unit.mp >= skills[3].mpCost && !alliesOfUnit.some((a) => a.statuses.atkUp > 0)) chosen = skills[3];
      } else if (unit.heroClass === 'tank') {
        if (unit.mp >= skills[2].mpCost && unit.statuses.shield <= 0) chosen = skills[2];
        else if (unit.mp >= skills[1].mpCost && unit.statuses.taunt <= 0) chosen = skills[1];
      } else {
        const affordable = skills.slice(1, 4).filter((s) => unit.mp >= s.mpCost);
        if (affordable.length > 0) chosen = affordable[Math.floor(Math.random() * affordable.length)];
      }

      // Target picking (respect Taunt!)
      const taunter = enemiesOfUnit.find((e) => e.statuses.taunt > 0);
      const targetEnemy = taunter || enemiesOfUnit[Math.floor(Math.random() * enemiesOfUnit.length)];
      const lowestAlly = alliesOfUnit.slice().sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
      this._executeSkill(unit, chosen, targetEnemy, lowestAlly);
    }

    triggerPlayerSkill(skillId) {
      if (this.status !== 'active' || this.isBusy || !this.activeUnit || !this.activeUnit.isPlayer) return;
      const unit = this.activeUnit;
      const skill = unit.classDef.skills.find((s) => s.id === skillId);
      if (!skill) return;
      if (skill.rageCost && unit.rage < skill.rageCost) return;
      if (skill.mpCost && unit.mp < skill.mpCost) return;

      const livingEnemies = this._livingEnemies();
      const livingAllies = this._livingAllies();
      const taunter = livingEnemies.find((e) => e.statuses.taunt > 0);
      const targetEnemy = taunter || livingEnemies.find((e) => e.id === this.selectedEnemyId) || livingEnemies[0];
      const targetAlly = livingAllies.find((a) => a.id === this.selectedAllyId) || livingAllies[0];

      this.isBusy = true;
      this._renderSkillDeck();
      this._executeSkill(unit, skill, targetEnemy, targetAlly);
    }

    _executeSkill(caster, skill, targetEnemy, targetAlly) {
      // Resource cost / gain
      if (skill.mpCost) caster.mp = Math.max(0, caster.mp - skill.mpCost);
      if (skill.mpGain) caster.mp = Math.min(caster.maxMp, caster.mp + skill.mpGain);
      if (skill.rageCost) caster.rage = 0;
      else if (skill.rageGain) caster.rage = Math.min(caster.maxRage, caster.rage + skill.rageGain);

      caster.animator.play('attack', { loop: false, onComplete: () => { if (caster.hp > 0) caster.animator.play('idle', { loop: true }); } });
      this._spawnFloatingText(caster.x, caster.y - (caster.isBoss ? 150 : 105), skill.name, '#fde047', 15);

      const enemiesOfCaster = caster.side === 'ally' ? this._livingEnemies() : this._livingAllies();
      const alliesOfCaster = caster.side === 'ally' ? this._livingAllies() : this._livingEnemies();

      this._schedule(() => {
        if (skill.target === 'ally_single' || skill.target === 'ally_all') {
          const targets = skill.target === 'ally_all' ? alliesOfCaster : [targetAlly || caster];
          targets.forEach((t) => {
            this.vfxList.push(new global.VfxInstance(skill.vfx || 'vfx_heal_aura', t.x, t.y - 45, 1.15));
            if (skill.mult > 0) {
              const healAmt = Math.round(caster.atk * skill.mult * 1.45);
              t.hp = Math.min(t.maxHp, t.hp + healAmt);
              if (caster.side === 'ally') this.totalHealDone += healAmt;
              this._spawnFloatingText(t.x, t.y - 85, `+${healAmt}`, '#4ade80', 19);
            }
            if (skill.effect === 'team_shield') {
              t.statuses.shield = 2;
              this._spawnFloatingText(t.x, t.y - 108, 'SHIELD', '#38bdf8', 13);
            }
            if (skill.effect === 'atk_up' || skill.effect === 'heal_buff') {
              t.statuses.atkUp = 2;
              this._spawnFloatingText(t.x, t.y - 108, 'ATK +25%', '#fbbf24', 13);
            }
            if (skill.effect === 'heal_cleanse') {
              t.statuses.burn = 0;
              t.statuses.frozen = 0;
            }
          });
        } else {
          const targets = skill.target === 'enemy_all' ? enemiesOfCaster : [targetEnemy || enemiesOfCaster[0]];
          targets.forEach((t) => {
            if (!t || t.hp <= 0) return;
            this.vfxList.push(new global.VfxInstance(skill.vfx || 'vfx_explosion', t.x, t.y - (t.isBoss ? 75 : 48), skill.isUltimate ? 1.55 : 1.15));
            const atkBuff = caster.statuses.atkUp > 0 ? 1.25 : 1.0;
            const effDef = skill.effect === 'armor_pierce' ? t.def * 0.6 : t.def;
            const critChance = (caster.crit + (skill.effect === 'crit_burst' ? 45 : 0)) / 100;
            const isCrit = Math.random() < critChance;
            const shieldMult = t.statuses.shield > 0 ? 0.70 : 1.0;
            const raw = Math.max(35, (caster.atk * atkBuff * skill.mult) - (effDef * 0.42));
            const dmg = Math.max(25, Math.round(raw * (isCrit ? 1.55 : 1.0) * shieldMult * (0.94 + Math.random() * 0.12)));

            t.hp = Math.max(0, t.hp - dmg);
            t.rage = Math.min(t.maxRage, t.rage + 15);
            if (caster.side === 'ally') this.totalDamageDealt += dmg;
            if (isCrit || skill.isUltimate) this.screenShake = 10;

            this._spawnFloatingText(t.x, t.y - (t.isBoss ? 120 : 82), isCrit ? `CRIT -${dmg}!` : `-${dmg}`, isCrit ? '#facc15' : '#f87171', isCrit ? 22 : 18);

            if (skill.effect === 'taunt') {
              caster.statuses.taunt = 2;
              this._spawnFloatingText(caster.x, caster.y - 108, 'TAUNT!', '#38bdf8', 14);
            }
            if (skill.effect === 'freeze' && Math.random() < 0.45) {
              t.statuses.frozen = 1;
              this._spawnFloatingText(t.x, t.y - 105, 'FREEZE!', '#7dd3fc', 14);
            }
            if (skill.effect === 'burn') {
              t.statuses.burn = 2;
            }
            if (t.hp <= 0) {
              t.animator.play('death', { loop: false });
            } else {
              t.animator.play('hurt', { loop: false, onComplete: () => { if (t.hp > 0) t.animator.play('idle', { loop: true }); } });
            }
          });
        }

        caster.delay += Math.max(80, Math.round(10000 / Math.max(50, caster.spd)));
        this._schedule(() => {
          this.isBusy = false;
          this._pickNextTurn();
        }, 620);
      }, 240);
    }

    _finishBattle(winnerSide) {
      if (this.status === 'finished') return;
      this.status = 'finished';
      this.winnerSide = winnerSide;
      const isWin = winnerSide === 'ally';

      if (this.onMatchEnd) {
        const myTeamKey = (this.opts.myTeamKey) || 'red';
        const enemyTeamKey = myTeamKey === 'red' ? 'blue' : 'red';
        this._allowAfterEnd = true;
        this._schedule(() => {
          this.destroy();
          this.onMatchEnd({ winnerTeam: isWin ? myTeamKey : enemyTeamKey, isWin });
        }, 900);
        return;
      }

      this._allowAfterEnd = true;
      this._schedule(() => {
        const me = this.allies[0] || {};
        const boss = this.enemies[0] || {};
        const summary = {
          mode: this.mode,
          difficulty: this.difficulty,
          isWin,
          turns: this.round,
          me: {
            display_name: me.name || 'Hero',
            level: me.level || 1,
            damage: this.totalDamageDealt,
            heal: this.totalHealDone,
            accuracy: 100,
            exp_gained: isWin ? 160 : 35,
            coins_gained: isWin ? 350 : 50,
            score: Math.round(this.totalDamageDealt * 0.5 + (isWin ? 1000 : 100)),
          },
          opponent: {
            display_name: boss.name || 'Boss',
            level: boss.level || 15,
            damage: 0,
            heal: 0,
            accuracy: 90,
            exp_gained: 0,
            score: 0,
          },
        };
        if (isWin && this.mode === 'dungeon' && this.dungeon && typeof global.showDungeonVictoryLoot === 'function') {
          this.destroy();
          global.showDungeonVictoryLoot(this.dungeon, this.difficulty);
        } else if (typeof global.openGameOverScreen === 'function') {
          this.destroy();
          global.openGameOverScreen(summary);
        }
      }, 950);
    }

    _spawnFloatingText(x, y, text, color, size = 16) {
      this.floatingTexts.push({ x, y, text, color, size, life: 1.0, maxLife: 1.0 });
    }

    _renderTopQueue() {
      const qBar = document.getElementById('isekai-turn-queue');
      if (!qBar) return;
      const ordered = this._allLivingUnits().slice(0, 8);
      const chips = ordered.map((u, idx) => {
        const isCur = idx === 0;
        const sideCls = u.side === 'ally' ? 'is-ally' : 'is-enemy';
        const portrait = (u.animator && u.animator.entry && u.animator.entry.portrait) || 'assets/sprites/heroes/hero_swordsman.png';
        return `<div class="itq-chip ${sideCls} ${isCur ? 'active' : ''}" title="${esc(u.name)}">
          <img src="${esc(portrait)}?v=isekai_curated_v1" alt="">
          <span>${isCur ? 'NOW' : (u.side === 'ally' ? u.classDef.roleTag.replace(/[\[\]]/g, '').slice(0, 3) : 'FOE')}</span>
        </div>`;
      }).join('');
      const synBadge = this.synergyActive
        ? `<div class="itq-synergy-pill">สมดุลปาร์ตี้ Isekai: ATK/DEF/HP +10%</div>`
        : '';
      qBar.innerHTML = `
        <div class="itq-row">
          <span class="itq-round">TURN ${this.round}</span>
          <div class="itq-chips">${chips}</div>
          <button type="button" class="rpg-btn rpg-btn-danger itq-exit-btn" onclick="if(window.BoomZGame) window.BoomZGame.destroy(); if(typeof showScreen==='function') showScreen('screen-lobby');">ออก</button>
        </div>
        ${synBadge}
      `;
    }

    _renderSkillDeck() {
      const deck = document.getElementById('isekai-skill-deck');
      if (!deck) return;
      const me = this.allies[0];
      const active = this.activeUnit;
      const myTurn = Boolean(active && active.isPlayer && !this.isBusy && this.status === 'active');
      if (!me) return;

      const skillsHtml = me.classDef.skills.map((s) => {
        const isUlt = Boolean(s.isUltimate);
        const locked = !myTurn || (s.mpCost && me.mp < s.mpCost) || (isUlt && me.rage < 100);
        const costLabel = isUlt ? `RAGE ${me.rage}/100` : (s.mpCost > 0 ? `${s.mpCost} MP` : '+20 MP');
        return `
          <button type="button" class="isk-btn ${isUlt ? 'is-ult' : ''} ${locked ? 'is-locked' : ''}"
            ${locked ? 'disabled' : ''}
            onclick="if(window.BoomZGame && window.BoomZGame.triggerPlayerSkill) window.BoomZGame.triggerPlayerSkill('${esc(s.id)}')"
            title="${esc(s.desc)}">
            <span class="isk-key">${s.key}</span>
            <img src="${esc(s.icon)}?v=isekai_curated_v1" alt="">
            <span class="isk-name">${esc(s.name)}</span>
            <span class="isk-cost">${costLabel}</span>
          </button>
        `;
      }).join('');

      const turnHint = myTurn
        ? `เทิร์นของคุณ (${me.classDef.roleTag}) — คลิกศัตรู/เพื่อนเพื่อเลือกเป้า แล้วกดสกิล!`
        : (active ? `กำลังดำเนินการ: ${active.name}...` : 'เตรียมพร้อม...');

      deck.innerHTML = `
        <div class="isk-hero-meta">
          <img src="${esc(me.portraitUrl || me.classDef.portrait)}" alt="" class="isk-hero-ava">
          <div class="isk-hero-bars">
            <div class="isk-hero-name">${esc(me.name)} <span style="color:${me.classDef.color};">${me.classDef.roleTag}</span></div>
            <div class="isk-bar hp"><div style="width:${Math.round((me.hp / Math.max(1, me.maxHp)) * 100)}%"></div><span>HP ${me.hp}/${me.maxHp}</span></div>
            <div class="isk-bar mp"><div style="width:${Math.round((me.mp / Math.max(1, me.maxMp)) * 100)}%"></div><span>MP ${me.mp}/${me.maxMp}</span></div>
            <div class="isk-bar rage"><div style="width:${Math.round((me.rage / 100) * 100)}%"></div><span>RAGE ${me.rage}/100</span></div>
          </div>
        </div>
        <div class="isk-center">
          <div class="isk-turn-hint">${esc(turnHint)}</div>
          <div class="isk-skills-row">${skillsHtml}</div>
        </div>
      `;
    }

    _loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      this.allies.forEach((u) => u.animator.update(dt));
      this.enemies.forEach((u) => u.animator.update(dt));
      this.vfxList.forEach((v) => v.update(dt));
      this.vfxList = this.vfxList.filter((v) => !v.done);
      this.floatingTexts.forEach((ft) => { ft.life -= dt; ft.y -= dt * 34; });
      this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);

      this._render();
      this.rafId = requestAnimationFrame(this._loop);
    }

    _render() {
      const ctx = this.ctx;
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      if (this.screenShake > 0.2) {
        ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
      }

      // 1. Background stage art
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#130b29');
      bgGrad.addColorStop(1, '#261442');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      const bgImg = global.getCuratedImage ? global.getCuratedImage(this.stageBg) : null;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, 0, 0, W, H);
      }

      // Subtle arena floor band so characters stand grounded cleanly
      const floorGrad = ctx.createLinearGradient(0, 360, 0, H);
      floorGrad.addColorStop(0, 'rgba(10, 6, 22, 0.05)');
      floorGrad.addColorStop(1, 'rgba(10, 6, 22, 0.62)');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, 360, W, H - 360);

      // 2. Draw all units sorted by Y (depth order)
      const all = [...this.allies, ...this.enemies].sort((a, b) => a.y - b.y);
      all.forEach((u) => this._drawUnit(ctx, u));

      // 3. VFX layer
      this.vfxList.forEach((v) => v.draw(ctx));

      // 4. Floating damage/heal/status text
      this.floatingTexts.forEach((ft) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, ft.life * 1.4));
        ctx.font = `900 ${ft.size}px "Kanit", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000';
        ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });

      ctx.restore();
    }

    _drawUnit(ctx, u) {
      const dead = u.hp <= 0;
      const isTurn = this.activeUnit && this.activeUnit.id === u.id && !dead;
      const isTarget = !dead && ((u.side === 'enemy' && u.id === this.selectedEnemyId) || (u.side === 'ally' && u.id === this.selectedAllyId));

      // Ground shadow
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(u.x, u.y + 2, u.isBoss ? 72 : 34, u.isBoss ? 18 : 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Active turn / Target ring on ground (clean ground indicator, NO big obscuring aura)
      if (isTurn || isTarget) {
        ctx.strokeStyle = isTurn ? '#facc15' : (u.side === 'enemy' ? '#ef4444' : '#4ade80');
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(u.x, u.y + 2, u.isBoss ? 80 : 40, u.isBoss ? 22 : 12, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Draw frame-accurate animated sprite (flipX for right-side enemies)
      u.animator.draw(ctx, u.x, u.y, {
        scale: u.scale,
        flipX: u.side === 'enemy',
        alpha: dead ? 0.35 : 1,
      });

      if (dead) return;

      // Overhead Name + Role + HP bar
      const topY = u.y - (u.isBoss ? 195 : 112);
      const barW = u.isBoss ? 150 : 86;
      const pct = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));

      ctx.save();
      ctx.font = '800 12px "Kanit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(u.name, u.x + 1, topY - 7);
      ctx.fillStyle = u.side === 'ally' ? '#fde047' : '#fecaca';
      ctx.fillText(u.name, u.x, topY - 8);

      // HP track
      ctx.fillStyle = 'rgba(10, 6, 20, 0.85)';
      ctx.fillRect(u.x - barW / 2, topY, barW, 9);
      ctx.fillStyle = u.side === 'ally' ? '#22c55e' : '#ef4444';
      ctx.fillRect(u.x - barW / 2 + 1, topY + 1, Math.round((barW - 2) * pct), 7);
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 1;
      ctx.strokeRect(u.x - barW / 2, topY, barW, 9);

      // Status pills
      const tags = [];
      if (u.statuses.taunt > 0) tags.push('TAUNT');
      if (u.statuses.shield > 0) tags.push('SHIELD');
      if (u.statuses.atkUp > 0) tags.push('ATK+');
      if (u.statuses.burn > 0) tags.push('BURN');
      if (u.statuses.frozen > 0) tags.push('FROZEN');
      if (tags.length) {
        ctx.font = '800 10px "Kanit", sans-serif';
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText(tags.join(' • '), u.x, topY + 21);
      }
      ctx.restore();
    }
  }

  // Wire all entry points to the new Turn-Based Isekai RPG Engine
  function launchIsekaiBattle(opts) {
    if (global.BoomZGame && typeof global.BoomZGame.destroy === 'function') {
      global.BoomZGame.destroy();
    }
    if (typeof global.showScreen === 'function') global.showScreen('screen-game');
    const eng = new IsekaiTurnBattle(opts);
    global.BoomZGame = eng;
    eng.start();
    return eng;
  }

  global.IsekaiTurnBattle = IsekaiTurnBattle;
  global.startDungeonBattle = function (dungeon, difficulty, character = {}, equipped = {}, allies = []) {
    return launchIsekaiBattle({ mode: 'dungeon', dungeon, difficulty: difficulty || 'normal', character, allies });
  };
  global.startSandboxBattle = function (character = {}) {
    return launchIsekaiBattle({
      mode: 'sandbox',
      difficulty: 'normal',
      character,
      dungeon: { id: 'slime_forest', name: 'ฝึกซ้อมปาร์ตี้ Isekai', stageBg: 'assets/pve_stages/stage_elder_forest.png' },
    });
  };
  global.startTeamBattle = function (opts = {}) {
    const myChar = (global.LobbyState && global.LobbyState.character) || {};
    const myId = Number(opts.myId || opts.myUserId || myChar.id || myChar.user_id || 1);
    const redTeam = Array.isArray(opts.redTeam) ? opts.redTeam : (opts.teams && opts.teams.red) || [];
    const blueTeam = Array.isArray(opts.blueTeam) ? opts.blueTeam : (opts.teams && opts.teams.blue) || [];
    const inBlue = blueTeam.some((u) => Number(u.char_id || u.user_id || u.id) === myId || u.is_me);
    const myTeam = inBlue ? blueTeam : redTeam;
    const enemyTeam = inBlue ? redTeam : blueTeam;
    const allies = myTeam.filter((u) => !(Number(u.char_id || u.user_id || u.id) === myId || u.is_me));
    return launchIsekaiBattle({
      mode: 'team_battle',
      myTeamKey: inBlue ? 'blue' : 'red',
      character: myChar,
      allies,
      enemyTeam,
      stageBg: 'assets/pve_stages/stage_sky_citadel.png',
      onMatchEnd: opts.onMatchEnd || null,
    });
  };

  // Hero Class & 61-Skin Wardrobe Modal (Zero-Scroll with Pagination)
  let skinWardrobeTab = 'class';
  let skinWardrobePage = 1;

  global.setSkinWardrobePage = function (p) {
    skinWardrobePage = Math.max(1, parseInt(p, 10) || 1);
    renderHeroSkinWardrobeBody();
  };

  function renderHeroSkinWardrobeBody() {
    const body = document.getElementById('icm-body-content');
    const pager = document.getElementById('icm-skin-pager');
    const tabs = document.querySelectorAll('#isekai-class-modal .icm-tab-btn');
    if (!body) return;
    tabs.forEach((t) => t.classList.toggle('active', t.dataset.tab === skinWardrobeTab));

    const HC = global.HeroConfig;
    const ch = (global.LobbyState && global.LobbyState.character) || {};
    const curCls = HC.normalizeClass(ch.hero_class || ch.class_type || 'swordsman');
    const curSkin = ch.hero_skin || ('hero_' + curCls);

    if (skinWardrobeTab === 'class') {
      if (pager) pager.innerHTML = '';
      body.innerHTML = `<div class="icm-grid">${HC.CLASS_ORDER.map((cid) => {
        const c = HC.HERO_CLASSES[cid];
        const active = cid === curCls;
        return `
          <button type="button" class="icm-card ${active ? 'active' : ''}" data-cid="${cid}" style="border-color:${active ? '#facc15' : 'rgba(212,175,55,0.4)'};">
            <img src="${esc(c.portrait)}" alt="${esc(c.nameTh)}">
            <div class="icm-role" style="color:${c.color};">${c.roleTag}</div>
            <div class="icm-name">${esc(c.nameTh)}</div>
            <div class="icm-desc">${esc(c.desc)}</div>
          </button>`;
      }).join('')}</div>`;
      body.querySelectorAll('.icm-card[data-cid]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const cid = btn.dataset.cid;
          try {
            const res = await fetch('api/character.php?action=change_class', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({ hero_class: cid, hero_skin: curSkin.startsWith('skin_') ? curSkin : ('hero_' + cid) }),
            });
            const data = await res.json();
            if (!res.ok || !data.ok) throw new Error(data.error || 'เปลี่ยนอาชีพไม่สำเร็จ');
            if (global.LobbyState && global.LobbyState.character) {
              global.LobbyState.character.hero_class = cid;
              if (!curSkin.startsWith('skin_')) global.LobbyState.character.hero_skin = 'hero_' + cid;
            }
            if (typeof global.refreshCharacterHUD === 'function') await global.refreshCharacterHUD();
            if (typeof global.renderInventoryModal === 'function') global.renderInventoryModal();
            renderHeroSkinWardrobeBody();
            if (typeof global.showGameAlert === 'function') {
              global.showGameAlert('เปลี่ยนอาชีพสำเร็จ', `เปลี่ยนอาชีพเป็น ${HC.getClass(cid).nameTh} (${HC.getClass(cid).roleTag}) แล้ว!`, 'info');
            }
          } catch (err) {
            if (typeof global.showGameAlert === 'function') global.showGameAlert('เปลี่ยนอาชีพไม่สำเร็จ', err.message, 'error');
          }
        });
      });
      return;
    }

    // Tab 2: Curated Hero Skins (10 per page, 5x2 grid)
    const skinsObj = (global.ASSET_MANIFEST && global.ASSET_MANIFEST.skins) || {};
    const allSkins = [
      { id: 'hero_' + curCls, name: 'ชุดพื้นฐาน (' + HC.getClass(curCls).nameTh + ')', rarity: 'common', portrait: HC.getClass(curCls).portrait },
      ...Object.values(skinsObj),
    ];
    const PER_PAGE = 10;
    const totalPages = Math.max(1, Math.ceil(allSkins.length / PER_PAGE));
    if (skinWardrobePage > totalPages) skinWardrobePage = totalPages;
    const slice = allSkins.slice((skinWardrobePage - 1) * PER_PAGE, skinWardrobePage * PER_PAGE);

    const rCol = { legendary: '#facc15', epic: '#c084fc', rare: '#38bdf8', common: '#cbd5e1' };
    body.innerHTML = `<div class="icm-grid">${slice.map((sk) => {
      const active = sk.id === curSkin;
      const col = rCol[sk.rarity] || '#cbd5e1';
      return `
        <button type="button" class="icm-card ${active ? 'active' : ''}" data-skin="${esc(sk.id)}" style="border-color:${active ? '#facc15' : col + '77'};">
          <img src="${esc(sk.portrait)}?v=isekai_skins_v1" alt="${esc(sk.name)}">
          <div class="icm-role" style="color:${col}; text-transform:uppercase;">${esc(sk.rarity || 'skin')}</div>
          <div class="icm-name" style="font-size:10.5px;">${esc(sk.name)}</div>
        </button>`;
    }).join('')}</div>`;

    if (pager && typeof global.renderPaginationBar === 'function') {
      pager.innerHTML = global.renderPaginationBar(skinWardrobePage, totalPages, 'setSkinWardrobePage');
    }

    body.querySelectorAll('.icm-card[data-skin]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const skId = btn.dataset.skin;
        try {
          const res = await fetch('api/character.php?action=change_skin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ hero_skin: skId }),
          });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || 'เปลี่ยนสกินไม่สำเร็จ');
          if (global.LobbyState && global.LobbyState.character) {
            global.LobbyState.character.hero_skin = skId;
          }
          if (typeof global.refreshCharacterHUD === 'function') await global.refreshCharacterHUD();
          if (typeof global.renderInventoryModal === 'function') global.renderInventoryModal();
          renderHeroSkinWardrobeBody();
        } catch (err) {
          if (typeof global.showGameAlert === 'function') global.showGameAlert('เปลี่ยนสกินไม่สำเร็จ', err.message, 'error');
        }
      });
    });
  }

  global.openClassChangeModal = function (initialTab = 'class') {
    const existing = document.getElementById('isekai-class-modal');
    if (existing) existing.remove();
    if (!global.HeroConfig) return;
    skinWardrobeTab = initialTab === 'skins' ? 'skins' : 'class';
    skinWardrobePage = 1;

    const overlay = document.createElement('div');
    overlay.id = 'isekai-class-modal';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(8,4,18,0.84);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:14px;';
    overlay.innerHTML = `
      <div class="icm-box">
        <div class="icm-head">
          <div style="display:flex;align-items:center;gap:8px;">
            <strong>อาชีพ &amp; คลังสกินผู้กล้า Isekai</strong>
            <button type="button" class="rpg-btn rpg-btn-gold icm-tab-btn" data-tab="class" style="padding:4px 10px;font-size:11px;">เลือกอาชีพ (5 สาย)</button>
            <button type="button" class="rpg-btn rpg-btn-azure icm-tab-btn" data-tab="skins" style="padding:4px 10px;font-size:11px;">คลังสกิน (Hero Skins)</button>
          </div>
          <button type="button" class="icm-close">×</button>
        </div>
        <div id="icm-body-content"></div>
        <div id="icm-skin-pager" style="margin-top:8px;display:flex;justify-content:center;"></div>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.querySelector('.icm-close')?.addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
    overlay.querySelectorAll('.icm-tab-btn').forEach((t) => {
      t.addEventListener('click', () => {
        skinWardrobeTab = t.dataset.tab;
        skinWardrobePage = 1;
        renderHeroSkinWardrobeBody();
      });
    });
    renderHeroSkinWardrobeBody();
  };
})(typeof window !== 'undefined' ? window : globalThis);
