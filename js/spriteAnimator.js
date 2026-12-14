/**
 * Pixel Legends Online - Frame-Accurate Pixel Art SpriteAnimator & VFX Player
 * Reads frameWidth, frameHeight, footY, frameCount & fps from window.ASSET_MANIFEST.
 * Never renders a full spritesheet at once; always clips exact single frames with nearest-neighbor.
 */
(function (global) {
  'use strict';

  const imgCache = Object.create(null);

  function getCachedImage(src) {
    if (!src) return null;
    const ver = (global.ASSET_MANIFEST && global.ASSET_MANIFEST.version) || 'isekai_curated_v1';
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
    for (const cat of ['heroes', 'skins', 'bosses', 'monsters']) {
      if (m[cat] && m[cat][key]) return m[cat][key];
    }
    return null;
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
      if (this.entry && this.entry.animations) {
        Object.values(this.entry.animations).forEach((a) => getCachedImage(a.src));
      } else if (this.entry && this.entry.src) {
        getCachedImage(this.entry.src);
      }
    }

    setEntity(category, key) {
      this.category = category;
      this.key = key;
      this.entry = findManifestEntry(category, key);
      this.play('idle', { loop: true, force: true });
    }

    play(animName, opts = {}) {
      const { loop = (animName === 'idle'), onComplete = null, force = false } = opts;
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
      if (!this.entry.animations && this.entry.src) {
        // Procedural 4-frame animation for single-frame 96x96 curated skins
        const count = this.currentAnim === 'hurt' ? 2 : 4;
        const fps = this.currentAnim === 'attack' ? 10 : 6;
        this.timer += dt;
        const frameDur = 1 / fps;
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
        return;
      }
      if (!this.entry.animations) return;
      const anim = this.entry.animations[this.currentAnim] || this.entry.animations.idle;
      if (!anim) return;
      const count = Math.max(1, Number(anim.frames || 1));
      const fps = Math.max(1, Number(anim.fps || 8));
      const frameDur = 1 / fps;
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
      if (!this.entry.animations && this.entry.src) {
        const img = getCachedImage(this.entry.src);
        if (!img || !img.complete || img.naturalWidth === 0) return false;
        const fw = Number(this.entry.frameWidth || 96);
        const fh = Number(this.entry.frameHeight || 96);
        const footY = Number(this.entry.footY || 88);
        const scale = Number(opts.scale || 1);
        const flipX = Boolean(opts.flipX);
        const alpha = opts.alpha !== undefined ? Number(opts.alpha) : 1;
        let ox = 0, oy = 0, aMult = 1;
        if (this.currentAnim === 'idle') {
          oy = [0, -2, -3, -1][this.frameIndex % 4] * scale;
        } else if (this.currentAnim === 'attack') {
          ox = [-4, 12, 16, 4][this.frameIndex % 4] * scale;
          oy = [0, -5, -2, 0][this.frameIndex % 4] * scale;
        } else if (this.currentAnim === 'hurt') {
          ox = [-7, -3][this.frameIndex % 2] * scale;
        } else if (this.currentAnim === 'death') {
          oy = (this.frameIndex * 5) * scale;
          aMult = Math.max(0.25, 1 - this.frameIndex * 0.25);
        }
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha * aMult));
        ctx.translate(Math.round(x), Math.round(y));
        if (flipX) ctx.scale(-1, 1);
        const dw = Math.round(fw * scale);
        const dh = Math.round(fh * scale);
        ctx.drawImage(img, 0, 0, fw, fh, Math.round(-dw / 2 + ox), Math.round(-footY * scale + oy), dw, dh);
        ctx.restore();
        return true;
      }
      if (!this.entry.animations) return false;
      const anim = this.entry.animations[this.currentAnim] || this.entry.animations.idle;
      if (!anim) return false;
      const img = getCachedImage(anim.src);
      if (!img || !img.complete || img.naturalWidth === 0) return false;

      const fw = Number(this.entry.frameWidth || 96);
      const fh = Number(this.entry.frameHeight || 96);
      const footY = Number(this.entry.footY || Math.round(fh * 0.92));
      const maxIdx = Math.max(0, Math.floor(img.naturalWidth / fw) - 1);
      const idx = Math.min(maxIdx, Math.max(0, this.frameIndex));

      const scale = Number(opts.scale || 1);
      const flipX = Boolean(opts.flipX);
      const alpha = opts.alpha !== undefined ? Number(opts.alpha) : 1;

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(Math.round(x), Math.round(y));
      if (flipX) ctx.scale(-1, 1);
      const dw = Math.round(fw * scale);
      const dh = Math.round(fh * scale);
      const drawX = Math.round(-dw / 2);
      const drawY = Math.round(-footY * scale);
      ctx.drawImage(img, idx * fw, 0, fw, fh, drawX, drawY, dw, dh);
      ctx.restore();
      return true;
    }
  }

  class VfxInstance {
    constructor(vfxKey, x, y, scale = 1.25) {
      const m = global.ASSET_MANIFEST && global.ASSET_MANIFEST.vfx;
      this.meta = (m && m[vfxKey]) || (m && m.vfx_explosion) || null;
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

  global.SpriteAnimator = SpriteAnimator;
  global.VfxInstance = VfxInstance;
  global.getCuratedImage = getCachedImage;
})(typeof window !== 'undefined' ? window : globalThis);
