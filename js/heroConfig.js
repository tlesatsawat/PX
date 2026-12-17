(function (global) {
  'use strict';

  const CLASSES = {
    tank: {
      id: 'tank',
      name: 'Vanguard',
      thName: 'อัศวินโล่',
      role: 'front',
      roleLabel: 'แนวหน้า',
      rolePriority: 0,
      isRanged: false,
      color: '#5fa8ff',
      accent: '#d6ecff',
      baseStats: { hp: 220, atk: 24, def: 18, spd: 9 },
      skills: [
        {
          id: 'basic',
          name: 'ฟาดโล่',
          cost: 0,
          gainMp: 25,
          desc: 'โจมตีเป้าเดี่ยว +25 MP',
          type: 'basic'
        },
        {
          id: 'guard',
          name: 'ตั้งป้อม',
          cost: 0,
          gainMp: 30,
          desc: 'เกราะหนาลดดาเมจ +30 MP',
          type: 'guard',
          shieldAmount: 45,
          healAmount: 22
        },
        {
          id: 'class',
          name: 'ยั่วยุพิทักษ์',
          cost: 40,
          gainMp: 0,
          desc: 'ยั่วยุ 2 เทิร์น + โล่ทั้งทีม',
          type: 'tank_taunt'
        },
        {
          id: 'pow',
          name: 'คลื่นพสุธา',
          cost: 100,
          gainMp: 0,
          desc: 'POW ทะลุแนวหน้า โดน 3 ตัว',
          type: 'pow_aoe',
          multiplier: 1.45
        }
      ]
    },
    swordsman: {
      id: 'swordsman',
      name: 'Blademaster',
      thName: 'นักดาบ',
      role: 'front',
      roleLabel: 'แนวหน้า',
      rolePriority: 0,
      isRanged: false,
      color: '#ff7b54',
      accent: '#ffe0b5',
      baseStats: { hp: 175, atk: 34, def: 12, spd: 12 },
      skills: [
        {
          id: 'basic',
          name: 'ฟันผ่า',
          cost: 0,
          gainMp: 25,
          desc: 'ฟันประชิดเป้าเดี่ยว +25 MP',
          type: 'basic'
        },
        {
          id: 'guard',
          name: 'ลับคมดาบ',
          cost: 0,
          gainMp: 30,
          desc: 'ATK +35% เทิร์นหน้า +30 MP',
          type: 'atk_buff',
          shieldAmount: 20
        },
        {
          id: 'class',
          name: 'ทะลายเกราะ',
          cost: 40,
          gainMp: 0,
          desc: 'ฟันแรง 1.45x + ลด DEF 50%',
          type: 'swordsman_break'
        },
        {
          id: 'pow',
          name: 'ดาบผ่ามิติ',
          cost: 100,
          gainMp: 0,
          desc: 'POW คลื่นดาบทะลุ 3 ตัว',
          type: 'pow_aoe',
          multiplier: 1.75
        }
      ]
    },
    assassin: {
      id: 'assassin',
      name: 'Shadow',
      thName: 'นักฆ่า',
      role: 'mid',
      roleLabel: 'แถวกลาง',
      rolePriority: 1,
      isRanged: false,
      color: '#c97bff',
      accent: '#f0d6ff',
      baseStats: { hp: 145, atk: 38, def: 8, spd: 16 },
      skills: [
        {
          id: 'basic',
          name: 'แทงเงา',
          cost: 0,
          gainMp: 25,
          desc: 'โจมตีไว +25 MP',
          type: 'basic'
        },
        {
          id: 'guard',
          name: 'อำพราง',
          cost: 0,
          gainMp: 30,
          desc: 'หลบหลีก + ATK ขึ้น +30 MP',
          type: 'atk_buff',
          shieldAmount: 24
        },
        {
          id: 'class',
          name: 'มีดอาบพิษ',
          cost: 40,
          gainMp: 0,
          desc: 'คริติคอลสูง + พิษ 3 เทิร์น',
          type: 'assassin_poison'
        },
        {
          id: 'pow',
          name: 'พายุสังหาร',
          cost: 100,
          gainMp: 0,
          desc: 'POW เฉือนทะลุทั้งแนว 3 ตัว',
          type: 'pow_aoe',
          multiplier: 1.85
        }
      ]
    },
    mage: {
      id: 'mage',
      name: 'Archmage',
      thName: 'จอมเวท',
      role: 'back',
      roleLabel: 'แนวหลัง',
      rolePriority: 2,
      isRanged: true,
      color: '#4de1ff',
      accent: '#d4f8ff',
      baseStats: { hp: 135, atk: 40, def: 7, spd: 13 },
      skills: [
        {
          id: 'basic',
          name: 'ศรเวท',
          cost: 0,
          gainMp: 25,
          desc: 'ยิงพลังแนวราบ +25 MP',
          type: 'basic'
        },
        {
          id: 'guard',
          name: 'มานาชีลด์',
          cost: 0,
          gainMp: 30,
          desc: 'กางบาเรียเวท +30 MP',
          type: 'guard',
          shieldAmount: 35,
          healAmount: 15
        },
        {
          id: 'class',
          name: 'หอกน้ำแข็ง',
          cost: 40,
          gainMp: 0,
          desc: 'ลด SPD + ผลักเทิร์นท้ายแถว',
          type: 'mage_frost'
        },
        {
          id: 'pow',
          name: 'เลเซอร์ดารา',
          cost: 100,
          gainMp: 0,
          desc: 'POW ลำแสงทะลุ 3 ศัตรู',
          type: 'pow_aoe',
          multiplier: 1.9
        }
      ]
    },
    support: {
      id: 'support',
      name: 'Cleric',
      thName: 'นักบวช',
      role: 'back',
      roleLabel: 'แนวหลัง',
      rolePriority: 2,
      isRanged: true,
      color: '#6dff9e',
      accent: '#e3ffea',
      baseStats: { hp: 160, atk: 24, def: 11, spd: 14 },
      skills: [
        {
          id: 'basic',
          name: 'ลำแสงศักดิ์สิทธิ์',
          cost: 0,
          gainMp: 25,
          desc: 'ยิงพลังแสง +25 MP',
          type: 'basic'
        },
        {
          id: 'guard',
          name: 'พรแห่งแสง',
          cost: 0,
          gainMp: 30,
          desc: 'ฮีลตัวเอง 45 + โล่ +30 MP',
          type: 'guard',
          shieldAmount: 25,
          healAmount: 45
        },
        {
          id: 'class',
          name: 'ชำระล้างหมู่',
          cost: 40,
          gainMp: 0,
          desc: 'ฮีลทั้งทีม + ล้างดีบัฟ',
          type: 'support_cleanse'
        },
        {
          id: 'pow',
          name: 'ปาฏิหาริย์ชุบชีวิต',
          cost: 100,
          gainMp: 0,
          desc: 'POW ชุบเพื่อน + ฮีลเต็มกำลัง',
          type: 'support_revive'
        }
      ]
    }
  };

  const CLASS_ORDER = ['tank', 'swordsman', 'assassin', 'mage', 'support'];

  const STAGES = [
    {
      id: 1,
      name: 'ด่าน 1: ป่าชายแดน',
      enemies: ['swordsman', 'assassin', 'mage'],
      scale: 0.78,
      rewardGold: 120,
      rewardHonor: 20
    },
    {
      id: 2,
      name: 'ด่าน 2: หุบเขาอสูร',
      enemies: ['tank', 'assassin', 'support'],
      scale: 0.92,
      rewardGold: 170,
      rewardHonor: 30
    },
    {
      id: 3,
      name: 'ด่าน 3: ป้อมปราการเหล็ก',
      enemies: ['tank', 'swordsman', 'mage'],
      scale: 1.06,
      rewardGold: 230,
      rewardHonor: 40
    },
    {
      id: 4,
      name: 'ด่าน 4: วิหารจันทรา',
      enemies: ['swordsman', 'assassin', 'support'],
      scale: 1.22,
      rewardGold: 300,
      rewardHonor: 55
    },
    {
      id: 5,
      name: 'ด่าน 5: บัลลังก์ราชาพิกเซล',
      enemies: ['tank', 'mage', 'support'],
      scale: 1.38,
      rewardGold: 420,
      rewardHonor: 80
    }
  ];

  const EQUIPMENT = [
    { id: 'wpn_iron_sword', name: 'ดาบเหล็กกล้า', slot: 'weapon', priceGold: 100, priceHonor: 0, bonus: { atk: 6 } },
    { id: 'wpn_arcane_rod', name: 'คทาคริสตัล', slot: 'weapon', priceGold: 160, priceHonor: 0, bonus: { atk: 10, spd: 1 } },
    { id: 'wpn_shadow_fang', name: 'มีดเขี้ยวเงา', slot: 'weapon', priceGold: 220, priceHonor: 20, bonus: { atk: 13, spd: 2 } },
    { id: 'wpn_legend_blade', name: 'ศาสตราตำนาน', slot: 'weapon', priceGold: 360, priceHonor: 45, bonus: { atk: 19, hp: 20 } },

    { id: 'arm_leather', name: 'เกราะหนังนักรบ', slot: 'armor', priceGold: 100, priceHonor: 0, bonus: { hp: 25, def: 3 } },
    { id: 'arm_steel_plate', name: 'เกราะเหล็กอัศวิน', slot: 'armor', priceGold: 180, priceHonor: 0, bonus: { hp: 45, def: 6 } },
    { id: 'arm_mystic_robe', name: 'ผ้าคลุมจอมเวท', slot: 'armor', priceGold: 230, priceHonor: 20, bonus: { hp: 35, def: 5, spd: 2 } },
    { id: 'arm_dragon_mail', name: 'เกราะเกล็ดมังกร', slot: 'armor', priceGold: 380, priceHonor: 50, bonus: { hp: 75, def: 10 } },

    { id: 'acc_swift_boots', name: 'รองเท้าลมกรด', slot: 'accessory', priceGold: 140, priceHonor: 0, bonus: { spd: 3, atk: 2 } },
    { id: 'acc_life_charm', name: 'เครื่องรางชีวิต', slot: 'accessory', priceGold: 190, priceHonor: 15, bonus: { hp: 50, def: 2 } },
    { id: 'acc_war_ring', name: 'แหวนจอมทัพ', slot: 'accessory', priceGold: 260, priceHonor: 30, bonus: { atk: 10, def: 4 } },
    { id: 'acc_crown_star', name: 'มงกุฎดารา', slot: 'accessory', priceGold: 400, priceHonor: 60, bonus: { hp: 60, atk: 12, spd: 3 } }
  ];

  function getEquipmentById(id) {
    return EQUIPMENT.find((item) => item.id === id) || null;
  }

  function getComputedStats(classId, equippedMap) {
    const cls = CLASSES[classId] || CLASSES.tank;
    const stats = Object.assign({}, cls.baseStats);
    const eq = (equippedMap && equippedMap[classId]) || {};
    for (const slot of ['weapon', 'armor', 'accessory']) {
      const item = eq[slot] ? getEquipmentById(eq[slot]) : null;
      if (item && item.bonus) {
        stats.hp += item.bonus.hp || 0;
        stats.atk += item.bonus.atk || 0;
        stats.def += item.bonus.def || 0;
        stats.spd += item.bonus.spd || 0;
      }
    }
    return stats;
  }

  global.HeroConfig = {
    CLASSES,
    CLASS_ORDER,
    STAGES,
    EQUIPMENT,
    getEquipmentById,
    getComputedStats
  };
})(window);
