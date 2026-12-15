/**
 * Pixel Legends Online - Authentication, Session & Character Creation Module
 */
(function (global) {
  'use strict';

  const TOKEN_KEY = 'pl_auth_token';

  const SKIN_COLORS = ['#fde2c4', '#f1c27d', '#d89b60', '#a5693d', '#6f4225'];
  const HAIR_COLORS = ['#1e1b18', '#5c3a21', '#d97706', '#dc2626', '#2563eb', '#9333ea', '#e5e7eb'];

  const CLASS_DEFAULTS = [
    {
      id: 'gunner',
      name: 'มือปืนจักรกล (Artillery Gunner)',
      description: 'สมดุลรอบด้าน แรงยิงเสถียร แม่นยำสูง เหมาะกับการคำนวณลมและองศา',
      hp: 1200, atk: 130, def: 60, agi: 38, luk: 30, color: '#f59e0b'
    },
    {
      id: 'warrior',
      name: 'อัศวินปืนครก (Iron Vanguard)',
      description: 'พลังชีวิตและเกราะหนาที่สุด ทนทานต่อแรงระเบิดและเจาะหลุมลึก',
      hp: 1500, atk: 115, def: 95, agi: 26, luk: 22, color: '#ef4444'
    },
    {
      id: 'mage',
      name: 'จอมเวทอาร์เคน (Arcane Bombardier)',
      description: 'พลังโจมตีเวทและคริติคอลรุนแรง ปิดเกมไวในเทิร์นเดียว',
      hp: 1050, atk: 155, def: 48, agi: 34, luk: 42, color: '#8b5cf6'
    },
    {
      id: 'ranger',
      name: 'พรานสายลม (Wind Ranger)',
      description: 'ค่า AGI สูงสุด ค่า Delay ต่ำมาก ได้เทิร์นถี่และหลบหลีกเก่ง',
      hp: 1120, atk: 122, def: 52, agi: 55, luk: 36, color: '#10b981'
    }
  ];

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
    } catch (_) {}
  }

  function clearToken() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch (_) {}
  }

  async function apiFetch(url, options = {}) {
    const headers = Object.assign(
      { 'Content-Type': 'application/json' },
      options.headers || {}
    );
    const token = getToken();
    if (token) {
      headers['Authorization'] = 'Bearer ' + token;
    }

    const res = await fetch(url, Object.assign({}, options, {
      headers,
      credentials: 'include'
    }));

    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error('เซิร์ฟเวอร์ตอบกลับผิดพลาด (Invalid JSON)');
    }

    if (!res.ok || data.ok === false) {
      const err = new Error(data.error || ('HTTP ' + res.status));
      err.status = res.status;
      err.payload = data;
      throw err;
    }
    return data;
  }

  /**
   * Shift a hex color toward warm highlight (factor > 0) or cool dark ink shadow (factor < 0).
   */
  function adjustHexColor(hex, factor) {
    const clean = String(hex || '#888888').replace('#', '');
    if (clean.length !== 6 || !/^[0-9a-fA-F]{6}$/.test(clean)) return '#888888';
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const targetR = factor >= 0 ? 255 : 24;
    const targetG = factor >= 0 ? 246 : 18;
    const targetB = factor >= 0 ? 225 : 34;
    const t = Math.min(1, Math.max(0, Math.abs(factor)));
    const nr = Math.round(r + (targetR - r) * t);
    const ng = Math.round(g + (targetG - g) * t);
    const nb = Math.round(b + (targetB - b) * t);
    return '#' + [nr, ng, nb].map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Draws a crisp PixelQuest-style pixel-art RPG character on any canvas context,
   * using a virtual integer pixel grid with 3-tone shading and a unified 1px dark outline.
   */
  function drawPixelAvatar(ctx, cx, cy, scale, opts = {}, tick = 0) {
    // Isekai Curated Hero/Skin Animated Sprite Sheet Mode (Stat-Only Equipment + Aura Effect preserved)
    if (global.HeroConfig && typeof global.getCuratedImage === 'function') {
      const chState = (global.LobbyState && global.LobbyState.character) || global.currentUser || {};
      const mergedUser = (!opts.is_bot && opts.useLocalSkin !== false)
        ? Object.assign({}, chState, {
            hero_class: opts.hero_class || chState.hero_class || opts.class_type,
            hero_skin: opts.hero_skin || chState.hero_skin || '',
            class_type: opts.class_type || chState.class_type,
          })
        : opts;
      const activeAsset = (typeof global.getActiveHeroAsset === 'function')
        ? global.getActiveHeroAsset(mergedUser)
        : null;
      const clsDef = (activeAsset && activeAsset.classDef) || global.HeroConfig.getClass(mergedUser.hero_class || mergedUser.class_type || 'swordsman');
      const activeEntry = activeAsset || (global.ASSET_MANIFEST && global.ASSET_MANIFEST.heroes && global.ASSET_MANIFEST.heroes[clsDef.heroKey]);

      const s = Number(scale || 2);
      const facing = opts.facing === -1 ? -1 : 1;
      const eq = opts.equipped || {};
      const timeSec = opts.timeSec !== undefined ? Number(opts.timeSec) : (performance.now() / 1000);
      const allowAura = !opts.noEnhanceEffects && !opts.hideAura && opts.showAura !== false;

      if (allowAura && global.EnhanceEffects && typeof global.EnhanceEffects.drawBehindEffects === 'function') {
        global.EnhanceEffects.drawBehindEffects(ctx, cx, cy - 2 * s, 22 * s, eq, timeSec, {
          facing,
          weapon_enhance: opts.weapon_enhance,
          armor_enhance: opts.armor_enhance,
          hat_enhance: opts.hat_enhance,
        });
      }

      // Draw frame-accurate True-Motion Animated Sprite Sheet (Idle loop @ manifest fps)
      let drawn = false;
      if (activeEntry && activeEntry.animations && activeEntry.animations.idle) {
        const idleAnim = activeEntry.animations.idle;
        const sheetImg = global.getCuratedImage(idleAnim.src);
        if (sheetImg && sheetImg.complete && sheetImg.naturalWidth >= 96) {
          const fw = Number(activeEntry.frameWidth || 96);
          const fh = Number(activeEntry.frameHeight || 96);
          const frames = Math.max(1, Number(idleAnim.frames || Math.floor(sheetImg.naturalWidth / fw)));
          const col = Math.floor(timeSec * Number(idleAnim.fps || 8)) % frames;
          const drawSize = Math.round(38 * s);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.translate(Math.round(cx), Math.round(cy));
          if (facing === -1) ctx.scale(-1, 1);
          ctx.drawImage(sheetImg, col * fw, 0, fw, fh, Math.round(-drawSize / 2), Math.round(-drawSize * 0.56), drawSize, drawSize);
          ctx.restore();
          drawn = true;
        }
      }
      if (!drawn) {
        const fallbackUrl = (activeEntry && activeEntry.portrait) ? activeEntry.portrait : clsDef.portrait;
        const heroImg = global.getCuratedImage(fallbackUrl);
        if (heroImg && heroImg.complete && heroImg.naturalWidth > 0) {
          const drawSize = Math.round(38 * s);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.translate(Math.round(cx), Math.round(cy));
          if (facing === -1) ctx.scale(-1, 1);
          ctx.drawImage(heroImg, Math.round(-drawSize / 2), Math.round(-drawSize * 0.56), drawSize, drawSize);
          ctx.restore();
        }
      }

      if (allowAura && global.EnhanceEffects && typeof global.EnhanceEffects.drawFrontEffects === 'function') {
        global.EnhanceEffects.drawFrontEffects(ctx, cx, cy - 2 * s, 22 * s, eq, timeSec, {
          facing,
          weapon_enhance: opts.weapon_enhance,
          armor_enhance: opts.armor_enhance,
          hat_enhance: opts.hat_enhance,
        });
      }
      return;
    }

    if (global.WeaponConfig && typeof global.WeaponConfig.drawPaperDoll === 'function') {
      global.WeaponConfig.drawPaperDoll(ctx, cx, cy, scale, opts, tick);
      return;
    }
    const s = scale;
    const step = tick > 0 ? (Math.sin(tick * 0.08) > 0 ? 1 : 0) : 0;
    const bob = tick > 0 ? -step : 0;
    const skin = opts.skin_color || '#f1c27d';
    const skinHi = adjustHexColor(skin, 0.25);
    const skinDark = adjustHexColor(skin, -0.26);
    const hair = opts.hair_color || '#3b2f2f';
    const hairHi = adjustHexColor(hair, 0.26);
    const hairDark = adjustHexColor(hair, -0.28);
    const hairStyle = Number(opts.hair_style || 1);
    const gender = opts.gender || 'male';
    const cls = String(opts.class_type || 'gunner').toLowerCase();
    const facing = opts.facing === -1 ? -1 : 1;
    const bobOffset = bob * s;
    const eq = opts.equipped || {};
    const timeSec = opts.timeSec !== undefined ? Number(opts.timeSec) : (performance.now() / 1000);
    const OUTLINE = '#18121e';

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

    // Virtual pixel buffer for crisp auto-outlined sprite
    const cells = Object.create(null);
    const key = (x, y) => `${x},${y}`;
    const set = (x, y, col) => {
      cells[key(Math.round(x), Math.round(y))] = col;
    };
    const rect = (x, y, w, h, col) => {
      const ix = Math.round(x);
      const iy = Math.round(y);
      const iw = Math.round(w);
      const ih = Math.round(h);
      for (let dy = 0; dy < ih; dy++) {
        for (let dx = 0; dx < iw; dx++) {
          cells[key(ix + dx, iy + dy)] = col;
        }
      }
    };

    // Outfit palettes with PixelQuest 3-tone shading
    const armorMap = {
      gunner:  { body: '#b45309', trim: '#fbbf24', cape: '#7c2d12', boot: '#451a03' },
      warrior: { body: '#64748b', trim: '#dc2626', cape: '#7f1d1d', boot: '#3f2e21' },
      mage:    { body: '#4338ca', trim: '#60a5fa', cape: '#1e1b4b', boot: '#312e81' },
      ranger:  { body: '#15803d', trim: '#d97706', cape: '#14532d', boot: '#451a03' }
    };
    const rarityTint = {
      uncommon: { body: '#15803d', trim: '#4ade80', cape: '#14532d', boot: '#3f2e21' },
      rare:     { body: '#1d4ed8', trim: '#38bdf8', cape: '#1e3a8a', boot: '#1e293b' },
      epic:     { body: '#6d28d9', trim: '#c084fc', cape: '#3b0764', boot: '#2e1065' },
      legendary:{ body: '#b45309', trim: '#fde047', cape: '#7c2d12', boot: '#451a03' },
      mythic:   { body: '#9f1239', trim: '#fda4af', cape: '#4c0519', boot: '#3b0764' }
    };
    const armorItem = eq.armor || eq.cloth || opts.armor_item || null;
    const helmetItem = eq.helmet || eq.hat || opts.helmet_item || null;
    const weaponItem = eq.weapon || opts.weapon_item || null;
    const wingsItem = eq.wings || eq.wing || opts.wings_item || null;

    const basePal = (armorItem && rarityTint[String(armorItem.rarity || '').toLowerCase()]) || armorMap[cls] || armorMap.gunner;
    const pal = {
      body: basePal.body,
      bodyHi: adjustHexColor(basePal.body, 0.28),
      bodyDark: adjustHexColor(basePal.body, -0.32),
      trim: basePal.trim,
      trimHi: adjustHexColor(basePal.trim, 0.30),
      trimDark: adjustHexColor(basePal.trim, -0.30),
      cape: basePal.cape,
      capeHi: adjustHexColor(basePal.cape, 0.24),
      capeDark: adjustHexColor(basePal.cape, -0.32),
      boot: basePal.boot,
      bootHi: adjustHexColor(basePal.boot, 0.28),
      bootDark: adjustHexColor(basePal.boot, -0.30),
    };

    const rawWCol = weaponItem && weaponItem.icon_color ? weaponItem.icon_color : null;
    const wCol = rawWCol || (cls === 'warrior' ? '#e2e8f0' : cls === 'mage' ? '#38bdf8' : cls === 'ranger' ? '#4ade80' : '#f59e0b');
    const wHi = adjustHexColor(wCol, 0.36);

    // 1. Optional Wings (behind cloak)
    if (wingsItem) {
      const wRarity = rarityTint[String(wingsItem.rarity || '').toLowerCase()];
      const wingBase = wRarity ? wRarity.trim : pal.trim;
      const wingHi = adjustHexColor(wingBase, 0.40);
      const wingSh = adjustHexColor(wingBase, -0.28);
      rect(-11, -5, 4, 2, wingHi);
      rect(-10, -3, 4, 2, wingBase);
      rect(-9, -1, 3, 2, wingSh);
      set(-11, -6, wingHi);
      set(-11, -3, wingBase);
    }

    // 2. Back Hero Cloak / Cape (animated billow on tick)
    const capeSway = step ? -1 : 0;
    rect(-6, -2, 3, 2, pal.cape);
    rect(-7, 0, 3, 4, pal.cape);
    rect(-7 + capeSway, 4, 3, 2, pal.capeDark);
    set(-6 + capeSway, 6, pal.capeDark);
    rect(-6, -1, 1, 4, pal.capeHi);

    // 3. Legs & Outlined Adventurer Boots (bottom at y = 7 -> outline at y = 8)
    rect(-4, 4, 3, 2, '#2d2438');
    rect(1, 4, 3, 2, '#3b304a');
    rect(-4, 6, 3, 2, pal.bootDark);
    set(-3, 7, pal.bootHi);
    rect(1, 6, 3, 2, pal.boot);
    set(3, 7, pal.bootHi);

    // 4. Torso Armor, Pauldrons, Belt & Tunic Hem
    rect(-4, -2, 8, 6, pal.body);
    rect(-4, -1, 2, 4, pal.bodyDark);
    rect(0, -1, 3, 2, pal.bodyHi);
    // Shoulders / collar mantle
    rect(-5, -2, 2, 2, pal.trim);
    rect(2, -2, 2, 2, pal.trimHi);
    // Class chest tabard / sash
    rect(-1, -1, 3, 3, pal.trim);
    set(0, 0, pal.trimHi);
    // Belt & gold buckle
    rect(-4, 2, 8, 1, '#261b29');
    rect(0, 2, 2, 1, '#fbbf24');
    // Skirt / Robe lower coat
    rect(-4, 3, 8, 2, pal.body);
    rect(-3, 4, 6, 1, pal.bodyDark);
    if (gender === 'female' || cls === 'mage') {
      rect(-5, 4, 9, 2, pal.body);
      rect(-4, 5, 7, 1, pal.trim);
    }

    // 5. Rounded PixelQuest Chibi Head & Expressive Eyes
    rect(-4, -8, 8, 5, skin);
    rect(-3, -9, 6, 7, skin);
    rect(-4, -7, 1, 4, skinDark);
    rect(-2, -3, 5, 1, skinDark);
    set(-3, -4, skinDark);
    set(1, -8, skinHi);
    if (gender === 'female') {
      set(-1, -4, '#f472b6');
    }
    // Crisp 1x2 vertical dark eyes on front 3/4 side
    set(0, -6, OUTLINE);
    set(0, -5, OUTLINE);
    set(2, -6, OUTLINE);
    set(2, -5, OUTLINE);
    if (gender === 'female') {
      set(-1, -6, '#3b2435');
    }

    // 6. Hair Styles (1..6)
    rect(-4, -10, 7, 2, hair);
    rect(-5, -9, 2, 5, hairDark);
    set(-3, -10, hairHi);
    set(-1, -10, hairHi);
    set(-1, -9, hair);
    set(1, -9, hair);

    if (hairStyle === 1) {
      set(2, -10, hair);
      set(3, -9, hair);
      rect(-5, -7, 1, 3, hairDark);
    } else if (hairStyle === 2) {
      // Spiky hero locks
      rect(-5, -11, 2, 2, hair);
      rect(-2, -12, 3, 2, hairHi);
      rect(1, -11, 3, 2, hair);
      set(0, -13, hairHi);
    } else if (hairStyle === 3) {
      // Flowing long hair
      rect(-6, -8, 2, 8, hair);
      rect(-6, -4, 1, 5, hairDark);
      rect(3, -9, 1, 3, hair);
    } else if (hairStyle === 4) {
      // Bold hero crest
      rect(-2, -13, 3, 3, hair);
      rect(-1, -14, 2, 1, hairHi);
      rect(-5, -9, 1, 4, hairDark);
    } else if (hairStyle === 5) {
      // Twin-locks / cute bob
      rect(-6, -8, 2, 6, hair);
      rect(-5, -3, 2, 2, hairHi);
      rect(3, -9, 1, 4, hair);
    } else {
      // Bandana / Hood trim with fluttering ribbon
      rect(-5, -10, 9, 2, pal.trim);
      rect(-6, -9, 2, 2, pal.trimDark);
      set(-7, -8 + capeSway, pal.trimHi);
    }

    // 7. Equipped Helmet / Class Headgear (PixelQuest style)
    if (helmetItem) {
      const hRarity = rarityTint[String(helmetItem.rarity || '').toLowerCase()];
      const hCol = hRarity ? hRarity.trim : pal.trim;
      if (cls === 'warrior') {
        rect(-4, -11, 8, 3, '#94a3b8');
        rect(-3, -11, 5, 1, '#e2e8f0');
        rect(-5, -9, 2, 4, '#64748b');
        rect(-2, -13, 4, 2, hCol);
        set(-3, -12, hCol);
      } else if (cls === 'mage') {
        rect(-5, -10, 10, 2, hCol);
        rect(-4, -12, 6, 2, pal.body);
        rect(-3, -14, 3, 2, pal.bodyHi);
        set(-2, -15, hCol);
      } else if (cls === 'ranger') {
        rect(-5, -10, 9, 2, pal.bodyHi);
        rect(-3, -12, 5, 2, pal.body);
        rect(-2, -14, 2, 3, '#fef3c7');
      } else {
        rect(-4, -11, 8, 2, '#78350f');
        rect(-5, -9, 2, 3, '#78350f');
        rect(0, -10, 4, 2, '#f59e0b');
        set(1, -10, '#38bdf8');
        set(3, -10, '#38bdf8');
      }
    }

    // 8. Class Weapons & Offhands (with PixelQuest silhouette clarity)
    if (cls === 'gunner') {
      // Brass Blunderbuss / Hand Cannon + Gunner glove
      rect(1, 1, 2, 2, skin);
      rect(2, 1, 4, 2, '#78350f');
      rect(4, 0, 5, 2, '#475569');
      rect(4, 0, 4, 1, '#94a3b8');
      rect(8, -1, 3, 4, wCol);
      rect(9, 0, 2, 2, wHi);
    } else if (cls === 'warrior') {
      // Back Broadsword rising over shoulder + Front Steel & Rivet Shield
      set(-7, 2, '#fbbf24');
      rect(-8, 0, 3, 1, '#fbbf24');
      rect(-7, -7, 2, 7, '#e2e8f0');
      rect(-7, -6, 1, 5, wCol);
      set(-7, -8, '#ffffff');
      set(2, 2, skin);
      rect(3, 0, 4, 5, '#475569');
      rect(4, 1, 2, 3, wCol);
      set(4, 1, wHi);
    } else if (cls === 'mage') {
      // Off-hand glowing Mana Flame + Tall Runic Crystal Staff
      const orbBob = step ? -1 : 0;
      rect(-8, -1 + orbBob, 2, 3, wCol);
      set(-7, -2 + orbBob, '#a5f3fc');
      set(-7, 0 + orbBob, '#ffffff');
      rect(4, 1, 2, 2, skin);
      rect(6, -5, 1, 12, '#78350f');
      set(6, -3, '#b45309');
      rect(5, -9, 3, 3, wCol);
      set(6, -8, '#ffffff');
      set(5, -9, wHi);
    } else if (cls === 'ranger') {
      // Back Arrow Quiver + Front Curved Longbow & Nocked Arrow
      rect(-6, -5, 2, 4, '#78350f');
      set(-6, -6, '#f8fafc');
      set(-5, -6, '#ef4444');
      rect(4, 0, 2, 2, skin);
      set(5, -5, '#92400e');
      set(6, -4, '#b45309');
      rect(7, -3, 1, 6, '#92400e');
      set(6, 3, '#b45309');
      set(5, 4, '#92400e');
      rect(5, -3, 1, 6, '#e2e8f0');
      rect(2, 0, 8, 1, '#d6d3d1');
      set(9, 0, wCol);
      set(10, 0, '#ffffff');
    }

    // Build crisp 4-neighbor outer outline around all filled cells
    const outlineCells = Object.create(null);
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    Object.keys(cells).forEach((k) => {
      const parts = k.split(',');
      const x = Number(parts[0]);
      const y = Number(parts[1]);
      for (let i = 0; i < 4; i++) {
        const nk = key(x + dirs[i][0], y + dirs[i][1]);
        if (!cells[nk]) {
          outlineCells[nk] = OUTLINE;
        }
      }
    });

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(cx, cy + bobOffset);
    ctx.scale(facing, 1);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(Math.round(-6 * s), Math.round(9 * s - bobOffset), Math.round(13 * s), Math.max(2, Math.round(2 * s)));

    const drawGrid = (mapObj) => {
      Object.keys(mapObj).forEach((k) => {
        const parts = k.split(',');
        const gx = Number(parts[0]);
        const gy = Number(parts[1]);
        const x0 = Math.round(gx * s);
        const y0 = Math.round(gy * s);
        const x1 = Math.round((gx + 1) * s);
        const y1 = Math.round((gy + 1) * s);
        ctx.fillStyle = mapObj[k];
        ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
      });
    };

    drawGrid(outlineCells);
    drawGrid(cells);

    ctx.restore();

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

  global.PixelAuth = {
    getToken,
    setToken,
    clearToken,
    apiFetch,
    drawPixelAvatar
  };

  /* =========================================================================
   * Page Initialization (only runs on index.html where authView exists)
   * ========================================================================= */
  document.addEventListener('DOMContentLoaded', () => {
    const authView = document.getElementById('authView');
    if (!authView) return;

    startBackdropAnimation();
    initAuthPage();
  });

  function startBackdropAnimation() {
    const canvas = document.getElementById('bgSkyCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const stars = Array.from({ length: 85 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.72,
      size: Math.random() > 0.7 ? 3 : 2,
      phase: Math.random() * Math.PI * 2
    }));

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    let frame = 0;
    function loop() {
      frame++;
      const w = canvas.width;
      const h = canvas.height;

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#070913');
      grad.addColorStop(0.6, '#131932');
      grad.addColorStop(1, '#1c192b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Moon
      ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
      ctx.fillRect(w * 0.8 - 44, h * 0.12 - 44, 88, 88);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(w * 0.8 - 28, h * 0.12 - 28, 56, 56);

      // Twinkling pixel stars
      for (const st of stars) {
        const alpha = 0.35 + 0.65 * Math.abs(Math.sin(frame * 0.02 + st.phase));
        ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
        ctx.fillRect(Math.floor(st.x * w), Math.floor(st.y * h), st.size, st.size);
      }

      // Distant mountains & castle silhouette
      ctx.fillStyle = '#0e1324';
      for (let x = 0; x < w; x += 64) {
        const mh = 90 + Math.sin(x * 0.01) * 40;
        ctx.fillRect(x, h - mh - 40, 66, mh + 40);
      }
      ctx.fillStyle = '#090c17';
      ctx.fillRect(0, h - 55, w, 55);

      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  function initAuthPage() {
    const authView = document.getElementById('authView');
    const createCharView = document.getElementById('createCharView');
    const readyView = document.getElementById('readyView');

    const tabLoginBtn = document.getElementById('tabLoginBtn');
    const tabRegisterBtn = document.getElementById('tabRegisterBtn');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const authAlert = document.getElementById('authAlert');
    const createCharAlert = document.getElementById('createCharAlert');

    const serverNameText = document.getElementById('serverNameText');
    const serverDot = document.getElementById('serverDot');

    let classesList = CLASS_DEFAULTS;
    let charDraft = {
      name: '',
      class_type: 'gunner',
      gender: 'male',
      skin_color: SKIN_COLORS[1],
      hair_style: 1,
      hair_color: HAIR_COLORS[0]
    };

    function showAlert(el, msg, isError = true) {
      el.textContent = msg;
      el.className = 'alert-box show ' + (isError ? 'error' : 'success');
    }

    function clearAlert(el) {
      el.className = 'alert-box';
      el.textContent = '';
    }

    function switchView(target) {
      authView.classList.add('hidden');
      createCharView.classList.add('hidden');
      readyView.classList.add('hidden');
      target.classList.remove('hidden');
    }

    // Tabs
    tabLoginBtn.addEventListener('click', () => {
      tabLoginBtn.classList.add('active');
      tabRegisterBtn.classList.remove('active');
      loginForm.classList.remove('hidden');
      registerForm.classList.add('hidden');
      clearAlert(authAlert);
    });

    tabRegisterBtn.addEventListener('click', () => {
      tabRegisterBtn.classList.add('active');
      tabLoginBtn.classList.remove('active');
      registerForm.classList.remove('hidden');
      loginForm.classList.add('hidden');
      clearAlert(authAlert);
    });

    // Try navigating to play.html if it exists; otherwise display readyView
    async function proceedToGameOrShowReady(user, character) {
      try {
        const probe = await fetch('play.html', { method: 'HEAD' });
        if (probe.ok) {
          window.location.href = 'play.html';
          return;
        }
      } catch (_) {}

      renderReadyView(user, character);
      switchView(readyView);
    }

    function renderReadyView(user, char) {
      document.getElementById('readyAccountBadge').textContent =
        `บัญชี: ${user.username}` + (user.role === 'admin' ? ' [ADMIN]' : '');
      document.getElementById('readyCharName').textContent =
        `${char.name} (Lv.${char.level})`;
      const stats = char.stats || {};
      document.getElementById('readyCharMeta').textContent =
        `อาชีพ: ${char.class_type.toUpperCase()} | พลังรบ: ${stats.power_rating || char.power_rating || 0} | ชนะ ${char.wins} / แพ้ ${char.losses}`;
      document.getElementById('readyCharCurrencies').innerHTML =
        `<span style="display:inline-flex;align-items:center;gap:5px;margin-right:14px;"><img src="images/icon_coin.png" class="ui-icon ui-icon-sm" alt=""> Gold: ${Number(char.gold).toLocaleString()}</span>` +
        `<span style="display:inline-flex;align-items:center;gap:5px;"><img src="images/icon_gem.png" class="ui-icon ui-icon-sm" alt=""> Gems: ${Number(char.gems).toLocaleString()}</span>`;

      const c = document.getElementById('readyAvatarCanvas');
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      drawPixelAvatar(ctx, 48, 56, 3, char, 0);

      document.getElementById('enterTownBtn').onclick = async () => {
        try {
          const probe = await fetch('play.html', { method: 'HEAD' });
          if (probe.ok) {
            window.location.href = 'play.html';
          } else {
            await showGameAlert('แจ้งเตือนระบบ', 'ตัวละครพร้อมแล้ว! (หน้าเมือง play.html จะถูกสร้างใน Phase 3)', 'info');
          }
        } catch (_) {
          await showGameAlert('เกิดข้อผิดพลาด', 'ไม่สามารถตรวจสอบหน้าเมืองได้ในขณะนี้', 'error');
        }
      };
    }

    // Login Submit
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAlert(authAlert);
      const btn = document.getElementById('loginSubmitBtn');
      btn.disabled = true;

      try {
        const data = await apiFetch('api/auth.php?action=login', {
          method: 'POST',
          body: JSON.stringify({
            username: document.getElementById('loginUsername').value.trim(),
            password: document.getElementById('loginPassword').value
          })
        });

        setToken(data.token);
        if (data.needs_character) {
          await openCharacterCreator();
        } else {
          await proceedToGameOrShowReady(data.user, data.character);
        }
      } catch (err) {
        showAlert(authAlert, err.message, true);
      } finally {
        btn.disabled = false;
      }
    });

    // Register Submit
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAlert(authAlert);
      const btn = document.getElementById('registerSubmitBtn');
      btn.disabled = true;

      try {
        const data = await apiFetch('api/auth.php?action=register', {
          method: 'POST',
          body: JSON.stringify({
            username: document.getElementById('regUsername').value.trim(),
            email: document.getElementById('regEmail').value.trim(),
            password: document.getElementById('regPassword').value,
            confirm_password: document.getElementById('regConfirm').value
          })
        });

        setToken(data.token);
        await openCharacterCreator();
      } catch (err) {
        showAlert(authAlert, err.message, true);
      } finally {
        btn.disabled = false;
      }
    });

    // Logout handlers
    async function doLogout() {
      try {
        await apiFetch('api/auth.php?action=logout', { method: 'POST', body: '{}' });
      } catch (_) {}
      clearToken();
      switchView(authView);
    }

    document.getElementById('logoutBtn').addEventListener('click', doLogout);
    document.getElementById('logoutFromCreateBtn').addEventListener('click', doLogout);

    // Character Creator Setup (Isekai Fantasy 5 Classes + Live SpriteAnimator)
    let previewAnimId = null;
    let creatorAnimator = null;
    let creatorAnimState = 'idle';

    function getIsekaiClasses() {
      if (global.HeroConfig && global.HeroConfig.HERO_CLASSES) {
        return global.HeroConfig.CLASS_ORDER.map((cid) => global.HeroConfig.HERO_CLASSES[cid]);
      }
      return [];
    }

    async function openCharacterCreator() {
      switchView(createCharView);
      const isekai = getIsekaiClasses();
      if (isekai.length && !isekai.some((c) => c.id === charDraft.class_type)) {
        charDraft.class_type = 'swordsman';
      }
      buildCreatorControls();
      startPreviewLoop();
    }

    function buildCreatorControls() {
      const isekai = getIsekaiClasses();
      const selected = isekai.find((c) => c.id === charDraft.class_type) || isekai[0];
      if (!selected) return;
      charDraft.class_type = selected.id;
      charDraft.hero_class = selected.id;
      charDraft.hero_skin = 'hero_' + selected.id;

      const classContainer = document.getElementById('classCardsContainer');
      if (classContainer) {
        classContainer.innerHTML = '';
        isekai.forEach((cls) => {
          const card = document.createElement('div');
          card.className = 'class-card' + (charDraft.class_type === cls.id ? ' active' : '');
          card.style.padding = '8px 9px';
          card.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
              <h4 style="margin:0;font-size:12.5px;color:${cls.color};">${escapeHtml(cls.nameTh)}</h4>
            </div>
            <div style="font-size:10px;color:#fde047;font-weight:800;margin:2px 0;">${cls.roleTag}</div>
            <p style="margin:0;font-size:10.5px;line-height:1.35;">${escapeHtml(cls.desc)}</p>
          `;
          card.onclick = () => {
            charDraft.class_type = cls.id;
            charDraft.hero_class = cls.id;
            charDraft.hero_skin = 'hero_' + cls.id;
            buildCreatorControls();
            startPreviewLoop();
          };
          classContainer.appendChild(card);
        });
      }

      document.querySelectorAll('[data-creator-anim]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.creatorAnim === creatorAnimState);
        btn.onclick = () => {
          creatorAnimState = btn.dataset.creatorAnim || 'idle';
          document.querySelectorAll('[data-creator-anim]').forEach((b) => b.classList.toggle('active', b === btn));
          if (creatorAnimator) {
            creatorAnimator.play(creatorAnimState, { loop: creatorAnimState !== 'attack', force: true });
          }
        };
      });

      const lbl = document.getElementById('previewClassLabel');
      if (lbl) lbl.textContent = `${selected.nameTh} ${selected.roleTag}`;
      const descEl = document.getElementById('previewClassDesc');
      if (descEl) descEl.textContent = selected.desc;

      const st = selected.baseStats || { hp: 1800, atk: 180, def: 98, spd: 110, crit: 18 };
      const statBox = document.getElementById('classStatPreview');
      if (statBox) {
        statBox.innerHTML = `
          <div class="stat-pill"><small>HP</small><strong>${st.hp}</strong></div>
          <div class="stat-pill"><small>ATK</small><strong>${st.atk}</strong></div>
          <div class="stat-pill"><small>DEF</small><strong>${st.def}</strong></div>
          <div class="stat-pill"><small>SPD</small><strong>${st.spd}</strong></div>
          <div class="stat-pill"><small>CRIT</small><strong>${st.crit}%</strong></div>
        `;
      }

      const skBox = document.getElementById('classSkillsPreview');
      if (skBox && Array.isArray(selected.skills)) {
        skBox.innerHTML = selected.skills.map((s) => {
          const rLbl = (s.target === 'ally_all' || s.target === 'ally_single') ? 'ทีม'
            : (s.target === 'enemy_all' ? 'หมู่' : (['mage', 'support'].includes(selected.id) ? 'ระยะไกล' : 'ประชิด'));
          return `
            <div style="background:rgba(15,8,34,0.86);border:1px solid rgba(245,197,66,0.4);border-radius:7px;padding:5px 4px;text-align:center;" title="${escapeHtml(s.desc)}">
              <img src="${escapeHtml(s.icon)}?v=char_create_isekai_v1" alt="" style="width:34px;height:34px;image-rendering:pixelated;border-radius:5px;">
              <div style="font-size:10px;font-weight:800;color:#fef08a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;">${escapeHtml(s.name)}</div>
              <div style="font-size:9px;color:#7dd3fc;">${rLbl} • ${s.isUltimate ? 'ULT' : (s.mpCost ? s.mpCost + 'MP' : '+20MP')}</div>
            </div>
          `;
        }).join('');
      }
    }

    document.getElementById('charNameInput').addEventListener('input', (e) => {
      const val = e.target.value.trim();
      charDraft.name = val;
      document.getElementById('previewNameLabel').textContent = val || 'นักรบหน้าใหม่';
    });

    function startPreviewLoop() {
      if (previewAnimId) cancelAnimationFrame(previewAnimId);
      const canvas = document.getElementById('avatarPreviewCanvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const heroKey = 'hero_' + (charDraft.class_type || 'swordsman');
      creatorAnimator = (typeof global.SpriteAnimator === 'function')
        ? new global.SpriteAnimator('heroes', heroKey)
        : null;
      if (creatorAnimator) {
        creatorAnimator.play(creatorAnimState, { loop: creatorAnimState !== 'attack', force: true });
      }
      let lastTs = performance.now();

      function render(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = 'rgba(245, 197, 66, 0.14)';
        ctx.beginPath();
        ctx.ellipse(canvas.width / 2, canvas.height * 0.84, 52, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        if (creatorAnimator) {
          if (creatorAnimState === 'attack' && creatorAnimator.finished) {
            creatorAnimator.play('attack', { loop: false, force: true });
          }
          creatorAnimator.update(dt);
          creatorAnimator.draw(ctx, canvas.width / 2, canvas.height * 0.86, { scale: 1.75 });
        }
        previewAnimId = requestAnimationFrame(render);
      }
      previewAnimId = requestAnimationFrame(render);
    }

    document.getElementById('createCharForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAlert(createCharAlert);
      const btn = document.getElementById('createCharSubmitBtn');
      btn.disabled = true;

      try {
        const name = document.getElementById('charNameInput').value.trim();
        const heroClass = charDraft.class_type || 'swordsman';
        const payload = {
          name,
          character_name: name,
          class_type: heroClass,
          hero_class: heroClass,
          hero_skin: 'hero_' + heroClass,
          gender: 'male',
        };
        const res = await apiFetch('api/auth.php?action=create_character', {
          method: 'POST',
          body: JSON.stringify(payload)
        });

        const me = await apiFetch('api/auth.php?action=me', { method: 'GET' });
        await proceedToGameOrShowReady(me.user, res.character);
      } catch (err) {
        showAlert(createCharAlert, err.message, true);
      } finally {
        btn.disabled = false;
      }
    });

    // Bootstrap session & leaderboard
    async function bootstrap() {
      if (typeof global.AudioEngine !== 'undefined') {
        global.AudioEngine.playBGM('login');
      }
      try {
        const me = await apiFetch('api/auth.php?action=me', { method: 'GET' });
        if (me.server) {
          serverNameText.textContent = me.server.server_name + (me.server.maintenance_mode ? ' (ปิดปรับปรุง)' : ' (Online)');
          if (me.server.maintenance_mode) {
            serverDot.classList.add('dot-offline');
          }
        }
        if (me.authenticated) {
          if (me.needs_character) {
            await openCharacterCreator();
          } else {
            renderReadyView(me.user, me.character);
            switchView(readyView);
          }
        }
      } catch (err) {
        serverNameText.textContent = 'ไม่สามารถเชื่อมต่อ API/DB';
        serverDot.classList.add('dot-offline');
      }

      try {
        const newsRes = await apiFetch('api/news.php?action=list&limit=6', { method: 'GET' });
        const newsRows = newsRes.news || [];
        const newsHtml = newsRows.length
          ? newsRows.map((item) => `
              <li class="news-headline-item">
                <a href="news.html?id=${Number(item.id)}" title="${escapeHtml(item.title)}">
                  ${Number(item.is_pinned) ? '<span class="news-pin-tag">ปักหมุด</span>' : ''}
                  <span class="news-headline-title">${escapeHtml(item.title)}</span>
                  <span class="news-arrow">&rsaquo;</span>
                </a>
              </li>
            `).join('')
          : '<li style="color:#9ca3af; font-size:13px; padding:6px 4px;">ยังไม่มีประกาศข่าวสารในขณะนี้</li>';
        const box1 = document.getElementById('newsBoxList');
        const box2 = document.getElementById('readyNewsList');
        if (box1) box1.innerHTML = newsHtml;
        if (box2) box2.innerHTML = newsHtml;
      } catch (_) {
        const errHtml = '<li style="color:#9ca3af; font-size:13px; padding:6px 4px;">ไม่สามารถโหลดข่าวสารได้</li>';
        const box1 = document.getElementById('newsBoxList');
        const box2 = document.getElementById('readyNewsList');
        if (box1) box1.innerHTML = errHtml;
        if (box2) box2.innerHTML = errHtml;
      }

      try {
        const lb = await apiFetch('api/character.php?action=leaderboard', { method: 'GET' });
        const tbody = document.getElementById('leaderboardBody');
        const rows = (lb.leaderboard || []).slice(0, 5);
        if (!rows.length) {
          tbody.innerHTML = '<tr><td colspan="5" style="color:#9ca3af; text-align:center;">ยังไม่มีข้อมูลอันดับ</td></tr>';
        } else {
          tbody.innerHTML = rows.map((r, idx) => `
            <tr>
              <td style="color:${idx === 0 ? '#fbbf24' : '#cbd5e1'}; font-weight:700;">#${idx + 1}</td>
              <td>${r.guild_tag ? `[${escapeHtml(r.guild_tag)}] ` : ''}${escapeHtml(r.name)}</td>
              <td style="text-transform:uppercase; color:#94a3b8;">${escapeHtml(r.class_type)}</td>
              <td>${r.level}</td>
              <td style="color:#22d3ee; font-weight:700;">${Number(r.power_rating).toLocaleString()}</td>
            </tr>
          `).join('');
        }
      } catch (_) {
        document.getElementById('leaderboardBody').innerHTML =
          '<tr><td colspan="5" style="color:#9ca3af; text-align:center;">รอการเชื่อมต่อฐานข้อมูล MySQL</td></tr>';
      }
    }

    function escapeHtml(str) {
      return String(str).replace(/[&<>"']/g, (m) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[m]));
    }

    bootstrap();
  }
})(window);
