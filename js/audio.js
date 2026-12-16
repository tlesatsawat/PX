/**
 * Web Audio API Procedural Sound Effects & BGM Engine (Phase 5)
 * Generates Retro / Dark Fantasy RPG SFX & ambient BGM with zero external audio files.
 * Persists and reads `game_sfx_volume` and `game_bgm_volume` from localStorage.
 */
(function (global) {
  'use strict';

  const STORAGE_SFX_KEY = 'game_sfx_volume';
  const STORAGE_BGM_KEY = 'game_bgm_volume';
  const STORAGE_MUTE_KEY = 'game_audio_muted';

  function clamp01(val, fallback) {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(0, Math.min(1, num));
  }

  function readStoredVolume(key, fallback) {
    try {
      const raw = global.localStorage ? global.localStorage.getItem(key) : null;
      if (raw === null || raw === '') return fallback;
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) return fallback;
      // Support both 0..1 and 0..100 stored slider scales gracefully
      return parsed > 1 ? clamp01(parsed / 100, fallback) : clamp01(parsed, fallback);
    } catch (_) {
      return fallback;
    }
  }

  function writeStoredValue(key, value) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(key, String(value));
      }
    } catch (_) {
      // Ignore storage quota or private-mode errors
    }
  }

  const AudioEngine = {
    ctx: null,
    sfxGain: null,
    bgmGain: null,
    noiseBuffer: null,
    sfxVolume: readStoredVolume(STORAGE_SFX_KEY, 0.7),
    bgmVolume: readStoredVolume(STORAGE_BGM_KEY, 0.4),
    muted: false,
    sfxPaths: {
      click: 'sfx/click.wav?v=1',
      enhance_success: 'sfx/enhance_success.wav?v=1',
      enhance_fail: 'sfx/enhance_fail.wav?v=1',
    },
    sfxRawBytes: {},
    sfxBuffers: {},
    sfxDecoding: {},
    _lastUiClickAt: 0,
    bgmTimer: null,
    bgmStep: 0,
    bgmMode: 'lobby',
    currentBgm: null,
    currentBgmType: null,
    unlocked: false,
    musicPaths: {
      login: 'music/Market_Day_at_Dawn_LOBBY.mp3',
      lobby: 'music/Market_Day_at_Dawn_LOBBY.mp3',
      room: 'music/Final_Gear_Check_ROOM.mp3',
      battle: 'music/The_Iron_Decree_BATTLE.mp3',
      victory: 'music/Crown_of_Valor_VICTORY.mp3',
      defeat: 'music/Gentle_Pause_LOSE.mp3'
    },

    init() {
      try {
        if (global.localStorage && global.localStorage.getItem(STORAGE_MUTE_KEY) === 'true') {
          this.muted = true;
        }
      } catch (_) {}

      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.sfxGain = this.ctx.createGain();
        this.bgmGain = this.ctx.createGain();
        this.sfxGain.connect(this.ctx.destination);
        this.bgmGain.connect(this.ctx.destination);
        this._syncGains();
        this._buildNoiseBuffer();
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
      this._preloadSfxBuffers();
      return this.ctx;
    },

    _prefetchRawSfx() {
      if (typeof global.fetch !== 'function') return;
      Object.keys(this.sfxPaths).forEach((key) => {
        if (this.sfxRawBytes[key]) return;
        global.fetch(this.sfxPaths[key], { cache: 'force-cache' })
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .then((buf) => {
            if (buf) {
              this.sfxRawBytes[key] = buf;
              if (this.ctx) this._loadSfxBuffer(key);
            }
          })
          .catch(() => {});
      });
    },

    _preloadSfxBuffers() {
      Object.keys(this.sfxPaths).forEach((key) => {
        this._loadSfxBuffer(key);
      });
    },

    _loadSfxBuffer(key) {
      if (!this.ctx || this.sfxBuffers[key] || this.sfxDecoding[key]) return;
      const url = this.sfxPaths[key];
      if (!url) return;
      this.sfxDecoding[key] = true;

      const decode = (arrBuf) => {
        if (!arrBuf || !this.ctx) {
          this.sfxDecoding[key] = false;
          return;
        }
        // Copy buffer so decodeAudioData detaching does not wipe cache
        const copy = arrBuf.slice(0);
        this.ctx.decodeAudioData(
          copy,
          (audioBuf) => {
            this.sfxBuffers[key] = audioBuf;
            this.sfxDecoding[key] = false;
          },
          () => {
            this.sfxDecoding[key] = false;
          }
        );
      };

      if (this.sfxRawBytes[key]) {
        decode(this.sfxRawBytes[key]);
      } else if (typeof global.fetch === 'function') {
        global.fetch(url, { cache: 'force-cache' })
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .then((buf) => {
            if (buf) {
              this.sfxRawBytes[key] = buf;
              decode(buf);
            } else {
              this.sfxDecoding[key] = false;
            }
          })
          .catch(() => {
            this.sfxDecoding[key] = false;
          });
      } else {
        this.sfxDecoding[key] = false;
      }
    },

    _playSfxSample(key, gainScale = 1.0, playbackRate = 1.0) {
      if (this.muted || this.sfxVolume <= 0.01) return true;
      const ctx = this._ensureContext();
      const buf = this.sfxBuffers[key];
      if (ctx && buf) {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        if (playbackRate !== 1.0) {
          src.playbackRate.setValueAtTime(playbackRate, ctx.currentTime);
        }
        if (Math.abs(gainScale - 1.0) > 0.01) {
          const g = ctx.createGain();
          g.gain.setValueAtTime(Math.max(0, gainScale), ctx.currentTime);
          src.connect(g);
          g.connect(this.sfxGain);
        } else {
          src.connect(this.sfxGain);
        }
        src.start(0);
        return true;
      }

      if (ctx && !this.sfxDecoding[key]) {
        this._loadSfxBuffer(key);
      }

      // Immediate zero-dependency recorded WAV element fallback before buffer finishes decoding
      const path = this.sfxPaths[key];
      if (path && typeof global.Audio === 'function') {
        try {
          const el = new global.Audio(path);
          el.volume = clamp01(this.sfxVolume * gainScale, 0.7);
          if (playbackRate !== 1.0) el.playbackRate = playbackRate;
          el.play().catch(() => {});
          return true;
        } catch (_) {}
      }
      return false;
    },

    _ensureContext() {
      if (!this.ctx) {
        this.init();
      } else if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    _syncGains() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (this.sfxGain) {
        this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, now, 0.015);
      }
      if (this.bgmGain) {
        this.bgmGain.gain.setTargetAtTime(this.muted ? 0 : this.bgmVolume, now, 0.03);
      }
    },

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      const length = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    },

    getSfxVolume() {
      return this.sfxVolume;
    },

    getBgmVolume() {
      return this.bgmVolume;
    },

    setSfxVolume(value) {
      const normalized = Number(value) > 1 ? clamp01(Number(value) / 100, 0.7) : clamp01(value, 0.7);
      this.sfxVolume = normalized;
      writeStoredValue(STORAGE_SFX_KEY, normalized.toFixed(2));
      this._syncGains();
    },

    setBgmVolume(value) {
      const normalized = Number(value) > 1 ? clamp01(Number(value) / 100, 0.4) : clamp01(value, 0.4);
      this.bgmVolume = normalized;
      writeStoredValue(STORAGE_BGM_KEY, normalized.toFixed(2));
      this._syncGains();
    },

    refreshSettings() {
      this.sfxVolume = readStoredVolume(STORAGE_SFX_KEY, 0.7);
      this.bgmVolume = readStoredVolume(STORAGE_BGM_KEY, 0.4);
      this._syncGains();
    },

    setMuted(flag) {
      this.muted = Boolean(flag);
      writeStoredValue(STORAGE_MUTE_KEY, this.muted ? 'true' : 'false');
      this._syncGains();
    },

    isMuted() {
      return this.muted;
    },

    _playTone({
      type = 'triangle',
      freqStart = 440,
      freqEnd = 440,
      duration = 0.12,
      delay = 0,
      gain = 0.25,
      attack = 0.005,
      targetNode = null
    }) {
      const ctx = this._ensureContext();
      if (!ctx) return;

      const t0 = ctx.currentTime + delay;
      const t1 = t0 + Math.max(0.02, duration);
      const osc = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t1);
      }

      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(Math.max(0.001, gain), t0 + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, t1);

      osc.connect(env);
      env.connect(targetNode || this.sfxGain);

      osc.start(t0);
      osc.stop(t1 + 0.02);
    },

    _playNoise({
      duration = 0.25,
      delay = 0,
      filterType = 'lowpass',
      freqStart = 1200,
      freqEnd = 180,
      gain = 0.35,
      q = 1.2,
      targetNode = null
    }) {
      const ctx = this._ensureContext();
      if (!ctx || !this.noiseBuffer) return;

      const t0 = ctx.currentTime + delay;
      const t1 = t0 + Math.max(0.03, duration);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(q, t0);
      filter.frequency.setValueAtTime(Math.max(40, freqStart), t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t1);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(Math.max(0.001, gain), t0 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t1);

      src.connect(filter);
      filter.connect(env);
      env.connect(targetNode || this.sfxGain);

      src.start(t0);
      src.stop(t1 + 0.02);
    },

    /**
     * Tactile wooden-stone RPG UI click (real recorded foley sample)
     */
    playClick() {
      const rate = 0.97 + Math.random() * 0.06;
      if (this._playSfxSample('click', 0.85, rate)) return;
    },

    /**
     * Cannon / Rocket fire SFX
     */
    playShoot() {
      // Deep cannon punch
      this._playTone({
        type: 'sawtooth',
        freqStart: 220,
        freqEnd: 48,
        duration: 0.24,
        gain: 0.38,
        attack: 0.004
      });
      // Rocket propellant whoosh
      this._playNoise({
        duration: 0.28,
        filterType: 'bandpass',
        freqStart: 1900,
        freqEnd: 320,
        gain: 0.34,
        q: 1.5
      });
      // High metallic barrel ring
      this._playTone({
        type: 'square',
        freqStart: 540,
        freqEnd: 160,
        duration: 0.09,
        gain: 0.14,
        attack: 0.002
      });
    },

    /**
     * Impact explosion SFX
     */
    playExplosion() {
      // Sub-bass shockwave
      this._playTone({
        type: 'sine',
        freqStart: 130,
        freqEnd: 28,
        duration: 0.48,
        gain: 0.55,
        attack: 0.004
      });
      // Main blast rumble
      this._playNoise({
        duration: 0.55,
        filterType: 'lowpass',
        freqStart: 1400,
        freqEnd: 95,
        gain: 0.52,
        q: 0.8
      });
      // Secondary debris crackle
      this._playNoise({
        duration: 0.3,
        delay: 0.07,
        filterType: 'bandpass',
        freqStart: 2400,
        freqEnd: 420,
        gain: 0.22,
        q: 2.2
      });
    },

    /**
     * Blacksmith enhancement SFX (Real steel anvil + crystal temper chime / damped iron dud)
     * @param {boolean} success
     */
    playEnhance(success) {
      this._playSfxSample(success ? 'enhance_success' : 'enhance_fail', 1.0, 1.0);
    },

    /**
     * Unified cue helper used by battle skills & reward drawers
     */
    play(cue) {
      const k = String(cue || '').toLowerCase();
      if (k === 'click' || k === 'ui') return this.playClick();
      if (k === 'enhance' || k === 'enhance_success' || k === 'success') return this.playEnhance(true);
      if (k === 'enhance_fail' || k === 'fail') return this.playEnhance(false);
      if (k === 'error') return this.playError();
      if (k === 'coin') return this.playCoin();
      if (k === 'skill') return this.playSkill();
      if (k === 'shoot' || k === 'fire') return this.playShoot();
      if (k === 'explosion') return this.playExplosion();
      if (k === 'levelup') return this.playLevelUp();
      if (k === 'victory') return this.playVictory(true);
    },

    /**
     * Heroic level-up chime
     */
    playLevelUp() {
      const arpeggio = [440, 554.37, 659.25, 880, 1108.73, 1318.51];
      arpeggio.forEach((freq, idx) => {
        this._playTone({
          type: 'triangle',
          freqStart: freq,
          freqEnd: freq,
          duration: idx === arpeggio.length - 1 ? 0.55 : 0.15,
          delay: idx * 0.07,
          gain: 0.25,
          attack: 0.006
        });
      });
    },

    /**
     * Celebratory victory fanfare
     */
    playVictory() {
      const melody = [
        { f: 523.25, d: 0.14, t: 0.0 },
        { f: 523.25, d: 0.14, t: 0.16 },
        { f: 523.25, d: 0.14, t: 0.32 },
        { f: 659.25, d: 0.28, t: 0.48 },
        { f: 587.33, d: 0.16, t: 0.78 },
        { f: 659.25, d: 0.18, t: 0.96 },
        { f: 783.99, d: 0.65, t: 1.16 }
      ];
      melody.forEach((n) => {
        this._playTone({
          type: 'square',
          freqStart: n.f,
          freqEnd: n.f,
          duration: n.d,
          delay: n.t,
          gain: 0.16,
          attack: 0.01
        });
        this._playTone({
          type: 'triangle',
          freqStart: n.f * 0.5,
          freqEnd: n.f * 0.5,
          duration: n.d,
          delay: n.t,
          gain: 0.22,
          attack: 0.01
        });
      });
    },

    /**
     * Additional combat & UI cues
     */
    playSkill() {
      this._playTone({
        type: 'sine',
        freqStart: 420,
        freqEnd: 980,
        duration: 0.18,
        gain: 0.22,
        attack: 0.005
      });
    },

    playCoin() {
      this._playTone({
        type: 'sine',
        freqStart: 987.77,
        freqEnd: 987.77,
        duration: 0.08,
        gain: 0.2
      });
      this._playTone({
        type: 'sine',
        freqStart: 1318.51,
        freqEnd: 1318.51,
        duration: 0.22,
        delay: 0.07,
        gain: 0.2
      });
    },

    playError() {
      this._playTone({
        type: 'sawtooth',
        freqStart: 190,
        freqEnd: 135,
        duration: 0.16,
        gain: 0.2
      });
    },

    /**
     * Gentle procedural Dark Fantasy BGM loop (respects game_bgm_volume)
     * @param {'lobby'|'battle'} mode
     */
    startBgm(mode = 'lobby') {
      this._ensureContext();
      if (this.bgmTimer && this.bgmMode === mode) return;
      this.stopBgm();
      this.bgmMode = mode;
      this.bgmStep = 0;

      const lobbyScale = [220, 261.63, 293.66, 329.63, 392.0, 329.63, 293.66, 246.94];
      const battleScale = [196.0, 233.08, 261.63, 293.66, 311.13, 293.66, 261.63, 233.08];
      const intervalMs = mode === 'battle' ? 420 : 620;

      this.bgmTimer = global.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.bgmVolume <= 0.01) {
          return;
        }
        const seq = this.bgmMode === 'battle' ? battleScale : lobbyScale;
        const note = seq[this.bgmStep % seq.length];

        // Soft melody voice
        this._playTone({
          type: this.bgmMode === 'battle' ? 'triangle' : 'sine',
          freqStart: note,
          freqEnd: note,
          duration: intervalMs / 1000 * 0.85,
          gain: 0.12,
          attack: 0.03,
          targetNode: this.bgmGain
        });

        // Subtle root bass every 4 steps
        if (this.bgmStep % 4 === 0) {
          this._playTone({
            type: 'triangle',
            freqStart: note * 0.5,
            freqEnd: note * 0.5,
            duration: (intervalMs / 1000) * 1.8,
            gain: 0.14,
            attack: 0.04,
            targetNode: this.bgmGain
          });
        }

        this.bgmStep += 1;
      }, intervalMs);
    },

    stopBgm() {
      if (this.bgmTimer) {
        global.clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
      if (this.currentBgm) {
        try {
          this.currentBgm.pause();
          this.currentBgm.currentTime = 0;
        } catch (_) {}
        this.currentBgm = null;
      }
      this.currentBgmType = null;
    },

    stopBGM() {
      this.stopBgm();
    },

    stopMusic() {
      this.stopBgm();
    },

    playMonsterSFX(monsterType = 'slime', action = 'attack') {
      if (this.muted || this.sfxVolume <= 0.01) return;
      const t = String(monsterType || 'slime').toLowerCase();
      const a = String(action || 'attack').toLowerCase();
      // Direct exact WAV filename support for the 6 new Story Campaign Bosses
      const directBossSfx = {
        queen_ant_screech: 'queen_ant_screech.wav',
        queen_ant_acid: 'queen_ant_acid.wav',
        pirate_cannon_blast: 'pirate_cannon_blast.wav',
        pirate_laugh: 'pirate_laugh.wav',
        sylphina_wind: 'sylphina_wind.wav',
        sylphina_vine: 'sylphina_vine.wav',
        mecha_laser: 'mecha_laser.wav',
        mecha_stomp: 'mecha_stomp.wav',
        malakor_meteor: 'malakor_meteor.wav',
        malakor_teleport: 'malakor_teleport.wav',
        bahamut_roar: 'bahamut_roar.wav',
        bahamut_nova: 'bahamut_nova.wav',
      };
      let file = directBossSfx[t] || directBossSfx[a] || 'slime_attack.wav';
      if (!directBossSfx[t] && !directBossSfx[a]) {
        if (a === 'death' || a === 'die') {
          file = 'boss_death.wav';
        } else if (t.includes('queen_ant') || t.includes('carmin')) {
          file = (a === 'acid' || a === 'attack') ? 'queen_ant_acid.wav' : 'queen_ant_screech.wav';
        } else if (t.includes('pirate_king') || t.includes('ironbeard')) {
          file = (a === 'laugh' || a === 'enrage' || a === 'roar') ? 'pirate_laugh.wav' : 'pirate_cannon_blast.wav';
        } else if (t.includes('forest_queen') || t.includes('sylphina')) {
          file = (a === 'vine' || a === 'bind') ? 'sylphina_vine.wav' : 'sylphina_wind.wav';
        } else if (t.includes('mecha_titan') || t.includes('omega')) {
          file = (a === 'stomp' || a === 'step' || a === 'move') ? 'mecha_stomp.wav' : 'mecha_laser.wav';
        } else if (t.includes('shadow_lord') || t.includes('malakor')) {
          file = (a === 'teleport' || a === 'move') ? 'malakor_teleport.wav' : 'malakor_meteor.wav';
        } else if (t.includes('bahamut')) {
          file = (a === 'roar' || a === 'phase2' || a === 'awaken') ? 'bahamut_roar.wav' : 'bahamut_nova.wav';
        } else if (a === 'step' || a === 'walk' || a === 'move') {
          file = (t.includes('golem') || t.includes('yeti') || t.includes('boss')) ? 'golem_step.wav' : 'slime_step.wav';
        } else if (t.includes('dragon') || t.includes('ignis')) {
          file = (a === 'roar') ? 'dragon_roar.wav' : 'dragon_firebreath.wav';
        } else if (t.includes('witch') || t.includes('anubis') || t.includes('chronos')) {
          file = 'witch_cast.wav';
        } else if (t.includes('yeti')) {
          file = 'yeti_roar.wav';
        } else if (t.includes('golem')) {
          file = 'golem_smash.wav';
        } else if (t.includes('ant') || t.includes('bee')) {
          file = 'ant_bite.wav';
        }
      }
      try {
        const audio = new Audio('sfx/monsters/' + file + '?v=boss_story_quest_v1');
        audio.volume = Math.max(0, Math.min(1, Number(this.sfxVolume || 0.7)));
        audio.playbackRate = 0.94 + Math.random() * 0.12;
        audio.play().catch(() => {});
      } catch (_) {}
    },

    playBGM(type = 'lobby') {
      const mode = String(type || 'lobby').toLowerCase();
      if (this.currentBgm && this.currentBgmType === mode) {
        if (this.currentBgm.paused && !this.muted && this.bgmVolume > 0) {
          this.currentBgm.play().catch(() => {});
        }
        return;
      }
      this.stopBgm();

      const trackPath = this.musicPaths[mode];
      if (!trackPath || typeof Audio === 'undefined') {
        if (this.unlocked) {
          this.startBgm(mode === 'battle' ? 'battle' : 'lobby');
        }
        return;
      }

      const audio = new Audio(trackPath);
      audio.preload = 'auto';
      audio.loop = ['login', 'lobby', 'room', 'battle'].includes(mode);
      audio.volume = this.muted ? 0 : this.bgmVolume;

      this.currentBgm = audio;
      this.currentBgmType = mode;

      audio.onerror = () => {
        if (this.currentBgm === audio) {
          this.currentBgm = null;
          this.startBgm(mode === 'battle' ? 'battle' : 'lobby');
        }
      };

      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          const retryPlay = () => {
            this.init();
            if (this.currentBgm === audio && audio.paused) {
              audio.volume = this.muted ? 0 : this.bgmVolume;
              audio.play().catch(() => {});
            }
            global.removeEventListener('pointerdown', retryPlay, true);
            global.removeEventListener('keydown', retryPlay, true);
          };
          global.addEventListener('pointerdown', retryPlay, true);
          global.addEventListener('keydown', retryPlay, true);
        });
      }
    },

    playVictory(won = true) {
      this.playBGM(won ? 'victory' : 'defeat');
    },

    setVolumes(sfxPct, bgmPct) {
      if (Number.isFinite(Number(sfxPct))) {
        this.sfxVolume = clamp01(Number(sfxPct) / 100, this.sfxVolume);
        writeStoredValue(STORAGE_SFX_KEY, Math.round(this.sfxVolume * 100));
      }
      if (Number.isFinite(Number(bgmPct))) {
        this.bgmVolume = clamp01(Number(bgmPct) / 100, this.bgmVolume);
        writeStoredValue(STORAGE_BGM_KEY, Math.round(this.bgmVolume * 100));
      }
      this._syncGains();
      if (this.currentBgm) {
        this.currentBgm.volume = this.muted ? 0 : this.bgmVolume;
      }
    }
  };

  global.applyGameAudioSettings = function (settings) {
    if (!settings || typeof settings !== 'object') return;
    AudioEngine.setVolumes(settings.sfx, settings.bgm);
  };

  // Unlock AudioContext automatically on the first user gesture
  const unlockHandler = function () {
    AudioEngine.init();
    global.removeEventListener('pointerdown', unlockHandler);
    global.removeEventListener('keydown', unlockHandler);
  };

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('pointerdown', unlockHandler, { passive: true });
    global.addEventListener('keydown', unlockHandler, { passive: true });
  }

  // Prefetch recorded SFX bytes cleanly on load & attach global tactile UI click SFX
  AudioEngine._prefetchRawSfx();
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', function (ev) {
      const target = ev && ev.target && ev.target.closest
        ? ev.target.closest('button, .rpg-btn, .dock-btn, .activity-pill, .rpg-tab, .city-building, .slot-box, .bag-item, .nav-item, .modal-close, .mail-item, .go-luck-card, [role="button"]')
        : null;
      if (!target) return;
      if (target.disabled || target.getAttribute('aria-disabled') === 'true' || target.classList.contains('disabled')) return;
      const now = Date.now();
      if (now - AudioEngine._lastUiClickAt < 45) return;
      AudioEngine._lastUiClickAt = now;
      AudioEngine.playClick();
    }, { capture: true, passive: true });
  }

  global.AudioEngine = AudioEngine;

  // Isekai Turn-Based Skill & Card Flip SFX Helpers (WebAudio procedural fallback - zero 404)
  function playQuickTone(freqStart, freqEnd, dur, type = 'triangle', vol = 0.16) {
    try {
      if (AudioEngine.muted || !AudioEngine.ctx) AudioEngine.init();
      const ctx = AudioEngine.ctx;
      if (!ctx || AudioEngine.muted) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (_) {}
  }
  AudioEngine.playSlash = function () { playQuickTone(620, 140, 0.14, 'sawtooth', 0.14); };
  AudioEngine.playMagicThunder = function () { playQuickTone(980, 120, 0.28, 'square', 0.14); };
  AudioEngine.playPow = function () { playQuickTone(1180, 80, 0.42, 'sawtooth', 0.18); };
  AudioEngine.playHurt = function () { playQuickTone(240, 90, 0.14, 'square', 0.13); };
  AudioEngine.playHeal = function () { playQuickTone(440, 880, 0.26, 'sine', 0.16); };
  AudioEngine.playStep = function () { playQuickTone(160, 85, 0.06, 'triangle', 0.09); };
  AudioEngine.playCardFlip = function () { playQuickTone(520, 1040, 0.12, 'triangle', 0.14); };

  // Unified SoundManager facade for 3v3 Flat 2D Battle & PWA Mobile
  global.SoundManager = {
    play(key) {
      if (AudioEngine.muted) return;
      if (key === 'click') AudioEngine.playClick();
      else if (key === 'slash') AudioEngine.playSlash();
      else if (key === 'magic') AudioEngine.playMagicThunder();
      else if (key === 'pow') AudioEngine.playPow();
      else if (key === 'hurt') AudioEngine.playHurt();
      else if (key === 'heal') AudioEngine.playHeal();
      else if (key === 'card_flip') AudioEngine.playCardFlip();
    },
    toggleMute() {
      AudioEngine.muted = !AudioEngine.muted;
      return AudioEngine.muted;
    },
    isMuted() { return Boolean(AudioEngine.muted); },
  };

  global.playMonsterSFX = function (monsterType, action) {
    return AudioEngine.playMonsterSFX(monsterType, action);
  };
})(typeof window !== 'undefined' ? window : globalThis);
