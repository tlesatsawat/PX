/**
 * Pixel Legends Online - Dynamic Dungeon & Boss CMS DataStore (DungeonDataStore)
 * Supports 3 Core Dungeons + Admin Custom Special Dungeons, Boss Editor,
 * Minimum Difficulty Locks, Wave Definitions, and Loot Tables.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'plo_dungeon_cms_v4'; // v3: new 6-chapter artwork + fix dead extraStages return (was 3 dungeons)
  const ADMIN_PIN_KEY = 'plo_dungeon_admin_pin';
  const DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'heroic'];

  const DIFFICULTY_META = {
    easy:   { id: 'easy',   label: 'EASY',   th: 'ง่าย',      color: '#4ade80', hpMult: 1.0,  atkMult: 1.0,  defMult: 1.0,  accDefault: 55 },
    normal: { id: 'normal', label: 'NORMAL', th: 'ปกติ',      color: '#38bdf8', hpMult: 1.55, atkMult: 1.35, defMult: 1.25, accDefault: 70 },
    hard:   { id: 'hard',   label: 'HARD',   th: 'ยาก',       color: '#f59e0b', hpMult: 2.35, atkMult: 1.85, defMult: 1.6,  accDefault: 82 },
    heroic: { id: 'heroic', label: 'HEROIC', th: 'วีรบุรุษ', color: '#f43f5e', hpMult: 3.5,  atkMult: 2.55, defMult: 2.1,  accDefault: 94 },
  };

  const TERRAIN_THEMES = {
    forest:          { id: 'forest',          name: 'ป่าเยลลี่มรกต (Emerald Forest)',       mapId: 'green_valley' },
    sky:             { id: 'sky',             name: 'วิหารเวหาลอยฟ้า (Sky Temple)',         mapId: 'sky_temple' },
    ocean:           { id: 'ocean',           name: 'วังบาดาลจ้าวสมุทร (Abyssal Ocean)',     mapId: 'ocean_palace' },
    volcano:         { id: 'volcano',         name: 'ปราสาทลาวาเพลิง (Volcano Keep)',       mapId: 'volcano_keep' },
    crystal_cavern:  { id: 'crystal_cavern',  name: 'เหมืองคริสตัลใต้พิภพ (Crystal Cavern)', mapId: 'crystal_cavern' },
    ghost_galleon:   { id: 'ghost_galleon',   name: 'เรือโจรสลัดผีสิง (Ghost Galleon)',       mapId: 'ghost_galleon' },
    clockwork_tower: { id: 'clockwork_tower', name: 'หอคอยนาฬิกากลไก (Clockwork Tower)',    mapId: 'clockwork_tower' },
    pharaoh_pyramid: { id: 'pharaoh_pyramid', name: 'วิหารทะเลทรายฟาโรห์ (Pharaoh Pyramid)', mapId: 'pharaoh_pyramid' },
    cursed_woods:    { id: 'cursed_woods',    name: 'ป่าต้องสาปแม่มด (Cursed Woods)',         mapId: 'cursed_woods' },
    frost_glacier:   { id: 'frost_glacier',   name: 'ยอดเขาหิมะเยือกแข็ง (Frost Glacier)',   mapId: 'frost_glacier' },
    molten_caldera:  { id: 'molten_caldera',  name: 'ปล่องภูเขาไฟมังกร (Molten Caldera)',     mapId: 'molten_caldera' },
    elven_sky:       { id: 'elven_sky',       name: 'สวนลอยฟ้าเอลฟ์ (Elven Sky Garden)',     mapId: 'elven_sky' },
    demon_citadel:   { id: 'demon_citadel',   name: 'ป้อมปราการจอมมาร (Demon Citadel)',      mapId: 'demon_citadel' },
    astral_cosmos:   { id: 'astral_cosmos',   name: 'มิติแห่งดวงดาว (Astral Cosmos)',        mapId: 'astral_cosmos' },
  };

  const MONSTER_TEMPLATES = {
    slime_green: {
      id: 'slime_green',
      name: 'สไลม์เขียวมรกต',
      sprite: 'assets/sprites/dungeons/slime_green.png',
      size: 48,
      flying: false,
      baseHP: 420,
      baseATK: 72,
      DEF: 18,
      accuracy: 60,
      skill: 'slime_hop',
    },
    slime_spike: {
      id: 'slime_spike',
      name: 'สไลม์หนามพิษ',
      sprite: 'assets/sprites/dungeons/slime_spike.png',
      size: 48,
      flying: false,
      baseHP: 520,
      baseATK: 90,
      DEF: 26,
      accuracy: 68,
      skill: 'poison_needle',
    },
    bird_scout: {
      id: 'bird_scout',
      name: 'เหยี่ยวเกราะเหล็ก',
      sprite: 'assets/sprites/dungeons/bird_scout.png',
      size: 52,
      flying: true,
      baseHP: 640,
      baseATK: 112,
      DEF: 32,
      accuracy: 74,
      skill: 'dive_shot',
    },
    bird_bomber: {
      id: 'bird_bomber',
      name: 'นกฮูกทิ้งระเบิด',
      sprite: 'assets/sprites/dungeons/bird_bomber.png',
      size: 52,
      flying: true,
      baseHP: 760,
      baseATK: 128,
      DEF: 38,
      accuracy: 78,
      skill: 'bomb_drop',
    },
    fish_piranha: {
      id: 'fish_piranha',
      name: 'ปิรันย่าเกราะหนาม',
      sprite: 'assets/sprites/dungeons/fish_piranha.png',
      size: 52,
      flying: false,
      baseHP: 960,
      baseATK: 150,
      DEF: 52,
      accuracy: 80,
      skill: 'bubble_burst',
    },
    fish_jellyfish: {
      id: 'fish_jellyfish',
      name: 'แมงกะพรุนไฟฟ้า',
      sprite: 'assets/sprites/dungeons/fish_jellyfish.png',
      size: 52,
      flying: true,
      baseHP: 880,
      baseATK: 145,
      DEF: 44,
      accuracy: 84,
      skill: 'lightning_shock',
    },
    crystal_bat: {
      id: 'crystal_bat', name: 'ค้างคาวคริสตัล',
      sprite: 'assets/pve_stages/minion_crystal_bat.png', size: 48, flying: true,
      baseHP: 460, baseATK: 85, DEF: 22, accuracy: 64, skill: 'dive_shot',
    },
    skeleton_pirate: {
      id: 'skeleton_pirate', name: 'ลูกเรือโครงกระดูก',
      sprite: 'assets/pve_stages/minion_skeleton_pirate.png', size: 48, flying: false,
      baseHP: 540, baseATK: 96, DEF: 26, accuracy: 66, skill: 'bubble_burst',
    },
    clock_drone: {
      id: 'clock_drone', name: 'โดรนเฟืองกลไก',
      sprite: 'assets/pve_stages/minion_clock_drone.png', size: 48, flying: true,
      baseHP: 680, baseATK: 118, DEF: 38, accuracy: 74, skill: 'bomb_drop',
    },
    desert_scarab: {
      id: 'desert_scarab', name: 'แมลงปีกแข็งทะเลทราย',
      sprite: 'assets/pve_stages/minion_desert_scarab.png', size: 48, flying: false,
      baseHP: 760, baseATK: 126, DEF: 48, accuracy: 74, skill: 'sticky_slime',
    },
    cursed_pumpkin: {
      id: 'cursed_pumpkin', name: 'ฟักทองต้องสาป',
      sprite: 'assets/pve_stages/minion_cursed_pumpkin.png', size: 48, flying: false,
      baseHP: 800, baseATK: 136, DEF: 34, accuracy: 78, skill: 'poison_needle',
    },
    ice_wolf: {
      id: 'ice_wolf', name: 'หมาป่าน้ำแข็ง',
      sprite: 'assets/pve_stages/minion_ice_wolf.png', size: 48, flying: false,
      baseHP: 960, baseATK: 158, DEF: 48, accuracy: 82, skill: 'freeze_shard',
    },
    magma_imp: {
      id: 'magma_imp', name: 'อิมพ์ลาวาเพลิง',
      sprite: 'assets/pve_stages/minion_magma_imp.png', size: 48, flying: true,
      baseHP: 1050, baseATK: 172, DEF: 44, accuracy: 84, skill: 'bomb_drop',
    },
    forest_sprite: {
      id: 'forest_sprite', name: 'ภูติพฤกษาเอลฟ์',
      sprite: 'assets/pve_stages/minion_forest_sprite.png', size: 48, flying: true,
      baseHP: 1120, baseATK: 175, DEF: 52, accuracy: 86, skill: 'heal_pulse',
    },
    void_imp: {
      id: 'void_imp', name: 'อิมพ์อเวจี',
      sprite: 'assets/pve_stages/minion_void_imp.png', size: 48, flying: true,
      baseHP: 1350, baseATK: 210, DEF: 62, accuracy: 90, skill: 'lightning_shock',
    },
    star_wisp: {
      id: 'star_wisp', name: 'วิญญาณดวงดาว',
      sprite: 'assets/pve_stages/minion_star_wisp.png', size: 48, flying: true,
      baseHP: 1550, baseATK: 235, DEF: 68, accuracy: 92, skill: 'gravity_pull',
    },
  };

  function makeDiffStats(baseHp, baseAtk, baseDef) {
    const out = {};
    DIFFICULTY_ORDER.forEach((d) => {
      const m = DIFFICULTY_META[d];
      out[d] = {
        maxHP: Math.round(baseHp * m.hpMult),
        baseATK: Math.round(baseAtk * m.atkMult),
        DEF: Math.round(baseDef * m.defMult),
        accuracy: m.accDefault,
      };
    });
    return out;
  }

  function createDefaultData() {
    const data = {
      version: 1,
      bosses: {
        boss_king_slime: {
          id: 'boss_king_slime',
          name: 'ราชินีป่าผู้พิทักษ์ (Forest Queen)',
          sprite: 'assets/sprites/bosses/boss_gorgon.png',
          flying: true,
          size: 160,
          stats: makeDiffStats(1800, 115, 42),
          skills: {
            quake_jump: true,
            sticky_slime: true,
            summon_slimes: true,
            three_way: false,
            mana_drain: false,
            tsunami: false,
            enrage_double: false,
            enrage_pct: 50,
          },
        },
        boss_phoenix_griffin: {
          id: 'boss_phoenix_griffin',
          name: 'เมคาไททันเหล็กกล้า (Mecha Titan)',
          sprite: 'assets/sprites/bosses/boss_frost_guardian.png',
          flying: false,
          size: 180,
          stats: makeDiffStats(2600, 155, 58),
          skills: {
            gale_wind: true,
            feather_fan_5: true,
            firestorm_ult: true,
            three_way: true,
            mana_drain: false,
            tsunami: false,
            summon_slimes: false,
            enrage_double: false,
            enrage_pct: 45,
          },
        },
        boss_leviathan_fish: {
          id: 'boss_leviathan_fish',
          name: 'ราชาโจรสลัดผู้ไร้เงา (Pirate King)',
          sprite: 'assets/sprites/bosses/boss_minotaur.png',
          flying: false,
          size: 160,
          stats: makeDiffStats(3600, 205, 82),
          skills: {
            tsunami_wave: true,
            hydro_pierce: true,
            enrage_double: true,
            three_way: true,
            mana_drain: true,
            tsunami: true,
            summon_slimes: false,
            enrage_pct: 40,
          },
        },
        boss_lava_demon: {
          id: 'boss_lava_demon',
          name: 'ราชินีมดเหล็กเพลิง (Queen Ant)',
          sprite: 'assets/sprites/bosses/boss_demon_slime.png',
          flying: false,
          size: 160,
          stats: makeDiffStats(3200, 190, 75),
          skills: {
            quake_jump: true,
            firestorm_ult: true,
            enrage_double: true,
            three_way: true,
            mana_drain: false,
            tsunami: false,
            summon_slimes: false,
            enrage_pct: 45,
          },
        },
      },
      dungeons: [
        {
          id: 'slime_forest',
          name: 'ป่าเยลลี่มรกต (Slime Forest)',
          desc: 'ป่าแฟนตาซีที่เต็มไปด้วยสไลม์ใสและราชาสไลม์มงกุฎทอง เหมาะสำหรับผู้เริ่มต้น',
          badge: 'DUNGEON 1',
          theme: 'forest',
          minDifficulty: 'easy',
          enabledDifficulties: ['easy', 'normal', 'hard', 'heroic'],
          bossId: 'boss_king_slime',
          visible: true,
          isCore: true,
          waves: [
            { wave: 1, enemies: [{ kind: 'minion', id: 'slime_green', count: 2 }] },
            { wave: 2, enemies: [{ kind: 'minion', id: 'slime_green', count: 1 }, { kind: 'minion', id: 'slime_spike', count: 2 }] },
            { wave: 3, enemies: [{ kind: 'boss', id: 'boss_king_slime', count: 1 }] },
          ],
          lootTable: {
            easy:   { goldMin: 200,  goldMax: 400,  stoneLv: 1, stoneQty: 2, drops: ['ชุดชาวบ้านนักผจญภัย', 'หมวกนักผจญภัย'] },
            normal: { goldMin: 500,  goldMax: 800,  stoneLv: 2, stoneQty: 3, drops: ['หมวกสไลม์ราชา', 'ปืนใหญ่ทองเหลือง'] },
            hard:   { goldMin: 1000, goldMax: 1500, stoneLv: 3, stoneQty: 4, drops: ['คทาเวทมนตร์', 'ปืนใหญ่โบราณ', 'ชุดเกราะอัศวิน'] },
            heroic: { goldMin: 2500, goldMax: 3500, stoneLv: 4, stoneQty: 5, drops: ['ขวานศึกยักษ์', 'มงกุฎรัตติกาล'] },
          },
        },
        {
          id: 'sky_sanctuary',
          name: 'วิหารเวหาพญานก (Sky Avian Sanctuary)',
          desc: 'วิหารหินอ่อนลอยฟ้า ศัตรูบินกลางอากาศ ต้องอาศัยการเล็งมุมสูงและคำนวณลม',
          badge: 'DUNGEON 2',
          theme: 'sky',
          minDifficulty: 'normal',
          enabledDifficulties: ['normal', 'hard', 'heroic'],
          bossId: 'boss_phoenix_griffin',
          visible: true,
          isCore: true,
          waves: [
            { wave: 1, enemies: [{ kind: 'minion', id: 'bird_scout', count: 2 }] },
            { wave: 2, enemies: [{ kind: 'minion', id: 'bird_scout', count: 1 }, { kind: 'minion', id: 'bird_bomber', count: 2 }] },
            { wave: 3, enemies: [{ kind: 'boss', id: 'boss_phoenix_griffin', count: 1 }] },
          ],
          lootTable: {
            easy:   { goldMin: 200,  goldMax: 400,  stoneLv: 1, stoneQty: 2, drops: [] },
            normal: { goldMin: 500,  goldMax: 800,  stoneLv: 2, stoneQty: 3, drops: ['ปีกขนนกเวหา', 'หมวกขนนกเหยี่ยว'] },
            hard:   { goldMin: 1000, goldMax: 1500, stoneLv: 3, stoneQty: 4, drops: ['คทาเวทมนตร์', 'ชุดคลุมจอมเวท'] },
            heroic: { goldMin: 2500, goldMax: 3800, stoneLv: 4, stoneQty: 5, drops: ['ปีกเพลิงสุริยัน', 'ขวานศึกยักษ์'] },
          },
        },
        {
          id: 'ocean_palace',
          name: 'วังบาดาลจ้าวสมุทร (Abyssal Ocean Palace)',
          desc: 'ห้วงสมุทรลึกอันตรายระดับสูง พบกับฝูงปิรันย่า แมงกะพรุนไฟฟ้า และมังกรปลาเลวีอาธาน',
          badge: 'DUNGEON 3',
          theme: 'ocean',
          minDifficulty: 'hard',
          enabledDifficulties: ['hard', 'heroic'],
          bossId: 'boss_leviathan_fish',
          visible: true,
          isCore: true,
          waves: [
            { wave: 1, enemies: [{ kind: 'minion', id: 'fish_piranha', count: 2 }] },
            { wave: 2, enemies: [{ kind: 'minion', id: 'fish_piranha', count: 1 }, { kind: 'minion', id: 'fish_jellyfish', count: 2 }] },
            { wave: 3, enemies: [{ kind: 'boss', id: 'boss_leviathan_fish', count: 1 }] },
          ],
          lootTable: {
            easy:   { goldMin: 200,  goldMax: 400,  stoneLv: 1, stoneQty: 2, drops: [] },
            normal: { goldMin: 500,  goldMax: 800,  stoneLv: 2, stoneQty: 3, drops: [] },
            hard:   { goldMin: 1000, goldMax: 1500, stoneLv: 3, stoneQty: 4, drops: ['ปืนใหญ่โบราณ', 'คทาเวทมนตร์', 'ชุดเกราะอัศวิน'] },
            heroic: { goldMin: 2500, goldMax: 4200, stoneLv: 4, stoneQty: 6, drops: ['ชุดเกราะจ้าวสมุทร', 'ขวานศึกยักษ์', 'ปีกเพลิงสุริยัน'] },
          },
        },
      ],
    };

    const extraStages = [
      { n: 4, id: 'stage_4_crystal', name: 'เหมืองคริสตัลใต้พิภพ (Crystal Cavern)', desc: 'ถ้ำผลึกคริสตัลสีม่วง-ฟ้าเรืองแสง เหนือเหวลึก ระวังลำแสงเลเซอร์ทำลายพื้นดิน', theme: 'crystal_cavern', minDiff: 'easy', diffs: ['easy','normal','hard','heroic'], minion: 'crystal_bat', bossId: 'boss_crystal_golem', bossName: 'ราชินีมดเหล็กเพลิง (Queen Ant)', bossSprite: 'assets/sprites/bosses/boss_demon_slime.png', flying: false, hp: 2000, atk: 125, def: 48, skills: { spread3: true, stickySlime: false, summonSlimes: false, galeWind: false, feather5: false, tsunamiKnockback: false, enrageDouble: true }, drops: { easy: ['หมวกนักผจญภัย'], normal: ['ผลึกคริสตัลม่วง'], hard: ['คทาเวทมนตร์'], heroic: ['เกราะคริสตัลโบราณ'] } },
      { n: 5, id: 'stage_5_pirate', name: 'เรือโจรสลัดผีสิง (Ghost Pirate Galleon)', desc: 'ดาดฟ้าเรือโจรสลัดกลางพายุฝนและฟ้าผ่า ระวังปืนใหญ่ชุด 3 นัดและลูกเรือผีดิบ', theme: 'ghost_galleon', minDiff: 'easy', diffs: ['easy','normal','hard','heroic'], minion: 'skeleton_pirate', bossId: 'boss_pirate_captain', bossName: 'ราชาโจรสลัดผู้ไร้เงา (Pirate King)', bossSprite: 'assets/sprites/bosses/boss_minotaur.png', flying: false, hp: 2200, atk: 135, def: 42, skills: { spread3: true, stickySlime: false, summonSlimes: true, galeWind: false, feather5: false, tsunamiKnockback: false, enrageDouble: false }, drops: { easy: ['ผ้าโพกหัวโจรสลัด'], normal: ['ปืนใหญ่โบราณ'], hard: ['หมวกกัปตันเคราแดง'], heroic: ['ดาบโจรสลัดต้องคำสาป'] } },
      { n: 6, id: 'stage_6_clockwork', name: 'หอคอยนาฬิกากลไก (Clockwork Gear Tower)', desc: 'ฟันเฟืองทองเหลืองขนาดยักษ์และลูกตุ้มนาฬิกา พบอัศวินจักรกลไอน้ำพร้อมบาเรีย', theme: 'clockwork_tower', minDiff: 'normal', diffs: ['normal','hard','heroic'], minion: 'clock_drone', bossId: 'boss_clockwork_knight', bossName: 'เมคาไททันเหล็กกล้า (Mecha Titan)', bossSprite: 'assets/sprites/bosses/boss_frost_guardian.png', flying: false, hp: 2700, atk: 155, def: 65, skills: { spread3: true, stickySlime: false, summonSlimes: false, galeWind: false, feather5: false, tsunamiKnockback: false, enrageDouble: true }, drops: { normal: ['แว่นตานักประดิษฐ์'], hard: ['เกราะอัศวินกลไก'], heroic: ['ปีกเฟืองทองเหลือง'] } },
      { n: 7, id: 'stage_7_pharaoh', name: 'วิหารทะเลทรายฟาโรห์ (Pharaoh Mirage Pyramid)', desc: 'พีระมิดทรายสีทองและพายุทรายเปลี่ยนทิศลม ระวังคำสาปทรายดูดจากอนูบิส', theme: 'pharaoh_pyramid', minDiff: 'normal', diffs: ['normal','hard','heroic'], minion: 'desert_scarab', bossId: 'boss_anubis_pharaoh', bossName: 'ราชินีป่าผู้พิทักษ์ (Forest Queen)', bossSprite: 'assets/sprites/bosses/boss_gorgon.png', flying: false, hp: 2900, atk: 165, def: 58, skills: { spread3: false, stickySlime: true, summonSlimes: false, galeWind: true, feather5: false, tsunamiKnockback: false, enrageDouble: false }, drops: { normal: ['ผ้าคลุมทะเลทราย'], hard: ['คทาอนูบิส'], heroic: ['มงกุฎฟาโรห์ทองคำ'] } },
      { n: 8, id: 'stage_8_witch', name: 'ป่าต้องสาปแม่มดรัตติกาล (Cursed Witch Woods)', desc: 'ป่าไม้ยืนต้นสีม่วงทึบ หมอกพิษลอยต่ำ แม่มดวาลเพอร์กิสบินลอยกลางอากาศ', theme: 'cursed_woods', minDiff: 'normal', diffs: ['normal','hard','heroic'], minion: 'cursed_pumpkin', bossId: 'boss_night_witch', bossName: 'จอมเงามรณะ (Shadow Lord)', bossSprite: 'assets/sprites/bosses/boss_evil_wizard.png', flying: true, hp: 2650, atk: 175, def: 48, skills: { spread3: true, stickySlime: true, summonSlimes: false, galeWind: false, feather5: true, tsunamiKnockback: false, enrageDouble: false }, drops: { normal: ['หมวกพ่อมด'], hard: ['ไม้กวาดรัตติกาล'], heroic: ['ชุดคลุมแม่มดดำ'] } },
      { n: 9, id: 'stage_9_yeti', name: 'ยอดเขาหิมะเยือกแข็ง (Frostpeak Glacier)', desc: 'หน้าผาน้ำแข็งสีฟ้าใส พื้นดินเปราะบางแตกง่าย ระวังเยติเขี้ยวเงินแช่แข็ง', theme: 'frost_glacier', minDiff: 'hard', diffs: ['hard','heroic'], minion: 'ice_wolf', bossId: 'boss_frost_yeti', bossName: 'ราชันย์เยติเขี้ยวเงิน (Frost Yeti King)', bossSprite: 'assets/pve_stages/boss_frost_yeti.png', flying: false, hp: 3600, atk: 205, def: 78, skills: { spread3: false, stickySlime: true, summonSlimes: false, galeWind: true, feather5: false, tsunamiKnockback: true, enrageDouble: false }, drops: { hard: ['เกราะขนสัตว์หิมะ'], heroic: ['ขวานน้ำแข็งนิรันดร์'] } },
      { n: 10, id: 'stage_10_dragon', name: 'ปล่องภูเขาไฟมังกรเพลิง (Molten Caldera)', desc: 'โขดหินลาวาสีดำเหนือบ่อแมกมา ระวังมังกรเพลิงอิกนิสยิงอุกกาบาต 5 ลูก', theme: 'molten_caldera', minDiff: 'hard', diffs: ['hard','heroic'], minion: 'magma_imp', bossId: 'boss_ignis_dragon', bossName: 'มังกรเพลิงอิกนิส (Ignis Lava Dragon)', bossSprite: 'assets/pve_stages/boss_ignis_dragon.png', flying: true, hp: 3900, atk: 225, def: 72, skills: { spread3: true, stickySlime: false, summonSlimes: false, galeWind: false, feather5: true, tsunamiKnockback: false, enrageDouble: true }, drops: { hard: ['ดาบเพลิงอเวจี'], heroic: ['ปีกเพลิงสุริยัน', 'เกราะเกล็ดมังกร'] } },
      { n: 11, id: 'stage_11_treant', name: 'สวนลอยฟ้าเอลฟ์โบราณ (Elven Sky Garden)', desc: 'เกาะลอยฟ้าหลายชั้นเหนือสายน้ำตก ผู้พิทักษ์พฤกษาศักดิ์สิทธิ์ฟื้นฟูเลือดได้', theme: 'elven_sky', minDiff: 'hard', diffs: ['hard','heroic'], minion: 'forest_sprite', bossId: 'boss_elder_treant', bossName: 'ผู้พิทักษ์พฤกษาศักดิ์สิทธิ์ (Elder Treant)', bossSprite: 'assets/pve_stages/boss_elder_treant.png', flying: false, hp: 4200, atk: 195, def: 85, skills: { spread3: true, stickySlime: true, summonSlimes: true, galeWind: false, feather5: false, tsunamiKnockback: false, enrageDouble: false }, drops: { hard: ['มงกุฎใบไม้เอลฟ์'], heroic: ['คทาพฤกษาโบราณ'] } },
      { n: 12, id: 'stage_12_lucifer', name: 'ป้อมปราการจอมมารอเวจี (Abyssal Citadel)', desc: 'ปราสาทหินออบซิเดียนใต้ท้องฟ้าสีเลือด จอมมารลูซิเฟอร์พร้อมคลื่นพลังเจาะเกราะ', theme: 'demon_citadel', minDiff: 'heroic', diffs: ['heroic'], minion: 'void_imp', bossId: 'boss_demon_lucifer', bossName: 'จอมมารลูซิเฟอร์ (Demon Lord Lucifer)', bossSprite: 'assets/pve_stages/boss_demon_lucifer.png', flying: true, hp: 5200, atk: 270, def: 95, skills: { spread3: true, stickySlime: false, summonSlimes: true, galeWind: true, feather5: true, tsunamiKnockback: true, enrageDouble: true }, drops: { heroic: ['ปีกจอมมารอเวจี', 'ดาบมรณะลูซิเฟอร์'] } },
      { n: 13, id: 'stage_13_cosmos', name: 'มิติแห่งกาลเวลาและดวงดาว (Astral Cosmos)', desc: 'ห้วงอวกาศเนบิวลาแรงโน้มถ่วงต่ำ ปะทะเทพเจ้าแห่งดวงดาวโครนอสและฝนดาวตก', theme: 'astral_cosmos', minDiff: 'heroic', diffs: ['heroic'], minion: 'star_wisp', bossId: 'boss_god_chronos', bossName: 'มังกรจักรกลบาฮามุต (Bahamut)', bossSprite: 'assets/sprites/bosses/boss_cthulhu.png', flying: true, hp: 6200, atk: 310, def: 105, skills: { spread3: true, stickySlime: true, summonSlimes: false, galeWind: true, feather5: true, tsunamiKnockback: true, enrageDouble: true }, drops: { heroic: ['รัศมีแห่งดวงดาว', 'คทากาลเวลาโครนอส'] } },
    ];

    // Attach stageBg to core dungeons 1-3 (new 6-chapter artwork)
    data.dungeons[0].stageBg = 'assets/pve_stages/stage_elder_forest.png';
    data.dungeons[1].stageBg = 'assets/pve_stages/stage_sky_citadel.png';
    data.dungeons[2].stageBg = 'assets/pve_stages/stage_sunken_bay.png';

    const NEW_STAGE_BG = { 4: 'stage_ant_nest', 5: 'stage_sunken_bay', 6: 'stage_sky_citadel', 7: 'stage_elder_forest', 8: 'stage_blood_temple', 13: 'stage_celestial_throne' };
    extraStages.forEach((s) => {
      data.bosses[s.bossId] = {
        id: s.bossId,
        name: s.bossName,
        sprite: s.bossSprite,
        size: (s.bossSprite.indexOf('boss_bahamut') >= 0 ? 200 : (s.bossSprite.indexOf('boss_mecha_titan') >= 0 || s.bossSprite.indexOf('boss_shadow_lord') >= 0 ? 180 : 160)),
        flying: s.flying,
        enrageThreshold: 40,
        skills: s.skills,
        stats: makeDiffStats(s.hp, s.atk, s.def),
      };
      data.dungeons.push({
        id: s.id,
        name: s.name,
        desc: s.desc,
        badge: 'STAGE ' + s.n,
        theme: s.theme,
        stageBg: 'assets/pve_stages/' + (NEW_STAGE_BG[s.n] || ('stage_' + s.n + '_bg')) + '.png',
        minDifficulty: s.minDiff,
        enabledDifficulties: s.diffs,
        bossId: s.bossId,
        visible: true,
        isCore: true,
        waves: [
          { wave: 1, enemies: [{ kind: 'minion', id: s.minion, count: 2 }] },
          { wave: 2, enemies: [{ kind: 'minion', id: s.minion, count: 3 }] },
          { wave: 3, enemies: [{ kind: 'boss', id: s.bossId, count: 1 }] },
        ],
        lootTable: {
          easy:   { goldMin: 250 + s.n * 20,  goldMax: 450 + s.n * 30,  stoneLv: 1, stoneQty: 2, drops: s.drops.easy || [] },
          normal: { goldMin: 550 + s.n * 40,  goldMax: 850 + s.n * 50,  stoneLv: 2, stoneQty: 3, drops: s.drops.normal || [] },
          hard:   { goldMin: 1100 + s.n * 60, goldMax: 1600 + s.n * 80, stoneLv: 3, stoneQty: 4, drops: s.drops.hard || [] },
          heroic: { goldMin: 2600 + s.n * 120,goldMax: 4200 + s.n * 180,stoneLv: 4, stoneQty: 6, drops: s.drops.heroic || [] },
        },
      });
    });

    attachArsenalDrops(data);
    return data;
  }

  /** Spread the 52 DDTank arsenal weapons into boss drop tables (rare/epic/legendary). */
  function attachArsenalDrops(data) {
    const ARS = (typeof global.WEAPON_ARSENAL !== 'undefined' && Array.isArray(global.WEAPON_ARSENAL)) ? global.WEAPON_ARSENAL : [];
    if (!ARS.length || !data || !Array.isArray(data.dungeons)) return;
    const legendary = ARS.filter((w) => w.rarity === 'legendary');
    const epic = ARS.filter((w) => w.rarity === 'epic');
    const rare = ARS.filter((w) => w.rarity === 'rare');
    const pick = (pool, n, seed) => {
      if (!pool.length) return [];
      const out = [];
      for (let k = 0; k < n; k++) out.push(pool[(seed * 3 + k) % pool.length].name);
      return out;
    };
    data.dungeons.forEach((d, i) => {
      if (!d || !d.lootTable) return;
      const hard = d.lootTable.hard;
      const heroic = d.lootTable.heroic;
      if (hard) hard.drops = Array.from(new Set([...(hard.drops || []), ...pick(rare, 1, i)]));
      if (heroic) heroic.drops = Array.from(new Set([...(heroic.drops || []), ...pick(epic, 1, i), ...pick(legendary, 1, i)]));
    });
  }

  /**
   * Spreads the 66 DDTank classic items (props, cards, beast stones, legendary
   * accessories, forge tools) over every dungeon difficulty tier.
   */
  function attachClassicDrops(data) {
    const CI = (typeof global.CLASSIC_ITEMS !== 'undefined' && Array.isArray(global.CLASSIC_ITEMS)) ? global.CLASSIC_ITEMS : [];
    if (!CI.length || !data || !Array.isArray(data.dungeons)) return;
    const names = (group) => CI.filter((it) => it.group === group).map((it) => it.name);
    const props = names('prop');
    const cards = names('card');
    const beasts = names('beast_stone');
    const forge = names('forge');
    const accessories = names('accessory');
    const social = names('social');
    const chests = names('chest');
    const pick = (arr, n) => (arr.length ? arr[n % arr.length] : null);
    const push = (tier, list) => {
      if (!tier) return;
      const add = list.filter(Boolean);
      tier.drops = Array.from(new Set([...(tier.drops || []), ...add]));
    };
    data.dungeons.forEach((d, i) => {
      if (!d || !d.lootTable) return;
      push(d.lootTable.normal, [pick(props, i), pick(props, i + 4)]);
      push(d.lootTable.hard, [
        pick(props, i + 2), pick(props, i + 6), pick(props, i + 9),
        pick(cards, i), pick(beasts, i), pick(forge, i),
      ]);
      push(d.lootTable.heroic, [
        pick(accessories, i), pick(accessories, i + 5),
        pick(cards, i + 5), pick(social, i),
      ]);
      if (i === data.dungeons.length - 1) push(d.lootTable.heroic, chests);
    });
  }

  /**
   * Adds pet eggs, pet food and evolution stones to every dungeon tier.
   */
  function attachPetDrops(data) {
    if (!data || !Array.isArray(data.dungeons)) return;
    const eggs = ['ไข่สัตว์เลี้ยงธรรมดา', 'ไข่สัตว์เลี้ยงหายาก', 'ไข่สัตว์เลี้ยงมหากาพย์', 'ไข่สัตว์เลี้ยงตำนาน'];
    const foods = ['ผลเบอร์รี่เวทมนตร์', 'น้ำผึ้งป่าหวาน', 'เค้กคริสตัล', 'น้ำอมฤตเทพ'];
    const push = (tier, list) => {
      if (!tier) return;
      tier.drops = Array.from(new Set([...(tier.drops || []), ...list.filter(Boolean)]));
    };
    data.dungeons.forEach((d, i) => {
      if (!d || !d.lootTable) return;
      push(d.lootTable.normal, [foods[i % 2]]);
      push(d.lootTable.hard, [foods[1 + (i % 3)], eggs[i % 3]]);
      push(d.lootTable.heroic, [eggs[2 + (i % 2)], 'หินวิวัฒนาการสัตว์เลี้ยง', 'น้ำอมฤตเทพ']);
      if (i === data.dungeons.length - 1) push(d.lootTable.heroic, ['ไข่สัตว์เลี้ยงตำนาน', 'คริสตัลปลุกพลังสัตว์เลี้ยง']);
    });
  }

  let cachedData = null;

  function load() {
    if (cachedData) return cachedData;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.bosses && Array.isArray(parsed.dungeons)) {
          attachArsenalDrops(parsed);
          attachClassicDrops(parsed);
          attachPetDrops(parsed);
          cachedData = parsed;
          return cachedData;
        }
      }
    } catch (_) {}
    cachedData = createDefaultData();
    attachArsenalDrops(cachedData);
    attachClassicDrops(cachedData);
    attachPetDrops(cachedData);
    return cachedData;
  }

  function save(data, syncServer = true) {
    cachedData = data;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {}
    if (syncServer && typeof fetch === 'function') {
      const headers = { 'Content-Type': 'application/json' };
      try {
        const tok = localStorage.getItem('pl_auth_token');
        if (tok) headers['Authorization'] = 'Bearer ' + tok;
      } catch (_) {}
      fetch('api/dungeon.php?action=cms_save', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ cms: data, pin: getAdminPin() }),
      }).catch(() => {});
    }
  }

  async function syncFromServer() {
    try {
      const res = await fetch('api/dungeon.php?action=cms_get', { credentials: 'include' });
      const json = await res.json();
      if (json && json.cms && json.cms.bosses && Array.isArray(json.cms.dungeons)) {
        cachedData = json.cms;
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedData)); } catch (_) {}
        return cachedData;
      }
    } catch (_) {}
    return load();
  }

  function resetDefault() {
    const def = createDefaultData();
    save(def, true);
    return def;
  }

  function getAdminPin() {
    try { return localStorage.getItem(ADMIN_PIN_KEY) || '1234'; } catch (_) { return '1234'; }
  }

  function getDungeons(includeHidden = false) {
    const data = load();
    attachArsenalDrops(data);
    attachClassicDrops(data);
    attachPetDrops(data);
    const d = data.dungeons || [];
    return includeHidden ? d : d.filter((x) => x.visible !== false);
  }

  function getDungeon(id) {
    return (load().dungeons || []).find((x) => x.id === id) || null;
  }

  function getBosses() {
    return Object.values(load().bosses || {});
  }

  function getBoss(id) {
    return (load().bosses || {})[id] || null;
  }

  function saveBoss(bossObj) {
    const data = load();
    data.bosses[bossObj.id] = bossObj;
    save(data, true);
  }

  function saveDungeon(dungeonObj) {
    const data = load();
    const idx = data.dungeons.findIndex((x) => x.id === dungeonObj.id);
    if (idx >= 0) data.dungeons[idx] = dungeonObj;
    else data.dungeons.push(dungeonObj);
    save(data, true);
  }

  function deleteDungeon(id) {
    const data = load();
    data.dungeons = data.dungeons.filter((x) => x.id !== id);
    save(data, true);
  }

  function isDifficultyUnlocked(dungeon, diff) {
    if (!dungeon) return false;
    const minIdx = DIFFICULTY_ORDER.indexOf(dungeon.minDifficulty || 'easy');
    const curIdx = DIFFICULTY_ORDER.indexOf(diff);
    if (curIdx < minIdx) return false;
    if (Array.isArray(dungeon.enabledDifficulties) && dungeon.enabledDifficulties.length > 0) {
      return dungeon.enabledDifficulties.includes(diff);
    }
    return true;
  }

  function getFirstUnlockedDifficulty(dungeon) {
    for (const d of DIFFICULTY_ORDER) {
      if (isDifficultyUnlocked(dungeon, d)) return d;
    }
    return 'easy';
  }

  function getLootPreview(dungeon, diff) {
    if (!dungeon || !dungeon.lootTable) return { goldMin: 200, goldMax: 400, stoneLv: 1, stoneQty: 1, drops: [] };
    return dungeon.lootTable[diff] || { goldMin: 200, goldMax: 400, stoneLv: 1, stoneQty: 1, drops: [] };
  }

  function getEligibleDungeonsForDifficulty(diff) {
    return getDungeons(false).filter((d) => isDifficultyUnlocked(d, diff));
  }

  global.DungeonDataStore = {
    DIFFICULTY_ORDER,
    DIFFICULTY_META,
    TERRAIN_THEMES,
    MONSTER_TEMPLATES,
    load,
    save,
    syncFromServer,
    resetDefault,
    getAdminPin,
    getDungeons,
    getDungeon,
    getBosses,
    getBoss,
    saveBoss,
    saveDungeon,
    deleteDungeon,
    isDifficultyUnlocked,
    getFirstUnlockedDifficulty,
    getLootPreview,
    getEligibleDungeonsForDifficulty,
    /**
     * Multi-Wave & Exact Boss Sprite Sheet Plan for ALL Dungeons (1-13 + Story Chapters 1-6).
     * Guarantees every dungeon spawns its exact Boss Sprite Sheet, unique Stage BG, and 3-4 progressive waves.
     */
    getDungeonWavePlan(dungeonId) {
      const id = String(dungeonId || 'slime_forest');
      const d = getDungeon(id);
      const b = d && d.bossId ? getBoss(d.bossId) : null;

      const PLANS = {
        slime_forest: {
          bossKey: 'boss_demon_slime', bossName: 'ราชาสไลม์ปีศาจ', stageBg: 'assets/pve_stages/stage_elder_forest.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_mushroom', name: 'สไลม์ป่า', hpMul: 0.72 }, { key: 'monster_mushroom', name: 'เห็ดพิษมรกต', hpMul: 0.78 }, { key: 'monster_goblin', name: 'สไลม์นักล่า', hpMul: 0.75 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_goblin', name: 'ก๊อบลินนักรบ', hpMul: 0.85 }, { key: 'monster_goblin', name: 'ก๊อบลินนักฆ่า', hpMul: 0.85 }, { key: 'monster_flying_eye', name: 'ตาบินเวทมนตร์', hpMul: 0.80 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'monster_mushroom', name: 'องครักษ์สไลม์', hpMul: 0.85 }, { key: 'boss_demon_slime', name: 'ราชาสไลม์ปีศาจ', isBoss: true, hpMul: 2.5 }] },
          ],
        },
        sky_sanctuary: {
          bossKey: 'boss_gorgon', bossName: 'ราชินีอสรพิษกอร์กอน', stageBg: 'assets/pve_stages/stage_sky_citadel.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_flying_eye', name: 'ตาบินเวทมนตร์ I', hpMul: 0.75 }, { key: 'monster_flying_eye', name: 'ตาบินเวทมนตร์ II', hpMul: 0.75 }, { key: 'monster_flying_eye', name: 'ตาบินเวทมนตร์ III', hpMul: 0.80 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_skeleton', name: 'โครงกระดูกนักธนู', hpMul: 0.85 }, { key: 'monster_skeleton', name: 'โครงกระดูกเวหา', hpMul: 0.85 }, { key: 'monster_goblin', name: 'ก๊อบลินนักฆ่า', hpMul: 0.82 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'monster_flying_eye', name: 'ผู้พิทักษ์วิหาร', hpMul: 0.9 }, { key: 'boss_gorgon', name: 'ราชินีอสรพิษกอร์กอน', isBoss: true, hpMul: 2.7 }] },
          ],
        },
        ocean_palace: {
          bossKey: 'boss_cthulhu', bossName: 'เทพบรรพกาลคธูลู', stageBg: 'assets/pve_stages/stage_sunken_bay.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_flying_eye', name: 'อสูรเงาใต้สมุทร I', hpMul: 0.78 }, { key: 'monster_goblin', name: 'อสูรเงาใต้สมุทร II', hpMul: 0.80 }, { key: 'monster_mushroom', name: 'แมงกะพรุนอเวจี', hpMul: 0.82 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_skeleton', name: 'โครงกระดูกเกราะหนัก I', hpMul: 0.90 }, { key: 'monster_skeleton', name: 'โครงกระดูกเกราะหนัก II', hpMul: 0.90 }, { key: 'monster_flying_eye', name: 'จอมเวทเงาสมุทร', hpMul: 0.85 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'monster_flying_eye', name: 'หนวดอสูร I', hpMul: 0.8 }, { key: 'monster_flying_eye', name: 'หนวดอสูร II', hpMul: 0.8 }, { key: 'boss_cthulhu', name: 'เทพบรรพกาลคธูลู', isBoss: true, hpMul: 2.9 }] },
          ],
        },
        stage_4_crystal: {
          bossKey: 'boss_minotaur', bossName: 'ขุนพลกระทิงคลั่งไมโนทอร์', stageBg: 'assets/pve_stages/stage_4_bg.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_goblin', name: 'ก๊อบลินขุดเหมือง I', hpMul: 0.80 }, { key: 'monster_goblin', name: 'ก๊อบลินขุดเหมือง II', hpMul: 0.80 }, { key: 'monster_goblin', name: 'ก๊อบลินขุดเหมือง III', hpMul: 0.85 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_skeleton', name: 'โครงกระดูกนักรบ I', hpMul: 0.88 }, { key: 'monster_skeleton', name: 'โครงกระดูกนักรบ II', hpMul: 0.88 }, { key: 'monster_mushroom', name: 'เห็ดยักษ์สปอร์', hpMul: 0.92 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'monster_goblin', name: 'ผู้คุมเหมืองคริสตัล', hpMul: 0.9 }, { key: 'boss_minotaur', name: 'ขุนพลกระทิงคลั่งไมโนทอร์', isBoss: true, hpMul: 3.0 }] },
          ],
        },
        stage_5_pirate: {
          bossKey: 'boss_minotaur', bossName: 'ราชาโจรสลัดผู้ไร้เงา', stageBg: 'assets/pve_stages/stage_5_bg.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_skeleton', name: 'ลูกเรือโครงกระดูก I', hpMul: 0.82 }, { key: 'monster_skeleton', name: 'ลูกเรือโครงกระดูก II', hpMul: 0.82 }, { key: 'monster_goblin', name: 'โจรสลัดมีดสั้น', hpMul: 0.80 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_flying_eye', name: 'วิญญาณนกแก้วปีศาจ', hpMul: 0.85 }, { key: 'monster_skeleton', name: 'พลปืนใหญ่ผีดิบ', hpMul: 0.90 }, { key: 'monster_goblin', name: 'ต้นหนเรือผีสิง', hpMul: 0.90 }] },
            { label: 'MINI-BOSS', enemies: [{ key: 'monster_skeleton', name: 'รองกัปตันกระดูกเหล็ก I', hpMul: 1.15 }, { key: 'monster_goblin', name: 'รองกัปตันกระดูกเหล็ก II', hpMul: 1.15 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'monster_skeleton', name: 'องครักษ์เรือผีสิง', hpMul: 0.9 }, { key: 'boss_minotaur', name: 'ราชาโจรสลัดผู้ไร้เงา', isBoss: true, hpMul: 3.1 }] },
          ],
        },
        stage_6_clockwork: {
          bossKey: 'boss_frost_guardian', bossName: 'ผู้พิทักษ์ยักษ์เหมันต์', stageBg: 'assets/pve_stages/stage_6_bg.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_skeleton', name: 'ทหารโครงกระดูกน้ำแข็ง I', hpMul: 0.85 }, { key: 'monster_skeleton', name: 'ทหารโครงกระดูกน้ำแข็ง II', hpMul: 0.85 }, { key: 'monster_skeleton', name: 'ทหารโครงกระดูกน้ำแข็ง III', hpMul: 0.85 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_flying_eye', name: 'ตาบินเหมันต์ I', hpMul: 0.88 }, { key: 'monster_flying_eye', name: 'ตาบินเหมันต์ II', hpMul: 0.88 }, { key: 'monster_mushroom', name: 'จอมเวทน้ำแข็ง', hpMul: 0.92 }] },
            { label: 'MINI-BOSS', enemies: [{ key: 'monster_skeleton', name: 'อัศวินเหมันต์คลั่ง I', hpMul: 1.25 }, { key: 'monster_skeleton', name: 'อัศวินเหมันต์คลั่ง II', hpMul: 1.25 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'boss_frost_guardian', name: 'ผู้พิทักษ์ยักษ์เหมันต์', isBoss: true, hpMul: 3.3 }] },
          ],
        },
        stage_7_pharaoh: {
          bossKey: 'boss_gorgon', bossName: 'ราชินีป่าผู้พิทักษ์ (Gorgon)', stageBg: 'assets/pve_stages/stage_7_bg.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_skeleton', name: 'มัมมี่ผู้พิทักษ์ I', hpMul: 0.85 }, { key: 'monster_skeleton', name: 'มัมมี่ผู้พิทักษ์ II', hpMul: 0.85 }, { key: 'monster_goblin', name: 'นักล่าทะเลทราย', hpMul: 0.85 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_flying_eye', name: 'ดวงตาแห่งอนูบิส I', hpMul: 0.9 }, { key: 'monster_flying_eye', name: 'ดวงตาแห่งอนูบิส II', hpMul: 0.9 }, { key: 'monster_mushroom', name: 'แมลงสคารับยักษ์', hpMul: 0.95 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'monster_skeleton', name: 'ทหารองครักษ์ฟาโรห์', hpMul: 1.0 }, { key: 'boss_gorgon', name: 'ราชินีป่าผู้พิทักษ์', isBoss: true, hpMul: 3.2 }] },
          ],
        },
        stage_8_witch: {
          bossKey: 'boss_evil_wizard', bossName: 'มหาจอมเวททมิฬ', stageBg: 'assets/pve_stages/stage_blood_temple.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_skeleton', name: 'โครงกระดูกทมิฬ I', hpMul: 0.88 }, { key: 'monster_skeleton', name: 'โครงกระดูกทมิฬ II', hpMul: 0.88 }, { key: 'monster_skeleton', name: 'โครงกระดูกทมิฬ III', hpMul: 0.88 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_goblin', name: 'นักฆ่าเงา I', hpMul: 0.92 }, { key: 'monster_goblin', name: 'นักฆ่าเงา II', hpMul: 0.92 }, { key: 'monster_flying_eye', name: 'จอมเวทฝึกหัด', hpMul: 0.95 }] },
            { label: 'MINI-BOSS', enemies: [{ key: 'monster_skeleton', name: 'ขุนพลปีศาจ I', hpMul: 1.3 }, { key: 'monster_goblin', name: 'ขุนพลปีศาจ II', hpMul: 1.3 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'boss_evil_wizard', name: 'มหาจอมเวททมิฬ', isBoss: true, hpMul: 3.5 }] },
          ],
        },
        stage_9_yeti: {
          bossKey: 'boss_frost_guardian', bossName: 'ราชันย์เยติเขี้ยวเงิน', stageBg: 'assets/pve_stages/stage_9_bg.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_goblin', name: 'หมาป่าน้ำแข็ง I', hpMul: 0.9 }, { key: 'monster_goblin', name: 'หมาป่าน้ำแข็ง II', hpMul: 0.9 }, { key: 'monster_flying_eye', name: 'ภูติหิมะ', hpMul: 0.9 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_skeleton', name: 'นักรบธารน้ำแข็ง I', hpMul: 1.0 }, { key: 'monster_skeleton', name: 'นักรบธารน้ำแข็ง II', hpMul: 1.0 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'monster_goblin', name: 'จ่าฝูงหมาป่าหิมะ', hpMul: 1.1 }, { key: 'boss_frost_guardian', name: 'ราชันย์เยติเขี้ยวเงิน', isBoss: true, hpMul: 3.6 }] },
          ],
        },
        stage_10_dragon: {
          bossKey: 'boss_demon_slime', bossName: 'มังกรเพลิงอิกนิส', stageBg: 'assets/pve_stages/stage_10_bg.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_goblin', name: 'อิมพ์ลาวาเพลิง I', hpMul: 0.95 }, { key: 'monster_goblin', name: 'อิมพ์ลาวาเพลิง II', hpMul: 0.95 }, { key: 'monster_flying_eye', name: 'วิญญาณอัคคี', hpMul: 0.95 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_skeleton', name: 'อัศวินเพลิง I', hpMul: 1.1 }, { key: 'monster_skeleton', name: 'อัศวินเพลิง II', hpMul: 1.1 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'boss_demon_slime', name: 'มังกรเพลิงอิกนิส', isBoss: true, hpMul: 3.8 }] },
          ],
        },
        stage_11_treant: {
          bossKey: 'boss_gorgon', bossName: 'ผู้พิทักษ์พฤกษาศักดิ์สิทธิ์', stageBg: 'assets/pve_stages/stage_11_bg.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_mushroom', name: 'ภูติพฤกษา I', hpMul: 0.95 }, { key: 'monster_mushroom', name: 'ภูติพฤกษา II', hpMul: 0.95 }, { key: 'monster_flying_eye', name: 'วิญญาณใบไม้', hpMul: 0.95 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_goblin', name: 'พรานป่าเอลฟ์ I', hpMul: 1.1 }, { key: 'monster_skeleton', name: 'ผู้พิทักษ์รากไม้', hpMul: 1.15 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'boss_gorgon', name: 'ผู้พิทักษ์พฤกษาศักดิ์สิทธิ์', isBoss: true, hpMul: 3.9 }] },
          ],
        },
        stage_12_lucifer: {
          bossKey: 'boss_evil_wizard', bossName: 'จอมมารลูซิเฟอร์', stageBg: 'assets/pve_stages/stage_12_bg.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_skeleton', name: 'กองทัพโครงกระดูกทมิฬ I', hpMul: 1.0 }, { key: 'monster_skeleton', name: 'กองทัพโครงกระดูกทมิฬ II', hpMul: 1.0 }, { key: 'monster_goblin', name: 'อิมพ์อเวจี', hpMul: 1.0 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_goblin', name: 'นักฆ่าเงาอเวจี I', hpMul: 1.1 }, { key: 'monster_flying_eye', name: 'ดวงตาจอมมาร II', hpMul: 1.1 }] },
            { label: 'MINI-BOSS', enemies: [{ key: 'monster_skeleton', name: 'ขุนพลปีศาจ I', hpMul: 1.4 }, { key: 'monster_skeleton', name: 'ขุนพลปีศาจ II', hpMul: 1.4 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'boss_evil_wizard', name: 'จอมมารลูซิเฟอร์', isBoss: true, hpMul: 4.2 }] },
          ],
        },
        stage_13_cosmos: {
          bossKey: 'boss_cthulhu', bossName: 'เทพบรรพกาลโครนอส', stageBg: 'assets/pve_stages/stage_celestial_throne.png',
          waves: [
            { label: 'WAVE 1', enemies: [{ key: 'monster_flying_eye', name: 'วิญญาณดวงดาว I', hpMul: 1.05 }, { key: 'monster_flying_eye', name: 'วิญญาณดวงดาว II', hpMul: 1.05 }, { key: 'monster_skeleton', name: 'ผู้พิทักษ์กาลเวลา', hpMul: 1.1 }] },
            { label: 'WAVE 2', enemies: [{ key: 'monster_goblin', name: 'นักรบเนบิวลา I', hpMul: 1.2 }, { key: 'monster_mushroom', name: 'ผลึกอวกาศ II', hpMul: 1.2 }] },
            { label: 'MINI-BOSS', enemies: [{ key: 'monster_flying_eye', name: 'เทวทูตมิติ I', hpMul: 1.45 }, { key: 'monster_skeleton', name: 'เทวทูตมิติ II', hpMul: 1.45 }] },
            { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: 'boss_cthulhu', name: 'เทพบรรพกาลโครนอส', isBoss: true, hpMul: 4.5 }] },
          ],
        },
      };

      if (PLANS[id]) return PLANS[id];

      // Dynamic fallback from boss sprite path (never hardcode same boss!)
      let resolvedBossKey = 'boss_demon_slime';
      const spr = String((b && b.sprite) || (d && d.bossSprite) || '');
      const m = spr.match(/(boss_(?:demon_slime|gorgon|cthulhu|minotaur|frost_guardian|evil_wizard))/);
      if (m) resolvedBossKey = m[1];
      const bossName = (b && b.name) || (d && d.name) || 'บอสใหญ่ประจำด่าน';
      const stageBg = (d && (d.stageBg || d.bgImage)) || 'assets/pve_stages/stage_elder_forest.png';
      return {
        bossKey: resolvedBossKey,
        bossName,
        stageBg,
        waves: [
          { label: 'WAVE 1', enemies: [{ key: 'monster_goblin', name: 'สมุนแนวหน้า I', hpMul: 0.8 }, { key: 'monster_mushroom', name: 'สมุนแนวหน้า II', hpMul: 0.8 }] },
          { label: 'WAVE 2', enemies: [{ key: 'monster_skeleton', name: 'องครักษ์โครงกระดูก', hpMul: 0.9 }, { key: 'monster_flying_eye', name: 'ตาบินเวทมนตร์', hpMul: 0.85 }] },
          { label: 'BOSS WAVE', isBossWave: true, enemies: [{ key: resolvedBossKey, name: bossName, isBoss: true, hpMul: 2.8 }] },
        ],
      };
    },
    exportJson() { return JSON.stringify(load(), null, 2); },
    importJson(str) {
      const parsed = JSON.parse(str);
      if (!parsed || !parsed.bosses || !Array.isArray(parsed.dungeons)) {
        throw new Error('รูปแบบ JSON ไม่ถูกต้อง');
      }
      save(parsed, true);
      return parsed;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
