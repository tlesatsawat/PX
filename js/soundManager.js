(function (global) {
  'use strict';

  const SFX_PATHS = {
    click: 'assets/sfx/click.wav',
    slash: 'assets/sfx/slash.wav',
    magic: 'assets/sfx/magic.wav',
    pow: 'assets/sfx/pow.wav',
    hurt: 'assets/sfx/hurt.wav',
    heal: 'assets/sfx/heal.wav'
  };

  let audioCtx = null;
  let unlocked = false;
  let muted = false;
  const buffers = Object.create(null);
  const htmlAudioPool = Object.create(null);

  function ensureContext() {
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    }
    return audioCtx;
  }

  function preloadBuffers() {
    const ctx = ensureContext();
    Object.keys(SFX_PATHS).forEach((name) => {
      const src = SFX_PATHS[name];
      const audio = new Audio(src);
      audio.preload = 'auto';
      htmlAudioPool[name] = audio;

      if (ctx && typeof global.fetch === 'function') {
        global.fetch(src)
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .then((buf) => (buf ? ctx.decodeAudioData(buf) : null))
          .then((decoded) => {
            if (decoded) buffers[name] = decoded;
          })
          .catch(() => {});
      }
    });
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    const ctx = ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (ctx) {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        gain.gain.value = 0.0001;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(0);
        osc.stop(ctx.currentTime + 0.01);
      } catch (_) {}
    }
    preloadBuffers();
  }

  function playFallbackTone(name) {
    const ctx = ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const spec = {
      click: { type: 'square', f1: 900, f2: 1200, dur: 0.06 },
      slash: { type: 'sawtooth', f1: 640, f2: 180, dur: 0.14 },
      magic: { type: 'triangle', f1: 520, f2: 1040, dur: 0.25 },
      pow: { type: 'square', f1: 220, f2: 880, dur: 0.35 },
      hurt: { type: 'sawtooth', f1: 200, f2: 85, dur: 0.16 },
      heal: { type: 'triangle', f1: 440, f2: 880, dur: 0.26 }
    }[name] || { type: 'square', f1: 600, f2: 800, dur: 0.08 };

    osc.type = spec.type;
    osc.frequency.setValueAtTime(spec.f1, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, spec.f2), now + spec.dur);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + spec.dur);
    osc.start(now);
    osc.stop(now + spec.dur);
  }

  function play(name) {
    if (muted) return;
    if (!unlocked) unlock();

    const ctx = ensureContext();
    if (ctx && buffers[name]) {
      try {
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buffers[name];
        gain.gain.value = 0.65;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(0);
        return;
      } catch (_) {}
    }

    const baseAudio = htmlAudioPool[name];
    if (baseAudio) {
      try {
        const clone = baseAudio.cloneNode();
        clone.volume = 0.65;
        const p = clone.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => playFallbackTone(name));
        }
        return;
      } catch (_) {}
    }

    playFallbackTone(name);
  }

  function setMuted(val) {
    muted = Boolean(val);
    if (global.GameStorage) {
      global.GameStorage.update((s) => {
        s.muted = muted;
        return s;
      });
    }
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function isMuted() {
    return muted;
  }

  function init() {
    if (global.GameStorage) {
      muted = Boolean(global.GameStorage.get().muted);
    }
    const events = ['pointerdown', 'touchstart', 'click'];
    const onFirstGesture = () => {
      unlock();
      events.forEach((ev) => global.removeEventListener(ev, onFirstGesture, true));
    };
    events.forEach((ev) => global.addEventListener(ev, onFirstGesture, { capture: true, passive: true }));
  }

  init();

  global.SoundManager = {
    unlock,
    play,
    setMuted,
    toggleMute,
    isMuted
  };
})(window);
