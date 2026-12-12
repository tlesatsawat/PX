/**
 * js/petConfig.js
 * Pet System catalog: species, evolution sprites, skills, food & gear.
 * Sprites: assets/sprites/pets/pet_<species>_t<stage>.png (or custom wear_sprite/pixel_sprite from Admin Panel)
 */
(function (global) {
  'use strict';

  const PET_BASE = 'assets/sprites/pets/';
  const PET_SPRITE_VER = 'pet3';

  function withPetVer(src) {
    const s = String(src || '').trim();
    if (!s) return '';
    if (!s.startsWith('data:') && s.includes('assets/sprites/pets/') && !s.includes('?')) {
      return `${s}?v=${PET_SPRITE_VER}`;
    }
    return s;
  }

  const SPECIES = {
    chick: {
      key: 'chick',
      code: 'pet_chick_sun',
      nameT1: 'ลูกเจี๊ยบสุริยัน',
      nameT2: 'พญาวิหคเพลิงทองคำ',
      element: 'fire',
      color: '#fbbf24',
      baseStars: 2,
      passive: { name: 'แสงสุริยันอบอุ่น', desc: 'สัตว์เลี้ยงสายไฟ: เพิ่มดาเมจตามสเตตัสโบนัสของสัตว์เลี้ยง และออร่าเพลิงช่วยลุยไฟ' },
      active: { id: 'pet_chick_fire', name: 'ฝนขนนกเพลิง', descT1: 'เพิ่มดาเมจการยิงเทิร์นนี้ +35% และเผาไหม้ศัตรู (5% Max HP ต่อเทิร์น)', descT2: 'ฝนขนนกเพลิงขั้นวิวัฒนาการ: +35% ดาเมจ และเผาไหม้รุนแรง 2 เทิร์น' },
    },
    slime: {
      key: 'slime',
      code: 'pet_slime_emerald',
      nameT1: 'ภูตสไลม์มรกต',
      nameT2: 'ราชาสไลม์คริสตัล',
      element: 'earth',
      color: '#34d399',
      baseStars: 2,
      passive: { name: 'พรแห่งพงไพรอุ่นกาย', desc: 'สัตว์เลี้ยงสายธรรมชาติ: ถึกทนและฟื้นฟูตนเองได้ด้วยพลังป่า' },
      active: { id: 'pet_slime_heal', name: 'พรแห่งพงไพร', descT1: 'ฟื้นฟู HP 20% ทันที และล้างสถานะแช่แข็ง/เผาไหม้', descT2: 'พรแห่งพงไพรขั้นวิวัฒนาการ: ฮีล 20% ล้างสถานะทั้งหมด พร้อมเกราะธรรมชาติ' },
    },
    dragon: {
      key: 'dragon',
      code: 'pet_dragon_crimson',
      nameT1: 'ลูกมังกรอเวจี',
      nameT2: 'มังกรเพลิงจักรพรรดิ',
      element: 'fire',
      color: '#f87171',
      baseStars: 3,
      passive: { name: 'เกล็ดอเวจี', desc: 'สัตว์เลี้ยงสายมังกร: พลังโจมตีสูง ระเบิดรุนแรงทำลายวงกว้าง' },
      active: { id: 'pet_dragon_blast', name: 'ลมหายใจมังกรเพลิง', descT1: 'ลูกไฟอุกกาบาต: ดาเมจ +25% และรัศมีระเบิด x1.6 ในเทิร์นนี้', descT2: 'ลมหายใจจักรพรรดิ: ระเบิดวงกว้างมหาศาล ดาเมจ +25% รัศมี x1.6' },
    },
    monkey: {
      key: 'monkey',
      code: 'pet_monkey_fire',
      nameT1: 'วานรเทพอัคคี',
      nameT2: 'ราชาวานรหงอคง',
      element: 'fire',
      color: '#f59e0b',
      baseStars: 3,
      passive: { name: 'ว่องไวดั่งวายุ', desc: 'สัตว์เลี้ยงสายวานร: ความเร็วและโชคสูง เคลื่อนไหวพลิ้วไหว' },
      active: { id: 'pet_monkey_smash', name: 'กระบองยักษ์ทลายปฐพี', descT1: 'การยิงครั้งต่อไปคริติคอล 100% และเจาะเกราะศัตรู (ทะลุ DEF)', descT2: 'กระบองวิเศษหงอคง: คริติคอล 100% ทะลุเกราะ พร้อมดาเมจสุดสะใจ' },
    },
  };

  const CODE_TO_SPECIES = {};
  Object.values(SPECIES).forEach((s) => { CODE_TO_SPECIES[s.code] = s; });
  // Legacy seeded pets keep working with closest sprite mapping unless custom pixel_sprite is set
  CODE_TO_SPECIES.pet_slime_fire = SPECIES.slime;
  CODE_TO_SPECIES.pet_spirit_wind = SPECIES.slime;
  CODE_TO_SPECIES.pet_baby_dragon = SPECIES.dragon;

  const GEAR = {
    claw: { slot: 'claw', code: 'pet_gear_claw', name: 'กรงเล็บเขี้ยวทอง', label: 'กรงเล็บ', bonusDesc: '+ATK' },
    armor: { slot: 'armor', code: 'pet_gear_armor', name: 'เกราะเกล็ดมังกร', label: 'เกราะ', bonusDesc: '+HP / +DEF' },
    collar: { slot: 'collar', code: 'pet_gear_collar', name: 'ปลอกคออัญมณีแซฟไฟร์', label: 'ปลอกคอ', bonusDesc: '+AGI / +LUK' },
  };

  const FOOD = {
    pet_food_berry: { code: 'pet_food_berry', name: 'ผลเบอร์รี่เวทมนตร์', exp: 100 },
    pet_food_cake: { code: 'pet_food_cake', name: 'เค้กคริสตัล', exp: 500 },
  };

  const EVO_STONE_CODE = 'pet_evo_stone';
  const MAX_PET_LEVEL = 60;
  const EVOLVE_LEVEL = 15;
  const LUK_CAP = 1000;

  function getSpeciesByCode(code) {
    return CODE_TO_SPECIES[String(code || '').toLowerCase()] || null;
  }

  function getSpeciesKey(pet) {
    if (!pet) return null;
    const sp = getSpeciesByCode(pet.pet_code || pet.code || '');
    return sp ? sp.key : null;
  }

  function spriteFor(speciesKey, stage) {
    const st = Math.max(1, Math.min(2, Number(stage || 1)));
    return withPetVer(`${PET_BASE}pet_${speciesKey}_t${st}.png`);
  }

  function resolvePetEvolutionSprite(pet) {
    if (!pet) return null;
    let stages = pet.pet_evolution_stages;
    if (typeof stages === 'string') {
      try { stages = JSON.parse(stages); } catch (_) { stages = null; }
    }
    if (Array.isArray(stages) && stages.length > 0) {
      const lv = Math.max(1, Number(pet.level || pet.pet_level || 1));
      const sorted = stages.slice().sort((a, b) => Number(a.min_level || 1) - Number(b.min_level || 1));
      let chosen = null;
      for (const st of sorted) {
        if (lv >= Number(st.min_level || 1) && (st.sprite || st.pixel_sprite)) {
          chosen = st.sprite || st.pixel_sprite;
        }
      }
      if (chosen) return withPetVer(chosen);
    }
    return null;
  }

  function spriteForPet(pet) {
    if (!pet) return null;
    const evoSprite = resolvePetEvolutionSprite(pet);
    if (evoSprite) return evoSprite;
    const lv = Math.max(1, Number(pet.level || pet.pet_level || 1));
    const effectiveStage = (Number(pet.evolution_stage || 1) >= 2 || lv >= EVOLVE_LEVEL) ? 2 : 1;
    if (pet.wear_sprite || pet.pixel_sprite) {
      const key = getSpeciesKey(pet);
      if (!key || effectiveStage === 1) {
        return withPetVer(pet.wear_sprite || pet.pixel_sprite);
      }
    }
    const key = getSpeciesKey(pet);
    if (!key) return withPetVer(pet.wear_sprite || pet.pixel_sprite || '') || null;
    return spriteFor(key, effectiveStage);
  }

  const imgCache = {};
  function getPetImage(src) {
    const verSrc = withPetVer(src);
    if (!verSrc) return null;
    let img = imgCache[verSrc];
    if (!img) {
      img = new Image();
      img.src = verSrc;
      imgCache[verSrc] = img;
    }
    return img;
  }

  /** Draw pet sprite (slices 4x4 grid if image is a square sprite sheet >= 256px, otherwise draws full image). */
  function drawSpriteFrame(ctx, img, x, y, size, row, col, flip) {
    if (!ctx || !img || !img.complete || !img.naturalWidth) return false;
    const s = Math.round(size || 56);
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const isSheet = (iw >= 256 && ih >= 256 && Math.abs(iw - ih) <= 8);
    const sx = isSheet ? Math.floor((Math.max(0, Number(col || 0)) % 4) * (iw / 4)) : 0;
    const sy = isSheet ? Math.floor((Math.max(0, Number(row || 0)) % 4) * (ih / 4)) : 0;
    const sw = isSheet ? Math.floor(iw / 4) : iw;
    const sh = isSheet ? Math.floor(ih / 4) : ih;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (flip) {
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(-1, 1);
      ctx.drawImage(img, sx, sy, sw, sh, -s / 2, -s, s, s);
    } else {
      ctx.drawImage(img, sx, sy, sw, sh, Math.round(x - s / 2), Math.round(y - s), s, s);
    }
    ctx.restore();
    return true;
  }

  /**
   * Draw a pet standing on ground point (x,y = feet). opts: {size,row,col,flip,attacking}
   */
  function drawPet(ctx, pet, x, y, size, opts) {
    const o = opts || {};
    const src = spriteForPet(pet);
    const img = getPetImage(src);
    return drawSpriteFrame(ctx, img, x, y, size || 56, o.row || 0, o.col || 0, o.flip);
  }

  function idleFrame(nowMs) {
    return Math.floor((nowMs || 0) / 320) % 4;
  }

  function attackFrame(nowMs, startMs) {
    const t = Math.floor(Math.max(0, (nowMs || 0) - (startMs || 0)) / 130);
    return Math.min(3, t);
  }

  global.PetConfig = {
    SPECIES,
    GEAR,
    FOOD,
    EVO_STONE_CODE,
    MAX_PET_LEVEL,
    EVOLVE_LEVEL,
    LUK_CAP,
    getSpeciesByCode,
    getSpeciesKey,
    spriteFor,
    spriteForPet,
    withPetVer,
    getPetImage,
    drawSpriteFrame,
    drawPet,
    idleFrame,
    attackFrame,
  };
})(typeof window !== 'undefined' ? window : globalThis);
