/**
 * Pixel Legends Online - Isekai Anime Fantasy 5-Class Hero Config & Party Synergy Engine
 */
(function (global) {
  'use strict';

  const HERO_CLASSES = {
    tank: {
      id: 'tank',
      heroKey: 'hero_tank',
      nameTh: 'อัศวินโล่ศักดิ์สิทธิ์',
      nameEn: 'Guardian',
      roleTag: '[TANK]',
      roleGroup: 'tank',
      row: 'front',
      color: '#38bdf8',
      portrait: 'assets/sprites/heroes/hero_tank.png?v=isekai_curated_v1',
      desc: 'เน้น HP และ DEF สูง มีสกิลยั่วยุศัตรู (Taunt) และกางโล่ศักดิ์สิทธิ์ลดดาเมจให้เพื่อนทั้งทีม',
      baseStats: { hp: 2200, atk: 120, def: 135, spd: 92, crit: 8 },
      skills: [
        { id: 'tank_basic', key: '1', name: 'ฟาดโล่', desc: 'โจมตีเป้าหมายเดี่ยว +20 MP', icon: 'assets/ui/skills/tank_basic.png', mpCost: 0, mpGain: 20, rageGain: 20, target: 'enemy_single', mult: 1.0, vfx: 'vfx_heavy_hit' },
        { id: 'tank_s1',    key: '2', name: 'คำรามยั่วยุ', desc: 'โจมตี + ยั่วยุศัตรู (Taunt 2 เทิร์น)', icon: 'assets/ui/skills/tank_s1.png', mpCost: 25, mpGain: 0, rageGain: 25, target: 'enemy_single', mult: 1.15, effect: 'taunt', vfx: 'vfx_shield_buff' },
        { id: 'tank_s2',    key: '3', name: 'ปราการศักดิ์สิทธิ์', desc: 'กางโล่ลดดาเมจ 30% ให้ทีม 2 เทิร์น', icon: 'assets/ui/skills/tank_s2.png', mpCost: 35, mpGain: 0, rageGain: 25, target: 'ally_all', mult: 0, effect: 'team_shield', vfx: 'vfx_shield_buff' },
        { id: 'tank_s3',    key: '4', name: 'ทุบปฐพี', desc: 'โจมตีศัตรูทั้งหมด + ลดพลังโจมตี', icon: 'assets/ui/skills/tank_s3.png', mpCost: 40, mpGain: 0, rageGain: 30, target: 'enemy_all', mult: 1.05, effect: 'atk_down', vfx: 'vfx_heavy_hit' },
        { id: 'tank_ult',   key: '5', name: 'โล่เทพพิทักษ์', desc: 'ท่าไม้ตาย: โจมตีหมู่ + โล่ใหญ่ทั้งทีม', icon: 'assets/ui/skills/tank_ult.png', mpCost: 0, rageCost: 100, target: 'enemy_all', mult: 1.85, effect: 'team_shield', vfx: 'vfx_holy_heal', isUltimate: true },
      ],
    },
    swordsman: {
      id: 'swordsman',
      heroKey: 'hero_swordsman',
      nameTh: 'นักดาบผู้กล้า',
      nameEn: 'Swordsman',
      roleTag: '[SWORDSMAN]',
      roleGroup: 'dps',
      row: 'front',
      color: '#fbbf24',
      portrait: 'assets/sprites/heroes/hero_swordsman.png?v=isekai_curated_v1',
      desc: 'สมดุล ATK และ DEF เชี่ยวชาญดาบทะลุเกราะและการฟันต่อเนื่องอันดุดัน',
      baseStats: { hp: 1750, atk: 175, def: 95, spd: 108, crit: 16 },
      skills: [
        { id: 'swordsman_basic', key: '1', name: 'ฟันดาบ', desc: 'โจมตีเป้าหมายเดี่ยว +20 MP', icon: 'assets/ui/skills/swordsman_basic.png', mpCost: 0, mpGain: 20, rageGain: 20, target: 'enemy_single', mult: 1.05, vfx: 'vfx_medieval_slash' },
        { id: 'swordsman_s1',    key: '2', name: 'ดาบทลายเกราะ', desc: 'ฟันทะลุเกราะ 40% + สร้างดาเมจหนัก', icon: 'assets/ui/skills/swordsman_s1.png', mpCost: 25, mpGain: 0, rageGain: 25, target: 'enemy_single', mult: 1.55, effect: 'armor_pierce', vfx: 'vfx_heavy_hit' },
        { id: 'swordsman_s2',    key: '3', name: 'คมดาบต่อเนื่อง', desc: 'ฟันต่อเนื่อง 2 ครั้งใส่เป้าหมายเดี่ยว', icon: 'assets/ui/skills/swordsman_s2.png', mpCost: 35, mpGain: 0, rageGain: 30, target: 'enemy_single', mult: 1.75, effect: 'multi_hit', vfx: 'vfx_crit_slash' },
        { id: 'swordsman_s3',    key: '4', name: 'คลื่นดาบเพลิง', desc: 'ฟันคลื่นดาบโจมตีศัตรูทั้งหมด', icon: 'assets/ui/skills/swordsman_s3.png', mpCost: 45, mpGain: 0, rageGain: 30, target: 'enemy_all', mult: 1.25, vfx: 'vfx_fire_aoe' },
        { id: 'swordsman_ult',   key: '5', name: 'ดาบผู้กล้าผ่ามิติ', desc: 'ท่าไม้ตาย: ดาเมจมหาศาลทะลุเกราะ', icon: 'assets/ui/skills/swordsman_ult.png', mpCost: 0, rageCost: 100, target: 'enemy_single', mult: 2.85, effect: 'armor_pierce', vfx: 'vfx_crit_slash', isUltimate: true },
      ],
    },
    mage: {
      id: 'mage',
      heroKey: 'hero_mage',
      nameTh: 'จอมเวทมหาปราชญ์',
      nameEn: 'Archmage',
      roleTag: '[MAGE]',
      roleGroup: 'dps',
      row: 'back',
      color: '#c084fc',
      portrait: 'assets/sprites/heroes/hero_mage.png?v=isekai_curated_v1',
      desc: 'พลังเวทโจมตีหมู่ (AoE) รุนแรง พร้อมคำสาปแช่แข็งและเผาไหม้ศัตรูทั้งสนาม',
      baseStats: { hp: 1380, atk: 205, def: 68, spd: 104, crit: 18 },
      skills: [
        { id: 'mage_basic', key: '1', name: 'ลูกแก้วเวท', desc: 'ยิงเวทเป้าหมายเดี่ยว +20 MP', icon: 'assets/ui/skills/mage_basic.png', mpCost: 0, mpGain: 20, rageGain: 20, target: 'enemy_single', mult: 1.0, vfx: 'vfx_lightning_orb' },
        { id: 'mage_s1',    key: '2', name: 'หอกน้ำแข็ง', desc: 'โจมตี + โอกาสแช่แข็งเป้าหมาย', icon: 'assets/ui/skills/mage_s1.png', mpCost: 30, mpGain: 0, rageGain: 25, target: 'enemy_single', mult: 1.5, effect: 'freeze', vfx: 'vfx_ice_burst' },
        { id: 'mage_s2',    key: '3', name: 'พายุเพลิงผลาญ', desc: 'เวทไฟโจมตีหมู่ + เผาไหม้ (Burn)', icon: 'assets/ui/skills/mage_s2.png', mpCost: 40, mpGain: 0, rageGain: 30, target: 'enemy_all', mult: 1.35, effect: 'burn', vfx: 'vfx_medieval_fire' },
        { id: 'mage_s3',    key: '4', name: 'อัสนีพิพากษา', desc: 'เรียกสายฟ้าฟาดศัตรูทั้งทีม', icon: 'assets/ui/skills/mage_s3.png', mpCost: 45, mpGain: 0, rageGain: 30, target: 'enemy_all', mult: 1.5, vfx: 'vfx_lightning_strike' },
        { id: 'mage_ult',   key: '5', name: 'มหาเวทอุกกาบาต', desc: 'ท่าไม้ตาย: ถล่มศัตรูทุกตัวด้วยมหาเวทสายฟ้า', icon: 'assets/ui/skills/mage_ult.png', mpCost: 0, rageCost: 100, target: 'enemy_all', mult: 2.35, effect: 'burn', vfx: 'vfx_thunder_aoe', isUltimate: true },
      ],
    },
    support: {
      id: 'support',
      heroKey: 'hero_support',
      nameTh: 'นักบวชแห่งแสง',
      nameEn: 'Cleric',
      roleTag: '[SUPPORT]',
      roleGroup: 'support',
      row: 'back',
      color: '#4ade80',
      portrait: 'assets/sprites/heroes/hero_support.png?v=isekai_curated_v1',
      desc: 'ฟื้นฟู HP เพื่อนร่วมทีม ล้างดีบัฟ และมอบพรเพิ่มพลังโจมตีให้ทั้งปาร์ตี้',
      baseStats: { hp: 1620, atk: 125, def: 85, spd: 112, crit: 10 },
      skills: [
        { id: 'support_basic', key: '1', name: 'ศรแห่งแสง', desc: 'โจมตีเป้าหมายเดี่ยว +20 MP', icon: 'assets/ui/skills/support_basic.png', mpCost: 0, mpGain: 20, rageGain: 20, target: 'enemy_single', mult: 0.95, vfx: 'vfx_holy_heal' },
        { id: 'support_s1',    key: '2', name: 'มนต์ฟื้นฟู', desc: 'ฮีลเพื่อนร่วมทีม 1 คน (เลือกเป้าได้)', icon: 'assets/ui/skills/support_s1.png', mpCost: 25, mpGain: 0, rageGain: 25, target: 'ally_single', mult: 1.65, effect: 'heal', vfx: 'vfx_holy_heal' },
        { id: 'support_s2',    key: '3', name: 'พรแห่งแสงสว่าง', desc: 'ฮีลทั้งทีม + ล้างดีบัฟทั้งหมด', icon: 'assets/ui/skills/support_s2.png', mpCost: 40, mpGain: 0, rageGain: 30, target: 'ally_all', mult: 1.15, effect: 'heal_cleanse', vfx: 'vfx_holy_nova' },
        { id: 'support_s3',    key: '4', name: 'บทสวดปลุกพลัง', desc: 'บัฟ ATK +25% ให้ทั้งปาร์ตี้ 2 เทิร์น', icon: 'assets/ui/skills/support_s3.png', mpCost: 35, mpGain: 0, rageGain: 25, target: 'ally_all', mult: 0, effect: 'atk_up', vfx: 'vfx_shield_buff' },
        { id: 'support_ult',   key: '5', name: 'ปาฏิหาริย์นางฟ้า', desc: 'ท่าไม้ตาย: ฟื้นฟู HP หมู่มหาศาล + บัฟ ATK', icon: 'assets/ui/skills/support_ult.png', mpCost: 0, rageCost: 100, target: 'ally_all', mult: 2.1, effect: 'heal_buff', vfx: 'vfx_holy_nova', isUltimate: true },
      ],
    },
    assassin: {
      id: 'assassin',
      heroKey: 'hero_assassin',
      nameTh: 'นักล่าเงา',
      nameEn: 'Assassin',
      roleTag: '[ASSASSIN]',
      roleGroup: 'dps',
      row: 'back',
      color: '#f43f5e',
      portrait: 'assets/sprites/heroes/hero_assassin.png?v=isekai_curated_v1',
      desc: 'ความเร็วสูงสุด ออกเทิร์นไว ปิดฉากเป้าหมายเดี่ยวด้วยคริติคอลสุดรุนแรง',
      baseStats: { hp: 1450, atk: 195, def: 72, spd: 132, crit: 32 },
      skills: [
        { id: 'assassin_basic', key: '1', name: 'มีดสั้นเงา', desc: 'โจมตีรวดเร็ว +20 MP', icon: 'assets/ui/skills/assassin_basic.png', mpCost: 0, mpGain: 20, rageGain: 22, target: 'enemy_single', mult: 1.05, vfx: 'vfx_slash' },
        { id: 'assassin_s1',    key: '2', name: 'แทงจุดตาย', desc: 'โอกาสคริติคอล +45% ใส่เป้าหมายเดี่ยว', icon: 'assets/ui/skills/assassin_s1.png', mpCost: 25, mpGain: 0, rageGain: 25, target: 'enemy_single', mult: 1.65, effect: 'crit_burst', vfx: 'vfx_crit_slash' },
        { id: 'assassin_s2',    key: '3', name: 'คมมีดพิษเงา', desc: 'โจมตี + ติดพิษ/เผาไหม้ 2 เทิร์น', icon: 'assets/ui/skills/assassin_s2.png', mpCost: 30, mpGain: 0, rageGain: 25, target: 'enemy_single', mult: 1.45, effect: 'burn', vfx: 'vfx_shadow_strike' },
        { id: 'assassin_s3',    key: '4', name: 'พายุมีดสังหาร', desc: 'ปามีดโจมตีศัตรูทั้งหมด', icon: 'assets/ui/skills/assassin_s3.png', mpCost: 40, mpGain: 0, rageGain: 30, target: 'enemy_all', mult: 1.25, vfx: 'vfx_shadow_strike' },
        { id: 'assassin_ult',   key: '5', name: 'เงาสังหารไร้ลักษณ์', desc: 'ท่าไม้ตาย: คริติคอลการันตีดาเมจ 3 เท่า!', icon: 'assets/ui/skills/assassin_ult.png', mpCost: 0, rageCost: 100, target: 'enemy_single', mult: 3.0, effect: 'crit_burst', vfx: 'vfx_shadow_strike', isUltimate: true },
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
    tank:      ['อัศวินการ์เดียน เลออน', 'โล่เหล็ก บัลเดอร์', 'พาลาดิน เอเรส'],
    swordsman: ['นักดาบผู้กล้า คิริโตะ', 'ดาบเพลิง ไคล์', 'ซอร์ดมาสเตอร์ เรน'],
    mage:      ['จอมเวท เมกุมิน', 'มหาปราชญ์ เอลิน่า', 'อัครเวท ลูน่า'],
    support:   ['นักบวชแห่งแสง อาควา', 'ซิสเตอร์ ฟลอร่า', 'นักบุญ เซราฟิน่า'],
    assassin:  ['นักล่าเงา คาเงะ', 'เรนเจอร์ อารียา', 'เงาไร้เสียง ซีโร่'],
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

  /**
   * Smart AI Party Filler: fills missing roles (Tank -> Support -> Swordsman/Mage/Assassin)
   * so any 4-member party automatically unlocks Isekai Party Synergy!
   */
  function pickMissingClasses(existingClasses, slotsNeeded) {
    const have = (existingClasses || []).map(normalizeClass);
    const priority = ['tank', 'support', 'swordsman', 'mage', 'assassin'];
    const result = [];
    for (let i = 0; i < slotsNeeded; i++) {
      const current = have.concat(result);
      let pick = priority.find((c) => !current.includes(c));
      if (!pick) pick = priority[(current.length) % priority.length];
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

  global.HeroConfig = {
    HERO_CLASSES,
    CLASS_ORDER: ['tank', 'swordsman', 'mage', 'support', 'assassin'],
    normalizeClass,
    getClass,
    hasPartySynergy,
    pickMissingClasses,
    makeSmartBotMember,
  };
})(typeof window !== 'undefined' ? window : globalThis);
