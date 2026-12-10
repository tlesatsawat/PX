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
    creatorGender: 'male',
    wardrobeFacing: 1,
    shopItems: [],
    shopCategory: 'featured',
    quests: [],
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
    document.querySelectorAll('.game-screen').forEach((el) => {
      el.classList.toggle('active', el.id === normalized);
    });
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

  function openModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('active');
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('active');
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
      const scale = w <= 64
        ? (hasBigEffect ? 1.25 : 1.75)
        : Math.max(1.5, Math.min(w, h) / (hasBigEffect ? 54 : 34));

      window.PixelAuth.drawPixelAvatar(ctx, w * 0.5, h * 0.54, scale, {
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
      if (data.stats) LobbyState.stats = data.stats;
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

  function positionTooltip(event) {
    const tip = document.getElementById('item-tooltip');
    if (!tip || tip.style.display === 'none') return;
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
    LobbyState.bagCategory = cat;
    document.querySelectorAll('[data-bag-cat]').forEach((b) => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderInventoryModal();
  }

  function renderInventoryModal() {
    const eq = LobbyState.equipped || {};
    const st = LobbyState.stats || {};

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

    // Character preview inside inventory
    const invCv = document.getElementById('inv-char-canvas');
    if (invCv) renderCharacterSprite(invCv, LobbyState.character, eq);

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

    // Render Bag Grid
    const grid = document.getElementById('inv-bag-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const cat = LobbyState.bagCategory;
    const filteredBag = (LobbyState.bag || []).filter((item) => {
      if (cat === 'all') return true;
      const t = String(item.type || '').toLowerCase();
      const s = String(item.slot_type || '').toLowerCase();
      if (cat === 'equipment') return Boolean(SLOT_LABELS_TH[s]);
      if (cat === 'material') return t.includes('stone') || t === 'gem' || t === 'material' || t === 'socket_drill';
      if (cat === 'consumable') return t === 'consumable' || t === 'potion' || t === 'food' || t === 'energy' || t === 'chest';
      return true;
    });

    if (filteredBag.length === 0) {
      grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:32px; color:var(--text-muted);">ไม่มีไอเทมในหมวดหมู่นี้</div>`;
      return;
    }

    filteredBag.forEach((item) => {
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
      cell.onclick = () => handleBagItemClick(item);
      cell.oncontextmenu = (e) => {
        e.preventDefault();
        handleBagItemContext(item);
      };

      grid.appendChild(cell);
    });
  }

  async function handleEquipSlotClick(slotKey) {
    const item = LobbyState.equipped[slotKey];
    if (!item) return;
    try {
      const data = await apiFetch('api/inventory.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'unequip', inventory_id: item.id, equip_slot: slotKey }),
      });
      await refreshCharacterHUD();
      renderInventoryModal();
      showRpgAlert('ถอดอุปกรณ์', data.message || 'ถอดอุปกรณ์เรียบร้อย', 'images/icon_bag.png');
    } catch (err) {
      showRpgAlert('ไม่สามารถถอดอุปกรณ์', err.message, 'images/icon_alert.png');
    }
  }

  async function handleBagItemClick(item) {
    const slotType = String(item.slot_type || '').toLowerCase();
    const itemType = String(item.type || '').toLowerCase();
    try {
      if (SLOT_LABELS_TH[slotType] || slotType === 'ring') {
        const data = await apiFetch('api/inventory.php', {
          method: 'POST',
          body: JSON.stringify({ action: 'equip', inventory_id: item.id }),
        });
        await refreshCharacterHUD();
        renderInventoryModal();
        showRpgAlert('สวมใส่สำเร็จ', data.message || `สวมใส่ ${item.name} แล้ว`, 'images/icon_battle.png');
      } else if (['consumable', 'potion', 'food', 'energy', 'chest', 'exp_book'].includes(itemType)) {
        const data = await apiFetch('api/inventory.php', {
          method: 'POST',
          body: JSON.stringify({ action: 'use', inventory_id: item.id, quantity: 1 }),
        });
        await refreshCharacterHUD();
        renderInventoryModal();
        showRpgAlert('ใช้งานไอเทม', data.message, 'images/icon_alchemy.png');
      } else {
        showRpgAlert(item.name, `${item.description || 'วัตถุดิบสำหรับอัปเกรดที่โรงตีเหล็ก'}`, 'images/icon_gem.png');
      }
    } catch (err) {
      showRpgAlert('ดำเนินการไม่สำเร็จ', err.message, 'images/icon_alert.png');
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
  }

  function filterShopCategory(cat, btn) {
    LobbyState.shopCategory = cat;
    document.querySelectorAll('.shop-cat-btn').forEach((b) => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderShopItems();
  }

  function renderShopItems() {
    const grid = document.getElementById('shop-items-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const cat = LobbyState.shopCategory;
    const filtered = LobbyState.shopItems.filter((item) => {
      if (cat === 'featured') return true;
      const ic = String(item.category || '').toLowerCase();
      const it = String(item.type || '').toLowerCase();
      const sl = String(item.slot_type || '').toLowerCase();
      if (cat === 'weapon') return sl === 'weapon' || ic === 'weapon';
      if (cat === 'armor') return ['armor', 'helmet', 'gloves', 'boots'].includes(sl) || ic === 'armor';
      if (cat === 'stone') return ic === 'stone' || ic === 'gem' || it.includes('stone') || it === 'gem';
      if (cat === 'consumable') return ic === 'consumable' || it === 'potion' || it === 'consumable';
      if (cat === 'fashion') return ['wings', 'title', 'ring1', 'necklace'].includes(sl) || ic === 'fashion';
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:30px; color:var(--text-muted);">ยังไม่มีสินค้าในหมวดนี้</div>';
      return;
    }

    filtered.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'shop-item-card';
      const color = getRarityColor(item.rarity);
      const useGems = Number(item.price_gems || 0) > 0 && Number(item.price_coins || 0) <= 0;
      const priceVal = useGems ? Number(item.price_gems) : Number(item.price_coins || item.price || 100);
      const currencyIcon = useGems ? iconImg('icon_gem.png') : iconImg('icon_coin.png');

      const head = document.createElement('div');
      head.style.cssText = 'display:flex; gap:10px; align-items:center;';
      const iconWrap = document.createElement('div');
      iconWrap.className = `inv-slot rarity-${String(item.rarity || 'common').toLowerCase()}`;
      iconWrap.style.flexShrink = '0';
      iconWrap.appendChild(createIconCanvasElement(item, 40));

      const meta = document.createElement('div');
      meta.innerHTML = `
        <div style="font-weight:700; color:${color}; font-size:13px;">${escapeHtml(item.name)}</div>
        <div style="font-size:11px; color:var(--text-muted);">${escapeHtml(item.description || '')}</div>
      `;
      head.appendChild(iconWrap);
      head.appendChild(meta);

      const foot = document.createElement('div');
      foot.style.cssText = 'display:flex; flex-direction:column; gap:6px; border-top:1px solid var(--border-iron); padding-top:8px;';

      const maxBuy = Math.max(1, Number(item.max_buy_per_tx || 99));
      let curQty = 1;

      const qtyRow = document.createElement('div');
      qtyRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:6px;';
      const qtyLimitTxt = document.createElement('span');
      qtyLimitTxt.style.cssText = 'font-size:10px; color:var(--text-muted);';
      qtyLimitTxt.textContent = `สูงสุด ${maxBuy} ชิ้น/ครั้ง`;

      const stepper = document.createElement('div');
      stepper.style.cssText = 'display:flex; align-items:center; gap:4px;';
      const btnMinus = document.createElement('button');
      btnMinus.type = 'button';
      btnMinus.className = 'rpg-btn rpg-btn-ghost';
      btnMinus.style.cssText = 'padding:2px 7px; font-size:12px; min-width:24px;';
      btnMinus.textContent = '-';
      const qtyInput = document.createElement('input');
      qtyInput.type = 'number';
      qtyInput.min = '1';
      qtyInput.max = String(maxBuy);
      qtyInput.value = '1';
      qtyInput.className = 'rpg-input';
      qtyInput.style.cssText = 'width:46px; padding:2px 4px; text-align:center; font-size:12px;';
      const btnPlus = document.createElement('button');
      btnPlus.type = 'button';
      btnPlus.className = 'rpg-btn rpg-btn-ghost';
      btnPlus.style.cssText = 'padding:2px 7px; font-size:12px; min-width:24px;';
      btnPlus.textContent = '+';

      stepper.appendChild(btnMinus);
      stepper.appendChild(qtyInput);
      stepper.appendChild(btnPlus);
      qtyRow.appendChild(qtyLimitTxt);
      qtyRow.appendChild(stepper);

      const buyRow = document.createElement('div');
      buyRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center;';
      const totalPriceEl = document.createElement('strong');
      totalPriceEl.style.color = useGems ? '#7cd4ff' : '#ffd966';
      const syncQty = (val) => {
        curQty = Math.max(1, Math.min(maxBuy, Math.floor(Number(val) || 1)));
        qtyInput.value = String(curQty);
        totalPriceEl.innerHTML = `${currencyIcon} ${(priceVal * curQty).toLocaleString()}`;
      };
      syncQty(1);
      btnMinus.onclick = () => syncQty(curQty - 1);
      btnPlus.onclick = () => syncQty(curQty + 1);
      qtyInput.onchange = () => syncQty(qtyInput.value);

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'rpg-btn rpg-btn-gold';
      buyBtn.style.padding = '5px 10px';
      buyBtn.textContent = 'ซื้อเลย';
      buyBtn.onclick = () => buyShopItem(item, curQty);

      buyRow.appendChild(totalPriceEl);
      buyRow.appendChild(buyBtn);
      foot.appendChild(qtyRow);
      foot.appendChild(buyRow);

      card.appendChild(head);
      card.appendChild(foot);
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
        <div style="display:flex; gap:12px; flex-wrap:wrap; margin-top:4px; font-size:12px;">
          <label><input type="checkbox" ${LobbyState.forgeFlags.use_lucky ? 'checked' : ''} onchange="toggleForgeFlag('use_lucky', this.checked)"> ${iconImg('icon_stat_luk.png')} หินนำโชค +15% (${luckyCount})</label>
          <label><input type="checkbox" ${LobbyState.forgeFlags.use_protect ? 'checked' : ''} onchange="toggleForgeFlag('use_protect', this.checked)"> ${iconImg('icon_stat_def.png')} หินกันลด (${protectCount})</label>
          <label><input type="checkbox" ${LobbyState.forgeFlags.use_shield ? 'checked' : ''} onchange="toggleForgeFlag('use_shield', this.checked)"> ${iconImg('icon_stat_def.png')} หินกันแตก (${shieldCount})</label>
        </div>
      `;

      actions.innerHTML = `
        <button type="button" class="rpg-btn rpg-btn-primary" style="width:100%; padding:10px;" ${!selected || curLvl >= 15 ? 'disabled' : ''} onclick="executeForgeEnhance()">
          ${iconImg('icon_forge.png')} ตีบวกทันที (+${nextLvl})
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
     9. QUESTS MODAL
     ========================================================================= */

  async function openQuestModal() {
    openModal('modal-quests');
    const container = document.getElementById('quest-list-container');
    if (container) container.innerHTML = '<div style="text-align:center; padding:30px;">กำลังโหลดภารกิจ...</div>';
    try {
      const data = await apiFetch('api/quest.php?action=list');
      LobbyState.quests = data.quests || [];
    } catch (err) {
      LobbyState.quests = [];
    }
    renderQuestList();
  }

  function switchQuestTab(tab, btn) {
    LobbyState.questTab = tab;
    document.querySelectorAll('[data-quest-tab]').forEach((b) => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderQuestList();
  }

  function renderQuestList() {
    const container = document.getElementById('quest-list-container');
    if (!container) return;
    container.innerHTML = '';

    const list = (LobbyState.quests || []).filter((q) => q.category === LobbyState.questTab);
    if (list.length === 0) {
      container.innerHTML = '<div style="text-align:center; padding:32px; color:var(--text-muted);">ยังไม่มีภารกิจในหมวดนี้</div>';
      return;
    }

    list.forEach((q) => {
      const pct = Math.min(100, Math.round((Number(q.progress || 0) / Math.max(1, Number(q.target_count || 1))) * 100));
      const card = document.createElement('div');
      card.style.cssText = 'background:#130f20; border:1.5px solid var(--border-iron); border-radius:6px; padding:12px; display:flex; justify-content:space-between; align-items:center; gap:12px;';

      let rewardText = [];
      if (q.reward_coins) rewardText.push(`${iconImg('icon_coin.png')} ${q.reward_coins}`);
      if (q.reward_gems) rewardText.push(`${iconImg('icon_gem.png')} ${q.reward_gems}`);
      if (q.reward_exp) rewardText.push(`${iconImg('icon_success.png')} ${q.reward_exp} EXP`);
      if (q.reward_item_name) rewardText.push(`${iconImg('icon_gift.png')} ${escapeHtml(q.reward_item_name)} x${q.reward_item_qty || 1}`);

      card.innerHTML = `
        <div style="flex:1;">
          <div style="font-weight:700; color:var(--text-gold); font-size:14px;">${escapeHtml(q.title)}</div>
          <div style="font-size:12px; color:var(--text-muted); margin:2px 0 6px;">${escapeHtml(q.description)}</div>
          <div style="display:flex; align-items:center; gap:10px;">
            <div style="flex:1; height:8px; background:#090710; border-radius:4px; overflow:hidden;">
              <div style="width:${pct}%; height:100%; background:${q.can_claim ? '#47d176' : '#3b9eff'};"></div>
            </div>
            <span style="font-size:11px; color:#cfc7df;">${q.progress}/${q.target_count}</span>
          </div>
          <div style="font-size:11px; color:#ffd966; margin-top:6px;">รางวัล: ${rewardText.join(' • ') || '-'}</div>
        </div>
      `;

      const btn = document.createElement('button');
      btn.type = 'button';
      if (q.is_claimed) {
        btn.className = 'rpg-btn rpg-btn-ghost';
        btn.innerHTML = `${iconImg('icon_success.png')} รับแล้ว`;
        btn.disabled = true;
      } else if (q.can_claim) {
        btn.className = 'rpg-btn rpg-btn-emerald';
        btn.innerHTML = `${iconImg('icon_gift.png')} รับรางวัล`;
        btn.onclick = () => claimQuestReward(q.id);
      } else {
        btn.className = 'rpg-btn rpg-btn-ghost';
        btn.textContent = 'กำลังทำ';
        btn.disabled = true;
      }
      card.appendChild(btn);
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
      await openQuestModal();
      showRpgAlert(data.leveled_up ? 'LEVEL UP!' : 'รับรางวัลภารกิจสำเร็จ!', data.message, data.leveled_up ? 'images/icon_trophy.png' : 'images/icon_gift.png');
    } catch (err) {
      showRpgAlert('รับรางวัลไม่สำเร็จ', err.message, 'images/icon_alert.png');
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
    document.getElementById('room-host-meta').innerHTML = `Lv.${host.level || 1} | ${iconImg('icon_battle.png')} พลังรบ ${host.combat_power || host.power || 100}`;
    document.getElementById('room-host-weapon').textContent = `อาวุธ: ${host.weapon_name || 'อาวุธประจำกาย'}`;
    renderCharacterSprite(document.getElementById('room-host-canvas'), host, host.equipped || LobbyState.equipped);

    const guestCard = document.getElementById('room-guest-card');
    const guestCv = document.getElementById('room-guest-canvas');
    if (guest) {
      guestCard.classList.remove('empty');
      document.getElementById('room-guest-name').textContent = guest.name || 'ผู้ท้าชิง';
      document.getElementById('room-guest-meta').innerHTML = `Lv.${guest.level || 1} | ${iconImg('icon_battle.png')} พลังรบ ${guest.combat_power || guest.power || 100}`;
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

  function selectBattleSkill(skillKey) {
    if (typeof window.activateBattleSkill === 'function') {
      window.activateBattleSkill(skillKey);
    } else if (typeof window.setBattleSkill === 'function') {
      window.setBattleSkill(skillKey);
    }
  }

  async function confirmExitBattle() {
    const ok = await showRpgConfirm('ยอมแพ้และออกจากสนามรบ', 'คุณต้องการยอมแพ้และกลับสู่เมืองหลวงใช่หรือไม่?');
    if (!ok) return;
    if (typeof window.stopBattle === 'function') window.stopBattle();
    showScreen('screen-lobby');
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

    function renderFrame() {
      tick++;
      ctx.clearRect(0, 0, W, H);

      if (isWin) {
        // Fireworks / celebration sparkles
        BattleOverState.sparks.forEach((sp) => {
          sp.x += sp.vx;
          sp.y += sp.vy;
          if (sp.x < 95 || sp.x > 315 || sp.y < 6 || sp.y > 74) {
            sp.x = 195 + (Math.random() - 0.5) * 35;
            sp.y = 32 + (Math.random() - 0.5) * 20;
          }
          ctx.fillStyle = sp.color;
          ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.r, sp.r);
        });

        // Balloons
        const balloons = [
          { x: 122, y: 34, c: '#60a5fa' },
          { x: 138, y: 26, c: '#c084fc' },
          { x: 268, y: 28, c: '#a78bfa' },
          { x: 282, y: 38, c: '#fbbf24' },
        ];
        balloons.forEach((b, i) => {
          const by = b.y + Math.sin(tick * 0.05 + i) * 3;
          ctx.strokeStyle = 'rgba(255,255,255,0.6)';
          ctx.beginPath();
          ctx.moveTo(b.x, by + 10);
          ctx.lineTo(b.x, by + 26);
          ctx.stroke();
          ctx.fillStyle = b.c;
          ctx.beginPath();
          ctx.ellipse(b.x, by, 8, 10, 0, 0, Math.PI * 2);
          ctx.fill();
        });

        // WINNER Banner Ribbon
        ctx.fillStyle = '#fef3c7';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(132, 22, 138, 28, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#b45309';
        ctx.font = 'bold 16px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('WINNER', 201, 42);

        // Wooden Winner Podium
        ctx.fillStyle = '#9a3412';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2;
        ctx.fillRect(102, 130, 198, 20);
        ctx.strokeRect(102, 130, 198, 20);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(102, 126, 198, 6);

        // Flowers left & right of podium
        drawFlower(88, 130, '#f43f5e');
        drawFlower(102, 133, '#fbbf24');
        drawFlower(300, 133, '#fbbf24');
        drawFlower(314, 130, '#f472b6');

        // Player Avatar celebrating on Podium
        if (window.PixelAuth && typeof window.PixelAuth.drawPixelAvatar === 'function') {
          const me = summary.me || {};
          window.PixelAuth.drawPixelAvatar(ctx, 201, 100, 2.55, {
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

        // Defeated Enemy Slimes + White Flag + Smoke on Right Side
        for (let s = 0; s < 3; s++) {
          const sy = 115 - ((tick * 0.4 + s * 16) % 45);
          const alpha = Math.max(0, 0.35 - (115 - sy) * 0.007);
          ctx.fillStyle = `rgba(55, 65, 81, ${alpha})`;
          ctx.beginPath();
          ctx.arc(415 + s * 42, sy, 14, 0, Math.PI * 2);
          ctx.fill();
        }
        // White surrender flag
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(465, 142);
        ctx.lineTo(454, 88);
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(454, 88);
        ctx.lineTo(484, 94 + Math.sin(tick * 0.08) * 3);
        ctx.lineTo(457, 108);
        ctx.closePath();
        ctx.fill();

        drawSlime(435, 138, '#f87171', '#b91c1c', 0);
        drawSlime(488, 139, '#60a5fa', '#1d4ed8', 0);
      } else {
        // SAD / DEFEAT ATMOSPHERE: Dark storm cloud, rain, cracked grey floor, surrender flag
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(60, 134, 480, 18);
        ctx.strokeStyle = '#475569';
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
    const titleEl = document.getElementById('gameover-title');
    const ribbonEl = document.getElementById('gameover-ribbon');
    if (titleEl) titleEl.textContent = isWin ? 'Battle over' : 'Battle over — Defeat';
    if (ribbonEl) {
      const modeName = summary.mode === 'pvp' ? 'PvP Colosseum Duel' : `PvE Training [${diffLabel}]`;
      ribbonEl.textContent = isWin ? `${modeName} • VICTORY` : `${modeName} • พ่ายแพ้...`;
    }

    const me = summary.me || {};
    const opp = summary.opponent || {};
    document.getElementById('go-col-me').textContent = me.display_name || 'You';
    document.getElementById('go-col-opp').textContent = opp.display_name || 'Opponent';
    document.getElementById('go-me-level').textContent = `Lv.${String(me.level || 1).padStart(2, '0')}`;
    document.getElementById('go-opp-level').textContent = `Lv.${String(opp.level || 1).padStart(2, '0')}`;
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

  function openPetModal() {
    openModal('modal-pet');
    const pets = getAllOwnedItems().filter((i) => String(i.slot_type || i.type || '').toLowerCase().includes('pet'));
    const body = document.getElementById('pet-modal-body');
    const activePet = LobbyState.equipped.pet_slot;

    body.innerHTML = `
      <div style="display:grid; grid-template-columns:180px 1fr; gap:16px; align-items:center;">
        <div style="background:#100d1b; border:2px solid var(--border-gold); border-radius:8px; padding:14px; text-align:center;">
          <canvas id="pet-preview-cv" width="112" height="112"></canvas>
          <div style="font-weight:700; color:var(--text-gold); margin-top:6px;">${activePet ? escapeHtml(activePet.name) : 'ยังไม่ได้สวมใส่สัตว์เลี้ยง'}</div>
        </div>
        <div>
          <h4 style="margin:0 0 8px; color:var(--text-gold);">สัตว์เลี้ยงในครอบครอง (${pets.length})</h4>
          <div style="display:flex; flex-direction:column; gap:8px; max-height:240px; overflow-y:auto;">
            ${pets.length === 0 ? '<div style="color:var(--text-muted);">ยังไม่มีสัตว์เลี้ยง สามารถหาซื้อได้ที่ร้านค้าพ่อค้าหรือทำภารกิจ!</div>' : ''}
            ${pets.map((p) => `
              <div style="display:flex; justify-content:space-between; align-items:center; background:#141022; border:1px solid var(--border-iron); padding:8px 12px; border-radius:6px;">
                <span>${iconImg('icon_pet.png')} <strong>${escapeHtml(p.name)}</strong></span>
                <button type="button" class="rpg-btn rpg-btn-emerald" style="padding:4px 10px;" onclick="handleBagItemClick({id:${p.id}, slot_type:'pet_slot', name:'${escapeHtml(p.name)}'}); closeModal('modal-pet');">
                  ${Number(p.is_equipped) === 1 ? 'ออกรบอยู่' : 'นำออกรบ'}
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    const pCv = document.getElementById('pet-preview-cv');
    if (pCv && activePet) renderItemPixelIcon(pCv, activePet);
  }

  async function openGuildModal() {
    openModal('modal-guild');
    const body = document.getElementById('guild-modal-body');
    body.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:12px;">
        <div class="stat-tile">
          <span>${iconImg('icon_guild.png')} กิลด์ปัจจุบัน</span>
          <strong style="color:var(--text-gold);">${escapeHtml(LobbyState.character.guild_name || 'ยังไม่มีสังกัดกิลด์')}</strong>
        </div>
        <div style="display:flex; gap:8px;">
          <input id="guild-create-name" type="text" class="rpg-input" placeholder="ตั้งชื่อกิลด์ใหม่ (ใช้ 2,000 เหรียญทอง)" />
          <button type="button" class="rpg-btn rpg-btn-gold" style="white-space:nowrap;" onclick="createOrJoinGuild()">ก่อตั้งกิลด์</button>
        </div>
        <div style="background:#110e1c; border:1px solid var(--border-iron); border-radius:6px; padding:12px; font-size:13px; color:var(--text-muted);">
          โบนัสกิลด์: สมาชิกกิลด์จะได้รับพลังโจมตี +5% และค่าประสบการณ์โบนัส +10% ในสนามประลอง PvP
        </div>
      </div>
    `;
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
      openGuildModal();
    } catch (err) {
      showRpgAlert('แจ้งเตือนกิลด์', err.message, 'images/icon_guild.png');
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

  async function openRankingModal() {
    openModal('modal-ranking');
    const body = document.getElementById('ranking-modal-body');
    body.innerHTML = '<div style="text-align:center; padding:24px;">กำลังโหลดอันดับผู้กล้า...</div>';
    try {
      const data = await apiFetch('api/lobby.php?action=ranking');
      const rows = data.ranking || [];
      if (rows.length === 0) throw new Error('empty');
      body.innerHTML = rows
        .map(
          (r, i) => `
          <div class="stat-tile" style="margin-bottom:8px;">
            <span><strong>#${i + 1}</strong> ${escapeHtml(r.name)} (Lv.${r.level})</span>
            <strong style="color:#ff9aa6;">${iconImg('icon_battle.png')} ${Number(r.combat_power || r.power || 0).toLocaleString()}</strong>
          </div>
        `
        )
        .join('');
    } catch (e) {
      const c = LobbyState.character;
      body.innerHTML = `
        <div class="stat-tile" style="margin-bottom:8px; border-color:var(--border-gold);">
          <span><strong>#1</strong> ${escapeHtml(c.name || 'คุณ')} (Lv.${c.level || 1})</span>
          <strong style="color:#ff9aa6;">${iconImg('icon_battle.png')} ${Number(LobbyState.stats.combat_power || 100).toLocaleString()}</strong>
        </div>
      `;
    }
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
      if (localStorage.getItem('plo_chat_minimized') === '1') {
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
    handleEquipSlotClick,
    handleBagItemClick,
    sortInventoryBag,
    expandBagSlots,
    cleanupExpiredInventory,
    openShop,
    filterShopCategory,
    openForgeModal,
    openForgeModalWithTab,
    switchForgeTab,
    toggleForgeFlag,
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
    claimQuestReward,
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
    openMarriageModal,
    proposeMarriage,
    openRankingModal,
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
})();
