/**
 * Pixel Legends Online - Central Skill Configuration, Resource Rules & Modifier Pipeline
 * DDTank-style 8-Skill System with Mana, Rage, Quota, Cooldown & Exclusive Validation.
 */
(function (global) {
  'use strict';

  const MAX_MANA = 100;
  const MAX_RAGE = 100;
  const MANA_PER_10PX = 1.5; // 1.5 Mana per 10px walked
  const RAGE_ON_DEAL_DMG = 20;
  const RAGE_ON_TAKE_DMG = 25;

  /**
   * 8 Official Battle Skills Schema
   */
  const SKILL_LIST = [
    {
      id: 'plus_one_attack',
      key: '1',
      name: '+1 Attack (ยิงซ้ำ 2 ชุด)',
      shortName: '+1 ชุด',
      description: 'ยิงกระสุนซ้ำเป็น 2 ชุด (หน่วง 350ms) ด้วยมุมและความแรงเดิม',
      icon: 'images/icon_stamina.png',
      category: 'BASIC',
      manaCost: 35,
      rageCost: 0,
      maxUsesPerMatch: null,
      cooldown: 0,
      instantCast: false,
      isExclusive: false,
    },
    {
      id: 'three_way_split',
      key: '2',
      name: '3-Way Split (ยิงกระจาย 3 ทาง)',
      shortName: '3 ทาง',
      description: 'ปล่อยกระสุน 3 นัดพร้อมกันที่มุมเดิม, +5° และ -5° (ดาเมจ x0.5 ต่อนัด)',
      icon: 'images/icon_skill.png',
      category: 'BASIC',
      manaCost: 40,
      rageCost: 0,
      maxUsesPerMatch: null,
      cooldown: 0,
      instantCast: false,
      isExclusive: false,
    },
    {
      id: 'damage_boost_50',
      key: '3',
      name: 'Damage +50% (เพิ่มพลังโจมตี)',
      shortName: '+50%',
      description: 'เพิ่มความเสียหายของกระสุนทุกนัดในเทิร์นนี้ x1.5 เท่า',
      icon: 'images/icon_stat_atk.png',
      category: 'BASIC',
      manaCost: 30,
      rageCost: 0,
      maxUsesPerMatch: null,
      cooldown: 0,
      instantCast: false,
      isExclusive: false,
    },
    {
      id: 'crater_bomb',
      key: '4',
      name: 'Crater Bomb (ระเบิดขุดหลุมลึก)',
      shortName: 'ขุดหลุม',
      description: 'ดาเมจเหลือ x0.3 แต่ขยายรัศมีขุดหลุมทำลายฉาก x2.5 เท่า (ใช้ได้ 3 ครั้ง/เกม)',
      icon: 'images/icon_fire.png',
      category: 'CONSUMABLE',
      manaCost: 35,
      rageCost: 0,
      maxUsesPerMatch: 3,
      cooldown: 1,
      instantCast: false,
      isExclusive: false,
    },
    {
      id: 'teleport_shot',
      key: '5',
      name: 'Teleport Shot (กระสุนเคลื่อนย้าย)',
      shortName: 'วาร์ป',
      description: 'ย้ายตัวละครไปยังจุดที่กระสุนตกกระทบ ไม่ทำดาเมจและไม่ทำลายฉาก (ห้ามใช้ร่วมสกิลโจมตีอื่น)',
      icon: 'images/icon_portal.png',
      category: 'CONSUMABLE',
      manaCost: 50,
      rageCost: 0,
      maxUsesPerMatch: 2,
      cooldown: 2,
      instantCast: false,
      isExclusive: true,
    },
    {
      id: 'freeze_trap',
      key: '6',
      name: 'Freeze Trap (กระสุนแช่แข็ง)',
      shortName: 'แช่แข็ง',
      description: 'แช่แข็งเป้าหมายที่โดนระเบิด 2 เทิร์น (ข้ามเทิร์นและลดดาเมจที่ได้รับ 50%) ใช้ได้ 1 ครั้ง',
      icon: 'images/icon_stat_def.png',
      category: 'CONSUMABLE',
      manaCost: 60,
      rageCost: 0,
      maxUsesPerMatch: 1,
      cooldown: 0,
      instantCast: false,
      isExclusive: true,
    },
    {
      id: 'emergency_heal',
      key: '7',
      name: 'Emergency Heal (ฟื้นฟูฉุกเฉิน)',
      shortName: 'ฮีล 25%',
      description: 'กดแล้วฟื้นฟู HP ทันที 25% ของ Max HP (เดินและยิงต่อได้ในเทิร์นเดิม) ใช้ได้ 1 ครั้ง',
      icon: 'images/icon_stat_hp.png',
      category: 'CONSUMABLE',
      manaCost: 30,
      rageCost: 0,
      maxUsesPerMatch: 1,
      cooldown: 0,
      instantCast: true,
      isExclusive: false,
    },
    {
      id: 'pow_ultimate',
      key: '8',
      name: 'POW Ultimate (ท่าไม้ตายประจำตัว)',
      shortName: 'POW!',
      description: 'ใช้ Rage 100 ปล่อยกระสุนยักษ์ x2 ดาเมจ x2.5 และระเบิดกว้าง x1.8 (ห้ามใช้ร่วมสกิลอื่น)',
      icon: 'images/icon_battle.png',
      category: 'ULTIMATE',
      manaCost: 0,
      rageCost: 100,
      maxUsesPerMatch: null,
      cooldown: 0,
      instantCast: false,
      isExclusive: true,
    },
  ];

  const SKILL_MAP = Object.create(null);
  SKILL_LIST.forEach((s) => {
    SKILL_MAP[s.id] = s;
  });

  function getDefaultModifiers() {
    return {
      burstCount: 1,
      burstDelayMs: 350,
      splitWays: 1,
      damageMultiplier: 1.0,
      radiusMultiplier: 1.0,
      projectileScale: 1.0,
      effectType: 'NORMAL', // 'NORMAL' | 'TELEPORT' | 'FREEZE'
      skillsUsed: [],
    };
  }

  function createPlayerSkillRuntime() {
    const skills = Object.create(null);
    SKILL_LIST.forEach((s) => {
      skills[s.id] = {
        usedCount: 0,
        currentCooldown: 0,
        usedThisTurn: false,
      };
    });
    return {
      maxMana: MAX_MANA,
      currentMana: MAX_MANA,
      maxRage: MAX_RAGE,
      currentRage: 0,
      frozenTurns: 0,
      skills,
      activeTurnModifiers: getDefaultModifiers(),
      turnHasExclusive: false,
      turnHasAttackSkill: false,
    };
  }

  /**
   * 6-Step Ordered Validation Pipeline for Skill Activation
   */
  function canUseSkill(playerCtx, skillOrId) {
    const skill = typeof skillOrId === 'string' ? SKILL_MAP[skillOrId] : skillOrId;
    if (!skill || !playerCtx) {
      return { ok: false, reason: 'invalid' };
    }
    const rt = playerCtx.skillRuntime || playerCtx;
    const state = rt.skills && rt.skills[skill.id];
    if (!state) {
      return { ok: false, reason: 'invalid' };
    }

    // 1. Must be player's active turn & not charging/firing/animating
    if (!playerCtx.isMyTurn || playerCtx.isFiring) {
      return { ok: false, reason: 'not_turn' };
    }

    // 2. Match Quota check
    if (skill.maxUsesPerMatch !== null && state.usedCount >= skill.maxUsesPerMatch) {
      return { ok: false, reason: 'exhausted' };
    }

    // 3. Cooldown check
    if (state.currentCooldown > 0) {
      return { ok: false, reason: 'cooldown', cooldownLeft: state.currentCooldown };
    }

    // 4. Resource check (Mana or Rage)
    if (skill.category === 'ULTIMATE') {
      if ((rt.currentRage || 0) < skill.rageCost) {
        return { ok: false, reason: 'no_resource' };
      }
    } else if ((rt.currentMana || 0) < skill.manaCost) {
      return { ok: false, reason: 'no_resource' };
    }

    // 5. No duplicate cast of same skill within a single turn
    if (state.usedThisTurn) {
      return { ok: false, reason: 'used_this_turn' };
    }

    // 6. Exclusivity conflicts
    if (rt.turnHasExclusive && !skill.instantCast) {
      return { ok: false, reason: 'exclusive_conflict' };
    }
    if (skill.isExclusive && rt.turnHasAttackSkill) {
      return { ok: false, reason: 'exclusive_conflict' };
    }

    return { ok: true, reason: 'ok' };
  }

  /**
   * Apply skill cost, cooldown, quota, and projectile modifiers after validation passes.
   */
  function activateSkill(playerCtx, skillOrId) {
    const skill = typeof skillOrId === 'string' ? SKILL_MAP[skillOrId] : skillOrId;
    const check = canUseSkill(playerCtx, skill);
    if (!check.ok) return check;

    const rt = playerCtx.skillRuntime || playerCtx;
    const st = rt.skills[skill.id];
    const mod = rt.activeTurnModifiers;

    if (skill.category === 'ULTIMATE') {
      rt.currentRage = Math.max(0, (rt.currentRage || 0) - skill.rageCost);
    } else {
      rt.currentMana = Math.max(0, Number(((rt.currentMana || 0) - skill.manaCost).toFixed(2)));
    }

    st.usedCount += 1;
    st.usedThisTurn = true;
    if (skill.cooldown > 0) {
      st.currentCooldown = skill.cooldown;
    }

    if (skill.isExclusive) {
      rt.turnHasExclusive = true;
    }
    if (!skill.instantCast) {
      rt.turnHasAttackSkill = true;
    }

    mod.skillsUsed.push(skill.id);

    switch (skill.id) {
      case 'plus_one_attack':
        mod.burstCount = 2;
        mod.burstDelayMs = 350;
        break;
      case 'three_way_split':
        mod.splitWays = 3;
        mod.damageMultiplier = Number((mod.damageMultiplier * 0.5).toFixed(4));
        break;
      case 'damage_boost_50':
        mod.damageMultiplier = Number((mod.damageMultiplier * 1.5).toFixed(4));
        break;
      case 'crater_bomb':
        mod.damageMultiplier = Number((mod.damageMultiplier * 0.3).toFixed(4));
        mod.radiusMultiplier = Number((mod.radiusMultiplier * 2.5).toFixed(4));
        break;
      case 'teleport_shot':
        mod.effectType = 'TELEPORT';
        mod.damageMultiplier = 0;
        mod.radiusMultiplier = 0;
        break;
      case 'freeze_trap':
        mod.effectType = 'FREEZE';
        break;
      case 'pow_ultimate':
        mod.projectileScale = 2.0;
        mod.damageMultiplier = 2.5;
        mod.radiusMultiplier = 1.8;
        break;
      case 'emergency_heal':
      default:
        break;
    }

    return { ok: true, skill, modifiers: Object.assign({}, mod) };
  }

  function onTurnStart(rt) {
    if (!rt) return;
    rt.currentMana = rt.maxMana || MAX_MANA;
  }

  function onTurnEnd(rt) {
    if (!rt) return;
    rt.activeTurnModifiers = getDefaultModifiers();
    rt.turnHasExclusive = false;
    rt.turnHasAttackSkill = false;
    Object.keys(rt.skills || {}).forEach((id) => {
      const s = rt.skills[id];
      if (!s.usedThisTurn && s.currentCooldown > 0) {
        s.currentCooldown -= 1;
      }
      s.usedThisTurn = false;
    });
  }

  global.SkillConfig = {
    MAX_MANA,
    MAX_RAGE,
    MANA_PER_10PX,
    RAGE_ON_DEAL_DMG,
    RAGE_ON_TAKE_DMG,
    SKILLS: SKILL_LIST,
    SKILL_MAP,
    getDefaultModifiers,
    createPlayerSkillRuntime,
    canUseSkill,
    activateSkill,
    onTurnStart,
    onTurnEnd,
  };
})(typeof window !== 'undefined' ? window : globalThis);
