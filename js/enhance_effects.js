/**
 * Pixel Legends Online - Pixel-Art Equipment Enhancement Visual Effects Engine (DDTank Style)
 * Renders crisp pixelated PNG Magic Circles (Weapon), Screen-blend Pixel Fire Auras (Armor),
 * and Pixel Starburst Sparkles (Hat) anchored to character position & facing.
 */
(function (global) {
  'use strict';

  const ASSET_BASE = 'assets/effects/';
  const ASSET_VERSION = '3';
  const ASSET_FILES = [
    'ring_starter',
    'ring_t1_outer',
    'ring_t1_inner',
    'ring_t2_outer',
    'ring_t2_inner',
    'ring_t3_outer',
    'ring_t3_inner',
    'aura_t1',
    'aura_t2',
    'aura_t3',
    'sparkle_cyan',
    'sparkle_gold',
    'sparkle_crimson',
  ];

  const imageCache = Object.create(null);

  function preloadAssets() {
    if (typeof Image === 'undefined') return;
    ASSET_FILES.forEach((key) => {
      if (imageCache[key]) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = ASSET_BASE + key + '.png?v=' + ASSET_VERSION;
      imageCache[key] = img;
    });
  }

  function getImg(key) {
    preloadAssets();
    const img = imageCache[key];
    if (img && img.complete && img.naturalWidth > 0) {
      return img;
    }
    return null;
  }

  /**
   * Extract enhance levels safely from any equipped map (supports both slot_type & raw category keys).
   */
  function getEnhanceLevels(equippedMap, fallbackOpts) {
    const eq = equippedMap || {};
    const opt = fallbackOpts || {};
    const weaponItem = eq.weapon || opt.weapon_item || null;
    const armorItem = eq.armor || eq.cloth || opt.armor_item || null;
    const hatItem = eq.helmet || eq.hat || opt.helmet_item || null;

    return {
      weapon: Math.max(0, Number((weaponItem && weaponItem.enhance_level) ?? opt.weapon_enhance ?? 0) || 0),
      armor: Math.max(0, Number((armorItem && armorItem.enhance_level) ?? opt.armor_enhance ?? 0) || 0),
      hat: Math.max(0, Number((hatItem && hatItem.enhance_level) ?? opt.hat_enhance ?? 0) || 0),
    };
  }

  function getWeaponTier(lvl) {
    if (lvl >= 12) return 3;
    if (lvl >= 9) return 2;
    if (lvl >= 7) return 1;
    if (lvl >= 5) return 0.5;
    return 0;
  }

  function getArmorTier(lvl) {
    if (lvl >= 12) return 3;
    if (lvl >= 9) return 2;
    if (lvl >= 7) return 1;
    if (lvl >= 5) return 0.5;
    return 0;
  }

  function getHatTier(lvl) {
    if (lvl >= 12) return 3;
    if (lvl >= 9) return 2;
    if (lvl >= 7) return 1;
    if (lvl >= 5) return 0.5;
    return 0;
  }

  /**
   * Draw rotating counter-spinning Pixel Magic Circle behind the character.
   */
  function drawWeaponMagicCircle(ctx, cx, cy, charHeight, weaponLvl, timeSec, facing) {
    const tier = getWeaponTier(weaponLvl);
    if (tier <= 0) return;

    let diameterMult = 1.16;
    let outerKey = 'ring_starter';
    let innerKey = null;
    let glowColor = 'rgba(56, 189, 248, 0.55)';
    let baseAlpha = 0.88;

    if (tier === 1) {
      diameterMult = 1.28;
      outerKey = 'ring_t1_outer';
      innerKey = 'ring_t1_inner';
      glowColor = 'rgba(56, 189, 248, 0.72)';
      baseAlpha = 0.94;
    } else if (tier === 2) {
      diameterMult = 1.65;
      outerKey = 'ring_t2_outer';
      innerKey = 'ring_t2_inner';
      glowColor = 'rgba(192, 132, 252, 0.85)';
      baseAlpha = 0.96;
    } else if (tier === 3) {
      diameterMult = 2.12;
      outerKey = 'ring_t3_outer';
      innerKey = 'ring_t3_inner';
      glowColor = 'rgba(239, 68, 68, 0.9)';
      baseAlpha = 1.0;
    }

    const diameter = charHeight * diameterMult;
    const radius = diameter * 0.5;

    // Breathing / Pulse every 2.5s (scale 0.98 - 1.03)
    const pulseWave = Math.sin((timeSec / 2.5) * Math.PI * 2);
    const pulseScale = 1.005 + pulseWave * 0.025;
    const pulseAlpha = baseAlpha * (0.86 + (pulseWave * 0.5 + 0.5) * 0.14);

    // Rotation speeds: outer 18s CW, inner 10s CCW
    const dirSign = facing === -1 ? -1 : 1;
    const outerAngle = ((timeSec / 18) * Math.PI * 2) * dirSign;
    const innerAngle = (-(timeSec / 10) * Math.PI * 2) * dirSign;

    const ringCenterX = cx - dirSign * (charHeight * 0.02);
    const ringCenterY = cy - charHeight * 0.12;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(ringCenterX, ringCenterY);
    ctx.scale(pulseScale, pulseScale);
    ctx.globalAlpha = pulseAlpha;

    if (tier >= 2) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = tier === 3 ? 14 : 9;
    }

    // Outer Ring
    const outerImg = getImg(outerKey);
    ctx.save();
    ctx.rotate(outerAngle);
    if (outerImg) {
      ctx.drawImage(outerImg, -radius, -radius, diameter, diameter);
    } else {
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Inner Ring (Counter-clockwise)
    if (innerKey) {
      const innerImg = getImg(innerKey);
      ctx.save();
      ctx.rotate(innerAngle);
      if (innerImg) {
        ctx.drawImage(innerImg, -radius, -radius, diameter, diameter);
      } else {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.58, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Pixel square light motes orbiting around +12 crimson & gold ring
    if (tier === 3) {
      ctx.shadowBlur = 6;
      ctx.shadowColor = '#fde047';
      const moteCount = 6;
      const motePx = Math.max(3, Math.round(charHeight * 0.065));
      for (let i = 0; i < moteCount; i++) {
        const a = outerAngle * 2.0 + (i / moteCount) * Math.PI * 2;
        const mx = Math.round(Math.cos(a) * (radius * 0.91));
        const my = Math.round(Math.sin(a) * (radius * 0.91));
        ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#fca5a5';
        ctx.fillRect(mx - motePx / 2, my - motePx / 2, motePx, motePx);
      }
    }

    ctx.restore();
  }

  /**
   * Draw screen-blended rising Pixel Fire Aura around character feet & torso.
   */
  function drawBodyAura(ctx, cx, cy, charHeight, armorLvl, timeSec, layer) {
    const tier = getArmorTier(armorLvl);
    if (tier <= 0) return;

    const footY = cy + charHeight * 0.45;
    const auraW = charHeight * (tier === 3 ? 1.52 : (tier === 2 ? 1.36 : 1.18));
    const auraH = charHeight * (tier === 3 ? 1.72 : (tier === 2 ? 1.52 : 1.24));

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'screen';

    if (layer === 'back') {
      let auraKey = 'aura_t1';
      let alpha = 0.62;
      if (tier === 1) { auraKey = 'aura_t1'; alpha = 0.82; }
      else if (tier === 2) { auraKey = 'aura_t2'; alpha = 0.92; }
      else if (tier === 3) { auraKey = 'aura_t3'; alpha = 0.98; }

      const swayX = Math.sin(timeSec * 3.2) * (charHeight * 0.025);
      const liftY = Math.sin(timeSec * 4.5) * (charHeight * 0.02);
      ctx.globalAlpha = alpha * (0.88 + 0.12 * Math.sin(timeSec * 5.2));

      const auraImg = getImg(auraKey);
      if (auraImg) {
        ctx.drawImage(
          auraImg,
          Math.round(cx - auraW / 2 + swayX),
          Math.round(footY - auraH * 0.88 + liftY),
          Math.round(auraW),
          Math.round(auraH)
        );
      }
    } else if (layer === 'front' && tier >= 0.5) {
      // Rising pixelated square flame embers drifting up along outer silhouette
      const count = tier === 3 ? 10 : (tier === 2 ? 7 : 4);
      const pxUnit = Math.max(2, Math.round(charHeight * 0.055));
      for (let i = 0; i < count; i++) {
        const speed = tier === 3 ? 0.9 : 0.68;
        const life = (timeSec * speed + i * (1 / count)) % 1;
        const side = (i % 2 === 0 ? -1 : 1) * (0.36 + ((i * 23) % 10) * 0.025);
        const sway = Math.sin(timeSec * 4.2 + i * 1.9) * (charHeight * 0.05);
        const px = Math.round(cx + side * auraW * 0.44 + sway);
        const py = Math.round(footY - life * (charHeight * 1.15));
        const fade = life < 0.15 ? (life / 0.15) : Math.max(0, 1 - (life - 0.15) / 0.85);
        ctx.globalAlpha = fade * (tier === 3 ? 0.92 : 0.78);

        if (tier === 3) {
          ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#f97316';
        } else if (tier === 2) {
          ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#38bdf8';
        } else {
          ctx.fillStyle = '#bae6fd';
        }
        ctx.fillRect(px, py, pxUnit, pxUnit);
      }
    }

    ctx.restore();
  }

  /**
   * Draw twinkling Pixel Starburst Sparkles around the character's head/crown.
   */
  function drawHatSparkles(ctx, cx, cy, charHeight, hatLvl, timeSec, facing) {
    const tier = getHatTier(hatLvl);
    if (tier <= 0) return;

    const count = tier === 3 ? 14 : (tier === 2 ? 10 : (tier === 1 ? 6 : 4));
    const headY = cy - charHeight * 0.44;
    const spreadX = charHeight * (tier === 3 ? 0.6 : 0.48);
    const spreadY = charHeight * (tier === 3 ? 0.44 : 0.35);
    const dirSign = facing === -1 ? -1 : 1;

    const starKey = tier === 3 ? 'sparkle_crimson' : (tier === 2 ? 'sparkle_gold' : 'sparkle_cyan');
    const starImg = getImg(starKey);
    const goldImg = getImg('sparkle_gold');

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'screen';

    for (let i = 0; i < count; i++) {
      const period = 1.35 + ((i * 29) % 10) * 0.14;
      const phase = ((timeSec + i * 0.59) % period) / period;
      const lifeAlpha = Math.sin(phase * Math.PI);
      if (lifeAlpha <= 0.04) continue;

      const seedAngle = i * 2.399963 + Math.floor((timeSec + i * 0.59) / period) * 1.7;
      const rx = Math.cos(seedAngle) * spreadX * (0.45 + 0.55 * ((i % 4) / 3)) * dirSign;
      const ry = Math.sin(seedAngle) * spreadY - phase * (charHeight * 0.14);

      const px = Math.round(cx + rx);
      const py = Math.round(headY + ry);
      const baseSize = charHeight * (tier === 3 ? 0.28 : (tier === 2 ? 0.24 : 0.2));
      const size = Math.max(8, Math.round(baseSize * (0.45 + 0.72 * lifeAlpha)));
      const rot = (phase * 0.9 + i) * 0.7;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = lifeAlpha * (tier === 3 ? 0.98 : 0.88);

      const sprite = (tier === 3 && i % 2 === 0 && goldImg) ? goldImg : starImg;
      if (sprite) {
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      } else {
        ctx.fillStyle = tier >= 2 ? '#fef08a' : '#bae6fd';
        ctx.fillRect(-size * 0.4, -1, size * 0.8, 2);
        ctx.fillRect(-1, -size * 0.4, 2, size * 0.8);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Draw all Behind-Character enhancement layers (Weapon Magic Circle + Back Aura).
   */
  function drawBehindEffects(ctx, cx, cy, charHeight, equippedOrLevels, timeSec, opts = {}) {
    if (!ctx) return;
    const levels = (equippedOrLevels && typeof equippedOrLevels.weapon === 'number')
      ? equippedOrLevels
      : getEnhanceLevels(equippedOrLevels, opts);

    const t = Number.isFinite(timeSec) ? timeSec : (performance.now() / 1000);
    const facing = opts.facing === -1 ? -1 : 1;

    drawWeaponMagicCircle(ctx, cx, cy, charHeight, levels.weapon, t, facing);
    drawBodyAura(ctx, cx, cy, charHeight, levels.armor, t, 'back');
  }

  /**
   * Draw all Front-of-Character enhancement layers (Rising Pixel Embers + Hat Sparkles).
   */
  function drawFrontEffects(ctx, cx, cy, charHeight, equippedOrLevels, timeSec, opts = {}) {
    if (!ctx) return;
    const levels = (equippedOrLevels && typeof equippedOrLevels.weapon === 'number')
      ? equippedOrLevels
      : getEnhanceLevels(equippedOrLevels, opts);

    const t = Number.isFinite(timeSec) ? timeSec : (performance.now() / 1000);
    const facing = opts.facing === -1 ? -1 : 1;

    drawBodyAura(ctx, cx, cy, charHeight, levels.armor, t, 'front');
    drawHatSparkles(ctx, cx, cy, charHeight, levels.hat, t, facing);
  }

  preloadAssets();

  global.EnhanceEffects = {
    getEnhanceLevels,
    getWeaponTier,
    getArmorTier,
    getHatTier,
    drawBehindEffects,
    drawFrontEffects,
    drawWeaponMagicCircle,
    drawBodyAura,
    drawHatSparkles,
  };
})(typeof window !== 'undefined' ? window : globalThis);
