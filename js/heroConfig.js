/**
 * Pixel Legends Online - Isekai Anime Fantasy 5-Class Hero Config & Party Synergy Engine
 * Powered by Curated Charactor.zip True-Motion Heroes & Skins
 */
(function (global) {
  'use strict';

  const HERO_CLASSES = {
    tank: {
      id: 'tank',
      heroKey: 'hero_tank',
      nameTh: 'เลออนฮาร์ท • อัศวินปราการศิลา',
      nameEn: 'Leonhart',
      roleTag: '[TANK]',
      roleGroup: 'tank',
      row: 'front',
      color: '#38bdf8',
      portrait: 'assets/sprites/heroes/hero_tank.png?v=charactor_zip_update_v1',
      desc: 'อัศวินเกราะหนักถือโล่ศิลา เน้น HP/DEF สูง ยั่วยุศัตรู (Taunt) และกางปราการเหล็กพิทักษ์เพื่อนทั้งทีม',
      baseStats: { hp: 2300, atk: 125, def: 145, spd: 92, crit: 8 },
      skills: [
        { id: 'tank_basic', key: '1', name: 'โล่กระแทก', desc: 'ฟาดโล่สร้างดาเมจตาม DEF + ATK (+20 MP)', icon: 'assets/ui/skills/tank_basic.png', mpCost: 0, mpGain: 20, rageGain: 20, target: 'enemy_single', mult: 1.05, vfx: 'vfx_heavy_hit' },
        { id: 'tank_s1',    key: '2', name: 'คำรามยั่วยุ', desc: 'บังคับศัตรูโจมตีตนเอง 2 เทิร์น + เพิ่ม DEF 30%', icon: 'assets/ui/skills/tank_s1.png', mpCost: 25, mpGain: 0, rageGain: 25, target: 'enemy_single', mult: 1.2, effect: 'taunt', vfx: 'vfx_shield_buff' },
        { id: 'tank_s2',    key: '3', name: 'กำแพงเหล็กนิรันดร์', desc: 'กางโล่ลดดาเมจให้เพื่อนทั้งปาร์ตี้ 25%', icon: 'assets/ui/skills/tank_s2.png', mpCost: 35, mpGain: 0, rageGain: 25, target: 'ally_all', mult: 0, effect: 'team_shield', vfx: 'vfx_shield_buff' },
        { id: 'tank_s3',    key: '4', name: 'แผ่นดินสะเทือน', desc: 'ทุบพื้นสร้างดาเมจหมู่และลด ATK ศัตรู', icon: 'assets/ui/skills/tank_s3.png', mpCost: 45, mpGain: 0, rageGain: 30, target: 'enemy_all', mult: 1.15, effect: 'atk_down', vfx: 'vfx_heavy_hit' },
        { id: 'tank_ult',   key: '5', name: 'ปราการเทพเจ้าพิทักษ์', desc: 'ท่าไม้ตาย: อมตะ + โล่เทพและสะท้อนดาเมจกลับใส่ศัตรู', icon: 'assets/ui/skills/tank_ult.png', mpCost: 0, rageCost: 100, target: 'enemy_all', mult: 1.95, effect: 'team_shield', vfx: 'vfx_holy_nova', isUltimate: true },
      ],
    },
    swordsman: {
      id: 'swordsman',
      heroKey: 'hero_swordsman',
      nameTh: 'ไคโตะ • ผู้กล้าคมดาบสุริยัน',
      nameEn: 'Kaito',
      roleTag: '[SWORDSMAN]',
      roleGroup: 'dps',
      row: 'front',
      color: '#fbbf24',
      portrait: 'assets/sprites/heroes/hero_swordsman.png?v=charactor_zip_update_v1',
      desc: 'นักดาบแนวหน้าสมดุล ATK/DEF เชี่ยวชาญดาบทะลายเกราะ พายุหมุน และคลื่นดาบเพลิงสุริยัน',
      baseStats: { hp: 1800, atk: 180, def: 98, spd: 110, crit: 18 },
      skills: [
        { id: 'swordsman_basic', key: '1', name: 'ฟันดาบผ่าศิลา', desc: 'ฟันต่อเนื่องรวดเร็ว (+20 MP)', icon: 'assets/ui/skills/swordsman_basic.png', mpCost: 0, mpGain: 20, rageGain: 20, target: 'enemy_single', mult: 1.08, vfx: 'vfx_medieval_slash' },
        { id: 'swordsman_s1',    key: '2', name: 'ดาบทะลายเกราะ', desc: 'ฟันเจาะเกราะลด DEF ศัตรู 35%', icon: 'assets/ui/skills/swordsman_s1.png', mpCost: 25, mpGain: 0, rageGain: 25, target: 'enemy_single', mult: 1.55, effect: 'armor_pierce', vfx: 'vfx_heavy_hit' },
        { id: 'swordsman_s2',    key: '3', name: 'คมดาบพายุหมุน', desc: 'ฟันโจมตีศัตรูทั้งหมดที่อยู่ระยะใกล้', icon: 'assets/ui/skills/swordsman_s2.png', mpCost: 35, mpGain: 0, rageGain: 30, target: 'enemy_all', mult: 1.35, effect: 'multi_hit', vfx: 'vfx_crit_slash' },
        { id: 'swordsman_s3',    key: '4', name: 'คลื่นดาบเพลิงสุริยัน', desc: 'ปล่อยคลื่นดาบยักษ์พุ่งทะลุศัตรูทั้งสนาม', icon: 'assets/ui/skills/swordsman_s3.png', mpCost: 45, mpGain: 0, rageGain: 30, target: 'enemy_all', mult: 1.50, effect: 'burn', vfx: 'vfx_fire_aoe' },
        { id: 'swordsman_ult',   key: '5', name: 'เพลงดาบพิชิตจอมมาร', desc: 'ท่าไม้ตาย: กระหน่ำฟัน 5 ครั้งซ้อนปิดฉากเป้าหมาย', icon: 'assets/ui/skills/swordsman_ult.png', mpCost: 0, rageCost: 100, target: 'enemy_single', mult: 2.95, effect: 'armor_pierce', vfx: 'vfx_crit_slash', isUltimate: true },
      ],
    },
    mage: {
      id: 'mage',
      heroKey: 'hero_mage',
      nameTh: 'เซเรน่า • มหาปราชญ์ดาราจักร',
      nameEn: 'Serena',
      roleTag: '[MAGE]',
      roleGroup: 'dps',
      row: 'back',
      color: '#c084fc',
      portrait: 'assets/sprites/heroes/hero_mage.png?v=charactor_zip_update_v1',
      desc: 'จอมเวทผู้ควบคุมธาตุน้ำแข็ง สายฟ้า และอุกกาบาต โจมตีหมู่รุนแรงที่สุดในสนามรบ',
      baseStats: { hp: 1400, atk: 210, def: 70, spd: 105, crit: 20 },
      skills: [
        { id: 'mage_basic', key: '1', name: 'ศรเวทมนตร์', desc: 'ยิงลูกบอลพลังเวทระยะไกล (+20 MP)', icon: 'assets/ui/skills/mage_basic.png', mpCost: 0, mpGain: 20, rageGain: 20, target: 'enemy_single', mult: 1.05, vfx: 'vfx_lightning_orb' },
        { id: 'mage_s1',    key: '2', name: 'หอกน้ำแข็งเยือกแข็ง', desc: 'ดาเมจเวทแรง + แช่แข็ง/ลดความเร็วศัตรู', icon: 'assets/ui/skills/mage_s1.png', mpCost: 25, mpGain: 0, rageGain: 25, target: 'enemy_single', mult: 1.55, effect: 'freeze', vfx: 'vfx_ice_burst' },
        { id: 'mage_s2',    key: '3', name: 'สายฟ้าพิโรธ', desc: 'เรียกสายฟ้าฟาดเป้าหมายเดี่ยวรุนแรง', icon: 'assets/ui/skills/mage_s2.png', mpCost: 35, mpGain: 0, rageGain: 30, target: 'enemy_single', mult: 1.85, vfx: 'vfx_lightning_strike' },
        { id: 'mage_s3',    key: '4', name: 'อุกกาบาตล้างผลาญ', desc: 'เรียกฝนดาวตกโจมตีศัตรูทุกตัวทั้งฉาก', icon: 'assets/ui/skills/mage_s3.png', mpCost: 45, mpGain: 0, rageGain: 30, target: 'enemy_all', mult: 1.55, effect: 'burn', vfx: 'vfx_medieval_fire' },
        { id: 'mage_ult',   key: '5', name: 'มหาเวทสุริยคราส', desc: 'ท่าไม้ตาย: ระเบิดพลังเวททำลายล้างขั้นสูงสุดทั้งสนาม', icon: 'assets/ui/skills/mage_ult.png', mpCost: 0, rageCost: 100, target: 'enemy_all', mult: 2.50, effect: 'burn', vfx: 'vfx_thunder_aoe', isUltimate: true },
      ],
    },
    support: {
      id: 'support',
      heroKey: 'hero_support',
      nameTh: 'เอลีน่า • นักบุญหญิงแห่งรุ่งอรุณ',
      nameEn: 'Elena',
      roleTag: '[SUPPORT]',
      roleGroup: 'support',
      row: 'back',
      color: '#4ade80',
      portrait: 'assets/sprites/heroes/hero_support.png?v=charactor_zip_update_v1',
      desc: 'นักบุญหญิงแห่งสายน้ำและแสงศักดิ์สิทธิ์ ฟื้นฟู HP ล้างดีบัฟ และมอบพรปลุกพลังให้ทั้งปาร์ตี้',
      baseStats: { hp: 1680, atk: 130, def: 88, spd: 114, crit: 10 },
      skills: [
        { id: 'support_basic', key: '1', name: 'ลำแสงชำระล้าง', desc: 'ยิงแสงศักดิ์สิทธิ์ระยะไกล (+20 MP)', icon: 'assets/ui/skills/support_basic.png', mpCost: 0, mpGain: 20, rageGain: 20, target: 'enemy_single', mult: 0.98, vfx: 'vfx_holy_heal' },
        { id: 'support_s1',    key: '2', name: 'พรแห่งการฟื้นฟู', desc: 'ฮีล HP เพื่อนร่วมทีมอย่างรุนแรง', icon: 'assets/ui/skills/support_s1.png', mpCost: 25, mpGain: 0, rageGain: 25, target: 'ally_single', mult: 1.75, effect: 'heal', vfx: 'vfx_holy_heal' },
        { id: 'support_s2',    key: '3', name: 'บทเพลงปลุกใจ', desc: 'ล้างสถานะผิดปกติ + เพิ่ม ATK & SPD ทั้งทีม', icon: 'assets/ui/skills/support_s2.png', mpCost: 35, mpGain: 0, rageGain: 25, target: 'ally_all', mult: 0.65, effect: 'heal_buff', vfx: 'vfx_holy_nova' },
        { id: 'support_s3',    key: '4', name: 'ม่านแสงพิทักษ์', desc: 'ฟื้นฟู HP หมู่ + มอบเกราะป้องกันทั้งทีม', icon: 'assets/ui/skills/support_s3.png', mpCost: 45, mpGain: 0, rageGain: 30, target: 'ally_all', mult: 1.25, effect: 'team_shield', vfx: 'vfx_shield_buff' },
        { id: 'support_ult',   key: '5', name: 'ปาฏิหาริย์คืนชีพสวรรค์', desc: 'ท่าไม้ตาย: ฟื้นฟู HP มหาศาลทั้งทีม + พรสวรรค์', icon: 'assets/ui/skills/support_ult.png', mpCost: 0, rageCost: 100, target: 'ally_all', mult: 2.35, effect: 'heal_buff', vfx: 'vfx_holy_nova', isUltimate: true },
      ],
    },
    assassin: {
      id: 'assassin',
      heroKey: 'hero_assassin',
      nameTh: 'เซฟีรอส • นักล่าเงาจันทรา',
      nameEn: 'Zephyros',
      roleTag: '[ASSASSIN]',
      roleGroup: 'dps',
      row: 'back',
      color: '#f43f5e',
      portrait: 'assets/sprites/heroes/hero_assassin.png?v=charactor_zip_update_v1',
      desc: 'มือสังหารสายลมความเร็วสูงสุด ออกเทิร์นไว พุ่งแทงจุดตายด้วยคริติคอลและพิษทมิฬ',
      baseStats: { hp: 1480, atk: 200, def: 74, spd: 135, crit: 35 },
      skills: [
        { id: 'assassin_basic', key: '1', name: 'มีดบินปลิดชีพ', desc: 'โจมตีไวติดคริติคอลสูง (+20 MP)', icon: 'assets/ui/skills/assassin_basic.png', mpCost: 0, mpGain: 20, rageGain: 22, target: 'enemy_single', mult: 1.08, vfx: 'vfx_slash' },
        { id: 'assassin_s1',    key: '2', name: 'ก้าวพริบตาแทงจุดตาย', desc: 'พุ่งเข้าประชิดสร้างดาเมจคริติคอล 180%', icon: 'assets/ui/skills/assassin_s1.png', mpCost: 25, mpGain: 0, rageGain: 25, target: 'enemy_single', mult: 1.80, effect: 'crit_burst', vfx: 'vfx_crit_slash' },
        { id: 'assassin_s2',    key: '3', name: 'คมมีดอาบพิษทมิฬ', desc: 'สร้างดาเมจและติดพิษต่อเนื่อง 3 เทิร์น', icon: 'assets/ui/skills/assassin_s2.png', mpCost: 35, mpGain: 0, rageGain: 25, target: 'enemy_single', mult: 1.55, effect: 'burn', vfx: 'vfx_shadow_strike' },
        { id: 'assassin_s3',    key: '4', name: 'พายุมีดเงาสังหาร', desc: 'โจมตีศัตรูทุกตัวด้วยความเร็วแสง', icon: 'assets/ui/skills/assassin_s3.png', mpCost: 45, mpGain: 0, rageGain: 30, target: 'enemy_all', mult: 1.35, vfx: 'vfx_shadow_strike' },
        { id: 'assassin_ult',   key: '5', name: 'สังหารไร้เงาในพริบตา', desc: 'ท่าไม้ตาย: สร้างดาเมจทะลุเกราะ 100% รุนแรงที่สุด!', icon: 'assets/ui/skills/assassin_ult.png', mpCost: 0, rageCost: 100, target: 'enemy_single', mult: 3.10, effect: 'armor_pierce', vfx: 'vfx_shadow_strike', isUltimate: true },
      ],
    },
  };

  const LEGACY_CLASS_MAP = {
    warrior: 'swordsman',
    knight: 'tank',
    paladin: 'tank',
    tank: 'tank',
    swordsman: 'swordsman',
    mage: 'mage',
    wizard: 'mage',
    cleric: 'support',
    priest: 'support',
    support: 'support',
    ranger: 'assassin',
    gunner: 'swordsman',
    assassin: 'assassin',
  };

  const BOT_ROSTER_BY_CLASS = {
    tank:      ['เลออนฮาร์ท ปราการศิลา', 'กษัตริย์ผู้พิชิต เอเรส', 'จอมทุบคริสตัล บัลเดอร์'],
    swordsman: ['ไคโตะ คมดาบสุริยัน', 'ซามูไรสายฟ้า เร็น', 'ยอดยุทธ์ดาบเพลิง ไคล์'],
    mage:      ['เซเรน่า มหาปราชญ์', 'ยมทูตเงามรณะ คาออส', 'จอมเวทจันทรา ลูน่า'],
    support:   ['เอลีน่า นักบุญรุ่งอรุณ', 'นักบวชปฐพี โซระ', 'ซิสเตอร์ ฟลอร่า'],
    assassin:  ['เซฟีรอส เงาจันทรา', 'เรนเจอร์พฤกษา อารียา', 'พรานหอกสายลม ซีโร่'],
  };

  function normalizeClass(raw) {
    const k = String(raw || 'swordsman').toLowerCase().trim();
    return LEGACY_CLASS_MAP[k] || 'swordsman';
  }

  function getClass(raw) {
    return HERO_CLASSES[normalizeClass(raw)] || HERO_CLASSES.swordsman;
  }

  function hasPartySynergy(classList) {
    const groups = new Set((classList || []).map((c) => getClass(c).roleGroup));
    return groups.has('tank') && groups.has('dps') && groups.has('support');
  }

  function pickMissingClasses(existingClasses, slotsNeeded) {
    const have = (existingClasses || []).map(normalizeClass);
    const priority = ['tank', 'support', 'swordsman', 'mage', 'assassin'];
    const result = [];
    for (let i = 0; i < slotsNeeded; i++) {
      const current = have.concat(result);
      let pick = priority.find((c) => !current.includes(c));
      if (!pick) pick = priority[current.length % priority.length];
      result.push(pick);
    }
    return result;
  }

  function makeSmartBotMember(heroClass, baseLevel = 15, baseFc = 50000, idx = 0) {
    const cls = getClass(heroClass);
    const names = BOT_ROSTER_BY_CLASS[cls.id] || ['ผู้กล้า AI'];
    return {
      is_bot: true,
      kind: 'bot',
      ready: true,
      hero_class: cls.id,
      class_type: cls.id,
      cls: cls.id,
      name: names[idx % names.length],
      level: Math.max(1, Number(baseLevel || 15) + ((idx % 3) - 1)),
      fc: Math.max(5000, Math.round(Number(baseFc || 50000) * (0.88 + (idx % 3) * 0.06))),
    };
  }

  /**
   * Auto-Formation Engine (3v3 Flat 2D):
   * Priority:
   *   1. FRONT: tank (1), swordsman (2)
   *   2. MID:   swordsman (2), assassin (3)
   *   3. BACK:  mage (4), support (5)
   * Tie-breaker: Higher (HP + DEF) stands closer to the front.
   * Returns a new array ordered [FRONT, MID, BACK] with `.formationRole` assigned.
   */
  function autoArrangeFormation(team) {
    const ROLE_PRIORITY = { tank: 1, swordsman: 2, assassin: 3, mage: 4, support: 5 };
    const arr = (team || []).slice(0, 3);
    arr.sort((a, b) => {
      const ca = normalizeClass(a.heroClass || a.hero_class || a.class_type || a.cls || 'swordsman');
      const cb = normalizeClass(b.heroClass || b.hero_class || b.class_type || b.cls || 'swordsman');
      const pa = ROLE_PRIORITY[ca] || 3;
      const pb = ROLE_PRIORITY[cb] || 3;
      if (pa !== pb) return pa - pb;
      const bulkA = Number(a.maxHp || a.hp || 0) + Number(a.def || 0) * 8;
      const bulkB = Number(b.maxHp || b.hp || 0) + Number(b.def || 0) * 8;
      return bulkB - bulkA;
    });
    const labels = ['FRONT', 'MID', 'BACK'];
    arr.forEach((u, idx) => {
      u.formationIndex = idx;
      u.formationRole = labels[idx] || 'BACK';
    });
    return arr;
  }

  global.HeroConfig = {
    HERO_CLASSES,
    CLASS_ORDER: ['tank', 'swordsman', 'mage', 'support', 'assassin'],
    normalizeClass,
    getClass,
    hasPartySynergy,
    pickMissingClasses,
    makeSmartBotMember,
    autoArrangeFormation,
  };

  /**
   * Single Source of Truth for Active Hero/Skin Sprite Asset across Lobby, Inventory, Wardrobe & Gameplay.
   */
  global.getActiveHeroAsset = function getActiveHeroAsset(user) {
    const u = user || (global.LobbyState && global.LobbyState.character) || global.currentUser || {};
    const m = global.ASSET_MANIFEST || {};
    const heroClass = normalizeClass(u.hero_class || u.class_type || 'swordsman');
    const classDef = getClass(heroClass);
    const rawSkin = String(u.hero_skin || '').trim().replace(/_default$/i, '');

    if (rawSkin && m.skins && m.skins[rawSkin]) {
      return Object.assign({ category: 'skins', key: rawSkin, heroClass, classDef }, m.skins[rawSkin]);
    }
    const heroKey = (rawSkin && m.heroes && m.heroes[rawSkin]) ? rawSkin : ('hero_' + heroClass);
    const heroEntry = (m.heroes && (m.heroes[heroKey] || m.heroes.hero_swordsman)) || null;
    if (heroEntry) {
      return Object.assign({ category: 'heroes', key: heroKey, heroClass, classDef }, heroEntry);
    }
    return { category: 'heroes', key: 'hero_swordsman', heroClass, classDef, portrait: classDef.portrait };
  };
})(typeof window !== 'undefined' ? window : globalThis);
