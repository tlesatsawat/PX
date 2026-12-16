/**
 * Pixel Legends Online - Frame-Accurate Pixel Art SpriteAnimator, VFX Player,
 * Unified 64x64 Item Icon Resolver, and Live DOM Sprite-Sheet Canvas Loop.
 * Reads frameWidth, frameHeight, footY, frameCount & fps from window.ASSET_MANIFEST.
 * Never renders a full spritesheet at once; always clips exact single frames with nearest-neighbor.
 */
(function (global) {
  'use strict';

  const imgCache = Object.create(null);

  function getCachedImage(src) {
    if (!src) return null;
    const ver = (global.ASSET_MANIFEST && global.ASSET_MANIFEST.version) || 'assets4_spritesheet_v1';
    const url = src.includes('?') ? src : `${src}?v=${ver}`;
    if (!imgCache[url]) {
      const img = new Image();
      img.src = url;
      imgCache[url] = img;
    }
    return imgCache[url];
  }

  function findManifestEntry(category, key) {
    const m = global.ASSET_MANIFEST;
    if (!m) return null;
    if (category && m[category] && m[category][key]) return m[category][key];
    for (const cat of ['heroes', 'skins', 'pets', 'bosses', 'monsters']) {
      if (m[cat] && m[cat][key]) return m[cat][key];
    }
    return null;
  }

  function hashStr(s) {
    let h = 2166136261;
    const str = String(s || '');
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  const UNIFIED_POOLS = {
    weapon_melee: Array.from({ length: 16 }, (_, i) => `assets/ui/items/elem_${String(i + 1).padStart(2, '0')}.png`),
    weapon_ranged: Array.from({ length: 10 }, (_, i) => `assets/ui/items/bow_${String(i + 1).padStart(2, '0')}.png`),
    armor: Array.from({ length: 12 }, (_, i) => `assets/ui/items/shield_${String(i + 1).padStart(2, '0')}.png`),
    accessory: Array.from({ length: 8 }, (_, i) => `assets/ui/items/relic_${String(i + 1).padStart(2, '0')}.png`),
    pet_egg: [
      'assets/ui/items/pet_egg_griffin.png',
      'assets/ui/items/pet_egg_kraken.png',
      'assets/ui/items/pet_egg_nine_tailed_fox.png',
      'assets/ui/items/pet_egg_phoenix.png',
      'assets/ui/items/pet_egg_unicorn_white.png',
    ],
    currency: [
      'assets/ui/icons/coin_gold_64.png',
      'assets/ui/icons/coin_diamond_64.png',
      'assets/ui/icons/coin_guild_64.png',
      'assets/ui/icons/coin_token_64.png',
    ],
  };

  function resolveUnifiedItemIcon(item) {
    if (!item) return UNIFIED_POOLS.accessory[0];
    const rawSrc = String(item.pixel_sprite || item.sprite_data || '').trim();
    if (rawSrc.startsWith('data:image/') || rawSrc.startsWith('assets/ui/items/') || rawSrc.startsWith('assets/ui/pets/')) {
      return rawSrc;
    }
    const code = String(item.code || item.item_code || '').toLowerCase();
    const name = String(item.name || '').toLowerCase();
    const slot = String(item.slot_type || item.type || '').toLowerCase();
    const cat = String(item.category || item.raw_category || '').toLowerCase();
    const seed = hashStr(code || name || item.id || item.item_id || slot);

    if (code.startsWith('egg_') || code.includes('pet_egg') || name.includes('ไข่') || slot === 'pet' || cat === 'pet') {
      return UNIFIED_POOLS.pet_egg[seed % UNIFIED_POOLS.pet_egg.length];
    }
    if (slot === 'weapon' || cat === 'weapon' || code.startsWith('wpn_')) {
      if (code.includes('bow') || code.includes('gun') || code.includes('cannon') || name.includes('ธนู') || name.includes('ปืน')) {
        return UNIFIED_POOLS.weapon_ranged[seed % UNIFIED_POOLS.weapon_ranged.length];
      }
      return UNIFIED_POOLS.weapon_melee[seed % UNIFIED_POOLS.weapon_melee.length];
    }
    if (['armor', 'cloth', 'helmet', 'hat', 'shield', 'boots', 'gloves'].includes(slot) || ['armor', 'cloth', 'helmet', 'hat'].includes(cat)) {
      return UNIFIED_POOLS.armor[seed % UNIFIED_POOLS.armor.length];
    }
    if (['ring', 'ring1', 'ring2', 'necklace', 'bracelet', 'wings', 'wing', 'title', 'bubble', 'wedding'].includes(slot) || ['fashion', 'wing', 'ring', 'necklace'].includes(cat)) {
      return UNIFIED_POOLS.accessory[seed % UNIFIED_POOLS.accessory.length];
    }
    if (code.includes('gold') || code.includes('coin') || code.includes('gem') || code.includes('diamond') || name.includes('เหรียญ') || name.includes('เพชร')) {
      return UNIFIED_POOLS.currency[seed % UNIFIED_POOLS.currency.length];
    }
    if (slot.includes('stone') || cat.includes('stone') || cat === 'gem' || cat === 'material' || cat === 'consumable' || name.includes('หิน') || name.includes('ยา')) {
      return UNIFIED_POOLS.accessory[seed % UNIFIED_POOLS.accessory.length];
    }
    return UNIFIED_POOLS.accessory[seed % UNIFIED_POOLS.accessory.length];
  }

  class SpriteAnimator {
    constructor(category, key) {
      this.category = category;
      this.key = key;
      this.entry = findManifestEntry(category, key);
      this.currentAnim = 'idle';
      this.frameIndex = 0;
      this.timer = 0;
      this.loop = true;
      this.finished = false;
      this.onComplete = null;
      this._preload();
    }

    _preload() {
      if (!this.entry) return;
      if (this.entry.animations) {
        Object.values(this.entry.animations).forEach((a) => getCachedImage(a.src));
      } else if (this.entry.sheet) {
        getCachedImage(this.entry.sheet);
      } else if (this.entry.src) {
        getCachedImage(this.entry.src);
      }
    }

    setEntity(category, key) {
      this.category = category;
      this.key = key;
      this.entry = findManifestEntry(category, key);
      this._preload();
      this.play('idle', { loop: true, force: true });
    }

    play(animName, opts = {}) {
      const { loop = (animName === 'idle' || animName === 'walk'), onComplete = null, force = false } = opts;
      if (!force && this.currentAnim === animName && !this.finished && loop) return;
      const anims = (this.entry && this.entry.animations) || {};
      const resolved = Object.keys(anims).length
        ? (anims[animName] ? animName : (anims.idle ? 'idle' : Object.keys(anims)[0] || 'idle'))
        : animName;
      this.currentAnim = resolved;
      this.frameIndex = 0;
      this.timer = 0;
      this.loop = Boolean(loop);
      this.finished = false;
      this.onComplete = typeof onComplete === 'function' ? onComplete : null;
    }

    update(dt) {
      if (!this.entry) return;

      // Mode A: 4x4 Animated Sprite Sheet (61 Curated Skins)
      if (!this.entry.animations && this.entry.sheet) {
        const count = this.currentAnim === 'hurt' ? 2 : Number(this.entry.framesPerRow || 4);
        const fps = this.currentAnim === 'attack' ? 11 : (this.currentAnim === 'walk' ? 9 : 6);
        this._advance(dt, count, fps);
        return;
      }

      // Mode B: Horizontal single-row Animated Sprite Sheet (Pets)
      if (!this.entry.animations && this.entry.src && Number(this.entry.frames || 1) > 1) {
        this._advance(dt, Number(this.entry.frames), Number(this.entry.fps || 6));
        return;
      }

      // Mode C: Separate strip per animation (5 Heroes, 6 Bosses, 4 Monsters)
      if (this.entry.animations) {
        const anim = this.entry.animations[this.currentAnim] || this.entry.animations.idle;
        if (!anim) return;
        this._advance(dt, Math.max(1, Number(anim.frames || 1)), Math.max(1, Number(anim.fps || 8)));
      }
    }

    _advance(dt, count, fps) {
      const frameDur = 1 / Math.max(1, fps);
      this.timer += dt;
      while (this.timer >= frameDur) {
        this.timer -= frameDur;
        if (this.frameIndex + 1 < count) {
          this.frameIndex += 1;
        } else if (this.loop) {
          this.frameIndex = 0;
        } else {
          this.frameIndex = count - 1;
          if (!this.finished) {
            this.finished = true;
            const cb = this.onComplete;
            this.onComplete = null;
            if (cb) cb();
          }
          break;
        }
      }
    }

    draw(ctx, x, y, opts = {}) {
      if (!this.entry) return false;
      const scale = Number(opts.scale || 1);
      const flipX = Boolean(opts.flipX);
      const alpha = opts.alpha !== undefined ? Number(opts.alpha) : 1;

      // Mode A: 4x4 Animated Skin Sprite Sheet
      if (!this.entry.animations && this.entry.sheet) {
        const img = getCachedImage(this.entry.sheet);
        if (!img || !img.complete || img.naturalWidth === 0) return false;
        const fw = Number(this.entry.frameWidth || 96);
        const fh = Number(this.entry.frameHeight || 96);
        const footY = Number(this.entry.footY || 88);
        const rows = this.entry.rows || { idle: 0, walk: 1, attack: 2, hurt: 3 };
        const row = rows[this.currentAnim] !== undefined ? rows[this.currentAnim] : 0;
        const maxCol = Math.max(0, Math.floor(img.naturalWidth / fw) - 1);
        const col = Math.min(maxCol, Math.max(0, this.frameIndex));
        let aMult = 1;
        let deathY = 0;
        if (this.currentAnim === 'death') {
          deathY = this.frameIndex * 5 * scale;
          aMult = Math.max(0.25, 1 - this.frameIndex * 0.25);
        }
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha * aMult));
        ctx.translate(Math.round(x), Math.round(y + deathY));
        if (flipX) ctx.scale(-1, 1);
        const dw = Math.round(fw * scale);
        const dh = Math.round(fh * scale);
        ctx.drawImage(img, col * fw, row * fh, fw, fh, Math.round(-dw / 2), Math.round(-footY * scale), dw, dh);
        ctx.restore();
        return true;
      }

      // Mode B: Horizontal strip (Pets)
      if (!this.entry.animations && this.entry.src) {
        const img = getCachedImage(this.entry.src);
        if (!img || !img.complete || img.naturalWidth === 0) return false;
        const fw = Number(this.entry.frameWidth || 64);
        const fh = Number(this.entry.frameHeight || 64);
        const footY = Number(this.entry.footY || Math.round(fh * 0.92));
        const maxIdx = Math.max(0, Math.floor(img.naturalWidth / fw) - 1);
        const idx = Math.min(maxIdx, Math.max(0, this.frameIndex));
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.translate(Math.round(x), Math.round(y));
        if (flipX) ctx.scale(-1, 1);
        const dw = Math.round(fw * scale);
        const dh = Math.round(fh * scale);
        ctx.drawImage(img, idx * fw, 0, fw, fh, Math.round(-dw / 2), Math.round(-footY * scale), dw, dh);
        ctx.restore();
        return true;
      }

      // Mode C: Separate strip per animation (Heroes, Bosses, Monsters)
      if (!this.entry.animations) return false;
      const anim = this.entry.animations[this.currentAnim] || this.entry.animations.idle;
      if (!anim) return false;
      const img = getCachedImage(anim.src);
      if (!img || !img.complete || img.naturalWidth === 0) {
        // Fallback crisp animated pixel-art silhouette so gameplay never stalls while loading
        const bob = Math.sin(performance.now() * 0.01) * 3;
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y + bob));
        ctx.fillStyle = this.category === 'bosses' ? '#b91c1c' : (this.category === 'monsters' ? '#ea580c' : '#38bdf8');
        const rw = Math.round(32 * scale);
        const rh = Math.round(48 * scale);
        ctx.fillRect(-rw / 2, -rh, rw, rh);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-rw / 4, -rh - Math.round(14 * scale), rw / 2, Math.round(14 * scale));
        ctx.restore();
        return true;
      }

      const fw = Number(this.entry.frameWidth || 96);
      const fh = Number(this.entry.frameHeight || 96);
      const footY = Number(this.entry.footY || Math.round(fh * 0.92));
      const maxIdx = Math.max(0, Math.floor(img.naturalWidth / fw) - 1);
      const idx = Math.min(maxIdx, Math.max(0, this.frameIndex));

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(Math.round(x), Math.round(y));
      if (flipX) ctx.scale(-1, 1);
      const dw = Math.round(fw * scale);
      const dh = Math.round(fh * scale);
      ctx.drawImage(img, idx * fw, 0, fw, fh, Math.round(-dw / 2), Math.round(-footY * scale), dw, dh);
      ctx.restore();
      return true;
    }
  }

  class VfxInstance {
    constructor(vfxKey, x, y, scale = 1.25) {
      const m = global.ASSET_MANIFEST && global.ASSET_MANIFEST.vfx;
      this.meta = (m && m[vfxKey]) || (m && m.vfx_heavy_hit) || (m && m.vfx_explosion) || null;
      this.x = x;
      this.y = y;
      this.scale = scale;
      this.frameIndex = 0;
      this.timer = 0;
      this.done = !this.meta;
      if (this.meta) getCachedImage(this.meta.src);
    }

    update(dt) {
      if (this.done || !this.meta) return;
      const fps = Math.max(1, Number(this.meta.fps || 14));
      const count = Math.max(1, Number(this.meta.frames || 1));
      this.timer += dt;
      const frameDur = 1 / fps;
      while (this.timer >= frameDur) {
        this.timer -= frameDur;
        this.frameIndex += 1;
        if (this.frameIndex >= count) {
          this.done = true;
          break;
        }
      }
    }

    draw(ctx) {
      if (this.done || !this.meta) return;
      const img = getCachedImage(this.meta.src);
      if (!img || !img.complete || img.naturalWidth === 0) return;
      const fw = Number(this.meta.frameWidth || 128);
      const fh = Number(this.meta.frameHeight || 128);
      const idx = Math.min(Math.max(0, Math.floor(img.naturalWidth / fw) - 1), this.frameIndex);
      const dw = Math.round(fw * this.scale);
      const dh = Math.round(fh * this.scale);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, idx * fw, 0, fw, fh, Math.round(this.x - dw / 2), Math.round(this.y - dh / 2), dw, dh);
      ctx.restore();
    }
  }

  // Global DOM Sprite-Sheet Canvas Animator (60fps shared rAF loop for Lobby, Inventory, Wardrobe, Pet House, Dungeon Room)
  const domAnimMap = new WeakMap();
  let domLoopRunning = false;
  let lastDomTs = 0;

  function stepDomSpriteCanvases(ts) {
    const dt = lastDomTs ? Math.min(0.05, (ts - lastDomTs) / 1000) : 0.016;
    lastDomTs = ts;
    const canvases = document.querySelectorAll('canvas.sprite-sheet-canvas');
    canvases.forEach((cv) => {
      if (!cv.offsetParent && cv.offsetWidth === 0) return; // skip hidden modals
      const cat = cv.dataset.spriteCat || 'heroes';
      const key = cv.dataset.spriteKey || 'hero_swordsman';
      const anim = cv.dataset.spriteAnim || 'idle';
      let rec = domAnimMap.get(cv);
      if (!rec || rec.cat !== cat || rec.key !== key) {
        const inst = new SpriteAnimator(cat, key);
        inst.play(anim, { loop: true, force: true });
        rec = { cat, key, inst };
        domAnimMap.set(cv, rec);
      }
      rec.inst.update(dt);
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.imageSmoothingEnabled = false;
      const fh = Number((rec.inst.entry && rec.inst.entry.frameHeight) || 96);
      const scale = Number(cv.dataset.spriteScale || ((cv.height * 0.82) / fh));
      rec.inst.draw(ctx, cv.width / 2, cv.height * 0.92, { scale });
    });
    global.requestAnimationFrame(stepDomSpriteCanvases);
  }

  function startDomLoop() {
    if (domLoopRunning || typeof document === 'undefined') return;
    domLoopRunning = true;
    global.requestAnimationFrame(stepDomSpriteCanvases);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startDomLoop);
    } else {
      startDomLoop();
    }
  }

  SpriteAnimator.resolveUnifiedItemIcon = resolveUnifiedItemIcon;
  SpriteAnimator.startDomLoop = startDomLoop;

  global.SpriteAnimator = SpriteAnimator;
  global.VfxInstance = VfxInstance;
  global.getCuratedImage = getCachedImage;
  global.resolveUnifiedItemIcon = resolveUnifiedItemIcon;
})(typeof window !== 'undefined' ? window : globalThis);
