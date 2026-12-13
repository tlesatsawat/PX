/**
 * Pixel Legends Online - Dynamic Dungeon & Boss CMS DataStore (DungeonDataStore)
 * Supports 3 Core Dungeons + Admin Custom Special Dungeons, Boss Editor,
 * Minimum Difficulty Locks, Wave Definitions, and Loot Tables.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'plo_dungeon_cms_v2';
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
    ant_nest:        { id: 'ant_nest',        name: 'รังมดใต้พิภพ (Subterranean Ant Nest)',  mapId: 'ant_nest' },
    sunken_bay:      { id: 'sunken_bay',      name: 'อ่าวเรืออับปาง (Sunken Shipwreck Bay)', mapId: 'sunken_bay' },
    elder_forest:    { id: 'elder_forest',    name: 'ป่าต้องห้ามเอลเดอร์ (Elder Forest)',    mapId: 'elder_forest' },
    sky_citadel:     { id: 'sky_citadel',     name: 'หอคอยจักรกลลอยฟ้า (Sky Citadel)',       mapId: 'sky_citadel' },
    blood_temple:    { id: 'blood_temple',    name: 'วิหารจันทราสีเลือด (Blood Temple)',     mapId: 'blood_temple' },
    celestial_throne:{ id: 'celestial_throne',name: 'บัลลังก์สวรรค์ล่มสลาย (Celestial Throne)', mapId: 'celestial_throne' },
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
    worker_ant: {
      id: 'worker_ant', name: 'มดงานเพลิงกลายพันธุ์',
      sprite: 'assets/pve_stages/minion_desert_scarab.png', size: 48, flying: false,
      baseHP: 520, baseATK: 95, DEF: 26, accuracy: 68, skill: 'acid_bite',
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
          name: 'ราชาสไลม์มงกุฎทอง',
          sprite: 'assets/sprites/dungeons/boss_king_slime.png?v=boss_assets_v2',
          flying: false,
          size: 96,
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
          name: 'พญาอินทรีเพลิงสุริยัน',
          sprite: 'assets/sprites/dungeons/boss_phoenix_griffin.png?v=boss_assets_v2',
          flying: true,
          size: 96,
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
          name: 'จักรพรรดิมังกรปลาเลวีอาธาน',
          sprite: 'assets/sprites/dungeons/boss_leviathan_fish.png?v=boss_assets_v2',
          flying: false,
          size: 96,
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
          name: 'ราชาปีศาจลาวา',
          sprite: 'assets/sprites/dungeons/boss_lava_demon.png',
          flying: false,
          size: 96,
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
      { n: 4, id: 'stage_4_crystal', name: 'เหมืองคริสตัลใต้พิภพ (Crystal Cavern)', desc: 'ถ้ำผลึกคริสตัลสีม่วง-ฟ้าเรืองแสง เหนือเหวลึก ระวังลำแสงเลเซอร์ทำลายพื้นดิน', theme: 'crystal_cavern', minDiff: 'easy', diffs: ['easy','normal','hard','heroic'], minion: 'crystal_bat', bossId: 'boss_crystal_golem', bossName: 'โกเลมศิลาคริสตัล (Crystal Golem)', bossSprite: 'assets/pve_stages/boss_crystal_golem.png', flying: false, hp: 2000, atk: 125, def: 48, skills: { spread3: true, stickySlime: false, summonSlimes: false, galeWind: false, feather5: false, tsunamiKnockback: false, enrageDouble: true }, drops: { easy: ['หมวกนักผจญภัย'], normal: ['ผลึกคริสตัลม่วง'], hard: ['คทาเวทมนตร์'], heroic: ['เกราะคริสตัลโบราณ'] } },
      { n: 5, id: 'stage_5_pirate', name: 'เรือโจรสลัดผีสิง (Ghost Pirate Galleon)', desc: 'ดาดฟ้าเรือโจรสลัดกลางพายุฝนและฟ้าผ่า ระวังปืนใหญ่ชุด 3 นัดและลูกเรือผีดิบ', theme: 'ghost_galleon', minDiff: 'easy', diffs: ['easy','normal','hard','heroic'], minion: 'skeleton_pirate', bossId: 'boss_pirate_captain', bossName: 'กัปตันโครงกระดูกเคราแดง (Redbeard)', bossSprite: 'assets/pve_stages/boss_pirate_captain.png', flying: false, hp: 2200, atk: 135, def: 42, skills: { spread3: true, stickySlime: false, summonSlimes: true, galeWind: false, feather5: false, tsunamiKnockback: false, enrageDouble: false }, drops: { easy: ['ผ้าโพกหัวโจรสลัด'], normal: ['ปืนใหญ่โบราณ'], hard: ['หมวกกัปตันเคราแดง'], heroic: ['ดาบโจรสลัดต้องคำสาป'] } },
      { n: 6, id: 'stage_6_clockwork', name: 'หอคอยนาฬิกากลไก (Clockwork Gear Tower)', desc: 'ฟันเฟืองทองเหลืองขนาดยักษ์และลูกตุ้มนาฬิกา พบอัศวินจักรกลไอน้ำพร้อมบาเรีย', theme: 'clockwork_tower', minDiff: 'normal', diffs: ['normal','hard','heroic'], minion: 'clock_drone', bossId: 'boss_clockwork_knight', bossName: 'อัศวินจักรกลไอน้ำ (Steampunk Automaton)', bossSprite: 'assets/pve_stages/boss_clockwork_knight.png', flying: false, hp: 2700, atk: 155, def: 65, skills: { spread3: true, stickySlime: false, summonSlimes: false, galeWind: false, feather5: false, tsunamiKnockback: false, enrageDouble: true }, drops: { normal: ['แว่นตานักประดิษฐ์'], hard: ['เกราะอัศวินกลไก'], heroic: ['ปีกเฟืองทองเหลือง'] } },
      { n: 7, id: 'stage_7_pharaoh', name: 'วิหารทะเลทรายฟาโรห์ (Pharaoh Mirage Pyramid)', desc: 'พีระมิดทรายสีทองและพายุทรายเปลี่ยนทิศลม ระวังคำสาปทรายดูดจากอนูบิส', theme: 'pharaoh_pyramid', minDiff: 'normal', diffs: ['normal','hard','heroic'], minion: 'desert_scarab', bossId: 'boss_anubis_pharaoh', bossName: 'มัมมี่จักรพรรดิอนูบิส (Anubis Pharaoh)', bossSprite: 'assets/pve_stages/boss_anubis_pharaoh.png', flying: false, hp: 2900, atk: 165, def: 58, skills: { spread3: false, stickySlime: true, summonSlimes: false, galeWind: true, feather5: false, tsunamiKnockback: false, enrageDouble: false }, drops: { normal: ['ผ้าคลุมทะเลทราย'], hard: ['คทาอนูบิส'], heroic: ['มงกุฎฟาโรห์ทองคำ'] } },
      { n: 8, id: 'stage_8_witch', name: 'ป่าต้องสาปแม่มดรัตติกาล (Cursed Witch Woods)', desc: 'ป่าไม้ยืนต้นสีม่วงทึบ หมอกพิษลอยต่ำ แม่มดวาลเพอร์กิสบินลอยกลางอากาศ', theme: 'cursed_woods', minDiff: 'normal', diffs: ['normal','hard','heroic'], minion: 'cursed_pumpkin', bossId: 'boss_night_witch', bossName: 'แม่มดรัตติกาลวาลเพอร์กิส (Night Witch)', bossSprite: 'assets/pve_stages/boss_night_witch.png', flying: true, hp: 2650, atk: 175, def: 48, skills: { spread3: true, stickySlime: true, summonSlimes: false, galeWind: false, feather5: true, tsunamiKnockback: false, enrageDouble: false }, drops: { normal: ['หมวกพ่อมด'], hard: ['ไม้กวาดรัตติกาล'], heroic: ['ชุดคลุมแม่มดดำ'] } },
      { n: 9, id: 'stage_9_yeti', name: 'ยอดเขาหิมะเยือกแข็ง (Frostpeak Glacier)', desc: 'หน้าผาน้ำแข็งสีฟ้าใส พื้นดินเปราะบางแตกง่าย ระวังเยติเขี้ยวเงินแช่แข็ง', theme: 'frost_glacier', minDiff: 'hard', diffs: ['hard','heroic'], minion: 'ice_wolf', bossId: 'boss_frost_yeti', bossName: 'ราชันย์เยติเขี้ยวเงิน (Frost Yeti King)', bossSprite: 'assets/pve_stages/boss_frost_yeti.png', flying: false, hp: 3600, atk: 205, def: 78, skills: { spread3: false, stickySlime: true, summonSlimes: false, galeWind: true, feather5: false, tsunamiKnockback: true, enrageDouble: false }, drops: { hard: ['เกราะขนสัตว์หิมะ'], heroic: ['ขวานน้ำแข็งนิรันดร์'] } },
      { n: 10, id: 'stage_10_dragon', name: 'ปล่องภูเขาไฟมังกรเพลิง (Molten Caldera)', desc: 'โขดหินลาวาสีดำเหนือบ่อแมกมา ระวังมังกรเพลิงอิกนิสยิงอุกกาบาต 5 ลูก', theme: 'molten_caldera', minDiff: 'hard', diffs: ['hard','heroic'], minion: 'magma_imp', bossId: 'boss_ignis_dragon', bossName: 'มังกรเพลิงอิกนิส (Ignis Lava Dragon)', bossSprite: 'assets/pve_stages/boss_ignis_dragon.png', flying: true, hp: 3900, atk: 225, def: 72, skills: { spread3: true, stickySlime: false, summonSlimes: false, galeWind: false, feather5: true, tsunamiKnockback: false, enrageDouble: true }, drops: { hard: ['ดาบเพลิงอเวจี'], heroic: ['ปีกเพลิงสุริยัน', 'เกราะเกล็ดมังกร'] } },
      { n: 11, id: 'stage_11_treant', name: 'สวนลอยฟ้าเอลฟ์โบราณ (Elven Sky Garden)', desc: 'เกาะลอยฟ้าหลายชั้นเหนือสายน้ำตก ผู้พิทักษ์พฤกษาศักดิ์สิทธิ์ฟื้นฟูเลือดได้', theme: 'elven_sky', minDiff: 'hard', diffs: ['hard','heroic'], minion: 'forest_sprite', bossId: 'boss_elder_treant', bossName: 'ผู้พิทักษ์พฤกษาศักดิ์สิทธิ์ (Elder Treant)', bossSprite: 'assets/pve_stages/boss_elder_treant.png', flying: false, hp: 4200, atk: 195, def: 85, skills: { spread3: true, stickySlime: true, summonSlimes: true, galeWind: false, feather5: false, tsunamiKnockback: false, enrageDouble: false }, drops: { hard: ['มงกุฎใบไม้เอลฟ์'], heroic: ['คทาพฤกษาโบราณ'] } },
      { n: 12, id: 'stage_12_lucifer', name: 'ป้อมปราการจอมมารอเวจี (Abyssal Citadel)', desc: 'ปราสาทหินออบซิเดียนใต้ท้องฟ้าสีเลือด จอมมารลูซิเฟอร์พร้อมคลื่นพลังเจาะเกราะ', theme: 'demon_citadel', minDiff: 'heroic', diffs: ['heroic'], minion: 'void_imp', bossId: 'boss_demon_lucifer', bossName: 'จอมมารลูซิเฟอร์ (Demon Lord Lucifer)', bossSprite: 'assets/pve_stages/boss_demon_lucifer.png', flying: true, hp: 5200, atk: 270, def: 95, skills: { spread3: true, stickySlime: false, summonSlimes: true, galeWind: true, feather5: true, tsunamiKnockback: true, enrageDouble: true }, drops: { heroic: ['ปีกจอมมารอเวจี', 'ดาบมรณะลูซิเฟอร์'] } },
      { n: 13, id: 'stage_13_cosmos', name: 'มิติแห่งกาลเวลาและดวงดาว (Astral Cosmos)', desc: 'ห้วงอวกาศเนบิวลาแรงโน้มถ่วงต่ำ ปะทะเทพเจ้าแห่งดวงดาวโครนอสและฝนดาวตก', theme: 'astral_cosmos', minDiff: 'heroic', diffs: ['heroic'], minion: 'star_wisp', bossId: 'boss_god_chronos', bossName: 'เทพเจ้าแห่งดวงดาวโครนอส (God Chronos)', bossSprite: 'assets/pve_stages/boss_god_chronos.png', flying: true, hp: 6200, atk: 310, def: 105, skills: { spread3: true, stickySlime: true, summonSlimes: false, galeWind: true, feather5: true, tsunamiKnockback: true, enrageDouble: true }, drops: { heroic: ['รัศมีแห่งดวงดาว', 'คทากาลเวลาโครนอส'] } },
    ];

    // Attach stageBg to core dungeons 1-3
    data.dungeons[0].stageBg = 'assets/pve_stages/stage_1_bg.png?v=boss_assets_v2';
    data.dungeons[1].stageBg = 'assets/pve_stages/stage_2_bg.png?v=boss_assets_v2';
    data.dungeons[2].stageBg = 'assets/pve_stages/stage_3_bg.png?v=boss_assets_v2';

    extraStages.forEach((s) => {
      data.bosses[s.bossId] = {
        id: s.bossId,
        name: s.bossName,
        sprite: s.bossSprite + '?v=boss_assets_v2',
        flying: s.flying,
        enrageThreshold: 40,
        skills: s.skills,
        stats: makeDiffStats(s.hp, s.atk, s.def),
      };
      data.dungeons.push({
        id: s.id,
        name: s.name,
        desc: s.desc,
        badge: 'DUNGEON ' + s.n,
        theme: s.theme,
        stageBg: `assets/pve_stages/stage_${s.n}_bg.png?v=boss_assets_v2`,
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

    const storyCampaignStages = [
      {
        chapter: 1, n: 14, id: 'story_ch1_ant_nest',
        name: 'บทที่ 1: รังมดใต้พิภพ (Subterranean Ant Nest)',
        desc: 'ปกป้องหมู่บ้านชายแดนจากฝูงมดเพลิงกลายพันธุ์และจักรพรรดิมดเพลิง คาร์มิน ผู้พ่นกรดขุดหลุมลึก',
        theme: 'ant_nest', stageBg: 'assets/pve_stages/stage_ant_nest.png?v=boss_assets_v2',
        minDiff: 'easy', diffs: ['easy', 'normal', 'hard', 'heroic'],
        minion: 'worker_ant',
        bossId: 'boss_queen_ant',
        bossName: 'จักรพรรดิมดเพลิง คาร์มิน (Queen Ant Carmin)',
        bossSprite: 'assets/sprites/bosses/boss_queen_ant.png?v=boss_assets_v2',
        bossSize: 112, flying: false, hp: 2400, atk: 140, def: 48,
        skills: { acid_pit: true, summon_ants: true, boss_heal: true, enrage_pct: 45 },
        sfx: { attack: 'queen_ant_acid', special: 'queen_ant_screech' },
        drops: { easy: ['หมวกหนังนักรบ', 'หินตีบวก (Enhance Stone)'], normal: ['เกราะเปลือกมดเพลิง'], hard: ['เขี้ยวกรดคาร์มิน'], heroic: ['มงกุฎจักรพรรดิมดเพลิง'] },
      },
      {
        chapter: 2, n: 15, id: 'story_ch2_sunken_bay',
        name: 'บทที่ 2: อ่าวเรืออับปาง (Sunken Shipwreck Bay)',
        desc: 'ทวงคืนแผนที่ศิลาแห่งแสงจากราชันย์โจรสลัดกระดูกเหล็ก บาร์บอสซ่า ระวังปืนใหญ่ 3 ลำกล้องและโหมดคลั่ง +40%!',
        theme: 'sunken_bay', stageBg: 'assets/pve_stages/stage_sunken_bay.png?v=boss_assets_v2',
        minDiff: 'easy', diffs: ['easy', 'normal', 'hard', 'heroic'],
        minion: 'skeleton_pirate',
        bossId: 'boss_pirate_king',
        bossName: 'ราชันย์โจรสลัดกระดูกเหล็ก บาร์บอสซ่า (Ironbeard Pirate King)',
        bossSprite: 'assets/sprites/bosses/boss_pirate_king.png?v=boss_assets_v2',
        bossSize: 114, flying: false, hp: 3100, atk: 168, def: 58,
        skills: { triple_cannon: true, powder_keg: true, pirate_enrage: true, enrage_pct: 40 },
        sfx: { attack: 'pirate_cannon_blast', special: 'pirate_laugh' },
        drops: { easy: ['ผ้าคลุมกะลาสี'], normal: ['ปืนใหญ่สามลำกล้องบาร์บอสซ่า'], hard: ['หมวกกัปตันกระดูกเหล็ก'], heroic: ['ศาสตราโจรสลัดในตำนาน'] },
      },
      {
        chapter: 3, n: 16, id: 'story_ch3_elder_forest',
        name: 'บทที่ 3: ป่าต้องห้ามเอลเดอร์ (Forbidden Elder Forest)',
        desc: 'ปลดปล่อยราชินีภูตพฤกษา ซิลวาเนีย จากคำสาปความมืด ระวังพายุใบไม้ย้อนลม เถาวัลย์พันธนาการ และเกราะพฤกษา',
        theme: 'elder_forest', stageBg: 'assets/pve_stages/stage_elder_forest.png?v=boss_assets_v2',
        minDiff: 'normal', diffs: ['normal', 'hard', 'heroic'],
        minion: 'forest_sprite',
        bossId: 'boss_forest_queen',
        bossName: 'ราชินีภูตพฤกษา ซิลวาเนีย (Sylphina Forest Queen)',
        bossSprite: 'assets/sprites/bosses/boss_forest_queen.png?v=boss_assets_v2',
        bossSize: 118, flying: true, hp: 3800, atk: 192, def: 68,
        skills: { razor_leaf_wind: true, vine_bind: true, nature_shield: true, enrage_pct: 45 },
        sfx: { attack: 'sylphina_wind', special: 'sylphina_vine' },
        drops: { normal: ['มงกุฎดอกไม้เอลเดอร์'], hard: ['คทาผลึกซิลวาเนีย'], heroic: ['ปีกภูตพฤกษาแห่งแสง'] },
      },
      {
        chapter: 4, n: 17, id: 'story_ch4_sky_citadel',
        name: 'บทที่ 4: หอคอยจักรกลลอยฟ้า (Floating Sky Citadel)',
        desc: 'บุกยึดหอคอยลอยฟ้าและหยุดยั้งจักรกลสังหาร โอเมก้าไททัน ระวังเลเซอร์ทะลุสิ่งกีดขวาง มิสไซล์นำวิถี และโล่สะท้อนดาเมจ!',
        theme: 'sky_citadel', stageBg: 'assets/pve_stages/stage_sky_citadel.png?v=boss_assets_v2',
        minDiff: 'normal', diffs: ['normal', 'hard', 'heroic'],
        minion: 'clock_drone',
        bossId: 'boss_mecha_titan',
        bossName: 'จักรกลสังหาร โอเมก้าไททัน (Omega Mecha Titan)',
        bossSprite: 'assets/sprites/bosses/boss_mecha_titan.png?v=boss_assets_v2',
        bossSize: 126, flying: false, hp: 4600, atk: 225, def: 86,
        skills: { pierce_laser: true, homing_missiles: true, reflect_shield: true, enrage_pct: 45 },
        sfx: { attack: 'mecha_laser', special: 'mecha_stomp' },
        drops: { normal: ['แกนพลังงานโอเมก้า'], hard: ['ปืนใหญ่เลเซอร์ไททัน'], heroic: ['ชุดเกราะจักรกลสวรรค์'] },
      },
      {
        chapter: 5, n: 18, id: 'story_ch5_blood_temple',
        name: 'บทที่ 5: วิหารจันทราสีเลือด (Blood Moon Temple)',
        desc: 'ขัดขวางพิธีกรรมจันทราสีเลือดของจอมมารมัลคอร์ ระวังอุกกาบาตความมืด เทเลพอร์ตข้ามฝั่ง และคำสาปสลับทิศลม!',
        theme: 'blood_temple', stageBg: 'assets/pve_stages/stage_blood_temple.png?v=boss_assets_v2',
        minDiff: 'hard', diffs: ['hard', 'heroic'],
        minion: 'void_imp',
        bossId: 'boss_shadow_lord',
        bossName: 'จอมมารเงาจันทรา มัลคอร์ (Shadow Lord Malakor)',
        bossSprite: 'assets/sprites/bosses/boss_shadow_lord.png?v=boss_assets_v2',
        bossSize: 126, flying: true, hp: 5600, atk: 265, def: 96,
        skills: { dark_meteor: true, shadow_teleport: true, wind_curse: true, enrage_pct: 45 },
        sfx: { attack: 'malakor_meteor', special: 'malakor_teleport' },
        drops: { hard: ['คทาเงาจันทราสีเลือด'], heroic: ['ปีกจอมมารมัลคอร์', 'ผ้าคลุมจันทราทมิฬ'] },
      },
      {
        chapter: 6, n: 19, id: 'story_ch6_celestial_throne',
        name: 'บทที่ 6: บัลลังก์สวรรค์ล่มสลาย (Fallen Celestial Throne)',
        desc: 'ศึกตัดสินชะตาอาณาจักรกับเทพมังกรบรรพกาล บาฮามุท! ระวังลมหายใจสุริยัน คริสตัลสายฟ้า และร่างที่ 2 (Phase 2 Awakening)',
        theme: 'celestial_throne', stageBg: 'assets/pve_stages/stage_celestial_throne.png?v=boss_assets_v2',
        minDiff: 'hard', diffs: ['hard', 'heroic'],
        minion: 'star_wisp',
        bossId: 'boss_bahamut',
        bossName: 'เทพมังกรบรรพกาล บาฮามุท (Primordial Dragon Bahamut)',
        bossSprite: 'assets/sprites/bosses/boss_bahamut.png?v=boss_assets_v2',
        bossSize: 138, flying: true, hp: 6800, atk: 320, def: 112,
        skills: { solar_breath: true, lightning_crystal: true, phase2_awakening: true, enrage_pct: 50 },
        sfx: { attack: 'bahamut_nova', special: 'bahamut_roar' },
        drops: { hard: ['เกล็ดเทพมังกรบาฮามุท'], heroic: ['ปืนใหญ่สุริยันบาฮามุท', 'ปีกเทพมังกรบรรพกาล', 'มงกุฎราชันย์สวรรค์'] },
      },
    ];

    storyCampaignStages.forEach((s) => {
      data.bosses[s.bossId] = {
        id: s.bossId,
        name: s.bossName,
        sprite: s.bossSprite,
        size: s.bossSize,
        flying: s.flying,
        storyChapter: s.chapter,
        enrageThreshold: s.skills.enrage_pct || 45,
        skills: s.skills,
        sfx: s.sfx,
        stats: makeDiffStats(s.hp, s.atk, s.def),
      };
      data.dungeons.push({
        id: s.id,
        name: s.name,
        desc: s.desc,
        badge: 'CHAPTER ' + s.chapter + ' BOSS',
        storyChapter: s.chapter,
        theme: s.theme,
        stageBg: s.stageBg,
        minDifficulty: s.minDiff,
        enabledDifficulties: s.diffs,
        bossId: s.bossId,
        visible: true,
        isCore: true,
        isStory: true,
        waves: [
          { wave: 1, enemies: [{ kind: 'minion', id: s.minion, count: 2 }] },
          { wave: 2, enemies: [{ kind: 'minion', id: s.minion, count: 3 }] },
          { wave: 3, enemies: [{ kind: 'boss', id: s.bossId, count: 1 }] },
        ],
        lootTable: {
          easy:   { goldMin: 400 + s.chapter * 120,  goldMax: 700 + s.chapter * 180,  stoneLv: 1, stoneQty: 3, drops: s.drops.easy || [] },
          normal: { goldMin: 900 + s.chapter * 200,  goldMax: 1400 + s.chapter * 280, stoneLv: 2, stoneQty: 4, drops: s.drops.normal || [] },
          hard:   { goldMin: 1800 + s.chapter * 350, goldMax: 2800 + s.chapter * 450, stoneLv: 3, stoneQty: 5, drops: s.drops.hard || [] },
          heroic: { goldMin: 3600 + s.chapter * 600, goldMax: 5600 + s.chapter * 850, stoneLv: 4, stoneQty: 7, drops: s.drops.heroic || [] },
        },
      });
    });

    attachArsenalDrops(data);
    return data;
  }

  /** Ensures newly added core/story bosses & stages always appear even when localStorage/server cache holds older CMS data. */
  function mergeDefaultStoryContent(data) {
    if (!data || !data.bosses || !Array.isArray(data.dungeons)) return data;
    const fresh = createDefaultData();
    Object.keys(fresh.bosses).forEach((bid) => {
      if (!data.bosses[bid]) {
        data.bosses[bid] = fresh.bosses[bid];
      } else if (fresh.bosses[bid].sprite) {
        data.bosses[bid].sprite = fresh.bosses[bid].sprite;
      }
    });
    const byId = new Map(data.dungeons.map((d) => [d.id, d]));
    fresh.dungeons.forEach((fd) => {
      const ex = byId.get(fd.id);
      if (!ex) {
        data.dungeons.push(fd);
      } else {
        if (fd.stageBg) ex.stageBg = fd.stageBg;
        if (fd.badge) ex.badge = fd.badge;
        if (fd.storyChapter) ex.storyChapter = fd.storyChapter;
      }
    });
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
          mergeDefaultStoryContent(parsed);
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
        mergeDefaultStoryContent(json.cms);
        attachArsenalDrops(json.cms);
        attachClassicDrops(json.cms);
        attachPetDrops(json.cms);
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
