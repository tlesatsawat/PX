/**
 * js/lobby.js
 * ตัวควบคุมล็อบบี้เมืองหลวง ระบบวาด Pixel Art ตัวละคร/ไอเทม
 * และระบบหน้าต่าง RPG ทั้งหมด (Inventory, Shop, Forge, Quests, Room Hall, Chat, Buildings)
 */

(function () {
  'use strict';

  const RARITY_COLORS = {
    common: '#b8b8c7',
    uncommon: '#47d176',
    rare: '#4da6ff',
    epic: '#b366ff',
    legendary: '#ffae2b',
    mythic: '#ff4769',
  };

  const RARITY_LABELS_TH = {
    common: 'ทั่วไป',
    uncommon: 'ไม่ธรรมดา',
    rare: 'หายาก',
    epic: 'มหากาพย์',
    legendary: 'ตำนาน',
    mythic: 'เทพเจ้า',
  };

  const SLOT_LABELS_TH = {
    weapon: 'อาวุธ',
    helmet: 'หมวก',
    armor: 'ชุดเกราะ',
    gloves: 'ถุงมือ',
    boots: 'รองเท้า',
    ring1: 'แหวน 1',
    ring2: 'แหวน 2',
    necklace: 'สร้อยคอ',
    wings: 'ปีก',
    title: 'ฉายา',
    pet_slot: 'สัตว์เลี้ยง',
    bubble: 'ฟองแชท',
    wedding: 'แหวนแต่งงาน',
  };

  const DEFAULT_ENHANCE_RATES = [
    { level: 1, success_rate: 100, coin_cost: 100, stone_qty: 1 },
    { level: 2, success_rate: 95, coin_cost: 200, stone_qty: 1 },
    { level: 3, success_rate: 85, coin_cost: 350, stone_qty: 1 },
    { level: 4, success_rate: 75, coin_cost: 500, stone_qty: 1 },
    { level: 5, success_rate: 65, coin_cost: 800, stone_qty: 2 },
    { level: 6, success_rate: 55, coin_cost: 1200, stone_qty: 2 },
    { level: 7, success_rate: 45, coin_cost: 1800, stone_qty: 2 },
    { level: 8, success_rate: 38, coin_cost: 2500, stone_qty: 3 },
    { level: 9, success_rate: 30, coin_cost: 3500, stone_qty: 3 },
    { level: 10, success_rate: 24, coin_cost: 5000, stone_qty: 4 },
    { level: 11, success_rate: 18, coin_cost: 7000, stone_qty: 4 },
    { level: 12, success_rate: 14, coin_cost: 10000, stone_qty: 5 },
    { level: 13, success_rate: 10, coin_cost: 15000, stone_qty: 5 },
    { level: 14, success_rate: 7, coin_cost: 22000, stone_qty: 6 },
    { level: 15, success_rate: 5, coin_cost: 30000, stone_qty: 8 },
  ];

  const LobbyState = {
    activeMailId: null,
    character: {
      id: 1,
      name: 'อัศวินนิรนาม',
      gender: 'male',
      level: 1,
      exp: 0,
      coins: 1500,
      gems: 100,
      energy: 100,
      max_energy: 100,
      combat_power: 150,
    },
    equipped: {},
    bag: [],
    stats: { hp: 1000, atk: 40, def: 25, agi: 20, luk: 15, crit: 5, combat_power: 150 },
    bagCapacity: { used: 0, max: 40 },
    bagCategory: 'all',
    bagPage: 1,
    questPage: 1,
    mailPage: 1,
    cards: null,
    creatorGender: 'male',
    wardrobeFacing: 1,
    shopItems: [],
    shopCategory: 'featured',
    quests: [],
    pets: [],
    activePet: null,
    deployed_pet: null,
    selectedPetId: null,
    questTab: 'daily',
    forgeRates: DEFAULT_ENHANCE_RATES,
    forgeTab: 'enhance',
    forgeSelectedId: null,
    forgeTransferTargetId: null,
    forgeSelectedGemId: null,
    forgeFlags: {
      use_lucky: false,
      use_protect: false,
      use_shield: false,
      use_catalyst: false,
      auto_target: 9,
    },
    autoEnhancing: false,
    forgeParticles: [],
    forgeAnimId: null,
    currentRoom: null,
    roomPollTimer: null,
    chatPollTimer: null,
    spaTimer: null,
    confirmResolver: null,
    audioSettings: {
      sfx: 80,
      bgm: 60,
      quality: 'high',
    },
  };

  window.LobbyState = LobbyState;

  /* =========================================================================
     1. API HELPER & CUSTOM RPG NOTIFY / CONFIRM
     ========================================================================= */

  async function apiFetch(url, options = {}) {
    const cfg = Object.assign(
      {
        method: 'GET',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
      },
      options
    );
    const res = await fetch(url, cfg);
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error('การตอบสนองจากเซิร์ฟเวอร์ไม่ถูกต้อง');
    }
    if (!res.ok || data.success === false) {
      throw new Error(data.error || data.message || `เกิดข้อผิดพลาด (${res.status})`);
    }
    return data;
  }

  const ICON_MAP = {
    success: 'images/icon_success.png',
    error: 'images/icon_alert.png',
    info: 'images/icon_alert.png',
    battle: 'images/icon_battle.png',
    shop: 'images/icon_shop.png',
    guild: 'images/icon_guild.png',
    spa: 'images/icon_spa.png',
    pet: 'images/icon_pet.png',
    marriage: 'images/icon_marriage.png',
    trophy: 'images/icon_trophy.png',
  };

  function iconImg(file, sizeClass = 'ui-icon-sm') {
    return `<img src="images/${file}" class="ui-icon ${sizeClass}" alt="">`;
  }

  function showRpgAlert(title, message, icon = 'images/icon_success.png') {
    const overlay = document.getElementById('rpg-notify-overlay');
    if (!overlay) return;
    const mapped = ICON_MAP[icon] || (String(icon).endsWith('.png') ? icon : 'images/icon_alert.png');
    document.getElementById('rpg-notify-title').innerHTML = `${iconImg('icon_alert.png')} ${escapeHtml(title || 'แจ้งเตือนจากระบบ')}`;
    document.getElementById('rpg-notify-message').innerHTML = String(message || '').replace(/\n/g, '<br>');
    document.getElementById('rpg-notify-icon').innerHTML = `<img src="${mapped}" class="ui-icon ui-icon-xl" alt="">`;
    document.body.appendChild(overlay);
    overlay.style.zIndex = '99999';
    overlay.classList.add('active');
  }

  function closeRpgAlert() {
    const overlay = document.getElementById('rpg-notify-overlay');
    if (overlay) overlay.classList.remove('active');
  }

  function showRpgConfirm(title, message) {
    return new Promise((resolve) => {
      const overlay = document.getElementById('rpg-confirm-overlay');
      if (!overlay) {
        resolve(false);
        return;
      }
      LobbyState.confirmResolver = resolve;
      document.getElementById('rpg-confirm-title').innerHTML = `${iconImg('icon_alert.png')} ${escapeHtml(title || 'ยืนยันการดำเนินการ')}`;
      document.getElementById('rpg-confirm-message').innerHTML = String(message || '').replace(/\n/g, '<br>');
      document.body.appendChild(overlay);
      overlay.style.zIndex = '99999';
      overlay.classList.add('active');
    });
  }

  function resolveRpgConfirm(accepted) {
    const overlay = document.getElementById('rpg-confirm-overlay');
    if (overlay) overlay.classList.remove('active');
    if (typeof LobbyState.confirmResolver === 'function') {
      const fn = LobbyState.confirmResolver;
      LobbyState.confirmResolver = null;
      fn(Boolean(accepted));
    }
  }

  /* =========================================================================
     2. SCREEN & MODAL NAVIGATION
     ========================================================================= */

  function showScreen(screenId) {
    const normalized = screenId.startsWith('#') ? screenId.slice(1) : screenId;
    if (normalized === 'screen-game') {
      document.querySelectorAll('.modal-overlay.active').forEach((m) => m.classList.remove('active'));
    }
    document.querySelectorAll('.game-screen').forEach((el) => {
      const isTarget = el.id === normalized;
      el.classList.toggle('active', isTarget);
      if (isTarget) {
        el.style.display = normalized === 'screen-game' ? 'block' : 'flex';
        if (normalized === 'screen-game') {
          el.classList.remove('hud-auto-hide');
          el.style.position = 'fixed';
          el.style.inset = '0';
          el.style.width = '100vw';
          el.style.height = '100dvh';
          el.style.zIndex = '50';
        }
      } else {
        el.style.display = 'none';
      }
    });
    if (normalized === 'screen-game') {
      const cv = document.getElementById('game-canvas');
      if (cv) {
        if (!cv.width || cv.width < 100) cv.width = 1280;
        if (!cv.height || cv.height < 100) cv.height = 720;
        cv.style.display = 'block';
        cv.style.width = '100%';
        cv.style.height = '100%';
      }
      try { window.scrollTo(0, 0); } catch (_) {}
    }
    if (normalized === 'screen-creator') {
      drawCreatorPreview();
    }
    if (normalized !== 'screen-room' && LobbyState.roomPollTimer) {
      clearInterval(LobbyState.roomPollTimer);
      LobbyState.roomPollTimer = null;
    }
    if (typeof window.AudioEngine !== 'undefined') {
      if (normalized === 'screen-lobby') window.AudioEngine.playBGM('lobby');
      else if (normalized === 'screen-room') window.AudioEngine.playBGM('room');
      else if (normalized === 'screen-game') window.AudioEngine.playBGM('battle');
    }
  }

  function showCombatPowerDelta(oldFC, newFC) {
    const diff = Math.round(Number(newFC || 0) - Number(oldFC || 0));
    if (!Number.isFinite(diff) || diff === 0) return;
    const isUp = diff > 0;
    const text = isUp ? `▲ +${diff.toLocaleString()}` : `▼ ${diff.toLocaleString()}`;

    const spawnAt = (anchorEl, offsetY = -12) => {
      if (!anchorEl) return;
      const r = anchorEl.getBoundingClientRect();
      if (!r || (!r.width && !r.height)) return;
      const pop = document.createElement('div');
      pop.className = `fc-delta-popup ${isUp ? 'is-up' : 'is-down'}`;
      pop.textContent = text;
      pop.style.left = `${Math.round(r.left + r.width / 2)}px`;
      pop.style.top = `${Math.round(r.top + offsetY)}px`;
      document.body.appendChild(pop);
      setTimeout(() => pop.remove(), 1450);
    };

    const invModal = document.getElementById('modal-inventory');
    if (invModal && invModal.classList.contains('active')) {
      const charCv = document.getElementById('inv-char-canvas') || document.getElementById('inv-stat-power');
      spawnAt(charCv, 8);
    }
    const hudPower = document.getElementById('lobby-power');
    if (hudPower) spawnAt(hudPower, -4);
  }

  function openModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('active');
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('active');
    if (modalId === 'modal-shop') stopCharAnim('shop');
    if (modalId === 'modal-ranking') stopCharAnim('hof');
    if (modalId === 'modal-arena') { arenaStopPoll(); }
    hideItemTooltip();
    if (modalId === 'modal-forge') {
      LobbyState.autoEnhancing = false;
    }
  }

  /* =========================================================================
     3. PIXEL-ART SPRITE RENDERER (CHARACTER, WEAPON & ITEM ICONS)
     ========================================================================= */

  function getRarityColor(rarity) {
    return RARITY_COLORS[String(rarity || 'common').toLowerCase()] || RARITY_COLORS.common;
  }

  function drawPixelRect(ctx, p, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x * p), Math.round(y * p), Math.round(w * p), Math.round(h * p));
  }

  function renderCharacterSprite(canvas, charData = {}, equippedMap = {}, options = {}) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (window.PixelAuth && typeof window.PixelAuth.drawPixelAvatar === 'function') {
      const levels = (window.EnhanceEffects && typeof window.EnhanceEffects.getEnhanceLevels === 'function')
        ? window.EnhanceEffects.getEnhanceLevels(equippedMap)
        : { weapon: 0, armor: 0, hat: 0 };
      const hasBigEffect = levels.weapon >= 5 || levels.armor >= 5 || levels.hat >= 5;
      const baseScale = w <= 64
        ? (hasBigEffect ? 1.25 : 1.75)
        : Math.max(1.5, Math.min(w, h) / (hasBigEffect ? 54 : 34));
      const scale = options.scaleMul ? baseScale * Number(options.scaleMul) : baseScale;
      const yRatio = typeof options.yRatio === 'number' ? options.yRatio : 0.54;

      window.PixelAuth.drawPixelAvatar(ctx, w * 0.5, h * yRatio, scale, {
        skin_color: charData.skin_color || '#f1c27d',
        hair_color: charData.hair_color || '#3b2f2f',
        hair_style: Number(charData.hair_style || 1),
        gender: String(charData.gender || 'male').toLowerCase(),
        class_type: String(charData.class_type || 'gunner').toLowerCase(),
        fashion_body: charData.fashion_body,
        fashion_head: charData.fashion_head,
        fashion_weapon: charData.fashion_weapon,
        facing: options.facing === -1 ? -1 : 1,
        equipped: equippedMap,
        timeSec: options.timeSec,
      }, options.tick || 0);
      return;
    }

    const grid = 24;
    const p = Math.min(w, h) / grid;
    const ox = (w / p - grid) / 2;
    const oy = (h / p - grid) / 2;

    const gender = String(charData.gender || 'male').toLowerCase();
    const helmetItem = equippedMap.helmet || charData.helmet_item || null;
    const wingsItem = equippedMap.wings || charData.wings_item || null;
    const petItem = equippedMap.pet_slot || charData.pet_item || null;

    // Shadow on ground
    drawPixelRect(ctx, p, ox + 7, oy + 21, 10, 2, 'rgba(0, 0, 0, 0.45)');

    // Wings (behind body)
    if (wingsItem) {
      const wingColor = getRarityColor(wingsItem.rarity);
      drawPixelRect(ctx, p, ox + 2, oy + 9, 4, 6, wingColor);
      drawPixelRect(ctx, p, ox + 1, oy + 10, 2, 4, '#fff4d4');
      drawPixelRect(ctx, p, ox + 17, oy + 9, 4, 6, wingColor);
      drawPixelRect(ctx, p, ox + 20, oy + 10, 2, 4, '#fff4d4');
    }

    // Armor colors by rarity
    let armorPrimary = '#4d5c8a';
    let armorTrim = '#c9973e';
    if (armorItem) {
      const r = String(armorItem.rarity || 'common').toLowerCase();
      if (r === 'uncommon') { armorPrimary = '#2d6e4e'; armorTrim = '#7ef0a8'; }
      else if (r === 'rare') { armorPrimary = '#2b558c'; armorTrim = '#70c4ff'; }
      else if (r === 'epic') { armorPrimary = '#562f7d'; armorTrim = '#d39bff'; }
      else if (r === 'legendary') { armorPrimary = '#8c4c1b'; armorTrim = '#ffd86b'; }
      else if (r === 'mythic') { armorPrimary = '#7a192e'; armorTrim = '#ff92a8'; }
    }

    // Legs & Boots
    drawPixelRect(ctx, p, ox + 8, oy + 17, 3, 4, '#2a2238');
    drawPixelRect(ctx, p, ox + 13, oy + 17, 3, 4, '#2a2238');
    drawPixelRect(ctx, p, ox + 8, oy + 20, 3, 1.5, armorTrim);
    drawPixelRect(ctx, p, ox + 13, oy + 20, 3, 1.5, armorTrim);

    // Torso / Armor
    drawPixelRect(ctx, p, ox + 7, oy + 11, 10, 6, armorPrimary);
    drawPixelRect(ctx, p, ox + 10, oy + 11, 4, 5, armorTrim); // Chest crest
    drawPixelRect(ctx, p, ox + 7, oy + 15.5, 10, 1.5, '#20182d'); // Belt

    // Arms
    drawPixelRect(ctx, p, ox + 5, oy + 11.5, 2, 5, armorPrimary);
    drawPixelRect(ctx, p, ox + 17, oy + 11.5, 2, 5, armorPrimary);
    drawPixelRect(ctx, p, ox + 5, oy + 15.5, 2, 1.5, '#f2c9a0');
    drawPixelRect(ctx, p, ox + 17, oy + 15.5, 2, 1.5, '#f2c9a0');

    // Head & Face
    drawPixelRect(ctx, p, ox + 8, oy + 4, 8, 7, '#f5cea8');
    drawPixelRect(ctx, p, ox + 8, oy + 9.5, 8, 1.5, '#e2b187'); // Chin shade
    // Eyes
    const eyeColor = gender === 'female' ? '#2c6be0' : '#1b1a26';
    drawPixelRect(ctx, p, ox + 9.5, oy + 7, 1.4, 1.6, eyeColor);
    drawPixelRect(ctx, p, ox + 13.5, oy + 7, 1.4, 1.6, eyeColor);
    if (gender === 'female') {
      drawPixelRect(ctx, p, ox + 8.5, oy + 8.8, 1.5, 0.8, '#f08b9d');
      drawPixelRect(ctx, p, ox + 14.2, oy + 8.8, 1.5, 0.8, '#f08b9d');
    }

    // Hair
    const hairColor = gender === 'female' ? '#a6345c' : '#322645';
    drawPixelRect(ctx, p, ox + 7.5, oy + 3, 9, 2.5, hairColor);
    if (gender === 'female') {
      drawPixelRect(ctx, p, ox + 6.5, oy + 4.5, 1.8, 7, hairColor);
      drawPixelRect(ctx, p, ox + 15.7, oy + 4.5, 1.8, 7, hairColor);
    } else {
      drawPixelRect(ctx, p, ox + 8, oy + 2, 2, 1.5, hairColor);
      drawPixelRect(ctx, p, ox + 12, oy + 1.8, 2.5, 1.7, hairColor);
    }

    // Helmet
    if (helmetItem) {
      const helmColor = getRarityColor(helmetItem.rarity);
      drawPixelRect(ctx, p, ox + 7, oy + 2.5, 10, 2.8, helmColor);
      drawPixelRect(ctx, p, ox + 11, oy + 1.2, 2, 2.2, '#ffd470');
    }

    // Weapon in right hand
    if (!options.hideWeapon) {
      const wColor = weaponItem ? getRarityColor(weaponItem.rarity) : '#b8c4d9';
      const wStyle = String(weaponItem?.weapon_style || weaponItem?.type || 'sword').toLowerCase();
      if (wStyle.includes('bow')) {
        drawPixelRect(ctx, p, ox + 19, oy + 7, 1.5, 9, '#8c5a32');
        drawPixelRect(ctx, p, ox + 20.5, oy + 8, 1, 7, wColor);
      } else if (wStyle.includes('staff') || wStyle.includes('wand')) {
        drawPixelRect(ctx, p, ox + 19, oy + 6, 1.5, 12, '#694026');
        drawPixelRect(ctx, p, ox + 18.2, oy + 4, 3, 3, wColor);
      } else {
        // Pixel Sword / Cannon-Blade
        drawPixelRect(ctx, p, ox + 19, oy + 13, 1.5, 3, '#6e4726');
        drawPixelRect(ctx, p, ox + 17.5, oy + 12.5, 4.5, 1.2, '#ffd470');
        drawPixelRect(ctx, p, ox + 18.8, oy + 5, 2, 7.5, wColor);
        drawPixelRect(ctx, p, ox + 19.3, oy + 5.5, 0.8, 6.5, '#ffffff');
      }
    }

    // Mini Pet Companion
    if (petItem) {
      const petColor = getRarityColor(petItem.rarity);
      drawPixelRect(ctx, p, ox + 1.5, oy + 17.5, 4, 3.5, petColor);
      drawPixelRect(ctx, p, ox + 2, oy + 16.5, 1, 1, petColor);
      drawPixelRect(ctx, p, ox + 4, oy + 16.5, 1, 1, petColor);
      drawPixelRect(ctx, p, ox + 2.3, oy + 18.5, 0.8, 0.8, '#111');
      drawPixelRect(ctx, p, ox + 4.1, oy + 18.5, 0.8, 0.8, '#111');
    }
  }

  const itemSpriteCache = Object.create(null);

  function renderItemPixelIcon(canvas, item) {
    if (!canvas || !item) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle rarity backdrop
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, 0, w, h);

    // Render custom Pixel Art sprite created in Admin Panel OR default True Pixel Art item sprite
    let customSrc = item.pixel_sprite || item.sprite_data;
    const itemCode = String(item.code || '').toLowerCase();
    if (itemCode.startsWith('pet_')) customSrc = `assets/sprites/pets/${itemCode}.png`;
    if (!customSrc || typeof customSrc !== 'string' || !customSrc.trim()) {
      const sl = String(item.slot_type || item.type || '').toLowerCase();
      const cat = String(item.category || item.raw_category || '').toLowerCase();
      const fallbackMap = {
        weapon: 'assets/sprites/items/wpn_brass_cannon.png',
        helmet: 'assets/sprites/items/hat_leather_cap.png',
        hat: 'assets/sprites/items/hat_leather_cap.png',
        armor: 'assets/sprites/items/cloth_novice_robe.png',
        cloth: 'assets/sprites/items/cloth_novice_robe.png',
        wings: 'assets/sprites/items/wing_feather_light.png',
        wing: 'assets/sprites/items/wing_feather_light.png',
        ring1: 'assets/sprites/items/ring_lucky_clover.png',
        ring2: 'assets/sprites/items/ring_emperor_gold.png',
        ring: 'assets/sprites/items/ring_lucky_clover.png',
        necklace: 'assets/sprites/items/neck_silver_pendant.png',
        gloves: 'assets/sprites/items/brac_steel_band.png',
        bracelet: 'assets/sprites/items/brac_steel_band.png',
        boots: 'assets/sprites/items/cloth_obsidian_mail.png',
        gem: 'assets/sprites/items/stone_atk_1.png',
        stone_socket: 'assets/sprites/items/stone_atk_1.png',
        stone_enhance: 'assets/sprites/items/stone_enhance_basic.png',
        enhance_stone: 'assets/sprites/items/stone_enhance_basic.png',
        lucky_stone: 'assets/sprites/items/cons_lucky_charm.png',
        protect_stone: 'assets/sprites/items/cons_lucky_charm.png',
        consumable: 'assets/sprites/items/cons_hp_potion.png',
        potion: 'assets/sprites/items/cons_hp_potion.png',
      };
      customSrc = fallbackMap[sl] || fallbackMap[cat] || 'assets/sprites/items/stone_enhance_basic.png';
    }
    if (customSrc && typeof customSrc === 'string') {
      const trimmed = customSrc.trim();
      if (trimmed.startsWith('data:image/') || /\.(png|webp|gif|svg)(\?.*)?$/i.test(trimmed)) {
        let entry = itemSpriteCache[trimmed];
        if (!entry) {
          const img = new Image();
          entry = { img, loaded: false, pending: [] };
          itemSpriteCache[trimmed] = entry;
          img.onload = () => {
            entry.loaded = true;
            entry.pending.forEach((cb) => { try { cb(); } catch (_) {} });
            entry.pending.length = 0;
          };
          img.src = trimmed;
        }
        const drawCustom = () => {
          const c2 = canvas.getContext('2d');
          if (!c2) return;
          c2.imageSmoothingEnabled = false;
          c2.clearRect(0, 0, canvas.width, canvas.height);
          c2.fillStyle = 'rgba(255,255,255,0.04)';
          c2.fillRect(0, 0, canvas.width, canvas.height);
          c2.drawImage(entry.img, 1, 1, canvas.width - 2, canvas.height - 2);
        };
        if (entry.loaded) {
          drawCustom();
        } else {
          entry.pending.push(drawCustom);
        }
        return;
      }
    }

    const p = Math.min(w, h) / 16;
    const slot = String(item.slot_type || item.type || '').toLowerCase();
    const color = getRarityColor(item.rarity);

    if (slot === 'weapon' || slot === 'sword' || slot === 'bow' || slot === 'staff') {
      drawPixelRect(ctx, p, 3, 11, 2.5, 2.5, '#7c4f2b');
      drawPixelRect(ctx, p, 4.5, 9.5, 4, 1.6, '#ffd470');
      drawPixelRect(ctx, p, 6, 7, 3, 3, color);
      drawPixelRect(ctx, p, 8, 5, 3, 3, color);
      drawPixelRect(ctx, p, 10, 3, 3, 3, color);
      drawPixelRect(ctx, p, 11, 2, 2.5, 2.5, '#ffffff');
    } else if (slot === 'helmet') {
      drawPixelRect(ctx, p, 4, 5, 8, 6, color);
      drawPixelRect(ctx, p, 3, 9, 10, 3, '#4c3e66');
      drawPixelRect(ctx, p, 7, 3, 2, 3, '#ffd470');
    } else if (slot === 'armor') {
      drawPixelRect(ctx, p, 3, 4, 10, 8, color);
      drawPixelRect(ctx, p, 6, 4, 4, 2, '#110e1a');
      drawPixelRect(ctx, p, 6.5, 7, 3, 4, '#ffd470');
    } else if (slot === 'gloves') {
      drawPixelRect(ctx, p, 4, 5, 8, 7, color);
      drawPixelRect(ctx, p, 3, 7, 2, 3, color);
      drawPixelRect(ctx, p, 4, 11, 8, 2, '#ffd470');
    } else if (slot === 'boots') {
      drawPixelRect(ctx, p, 5, 4, 5, 7, color);
      drawPixelRect(ctx, p, 5, 10, 8, 3, color);
      drawPixelRect(ctx, p, 5, 12, 8, 1.5, '#ffd470');
    } else if (slot.startsWith('ring')) {
      drawPixelRect(ctx, p, 5, 6, 6, 6, '#ffd470');
      drawPixelRect(ctx, p, 6.5, 7.5, 3, 3, '#110e1a');
      drawPixelRect(ctx, p, 6.5, 3.5, 3, 3, color);
    } else if (slot === 'necklace') {
      drawPixelRect(ctx, p, 4, 4, 8, 5, '#d8b45c');
      drawPixelRect(ctx, p, 5, 5, 6, 4, '#110e1a');
      drawPixelRect(ctx, p, 6.5, 9, 3, 4, color);
    } else if (slot === 'wings') {
      drawPixelRect(ctx, p, 2, 4, 5, 7, color);
      drawPixelRect(ctx, p, 9, 4, 5, 7, color);
      drawPixelRect(ctx, p, 3, 6, 3, 4, '#fff');
      drawPixelRect(ctx, p, 10, 6, 3, 4, '#fff');
    } else if (slot === 'pet' || slot === 'pet_slot') {
      drawPixelRect(ctx, p, 4, 6, 8, 7, color);
      drawPixelRect(ctx, p, 4, 4, 2, 2, color);
      drawPixelRect(ctx, p, 10, 4, 2, 2, color);
      drawPixelRect(ctx, p, 5.5, 8.5, 1.5, 1.5, '#111');
      drawPixelRect(ctx, p, 9, 8.5, 1.5, 1.5, '#111');
    } else if (slot === 'gem' || String(item.category || '').toLowerCase() === 'gem') {
      drawPixelRect(ctx, p, 5, 3, 6, 10, color);
      drawPixelRect(ctx, p, 3, 5, 10, 6, color);
      drawPixelRect(ctx, p, 6, 5, 3, 3, '#ffffff');
    } else if (slot.includes('stone') || String(item.type || '').includes('stone') || String(item.name || '').includes('หิน')) {
      drawPixelRect(ctx, p, 4, 4, 8, 8, color);
      drawPixelRect(ctx, p, 5.5, 5.5, 3, 3, '#fff0b3');
    } else if (slot === 'consumable' || slot === 'potion' || String(item.type || '').includes('potion')) {
      drawPixelRect(ctx, p, 6.5, 3, 3, 2, '#b9834e');
      drawPixelRect(ctx, p, 6, 5, 4, 2, '#d5eefc');
      drawPixelRect(ctx, p, 4, 7, 8, 6, '#e2435b');
      drawPixelRect(ctx, p, 5, 8, 2, 3, '#ffa8b4');
    } else {
      // Scroll / Title / Misc
      drawPixelRect(ctx, p, 4, 4, 8, 8, color);
      drawPixelRect(ctx, p, 5, 6, 6, 1.5, '#1a1426');
      drawPixelRect(ctx, p, 5, 9, 5, 1.5, '#1a1426');
    }
  }

  function renderWeaponSprite(canvas, weaponItem) {
    if (weaponItem && (weaponItem.pixel_sprite || weaponItem.sprite_data)) {
      renderItemPixelIcon(canvas, weaponItem);
      return;
    }
    if (window.WeaponConfig && typeof window.WeaponConfig.drawWeaponIcon === 'function') {
      const c = LobbyState.character || {};
      const wId = window.WeaponConfig.resolveWeaponId(
        c.fashion_weapon || weaponItem,
        c.class_type
      );
      window.WeaponConfig.drawWeaponIcon(canvas, wId);
      return;
    }
    renderItemPixelIcon(canvas, weaponItem || { slot_type: 'weapon', rarity: 'common' });
  }

  function createIconCanvasElement(item, size = 40) {
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    renderItemPixelIcon(cv, item);
    return cv;
  }

  /* =========================================================================
     4. CHARACTER CREATOR & HUD SYNC
     ========================================================================= */

  function selectCreatorGender(gender) {
    LobbyState.creatorGender = gender === 'female' ? 'female' : 'male';
    document.getElementById('creator-gender-male')?.classList.toggle('active', LobbyState.creatorGender === 'male');
    document.getElementById('creator-gender-female')?.classList.toggle('active', LobbyState.creatorGender === 'female');
    drawCreatorPreview();
  }

  function drawCreatorPreview() {
    const cv = document.getElementById('creator-preview-canvas');
    if (cv) {
      renderCharacterSprite(cv, { gender: LobbyState.creatorGender }, {});
    }
  }

  async function createHero() {
    const nameInput = document.getElementById('creator-name');
    const heroName = (nameInput?.value || '').trim();
    if (heroName.length < 3) {
      showRpgAlert('ชื่อสั้นเกินไป', 'กรุณากรอกชื่อฮีโร่อย่างน้อย 3 ตัวอักษร', 'images/icon_alert.png');
      return;
    }

    try {
      const data = await apiFetch('api/auth.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'create_character',
          name: heroName,
          gender: LobbyState.creatorGender,
        }),
      });
      if (data.character) {
        LobbyState.character = data.character;
      }
      showScreen('screen-lobby');
      await refreshCharacterHUD();
      showRpgAlert('สร้างฮีโร่สำเร็จ!', `ยินดีต้อนรับ <strong>${escapeHtml(heroName)}</strong> เข้าสู่อาณาจักร Aetheria!`, 'images/icon_trophy.png');
    } catch (err) {
      // Graceful fallback if auth.php uses different action name or offline demo
      LobbyState.character.name = heroName;
      LobbyState.character.gender = LobbyState.creatorGender;
      showScreen('screen-lobby');
      updateLobbyHudUI();
      showRpgAlert('แจ้งเตือน', err.message, 'images/icon_alert.png');
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function lvBadge(level, size = 'sm') {
    if (typeof window.renderLevelBadge === 'function') {
      return window.renderLevelBadge(level, size);
    }
    return `Lv.${Math.max(1, parseInt(level, 10) || 1)}`;
  }

  function updateLobbyHudUI() {
    const c = LobbyState.character || {};
    const st = LobbyState.stats || {};
    const lvl = Number(c.level || 1);
    const exp = Number(c.exp || 0);
    const expNeed = Math.max(100, lvl * 100);
    const pct = Math.min(100, Math.round((exp / expNeed) * 100));

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setTxt('lobby-char-name', c.name || 'อัศวินนิรนาม');
    setTxt('lobby-level', lvl);
    const lvSlot = document.getElementById('lobby-level-badge-slot');
    if (lvSlot) lvSlot.innerHTML = lvBadge(lvl, 'md');
    const battleVipEl = document.getElementById('hud-avatar-vip');
    if (battleVipEl) battleVipEl.innerHTML = lvBadge(lvl, 'sm');
    const battleNameEl = document.getElementById('hud-avatar-name');
    if (battleNameEl && c.name) battleNameEl.textContent = c.name;
    setTxt('lobby-power', Number(st.combat_power || c.combat_power || c.power || 100).toLocaleString());
    setTxt('lobby-exp-text', `${exp} / ${expNeed}`);
    setTxt('lobby-coins', Number(c.coins || 0).toLocaleString());
    setTxt('lobby-gems', Number(c.gems || 0).toLocaleString());
    setTxt('lobby-energy', `${c.energy ?? 100}/${c.max_energy ?? 100}`);

    const expFill = document.getElementById('lobby-exp-fill');
    if (expFill) expFill.style.width = `${pct}%`;

    const lobbyCanvas = document.getElementById('lobby-char-canvas');
    if (lobbyCanvas) {
      renderCharacterSprite(lobbyCanvas, c, LobbyState.equipped);
    }

    const hudWeaponCanvas = document.getElementById('hud-weapon-canvas');
    if (hudWeaponCanvas) {
      renderWeaponSprite(hudWeaponCanvas, LobbyState.equipped.weapon);
    }
  }

  async function refreshCharacterHUD() {
    try {
      const data = await apiFetch('api/inventory.php?action=status');
      if (data.character) {
        LobbyState.character = data.character;
        try {
          const saved = JSON.parse(localStorage.getItem('plo_wardrobe_fashion') || 'null');
          if (saved && !LobbyState.character.fashion_body) LobbyState.character.fashion_body = saved.fashion_body;
          if (saved && !LobbyState.character.fashion_head) LobbyState.character.fashion_head = saved.fashion_head;
          if (saved && !LobbyState.character.fashion_weapon) LobbyState.character.fashion_weapon = saved.fashion_weapon;
        } catch (_) {}
      }
      if (data.equipped) LobbyState.equipped = data.equipped;
      if (Array.isArray(data.bag)) LobbyState.bag = data.bag;
      if (data.stats) {
        const oldFC = Number(LobbyState.lastCombatPower || 0);
        const newFC = Number(data.stats.combat_power || 0);
        LobbyState.stats = data.stats;
        if (LobbyState.hasFcBaseline && oldFC !== newFC && newFC > 0) {
          showCombatPowerDelta(oldFC, newFC);
        }
        LobbyState.lastCombatPower = newFC;
        LobbyState.hasFcBaseline = true;
      }
      if (data.capacity) LobbyState.bagCapacity = data.capacity;
      window.currentCharacter = LobbyState.character;
      updateLobbyHudUI();
      checkQuestNotificationBadge();
    } catch (e) {
      updateLobbyHudUI();
    }
  }

  async function checkQuestNotificationBadge() {
    try {
      const qData = await apiFetch('api/quest.php?action=list');
      LobbyState.quests = qData.quests || [];
      const dot = document.getElementById('quest-notify-dot');
      if (dot) {
        dot.style.display = Number(qData.claimable_count || 0) > 0 ? 'inline-block' : 'none';
      }
    } catch (e) {
      // Ignore silent background check failure
    }
  }

  /* =========================================================================
     5. TOOLTIP SYSTEM
     ========================================================================= */

  function showItemTooltip(event, item) {
    const tip = document.getElementById('item-tooltip');
    if (!tip || !item) return;

    const rarity = String(item.rarity || 'common').toLowerCase();
    const color = getRarityColor(rarity);
    const enh = Number(item.enhance_level || 0);
    const enhText = enh > 0 ? ` +${enh}` : '';
    const stats = item.computed_stats || {};

    let statHtml = '';
    if (stats.hp) statHtml += `<div>${iconImg('icon_stat_hp.png')} พลังชีวิต: +${stats.hp}</div>`;
    if (stats.atk) statHtml += `<div>${iconImg('icon_stat_atk.png')} โจมตี: +${stats.atk}</div>`;
    if (stats.def) statHtml += `<div>${iconImg('icon_stat_def.png')} ป้องกัน: +${stats.def}</div>`;
    if (stats.agi) statHtml += `<div>${iconImg('icon_stat_agi.png')} ว่องไว: +${stats.agi}</div>`;
    if (stats.luk) statHtml += `<div>${iconImg('icon_stat_luk.png')} โชค: +${stats.luk}</div>`;
    if (stats.crit) statHtml += `<div>${iconImg('icon_target.png')} คริติคอล: +${stats.crit}%</div>`;

    let refineHtml = '';
    if (item.refine) {
      refineHtml = `<div style="margin-top:6px; padding-top:6px; border-top:1px dashed #463c63; color:#7ff0a7;">
        <div>${iconImg('icon_success.png')} ขัดเกลา: Crit +${item.refine.crit}% | เจาะเกราะ +${item.refine.penetration}%</div>
        <div>หลบหลีก +${item.refine.dodge}% | แม่นยำ +${item.refine.accuracy}% | ดูดเลือด +${item.refine.lifesteal}%</div>
      </div>`;
    }

    let socketHtml = '';
    if (Array.isArray(item.sockets) && item.sockets.length > 0) {
      const gemsText = item.sockets
        .map((s) => (s.gem_item_id ? `${iconImg('icon_gem.png')} ${escapeHtml(s.gem_name || 'อัญมณี')}` : '[ช่องว่าง]'))
        .join(' • ');
      socketHtml = `<div style="margin-top:6px; padding-top:6px; border-top:1px dashed #463c63; color:#7cd4ff;">${gemsText}</div>`;
    }

    tip.innerHTML = `
      <div style="font-weight:700; font-size:14px; color:${color};">${escapeHtml(item.name)}${enhText}</div>
      <div style="font-size:11px; color:#9e93b8; margin-bottom:6px;">
        ระดับ: ${RARITY_LABELS_TH[rarity] || rarity} ${item.is_locked ? `• ${iconImg('icon_lock.png')} ล็อกอยู่` : ''}
      </div>
      ${statHtml ? `<div style="color:#ffd470;">${statHtml}</div>` : ''}
      ${refineHtml}
      ${socketHtml}
      <div style="margin-top:6px; color:#cfc7df;">${escapeHtml(item.description || 'ไอเทมผจญภัยแห่งอาณาจักร Aetheria')}</div>
      ${item.expires_at ? `<div style="margin-top:4px; color:#ff7b89;">${iconImg('icon_calendar.png')} หมดอายุ: ${escapeHtml(item.expires_at)}</div>` : ''}
    `;

    tip.style.display = 'block';
    positionTooltip(event);
  }

  function showInventoryToast(message, type = 'equip') {
    let el = document.getElementById('inv-toast-banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'inv-toast-banner';
      document.body.appendChild(el);
    }
    const icon = type === 'unequip' ? 'images/icon_bag.png' : (type === 'error' ? 'images/icon_alert.png' : 'images/icon_battle.png');
    el.className = `inv-toast-banner show is-${type}`;
    el.innerHTML = `<img src="${icon}" alt="" class="inv-toast-ico"><span>${escapeHtml(message)}</span>`;
    if (el._hideTimer) clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 1500);
  }

  function positionTooltip(event) {
    const tip = document.getElementById('item-tooltip');
    if (!tip || tip.style.display === 'none') return;
    const invOpen = document.getElementById('modal-inventory')?.classList.contains('active');
    if (invOpen && window.innerWidth <= 1080) {
      tip.style.left = '14px';
      tip.style.top = '54px';
      tip.style.maxWidth = '210px';
      return;
    }
    const pad = 14;
    let x = event.clientX + pad;
    let y = event.clientY + pad;
    if (x + 270 > window.innerWidth) x = event.clientX - 270;
    if (y + tip.offsetHeight > window.innerHeight) y = window.innerHeight - tip.offsetHeight - 10;
    tip.style.left = `${Math.max(8, x)}px`;
    tip.style.top = `${Math.max(8, y)}px`;
  }

  function hideItemTooltip() {
    const tip = document.getElementById('item-tooltip');
    if (tip) tip.style.display = 'none';
  }

  /* =========================================================================
     6. INVENTORY MODAL
     ========================================================================= */

  /* =========================================================================
     5B. 3-LAYER FASHION & WEAPON WARDROBE MODAL
     ========================================================================= */

  function openWardrobeModal() {
    if (!window.WeaponConfig) return;
    LobbyState.wardrobeFacing = 1;
    renderWardrobeModal();
    openModal('modal-wardrobe');
  }

  function renderWardrobeModal() {
    if (!window.WeaponConfig) return;
    const wc = window.WeaponConfig;
    const c = LobbyState.character || {};
    const loadout = wc.resolveLoadout({
      class_type: c.class_type,
      fashion_body: c.fashion_body,
      fashion_head: c.fashion_head,
      fashion_weapon: c.fashion_weapon,
      equipped: LobbyState.equipped,
    });

    const bodyGrid = document.getElementById('wardrobe-body-grid');
    const headGrid = document.getElementById('wardrobe-head-grid');
    const weaponGrid = document.getElementById('wardrobe-weapon-grid');

    if (bodyGrid) {
      bodyGrid.innerHTML = wc.BODIES.map((b) => `
        <button type="button" class="wardrobe-choice-card ${loadout.body === b.id ? 'active' : ''}" onclick="selectWardrobePiece('body', '${b.id}')">
          <img src="${b.src}" class="wardrobe-thumb" alt="">
          <strong style="font-size:11px; color:var(--text-gold);">${escapeHtml(b.name)}</strong>
          <span style="font-size:9px; color:var(--text-muted);">${escapeHtml(b.desc)}</span>
        </button>
      `).join('');
    }
    const bLabel = document.getElementById('wardrobe-body-label');
    if (bLabel) bLabel.textContent = loadout.bodyDef.name;

    if (headGrid) {
      headGrid.innerHTML = wc.HEADS.map((h) => `
        <button type="button" class="wardrobe-choice-card ${loadout.head === h.id ? 'active' : ''}" onclick="selectWardrobePiece('head', '${h.id}')">
          <img src="${h.src}" class="wardrobe-thumb" alt="">
          <strong style="font-size:11px; color:var(--text-gold);">${escapeHtml(h.name)}</strong>
          <span style="font-size:9px; color:var(--text-muted);">${escapeHtml(h.desc)}</span>
        </button>
      `).join('');
    }
    const hLabel = document.getElementById('wardrobe-head-label');
    if (hLabel) hLabel.textContent = loadout.headDef.name;

    if (weaponGrid) {
      weaponGrid.innerHTML = wc.WEAPONS.map((w) => `
        <button type="button" class="wardrobe-choice-card ${loadout.weapon === w.id ? 'active' : ''}" onclick="selectWardrobePiece('weapon', '${w.id}')">
          <div style="display:flex; align-items:center; gap:4px;">
            <img src="${w.handSrc}" class="wardrobe-thumb" style="width:48px; height:48px;" alt="">
            <img src="${w.bulletSrc}" class="wardrobe-thumb" style="width:24px; height:24px;" alt="">
          </div>
          <strong style="font-size:11px; color:${w.badgeColor};">${escapeHtml(w.name)}</strong>
          <span style="font-size:9px; color:var(--text-muted);">${escapeHtml(w.shortName)}</span>
        </button>
      `).join('');
    }
    const wLabel = document.getElementById('wardrobe-weapon-label');
    if (wLabel) wLabel.textContent = loadout.weaponDef.name;

    const sumEl = document.getElementById('wardrobe-weapon-summary');
    if (sumEl) {
      sumEl.innerHTML = `<strong style="color:${loadout.weaponDef.badgeColor};">${escapeHtml(loadout.weaponDef.name)}</strong><br>${escapeHtml(loadout.weaponDef.desc)}`;
    }

    const previewCv = document.getElementById('wardrobe-preview-canvas');
    if (previewCv) {
      renderCharacterSprite(previewCv, c, LobbyState.equipped, { facing: LobbyState.wardrobeFacing });
    }
  }

  function selectWardrobePiece(layer, id) {
    if (!LobbyState.character) LobbyState.character = {};
    if (layer === 'body') LobbyState.character.fashion_body = id;
    else if (layer === 'head') LobbyState.character.fashion_head = id;
    else if (layer === 'weapon') LobbyState.character.fashion_weapon = id;

    try {
      localStorage.setItem('plo_wardrobe_fashion', JSON.stringify({
        fashion_body: LobbyState.character.fashion_body,
        fashion_head: LobbyState.character.fashion_head,
        fashion_weapon: LobbyState.character.fashion_weapon,
      }));
    } catch (_) {}

    renderWardrobeModal();
    updateLobbyHudUI();
  }

  function flipWardrobePreview() {
    LobbyState.wardrobeFacing = LobbyState.wardrobeFacing === -1 ? 1 : -1;
    renderWardrobeModal();
  }

  async function saveWardrobeFashion() {
    const c = LobbyState.character || {};
    const loadout = window.WeaponConfig ? window.WeaponConfig.resolveLoadout(c) : { body: c.fashion_body, head: c.fashion_head, weapon: c.fashion_weapon };
    try {
      const data = await apiFetch('api/character.php?action=customize', {
        method: 'POST',
        body: JSON.stringify({
          fashion_body: loadout.body,
          fashion_head: loadout.head,
          fashion_weapon: loadout.weapon,
        }),
      });
      if (data.character) LobbyState.character = data.character;
    } catch (_) {}
    updateLobbyHudUI();
    closeModal('modal-wardrobe');
    showRpgAlert('บันทึกแฟชั่นสำเร็จ', 'เปลี่ยนชุดและอาวุธเรียบร้อย พร้อมลงสนามรบ!', 'images/icon_success.png');
  }

  async function openInventoryModal() {
    openModal('modal-inventory');
    await refreshCharacterHUD();
    renderInventoryModal();
  }

  function filterInventoryCategory(cat, btn) {
    hideItemTooltip();
    LobbyState.bagCategory = cat;
    LobbyState.bagPage = 1;
    document.querySelectorAll('[data-bag-cat]').forEach((b) => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderInventoryModal();
  }

  function renderInventoryModal() {
    const eq = LobbyState.equipped || {};
    const st = LobbyState.stats || {};
    const ch = LobbyState.character || {};
    const bannerEl = document.getElementById('inv-player-banner');
    const guildName = ch.guild_name ? String(ch.guild_name).trim() : '';
    if (bannerEl) {
      bannerEl.innerHTML = `
        ${lvBadge(ch.level || 1, 'sm')}
        <span class="inv-header-sep">|</span>
        <span class="${guildName ? 'inv-guild-badge' : 'inv-guild-none'}">${escapeHtml(guildName || 'ไร้สังกัด')}</span>
        <span class="inv-header-sep">|</span>
        <strong id="inv-char-name" class="inv-player-name">${escapeHtml(ch.name || 'Hero')}</strong>
      `;
    }
    const invGoldValEl = document.getElementById('inv-gold-val');
    const invGemValEl = document.getElementById('inv-diamond-val');
    if (invGoldValEl) invGoldValEl.textContent = Number(ch.gold ?? ch.coins ?? 0).toLocaleString();
    if (invGemValEl) invGemValEl.textContent = Number(ch.gems ?? ch.diamond ?? 0).toLocaleString();

    // Render 11 equipment slots
    Object.keys(SLOT_LABELS_TH).forEach((slotKey) => {
      const slotEl = document.querySelector(`[data-equip-slot="${slotKey}"]`);
      if (!slotEl) return;
      slotEl.innerHTML = '';
      slotEl.className = 'inv-slot';

      const item = eq[slotKey];
      if (!item) {
        slotEl.innerHTML = `<span class="slot-placeholder">${SLOT_LABELS_TH[slotKey]}</span>`;
        slotEl.onmouseenter = null;
        slotEl.onmousemove = null;
        slotEl.onmouseleave = null;
        return;
      }

      slotEl.classList.add(`rarity-${String(item.rarity || 'common').toLowerCase()}`);
      slotEl.appendChild(createIconCanvasElement(item, slotKey === 'title' ? 24 : 38));
      if (Number(item.enhance_level || 0) > 0) {
        const eb = document.createElement('span');
        eb.className = 'enh-badge';
        eb.textContent = `+${item.enhance_level}`;
        slotEl.appendChild(eb);
      }
      slotEl.onmouseenter = (e) => showItemTooltip(e, item);
      slotEl.onmousemove = positionTooltip;
      slotEl.onmouseleave = hideItemTooltip;
    });

    // Character preview inside inventory (respect hide-fashion toggles)
    const invCv = document.getElementById('inv-char-canvas');
    if (invCv) {
      const hide = LobbyState.hideFashion || {};
      const eqPreview = Object.assign({}, eq);
      if (hide.hat) delete eqPreview.helmet;
      if (hide.cloth) delete eqPreview.armor;
      if (hide.wings) delete eqPreview.wings;
      renderCharacterSprite(invCv, LobbyState.character, eqPreview);
    }
    ['hat', 'cloth', 'wings'].forEach((k) => {
      const el = document.getElementById(`hide-fashion-${k}`);
      if (el) el.checked = Boolean((LobbyState.hideFashion || {})[k]);
    });

    const enhSummary = document.getElementById('inv-enhance-summary');
    if (enhSummary && window.EnhanceEffects && typeof window.EnhanceEffects.getEnhanceLevels === 'function') {
      const lvls = window.EnhanceEffects.getEnhanceLevels(eq);
      enhSummary.innerHTML = `
        <span class="inv-enh-pill ${lvls.weapon >= 5 ? 'active' : ''}">อาวุธ +${lvls.weapon}</span>
        <span class="inv-enh-pill ${lvls.armor >= 5 ? 'active' : ''}">ชุด +${lvls.armor}</span>
        <span class="inv-enh-pill ${lvls.hat >= 5 ? 'active' : ''}">หมวก +${lvls.hat}</span>
      `;
    }

    // Stats panel
    document.getElementById('inv-stat-power').textContent = Number(st.combat_power || 0).toLocaleString();
    document.getElementById('inv-stat-hp').textContent = Number(st.hp || 0).toLocaleString();
    document.getElementById('inv-stat-atk').textContent = Number(st.atk || 0).toLocaleString();
    document.getElementById('inv-stat-def').textContent = Number(st.def || 0).toLocaleString();
    document.getElementById('inv-stat-agi').textContent = Number(st.agi || 0).toLocaleString();
    document.getElementById('inv-stat-luk').textContent = Number(st.luk || 0).toLocaleString();
    document.getElementById('inv-stat-crit').textContent = `${Number(st.crit || 0).toFixed(1)}%`;

    document.getElementById('inv-bag-capacity').textContent = `${LobbyState.bagCapacity.used}/${LobbyState.bagCapacity.max}`;
    const goldEl = document.getElementById('inv-money-gold');
    if (goldEl) goldEl.textContent = Number(LobbyState.character.coins || 0).toLocaleString();
    const gemEl = document.getElementById('inv-money-gems');
    if (gemEl) gemEl.textContent = Number(LobbyState.character.gems || 0).toLocaleString();
    const sellBtn = document.getElementById('inv-sell-btn');
    if (sellBtn) {
      sellBtn.textContent = LobbyState.bagSellMode ? 'โหมดขาย: เปิด (แตะไอเทมเพื่อขาย)' : 'ขาย/แยกส่วน';
      sellBtn.classList.toggle('rpg-btn-gold', Boolean(LobbyState.bagSellMode));
      sellBtn.classList.toggle('rpg-btn-primary', !LobbyState.bagSellMode);
    }

    // Render Bag Grid
    const grid = document.getElementById('inv-bag-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (window.BattleProps && typeof window.BattleProps.render === 'function') window.BattleProps.render();

    const cat = LobbyState.bagCategory;
    const albumPanel = document.getElementById('card-album-panel');
    const isAlbum = cat === 'card_album';
    if (albumPanel) albumPanel.style.display = isAlbum ? '' : 'none';
    grid.style.display = isAlbum ? 'none' : '';
    if (isAlbum) renderCardAlbum();

    const isCardCode = (item) => String(item.code || '').startsWith('card_') && !['card_exp_2x', 'card_vip_7d'].includes(String(item.code || ''));
    const filteredBag = (LobbyState.bag || []).filter((item) => {
      if (cat === 'all') return true;
      const t = String(item.type || '').toLowerCase();
      const s = String(item.slot_type || '').toLowerCase();
      if (cat === 'card_album') return false;
      if (cat === 'equipment') return Boolean(SLOT_LABELS_TH[s]);
      if (cat === 'card') return isCardCode(item);
      if (cat === 'material') return !isCardCode(item) && (t.includes('stone') || t === 'gem' || t === 'material' || t === 'socket_drill');
      if (cat === 'consumable') return t === 'consumable' || t === 'potion' || t === 'food' || t === 'energy' || t === 'chest';
      return true;
    });

    const INV_ITEMS_PER_PAGE = 28; // Strict 7x4 grid, zero vertical scrollbar
    const totalPages = Math.max(1, Math.ceil(filteredBag.length / INV_ITEMS_PER_PAGE));
    if (!LobbyState.bagPage || LobbyState.bagPage < 1) LobbyState.bagPage = 1;
    if (LobbyState.bagPage > totalPages) LobbyState.bagPage = totalPages;

    const pagerEl = document.getElementById('inv-bag-pagination');
    if (pagerEl) {
      pagerEl.innerHTML = (!isAlbum && typeof window.renderPaginationBar === 'function')
        ? window.renderPaginationBar(LobbyState.bagPage, totalPages, 'setInventoryPage')
        : '';
    }

    if (filteredBag.length === 0) {
      grid.innerHTML = `<div style="grid-column:1/-1; grid-row:1/-1; display:flex; align-items:center; justify-content:center; color:var(--text-muted); font-size:13px;">ไม่มีไอเทมในหมวดหมู่นี้</div>`;
      return;
    }

    const startIdx = (LobbyState.bagPage - 1) * INV_ITEMS_PER_PAGE;
    const pageItems = filteredBag.slice(startIdx, startIdx + INV_ITEMS_PER_PAGE);

    pageItems.forEach((item) => {
      const cell = document.createElement('div');
      cell.className = `inv-slot rarity-${String(item.rarity || 'common').toLowerCase()}`;
      cell.appendChild(createIconCanvasElement(item, 40));

      if (Number(item.enhance_level || 0) > 0) {
        const eb = document.createElement('span');
        eb.className = 'enh-badge';
        eb.textContent = `+${item.enhance_level}`;
        cell.appendChild(eb);
      }
      if (Number(item.quantity || 1) > 1) {
        const qb = document.createElement('span');
        qb.className = 'qty-badge';
        qb.textContent = `x${item.quantity}`;
        cell.appendChild(qb);
      }
      if (Number(item.is_locked || 0) === 1) {
        const lb = document.createElement('span');
        lb.className = 'lock-badge';
        lb.innerHTML = iconImg('icon_lock.png');
        cell.appendChild(lb);
      }

      cell.onmouseenter = (e) => showItemTooltip(e, item);
      cell.onmousemove = positionTooltip;
      cell.onmouseleave = hideItemTooltip;
      cell.onclick = () => {
        if (LobbyState.bagSellMode) sellBagItem(item);
        else handleBagItemClick(item);
      };
      cell.oncontextmenu = (e) => {
        e.preventDefault();
        handleBagItemContext(item);
      };

      grid.appendChild(cell);
    });

    // Pad remaining slots to always preserve crisp 7x4 (28-slot) geometry
    for (let i = pageItems.length; i < INV_ITEMS_PER_PAGE; i++) {
      const emptyCell = document.createElement('div');
      emptyCell.className = 'inv-slot inv-slot-empty';
      grid.appendChild(emptyCell);
    }
  }

  function setInventoryPage(page) {
    LobbyState.bagPage = Math.max(1, parseInt(page, 10) || 1);
    renderInventoryModal();
  }

  async function loadCardAlbum(force) {
    if (LobbyState.cards && !force) return LobbyState.cards;
    try {
      const data = await apiFetch('api/card.php?action=list');
      LobbyState.cards = data && data.cards ? data.cards : null;
    } catch (e) {
      LobbyState.cards = null;
    }
    return LobbyState.cards;
  }

  async function renderCardAlbum() {
    const panel = document.getElementById('card-album-panel');
    if (!panel) return;
    const album = await loadCardAlbum(false);
    if (!album || !Array.isArray(album.all)) {
      panel.innerHTML = '<div style="text-align:center;padding:24px;color:var(--text-muted);">กำลังโหลดสมุดการ์ด...</div>';
      return;
    }
    const b = album.bonus || {};
    const tiers = (album.tiers || [3, 5, 10]).map((n) =>
      `<span style="padding:2px 8px;border-radius:8px;background:${album.count >= n ? '#166534' : '#2a2140'};color:#fff;font-size:11px;">${n} ใบ${album.count >= n ? ' ✓' : ''}</span>`).join(' ');
    const cells = album.all.map((card) => `
      <div class="card-album-cell ${card.unlocked ? '' : 'locked'}" title="${card.name}">
        <img src="${card.sprite || ''}" alt="">
        <div style="margin-top:3px;line-height:1.15;">${card.name}</div>
      </div>`).join('');
    panel.innerHTML = `
      <div style="margin-bottom:8px;font-size:12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <strong style="color:#fbbf24;">สะสมแล้ว ${album.count}/${album.total}</strong>
        ${tiers}
        <span style="color:#a5b4fc;">โบนัส: ATK +${b.atk || 0} / DEF +${b.def || 0} / HP +${b.hp || 0}</span>
      </div>
      <div class="card-album-grid">${cells}</div>
      <div style="margin-top:8px;font-size:11px;color:var(--text-muted);">* เปิดแท็บ “การ์ด” แล้วแตะการ์ดเพื่อปลดล็อกเข้าสมุด</div>`;
  }

  async function unlockCard(item) {
    try {
      const data = await apiFetch('api/card.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'unlock', inventory_id: item.id }),
      });
      LobbyState.cards = data.cards || null;
      if (Array.isArray(data.bag)) LobbyState.bag = data.bag;
      await refreshCharacterHUD();
      renderInventoryModal();
      showRpgAlert('สมุดการ์ด', data.message || 'ปลดล็อกการ์ดแล้ว', 'images/icon_bag.png');
    } catch (err) {
      showRpgAlert('ปลดล็อกการ์ดไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function handleEquipSlotClick(slotKey) {
    const item = LobbyState.equipped[slotKey];
    if (!item) return;
    hideItemTooltip();
    const oldFc = Number((LobbyState.stats || {}).combat_power || 0);
    try {
      await apiFetch('api/inventory.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'unequip', inventory_id: item.id, equip_slot: slotKey }),
      });
      await refreshCharacterHUD();
      const newFc = Number((LobbyState.stats || {}).combat_power || 0);
      renderInventoryModal();
      showCombatPowerDelta(oldFc, newFc);
      showInventoryToast(`ถอด ${item.name} ออกแล้ว`, 'unequip');
    } catch (err) {
      showInventoryToast(err.message || 'ไม่สามารถถอดอุปกรณ์ได้', 'error');
    }
  }

  function showPetHatchCelebration(data) {
    const existing = document.getElementById('hibit-hatch-celebration');
    if (existing) existing.remove();
    const pet = data.pet || {};
    const petName = data.pet_name || pet.pet_name || pet.name || 'สัตว์เลี้ยงคู่ใจ';
    const petIcon = data.pet_icon || pet.pixel_sprite || (pet.pet_code ? `assets/sprites/pets/${pet.pet_code}_t1.png` : 'images/icon_pet.png');
    const rarity = String(data.rarity || pet.rarity || 'rare').toLowerCase();
    const stars = Math.max(1, Math.min(5, Number(data.stars || pet.stars || 1)));
    const bonus = data.stats || pet.bonus || {};
    const rarityColors = {
      legendary: '#fbbf24',
      epic: '#c084fc',
      rare: '#38bdf8',
      uncommon: '#4ade80',
      common: '#cbd5e1',
    };
    const rColor = rarityColors[rarity] || '#fde047';
    const starsHtml = Array.from({ length: stars })
      .map(() => `<img src="assets/icons/icon_star.png" alt="*" style="width:18px;height:18px;image-rendering:pixelated;">`)
      .join('');

    const overlay = document.createElement('div');
    overlay.id = 'hibit-hatch-celebration';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(7,4,16,0.82);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;';
    overlay.innerHTML = `
      <div style="width:min(92vw,400px);background:linear-gradient(180deg,#251640 0%,#140b24 100%);border:2px solid #eab308;border-radius:12px;box-shadow:0 0 36px rgba(234,179,8,0.38),inset 0 1px 0 rgba(254,240,138,0.35);padding:18px 20px;text-align:center;color:#f8fafc;position:relative;">
        <div style="font-size:12px;font-weight:800;letter-spacing:1px;color:#fde047;text-transform:uppercase;margin-bottom:4px;">ฟักไข่สำเร็จ • PET HATCHED</div>
        <div style="width:112px;height:112px;margin:10px auto;border-radius:12px;background:radial-gradient(circle,rgba(250,204,21,0.28) 0%,rgba(20,11,36,0.9) 75%);border:2px solid ${rColor};display:flex;align-items:center;justify-content:center;box-shadow:0 0 22px ${rColor}55;">
          <img src="${escapeHtml(petIcon)}" onerror="this.src='images/icon_pet.png'" alt="${escapeHtml(petName)}" style="width:88px;height:88px;object-fit:contain;image-rendering:pixelated;">
        </div>
        <div style="font-size:18px;font-weight:900;color:${rColor};text-shadow:0 2px 4px #000;">${escapeHtml(petName)}</div>
        <div style="display:flex;align-items:center;justify-content:center;gap:4px;margin:6px 0 8px;">${starsHtml}<span style="margin-left:6px;font-size:11px;font-weight:800;color:${rColor};text-transform:uppercase;">${escapeHtml(rarity)}</span></div>
        <div style="font-size:12.5px;color:#e2e8f0;margin-bottom:10px;">ฟักไข่สำเร็จ! คุณได้รับสัตว์เลี้ยงคู่ใจตัวใหม่: <strong style="color:#fde047;">${escapeHtml(petName)}</strong></div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;background:rgba(10,6,20,0.75);border:1px solid rgba(212,175,55,0.3);border-radius:6px;padding:6px;font-size:10.5px;margin-bottom:14px;">
          <div><div style="color:#94a3b8;">HP</div><strong style="color:#4ade80;">+${Number(bonus.hp || 0)}</strong></div>
          <div><div style="color:#94a3b8;">ATK</div><strong style="color:#f87171;">+${Number(bonus.atk || 0)}</strong></div>
          <div><div style="color:#94a3b8;">DEF</div><strong style="color:#60a5fa;">+${Number(bonus.def || 0)}</strong></div>
          <div><div style="color:#94a3b8;">AGI</div><strong style="color:#38bdf8;">+${Number(bonus.agi || 0)}</strong></div>
          <div><div style="color:#94a3b8;">LUK</div><strong style="color:#facc15;">+${Number(bonus.luk || 0)}</strong></div>
        </div>
        <div style="display:flex;gap:8px;justify-content:center;">
          <button type="button" id="hatch-go-pet-btn" class="rpg-btn rpg-btn-azure" style="padding:7px 14px;font-size:12px;">ไปบ้านสัตว์เลี้ยง</button>
          <button type="button" id="hatch-ok-btn" class="rpg-btn rpg-btn-gold" style="padding:7px 22px;font-size:12.5px;">ตกลง</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    const closeCelebration = () => overlay.remove();
    overlay.querySelector('#hatch-ok-btn')?.addEventListener('click', closeCelebration);
    overlay.querySelector('#hatch-go-pet-btn')?.addEventListener('click', () => {
      closeCelebration();
      if (typeof closeModal === 'function') closeModal('modal-inventory');
      if (typeof openPetModal === 'function') openPetModal();
    });
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeCelebration(); });
  }

  async function handleBagItemClick(item) {
    const slotType = String(item.slot_type || '').toLowerCase();
    const itemType = String(item.type || '').toLowerCase();
    const itemCode = String(item.code || '').toLowerCase();
    if (itemCode.startsWith('card_') && !['card_exp_2x', 'card_vip_7d'].includes(itemCode)) {
      unlockCard(item);
      return;
    }
    if (itemCode.startsWith('egg_') || itemType === 'pet_egg' || (slotType === 'pet_slot' && itemCode.includes('egg'))) {
      hideItemTooltip();
      try {
        const data = await apiFetch('api/pet.php?action=open_egg', {
          method: 'POST',
          body: JSON.stringify({ inventory_id: item.id, user_item_id: item.id, item_id: item.item_id }),
        });
        await refreshCharacterHUD();
        if (window.LobbyPets && typeof window.LobbyPets.reload === 'function') await window.LobbyPets.reload();
        if (typeof loadPets === 'function') await loadPets();
        renderInventoryModal();
        showPetHatchCelebration(data);
      } catch (err) {
        if (typeof window.showGameAlert === 'function') {
          window.showGameAlert('ฟักไข่ไม่สำเร็จ', err.message || 'ไม่สามารถฟักไข่ได้', 'error');
        } else {
          showRpgAlert('ฟักไข่ไม่สำเร็จ', err.message, 'images/icon_alert.png');
        }
      }
      return;
    }
    if (itemCode.includes('rename') && !itemCode.includes('guild')) {
      hideItemTooltip();
      const newName = await window.showGamePrompt(
        'เปลี่ยนชื่อตัวละคร',
        'กรอกชื่อตัวละครใหม่ที่ต้องการ (2–20 ตัวอักษร):',
        (LobbyState.character && LobbyState.character.name) || ''
      );
      if (!newName || !newName.trim()) return;
      try {
        const data = await apiFetch('api/inventory.php', {
          method: 'POST',
          body: JSON.stringify({ action: 'use', inventory_id: item.id, quantity: 1, new_name: newName.trim() }),
        });
        await refreshCharacterHUD();
        renderInventoryModal();
        showInventoryToast(data.message || 'เปลี่ยนชื่อตัวละครสำเร็จ', 'use');
      } catch (err) {
        showInventoryToast(err.message || 'เปลี่ยนชื่อไม่สำเร็จ', 'error');
      }
      return;
    }
    if (itemCode.startsWith('prop_')) {
      showRpgAlert('ไอเทมต่อสู้', `${item.name} ใช้ได้ในแถบ Props ระหว่างการต่อสู้`, 'images/icon_battle.png');
      return;
    }
    try {
      if (SLOT_LABELS_TH[slotType] || slotType === 'ring') {
        hideItemTooltip();
        const oldFc = Number((LobbyState.stats || {}).combat_power || 0);
        await apiFetch('api/inventory.php', {
          method: 'POST',
          body: JSON.stringify({ action: 'equip', inventory_id: item.id }),
        });
        await refreshCharacterHUD();
        const newFc = Number((LobbyState.stats || {}).combat_power || 0);
        renderInventoryModal();
        showCombatPowerDelta(oldFc, newFc);
        showInventoryToast(`สวมใส่ ${item.name} สำเร็จ`, 'equip');
      } else if (['consumable', 'potion', 'food', 'energy', 'chest', 'box', 'random_box', 'exp_book'].includes(itemType) || itemCode.startsWith('pet_food_')) {
        hideItemTooltip();
        const data = await apiFetch('api/inventory.php', {
          method: 'POST',
          body: JSON.stringify({ action: 'use', inventory_id: item.id, quantity: 1 }),
        });
        await refreshCharacterHUD();
        if (data.used_type === 'pet_food' && window.LobbyPets && typeof window.LobbyPets.reload === 'function') {
          await window.LobbyPets.reload();
        }
        renderInventoryModal();
        showInventoryToast(data.message || `ใช้ ${item.name} สำเร็จ`, 'use');
      } else {
        hideItemTooltip();
        showInventoryToast(item.description || `${item.name} — วัตถุดิบสำหรับโรงตีเหล็ก`, 'use');
      }
    } catch (err) {
      hideItemTooltip();
      showInventoryToast(err.message || 'ดำเนินการไม่สำเร็จ', 'error');
    }
  }

  async function handleBagItemContext(item) {
    const isLocked = Number(item.is_locked || 0) === 1;
    const ok = await showRpgConfirm(
      isLocked ? 'ปลดล็อกไอเทม' : 'ล็อกไอเทม',
      `ต้องการ${isLocked ? 'ปลดล็อก' : 'ล็อก'} <strong>${escapeHtml(item.name)}</strong> หรือไม่?`
    );
    if (!ok) return;
    try {
      const data = await apiFetch('api/inventory.php', {
        method: 'POST',
        body: JSON.stringify({ action: isLocked ? 'unlock' : 'lock', inventory_id: item.id }),
      });
      await refreshCharacterHUD();
      renderInventoryModal();
      showRpgAlert('สถานะไอเทม', data.message, isLocked ? 'images/icon_unlock.png' : 'images/icon_lock.png');
    } catch (err) {
      showRpgAlert('ผิดพลาด', err.message, 'images/icon_alert.png');
    }
  }

  function toggleHideFashion(kind, checked) {
    LobbyState.hideFashion = Object.assign({}, LobbyState.hideFashion || {}, { [kind]: Boolean(checked) });
    renderInventoryModal();
  }

  function toggleBagSellMode() {
    LobbyState.bagSellMode = !LobbyState.bagSellMode;
    renderInventoryModal();
  }

  async function sellBagItem(item) {
    const price = Number(item.sell_gold || 0);
    const ok = await showRpgConfirm(
      'ขายไอเทม',
      `ต้องการขาย <strong>${escapeHtml(item.name)}</strong> ×${Number(item.quantity || 1)} หรือไม่?<br><span style="color:#ffd966;">ได้รับ ${price > 0 ? price * Number(item.quantity || 1) : 'ราคาฐาน'}</span>`
    );
    if (!ok) return;
    try {
      const data = await apiFetch('api/inventory.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'sell', inventory_id: item.id }),
      });
      await refreshCharacterHUD();
      renderInventoryModal();
      showRpgAlert('ขายสำเร็จ', data.message || 'ขายไอเทมเรียบร้อย', 'images/icon_coin.png');
    } catch (err) {
      showRpgAlert('ขายไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function sortInventoryBag() {
    try {
      await apiFetch('api/inventory.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'sort' }),
      });
      await refreshCharacterHUD();
      renderInventoryModal();
    } catch (err) {
      showRpgAlert('จัดเรียงไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function expandBagSlots() {
    const ok = await showRpgConfirm('ขยายช่องกระเป๋า', `ใช้ <strong>50 ${iconImg('icon_gem.png')} เพชร</strong> เพื่อขยายความจุกระเป๋าเพิ่ม +6 ช่องหรือไม่?`);
    if (!ok) return;
    try {
      const data = await apiFetch('api/inventory.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'expand' }),
      });
      await refreshCharacterHUD();
      renderInventoryModal();
      showRpgAlert('ขยายกระเป๋าสำเร็จ', data.message, 'images/icon_bag.png');
    } catch (err) {
      showRpgAlert('ไม่สามารถขยายกระเป๋า', err.message, 'images/icon_alert.png');
    }
  }

  async function cleanupExpiredInventory() {
    try {
      const data = await apiFetch('api/inventory.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'cleanup' }),
      });
      await refreshCharacterHUD();
      renderInventoryModal();
      showRpgAlert('ล้างไอเทมหมดอายุ', data.message, 'images/icon_refresh.png');
    } catch (err) {
      showRpgAlert('ผิดพลาด', err.message, 'images/icon_alert.png');
    }
  }

  /* =========================================================================
     7. SHOP MODAL
     ========================================================================= */

  async function openShop() {
    openModal('modal-shop');
    updateShopBalances();
    await loadShopItems();
    renderShopPreview();
  }

  function updateShopBalances() {
    const c = LobbyState.character || {};
    document.getElementById('shop-balance-coins').textContent = Number(c.coins || 0).toLocaleString();
    document.getElementById('shop-balance-gems').textContent = Number(c.gems || 0).toLocaleString();
  }

  async function loadShopItems() {
    const grid = document.getElementById('shop-items-grid');
    if (grid) grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:30px;">กำลังโหลดสินค้า...</div>';
    try {
      let data;
      try {
        data = await apiFetch('api/shop.php?action=list');
      } catch (e) {
        data = await apiFetch('api/lobby.php?action=shop_list');
      }
      LobbyState.shopItems = data.items || [];
    } catch (e) {
      LobbyState.shopItems = [
        { id: 1, name: 'หินตีบวกขั้นต้น', category: 'stone', type: 'enhance_stone', rarity: 'uncommon', price_coins: 150, description: 'ใช้สำหรับตีบวกอาวุธและชุดเกราะ' },
        { id: 2, name: 'หินนำโชค (+15%)', category: 'stone', type: 'lucky_stone', rarity: 'rare', price_gems: 15, description: 'เพิ่มโอกาสตีบวกสำเร็จ +15%' },
        { id: 3, name: 'หินกันลดระดับ', category: 'stone', type: 'protect_stone', rarity: 'epic', price_gems: 25, description: 'ป้องกันระดับตีบวกลดลงเมื่อพลาด' },
        { id: 4, name: 'หินกันแตกศักดิ์สิทธิ์', category: 'stone', type: 'shield_stone', rarity: 'legendary', price_gems: 40, description: 'ป้องกันอุปกรณ์สูญหายเมื่อตีบวก +10 ขึ้นไป' },
        { id: 5, name: 'น้ำยาฟื้นพลังชีวิต', category: 'consumable', type: 'potion', rarity: 'common', price_coins: 80, description: 'ฟื้นฟู HP +300 ทันที' },
        { id: 6, name: 'ดาบแสงจันทร์', category: 'weapon', slot_type: 'weapon', rarity: 'rare', price_coins: 1200, description: 'อาวุธยอดนิยมของอัศวิน ATK +45' },
      ];
    }
    renderShopItems();
    renderShopHotList();
    renderShopPreview();
  }

  function shopPreviewEquippedMap() {
    const eq = Object.assign({}, LobbyState.equipped || {});
    const tryOn = LobbyState.shopTryOn;
    if (tryOn) {
      const sl = String(tryOn.slot_type || tryOn.type || '').toLowerCase();
      const ic = String(tryOn.category || '').toLowerCase();
      let slot = '';
      if (sl === 'weapon' || ic === 'weapon') slot = 'weapon';
      else if (sl === 'helmet' || sl === 'hat' || ic === 'helmet') slot = 'helmet';
      else if (sl === 'armor' || sl === 'cloth' || ic === 'armor') slot = 'armor';
      else if (sl === 'wings' || sl === 'wing' || ic === 'wing') slot = 'wings';
      else if (sl === 'necklace') slot = 'necklace';
      else if (sl === 'gloves' || sl === 'bracelet') slot = 'gloves';
      else if (sl === 'boots') slot = 'boots';
      else if (sl === 'ring' || sl === 'ring1') slot = 'ring1';
      if (slot) eq[slot] = tryOn;
    }
    const hide = LobbyState.hideFashion || {};
    if (hide.hat) delete eq.helmet;
    if (hide.cloth) delete eq.armor;
    if (hide.wings) delete eq.wings;
    return eq;
  }

  function shopPreviewEquippedMapWithAura() {
    const eq = shopPreviewEquippedMap();
    const lvl = Number(LobbyState.shopAuraPreview || 0);
    if (lvl > 0) {
      const boost = (slot) => {
        const base = eq[slot] ? Object.assign({}, eq[slot]) : { name: 'พรีวิว', rarity: 'legendary', slot_type: slot };
        base.enhance_level = Math.max(Number(base.enhance_level || 0), lvl);
        return base;
      };
      eq.weapon = boost('weapon');
      eq.armor = boost('armor');
      eq.helmet = boost('helmet');
    }
    return eq;
  }

  function toggleShopAuraPreview() {
    LobbyState.shopAuraPreview = Number(LobbyState.shopAuraPreview || 0) > 0 ? 0 : 15;
    renderShopPreview();
  }

  function shopPreviewCharData() {
    const base = Object.assign({}, LobbyState.character || {});
    const hide = LobbyState.hideFashion || {};
    if (hide.hat) base.fashion_head = 'head_hero';
    if (hide.wings) base.fashion_wing = null;
    const t = LobbyState.shopTryOn;
    if (t) {
      const sl = String(t.slot_type || t.type || '').toLowerCase();
      const ic = String(t.category || '').toLowerCase();
      if (sl === 'weapon' || ic === 'weapon') base.fashion_weapon = t.code || t.fashion_id || base.fashion_weapon;
      else if (sl === 'armor' || sl === 'cloth' || ic === 'armor') base.fashion_body = t.code || t.fashion_id || base.fashion_body;
      else if (sl === 'helmet' || sl === 'hat' || ic === 'helmet') base.fashion_head = t.code || t.fashion_id || base.fashion_head;
    }
    return base;
  }

  function renderShopPreview() {
    const cv = document.getElementById('shop-dressing-canvas') || document.getElementById('shop-preview-canvas');
    if (cv) {
      const drawOpts = { facing: 1, yRatio: 0.76, scaleMul: 1.05 };
      startCharAnim('shop', cv.id, () => shopPreviewCharData(), () => shopPreviewEquippedMapWithAura(), drawOpts);
      renderCharacterSprite(cv, shopPreviewCharData(), shopPreviewEquippedMapWithAura(), drawOpts);
    }
    const label = document.getElementById('shop-tryon-label');
    if (label) {
      const t = LobbyState.shopTryOn;
      label.innerHTML = t
        ? `กำลังลอง: <strong style="color:${getRarityColor(t.rarity)};">${escapeHtml(t.name)}</strong>`
        : 'เลือก “ลองใส่” จากสินค้าเพื่อดูตัวอย่าง';
    }
    const buyTriedBtn = document.getElementById('shop-buy-tried-btn');
    if (buyTriedBtn) {
      const t = LobbyState.shopTryOn;
      if (t) {
        const useGems = Number(t.price_gems || 0) > 0 && Number(t.price_coins || 0) <= 0;
        const pVal = useGems ? Number(t.price_gems) : Number(t.price_coins || t.price || 100);
        const ic = useGems ? 'assets/ui/icons/ic_diamond.png' : 'assets/ui/icons/ic_gold.png';
        buyTriedBtn.innerHTML = `<img src="${ic}" class="ui-icon ui-icon-sm" alt=""> ซื้อที่ลอง (${pVal.toLocaleString()})`;
      } else {
        buyTriedBtn.innerHTML = `<img src="assets/ui/icons/ic_shop.png" class="ui-icon ui-icon-sm" alt=""> ซื้อชุดที่ลอง (Buy Tried Items)`;
      }
    }
  }

  function shopTryOn(item) {
    LobbyState.shopTryOn = item;
    renderShopPreview();
  }

  function shopTryOnByIndex(idx) {
    const item = (LobbyState.shopItems || [])[Number(idx)];
    if (item) shopTryOn(item);
  }

  function resetShopTryOn() {
    LobbyState.shopTryOn = null;
    LobbyState.shopAuraPreview = 0;
    LobbyState.hideFashion = { hat: false, cloth: false, wings: false };
    const hHat = document.getElementById('shop-hide-hat');
    const hWing = document.getElementById('shop-hide-wings');
    if (hHat) hHat.checked = false;
    if (hWing) hWing.checked = false;
    renderShopPreview();
  }

  function shopRandomTryOn() {
    const wearables = (LobbyState.shopItems || []).filter((it) => {
      const sl = String(it.slot_type || it.type || '').toLowerCase();
      const ic = String(it.category || '').toLowerCase();
      return ['weapon', 'armor', 'cloth', 'helmet', 'hat', 'wings', 'wing'].includes(sl) || ['weapon', 'armor', 'helmet', 'fashion'].includes(ic);
    });
    const pool = wearables.length ? wearables : (LobbyState.shopItems || []);
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    shopTryOn(pick);
  }

  function shopToggleHide(part, checked) {
    if (!LobbyState.hideFashion) LobbyState.hideFashion = {};
    LobbyState.hideFashion[part] = !!checked;
    renderShopPreview();
  }

  function shopBuyTriedItem() {
    if (!LobbyState.shopTryOn) {
      if (typeof showToast === 'function') showToast('กรุณากด “ลองใส่” สินค้าที่ต้องการก่อน');
      return;
    }
    buyShopItem(LobbyState.shopTryOn, 1);
  }

  function shopChangePage(delta) {
    LobbyState.shopPage = Math.max(1, Number(LobbyState.shopPage || 1) + Number(delta || 0));
    renderShopItems();
  }

  function shopGoToPage(pageNum) {
    LobbyState.shopPage = Math.max(1, Number(pageNum || 1));
    renderShopItems();
  }

  function renderShopHotList() {
    const box = document.getElementById('shop-hot-list');
    if (!box) return;
    const items = (LobbyState.shopItems || []).slice(0, 6);
    box.innerHTML = items.length
      ? items.map((it, idx) => {
        const useGems = Number(it.price_gems || 0) > 0 && Number(it.price_coins || 0) <= 0;
        const price = useGems ? Number(it.price_gems) : Number(it.price_coins || 0);
        const icon = useGems ? '<img src="assets/ui/icons/ic_diamond.png" class="ui-icon ui-icon-sm" alt="">' : '<img src="assets/ui/icons/ic_gold.png" class="ui-icon ui-icon-sm" alt="">';
        return `<div class="ddt-hot-item" onclick="shopTryOnByIndex(${idx})">
          <span style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(it.name)}</span>
          <span style="color:#ffd966; white-space:nowrap;">${icon} ${price.toLocaleString()}</span>
        </div>`;
      }).join('')
      : '<div style="font-size:11px; color:var(--text-muted);">ยังไม่มีข้อมูลสินค้า</div>';
  }

  function filterShopCategory(cat, btn) {
    LobbyState.shopCategory = cat;
    LobbyState.shopPage = 1;
    document.querySelectorAll('.shop-cat-btn, .ddt-shop-tabs .rpg-tab').forEach((b) => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderShopItems();
  }

  function renderShopItems() {
    const grid = document.getElementById('shop-items-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const cat = LobbyState.shopCategory || 'featured';
    const filtered = (LobbyState.shopItems || []).filter((item) => {
      if (cat === 'featured') return true;
      const ic = String(item.category || '').toLowerCase();
      const it = String(item.type || '').toLowerCase();
      const sl = String(item.slot_type || '').toLowerCase();
      if (cat === 'weapon') return sl === 'weapon' || ic === 'weapon';
      if (cat === 'armor') return ['armor', 'cloth', 'gloves', 'boots'].includes(sl) || ic === 'armor' || ic === 'cloth';
      if (cat === 'hat') return sl === 'helmet' || sl === 'hat' || ic === 'helmet' || ic === 'hat';
      if (cat === 'fashion') return ['wings', 'wing', 'title', 'ring1', 'ring', 'necklace', 'bracelet', 'bubble', 'wedding'].includes(sl) || ic === 'fashion' || ['ring', 'necklace', 'bracelet', 'wing'].includes(ic);
      if (cat === 'stone') return ic === 'stone' || ic === 'gem' || ic === 'stone_enhance' || ic === 'stone_socket' || ic === 'consumable' || ic === 'material' || it.includes('stone') || it === 'gem' || it === 'potion' || it === 'consumable';
      if (cat === 'consumable') return ic === 'consumable' || ic === 'stone' || ic === 'stone_enhance' || ic === 'stone_socket' || ic === 'material' || it === 'potion' || it === 'consumable' || it.includes('stone');
      if (cat === 'prop') return String(item.code || '').startsWith('prop_');
      if (cat === 'card') return String(item.code || '').startsWith('card_') || String(item.code || '').startsWith('item_') || String(item.code || '').startsWith('chest_') || String(item.code || '') === 'set_wedding_formal';
      if (cat === 'wing') return sl === 'wings' || sl === 'wing' || ic === 'wing';
      if (cat === 'pet') { const cc = String(item.code || '').toLowerCase(); return ic === 'pet' || cc.startsWith('pet_') || cc.startsWith('egg_'); }
      return true;
    });

    const ITEMS_PER_PAGE = 6;
    const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
    let curPage = Number(LobbyState.shopPage || 1);
    if (curPage > totalPages) curPage = totalPages;
    if (curPage < 1) curPage = 1;
    LobbyState.shopPage = curPage;

    const lbl = document.getElementById('shop-page-label');
    if (lbl) lbl.textContent = `${curPage} / ${totalPages}`;

    const dots = document.getElementById('shop-page-dots');
    if (dots) {
      const maxDots = Math.min(totalPages, 5);
      const startDot = Math.max(1, Math.min(curPage - Math.floor(maxDots / 2), totalPages - maxDots + 1));
      let dHtml = '';
      for (let p = startDot; p < startDot + maxDots; p++) {
        dHtml += `<button type="button" class="shop-dot ${p === curPage ? 'active' : ''}" onclick="shopGoToPage(${p})" aria-label="Page ${p}"></button>`;
      }
      dots.innerHTML = dHtml;
    }

    if (filtered.length === 0) {
      grid.innerHTML = '<div style="grid-column:1/-1; grid-row:1/-1; display:flex; align-items:center; justify-content:center; color:var(--text-muted); font-size:13px;">ยังไม่มีสินค้าในหมวดนี้</div>';
      return;
    }

    const startIdx = (curPage - 1) * ITEMS_PER_PAGE;
    const pageItems = filtered.slice(startIdx, startIdx + ITEMS_PER_PAGE);

    pageItems.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'shop-product-card';
      const color = getRarityColor(item.rarity);
      const useGems = Number(item.price_gems || 0) > 0 && Number(item.price_coins || 0) <= 0;
      const priceVal = useGems ? Number(item.price_gems) : Number(item.price_coins || item.price || 100);
      const currencyIcon = useGems
        ? '<img src="assets/ui/icons/ic_diamond.png" class="shop-curr-ic" alt="">'
        : '<img src="assets/ui/icons/ic_gold.png" class="shop-curr-ic" alt="">';

      const statsParts = [];
      if (Number(item.atk || 0) > 0) statsParts.push(`ATK +${item.atk}`);
      if (Number(item.def || 0) > 0) statsParts.push(`DEF +${item.def}`);
      if (Number(item.agi || 0) > 0) statsParts.push(`AGI +${item.agi}`);
      if (Number(item.luk || 0) > 0) statsParts.push(`LUK +${item.luk}`);
      if (Number(item.hp || 0) > 0) statsParts.push(`HP +${item.hp}`);
      const descText = [statsParts.join(', '), String(item.description || '')].filter(Boolean).join(' • ');

      // Tier 1: Centered gold title
      const titleEl = document.createElement('div');
      titleEl.className = 'shop-card-title';
      titleEl.style.color = color;
      titleEl.title = item.name || '';
      titleEl.textContent = item.name || '';

      // Tier 2: Icon left + description right
      const midEl = document.createElement('div');
      midEl.className = 'shop-card-mid';
      const iconBox = document.createElement('div');
      iconBox.className = `shop-card-icon-box rarity-${String(item.rarity || 'common').toLowerCase()}`;
      if (cat === 'featured' && curPage === 1 && idx === 0) {
        const hot = document.createElement('img');
        hot.src = 'assets/ui/shop/badge_hot_ribbon.png?v=shop_sym_v6';
        hot.className = 'shop-hot-badge';
        hot.alt = 'HOT';
        iconBox.appendChild(hot);
      }
      iconBox.appendChild(createIconCanvasElement(item, 42));

      const descEl = document.createElement('div');
      descEl.className = 'shop-card-desc';
      descEl.textContent = descText;
      midEl.appendChild(iconBox);
      midEl.appendChild(descEl);

      // Tier 3: Price left + Try On / Buy right
      const footEl = document.createElement('div');
      footEl.className = 'shop-card-footer';
      const priceEl = document.createElement('div');
      priceEl.className = 'shop-card-price';
      priceEl.style.color = useGems ? '#7cd4ff' : '#ffd966';
      priceEl.innerHTML = `${currencyIcon}<span>${priceVal.toLocaleString()}</span>`;

      const actionsEl = document.createElement('div');
      actionsEl.className = 'shop-card-actions';
      const tryOnBtn = document.createElement('button');
      tryOnBtn.type = 'button';
      tryOnBtn.className = 'shop-btn-tryon';
      tryOnBtn.textContent = 'ลองใส่';
      tryOnBtn.onclick = () => shopTryOn(item);

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'shop-btn-buy';
      buyBtn.textContent = 'ซื้อเลย';
      buyBtn.onclick = () => buyShopItem(item, 1);

      actionsEl.appendChild(tryOnBtn);
      actionsEl.appendChild(buyBtn);
      footEl.appendChild(priceEl);
      footEl.appendChild(actionsEl);

      card.appendChild(titleEl);
      card.appendChild(midEl);
      card.appendChild(footEl);
      grid.appendChild(card);
    });
  }

  async function buyShopItem(item, quantity = 1) {
    const qty = Math.max(1, Math.min(Number(item.max_buy_per_tx || 99), Math.floor(Number(quantity) || 1)));
    try {
      let data;
      try {
        data = await apiFetch('api/shop.php', {
          method: 'POST',
          body: JSON.stringify({ action: 'buy', item_id: item.id, quantity: qty }),
        });
      } catch (e) {
        if (e.status === 400) throw e;
        data = await apiFetch('api/lobby.php', {
          method: 'POST',
          body: JSON.stringify({ action: 'buy_item', item_id: item.id, quantity: qty }),
        });
      }
      await refreshCharacterHUD();
      updateShopBalances();
      showRpgAlert('ซื้อสินค้าสำเร็จ!', data.message || `ได้รับ ${item.name} เข้ากระเป๋าเรียบร้อย`, 'images/icon_shop.png');
    } catch (err) {
      showRpgAlert('ไม่สามารถซื้อสินค้า', err.message, 'images/icon_alert.png');
    }
  }

  /* =========================================================================
     8. FORGE MODAL (5 TABS + LIVE RATES + AUTO-ENHANCE + PARTICLES)
     ========================================================================= */

  async function openForgeModal() {
    await openForgeModalWithTab('enhance');
  }

  async function openForgeModalWithTab(tab) {
    openModal('modal-forge');
    await refreshCharacterHUD();
    try {
      const rateRes = await apiFetch('api/forge.php?action=status');
      if (Array.isArray(rateRes.rates) && rateRes.rates.length > 0) {
        LobbyState.forgeRates = rateRes.rates;
      }
    } catch (e) {
      LobbyState.forgeRates = DEFAULT_ENHANCE_RATES;
    }
    startForgeParticleLoop();
    switchForgeTab(tab || 'enhance');
  }

  function switchForgeTab(tab, btn) {
    LobbyState.forgeTab = tab;
    LobbyState.autoEnhancing = false;
    document.querySelectorAll('[data-forge-tab]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-forge-tab') === tab);
    });
    if (btn) btn.classList.add('active');
    renderForgeWorkspace();
  }

  function getAllOwnedItems() {
    const equippedList = Object.values(LobbyState.equipped || {}).filter(Boolean);
    return [...equippedList, ...(LobbyState.bag || [])];
  }

  function getAllGearItems() {
    return getAllOwnedItems().filter((item) => {
      const slot = String(item.slot_type || '').toLowerCase();
      return Boolean(SLOT_LABELS_TH[slot]) || slot === 'ring';
    });
  }

  function getAllGemItems() {
    return (LobbyState.bag || []).filter((item) => {
      const t = String(item.type || '').toLowerCase();
      const c = String(item.category || '').toLowerCase();
      return t === 'gem' || c === 'gem' || String(item.name || '').includes('เจม');
    });
  }

  function findStoneCount(keywords) {
    return (LobbyState.bag || []).reduce((sum, item) => {
      const name = String(item.name || '').toLowerCase();
      const type = String(item.type || '').toLowerCase();
      const eff = String(item.effect_type || '').toLowerCase();
      const matched = keywords.some((kw) => name.includes(kw) || type === kw || eff === kw);
      return matched ? sum + Number(item.quantity || 1) : sum;
    }, 0);
  }

  function getRateForLevel(targetLevel) {
    return (
      LobbyState.forgeRates.find((r) => Number(r.level) === Number(targetLevel)) ||
      DEFAULT_ENHANCE_RATES.find((r) => r.level === targetLevel) || {
        level: targetLevel,
        success_rate: 5,
        coin_cost: 30000,
        stone_qty: 8,
      }
    );
  }

  function renderForgeWorkspace() {
    const tab = LobbyState.forgeTab;
    const picker = document.getElementById('forge-item-picker');
    const details = document.getElementById('forge-tab-details');
    const actions = document.getElementById('forge-action-panel');
    const label = document.getElementById('forge-selected-label');
    const previewCv = document.getElementById('forge-preview-canvas');

    if (!picker || !details || !actions) return;

    const allOwned = getAllOwnedItems();
    const gearItems = getAllGearItems();
    const gemItems = getAllGemItems();

    let selected = allOwned.find((x) => Number(x.id) === Number(LobbyState.forgeSelectedId)) || null;
    if (tab === 'combine') {
      if (!selected || !gemItems.some((g) => Number(g.id) === Number(selected.id))) {
        selected = gemItems[0] || null;
        LobbyState.forgeSelectedId = selected ? selected.id : null;
      }
    } else if (!selected || !gearItems.some((g) => Number(g.id) === Number(selected.id))) {
      selected = gearItems[0] || null;
      LobbyState.forgeSelectedId = selected ? selected.id : null;
    }

    // Draw Forge Preview Canvas
    if (previewCv) {
      const ctx = previewCv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, previewCv.width, previewCv.height);

      // Anvil Glow
      const grad = ctx.createRadialGradient(120, 95, 10, 120, 95, 95);
      grad.addColorStop(0, selected ? 'rgba(255, 174, 43, 0.28)' : 'rgba(100, 80, 140, 0.14)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, previewCv.width, previewCv.height);

      if (selected) {
        const tmp = document.createElement('canvas');
        tmp.width = 96;
        tmp.height = 96;
        renderItemPixelIcon(tmp, selected);
        ctx.drawImage(tmp, 72, 42);
      }
    }

    if (label) {
      label.textContent = selected
        ? `${selected.name}${Number(selected.enhance_level || 0) > 0 ? ` +${selected.enhance_level}` : ''}`
        : 'ยังไม่ได้เลือกไอเทม';
    }

    // Render Picker Grid
    picker.innerHTML = '';
    const pickList = tab === 'combine' ? gemItems : gearItems;
    if (pickList.length === 0) {
      picker.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:24px; color:var(--text-muted);">ไม่มีไอเทมที่ใช้งานได้ในแท็บนี้</div>`;
    } else {
      pickList.forEach((item) => {
        const cell = document.createElement('div');
        const isSel = selected && Number(selected.id) === Number(item.id);
        cell.className = `inv-slot rarity-${String(item.rarity || 'common').toLowerCase()}`;
        if (isSel) cell.style.boxShadow = '0 0 14px #ffd470';
        cell.appendChild(createIconCanvasElement(item, 40));

        if (Number(item.enhance_level || 0) > 0) {
          const eb = document.createElement('span');
          eb.className = 'enh-badge';
          eb.textContent = `+${item.enhance_level}`;
          cell.appendChild(eb);
        }
        if (Number(item.quantity || 1) > 1) {
          const qb = document.createElement('span');
          qb.className = 'qty-badge';
          qb.textContent = `x${item.quantity}`;
          cell.appendChild(qb);
        }
        cell.onclick = () => {
          LobbyState.forgeSelectedId = item.id;
          renderForgeWorkspace();
        };
        cell.onmouseenter = (e) => showItemTooltip(e, item);
        cell.onmousemove = positionTooltip;
        cell.onmouseleave = hideItemTooltip;
        picker.appendChild(cell);
      });
    }

    renderForgeStoneStrip();

    // Render Tab Specific Details & Actions
    if (tab === 'enhance') {
      const curLvl = Number(selected?.enhance_level || 0);
      const nextLvl = Math.min(15, curLvl + 1);
      const rateInfo = getRateForLevel(nextLvl);
      const liveRate = curLvl >= 15 ? 0 : Math.min(100, Number(rateInfo.success_rate) + (LobbyState.forgeFlags.use_lucky ? 15 : 0));

      const stoneCount = findStoneCount(['enhance_stone', 'หินตีบวก', 'หินเสริมพลัง']);
      const luckyCount = findStoneCount(['lucky_stone', 'หินนำโชค']);
      const protectCount = findStoneCount(['protect_stone', 'หินกันลด']);
      const shieldCount = findStoneCount(['shield_stone', 'หินกันแตก']);

      details.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>${iconImg('icon_fire.png')} ตีบวกอุปกรณ์ (+0 ถึง +15)</strong>
          <span style="color:#ffd966;">${iconImg('icon_coin.png')} เหรียญของคุณ: ${Number(LobbyState.character.coins || 0).toLocaleString()}</span>
        </div>
        <div style="display:grid; grid-template-columns:repeat(2,1fr); gap:8px; font-size:13px;">
          <div>ระดับปัจจุบัน: <strong style="color:#ffd470;">+${curLvl}</strong> → <strong style="color:#7ff0a7;">+${nextLvl}</strong></div>
          <div>โอกาสสำเร็จ: <strong style="color:${liveRate >= 50 ? '#7ff0a7' : '#ff8c66'};">${liveRate.toFixed(1)}%</strong></div>
          <div>หินตีบวกที่ใช้: <strong>${rateInfo.stone_qty}</strong> (มี ${stoneCount})</div>
          <div>ค่าธรรมเนียม: <strong style="color:#ffd966;">${Number(rateInfo.coin_cost).toLocaleString()} ${iconImg('icon_coin.png')}</strong></div>
        </div>
        <div style="margin-top:4px;">
          <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--text-muted);"><span>โอกาสุสำเร็จ (Real-time)</span><strong style="color:#ffd470;">${liveRate.toFixed(1)}%</strong></div>
          <div style="height:12px; background:#0d0a16; border:1px solid #3f3424; border-radius:99px; overflow:hidden; margin-top:3px;">
            <div style="height:100%; width:${Math.max(2, liveRate)}%; background:linear-gradient(90deg,#ef4444,#facc15,#4ade80); transition:width .2s;"></div>
          </div>
        </div>
        <div style="display:flex; gap:12px; flex-wrap:wrap; margin-top:4px; font-size:12px;">
          <label><input type="checkbox" ${LobbyState.forgeFlags.use_lucky ? 'checked' : ''} onchange="toggleForgeFlag('use_lucky', this.checked)"> ${iconImg('icon_stat_luk.png')} หินนำโชค +15% (${luckyCount})</label>
          <label><input type="checkbox" ${LobbyState.forgeFlags.use_protect ? 'checked' : ''} onchange="toggleForgeFlag('use_protect', this.checked)"> ${iconImg('icon_stat_def.png')} หินกันลด (${protectCount})</label>
          <label><input type="checkbox" ${LobbyState.forgeFlags.use_shield ? 'checked' : ''} onchange="toggleForgeFlag('use_shield', this.checked)"> ${iconImg('icon_stat_def.png')} หินกันแตก (${shieldCount})</label>
        </div>
      `;

      actions.innerHTML = `
        <button type="button" class="rpg-btn rpg-btn-primary ddt-forge-btn" ${!selected || curLvl >= 15 ? 'disabled' : ''} onclick="executeForgeEnhance()">
          ${iconImg('icon_forge.png')} ตีบวก (Fortify) +${nextLvl}
        </button>
        <div style="display:flex; gap:6px; align-items:center;">
          <select id="auto-enhance-target" class="rpg-select" style="padding:6px; font-size:12px;" onchange="LobbyState.forgeFlags.auto_target = Number(this.value)">
            <option value="5" ${LobbyState.forgeFlags.auto_target === 5 ? 'selected' : ''}>Auto ถึง +5</option>
            <option value="7" ${LobbyState.forgeFlags.auto_target === 7 ? 'selected' : ''}>Auto ถึง +7</option>
            <option value="9" ${LobbyState.forgeFlags.auto_target === 9 ? 'selected' : ''}>Auto ถึง +9</option>
            <option value="12" ${LobbyState.forgeFlags.auto_target === 12 ? 'selected' : ''}>Auto ถึง +12</option>
            <option value="15" ${LobbyState.forgeFlags.auto_target === 15 ? 'selected' : ''}>Auto ถึง +15</option>
          </select>
          <button type="button" class="rpg-btn ${LobbyState.autoEnhancing ? 'rpg-btn-ghost' : 'rpg-btn-gold'}" style="white-space:nowrap;" ${!selected ? 'disabled' : ''} onclick="toggleAutoEnhance()">
            ${LobbyState.autoEnhancing ? 'หยุด Auto' : `${iconImg('icon_stamina.png')} ตีบวกอัตโนมัติ`}
          </button>
        </div>
      `;
    } else if (tab === 'refine') {
      const rf = selected?.refine || null;
      const refineStones = findStoneCount(['refine_stone', 'หินขัดเกลา']);
      details.innerHTML = `
        <strong>${iconImg('icon_success.png')} ขัดเกลาค่าสถานะพิเศษ (สุ่มออฟชั่น)</strong>
        <div style="font-size:12px; color:var(--text-muted);">หินขัดเกลาที่มี: <strong>${refineStones}</strong> | ค่าใช้จ่าย: <strong style="color:#ffd966;">300 ${iconImg('icon_coin.png')}</strong></div>
        <div style="display:grid; grid-template-columns:repeat(2,1fr); gap:6px; font-size:13px; margin-top:4px;">
          <div>${iconImg('icon_stat_atk.png')} คริติคอล (Crit): <strong>+${rf ? rf.crit : 0}%</strong></div>
          <div>${iconImg('icon_battle.png')} เจาะเกราะ (Pen): <strong>+${rf ? rf.penetration : 0}%</strong></div>
          <div>${iconImg('icon_stat_agi.png')} หลบหลีก (Dodge): <strong>+${rf ? rf.dodge : 0}%</strong></div>
          <div>${iconImg('icon_target.png')} แม่นยำ (Acc): <strong>+${rf ? rf.accuracy : 0}%</strong></div>
          <div>${iconImg('icon_stat_hp.png')} ดูดเลือด (Lifesteal): <strong>+${rf ? rf.lifesteal : 0}%</strong></div>
        </div>
      `;
      actions.innerHTML = `
        <button type="button" class="rpg-btn rpg-btn-emerald" style="width:100%; padding:10px;" ${!selected ? 'disabled' : ''} onclick="executeForgeRefine()">
          ${iconImg('icon_success.png')} ขัดเกลาอุปกรณ์ (300 ${iconImg('icon_coin.png')})
        </button>
      `;
    } else if (tab === 'socket') {
      const sockets = selected?.sockets || [];
      const socketMap = {};
      sockets.forEach((s) => { socketMap[Number(s.slot_index)] = s; });

      let gemOptions = gemItems.map((g) => `<option value="${g.id}">${escapeHtml(g.name)} (x${g.quantity})</option>`).join('');
      if (!gemOptions) gemOptions = '<option value="">-- ไม่มีหินสะกดในกระเป๋า --</option>';

      let slotCards = '';
      for (let idx = 1; idx <= 3; idx++) {
        const sk = socketMap[idx];
        if (!sk) {
          slotCards += `
            <div class="stat-tile" style="flex-direction:column; gap:6px; align-items:stretch;">
              <div style="font-size:12px; color:var(--text-muted);">${iconImg('icon_lock.png')} ช่องที่ ${idx} (ยังไม่เจาะ)</div>
              <button type="button" class="rpg-btn rpg-btn-azure" style="padding:4px 8px; font-size:11px;" ${!selected ? 'disabled' : ''} onclick="unlockForgeSocket(${idx})">
                ${iconImg('icon_unlock.png')} เจาะรู
              </button>
            </div>
          `;
        } else if (sk.gem_item_id) {
          slotCards += `
            <div class="stat-tile" style="flex-direction:column; gap:6px; align-items:stretch; border-color:#4da6ff;">
              <div style="font-size:12px; color:#7cd4ff;">${iconImg('icon_gem.png')} ช่อง ${idx}: ${escapeHtml(sk.gem_name || 'อัญมณี')}</div>
              <button type="button" class="rpg-btn rpg-btn-ghost" style="padding:4px 8px; font-size:11px;" onclick="unsocketForgeGem(${idx})">
                ถอดหินออก
              </button>
            </div>
          `;
        } else {
          slotCards += `
            <div class="stat-tile" style="flex-direction:column; gap:6px; align-items:stretch; border-color:#47d176;">
              <div style="font-size:12px; color:#7ff0a7;">ช่องที่ ${idx} (ว่าง)</div>
              <button type="button" class="rpg-btn rpg-btn-emerald" style="padding:4px 8px; font-size:11px;" ${gemItems.length === 0 || !selected ? 'disabled' : ''} onclick="socketForgeGem(${idx})">
                ${iconImg('icon_gem.png')} ฝังหินที่เลือก
              </button>
            </div>
          `;
        }
      }

      details.innerHTML = `
        <strong>${iconImg('icon_gem.png')} ระบบเจาะรู &amp; ฝังหินสะกด (3 ช่อง)</strong>
        <div style="display:grid; grid-template-columns:repeat(2,1fr); gap:8px; margin-top:6px;">${slotCards}</div>
      `;
      actions.innerHTML = `
        <label style="font-size:12px; font-weight:700;">เลือกหินสะกดที่จะฝัง:</label>
        <select id="forge-socket-gem-select" class="rpg-select" style="font-size:12px;">${gemOptions}</select>
      `;
    } else if (tab === 'combine') {
      const qty = Number(selected?.quantity || 0);
      const catalysts = findStoneCount(['catalyst', 'ตัวเร่งผสม', 'ผงเวท']);
      details.innerHTML = `
        <strong>${iconImg('icon_alchemy.png')} ผสมหินสะกด (3 ก้อน → ระดับถัดไป +1)</strong>
        <div style="font-size:13px; margin-top:6px;">
          หินที่เลือก: <strong style="color:#7cd4ff;">${selected ? escapeHtml(selected.name) : 'ยังไม่ได้เลือก'}</strong> (มี ${qty}/3 ก้อน)
        </div>
        <label style="font-size:12px; margin-top:6px; display:block;">
          <input type="checkbox" ${LobbyState.forgeFlags.use_catalyst ? 'checked' : ''} onchange="toggleForgeFlag('use_catalyst', this.checked)">
          ${iconImg('icon_success.png')} ใช้ตัวเร่งผสมหิน +20% (มี ${catalysts})
        </label>
      `;
      actions.innerHTML = `
        <button type="button" class="rpg-btn rpg-btn-gold" style="width:100%; padding:10px;" ${!selected || qty < 3 ? 'disabled' : ''} onclick="executeCombineGems()">
          ${iconImg('icon_alchemy.png')} ผสมหิน 3 ก้อนทันที
        </button>
      `;
    } else if (tab === 'transfer') {
      const srcLvl = Number(selected?.enhance_level || 0);
      const targetCandidates = gearItems.filter((g) => Number(g.id) !== Number(selected?.id));
      const targetOpts = targetCandidates
        .map((g) => `<option value="${g.id}" ${Number(LobbyState.forgeTransferTargetId) === Number(g.id) ? 'selected' : ''}>${escapeHtml(g.name)} (+${g.enhance_level || 0})</option>`)
        .join('');

      details.innerHTML = `
        <strong>${iconImg('icon_refresh.png')} โอนย้ายระดับตีบวก</strong>
        <div style="font-size:12px; color:var(--text-muted); margin-top:4px;">
          โอนย้ายระดับตีบวกจากอุปกรณ์ต้นทาง (+${srcLvl}) ไปยังอุปกรณ์ปลายทาง (ค่าธรรมเนียม ${srcLvl * 400} ${iconImg('icon_coin.png')})
        </div>
        <div style="margin-top:8px;">
          <label style="font-size:12px; font-weight:700;">เลือกอุปกรณ์ปลายทาง:</label>
          <select id="forge-transfer-target" class="rpg-select" style="margin-top:4px;" onchange="LobbyState.forgeTransferTargetId = Number(this.value)">
            ${targetOpts || '<option value="">-- ไม่มีอุปกรณ์ปลายทาง --</option>'}
          </select>
        </div>
      `;
      actions.innerHTML = `
        <button type="button" class="rpg-btn rpg-btn-azure" style="width:100%; padding:10px;" ${!selected || srcLvl <= 0 || targetCandidates.length === 0 ? 'disabled' : ''} onclick="executeTransferEnhance()">
          ${iconImg('icon_refresh.png')} ยืนยันโอนย้ายระดับ (+${srcLvl})
        </button>
      `;
    }
  }

  function renderForgeStoneStrip() {
    const box = document.getElementById('forge-stone-strip');
    if (!box) return;
    const stones = (LobbyState.bag || []).filter((it) => {
      const s = `${it.type || ''} ${it.name || ''}`.toLowerCase();
      return s.includes('stone') || s.includes('หิน') || s.includes('ยันต์') || s.includes('charm');
    });
    const grouped = {};
    stones.forEach((it) => {
      const key = String(it.name || it.type || 'stone');
      if (!grouped[key]) grouped[key] = { name: key, qty: 0, id: it.id };
      grouped[key].qty += Number(it.quantity || 1);
    });
    const rows = Object.values(grouped);
    box.innerHTML = rows.length
      ? rows.map((g) => `<div class="ddt-stone-chip" onclick="selectForgeStone(${Number(g.id)})">
          <span style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(g.name)}</span>
          <strong style="color:#7cd4ff;">×${g.qty}</strong>
        </div>`).join('')
      : '<div style="font-size:11px; color:var(--text-muted);">ยังไม่มีหินหรือยันต์ในกระเป๋า</div>';
  }

  function selectForgeStone(id) {
    if (!id) return;
    LobbyState.forgeStonePick = id;
    showRpgAlert('เลือกหินตีบวก', 'แตะติ๊กใช้หิน/ยันต์ในแผงคำนวณทางซ้ายเพื่อเพิ่มโอกาสสำเร็จ', 'images/icon_gem.png');
  }

  function toggleForgeFlag(flag, checked) {
    LobbyState.forgeFlags[flag] = Boolean(checked);
    renderForgeWorkspace();
  }

  function spawnForgeSparks(color, count = 26) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 4.5;
      LobbyState.forgeParticles.push({
        x: 120,
        y: 90,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        life: 28 + Math.random() * 24,
        maxLife: 52,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function startForgeParticleLoop() {
    if (LobbyState.forgeAnimId) return;
    const step = () => {
      const modal = document.getElementById('modal-forge');
      if (!modal || !modal.classList.contains('active')) {
        LobbyState.forgeAnimId = null;
        return;
      }
      const cv = document.getElementById('forge-particle-canvas');
      if (cv) {
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, cv.width, cv.height);
        LobbyState.forgeParticles = LobbyState.forgeParticles.filter((pt) => pt.life > 0);
        LobbyState.forgeParticles.forEach((pt) => {
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.vy += 0.14;
          pt.life -= 1;
          ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
        });
        ctx.globalAlpha = 1;
      }
      LobbyState.forgeAnimId = requestAnimationFrame(step);
    };
    LobbyState.forgeAnimId = requestAnimationFrame(step);
  }

  async function executeForgeEnhance(silent = false) {
    const id = LobbyState.forgeSelectedId;
    if (!id) return false;
    try {
      const res = await apiFetch('api/forge.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'enhance',
          inventory_id: id,
          use_lucky: LobbyState.forgeFlags.use_lucky,
          use_protect: LobbyState.forgeFlags.use_protect,
          use_shield: LobbyState.forgeFlags.use_shield,
        }),
      });
      spawnForgeSparks(res.succeeded ? '#ffd470' : '#ff4757', res.succeeded ? 38 : 20);
      await refreshCharacterHUD();
      if (document.getElementById('modal-inventory')?.classList.contains('active')) {
        renderInventoryModal();
      }
      renderForgeWorkspace();
      if (!silent) {
        showRpgAlert(res.succeeded ? 'ตีบวกสำเร็จ!' : 'ตีบวกล้มเหลว', res.message, res.succeeded ? 'images/icon_fire.png' : 'images/icon_stat_atk.png');
      }
      return res;
    } catch (err) {
      LobbyState.autoEnhancing = false;
      renderForgeWorkspace();
      showRpgAlert('ตีบวกไม่สำเร็จ', err.message, 'images/icon_alert.png');
      return null;
    }
  }

  async function toggleAutoEnhance() {
    if (LobbyState.autoEnhancing) {
      LobbyState.autoEnhancing = false;
      renderForgeWorkspace();
      return;
    }
    const target = Number(LobbyState.forgeFlags.auto_target || 9);
    LobbyState.autoEnhancing = true;
    renderForgeWorkspace();

    while (LobbyState.autoEnhancing) {
      const current = getAllGearItems().find((x) => Number(x.id) === Number(LobbyState.forgeSelectedId));
      if (!current || Number(current.enhance_level || 0) >= target) {
        LobbyState.autoEnhancing = false;
        renderForgeWorkspace();
        showRpgAlert('Auto-Enhance เสร็จสิ้น', `อุปกรณ์ถึงระดับ +${current?.enhance_level || target} ตามเป้าหมายแล้ว!`, 'images/icon_stamina.png');
        break;
      }
      const res = await executeForgeEnhance(true);
      if (!res || res.destroyed) {
        LobbyState.autoEnhancing = false;
        renderForgeWorkspace();
        if (res?.destroyed) showRpgAlert('อุปกรณ์แตกสลาย!', res.message, 'images/icon_stat_atk.png');
        break;
      }
      await new Promise((r) => setTimeout(r, 380));
    }
  }

  async function executeForgeRefine() {
    try {
      const res = await apiFetch('api/forge.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'refine', inventory_id: LobbyState.forgeSelectedId }),
      });
      spawnForgeSparks('#63e29e', 30);
      await refreshCharacterHUD();
      if (document.getElementById('modal-inventory')?.classList.contains('active')) {
        renderInventoryModal();
      }
      renderForgeWorkspace();
      showRpgAlert('ขัดเกลาสำเร็จ!', res.message, 'images/icon_success.png');
    } catch (err) {
      showRpgAlert('ขัดเกลาไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function unlockForgeSocket(socketIndex) {
    try {
      const res = await apiFetch('api/forge.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'unlock_socket', inventory_id: LobbyState.forgeSelectedId, socket_index: socketIndex }),
      });
      spawnForgeSparks('#4da6ff', 24);
      await refreshCharacterHUD();
      if (document.getElementById('modal-inventory')?.classList.contains('active')) {
        renderInventoryModal();
      }
      renderForgeWorkspace();
      showRpgAlert('เจาะรูสำเร็จ', res.message, 'images/icon_unlock.png');
    } catch (err) {
      showRpgAlert('เจาะรูไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function socketForgeGem(socketIndex) {
    const gemId = Number(document.getElementById('forge-socket-gem-select')?.value || 0);
    if (!gemId) return;
    try {
      const res = await apiFetch('api/forge.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'socket_gem',
          inventory_id: LobbyState.forgeSelectedId,
          socket_index: socketIndex,
          gem_inventory_id: gemId,
        }),
      });
      spawnForgeSparks('#7cd4ff', 28);
      await refreshCharacterHUD();
      if (document.getElementById('modal-inventory')?.classList.contains('active')) {
        renderInventoryModal();
      }
      renderForgeWorkspace();
      showRpgAlert('ฝังหินสำเร็จ', res.message, 'images/icon_gem.png');
    } catch (err) {
      showRpgAlert('ฝังหินไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function unsocketForgeGem(socketIndex) {
    try {
      const res = await apiFetch('api/forge.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'unsocket_gem', inventory_id: LobbyState.forgeSelectedId, socket_index: socketIndex }),
      });
      await refreshCharacterHUD();
      if (document.getElementById('modal-inventory')?.classList.contains('active')) {
        renderInventoryModal();
      }
      renderForgeWorkspace();
      showRpgAlert('ถอดหินสำเร็จ', res.message, 'images/icon_gem.png');
    } catch (err) {
      showRpgAlert('ถอดหินไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function executeCombineGems() {
    try {
      const res = await apiFetch('api/forge.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'combine_gems',
          gem_inventory_id: LobbyState.forgeSelectedId,
          use_catalyst: LobbyState.forgeFlags.use_catalyst,
        }),
      });
      spawnForgeSparks(res.succeeded ? '#b366ff' : '#ff4757', 32);
      await refreshCharacterHUD();
      if (document.getElementById('modal-inventory')?.classList.contains('active')) {
        renderInventoryModal();
      }
      renderForgeWorkspace();
      showRpgAlert(res.succeeded ? 'ผสมหินสำเร็จ!' : 'ผสมหินล้มเหลว', res.message, 'images/icon_alchemy.png');
    } catch (err) {
      showRpgAlert('ผสมหินไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function executeTransferEnhance() {
    const targetId = Number(document.getElementById('forge-transfer-target')?.value || LobbyState.forgeTransferTargetId || 0);
    if (!targetId) return;
    const ok = await showRpgConfirm('ยืนยันการโอนย้าย', 'ระดับตีบวกของอุปกรณ์ต้นทางจะถูกรีเซ็ตเป็น +0 และโอนไปยังอุปกรณ์ปลายทาง ยืนยันหรือไม่?');
    if (!ok) return;
    try {
      const res = await apiFetch('api/forge.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'transfer',
          source_inventory_id: LobbyState.forgeSelectedId,
          target_inventory_id: targetId,
        }),
      });
      spawnForgeSparks('#ffd470', 36);
      await refreshCharacterHUD();
      if (document.getElementById('modal-inventory')?.classList.contains('active')) {
        renderInventoryModal();
      }
      renderForgeWorkspace();
      showRpgAlert('โอนย้ายสำเร็จ!', res.message, 'images/icon_refresh.png');
    } catch (err) {
      showRpgAlert('โอนย้ายไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  /* =========================================================================
     9. QUESTS & STORY CAMPAIGN MODAL (4-TAB + DAILY ACTIVITY CHESTS)
     ========================================================================= */

  async function openQuestModal(initialTab) {
    openModal('modal-quests');
    if (initialTab && ['main', 'daily', 'bounty', 'achievement'].includes(initialTab)) {
      LobbyState.questTab = initialTab;
    } else if (!['main', 'daily', 'bounty', 'achievement'].includes(LobbyState.questTab)) {
      LobbyState.questTab = 'main';
    }
    document.querySelectorAll('[data-quest-tab]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-quest-tab') === LobbyState.questTab);
    });
    const container = document.getElementById('quest-list-container');
    if (container) container.innerHTML = '<div style="text-align:center; padding:30px;">กำลังโหลดภารกิจและเนื้อเรื่อง...</div>';
    try {
      const data = await apiFetch('api/quest.php?action=list');
      LobbyState.quests = data.quests || [];
      LobbyState.dailyActivity = data.daily_activity || null;
      LobbyState.storyProgress = data.story || { chapter: 1, stage: 1 };
    } catch (err) {
      LobbyState.quests = [];
    }
    renderQuestList();
  }

  function switchQuestTab(tab, btn) {
    LobbyState.questTab = tab;
    LobbyState.questPage = 1;
    document.querySelectorAll('[data-quest-tab]').forEach((b) => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderQuestList();
  }

  function setQuestPage(page) {
    LobbyState.questPage = Math.max(1, parseInt(page, 10) || 1);
    renderQuestList();
  }

  function warpToQuestTarget(goTarget) {
    const tgt = String(goTarget || '').trim();
    closeModal('modal-quests');
    if (tgt.startsWith('dungeon:')) {
      const stageId = tgt.slice('dungeon:'.length);
      if (typeof window.openDungeonModal === 'function') {
        window.openDungeonModal(stageId);
        return;
      }
    }
    if (tgt === 'dungeon') {
      if (typeof window.openDungeonModal === 'function') window.openDungeonModal();
      return;
    }
    if (tgt === 'blacksmith') {
      if (typeof openBlacksmithModal === 'function') openBlacksmithModal();
      return;
    }
    if (tgt === 'arena') {
      if (typeof openArenaModal === 'function') openArenaModal();
      return;
    }
    if (tgt === 'auction') {
      if (window.AuctionUI && typeof window.AuctionUI.open === 'function') window.AuctionUI.open();
      else if (typeof openShopModal === 'function') openShopModal();
      return;
    }
    if (tgt === 'vip') {
      if (typeof window.openVipModal === 'function') window.openVipModal();
      return;
    }
    if (typeof window.openDungeonModal === 'function') window.openDungeonModal();
  }

  function renderQuestContextBanner() {
    const banner = document.getElementById('quest-context-banner');
    if (!banner) return;
    if (LobbyState.questTab === 'main') {
      const sp = LobbyState.storyProgress || { chapter: 1, stage: 1 };
      const chNum = Math.max(1, Math.min(6, Number(sp.chapter || 1)));
      const clearedAll = Number(sp.chapter || 1) > 6;
      const chDef = (window.StoryCampaignUI && window.StoryCampaignUI.STORY_CHAPTERS[chNum]) || {
        title: `บทที่ ${chNum}: เนื้อเรื่องหลัก`,
        bossName: 'บอสประจำบท',
        dungeonId: 'story_ch1_ant_nest',
        bossPortrait: 'assets/sprites/bosses/boss_queen_ant.png?v=boss_story_quest_v1',
      };
      banner.innerHTML = `
        <div class="quest-story-banner">
          <div class="quest-story-left">
            <img src="${escapeHtml(chDef.bossPortrait)}" class="quest-story-boss-ico" alt="">
            <div>
              <div style="font-size:11px; color:#38bdf8; font-weight:800;">
                ${clearedAll ? 'พิชิตเนื้อเรื่องหลักครบทั้ง 6 บทแล้ว!' : `เนื้อเรื่องหลักปัจจุบัน • บทที่ ${chNum} / 6`}
              </div>
              <div style="font-size:13.5px; font-weight:900; color:#fde047;">${escapeHtml(chDef.title)}</div>
              <div style="font-size:11px; color:#cbd5e1;">บอสประจำบท: ${escapeHtml(chDef.bossName)}</div>
            </div>
          </div>
          <div style="display:flex; gap:6px; flex-shrink:0;">
            <button type="button" class="rpg-btn rpg-btn-ghost" style="padding:5px 10px; font-size:11px;"
              onclick="if(window.StoryCampaignUI) window.StoryCampaignUI.playCutscene(${chNum}, 'intro')">ดูเนื้อเรื่อง</button>
            <button type="button" class="rpg-btn rpg-btn-gold" style="padding:5px 12px; font-size:11.5px;"
              onclick="warpToQuestTarget('dungeon:${escapeHtml(chDef.dungeonId)}')">ลุยด่านบทนี้</button>
          </div>
        </div>
      `;
    } else if (LobbyState.questTab === 'daily') {
      const act = LobbyState.dailyActivity || { points: 0, max_points: 100, chests: [] };
      const pct = Math.min(100, Math.round((Number(act.points || 0) / 100) * 100));
      const chestsHtml = (act.chests || []).map((ch) => {
        const cls = ch.is_claimed ? 'is-claimed' : (ch.can_claim ? 'can-claim' : '');
        const ico = ch.is_claimed ? 'assets/ui/icons/ic_check_64.png' : 'assets/ui/icons/ic_bag_64.png';
        const statusTxt = ch.is_claimed ? 'รับแล้ว' : (ch.can_claim ? 'กดรับ!' : `${ch.threshold} แต้ม`);
        return `
          <button type="button" class="quest-chest-node ${cls}" ${ch.can_claim ? `onclick="claimDailyActivityChest(${ch.threshold})"` : 'disabled'}
            title="รางวัล: ${Number(ch.gold).toLocaleString()} Gold • ${ch.diamond} เพชร • หินตีบวก x${ch.stones}">
            <img src="${ico}" alt="">
            <span>${statusTxt}</span>
          </button>`;
      }).join('');
      banner.innerHTML = `
        <div class="quest-activity-box">
          <div class="quest-activity-head">
            <span>แต้มความขยันรายวัน (รีเซ็ต 00:00 น.)</span>
            <span>${Number(act.points || 0)} / 100 แต้ม</span>
          </div>
          <div class="quest-activity-track"><div class="quest-activity-fill" style="width:${pct}%;"></div></div>
          <div class="quest-chests-row">${chestsHtml}</div>
        </div>
      `;
    } else {
      banner.innerHTML = '';
    }
  }

  function renderQuestList() {
    renderQuestContextBanner();
    const container = document.getElementById('quest-list-container');
    if (!container) return;
    container.innerHTML = '';

    const list = (LobbyState.quests || []).filter((q) => q.category === LobbyState.questTab);
    const QUESTS_PER_PAGE = 4;
    const totalPages = Math.max(1, Math.ceil(list.length / QUESTS_PER_PAGE));
    if (!LobbyState.questPage || LobbyState.questPage < 1) LobbyState.questPage = 1;
    if (LobbyState.questPage > totalPages) LobbyState.questPage = totalPages;

    const qPager = document.getElementById('quest-pagination-bar');
    if (qPager) {
      qPager.innerHTML = (typeof window.renderPaginationBar === 'function')
        ? window.renderPaginationBar(LobbyState.questPage, totalPages, 'setQuestPage')
        : '';
    }

    if (list.length === 0) {
      container.innerHTML = '<div style="text-align:center; padding:32px; color:var(--text-muted);">ยังไม่มีภารกิจในหมวดนี้</div>';
      return;
    }

    const startIdx = (LobbyState.questPage - 1) * QUESTS_PER_PAGE;
    const pageList = list.slice(startIdx, startIdx + QUESTS_PER_PAGE);

    pageList.forEach((q) => {
      const pct = Math.min(100, Math.round((Number(q.progress || 0) / Math.max(1, Number(q.target_count || 1))) * 100));
      const card = document.createElement('div');
      card.className = `quest-card-128 ${q.can_claim ? 'ready-claim' : ''} ${q.is_claimed ? 'is-claimed' : ''}`;

      const chips = [];
      if (q.reward_coins) chips.push(`<span class="quest-rw-chip"><img src="assets/ui/icons/ic_gold.png" alt=""> ${Number(q.reward_coins).toLocaleString()}</span>`);
      if (q.reward_gems) chips.push(`<span class="quest-rw-chip"><img src="assets/ui/icons/ic_diamond.png" alt=""> ${Number(q.reward_gems).toLocaleString()}</span>`);
      if (q.reward_exp) chips.push(`<span class="quest-rw-chip"><img src="assets/ui/icons/ic_fc_power_64.png" alt=""> ${Number(q.reward_exp).toLocaleString()} EXP</span>`);
      if (q.reward_item_name) chips.push(`<span class="quest-rw-chip"><img src="assets/ui/icons/ic_anvil_64.png" alt=""> ${escapeHtml(q.reward_item_name)} x${q.reward_item_qty || 1}</span>`);
      if (q.category === 'daily' && q.activity_points > 0) {
        chips.push(`<span class="quest-rw-chip" style="color:#67e8f9;">+${q.activity_points} แต้มความขยัน</span>`);
      }

      card.innerHTML = `
        <div class="quest-card-info">
          <div class="quest-card-title">${escapeHtml(q.title)}</div>
          <div class="quest-card-desc">${escapeHtml(q.description)}</div>
          <div class="quest-prog-row">
            <div class="quest-prog-bar"><div class="quest-prog-fill" style="width:${pct}%;"></div></div>
            <span style="font-size:11px; font-weight:700; color:#e2e8f0; min-width:54px; text-align:right;">${Number(q.progress).toLocaleString()} / ${Number(q.target_count).toLocaleString()}</span>
          </div>
          <div class="quest-rewards-row">${chips.join('')}</div>
        </div>
      `;

      const actCol = document.createElement('div');
      actCol.className = 'quest-card-actions';
      const btn = document.createElement('button');
      btn.type = 'button';
      if (q.is_claimed) {
        btn.className = 'rpg-btn rpg-btn-ghost';
        btn.style.cssText = 'padding:6px 12px; font-size:11.5px;';
        btn.innerHTML = `<img src="assets/ui/icons/ic_check_64.png" class="ui-icon ui-icon-sm" alt=""> รับแล้ว`;
        btn.disabled = true;
      } else if (q.can_claim) {
        btn.className = 'rpg-btn rpg-btn-emerald';
        btn.style.cssText = 'padding:6px 14px; font-size:12px;';
        btn.innerHTML = `<img src="assets/ui/icons/ic_check_64.png" class="ui-icon ui-icon-sm" alt=""> รับรางวัล`;
        btn.onclick = () => claimQuestReward(q.id);
      } else if (q.go_target) {
        btn.className = 'rpg-btn rpg-btn-gold';
        btn.style.cssText = 'padding:6px 12px; font-size:11.5px;';
        btn.textContent = 'ไปทำภารกิจ (Go)';
        btn.onclick = () => warpToQuestTarget(q.go_target);
      } else {
        btn.className = 'rpg-btn rpg-btn-ghost';
        btn.style.cssText = 'padding:6px 12px; font-size:11.5px;';
        btn.textContent = 'กำลังทำ';
        btn.disabled = true;
      }
      actCol.appendChild(btn);
      card.appendChild(actCol);
      container.appendChild(card);
    });
  }

  async function claimQuestReward(questId) {
    try {
      const data = await apiFetch('api/quest.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'claim', quest_id: questId }),
      });
      await refreshCharacterHUD();
      await openQuestModal(LobbyState.questTab);
      if (typeof window.showGameAlert === 'function') {
        await window.showGameAlert(data.leveled_up ? 'LEVEL UP!' : 'รับรางวัลภารกิจสำเร็จ!', data.message, 'success');
      }
    } catch (err) {
      if (typeof window.showGameAlert === 'function') {
        await window.showGameAlert('รับรางวัลไม่สำเร็จ', err.message, 'error');
      }
    }
  }

  async function claimDailyActivityChest(threshold) {
    try {
      const data = await apiFetch('api/quest.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'claim_activity_chest', threshold }),
      });
      await refreshCharacterHUD();
      await openQuestModal('daily');
      if (typeof window.showGameAlert === 'function') {
        await window.showGameAlert('เปิดหีบแต้มความขยันสำเร็จ!', data.message, 'success');
      }
    } catch (err) {
      if (typeof window.showGameAlert === 'function') {
        await window.showGameAlert('เปิดหีบไม่สำเร็จ', err.message, 'error');
      }
    }
  }
  window.warpToQuestTarget = warpToQuestTarget;
  window.claimDailyActivityChest = claimDailyActivityChest;

  /* =========================================================================
     9B. MAILBOX & SHOP GIFT SYSTEM
     ========================================================================= */

  function updateMailBadges(count, hasActiveMailOverride) {
    const n = Math.max(0, Number(count || 0));
    const pillBadge = document.getElementById('mail-notify-badge');
    const dockBadge = document.getElementById('mail-dock-badge');
    [pillBadge, dockBadge].forEach((el) => {
      if (!el) return;
      el.style.display = n > 0 ? 'inline-flex' : 'none';
      el.textContent = n > 99 ? '99+' : String(n);
    });
    const shouldGlow = typeof hasActiveMailOverride === 'boolean' ? hasActiveMailOverride : (n > 0);
    ['btn-dock-mail', 'btn-pill-mail'].forEach((btnId) => {
      const btnEl = document.getElementById(btnId);
      if (btnEl) btnEl.classList.toggle('has-new-mail', shouldGlow);
    });
  }

  function playMailNotificationSound() {
    try {
      if (window.AudioEngine && typeof window.AudioEngine.playEnhance === 'function') {
        window.AudioEngine.playEnhance(true);
      } else if (window.AudioEngine && typeof window.AudioEngine.playCoin === 'function') {
        window.AudioEngine.playCoin();
      }
    } catch (_) {}
  }

  function showMailToastNotification(mailTitle) {
    const container = document.getElementById('mail-toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'mail-toast';
    toast.innerHTML = `
      <img src="images/icon_mail.png" class="mail-toast-icon" alt="">
      <div class="mail-toast-body">
        <div class="mail-toast-title">คุณได้รับจดหมายใหม่: ${escapeHtml(mailTitle || 'ข้อความใหม่จากระบบ')}!</div>
        <div class="mail-toast-sub">คลิกที่นี่เพื่อเปิดตู้จดหมายทันที</div>
      </div>
    `;
    toast.onclick = () => {
      toast.remove();
      openMailModal();
    };
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 4800);
  }

  async function checkUnreadMailsRealtime() {
    if (LobbyState.mailPollBusy) return;
    if (document.visibilityState !== 'visible') return;
    const lobbyScreen = document.getElementById('screen-lobby');
    if (!lobbyScreen || !lobbyScreen.classList.contains('active')) return;

    LobbyState.mailPollBusy = true;
    try {
      const data = await apiFetch('api/mail.php?action=check_unread');
      const unread = Math.max(0, Number(data.unread_count || 0));
      const unclaimed = Math.max(0, Number(data.unclaimed_count || 0));
      const badge = Math.max(0, Number(data.badge_count ?? Math.max(unread, unclaimed)));
      const latestId = Math.max(0, Number(data.latest_mail_id || 0));
      const hasNew = (unread > 0 || unclaimed > 0 || badge > 0);

      updateMailBadges(badge, hasNew);

      const isNewArrival = LobbyState.mailBaselineReady && (
        (latestId > Number(LobbyState.mailLastKnownId || 0)) ||
        (unread > Number(LobbyState.mailLastUnreadCount || 0))
      );

      LobbyState.mailLastKnownId = latestId;
      LobbyState.mailLastUnreadCount = unread;
      LobbyState.mailBaselineReady = true;

      if (isNewArrival && hasNew) {
        showMailToastNotification(data.latest_title || 'จดหมายฉบับใหม่');
        playMailNotificationSound();
        const mailModal = document.getElementById('modal-mail');
        if (mailModal && mailModal.classList.contains('active')) {
          const listData = await refreshMailBadge();
          if (listData) {
            renderMailList();
            renderMailDetail();
          }
        }
      }
    } catch (_) {
    } finally {
      LobbyState.mailPollBusy = false;
    }
  }

  function startMailRealtimePolling() {
    if (LobbyState.mailPollTimer) {
      clearInterval(LobbyState.mailPollTimer);
    }
    LobbyState.mailPollTimer = setInterval(checkUnreadMailsRealtime, 5000);
    if (!LobbyState.mailVisibilityBound) {
      LobbyState.mailVisibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          checkUnreadMailsRealtime();
        }
      });
    }
  }

  function getMailRowIconHtml(mail) {
    if (mail && mail.can_claim) {
      return '<img src="images/icon_gift.png" alt="Gift">';
    }
    if (mail && !mail.is_read) {
      return '<img src="images/icon_mail.png" alt="Unread">';
    }
    // Crisp 16x16 pixel-art opened envelope SVG (no emoji)
    return '<svg viewBox="0 0 16 16" width="24" height="24" shape-rendering="crispEdges" aria-hidden="true">'
      + '<rect x="1" y="6" width="14" height="9" fill="#475569" stroke="#0f172a" stroke-width="1"/>'
      + '<polygon points="2,6 8,2 14,6" fill="#94a3b8"/>'
      + '<rect x="3" y="4" width="10" height="5" fill="#e2e8f0"/>'
      + '<polygon points="2,7 8,11 14,7" fill="#cbd5e1"/>'
      + '</svg>';
  }

  async function refreshMailBadge() {
    try {
      const data = await apiFetch('api/mail.php?action=list');
      const mails = Array.isArray(data.mails) ? data.mails : [];
      LobbyState.mails = mails;
      const unread = Number(data.unread_count ?? mails.filter((m) => !m.is_read).length);
      const unclaimed = Number(data.unclaimed_count ?? mails.filter((m) => m.can_claim).length);
      const badge = Number(data.badge_count ?? Math.max(unread, unclaimed));
      LobbyState.mailLastKnownId = Number(data.latest_mail_id ?? (mails[0] ? mails[0].id : 0));
      LobbyState.mailLastUnreadCount = unread;
      LobbyState.mailBaselineReady = true;
      updateMailBadges(badge, (unread > 0 || unclaimed > 0 || badge > 0));
      return data;
    } catch (_) {
      return null;
    }
  }

  async function openMailModal() {
    openModal('modal-mail');
    LobbyState.mailTab = LobbyState.mailTab || 'all';
    const readPane = document.getElementById('mail-read-pane');
    const compPane = document.getElementById('mail-compose-pane');
    if (readPane) readPane.style.display = LobbyState.mailTab === 'compose' ? 'none' : 'block';
    if (compPane) compPane.style.display = LobbyState.mailTab === 'compose' ? 'flex' : 'none';
    const listCol = document.getElementById('mail-list-col');
    if (listCol) {
      listCol.innerHTML = '<div style="text-align:center; padding:30px 10px; color:var(--text-muted); font-size:13px;">กำลังโหลดจดหมาย...</div>';
    }
    await refreshMailBadge();
    renderMailList();
    renderMailDetail();
  }

  async function switchMailTab(tab, btn) {
    LobbyState.mailTab = tab || 'all';
    LobbyState.mailPage = 1;
    document.querySelectorAll('[data-mail-tab]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-mail-tab') === LobbyState.mailTab));
    const readPane = document.getElementById('mail-read-pane');
    const compPane = document.getElementById('mail-compose-pane');
    if (LobbyState.mailTab === 'compose') {
      if (readPane) readPane.style.display = 'none';
      if (compPane) compPane.style.display = 'flex';
      await loadMailComposeMeta();
    } else {
      if (readPane) readPane.style.display = 'block';
      if (compPane) compPane.style.display = 'none';
      renderMailList();
      renderMailDetail();
    }
  }

  async function loadMailComposeMeta() {
    try {
      const data = await apiFetch('api/mail.php?action=compose_meta');
      const peerSel = document.getElementById('mail-compose-peer');
      if (peerSel) {
        peerSel.innerHTML = '<option value="">-- เลือกผู้เล่น --</option>' +
          (data.recipients || []).map((r) => `<option value="${escapeHtml(r.name)}">${escapeHtml(r.name)} (Lv.${r.level})</option>`).join('');
      }
      const itemSel = document.getElementById('mail-compose-item');
      if (itemSel) {
        itemSel.innerHTML = '<option value="0">-- ไม่แนบไอเทม --</option>' +
          (data.bag_items || []).map((it) => `<option value="${it.char_item_id}">${escapeHtml(it.name)}${Number(it.enhance_level) > 0 ? ' +' + it.enhance_level : ''} (x${it.quantity})</option>`).join('');
      }
      const balEl = document.getElementById('mail-compose-balance');
      if (balEl) balEl.textContent = `เหรียญทองของคุณ: ${Number(data.my_gold || 0).toLocaleString()} Gold`;
    } catch (_) {}
  }

  async function sendComposeMail() {
    const to = (document.getElementById('mail-compose-to')?.value || '').trim();
    const title = (document.getElementById('mail-compose-title')?.value || '').trim();
    const content = (document.getElementById('mail-compose-content')?.value || '').trim();
    const charItemId = Number(document.getElementById('mail-compose-item')?.value || 0);
    const qty = Math.max(1, Number(document.getElementById('mail-compose-qty')?.value || 1));
    const goldAmt = Math.max(0, Number(document.getElementById('mail-compose-gold')?.value || 0));
    if (!to) {
      showRpgAlert('กรุณาระบุผู้รับ', 'กรอกชื่อตัวละครผู้รับก่อนส่งจดหมาย', 'images/icon_alert.png');
      return;
    }
    try {
      const data = await apiFetch('api/mail.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'compose', receiver_name: to, title, content, character_item_id: charItemId, qty, gold_amount: goldAmt }),
      });
      showRpgAlert('ส่งจดหมายสำเร็จ', data.message || 'ส่งจดหมายแล้ว', 'images/icon_mail.png');
      document.getElementById('mail-compose-title').value = '';
      document.getElementById('mail-compose-content').value = '';
      document.getElementById('mail-compose-gold').value = '0';
      await refreshCharacterHUD();
      await loadMailComposeMeta();
    } catch (err) {
      showRpgAlert('ส่งจดหมายไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  function renderMailList() {
    const listCol = document.getElementById('mail-list-col');
    const summaryEl = document.getElementById('mail-summary-text');
    if (!listCol) return;
    const allMails = LobbyState.mails || [];
    const tab = LobbyState.mailTab || 'all';
    const mails = allMails.filter((m) => {
      if (tab === 'unread') return !m.is_read || m.can_claim;
      if (tab === 'system') return String(m.mail_type || 'SYSTEM').toUpperCase() !== 'PLAYER';
      return true;
    });
    const unreadOrClaimable = allMails.filter((m) => !m.is_read || m.can_claim).length;
    if (summaryEl) {
      summaryEl.textContent = `ทั้งหมด ${allMails.length} ฉบับ (รออ่าน/รอรับของ ${unreadOrClaimable} ฉบับ) • หมดอายุภายใน 30 วัน`;
    }
    const MAILS_PER_PAGE = 5;
    const totalPages = Math.max(1, Math.ceil(mails.length / MAILS_PER_PAGE));
    if (!LobbyState.mailPage || LobbyState.mailPage < 1) LobbyState.mailPage = 1;
    if (LobbyState.mailPage > totalPages) LobbyState.mailPage = totalPages;

    const mailPager = document.getElementById('mail-pagination-bar');
    if (mailPager) {
      mailPager.innerHTML = (typeof window.renderPaginationBar === 'function')
        ? window.renderPaginationBar(LobbyState.mailPage, totalPages, 'setMailPage')
        : '';
    }

    if (mails.length === 0) {
      listCol.innerHTML = '<div style="text-align:center; padding:36px 10px; color:var(--text-muted); font-size:13px;">ไม่มีจดหมายในหมวดนี้</div>';
      return;
    }

    listCol.innerHTML = '';
    const startIdx = (LobbyState.mailPage - 1) * MAILS_PER_PAGE;
    mails.slice(startIdx, startIdx + MAILS_PER_PAGE).forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mail-item'
        + (!m.is_read ? ' unread' : '')
        + (Number(LobbyState.activeMailId) === Number(m.id) ? ' active' : '');
      const statusTag = m.can_claim
        ? '<span class="mail-tag-gift">มีของแนบ</span>'
        : (m.has_attachments && m.is_claimed
          ? '<span class="mail-tag-claimed">รับแล้ว</span>'
          : (!m.is_read ? '<span style="color:#fde047;font-weight:700;">ใหม่</span>' : '<span>อ่านแล้ว</span>'));
      btn.innerHTML = `
        <div class="mail-icon-wrap">${getMailRowIconHtml(m)}</div>
        <div class="mail-item-meta">
          <div class="mail-item-title">${escapeHtml(m.title)}</div>
          <div class="mail-item-sub">
            <span>จาก: ${escapeHtml(m.sender_name || 'ระบบ')}</span>
            <span>${statusTag} • เหลือ ${Number(m.days_left || 30)} วัน</span>
          </div>
        </div>
      `;
      btn.onclick = () => selectMailItem(m.id);
      listCol.appendChild(btn);
    });
  }

  function setMailPage(page) {
    LobbyState.mailPage = Math.max(1, parseInt(page, 10) || 1);
    renderMailList();
  }

  async function selectMailItem(mailId) {
    const id = Number(mailId);
    LobbyState.activeMailId = id;
    const target = (LobbyState.mails || []).find((m) => Number(m.id) === id);
    if (target && !target.is_read) {
      target.is_read = true;
      const badge = (LobbyState.mails || []).filter((m) => !m.is_read || m.can_claim).length;
      updateMailBadges(badge);
      apiFetch('api/mail.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'read', mail_id: id }),
      }).catch(() => {});
    }
    renderMailList();
    renderMailDetail();
  }

  function renderMailDetail() {
    const detailCol = document.getElementById('mail-detail-col');
    if (!detailCol) return;
    const mail = (LobbyState.mails || []).find((m) => Number(m.id) === Number(LobbyState.activeMailId));
    if (!mail) {
      detailCol.innerHTML = '<div style="margin:auto; text-align:center; color:var(--text-muted); font-size:13px;">เลือกจดหมายทางซ้ายเพื่ออ่านรายละเอียดและกดรับของแนบ</div>';
      return;
    }

    const att = mail.attachments || { gold: 0, diamond: 0, items: [], has_any: false };
    const entries = [];
    if (Number(att.gold || 0) > 0) {
      entries.push({ kind: 'currency', icon: 'images/icon_coin.png', label: `${Number(att.gold).toLocaleString()} Gold`, qty: null, enh: 0 });
    }
    if (Number(att.diamond || 0) > 0) {
      entries.push({ kind: 'currency', icon: 'images/icon_gem.png', label: `${Number(att.diamond).toLocaleString()} Gem`, qty: null, enh: 0 });
    }
    (att.items || []).forEach((it) => {
      if (entries.length < 5) {
        entries.push({ kind: 'item', item: it, label: it.name || 'Item', qty: Number(it.qty || 1), enh: Number(it.enhance_level || 0) });
      }
    });

    const slotsHtml = [];
    for (let i = 0; i < 5; i += 1) {
      const ent = entries[i];
      if (!ent) {
        slotsHtml.push('<div class="mail-att-slot"><span style="font-size:10px; color:#64748b;">ว่าง</span></div>');
      } else if (ent.kind === 'currency') {
        slotsHtml.push(`
          <div class="mail-att-slot filled ${mail.is_claimed ? 'claimed' : ''}">
            <img src="${ent.icon}" alt="">
            <div class="mail-att-label">${escapeHtml(ent.label)}</div>
          </div>
        `);
      } else {
        slotsHtml.push(`
          <div class="mail-att-slot filled ${mail.is_claimed ? 'claimed' : ''}" title="${escapeHtml(ent.label)}${ent.enh > 0 ? ' +' + ent.enh : ''}">
            ${ent.enh > 0 ? `<span class="mail-att-enh">+${ent.enh}</span>` : ''}
            <canvas class="mail-att-canvas" data-mail-att-idx="${i}" width="40" height="40" style="width:36px; height:36px; image-rendering:pixelated;"></canvas>
            <span class="mail-att-qty">x${ent.qty}</span>
            <div class="mail-att-label" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%;">${escapeHtml(ent.label)}</div>
          </div>
        `);
      }
    }

    const claimBtnDisabled = !mail.can_claim ? 'disabled' : '';
    const claimBtnLabel = mail.can_claim
      ? `${iconImg('icon_gift.png')} รับของรางวัล (Claim)`
      : (mail.has_attachments ? `${iconImg('icon_success.png')} รับของรางวัลแล้ว` : 'ไม่มีของแนบ');

    detailCol.innerHTML = `
      <div>
        <div class="mail-detail-head">
          <div class="mail-detail-title">${escapeHtml(mail.title)}</div>
          <div class="mail-detail-info">
            <span>ผู้ส่ง: <strong style="color:#fde047;">${escapeHtml(mail.sender_name || 'ระบบ')}</strong></span>
            <span>วันที่: ${escapeHtml(String(mail.created_at || '').slice(0, 16))} • เหลือ ${Number(mail.days_left || 30)} วัน</span>
          </div>
        </div>
        <div class="mail-detail-body" style="margin-top:10px;">${escapeHtml(mail.content || '')}</div>
      </div>
      <div>
        <div class="mail-att-section-title">ของรางวัลแนบ (สูงสุด 5 ช่อง)${mail.has_attachments && mail.is_claimed ? ' — รับเรียบร้อยแล้ว' : ''}</div>
        <div class="mail-att-grid">${slotsHtml.join('')}</div>
        <div class="mail-detail-actions" style="margin-top:12px;">
          <button type="button" class="rpg-btn rpg-btn-danger" onclick="deleteSingleMail(${mail.id})">ลบจดหมาย (Delete)</button>
          <button type="button" class="rpg-btn ${mail.can_claim ? 'rpg-btn-emerald' : 'rpg-btn-ghost'}" ${claimBtnDisabled} onclick="claimSingleMail(${mail.id})">${claimBtnLabel}</button>
        </div>
      </div>
    `;

    detailCol.querySelectorAll('canvas[data-mail-att-idx]').forEach((cvs) => {
      const idx = Number(cvs.getAttribute('data-mail-att-idx'));
      const ent = entries[idx];
      if (ent && ent.item) {
        renderItemPixelIcon(cvs, ent.item);
      }
    });
  }

  async function claimSingleMail(mailId) {
    try {
      const data = await apiFetch('api/mail.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'claim', mail_id: Number(mailId) }),
      });
      await refreshCharacterHUD();
      await refreshMailBadge();
      renderMailList();
      renderMailDetail();
      showRpgAlert('รับของรางวัลสำเร็จ', data.message || 'รับของจากจดหมายเรียบร้อย!', 'images/icon_gift.png');
    } catch (err) {
      showRpgAlert('รับของรางวัลไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function claimAllMails() {
    try {
      const data = await apiFetch('api/mail.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'claim_all' }),
      });
      await refreshCharacterHUD();
      await refreshMailBadge();
      renderMailList();
      renderMailDetail();
      showRpgAlert(
        data.partial_bag_full ? 'แจ้งเตือนกระเป๋าเต็ม' : 'รับของรางวัลทั้งหมด',
        data.message || 'ดำเนินการเรียบร้อย',
        data.partial_bag_full ? 'images/icon_alert.png' : 'images/icon_gift.png'
      );
    } catch (err) {
      showRpgAlert('รับทั้งหมดไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function deleteSingleMail(mailId) {
    const mail = (LobbyState.mails || []).find((m) => Number(m.id) === Number(mailId));
    if (mail && mail.can_claim) {
      showRpgAlert('ไม่สามารถลบได้', 'จดหมายฉบับนี้ยังมีของรางวัลแนบที่ยังไม่ได้กดรับ กรุณากดรับของรางวัลก่อนลบ', 'images/icon_alert.png');
      return;
    }
    const ok = await showRpgConfirm('ยืนยันลบจดหมาย', 'ต้องการลบจดหมายฉบับนี้ออกจากตู้จดหมายหรือไม่?');
    if (!ok) return;
    try {
      await apiFetch('api/mail.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete', mail_id: Number(mailId) }),
      });
      if (Number(LobbyState.activeMailId) === Number(mailId)) {
        LobbyState.activeMailId = null;
      }
      await refreshMailBadge();
      renderMailList();
      renderMailDetail();
    } catch (err) {
      showRpgAlert('ลบจดหมายไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function deleteReadMails() {
    const ok = await showRpgConfirm('ลบจดหมายที่อ่านแล้ว', 'ระบบจะลบเฉพาะจดหมายที่อ่านแล้วและไม่มีของรางวัลค้างรับเท่านั้น ยืนยันหรือไม่?');
    if (!ok) return;
    try {
      const data = await apiFetch('api/mail.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete_read' }),
      });
      LobbyState.activeMailId = null;
      await refreshMailBadge();
      renderMailList();
      renderMailDetail();
      showRpgAlert('ล้างตู้จดหมายเรียบร้อย', data.message || 'ลบจดหมายที่อ่านแล้วเสร็จสิ้น', 'images/icon_success.png');
    } catch (err) {
      showRpgAlert('ลบไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  function openShopGiftModal(item, qty = 1) {
    if (!item) return;
    LobbyState.shopGiftItem = item;
    LobbyState.shopGiftQty = Math.max(1, Number(qty || 1));

    const prev = document.getElementById('shop-gift-item-preview');
    const recInput = document.getElementById('shop-gift-recipient');
    const msgInput = document.getElementById('shop-gift-message');
    if (recInput) recInput.value = '';
    if (msgInput) msgInput.value = '';

    const buyGold = Number(item.buy_gold || 0);
    const buyGems = Number(item.buy_gems || 0);
    const useGems = (buyGems > 0 && buyGold <= 0);
    const costVal = (useGems ? buyGems : buyGold) * LobbyState.shopGiftQty;
    const costHtml = useGems
      ? `${iconImg('icon_gem.png')} ${costVal.toLocaleString()} Gem`
      : `${iconImg('icon_coin.png')} ${costVal.toLocaleString()} Gold`;

    if (prev) {
      prev.innerHTML = `
        <canvas id="shop-gift-canvas" width="48" height="48" style="width:48px; height:48px; image-rendering:pixelated; background:#0d0918; border:1.5px solid #eab308; border-radius:6px; flex-shrink:0;"></canvas>
        <div style="flex:1; min-width:0;">
          <div style="font-weight:800; color:#fde047; font-size:14px;">${escapeHtml(item.name || 'Item')} <span style="color:#93c5fd;">x${LobbyState.shopGiftQty}</span></div>
          <div style="font-size:12px; color:#cbd5e1; margin-top:2px;">ค่าใช้จ่ายทั้งหมด: ${costHtml}</div>
        </div>
      `;
      const cvs = document.getElementById('shop-gift-canvas');
      if (cvs) renderItemPixelIcon(cvs, item);
    }

    openModal('modal-shop-gift');
  }

  async function submitShopGift() {
    const item = LobbyState.shopGiftItem;
    const qty = Math.max(1, Number(LobbyState.shopGiftQty || 1));
    const recInput = document.getElementById('shop-gift-recipient');
    const msgInput = document.getElementById('shop-gift-message');
    const recipientName = String(recInput ? recInput.value : '').trim();
    const message = String(msgInput ? msgInput.value : '').trim();

    if (!item || !recipientName) {
      showRpgAlert('ข้อมูลไม่ครบถ้วน', 'กรุณาระบุชื่อตัวละครเพื่อนผู้รับของขวัญ', 'images/icon_alert.png');
      return;
    }

    const btn = document.getElementById('btn-confirm-shop-gift');
    if (btn) btn.disabled = true;
    try {
      const data = await apiFetch('api/mail.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'send_gift',
          recipient_name: recipientName,
          item_id: Number(item.id || item.item_id),
          quantity: qty,
          message,
        }),
      });
      closeModal('modal-shop-gift');
      await refreshCharacterHUD();
      refreshQuestBadge();
      showRpgAlert('ส่งของขวัญสำเร็จ!', data.message || `ส่งของขวัญให้ ${recipientName} ทางตู้จดหมายแล้ว!`, 'images/icon_gift.png');
    } catch (err) {
      showRpgAlert('ส่งของขวัญไม่สำเร็จ', err.message, 'images/icon_alert.png');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* =========================================================================
     10. GAME HALL, PVP ROOM & POLLING
     ========================================================================= */

  async function openGameHallModal() {
    openModal('modal-game-hall');
    await loadRoomList();
  }

  async function loadRoomList() {
    const container = document.getElementById('game-hall-list');
    if (!container) return;
    container.innerHTML = '<div style="text-align:center; padding:24px; color:var(--text-muted);">กำลังค้นหาห้องประลอง...</div>';
    try {
      const data = await apiFetch('api/room.php?action=list');
      const rooms = data.rooms || [];
      if (rooms.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:28px; color:var(--text-muted);">ยังไม่มีห้องว่าง กด "สร้างห้องประลอง" เพื่อเปิดศึกได้เลย!</div>';
        return;
      }
      container.innerHTML = '';
      rooms.forEach((rm) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:#141022; border:1.5px solid var(--border-iron); border-radius:6px; padding:10px 14px;';
        const mapLabel = (rm.map_id || rm.map) === 'desert_dunes' ? 'ทะเลทรายสุริยัน' : ((rm.map_id || rm.map) === 'ice_cavern' ? 'ถ้ำน้ำแข็งนิรันดร์' : 'ทุ่งหญ้าแห่งสายลม');
        const locked = Boolean(rm.has_password);
        row.innerHTML = `
          <div>
            <div style="font-weight:700; color:var(--text-gold);">${locked ? `${iconImg('icon_lock.png')} ` : ''}${escapeHtml(rm.name || `ห้อง #${rm.id}`)}</div>
            <div style="font-size:12px; color:var(--text-muted);">หัวหน้าห้อง: ${escapeHtml(rm.host_name || '-')} • ${mapLabel} • ผู้เล่น ${rm.player_count || 1}/2</div>
          </div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'rpg-btn rpg-btn-primary';
        btn.innerHTML = `${iconImg('icon_battle.png')} เข้าร่วม`;
        btn.onclick = () => joinRoomById(rm.id, locked);
        row.appendChild(btn);
        container.appendChild(row);
      });
    } catch (err) {
      container.innerHTML = `<div style="text-align:center; padding:24px; color:#ff8c9a;">ไม่สามารถโหลดห้องได้ (${escapeHtml(err.message)})</div>`;
    }
  }

  function openCreateRoomModal() {
    openModal('modal-create-room');
    if (typeof window.initRoomStageSelector === 'function') {
      window.initRoomStageSelector();
    }
  }

  async function submitCreateRoom() {
    const name = (document.getElementById('create-room-name')?.value || 'ห้องประลองเดือด').trim();
    const password = document.getElementById('create-room-password')?.value || '';
    const map = document.getElementById('create-room-map')?.value || 'grassland';

    try {
      const data = await apiFetch('api/room.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'create', name, password, map }),
      });
      closeModal('modal-create-room');
      closeModal('modal-game-hall');
      enterWaitingRoom(data.room || { id: data.room_id, name, map, host: LobbyState.character });
    } catch (err) {
      showRpgAlert('สร้างห้องไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  function joinRoomById(roomId, hasPassword) {
    if (hasPassword) {
      document.getElementById('join-room-target-id').value = roomId;
      document.getElementById('join-room-password-input').value = '';
      openModal('modal-join-password');
      return;
    }
    executeJoinRoom(roomId, '');
  }

  function confirmJoinPasswordRoom() {
    const roomId = document.getElementById('join-room-target-id').value;
    const pwd = document.getElementById('join-room-password-input').value;
    closeModal('modal-join-password');
    executeJoinRoom(roomId, pwd);
  }

  async function executeJoinRoom(roomId, password) {
    try {
      const data = await apiFetch('api/room.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'join', room_id: roomId, password }),
      });
      closeModal('modal-game-hall');
      enterWaitingRoom(data.room);
    } catch (err) {
      showRpgAlert('เข้าร่วมห้องไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  function enterWaitingRoom(room) {
    LobbyState.currentRoom = room;
    showScreen('screen-room');
    renderWaitingRoom(room);

    if (LobbyState.roomPollTimer) clearInterval(LobbyState.roomPollTimer);
    LobbyState.roomPollTimer = setInterval(pollWaitingRoom, 2000);
  }

  async function pollWaitingRoom() {
    if (!LobbyState.currentRoom?.id) return;
    try {
      const data = await apiFetch(`api/room.php?action=status&room_id=${LobbyState.currentRoom.id}`);
      if (!data.room) return;
      LobbyState.currentRoom = data.room;
      renderWaitingRoom(data.room);
      if (data.room.status === 'playing' || data.room.status === 'started') {
        clearInterval(LobbyState.roomPollTimer);
        LobbyState.roomPollTimer = null;
        launchBattleEngine(data.room);
      }
    } catch (e) {
      // Keep polling gently
    }
  }

  function renderWaitingRoom(room) {
    if (!room) return;
    document.getElementById('room-display-id').textContent = room.id || '---';
    document.getElementById('room-display-name').textContent = room.name || 'ห้องดวลเดือด';
    const mapKey = room.map_id || room.map || 'green_valley';
    const mapTitle = mapKey === 'desert_dunes' ? 'ทะเลทรายสุริยัน' : (mapKey === 'ice_cavern' ? 'ถ้ำน้ำแข็งนิรันดร์' : 'ทุ่งหญ้าแห่งสายลม');
    document.getElementById('room-display-map').innerHTML = `${iconImg('icon_map.png')} แผนที่: ${mapTitle}`;

    const host = room.host || LobbyState.character;
    const guest = room.guest || null;
    LobbyState.roomHost = host;
    LobbyState.roomGuest = guest;

    document.getElementById('room-host-name').textContent = host.name || 'Host';
    document.getElementById('room-host-meta').innerHTML = `${lvBadge(host.level || 1, 'sm')} <span>${iconImg('icon_battle.png')} พลังรบ ${host.combat_power || host.power || 100}</span>`;
    document.getElementById('room-host-weapon').textContent = `อาวุธ: ${host.weapon_name || 'อาวุธประจำกาย'}`;
    renderCharacterSprite(document.getElementById('room-host-canvas'), host, host.equipped || LobbyState.equipped);

    const guestCard = document.getElementById('room-guest-card');
    const guestCv = document.getElementById('room-guest-canvas');
    if (guest) {
      guestCard.classList.remove('empty');
      document.getElementById('room-guest-name').textContent = guest.name || 'ผู้ท้าชิง';
      document.getElementById('room-guest-meta').innerHTML = `${lvBadge(guest.level || 1, 'sm')} <span>${iconImg('icon_battle.png')} พลังรบ ${guest.combat_power || guest.power || 100}</span>`;
      document.getElementById('room-guest-weapon').textContent = `อาวุธ: ${guest.weapon_name || 'อาวุธประจำกาย'}`;
      renderCharacterSprite(guestCv, guest, guest.equipped || {});
      document.getElementById('room-status-hint').textContent = 'ผู้ท้าชิงพร้อมแล้ว! กดปุ่มเริ่มการแข่งขันได้เลย';
    } else {
      guestCard.classList.add('empty');
      document.getElementById('room-guest-name').textContent = 'รอผู้เล่นเข้าร่วม...';
      document.getElementById('room-guest-meta').textContent = '---';
      document.getElementById('room-guest-weapon').textContent = '---';
      guestCv.getContext('2d').clearRect(0, 0, guestCv.width, guestCv.height);
      document.getElementById('room-status-hint').textContent = 'รอผู้ท้าชิงเข้าสู่ห้องเพื่อเริ่มการแข่งขัน...';
    }

    const isHost = Number(host.id) === Number(LobbyState.character.id);
    document.getElementById('btn-start-match').style.display = isHost ? 'inline-flex' : 'none';
    document.getElementById('btn-toggle-ready').style.display = isHost ? 'none' : 'inline-flex';
  }

  async function leaveRoom() {
    if (LobbyState.roomPollTimer) {
      clearInterval(LobbyState.roomPollTimer);
      LobbyState.roomPollTimer = null;
    }
    if (LobbyState.currentRoom?.id) {
      try {
        await apiFetch('api/room.php', {
          method: 'POST',
          body: JSON.stringify({ action: 'leave', room_id: LobbyState.currentRoom.id }),
        });
      } catch (e) {}
    }
    LobbyState.currentRoom = null;
    showScreen('screen-lobby');
  }

  async function toggleRoomReady() {
    if (!LobbyState.currentRoom?.id) return;
    try {
      await apiFetch('api/room.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'ready', room_id: LobbyState.currentRoom.id }),
      });
      await pollWaitingRoom();
    } catch (err) {
      showRpgAlert('ผิดพลาด', err.message, 'images/icon_alert.png');
    }
  }

  async function startMatch() {
    if (!LobbyState.currentRoom?.id) return;
    try {
      const data = await apiFetch('api/room.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'start', room_id: LobbyState.currentRoom.id }),
      });
      launchBattleEngine(data.room || LobbyState.currentRoom);
    } catch (err) {
      showRpgAlert('เริ่มการแข่งขันไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  function launchBattleEngine(roomData) {
    showScreen('screen-game');
    if (typeof window.startPvPMatch === 'function') {
      window.startPvPMatch(roomData);
    } else if (typeof window.startGame === 'function') {
      window.startGame({ mode: 'pvp', room: roomData, character: LobbyState.character });
    }
  }

  function startSandboxGame() {
    closeModal('modal-game-hall');
    showScreen('screen-game');
    if (typeof window.startSandboxBattle === 'function') {
      window.startSandboxBattle(LobbyState.character, LobbyState.equipped);
    } else if (typeof window.startGame === 'function') {
      window.startGame({ mode: 'sandbox', character: LobbyState.character, equipped: LobbyState.equipped });
    } else {
      document.getElementById('hud-current-player').textContent = LobbyState.character.name || 'ผู้กล้า';
    }
  }

  /* =========================================================================
     10A. TEAM BATTLE ARENA (1v1 - 4v4) : BROWSER, WAITING ROOM, BOTS, CHAT
     ========================================================================= */

  const ArenaState = { roomId: 0, timer: null, qmTimer: null, qmSeconds: 0, since: 0, state: null, launcher: null, throwTarget: null, fxEffects: {}, seenThrows: new Set() };

  const ARENA_MAP_LABELS = {
    grassland: 'ทุ่งหญ้าแห่งสายลม',
    desert_dunes: 'ทะเลทรายสุริยัน',
    ice_cavern: 'ถ้ำน้ำแข็งนิรันดร์',
  };

  async function openArenaModal() {
    openModal('modal-arena');
    ArenaState.roomId = 0;
    ArenaState.state = null;
    document.getElementById('arena-browser').hidden = false;
    document.getElementById('arena-room').hidden = true;
    await arenaLoadRooms();
  }

  function arenaToggleCreate() {
    const panel = document.getElementById('arena-create-panel');
    if (panel) panel.hidden = !panel.hidden;
  }

  function renderArenaRoomsPage() {
    const list = document.getElementById('arena-room-list');
    const pager = document.getElementById('arena-room-pagination');
    if (!list) return;
    const rooms = LobbyState.arenaRooms || [];
    const ROOMS_PER_PAGE = 6;
    const totalPages = Math.max(1, Math.ceil(rooms.length / ROOMS_PER_PAGE));
    if (!LobbyState.arenaPage || LobbyState.arenaPage < 1) LobbyState.arenaPage = 1;
    if (LobbyState.arenaPage > totalPages) LobbyState.arenaPage = totalPages;

    if (pager) {
      pager.innerHTML = (typeof window.renderPaginationBar === 'function')
        ? window.renderPaginationBar(LobbyState.arenaPage, totalPages, 'setArenaRoomPage')
        : '';
    }
    if (!rooms.length) {
      list.innerHTML = '<div class="arena-empty">ยังไม่มีห้องเปิดอยู่ กด "สร้างห้อง" หรือ "จับคู่ด่วน" เพื่อเริ่มได้เลย</div>';
      return;
    }
    const startIdx = (LobbyState.arenaPage - 1) * ROOMS_PER_PAGE;
    const pageRooms = rooms.slice(startIdx, startIdx + ROOMS_PER_PAGE);
    list.innerHTML = `
      <table class="arena-room-table">
        <thead>
          <tr>
            <th>ชื่อห้อง / โหมด</th>
            <th>หัวหน้าห้อง (Leader)</th>
            <th>แผนที่</th>
            <th>ผู้เล่น</th>
            <th>สถานะ</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${pageRooms.map((r) => {
            const isPlaying = r.status !== 'waiting';
            const isFull = Number(r.players || 0) >= Number(r.capacity || 0);
            const blocked = isPlaying || isFull;
            const btnLabel = isPlaying ? 'กำลังสู้' : (isFull ? 'เต็ม' : 'เข้าร่วม');
            return `
            <tr>
              <td>
                ${r.has_password ? '<img src="images/icon_key.png" alt="" class="arena-mini-ico" onerror="this.style.display=\'none\'">' : ''}
                <strong>${escapeHtml(r.name)}</strong>
                <span class="arena-mode-chip">${escapeHtml(r.mode)}</span>
                <div style="font-size:10px;color:#94a3b8;">ห้อง #${r.id}</div>
              </td>
              <td><span style="color:#fde047;font-weight:700;">${escapeHtml(r.host_name || 'หัวหน้าห้อง')}</span></td>
              <td>${escapeHtml(ARENA_MAP_LABELS[r.map_id] || r.map_id)}</td>
              <td>${r.players}/${r.capacity}</td>
              <td><span class="arena-status-pill ${isPlaying ? 'busy' : 'ok'}">${isPlaying ? 'กำลังสู้' : 'รอผู้เล่น'}</span></td>
              <td style="text-align:right;"><button type="button" class="rpg-btn ${blocked ? 'rpg-btn-ghost' : 'rpg-btn-primary'}" ${blocked ? 'disabled style="opacity:0.55;cursor:not-allowed;"' : `onclick="arenaJoinRoom(${r.id}, ${r.has_password ? 'true' : 'false'})"`}>${btnLabel}</button></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;
  }

  function setArenaRoomPage(page) {
    LobbyState.arenaPage = Math.max(1, parseInt(page, 10) || 1);
    renderArenaRoomsPage();
  }

  async function arenaLoadRooms() {
    const list = document.getElementById('arena-room-list');
    if (!list) return;
    list.innerHTML = '<div class="arena-empty">กำลังค้นหาห้องประลอง...</div>';
    try {
      const data = await apiFetch('api/arena.php?action=list');
      LobbyState.arenaRooms = data.rooms || [];
      renderArenaRoomsPage();
    } catch (err) {
      list.innerHTML = `<div class="arena-empty">โหลดห้องไม่สำเร็จ: ${escapeHtml(err.message)}</div>`;
    }
  }

  async function arenaCreateRoom() {
    const mode = document.getElementById('arena-create-mode')?.value || '2v2';
    const name = (document.getElementById('arena-create-name')?.value || '').trim();
    const password = document.getElementById('arena-create-password')?.value || '';
    const map = document.getElementById('arena-create-map')?.value || 'grassland';
    try {
      const data = await apiFetch('api/arena.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'create', mode, name, password, map }),
      });
      arenaEnterRoom(data.state);
    } catch (err) {
      showRpgAlert('สร้างห้องไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  function arenaStopQuickMatchCountdown() {
    if (ArenaState.qmTimer) clearInterval(ArenaState.qmTimer);
    ArenaState.qmTimer = null;
    ArenaState.qmSeconds = 0;
    const el = document.getElementById('arena-qm-countdown');
    if (el) el.style.display = 'none';
  }

  function arenaStartQuickMatchCountdown(seconds = 10) {
    arenaStopQuickMatchCountdown();
    ArenaState.qmSeconds = Math.max(1, Number(seconds || 10));
    const el = document.getElementById('arena-qm-countdown');
    const renderCd = () => {
      if (!el) return;
      el.style.display = 'inline-flex';
      el.textContent = `จับคู่ด่วน: รอผู้เล่นอื่น ${ArenaState.qmSeconds}s (เติม AI อัตโนมัติเมื่อครบเวลา)`;
    };
    renderCd();
    ArenaState.qmTimer = setInterval(async () => {
      ArenaState.qmSeconds -= 1;
      if (ArenaState.qmSeconds <= 0) {
        arenaStopQuickMatchCountdown();
        if (ArenaState.roomId && ArenaState.state && ArenaState.state.is_leader && ArenaState.state.room.status === 'waiting') {
          try {
            const data = await apiFetch('api/arena.php', {
              method: 'POST',
              body: JSON.stringify({ action: 'start', room_id: ArenaState.roomId }),
            });
            ArenaState.state = data.state;
            arenaStopPoll();
            arenaLaunchBattle(data.state);
          } catch (_) {}
        }
        return;
      }
      renderCd();
    }, 1000);
  }

  async function arenaQuickMatch() {
    const mode = document.getElementById('arena-create-mode')?.value || '2v2';
    try {
      const data = await apiFetch('api/arena.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'quick_match', mode }),
      });
      arenaEnterRoom(data.state);
      if (data.quick_match || data.quick_match_countdown) {
        arenaStartQuickMatchCountdown(Number(data.quick_match_countdown || 10));
      }
    } catch (err) {
      showRpgAlert('จับคู่ไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function arenaJoinRoom(roomId, hasPassword) {
    let password = '';
    if (hasPassword) {
      password = (await showGamePrompt('ห้องมีรหัสผ่าน', 'ห้องนี้มีรหัสผ่าน กรุณากรอกรหัสผ่าน', '', 'password')) || '';
      if (!password) return;
    }
    try {
      const data = await apiFetch('api/arena.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'join', room_id: roomId, password }),
      });
      arenaEnterRoom(data.state);
    } catch (err) {
      showRpgAlert('เข้าร่วมห้องไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  function arenaEnterRoom(state) {
    if (!state) return;
    ArenaState.state = state;
    ArenaState.roomId = Number(state.room.id);
    ArenaState.since = 0;
    ArenaState.chat = [];
    ArenaState.fxEffects = {};
    ArenaState.seenThrows = new Set();
    ArenaState.throwTarget = null;
    arenaStopQuickMatchCountdown();
    document.getElementById('arena-browser').hidden = true;
    document.getElementById('arena-room').hidden = false;
    renderArenaRoom(state);
    if (ArenaState.timer) clearInterval(ArenaState.timer);
    ArenaState.timer = setInterval(arenaPoll, 2000);
  }

  async function arenaPoll() {
    if (!ArenaState.roomId) return;
    try {
      const data = await apiFetch(`api/arena.php?action=status&room_id=${ArenaState.roomId}&since=${ArenaState.since}`);
      if (data.chat && data.chat.length) {
        data.chat.forEach((m) => {
          ArenaState.chat.push(m);
          const mid = Number(m.id);
          ArenaState.since = Math.max(ArenaState.since, mid);
          if (m.kind === 'throw' && !ArenaState.seenThrows.has(mid)) {
            ArenaState.seenThrows.add(mid);
            const match = String(m.body || '').match(/^\[throw:(water|ash):(red|blue):(\d+)\]\s*(.*)$/);
            if (match) {
              arenaPlayThrowEffect(match[1], match[2], Number(match[3]), m.sender);
            }
          }
        });
        renderArenaChat();
      }
      ArenaState.state = data;
      renderArenaRoom(data);
      if (data.room && data.room.status === 'playing') {
        arenaStopPoll();
        arenaLaunchBattle(data);
      }
    } catch (_) {}
  }

  function arenaStopPoll() {
    if (ArenaState.timer) clearInterval(ArenaState.timer);
    ArenaState.timer = null;
    arenaStopQuickMatchCountdown();
  }

  function renderArenaChat() {
    const box = document.getElementById('arena-chat');
    if (!box) return;
    box.innerHTML = ArenaState.chat.map((m) => {
      const cleanBody = String(m.body || '').replace(/^\[throw:[^\]]+\]\s*/, '');
      return `<div class="arena-chat-line kind-${escapeHtml(m.kind || 'chat')}">
        <span class="who">${escapeHtml(m.sender || 'ระบบ')}</span>
        <span class="msg">${escapeHtml(cleanBody)}</span>
      </div>`;
    }).join('');
    box.scrollTop = box.scrollHeight;
  }

  function arenaSelectThrowTarget(team, slotIdx, name) {
    ArenaState.throwTarget = { team, slot: Number(slotIdx), name: name || 'เป้าหมาย' };
    document.querySelectorAll('.arena-slot.is-throw-target').forEach((el) => el.classList.remove('is-throw-target'));
    const card = document.querySelector(`.arena-slot[data-team="${team}"][data-slot="${slotIdx}"]`);
    if (card) card.classList.add('is-throw-target');
  }

  function arenaPlayThrowEffect(item, toTeam, toSlot, senderName) {
    const targetCard = document.querySelector(`.arena-slot[data-team="${toTeam}"][data-slot="${toSlot}"]`);
    if (!targetCard) return;
    let sourceCard = null;
    if (ArenaState.state && ArenaState.state.teams) {
      for (const t of ['red', 'blue']) {
        const f = (ArenaState.state.teams[t] || []).find((s) => s.name === senderName);
        if (f) {
          sourceCard = document.querySelector(`.arena-slot[data-team="${t}"][data-slot="${f.slot}"]`);
          break;
        }
      }
    }
    const endRect = targetCard.getBoundingClientRect();
    const startRect = sourceCard ? sourceCard.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight - 100, width: 40, height: 40 };
    const proj = document.createElement('div');
    proj.className = `arena-fly-proj ${item === 'ash' ? 'is-ash' : 'is-water'}`;
    proj.innerHTML = item === 'ash' ? '<img src="assets/ui/icons/ic_cancel.png" class="ui-icon ui-icon-sm" alt="">' : '<img src="assets/ui/icons/ic_potion.png" class="ui-icon ui-icon-sm" alt="">';
    const sx = startRect.left + startRect.width / 2;
    const sy = startRect.top + startRect.height / 2;
    const ex = endRect.left + endRect.width / 2;
    const ey = endRect.top + endRect.height / 2;
    proj.style.left = `${sx}px`;
    proj.style.top = `${sy}px`;
    document.body.appendChild(proj);
    requestAnimationFrame(() => {
      proj.style.transform = `translate(${ex - sx}px, ${ey - sy}px) scale(1.35) rotate(360deg)`;
    });
    setTimeout(() => {
      proj.remove();
      const key = `${toTeam}-${toSlot}`;
      ArenaState.fxEffects[key] = { type: item, expiresAt: Date.now() + 5000 };
      const freshCard = document.querySelector(`.arena-slot[data-team="${toTeam}"][data-slot="${toSlot}"]`);
      if (freshCard) {
        freshCard.classList.remove('arena-fx-water', 'arena-fx-ash');
        freshCard.classList.add(item === 'ash' ? 'arena-fx-ash' : 'arena-fx-water');
      }
      setTimeout(() => {
        const rec = ArenaState.fxEffects[key];
        if (rec && Date.now() >= rec.expiresAt) {
          delete ArenaState.fxEffects[key];
          const cur = document.querySelector(`.arena-slot[data-team="${toTeam}"][data-slot="${toSlot}"]`);
          if (cur) cur.classList.remove('arena-fx-water', 'arena-fx-ash');
        }
      }, 5050);
    }, 450);
  }

  function arenaSlotHtml(slot, team) {
    if (slot.kind === 'empty') {
      return `<div class="arena-slot empty" data-team="${team}" data-slot="${slot.slot}" onclick="arenaSwitchTeam('${team}')">
        <div class="arena-slot-empty-ico">+</div>
        <div class="arena-slot-name">ช่องว่าง</div>
        <div class="arena-slot-sub">คลิกเพื่อย้ายทีม</div>
      </div>`;
    }
    const isBot = slot.kind === 'bot';
    const readyBadge = slot.ready
      ? '<span class="arena-ready-pill">READY</span>'
      : '';
    const crown = slot.is_leader
      ? '<span class="arena-crown-pill" title="หัวหน้าห้อง">★</span>'
      : '';
    const botTag = isBot ? '<span class="arena-bot-tag">AI</span>' : '';
    const petHtml = slot.deployed_pet
      ? `<div class="arena-slot-pet" title="${escapeHtml(slot.deployed_pet.name)} Lv.${Number(slot.deployed_pet.level || 1)}">
           <canvas class="arena-slot-pet-canvas" id="arena-pet-${team}-${slot.slot}" width="40" height="40"></canvas>
           <span>Lv.${Number(slot.deployed_pet.level || 1)}</span>
         </div>`
      : '';
    const key = `${team}-${slot.slot}`;
    const fx = ArenaState.fxEffects[key];
    const fxCls = (fx && Date.now() < fx.expiresAt) ? (fx.type === 'ash' ? ' arena-fx-ash' : ' arena-fx-water') : '';
    const isSelected = ArenaState.throwTarget && ArenaState.throwTarget.team === team && Number(ArenaState.throwTarget.slot) === Number(slot.slot);
    return `<div class="arena-slot filled ${isBot ? 'is-bot' : ''}${fxCls}${isSelected ? ' is-throw-target' : ''}" data-team="${team}" data-slot="${slot.slot}" onclick="arenaSelectThrowTarget('${team}', ${slot.slot}, '${escapeHtml(slot.name || '-')}')">
      <div class="arena-slot-visuals">
        <canvas class="arena-slot-canvas" id="arena-cv-${team}-${slot.slot}" width="72" height="72"></canvas>
        ${petHtml}
      </div>
      ${crown}${readyBadge}
      <div class="arena-slot-name">${escapeHtml(slot.name || '-')}${botTag}</div>
      <div class="arena-slot-sub">${lvBadge(slot.level || 1, 'sm')} <span>FC ${Number(slot.combat_power || 0).toLocaleString()}</span></div>
      <div class="arena-slot-guild">${escapeHtml(slot.guild_name || 'ไม่มีสังกัด')}</div>
      ${(isBot && ArenaState.state && ArenaState.state.is_leader) ? `<button type="button" class="arena-slot-remove" onclick="event.stopPropagation(); arenaRemoveBot('${team}',${slot.slot})">×</button>` : ''}
    </div>`;
  }

  function renderArenaRoom(state) {
    if (!state || !state.room) return;
    document.getElementById('arena-room-name').textContent = state.room.name;
    document.getElementById('arena-room-mode').textContent = state.room.mode;
    document.getElementById('arena-room-meta').textContent =
      `ห้อง #${state.room.id} · ${ARENA_MAP_LABELS[state.room.map_id] || state.room.map_id} · สถานะ ${state.room.status === 'waiting' ? 'รอผู้เล่น' : 'กำลังต่อสู้'}`;

    ['red', 'blue'].forEach((team) => {
      const wrap = document.getElementById(`arena-${team}-slots`);
      if (!wrap) return;
      wrap.innerHTML = (state.teams[team] || []).map((slot) => arenaSlotHtml(slot, team)).join('');
      (state.teams[team] || []).forEach((slot) => {
        if (slot.kind === 'empty') return;
        const cv = document.getElementById(`arena-cv-${team}-${slot.slot}`);
        if (cv) renderCharacterSprite(cv, slot, slot.equipped || {});
        if (slot.deployed_pet && window.PetConfig && typeof window.PetConfig.drawPet === 'function') {
          const pcv = document.getElementById(`arena-pet-${team}-${slot.slot}`);
          if (pcv) {
            const pctx = pcv.getContext('2d');
            pctx.clearRect(0, 0, pcv.width, pcv.height);
            window.PetConfig.drawPet(pctx, slot.deployed_pet, 20, 22, 34, { row: 0, col: 0 });
          }
        }
      });
    });

    const readyBtn = document.getElementById('arena-ready-btn');
    const startBtn = document.getElementById('arena-start-btn');
    const mySlot = state.my_slot;
    let myReady = false;
    if (mySlot && state.teams[mySlot.team]) {
      const sl = state.teams[mySlot.team].find((x) => Number(x.slot) === Number(mySlot.slot));
      myReady = Boolean(sl && sl.ready);
    }
    if (readyBtn) {
      readyBtn.textContent = myReady ? 'ยกเลิกพร้อม (CANCEL)' : 'พร้อมรบ (READY)';
      readyBtn.classList.toggle('is-on', myReady);
    }
    if (startBtn) startBtn.style.display = state.is_leader ? 'inline-flex' : 'none';
    ['red', 'blue'].forEach((t) => {
      const b = document.getElementById(`arena-addbot-${t}`);
      if (b) b.style.display = state.is_leader ? 'inline-flex' : 'none';
    });
    renderArenaChat();
  }

  async function arenaSendChat() {
    const input = document.getElementById('arena-chat-input');
    const body = (input?.value || '').trim();
    if (!body || !ArenaState.roomId) return;
    input.value = '';
    try {
      await apiFetch('api/arena.php', { method: 'POST', body: JSON.stringify({ action: 'chat', room_id: ArenaState.roomId, body }) });
      await arenaPoll();
    } catch (err) {
      showRpgAlert('ส่งข้อความไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  async function arenaThrow(item) {
    if (!ArenaState.roomId || !ArenaState.state) return;
    let tgt = ArenaState.throwTarget;
    if (!tgt) {
      const myTeam = ArenaState.state.my_slot ? ArenaState.state.my_slot.team : 'red';
      const oppTeam = myTeam === 'red' ? 'blue' : 'red';
      const cand = (ArenaState.state.teams[oppTeam] || []).find((s) => s.kind !== 'empty')
        || (ArenaState.state.teams[myTeam] || []).find((s) => s.kind !== 'empty' && !s.is_me);
      if (!cand) return;
      tgt = { team: oppTeam, slot: Number(cand.slot), name: cand.name || 'เป้าหมาย' };
    }
    try {
      await apiFetch('api/arena.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'throw',
          room_id: ArenaState.roomId,
          item,
          target_team: tgt.team,
          target_slot: tgt.slot,
          target: tgt.name,
        }),
      });
      await arenaPoll();
    } catch (_) {}
  }

  async function arenaSwitchTeam(team) {
    if (!ArenaState.roomId) return;
    try {
      const data = await apiFetch('api/arena.php', { method: 'POST', body: JSON.stringify({ action: 'switch_team', room_id: ArenaState.roomId, team }) });
      ArenaState.state = data.state;
      renderArenaRoom(data.state);
    } catch (err) {
      showRpgAlert('ย้ายทีมไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  async function arenaAddBot(team) {
    if (!ArenaState.roomId) return;
    try {
      const data = await apiFetch('api/arena.php', { method: 'POST', body: JSON.stringify({ action: 'add_bot', room_id: ArenaState.roomId, team }) });
      ArenaState.state = data.state;
      renderArenaRoom(data.state);
      await arenaPoll();
    } catch (err) {
      showRpgAlert('เพิ่มบอทไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  async function arenaRemoveBot(team, slot) {
    if (!ArenaState.roomId) return;
    try {
      const data = await apiFetch('api/arena.php', { method: 'POST', body: JSON.stringify({ action: 'remove_bot', room_id: ArenaState.roomId, team, slot }) });
      ArenaState.state = data.state;
      renderArenaRoom(data.state);
    } catch (err) {
      showRpgAlert('เอาบอทออกไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  async function arenaToggleReady() {
    if (!ArenaState.roomId) return;
    try {
      const data = await apiFetch('api/arena.php', { method: 'POST', body: JSON.stringify({ action: 'ready', room_id: ArenaState.roomId }) });
      ArenaState.state = data.state;
      renderArenaRoom(data.state);
    } catch (err) {
      showRpgAlert('อัปเดตสถานะไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function arenaStartBattle() {
    if (!ArenaState.roomId) return;
    const ok = await showRpgConfirm('เริ่มการต่อสู้แบบทีม', 'หัวหน้าห้องจะเริ่มแมตช์ทันที ระบบจะเติมบอทในช่องว่างให้ครบทีม');
    if (!ok) return;
    try {
      const data = await apiFetch('api/arena.php', { method: 'POST', body: JSON.stringify({ action: 'start', room_id: ArenaState.roomId }) });
      ArenaState.state = data.state;
      arenaStopPoll();
      arenaLaunchBattle(data.state);
    } catch (err) {
      showRpgAlert('เริ่มการต่อสู้ไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  async function arenaLeaveRoom() {
    if (ArenaState.roomId) {
      try { await apiFetch('api/arena.php', { method: 'POST', body: JSON.stringify({ action: 'leave', room_id: ArenaState.roomId }) }); } catch (_) {}
    }
    arenaStopPoll();
    ArenaState.roomId = 0;
    ArenaState.state = null;
    document.getElementById('arena-room').hidden = true;
    document.getElementById('arena-browser').hidden = false;
    await arenaLoadRooms();
  }

  function arenaTeamPower(team) {
    return (team || []).reduce((sum, s) => sum + (s.kind === 'empty' ? 0 : Number(s.combat_power || 0)), 0);
  }

  function arenaLaunchBattle(state) {
    closeModal('modal-arena');
    const red = (state.teams.red || []).filter((s) => s.kind !== 'empty');
    const blue = (state.teams.blue || []).filter((s) => s.kind !== 'empty');
    const redPower = arenaTeamPower(red);
    const bluePower = arenaTeamPower(blue);
    const all = red.concat(blue);
    const mvp = all.slice().sort((a, b) => Number(b.combat_power || 0) - Number(a.combat_power || 0))[0];
    if (typeof window.startTeamBattle === 'function') {
      const myCharId = LobbyState.character ? Number(LobbyState.character.id || 0) : 0;
      const myUserId = LobbyState.character ? Number(LobbyState.character.user_id || myCharId) : myCharId;
      const normalizeSlot = (s) => {
        const isBotSlot = s.kind === 'bot' || Number(s.is_bot || 0) === 1 || Boolean(s.isBot);
        const charId = Number(s.char_id || s.user_id || 0);
        const isMe = !isBotSlot && myCharId > 0 && charId === myCharId;
        return {
          ...s,
          id: charId || s.id,
          char_id: charId || s.char_id,
          user_id: isMe ? (myUserId || charId) : (Number(s.user_id || 0) || charId),
          isBot: isBotSlot,
          isLocalPlayer: isMe,
          display_name: s.display_name || s.name || 'Unit',
          username: s.username || s.name || 'Unit',
        };
      };
      const normBlue = blue.map(normalizeSlot);
      const normRed = red.map(normalizeSlot);
      showScreen('screen-game');
      window.startTeamBattle({
        mode: state.room.mode || '2v2',
        mapId: state.room.map_id || 'grassland',
        battleRoomId: state.room.id,
        blueTeam: normBlue,
        redTeam: normRed,
        teams: { blue: normBlue, red: normRed },
        myId: myCharId,
        myUserId: myUserId || myCharId,
        onMatchEnd: (res) => {
          const redWin = res ? res.winnerTeam === 'red' : false;
          if (state.room && state.room.id) {
            apiFetch('api/arena.php', {
              method: 'POST',
              body: JSON.stringify({ action: 'finish', room_id: state.room.id }),
            }).catch(() => {});
          }
          ArenaState.roomId = 0;
          ArenaState.state = null;
          showScreen('screen-lobby');
          arenaShowResult(state, redWin, red, blue, redPower, bluePower, mvp);
        },
      });
      return;
    }
    showRpgAlert('ไม่สามารถเปิดสนามรบได้', 'กรุณารีเฟรชหน้าเว็บเพื่อโหลดระบบสนามรบล่าสุด', 'images/icon_alert.png');
  }

  function arenaShowResult(state, redWin, red, blue, redPower, bluePower, mvp) {
    const winTeam = redWin ? red : blue;
    const mySlot = state.my_slot;
    const iWon = mySlot ? (redWin ? mySlot.team === 'red' : mySlot.team === 'blue') : false;
    const gold = iWon ? 1200 + winTeam.length * 250 : 350;
    const prev = document.getElementById('arena-result-modal');
    if (prev) prev.remove();
    const wrap = document.createElement('div');
    wrap.id = 'arena-result-modal';
    wrap.className = 'modal-overlay';
    wrap.style.display = 'flex';
    wrap.innerHTML = `
      <div class="rpg-panel modal-box lg" style="max-width:720px;">
        <div class="modal-header">
          <div class="modal-title"><img src="assets/ui/arena/arena_banner_pvp.png" alt="" style="height:28px;image-rendering:pixelated;"> สรุปผล Team Battle</div>
          <button class="modal-close" onclick="document.getElementById('arena-result-modal').remove()">&times;</button>
        </div>
        <div class="modal-body">
          <div class="arena-result-head ${redWin ? 'win' : 'lose'}">
            <div class="arena-result-title">${iWon ? 'Victory! ทีมของคุณชนะ' : (redWin ? 'ทีมแดงชนะ' : 'ทีมน้ำเงินชนะ')}</div>
            <div class="arena-result-score">
              <span class="score-red">${redPower.toLocaleString()}</span>
              <span class="score-vs">VS</span>
              <span class="score-blue">${bluePower.toLocaleString()}</span>
            </div>
          </div>
          <div class="arena-result-grid">
            <div><span>โหมด</span><strong>${escapeHtml(state.room.mode)}</strong></div>
            <div><span>MVP</span><strong>${escapeHtml(mvp ? mvp.name : '-')} · FC ${Number(mvp ? mvp.combat_power : 0).toLocaleString()}</strong></div>
            <div><span>รางวัล</span><strong>${gold.toLocaleString()} เหรียญทอง</strong></div>
            <div><span>ผลรวมทีมแดง</span><strong>${red.length} คน</strong></div>
          </div>
          <div class="arena-result-note">โหมด Team Battle นี้ตัดสินผลจากพลังรวมของทั้งสองทีม และแสดงอันดับ MVP ตามพลังรบจริงของผู้เล่นบนเวที</div>
          <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:10px;">
            <button type="button" class="rpg-btn rpg-btn-ghost" onclick="document.getElementById('arena-result-modal').remove(); openArenaModal();">กลับโถงประลอง</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(wrap);
  }

  function selectBattleSkill(skillKey) {
    if (typeof window.activateBattleSkill === 'function') {
      window.activateBattleSkill(skillKey);
    } else if (typeof window.setBattleSkill === 'function') {
      window.setBattleSkill(skillKey);
    }
  }

  async function confirmExitBattle() {
    const eng = window.BoomZGame;
    const roomId = Number((eng && eng.battleRoomId) || ArenaState.roomId || 0);
    const units = (eng && Array.isArray(eng.teamUnits)) ? eng.teamUnits : [];
    const humanCount = units.filter((u) => u && !u.isBot).length;
    const teamMode = String((eng && eng.teamMode) || '').toLowerCase();
    const isBotOnly = !eng || eng.mode === 'sandbox' || Boolean(eng.dungeonMode) || (eng.mode === 'team' && humanCount <= 1);
    const isLargeTeam = !isBotOnly && (teamMode === '3v3' || teamMode === '4v4' || humanCount >= 5);

    let title = 'ออกจากการต่อสู้';
    let msg = 'ต้องการออกจากการต่อสู้ใช่หรือไม่? (ห้องจะถูกปิดทันที)';
    let exitMode = 'bot';
    if (!isBotOnly && isLargeTeam) {
      title = `ออกจากสนามรบ ${teamMode || 'ทีม'}`;
      msg = `ต้องการออกจากสนามรบ ${teamMode || 'ทีม'} ใช่หรือไม่? ตัวละครของคุณจะเปลี่ยนเป็นวิญญาณให้เพื่อนร่วมทีมสู้ต่อ`;
      exitMode = teamMode || '3v3';
    } else if (!isBotOnly) {
      const mLabel = (teamMode === '1v1' || teamMode === '2v2') ? teamMode : 'PvP';
      title = `ยอมแพ้และออกจากสนามรบ ${mLabel}`;
      msg = `หากออกจากสนามรบ ${mLabel} จะถือว่ายอมแพ้ทันที ยืนยันหรือไม่?`;
      exitMode = teamMode || '2v2';
    }

    const ok = await showRpgConfirm(title, msg);
    if (!ok) return;

    if (roomId > 0) {
      try {
        if (isBotOnly) {
          await apiFetch('api/arena.php', {
            method: 'POST',
            body: JSON.stringify({ action: 'delete_room', room_id: roomId }),
          });
        } else {
          await apiFetch('api/arena.php', {
            method: 'POST',
            body: JSON.stringify({ action: 'player_exit', room_id: roomId, mode: exitMode }),
          });
        }
      } catch (_) {}
      ArenaState.roomId = 0;
      ArenaState.state = null;
    }

    if (eng && typeof eng.destroy === 'function') eng.destroy();
    if (typeof window.stopBattle === 'function') window.stopBattle();
    showScreen('screen-lobby');
    if (!isBotOnly && !isLargeTeam) {
      showRpgAlert('พ่ายแพ้ (ยอมแพ้)', 'คุณออกจากสนามรบก่อนจบแมตช์ ระบบบันทึกผลเป็นแพ้', 'images/icon_alert.png');
    }
    refreshCharacterHUD();
  }

  /* =========================================================================
     10B. BATTLE OVER SCOREBOARD, WIN/LOSE CANVAS STAGE & 8-CARD LUCKY DRAW
     ========================================================================= */

  const BattleOverState = {
    summary: null,
    autoNextTimer: null,
    cardTimer: null,
    stageRaf: null,
    cardPicked: false,
    sparks: [],
    rainDrops: [],
  };

  function clearBattleOverTimers() {
    if (BattleOverState.autoNextTimer) {
      clearInterval(BattleOverState.autoNextTimer);
      BattleOverState.autoNextTimer = null;
    }
    if (BattleOverState.cardTimer) {
      clearInterval(BattleOverState.cardTimer);
      BattleOverState.cardTimer = null;
    }
    if (BattleOverState.stageRaf) {
      cancelAnimationFrame(BattleOverState.stageRaf);
      BattleOverState.stageRaf = null;
    }
  }

  function appendBattleOverLog(msg) {
    const feed = document.getElementById('go-log-feed');
    if (!feed) return;
    const line = document.createElement('div');
    line.textContent = msg;
    feed.appendChild(line);
    feed.scrollTop = feed.scrollHeight;
  }

  function startBattleOverStageAnim(summary) {
    const canvas = document.getElementById('go-stage-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isWin = Boolean(summary.isWin);
    const W = canvas.width;
    const H = canvas.height;
    let tick = 0;

    BattleOverState.sparks = Array.from({ length: 24 }, () => ({
      x: 110 + Math.random() * 190,
      y: 12 + Math.random() * 58,
      vx: (Math.random() - 0.5) * 1.4,
      vy: (Math.random() - 0.5) * 1.4,
      color: ['#f472b6', '#facc15', '#38bdf8', '#a78bfa', '#ffffff'][Math.floor(Math.random() * 5)],
      r: 1.5 + Math.random() * 2,
    }));

    BattleOverState.rainDrops = Array.from({ length: 48 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      len: 10 + Math.random() * 10,
      spd: 4.5 + Math.random() * 3.5,
    }));

    const drawFlower = (cx, cy, petalColor) => {
      ctx.fillStyle = '#15803d';
      ctx.fillRect(cx - 2, cy, 4, 14);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(cx - 7, cy + 5, 6, 4);
      ctx.fillRect(cx + 1, cy + 6, 6, 4);
      ctx.fillStyle = petalColor;
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    };

    const drawSlime = (cx, cy, bodyColor, shadeColor, wobble) => {
      ctx.save();
      ctx.translate(cx, cy + wobble);
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(-13, -12, 26, 18, 9);
      ctx.fill();
      ctx.fillStyle = shadeColor;
      ctx.fillRect(-10, 2, 20, 4);
      // Helmet crest
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-11, -15, 22, 4);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-2, -20, 4, 6);
      // Sad dizzy eyes
      ctx.fillStyle = '#111827';
      ctx.fillRect(-7, -6, 4, 2);
      ctx.fillRect(3, -6, 4, 2);
      ctx.restore();
    };

    const victoryPodiumImg = new Image();
    victoryPodiumImg.src = 'assets/ui/victory/victory_podium.png?v=1';
    const victoryPropsImg = new Image();
    victoryPropsImg.src = 'assets/ui/victory/victory_celebration_props.png?v=1';
    const defeatPodiumImg = new Image();
    defeatPodiumImg.src = 'assets/ui/victory/defeat_podium.png?v=1';

    function renderFrame() {
      tick++;
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = false;

      if (isWin) {
        // Real Hi-Bit Celebration Props (banners + fireworks)
        if (victoryPropsImg.complete && victoryPropsImg.naturalWidth > 0) {
          const pw = W * 0.96;
          const ph = Math.min(H * 0.92, pw * (victoryPropsImg.naturalHeight / victoryPropsImg.naturalWidth));
          ctx.drawImage(victoryPropsImg, (W - pw) / 2, Math.max(0, (H - ph) / 2 - 4), pw, ph);
        }

        // Real Hi-Bit Royal Podium centered under character
        if (victoryPodiumImg.complete && victoryPodiumImg.naturalWidth > 0) {
          const podH = Math.round(H * 0.72);
          const podW = Math.round(podH * (victoryPodiumImg.naturalWidth / victoryPodiumImg.naturalHeight));
          ctx.drawImage(victoryPodiumImg, Math.round((W - podW) / 2), Math.round(H - podH - 2), podW, podH);
        }

        // Subtle pixel sparkles
        BattleOverState.sparks.forEach((sp) => {
          sp.x += sp.vx;
          sp.y += sp.vy;
          if (sp.x < 80 || sp.x > W - 80 || sp.y < 6 || sp.y > H - 40) {
            sp.x = W / 2 + (Math.random() - 0.5) * 180;
            sp.y = 40 + Math.random() * 40;
          }
          ctx.fillStyle = sp.color;
          ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.r, sp.r);
        });

        // Player Avatar celebrating on Podium center
        if (window.PixelAuth && typeof window.PixelAuth.drawPixelAvatar === 'function') {
          const me = summary.me || {};
          window.PixelAuth.drawPixelAvatar(ctx, Math.round(W / 2), Math.round(H * 0.44), 2.55, {
            skin_color: me.skin_color || '#f1c27d',
            hair_color: me.hair_color || '#3b2f2f',
            hair_style: Number(me.hair_style || 1),
            gender: me.gender || 'male',
            class_type: me.class_type || 'gunner',
            fashion_body: me.fashion_body,
            fashion_head: me.fashion_head,
            fashion_weapon: me.fashion_weapon,
            facing: 1,
            equipped: me.equipped || {},
          }, tick * 1.4);
        }
      } else {
        // Real Hi-Bit Defeat Podium centered
        if (defeatPodiumImg.complete && defeatPodiumImg.naturalWidth > 0) {
          const podH = Math.round(H * 0.72);
          const podW = Math.round(podH * (defeatPodiumImg.naturalWidth / defeatPodiumImg.naturalHeight));
          ctx.drawImage(defeatPodiumImg, Math.round((W - podW) / 2), Math.round(H - podH - 2), podW, podH);
        }
        // Subtle rain drops
        ctx.lineWidth = 2;
        ctx.strokeRect(60, 134, 480, 18);

        // Dark rain cloud above defeated player
        const clX = 190 + Math.sin(tick * 0.02) * 4;
        ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
        ctx.beginPath();
        ctx.arc(clX - 24, 34, 18, 0, Math.PI * 2);
        ctx.arc(clX, 26, 24, 0, Math.PI * 2);
        ctx.arc(clX + 26, 35, 17, 0, Math.PI * 2);
        ctx.fill();

        // Drooping white flag next to player
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(132, 134);
        ctx.lineTo(124, 78);
        ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(124, 78);
        ctx.lineTo(148, 92 + Math.sin(tick * 0.04) * 2);
        ctx.lineTo(126, 100);
        ctx.closePath();
        ctx.fill();

        // Dimmed sad player avatar (no bounce, drooping slightly)
        ctx.save();
        ctx.globalAlpha = 0.84;
        if (window.PixelAuth && typeof window.PixelAuth.drawPixelAvatar === 'function') {
          const me = summary.me || {};
          window.PixelAuth.drawPixelAvatar(ctx, 195, 110, 2.35, {
            skin_color: me.skin_color || '#f1c27d',
            hair_color: me.hair_color || '#3b2f2f',
            hair_style: Number(me.hair_style || 1),
            gender: me.gender || 'male',
            class_type: me.class_type || 'gunner',
            fashion_body: me.fashion_body,
            fashion_head: me.fashion_head,
            fashion_weapon: me.fashion_weapon,
            facing: 1,
            equipped: me.equipped || {},
          }, 0);
        }
        ctx.restore();

        // Small teardrop / sweat drop on player forehead
        const tearY = 74 + ((tick * 0.4) % 12);
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.arc(214, tearY, 3, 0, Math.PI * 2);
        ctx.fill();

        // Victorious Opponent standing proudly on the right
        if (window.PixelAuth && typeof window.PixelAuth.drawPixelAvatar === 'function') {
          const opp = summary.opponent || {};
          window.PixelAuth.drawPixelAvatar(ctx, 445, 106, 2.35, {
            skin_color: opp.skin_color || '#f1c27d',
            hair_color: opp.hair_color || '#3b2f2f',
            hair_style: Number(opp.hair_style || 1),
            gender: opp.gender || 'male',
            class_type: opp.class_type || 'warrior',
            fashion_body: opp.fashion_body,
            fashion_head: opp.fashion_head,
            fashion_weapon: opp.fashion_weapon,
            facing: -1,
            equipped: opp.equipped || {},
          }, tick);
        }

        // Falling diagonal rain streaks across stage
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1.4;
        BattleOverState.rainDrops.forEach((rd) => {
          rd.x -= 1.2;
          rd.y += rd.spd;
          if (rd.y > H) {
            rd.y = -10;
            rd.x = Math.random() * (W + 40);
          }
          ctx.beginPath();
          ctx.moveTo(rd.x, rd.y);
          ctx.lineTo(rd.x - 3, rd.y + rd.len);
          ctx.stroke();
        });
      }

      BattleOverState.stageRaf = requestAnimationFrame(renderFrame);
    }

    BattleOverState.stageRaf = requestAnimationFrame(renderFrame);
  }

  function showBattleOverScreen(summary) {
    clearBattleOverTimers();
    BattleOverState.summary = summary;
    BattleOverState.cardPicked = false;

    const isWin = Boolean(summary.isWin);
    const screenEl = document.getElementById('screen-game-over');
    const board = document.getElementById('go-board-frame');
    if (screenEl) screenEl.classList.toggle('lose-backdrop', !isWin);
    if (board) {
      board.classList.toggle('theme-win', isWin);
      board.classList.toggle('theme-lose', !isWin);
    }

    const diffLabel = summary.difficulty === 'hard' ? 'Hard' : (summary.difficulty === 'easy' ? 'Easy' : 'Normal');
    const bannerImg = document.getElementById('go-banner-img');
    const titleEl = document.getElementById('gameover-title');
    const ribbonEl = document.getElementById('gameover-ribbon');
    if (bannerImg) {
      bannerImg.style.display = isWin ? '' : 'none';
      bannerImg.alt = isWin ? 'VICTORY' : 'DEFEAT';
    }
    if (titleEl) {
      titleEl.textContent = isWin ? 'VICTORY' : 'DEFEAT';
      titleEl.classList.toggle('fallback-visible', !isWin);
      titleEl.classList.toggle('defeat-banner', !isWin);
    }
    if (ribbonEl) {
      const modeName = summary.mode === 'pvp' ? 'PvP Colosseum Duel' : (summary.mode === 'team_battle' ? 'Team Battle Arena' : `PvE Dungeon [${diffLabel}]`);
      ribbonEl.textContent = isWin
        ? `${modeName} • ยินดีด้วย! ทีมของคุณพิชิตศึกสำเร็จ`
        : `${modeName} • น่าเสียดาย คุณพ่ายแพ้ในรอบนี้`;
    }

    const me = summary.me || {};
    const opp = summary.opponent || {};
    document.getElementById('go-col-me').textContent = me.display_name || 'You';
    document.getElementById('go-col-opp').textContent = opp.display_name || 'Opponent';
    document.getElementById('go-me-level').innerHTML = lvBadge(me.level || 1, 'sm');
    document.getElementById('go-opp-level').innerHTML = lvBadge(opp.level || 1, 'sm');
    document.getElementById('go-me-damage').textContent = Number(me.damage || 0).toLocaleString();
    document.getElementById('go-opp-damage').textContent = Number(opp.damage || 0).toLocaleString();
    document.getElementById('go-me-heal').textContent = Number(me.heal || 0).toLocaleString();
    document.getElementById('go-opp-heal').textContent = Number(opp.heal || 0).toLocaleString();
    document.getElementById('go-me-acc').textContent = `${Number(me.accuracy || 0)}%`;
    document.getElementById('go-opp-acc').textContent = `${Number(opp.accuracy || 0)}%`;
    document.getElementById('go-me-exp').textContent = `(+${Number(me.exp_gained || 0)})`;
    document.getElementById('go-opp-exp').textContent = `(+${Number(opp.exp_gained || 0)})`;
    document.getElementById('go-me-score').textContent = Number(me.score || 0).toLocaleString();
    document.getElementById('go-opp-score').textContent = Number(opp.score || 0).toLocaleString();

    const feed = document.getElementById('go-log-feed');
    if (feed) feed.innerHTML = '';
    appendBattleOverLog(isWin ? '[ระบบ] ชัยชนะอันงดงาม! จบการต่อสู้สำเร็จ' : '[ระบบ] น่าเสียดาย คุณพ่ายแพ้ในรอบนี้...');
    appendBattleOverLog(`[รางวัล] ได้รับ +${Number(me.exp_gained || 0)} EXP และ +${Number(me.coins_gained || 0)} เหรียญทอง`);
    if (summary.rewards && summary.rewards.leveled_up) {
      appendBattleOverLog(`[LEVEL UP] ยินดีด้วย! เลื่อนระดับเป็น Lv.${summary.rewards.level}`);
    }

    document.getElementById('go-stage-scoreboard').style.display = 'block';
    document.getElementById('go-stage-cards').style.display = 'none';
    document.getElementById('btn-go-next-cards').style.display = 'inline-flex';
    document.getElementById('btn-go-lobby').style.display = 'none';
    document.getElementById('btn-go-retry').style.display = 'none';

    let secLeft = 4;
    const secSpan = document.getElementById('go-auto-next-sec');
    if (secSpan) secSpan.textContent = String(secLeft);
    BattleOverState.autoNextTimer = setInterval(() => {
      secLeft -= 1;
      if (secSpan) secSpan.textContent = String(Math.max(0, secLeft));
      if (secLeft <= 0) {
        proceedToBattleCards();
      }
    }, 1000);

    showScreen('screen-game-over');
    startBattleOverStageAnim(summary);
  }

  function updateBattleOverRewards(data) {
    if (!BattleOverState.summary) return;
    if (data.draw_token) {
      BattleOverState.summary.drawToken = data.draw_token;
    }
    if (data.rewards) {
      BattleOverState.summary.rewards = data.rewards;
      const exp = Number(data.rewards.exp_gained || 0);
      const coins = Number(data.rewards.coins_gained || 0);
      BattleOverState.summary.me.exp_gained = exp;
      BattleOverState.summary.me.coins_gained = coins;
      const expEl = document.getElementById('go-me-exp');
      if (expEl) expEl.textContent = `(+${exp})`;
      if (data.rewards.leveled_up) {
        appendBattleOverLog(`[LEVEL UP] เลื่อนระดับเป็น Lv.${data.rewards.level}!`);
      }
    }
  }

  function proceedToBattleCards() {
    if (BattleOverState.autoNextTimer) {
      clearInterval(BattleOverState.autoNextTimer);
      BattleOverState.autoNextTimer = null;
    }
    const scoreboard = document.getElementById('go-stage-scoreboard');
    const cardsStage = document.getElementById('go-stage-cards');
    const nextBtn = document.getElementById('btn-go-next-cards');
    if (scoreboard) scoreboard.style.display = 'none';
    if (nextBtn) nextBtn.style.display = 'none';
    if (cardsStage) cardsStage.style.display = 'block';

    const summary = BattleOverState.summary || {};
    const promptEl = document.getElementById('go-card-prompt');
    if (promptEl) {
      promptEl.textContent = summary.isWin
        ? 'เลือกเปิดการ์ด 1 ใบ เพื่อสุ่มรับไอเทมทั่วไป (หินตีบวก / ยา / เหรียญทอง)!'
        : 'พ่ายแพ้ก็ไม่มือเปล่า! เลือกเปิดการ์ด 1 ใบเพื่อรับไอเทมปลอบใจ';
    }

    const grid = document.getElementById('go-cards-grid');
    if (grid) {
      grid.innerHTML = '';
      for (let i = 0; i < 8; i++) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'go-luck-card facedown';
        card.dataset.cardIdx = String(i);
        card.innerHTML = `
          <img src="images/icon_gift.png" class="go-card-chest" alt="Card">
          <div style="font-size:11px; font-weight:700; opacity:0.85;">ใบที่ ${i + 1}</div>
        `;
        card.onclick = () => pickBattleRewardCard(i);
        grid.appendChild(card);
      }
    }

    let sec = 10;
    const timerEl = document.getElementById('go-card-timer');
    if (timerEl) timerEl.textContent = String(sec);
    if (BattleOverState.cardTimer) clearInterval(BattleOverState.cardTimer);
    BattleOverState.cardTimer = setInterval(() => {
      sec -= 1;
      if (timerEl) timerEl.textContent = String(Math.max(0, sec));
      if (sec <= 0) {
        clearInterval(BattleOverState.cardTimer);
        BattleOverState.cardTimer = null;
        if (!BattleOverState.cardPicked) {
          pickBattleRewardCard(Math.floor(Math.random() * 8));
        }
      }
    }, 1000);
  }

  function renderRevealedCardFace(cardEl, cardData, isPicked) {
    cardEl.classList.remove('facedown');
    cardEl.classList.add('revealed', 'locked');
    if (isPicked) cardEl.classList.add('picked');
    const qtyLabel = cardData.kind === 'gold'
      ? `+${Number(cardData.qty || 0)} Gold`
      : `x${Number(cardData.qty || 1)}`;
    cardEl.innerHTML = `
      <img src="${escapeHtml(cardData.icon || 'images/icon_forge.png')}" class="go-card-chest" style="width:36px; height:36px;" alt="">
      <div class="go-card-name">${escapeHtml(cardData.name || 'รางวัล')}</div>
      <div class="go-card-qty">${escapeHtml(qtyLabel)}</div>
    `;
  }

  async function pickBattleRewardCard(cardIndex) {
    if (BattleOverState.cardPicked) return;
    BattleOverState.cardPicked = true;
    if (BattleOverState.cardTimer) {
      clearInterval(BattleOverState.cardTimer);
      BattleOverState.cardTimer = null;
    }

    const cards = Array.from(document.querySelectorAll('#go-cards-grid .go-luck-card'));
    cards.forEach((c) => {
      c.disabled = true;
      c.classList.add('locked');
    });

    const summary = BattleOverState.summary || {};
    if (summary.mode === 'sandbox' && !summary.drawToken && window.BoomZGame && window.BoomZGame.sandboxDrawToken) {
      summary.drawToken = window.BoomZGame.sandboxDrawToken;
    }

    try {
      let drawData = null;
      const attemptDraw = async () => apiFetch('api/game.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'battle_card_draw',
          mode: summary.mode || 'sandbox',
          session_id: summary.sessionId || null,
          draw_token: summary.drawToken || '',
          card_index: cardIndex,
        }),
      });

      try {
        drawData = await attemptDraw();
      } catch (firstErr) {
        if (summary.mode === 'sandbox') {
          await new Promise((r) => setTimeout(r, 350));
          if (window.BoomZGame && window.BoomZGame.sandboxDrawToken) {
            summary.drawToken = window.BoomZGame.sandboxDrawToken;
          }
          drawData = await attemptDraw();
        } else {
          throw firstErr;
        }
      }

      const allCards = drawData.all_cards || [];
      const picked = drawData.picked_reward || allCards[cardIndex];
      if (cards[cardIndex] && picked) {
        renderRevealedCardFace(cards[cardIndex], picked, true);
      }

      if (window.AudioEngine && typeof window.AudioEngine.play === 'function') {
        window.AudioEngine.play('success');
      }

      const qtyText = picked.kind === 'gold' ? `+${picked.qty} เหรียญทอง` : `${picked.name} x${picked.qty}`;
      appendBattleOverLog(`[การ์ดรางวัล] คุณได้รับ: ${qtyText}`);
      const timerEl = document.getElementById('go-card-timer');
      if (timerEl) timerEl.textContent = qtyText;

      setTimeout(() => {
        cards.forEach((c, idx) => {
          if (idx !== cardIndex && allCards[idx]) {
            renderRevealedCardFace(c, allCards[idx], false);
          }
        });
      }, 500);

      refreshCharacterHUD();
    } catch (err) {
      appendBattleOverLog(`[การ์ดรางวัล] ${err.message}`);
    }

    const lobbyBtn = document.getElementById('btn-go-lobby');
    const retryBtn = document.getElementById('btn-go-retry');
    if (lobbyBtn) lobbyBtn.style.display = 'inline-flex';
    if (retryBtn) {
      retryBtn.style.display = summary.mode === 'sandbox' ? 'inline-flex' : 'none';
    }
  }

  function exitBattleOverToLobby() {
    clearBattleOverTimers();
    if (typeof window.stopBattle === 'function') window.stopBattle();
    showScreen('screen-lobby');
    refreshCharacterHUD();
  }

  function retryBattleFromOver() {
    clearBattleOverTimers();
    startSandboxGame();
  }

  /* =========================================================================
     11. CITY BUILDING MODALS (PET, GUILD, MARRIAGE, RANKING, SPA, SETTINGS)
     ========================================================================= */

  let petAnimRaf = null;
  let petPanelState = { pets: [], selectedId: null, petBonus: null };

  function petSpeciesOf(pet) {
    if (!pet || !window.PetConfig) return null;
    return window.PetConfig.getSpeciesByCode(pet.pet_code || pet.code || '');
  }

  function petDisplayName(pet) {
    const sp = petSpeciesOf(pet);
    const stage = Math.max(1, Math.min(2, Number(pet.evolution_stage || 1)));
    const speciesName = sp ? (stage === 2 ? sp.nameT2 : sp.nameT1) : (pet.pet_name || pet.name || 'สัตว์เลี้ยง');
    return pet.nickname || speciesName;
  }

  function petStarsText(pet) {
    const n = Math.max(1, Math.min(5, Number(pet.stars || 1)));
    return '★'.repeat(n) + '☆'.repeat(5 - n);
  }

  function petBagItems(filterFn) {
    return (LobbyState.bag || []).filter(filterFn);
  }

  function petItemCode(item) {
    return String(item.code || '').toLowerCase();
  }

  function petItemQty(item) {
    return Math.max(1, Number(item.quantity || item.count || 1));
  }

  function renderPetModal() {
    const body = document.getElementById('pet-modal-body');
    if (!body) return;
    const pets = petPanelState.pets || [];
    const selected = pets.find((p) => Number(p.id) === Number(petPanelState.selectedId)) || pets.find((p) => Number(p.is_deployed) === 1) || pets[0] || null;
    if (selected) petPanelState.selectedId = selected.id;
    const sp = petSpeciesOf(selected);
    const stage = selected ? Math.max(1, Math.min(2, Number(selected.evolution_stage || 1))) : 1;
    const bonus = selected ? (selected.bonus || {}) : {};
    const expNext = Math.max(1, Number(selected ? selected.exp_next : 1));
    const expPct = selected ? Math.min(100, Math.round((Number(selected.exp || 0) / expNext) * 100)) : 0;
    const canEvolve = Boolean(selected && stage < 2 && Number(selected.level || 0) >= 15);
    const evoStone = petBagItems((i) => petItemCode(i) === 'pet_evo_stone').reduce((s, i) => s + petItemQty(i), 0);
    const passive = sp
      ? sp.passive
      : {
          name: (selected && selected.skill_name) ? selected.skill_name : 'พลังคู่ใจ',
          desc: (selected && selected.skill_desc) ? selected.skill_desc : 'ช่วยเพิ่มพลังต่อสู้และค่าสเตตัสให้เจ้าของ',
        };
    const activeName = sp
      ? sp.active.name
      : ((selected && selected.skill_name) ? `${selected.skill_name} (Active)` : 'ปลดปล่อยพลังสัตว์เลี้ยง');
    const activeDesc = sp && selected
      ? (stage === 2 ? sp.active.descT2 : sp.active.descT1)
      : ((selected && selected.skill_desc) ? selected.skill_desc : 'กดใช้ในฉากต่อสู้เพื่อเสริมพลังให้เจ้าของ');
    const gearRows = [
      { slot: 'claw', label: 'กรงเล็บ', code: 'pet_gear_claw', equipKey: 'equip_claw', bonus: '+ATK' },
      { slot: 'armor', label: 'เกราะ', code: 'pet_gear_armor', equipKey: 'equip_armor', bonus: '+HP / +DEF' },
      { slot: 'collar', label: 'ปลอกคอ', code: 'pet_gear_collar', equipKey: 'equip_collar', bonus: '+AGI / +LUK' },
    ];
    const foodItems = petBagItems((i) => /^pet_food_/.test(petItemCode(i)));
    const gearItems = petBagItems((i) => /^pet_gear_/.test(petItemCode(i)));
    const gearSlotForCode = (code) => (code.indexOf('pet_gear_claw') === 0 ? 'claw' : (code.indexOf('pet_gear_armor') === 0 ? 'armor' : 'collar'));

    const petFc = Math.round(
      Number(bonus.hp || 0) * 0.5 +
      Number(bonus.atk || 0) * 8 +
      Number(bonus.def || 0) * 6 +
      Number(bonus.agi || 0) * 6 +
      Number(bonus.luk || 0) * 5
    );

    body.innerHTML = `
      <div class="pet-layout-2col">
        <!-- Left (42%): 4 Pet Slots + Showcase Stage + 3 Gear Sockets + EXP + Actions -->
        <div class="pet-left-col">
          <div class="pet-slot-tabs">
            ${[0, 1, 2, 3].map((idx) => {
              const p = pets[idx];
              if (!p) return `<div class="pet-slot-tab is-empty">ว่าง</div>`;
              const isSel = Number(p.id) === Number(petPanelState.selectedId);
              const isDep = Number(p.is_deployed) === 1;
              return `
                <button type="button" class="pet-slot-tab ${isSel ? 'active' : ''}" onclick="petSelectSlot(${Number(p.id)})">
                  <span class="pet-tab-name">${escapeHtml(petDisplayName(p))}</span>
                  <span class="pet-tab-meta">Lv.${Number(p.level || 1)}${isDep ? ' <b class="pet-dep-pill">ออกรบ</b>' : ''}</span>
                </button>`;
            }).join('')}
          </div>

          <div class="pet-showcase-stage">
            <div class="pet-magic-ring"></div>
            <canvas id="pet-preview-cv" width="128" height="128"></canvas>
            <div class="pet-name-row">
              <strong class="pet-name-gold">${selected ? escapeHtml(petDisplayName(selected)) : 'ยังไม่มีสัตว์เลี้ยง'}</strong>
              ${selected ? `<button type="button" class="pet-edit-btn" onclick="petRename(${Number(selected.id)})" title="แก้ชื่อ"><img src="assets/ui/icons/ic_admin_edit.png" alt=""></button>` : ''}
            </div>
            <div class="pet-stars-fc">
              <span class="pet-stars">${selected ? petStarsText(selected) : ''}</span>
              <span class="pet-fc-tag"><img src="assets/ui/icons/ic_fc_power.png" alt=""> FC +${petFc.toLocaleString()}</span>
            </div>
          </div>

          <div class="pet-gear-row">
            ${gearRows.map((g) => {
              const equipped = selected && Number(selected[g.equipKey] || 0) > 0;
              const gIcon = g.slot === 'claw' ? 'ic_stat_atk.png' : (g.slot === 'armor' ? 'ic_stat_def.png' : 'ic_stat_luk.png');
              return `
                <button type="button" class="pet-gear-socket ${equipped ? 'is-equipped' : ''}" onclick="petEquipGear('${g.slot}', ${selected ? Number(selected.id) : 0}, ${equipped ? 'true' : 'false'})" title="${g.label} ${g.bonus}">
                  <img src="assets/ui/icons/${gIcon}" alt="">
                  <span>${g.label}</span>
                  <small>${equipped ? 'สวมอยู่' : g.bonus}</small>
                </button>`;
            }).join('')}
          </div>

          <div class="pet-exp-block">
            <div class="pet-exp-track"><div class="pet-exp-fill" style="width:${expPct}%;"></div></div>
            <div class="pet-exp-text">EXP ${selected ? Number(selected.exp || 0).toLocaleString() : 0} / ${expNext.toLocaleString()} • Lv.${selected ? Number(selected.level || 0) : 0}</div>
          </div>

          <div class="pet-action-pair">
            <button type="button" class="pet-btn-gold" ${selected ? '' : 'disabled'} onclick="petDeploy(${selected ? Number(selected.id) : 0})">
              ${selected && Number(selected.is_deployed) === 1 ? 'พักผ่อน (Rest)' : 'ออกรบ (Deploy)'}
            </button>
            <button type="button" class="pet-btn-emerald" ${selected ? '' : 'disabled'} onclick="petEvolve(${selected ? Number(selected.id) : 0})">
              วิวัฒนาการ${stage >= 2 ? ' (MAX)' : ' (Evolve)'}
            </button>
          </div>
        </div>

        <!-- Right (58%): Bonus Stats + Skills + Food & Gear Grid -->
        <div class="pet-right-col">
          <div class="pet-card-box pet-bonus-box">
            <div class="pet-box-title"><img src="assets/ui/icons/ic_fc_power.png" alt=""> โบนัสสเตตัสที่ส่งให้ตัวละคร</div>
            <div class="pet-bonus-strip">
              <span><img src="assets/ui/icons/ic_stat_hp.png" alt=""> HP <b>+${Number(bonus.hp || 0).toLocaleString()}</b></span>
              <span><img src="assets/ui/icons/ic_stat_atk.png" alt=""> ATK <b>+${Number(bonus.atk || 0).toLocaleString()}</b></span>
              <span><img src="assets/ui/icons/ic_stat_def.png" alt=""> DEF <b>+${Number(bonus.def || 0).toLocaleString()}</b></span>
              <span><img src="assets/ui/icons/ic_stat_agi.png" alt=""> AGI <b>+${Number(bonus.agi || 0).toLocaleString()}</b></span>
              <span><img src="assets/ui/icons/ic_stat_luk.png" alt=""> LUK <b>+${Number(bonus.luk || 0).toLocaleString()}</b></span>
            </div>
          </div>

          <div class="pet-card-box pet-skills-box">
            <div class="pet-box-title"><img src="assets/ui/icons/ic_crown.png" alt=""> สกิลติดตัว &amp; สกิลต่อสู้</div>
            <div class="pet-skill-grid">
              <div class="pet-skill-item">
                <div class="pet-skill-head"><img src="assets/ui/icons/ic_stat_def.png" alt=""> <strong>${escapeHtml(passive.name)}</strong> <small>Passive</small></div>
                <div class="pet-skill-desc">${escapeHtml(passive.desc || '')}</div>
              </div>
              <div class="pet-skill-item">
                <div class="pet-skill-head"><img src="assets/ui/icons/ic_stat_atk.png" alt=""> <strong>${escapeHtml(activeName)}</strong> <small>Active</small></div>
                <div class="pet-skill-desc">${escapeHtml(activeDesc || '')}</div>
              </div>
            </div>
          </div>

          <div class="pet-card-box pet-pantry-box">
            <div class="pet-box-head-row">
              <div class="pet-box-title"><img src="assets/ui/icons/ic_bag.png" alt=""> คลังอาหาร &amp; อุปกรณ์สัตว์เลี้ยง (หินวิวัฒนาการ ×${evoStone})</div>
              <button type="button" class="pet-quick-feed-btn" ${selected ? '' : 'disabled'} onclick="petFeedSelected()">ให้อาหารด่วน</button>
            </div>
            <div class="pet-pantry-grid">
              ${foodItems.map((i) => `
                <div class="pet-pantry-card">
                  <div class="pet-pantry-info">
                    <strong>${escapeHtml(i.name || petItemCode(i))}</strong>
                    <small>คงเหลือ ×${petItemQty(i)}</small>
                  </div>
                  <button type="button" class="pet-feed-btn" ${selected ? '' : 'disabled'} onclick="petFeed(${selected ? Number(selected.id) : 0}, '${escapeHtml(petItemCode(i))}')">ให้อาหาร</button>
                </div>`).join('')}
              ${gearItems.map((i) => `
                <div class="pet-pantry-card is-gear">
                  <div class="pet-pantry-info">
                    <strong>${escapeHtml(i.name || petItemCode(i))}</strong>
                    <small>คงเหลือ ×${petItemQty(i)}</small>
                  </div>
                  <button type="button" class="pet-equip-btn" ${selected ? '' : 'disabled'} onclick="petEquipGear('${gearSlotForCode(petItemCode(i))}', ${selected ? Number(selected.id) : 0}, false)">สวมใส่</button>
                </div>`).join('')}
              ${(!foodItems.length && !gearItems.length) ? '<div class="pet-pantry-empty">ยังไม่มีอาหารหรืออุปกรณ์สัตว์เลี้ยงในกระเป๋า — หาซื้อได้ที่ร้านค้า</div>' : ''}
            </div>
          </div>
        </div>
      </div>
    `;

    const cv = document.getElementById('pet-preview-cv');
    if (cv && selected && window.PetConfig) {
      if (petAnimRaf) cancelAnimationFrame(petAnimRaf);
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const draw = () => {
        if (!document.getElementById('pet-preview-cv')) return;
        ctx.clearRect(0, 0, cv.width, cv.height);
        const bob = Math.round(Math.sin(performance.now() / 280) * 3);
        window.PetConfig.drawPet(ctx, selected, 64, 108 + bob, 98, {
          flip: false,
        });
        petAnimRaf = requestAnimationFrame(draw);
      };
      draw();
    }
  }

  async function loadPets(forceRender = true) {
    const data = await apiFetch('api/pet.php?action=get_pets');
    const pets = Array.isArray(data.pets) ? data.pets : [];
    petPanelState.pets = pets;
    petPanelState.petBonus = data.pet_bonus || null;
    LobbyState.pets = pets;
    const active = pets.find((p) => Number(p.is_deployed) === 1) || null;
    LobbyState.activePet = active;
    LobbyState.deployed_pet = active;
    if (active) LobbyState.selectedPetId = active.id;
    if (forceRender) renderPetModal();
    return data;
  }

  async function petAction(action, payload, successText) {
    try {
      const data = await apiFetch(`api/pet.php?action=${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || {}),
      });
      if (successText || data.message) showRpgAlert('สัตว์เลี้ยง', successText || data.message, 'images/icon_pet.png');
      await refreshCharacterHUD();
      await loadPets(true);
      return data;
    } catch (e) {
      showRpgAlert('สัตว์เลี้ยง', e.message || 'ทำรายการสัตว์เลี้ยงไม่สำเร็จ', 'images/icon_alert.png');
      return null;
    }
  }

  function petSelectSlot(petId) {
    petPanelState.selectedId = petId;
    LobbyState.selectedPetId = petId;
    renderPetModal();
  }

  function petFeedSelected() {
    const pet = (petPanelState.pets || []).find((p) => Number(p.id) === Number(petPanelState.selectedId));
    if (!pet) return;
    const berry = petBagItems((i) => petItemCode(i) === 'pet_food_berry')[0];
    const cake = petBagItems((i) => petItemCode(i) === 'pet_food_cake')[0];
    const code = berry ? 'pet_food_berry' : (cake ? 'pet_food_cake' : '');
    if (!code) {
      showRpgAlert('สัตว์เลี้ยง', 'ไม่มีอาหารสัตว์เลี้ยงในกระเป๋า', 'images/icon_alert.png');
      return;
    }
    petFeed(pet.id, code);
  }

  function petFeed(petId, foodCode) {
    return petAction('feed_pet', { pet_id: petId, char_pet_id: petId, food_code: foodCode, qty: 1 }, 'ให้อาหารสัตว์เลี้ยงสำเร็จ');
  }

  function petDeploy(petId) {
    const pet = (petPanelState.pets || []).find((p) => Number(p.id) === Number(petId));
    if (!pet) return;
    const undeploy = Number(pet.is_deployed) === 1;
    return petAction('deploy_pet', { pet_id: petId, char_pet_id: petId, undeploy: undeploy ? 1 : 0 }, undeploy ? 'พักสัตว์เลี้ยงเรียบร้อย' : 'นำสัตว์เลี้ยงออกรบเรียบร้อย');
  }

  function petEvolve(petId) {
    return petAction('evolve_pet', { pet_id: petId, char_pet_id: petId }, 'วิวัฒนาการสัตว์เลี้ยงสำเร็จ');
  }

  function petEquipGear(slot, petId, unequip) {
    if (!petId) {
      showRpgAlert('สัตว์เลี้ยง', 'กรุณาเลือกสัตว์เลี้ยงก่อนสวมอุปกรณ์', 'images/icon_alert.png');
      return null;
    }
    return petAction('equip_pet_gear', { pet_id: petId, char_pet_id: petId, slot, unequip: unequip ? 1 : 0 }, unequip ? 'ถอดอุปกรณ์สัตว์เลี้ยงเรียบร้อย' : 'สวมอุปกรณ์สัตว์เลี้ยงเรียบร้อย');
  }

  async function petRename(petId) {
    const pet = (petPanelState.pets || []).find((p) => Number(p.id) === Number(petId));
    if (!pet) return;
    const name = await showGamePrompt('เปลี่ยนชื่อเล่นสัตว์เลี้ยง', 'ชื่อเล่นสัตว์เลี้ยง:', pet.nickname || petDisplayName(pet));
    if (!name || !String(name).trim()) return;
    await petAction('rename_pet', { pet_id: petId, char_pet_id: petId, nickname: String(name).trim() }, 'เปลี่ยนชื่อสัตว์เลี้ยงเรียบร้อย');
  }

  function selectPetSkill() {
    const eng = window.BoomZGame;
    let skillId = null;
    if (eng) {
      const me = typeof eng._me === 'function' ? eng._me() : null;
      if (me && typeof eng._activePetSkillId === 'function') skillId = eng._activePetSkillId(me);
      if (!skillId && me && me.deployed_pet && window.PetConfig) {
        const sp = window.PetConfig.getSpeciesByCode(me.deployed_pet.pet_code || me.deployed_pet.code || '');
        skillId = sp && sp.active ? sp.active.id : null;
      }
    }
    if (!skillId) {
      if (typeof window.showRpgAlert === 'function') showRpgAlert('สัตว์เลี้ยง', 'ยังไม่มีสัตว์เลี้ยงออกรบ กรุณาตั้งค่าสัตว์เลี้ยงในบ้านสัตว์เลี้ยงก่อน', 'images/icon_alert.png');
      return;
    }
    if (typeof window.activateBattleSkill === 'function') window.activateBattleSkill(skillId);
  }

  async function openPetModal() {
    openModal('modal-pet');
    const body = document.getElementById('pet-modal-body');
    if (body) body.innerHTML = '<div style="color:var(--text-muted); padding:16px;">กำลังโหลดสัตว์เลี้ยง…</div>';
    try {
      await loadPets(true);
    } catch (e) {
      if (body) body.innerHTML = `<div style="color:#fca5a5; padding:16px;">${escapeHtml(e.message || 'โหลดข้อมูลสัตว์เลี้ยงไม่สำเร็จ')}</div>`;
    }
  }


  const GuildHallState = { data: null, tab: 'info' };

  async function openGuildModal() {
    openModal('modal-guild');
    await loadGuildHall();
  }

  async function loadGuildHall() {
    const body = document.getElementById('guild-modal-body');
    if (!body) return;
    body.innerHTML = '<div style="text-align:center; padding:24px; color:var(--text-muted);">กำลังโหลดหอเกียรติยศกิลด์...</div>';
    try {
      GuildHallState.data = await apiFetch('api/guild.php?action=overview');
      renderGuildHall();
    } catch (err) {
      body.innerHTML = `<div style="text-align:center; padding:24px; color:#ff8c9a;">โหลดข้อมูลกิลด์ไม่สำเร็จ: ${escapeHtml(err.message)}</div>`;
    }
  }

  function guildSwitchTab(tab) {
    GuildHallState.tab = tab;
    renderGuildHall();
  }

  function renderGuildHall() {
    const body = document.getElementById('guild-modal-body');
    const d = GuildHallState.data;
    if (!body || !d) return;

    if (!d.guild) {
      const invitesHtml = (d.my_invites || []).length ? `
        <div class="guild-section-title" style="margin-top:14px;">คำเชิญเข้ากิลด์ถึงคุณ</div>
        <div class="guild-member-list">${(d.my_invites || []).map((inv) => `
          <div class="guild-member-row">
            <span class="gm-name">${escapeHtml(inv.guild_name)} [${escapeHtml(inv.tag)}]</span>
            <span class="gm-meta">Lv.${inv.level} · เชิญโดย ${escapeHtml(inv.inviter_name)}</span>
            <div style="display:flex; gap:6px;">
              <button type="button" class="rpg-btn rpg-btn-emerald" style="padding:3px 10px; font-size:11px;" onclick="guildRespondInvite(${inv.id}, true)">ตอบรับ</button>
              <button type="button" class="rpg-btn rpg-btn-ghost" style="padding:3px 10px; font-size:11px;" onclick="guildRespondInvite(${inv.id}, false)">ปฏิเสธ</button>
            </div>
          </div>`).join('')}</div>` : '';

      const publicHtml = (d.public_guilds || []).map((pg) => `
        <div class="guild-member-row">
          <img src="${pg.emblem}" alt="" class="gwr-emblem" style="width:28px;height:28px;">
          <span class="gm-name">${escapeHtml(pg.name)} <span class="guild-tag">[${escapeHtml(pg.tag)}]</span></span>
          <span class="gm-meta">Lv.${pg.level} · สมาชิก ${pg.member_count}</span>
          <button type="button" class="rpg-btn ${pg.applied ? 'rpg-btn-ghost' : 'rpg-btn-azure'}" style="padding:4px 10px; font-size:11px;" ${pg.applied ? 'disabled' : `onclick="guildApply(${pg.id})"`}>
            ${pg.applied ? 'ส่งคำขอแล้ว' : 'สมัครเข้ากิลด์ (Apply)'}
          </button>
        </div>`).join('') || '<div class="guild-empty-sub">ยังไม่มีกิลด์ในเซิร์ฟเวอร์</div>';

      body.innerHTML = `
        <div class="guild-empty">
          <div class="guild-empty-title">คุณยังไม่มีสังกัดกิลด์</div>
          <div class="guild-empty-sub">ก่อตั้งกิลด์ใหม่ด้วย 2,000 เหรียญทอง หรือเลือกสมัครเข้ากิลด์ด้านล่าง</div>
          <div style="display:flex; gap:8px; justify-content:center; margin-top:10px; flex-wrap:wrap;">
            <input id="guild-create-name" type="text" class="rpg-input" maxlength="40" placeholder="ตั้งชื่อกิลด์ใหม่" style="max-width:260px;">
            <button type="button" class="rpg-btn rpg-btn-gold" onclick="createOrJoinGuild()">ก่อตั้งกิลด์</button>
          </div>
        </div>
        ${invitesHtml}
        <div class="guild-section-title" style="margin-top:14px;">รายชื่อกิลด์เปิดรับสมัคร</div>
        <div class="guild-member-list" style="max-height:220px; overflow-y:auto;">${publicHtml}</div>`;
      return;
    }

    const g = d.guild;
    const isManager = g.is_leader || g.my_role === 'officer';
    if (!GuildHallState.memberPage) GuildHallState.memberPage = 1;
    const memberListAll = Array.isArray(d.members) ? d.members : [];
    const totalFc = memberListAll.reduce((acc, m) => acc + Number(m.fc || 0), 0);
    const leaderRow = memberListAll.find((m) => m.role === 'leader') || memberListAll[0] || { name: '-', level: g.level || 1 };
    const maxMembers = Number(g.max_members || 50);
    const pageSize = 6;
    const totalPages = Math.max(1, Math.ceil(memberListAll.length / pageSize));
    if (GuildHallState.memberPage > totalPages) GuildHallState.memberPage = totalPages;
    const pageMembers = memberListAll.slice((GuildHallState.memberPage - 1) * pageSize, GuildHallState.memberPage * pageSize);
    const onlineCount = memberListAll.filter((m) => Number(m.is_online || 0) === 1).length || Math.max(1, Math.min(memberListAll.length, 1));

    if (GuildHallState.tab === 'info') GuildHallState.tab = 'members';
    const tabs = [
      { key: 'members', label: 'สมาชิกกิลด์', icon: 'images/icon_guild.png' },
      { key: 'war', label: 'สงครามกิลด์', icon: 'images/icon_battle.png' },
      { key: 'shop', label: 'ร้านค้ากิลด์', icon: 'images/icon_shop.png' },
      { key: 'vault', label: 'คลังกิลด์', icon: 'images/icon_inventory.png' },
    ];
    const tabBar = `<div class="guild-tabs">${tabs.map((t) => `
      <button type="button" class="guild-tab ${GuildHallState.tab === t.key ? 'active' : ''}" onclick="guildSwitchTab('${t.key}')">
        <img src="${t.icon}" alt="" class="guild-tab-ico"> <span>${t.label}</span>
      </button>`).join('')}</div>`;

    const pct = Math.min(100, Math.round((Number(g.exp || 0) % Math.max(1, Number(g.exp_next || 1))) / Math.max(1, Number(g.exp_next || 1)) * 100));

    let rightContent = '';
    if (GuildHallState.tab === 'members') {
      const rows = pageMembers.map((m, i) => {
        const idx = (GuildHallState.memberPage - 1) * pageSize + i + 1;
        const roleLabel = m.role === 'leader' ? 'หัวหน้ากิลด์' : (m.role === 'officer' ? 'รองหัวหน้า' : 'สมาชิก');
        const rankIco = idx === 1 ? 'images/icon_trophy.png' : (m.role === 'officer' ? 'images/icon_star.png' : 'images/icon_shield.png');
        return `<tr class="${m.role === 'leader' ? 'is-leader' : ''}">
          <td><img src="${rankIco}" alt="" class="guild-token-ico"> ${idx}</td>
          <td class="gm-name">${escapeHtml(m.name)}</td>
          <td><span class="gm-role role-${escapeHtml(m.role)}">${roleLabel}</span></td>
          <td>${lvBadge(m.level || 1, 'sm')}</td>
          <td>${Number(m.fc || 0).toLocaleString()}</td>
          <td class="gm-contrib">${Number(m.contribution || 0).toLocaleString()}</td>
        </tr>`;
      }).join('') || `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:18px;">ยังไม่มีสมาชิก</td></tr>`;

      rightContent = `
        <div class="guild-table-wrap">
          <table class="guild-member-table">
            <thead>
              <tr>
                <th>อันดับ</th>
                <th>ชื่อสมาชิก</th>
                <th>ตำแหน่ง</th>
                <th>เลเวล</th>
                <th>พลังรบ FC</th>
                <th>บริจาค</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    } else if (GuildHallState.tab === 'war') {
      const party = d.party || [];
      const inParty = LobbyState.character && party.some((p) => Number(p.char_id) === Number(LobbyState.character.id));
      const partyHtml = party.map((p) => `
        <div class="guild-member-row">
          <span class="gm-name">${escapeHtml(p.name)}</span>
          <span class="gm-meta lv-inline-wrap">โหมด ${escapeHtml(p.mode)} ${lvBadge(p.level || 1, 'xs')} FC ${Number(p.power_rating || 0).toLocaleString()}</span>
        </div>`).join('') || '<div class="guild-empty-sub">ยังไม่มีสมาชิกในปาร์ตี้ — กดเข้าร่วมปาร์ตี้เพื่อรอสมาชิกกิลด์</div>';
      const lb = (d.leaderboard || []).map((r) => `
        <div class="guild-war-row ${r.is_mine ? 'mine' : ''}">
          <span class="gwr-rank">#${r.rank}</span>
          <img src="${r.emblem}" alt="" class="gwr-emblem">
          <span class="gwr-name">${escapeHtml(r.name)} <span class="guild-tag">[${escapeHtml(r.tag)}]</span></span>
          <span class="gwr-meta">Lv.${r.level} · ${r.wins}W/${r.losses}L</span>
          <span class="gwr-points">${Number(r.points || 0).toLocaleString()}</span>
        </div>`).join('') || '<div class="guild-empty-sub">ยังไม่มีกิลด์ลงสนามสัปดาห์นี้</div>';
      const recent = (d.recent || []).map((m) => `
        <div class="guild-war-log ${m.result}">
          <span>${m.result === 'win' ? 'ชนะ' : 'แพ้'}</span>
          <span>${escapeHtml(m.mode)} vs ${escapeHtml(m.opponent_name)}</span>
          <span>+${Number(m.points)} แต้ม · +${Number(m.tokens)} เหรียญตรา</span>
        </div>`).join('') || '';
      rightContent = `
        <div class="guild-section-title">ปาร์ตี้สงครามกิลด์ (Guild War Party)</div>
        <div class="guild-actions-row">
          <button type="button" class="rpg-btn rpg-btn-emerald" style="padding:5px 9px;font-size:11px;" onclick="guildPartyJoin('2v2')">เข้าร่วม 2v2</button>
          <button type="button" class="rpg-btn rpg-btn-emerald" style="padding:5px 9px;font-size:11px;" onclick="guildPartyJoin('3v3')">เข้าร่วม 3v3</button>
          ${inParty ? `<button type="button" class="rpg-btn rpg-btn-ghost" style="padding:5px 9px;font-size:11px;" onclick="guildPartyLeave()">ออกจากปาร์ตี้</button>` : ''}
        </div>
        <div class="guild-member-list">${partyHtml}</div>
        <div class="guild-actions-row">
          <button type="button" class="rpg-btn rpg-btn-gold" style="padding:6px 10px;font-size:11px;" onclick="guildWarBattle('2v2')"><img src="images/icon_battle.png" class="guild-token-ico" alt=""> ออกรบ 2v2</button>
          <button type="button" class="rpg-btn rpg-btn-azure" style="padding:6px 10px;font-size:11px;" onclick="guildWarBattle('3v3')"><img src="images/icon_battle.png" class="guild-token-ico" alt=""> ออกรบ 3v3</button>
        </div>
        <div class="guild-section-title">อันดับสงครามกิลด์สัปดาห์นี้</div>
        <div class="guild-war-list">${lb}</div>
        ${recent ? `<div class="guild-section-title">ผลการรบล่าสุด</div><div class="guild-war-logs">${recent}</div>` : ''}`;
    } else if (GuildHallState.tab === 'recruit') {
      const emblemPicker = isManager ? `
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin:4px 0 8px;">
          <span style="font-size:11px; color:#cbd5e1;">เปลี่ยนตรากิลด์:</span>
          ${[1,2,3,4,5,6,7,8].map((eid) => `
            <button type="button" onclick="guildSetEmblem(${eid})" style="padding:2px; border-radius:6px; cursor:pointer; background:${Number(g.emblem_id) === eid ? '#facc15' : '#1e1b2e'}; border:1px solid #475569;">
              <img src="assets/ui/arena/guild_emblem_${eid}.png" alt="#${eid}" style="width:26px;height:26px;image-rendering:pixelated;display:block;object-fit:contain;">
            </button>`).join('')}
        </div>` : '';
      const apps = (d.applications || []).map((a) => `
        <div class="guild-member-row">
          <span class="gm-name">${escapeHtml(a.name)}</span>
          <span class="gm-meta lv-inline-wrap">${lvBadge(a.level || 1, 'xs')} FC ${Number(a.power_rating || 0).toLocaleString()}</span>
          <div style="display:flex; gap:6px;">
            <button type="button" class="rpg-btn rpg-btn-emerald" style="padding:3px 10px; font-size:11px;" onclick="guildHandleApplication(${a.id}, 'accept')">อนุมัติ</button>
            <button type="button" class="rpg-btn rpg-btn-ghost" style="padding:3px 10px; font-size:11px;" onclick="guildHandleApplication(${a.id}, 'reject')">ปฏิเสธ</button>
          </div>
        </div>`).join('') || '<div class="guild-empty-sub">ยังไม่มีคำขอเข้าร่วมกิลด์</div>';
      rightContent = `
        <div class="guild-section-title">จัดการกิลด์ & รับสมัคร</div>
        ${emblemPicker}
        <div class="guild-actions-row">
          ${isManager ? `<button type="button" class="rpg-btn rpg-btn-ghost" style="padding:5px 10px;font-size:11px;" onclick="guildEditNotice()">แก้ไขประกาศกิลด์</button>` : ''}
          ${g.is_leader ? `<button type="button" class="rpg-btn rpg-btn-ghost" style="padding:5px 10px;font-size:11px;" onclick="guildRename()">ใช้บัตรเปลี่ยนชื่อกิลด์</button>` : ''}
        </div>
        <div class="guild-section-title">เชิญผู้เล่นเข้ากิลด์</div>
        <div style="display:flex; gap:8px;">
          <input id="guild-invite-name" type="text" class="rpg-input" placeholder="กรอกชื่อตัวละครที่ต้องการเชิญ..." style="flex:1;">
          <button type="button" class="rpg-btn rpg-btn-gold" style="padding:5px 12px;font-size:11px;" onclick="guildInvitePlayer()">ส่งคำเชิญ</button>
        </div>
        <div class="guild-section-title">คำขอเข้าร่วมกิลด์ (${(d.applications || []).length})</div>
        <div class="guild-member-list" style="max-height:130px;overflow-y:auto;">${apps}</div>`;
    } else if (GuildHallState.tab === 'vault') {
      rightContent = `
        <div class="guild-vault-placeholder">
          <img src="images/icon_inventory.png" alt="">
          <div style="font-size:14px;font-weight:800;color:#fde047;">คลังกิลด์ (Guild Vault)</div>
          <div>กองทุนปัจจุบัน: <strong style="color:#fbbf24;"><img src="images/icon_coin.png" class="guild-token-ico" alt=""> ${Number(g.funds_gold || 0).toLocaleString()} ทองกิลด์</strong></div>
          <div>เหรียญตราเกียรติยศของคุณ: <strong style="color:#38bdf8;"><img src="images/icon_trophy.png" class="guild-token-ico" alt=""> ${Number(d.tokens || 0).toLocaleString()}</strong></div>
          <div style="max-width:340px;color:#94a3b8;font-size:11px;">สมาชิกสามารถบริจาคทองเพื่อพัฒนาเลเวลกิลด์และปลดล็อกสิทธิประโยชน์เพิ่มเติมได้ทางปุ่ม "บริจาคกิลด์" ด้านซ้าย</div>
        </div>`;
    } else {
      const shop = (d.shop || []).map((it) => `
        <div class="guild-shop-card">
          <img src="${it.icon}" alt="" class="guild-shop-ico">
          <div class="guild-shop-main">
            <div class="guild-shop-name">${escapeHtml(it.name)}</div>
            <div class="guild-shop-desc">${escapeHtml(it.description)}</div>
            <div class="guild-shop-price"><img src="images/icon_trophy.png" alt="" class="guild-token-ico"> ${it.cost} เหรียญตรา</div>
          </div>
          <button type="button" class="rpg-btn rpg-btn-gold" style="padding:5px 10px;font-size:11px;" onclick="guildBuy(${it.id})">แลกซื้อ</button>
        </div>`).join('') || '<div class="guild-empty-sub">ร้านค้าว่าง</div>';
      rightContent = `
        <div class="guild-token-bar">
          <span>เหรียญตราเกียรติยศกิลด์</span>
          <strong><img src="images/icon_trophy.png" alt="" class="guild-token-ico"> ${Number(d.tokens || 0).toLocaleString()}</strong>
        </div>
        <div class="guild-shop-grid">${shop}</div>`;
    }

    body.innerHTML = `
      <div class="guild-master-detail">
        <div class="guild-left-pane">
          <div class="guild-pane-banner">ข้อมูลกิลด์ (Guild Info)</div>
          <div class="guild-emblem-stage">
            <img src="${g.emblem}" alt="" class="guild-emblem">
            <div class="guild-name-plate">${escapeHtml(g.name)} <span class="guild-tag">[${escapeHtml(g.tag)}]</span></div>
          </div>
          <div class="guild-parchment-card">
            <div class="guild-stat-line"><span>หัวหน้ากิลด์:</span><strong class="lv-inline-wrap">${lvBadge(leaderRow.level || 1, 'xs')} ${escapeHtml(leaderRow.name)}</strong></div>
            <div class="guild-stat-line"><span>เลเวลกิลด์:</span><strong>Lv.${Number(g.level || 1)}</strong></div>
            <div class="guild-exp-bar"><span style="width:${pct}%"></span></div>
            <div class="guild-exp-text">EXP ${Number(g.exp || 0).toLocaleString()} / ${Number(g.exp_next || 1).toLocaleString()}</div>
            <div class="guild-stat-line"><span>สมาชิก:</span><strong>${memberListAll.length} / ${maxMembers}</strong></div>
            <div class="guild-stat-line"><span>พลังรบรวม (FC):</span><strong>${totalFc.toLocaleString()}</strong></div>
            <div class="guild-stat-line"><span>ทรัพยากร:</span><strong><img src="images/icon_coin.png" alt="" class="guild-token-ico"> ${Number(g.funds_gold || 0).toLocaleString()}</strong></div>
            <div class="guild-notice-box">
              <strong>ประกาศกิลด์:</strong><br>${escapeHtml(g.notice || 'ยินดีต้อนรับสู่กิลด์! ช่วยกันบริจาคและร่วมสงครามกิลด์กันนะครับ')}
            </div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <input id="guild-donate-amount" type="number" class="rpg-input" value="1000" min="100" max="1000000" step="100" style="width:100%;font-size:11px;padding:4px 8px;">
          </div>
          <div class="guild-left-actions">
            <button type="button" class="rpg-btn rpg-btn-gold" style="padding:6px 6px;font-size:11px;" onclick="guildDonate()"><img src="images/icon_coin.png" class="guild-token-ico" alt=""> บริจาคกิลด์</button>
            <button type="button" class="rpg-btn rpg-btn-danger" style="padding:6px 6px;font-size:11px;" onclick="closeModal('modal-guild'); if(typeof openQuestModal==='function') openQuestModal();"><img src="images/icon_quest.png" class="guild-token-ico" alt=""> ภารกิจกิลด์</button>
          </div>
        </div>
        <div class="guild-right-pane">
          ${tabBar}
          <div class="guild-right-body">${rightContent}</div>
          <div class="guild-right-footer">
            <div>
              <span>ออนไลน์: <strong>${onlineCount}/${memberListAll.length}</strong></span>
              <span style="margin-left:10px;">อันดับกิลด์: <strong>${g.rank ? '#' + g.rank : '-'}</strong></span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              ${isManager ? `<button type="button" class="rpg-btn rpg-btn-ghost" style="padding:4px 8px;font-size:11px;" onclick="guildSwitchTab('recruit')">จัดการกิลด์ (${(d.applications || []).length})</button>` : ''}
              <button type="button" class="rpg-btn rpg-btn-azure" style="padding:4px 8px;font-size:11px;" onclick="loadGuildHall()">รีเฟรช</button>
              <div class="guild-pagination">
                ${typeof window.renderPaginationBar === 'function' ? window.renderPaginationBar(GuildHallState.memberPage, totalPages, 'guildSetMemberPage') : `${GuildHallState.memberPage} / ${totalPages}`}
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  function guildSetMemberPage(page) {
    GuildHallState.memberPage = Math.max(1, Number(page || 1));
    renderGuildHall();
  }

  async function guildApply(guildId) {
    try {
      const data = await apiFetch('api/guild.php', { method: 'POST', body: JSON.stringify({ action: 'apply_guild', guild_id: guildId }) });
      showRpgAlert('สมัครเข้ากิลด์', data.message, 'images/icon_guild.png');
      await loadGuildHall();
    } catch (err) {
      showRpgAlert('สมัครไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function guildRespondInvite(inviteId, accept) {
    try {
      const data = await apiFetch('api/guild.php', { method: 'POST', body: JSON.stringify({ action: 'respond_invite', invite_id: inviteId, accept }) });
      showRpgAlert('คำเชิญกิลด์', data.message, 'images/icon_guild.png');
      await refreshCharacterHUD();
      await loadGuildHall();
    } catch (err) {
      showRpgAlert('ดำเนินการไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function guildHandleApplication(appId, decision) {
    try {
      const data = await apiFetch('api/guild.php', { method: 'POST', body: JSON.stringify({ action: 'handle_application', application_id: appId, decision }) });
      showRpgAlert('จัดการคำขอ', data.message, 'images/icon_guild.png');
      await loadGuildHall();
    } catch (err) {
      showRpgAlert('ดำเนินการไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function guildInvitePlayer() {
    const name = (document.getElementById('guild-invite-name')?.value || '').trim();
    if (!name) return;
    try {
      const data = await apiFetch('api/guild.php', { method: 'POST', body: JSON.stringify({ action: 'invite_player', name }) });
      showRpgAlert('เชิญผู้เล่น', data.message, 'images/icon_guild.png');
      document.getElementById('guild-invite-name').value = '';
    } catch (err) {
      showRpgAlert('เชิญไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function guildSetEmblem(emblemId) {
    try {
      await apiFetch('api/guild.php', { method: 'POST', body: JSON.stringify({ action: 'set_emblem', emblem_id: emblemId }) });
      await loadGuildHall();
    } catch (err) {
      showRpgAlert('เปลี่ยนตรากิลด์ไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  async function guildEditNotice() {
    const cur = GuildHallState.data?.guild?.notice || '';
    const notice = await showGamePrompt('แก้ไขประกาศกิลด์', 'แก้ไขประกาศกิลด์:', cur);
    if (notice === null) return;
    try {
      const data = await apiFetch('api/guild.php', { method: 'POST', body: JSON.stringify({ action: 'update_notice', notice }) });
      showRpgAlert('ประกาศกิลด์', data.message, 'images/icon_guild.png');
      await loadGuildHall();
    } catch (err) {
      showRpgAlert('แก้ไขประกาศไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  async function guildPartyJoin(mode) {
    try {
      const data = await apiFetch('api/guild.php', { method: 'POST', body: JSON.stringify({ action: 'party_join', mode }) });
      showRpgAlert('ปาร์ตี้กิลด์', data.message, 'images/icon_battle.png');
      await loadGuildHall();
    } catch (err) {
      showRpgAlert('เข้าปาร์ตี้ไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  async function guildPartyLeave() {
    try {
      await apiFetch('api/guild.php', { method: 'POST', body: JSON.stringify({ action: 'party_leave' }) });
      await loadGuildHall();
    } catch (_) {}
  }

  async function createOrJoinGuild() {
    const name = (document.getElementById('guild-create-name')?.value || '').trim();
    if (name.length < 2) {
      showRpgAlert('ชื่อกิลด์ไม่ถูกต้อง', 'กรุณากรอกชื่อกิลด์อย่างน้อย 2 ตัวอักษร', 'images/icon_alert.png');
      return;
    }
    try {
      const data = await apiFetch('api/lobby.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'create_guild', name }),
      });
      await refreshCharacterHUD();
      showRpgAlert('ก่อตั้งกิลด์สำเร็จ!', data.message || `ยินดีต้อนรับสู่กิลด์ ${name}`, 'images/icon_guild.png');
      await loadGuildHall();
    } catch (err) {
      showRpgAlert('แจ้งเตือนกิลด์', err.message, 'images/icon_guild.png');
    }
  }

  async function guildDonate() {
    const rawAmt = Number(document.getElementById('guild-donate-amount')?.value || 1000);
    const amount = Math.max(100, Math.min(1000000, Math.round(rawAmt || 1000)));
    try {
      const data = await apiFetch('api/guild.php', { method: 'POST', body: JSON.stringify({ action: 'donate', amount }) });
      showRpgAlert('บริจาคกิลด์', data.message || 'บริจาคสำเร็จ', 'images/icon_coin.png');
      await refreshCharacterHUD();
      await loadGuildHall();
    } catch (err) {
      showRpgAlert('บริจาคไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function guildRename() {
    const current = GuildHallState.data && GuildHallState.data.guild ? GuildHallState.data.guild.name : '';
    const name = (await showGamePrompt('เปลี่ยนชื่อกิลด์', 'ชื่อกิลด์ใหม่ (ต้องมีบัตรเปลี่ยนชื่อกิลด์ item_rename_guild อย่างน้อย 1 ใบ)', current)) || '';
    if (!name.trim()) return;
    try {
      const data = await apiFetch('api/guild.php', { method: 'POST', body: JSON.stringify({ action: 'rename_guild', name: name.trim() }) });
      showRpgAlert('เปลี่ยนชื่อกิลด์', data.message || 'สำเร็จ', 'images/icon_guild.png');
      await refreshCharacterHUD();
      await loadGuildHall();
    } catch (err) {
      showRpgAlert('เปลี่ยนชื่อไม่สำเร็จ', err.message, 'images/icon_alert.png');
    }
  }

  async function guildWarBattle(mode) {
    try {
      const data = await apiFetch('api/guild.php', { method: 'POST', body: JSON.stringify({ action: 'party_start', mode }) });
      if (typeof window.startTeamBattle === 'function' && data.teams) {
        closeModal('modal-guild');
        showScreen('screen-game');
        window.startTeamBattle({
          mode: data.mode || mode,
          mapId: 'grassland',
          teams: data.teams,
          myId: LobbyState.character ? Number(LobbyState.character.id) : 0,
          onMatchEnd: async (res) => {
            const win = Boolean(res && res.winnerTeam === 'blue');
            showScreen('screen-lobby');
            try {
              const fin = await apiFetch('api/guild.php', {
                method: 'POST',
                body: JSON.stringify({ action: 'battle_finish', mode: data.mode || mode, opponent: data.opponent, win }),
              });
              showRpgAlert(
                win ? `ชนะสงครามกิลด์ ${mode}!` : `แพ้สงครามกิลด์ ${mode}`,
                fin.message || (win ? 'ได้รับแต้มกิลด์และเหรียญตรา!' : 'ได้รับเหรียญตราปลอบใจ'),
                'images/icon_battle.png'
              );
              await refreshCharacterHUD();
              await openGuildModal();
            } catch (e) {
              showRpgAlert('บันทึกผลไม่สำเร็จ', e.message, 'images/icon_alert.png');
            }
          },
        });
        return;
      }
      showRpgAlert('เข้าสงครามกิลด์ไม่ได้', 'ไม่พบระบบต่อสู้แบบทีม', 'images/icon_alert.png');
    } catch (err) {
      showRpgAlert('เข้าสงครามกิลด์ไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  async function guildBuy(shopId) {
    try {
      const data = await apiFetch('api/guild.php', { method: 'POST', body: JSON.stringify({ action: 'buy', shop_id: shopId }) });
      showRpgAlert('แลกซื้อสำเร็จ', data.message || 'ได้รับไอเทมแล้ว', 'images/icon_trophy.png');
      await refreshCharacterHUD();
      await loadGuildHall();
    } catch (err) {
      showRpgAlert('แลกซื้อไม่ได้', err.message, 'images/icon_alert.png');
    }
  }

  function openMarriageModal() {
    openModal('modal-marriage');
    const body = document.getElementById('marriage-modal-body');
    const spouse = LobbyState.character.spouse_name || null;
    body.innerHTML = `
      <div style="text-align:center; display:flex; flex-direction:column; gap:14px;">
        <div><img src="images/icon_marriage.png" class="ui-icon ui-icon-xl" alt=""></div>
        <div style="font-size:16px; font-weight:700; color:var(--text-gold);">
          ${spouse ? `คู่สมรสของคุณคือ: ${escapeHtml(spouse)}` : 'คุณยังโสดในอาณาจักร Pixel Legends'}
        </div>
        <p style="margin:0; color:var(--text-muted); font-size:13px;">
          เมื่อแต่งงานคู่รักจะได้รับแหวนคู่ศักดิ์สิทธิ์และบัฟพลังรบพิเศษเมื่อเข้าประลองพร้อมกัน
        </p>
        <div style="display:flex; gap:8px; justify-content:center;">
          <input id="marriage-target-name" type="text" class="rpg-input" style="max-width:240px;" placeholder="ชื่อตัวละครที่ต้องการขอแต่งงาน" />
          <button type="button" class="rpg-btn rpg-btn-primary" onclick="proposeMarriage()">${iconImg('icon_marriage.png')} ส่งคำขอแต่งงาน</button>
        </div>
      </div>
    `;
  }

  async function proposeMarriage() {
    const target = (document.getElementById('marriage-target-name')?.value || '').trim();
    if (!target) {
      showRpgAlert('กรุณากรอกชื่อ', 'โปรดระบุชื่อตัวละครที่คุณต้องการขอแต่งงาน', 'images/icon_alert.png');
      return;
    }
    try {
      const data = await apiFetch('api/lobby.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'propose', target_name: target }),
      });
      await refreshCharacterHUD();
      showRpgAlert('คำขอแต่งงาน', data.message || `ส่งคำขอแต่งงานไปยัง ${target} แล้ว!`, 'images/icon_marriage.png');
      openMarriageModal();
    } catch (err) {
      showRpgAlert('ไม่สามารถดำเนินการได้', err.message, 'images/icon_alert.png');
    }
  }

  let hofRows = [];
  let hofTab = 'fc';
  let hofSelectedId = 0;
  const charAnimLoops = { shop: null, hof: null };

  function startCharAnim(key, canvasId, getChar, getEq, extraOpts) {
    stopCharAnim(key);
    const step = () => {
      const cv = document.getElementById(canvasId);
      if (!cv) { charAnimLoops[key] = null; return; }
      const opts = Object.assign({ timeSec: performance.now() / 1000 }, extraOpts || {});
      renderCharacterSprite(cv, getChar() || {}, getEq() || {}, opts);
      charAnimLoops[key] = requestAnimationFrame(step);
    };
    step();
  }

  function stopCharAnim(key) {
    if (charAnimLoops[key]) cancelAnimationFrame(charAnimLoops[key]);
    charAnimLoops[key] = null;
  }

  function stopAllCharAnims() {
    Object.keys(charAnimLoops).forEach(stopCharAnim);
  }

  async function openRankingModal() {
    openModal('modal-ranking');
    const list = document.getElementById('hof-table');
    if (list) list.innerHTML = '<div style="text-align:center; padding:24px; color:var(--text-muted);">กำลังโหลดอันดับผู้กล้า...</div>';
    await loadHofRows();
    renderHofTable();
  }

  async function loadHofRows() {
    try {
      const data = await apiFetch(`api/hof.php?action=list&tab=${encodeURIComponent(hofTab)}`);
      hofRows = Array.isArray(data.ranking) ? data.ranking : [];
      LobbyState.hofMyRank = data.my_rank || null;
    } catch (_) {
      try {
        const fb = await apiFetch('api/lobby.php?action=ranking');
        hofRows = Array.isArray(fb.ranking) ? fb.ranking : [];
      } catch (__) {
        hofRows = [];
      }
    }
    if (!hofRows.length) {
      const c = LobbyState.character || {};
      hofRows = [{
        id: c.id,
        name: c.name || 'คุณ',
        level: c.level || 1,
        combat_power: Number((LobbyState.stats || {}).combat_power || 0),
        guild_name: c.guild_name || null,
        wins: Number(c.wins || 0),
        losses: Number(c.losses || 0),
        equipped: LobbyState.equipped || {},
        class_type: c.class_type,
        gender: c.gender,
      }];
    }
    if (!hofRows.some((r) => Number(r.id) === Number(hofSelectedId))) {
      hofSelectedId = Number(hofRows[0].id);
    }
  }

  let hofPage = 1;
  function hofSetPage(page) {
    hofPage = Math.max(1, Number(page || 1));
    renderHofTable();
  }

  async function switchHofTab(tab, btn) {
    hofTab = tab;
    hofPage = 1;
    document.querySelectorAll('[data-hof-tab]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-hof-tab') === tab);
    });
    if (btn) btn.classList.add('active');
    const list = document.getElementById('hof-table');
    if (list) list.innerHTML = '<div style="text-align:center; padding:24px; color:var(--text-muted);">กำลังโหลดอันดับ...</div>';
    await loadHofRows();
    renderHofTable();
  }

  function hofSelectedRow() {
    return hofRows.find((r) => Number(r.id) === Number(hofSelectedId)) || hofRows[0] || null;
  }

  function hofSelect(id) {
    hofSelectedId = Number(id);
    renderHofTable();
  }

  function hofRankLabel(rank) {
    if (rank === 1) return '1st PLACE';
    if (rank === 2) return '2nd PLACE';
    if (rank === 3) return '3rd PLACE';
    return `#${rank} RANK`;
  }

  function renderHofTable() {
    const list = document.getElementById('hof-table');
    if (!list) return;
    const sel = hofSelectedRow();
    const rank = sel ? Number(sel.rank || (hofRows.indexOf(sel) + 1)) : 1;

    const rankTitle = document.getElementById('hof-selected-rank-title');
    if (rankTitle) rankTitle.textContent = `อันดับ ${rank} ของเซิร์ฟเวอร์`;
    const badge = document.querySelector('.ddt-hall-badge');
    if (badge) badge.textContent = hofRankLabel(rank);
    const topName = document.getElementById('hof-top-name');
    const topMeta = document.getElementById('hof-top-meta');
    const fcBar = document.getElementById('hof-fc-bar');
    if (topName) topName.textContent = sel ? sel.name : '—';
    if (topMeta) {
      topMeta.innerHTML = sel
        ? `${lvBadge(sel.level || 1, 'sm')} <span>${escapeHtml(sel.guild_name || 'ไม่มีสังกัด')}</span>`
        : `${lvBadge(1, 'sm')} <span>ไม่มีสังกัด</span>`;
    }
    if (fcBar) {
      fcBar.textContent = `พลังต่อสู้ (FC): ${Number((sel && sel.combat_power) || 0).toLocaleString()}`;
    }

    const cv = document.getElementById('hof-stage-canvas');
    if (cv) {
      const charData = sel ? {
        skin_color: sel.skin_color,
        hair_color: sel.hair_color,
        hair_style: sel.hair_style,
        gender: sel.gender,
        class_type: sel.class_type,
        fashion_body: sel.fashion_body,
        fashion_head: sel.fashion_head,
        fashion_weapon: sel.fashion_weapon,
      } : (LobbyState.character || {});
      const eq = sel ? (sel.equipped || {}) : (LobbyState.equipped || {});
      startCharAnim('hof', 'hof-stage-canvas', () => charData, () => eq);
    }

    const pageSize = 8;
    const totalPages = Math.max(1, Math.ceil(hofRows.length / pageSize));
    if (hofPage > totalPages) hofPage = totalPages;
    const pageRows = hofRows.slice((hofPage - 1) * pageSize, hofPage * pageSize);

    const metricLabel = hofTab === 'level' ? 'เลเวล'
      : (hofTab === 'guild' ? 'คะแนนกิลด์' : (hofTab === 'charm' ? 'ค่าเสน่ห์ / ชนะ' : 'พลังรบ FC'));

    const rowsHtml = pageRows.map((r, idx) => {
      const rk = Number(r.rank || ((hofPage - 1) * pageSize + idx + 1));
      const active = Number(r.id) === Number(hofSelectedId) ? ' active' : '';
      const rankCell = rk === 1
        ? `<img src="images/icon_trophy.png" class="hof-trophy-ico" alt="1st"> <strong>1st</strong>`
        : rk === 2
          ? `<img src="images/icon_trophy.png" class="hof-trophy-ico silver" alt="2nd"> <strong>2nd</strong>`
          : rk === 3
            ? `<img src="images/icon_trophy.png" class="hof-trophy-ico bronze" alt="3rd"> <strong>3rd</strong>`
            : `<strong>${rk}</strong>`;
      const val = hofTab === 'level' ? Number(r.level || 0)
        : (hofTab === 'charm' ? Number(r.charm || r.wins || 0) : Number(r.combat_power || 0));
      return `<tr class="hof-lb-row${active}" onclick="hofSelect(${Number(r.id)})">
        <td>${rankCell}</td>
        <td style="font-weight:800; color:${active ? '#fef08a' : '#7dd3fc'};">
          <img src="images/icon_profile.png" class="hof-row-avatar" alt="">${escapeHtml(r.name)}
        </td>
        <td>${lvBadge(r.level || 1, 'sm')}</td>
        <td>${escapeHtml(r.guild_name || '-')}</td>
        <td style="font-weight:800; color:#fde047;">${val.toLocaleString()}</td>
      </tr>`;
    }).join('');

    list.innerHTML = pageRows.length
      ? `<table class="hof-lb-table">
          <thead>
            <tr>
              <th>อันดับ</th>
              <th>ชื่อผู้เล่น</th>
              <th>เลเวล</th>
              <th>กิลด์</th>
              <th>${metricLabel}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>`
      : '<div style="text-align:center; padding:24px; color:var(--text-muted);">ยังไม่มีข้อมูลอันดับ</div>';

    const mine = document.getElementById('hof-my-rank');
    if (mine) {
      const c = LobbyState.character || {};
      const myRank = LobbyState.hofMyRank;
      const myFc = Number((LobbyState.stats || {}).combat_power || 0).toLocaleString();
      mine.innerHTML = `
        <div>อันดับของฉัน (My Ranking)<strong>${myRank ? `#${myRank}` : '-'}</strong></div>
        <div>เลเวล${lvBadge(c.level || 1, 'sm')}</div>
        <div>พลังรบ FC<strong>${myFc}</strong></div>
        <div>ตำแหน่งเซิร์ฟเวอร์<strong>${myRank ? `อันดับที่ ${myRank}` : 'ยังไม่ติดอันดับ'}</strong></div>`;
    }

    const pager = document.getElementById('hof-pagination');
    if (pager) {
      pager.innerHTML = (typeof window.renderPaginationBar === 'function')
        ? window.renderPaginationBar(hofPage, totalPages, 'hofSetPage')
        : `${hofPage} / ${totalPages}`;
    }
  }

  function openHofTopEquip() {
    const sel = hofSelectedRow();
    if (!sel) return;
    const eq = sel.equipped || {};
    const st = sel.stats || {};
    const hp = Number(st.hp || sel.hp || sel.max_hp || 0);
    const atk = Number(st.atk || sel.atk || 0);
    const def = Number(st.def || sel.def || 0);
    const agi = Number(st.agi || sel.agi || 0);
    const luk = Number(st.luck || st.luk || sel.luck || 0);
    const crit = Number(st.crit_rate || (5 + Math.min(200, luk) * 0.12)).toFixed(1);
    const fc = Number(st.combat_power || sel.combat_power || 0);

    const statBar = `
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:10px;background:rgba(15,12,26,0.85);padding:8px;border-radius:6px;border:1px solid #463c63;font-size:11px;">
        <div><span style="color:#94a3b8;">HP:</span> <strong style="color:#4ade80;">${hp.toLocaleString()}</strong></div>
        <div><span style="color:#94a3b8;">ATK:</span> <strong style="color:#f87171;">${atk.toLocaleString()}</strong></div>
        <div><span style="color:#94a3b8;">DEF:</span> <strong style="color:#60a5fa;">${def.toLocaleString()}</strong></div>
        <div><span style="color:#94a3b8;">AGI:</span> <strong style="color:#38bdf8;">${agi.toLocaleString()}</strong></div>
        <div><span style="color:#94a3b8;">LUK:</span> <strong style="color:#fde047;">${luk.toLocaleString()}</strong></div>
        <div><span style="color:#94a3b8;">Crit:</span> <strong style="color:#fb923c;">${crit}%</strong></div>
        <div style="grid-column:span 2;"><span style="color:#94a3b8;">FC:</span> <strong style="color:#facc15;">${fc.toLocaleString()}</strong></div>
      </div>`;

    const slots = ['weapon', 'helmet', 'armor', 'wings', 'necklace', 'gloves', 'ring1', 'ring2', 'bubble', 'wedding'];
    const labels = { weapon: 'อาวุธ', helmet: 'หมวก', armor: 'เสื้อผ้า', wings: 'ปีก', necklace: 'สร้อยคอ', gloves: 'กำไล', ring1: 'แหวน 1', ring2: 'แหวน 2', bubble: 'ฟองแชท', wedding: 'แหวนแต่งงาน' };
    const rows = slots.map((k) => {
      const it = eq[k];
      if (!it) return `<div class="hof-inspect-row"><span>${labels[k]}</span><span style="color:#6b7280;">— ว่าง —</span></div>`;
      const enh = Number(it.enhance_level || 0);
      const statTags = [];
      if (Number(it.base_hp || 0) > 0) statTags.push(`HP+${it.base_hp}`);
      if (Number(it.base_atk || 0) > 0) statTags.push(`ATK+${it.base_atk}`);
      if (Number(it.base_def || 0) > 0) statTags.push(`DEF+${it.base_def}`);
      if (Number(it.base_agi || 0) > 0) statTags.push(`AGI+${it.base_agi}`);
      if (Number(it.base_luk || 0) > 0) statTags.push(`LUK+${it.base_luk}`);
      return `<div class="hof-inspect-row" style="flex-direction:column;align-items:stretch;gap:2px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span>${labels[k]}</span>
          <span style="color:${getRarityColor(it.rarity)};font-weight:700;">${escapeHtml(it.name)}${enh > 0 ? ` +${enh}` : ''}</span>
        </div>
        ${statTags.length ? `<div style="font-size:10px;color:#94a3b8;text-align:right;">${statTags.join(' · ')}</div>` : ''}
      </div>`;
    }).join('');
    let old = document.getElementById('hof-inspect-modal');
    if (old) old.remove();
    const wrap = document.createElement('div');
    wrap.id = 'hof-inspect-modal';
    wrap.className = 'modal-overlay';
    wrap.style.display = 'flex';
    wrap.innerHTML = `
      <div class="rpg-panel modal-box md" style="max-width:560px;">
        <div class="modal-header">
          <div class="modal-title"><img src="images/icon_ranking.png" class="ui-icon" alt=""> อุปกรณ์และสเตตัสของ ${escapeHtml(sel.name)}</div>
          <button class="modal-close" onclick="document.getElementById('hof-inspect-modal').remove()">×</button>
        </div>
        <div class="modal-body">
          <div class="lv-inline-wrap" style="font-size:12px; color:var(--text-muted); margin-bottom:8px;">${lvBadge(sel.level || 1, 'sm')} <span>กิลด์ ${escapeHtml(sel.guild_name || 'ไม่มีสังกัด')}</span></div>
          ${statBar}
          ${rows}
        </div>
      </div>`;
    document.body.appendChild(wrap);
  }

  function openSpaModal() {
    openModal('modal-spa');
    const body = document.getElementById('spa-modal-body');
    body.innerHTML = `
      <div style="text-align:center; display:flex; flex-direction:column; gap:14px;">
        <div><img src="images/icon_spa.png" class="ui-icon ui-icon-xl" alt=""></div>
        <h3 style="margin:0; color:var(--text-gold);">บ่อน้ำพุร้อนฟื้นฟูพลัง</h3>
        <p style="margin:0; font-size:13px; color:var(--text-muted);">
          แช่ตัวในสปาร์เพื่อฟื้นฟูพลังงาน (Energy) และรับค่าประสบการณ์อย่างต่อเนื่อง
        </p>
        <button type="button" class="rpg-btn rpg-btn-emerald" onclick="soakInSpa()">${iconImg('icon_spa.png')} แช่น้ำพุร้อน (+20 พลังงาน)</button>
      </div>
    `;
  }

  async function soakInSpa() {
    try {
      const data = await apiFetch('api/lobby.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'spa_recover' }),
      });
      await refreshCharacterHUD();
      showRpgAlert('สดชื่นขึ้นแล้ว!', data.message || 'ฟื้นฟูพลังงานสำเร็จ', 'images/icon_spa.png');
    } catch (err) {
      LobbyState.character.energy = Math.min(LobbyState.character.max_energy || 100, Number(LobbyState.character.energy || 80) + 20);
      updateLobbyHudUI();
      showRpgAlert('แช่น้ำพุร้อนสำเร็จ', 'พลังงานของคุณได้รับการฟื้นฟูแล้ว +20 พลังงาน', 'images/icon_spa.png');
    }
  }

  function openSettingsModal() {
    openModal('modal-settings');
    const sfxEl = document.getElementById('setting-sfx');
    const bgmEl = document.getElementById('setting-bgm');
    const qualEl = document.getElementById('setting-quality');
    if (sfxEl) sfxEl.value = LobbyState.audioSettings.sfx;
    if (bgmEl) bgmEl.value = LobbyState.audioSettings.bgm;
    if (qualEl) qualEl.value = LobbyState.audioSettings.quality;
    updateAudioSettings();
  }

  function updateAudioSettings() {
    const sfx = Number(document.getElementById('setting-sfx')?.value ?? 80);
    const bgm = Number(document.getElementById('setting-bgm')?.value ?? 60);
    const quality = document.getElementById('setting-quality')?.value || 'high';
    LobbyState.audioSettings = { sfx, bgm, quality };
    document.getElementById('setting-sfx-val').textContent = `${sfx}%`;
    document.getElementById('setting-bgm-val').textContent = `${bgm}%`;
    try {
      localStorage.setItem('aetheria_settings', JSON.stringify(LobbyState.audioSettings));
    } catch (e) {}
    if (typeof window.applyGameAudioSettings === 'function') {
      window.applyGameAudioSettings(LobbyState.audioSettings);
    }
  }

  function toggleFullscreenMode() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  async function handleLogout() {
    const ok = await showRpgConfirm('ออกจากเกม', 'ต้องการออกจากระบบกลับไปหน้าล็อกอินหรือไม่?');
    if (!ok) return;
    try {
      await apiFetch('api/auth.php?action=logout', { method: 'POST' });
    } catch (e) {}
    window.location.href = 'index.html';
  }

  /* =========================================================================
     12. LOBBY CHAT
     ========================================================================= */

  function toggleLobbyChat() {
    const box = document.getElementById('lobby-chat-box');
    const btn = document.getElementById('btn-toggle-chat');
    if (!box) return;
    const isMin = box.classList.toggle('minimized');
    if (btn) btn.textContent = isMin ? 'เปิดแชท' : 'ย่อ';
    try {
      localStorage.setItem('plo_chat_minimized', isMin ? '1' : '0');
    } catch (e) {}
  }

  function appendChatLine(sender, text, isSystem = false) {
    const log = document.getElementById('lobby-chat-log');
    if (!log) return;
    const div = document.createElement('div');
    if (isSystem) {
      div.className = 'chat-msg-sys';
      div.textContent = `[ระบบ] ${text}`;
    } else {
      div.className = 'chat-msg-user';
      div.innerHTML = `<span class="chat-sender">[${escapeHtml(sender)}]:</span> ${escapeHtml(text)}`;
    }
    log.appendChild(div);
    while (log.children.length > 60) {
      log.removeChild(log.firstChild);
    }
    log.scrollTop = log.scrollHeight;
  }

  async function sendLobbyChat() {
    const input = document.getElementById('lobby-chat-input');
    const msg = (input?.value || '').trim();
    if (!msg) return;
    input.value = '';

    appendChatLine(LobbyState.character.name || 'ผู้กล้า', msg, false);
    try {
      await apiFetch('api/lobby.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'chat_send', message: msg }),
      });
      await apiFetch('api/quest.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'track', requirement_type: 'chat', amount: 1 }),
      }).catch(() => {});
    } catch (e) {
      // Local echo already visible
    }
  }

  /* =========================================================================
     13. INITIALIZATION & GLOBAL EXPORTS
     ========================================================================= */

  function restoreSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem('aetheria_settings') || 'null');
      if (saved && typeof saved === 'object') {
        LobbyState.audioSettings = Object.assign(LobbyState.audioSettings, saved);
      }
    } catch (e) {}
  }

  function startLobbyPreviewLoop() {
    if (LobbyState.previewLoopId) {
      cancelAnimationFrame(LobbyState.previewLoopId);
    }
    let lastDraw = 0;
    const step = (now) => {
      if (now - lastDraw >= 33) { // ~30fps live animation for lobby/profile/room enhancement effects
        lastDraw = now;
        const timeSec = now / 1000;
        const tick = Math.floor(now / 16);

        const invModal = document.getElementById('modal-inventory');
        if (invModal && invModal.classList.contains('active')) {
          const invCv = document.getElementById('inv-char-canvas');
          if (invCv) renderCharacterSprite(invCv, LobbyState.character, LobbyState.equipped, { timeSec, tick });
        }

        const wardrobeModal = document.getElementById('modal-wardrobe');
        if (wardrobeModal && wardrobeModal.classList.contains('active')) {
          const wCv = document.getElementById('wardrobe-preview-canvas');
          if (wCv) renderCharacterSprite(wCv, LobbyState.character, LobbyState.equipped, { timeSec, tick, facing: LobbyState.wardrobeFacing });
        }

        const lobbyScreen = document.getElementById('screen-lobby');
        if (lobbyScreen && lobbyScreen.classList.contains('active')) {
          const lobbyCv = document.getElementById('lobby-char-canvas');
          if (lobbyCv) renderCharacterSprite(lobbyCv, LobbyState.character, LobbyState.equipped, { timeSec, tick: 0 });
        }

        const roomScreen = document.getElementById('screen-room');
        if (roomScreen && roomScreen.classList.contains('active')) {
          const hostCv = document.getElementById('room-host-canvas');
          const host = LobbyState.roomHost || LobbyState.character;
          if (hostCv && host) renderCharacterSprite(hostCv, host, host.equipped || LobbyState.equipped, { timeSec, tick });

          const guestCv = document.getElementById('room-guest-canvas');
          if (guestCv && LobbyState.roomGuest) {
            renderCharacterSprite(guestCv, LobbyState.roomGuest, LobbyState.roomGuest.equipped || {}, { timeSec, tick, facing: -1 });
          }
        }
      }
      LobbyState.previewLoopId = requestAnimationFrame(step);
    };
    LobbyState.previewLoopId = requestAnimationFrame(step);
  }

  async function initLobby() {
    restoreSettings();
    if (window.WeaponConfig && typeof window.WeaponConfig.onSpritesReady === 'function') {
      window.WeaponConfig.onSpritesReady(() => {
        updateLobbyHudUI();
      });
    }
    if (typeof window.applyGameAudioSettings === 'function') {
      window.applyGameAudioSettings(LobbyState.audioSettings);
    }
    startLobbyPreviewLoop();
    try {
      const me = await apiFetch('api/auth.php?action=me');
      if (!me.authenticated) {
        window.location.href = 'index.html';
        return;
      }
      if (me.needs_character) {
        showScreen('screen-creator');
        return;
      }
    } catch (e) {}

    showScreen('screen-lobby');
    drawCreatorPreview();
    await refreshCharacterHUD();

    try {
      const chatData = await apiFetch('api/lobby.php?action=chat_list');
      if (Array.isArray(chatData.messages) && chatData.messages.length > 0) {
        const log = document.getElementById('lobby-chat-log');
        if (log) {
          log.innerHTML = '';
          chatData.messages.forEach((m) => appendChatLine(m.sender_name || 'ผู้กล้า', m.message, Boolean(m.is_system)));
        }
      }
    } catch (e) {}

    if (LobbyState.chatPollTimer) clearInterval(LobbyState.chatPollTimer);
    try {
      const savedChatState = localStorage.getItem('plo_chat_minimized');
      // On phone-sized screens start collapsed so the city map stays clear.
      const startMinimized = savedChatState === '1' || (savedChatState === null && window.innerWidth <= 1100);
      if (startMinimized) {
        const box = document.getElementById('lobby-chat-box');
        const btn = document.getElementById('btn-toggle-chat');
        if (box) box.classList.add('minimized');
        if (btn) btn.textContent = 'เปิดแชท';
      }
    } catch (e) {}
    LobbyState.chatPollTimer = setInterval(async () => {
      try {
        const data = await apiFetch('api/lobby.php?action=chat_list');
        if (Array.isArray(data.messages) && data.messages.length > 0) {
          const log = document.getElementById('lobby-chat-log');
          if (log) {
            log.innerHTML = '';
            data.messages.forEach((m) => appendChatLine(m.sender_name || 'ผู้กล้า', m.message, Boolean(m.is_system)));
          }
        }
      } catch (e) {}
    }, 5000);
  }

  // Expose globals for inline HTML handlers & Phase 2 modules
  Object.assign(window, {
    showScreen,
    openModal,
    closeModal,
    showRpgAlert,
    showCombatPowerDelta,
    closeRpgAlert,
    showRpgConfirm,
    resolveRpgConfirm,
    renderCharacterSprite,
    renderWeaponSprite,
    renderItemPixelIcon,
    selectCreatorGender,
    createHero,
    refreshCharacterHUD,
    openWardrobeModal,
    selectWardrobePiece,
    flipWardrobePreview,
    saveWardrobeFashion,
    openInventoryModal,
    filterInventoryCategory,
    setInventoryPage,
    toggleHideFashion,
    toggleBagSellMode,
    sellBagItem,
    handleEquipSlotClick,
    handleBagItemClick,
    sortInventoryBag,
    expandBagSlots,
    cleanupExpiredInventory,
    openShop,
    filterShopCategory,
    shopTryOn,
    shopTryOnByIndex,
    resetShopTryOn,
    shopRandomTryOn,
    shopToggleHide,
    shopBuyTriedItem,
    shopChangePage,
    shopGoToPage,
    createIconCanvasElement,
    toggleShopAuraPreview,
    renderShopPreview,
    renderShopHotList,
    openForgeModal,
    openForgeModalWithTab,
    switchForgeTab,
    toggleForgeFlag,
    renderForgeStoneStrip,
    selectForgeStone,
    executeForgeEnhance,
    toggleAutoEnhance,
    executeForgeRefine,
    unlockForgeSocket,
    socketForgeGem,
    unsocketForgeGem,
    executeCombineGems,
    executeTransferEnhance,
    openQuestModal,
    switchQuestTab,
    setQuestPage,
    claimQuestReward,
    refreshMailBadge,
    checkUnreadMailsRealtime,
    startMailRealtimePolling,
    openMailModal,
    switchMailTab,
    setMailPage,
    setArenaRoomPage,
    sendComposeMail,
    selectMailItem,
    claimSingleMail,
    claimAllMails,
    deleteSingleMail,
    deleteReadMails,
    openShopGiftModal,
    submitShopGift,
    openGameHallModal,
    loadRoomList,
    openCreateRoomModal,
    submitCreateRoom,
    joinRoomById,
    confirmJoinPasswordRoom,
    leaveRoom,
    toggleRoomReady,
    startMatch,
    startSandboxGame,
    selectBattleSkill,
    selectPetSkill,
    petSelectSlot,
    petFeed,
    petFeedSelected,
    petDeploy,
    petEvolve,
    petEquipGear,
    petRename,
    petAction,
    loadPets,
    renderPetModal,
    confirmExitBattle,
    showBattleOverScreen,
    updateBattleOverRewards,
    proceedToBattleCards,
    pickBattleRewardCard,
    exitBattleOverToLobby,
    retryBattleFromOver,
    openPetModal,
    openGuildModal,
    createOrJoinGuild,
    guildSwitchTab,
    guildSetMemberPage,
    loadGuildHall,
    guildDonate,
    guildRename,
    guildWarBattle,
    guildBuy,
    guildApply,
    guildRespondInvite,
    guildHandleApplication,
    guildInvitePlayer,
    guildSetEmblem,
    guildEditNotice,
    guildPartyJoin,
    guildPartyLeave,
    openMarriageModal,
    proposeMarriage,
    openRankingModal,
    switchHofTab,
    hofSetPage,
    hofSelect,
    openArenaModal,
    arenaSelectThrowTarget,
    arenaToggleCreate,
    arenaLoadRooms,
    arenaCreateRoom,
    arenaQuickMatch,
    arenaJoinRoom,
    arenaSendChat,
    arenaThrow,
    arenaSwitchTeam,
    arenaAddBot,
    arenaRemoveBot,
    arenaToggleReady,
    arenaStartBattle,
    arenaLeaveRoom,
    openHofTopEquip,
    openSpaModal,
    soakInSpa,
    openSettingsModal,
    updateAudioSettings,
    toggleFullscreenMode,
    handleLogout,
    toggleLobbyChat,
    sendLobbyChat,
    initLobby,
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLobby);
  } else {
    initLobby();
  }

  window.addEventListener('pagehide', () => {
    try {
      if (ArenaState && ArenaState.roomId > 0 && navigator.sendBeacon) {
        const blob = new Blob([JSON.stringify({ action: 'leave', room_id: ArenaState.roomId })], { type: 'application/json' });
        navigator.sendBeacon('api/arena.php', blob);
      }
    } catch (_) {}
  });
})();
