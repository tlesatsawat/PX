/**
 * Pixel Legends Online — 2D Side-Scrolling DDTank-Style Move & Skill Tactical RPG
 * - Flat/Sloped 2D Ground Heightmap (All heroes & enemies stand grounded on terrain)
 * - Free Left/Right Walking (A/D, Arrow Keys, & Touch/Mouse Hold Buttons) using Energy 100/100
 * - Range-Aware 5-Skill Command Deck (Melee <= 160px / Ranged <= 720px / AoE / Party Buff)
 * - Dynamic Side-Scrolling Camera following active unit & ranged projectiles
 * - Pass Turn (PASS) button reduces Delay for faster next turn
 */
(function (global) {
  'use strict';

  const VIEW_W = 1280;
  const VIEW_H = 720;
  const WORLD_W = 1600;
  const WALK_SPEED = 225;       // px/sec
  const ENERGY_PER_100PX = 20;  // 100 Energy = ~500px movement per turn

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

  /** Smooth DDTank-style 2D ground slope heightmap across WORLD_W (1600px). */
  function getGroundY(x) {
    const cx = Math.max(0, Math.min(WORLD_W, Number(x) || 0));
    const slope = Math.sin(cx * 0.0055) * 18 + Math.cos(cx * 0.011) * 7;
    return Math.round(582 + slope);
  }

  function getSkillRangeMeta(skill, heroClass) {
    if (skill.target === 'ally_all' || skill.target === 'ally_single') {
      return { kind: 'buff', label: 'ทีม', maxRange: 9999, color: '#4ade80' };
    }
    if (skill.target === 'enemy_all') {
      return { kind: 'aoe', label: 'หมู่', maxRange: 850, color: '#c084fc' };
    }
    if (heroClass === 'mage' || heroClass === 'support') {
      return { kind: 'ranged', label: 'ระยะไกล', maxRange: 720, color: '#38bdf8' };
    }
    return { kind: 'melee', label: 'ประชิด', maxRange: 175, color: '#fbbf24' };
  }

  class IsekaiTurnBattle {
    constructor(opts = {}) {
      this.opts = opts;
      this.mode = opts.mode || 'dungeon';
      this.dungeon = opts.dungeon || null;
      this.difficulty = opts.difficulty || 'normal';
      this.onMatchEnd = typeof opts.onMatchEnd === 'function' ? opts.onMatchEnd : null;
      this.stageBg = (opts.dungeon && opts.dungeon.stageBg) || opts.stageBg || 'assets/pve_stages/stage_elder_forest.png';

      this.allies = [];
      this.enemies = [];
      this.projectiles = [];
      this.vfxList = [];
      this.floatingTexts = [];
      this.rangeWarningTimer = 0;
      this.rangeWarningTarget = null;
      this.round = 1;
      this.status = 'active';
      this.winnerSide = null;
      this.activeUnit = null;
      this.selectedEnemyId = null;
      this.selectedAllyId = null;
      this.isBusy = false;
      this.screenShake = 0;
      this.synergyActive = false;
      this.totalDamageDealt = 0;
      this.totalHealDone = 0;

      // Side-scrolling camera (0 .. WORLD_W - VIEW_W)
      this.camX = 0;
      this.targetCamX = 0;

      // Movement state
      this.moveDir = 0; // -1 left, 0 idle, 1 right
      this.keysDown = Object.create(null);
      this.walkAnimTask = null; // { unit, targetX, onArrive }

      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.rafId = null;
      this.lastTime = performance.now();
      this.timers = [];

      this._onCanvasClick = this._onCanvasClick.bind(this);
      this._onKeyDown = this._onKeyDown.bind(this);
      this._onKeyUp = this._onKeyUp.bind(this);
      this._loop = this._loop.bind(this);
    }

    start() {
      if (!this.canvas || !this.ctx) return;
      this.canvas.width = VIEW_W;
      this.canvas.height = VIEW_H;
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
      this.moveDir = 0;
      if (this.canvas) this.canvas.removeEventListener('click', this._onCanvasClick);
      global.removeEventListener('keydown', this._onKeyDown);
      global.removeEventListener('keyup', this._onKeyUp);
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
      const existingClasses = [myClass, ...rawAllies.map((a) => HC.normalizeClass(a.hero_class || a.class_type || a.cls))];
      const needCount = Math.max(0, 3 - rawAllies.length);
      HC.pickMissingClasses(existingClasses, needCount).forEach((clsId, idx) => {
        rawAllies.push(HC.makeSmartBotMember(clsId, Number(myChar.level || 15), Number(st.combat_power || 50000), idx));
      });

      const allAllyClasses = [myClass, ...rawAllies.map((a) => HC.normalizeClass(a.hero_class || a.class_type || a.cls))];
      this.synergyActive = HC.hasPartySynergy(allAllyClasses);
      const synMult = this.synergyActive ? 1.10 : 1.0;

      const allSkinKeys = (global.ASSET_MANIFEST && global.ASSET_MANIFEST.skins) ? Object.keys(global.ASSET_MANIFEST.skins) : [];
      const makeHeroUnit = (id, name, level, clsId, isPlayer, hp, atk, def, startX, explicitSkin = '') => {
        const cDef = HC.getClass(clsId);
        const maxHp = Math.round(hp * synMult);
        const skinKey = explicitSkin || (!isPlayer && allSkinKeys.length ? allSkinKeys[Math.floor(Math.random() * allSkinKeys.length)] : '');
        const hasSkin = Boolean(skinKey && global.ASSET_MANIFEST && global.ASSET_MANIFEST.skins && global.ASSET_MANIFEST.skins[skinKey]);
        const animator = hasSkin ? new global.SpriteAnimator('skins', skinKey) : new global.SpriteAnimator('heroes', cDef.heroKey);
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
          energy: 100,
          maxEnergy: 100,
          atk: Math.round(atk * synMult),
          def: Math.round(def * synMult),
          spd: cDef.baseStats.spd,
          crit: cDef.baseStats.crit,
          delay: Math.max(50, 1000 - cDef.baseStats.spd * 4),
          statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
          animator,
          scale: 1.35,
          facing: 1, // 1 = right, -1 = left
          x: startX,
          y: getGroundY(startX),
          walkBob: 0,
        };
      };

      // Place all 4 allies strictly ON THE GROUND PLANE (left side, spaced horizontally)
      const allyStartXs = [430, 325, 225, 130];
      const units = [
        makeHeroUnit('ally_0', myChar.name || 'ผู้กล้า', myChar.level || 1, myClass, true, playerBaseHp, playerBaseAtk, playerBaseDef, allyStartXs[0], myChar.hero_skin || ''),
      ];
      rawAllies.slice(0, 3).forEach((a, i) => {
        const clsId = HC.normalizeClass(a.hero_class || a.class_type || a.cls || 'swordsman');
        const cDef = HC.getClass(clsId);
        const scaleHp = Math.round(playerBaseHp * (cDef.roleGroup === 'tank' ? 1.15 : 0.85));
        const scaleAtk = Math.round(playerBaseAtk * (cDef.roleGroup === 'dps' ? 0.92 : 0.72));
        const scaleDef = Math.round(playerBaseDef * (cDef.roleGroup === 'tank' ? 1.2 : 0.85));
        units.push(makeHeroUnit('ally_' + (i + 1), a.name || cDef.nameTh, a.level || myChar.level || 1, clsId, false, scaleHp, scaleAtk, scaleDef, allyStartXs[i + 1]));
      });
      this.allies = units;

      // Active Battle Pet Companion (64x64 animated sprite sheet following player)
      const activePet = (global.LobbyState && global.LobbyState.activePet) || (myChar && myChar.active_pet) || null;
      const petManifest = (global.ASSET_MANIFEST && global.ASSET_MANIFEST.pets) || {};
      const petKeys = Object.keys(petManifest);
      let petKey = activePet && activePet.sprite_key && petManifest[activePet.sprite_key]
        ? activePet.sprite_key
        : (petKeys.includes('mythical_phoenix') ? 'mythical_phoenix' : (petKeys[0] || ''));
      if (petKey) {
        this.battlePet = {
          name: (activePet && activePet.name) || 'สัตว์เลี้ยงคู่ใจ',
          key: petKey,
          x: allyStartXs[0] - 58,
          y: getGroundY(allyStartXs[0] - 58),
          cooldown: 0,
          animator: new global.SpriteAnimator('pets', petKey),
        };
      }
      this.ultimatesUsed = 0;
      this._lastStepSfx = 0;

      // Build Enemy Team strictly ON THE GROUND PLANE (right side, spaced horizontally)
      const diffMult = this.difficulty === 'heroic' ? 1.55 : (this.difficulty === 'hard' ? 1.25 : (this.difficulty === 'easy' ? 0.75 : 1.0));
      if (this.mode === 'sandbox') {
        const dummyHp = 999999;
        const dx = 820;
        this.enemies = [{
          id: 'sandbox_dummy',
          side: 'enemy',
          isBoss: true,
          isDummy: true,
          name: 'หุ่นฟางฝึกซ้อมอมตะ (Training Dummy)',
          level: 99,
          heroClass: 'tank',
          classDef: HC.getClass('tank'),
          hp: dummyHp,
          maxHp: dummyHp,
          mp: 0,
          maxMp: 100,
          rage: 0,
          maxRage: 100,
          energy: 0,
          maxEnergy: 100,
          atk: 10,
          def: Math.round(playerBaseDef * 0.5),
          spd: 40,
          crit: 0,
          delay: 9999,
          statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
          animator: new global.SpriteAnimator('monsters', 'monster_mushroom'),
          scale: 1.75,
          facing: -1,
          x: dx,
          y: getGroundY(dx),
          walkBob: 0,
        }];
      } else if (this.mode === 'team_battle' && Array.isArray(this.opts.enemyTeam) && this.opts.enemyTeam.length > 0) {
        const enemyXs = [920, 1045, 1170, 1295];
        const enemyClasses = HC.pickMissingClasses([], Math.min(4, Math.max(1, this.opts.enemyTeam.length)));
        this.enemies = this.opts.enemyTeam.slice(0, 4).map((e, idx) => {
          const clsId = HC.normalizeClass(e.hero_class || e.class_type || enemyClasses[idx] || 'swordsman');
          const cDef = HC.getClass(clsId);
          const maxHp = Math.round(playerBaseHp * (cDef.roleGroup === 'tank' ? 1.05 : 0.82));
          const ex = enemyXs[idx] || 1100;
          const sk = allSkinKeys.length ? allSkinKeys[(idx * 7 + 3) % allSkinKeys.length] : '';
          const animator = sk ? new global.SpriteAnimator('skins', sk) : new global.SpriteAnimator('heroes', cDef.heroKey);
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
            energy: 100,
            maxEnergy: 100,
            atk: Math.round(playerBaseAtk * 0.78),
            def: Math.round(playerBaseDef * 0.8),
            spd: Math.max(85, cDef.baseStats.spd - 4),
            crit: cDef.baseStats.crit,
            delay: Math.max(80, 1000 - cDef.baseStats.spd * 4 + 30),
            statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
            animator,
            scale: 1.35,
            facing: -1,
            x: ex,
            y: getGroundY(ex),
            walkBob: 0,
          };
        });
      } else {
        const dId = (this.dungeon && this.dungeon.id) || 'slime_forest';
        const ds = global.DungeonDataStore;
        const plan = (this.dungeon && Array.isArray(this.dungeon.waves) && this.dungeon.waves.length && this.dungeon.bossKey)
          ? {
              bossKey: this.dungeon.bossKey,
              bossName: this.dungeon.bossName || this.dungeon.name,
              stageBg: this.dungeon.stageBg || this.stageBg,
              waves: this.dungeon.waves,
            }
          : (ds && typeof ds.getDungeonWavePlan === 'function' ? ds.getDungeonWavePlan(dId) : {
              bossKey: BOSS_MAP_BY_DUNGEON[dId] || CURATED_BOSS_KEYS[0],
              bossName: (this.dungeon && this.dungeon.name) || 'ราชาสไลม์ปีศาจ',
              stageBg: 'assets/pve_stages/stage_elder_forest.png',
              waves: [{ label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: BOSS_MAP_BY_DUNGEON[dId] || CURATED_BOSS_KEYS[0], name: 'บอสใหญ่', isBoss: true, hpMul: 2.6 }] }],
            });

        this.stageBg = plan.stageBg || this.stageBg;
        this.bossName = plan.bossName || 'บอสใหญ่';
        this.waves = plan.waves || [];
        this.currentWave = 0;
        this._waveBase = {
          playerBaseHp,
          playerBaseAtk,
          playerBaseDef,
          diffMult,
          charLevel: Number(myChar.level || 15),
        };
        this._spawnWave(0);
      }

      this.selectedEnemyId = this.enemies[0] ? this.enemies[0].id : null;
      this.selectedAllyId = this.allies[0] ? this.allies[0].id : null;
    }

    _spawnWave(waveIdx) {
      const HC = global.HeroConfig;
      const wDef = this.waves[waveIdx] || this.waves[this.waves.length - 1];
      const cfg = this._waveBase || { playerBaseHp: 2000, playerBaseAtk: 220, playerBaseDef: 100, diffMult: 1.0, charLevel: 15 };
      const list = (wDef && Array.isArray(wDef.enemies)) ? wDef.enemies : [];
      const baseAtk = Math.round(cfg.playerBaseAtk * 0.86 * cfg.diffMult);
      const baseDef = Math.round(cfg.playerBaseDef * 0.85 * cfg.diffMult);
      const slotXs = [860, 1000, 1145, 1280];

      this.enemies = list.map((spec, idx) => {
        const isBoss = Boolean(spec.isBoss);
        const cat = isBoss ? 'bosses' : 'monsters';
        const key = spec.key || (isBoss ? 'boss_demon_slime' : 'monster_goblin');
        const hp = Math.max(250, Math.round(cfg.playerBaseHp * Number(spec.hpMul || (isBoss ? 2.6 : 0.85)) * cfg.diffMult));
        const ex = isBoss ? Math.max(1080, slotXs[Math.min(idx, slotXs.length - 1)]) : (slotXs[idx % slotXs.length] || 960);
        const clsId = isBoss ? 'swordsman' : (idx % 2 === 0 ? 'assassin' : 'tank');
        return {
          id: `w${waveIdx}_enemy_${idx}`,
          side: 'enemy',
          isBoss,
          isDead: false,
          name: spec.name || (isBoss ? this.bossName : 'มอนสเตอร์'),
          level: cfg.charLevel + (isBoss ? 3 : waveIdx),
          heroClass: clsId,
          classDef: HC.getClass(clsId),
          hp,
          maxHp: hp,
          mp: isBoss ? 100 : 60,
          maxMp: 100,
          rage: 0,
          maxRage: 100,
          energy: 100,
          maxEnergy: 100,
          atk: Math.round(baseAtk * (isBoss ? 1.05 : 0.65)),
          def: Math.round(baseDef * (isBoss ? 1.0 : 0.7)),
          spd: isBoss ? 98 : (92 + (idx % 3) * 6),
          crit: isBoss ? 15 : 10,
          delay: 560 + idx * 75,
          statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
          animator: new global.SpriteAnimator(cat, key),
          scale: isBoss ? 1.32 : 1.35,
          facing: -1,
          x: ex,
          y: getGroundY(ex),
          walkBob: 0,
        };
      });
      this.selectedEnemyId = this.enemies[0] ? this.enemies[0].id : null;
    }

    _showWaveBanner(text, isBoss = false) {
      const old = document.getElementById('isekai-wave-banner');
      if (old) old.remove();
      const sg = document.getElementById('screen-game') || document.body;
      const el = document.createElement('div');
      el.id = 'isekai-wave-banner';
      el.className = `isekai-wave-banner ${isBoss ? 'is-boss' : ''}`;
      el.textContent = text;
      sg.appendChild(el);
      this._schedule(() => { if (el && el.parentNode) el.remove(); }, 1650);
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
      global.addEventListener('keyup', this._onKeyUp);
    }

    setWalkDirection(dir) {
      this.moveDir = dir;
    }

    _onKeyDown(e) {
      if (this.status !== 'active') return;
      const k = String(e.key || '');
      this.keysDown[k.toLowerCase()] = true;
      if (k === 'ArrowLeft' || k.toLowerCase() === 'a') {
        this.moveDir = -1;
        return;
      }
      if (k === 'ArrowRight' || k.toLowerCase() === 'd') {
        this.moveDir = 1;
        return;
      }
      if (this.isBusy || !this.activeUnit || !this.activeUnit.isPlayer) return;
      if (['1', '2', '3', '4', '5'].includes(k)) {
        const skill = this.activeUnit.classDef.skills[Number(k) - 1];
        if (skill) this.triggerPlayerSkill(skill.id);
      } else if (k.toLowerCase() === 'p') {
        this.passTurn();
      }
    }

    _onKeyUp(e) {
      const k = String(e.key || '').toLowerCase();
      delete this.keysDown[k];
      if (!this.keysDown['a'] && !this.keysDown['arrowleft'] && !this.keysDown['d'] && !this.keysDown['arrowright']) {
        this.moveDir = 0;
      } else if (this.keysDown['a'] || this.keysDown['arrowleft']) {
        this.moveDir = -1;
      } else if (this.keysDown['d'] || this.keysDown['arrowright']) {
        this.moveDir = 1;
      }
    }

    _onCanvasClick(e) {
      if (this.status !== 'active') return;
      const rect = this.canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * VIEW_W + this.camX;
      const my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * VIEW_H;

      for (const en of this.enemies) {
        if (en.hp <= 0) continue;
        const hitR = en.isBoss ? 100 : 58;
        if (Math.hypot(mx - en.x, my - (en.y - 52)) <= hitR) {
          const taunter = this.enemies.find((u) => u.hp > 0 && u.statuses.taunt > 0);
          this.selectedEnemyId = taunter ? taunter.id : en.id;
          this._spawnFloatingText(en.x, en.y - 125, 'LOCKED', '#fde047', 13);
          this._renderSkillDeck();
          return;
        }
      }
      for (const al of this.allies) {
        if (al.hp <= 0) continue;
        if (Math.hypot(mx - al.x, my - (al.y - 46)) <= 55) {
          this.selectedAllyId = al.id;
          this._spawnFloatingText(al.x, al.y - 115, 'ALLY', '#4ade80', 13);
          this._renderSkillDeck();
          return;
        }
      }
    }

    _livingAllies() { return this.allies.filter((u) => !u.isDead && Number(u.hp) > 0); }
    _livingEnemies() { return this.enemies.filter((u) => !u.isDead && Number(u.hp) > 0); }
    _allLivingUnits() { return [...this._livingAllies(), ...this._livingEnemies()].sort((a, b) => a.delay - b.delay); }

    /**
     * Centralized Battle State Evaluator:
     * 1. Marks hp <= 0 units as isDead = true and removes them from the live turn queue.
     * 2. Updates the top Turn Order bar immediately so dead FOE chips never linger.
     * 3. Triggers Victory / Defeat immediately when either side has 0 living units.
     * Returns true if the battle has ended.
     */
    evaluateBattleState() {
      if (this.status !== 'active') return true;
      const syncUnit = (u) => {
        const hpNum = Math.max(0, Math.round(Number(u.hp) || 0));
        u.hp = hpNum;
        if (hpNum <= 0) {
          if (!u.isDead) {
            u.isDead = true;
            if (u.animator && u.animator.currentAnim !== 'death') {
              u.animator.play('death', { loop: false });
            }
          }
        } else {
          u.isDead = false;
        }
      };
      this.allies.forEach(syncUnit);
      this.enemies.forEach(syncUnit);

      const aliveAllies = this._livingAllies();
      const aliveEnemies = this._livingEnemies();
      this.turnQueue = [...aliveAllies, ...aliveEnemies].sort((a, b) => a.delay - b.delay);
      this._renderTopQueue();

      if (aliveEnemies.length === 0) {
        // Multi-Wave Progression: if more waves remain, advance to next wave instead of ending battle!
        if (this.mode === 'dungeon' && Array.isArray(this.waves) && this.currentWave + 1 < this.waves.length) {
          this.isBusy = true;
          this.moveDir = 0;
          this.currentWave += 1;
          const totalW = this.waves.length;
          const isFinalBoss = this.currentWave + 1 >= totalW;
          // Restore MP +25 & Energy 100/100 for surviving party members
          aliveAllies.forEach((a) => {
            a.mp = Math.min(a.maxMp, a.mp + 25);
            a.energy = a.maxEnergy;
            this._spawnFloatingText(a.x, a.y - 98, '+25 MP', '#38bdf8', 15);
          });
          this._showWaveBanner(
            isFinalBoss
              ? `WARNING! บอสใหญ่ [${this.bossName || 'BOSS'}] ปรากฏตัว!`
              : `WAVE ${this.currentWave + 1} / ${totalW} — ศัตรูระลอกใหม่บุกเข้ามาแล้ว!`,
            isFinalBoss
          );
          this._renderSkillDeck();
          this._schedule(() => {
            this._spawnWave(this.currentWave);
            this._renderTopQueue();
            this.isBusy = false;
            this._pickNextTurn();
          }, 1500);
          return true;
        }
        this.isBusy = true;
        this.moveDir = 0;
        this._renderSkillDeck();
        this._finishBattle('ally');
        return true;
      }
      if (aliveAllies.length === 0) {
        this.isBusy = true;
        this.moveDir = 0;
        this._renderSkillDeck();
        this._finishBattle('enemy');
        return true;
      }
      return false;
    }

    _focusCameraOn(x) {
      this.targetCamX = Math.max(0, Math.min(WORLD_W - VIEW_W, x - VIEW_W * 0.45));
    }

    _pickNextTurn() {
      if (this.status !== 'active') return;
      if (this.evaluateBattleState()) return;

      const livingAllies = this._livingAllies();
      const livingEnemies = this._livingEnemies();
      const ordered = this._allLivingUnits();
      if (!ordered.length) return;

      const next = ordered[0];
      const minDelay = next.delay;
      ordered.forEach((u) => { u.delay = Math.max(0, u.delay - minDelay); });
      this.activeUnit = next;
      next.energy = next.maxEnergy; // Reset walking Energy to 100/100 every turn
      this.round += 1;
      this._focusCameraOn(next.x);

      if (next.statuses.burn > 0) {
        const burnDmg = Math.max(25, Math.round(next.maxHp * 0.05));
        next.hp = Math.max(0, next.hp - burnDmg);
        next.statuses.burn -= 1;
        this._spawnFloatingText(next.x, next.y - 88, `-${burnDmg} BURN`, '#fb923c', 16);
        if (next.hp <= 0) {
          next.isDead = true;
          next.animator.play('death', { loop: false });
          if (this.evaluateBattleState()) return;
          this.isBusy = true;
          this._schedule(() => { this.isBusy = false; this._pickNextTurn(); }, 550);
          return;
        }
      }
      if (next.statuses.taunt > 0) next.statuses.taunt -= 1;
      if (next.statuses.shield > 0) next.statuses.shield -= 1;
      if (next.statuses.atkUp > 0) next.statuses.atkUp -= 1;

      if (next.statuses.frozen > 0) {
        next.statuses.frozen -= 1;
        this._spawnFloatingText(next.x, next.y - 92, 'FROZEN!', '#7dd3fc', 18);
        next.delay += Math.max(80, Math.round(10000 / Math.max(50, next.spd)));
        this.isBusy = true;
        this._renderTopQueue();
        this._renderSkillDeck();
        this._schedule(() => { this.isBusy = false; this._pickNextTurn(); }, 650);
        return;
      }

      const taunter = livingEnemies.find((e) => e.statuses.taunt > 0);
      if (taunter) this.selectedEnemyId = taunter.id;
      else if (!livingEnemies.some((e) => e.id === this.selectedEnemyId)) this.selectedEnemyId = livingEnemies[0].id;
      if (!livingAllies.some((a) => a.id === this.selectedAllyId)) this.selectedAllyId = livingAllies[0].id;

      // IMPORTANT: set isBusy BEFORE rendering the skill deck so player skills are never locked on their own turn!
      if (next.isPlayer && this.battlePet && this.battlePet.cooldown > 0) {
        this.battlePet.cooldown -= 1;
      }
      this.isBusy = !next.isPlayer;
      this._renderTopQueue();
      this._renderSkillDeck();

      if (!next.isPlayer) {
        this._schedule(() => this._executeAiTurn(next), 450);
      }
    }

    triggerPetSkill() {
      if (this.status !== 'active' || this.isBusy || !this.activeUnit || !this.activeUnit.isPlayer || !this.battlePet) return;
      if (this.battlePet.cooldown > 0) return;
      this.battlePet.cooldown = 3;
      const me = this.activeUnit;
      me.mp = Math.min(me.maxMp, me.mp + 30);
      this._livingAllies().forEach((a) => {
        a.statuses.atkUp = Math.max(a.statuses.atkUp || 0, 2);
        this.vfxList.push(new global.VfxInstance('vfx_holy_nova', a.x, a.y - 48, 1.0));
      });
      if (global.AudioEngine && typeof global.AudioEngine.playHeal === 'function') global.AudioEngine.playHeal();
      this._spawnFloatingText(this.battlePet.x, this.battlePet.y - 72, 'PET ROAR! ATK+ & +30 MP', '#f472b6', 16);
      this._renderSkillDeck();
    }

    passTurn() {
      if (this.status !== 'active' || this.isBusy || !this.activeUnit || !this.activeUnit.isPlayer) return;
      const u = this.activeUnit;
      this.isBusy = true;
      this.moveDir = 0;
      u.mp = Math.min(u.maxMp, u.mp + 15);
      // Reduced delay (65%) when passing turn
      u.delay += Math.max(55, Math.round((10000 / Math.max(50, u.spd)) * 0.65));
      this._spawnFloatingText(u.x, u.y - 105, 'PASS (+15 MP)', '#bae6fd', 15);
      this._schedule(() => {
        this.isBusy = false;
        this._pickNextTurn();
      }, 420);
    }

    _walkUnitTo(unit, destX, onArrive) {
      const clampedX = Math.max(80, Math.min(WORLD_W - 80, destX));
      if (Math.abs(clampedX - unit.x) < 12) {
        onArrive();
        return;
      }
      this.walkAnimTask = { unit, targetX: clampedX, onArrive };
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
      if (ult && unit.rage >= 100) chosen = ult;
      else if (unit.heroClass === 'support') {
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

      const taunter = enemiesOfUnit.find((e) => e.statuses.taunt > 0);
      const targetEnemy = taunter || enemiesOfUnit.slice().sort((a, b) => Math.abs(a.x - unit.x) - Math.abs(b.x - unit.x))[0];
      const lowestAlly = alliesOfUnit.slice().sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];

      const rMeta = getSkillRangeMeta(chosen, unit.heroClass);
      const dist = Math.abs(targetEnemy.x - unit.x);
      if (rMeta.kind === 'melee' && dist > rMeta.maxRange) {
        // Walk along ground toward target (up to 320px per turn)
        const dir = targetEnemy.x >= unit.x ? 1 : -1;
        const stepDist = Math.min(dist - 105, 320);
        const destX = unit.x + dir * Math.max(0, stepDist);
        this._walkUnitTo(unit, destX, () => {
          const newDist = Math.abs(targetEnemy.x - unit.x);
          if (newDist <= rMeta.maxRange + 45) {
            this._executeSkill(unit, chosen, targetEnemy, lowestAlly);
          } else {
            // Still closing in — advance turn
            unit.delay += Math.max(70, Math.round((10000 / Math.max(50, unit.spd)) * 0.75));
            this._spawnFloatingText(unit.x, unit.y - 100, 'กำลังบุกเข้าใกล้!', '#fde047', 13);
            this._schedule(() => { this.isBusy = false; this._pickNextTurn(); }, 350);
          }
        });
        return;
      }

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

      const rMeta = getSkillRangeMeta(skill, unit.heroClass);
      if (rMeta.kind === 'melee' && targetEnemy) {
        const dist = Math.abs(targetEnemy.x - unit.x);
        if (dist > rMeta.maxRange) {
          // If player has enough Energy to dash into melee range, auto-dash in!
          const neededDist = dist - (rMeta.maxRange - 25);
          const energyCost = (neededDist / 100) * ENERGY_PER_100PX;
          if (unit.energy >= energyCost && neededDist <= 380) {
            this.isBusy = true;
            this.moveDir = 0;
            const dir = targetEnemy.x >= unit.x ? 1 : -1;
            const destX = unit.x + dir * neededDist;
            this._walkUnitTo(unit, destX, () => {
              unit.energy = Math.max(0, unit.energy - energyCost);
              this._executeSkill(unit, skill, targetEnemy, targetAlly);
            });
            return;
          }
          // Otherwise show red range line warning so player walks closer with A/D or ◄/►
          this.rangeWarningTimer = 1.4;
          this.rangeWarningTarget = targetEnemy;
          this._spawnFloatingText(unit.x, unit.y - 110, `ระยะไม่ถึง! กดเดินเข้าใกล้ (ห่าง ${Math.round(dist)}px)`, '#f87171', 15);
          return;
        }
      }

      this.isBusy = true;
      this.moveDir = 0;
      this._renderSkillDeck();
      this._executeSkill(unit, skill, targetEnemy, targetAlly);
    }

    _executeSkill(caster, skill, targetEnemy, targetAlly) {
      if (targetEnemy && skill.target !== 'ally_all' && skill.target !== 'ally_single') {
        caster.facing = targetEnemy.x >= caster.x ? 1 : -1;
      }
      if (skill.mpCost) caster.mp = Math.max(0, caster.mp - skill.mpCost);
      if (skill.mpGain) caster.mp = Math.min(caster.maxMp, caster.mp + skill.mpGain);
      if (skill.rageCost) { caster.rage = 0; if (caster.isPlayer) this.ultimatesUsed = (this.ultimatesUsed || 0) + 1; }
      else if (skill.rageGain) caster.rage = Math.min(caster.maxRage, caster.rage + skill.rageGain);

      // Audio SFX sync by skill type
      if (global.AudioEngine) {
        if (skill.target === 'ally_single' || skill.target === 'ally_all') {
          if (typeof global.AudioEngine.playHeal === 'function') global.AudioEngine.playHeal();
        } else if (['mage', 'support'].includes(caster.heroClass) || skill.isUltimate) {
          if (typeof global.AudioEngine.playMagicThunder === 'function') global.AudioEngine.playMagicThunder();
        } else if (typeof global.AudioEngine.playSlash === 'function') {
          global.AudioEngine.playSlash();
        }
      }

      caster.animator.play('attack', { loop: false, onComplete: () => { if (caster.hp > 0) caster.animator.play('idle', { loop: true }); } });
      this._spawnFloatingText(caster.x, caster.y - (caster.isBoss ? 155 : 112), skill.name, '#fde047', 15);

      const enemiesOfCaster = caster.side === 'ally' ? this._livingEnemies() : this._livingAllies();
      const alliesOfCaster = caster.side === 'ally' ? this._livingAllies() : this._livingEnemies();
      const rMeta = getSkillRangeMeta(skill, caster.heroClass);

      const resolveImpact = () => {
        if (skill.target === 'ally_single' || skill.target === 'ally_all') {
          const targets = skill.target === 'ally_all' ? alliesOfCaster : [targetAlly || caster];
          targets.forEach((t) => {
            this.vfxList.push(new global.VfxInstance(skill.vfx || 'vfx_holy_heal', t.x, t.y - 48, 1.15));
            if (skill.mult > 0) {
              const healAmt = Math.round(caster.atk * skill.mult * 1.45);
              t.hp = Math.min(t.maxHp, t.hp + healAmt);
              if (caster.side === 'ally') this.totalHealDone += healAmt;
              this._spawnFloatingText(t.x, t.y - 88, `+${healAmt}`, '#4ade80', 19);
            }
            if (skill.effect === 'team_shield') {
              t.statuses.shield = 2;
              this._spawnFloatingText(t.x, t.y - 110, 'SHIELD', '#38bdf8', 13);
            }
            if (skill.effect === 'atk_up' || skill.effect === 'heal_buff') {
              t.statuses.atkUp = 2;
              this._spawnFloatingText(t.x, t.y - 110, 'ATK +25%', '#fbbf24', 13);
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
            this._focusCameraOn(t.x);
            this.vfxList.push(new global.VfxInstance(skill.vfx || 'vfx_heavy_hit', t.x, t.y - (t.isBoss ? 78 : 48), skill.isUltimate ? 1.55 : 1.15));
            const atkBuff = caster.statuses.atkUp > 0 ? 1.25 : 1.0;
            const effDef = skill.effect === 'armor_pierce' ? t.def * 0.6 : t.def;
            const critChance = (caster.crit + (skill.effect === 'crit_burst' ? 45 : 0)) / 100;
            const isCrit = Math.random() < critChance;
            const shieldMult = t.statuses.shield > 0 ? 0.70 : 1.0;
            const raw = Math.max(35, (caster.atk * atkBuff * skill.mult) - (effDef * 0.42));
            const dmg = Math.max(25, Math.round(raw * (isCrit ? 1.55 : 1.0) * shieldMult * (0.94 + Math.random() * 0.12)));

            t.hp = Math.max(0, t.hp - dmg);
            t.rage = Math.min(t.maxRage, t.rage + 15);
            caster.damageDealt = (caster.damageDealt || 0) + dmg;
            if (caster.side === 'ally') this.totalDamageDealt += dmg;
            if (isCrit || skill.isUltimate) this.screenShake = 10;

            this._spawnFloatingText(t.x, t.y - (t.isBoss ? 128 : 88), isCrit ? `CRIT -${dmg}!` : `-${dmg}`, isCrit ? '#facc15' : '#f87171', isCrit ? 22 : 18);

            if (skill.effect === 'taunt') {
              caster.statuses.taunt = 2;
              this._spawnFloatingText(caster.x, caster.y - 110, 'TAUNT!', '#38bdf8', 14);
            }
            if (skill.effect === 'freeze' && Math.random() < 0.45) {
              t.statuses.frozen = 1;
              this._spawnFloatingText(t.x, t.y - 108, 'FREEZE!', '#7dd3fc', 14);
            }
            if (skill.effect === 'burn') t.statuses.burn = 2;
            if (t.isDummy && t.hp <= 0) {
              t.hp = t.maxHp;
              this._spawnFloatingText(t.x, t.y - 120, 'DUMMY RESET!', '#4ade80', 14);
            }
            if (t.hp <= 0) {
              t.hp = 0;
              t.isDead = true;
              t.animator.play('death', { loop: false });
            } else {
              t.animator.play('hurt', { loop: false, onComplete: () => { if (t.hp > 0 && !t.isDead) t.animator.play('idle', { loop: true }); } });
            }
          });
        }

        caster.delay += Math.max(80, Math.round(10000 / Math.max(50, caster.spd)));
        // Immediately evaluate deaths, purge dead units from turn queue, and check Victory/Defeat!
        if (this.evaluateBattleState()) return;

        this._schedule(() => {
          this.isBusy = false;
          this._pickNextTurn();
        }, 560);
      };

      // Ranged / AoE skills launch a glowing projectile across the 2D arena!
      if ((rMeta.kind === 'ranged' || rMeta.kind === 'aoe') && targetEnemy) {
        this.projectiles.push({
          x: caster.x + caster.facing * 26,
          y: caster.y - 54,
          tx: targetEnemy.x,
          ty: targetEnemy.y - (targetEnemy.isBoss ? 72 : 48),
          color: rMeta.color,
          progress: 0,
          speed: 2.6,
          onHit: resolveImpact,
        });
      } else {
        this._schedule(resolveImpact, 220);
      }
    }

    _finishBattle(winnerSide) {
      if (this.status === 'finished') return;
      this.status = 'finished';
      this.winnerSide = winnerSide;
      const isWin = winnerSide === 'ally';
      this.moveDir = 0;
      this.isBusy = true;

      // Snapshot party & battle stats before destroying Battle HUD
      const snapshotAllies = this.allies.map((a) => ({
        name: a.name,
        heroKey: a.heroKey,
        classDef: a.classDef,
        damageDealt: a.damageDealt || 0,
        isPlayer: a.isPlayer,
      }));
      const totalDmg = this.totalDamageDealt;
      const synergyActive = this.synergyActive;
      const mode = this.mode;
      const difficulty = this.difficulty;
      const dungeon = this.dungeon;
      const onMatchEnd = this.onMatchEnd;
      const myTeamKey = this.opts.myTeamKey || 'red';
      const enemyTeamKey = myTeamKey === 'red' ? 'blue' : 'red';

      this._allowAfterEnd = true;
      this._schedule(() => {
        this.destroy();
        if (typeof global.showPostBattleStage1 === 'function') {
          global.showPostBattleStage1(isWin, {
            mode,
            difficulty,
            dungeon,
            allies: snapshotAllies,
            totalDamage: totalDmg,
            synergyActive,
            ultimatesUsed: this.ultimatesUsed || 0,
            onComplete: () => {
              if (onMatchEnd) {
                onMatchEnd({ winnerTeam: isWin ? myTeamKey : enemyTeamKey, isWin });
              } else if (typeof global.showScreen === 'function') {
                global.showScreen('screen-lobby');
              }
            },
          });
          return;
        }
        if (onMatchEnd) {
          onMatchEnd({ winnerTeam: isWin ? myTeamKey : enemyTeamKey, isWin });
        } else if (typeof global.showScreen === 'function') {
          global.showScreen('screen-lobby');
        }
      }, 650);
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
        const portrait = u.portraitUrl || (u.animator && u.animator.entry && u.animator.entry.portrait) || 'assets/sprites/heroes/hero_swordsman.png';
        return `<div class="itq-chip ${sideCls} ${isCur ? 'active' : ''}" title="${esc(u.name)}">
          <img src="${esc(portrait)}?v=assets4_spritesheet_v1" alt="">
          <span>${isCur ? 'NOW' : (u.side === 'ally' ? u.classDef.roleTag.replace(/[\[\]]/g, '').slice(0, 3) : 'FOE')}</span>
        </div>`;
      }).join('');
      const totalW = (this.mode === 'dungeon' && Array.isArray(this.waves)) ? this.waves.length : 0;
      const curW = (this.currentWave || 0) + 1;
      const isBossWave = totalW > 0 && curW >= totalW;
      const waveBadge = totalW > 1
        ? `<span class="itq-wave-badge ${isBossWave ? 'is-boss' : ''}">${isBossWave ? 'FINAL WAVE • BOSS' : `WAVE ${curW} / ${totalW}`}</span>`
        : '';
      const synBadge = this.synergyActive ? `<div class="itq-synergy-pill">สมดุลปาร์ตี้ Isekai: ATK/DEF/HP +10%</div>` : '';
      qBar.innerHTML = `
        <div class="itq-row">
          ${waveBadge}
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
        const rMeta = getSkillRangeMeta(s, me.heroClass);
        return `
          <button type="button" class="isk-btn ${isUlt ? 'is-ult' : ''} ${locked ? 'is-locked' : ''}"
            ${locked ? 'disabled' : ''}
            onclick="if(window.BoomZGame && window.BoomZGame.triggerPlayerSkill) window.BoomZGame.triggerPlayerSkill('${esc(s.id)}')"
            title="${esc(s.desc)}">
            <span class="isk-key">${s.key}</span>
            <span class="isk-range-tag" style="background:${rMeta.color};">${rMeta.label}</span>
            <img src="${esc(s.icon)}?v=assets4_spritesheet_v1" alt="">
            <span class="isk-name">${esc(s.name)}</span>
            <span class="isk-cost">${costLabel}</span>
          </button>
        `;
      }).join('');

      const energyPct = Math.round((me.energy / Math.max(1, me.maxEnergy)) * 100);
      const petCd = this.battlePet ? Math.max(0, Number(this.battlePet.cooldown || 0)) : 0;
      const petBtnHtml = this.battlePet ? `
          <button type="button" class="isk-btn isk-pet-btn ${(!myTurn || petCd > 0) ? 'is-locked' : ''}"
            ${(!myTurn || petCd > 0) ? 'disabled' : ''}
            onclick="if(window.BoomZGame && window.BoomZGame.triggerPetSkill) window.BoomZGame.triggerPetSkill()"
            title="สกิลสัตว์เลี้ยง: คำรามปลุกใจ (+15% ATK ทีม & +30 MP)">
            <span class="isk-key">P</span>
            <span class="isk-range-tag" style="background:#db2777;">สัตว์เลี้ยง</span>
            <img src="assets/ui/items/pet_egg_phoenix.png?v=isekai_complete_v1" alt="">
            <span class="isk-name">ปลุกพลังสัตว์</span>
            <span class="isk-cost">${petCd > 0 ? `CD ${petCd}` : '+30 MP'}</span>
          </button>` : '';

      deck.innerHTML = `
        <div class="isk-hero-meta">
          <img src="${esc(me.portraitUrl || me.classDef.portrait)}" alt="" class="isk-hero-ava">
          <div class="isk-hero-bars">
            <div class="isk-hero-name">${esc(me.name)} <span style="color:${me.classDef.color};">${me.classDef.roleTag}</span></div>
            <div class="isk-bar hp"><div style="width:${Math.round((me.hp / Math.max(1, me.maxHp)) * 100)}%"></div><span>HP ${me.hp}/${me.maxHp}</span></div>
            <div class="isk-bar mp"><div style="width:${Math.round((me.mp / Math.max(1, me.maxMp)) * 100)}%"></div><span>MP ${me.mp}/${me.maxMp}</span></div>
            <div class="isk-bar rage"><div style="width:${Math.round((me.rage / 100) * 100)}%"></div><span>RAGE ${me.rage}/100</span></div>
          </div>
          <div class="isk-walk-pad">
            <button type="button" class="isk-walk-btn" id="btn-walk-left" ${!myTurn ? 'disabled' : ''} aria-label="เดินซ้าย">&#9664;</button>
            <button type="button" class="isk-walk-btn" id="btn-walk-right" ${!myTurn ? 'disabled' : ''} aria-label="เดินขวา">&#9654;</button>
          </div>
        </div>
        <div class="isk-center">
          <div class="isk-energy-bar">
            <div id="isk-energy-fill" style="width:${energyPct}%;"></div>
            <span id="isk-energy-txt">Energy / Stamina: ${Math.round(me.energy)} / ${me.maxEnergy} (กด A/D หรือ ◄/► เพื่อเดิน)</span>
          </div>
          <div class="isk-skills-row">${skillsHtml}${petBtnHtml}</div>
        </div>
        <div class="isk-right-actions">
          <button type="button" class="rpg-btn rpg-btn-gold isk-pass-btn" ${!myTurn ? 'disabled' : ''}
            onclick="if(window.BoomZGame && window.BoomZGame.passTurn) window.BoomZGame.passTurn()">
            ข้ามเทิร์น<br><small>(PASS)</small>
          </button>
        </div>
      `;

      const bindHold = (id, dir) => {
        const el = document.getElementById(id);
        if (!el) return;
        const down = (ev) => { ev.preventDefault(); this.setWalkDirection(dir); };
        const up = () => { if (this.moveDir === dir) this.setWalkDirection(0); };
        el.addEventListener('pointerdown', down);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointerleave', up);
        el.addEventListener('pointercancel', up);
      };
      bindHold('btn-walk-left', -1);
      bindHold('btn-walk-right', 1);
    }

    _updateMovement(dt) {
      // 1. Scripted walk/dash (AI approaching target or player auto-dash)
      if (this.walkAnimTask) {
        const t = this.walkAnimTask;
        const u = t.unit;
        const dx = t.targetX - u.x;
        const step = WALK_SPEED * 1.45 * dt;
        u.facing = dx >= 0 ? 1 : -1;
        u.walkBob = Math.abs(Math.sin(performance.now() * 0.02)) * 5;
        if (Math.abs(dx) <= step) {
          u.x = t.targetX;
          u.y = getGroundY(u.x);
          u.walkBob = 0;
          const cb = t.onArrive;
          this.walkAnimTask = null;
          if (cb) cb();
        } else {
          u.x += Math.sign(dx) * step;
          u.y = getGroundY(u.x);
          u.animator.play('walk', { loop: true });
          this._focusCameraOn(u.x);
        }
        return;
      }

      // 2. Player free walking (A/D or ◄/► buttons)
      if (this.status === 'active' && !this.isBusy && this.activeUnit && this.activeUnit.isPlayer && this.moveDir !== 0) {
        const u = this.activeUnit;
        if (u.energy > 0.5) {
          const dx = this.moveDir * WALK_SPEED * dt;
          const nextX = Math.max(75, Math.min(WORLD_W - 75, u.x + dx));
          const moved = Math.abs(nextX - u.x);
          if (moved > 0) {
            u.x = nextX;
            u.y = getGroundY(u.x);
            u.facing = this.moveDir;
            u.energy = Math.max(0, u.energy - (moved / 100) * ENERGY_PER_100PX);
            u.walkBob = 0;
            u.animator.play('walk', { loop: true });
            if (global.AudioEngine && typeof global.AudioEngine.playStep === 'function' && performance.now() - (this._lastStepSfx || 0) > 220) {
              this._lastStepSfx = performance.now();
              global.AudioEngine.playStep();
            }
            this._focusCameraOn(u.x);
            const fill = document.getElementById('isk-energy-fill');
            const txt = document.getElementById('isk-energy-txt');
            if (fill) fill.style.width = `${Math.round((u.energy / u.maxEnergy) * 100)}%`;
            if (txt) txt.textContent = `Energy / Stamina: ${Math.round(u.energy)} / ${u.maxEnergy} (กด A/D หรือ ◄/► เพื่อเดิน)`;
          }
        } else {
          u.walkBob = 0;
          if (u.animator.currentAnim === 'walk') u.animator.play('idle', { loop: true });
        }
      } else if (this.activeUnit) {
        this.activeUnit.walkBob = 0;
        if (this.activeUnit.animator.currentAnim === 'walk') {
          this.activeUnit.animator.play('idle', { loop: true });
        }
      }
    }

    _loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      this._updateMovement(dt);

      // Update flying projectiles
      for (const pr of this.projectiles) {
        pr.progress += pr.speed * dt;
        const px = pr.x + (pr.tx - pr.x) * Math.min(1, pr.progress);
        this._focusCameraOn(px);
        if (pr.progress >= 1 && !pr.done) {
          pr.done = true;
          if (pr.onHit) pr.onHit();
        }
      }
      this.projectiles = this.projectiles.filter((p) => !p.done);

      // Smooth side-scrolling camera pan
      this.camX += (this.targetCamX - this.camX) * Math.min(1, dt * 6.5);

      this.allies.forEach((u) => u.animator.update(dt));
      this.enemies.forEach((u) => u.animator.update(dt));
      if (this.battlePet && this.allies[0]) {
        const p = this.allies[0];
        const targetPetX = p.x - (p.facing || 1) * 56;
        this.battlePet.x += (targetPetX - this.battlePet.x) * Math.min(1, dt * 5.5);
        this.battlePet.y = getGroundY(this.battlePet.x);
        this.battlePet.animator.update(dt);
      }
      this.vfxList.forEach((v) => v.update(dt));
      this.vfxList = this.vfxList.filter((v) => !v.done);
      this.floatingTexts.forEach((ft) => { ft.life -= dt; ft.y -= dt * 34; });
      this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);
      if (this.rangeWarningTimer > 0) this.rangeWarningTimer = Math.max(0, this.rangeWarningTimer - dt);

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

      // 1. Parallax background art
      const bgGrad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      bgGrad.addColorStop(0, '#130b29');
      bgGrad.addColorStop(1, '#261442');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      const bgImg = global.getCuratedImage ? global.getCuratedImage(this.stageBg) : null;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        const parallaxX = -Math.round(this.camX * 0.35);
        ctx.drawImage(bgImg, parallaxX, 0, VIEW_W + 140, VIEW_H);
      }

      // World-space camera transform
      ctx.save();
      ctx.translate(-Math.round(this.camX), 0);

      // 2. Crisp 2D DDTank-style Ground Terrain Strip (Slope)
      ctx.beginPath();
      ctx.moveTo(0, VIEW_H);
      for (let x = 0; x <= WORLD_W; x += 20) {
        ctx.lineTo(x, getGroundY(x));
      }
      ctx.lineTo(WORLD_W, VIEW_H);
      ctx.closePath();
      const soilGrad = ctx.createLinearGradient(0, 560, 0, VIEW_H);
      soilGrad.addColorStop(0, '#3a2518');
      soilGrad.addColorStop(1, '#190f0a');
      ctx.fillStyle = soilGrad;
      ctx.fill();

      // Top grass/moss crust
      ctx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 20) {
        if (x === 0) ctx.moveTo(x, getGroundY(x));
        else ctx.lineTo(x, getGroundY(x));
      }
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Red melee range warning line when out of range
      if (this.rangeWarningTimer > 0 && this.activeUnit && this.rangeWarningTarget) {
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(this.activeUnit.x, this.activeUnit.y - 36);
        ctx.lineTo(this.rangeWarningTarget.x, this.rangeWarningTarget.y - 36);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Draw active Battle Pet & all grounded units
      if (this.battlePet && this.allies[0] && this.allies[0].hp > 0) {
        this.battlePet.animator.draw(ctx, this.battlePet.x, this.battlePet.y - 4, {
          scale: 0.95,
          flipX: (this.allies[0].facing || 1) < 0,
        });
      }
      const all = [...this.allies, ...this.enemies].sort((a, b) => a.x - b.x);
      all.forEach((u) => this._drawUnit(ctx, u));

      // 4. Ranged skill projectiles
      for (const pr of this.projectiles) {
        const px = pr.x + (pr.tx - pr.x) * pr.progress;
        const arc = Math.sin(pr.progress * Math.PI) * 32;
        const py = pr.y + (pr.ty - pr.y) * pr.progress - arc;
        ctx.save();
        ctx.fillStyle = pr.color;
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. VFX & Floating Texts
      this.vfxList.forEach((v) => v.draw(ctx));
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
      // Screen-space off-screen living enemy indicator (so player always sees where remaining enemies are)
      const livingEnemies = this._livingEnemies();
      const offRight = livingEnemies.filter((e) => e.x > this.camX + VIEW_W - 20);
      const offLeft = livingEnemies.filter((e) => e.x < this.camX + 20);
      if (offRight.length > 0) {
        const nearest = offRight.slice().sort((a, b) => a.x - b.x)[0];
        const dist = Math.round(Math.abs(nearest.x - (this.activeUnit ? this.activeUnit.x : this.camX + VIEW_W)));
        ctx.save();
        ctx.fillStyle = 'rgba(127, 29, 29, 0.88)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.fillRect(VIEW_W - 188, VIEW_H * 0.48, 176, 36);
        ctx.strokeRect(VIEW_W - 188, VIEW_H * 0.48, 176, 36);
        ctx.font = 'bold 13px "Kanit", sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText(`ศัตรูด้านขวา (${offRight.length}) ► ${dist}px`, VIEW_W - 100, VIEW_H * 0.48 + 22);
        ctx.restore();
      }
      if (offLeft.length > 0) {
        const nearest = offLeft.slice().sort((a, b) => b.x - a.x)[0];
        const dist = Math.round(Math.abs(nearest.x - (this.activeUnit ? this.activeUnit.x : this.camX)));
        ctx.save();
        ctx.fillStyle = 'rgba(127, 29, 29, 0.88)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.fillRect(12, VIEW_H * 0.48, 176, 36);
        ctx.strokeRect(12, VIEW_H * 0.48, 176, 36);
        ctx.font = 'bold 13px "Kanit", sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText(`◄ ศัตรูด้านซ้าย (${offLeft.length}) ${dist}px`, 100, VIEW_H * 0.48 + 22);
        ctx.restore();
      }

      ctx.restore();
    }

    _drawUnit(ctx, u) {
      const dead = u.hp <= 0;
      const isTurn = this.activeUnit && this.activeUnit.id === u.id && !dead;
      const isTarget = !dead && u.side === 'enemy' && u.id === this.selectedEnemyId;

      // Subtle grounded shadow only (NO giant colored circles under feet!)
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(u.x, u.y + 2, u.isBoss ? 68 : 28, u.isBoss ? 12 : 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Bounded DPR/Viewport scaling (0.85x on compact mobile -> max 1.35x on 4K desktop)
      const vpH = Math.max(360, Number(global.innerHeight || VIEW_H));
      const scaleFactor = Math.max(0.85, Math.min(1.35, vpH / 420));
      const drawScale = u.isBoss
        ? Math.min(1.35, Math.max(0.95, scaleFactor * 0.98))
        : Math.min(1.35, Math.max(0.95, scaleFactor));

      // Sprite grounded on terrain
      u.animator.draw(ctx, u.x, u.y - (u.walkBob || 0), {
        scale: drawScale,
        flipX: u.facing === -1,
        alpha: dead ? 0.32 : 1,
      });

      if (dead) return;

      // Clean overhead Name + slim HP bar (no overlapping text)
      const topY = u.y - (u.isBoss ? 198 : 108);
      const barW = u.isBoss ? 140 : 78;
      const pct = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));

      ctx.save();
      if (isTurn || isTarget) {
        const bounce = Math.sin(performance.now() * 0.008) * 3;
        const curImg = isTarget && global.getCuratedImage ? global.getCuratedImage('assets/ui/icons/ui_target_cursor.png') : null;
        if (isTarget && curImg && curImg.complete && curImg.naturalWidth > 0) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(curImg, Math.round(u.x - 16), Math.round(topY - 40 + bounce), 32, 32);
        } else {
          ctx.fillStyle = isTurn ? '#facc15' : '#ef4444';
          ctx.font = '900 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('▼', u.x, topY - 22 + bounce);
        }
      }
      ctx.font = '800 11.5px "Kanit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(u.name, u.x + 1, topY - 7);
      ctx.fillStyle = u.side === 'ally' ? '#fde047' : '#fecaca';
      ctx.fillText(u.name, u.x, topY - 8);

      ctx.fillStyle = 'rgba(10, 6, 20, 0.88)';
      ctx.fillRect(u.x - barW / 2, topY, barW, 8);
      ctx.fillStyle = u.side === 'ally' ? '#22c55e' : '#ef4444';
      ctx.fillRect(u.x - barW / 2 + 1, topY + 1, Math.round((barW - 2) * pct), 6);
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 1;
      ctx.strokeRect(u.x - barW / 2, topY, barW, 8);

      const tags = [];
      if (u.statuses.taunt > 0) tags.push('TAUNT');
      if (u.statuses.shield > 0) tags.push('SHIELD');
      if (u.statuses.atkUp > 0) tags.push('ATK+');
      if (u.statuses.burn > 0) tags.push('BURN');
      if (u.statuses.frozen > 0) tags.push('FROZEN');
      if (tags.length) {
        ctx.font = '800 9.5px "Kanit", sans-serif';
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText(tags.join(' • '), u.x, topY + 19);
      }
      ctx.restore();
    }
  }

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
            <canvas class="sprite-sheet-canvas" width="76" height="76" data-sprite-cat="heroes" data-sprite-key="${esc(c.heroKey)}" data-sprite-anim="idle"></canvas>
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
      const isSkin = String(sk.id).startsWith('skin_');
      return `
        <button type="button" class="icm-card ${active ? 'active' : ''}" data-skin="${esc(sk.id)}" style="border-color:${active ? '#facc15' : col + '77'};">
          <canvas class="sprite-sheet-canvas" width="76" height="76" data-sprite-cat="${isSkin ? 'skins' : 'heroes'}" data-sprite-key="${esc(sk.id)}" data-sprite-anim="idle"></canvas>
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
