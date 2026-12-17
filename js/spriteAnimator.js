(function (global) {
  'use strict';

  const ANIM_FILE_MAP = {
    idle: 'idle',
    run: 'walk',
    walk: 'walk',
    attack: 'attack',
    hurt: 'hurt',
    death: 'death'
  };

  const ANIM_FPS = {
    idle: 7,
    run: 11,
    walk: 11,
    attack: 12,
    hurt: 10,
    death: 8
  };

  const imageCache = Object.create(null);

  function getPortraitSrc(classId) {
    return `assets/sprites/heroes/hero_${classId}.png`;
  }

  function getSheetSrc(classId, anim) {
    const fileAnim = ANIM_FILE_MAP[anim] || 'idle';
    return `assets/sprites/heroes/hero_${classId}_${fileAnim}.png`;
  }

  function loadImage(src) {
    if (!src) return null;
    if (!imageCache[src]) {
      const img = new Image();
      img.src = src;
      imageCache[src] = img;
    }
    return imageCache[src];
  }

  function preloadAll() {
    const classes = (global.HeroConfig && global.HeroConfig.CLASS_ORDER) || [
      'tank',
      'swordsman',
      'assassin',
      'mage',
      'support'
    ];
    classes.forEach((cls) => {
      loadImage(getPortraitSrc(cls));
      ['idle', 'walk', 'attack', 'hurt', 'death'].forEach((anim) => {
        loadImage(getSheetSrc(cls, anim));
      });
    });
  }

  function drawFallbackPixelHero(ctx, classId, x, y, scale, flipX, anim, timeSec) {
    const cfg = global.HeroConfig && global.HeroConfig.CLASSES[classId];
    const bodyColor = (cfg && cfg.color) || '#6ab7ff';
    const accent = (cfg && cfg.accent) || '#ffffff';
    const bob = anim === 'idle' ? Math.sin(timeSec * 5) * 2 : anim === 'run' || anim === 'walk' ? Math.abs(Math.sin(timeSec * 14)) * -4 : 0;
    const u = Math.max(2, Math.round(scale * 2.2));

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y + bob));
    if (flipX) ctx.scale(-1, 1);
    if (anim === 'death') {
      ctx.rotate(-Math.PI / 2);
      ctx.translate(0, u * 4);
    }

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-u * 5, -u, u * 10, u * 2);

    // Legs
    ctx.fillStyle = '#262338';
    ctx.fillRect(-u * 3, -u * 5, u * 2, u * 5);
    ctx.fillRect(u * 1, -u * 5, u * 2, u * 5);

    // Torso
    ctx.fillStyle = bodyColor;
    ctx.fillRect(-u * 4, -u * 13, u * 8, u * 8);

    // Head
    ctx.fillStyle = '#ffd5b5';
    ctx.fillRect(-u * 3, -u * 19, u * 6, u * 6);

    // Helmet / Hat / Hair
    ctx.fillStyle = accent;
    ctx.fillRect(-u * 4, -u * 21, u * 8, u * 3);

    // Eye
    ctx.fillStyle = '#181424';
    ctx.fillRect(u * 1, -u * 17, u, u);

    // Weapon silhouette
    ctx.fillStyle = anim === 'attack' ? '#ffe588' : '#d8e4ff';
    const lunge = anim === 'attack' ? u * 3 : 0;
    ctx.fillRect(u * 4 + lunge, -u * 12, u * 5, u * 2);

    ctx.restore();
  }

  class SpriteInstance {
    constructor(classId) {
      this.classId = classId;
      this.anim = 'idle';
      this.loop = true;
      this.frameIndex = 0;
      this.elapsed = 0;
      this.totalTime = 0;
      this.holdLastFrame = false;
      this.onComplete = null;
      this.finished = false;
    }

    play(anim, options) {
      const opts = options || {};
      if (this.anim === anim && !opts.force && this.loop && !this.finished) return;
      this.anim = anim;
      this.loop = opts.loop !== undefined ? opts.loop : anim === 'idle' || anim === 'run' || anim === 'walk';
      this.holdLastFrame = Boolean(opts.holdLastFrame);
      this.onComplete = typeof opts.onComplete === 'function' ? opts.onComplete : null;
      this.frameIndex = 0;
      this.elapsed = 0;
      this.finished = false;
    }

    update(dt) {
      this.totalTime += dt;
      if (this.finished) return;

      const src = getSheetSrc(this.classId, this.anim);
      const img = loadImage(src);
      let frameCount = 6;
      if (img && img.complete && img.naturalHeight > 0) {
        const fw = img.naturalHeight;
        frameCount = Math.max(1, Math.round(img.naturalWidth / fw));
      }

      const fps = ANIM_FPS[this.anim] || 8;
      const frameDur = 1 / fps;
      this.elapsed += dt;

      while (this.elapsed >= frameDur) {
        this.elapsed -= frameDur;
        if (this.frameIndex + 1 < frameCount) {
          this.frameIndex += 1;
        } else if (this.loop) {
          this.frameIndex = 0;
        } else {
          if (this.holdLastFrame) {
            this.frameIndex = frameCount - 1;
          } else {
            this.frameIndex = 0;
          }
          this.finished = true;
          const cb = this.onComplete;
          this.onComplete = null;
          if (cb) cb();
          break;
        }
      }
    }

    draw(ctx, x, y, scale, flipX, hitFlash) {
      ctx.imageSmoothingEnabled = false;
      const src = getSheetSrc(this.classId, this.anim);
      const img = loadImage(src);

      if (!img || !img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) {
        drawFallbackPixelHero(ctx, this.classId, x, y, scale, flipX, this.anim, this.totalTime);
        return;
      }

      const fh = img.naturalHeight;
      const fw = fh;
      const maxFrames = Math.max(1, Math.round(img.naturalWidth / fw));
      const idx = Math.max(0, Math.min(maxFrames - 1, this.frameIndex));
      const drawW = Math.round(fw * scale);
      const drawH = Math.round(fh * scale);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(x), Math.round(y));
      if (flipX) ctx.scale(-1, 1);

      if (hitFlash) {
        ctx.filter = 'brightness(2.1) saturate(0.4)';
      }

      ctx.drawImage(
        img,
        idx * fw,
        0,
        fw,
        fh,
        Math.round(-drawW / 2),
        Math.round(-drawH + Math.round(14 * scale)),
        drawW,
        drawH
      );
      ctx.restore();
    }
  }

  global.SpriteAnimator = {
    SpriteInstance,
    getPortraitSrc,
    getSheetSrc,
    preloadAll
  };
})(window);
