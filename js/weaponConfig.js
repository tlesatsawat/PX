/**
 * Pixel Legends Online - True Pixel Art 3-Layer Paper Doll & Weapon System
 * Layers (64x64 px PNG aligned center): Body -> Head -> Weapon-in-Hand
 * Integrated seamlessly with Enhancement Effects (Behind/Front) and SkillConfig Modifiers.
 */
(function (global) {
  'use strict';

  const SPRITE_VERSION = '4';

  const BODIES = [
    {
      id: 'body_villager',
      name: 'ชุดนักผจญภัย',
      desc: 'เสื้อฟ้า เข็มขัดหนังหัวทอง',
      src: 'assets/sprites/body/body_villager.png',
      femaleSrc: 'assets/sprites/body/body_villager_f.png',
    },
    {
      id: 'body_knight',
      name: 'เกราะอัศวินเหล็ก',
      desc: 'เกราะเหล็กเงาวับ ผ้าคลุมแดง',
      src: 'assets/sprites/body/body_knight.png',
      femaleSrc: 'assets/sprites/body/body_knight_f.png',
    },
    {
      id: 'body_wizard',
      name: 'ชุดคลุมจอมเวท',
      desc: 'ผ้าคลุมน้ำเงินขลิบทอง',
      src: 'assets/sprites/body/body_wizard.png',
      femaleSrc: 'assets/sprites/body/body_wizard_f.png',
    },
  ];

  const HEADS = [
    {
      id: 'head_hero',
      name: 'หัวฮีโร่ผมตั้ง',
      desc: 'หน้าจิบิตาประกาย ผมน้ำตาลตั้ง',
      src: 'assets/sprites/head/head_hero.png',
    },
    {
      id: 'head_knight',
      name: 'หมวกเกราะอัศวิน',
      desc: 'หมวกเหล็กปิดหน้า พู่ขนนกแดง',
      src: 'assets/sprites/head/head_knight.png',
    },
    {
      id: 'head_wizard',
      name: 'หมวกพ่อมดปลายแหลม',
      desc: 'หมวกน้ำเงินคาดทอง ผมยาวดำ',
      src: 'assets/sprites/head/head_wizard.png',
    },
  ];

  const WEAPONS = [
    {
      id: 'axe',
      name: 'ขวานศึกยักษ์',
      shortName: 'Battle Axe',
      desc: 'ขว้างหมุน 20°/เฟรม ซ่อนขวานระหว่างบิน • ดาเมจ 1.3x หลุมแคบและลึก',
      handSrc: 'assets/sprites/weapons/axe_hand.png',
      bulletSrc: 'assets/sprites/weapons/axe_bullet.png',
      damageMultiplier: 1.3,
      radiusMultiplier: 0.72,
      spinDegPerFrame: 20,
      hideHandWhileFlying: true,
      trailType: 'slash_sparks',
      explosionTheme: 'axe',
      badgeColor: '#ef4444',
    },
    {
      id: 'cannon',
      name: 'ปืนใหญ่โบราณ',
      shortName: 'Heavy Cannon',
      desc: 'กระสุนเหล็กมีประกายไฟและควัน • ระเบิดกว้าง 1.8x ขุดหลุมยักษ์ฝังศัตรู',
      handSrc: 'assets/sprites/weapons/cannon_hand.png',
      bulletSrc: 'assets/sprites/weapons/cannon_bullet.png',
      damageMultiplier: 1.0,
      radiusMultiplier: 1.8,
      spinDegPerFrame: 0,
      hideHandWhileFlying: false,
      trailType: 'smoke_sparks',
      explosionTheme: 'cannon',
      badgeColor: '#f59e0b',
    },
    {
      id: 'staff',
      name: 'คทาเวทมนตร์',
      shortName: 'Arcane Staff',
      desc: 'บอลเวทสีฟ้า-ขาว ทิ้งละอองแสงวิบวับ • คลื่นพลังเวทกระจายวงกว้าง',
      handSrc: 'assets/sprites/weapons/staff_hand.png',
      bulletSrc: 'assets/sprites/weapons/staff_bullet.png',
      damageMultiplier: 1.05,
      radiusMultiplier: 1.35,
      spinDegPerFrame: 5,
      hideHandWhileFlying: false,
      trailType: 'arcane_sparkles',
      explosionTheme: 'staff',
      badgeColor: '#38bdf8',
    },
  ];

  const BODY_MAP = Object.create(null);
  BODIES.forEach((b) => { BODY_MAP[b.id] = b; });

  const HEAD_MAP = Object.create(null);
  HEADS.forEach((h) => { HEAD_MAP[h.id] = h; });

  const WEAPON_MAP = Object.create(null);
  WEAPONS.forEach((w) => { WEAPON_MAP[w.id] = w; });

  // 52 DDTank main weapons (js/weaponArsenal.js). Every weapon has a base and
  // a max form; the max form shows at +12 (or its own threshold, e.g. +15).
  const ARSENAL_BEHAVIOR = {
    heavy_arc: { dmg: 1.0, radius: 1.55, spin: 0, hide: false, trail: 'smoke_sparks', theme: 'cannon' },
    throw_spin: { dmg: 1.2, radius: 0.95, spin: 20, hide: true, trail: 'slash_sparks', theme: 'axe' },
    lob: { dmg: 1.08, radius: 1.3, spin: 0, hide: false, trail: 'smoke_sparks', theme: 'cannon' },
    straight: { dmg: 1.28, radius: 0.85, spin: 24, hide: true, trail: 'slash_sparks', theme: 'axe' },
    flat_fast: { dmg: 1.1, radius: 0.9, spin: 0, hide: true, trail: 'slash_sparks', theme: 'axe' },
    magic_orb: { dmg: 1.05, radius: 1.35, spin: 5, hide: false, trail: 'arcane_sparkles', theme: 'staff' },
  };
  (Array.isArray(global.WEAPON_ARSENAL) ? global.WEAPON_ARSENAL : []).forEach((a) => {
    if (!a || !a.id || WEAPON_MAP[a.id]) return;
    const prof = ARSENAL_BEHAVIOR[a.behavior] || ARSENAL_BEHAVIOR.heavy_arc;
    const def = {
      id: a.id,
      name: a.name,
      shortName: a.name,
      maxName: a.max_name,
      desc: `${a.passive} • เปลี่ยนร่างสูงสุดที่ +${a.max_form_threshold}`,
      handSrc: a.handBaseSrc,
      bulletSrc: a.bulletBaseSrc,
      handMaxSrc: a.handMaxSrc,
      bulletMaxSrc: a.bulletMaxSrc,
      maxFormThreshold: Number(a.max_form_threshold || 12),
      damageMultiplier: prof.dmg,
      radiusMultiplier: prof.radius,
      spinDegPerFrame: prof.spin,
      hideHandWhileFlying: prof.hide,
      trailType: prof.trail,
      explosionTheme: prof.theme,
      badgeColor: a.icon_color,
      arsenal: a,
    };
    WEAPONS.push(def);
    WEAPON_MAP[a.id] = def;
  });

  /** Base or max-form sprite pair for a weapon at a given enhancement level. */
  function getWeaponSprites(weaponId, enhanceLevel, evolutionStages) {
    const lvl = Number(enhanceLevel || 0);
    if (Array.isArray(evolutionStages) && evolutionStages.length) {
      const sorted = evolutionStages
        .filter((st) => st && Number(st.min_level || st.level || 0) > 0)
        .sort((a, b) => Number(a.min_level || a.level) - Number(b.min_level || b.level));
      let picked = null;
      sorted.forEach((st) => {
        if (lvl >= Number(st.min_level || st.level)) picked = st;
      });
      if (picked) {
        return {
          handSrc: picked.hand_stage || picked.hand || picked.icon_stage || '',
          bulletSrc: picked.bullet_stage || picked.bullet || '',
          iconSrc: picked.icon_stage || picked.icon || '',
          isMax: true,
          stage: Number(picked.min_level || picked.level),
        };
      }
    }
    const def = WEAPON_MAP[weaponId] || WEAPON_MAP.cannon;
    const isMax = Boolean(def.handMaxSrc) && lvl >= Number(def.maxFormThreshold || 12);
    return {
      def,
      isMax,
      handSrc: isMax ? def.handMaxSrc : def.handSrc,
      bulletSrc: isMax && def.bulletMaxSrc ? def.bulletMaxSrc : def.bulletSrc,
    };
  }

  // Sprite cache & reactive load listeners
  const spriteCache = Object.create(null);
  const loadListeners = [];

  function notifyLoaded() {
    for (let i = 0; i < loadListeners.length; i++) {
      try { loadListeners[i](); } catch (_) {}
    }
  }

  function onSpritesReady(fn) {
    if (typeof fn === 'function') loadListeners.push(fn);
  }

  function getSpriteImage(src) {
    if (!src) return null;
    let entry = spriteCache[src];
    if (!entry) {
      if (typeof Image === 'undefined') return null;
      const img = new Image();
      entry = { img, loaded: false };
      spriteCache[src] = entry;
      img.onload = () => {
        entry.loaded = true;
        notifyLoaded();
      };
      img.src = src.startsWith('data:') ? src : (src + '?v=' + SPRITE_VERSION);
    }
    return entry.loaded ? entry.img : null;
  }

  function preloadAll() {
    BODIES.forEach((b) => {
      getSpriteImage(b.src);
      if (b.femaleSrc) getSpriteImage(b.femaleSrc);
    });
    HEADS.forEach((h) => getSpriteImage(h.src));
    getSpriteImage('assets/sprites/head/head_base_m.png');
    getSpriteImage('assets/sprites/head/head_base_f.png');
    getSpriteImage('assets/sprites/head/head_base_m_blink.png');
    getSpriteImage('assets/sprites/head/head_base_f_blink.png');
    for (let i = 1; i <= 6; i++) {
      getSpriteImage(`assets/sprites/hair/hair_${i}.png`);
    }
    WEAPONS.forEach((w) => {
      if (w.arsenal) return; // 52 arsenal weapons load on demand (208 files)
      getSpriteImage(w.handSrc);
      getSpriteImage(w.bulletSrc);
    });
  }

  function hexToRgb(hex) {
    const clean = String(hex || '').replace('#', '');
    if (clean.length !== 6 || !/^[0-9a-fA-F]{6}$/.test(clean)) return null;
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }

  function shiftRgb(rgb, factor) {
    if (!rgb) return [180, 180, 180];
    const t = Math.min(1, Math.max(0, Math.abs(factor)));
    const tr = factor >= 0 ? 255 : 26;
    const tg = factor >= 0 ? 246 : 20;
    const tb = factor >= 0 ? 230 : 28;
    return [
      Math.round(rgb[0] + (tr - rgb[0]) * t),
      Math.round(rgb[1] + (tg - rgb[1]) * t),
      Math.round(rgb[2] + (tb - rgb[2]) * t),
    ];
  }

  const tintedCache = Object.create(null);

  function getTintedSprite(src, skinHex, hairHex) {
    const img = getSpriteImage(src);
    if (!img || typeof document === 'undefined') return img;

    const sKey = skinHex ? String(skinHex).toLowerCase() : '';
    const hKey = hairHex ? String(hairHex).toLowerCase() : '';
    if (!sKey && !hKey) return img;

    const cacheKey = `${src}|${sKey}|${hKey}`;
    if (tintedCache[cacheKey]) return tintedCache[cacheKey];

    const w = img.naturalWidth || img.width || 64;
    const h = img.naturalHeight || img.height || 64;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    if (!octx) return img;
    octx.imageSmoothingEnabled = false;
    octx.drawImage(img, 0, 0);

    try {
      const imgData = octx.getImageData(0, 0, w, h);
      const d = imgData.data;

      const sBase = sKey ? hexToRgb(sKey) : null;
      const sHi = sBase ? shiftRgb(sBase, 0.28) : null;
      const sDk = sBase ? shiftRgb(sBase, -0.25) : null;

      const hBase = hKey ? hexToRgb(hKey) : null;
      const hHi = hBase ? shiftRgb(hBase, 0.30) : null;
      const hDk = hBase ? shiftRgb(hBase, -0.32) : null;

      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 10) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];

        if (sBase) {
          if (r === 245 && g === 196 && b === 144) {
            d[i] = sBase[0]; d[i + 1] = sBase[1]; d[i + 2] = sBase[2];
          } else if (r === 253 && g === 226 && b === 196) {
            d[i] = sHi[0]; d[i + 1] = sHi[1]; d[i + 2] = sHi[2];
          } else if ((r === 214 && g === 151 && b === 94) || (r === 224 && g === 164 && b === 107)) {
            d[i] = sDk[0]; d[i + 1] = sDk[1]; d[i + 2] = sDk[2];
          }
        }
        if (hBase) {
          if (r === 176 && g === 176 && b === 176) {
            d[i] = hBase[0]; d[i + 1] = hBase[1]; d[i + 2] = hBase[2];
          } else if (r === 232 && g === 232 && b === 232) {
            d[i] = hHi[0]; d[i + 1] = hHi[1]; d[i + 2] = hHi[2];
          } else if (r === 112 && g === 112 && b === 112) {
            d[i] = hDk[0]; d[i + 1] = hDk[1]; d[i + 2] = hDk[2];
          }
        }
      }
      octx.putImageData(imgData, 0, 0);
      tintedCache[cacheKey] = off;
      return off;
    } catch (_) {
      return img;
    }
  }

  // Rim light: one warm pixel on the top/left silhouette edge of every layer.
  // It separates the chibi from the background, as the art bible asks.
  const rimCache = typeof WeakMap === 'function' ? new WeakMap() : null;

  function getRimSprite(img) {
    if (!img || !rimCache) return null;
    const cached = rimCache.get(img);
    if (cached !== undefined) return cached;
    if (typeof document === 'undefined') return null;
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return null;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    if (!octx) return null;
    octx.imageSmoothingEnabled = false;
    octx.drawImage(img, 0, 0);
    let rim = null;
    try {
      const src = octx.getImageData(0, 0, w, h);
      const d = src.data;
      rim = octx.createImageData(w, h);
      const o = rim.data;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const a = d[i + 3];
          if (a < 40) continue;
          const upA = y > 0 ? d[i - w * 4 + 3] : 0;
          const leftA = x > 0 ? d[i - 4 + 3] : 0;
          if (upA >= 40 && leftA >= 40) continue;
          o[i] = 255;
          o[i + 1] = 240;
          o[i + 2] = 208;
          o[i + 3] = Math.round(a * 0.42);
        }
      }
      octx.putImageData(rim, 0, 0);
    } catch (_) {
      return null;
    }
    rimCache.set(img, off);
    return off;
  }

  function drawLayer(ctx, img, x, y, w, h) {
    if (!img) return;
    ctx.drawImage(img, x, y, w, h);
    const rim = getRimSprite(img);
    if (rim) ctx.drawImage(rim, x, y, w, h);
  }

  function classToDefaults(classType) {
    const cls = String(classType || 'gunner').toLowerCase();
    if (cls === 'warrior') return { body: 'body_knight', head: 'head_knight', weapon: 'axe' };
    if (cls === 'mage') return { body: 'body_wizard', head: 'head_wizard', weapon: 'staff' };
    return { body: 'body_villager', head: 'head_hero', weapon: 'cannon' };
  }

  function resolveWeaponId(weaponIdOrObj, classType) {
    if (typeof weaponIdOrObj === 'string' && WEAPON_MAP[weaponIdOrObj]) {
      return weaponIdOrObj;
    }
    if (weaponIdOrObj && typeof weaponIdOrObj === 'object') {
      const explicit = String(weaponIdOrObj.fashion_weapon || '').toLowerCase();
      if (WEAPON_MAP[explicit]) return explicit;
      const itemName = String(weaponIdOrObj.name || '').toLowerCase();
      if (itemName.includes('axe') || itemName.includes('ขวาน')) return 'axe';
      if (itemName.includes('staff') || itemName.includes('wand') || itemName.includes('คทา')) return 'staff';
      if (itemName.includes('cannon') || itemName.includes('gun') || itemName.includes('ปืน')) return 'cannon';
    }
    return classToDefaults(classType).weapon;
  }

  function resolveLoadout(opts = {}) {
    const defs = classToDefaults(opts.class_type);
    const body = BODY_MAP[opts.fashion_body] ? opts.fashion_body : defs.body;
    const head = HEAD_MAP[opts.fashion_head] ? opts.fashion_head : defs.head;
    const weapon = WEAPON_MAP[opts.fashion_weapon]
      ? opts.fashion_weapon
      : resolveWeaponId(opts.equipped && opts.equipped.weapon, opts.class_type);
    return {
      body,
      head,
      weapon,
      bodyDef: BODY_MAP[body],
      headDef: HEAD_MAP[head],
      weaponDef: WEAPON_MAP[weapon],
    };
  }

  /**
   * Draws 3-Layer Modular Pixel Art Character sandwiched cleanly with Enhancement Effects:
   * Enhancement Ring (Behind) -> Body -> Head -> Weapon in Hand -> Enhancement Aura & Sparkles (Front)
   */
  function drawPaperDoll(ctx, cx, cy, scale, opts = {}, tick = 0) {
    const s = scale || 2;
    const step = tick > 0 ? (Math.sin(tick * 0.08) > 0 ? 1 : 0) : 0;
    const facing = opts.facing === -1 ? -1 : 1;
    const eq = opts.equipped || {};
    const timeSec = opts.timeSec !== undefined ? Number(opts.timeSec) : (performance.now() / 1000);
    // Pixel nod: breathe while idle, quick two-frame hop while walking
    const breath = Math.sin(timeSec * 2.1);
    const bobOffset = opts.moving
        ? (Math.sin(timeSec * 13) > 0 ? -2 : 0) * s * 0.5
        : (breath > 0.3 ? -1 : 0) * s;
    const loadout = resolveLoadout(opts);

    // Layer 0 (Behind): Weapon Enhancement Magic Ring
    if (!opts.noEnhanceEffects && global.EnhanceEffects && typeof global.EnhanceEffects.drawBehindEffects === 'function') {
      global.EnhanceEffects.drawBehindEffects(ctx, cx, cy + bobOffset - 2 * s, 22 * s, eq, timeSec, {
        facing,
        weapon_enhance: opts.weapon_enhance,
        armor_enhance: opts.armor_enhance,
        hat_enhance: opts.hat_enhance,
        weapon_item: opts.weapon_item,
        armor_item: opts.armor_item,
        helmet_item: opts.helmet_item,
      });
    }

    const drawSize = Math.round(26 * s);
    const drawX = Math.round(-drawSize * 0.5);
    const drawY = Math.round(-15.375 * s);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(cx), Math.round(cy + bobOffset));
    ctx.scale(facing, 1);

    // Subtle ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(Math.round(-6 * s), Math.round(8.5 * s - bobOffset), Math.round(13 * s), Math.max(2, Math.round(1.8 * s)));

    const gender = String(opts.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
    const skinHex = opts.skin_color || '#f1c27d';
    const hairHex = opts.hair_color || '#3b2f2f';
    const hairStyle = Math.max(1, Math.min(6, Number(opts.hair_style || 1)));

    const wingsItem = eq.wings || eq.wing || opts.wings_item || null;
    const armorItem = eq.armor || eq.cloth || opts.armor_item || null;
    const helmetItem = eq.helmet || eq.hat || opts.helmet_item || null;
    const weaponItem = eq.weapon || opts.weapon_item || null;

    // Layer 0.5: Custom Equipped Wings (behind body)
    if (wingsItem && wingsItem.wear_sprite) {
      const wingsImg = getSpriteImage(wingsItem.wear_sprite);
      drawLayer(ctx, wingsImg, drawX, drawY, drawSize, drawSize);
    }

    // Layer 1: Body, then the equipped armor overlay on top of it
    const bodySrc = (gender === 'female' && loadout.bodyDef.femaleSrc) ? loadout.bodyDef.femaleSrc : loadout.bodyDef.src;
    const bodyImg = getTintedSprite(bodySrc, skinHex, null);
    drawLayer(ctx, bodyImg, drawX, drawY, drawSize, drawSize);

    if (armorItem && armorItem.wear_sprite) {
      const customBodyImg = getSpriteImage(armorItem.wear_sprite);
      drawLayer(ctx, customBodyImg, drawX, drawY, drawSize, drawSize);
    }

    // Layer 1.5: Weapon in Hand, behind the head so the face stays readable
    if (!opts.hideWeaponHand) {
      // Float weapon beside/behind character so fashion armor stays unobstructed
      const wepScale = drawSize / 64;
      const wepFacing = Number(opts.facing || 1) >= 0 ? 1 : -1;
      const floatBob = Math.sin(timeSec * 3.0) * 3 * wepScale;
      const floatOffX = -26 * wepFacing * wepScale;
      const floatOffY = -6 * wepScale + floatBob;
      const idleTilt = 0.32 * wepFacing; // ~18 deg idle tilt
      const wepRot = opts.isAiming && typeof opts.aimAngle === 'number' ? opts.aimAngle : idleTilt;

      const drawFloatingWeapon = (imgObj, wx, wy, ww, wh) => {
        if (!imgObj) return;
        ctx.save();
        ctx.translate(wx + ww / 2, wy + wh / 2);
        ctx.rotate(wepRot);
        drawLayer(ctx, imgObj, -ww / 2, -wh / 2, ww, wh);
        ctx.restore();
      };

      if (weaponItem && weaponItem.wear_sprite) {
        const customWepImg = getSpriteImage(weaponItem.wear_sprite);
        drawFloatingWeapon(customWepImg, drawX + floatOffX, drawY + floatOffY, drawSize * 0.72, drawSize * 0.72);
      } else {
        const wielded = eq.weapon || weaponItem;
        const form = getWeaponSprites(loadout.weapon, wielded && wielded.enhance_level, (wielded && wielded.evolution_stages) || null);
        const wepImg = getTintedSprite(form.handSrc, skinHex, null);
        const isArsenal = Boolean(loadout.weaponDef && loadout.weaponDef.arsenal);
        const wSize = isArsenal ? drawSize * 0.58 : drawSize * 0.72;
        const wOff = (drawSize - wSize) / 2;
        drawFloatingWeapon(wepImg, drawX + wOff + floatOffX, drawY + wOff + floatOffY, wSize, wSize);
      }
    }

    // Layer 2: Head / Helmet + Custom Hair Style & Color + Custom Equipped Helmet Overlay
    // Layer 2: Head. Two baked frames: open eyes and blink eyes.
    const usesBaseFace = loadout.head === 'head_hero' || Boolean(helmetItem && helmetItem.wear_sprite);
    const seed = Math.abs(Number(opts.blinkSeed || 0));
    const period = 3.4 + (seed % 41) / 18;
    const phase = timeSec % period;
    const blinking = usesBaseFace && !opts.noEnhanceEffects && phase > period - 0.16;

    if (usesBaseFace) {
      const openSrc = gender === 'female' ? 'assets/sprites/head/head_base_f.png' : 'assets/sprites/head/head_base_m.png';
      const blinkSrc = gender === 'female' ? 'assets/sprites/head/head_base_f_blink.png' : 'assets/sprites/head/head_base_m_blink.png';
      let faceImg = blinking ? getTintedSprite(blinkSrc, skinHex, null) : null;
      if (!faceImg) faceImg = getTintedSprite(openSrc, skinHex, null);
      drawLayer(ctx, faceImg, drawX, drawY, drawSize, drawSize);

      const hairImg = getTintedSprite(`assets/sprites/hair/hair_${hairStyle}.png`, null, hairHex);
      drawLayer(ctx, hairImg, drawX, drawY, drawSize, drawSize);
    } else {
      const headImg = getTintedSprite(loadout.headDef.src, skinHex, null);
      drawLayer(ctx, headImg, drawX, drawY, drawSize, drawSize);
    }

    if (helmetItem && helmetItem.wear_sprite) {
      const customHelmImg = getSpriteImage(helmetItem.wear_sprite);
      drawLayer(ctx, customHelmImg, drawX, drawY, drawSize, drawSize);
    }

    ctx.restore();

    // Layer 4 (Front): Armor Aura & Hat Sparkles
    if (!opts.noEnhanceEffects && global.EnhanceEffects && typeof global.EnhanceEffects.drawFrontEffects === 'function') {
      global.EnhanceEffects.drawFrontEffects(ctx, cx, cy + bobOffset - 2 * s, 22 * s, eq, timeSec, {
        facing,
        weapon_enhance: opts.weapon_enhance,
        armor_enhance: opts.armor_enhance,
        hat_enhance: opts.hat_enhance,
        weapon_item: opts.weapon_item,
        armor_item: opts.armor_item,
        helmet_item: opts.helmet_item,
      });
    }
  }

  /**
   * Renders a crisp Pixel Art Weapon Sprite inside small UI HUD canvases.
   */
  function drawWeaponIcon(canvas, weaponId) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const wDef = WEAPON_MAP[weaponId] || WEAPON_MAP.cannon;
    const img = getSpriteImage(wDef.handSrc);
    if (img) {
      // Crop closer around weapon quadrant (x:24..64, y:8..56) so it fills the icon nicely
      ctx.drawImage(img, 22, 6, 42, 46, 2, 2, canvas.width - 4, canvas.height - 4);
    }
  }

  preloadAll();

  global.WeaponConfig = {
    BODIES,
    HEADS,
    WEAPONS,
    BODY_MAP,
    HEAD_MAP,
    WEAPON_MAP,
    getSpriteImage,
    preloadAll,
    onSpritesReady,
    resolveWeaponId,
    resolveLoadout,
    drawPaperDoll,
    drawWeaponIcon,
    getWeaponSprites,
    getWeapon(id) {
      return WEAPON_MAP[id] || WEAPON_MAP.cannon;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
