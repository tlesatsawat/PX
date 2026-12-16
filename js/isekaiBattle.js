/**
 * Pixel Legends Online — 3v3 Flat 2D Side-View Turn-Order & Auto-Formation Battle Engine
 * - Flat 2D Ground Plane (Y = 75% of Canvas) with 3v3 Slots:
 *   Allies (Right-facing):  BACK 10% | MID 22% | FRONT 34%
 *   Enemies (Left-facing):  FRONT 66% | MID 78% | BACK 90%
 * - Auto-Formation by Class Role (Tank/Swordsman -> Assassin -> Mage/Support) + Auto-Shift on Front Death
 * - Boomz-Style Turn Order Bar (6 units by SPD) + Hybrid Target (Auto-Lock Front + Tap Enemy to Switch)
 * - 4 Large Skill Buttons (2x2 Grid): Basic (+25 MP), Tactical (+30 MP), Signature (40 MP), POW Ultimate (100 MP)
 * - Cinematic Auto-Hiding HUD during dash/cast/POW + Multi-Wave Boss Progression + 2-Stage Post-Battle Result
 */
(function (global) {
  'use strict';

  const VIEW_W = 1280;
  const VIEW_H = 720;
  const GROUND_Y = Math.round(VIEW_H * 0.75); // 540px flat 2D ground plane

  // Flat 2D X positions: [FRONT, MID, BACK]
  const ALLY_SLOT_XS  = [Math.round(VIEW_W * 0.34), Math.round(VIEW_W * 0.22), Math.round(VIEW_W * 0.10)];
  const ENEMY_SLOT_XS = [Math.round(VIEW_W * 0.66), Math.round(VIEW_W * 0.78), Math.round(VIEW_W * 0.90)];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /** Build the 4-Button Tactical Kit for any of the 5 Isekai classes */
  function build4SkillKit(clsDef) {
    const id = clsDef.id;
    const raw = clsDef.skills || [];
    const ic = (i) => (raw[i] && raw[i].icon) || `assets/ui/skills/${id}_basic.png`;

    const kits = {
      tank: [
        { id: 'basic', key: '1', name: 'โล่กระแทก', tag: 'ฟรี • +25 MP', mpCost: 0, mpGain: 25, kind: 'melee', target: 'enemy_single', mult: 1.05, vfx: 'vfx_heavy_hit', icon: ic(0), desc: 'วิ่งพุ่งฟาดโล่เป้าหมายเดี่ยว (+25 MP)' },
        { id: 'tactical', key: '2', name: 'ตั้งโล่เหล็ก', tag: 'ฟรี • +30 MP', mpCost: 0, mpGain: 30, kind: 'buff', target: 'self', mult: 0, effect: 'self_shield', vfx: 'vfx_shield_buff', icon: ic(2), desc: 'ตั้งโล่ลดดาเมจ 35% 2 เทิร์น (+30 MP)' },
        { id: 'signature', key: '3', name: 'คำรามยั่วยุ+โล่ทีม', tag: '40 MP', mpCost: 40, mpGain: 0, kind: 'buff', target: 'ally_all', mult: 0, effect: 'taunt_team_shield', vfx: 'vfx_shield_buff', icon: ic(1), desc: 'ยั่วยุศัตรู (Taunt) + กางโล่ลดดาเมจทั้งทีม' },
        { id: 'pow', key: '4', name: 'POW: ปราการเทพพิทักษ์', tag: '100 MP', mpCost: 100, mpGain: 0, kind: 'pow', target: 'enemy_all', mult: 2.1, effect: 'team_shield', vfx: 'vfx_holy_nova', icon: ic(4), isUltimate: true, desc: 'ท่าไม้ตาย: คลื่นกระแทกทั้ง 3 ตัว + โล่เทพทั้งทีม' },
      ],
      swordsman: [
        { id: 'basic', key: '1', name: 'ฟันดาบผ่าศิลา', tag: 'ฟรี • +25 MP', mpCost: 0, mpGain: 25, kind: 'melee', target: 'enemy_single', mult: 1.12, vfx: 'vfx_medieval_slash', icon: ic(0), desc: 'พุ่งฟันเป้าหมายเดี่ยวรวดเร็ว (+25 MP)' },
        { id: 'tactical', key: '2', name: 'ปลุกจิตนักดาบ', tag: 'ฟรี • +30 MP', mpCost: 0, mpGain: 30, kind: 'buff', target: 'self', mult: 0, effect: 'self_atk_up', vfx: 'vfx_shield_buff', icon: ic(2), desc: 'เพิ่ม ATK +30% ในเทิร์นถัดไป (+30 MP)' },
        { id: 'signature', key: '3', name: 'ดาบทะลายเกราะ', tag: '40 MP', mpCost: 40, mpGain: 0, kind: 'melee', target: 'enemy_single', mult: 1.85, effect: 'armor_pierce', vfx: 'vfx_crit_slash', icon: ic(1), desc: 'ฟันทะลุเกราะ 45% สร้างดาเมจหนัก' },
        { id: 'pow', key: '4', name: 'POW: คลื่นดาบสุริยัน', tag: '100 MP', mpCost: 100, mpGain: 0, kind: 'pow', target: 'enemy_all', mult: 2.55, effect: 'burn', vfx: 'vfx_fire_aoe', icon: ic(4), isUltimate: true, desc: 'ท่าไม้ตาย: ยิงคลื่นดาบเพลิงทะลุศัตรูทั้ง 3 ตัว!' },
      ],
      mage: [
        { id: 'basic', key: '1', name: 'ศรเวทมนตร์', tag: 'ฟรี • +25 MP', mpCost: 0, mpGain: 25, kind: 'ranged', target: 'enemy_single', mult: 1.08, vfx: 'vfx_lightning_orb', icon: ic(0), desc: 'ยิงลูกบอลเวทตรงตามแกน X (+25 MP)' },
        { id: 'tactical', key: '2', name: 'รวบรวมมานา', tag: 'ฟรี • +30 MP', mpCost: 0, mpGain: 30, kind: 'buff', target: 'self', mult: 0, effect: 'self_atk_up', vfx: 'vfx_holy_heal', icon: ic(2), desc: 'ชาร์จพลังเวท ATK +30% (+30 MP)' },
        { id: 'signature', key: '3', name: 'คลื่นน้ำแข็งหน่วงเทิร์น', tag: '40 MP', mpCost: 40, mpGain: 0, kind: 'ranged', target: 'enemy_single', mult: 1.65, effect: 'turn_delay', vfx: 'vfx_ice_burst', icon: ic(1), desc: 'แช่แข็งลด SPD + ผลักเทิร์นศัตรูไปท้ายแถว!' },
        { id: 'pow', key: '4', name: 'POW: มหาเวทสุริยคราส', tag: '100 MP', mpCost: 100, mpGain: 0, kind: 'pow', target: 'enemy_all', mult: 2.75, effect: 'burn', vfx: 'vfx_thunder_aoe', icon: ic(4), isUltimate: true, desc: 'ท่าไม้ตาย: สายฟ้าและอุกกาบาตถล่มศัตรูทั้ง 3 ตัว!' },
      ],
      support: [
        { id: 'basic', key: '1', name: 'ลำแสงชำระล้าง', tag: 'ฟรี • +25 MP', mpCost: 0, mpGain: 25, kind: 'ranged', target: 'enemy_single', mult: 0.98, vfx: 'vfx_holy_heal', icon: ic(0), desc: 'ยิงลำแสงศักดิ์สิทธิ์ (+25 MP)' },
        { id: 'tactical', key: '2', name: 'พรแห่งการฟื้นฟู', tag: 'ฟรี • +30 MP', mpCost: 0, mpGain: 30, kind: 'buff', target: 'ally_lowest', mult: 1.5, effect: 'heal', vfx: 'vfx_holy_heal', icon: ic(1), desc: 'ฮีลเพื่อน HP ต่ำสุดอย่างแรง (+30 MP)' },
        { id: 'signature', key: '3', name: 'บทเพลงปลุกใจหมู่', tag: '40 MP', mpCost: 40, mpGain: 0, kind: 'buff', target: 'ally_all', mult: 1.25, effect: 'heal_cleanse_atk', vfx: 'vfx_holy_nova', icon: ic(2), desc: 'ฮีลทั้งทีม + ล้างดีบัฟ + เพิ่ม ATK 25%' },
        { id: 'pow', key: '4', name: 'POW: ปาฏิหาริย์คืนชีพ', tag: '100 MP', mpCost: 100, mpGain: 0, kind: 'pow', target: 'ally_all', mult: 2.4, effect: 'revive_heal', vfx: 'vfx_holy_nova', icon: ic(4), isUltimate: true, desc: 'ท่าไม้ตาย: ฟื้นฟู HP ทั้งทีม + ชุบชีวิตเพื่อนที่ตาย!' },
      ],
      assassin: [
        { id: 'basic', key: '1', name: 'มีดบินปลิดชีพ', tag: 'ฟรี • +25 MP', mpCost: 0, mpGain: 25, kind: 'melee', target: 'enemy_single', mult: 1.12, vfx: 'vfx_slash', icon: ic(0), desc: 'พุ่งฟันไวติดคริติคอลสูง (+25 MP)' },
        { id: 'tactical', key: '2', name: 'เร้นกายเล็งจุดตาย', tag: 'ฟรี • +30 MP', mpCost: 0, mpGain: 30, kind: 'buff', target: 'self', mult: 0, effect: 'self_atk_up', vfx: 'vfx_shadow_strike', icon: ic(2), desc: 'เพิ่ม ATK +30% & โอกาสคริ (+30 MP)' },
        { id: 'signature', key: '3', name: 'แทงจุดตายอาบพิษ', tag: '40 MP', mpCost: 40, mpGain: 0, kind: 'melee', target: 'enemy_single', mult: 1.9, effect: 'crit_poison', vfx: 'vfx_shadow_strike', icon: ic(1), desc: 'คริติคอล +45% พร้อมติดพิษต่อเนื่อง 3 เทิร์น' },
        { id: 'pow', key: '4', name: 'POW: พายุสังหารไร้เงา', tag: '100 MP', mpCost: 100, mpGain: 0, kind: 'pow', target: 'enemy_all', mult: 2.6, effect: 'armor_pierce', vfx: 'vfx_crit_slash', icon: ic(4), isUltimate: true, desc: 'ท่าไม้ตาย: พุ่งทะลุแนว 2D ฟันทะลุเกราะศัตรูทั้ง 3 ตัว!' },
      ],
    };
    return kits[id] || kits.swordsman;
  }

  class IsekaiBattleEngine {
    constructor(opts = {}) {
      this.opts = opts;
      this.mode = opts.mode || 'dungeon';
      this.difficulty = String(opts.difficulty || 'normal').toLowerCase();
      this.dungeon = opts.dungeon || null;
      this.onMatchEnd = typeof opts.onMatchEnd === 'function' ? opts.onMatchEnd : null;

      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.stageBg = (opts.dungeon && opts.dungeon.stageBg) || 'assets/pve_stages/stage_elder_forest.png';

      this.allies = [];
      this.enemies = [];
      this.vfxList = [];
      this.projectiles = [];
      this.floatingTexts = [];
      this.timers = [];
      this.status = 'active';
      this.round = 0;
      this.isBusy = false;
      this.activeUnit = null;
      this.selectedEnemyId = null;
      this.totalDamageDealt = 0;
      this.totalHealDone = 0;
      this.ultimatesUsed = 0;
      this.synergyActive = false;
      this.screenShake = 0;
      this.cinematicZoom = 1.0;
      this.targetZoom = 1.0;
      this.zoomFocusX = VIEW_W * 0.5;
      this.dashTask = null;
      this.waves = [];
      this.currentWave = 0;
      this.battlePet = null;

      this.rafId = null;
      this.lastTime = 0;
      this._onCanvasClick = this._onCanvasClick.bind(this);
      this._onKeyDown = this._onKeyDown.bind(this);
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
      if (this.canvas) this.canvas.removeEventListener('click', this._onCanvasClick);
      global.removeEventListener('keydown', this._onKeyDown);
      const sg = document.getElementById('screen-game');
      if (sg) sg.classList.remove('isekai-turn-mode', 'hud-cinematic-hidden');
      const deck = document.getElementById('isekai-skill-deck');
      if (deck) deck.remove();
      const qbar = document.getElementById('isekai-turn-queue');
      if (qbar) qbar.remove();
      const wb = document.getElementById('isekai-wave-banner');
      if (wb) wb.remove();
    }

    _schedule(fn, ms) {
      const id = setTimeout(() => {
        if (this.status !== 'active' && !this._allowAfterEnd) return;
        fn();
      }, ms);
      this.timers.push(id);
      return id;
    }

    _setCinematic(active, focusX = VIEW_W * 0.5) {
      const sg = document.getElementById('screen-game');
      if (sg) sg.classList.toggle('hud-cinematic-hidden', Boolean(active));
      this.targetZoom = active ? 1.07 : 1.0;
      this.zoomFocusX = focusX;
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

      // 3v3 Squad: Player + 2 Teammates (Smart AI fills missing roles for Synergy)
      const rawAllies = Array.isArray(this.opts.allies) ? this.opts.allies.slice(0, 2) : [];
      const existingClasses = [myClass, ...rawAllies.map((a) => HC.normalizeClass(a.hero_class || a.class_type || a.cls))];
      const needCount = Math.max(0, 2 - rawAllies.length);
      HC.pickMissingClasses(existingClasses, needCount).forEach((clsId, idx) => {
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
        const animator = hasSkin ? new global.SpriteAnimator('skins', skinKey) : new global.SpriteAnimator('heroes', cDef.heroKey);
        const portraitUrl = hasSkin ? global.ASSET_MANIFEST.skins[skinKey].portrait : cDef.portrait;
        return {
          id,
          side: 'ally',
          isPlayer,
          isBot: !isPlayer,
          isDead: false,
          name,
          level: Math.max(1, Number(level || 1)),
          heroClass: cDef.id,
          heroKey: cDef.heroKey,
          heroSkin: hasSkin ? skinKey : cDef.heroKey,
          portraitUrl,
          classDef: cDef,
          skills4: build4SkillKit(cDef),
          hp: maxHp,
          maxHp,
          mp: 40,
          maxMp: 100,
          atk: Math.round(atk * synMult),
          def: Math.round(def * synMult),
          spd: cDef.baseStats.spd,
          crit: cDef.baseStats.crit,
          delay: Math.max(50, 1000 - cDef.baseStats.spd * 4),
          statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
          animator,
          facing: 1,
          x: ALLY_SLOT_XS[0],
          homeX: ALLY_SLOT_XS[0],
          y: GROUND_Y,
          damageDealt: 0,
        };
      };

      const squad = [
        makeHeroUnit('ally_0', myChar.name || 'ผู้กล้า', myChar.level || 1, myClass, true, playerBaseHp, playerBaseAtk, playerBaseDef, myChar.hero_skin || ''),
      ];
      rawAllies.slice(0, 2).forEach((a, i) => {
        const clsId = HC.normalizeClass(a.hero_class || a.class_type || a.cls || 'swordsman');
        const cDef = HC.getClass(clsId);
        const scaleHp = Math.round(playerBaseHp * (cDef.roleGroup === 'tank' ? 1.15 : 0.88));
        const scaleAtk = Math.round(playerBaseAtk * (cDef.roleGroup === 'dps' ? 0.92 : 0.76));
        const scaleDef = Math.round(playerBaseDef * (cDef.roleGroup === 'tank' ? 1.2 : 0.88));
        squad.push(makeHeroUnit('ally_' + (i + 1), a.name || ('ผู้ช่วย ' + (i + 1)), a.level || myChar.level || 1, clsId, false, scaleHp, scaleAtk, scaleDef));
      });

      // Auto-Formation: sort into [FRONT, MID, BACK] and assign Flat 2D X positions!
      this.allies = HC.autoArrangeFormation(squad);
      this.allies.forEach((u, idx) => {
        u.homeX = ALLY_SLOT_XS[idx] || ALLY_SLOT_XS[2];
        u.x = u.homeX;
        u.y = GROUND_Y;
      });

      // Active Battle Pet Companion
      const petManifest = (global.ASSET_MANIFEST && global.ASSET_MANIFEST.pets) || {};
      const petKeys = Object.keys(petManifest);
      const activePet = (global.LobbyState && global.LobbyState.activePet) || null;
      const petKey = (activePet && activePet.sprite_key && petManifest[activePet.sprite_key])
        ? activePet.sprite_key
        : (petKeys.includes('mythical_phoenix') ? 'mythical_phoenix' : (petKeys[0] || ''));
      if (petKey) {
        this.battlePet = {
          key: petKey,
          x: Math.max(46, ALLY_SLOT_XS[2] - 52),
          y: GROUND_Y,
          animator: new global.SpriteAnimator('pets', petKey),
        };
      }

      // Build Enemies (Sandbox / 3v3 Team Battle / Multi-Wave Dungeon)
      const diffMult = this.difficulty === 'heroic' ? 1.55 : (this.difficulty === 'hard' ? 1.25 : (this.difficulty === 'easy' ? 0.75 : 1.0));
      if (this.mode === 'sandbox') {
        this.enemies = [{
          id: 'sandbox_dummy',
          side: 'enemy',
          isBoss: true,
          isDummy: true,
          isDead: false,
          formationRole: 'FRONT',
          name: 'หุ่นฟางฝึกซ้อมอมตะ (Training Dummy)',
          level: 99,
          heroClass: 'tank',
          classDef: HC.getClass('tank'),
          skills4: build4SkillKit(HC.getClass('tank')),
          hp: 999999,
          maxHp: 999999,
          mp: 0,
          maxMp: 100,
          atk: 10,
          def: Math.round(playerBaseDef * 0.5),
          spd: 40,
          crit: 0,
          delay: 9999,
          statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
          animator: new global.SpriteAnimator('monsters', 'monster_mushroom'),
          facing: -1,
          x: ENEMY_SLOT_XS[1],
          homeX: ENEMY_SLOT_XS[1],
          y: GROUND_Y,
        }];
      } else if (this.mode === 'team_battle' && Array.isArray(this.opts.enemyTeam) && this.opts.enemyTeam.length > 0) {
        const enemyClasses = HC.pickMissingClasses([], Math.min(3, Math.max(1, this.opts.enemyTeam.length)));
        const rawEn = this.opts.enemyTeam.slice(0, 3).map((e, idx) => {
          const clsId = HC.normalizeClass(e.hero_class || e.class_type || enemyClasses[idx] || 'swordsman');
          const cDef = HC.getClass(clsId);
          const maxHp = Math.round(playerBaseHp * (cDef.roleGroup === 'tank' ? 1.05 : 0.85));
          const sk = allSkinKeys.length ? allSkinKeys[(idx * 5 + 2) % allSkinKeys.length] : '';
          const animator = sk ? new global.SpriteAnimator('skins', sk) : new global.SpriteAnimator('heroes', cDef.heroKey);
          return {
            id: 'enemy_' + idx,
            side: 'enemy',
            isBoss: false,
            isDead: false,
            name: e.name || ('คู่แข่ง ' + (idx + 1)),
            level: Number(e.level || myChar.level || 1),
            heroClass: cDef.id,
            portraitUrl: sk ? global.ASSET_MANIFEST.skins[sk].portrait : cDef.portrait,
            classDef: cDef,
            skills4: build4SkillKit(cDef),
            hp: maxHp,
            maxHp,
            mp: 40,
            maxMp: 100,
            atk: Math.round(playerBaseAtk * 0.8),
            def: Math.round(playerBaseDef * 0.8),
            spd: Math.max(85, cDef.baseStats.spd - 4),
            crit: cDef.baseStats.crit,
            delay: Math.max(80, 1000 - cDef.baseStats.spd * 4 + 35),
            statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
            animator,
            facing: -1,
            x: ENEMY_SLOT_XS[idx],
            homeX: ENEMY_SLOT_XS[idx],
            y: GROUND_Y,
          };
        });
        this.enemies = HC.autoArrangeFormation(rawEn);
        this.enemies.forEach((u, idx) => {
          u.homeX = ENEMY_SLOT_XS[idx] || ENEMY_SLOT_XS[2];
          u.x = u.homeX;
          u.y = GROUND_Y;
        });
      } else {
        const dId = (this.dungeon && this.dungeon.id) || 'slime_forest';
        const ds = global.DungeonDataStore;
        const plan = (this.dungeon && Array.isArray(this.dungeon.waves) && this.dungeon.waves.length && this.dungeon.bossKey)
          ? { bossKey: this.dungeon.bossKey, bossName: this.dungeon.bossName || this.dungeon.name, stageBg: this.dungeon.stageBg || this.stageBg, waves: this.dungeon.waves }
          : (ds && typeof ds.getDungeonWavePlan === 'function' ? ds.getDungeonWavePlan(dId) : {
              bossKey: 'boss_demon_slime', bossName: 'ราชาสไลม์ปีศาจ', stageBg: 'assets/pve_stages/stage_elder_forest.png',
              waves: [{ label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'boss_demon_slime', name: 'ราชาสไลม์ปีศาจ', isBoss: true, hpMul: 2.6 }] }],
            });
        this.stageBg = plan.stageBg || this.stageBg;
        this.bossName = plan.bossName || 'บอสใหญ่';
        this.waves = plan.waves || [];
        this.currentWave = 0;
        this._waveBase = { playerBaseHp, playerBaseAtk, playerBaseDef, diffMult, charLevel: Number(myChar.level || 15) };
        this._spawnWave(0);
      }

      this._autoLockFrontEnemy();
    }

    _spawnWave(waveIdx) {
      const HC = global.HeroConfig;
      const wDef = this.waves[waveIdx] || this.waves[this.waves.length - 1];
      const cfg = this._waveBase || { playerBaseHp: 2000, playerBaseAtk: 220, playerBaseDef: 100, diffMult: 1.0, charLevel: 15 };
      const list = (wDef && Array.isArray(wDef.enemies)) ? wDef.enemies.slice(0, 3) : [];
      const baseAtk = Math.round(cfg.playerBaseAtk * 0.85 * cfg.diffMult);
      const baseDef = Math.round(cfg.playerBaseDef * 0.85 * cfg.diffMult);
      const roles = ['FRONT', 'MID', 'BACK'];

      this.enemies = list.map((spec, idx) => {
        const isBoss = Boolean(spec.isBoss);
        const cat = isBoss ? 'bosses' : 'monsters';
        const key = spec.key || (isBoss ? 'boss_demon_slime' : 'monster_goblin');
        const hp = Math.max(250, Math.round(cfg.playerBaseHp * Number(spec.hpMul || (isBoss ? 2.6 : 0.82)) * cfg.diffMult));
        // Single Boss stands prominently at 78% X; otherwise FRONT 66%, MID 78%, BACK 90%
        const ex = (list.length === 1 && isBoss) ? ENEMY_SLOT_XS[1] : (ENEMY_SLOT_XS[idx] || ENEMY_SLOT_XS[2]);
        const clsId = isBoss ? 'swordsman' : (idx === 0 ? 'tank' : 'assassin');
        return {
          id: `w${waveIdx}_enemy_${idx}`,
          side: 'enemy',
          isBoss,
          isDead: false,
          formationRole: roles[idx] || 'BACK',
          name: spec.name || (isBoss ? this.bossName : 'มอนสเตอร์'),
          level: cfg.charLevel + (isBoss ? 3 : waveIdx),
          heroClass: clsId,
          classDef: HC.getClass(clsId),
          skills4: build4SkillKit(HC.getClass(clsId)),
          hp,
          maxHp: hp,
          mp: isBoss ? 60 : 30,
          maxMp: 100,
          atk: Math.round(baseAtk * (isBoss ? 1.05 : 0.65)),
          def: Math.round(baseDef * (isBoss ? 1.0 : 0.7)),
          spd: isBoss ? 98 : (90 + (idx % 3) * 6),
          crit: isBoss ? 15 : 10,
          delay: 540 + idx * 75,
          statuses: { taunt: 0, shield: 0, atkUp: 0, burn: 0, frozen: 0 },
          animator: new global.SpriteAnimator(cat, key),
          facing: -1,
          x: ex,
          homeX: ex,
          y: GROUND_Y,
        };
      });
      this._autoLockFrontEnemy();
    }

    /** Auto-Shift: When FRONT dies, living MID/BACK slide smoothly forward to fill vacated Front slot! */
    _autoShiftFormation() {
      const roles = ['FRONT', 'MID', 'BACK'];
      const aliveAllies = this._livingAllies();
      aliveAllies.forEach((u, idx) => {
        u.formationIndex = idx;
        u.formationRole = roles[idx] || 'BACK';
        u.homeX = ALLY_SLOT_XS[idx] || ALLY_SLOT_XS[2];
      });
      const aliveEnemies = this._livingEnemies();
      aliveEnemies.forEach((u, idx) => {
        u.formationIndex = idx;
        u.formationRole = roles[idx] || 'BACK';
        u.homeX = (aliveEnemies.length === 1 && u.isBoss) ? ENEMY_SLOT_XS[1] : (ENEMY_SLOT_XS[idx] || ENEMY_SLOT_XS[2]);
      });
    }

    _autoLockFrontEnemy() {
      const living = this._livingEnemies();
      if (!living.length) { this.selectedEnemyId = null; return; }
      const taunter = living.find((e) => e.statuses.taunt > 0);
      if (taunter) { this.selectedEnemyId = taunter.id; return; }
      if (!living.some((e) => e.id === this.selectedEnemyId)) {
        this.selectedEnemyId = living[0].id; // Auto-lock FRONT enemy
      }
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
      ['isekai-turn-queue', 'isekai-skill-deck'].forEach((id) => {
        const old = document.getElementById(id);
        if (old) old.remove();
      });
      const qbar = document.createElement('div');
      qbar.id = 'isekai-turn-queue';
      qbar.className = 'isekai-turn-queue';
      sg.appendChild(qbar);

      const deck = document.createElement('div');
      deck.id = 'isekai-skill-deck';
      deck.className = 'isekai-skill-deck isekai-2x2-deck';
      sg.appendChild(deck);

      this._renderTopQueue();
      this._renderSkillDeck();
    }

    _bindEvents() {
      if (this.canvas) this.canvas.addEventListener('click', this._onCanvasClick);
      global.addEventListener('keydown', this._onKeyDown);
    }

    _onKeyDown(e) {
      if (this.status !== 'active' || this.isBusy || !this.activeUnit || this.activeUnit.side !== 'ally') return;
      const k = String(e.key || '');
      if (['1', '2', '3', '4'].includes(k)) {
        const sk = this.activeUnit.skills4[Number(k) - 1];
        if (sk) this.triggerSkill(sk.id);
      }
    }

    _onCanvasClick(e) {
      if (this.status !== 'active') return;
      const rect = this.canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * VIEW_W;
      const my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * VIEW_H;

      const living = this._livingEnemies();
      const taunter = living.find((u) => u.statuses.taunt > 0);
      for (const en of living) {
        const hitR = en.isBoss ? 105 : 64;
        if (Math.hypot(mx - en.x, my - (en.y - 54)) <= hitR) {
          if (taunter && taunter.id !== en.id) {
            this._spawnFloatingText(taunter.x, taunter.y - 125, 'TAUNT LOCKED!', '#f87171', 14);
            this.selectedEnemyId = taunter.id;
          } else {
            this.selectedEnemyId = en.id;
            this._spawnFloatingText(en.x, en.y - 125, 'TARGET LOCKED', '#fde047', 13);
          }
          if (global.SoundManager) global.SoundManager.play('click');
          return;
        }
      }
    }

    _livingAllies() { return this.allies.filter((u) => !u.isDead && Number(u.hp) > 0); }
    _livingEnemies() { return this.enemies.filter((u) => !u.isDead && Number(u.hp) > 0); }
    _allLivingUnits() { return [...this._livingAllies(), ...this._livingEnemies()].sort((a, b) => a.delay - b.delay); }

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

      this._autoShiftFormation();
      this._autoLockFrontEnemy();

      const aliveAllies = this._livingAllies();
      const aliveEnemies = this._livingEnemies();
      this._renderTopQueue();

      if (aliveEnemies.length === 0) {
        if (this.mode === 'dungeon' && Array.isArray(this.waves) && this.currentWave + 1 < this.waves.length) {
          this.isBusy = true;
          this.currentWave += 1;
          const totalW = this.waves.length;
          const isFinalBoss = this.currentWave + 1 >= totalW;
          aliveAllies.forEach((a) => {
            a.mp = Math.min(a.maxMp, a.mp + 25);
            this._spawnFloatingText(a.x, a.y - 98, '+25 MP', '#38bdf8', 15);
          });
          this._showWaveBanner(
            isFinalBoss
              ? `WARNING! บอสใหญ่ [${this.bossName || 'BOSS'}] ปรากฏตัว!`
              : `WAVE ${this.currentWave + 1} / ${totalW} — ศัตรูระลอกใหม่บุกเข้ามาแล้ว!`,
            isFinalBoss
          );
          this._schedule(() => {
            this._spawnWave(this.currentWave);
            this._renderTopQueue();
            this.isBusy = false;
            this._pickNextTurn();
          }, 1500);
          return true;
        }
        this.isBusy = true;
        this._setCinematic(false);
        this._finishBattle('ally');
        return true;
      }
      if (aliveAllies.length === 0) {
        this.isBusy = true;
        this._setCinematic(false);
        this._finishBattle('enemy');
        return true;
      }
      return false;
    }

    _pickNextTurn() {
      if (this.status !== 'active') return;
      if (this.evaluateBattleState()) return;

      const ordered = this._allLivingUnits();
      if (!ordered.length) return;
      const next = ordered[0];
      const minDelay = next.delay;
      ordered.forEach((u) => { u.delay = Math.max(0, u.delay - minDelay); });
      this.activeUnit = next;
      this.round += 1;
      this._setCinematic(false);

      if (next.statuses.burn > 0) {
        const burnDmg = Math.max(25, Math.round(next.maxHp * 0.05));
        next.hp = Math.max(0, next.hp - burnDmg);
        next.statuses.burn -= 1;
        this._spawnFloatingText(next.x, next.y - 88, `-${burnDmg} POISON/BURN`, '#fb923c', 15);
        if (next.hp <= 0) {
          next.isDead = true;
          next.animator.play('death', { loop: false });
          if (this.evaluateBattleState()) return;
          this.isBusy = true;
          this._schedule(() => { this.isBusy = false; this._pickNextTurn(); }, 500);
          return;
        }
      }
      if (next.statuses.taunt > 0) next.statuses.taunt -= 1;
      if (next.statuses.shield > 0) next.statuses.shield -= 1;
      if (next.statuses.atkUp > 0) next.statuses.atkUp -= 1;

      if (next.statuses.frozen > 0) {
        next.statuses.frozen -= 1;
        this._spawnFloatingText(next.x, next.y - 92, 'FROZEN!', '#7dd3fc', 17);
        next.delay += Math.max(80, Math.round(10000 / Math.max(50, next.spd)));
        this.isBusy = true;
        this._renderTopQueue();
        this._renderSkillDeck();
        this._schedule(() => { this.isBusy = false; this._pickNextTurn(); }, 600);
        return;
      }

      this._autoLockFrontEnemy();
      // Player controls their own hero; AI bots & enemies act automatically!
      const isHumanTurn = Boolean(next.side === 'ally' && next.isPlayer);
      this.isBusy = !isHumanTurn;
      this._renderTopQueue();
      this._renderSkillDeck();

      if (!isHumanTurn) {
        this._schedule(() => this._executeAiTurn(next), 420);
      }
    }

    _executeAiTurn(unit) {
      if (this.status !== 'active' || unit.hp <= 0 || unit.isDead) {
        this.isBusy = false;
        this._pickNextTurn();
        return;
      }
      const skills = unit.skills4;
      const enemiesOf = unit.side === 'ally' ? this._livingEnemies() : this._livingAllies();
      const alliesOf = unit.side === 'ally' ? this._livingAllies() : this._livingEnemies();
      if (!enemiesOf.length) { this._pickNextTurn(); return; }

      let chosen = skills[0];
      if (unit.mp >= 100) chosen = skills[3]; // POW Ultimate!
      else if (unit.mp >= 40) chosen = skills[2]; // Class Signature
      else if (unit.heroClass === 'support' && alliesOf.some((a) => a.hp / a.maxHp < 0.7)) chosen = skills[1];
      else if (unit.heroClass === 'tank' && unit.statuses.shield <= 0 && Math.random() < 0.45) chosen = skills[1];

      const taunter = enemiesOf.find((e) => e.statuses.taunt > 0);
      const targetEnemy = taunter || enemiesOf[0];
      this._executeSkill(unit, chosen, targetEnemy);
    }

    triggerSkill(skillId) {
      if (this.status !== 'active' || this.isBusy || !this.activeUnit || !this.activeUnit.isPlayer) return;
      const unit = this.activeUnit;
      const skill = unit.skills4.find((s) => s.id === skillId);
      if (!skill) return;
      if (skill.mpCost > 0 && unit.mp < skill.mpCost) return;

      const livingEnemies = this._livingEnemies();
      const taunter = livingEnemies.find((e) => e.statuses.taunt > 0);
      const targetEnemy = taunter || livingEnemies.find((e) => e.id === this.selectedEnemyId) || livingEnemies[0];

      this.isBusy = true;
      this._renderSkillDeck();
      this._executeSkill(unit, skill, targetEnemy);
    }

    _executeSkill(caster, skill, targetEnemy) {
      if (skill.mpCost) caster.mp = Math.max(0, caster.mp - skill.mpCost);
      if (skill.mpGain) caster.mp = Math.min(caster.maxMp, caster.mp + skill.mpGain);
      if (skill.isUltimate && caster.isPlayer) this.ultimatesUsed += 1;

      // Cinematic Auto-Hide HUD during dash/cast/POW!
      this._setCinematic(true, targetEnemy ? (caster.x + targetEnemy.x) * 0.5 : caster.x);
      this._spawnFloatingText(caster.x, caster.y - (caster.isBoss ? 155 : 112), skill.name, skill.isUltimate ? '#facc15' : '#fde047', skill.isUltimate ? 18 : 15);

      const enemiesOf = caster.side === 'ally' ? this._livingEnemies() : this._livingAllies();
      const alliesOf = caster.side === 'ally' ? this._livingAllies() : this._livingEnemies();

      const applyImpact = () => {
        if (global.SoundManager) {
          if (skill.isUltimate) global.SoundManager.play('pow');
          else if (skill.kind === 'buff') global.SoundManager.play('heal');
          else if (skill.kind === 'ranged') global.SoundManager.play('magic');
          else global.SoundManager.play('slash');
        }

        if (skill.target === 'self' || skill.target === 'ally_lowest' || skill.target === 'ally_all') {
          let targets = [caster];
          if (skill.target === 'ally_lowest') {
            targets = [alliesOf.slice().sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0] || caster];
          } else if (skill.target === 'ally_all') {
            targets = skill.effect === 'revive_heal'
              ? (caster.side === 'ally' ? this.allies : this.enemies)
              : alliesOf;
          }
          targets.forEach((t) => {
            if (skill.effect === 'revive_heal' && (t.isDead || t.hp <= 0)) {
              t.isDead = false;
              t.hp = Math.round(t.maxHp * 0.6);
              t.animator.play('idle', { loop: true, force: true });
              this._spawnFloatingText(t.x, t.y - 110, 'REVIVED!', '#4ade80', 17);
            }
            this.vfxList.push(new global.VfxInstance(skill.vfx || 'vfx_holy_heal', t.x, t.y - 48, skill.isUltimate ? 1.45 : 1.1));
            if (skill.mult > 0) {
              const healAmt = Math.round(caster.atk * skill.mult * 1.45);
              t.hp = Math.min(t.maxHp, t.hp + healAmt);
              if (caster.side === 'ally') this.totalHealDone += healAmt;
              this._spawnFloatingText(t.x, t.y - 88, `+${healAmt}`, '#4ade80', 18);
            }
            if (skill.effect === 'self_shield' || skill.effect === 'team_shield' || skill.effect === 'taunt_team_shield') {
              t.statuses.shield = 2;
              this._spawnFloatingText(t.x, t.y - 108, 'SHIELD', '#38bdf8', 13);
            }
            if (skill.effect === 'self_atk_up' || skill.effect === 'heal_cleanse_atk') {
              t.statuses.atkUp = 2;
              this._spawnFloatingText(t.x, t.y - 108, 'ATK UP!', '#fbbf24', 13);
            }
            if (skill.effect === 'heal_cleanse_atk') {
              t.statuses.burn = 0;
              t.statuses.frozen = 0;
            }
          });
          if (skill.effect === 'taunt_team_shield') {
            caster.statuses.taunt = 2;
            this._spawnFloatingText(caster.x, caster.y - 125, 'TAUNT!', '#38bdf8', 15);
          }
        } else {
          const targets = skill.target === 'enemy_all' ? enemiesOf : [targetEnemy || enemiesOf[0]];
          targets.forEach((t) => {
            if (!t || t.hp <= 0) return;
            this.vfxList.push(new global.VfxInstance(skill.vfx || 'vfx_heavy_hit', t.x, t.y - (t.isBoss ? 78 : 48), skill.isUltimate ? 1.55 : 1.15));
            const atkBuff = caster.statuses.atkUp > 0 ? 1.30 : 1.0;
            const effDef = skill.effect === 'armor_pierce' ? t.def * 0.55 : t.def;
            const critChance = (caster.crit + (skill.effect === 'crit_poison' ? 45 : 0)) / 100;
            const isCrit = Math.random() < critChance;
            const shieldMult = t.statuses.shield > 0 ? 0.65 : 1.0;
            const raw = Math.max(35, (caster.atk * atkBuff * skill.mult) - (effDef * 0.4));
            const dmg = Math.max(25, Math.round(raw * (isCrit ? 1.55 : 1.0) * shieldMult * (0.94 + Math.random() * 0.12)));

            t.hp = Math.max(0, t.hp - dmg);
            t.mp = Math.min(t.maxMp, t.mp + 12);
            caster.damageDealt = (caster.damageDealt || 0) + dmg;
            if (caster.side === 'ally') this.totalDamageDealt += dmg;
            if (isCrit || skill.isUltimate) this.screenShake = 11;

            this._spawnFloatingText(t.x, t.y - (t.isBoss ? 128 : 88), isCrit ? `CRIT -${dmg}!` : `-${dmg}`, isCrit ? '#facc15' : '#f87171', isCrit ? 22 : 18);

            if (skill.effect === 'turn_delay') {
              t.delay += 260; // Push enemy to back of Turn Order Bar!
              t.statuses.frozen = Math.random() < 0.35 ? 1 : 0;
              this._spawnFloatingText(t.x, t.y - 112, 'TURN DELAY!', '#7dd3fc', 14);
            }
            if (skill.effect === 'burn' || skill.effect === 'crit_poison') {
              t.statuses.burn = 3;
            }
            if (t.isDummy && t.hp <= 0) {
              t.hp = t.maxHp;
              this._spawnFloatingText(t.x, t.y - 122, 'DUMMY RESET!', '#4ade80', 14);
            }
            if (t.hp <= 0) {
              t.hp = 0;
              t.isDead = true;
              t.animator.play('death', { loop: false });
            } else {
              t.animator.play('hurt', { loop: false, onComplete: () => { if (t.hp > 0 && !t.isDead) t.animator.play('idle', { loop: true }); } });
            }
          });
          if (skill.effect === 'team_shield') {
            alliesOf.forEach((a) => { a.statuses.shield = 2; });
          }
        }
      };

      const finishTurn = () => {
        caster.delay += Math.max(75, Math.round(10000 / Math.max(50, caster.spd)));
        if (this.evaluateBattleState()) return;
        this._schedule(() => {
          this.isBusy = false;
          this._pickNextTurn();
        }, 480);
      };

      // Melee Dash along Flat 2D X-Axis -> Attack -> Run back to homeX
      if (skill.kind === 'melee' && targetEnemy) {
        const stopX = targetEnemy.x - caster.facing * (targetEnemy.isBoss ? 105 : 68);
        this.dashTask = {
          unit: caster,
          phase: 'to',
          targetX: stopX,
          onStrike: () => {
            caster.animator.play('attack', { loop: false });
            this._schedule(() => {
              applyImpact();
              this._schedule(() => {
                this.dashTask = {
                  unit: caster,
                  phase: 'back',
                  targetX: caster.homeX,
                  onDone: () => {
                    caster.animator.play('idle', { loop: true });
                    finishTurn();
                  },
                };
              }, 300);
            }, 180);
          },
        };
      } else if ((skill.kind === 'ranged' || skill.kind === 'pow') && targetEnemy && skill.target !== 'ally_all') {
        // Horizontal 2D Projectile across flat plane
        caster.animator.play('attack', { loop: false, onComplete: () => { if (caster.hp > 0) caster.animator.play('idle', { loop: true }); } });
        this.projectiles.push({
          x: caster.x + caster.facing * 32,
          y: GROUND_Y - 52,
          tx: skill.target === 'enemy_all' ? (caster.side === 'ally' ? ENEMY_SLOT_XS[2] : ALLY_SLOT_XS[2]) : targetEnemy.x,
          ty: GROUND_Y - 52,
          color: skill.isUltimate ? '#facc15' : '#38bdf8',
          radius: skill.isUltimate ? 18 : 11,
          progress: 0,
          speed: skill.isUltimate ? 2.1 : 3.0,
          onHit: () => {
            applyImpact();
            finishTurn();
          },
        });
      } else {
        caster.animator.play('attack', { loop: false, onComplete: () => { if (caster.hp > 0) caster.animator.play('idle', { loop: true }); } });
        this._schedule(() => {
          applyImpact();
          finishTurn();
        }, 260);
      }
    }

    _finishBattle(winnerSide) {
      if (this.status === 'finished') return;
      this.status = 'finished';
      const isWin = winnerSide === 'ally';
      const snapshotAllies = this.allies.map((a) => ({
        name: a.name,
        heroKey: a.heroKey,
        classDef: a.classDef,
        damageDealt: a.damageDealt || 0,
        isPlayer: a.isPlayer,
      }));
      const myTeamKey = this.opts.myTeamKey || 'red';
      const enemyTeamKey = myTeamKey === 'red' ? 'blue' : 'red';
      const onMatchEnd = this.onMatchEnd;

      this._allowAfterEnd = true;
      this._schedule(() => {
        this.destroy();
        if (typeof global.showPostBattleStage1 === 'function') {
          global.showPostBattleStage1(isWin, {
            mode: this.mode,
            difficulty: this.difficulty,
            dungeon: this.dungeon,
            allies: snapshotAllies,
            totalDamage: this.totalDamageDealt,
            synergyActive: this.synergyActive,
            ultimatesUsed: this.ultimatesUsed || 0,
            onComplete: () => {
              if (onMatchEnd) onMatchEnd({ winnerTeam: isWin ? myTeamKey : enemyTeamKey, isWin });
              else if (typeof global.showScreen === 'function') global.showScreen('screen-lobby');
            },
          });
          return;
        }
        if (onMatchEnd) onMatchEnd({ winnerTeam: isWin ? myTeamKey : enemyTeamKey, isWin });
        else if (typeof global.showScreen === 'function') global.showScreen('screen-lobby');
      }, 650);
    }

    _spawnFloatingText(x, y, text, color, size = 16) {
      this.floatingTexts.push({ x, y, text, color, size, life: 1.0, maxLife: 1.0 });
    }

    _renderTopQueue() {
      const qBar = document.getElementById('isekai-turn-queue');
      if (!qBar) return;
      const ordered = this._allLivingUnits().slice(0, 6);
      const chips = ordered.map((u, idx) => {
        const isCur = idx === 0;
        const sideCls = u.side === 'ally' ? 'is-ally' : 'is-enemy';
        const portrait = u.portraitUrl || (u.animator && u.animator.entry && u.animator.entry.portrait) || 'assets/sprites/heroes/hero_swordsman.png';
        return `<div class="itq-chip ${sideCls} ${isCur ? 'active' : ''}" title="${esc(u.name)} (${u.formationRole || ''})">
          <img src="${esc(portrait)}?v=pwa_portrait_3v3_v1" alt="">
          <span>${isCur ? 'NOW' : (u.side === 'ally' ? (u.formationRole || 'ALLY') : 'FOE')}</span>
        </div>`;
      }).join('');
      const totalW = (this.mode === 'dungeon' && Array.isArray(this.waves)) ? this.waves.length : 0;
      const curW = (this.currentWave || 0) + 1;
      const isBossWave = totalW > 0 && curW >= totalW;
      const waveBadge = totalW > 1
        ? `<span class="itq-wave-badge ${isBossWave ? 'is-boss' : ''}">${isBossWave ? 'BOSS' : `W${curW}/${totalW}`}</span>`
        : '';
      const muted = global.AudioEngine && global.AudioEngine.muted;
      qBar.innerHTML = `
        <div class="itq-row">
          ${waveBadge}
          <span class="itq-round">T${this.round}</span>
          <div class="itq-chips">${chips}</div>
          <button type="button" class="rpg-btn rpg-btn-secondary itq-mute-btn" onclick="if(window.SoundManager){window.SoundManager.toggleMute(); if(window.BoomZGame) window.BoomZGame._renderTopQueue();}">${muted ? 'MUTE' : 'SFX'}</button>
          <button type="button" class="rpg-btn rpg-btn-danger itq-exit-btn" onclick="if(window.BoomZGame) window.BoomZGame.destroy(); if(typeof showScreen==='function') showScreen('screen-lobby');">ออก</button>
        </div>
        ${this.synergyActive ? `<div class="itq-synergy-pill">สมดุลปาร์ตี้ Isekai 3v3: ATK/DEF/HP +10%</div>` : ''}
      `;
    }

    _renderSkillDeck() {
      const deck = document.getElementById('isekai-skill-deck');
      if (!deck) return;
      const unit = (this.activeUnit && this.activeUnit.side === 'ally') ? this.activeUnit : (this.allies.find((a) => a.isPlayer) || this.allies[0]);
      if (!unit) return;
      const myTurn = Boolean(this.activeUnit && this.activeUnit.isPlayer && !this.isBusy && this.status === 'active');

      const btnsHtml = unit.skills4.map((s) => {
        const locked = !myTurn || (s.mpCost > 0 && unit.mp < s.mpCost);
        return `
          <button type="button" class="isk2-btn ${s.isUltimate ? 'is-pow' : ''} ${locked ? 'is-locked' : ''}"
            ${locked ? 'disabled' : ''}
            onclick="if(window.BoomZGame && window.BoomZGame.triggerSkill) window.BoomZGame.triggerSkill('${esc(s.id)}')"
            title="${esc(s.desc)}">
            <img src="${esc(s.icon)}?v=pwa_portrait_3v3_v1" alt="" class="isk2-ico">
            <div class="isk2-txt">
              <div class="isk2-name">${esc(s.name)}</div>
              <div class="isk2-tag">${esc(s.tag)}</div>
            </div>
          </button>
        `;
      }).join('');

      deck.innerHTML = `
        <div class="isk2-head">
          <span class="isk2-who">${esc(unit.name)} <small style="color:${unit.classDef.color};">[${unit.formationRole || 'FRONT'}]</small></span>
          <div class="isk2-bars">
            <span class="isk2-hp">HP ${unit.hp}/${unit.maxHp}</span>
            <span class="isk2-mp">MP/POW ${unit.mp}/100</span>
          </div>
          <span class="isk2-hint">${myTurn ? 'แตะศัตรูเพื่อเปลี่ยนเป้า • กดสกิล!' : 'กำลังดำเนินการ...'}</span>
        </div>
        <div class="isk2-grid-2x2">${btnsHtml}</div>
      `;
    }

    _loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      // Smooth Auto-Shift slide toward homeX for idle units
      [...this.allies, ...this.enemies].forEach((u) => {
        if (this.dashTask && this.dashTask.unit === u) return;
        const dx = (u.homeX || u.x) - u.x;
        if (Math.abs(dx) > 1.5) {
          u.x += Math.sign(dx) * Math.min(Math.abs(dx), 360 * dt);
        }
        u.y = GROUND_Y;
      });

      // Melee Dash Task along Flat 2D X-Axis
      if (this.dashTask) {
        const dtTask = this.dashTask;
        const u = dtTask.unit;
        const dx = dtTask.targetX - u.x;
        const step = 760 * dt;
        if (Math.abs(dx) <= step) {
          u.x = dtTask.targetX;
          this.dashTask = null;
          if (dtTask.phase === 'to' && dtTask.onStrike) dtTask.onStrike();
          else if (dtTask.phase === 'back' && dtTask.onDone) dtTask.onDone();
        } else {
          u.x += Math.sign(dx) * step;
          u.animator.play('walk', { loop: true });
        }
      }

      // Horizontal 2D Projectiles
      for (const pr of this.projectiles) {
        pr.progress += pr.speed * dt;
        if (pr.progress >= 1 && !pr.done) {
          pr.done = true;
          if (pr.onHit) pr.onHit();
        }
      }
      this.projectiles = this.projectiles.filter((p) => !p.done);

      // Smooth Cinematic Zoom
      this.cinematicZoom += (this.targetZoom - this.cinematicZoom) * Math.min(1, dt * 6);

      this.allies.forEach((u) => u.animator.update(dt));
      this.enemies.forEach((u) => u.animator.update(dt));
      if (this.battlePet) this.battlePet.animator.update(dt);
      this.vfxList.forEach((v) => v.update(dt));
      this.vfxList = this.vfxList.filter((v) => !v.done);
      this.floatingTexts.forEach((ft) => { ft.life -= dt; ft.y -= dt * 36; });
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

      // Cinematic zoom & shake
      if (this.cinematicZoom > 1.002) {
        ctx.translate(VIEW_W * 0.5, VIEW_H * 0.55);
        ctx.scale(this.cinematicZoom, this.cinematicZoom);
        ctx.translate(-this.zoomFocusX * 0.25 - VIEW_W * 0.375, -VIEW_H * 0.55);
      }
      if (this.screenShake > 0.2) {
        ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
      }

      // 1. Stage Background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      bgGrad.addColorStop(0, '#130b29');
      bgGrad.addColorStop(1, '#261442');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      const bgImg = global.getCuratedImage ? global.getCuratedImage(this.stageBg) : null;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, 0, 0, VIEW_W, VIEW_H);
      }

      // 2. Flat 2D Ground Plane (Y = 75% of Canvas = 540px)
      const soilGrad = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
      soilGrad.addColorStop(0, 'rgba(42, 26, 18, 0.92)');
      soilGrad.addColorStop(1, 'rgba(15, 9, 6, 0.98)');
      ctx.fillStyle = soilGrad;
      ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);

      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, GROUND_Y - 3, VIEW_W, 5);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.fillRect(0, GROUND_Y + 2, VIEW_W, 2);

      // 3. Draw Battle Pet + All 3v3 Grounded Units
      if (this.battlePet && this._livingAllies().length > 0) {
        this.battlePet.animator.draw(ctx, this.battlePet.x, GROUND_Y - 4, { scale: 0.9 });
      }
      [...this.allies, ...this.enemies].forEach((u) => this._drawUnit(ctx, u));

      // 4. Flat 2D Projectiles
      for (const pr of this.projectiles) {
        const px = pr.x + (pr.tx - pr.x) * Math.min(1, pr.progress);
        const py = pr.y;
        ctx.save();
        ctx.fillStyle = pr.color;
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(px, py, pr.radius || 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(px, py, (pr.radius || 11) * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. VFX & Floating Damage Numbers
      this.vfxList.forEach((v) => v.draw(ctx));
      this.floatingTexts.forEach((ft) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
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
      const dead = u.isDead || u.hp <= 0;
      const isTurn = this.activeUnit && this.activeUnit.id === u.id && !dead;
      const isTarget = !dead && u.side === 'enemy' && u.id === this.selectedEnemyId;

      // Ground shadow + Golden Active Turn Ring under feet
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(u.x, u.y + 2, u.isBoss ? 66 : 30, u.isBoss ? 12 : 7, 0, 0, Math.PI * 2);
      ctx.fill();
      if (isTurn) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(u.x, u.y + 2, u.isBoss ? 72 : 36, u.isBoss ? 15 : 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      const vpH = Math.max(360, Number(global.innerHeight || VIEW_H));
      const scaleFactor = Math.max(0.95, Math.min(1.35, vpH / 420));
      u.animator.draw(ctx, u.x, u.y, {
        scale: u.isBoss ? Math.min(1.32, scaleFactor) : Math.min(1.35, scaleFactor * 1.05),
        flipX: u.facing === -1,
        alpha: dead ? 0.3 : 1,
      });

      if (dead) return;

      const topY = u.y - (u.isBoss ? 196 : 114);
      const barW = u.isBoss ? 144 : 84;
      const pct = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));

      ctx.save();
      if (isTarget) {
        const bounce = Math.sin(performance.now() * 0.008) * 3;
        const curImg = global.getCuratedImage ? global.getCuratedImage('assets/ui/icons/ui_target_cursor.png') : null;
        if (curImg && curImg.complete && curImg.naturalWidth > 0) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(curImg, Math.round(u.x - 16), Math.round(topY - 40 + bounce), 32, 32);
        } else {
          ctx.fillStyle = '#ef4444';
          ctx.font = '900 15px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('▼', u.x, topY - 22 + bounce);
        }
      }
      ctx.font = '800 11.5px "Kanit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(`${u.name}`, u.x + 1, topY - 7);
      ctx.fillStyle = u.side === 'ally' ? '#fde047' : '#fecaca';
      ctx.fillText(`${u.name}`, u.x, topY - 8);

      // HP Bar
      ctx.fillStyle = 'rgba(10, 6, 20, 0.88)';
      ctx.fillRect(u.x - barW / 2, topY, barW, 8);
      ctx.fillStyle = u.side === 'ally' ? '#4ade80' : '#ef4444';
      ctx.fillRect(u.x - barW / 2 + 1, topY + 1, Math.round((barW - 2) * pct), 6);

      // Formation Role Badge under feet
      ctx.font = '800 9.5px "Kanit", sans-serif';
      ctx.fillStyle = u.side === 'ally' ? '#7dd3fc' : '#fca5a5';
      ctx.fillText(`[${u.formationRole || 'FRONT'}]`, u.x, u.y + 18);
      ctx.restore();
    }
  }

  function launchIsekaiBattle(opts) {
    if (global.BoomZGame && typeof global.BoomZGame.destroy === 'function') {
      try { global.BoomZGame.destroy(); } catch (_) {}
    }
    const engine = new IsekaiBattleEngine(opts || {});
    global.BoomZGame = engine;
    engine.start();
    return engine;
  }

  global.IsekaiBattleEngine = IsekaiBattleEngine;
  global.launchIsekaiBattle = launchIsekaiBattle;

  global.startDungeonBattle = function (dungeon, difficulty, character, equipped, allies) {
    return launchIsekaiBattle({ mode: 'dungeon', dungeon, difficulty: difficulty || 'normal', character, equipped, allies });
  };
  global.startSandboxBattle = function (character, equipped) {
    return launchIsekaiBattle({ mode: 'sandbox', difficulty: 'normal', character, equipped, allies: [] });
  };
  global.startTeamBattle = function (opts) {
    return launchIsekaiBattle(Object.assign({ mode: 'team_battle' }, opts || {}));
  };
})(typeof window !== 'undefined' ? window : globalThis);
