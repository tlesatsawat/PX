/**
 * BoomZ / DDTank Tactical Artillery Engine (1280x720 Canvas + Smooth Physics + Sandbox AI)
 * Matches server-side constants & deterministic terrain in api/game.php 100%.
 */
(function (global) {
    'use strict';

    // =========================================================================
    // EXACT PHYSICS & WORLD CONSTANTS (IDENTICAL TO api/game.php)
    // =========================================================================
    const CANVAS_WIDTH = 1280;
    const CANVAS_HEIGHT = 720;
    const PITFALL_Y = 700;
    const MAX_MOVE_PER_TURN = 680; // Naturally capped by 1.5 Mana per 10px (100 Mana max)
    const MAX_CLIMB_HEIGHT = 12;
    const MOVE_SPEED = 165; // px/sec smooth 60fps walk speed
    const ANGLE_SPEED = 55; // deg/sec
    const POWER_CHARGE_SPEED = 58; // power units/sec
    const POWER_MULTIPLIER = 11.5;
    const GRAVITY = 480;
    const WIND_MULTIPLIER = 28.0;
    const SIM_DT = 1 / 240;
    const MAX_SIM_TIME = 12.0;
    const CHAR_HITBOX_RADIUS = 20;
    const CHAR_HITBOX_OFFSET_Y = -20;
    const MUZZLE_OFFSET_X = 16;
    const MUZZLE_OFFSET_Y = -24;

    const SKILLS = [
        { id: 'normal', key: '1', label: 'Normal', short: 'x1', delay: 0, dmgMult: 1.0, carveR: 42, splashR: 56, offsets: [0], timeGap: 0, color: '#38bdf8' },
        { id: 'double', key: '2', label: 'Double', short: 'x2', delay: 150, dmgMult: 0.72, carveR: 36, splashR: 50, offsets: [0, 1.5], timeGap: 0.16, color: '#f59e0b' },
        { id: 'triple', key: '3', label: 'Triple', short: 'x3', delay: 200, dmgMult: 0.52, carveR: 32, splashR: 46, offsets: [-5, 0, 5], timeGap: 0.04, color: '#a855f7' },
        { id: 'power', key: '4', label: 'Power', short: '+50%', delay: 120, dmgMult: 1.5, carveR: 58, splashR: 74, offsets: [0], timeGap: 0, color: '#ef4444' },
        { id: 'heal', key: '5', label: 'Heal', short: '+250', delay: 150, dmgMult: 0, carveR: 0, splashR: 0, offsets: [], timeGap: 0, color: '#22c55e' },
    ];

    const MAP_THEMES = {
        green_valley: {
            name: 'Green Valley',
            skyTop: '#0f2744',
            skyBottom: '#65b5e8',
            hillFar: '#2c5e68',
            hillNear: '#234f44',
            crustTop: '#4ade80',
            crustMid: '#228b4e',
            soilTop: '#6b4226',
            soilBottom: '#331d10',
        },
        canyon_bridge: {
            name: 'Canyon Gorge',
            skyTop: '#2a1638',
            skyBottom: '#f97316',
            hillFar: '#592941',
            hillNear: '#451d2e',
            crustTop: '#fb923c',
            crustMid: '#c2410c',
            soilTop: '#7c2d12',
            soilBottom: '#3b1307',
        },
        sky_fortress: {
            name: 'Sky Fortress',
            skyTop: '#09152b',
            skyBottom: '#38bdf8',
            hillFar: '#334155',
            hillNear: '#1e293b',
            crustTop: '#e2e8f0',
            crustMid: '#94a3b8',
            soilTop: '#475569',
            soilBottom: '#1e293b',
        },
        sky_temple: {
            name: 'Sky Avian Sanctuary',
            skyTop: '#0c244d',
            skyBottom: '#7dd3fc',
            hillFar: '#cbd5e1',
            hillNear: '#94a3b8',
            crustTop: '#fef3c7',
            crustMid: '#cbd5e1',
            soilTop: '#64748b',
            soilBottom: '#334155',
        },
        ocean_palace: {
            name: 'Abyssal Ocean Palace',
            skyTop: '#041224',
            skyBottom: '#0e4d78',
            hillFar: '#0f3854',
            hillNear: '#09273d',
            crustTop: '#f472b6',
            crustMid: '#06b6d4',
            soilTop: '#155e75',
            soilBottom: '#082f49',
        },
        volcano_keep: {
            name: 'Volcano Keep',
            skyTop: '#1c0a0a',
            skyBottom: '#7f1d1d',
            hillFar: '#450a0a',
            hillNear: '#291515',
            crustTop: '#f97316',
            crustMid: '#7c2d12',
            soilTop: '#334155',
            soilBottom: '#0f172a',
        },
        crystal_cavern: {
            name: 'Crystal Cavern',
            skyTop: '#181030', skyBottom: '#4c1d95', hillFar: '#312e81', hillNear: '#1e1b4b',
            crustTop: '#a855f7', crustMid: '#6b21a8', soilTop: '#334155', soilBottom: '#0f172a',
        },
        ghost_galleon: {
            name: 'Ghost Pirate Galleon',
            skyTop: '#0f172a', skyBottom: '#334155', hillFar: '#1e293b', hillNear: '#0f172a',
            crustTop: '#b45309', crustMid: '#78350f', soilTop: '#451a03', soilBottom: '#1c0a00',
        },
        clockwork_tower: {
            name: 'Clockwork Gear Tower',
            skyTop: '#29180e', skyBottom: '#78350f', hillFar: '#451a03', hillNear: '#291002',
            crustTop: '#f59e0b', crustMid: '#b45309', soilTop: '#78350f', soilBottom: '#291002',
        },
        pharaoh_pyramid: {
            name: 'Pharaoh Mirage Pyramid',
            skyTop: '#7c2d12', skyBottom: '#fb923c', hillFar: '#b45309', hillNear: '#92400e',
            crustTop: '#facc15', crustMid: '#d97706', soilTop: '#92400e', soilBottom: '#451a03',
        },
        cursed_woods: {
            name: 'Cursed Witch Woods',
            skyTop: '#180826', skyBottom: '#581c87', hillFar: '#3b0764', hillNear: '#1e1b4b',
            crustTop: '#7e22ce', crustMid: '#4c1d95', soilTop: '#1e1b4b', soilBottom: '#09090b',
        },
        frost_glacier: {
            name: 'Frostpeak Glacier',
            skyTop: '#0c244d', skyBottom: '#bae6fd', hillFar: '#60a5fa', hillNear: '#3b82f6',
            crustTop: '#e0f2fe', crustMid: '#38bdf8', soilTop: '#0284c7', soilBottom: '#0c4a6e',
        },
        molten_caldera: {
            name: 'Molten Dragon Caldera',
            skyTop: '#1c0a0a', skyBottom: '#991b1b', hillFar: '#450a0a', hillNear: '#280505',
            crustTop: '#f97316', crustMid: '#dc2626', soilTop: '#292524', soilBottom: '#0c0a09',
        },
        elven_sky: {
            name: 'Ancient Elven Sky Garden',
            skyTop: '#0e7490', skyBottom: '#a5f3fc', hillFar: '#22c55e', hillNear: '#15803d',
            crustTop: '#4ade80', crustMid: '#16a34a', soilTop: '#92400e', soilBottom: '#451a03',
        },
        demon_citadel: {
            name: 'Abyssal Demon Citadel',
            skyTop: '#14050a', skyBottom: '#7f1d1d', hillFar: '#2d0a0a', hillNear: '#180505',
            crustTop: '#dc2626', crustMid: '#7f1d1d', soilTop: '#0f172a', soilBottom: '#020617',
        },
        astral_cosmos: {
            name: 'Astral Cosmos Nexus',
            skyTop: '#090918', skyBottom: '#4f46e5', hillFar: '#312e81', hillNear: '#1e1b4b',
            crustTop: '#67e8f9', crustMid: '#6366f1', soilTop: '#1e1b4b', soilBottom: '#090918',
        },
    };

    // =========================================================================
    // DETERMINISTIC TERRAIN & PHYSICS FUNCTIONS (PARITY WITH api/game.php)
    // =========================================================================
    function normalizeMapId(rawMapId) {
        const key = String(rawMapId || '').trim().toLowerCase();
        const aliases = {
            '1': 'green_valley',
            forest: 'green_valley',
            valley: 'green_valley',
            green_valley: 'green_valley',
            '2': 'canyon_bridge',
            canyon: 'canyon_bridge',
            canyon_bridge: 'canyon_bridge',
            '3': 'sky_fortress',
            fortress: 'sky_fortress',
            sky_fortress: 'sky_fortress',
            sky_temple: 'sky_temple',
            ocean_palace: 'ocean_palace',
            volcano_keep: 'volcano_keep',
            crystal_cavern: 'crystal_cavern',
            ghost_galleon: 'ghost_galleon',
            clockwork_tower: 'clockwork_tower',
            pharaoh_pyramid: 'pharaoh_pyramid',
            cursed_woods: 'cursed_woods',
            frost_glacier: 'frost_glacier',
            molten_caldera: 'molten_caldera',
            elven_sky: 'elven_sky',
            demon_citadel: 'demon_citadel',
            astral_cosmos: 'astral_cosmos',
        };
        return aliases[key] || 'green_valley';
    }

    function getTerrainHeight(mapId, x) {
        const cx = Math.max(0, Math.min(CANVAS_WIDTH - 1, Number(x) || 0));
        const map = normalizeMapId(mapId);
        let y;

        if (map === 'canyon_bridge' || map === 'crystal_cavern' || map === 'molten_caldera') {
            const gorge = Math.exp(-Math.pow((cx - 640) / 170, 2)) * 155;
            y = 430 + gorge - Math.cos(cx * 0.011) * 22;
        } else if (map === 'sky_fortress' || map === 'elven_sky' || map === 'astral_cosmos') {
            const peak = Math.exp(-Math.pow((cx - 640) / 120, 2)) * 95;
            y = 460 - Math.sin(cx * 0.008) * 35 - peak + Math.cos(cx * 0.02) * 14;
        } else {
            y = 470 - Math.sin(cx * 0.0055) * 45 - Math.cos(cx * 0.013) * 24 + Math.sin((cx - 640) * 0.003) * 18;
        }

        const yInt = Math.round(y);
        return Math.max(180, Math.min(660, yInt));
    }

    function isSolid(mapId, x, y, carves) {
        const ix = Math.round(x);
        const iy = Math.round(y);
        if (ix < 0 || ix >= CANVAS_WIDTH || iy < 0 || iy >= CANVAS_HEIGHT) {
            return false;
        }
        const surfaceY = getTerrainHeight(mapId, ix);
        if (iy < surfaceY) {
            return false;
        }
        for (let i = 0; i < carves.length; i++) {
            const c = carves[i];
            const cr = Number(c.r) || 0;
            if (cr <= 0) continue;
            const dx = x - Number(c.x);
            const dy = y - Number(c.y);
            if (dx * dx + dy * dy <= cr * cr) {
                return false;
            }
        }
        return true;
    }

    function findGroundY(mapId, x, startY, carves) {
        const ix = Math.max(0, Math.min(CANVAS_WIDTH - 1, Math.round(x)));
        const yStart = Math.max(0, Math.floor(startY));

        if (isSolid(mapId, ix, yStart, carves)) {
            for (let up = 1; up <= MAX_CLIMB_HEIGHT; up++) {
                const checkY = yStart - up;
                if (!isSolid(mapId, ix, checkY, carves)) {
                    return checkY + 1;
                }
            }
            return yStart;
        }

        for (let scanY = yStart; scanY < CANVAS_HEIGHT; scanY++) {
            if (isSolid(mapId, ix, scanY, carves)) {
                return scanY;
            }
        }

        return CANVAS_HEIGHT;
    }

    function clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
    }

    function degToRad(deg) {
        return (deg * Math.PI) / 180;
    }

    // =========================================================================
    // LIGHTWEIGHT PROCEDURAL WEBAUDIO SFX
    // =========================================================================
    const SoundFX = {
        ctx: null,
        muted: false,
        ensure() {
            if (this.muted) return null;
            if (!this.ctx) {
                const AudioCtx = global.AudioContext || global.webkitAudioContext;
                if (AudioCtx) {
                    try {
                        this.ctx = new AudioCtx();
                    } catch (_) {
                        this.ctx = null;
                    }
                }
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return this.ctx;
        },
        playFire() {
            const ctx = this.ensure();
            if (!ctx) return;
            try {
                const now = ctx.currentTime;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(260, now);
                osc.frequency.exponentialRampToValueAtTime(75, now + 0.18);
                gain.gain.setValueAtTime(0.16, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.21);
            } catch (_) {}
        },
        playExplosion(big) {
            const ctx = this.ensure();
            if (!ctx) return;
            try {
                const now = ctx.currentTime;
                const dur = big ? 0.42 : 0.28;
                const bufferSize = Math.floor(ctx.sampleRate * dur);
                const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < bufferSize; i++) {
                    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.8);
                }
                const noise = ctx.createBufferSource();
                noise.buffer = buffer;

                const filter = ctx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(big ? 520 : 780, now);
                filter.frequency.exponentialRampToValueAtTime(90, now + dur);

                const gain = ctx.createGain();
                gain.gain.setValueAtTime(big ? 0.34 : 0.24, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

                noise.connect(filter);
                filter.connect(gain);
                gain.connect(ctx.destination);
                noise.start(now);
            } catch (_) {}
        },
        playPunch() {
            const ctx = this.ensure();
            if (!ctx) return;
            try {
                const now = ctx.currentTime;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(150, now);
                osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
                gain.gain.setValueAtTime(0.14, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.15);
            } catch (_) {}
        },
        playHeal() {
            const ctx = this.ensure();
            if (!ctx) return;
            try {
                const now = ctx.currentTime;
                [523.25, 659.25, 783.99].forEach((freq, idx) => {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.07);
                    gain.gain.setValueAtTime(0.11, now + idx * 0.07);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.25);
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start(now + idx * 0.07);
                    osc.stop(now + idx * 0.07 + 0.26);
                });
            } catch (_) {}
        },
    };

    // =========================================================================
    // MAIN GAME ENGINE CLASS
    // =========================================================================
    class BoomZGameEngine {
        constructor(options = {}) {
            this.options = options;
            this.mode = 'pvp'; // 'pvp' | 'sandbox'
            this.useHtmlHud = Boolean(typeof document !== 'undefined' && document.getElementById('screen-game'));
            this.apiUrl = options.apiUrl || 'api/game.php';
            this.roomId = options.roomId || null;
            this.sessionId = options.sessionId || null;
            this.myUserId = Number(options.userId || 0);
            this.sandboxDifficulty = options.difficulty || 'normal';

            this.canvas = null;
            this.ctx = null;
            this.terrainCanvas = null;
            this.terrainCtx = null;

            this.mapId = normalizeMapId(options.mapId || 'green_valley');
            this.carves = [];
            this.players = { host: null, guest: null };
            this.myRole = 'host';
            this.currentTurnUserId = 0;
            this.turnNumber = 1;
            this.windSpeed = 0;
            this.windDirection = 1;
            this.status = 'loading'; // 'loading' | 'active' | 'finished'
            this.winnerId = null;
            this.rewards = null;

            // Control & aiming state
            this.angle = 45;
            this.power = 0;
            this.prevPower = null;
            this.chargeDir = 1;
            this.selectedSkill = 'normal';
            this.keys = Object.create(null);

            // Anti-rubberbanding & animation locks
            this.isMoving = false;
            this.isCharging = false;
            this.isRequestPending = false;
            this.isAnimating = false;
            this.localDirtyPos = false;
            this.moveDebounceTimer = null;
            this.pollTimer = null;
            this.lastPlayedSimTurn = 0;
            this.botTurnTimeout = null;

            // Visual simulation collections
            this.activeAnimations = null;
            this.particles = [];
            this.shockwaves = [];
            this.floatingTexts = [];
            this.windParticles = [];
            this.clouds = [];
            this.screenShake = 0;
            this.bannerMessage = null;
            this.bannerTimer = 0;
            this.meleeAnim = null;
            this.bossCastAnim = null;

            // Sandbox & match stats tracking
            this.sandboxStats = { damageDealt: 0, turns: 0, rewardSent: false, rewardData: null };
            this.sandboxDrawToken = null;
            this.dungeonMode = options.dungeonMode || null;
            this.dungeonEnemies = [];
            this.matchStats = {
                host: { damage: 0, heal: 0, shots: 0, hits: 0 },
                guest: { damage: 0, heal: 0, shots: 0, hits: 0 },
            };
            this._htmlGameOverShown = false;
            this._finishWait = 0;

            // UI hitboxes on canvas (bottom deck + victory overlay + mute)
            this.uiHitboxes = [];
            this.fireBtnHeld = false;

            this.lastFrameTime = performance.now();
            this.rafId = null;

            this._onKeyDown = this._onKeyDown.bind(this);
            this._onKeyUp = this._onKeyUp.bind(this);
            this._onPointerDown = this._onPointerDown.bind(this);
            this._onPointerUp = this._onPointerUp.bind(this);
            this._loop = this._loop.bind(this);
        }

        // ---------------------------------------------------------------------
        // INITIALIZATION & CANVAS SETUP
        // ---------------------------------------------------------------------
        async init() {
            if (global.WeaponConfig) {
                ['slime', 'feather', 'bubble', 'fire', 'crystal', 'cannon', 'gear', 'sand', 'hex', 'ice', 'leaf', 'void', 'star']
                    .forEach((k) => global.WeaponConfig.getSpriteImage(`assets/effects/boss_bullet_${k}.png`));
            }
            this._setupCanvas();
            this._initAtmosphere();
            this._bindEvents();

            const urlParams = new URLSearchParams(global.location ? global.location.search : '');
            const modeParam = (urlParams.get('mode') || this.options.mode || '').toLowerCase();
            if (urlParams.get('session_id')) {
                this.sessionId = Number(urlParams.get('session_id'));
            }
            if (urlParams.get('room_id')) {
                this.roomId = Number(urlParams.get('room_id'));
            }
            if (urlParams.get('difficulty')) {
                this.sandboxDifficulty = urlParams.get('difficulty').toLowerCase();
            }
            if (urlParams.get('map_id')) {
                this.mapId = normalizeMapId(urlParams.get('map_id'));
            }

            if (modeParam === 'sandbox') {
                this.startSandbox({
                    mapId: this.mapId,
                    difficulty: this.sandboxDifficulty,
                    playerStats: this.options.playerStats || null,
                });
            } else {
                this.mode = 'pvp';
                await this.fetchPvPState(true);
                this._startPolling();
            }

            this.lastFrameTime = performance.now();
            this.rafId = requestAnimationFrame(this._loop);
        }

        _setupCanvas() {
            let canvas = document.getElementById('game-canvas') || document.getElementById('gameCanvas');
            if (!canvas) {
                canvas = document.createElement('canvas');
                canvas.id = 'game-canvas';
                const hostEl = document.getElementById('game-container') || document.getElementById('arena') || document.body;
                hostEl.appendChild(canvas);
            }
            canvas.width = CANVAS_WIDTH;
            canvas.height = CANVAS_HEIGHT;
            if (!canvas.style.maxWidth) {
                canvas.style.width = '100%';
                canvas.style.maxWidth = '1280px';
                canvas.style.aspectRatio = '16 / 9';
                canvas.style.display = 'block';
                canvas.style.margin = '0 auto';
                canvas.style.borderRadius = '12px';
                canvas.style.boxShadow = '0 20px 50px rgba(0,0,0,0.55)';
                canvas.style.userSelect = 'none';
                canvas.style.touchAction = 'none';
            }

            this.canvas = canvas;
            this.ctx = canvas.getContext('2d');

            this.terrainCanvas = document.createElement('canvas');
            this.terrainCanvas.width = CANVAS_WIDTH;
            this.terrainCanvas.height = CANVAS_HEIGHT;
            this.terrainCtx = this.terrainCanvas.getContext('2d');
        }

        _initAtmosphere() {
            this.clouds = [];
            for (let i = 0; i < 8; i++) {
                this.clouds.push({
                    x: Math.random() * CANVAS_WIDTH,
                    y: 55 + Math.random() * 140,
                    w: 90 + Math.random() * 110,
                    h: 28 + Math.random() * 18,
                    speed: 6 + Math.random() * 10,
                    alpha: 0.16 + Math.random() * 0.16,
                });
            }
            this.ambientParticles = this._makeAmbientParticles();
            this.ambientClock = performance.now();

            this.windParticles = [];
            for (let i = 0; i < 28; i++) {
                this.windParticles.push({
                    x: Math.random() * CANVAS_WIDTH,
                    y: 70 + Math.random() * 380,
                    len: 12 + Math.random() * 22,
                    alpha: 0.12 + Math.random() * 0.25,
                });
            }
        }

        _bindEvents() {
            global.addEventListener('keydown', this._onKeyDown);
            global.addEventListener('keyup', this._onKeyUp);
            this.canvas.addEventListener('pointerdown', this._onPointerDown);
            global.addEventListener('pointerup', this._onPointerUp);
        }

        destroy() {
            if (this.rafId) cancelAnimationFrame(this.rafId);
            if (this.pollTimer) clearInterval(this.pollTimer);
            if (this.moveDebounceTimer) clearTimeout(this.moveDebounceTimer);
            if (this.botTurnTimeout) clearTimeout(this.botTurnTimeout);
            global.removeEventListener('keydown', this._onKeyDown);
            global.removeEventListener('keyup', this._onKeyUp);
            if (this.canvas) this.canvas.removeEventListener('pointerdown', this._onPointerDown);
            global.removeEventListener('pointerup', this._onPointerUp);
        }

        // ---------------------------------------------------------------------
        // TERRAIN RENDERING & CRATER CARVING (destination-out)
        // ---------------------------------------------------------------------
        _rebuildTerrainCanvas() {
            const tCtx = this.terrainCtx;
            const theme = MAP_THEMES[this.mapId] || MAP_THEMES.green_valley;
            tCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

            // Base soil fill using deterministic getTerrainHeight
            tCtx.save();
            tCtx.beginPath();
            tCtx.moveTo(0, CANVAS_HEIGHT);
            for (let x = 0; x < CANVAS_WIDTH; x++) {
                tCtx.lineTo(x, getTerrainHeight(this.mapId, x));
            }
            tCtx.lineTo(CANVAS_WIDTH - 1, CANVAS_HEIGHT);
            tCtx.closePath();

            const soilGrad = tCtx.createLinearGradient(0, 260, 0, CANVAS_HEIGHT);
            soilGrad.addColorStop(0, theme.soilTop);
            soilGrad.addColorStop(1, theme.soilBottom);
            tCtx.fillStyle = soilGrad;
            tCtx.fill();

            // Clip inside terrain to paint top crust & subtle rock strata
            tCtx.clip();

            // Rock texture flecks
            tCtx.fillStyle = 'rgba(0,0,0,0.14)';
            for (let i = 0; i < 160; i++) {
                const rx = (i * 97) % CANVAS_WIDTH;
                const baseY = getTerrainHeight(this.mapId, rx);
                const ry = baseY + 28 + ((i * 53) % 210);
                tCtx.beginPath();
                tCtx.ellipse(rx, ry, 10 + (i % 14), 5 + (i % 7), 0, 0, Math.PI * 2);
                tCtx.fill();
            }

            // Grass/sand/snow top crust (14px thick)
            tCtx.beginPath();
            for (let x = 0; x < CANVAS_WIDTH; x++) {
                const y = getTerrainHeight(this.mapId, x);
                if (x === 0) tCtx.moveTo(x, y);
                else tCtx.lineTo(x, y);
            }
            for (let x = CANVAS_WIDTH - 1; x >= 0; x--) {
                tCtx.lineTo(x, getTerrainHeight(this.mapId, x) + 15);
            }
            tCtx.closePath();
            const crustGrad = tCtx.createLinearGradient(0, 200, 0, 560);
            crustGrad.addColorStop(0, theme.crustTop);
            crustGrad.addColorStop(1, theme.crustMid);
            tCtx.fillStyle = crustGrad;
            tCtx.fill();

            tCtx.restore();

            // Replay all existing terrain craters
            for (let i = 0; i < this.carves.length; i++) {
                const c = this.carves[i];
                this._carveTerrainCircle(c.x, c.y, c.r);
            }
        }

        _carveTerrainCircle(cx, cy, radius) {
            if (!radius || radius <= 0) return;
            const tCtx = this.terrainCtx;
            tCtx.save();

            // Scorched crater rim on existing terrain before punching hole
            tCtx.globalCompositeOperation = 'source-atop';
            tCtx.beginPath();
            tCtx.arc(cx, cy, radius + 5, 0, Math.PI * 2);
            tCtx.fillStyle = 'rgba(15, 10, 8, 0.55)';
            tCtx.fill();

            // Punch actual hole using destination-out
            tCtx.globalCompositeOperation = 'destination-out';
            tCtx.beginPath();
            tCtx.arc(cx, cy, radius, 0, Math.PI * 2);
            tCtx.fillStyle = '#000';
            tCtx.fill();

            tCtx.restore();
        }

        // ---------------------------------------------------------------------
        // PVP NETWORKING & POLLING GUARD (NO RUBBERBANDING)
        // ---------------------------------------------------------------------
        async _apiCall(action, payload = {}, method = 'POST') {
            let url = this.apiUrl;
            const opts = {
                method,
                credentials: 'same-origin',
                headers: {},
            };
            if (method === 'GET') {
                const qs = new URLSearchParams(Object.assign({ action }, payload));
                url += (url.includes('?') ? '&' : '?') + qs.toString();
            } else {
                opts.headers['Content-Type'] = 'application/json';
                opts.body = JSON.stringify(Object.assign({ action }, payload));
            }
            const res = await fetch(url, opts);
            return await res.json();
        }

        _startPolling() {
            if (this.pollTimer) clearInterval(this.pollTimer);
            this.pollTimer = setInterval(() => {
                if (this.mode === 'pvp' && this.status === 'active') {
                    this.fetchPvPState(false);
                }
            }, 1200);
        }

        async fetchPvPState(isInitial) {
            try {
                const query = {};
                if (this.sessionId) query.session_id = this.sessionId;
                else if (this.roomId) query.room_id = this.roomId;

                const data = await this._apiCall('state', query, 'GET');
                if (!data || !data.success || !data.session) return;

                const s = data.session;
                this.sessionId = s.id;
                this.roomId = s.room_id;

                if (!this.myUserId && global.GAME_CONFIG && global.GAME_CONFIG.userId) {
                    this.myUserId = Number(global.GAME_CONFIG.userId);
                }
                if (!this.myUserId && s.players && s.players.host) {
                    // Fallback if page didn't inject userId: check window.CURRENT_USER_ID
                    this.myUserId = Number(global.CURRENT_USER_ID || s.players.host.user_id);
                }

                this.myRole = Number(s.players.host.user_id) === this.myUserId ? 'host' : 'guest';

                if (isInitial) {
                    this.mapId = normalizeMapId(s.map_id);
                    this.carves = Array.isArray(s.terrain_carves) ? s.terrain_carves.slice() : [];
                    this.players.host = Object.assign({}, s.players.host, {
                        renderY: s.players.host.y,
                        maxMove: s.max_move || MAX_MOVE_PER_TURN,
                        skillRuntime: this._createSkillRuntime(),
                    });
                    this.players.guest = Object.assign({}, s.players.guest, {
                        renderY: s.players.guest.y,
                        maxMove: s.max_move || MAX_MOVE_PER_TURN,
                        skillRuntime: this._createSkillRuntime(),
                    });
                    this.currentTurnUserId = Number(s.current_turn_user_id);
                    this.turnNumber = Number(s.turn_number);
                    this.windSpeed = Number(s.wind_speed);
                    this.windDirection = Number(s.wind_direction);
                    this.status = s.status;
                    this.winnerId = s.winner_id;
                    this.lastPlayedSimTurn = s.last_simulation ? Number(s.last_simulation.turn_number || 0) : 0;
                    if (s.skills_state) this._applyServerSkillsState(s.skills_state);
                    this._rebuildTerrainCanvas();
                    this._showTurnBanner(this._isMyTurn() ? 'YOUR TURN!' : 'OPPONENT TURN');
                    this._checkAutoSkipIfFrozen();
                    return;
                }

                // Check if opponent completed a new turn simulation we haven't animated yet
                const sim = s.last_simulation;
                if (sim && Number(sim.turn_number) > this.lastPlayedSimTurn && !this.isAnimating) {
                    // Update shooter position before running simulation if opponent moved
                    const shooterRole = Number(sim.shooter_id) === Number(this.players.host.user_id) ? 'host' : 'guest';
                    if (sim.shooter_pos && shooterRole !== this.myRole) {
                        this.players[shooterRole].x = Number(sim.shooter_pos.x);
                        this.players[shooterRole].facing = Number(sim.shooter_pos.facing);
                    }
                    this.lastPlayedSimTurn = Number(sim.turn_number);
                    this._startSimulationAnimation(sim, s);
                    return;
                }

                // STRICT ANTI-RUBBERBANDING GUARD:
                // Never overwrite my own (x, y, facing) while moving, charging, animating, or holding dirty local coords!
                const canSyncMyPos = !this.isMoving && !this.isCharging && !this.isAnimating && !this.localDirtyPos && !this.isRequestPending && !this._isMyTurn();
                const otherRole = this.myRole === 'host' ? 'guest' : 'host';

                if (!this.isAnimating) {
                    // Safe to sync opponent position (unless mid-animation)
                    if (s.players[otherRole]) {
                        this.players[otherRole].x = Number(s.players[otherRole].x);
                        this.players[otherRole].y = Number(s.players[otherRole].y);
                        this.players[otherRole].renderY = Number(s.players[otherRole].y);
                        this.players[otherRole].facing = Number(s.players[otherRole].facing);
                        this.players[otherRole].hp = Number(s.players[otherRole].hp);
                        this.players[otherRole].delay = Number(s.players[otherRole].delay);
                    }

                    if (canSyncMyPos && s.players[this.myRole]) {
                        this.players[this.myRole].x = Number(s.players[this.myRole].x);
                        this.players[this.myRole].y = Number(s.players[this.myRole].y);
                        this.players[this.myRole].renderY = Number(s.players[this.myRole].y);
                        this.players[this.myRole].facing = Number(s.players[this.myRole].facing);
                    }

                    if (s.players[this.myRole]) {
                        this.players[this.myRole].hp = Number(s.players[this.myRole].hp);
                        this.players[this.myRole].delay = Number(s.players[this.myRole].delay);
                    }

                    this.currentTurnUserId = Number(s.current_turn_user_id);
                    this.turnNumber = Number(s.turn_number);
                    this.windSpeed = Number(s.wind_speed);
                    this.windDirection = Number(s.wind_direction);
                    this.status = s.status;
                    this.winnerId = s.winner_id;
                    if (s.skills_state) this._applyServerSkillsState(s.skills_state);
                }
            } catch (_) {
                // Silent network retry on next poll tick
            }
        }

        _scheduleDebouncedMove() {
            if (this.mode !== 'pvp') return;
            if (this.moveDebounceTimer) clearTimeout(this.moveDebounceTimer);
            this.moveDebounceTimer = setTimeout(() => {
                this.moveDebounceTimer = null;
                this._commitMoveToServer();
            }, 150);
        }

        async _commitMoveToServer() {
            if (this.mode !== 'pvp' || !this._isMyTurn() || this.isAnimating || this.isCharging) return;
            const me = this._me();
            if (!me) return;
            try {
                const res = await this._apiCall('move', {
                    session_id: this.sessionId,
                    x: Number(me.x.toFixed(2)),
                    y: Number(me.y.toFixed(2)),
                    facing: me.facing,
                });
                if (res && res.success) {
                    this.localDirtyPos = false;
                    me.move_used = Number(res.move_used);
                    if (res.fell) {
                        me.hp = 0;
                        this.status = 'finished';
                        this.winnerId = Number(this._opponent().user_id);
                    }
                }
            } catch (_) {}
        }

        // ---------------------------------------------------------------------
        // SHOOTING & TURN ACTIONS
        // ---------------------------------------------------------------------
        _isMyTurn() {
            const me = this._me();
            return this.status === 'active' && me && Number(this.currentTurnUserId) === Number(me.user_id);
        }

        _me() {
            return this.players[this.myRole] || null;
        }

        _opponent() {
            return this.players[this.myRole === 'host' ? 'guest' : 'host'] || null;
        }

        _createSkillRuntime() {
            if (global.SkillConfig && typeof global.SkillConfig.createPlayerSkillRuntime === 'function') {
                return global.SkillConfig.createPlayerSkillRuntime();
            }
            return {
                maxMana: 100,
                currentMana: 100,
                maxRage: 100,
                currentRage: 0,
                frozenTurns: 0,
                skills: {},
                activeTurnModifiers: { burstCount: 1, burstDelayMs: 350, splitWays: 1, damageMultiplier: 1, radiusMultiplier: 1, projectileScale: 1, effectType: 'NORMAL', skillsUsed: [] },
                turnHasExclusive: false,
                turnHasAttackSkill: false,
            };
        }

        _applyServerSkillsState(skillsState) {
            if (!skillsState || typeof skillsState !== 'object') return;
            ['host', 'guest'].forEach((role) => {
                const p = this.players[role];
                if (!p || !p.skillRuntime) return;
                const srv = skillsState[String(p.user_id)] || skillsState[role];
                if (!srv) return;
                if (srv.rage !== undefined) p.skillRuntime.currentRage = Number(srv.rage);
                if (srv.frozenTurns !== undefined) p.skillRuntime.frozenTurns = Number(srv.frozenTurns);
                if (srv.burnTurns !== undefined) p.skillRuntime.burnTurns = Number(srv.burnTurns || 0);
                if (!p.skillRuntime.burnTurns) p.skillRuntime.burnTurns = 0;
                if (srv.skills && typeof srv.skills === 'object') {
                    Object.keys(srv.skills).forEach((sid) => {
                        if (p.skillRuntime.skills[sid]) {
                            p.skillRuntime.skills[sid].usedCount = Number(srv.skills[sid].usedCount || 0);
                            p.skillRuntime.skills[sid].currentCooldown = Number(srv.skills[sid].currentCooldown || 0);
                        }
                    });
                }
            });
        }

        _checkAutoSkipIfFrozen() {
            if (this.status !== 'active' || this.isAnimating || this.isRequestPending) return false;
            const activeRole = (this.players.host && Number(this.currentTurnUserId) === Number(this.players.host.user_id)) ? 'host' : 'guest';
            const activePlayer = this.players[activeRole];
            if (!activePlayer || !activePlayer.skillRuntime || activePlayer.skillRuntime.frozenTurns <= 0) {
                return false;
            }
            if (this.mode === 'sandbox' || activeRole === this.myRole) {
                activePlayer.skillRuntime.frozenTurns -= 1;
                this.floatingTexts.push({
                    x: activePlayer.x,
                    y: activePlayer.y - 54,
                    text: 'FROZEN! SKIP TURN',
                    color: '#67e8f9',
                    size: 20,
                    life: 1.5,
                    maxLife: 1.5,
                });
                this._showTurnBanner('FROZEN! SKIP TURN');
                setTimeout(() => {
                    if (this.status === 'active' && !this.isAnimating) {
                        if (this.mode === 'sandbox') this._runSandboxSkip(activeRole, true);
                        else this._executeSkip(true);
                    }
                }, 650);
                return true;
            }
            return false;
        }

        async activateBattleSkill(skillId) {
            const me = this._me();
            if (!me || !me.skillRuntime || !global.SkillConfig) return false;
            if (String(skillId || '').indexOf('pet_') === 0) {
                const activePetSkill = this._activePetSkillId(me);
                if (!activePetSkill || activePetSkill !== skillId) {
                    this.floatingTexts.push({
                        x: me.x,
                        y: me.y - 58,
                        text: 'ไม่มีสัตว์เลี้ยงออกรบ!',
                        color: '#f87171',
                        size: 16,
                        life: 1.1,
                        maxLife: 1.1,
                    });
                    this._syncHtmlHud();
                    return false;
                }
                me._petAttackStart = performance.now();
            }

            const playerCtx = {
                isMyTurn: this._isMyTurn(),
                isFiring: this.isCharging || this.isAnimating || this.isRequestPending,
                skillRuntime: me.skillRuntime,
            };

            const res = global.SkillConfig.activateSkill(playerCtx, skillId);
            if (!res.ok) {
                return false;
            }

            if (skillId === 'emergency_heal' || skillId === 'pet_slime_heal') {
                const healRatio = skillId === 'pet_slime_heal' ? 0.20 : 0.25;
                const healAmount = Math.max(1, Math.round(me.max_hp * healRatio));
                const prevHp = me.hp;
                me.hp = Math.min(me.max_hp, me.hp + healAmount);
                const actualHeal = Math.max(0, me.hp - prevHp);
                if (skillId === 'pet_slime_heal' && me.skillRuntime) {
                    me.skillRuntime.frozenTurns = 0;
                    me.skillRuntime.burnTurns = 0;
                }

                SoundFX.playHeal();
                this._spawnHealParticles(me.x, me.y - 22);
                this.floatingTexts.push({
                    x: me.x,
                    y: me.y - 54,
                    text: `+${actualHeal > 0 ? actualHeal : healAmount} HP`,
                    color: '#4ade80',
                    size: 24,
                    life: 1.4,
                    maxLife: 1.4,
                });
                if (this.matchStats && this.matchStats[this.myRole]) {
                    this.matchStats[this.myRole].heal += actualHeal;
                }
                if (this.mode === 'pvp') {
                    this._apiCall('cast_instant', {
                        session_id: this.sessionId,
                        skill_id: skillId,
                    }).then((data) => {
                        if (data && data.new_hp !== undefined) me.hp = Number(data.new_hp);
                        if (data && data.skills_state) this._applyServerSkillsState(data.skills_state);
                    }).catch(() => {});
                }
            } else {
                // Play clean feedback beep for active combat modifier
                if (global.AudioEngine && typeof global.AudioEngine.play === 'function') {
                    global.AudioEngine.play(res.skill.category === 'ULTIMATE' ? 'enhance' : 'click');
                }
                this.floatingTexts.push({
                    x: me.x,
                    y: me.y - 58,
                    text: res.skill.shortName.toUpperCase() + '!',
                    color: res.skill.category === 'ULTIMATE' ? '#facc15' : '#38bdf8',
                    size: 18,
                    life: 1.1,
                    maxLife: 1.1,
                });
            }

            this._syncHtmlHud();
            return true;
        }

        async _executeShot(finalPower) {
            if (!this._isMyTurn() || this.isAnimating || this.isRequestPending) return;
            const me = this._me();
            if (!me) return;

            // Cancel any pending debounced move since final_x/final_y are sent directly with shoot
            if (this.moveDebounceTimer) {
                clearTimeout(this.moveDebounceTimer);
                this.moveDebounceTimer = null;
            }

            const clampedPower = clamp(Math.round(finalPower), 1, 100);
            this.prevPower = clampedPower;
            this.power = 0;

            const mods = (me.skillRuntime && me.skillRuntime.activeTurnModifiers)
                ? Object.assign({}, me.skillRuntime.activeTurnModifiers)
                : (global.SkillConfig ? global.SkillConfig.getDefaultModifiers() : { burstCount: 1, splitWays: 1, damageMultiplier: 1, radiusMultiplier: 1, projectileScale: 1, effectType: 'NORMAL', skillsUsed: [] });

            if (this.mode === 'sandbox') {
                this._runSandboxShot(this.myRole, this.angle, clampedPower, mods, me.facing);
                return;
            }

            this.isRequestPending = true;
            try {
                const weaponId = global.WeaponConfig
                    ? global.WeaponConfig.resolveWeaponId(me.fashion_weapon || (me.equipped && me.equipped.weapon), me.class_type)
                    : 'cannon';
                const data = await this._apiCall('shoot', {
                    session_id: this.sessionId,
                    angle: Number(this.angle.toFixed(2)),
                    power: clampedPower,
                    skill: mods.effectType === 'TELEPORT' ? 'teleport' : (mods.effectType === 'FREEZE' ? 'freeze' : 'custom'),
                    weapon_id: weaponId,
                    modifiers: mods,
                    facing: me.facing,
                    final_x: Number(me.x.toFixed(2)),
                    final_y: Number(me.y.toFixed(2)),
                });
                this.isRequestPending = false;
                this.localDirtyPos = false;

                if (data && data.success && data.simulation) {
                    if (global.SkillConfig && me.skillRuntime) {
                        global.SkillConfig.onTurnEnd(me.skillRuntime);
                    }
                    this.lastPlayedSimTurn = Number(data.simulation.turn_number);
                    this._startSimulationAnimation(data.simulation, null);
                }
            } catch (_) {
                this.isRequestPending = false;
            }
        }

        async _executeSkip(fromFreeze = false) {
            if (!this._isMyTurn() || this.isAnimating || this.isRequestPending) return;
            if (this.moveDebounceTimer) {
                clearTimeout(this.moveDebounceTimer);
                this.moveDebounceTimer = null;
            }

            if (this.mode === 'sandbox') {
                this._runSandboxSkip(this.myRole, fromFreeze);
                return;
            }

            this.isRequestPending = true;
            try {
                const data = await this._apiCall('skip', {
                    session_id: this.sessionId,
                    from_freeze: fromFreeze ? 1 : 0,
                });
                this.isRequestPending = false;
                const me = this._me();
                if (me && me.skillRuntime && global.SkillConfig) {
                    global.SkillConfig.onTurnEnd(me.skillRuntime);
                }
                if (data && data.success && data.simulation) {
                    this.lastPlayedSimTurn = Number(data.simulation.turn_number);
                    this._startSimulationAnimation(data.simulation, null);
                }
            } catch (_) {
                this.isRequestPending = false;
            }
        }

        // ---------------------------------------------------------------------
        // SANDBOX PvE MODE (LOCAL PHYSICS + SMART BOT AI + REWARD REPORTING)
        // ---------------------------------------------------------------------
        startSandbox(opts = {}) {
            if (this.pollTimer) {
                clearInterval(this.pollTimer);
                this.pollTimer = null;
            }
            if (this.botTurnTimeout) {
                clearTimeout(this.botTurnTimeout);
                this.botTurnTimeout = null;
            }

            this.mode = 'sandbox';
            this.mapId = normalizeMapId(opts.mapId || this.mapId);
            this.sandboxDifficulty = (opts.difficulty || this.sandboxDifficulty || 'normal').toLowerCase();
            this.carves = [];
            this.particles = [];
            this.shockwaves = [];
            this.floatingTexts = [];
            this.activeAnimations = null;
            this.isAnimating = false;
            this.isCharging = false;
            this.isMoving = false;
            this.prevPower = null;
            this.power = 0;
            this.selectedSkill = 'normal';
            this.sandboxStats = { damageDealt: 0, turns: 0, rewardSent: false, rewardData: null };
            this.sandboxDrawToken = null;
            this.dungeonMode = opts.dungeonMode || null;
            this.dungeonEnemies = [];
            this.matchStats = {
                host: { damage: 0, heal: 0, shots: 0, hits: 0 },
                guest: { damage: 0, heal: 0, shots: 0, hits: 0 },
            };
            this._htmlGameOverShown = false;
            this._finishWait = 0;

            const pStats = opts.playerStats || (global.GAME_CONFIG && global.GAME_CONFIG.playerStats) || {};
            const diffScale = this.sandboxDifficulty === 'hard' ? 1.25 : (this.sandboxDifficulty === 'easy' ? 0.8 : 1.0);

            const playerAgi = Number(pStats.agi || 24);
            const playerMaxHp = Number(pStats.max_hp || 1100);
            const botAgi = Math.round(18 * diffScale);
            const botMaxHp = Math.round(1000 * diffScale);

            const hostX = 180;
            const guestX = 1100;
            const hostY = getTerrainHeight(this.mapId, hostX);
            const guestY = getTerrainHeight(this.mapId, guestX);

            const hostDelay = Math.max(100, 1000 - playerAgi * 5);
            const guestDelay = Math.max(100, 1000 - botAgi * 5);

            this.myUserId = Number(pStats.user_id || this.myUserId || 1);
            this.myRole = 'host';

            this.players.host = {
                user_id: this.myUserId,
                role: 'host',
                username: pStats.username || 'Player',
                display_name: pStats.display_name || pStats.username || 'You',
                skin_color: pStats.skin_color || '#f1c27d',
                hair_color: pStats.hair_color || '#3b2f2f',
                hair_style: Number(pStats.hair_style || 1),
                gender: pStats.gender || 'male',
                class_type: pStats.class_type || 'gunner',
                fashion_body: pStats.fashion_body || null,
                fashion_head: pStats.fashion_head || null,
                fashion_weapon: pStats.fashion_weapon || null,
                equipped: pStats.equipped || {},
                deployed_pet: pStats.deployed_pet || null,
                level: Number(pStats.level || 1),
                hp: playerMaxHp,
                max_hp: playerMaxHp,
                x: hostX,
                y: hostY,
                renderY: hostY,
                facing: 1,
                delay: hostDelay,
                move_used: 0,
                maxMove: MAX_MOVE_PER_TURN,
                skillRuntime: this._createSkillRuntime(),
                stats: {
                    atk: Number(pStats.atk || 95),
                    def: Number(pStats.def || 40),
                    agi: playerAgi,
                    luck: Number(pStats.luck || 15),
                    crit_rate: Number(pStats.crit_rate || 10),
                    dodge_rate: Number(pStats.dodge_rate || 6),
                    penetration: Number(pStats.penetration || 5),
                    lifesteal: Number(pStats.lifesteal || 0),
                },
            };

            this.players.guest = {
                user_id: -999,
                role: 'guest',
                username: 'Bot_' + this.sandboxDifficulty.toUpperCase(),
                display_name: 'Mech Bot (' + this.sandboxDifficulty.toUpperCase() + ')',
                skin_color: '#d89b60',
                hair_color: '#dc2626',
                hair_style: 4,
                gender: 'male',
                class_type: 'warrior',
                fashion_body: 'body_knight',
                fashion_head: 'head_knight',
                fashion_weapon: 'axe',
                equipped: {},
                level: Math.max(1, Math.round(Number(pStats.level || 1) * diffScale)),
                hp: botMaxHp,
                max_hp: botMaxHp,
                x: guestX,
                y: guestY,
                renderY: guestY,
                facing: -1,
                delay: guestDelay,
                move_used: 0,
                maxMove: MAX_MOVE_PER_TURN,
                skillRuntime: this._createSkillRuntime(),
                stats: {
                    atk: Math.round(88 * diffScale),
                    def: Math.round(35 * diffScale),
                    agi: botAgi,
                    luck: Math.round(12 * diffScale),
                    crit_rate: 7 * diffScale,
                    dodge_rate: 4,
                    penetration: 4 * diffScale,
                    lifesteal: 0,
                },
            };

            this.currentTurnUserId = hostDelay <= guestDelay ? this.players.host.user_id : this.players.guest.user_id;
            if (this.dungeonMode) {
                this._ensureDungeonAllies();
                if (Array.isArray(this.dungeonAllies) && this.dungeonAllies.length) {
                    let best = null; let bestDelay = Infinity;
                    const consider = (p) => { const d = Number(p.delay || 0); if (d < bestDelay) { bestDelay = d; best = p; } };
                    consider(this.players.host);
                    this.dungeonAllies.forEach(consider);
                    const primary = this._primaryAliveEnemy();
                    if (primary) consider(primary);
                    if (best) this.currentTurnUserId = best.user_id;
                }
            }
            this.turnNumber = 1;
            this._randomizeLocalWind();
            this.status = 'active';
            this.winnerId = null;
            this.rewards = null;

            this._rebuildTerrainCanvas();
            this._showTurnBanner(this._isMyTurn() ? 'SANDBOX: YOUR TURN!' : 'BOT TURN');

            if (!this._isMyTurn()) {
                this._scheduleBotTurn();
            }
        }

        _randomizeLocalWind() {
            const tenths = Math.floor(Math.random() * 81) - 40; // -40 .. +40
            this.windDirection = tenths < 0 ? -1 : 1;
            this.windSpeed = Math.round(Math.abs(tenths)) / 10;
        }

        _petSkillIdFor(pet) {
            if (!pet || !global.PetConfig) return null;
            const sp = global.PetConfig.getSpeciesByCode(pet.pet_code || pet.code || '');
            return sp && sp.active ? sp.active.id : null;
        }

        _activePetSkillId(player) {
            const p = player || this._me();
            return this._petSkillIdFor(p ? p.deployed_pet : null);
        }

        _drawDeployedPet(ctx, player, animX, animY) {
            if (!player || !player.deployed_pet || player.hp <= 0 || !global.PetConfig) return;
            const pet = player.deployed_pet;
            const facing = Number(player.facing || 1) >= 0 ? 1 : -1;
            const baseX = Number(player.x || 0);
            const baseY = Number(player.renderY !== undefined ? player.renderY : (player.y || 0));
            const ax = Number(animX || 0);
            const ay = Number(animY || 0);
            const petAbsX = baseX + ax - facing * 30;
            let relY = 2;
            try {
                const gy = findGroundY(this.mapId, Math.max(0, Math.min(CANVAS_WIDTH, petAbsX)), Math.max(0, baseY - 40), this.carves || []);
                if (isFinite(gy)) relY = gy - (baseY + ay);
            } catch (_) {}
            const relX = petAbsX - (baseX + ax);
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.beginPath();
            ctx.ellipse(relX, relY + 2, 14, 4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            const bob = Math.round(Math.sin(performance.now() / 280) * 2);
            global.PetConfig.drawPet(ctx, pet, Math.round(relX), Math.round(relY) + bob, 56, { flip: facing < 0, col: global.PetConfig.idleFrame(performance.now()) });
        }

        _simulateLocalHitDamage(attackerStats, targetStats, dmgMult, falloff, forceCrit, ignoreDef) {
            const dodgeChance = clamp((targetStats.dodge_rate - attackerStats.penetration * 0.25) / 100, 0.02, 0.45);
            if (Math.random() <= dodgeChance) {
                return { damage: 0, is_crit: false, is_dodge: true, lifesteal_heal: 0 };
            }
            const penRatio = clamp(attackerStats.penetration / 100, 0, 0.75);
            const effectiveDef = ignoreDef ? 0 : Math.max(0, targetStats.def * (1 - penRatio));
            const mitigation = 100 / (100 + effectiveDef * 0.85);
            const variance = 0.95 + Math.random() * 0.1;
            let rawDmg = attackerStats.atk * dmgMult * falloff * mitigation * variance;

            const critChance = clamp((attackerStats.crit_rate + attackerStats.luck * 0.12) / 100, 0.05, 0.65);
            const isCrit = forceCrit ? true : (Math.random() <= critChance);
            if (isCrit) rawDmg *= 1.55;

            const damage = Math.max(1, Math.round(rawDmg));
            const lifestealHeal = attackerStats.lifesteal > 0 ? Math.round(damage * clamp(attackerStats.lifesteal / 100, 0, 0.5)) : 0;
            return { damage, is_crit: isCrit, is_dodge: false, lifesteal_heal: lifestealHeal };
        }

        _bossBulletMeta(bot) {
            const tag = `${(bot.bossData && bot.bossData.id) || ''} ${bot.username || ''} ${bot.dungeonSprite || ''}`.toLowerCase();
            const table = [
                ['slime', 'boss_bullet_slime', 'spin', '74, 222, 128'],
                ['phoenix', 'boss_bullet_feather', 'diag', '251, 146, 60'],
                ['griffin', 'boss_bullet_feather', 'diag', '251, 146, 60'],
                ['leviathan', 'boss_bullet_bubble', 'spin', '103, 232, 249'],
                ['fish', 'boss_bullet_bubble', 'spin', '103, 232, 249'],
                ['lava', 'boss_bullet_fire', 'diag', '251, 146, 60'],
                ['ignis', 'boss_bullet_fire', 'diag', '251, 146, 60'],
                ['dragon', 'boss_bullet_fire', 'diag', '251, 146, 60'],
                ['crystal', 'boss_bullet_crystal', 'up', '192, 132, 252'],
                ['pirate', 'boss_bullet_cannon', 'spin', '251, 146, 60'],
                ['clockwork', 'boss_bullet_gear', 'spin', '251, 191, 36'],
                ['anubis', 'boss_bullet_sand', 'spin', '253, 230, 138'],
                ['pharaoh', 'boss_bullet_sand', 'spin', '253, 230, 138'],
                ['witch', 'boss_bullet_hex', 'spin', '216, 180, 254'],
                ['yeti', 'boss_bullet_ice', 'up', '165, 243, 252'],
                ['frost', 'boss_bullet_ice', 'up', '165, 243, 252'],
                ['treant', 'boss_bullet_leaf', 'diag', '134, 239, 172'],
                ['lucifer', 'boss_bullet_void', 'spin', '232, 121, 249'],
                ['demon', 'boss_bullet_void', 'spin', '232, 121, 249'],
                ['chronos', 'boss_bullet_star', 'spin', '254, 240, 138'],
                ['god', 'boss_bullet_star', 'spin', '254, 240, 138'],
            ];
            for (const [key, file, align, color] of table) {
                if (tag.includes(key)) return { src: `assets/effects/${file}.png`, align, color };
            }
            return { src: 'assets/effects/boss_bullet_star.png', align: 'spin', color: '254, 240, 138' };
        }

        _getActiveWeaponProfile(player) {
            const wc = global.WeaponConfig;
            const p = player || {};
            const wId = wc ? wc.resolveWeaponId(p.fashion_weapon || (p.equipped && p.equipped.weapon), p.class_type) : 'cannon';
            const base = wc ? wc.getWeapon(wId) : {
                id: wId, bulletSrc: 'assets/sprites/weapons/cannon_bullet.png',
                damageMultiplier: 1.0, radiusMultiplier: 1.8, spinDegPerFrame: 0,
                hideHandWhileFlying: false, trailType: 'smoke_sparks', explosionTheme: 'cannon',
            };
            const wielded = p.equipped && p.equipped.weapon;
            const enhLvl = Number((wielded && wielded.enhance_level) || 0);
            const form = (wc && typeof wc.getWeaponSprites === 'function') ? wc.getWeaponSprites(wId, enhLvl, (wielded && wielded.evolution_stages) || null) : null;
            const custom = wielded && wielded.weapon_config;
            if (!custom || typeof custom !== 'object') {
                return Object.assign({}, base, { bulletSrc: (form && form.bulletSrc) || base.bulletSrc, isMaxForm: Boolean(form && form.isMax) });
            }

            const style = custom.shoot_style || 'bullet';
            const impact = custom.impact_effect || 'standard';
            let dmgMult = 1.0;
            let radMult = 1.0;
            if (impact === 'heavy_crater') radMult = 1.8;
            else if (impact === 'deep_slash') { dmgMult = 1.3; radMult = 0.72; }
            else if (impact === 'arcane_wave') { dmgMult = 1.05; radMult = 1.35; }
            else if (impact === 'flame_burst') { dmgMult = 1.15; radMult = 1.25; }

            const defaultBullet = style === 'throw_spin'
                ? 'assets/sprites/weapons/axe_bullet.png'
                : (style === 'magic_orb' ? 'assets/sprites/weapons/staff_bullet.png' : 'assets/sprites/weapons/cannon_bullet.png');

            return {
                id: wId,
                isMaxForm: Boolean(form && form.isMax),
                bulletSrc: (form && form.isMax && form.bulletSrc) || custom.bullet_sprite || defaultBullet,
                damageMultiplier: dmgMult,
                radiusMultiplier: radMult,
                spinDegPerFrame: Number(custom.spin_speed ?? (style === 'throw_spin' ? 20 : 0)),
                hideHandWhileFlying: Boolean(Number(custom.hide_hand_on_fly) === 1),
                trailType: custom.trail_effect || 'smoke_sparks',
                explosionTheme: impact,
            };
        }

        _runSandboxShot(shooterRole, angleDeg, powerVal, modsOrSkillId, facingDir) {
            const shooter = this.players[shooterRole];
            const opponentRole = shooterRole === 'host' ? 'guest' : 'host';
            const opponent = this.players[opponentRole];

            // Normalize either new SkillConfig activeTurnModifiers or Bot legacy skill string
            let mods;
            let addedSkillDelay = 0;
            if (modsOrSkillId && typeof modsOrSkillId === 'object') {
                mods = Object.assign({
                    burstCount: 1,
                    burstDelayMs: 350,
                    splitWays: 1,
                    damageMultiplier: 1.0,
                    radiusMultiplier: 1.0,
                    projectileScale: 1.0,
                    effectType: 'NORMAL',
                    skillsUsed: [],
                }, modsOrSkillId);
                addedSkillDelay = Math.min(240, (mods.skillsUsed || []).length * 60);
            } else {
                const legacySkill = SKILLS.find((s) => s.id === modsOrSkillId) || SKILLS[0];
                addedSkillDelay = legacySkill.delay || 0;
                mods = {
                    burstCount: legacySkill.id === 'double' ? 2 : 1,
                    burstDelayMs: 350,
                    splitWays: legacySkill.id === 'triple' ? 3 : 1,
                    damageMultiplier: legacySkill.dmgMult,
                    radiusMultiplier: legacySkill.id === 'power' ? 1.38 : 1.0,
                    projectileScale: 1.0,
                    effectType: legacySkill.id === 'heal' ? 'HEAL_SELF' : 'NORMAL',
                    skillsUsed: [legacySkill.id],
                };
            }

            const hps = { host: this.players.host.hp, guest: this.players.guest.hp };
            const positions = {
                host: { x: this.players.host.x, y: this.players.host.y, facing: this.players.host.facing },
                guest: { x: this.players.guest.x, y: this.players.guest.y, facing: this.players.guest.facing },
            };

            const simCarves = this.carves.map((c) => ({ x: c.x, y: c.y, r: c.r }));
            const windForce = this.windSpeed * this.windDirection * WIND_MULTIPLIER;

            const projectilesOut = [];
            const explosionsOut = [];
            const healsOut = [];
            const fallsOut = [];
            const teleportsOut = [];
            const freezesOut = [];
            const rageUpdates = {
                host: this.players.host.skillRuntime ? this.players.host.skillRuntime.currentRage : 0,
                guest: this.players.guest.skillRuntime ? this.players.guest.skillRuntime.currentRage : 0,
            };

            if (mods.melee) {
                // Close-range strike: one contact hit, no projectile.
                const target = this.players.host;
                const triggerT = Math.max(0.12, Number(mods.meleeTriggerT || 0.4));
                this.meleeAnim = {
                    id: shooter.user_id,
                    start: performance.now() + Math.max(0, triggerT - 0.14) * 1000,
                    dur: 620,
                    dir: facingDir,
                };
                this.bossCastAnim = null;
                const hits = [];
                const dist = Math.hypot(target.x - shooter.x, target.y - shooter.y);
                if (dist <= 130) {
                    const res = this._simulateLocalHitDamage(shooter.stats, target.stats, Number(mods.damageMultiplier || 1), 1.0, Boolean(mods.forceCrit), Boolean(mods.ignoreDef));
                    if (!res.is_dodge && res.damage > 0) {
                        hps.host = Math.max(0, hps.host - res.damage);
                        rageUpdates.host = Math.min(100, (rageUpdates.host || 0) + 25);
                    }
                    hits.push({
                        user_id: target.user_id,
                        damage: res.damage,
                        is_crit: res.is_crit,
                        is_dodge: res.is_dodge,
                        new_hp: hps.host,
                        x: target.x,
                        y: target.y,
                    });
                }
                explosionsOut.push({
                    index: 0,
                    trigger_t: triggerT,
                    x: target.x,
                    y: target.y + CHAR_HITBOX_OFFSET_Y,
                    carve_radius: 0,
                    splash_radius: 0,
                    effect_type: 'MELEE',
                    hits,
                });
            } else if (mods.effectType === 'HEAL_SELF') {
                const before = hps[shooterRole];
                hps[shooterRole] = Math.min(shooter.max_hp, before + 250);
                healsOut.push({
                    user_id: shooter.user_id,
                    amount: hps[shooterRole] - before,
                    new_hp: hps[shooterRole],
                    x: positions[shooterRole].x,
                    y: positions[shooterRole].y,
                });
            } else {
                const launchX = positions[shooterRole].x + facingDir * MUZZLE_OFFSET_X;
                const launchY = positions[shooterRole].y + MUZZLE_OFFSET_Y;

                const burstCount = Math.max(1, Number(mods.burstCount || 1));
                const burstGapSec = Number(mods.burstDelayMs || 350) / 1000;
                const splitOffsets = Number(mods.splitWays || 1) >= 3 ? [0, 5, -5] : [0];
                const wId = global.WeaponConfig
                    ? global.WeaponConfig.resolveWeaponId(shooter.fashion_weapon || (shooter.equipped && shooter.equipped.weapon), shooter.class_type)
                    : 'cannon';
                const wDef = this._getActiveWeaponProfile(shooter);
                const weaponId = wId;
                const effectType = String(mods.effectType || 'NORMAL').toUpperCase();

                const wDmgMult = (wDef && effectType !== 'TELEPORT') ? Number(wDef.damageMultiplier || 1.0) : 1.0;
                const wRadMult = (wDef && effectType !== 'TELEPORT') ? Number(wDef.radiusMultiplier || 1.0) : 1.0;
                const dmgMult = Number(mods.damageMultiplier ?? 1.0) * wDmgMult;
                const radiusMult = Number(mods.radiusMultiplier ?? 1.0) * wRadMult;
                const projScale = Number(mods.projectileScale || 1.0);

                const carveR = effectType === 'TELEPORT' ? 0 : Math.round(42 * radiusMult);
                const splashR = effectType === 'TELEPORT' ? 40 : Math.round(56 * radiusMult);

                let shotSeq = 0;
                for (let b = 0; b < burstCount; b++) {
                    const burstBaseDelay = b * burstGapSec;
                    splitOffsets.forEach((offset, sIdx) => {
                        const shotAngle = clamp(angleDeg + offset, 0, 90);
                        const angleRad = degToRad(shotAngle);
                        const speed = powerVal * POWER_MULTIPLIER;
                        let vx = Math.cos(angleRad) * speed * facingDir;
                        let vy = -Math.sin(angleRad) * speed;
                        let px = launchX;
                        let py = launchY;
                        let t = 0;
                        let step = 0;
                        let hitType = 'oob';
                        let directTargetRole = null;

                        const gravMult = this.mapId === 'astral_cosmos' ? 0.72 : 1.0;
                        const path = [{ t: 0, x: px, y: py }];
                        while (t < MAX_SIM_TIME) {
                            vx += windForce * SIM_DT;
                            vy += GRAVITY * gravMult * SIM_DT;
                            px += vx * SIM_DT;
                            py += vy * SIM_DT;
                            t += SIM_DT;
                            step++;
                            if (step % 6 === 0) {
                                path.push({ t, x: px, y: py });
                            }
                            if (px < -120 || px > CANVAS_WIDTH + 120 || py > CANVAS_HEIGHT + 40) {
                                hitType = 'oob';
                                break;
                            }

                            let hitPlayer = false;
                            for (const r of ['host', 'guest']) {
                                if (hps[r] <= 0) continue;
                                if (r === shooterRole && t < 0.1) continue;
                                const cx = positions[r].x;
                                const cy = positions[r].y + CHAR_HITBOX_OFFSET_Y;
                                const dx = px - cx;
                                const dy = py - cy;
                                const hitRad = CHAR_HITBOX_RADIUS + (projScale > 1 ? 6 : 0);
                                if (dx * dx + dy * dy <= hitRad * hitRad) {
                                    hitPlayer = true;
                                    hitType = 'player';
                                    directTargetRole = r;
                                    break;
                                }
                            }
                            if (hitPlayer) break;

                            if (py >= 0 && px >= 0 && px < CANVAS_WIDTH && isSolid(this.mapId, px, py, simCarves)) {
                                hitType = 'terrain';
                                break;
                            }
                        }

                        path.push({ t, x: px, y: py });
                        const delayStart = burstBaseDelay + (splitOffsets.length > 1 ? sIdx * 0.025 : 0);

                        projectilesOut.push({
                            index: shotSeq,
                            delay_start: delayStart,
                            angle: shotAngle,
                            power: powerVal,
                            launch_x: launchX,
                            launch_y: launchY,
                            scale: projScale,
                            effect_type: effectType,
                            weapon_id: weaponId,
                            facing: facingDir,
                            impact_type: hitType,
                            impact_x: px,
                            impact_y: py,
                            impact_t: t,
                            path,
                        });

                        if (hitType === 'terrain' || hitType === 'player') {
                            if (effectType === 'TELEPORT') {
                                const safeX = clamp(px, 28, CANVAS_WIDTH - 28);
                                const safeY = findGroundY(this.mapId, safeX, Math.max(0, py - 14), simCarves);
                                positions[shooterRole].x = safeX;
                                positions[shooterRole].y = safeY;
                                teleportsOut.push({
                                    user_id: shooter.user_id,
                                    trigger_t: delayStart + t,
                                    to_x: safeX,
                                    to_y: safeY,
                                });
                                explosionsOut.push({
                                    index: shotSeq,
                                    trigger_t: delayStart + t,
                                    x: px,
                                    y: py,
                                    carve_radius: 0,
                                    splash_radius: 36,
                                    effect_type: 'TELEPORT',
                                    hits: [],
                                });
                            } else {
                                simCarves.push({ x: px, y: py, r: carveR });
                                if (wDef && (wDef.explosionTheme === 'axe' || wDef.explosionTheme === 'deep_slash')) {
                                    simCarves.push({ x: px, y: py + carveR * 0.65, r: Math.round(carveR * 0.85) });
                                }
                                const hits = [];
                                if (this.dungeonMode && this.dungeonEnemies && this.dungeonEnemies.length > 0) {
                                    const targets = [
                                        { key: 'host', obj: this.players.host, isEnemy: false, getHp: () => hps.host, setHp: (v) => { hps.host = v; }, pos: positions.host }
                                    ];
                                    this.dungeonEnemies.forEach((en, idx) => {
                                        if (en && en.hp > 0) {
                                            targets.push({
                                                key: 'enemy_' + idx,
                                                obj: en,
                                                isEnemy: true,
                                                getHp: () => en.hp,
                                                setHp: (v) => { en.hp = v; },
                                                pos: { x: en.x, y: en.y }
                                            });
                                        }
                                    });

                                    for (const tInfo of targets) {
                                        if (tInfo.getHp() <= 0) continue;
                                        const rObj = tInfo.obj;
                                        const cx = tInfo.pos.x;
                                        const cy = tInfo.pos.y + (rObj.isBoss ? -34 : CHAR_HITBOX_OFFSET_Y);
                                        const dist = Math.hypot(px - cx, py - cy);
                                        const effDist = Math.max(0, dist - (rObj.isBoss ? 26 : 12));
                                        const maxR = rObj.isBoss ? splashR + 22 : splashR;
                                        const isDirect = (!tInfo.isEnemy && directTargetRole === 'host') || (tInfo.isEnemy && directTargetRole === 'guest' && dist <= (rObj.isBoss ? 48 : 30));
                                        if (isDirect || effDist <= maxR) {
                                            const falloff = isDirect ? 1.0 : Math.max(0.35, 1.0 - (effDist / maxR) * 0.65);
                                            const res = this._simulateLocalHitDamage(shooter.stats, rObj.stats, dmgMult, falloff, Boolean(mods.forceCrit), Boolean(mods.ignoreDef));

                                            const targetFrozen = rObj.skillRuntime && rObj.skillRuntime.frozenTurns > 0;
                                            if (targetFrozen && !res.is_dodge && res.damage > 0) {
                                                res.damage = Math.max(1, Math.round(res.damage * 0.5));
                                            }

                                            if (!res.is_dodge && res.damage > 0) {
                                                const newHp = Math.max(0, tInfo.getHp() - res.damage);
                                                tInfo.setHp(newHp);
                                                if (shooterRole === 'host' && tInfo.isEnemy) {
                                                    this.sandboxStats.damageDealt += res.damage;
                                                }
                                                if (tInfo.isEnemy && shooterRole === 'host') {
                                                    rageUpdates[shooterRole] = Math.min(100, (rageUpdates[shooterRole] || 0) + 20);
                                                    if (res.lifesteal_heal > 0 && hps[shooterRole] > 0) {
                                                        const prev = hps[shooterRole];
                                                        hps[shooterRole] = Math.min(shooter.max_hp, prev + res.lifesteal_heal);
                                                        if (hps[shooterRole] > prev) {
                                                            healsOut.push({
                                                                user_id: shooter.user_id,
                                                                amount: hps[shooterRole] - prev,
                                                                new_hp: hps[shooterRole],
                                                                x: positions[shooterRole].x,
                                                                y: positions[shooterRole].y,
                                                                source: 'lifesteal',
                                                            });
                                                        }
                                                    }
                                                }
                                            }

                                            if (effectType === 'FREEZE' && tInfo.isEnemy) {
                                                if (!rObj.skillRuntime) rObj.skillRuntime = {};
                                                rObj.skillRuntime.frozenTurns = 2;
                                                freezesOut.push({
                                                    user_id: rObj.user_id,
                                                    turns: 2,
                                                    x: tInfo.pos.x,
                                                    y: tInfo.pos.y,
                                                });
                                            }

                                            hits.push({
                                                user_id: rObj.user_id,
                                                damage: res.damage,
                                                is_crit: res.is_crit,
                                                is_dodge: res.is_dodge,
                                                new_hp: tInfo.getHp(),
                                                x: tInfo.pos.x,
                                                y: tInfo.pos.y,
                                            });
                                        }
                                    }
                                    // Keep guest HP synced to first living enemy
                                    const firstAlive = this.dungeonEnemies.find(e => e && e.hp > 0);
                                    hps.guest = firstAlive ? firstAlive.hp : 0;
                                    this._syncDungeonPrimaryGuest();
                                } else {
                                    for (const r of ['host', 'guest']) {
                                        if (hps[r] <= 0) continue;
                                        const cx = positions[r].x;
                                        const cy = positions[r].y + CHAR_HITBOX_OFFSET_Y;
                                        const dist = Math.hypot(px - cx, py - cy);
                                        const effDist = Math.max(0, dist - 12);
                                        const isDirect = directTargetRole === r;
                                        if (isDirect || effDist <= splashR) {
                                            const falloff = isDirect ? 1.0 : Math.max(0.35, 1.0 - (effDist / splashR) * 0.65);
                                            const res = this._simulateLocalHitDamage(shooter.stats, this.players[r].stats, dmgMult, falloff, Boolean(mods.forceCrit), Boolean(mods.ignoreDef));

                                            // Frozen targets take 50% reduced damage while frozen
                                            const targetFrozen = this.players[r].skillRuntime && this.players[r].skillRuntime.frozenTurns > 0;
                                            if (targetFrozen && !res.is_dodge && res.damage > 0) {
                                                res.damage = Math.max(1, Math.round(res.damage * 0.5));
                                            }

                                            if (!res.is_dodge && res.damage > 0) {
                                                hps[r] = Math.max(0, hps[r] - res.damage);
                                                if (shooterRole === 'host' && r === 'guest') {
                                                    this.sandboxStats.damageDealt += res.damage;
                                                }
                                                if (r !== shooterRole) {
                                                    rageUpdates[shooterRole] = Math.min(100, (rageUpdates[shooterRole] || 0) + 20);
                                                    rageUpdates[r] = Math.min(100, (rageUpdates[r] || 0) + 25);
                                                    if (res.lifesteal_heal > 0 && hps[shooterRole] > 0) {
                                                        const prev = hps[shooterRole];
                                                        hps[shooterRole] = Math.min(shooter.max_hp, prev + res.lifesteal_heal);
                                                        if (hps[shooterRole] > prev) {
                                                            healsOut.push({
                                                                user_id: shooter.user_id,
                                                                amount: hps[shooterRole] - prev,
                                                                new_hp: hps[shooterRole],
                                                                x: positions[shooterRole].x,
                                                                y: positions[shooterRole].y,
                                                                source: 'lifesteal',
                                                            });
                                                        }
                                                    }
                                                }
                                            }

                                            if (effectType === 'FREEZE' && r !== shooterRole) {
                                                if (!this.players[r].skillRuntime) this.players[r].skillRuntime = {};
                                                this.players[r].skillRuntime.frozenTurns = 2;
                                                freezesOut.push({
                                                    user_id: this.players[r].user_id,
                                                    turns: 2,
                                                    x: positions[r].x,
                                                    y: positions[r].y,
                                                });
                                            }

                                            if (Number(mods.burnTurns || 0) > 0 && r !== shooterRole && !res.is_dodge && res.damage > 0) {
                                                if (!this.players[r].skillRuntime) this.players[r].skillRuntime = {};
                                                this.players[r].skillRuntime.burnTurns = Math.max(Number(this.players[r].skillRuntime.burnTurns || 0), Number(mods.burnTurns || 0));
                                            }

                                            hits.push({
                                                user_id: this.players[r].user_id,
                                                damage: res.damage,
                                                is_crit: res.is_crit,
                                                is_dodge: res.is_dodge,
                                                new_hp: hps[r],
                                                x: positions[r].x,
                                                y: positions[r].y,
                                            });
                                        }
                                    }
                                }
                                explosionsOut.push({
                                    index: shotSeq,
                                    trigger_t: delayStart + t,
                                    x: px,
                                    y: py,
                                    carve_radius: carveR,
                                    splash_radius: splashR,
                                    effect_type: effectType,
                                    weapon_id: weaponId,
                                    hits,
                                });
                            }
                        }
                        shotSeq++;
                    });
                }

                for (const r of ['host', 'guest']) {
                    const oldY = positions[r].y;
                    const newY = findGroundY(this.mapId, positions[r].x, oldY, simCarves);
                    if (newY > oldY + 0.5) {
                        const died = newY >= PITFALL_Y;
                        if (died) hps[r] = 0;
                        fallsOut.push({
                            user_id: this.players[r].user_id,
                            from_x: positions[r].x,
                            from_y: oldY,
                            to_x: positions[r].x,
                            to_y: newY,
                            died,
                        });
                    }
                }
            }

            if (global.SkillConfig && shooter.skillRuntime) {
                global.SkillConfig.onTurnEnd(shooter.skillRuntime);
            }

            const baseDelay = Math.max(100, 300 - Math.floor(shooter.stats.agi * 2));
            const moveDelay = Math.round(shooter.move_used * 0.5);
            const addedDelay = baseDelay + moveDelay + addedSkillDelay;

            let hostDelay = this.players.host.delay;
            let guestDelay = this.players.guest.delay;
            if (shooterRole === 'host') hostDelay += addedDelay;
            else guestDelay += addedDelay;

            let nextTurnUserId = hostDelay <= guestDelay ? this.players.host.user_id : this.players.guest.user_id;
            if (this.dungeonMode) {
                this._ensureDungeonAllies();
                if (Array.isArray(this.dungeonAllies) && this.dungeonAllies.length) nextTurnUserId = this._nextTeamTurnUserId(shooter);
            }

            const tenths = Math.floor(Math.random() * 81) - 40;
            const newWindDir = tenths < 0 ? -1 : 1;
            const newWindSpeed = Math.round(Math.abs(tenths)) / 10;

            let winnerId = null;
            let advanceWave = false;
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0) {
                this._syncDungeonPrimaryGuest();
                const anyAlive = this.dungeonEnemies.some((e) => e.hp > 0);
                const teamAlive = (hps.host > 0) || (this.dungeonAllies || []).some((a) => Number(a.hp || 0) > 0);
                if (!teamAlive) {
                    winnerId = this.players.guest.user_id;
                } else if (!anyAlive) {
                    if (this.dungeonMode.waveIndex + 1 < this.dungeonMode.totalWaves) {
                        advanceWave = true;
                    } else {
                        winnerId = this.players.host.user_id;
                    }
                }
            } else {
                if (hps.host <= 0 && hps.guest <= 0) winnerId = opponent.user_id;
                else if (hps.host <= 0) winnerId = this.players.guest.user_id;
                else if (hps.guest <= 0) winnerId = this.players.host.user_id;
            }

            this.sandboxStats.turns += 1;

            const simulation = {
                turn_number: this.turnNumber,
                shooter_id: shooter.user_id,
                skill: (mods.skillsUsed && mods.skillsUsed[0]) || 'normal',
                weapon_id: (global.WeaponConfig ? global.WeaponConfig.resolveWeaponId(shooter.fashion_weapon || (shooter.equipped && shooter.equipped.weapon), shooter.class_type) : 'cannon'),
                facing: facingDir,
                angle: angleDeg,
                power: powerVal,
                projectiles: projectilesOut,
                explosions: explosionsOut,
                heals: healsOut,
                falls: fallsOut,
                teleports: teleportsOut,
                freezes: freezesOut,
                rage_updates: rageUpdates,
                hp_updates: { host: hps.host, guest: hps.guest },
                delays: { host: hostDelay, guest: guestDelay, added: addedDelay },
                next_turn: advanceWave ? this.players.host.user_id : nextTurnUserId,
                advance_wave: advanceWave,
                new_wind: { speed: newWindSpeed, direction: newWindDir, value: newWindSpeed * newWindDir },
                winner_id: winnerId,
            };

            this._startSimulationAnimation(simulation, null);
        }

        _runSandboxSkip(shooterRole, fromFreeze = false) {
            const shooter = this.players[shooterRole];
            const opponentRole = shooterRole === 'host' ? 'guest' : 'host';
            const opponent = this.players[opponentRole];
            const burnsOut = [];
            let burnWinnerId = null;
            if (opponent && opponent.skillRuntime && Number(opponent.skillRuntime.burnTurns || 0) > 0 && opponent.hp > 0) {
                const burnDmg = Math.max(1, Math.round((opponent.max_hp || 1000) * 0.05));
                opponent.hp = Math.max(0, opponent.hp - burnDmg);
                opponent.skillRuntime.burnTurns = Math.max(0, Number(opponent.skillRuntime.burnTurns || 0) - 1);
                burnsOut.push({
                    user_id: opponent.user_id,
                    damage: burnDmg,
                    new_hp: opponent.hp,
                    x: opponent.x,
                    y: opponent.y,
                });
                this.floatingTexts.push({
                    x: opponent.x,
                    y: opponent.y - 56,
                    text: '-' + burnDmg + ' BURN',
                    color: '#fb923c',
                    size: 18,
                    life: 1.2,
                    maxLife: 1.2,
                });
                if (opponent.hp <= 0 && shooter.hp > 0) burnWinnerId = shooter.user_id;
            }
            if (global.SkillConfig && shooter.skillRuntime) {
                global.SkillConfig.onTurnEnd(shooter.skillRuntime);
            }
            const baseDelay = Math.max(80, 150 - Math.floor(shooter.stats.agi));
            const moveDelay = Math.round(shooter.move_used * 0.5);
            const addedDelay = baseDelay + moveDelay;

            let hostDelay = this.players.host.delay;
            let guestDelay = this.players.guest.delay;
            if (shooterRole === 'host') hostDelay += addedDelay;
            else guestDelay += addedDelay;

            let nextTurnUserId = hostDelay <= guestDelay ? this.players.host.user_id : this.players.guest.user_id;
            if (this.dungeonMode) {
                this._ensureDungeonAllies();
                if (Array.isArray(this.dungeonAllies) && this.dungeonAllies.length) nextTurnUserId = this._nextTeamTurnUserId(shooter);
            }
            const tenths = Math.floor(Math.random() * 81) - 40;
            const newWindDir = tenths < 0 ? -1 : 1;
            const newWindSpeed = Math.round(Math.abs(tenths)) / 10;

            this.sandboxStats.turns += 1;
            const simulation = {
                turn_number: this.turnNumber,
                shooter_id: shooter.user_id,
                skill: fromFreeze ? 'frozen_skip' : 'skip',
                projectiles: [],
                explosions: [],
                heals: [],
                falls: [],
                teleports: [],
                freezes: [],
                burns: burnsOut,
                hp_updates: { host: this.players.host.hp, guest: this.players.guest.hp },
                delays: { host: hostDelay, guest: guestDelay, added: addedDelay },
                next_turn: nextTurnUserId,
                new_wind: { speed: newWindSpeed, direction: newWindDir, value: newWindSpeed * newWindDir },
                winner_id: burnWinnerId,
            };
            this._startSimulationAnimation(simulation, null);
        }

                _ensureDungeonAllies() {
            if (!this.dungeonMode || !Array.isArray(this.dungeonMode.allies) || !this.dungeonMode.allies.length) {
                this.dungeonAllies = [];
                return this.dungeonAllies;
            }
            if (Array.isArray(this.dungeonAllies) && this.dungeonAllies.length) return this.dungeonAllies;
            const hostStats = (this.players.host && this.players.host.stats) || {};
            const xs = [300, 400, 500];
            this.dungeonAllies = this.dungeonMode.allies.slice(0, 3).map((a, i) => {
                const x = xs[i] || 320;
                const y = getTerrainHeight(this.mapId, x);
                const agi = Math.max(15, Math.round(Number(hostStats.agi || 35) * (0.85 + Math.random() * 0.3)));
                return {
                    user_id: -7000 - i,
                    role: 'host',
                    username: 'bot_' + i,
                    display_name: a.name,
                    isAllyBot: true,
                    isBot: Boolean(a.isBot),
                    kind: a.kind || 'bot',
                    skin_color: a.skin_color || '#f1c27d',
                    hair_color: a.hair_color || '#8a5a2b',
                    hair_style: Number(a.hair_style || 1),
                    gender: a.gender || 'male',
                    class_type: a.class_type || 'gunner',
                    fashion_body: a.fashion_body || null,
                    fashion_head: a.fashion_head || null,
                    fashion_weapon: a.fashion_weapon || 'cannon',
                    equipped: a.equipped || {},
                    level: Number(a.level || 1),
                    hp: Number(this.players.host.max_hp || 1200),
                    max_hp: Number(this.players.host.max_hp || 1200),
                    x, y, renderY: y, facing: 1,
                    delay: Math.max(100, 1000 - agi * 5),
                    move_used: 0,
                    maxMove: MAX_MOVE_PER_TURN,
                    skillRuntime: this._createSkillRuntime(),
                    stats: {
                        atk: Math.round(Number(hostStats.atk || 95) * 0.9),
                        def: Math.round(Number(hostStats.def || 40) * 0.9),
                        agi,
                        luck: Number(hostStats.luck || 15),
                        crit_rate: Number(hostStats.crit_rate || 10),
                        dodge_rate: Number(hostStats.dodge_rate || 5),
                        penetration: Number(hostStats.penetration || 5),
                        lifesteal: 0,
                    },
                };
            });
            return this.dungeonAllies;
        }

        _allAllies() {
            const list = [];
            if (this.players.host) list.push(this.players.host);
            if (Array.isArray(this.dungeonAllies)) list.push(...this.dungeonAllies);
            return list;
        }

        _teamTurnCandidates() {
            const list = this._allAllies().filter((p) => p.hp > 0);
            const guest = this.dungeonMode ? (this._primaryAliveEnemy()) : this.players.guest;
            if (guest && guest.hp > 0) list.push(guest);
            return list;
        }

        _primaryAliveEnemy() {
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies)) {
                return this.dungeonEnemies.find((e) => e.hp > 0) || null;
            }
            return this.players.guest || null;
        }

        _nextTeamTurnUserId(shooter) {
            const cands = this._teamTurnCandidates();
            if (!cands.length) return this.currentTurnUserId;
            let best = null;
            let bestDelay = Infinity;
            for (const c of cands) {
                const d = Number(c.delay || 0);
                if (c === shooter) continue;
                if (d < bestDelay) { bestDelay = d; best = c; }
            }
            if (!best) best = cands[0];
            return best.user_id;
        }

        _scheduleBotTurn() {
            if (this.mode !== 'sandbox' || this.status !== 'active') return;
            if (this.botTurnTimeout) clearTimeout(this.botTurnTimeout);
            this.botTurnTimeout = setTimeout(() => {
                this.botTurnTimeout = null;
                if (this.status !== 'active' || this.isAnimating) { this._scheduleBotTurn(); return; }
                this._runBotAI();
                // Safety net: if _runBotAI bailed (e.g. no alive enemy yet) while it is still
                // a bot/ally turn and nothing is animating, retry shortly so the turn never stalls.
                setTimeout(() => {
                    if (this.status === 'active' && !this.isAnimating && !this._isMyTurn() && !this.botTurnTimeout) this._scheduleBotTurn();
                }, 1200);
            }, 900);
        }

        _spawnDungeonWave(waveIdx) {
            if (!this.dungeonMode || !global.DungeonDataStore) return;
            const ds = global.DungeonDataStore;
            const d = this.dungeonMode.dungeon;
            const diff = this.dungeonMode.difficulty;
            const diffMeta = ds.DIFFICULTY_META[diff] || ds.DIFFICULTY_META.normal;
            const waveDef = d.waves[waveIdx];
            if (!waveDef) return;

            this.dungeonMode.waveIndex = waveIdx;
            this.dungeonEnemies = [];
            let seq = 0;

            (waveDef.enemies || []).forEach((entry) => {
                const cnt = Math.max(1, Number(entry.count || 1));
                for (let i = 0; i < cnt; i++) {
                    const isBoss = entry.kind === 'boss';
                    const tpl = isBoss ? (ds.getBoss(entry.id) || ds.getBosses()[0]) : (ds.MONSTER_TEMPLATES[entry.id] || ds.MONSTER_TEMPLATES.slime_green);
                    const bSt = isBoss && tpl.stats ? (tpl.stats[diff] || tpl.stats.normal) : null;
                    const maxHp = bSt ? bSt.maxHP : Math.round((tpl.baseHP || 450) * diffMeta.hpMult);
                    const atk = bSt ? bSt.baseATK : Math.round((tpl.baseATK || 80) * diffMeta.atkMult);
                    const def = bSt ? bSt.DEF : Math.round((tpl.DEF || 20) * diffMeta.defMult);
                    const acc = bSt ? bSt.accuracy : Math.min(96, Math.round((tpl.accuracy || 65) + diffMeta.accDefault * 0.25));

                    const spawnX = clamp(820 + seq * 130 + (isBoss ? 140 : 0), 740, 1180);
                    const groundY = getTerrainHeight(this.mapId, spawnX);
                    const spawnY = tpl.flying ? Math.max(160, groundY - 95) : groundY;

                    this.dungeonEnemies.push({
                        user_id: -1000 - seq - (waveIdx * 20),
                        role: 'guest',
                        username: tpl.id,
                        display_name: tpl.name + (cnt > 1 ? ` #${i + 1}` : ''),
                        dungeonSprite: tpl.sprite,
                        dungeonSize: isBoss ? (tpl.size || 96) : (tpl.size || 48),
                        flying: Boolean(tpl.flying),
                        isBoss,
                        bossData: isBoss ? tpl : null,
                        minionSkill: tpl.skill || null,
                        accuracy: acc,
                        level: isBoss ? 25 : 10,
                        hp: maxHp,
                        max_hp: maxHp,
                        x: spawnX,
                        y: spawnY,
                        renderY: spawnY,
                        facing: -1,
                        delay: 750 + seq * 90,
                        move_used: 0,
                        maxMove: MAX_MOVE_PER_TURN,
                        skillRuntime: this._createSkillRuntime(),
                        stats: { atk, def, agi: isBoss ? 32 : 24, luck: 15, crit_rate: 8, dodge_rate: 3, penetration: 5, lifesteal: 0 },
                    });
                    seq++;
                }
            });

            if (this.dungeonEnemies.length > 0) {
                this.players.guest = this.dungeonEnemies[0];
            }
            const isBossWave = this.dungeonEnemies.some((e) => e.isBoss);
            this._showTurnBanner(isBossWave ? `WAVE ${waveIdx + 1}/${d.waves.length}: BOSS!` : `WAVE ${waveIdx + 1}/${d.waves.length}`);
        }

        _syncDungeonPrimaryGuest() {
            if (!this.dungeonMode || !Array.isArray(this.dungeonEnemies)) return;
            const alive = this.dungeonEnemies.find((e) => e.hp > 0);
            if (alive) this.players.guest = alive;
        }

        _runAllyBotAI(ally) {
            if (!ally || ally.hp <= 0 || this.isAnimating || this.status !== 'active') return;
            const enemy = this._primaryAliveEnemy();
            if (!this.players.host || !enemy) return;
            ally.facing = enemy.x >= ally.x ? 1 : -1;
            const team = this._allAllies().filter((p) => p.hp > 0);
            const hurt = team.find((p) => p.hp < p.max_hp * 0.5);
            if (hurt && Math.random() < 0.8) {
                const before = hurt.hp;
                hurt.hp = Math.min(hurt.max_hp, before + 250);
                this.floatingTexts.push({ x: hurt.x, y: hurt.y - 56, text: '+250 HEAL', color: '#4ade80', size: 18, life: 1.4, maxLife: 1.4 });
                this._showTurnBanner('AI BOT: ' + ally.display_name);
                const key = 'ally_' + ally.user_id;
                const sim = {
                    turn_number: this.turnNumber, shooter_id: ally.user_id, skill: 'heal',
                    projectiles: [], explosions: [],
                    heals: [{ user_id: hurt.user_id, amount: hurt.hp - before, new_hp: hurt.hp, x: hurt.x, y: hurt.y }],
                    falls: [], teleports: [], freezes: [], burns: [],
                    hp_updates: { host: this.players.host.hp, guest: this.players.guest.hp, [key]: ally.hp, ['ally_' + hurt.user_id]: hurt.hp },
                    delays: this._teamDelaysAfter(ally, this._allyAddedDelay(ally, 'heal')),
                    rage_updates: { host: this.players.host.skillRuntime.currentRage, guest: this.players.guest.skillRuntime ? this.players.guest.skillRuntime.currentRage : 0 },
                    next_turn: this._nextTeamTurnUserId(ally),
                    new_wind: { speed: this.windSpeed, direction: this.windDirection, value: this.windSpeed * this.windDirection },
                    winner_id: null,
                };
                this._startSimulationAnimation(sim, null);
                return;
            }
            const best = this._solveBotBallistics(ally, enemy);
            const err = { angle: 2.2, power: 3.8 };
            if (this.sandboxDifficulty === 'easy') { err.angle = 4.5; err.power = 7.5; }
            if (this.sandboxDifficulty === 'hard') { err.angle = 0.9; err.power = 1.5; }
            const noisyAngle = clamp(best.angle + (Math.random() * 2 - 1) * err.angle, 10, 82);
            const noisyPower = clamp(best.power + (Math.random() * 2 - 1) * err.power, 12, 98);
            const roll = Math.random();
            let skill = 'normal';
            if (roll < 0.3) skill = 'power';
            else if (roll < 0.45) skill = 'double';
            else if (roll < 0.58) skill = 'triple';
            this._showTurnBanner('AI BOT: ' + ally.display_name);
            this._runSandboxShotAlly(ally, noisyAngle, noisyPower, skill, ally.facing);
        }

        _allyAddedDelay(ally, skillId) {
            const legacy = SKILLS.find((s) => s.id === skillId) || SKILLS[0];
            const baseDelay = Math.max(100, 300 - Math.floor(ally.stats.agi * 2));
            return baseDelay + Math.round((ally.move_used || 0) * 0.5) + (legacy.delay || 0);
        }

        _teamDelaysAfter(shooter, addedDelay) {
            const out = {};
            const bump = (p, key) => { if (!p) return; if (p === shooter) p.delay = Number(p.delay || 0) + addedDelay; out[key] = Number(p.delay || 0); };
            if (this.players.host) bump(this.players.host, 'host');
            if (this.players.guest) bump(this.players.guest, 'guest');
            (this.dungeonAllies || []).forEach((a) => bump(a, 'ally_' + a.user_id));
            out.added = addedDelay;
            return out;
        }

        _runSandboxShotAlly(ally, angleDeg, powerVal, skillId, facingDir) {
            const shooter = ally;
            const legacy = SKILLS.find((s) => s.id === skillId) || SKILLS[0];
            const mods = {
                burstCount: legacy.id === 'double' ? 2 : 1,
                burstDelayMs: 350,
                splitWays: legacy.id === 'triple' ? 3 : 1,
                damageMultiplier: legacy.dmgMult,
                radiusMultiplier: legacy.id === 'power' ? 1.38 : 1.0,
                projectileScale: 1.0,
                effectType: 'NORMAL',
                skillsUsed: [legacy.id],
            };
            const addedSkillDelay = legacy.delay || 0;
            const hps = { host: this.players.host.hp, guest: this.players.guest.hp };
            (this.dungeonAllies || []).forEach((a) => { hps['ally_' + a.user_id] = a.hp; });
            const simCarves = this.carves.map((c) => ({ x: c.x, y: c.y, r: c.r }));
            const windForce = this.windSpeed * this.windDirection * WIND_MULTIPLIER;
            const projectilesOut = []; const explosionsOut = []; const healsOut = [];
            const fallsOut = []; const teleportsOut = []; const freezesOut = [];
            const rageUpdates = { host: this.players.host.skillRuntime ? this.players.host.skillRuntime.currentRage : 0, guest: this.players.guest.skillRuntime ? this.players.guest.skillRuntime.currentRage : 0 };
            (this.dungeonAllies || []).forEach((a) => { rageUpdates['ally_' + a.user_id] = a.skillRuntime ? a.skillRuntime.currentRage : 0; });
            const launchX = shooter.x + facingDir * MUZZLE_OFFSET_X;
            const launchY = shooter.y + MUZZLE_OFFSET_Y;
            const burstCount = Math.max(1, Number(mods.burstCount || 1));
            const burstGapSec = Number(mods.burstDelayMs || 350) / 1000;
            const splitOffsets = Number(mods.splitWays || 1) >= 3 ? [0, 5, -5] : [0];
            const wId = global.WeaponConfig ? global.WeaponConfig.resolveWeaponId(shooter.fashion_weapon || (shooter.equipped && shooter.equipped.weapon), shooter.class_type) : 'cannon';
            const effectType = String(mods.effectType || 'NORMAL').toUpperCase();
            const dmgMult = Number(mods.damageMultiplier ?? 1.0);
            const radiusMult = Number(mods.radiusMultiplier ?? 1.0);
            const carveR = Math.round(42 * radiusMult);
            const splashR = Math.round(56 * radiusMult);
            let shotSeq = 0;
            const allUnits = [
                { key: 'host', obj: this.players.host, isAlly: true },
                ...(this.dungeonAllies || []).filter((a) => a !== shooter).map((a) => ({ key: 'ally_' + a.user_id, obj: a, isAlly: true })),
                ...(this.dungeonEnemies || []).filter((e) => e.hp > 0).map((e, idx) => ({ key: 'enemy_' + idx, obj: e, isEnemy: true })),
            ];
            for (let b = 0; b < burstCount; b++) {
                const burstBaseDelay = b * burstGapSec;
                splitOffsets.forEach((offset, sIdx) => {
                    const shotAngle = clamp(angleDeg + offset, 0, 90);
                    const angleRad = degToRad(shotAngle);
                    const speed = powerVal * POWER_MULTIPLIER;
                    let vx = Math.cos(angleRad) * speed * facingDir;
                    let vy = -Math.sin(angleRad) * speed;
                    let px = launchX; let py = launchY; let t = 0; let step = 0; let hitType = 'oob'; let directTarget = null;
                    const gravMult = this.mapId === 'astral_cosmos' ? 0.72 : 1.0;
                    const path = [{ t: 0, x: px, y: py }];
                    while (t < MAX_SIM_TIME) {
                        vx += windForce * SIM_DT; vy += GRAVITY * gravMult * SIM_DT;
                        px += vx * SIM_DT; py += vy * SIM_DT; t += SIM_DT; step++;
                        if (step % 6 === 0) path.push({ t, x: px, y: py });
                        if (px < -120 || px > CANVAS_WIDTH + 120 || py > CANVAS_HEIGHT + 40) { hitType = 'oob'; break; }
                        let hitPlayer = false;
                        for (const u of allUnits) {
                            const hpNow = u.isEnemy ? u.obj.hp : hps[u.key];
                            if (hpNow <= 0) continue;
                            if (u.obj === shooter && t < 0.1) continue;
                            const cx = u.obj.x; const cy = u.obj.y + CHAR_HITBOX_OFFSET_Y;
                            const hitRad = CHAR_HITBOX_RADIUS;
                            if ((px - cx) * (px - cx) + (py - cy) * (py - cy) <= hitRad * hitRad) { hitPlayer = true; directTarget = u; break; }
                        }
                        if (hitPlayer) { hitType = 'player'; break; }
                        if (py >= 0 && px >= 0 && px < CANVAS_WIDTH && isSolid(this.mapId, px, py, simCarves)) { hitType = 'terrain'; break; }
                    }
                    path.push({ t, x: px, y: py });
                    const delayStart = burstBaseDelay + (sIdx > 0 ? sIdx * 0.025 : 0);
                    projectilesOut.push({ index: shotSeq, delay_start: delayStart, angle: shotAngle, power: powerVal, launch_x: launchX, launch_y: launchY, scale: 1, effect_type: effectType, weapon_id: wId, facing: facingDir, impact_type: hitType, impact_x: px, impact_y: py, impact_t: t, path });
                    if (hitType === 'terrain' || hitType === 'player') {
                        simCarves.push({ x: px, y: py, r: carveR });
                        const hits = [];
                        for (const u of allUnits) {
                            const hpNow = u.isEnemy ? u.obj.hp : hps[u.key];
                            if (hpNow <= 0) continue;
                            const cx = u.obj.x;
                            const cy = u.obj.y + (u.obj.isBoss ? -34 : CHAR_HITBOX_OFFSET_Y);
                            const dist = Math.hypot(px - cx, py - cy);
                            const effDist = Math.max(0, dist - (u.obj.isBoss ? 26 : 12));
                            const maxR = u.obj.isBoss ? splashR + 22 : splashR;
                            const isDirect = directTarget === u && dist <= (u.obj.isBoss ? 48 : 30);
                            if (isDirect || effDist <= maxR) {
                                const falloff = isDirect ? 1.0 : Math.max(0.35, 1.0 - (effDist / maxR) * 0.65);
                                const res = this._simulateLocalHitDamage(shooter.stats, u.obj.stats, dmgMult, falloff, false, false);
                                if (u.isEnemy) {
                                    if (!res.is_dodge && res.damage > 0) u.obj.hp = Math.max(0, u.obj.hp - res.damage);
                                    hits.push({ user_id: u.obj.user_id, damage: res.damage, is_crit: res.is_crit, is_dodge: res.is_dodge, new_hp: u.obj.hp, x: u.obj.x, y: u.obj.y });
                                    if (!res.is_dodge && res.damage > 0) rageUpdates['ally_' + shooter.user_id] = Math.min(100, (rageUpdates['ally_' + shooter.user_id] || 0) + 20);
                                } else {
                                    if (!res.is_dodge && res.damage > 0) {
                                        const dmg = Math.max(1, Math.round(res.damage * 0.35));
                                        hps[u.key] = Math.max(0, hps[u.key] - dmg);
                                    }
                                    hits.push({ user_id: u.obj.user_id, damage: Math.round(res.damage * 0.35), is_crit: false, is_dodge: res.is_dodge, new_hp: hps[u.key], x: u.obj.x, y: u.obj.y });
                                }
                            }
                        }
                        explosionsOut.push({ index: shotSeq, trigger_t: delayStart + t, x: px, y: py, carve_radius: carveR, splash_radius: splashR, effect_type: effectType, weapon_id: wId, hits });
                    }
                    shotSeq++;
                });
            }
            if (global.SkillConfig && shooter.skillRuntime) global.SkillConfig.onTurnEnd(shooter.skillRuntime);
            const addedDelay = this._allyAddedDelay(shooter, skillId) + addedSkillDelay;
            this._syncDungeonPrimaryGuest();
            const anyAlive = (this.dungeonEnemies || []).some((e) => e.hp > 0);
            const teamAlive = this._allAllies().some((p) => p.hp > 0);
            let winnerId = null; let advanceWave = false;
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length) {
                if (!teamAlive) winnerId = (this.dungeonEnemies.find((e) => e.hp > 0) || {}).user_id;
                else if (!anyAlive) {
                    if (this.dungeonMode.waveIndex + 1 < this.dungeonMode.totalWaves) advanceWave = true;
                    else winnerId = this.players.host.user_id;
                }
            }
            const tenths = Math.floor(Math.random() * 81) - 40;
            const newWindDir = tenths < 0 ? -1 : 1;
            const newWindSpeed = Math.round(Math.abs(tenths)) / 10;
            const simulation = {
                turn_number: this.turnNumber, shooter_id: shooter.user_id, skill: legacy.id,
                weapon_id: wId, facing: facingDir, angle: angleDeg, power: powerVal,
                projectiles: projectilesOut, explosions: explosionsOut, heals: healsOut,
                falls: fallsOut, teleports: teleportsOut, freezes: freezesOut,
                rage_updates: rageUpdates,
                hp_updates: Object.assign({}, hps, { guest: this.players.guest.hp }),
                delays: this._teamDelaysAfter(shooter, addedDelay),
                next_turn: advanceWave ? this.players.host.user_id : this._nextTeamTurnUserId(shooter),
                advance_wave: advanceWave,
                new_wind: { speed: newWindSpeed, direction: newWindDir, value: newWindSpeed * newWindDir },
                winner_id: winnerId,
            };
            this._startSimulationAnimation(simulation, null);
        }

        _runBotAI() {
            if (this.mode !== 'sandbox' || this.status !== 'active' || this.isAnimating) return;
            // Allied AI bots take their turn by Delay order.
            if (this.dungeonMode) {
                this._ensureDungeonAllies();
                const turnAlly = (this.dungeonAllies || []).find((a) => Number(this.currentTurnUserId) === Number(a.user_id));
                if (turnAlly && turnAlly.hp > 0) { this._runAllyBotAI(turnAlly); return; }
            }
            if (this.dungeonMode) this._syncDungeonPrimaryGuest();
            const bot = this.players.guest;
            const player = this.players.host;
            if (!bot || !player) return;
            if (!this.dungeonMode && Number(this.currentTurnUserId) !== Number(bot.user_id)) return;

            // Face player
            bot.facing = player.x >= bot.x ? 1 : -1;

            // Minions close in on foot. Only bosses keep shooting, so every
            // non-boss dungeon enemy walks to melee range before it strikes.
            if (this.dungeonMode && !bot.isBoss) {
                this._advanceMinionTowardPlayer(bot, player);
            } else if (!bot.flying) {
                const moveStep = (Math.random() * 60 - 30);
                if (Math.abs(moveStep) > 10) {
                    const targetX = clamp(bot.x + moveStep, 520, CANVAS_WIDTH - 60);
                    const dir = targetX >= bot.x ? 1 : -1;
                    const steps = Math.floor(Math.abs(targetX - bot.x));
                    for (let i = 0; i < steps; i++) {
                        const nx = bot.x + dir;
                        const ny = this._tryStepOnTerrain(bot.x, bot.y, nx);
                        if (ny === null || ny >= PITFALL_Y - 10) break;
                        bot.x = nx;
                        bot.y = ny;
                        bot.renderY = ny;
                        bot.move_used = Math.min(MAX_MOVE_PER_TURN, bot.move_used + 1);
                    }
                }
            }

            bot.facing = player.x >= bot.x ? 1 : -1;

            // Dungeon Boss & Minion Special AI Skills
            if (this.dungeonMode) {
                const best = this._solveBotBallistics(bot, player);
                const acc = Math.max(0, Math.min(100, Number(bot.accuracy || 70)));
                const errScale = (100 - acc) * 0.11;
                const noisyAngle = clamp(best.angle + (Math.random() * 2 - 1) * errScale, 10, 82);
                const noisyPower = clamp(best.power + (Math.random() * 2 - 1) * errScale * 1.3, 12, 98);

                let mods = { burstCount: 1, burstDelayMs: 320, splitWays: 1, damageMultiplier: 1.0, radiusMultiplier: 1.0, projectileScale: 1.0, effectType: 'NORMAL', skillsUsed: ['bot'] };
                const sk = (bot.bossData && bot.bossData.skills) || {};

                if (bot.isBoss) {
                    const enrageThreshold = Number(sk.enrage_pct || 45) / 100;
                    const isEnraged = (bot.hp / Math.max(1, bot.max_hp)) <= enrageThreshold;

                    // King Slime Summon Minions
                    if (sk.summon_slimes && isEnraged && !this.dungeonMode.bossSummoned && global.DungeonDataStore) {
                        this.dungeonMode.bossSummoned = true;
                        const tpl = global.DungeonDataStore.MONSTER_TEMPLATES.slime_green;
                        for (let s = 0; s < 2; s++) {
                            const sx = clamp(bot.x - 120 - s * 80, 560, 1100);
                            const sy = getTerrainHeight(this.mapId, sx);
                            this.dungeonEnemies.push({
                                user_id: -2000 - s, role: 'guest', username: tpl.id, display_name: tpl.name,
                                dungeonSprite: tpl.sprite, dungeonSize: 48, flying: false, isBoss: false, accuracy: 62,
                                level: 8, hp: 320, max_hp: 320, x: sx, y: sy, renderY: sy, facing: -1, delay: 800, move_used: 0, maxMove: 400,
                                skillRuntime: this._createSkillRuntime(), stats: { atk: 65, def: 15, agi: 20, luck: 10, crit_rate: 5, dodge_rate: 2, penetration: 0, lifesteal: 0 },
                            });
                        }
                        this._showTurnBanner('บอสเรียกลูกสมุนสไลม์!');
                    }

                    // Phoenix Gale Wind
                    if (sk.gale_wind && Math.random() < 0.45) {
                        this.windSpeed = 4.0;
                        this.windDirection = Math.random() < 0.5 ? -1 : 1;
                        this._showTurnBanner('พายุคลั่ง! ลมเปลี่ยนเป็น 4.0');
                    }

                    if (sk.enrage_double && isEnraged) {
                        mods.burstCount = 2;
                        this._showTurnBanner('บอสเข้าสู่โหมดคลั่ง! ยิงเบิ้ล 2 นัด');
                    }

                    const r = Math.random();
                    if ((sk.feather_fan_5 || sk.three_way) && r < 0.42) {
                        mods.splitWays = 3;
                        mods.damageMultiplier = 0.65;
                    } else if ((sk.tsunami || sk.tsunami_wave) && r < 0.65) {
                        mods.radiusMultiplier = 1.9;
                        mods.damageMultiplier = 1.15;
                        this._showTurnBanner('คลื่นสึนามิยักษ์!');
                        player.x = clamp(player.x - 75, 45, CANVAS_WIDTH - 60);
                        player.y = getTerrainHeight(this.mapId, player.x);
                        player.renderY = player.y;
                    } else if (sk.quake_jump) {
                        mods.radiusMultiplier = 1.85;
                    }

                    if (sk.sticky_slime && Math.random() < 0.45) {
                        this.dungeonMode.stickyPlayer = true;
                        this.floatingTexts.push({ x: player.x, y: player.y - 60, text: 'เมือกเหนียว! -50% Mana', color: '#4ade80', size: 18, life: 1.5, maxLife: 1.5 });
                    }
                    if (sk.mana_drain && Math.random() < 0.45) {
                        this.dungeonMode.manaDrainPending = 35;
                        this.floatingTexts.push({ x: player.x, y: player.y - 60, text: 'ดูดกลืน Mana -35!', color: '#38bdf8', size: 18, life: 1.5, maxLife: 1.5 });
                    }
                }

                if (!bot.isBoss) {
                    // Summoned minions have no ranged attack at all.
                    this._runMinionMelee(bot, player);
                    return;
                }

                this._runSandboxShot('guest', noisyAngle, noisyPower, mods, bot.facing);
                return;
            }

            // Heal if low HP in plain Sandbox
            if (bot.hp < bot.max_hp * 0.36 && Math.random() < 0.75) {
                this._runSandboxShot('guest', 45, 50, 'heal', bot.facing);
                return;
            }

            // Pick offensive skill
            const roll = Math.random();
            let chosenSkill = 'normal';
            if (roll < 0.25) chosenSkill = 'power';
            else if (roll < 0.45) chosenSkill = 'double';
            else if (roll < 0.6) chosenSkill = 'triple';

            // Solve exact ballistic trajectory numerically using real physics
            const best = this._solveBotBallistics(bot, player);

            // Apply realistic human-like error based on difficulty
            const errMap = {
                easy: { angle: 4.5, power: 7.5 },
                normal: { angle: 2.2, power: 3.8 },
                hard: { angle: 0.9, power: 1.5 },
            };
            const err = errMap[this.sandboxDifficulty] || errMap.normal;
            const noisyAngle = clamp(best.angle + (Math.random() * 2 - 1) * err.angle, 10, 82);
            const noisyPower = clamp(best.power + (Math.random() * 2 - 1) * err.power, 12, 98);

            this._runSandboxShot('guest', noisyAngle, noisyPower, chosenSkill, bot.facing);
        }

        _advanceMinionTowardPlayer(bot, player) {
            const meleeGap = 64;
            const side = player.x >= bot.x ? -1 : 1;
            const desiredX = clamp(player.x + side * meleeGap, 40, CANVAS_WIDTH - 40);
            const dx = desiredX - bot.x;
            bot.facing = player.x >= bot.x ? 1 : -1;
            if (Math.abs(dx) < 4) return;

            const dir = dx > 0 ? 1 : -1;
            const startX = bot.x;
            const startY = bot.y;
            const total = Math.abs(dx);
            let moved = 0;
            for (let i = 0; i < total; i++) {
                const nx = bot.x + dir;
                if (bot.flying) {
                    bot.x = nx;
                    moved++;
                    continue;
                }
                const ny = this._tryStepOnTerrain(bot.x, bot.y, nx);
                if (ny === null || ny >= PITFALL_Y - 10) break;
                bot.x = nx;
                bot.y = ny;
                bot.renderY = ny;
                moved++;
            }
            bot.move_used = Math.min(MAX_MOVE_PER_TURN, (bot.move_used || 0) + moved);
            bot.facing = player.x >= bot.x ? 1 : -1;
            if (moved > 0) {
                const dist = Math.abs(bot.x - startX);
                bot.walkAnim = {
                    fromX: startX,
                    fromY: startY,
                    toX: bot.x,
                    toY: bot.y,
                    start: performance.now(),
                    dur: Math.min(1500, Math.max(260, Math.round(dist * 3.4))),
                };
            }
        }

        _runMinionMelee(bot, player) {
            const walkLeft = bot.walkAnim
                ? Math.max(0, bot.walkAnim.start + bot.walkAnim.dur - performance.now())
                : 0;
            const triggerT = Math.max(0.12, walkLeft / 1000 + 0.18);
            const mods = {
                melee: true,
                meleeTriggerT: triggerT,
                damageMultiplier: 1.25,
                skillsUsed: ['melee'],
            };
            this._runSandboxShot('guest', 45, 50, mods, bot.facing);
        }

        _solveBotBallistics(bot, target) {
            const windForce = this.windSpeed * this.windDirection * WIND_MULTIPLIER;
            const facing = target.x >= bot.x ? 1 : -1;
            const launchX = bot.x + facing * MUZZLE_OFFSET_X;
            const launchY = bot.y + MUZZLE_OFFSET_Y;
            const tx = target.x;
            const ty = target.y + CHAR_HITBOX_OFFSET_Y;

            let bestDist = Infinity;
            let bestAngle = 45;
            let bestPower = 55;

            // Coarse search with fast 1/60s step, then refine around winner with 1/240s
            for (let ang = 24; ang <= 76; ang += 4) {
                const rad = degToRad(ang);
                const cosA = Math.cos(rad) * facing;
                const sinA = -Math.sin(rad);

                for (let pwr = 18; pwr <= 98; pwr += 4) {
                    const spd = pwr * POWER_MULTIPLIER;
                    let vx = cosA * spd;
                    let vy = sinA * spd;
                    let px = launchX;
                    let py = launchY;
                    let t = 0;
                    const dt = 1 / 80;

                    while (t < 8.5) {
                        vx += windForce * dt;
                        vy += GRAVITY * dt;
                        px += vx * dt;
                        py += vy * dt;
                        t += dt;

                        const d = Math.hypot(px - tx, py - ty);
                        if (d < bestDist) {
                            bestDist = d;
                            bestAngle = ang;
                            bestPower = pwr;
                        }
                        if (d <= CHAR_HITBOX_RADIUS) break;
                        if (px < 0 || px >= CANVAS_WIDTH || py > CANVAS_HEIGHT) break;
                        if (py >= 0 && isSolid(this.mapId, px, py, this.carves)) break;
                    }
                }
            }

            // Local refinement around best candidate
            const centerAng = bestAngle;
            const centerPwr = bestPower;
            for (let ang = centerAng - 3; ang <= centerAng + 3; ang += 1) {
                const rad = degToRad(clamp(ang, 10, 85));
                const cosA = Math.cos(rad) * facing;
                const sinA = -Math.sin(rad);
                for (let pwr = centerPwr - 3; pwr <= centerPwr + 3; pwr += 1) {
                    const spd = clamp(pwr, 10, 100) * POWER_MULTIPLIER;
                    let vx = cosA * spd;
                    let vy = sinA * spd;
                    let px = launchX;
                    let py = launchY;
                    let t = 0;
                    while (t < 8.5) {
                        vx += windForce * SIM_DT;
                        vy += GRAVITY * SIM_DT;
                        px += vx * SIM_DT;
                        py += vy * SIM_DT;
                        t += SIM_DT;

                        const d = Math.hypot(px - tx, py - ty);
                        if (d < bestDist) {
                            bestDist = d;
                            bestAngle = ang;
                            bestPower = pwr;
                        }
                        if (d <= CHAR_HITBOX_RADIUS) break;
                        if (px < 0 || px >= CANVAS_WIDTH || py > CANVAS_HEIGHT) break;
                        if (py >= 0 && isSolid(this.mapId, px, py, this.carves)) break;
                    }
                }
            }

            return { angle: bestAngle, power: bestPower };
        }

        async _reportSandboxComplete(result) {
            if (this.sandboxStats.rewardSent) return;
            this.sandboxStats.rewardSent = true;
            try {
                const data = await this._apiCall('sandbox_complete', {
                    result,
                    turns: this.sandboxStats.turns,
                    damage_dealt: this.sandboxStats.damageDealt,
                    difficulty: this.sandboxDifficulty,
                });
                if (data && data.success) {
                    if (data.rewards) this.sandboxStats.rewardData = data.rewards;
                    if (data.draw_token) this.sandboxDrawToken = data.draw_token;
                    if (typeof global.updateBattleOverRewards === 'function') {
                        global.updateBattleOverRewards({
                            rewards: data.rewards || null,
                            draw_token: data.draw_token || null,
                        });
                    }
                }
            } catch (_) {}
        }

        // ---------------------------------------------------------------------
        // ANIMATION LOCK & SIMULATION PLAYBACK
        // ---------------------------------------------------------------------
        _startSimulationAnimation(sim, serverSessionSnapshot) {
            this.isAnimating = true;
            this.isMoving = false;
            this.isCharging = false;

            const shooterRole = (this.players.host && Number(sim.shooter_id) === Number(this.players.host.user_id)) ? 'host' : 'guest';
            if (this.matchStats && this.matchStats[shooterRole]) {
                const ms = this.matchStats[shooterRole];
                if (sim.skill !== 'heal' && sim.skill !== 'skip') {
                    ms.shots += Math.max(1, (sim.projectiles || []).length);
                    let turnHits = 0;
                    (sim.explosions || []).forEach((ex) => {
                        let projHit = false;
                        (ex.hits || []).forEach((h) => {
                            if (Number(h.user_id) !== Number(sim.shooter_id) && !h.is_dodge && Number(h.damage || 0) > 0) {
                                ms.damage += Number(h.damage || 0);
                                projHit = true;
                            }
                        });
                        if (projHit) turnHits += 1;
                    });
                    ms.hits += turnHits;
                }
                (sim.heals || []).forEach((hl) => {
                    if (Number(hl.user_id) === Number(sim.shooter_id)) {
                        ms.heal += Number(hl.amount || 0);
                    }
                });
            }

            const projectiles = (sim.projectiles || []).map((p) => ({
                data: p,
                triggered: false,
                finished: false,
                trail: [],
                rotationDeg: 0,
                curX: p.launch_x,
                curY: p.launch_y,
            }));

            const explosions = (sim.explosions || []).map((e) => ({
                data: e,
                triggered: false,
            }));

            const heals = (sim.heals || []).slice();
            const teleports = (sim.teleports || []).map((tp) => ({
                data: tp,
                triggered: false,
            }));
            const freezes = (sim.freezes || []).map((fz) => ({
                data: fz,
                triggered: false,
            }));
            const falls = (sim.falls || []).map((f) => ({
                data: f,
                started: false,
                finished: false,
                curY: f.from_y,
                vy: 0,
            }));

            let maxProjEnd = 0;
            projectiles.forEach((p) => {
                const endT = (Number(p.data.delay_start) || 0) + (Number(p.data.impact_t) || 0);
                if (endT > maxProjEnd) maxProjEnd = endT;
            });
            explosions.forEach((e) => {
                const t = Number(e.data.trigger_t) || 0;
                if (t > maxProjEnd) maxProjEnd = t;
            });

            if (sim.skill === 'heal') {
                SoundFX.playHeal();
                heals.forEach((h) => {
                    this.floatingTexts.push({
                        x: Number(h.x),
                        y: Number(h.y) - 48,
                        text: '+' + h.amount + ' HP',
                        color: '#4ade80',
                        size: 24,
                        life: 1.4,
                        maxLife: 1.4,
                    });
                    this._spawnHealParticles(Number(h.x), Number(h.y) - 20);
                });
            }

            if (sim.skill === 'skip') {
                const shooter = Number(sim.shooter_id) === Number(this.players.host.user_id) ? this.players.host : this.players.guest;
                this.floatingTexts.push({
                    x: shooter.x,
                    y: shooter.y - 48,
                    text: 'SKIP TURN',
                    color: '#cbd5e1',
                    size: 18,
                    life: 1.0,
                    maxLife: 1.0,
                });
            }

            this.activeAnimations = {
                sim,
                snapshot: serverSessionSnapshot,
                elapsed: 0,
                maxProjEnd,
                healsApplied: sim.skill === 'heal',
                fallsStarted: false,
                fallsDone: falls.length === 0,
                postWait: 0,
                projectiles,
                explosions,
                heals,
                teleports,
                freezes,
                falls,
            };
        }

        _sampleProjectileAt(projData, localT) {
            const path = projData.path;
            if (!path || path.length === 0) {
                return { x: projData.impact_x, y: projData.impact_y };
            }
            if (localT <= 0) return { x: path[0].x, y: path[0].y };
            if (localT >= projData.impact_t) return { x: projData.impact_x, y: projData.impact_y };

            for (let i = 0; i < path.length - 1; i++) {
                const a = path[i];
                const b = path[i + 1];
                if (localT >= a.t && localT <= b.t) {
                    const span = Math.max(0.0001, b.t - a.t);
                    const frac = (localT - a.t) / span;
                    return {
                        x: a.x + (b.x - a.x) * frac,
                        y: a.y + (b.y - a.y) * frac,
                    };
                }
            }
            return { x: projData.impact_x, y: projData.impact_y };
        }

        _updateSimulationAnimations(dt) {
            const anim = this.activeAnimations;
            if (!anim) return;

            anim.elapsed += dt;

            // 1. Update active projectiles
            let allProjectilesDone = true;
            for (const p of anim.projectiles) {
                const startT = Number(p.data.delay_start) || 0;
                const impactT = Number(p.data.impact_t) || 0;

                if (anim.elapsed < startT) {
                    allProjectilesDone = false;
                    continue;
                }

                if (!p.triggered) {
                    p.triggered = true;
                    SoundFX.playFire();
                    const castShooter = Number(anim.sim.shooter_id) === Number(this.players.host.user_id) ? this.players.host : this.players.guest;
                    if (castShooter && castShooter.isBoss) {
                        this.bossCastAnim = { id: castShooter.user_id, start: performance.now(), dur: 360 };
                        const lx = Number(p.data.launch_x) || castShooter.x;
                        const ly = Number(p.data.launch_y) || castShooter.y - 40;
                        for (let k = 0; k < 10; k++) {
                            this.particles.push({
                                x: lx, y: ly,
                                vx: (Math.random() - 0.5) * 150 - castShooter.facing * 30,
                                vy: (Math.random() - 0.5) * 110,
                                r: 2 + Math.random() * 2.5,
                                color: Math.random() < 0.5 ? '#fde68a' : '#f97316',
                                life: 0.3,
                                maxLife: 0.3,
                            });
                        }
                    }
                }

                if (!p.finished) {
                    const localT = anim.elapsed - startT;
                    const pos = this._sampleProjectileAt(p.data, localT);
                    p.curX = pos.x;
                    p.curY = pos.y;
                    p.trail.push({ x: pos.x, y: pos.y, alpha: 1.0 });
                    if (p.trail.length > 18) p.trail.shift();

                    const shooterObj = Number(anim.sim.shooter_id) === Number(this.players.host.user_id) ? this.players.host : this.players.guest;
                    const wProf = this._getActiveWeaponProfile(shooterObj);
                    if (wProf && wProf.spinDegPerFrame) {
                        const dir = Number(p.data.facing || anim.sim.facing || 1);
                        p.rotationDeg = ((p.rotationDeg || 0) + wProf.spinDegPerFrame * dir) % 360;
                    }
                    const trType = wProf ? wProf.trailType : 'smoke_sparks';
                    if (trType === 'smoke_sparks' && Math.random() < 0.75) {
                        this.particles.push({
                            x: pos.x + (Math.random() - 0.5) * 4,
                            y: pos.y + (Math.random() - 0.5) * 4,
                            vx: (Math.random() - 0.5) * 18,
                            vy: -12 - Math.random() * 16,
                            r: 2.5 + Math.random() * 2,
                            color: Math.random() < 0.35 ? '#fb923c' : 'rgba(148, 163, 184, 0.75)',
                            life: 0.35,
                            maxLife: 0.35,
                        });
                    } else if (trType === 'arcane_sparkles' && Math.random() < 0.85) {
                        this.particles.push({
                            x: pos.x + (Math.random() - 0.5) * 8,
                            y: pos.y + (Math.random() - 0.5) * 8,
                            vx: (Math.random() - 0.5) * 24,
                            vy: (Math.random() - 0.5) * 24,
                            r: 2 + Math.random() * 2,
                            color: Math.random() < 0.5 ? '#ffffff' : '#38bdf8',
                            life: 0.4,
                            maxLife: 0.4,
                        });
                    } else if ((trType === 'flame_trail' || trType === 'slash_sparks') && Math.random() < 0.8) {
                        this.particles.push({
                            x: pos.x + (Math.random() - 0.5) * 6,
                            y: pos.y + (Math.random() - 0.5) * 6,
                            vx: (Math.random() - 0.5) * 22,
                            vy: (Math.random() - 0.5) * 22,
                            r: 2.5 + Math.random() * 2,
                            color: trType === 'flame_trail'
                                ? (Math.random() < 0.5 ? '#f97316' : '#fef08a')
                                : (Math.random() < 0.5 ? '#f8fafc' : '#94a3b8'),
                            life: 0.32,
                            maxLife: 0.32,
                        });
                    }

                    if (localT >= impactT) {
                        p.finished = true;
                    } else {
                        allProjectilesDone = false;
                    }
                }
            }

            // 2. Trigger explosions on exact impact timestamps
            for (const exp of anim.explosions) {
                if (!exp.triggered && anim.elapsed >= Number(exp.data.trigger_t)) {
                    exp.triggered = true;
                    const ex = Number(exp.data.x);
                    const ey = Number(exp.data.y);
                    const cr = Number(exp.data.carve_radius);
                    const et = String(exp.data.effect_type || 'NORMAL').toUpperCase();
                    const expShooter = Number(anim.sim.shooter_id) === Number(this.players.host.user_id) ? this.players.host : this.players.guest;
                    const expProf = this._getActiveWeaponProfile(expShooter);
                    const expTheme = expProf ? expProf.explosionTheme : 'cannon';

                    const isMelee = et === 'MELEE';
                    if (!isMelee && et !== 'TELEPORT' && cr > 0) {
                        this.carves.push({ x: ex, y: ey, r: cr });
                        this._carveTerrainCircle(ex, ey, cr);
                        if (expTheme === 'axe' || expTheme === 'deep_slash') {
                            this.carves.push({ x: ex, y: ey + cr * 0.65, r: Math.round(cr * 0.85) });
                            this._carveTerrainCircle(ex, ey + cr * 0.65, Math.round(cr * 0.85));
                        }
                    }
                    if (et === 'TELEPORT') {
                        this._spawnHealParticles(ex, ey);
                    } else if (isMelee) {
                        SoundFX.playPunch();
                        this.screenShake = Math.max(this.screenShake, 4);
                        for (let k = 0; k < 12; k++) {
                            const ang = (Math.PI * 2 * k) / 12;
                            this.particles.push({
                                x: ex, y: ey,
                                vx: Math.cos(ang) * (70 + Math.random() * 90),
                                vy: Math.sin(ang) * (50 + Math.random() * 70),
                                r: 2 + Math.random() * 2,
                                color: k % 3 === 0 ? '#ffffff' : (k % 3 === 1 ? '#fde68a' : '#fca5a5'),
                                life: 0.3,
                                maxLife: 0.3,
                            });
                        }
                        this.shockwaves.push({ x: ex, y: ey, r: 8, maxR: 46, alpha: 0.9 });
                    } else {
                        this._spawnExplosion(ex, ey, Math.max(24, cr));
                        if (expTheme === 'staff' || expTheme === 'arcane_wave') {
                            this.shockwaves.push({ x: ex, y: ey, r: 10, maxR: Math.max(48, cr * 1.6), alpha: 0.95 });
                            for (let k = 0; k < 18; k++) {
                                const ang = (Math.PI * 2 * k) / 18;
                                const spd = 60 + Math.random() * 110;
                                this.particles.push({
                                    x: ex, y: ey,
                                    vx: Math.cos(ang) * spd,
                                    vy: Math.sin(ang) * spd,
                                    r: 3,
                                    color: k % 2 === 0 ? '#38bdf8' : '#e0f2fe',
                                    life: 0.55,
                                    maxLife: 0.55,
                                });
                            }
                        }
                        SoundFX.playExplosion(cr >= 50);
                        this.screenShake = Math.max(this.screenShake, cr >= 50 ? 11 : 6);
                    }

                    // Floating damage numbers & immediate HP feedback
                    for (const h of exp.data.hits || []) {
                        const targetRole = Number(h.user_id) === Number(this.players.host.user_id) ? 'host' : 'guest';
                        this.players[targetRole].hp = Number(h.new_hp);
                        if (h.is_dodge) {
                            this.floatingTexts.push({
                                x: Number(h.x),
                                y: Number(h.y) - 52,
                                text: 'DODGE!',
                                color: '#38bdf8',
                                size: 22,
                                life: 1.2,
                                maxLife: 1.2,
                            });
                        } else {
                            this.floatingTexts.push({
                                x: Number(h.x),
                                y: Number(h.y) - 52,
                                text: (h.is_crit ? 'CRIT! -' : '-') + h.damage,
                                color: h.is_crit ? '#facc15' : '#ff4d4f',
                                size: h.is_crit ? 28 : 22,
                                life: 1.35,
                                maxLife: 1.35,
                            });
                        }
                    }
                }
            }

            // 2b. Trigger Teleport shifts
            for (const tp of anim.teleports || []) {
                if (!tp.triggered && anim.elapsed >= Number(tp.data.trigger_t || 0)) {
                    tp.triggered = true;
                    const role = Number(tp.data.user_id) === Number(this.players.host.user_id) ? 'host' : 'guest';
                    const pObj = this.players[role];
                    if (pObj) {
                        pObj.x = Number(tp.data.to_x);
                        pObj.y = Number(tp.data.to_y);
                        pObj.renderY = Number(tp.data.to_y);
                        this._spawnHealParticles(pObj.x, pObj.y - 20);
                        this.floatingTexts.push({
                            x: pObj.x,
                            y: pObj.y - 54,
                            text: 'TELEPORT!',
                            color: '#c084fc',
                            size: 22,
                            life: 1.35,
                            maxLife: 1.35,
                        });
                    }
                }
            }

            // 2c. Trigger Freeze Traps
            if (allProjectilesDone) {
                for (const fz of anim.freezes || []) {
                    if (!fz.triggered) {
                        fz.triggered = true;
                        const role = Number(fz.data.user_id) === Number(this.players.host.user_id) ? 'host' : 'guest';
                        const pObj = this.players[role];
                        if (pObj && pObj.skillRuntime) {
                            pObj.skillRuntime.frozenTurns = Number(fz.data.turns || 2);
                            this.floatingTexts.push({
                                x: pObj.x,
                                y: pObj.y - 68,
                                text: 'FROZEN! (' + pObj.skillRuntime.frozenTurns + ' TURNS)',
                                color: '#67e8f9',
                                size: 22,
                                life: 1.6,
                                maxLife: 1.6,
                            });
                        }
                    }
                }
            }

            // Apply lifesteal heals once projectiles finish
            if (allProjectilesDone && !anim.healsApplied) {
                anim.healsApplied = true;
                for (const h of anim.heals) {
                    const role = Number(h.user_id) === Number(this.players.host.user_id) ? 'host' : 'guest';
                    this.players[role].hp = Number(h.new_hp);
                    this.floatingTexts.push({
                        x: Number(h.x),
                        y: Number(h.y) - 66,
                        text: '+' + h.amount + ' LIFESTEAL',
                        color: '#4ade80',
                        size: 18,
                        life: 1.3,
                        maxLife: 1.3,
                    });
                    this._spawnHealParticles(Number(h.x), Number(h.y) - 20);
                }
            }

            // 3. Start character falls after explosions finish
            if (allProjectilesDone && !anim.fallsStarted) {
                anim.fallsStarted = true;
            }

            if (anim.fallsStarted && !anim.fallsDone) {
                let pendingFalls = false;
                for (const f of anim.falls) {
                    if (f.finished) continue;
                    const role = Number(f.data.user_id) === Number(this.players.host.user_id) ? 'host' : 'guest';
                    f.vy += GRAVITY * 1.3 * dt;
                    f.curY += f.vy * dt;
                    if (f.curY >= Number(f.data.to_y)) {
                        f.curY = Number(f.data.to_y);
                        f.finished = true;
                        this.players[role].y = f.curY;
                        this.players[role].renderY = f.curY;
                        if (f.data.died) {
                            this.players[role].hp = 0;
                            this.floatingTexts.push({
                                x: Number(f.data.to_x),
                                y: CANVAS_HEIGHT - 60,
                                text: 'RING OUT!',
                                color: '#f97316',
                                size: 26,
                                life: 1.6,
                                maxLife: 1.6,
                            });
                        }
                    } else {
                        this.players[role].renderY = f.curY;
                        this.players[role].y = f.curY;
                        pendingFalls = true;
                    }
                }
                if (!pendingFalls) {
                    anim.fallsDone = true;
                }
            }

            // 4. Small settle buffer before unlocking controls & switching turn
            const allExplosionsDone = anim.explosions.every((e) => e.triggered);
            if (allProjectilesDone && allExplosionsDone && anim.fallsDone) {
                anim.postWait += dt;
                const minWait = anim.sim.skill === 'heal' ? 0.65 : (anim.sim.skill === 'skip' ? 0.35 : 0.45);
                if (anim.postWait >= minWait) {
                    this._finalizeSimulationAnimation();
                }
            }
        }

        _finalizeSimulationAnimation() {
            const anim = this.activeAnimations;
            if (!anim) return;
            const sim = anim.sim;

            // Apply authoritative HP, Delays, Wind, Turn, and Winner ONLY after animation completes
            if (sim.hp_updates) {
                if (sim.hp_updates.host !== undefined) this.players.host.hp = Number(sim.hp_updates.host);
                if (sim.hp_updates.guest !== undefined) this.players.guest.hp = Number(sim.hp_updates.guest);
            }
            if (sim.delays) {
                this.players.host.delay = Number(sim.delays.host);
                this.players.guest.delay = Number(sim.delays.guest);
            }
            if (sim.new_wind) {
                this.windSpeed = Number(sim.new_wind.speed);
                this.windDirection = Number(sim.new_wind.direction);
            }

            this.players.host.move_used = 0;
            this.players.guest.move_used = 0;

            if (sim.rage_updates) {
                if (this.players.host.skillRuntime && sim.rage_updates.host !== undefined) {
                    this.players.host.skillRuntime.currentRage = Number(sim.rage_updates.host);
                }
                if (this.players.guest.skillRuntime && sim.rage_updates.guest !== undefined) {
                    this.players.guest.skillRuntime.currentRage = Number(sim.rage_updates.guest);
                }
            }
            if (sim.skills_state) {
                this._applyServerSkillsState(sim.skills_state);
            }

            this.currentTurnUserId = Number(sim.next_turn);
            this.turnNumber = Number(sim.turn_number) + 1;

            // Allied bots may already have moved this turn via hp_updates.
            if (this.dungeonMode && Array.isArray(this.dungeonAllies)) {
                for (const al of this.dungeonAllies) {
                    const k = 'ally_' + al.user_id;
                    if (sim.hp_updates && sim.hp_updates[k] !== undefined) al.hp = Number(sim.hp_updates[k]);
                    if (sim.delays && sim.delays[k] !== undefined) al.delay = Number(sim.delays[k]);
                    if (sim.rage_updates && sim.rage_updates[k] !== undefined && al.skillRuntime) al.skillRuntime.currentRage = Number(sim.rage_updates[k]);
                    al.move_used = 0;
                }
            }

            const nextRole = Number(this.currentTurnUserId) === Number(this.players.host.user_id) ? 'host' : 'guest';
            const nextPlayer = this.players[nextRole];
            if (nextPlayer && nextPlayer.skillRuntime && global.SkillConfig) {
                global.SkillConfig.onTurnStart(nextPlayer.skillRuntime);
                if (global.BattleProps && nextPlayer === this._me()) global.BattleProps.resetTurn();
                if (this.dungeonMode && nextRole === 'host') {
                    if (this.dungeonMode.stickyPlayer) {
                        nextPlayer.skillRuntime.currentMana = Math.round(nextPlayer.skillRuntime.currentMana * 0.5);
                        this.dungeonMode.stickyPlayer = false;
                    }
                    if (this.dungeonMode.manaDrainPending > 0) {
                        nextPlayer.skillRuntime.currentMana = Math.max(0, nextPlayer.skillRuntime.currentMana - this.dungeonMode.manaDrainPending);
                        this.dungeonMode.manaDrainPending = 0;
                    }
                }
            }

            if (sim.advance_wave && this.dungeonMode) {
                this._spawnDungeonWave(this.dungeonMode.waveIndex + 1);
                this.currentTurnUserId = this.players.host.user_id;
            } else if (sim.winner_id !== null && sim.winner_id !== undefined) {
                this.status = 'finished';
                this.winnerId = Number(sim.winner_id);
                this.rewards = sim.rewards || null;
                if (this.dungeonMode) {
                    const won = Number(this.winnerId) === Number(this.players.host.user_id) || (this.dungeonAllies || []).some((a) => Number(this.winnerId) === Number(a.user_id));
                    if (won && typeof global.showDungeonVictoryLoot === 'function') {
                        setTimeout(() => {
                            global.showDungeonVictoryLoot(this.dungeonMode.dungeon, this.dungeonMode.difficulty);
                        }, 650);
                    }
                } else if (this.mode === 'sandbox') {
                    const won = Number(this.winnerId) === Number(this.players.host.user_id);
                    this._reportSandboxComplete(won ? 'win' : 'loss');
                }
            } else {
                this._showTurnBanner(this._isMyTurn() ? 'YOUR TURN!' : (this.mode === 'sandbox' ? 'BOT TURN' : 'OPPONENT TURN'));
            }

            this.activeAnimations = null;
            this.isAnimating = false;
            this.localDirtyPos = false;

            if (this.status === 'active') {
                if (this._checkAutoSkipIfFrozen()) {
                    return;
                }
                if (this.mode === 'sandbox' && !this._isMyTurn()) {
                    this._scheduleBotTurn();
                }
            }
        }

        // ---------------------------------------------------------------------
        // SMOOTH 60FPS MOVEMENT & TERRAIN SNAPPING
        // ---------------------------------------------------------------------
        _tryStepOnTerrain(curX, curY, nextX) {
            if (nextX < 24 || nextX > CANVAS_WIDTH - 24) return null;
            if (!isSolid(this.mapId, nextX, curY - 1, this.carves)) {
                return findGroundY(this.mapId, nextX, curY, this.carves);
            }
            for (let climb = 1; climb <= MAX_CLIMB_HEIGHT; climb++) {
                const testY = curY - climb;
                if (!isSolid(this.mapId, nextX, testY - 1, this.carves)) {
                    return testY;
                }
            }
            return null;
        }

        _updateMovementAndAiming(dt) {
            if (!this._isMyTurn() || this.isAnimating || this.isRequestPending) {
                this.isMoving = false;
                return;
            }
            const me = this._me();
            if (!me) return;

            // Power charging takes priority: freeze movement while holding Space / Fire
            if (this.isCharging) {
                this.isMoving = false;
                this.power += this.chargeDir * POWER_CHARGE_SPEED * dt;
                if (this.power >= 100) {
                    this.power = 100;
                    this.chargeDir = -1;
                } else if (this.power <= 0) {
                    this.power = 0;
                    this.chargeDir = 1;
                }
                return;
            }

            // Angle adjustment (Up / Down / W / S)
            if (this.keys.ArrowUp || this.keys.KeyW) {
                this.angle = clamp(this.angle + ANGLE_SPEED * dt, 0, 90);
            }
            if (this.keys.ArrowDown || this.keys.KeyS) {
                this.angle = clamp(this.angle - ANGLE_SPEED * dt, 0, 90);
            }

            // Horizontal movement (A / D / ArrowLeft / ArrowRight)
            let moveDir = 0;
            if (this.keys.ArrowLeft || this.keys.KeyA) moveDir -= 1;
            if (this.keys.ArrowRight || this.keys.KeyD) moveDir += 1;

            if (moveDir !== 0) {
                me.facing = moveDir;
                const rt = me.skillRuntime;
                const manaAvail = rt ? Math.max(0, rt.currentMana) : 100;
                const maxManaDist = (manaAvail / 1.5) * 10;
                const remaining = Math.min(Math.max(0, MAX_MOVE_PER_TURN - (me.move_used || 0)), maxManaDist);
                if (remaining > 0.2 && manaAvail > 0.05) {
                    const stepTotal = Math.min(remaining, MOVE_SPEED * dt);
                    const subSteps = Math.max(1, Math.ceil(stepTotal));
                    const subDx = (stepTotal / subSteps) * moveDir;
                    let movedDist = 0;

                    for (let i = 0; i < subSteps; i++) {
                        const nx = me.x + subDx;
                        const ny = this._tryStepOnTerrain(me.x, me.y, nx);
                        if (ny === null) break; // Wall steeper than 12px
                        me.x = nx;
                        me.y = ny;
                        me.renderY = ny;
                        movedDist += Math.abs(subDx);
                        if (ny >= PITFALL_Y) {
                            // Walked into abyss
                            me.hp = 0;
                            this.isMoving = false;
                            if (this.mode === 'sandbox') {
                                this.status = 'finished';
                                this.winnerId = this.players.guest.user_id;
                                this._reportSandboxComplete('loss');
                            } else {
                                this._commitMoveToServer();
                            }
                            return;
                        }
                    }

                    if (movedDist > 0) {
                        me.move_used = Math.min(MAX_MOVE_PER_TURN, (me.move_used || 0) + movedDist);
                        if (rt) {
                            rt.currentMana = Math.max(0, Number((rt.currentMana - movedDist * 0.15).toFixed(2)));
                        }
                        this.isMoving = true;
                        this.localDirtyPos = true;
                    }
                } else if (this.isMoving) {
                    this.isMoving = false;
                    this._scheduleDebouncedMove();
                }
            } else if (this.isMoving) {
                this.isMoving = false;
                this._scheduleDebouncedMove();
            }
        }

        // ---------------------------------------------------------------------
        // INPUT HANDLERS (KEYBOARD + CANVAS HUD POINTER)
        // ---------------------------------------------------------------------
        _onKeyDown(e) {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
                e.preventDefault();
            }
            this.keys[e.code] = true;

            if (this.status === 'finished') {
                if (e.code === 'KeyR' && this.mode === 'sandbox') {
                    this.startSandbox({ mapId: this.mapId, difficulty: this.sandboxDifficulty });
                }
                return;
            }

            if (!this._isMyTurn() || this.isAnimating || this.isRequestPending) return;

            // Skill hotkeys 1-8 mapped to SkillConfig
            if (global.SkillConfig && Array.isArray(global.SkillConfig.SKILLS) && !this.isCharging) {
                const match = global.SkillConfig.SKILLS.find((s) => 'Digit' + s.key === e.code || 'Numpad' + s.key === e.code);
                if (match) {
                    this.activateBattleSkill(match.id);
                    return;
                }
            }

            if (e.code === 'KeyP' && !this.isCharging) {
                this._executeSkip();
                return;
            }

            if (e.code === 'Space' && !e.repeat && !this.isCharging) {
                this.isCharging = true;
                this.power = 0;
                this.chargeDir = 1;
            }
        }

        _onKeyUp(e) {
            this.keys[e.code] = false;

            if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD')) {
                const stillHolding = this.keys.ArrowLeft || this.keys.ArrowRight || this.keys.KeyA || this.keys.KeyD;
                if (!stillHolding && this.isMoving) {
                    this.isMoving = false;
                    this._scheduleDebouncedMove();
                }
            }

            if (e.code === 'Space' && this.isCharging) {
                this.isCharging = false;
                const releasePower = Math.max(1, this.power);
                this._executeShot(releasePower);
            }
        }

        _getCanvasPoint(e) {
            const rect = this.canvas.getBoundingClientRect();
            const scaleX = CANVAS_WIDTH / rect.width;
            const scaleY = CANVAS_HEIGHT / rect.height;
            return {
                x: (e.clientX - rect.left) * scaleX,
                y: (e.clientY - rect.top) * scaleY,
            };
        }

        _onPointerDown(e) {
            SoundFX.ensure();
            const pt = this._getCanvasPoint(e);
            for (let i = this.uiHitboxes.length - 1; i >= 0; i--) {
                const box = this.uiHitboxes[i];
                if (pt.x >= box.x && pt.x <= box.x + box.w && pt.y >= box.y && pt.y <= box.y + box.h) {
                    box.onDown();
                    return;
                }
            }
        }

        _onPointerUp() {
            if (this.fireBtnHeld) {
                this.fireBtnHeld = false;
                if (this.isCharging) {
                    this.isCharging = false;
                    this._executeShot(Math.max(1, this.power));
                }
            }
            // Release any held touch movement/angle buttons
            this.keys.__btnLeft = false;
            this.keys.__btnRight = false;
            this.keys.__btnUp = false;
            this.keys.__btnDown = false;
            if (this.keys._touchLeft) { this.keys.ArrowLeft = false; this.keys._touchLeft = false; this._scheduleDebouncedMove(); }
            if (this.keys._touchRight) { this.keys.ArrowRight = false; this.keys._touchRight = false; this._scheduleDebouncedMove(); }
            if (this.keys._touchUp) { this.keys.ArrowUp = false; this.keys._touchUp = false; }
            if (this.keys._touchDown) { this.keys.ArrowDown = false; this.keys._touchDown = false; }
        }

        // ---------------------------------------------------------------------
        // VFX & PARTICLE SYSTEMS
        // ---------------------------------------------------------------------
        _spawnExplosion(x, y, radius) {
            const count = radius >= 50 ? 44 : 28;
            const palette = ['#fff7ed', '#facc15', '#fb923c', '#ef4444', '#57534e'];
            for (let i = 0; i < count; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 40 + Math.random() * (radius * 4.5);
                this.particles.push({
                    x,
                    y,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 45,
                    r: 3 + Math.random() * 6,
                    color: palette[i % palette.length],
                    gravity: 260,
                    life: 0.45 + Math.random() * 0.45,
                    maxLife: 0.9,
                });
            }
            this.shockwaves.push({
                x,
                y,
                r: 8,
                maxR: radius * 1.65,
                alpha: 0.9,
            });
        }

        _spawnHealParticles(x, y) {
            for (let i = 0; i < 18; i++) {
                this.particles.push({
                    x: x + (Math.random() - 0.5) * 34,
                    y: y + (Math.random() - 0.5) * 20,
                    vx: (Math.random() - 0.5) * 25,
                    vy: -55 - Math.random() * 55,
                    r: 3 + Math.random() * 3,
                    color: i % 2 === 0 ? '#4ade80' : '#bbf7d0',
                    gravity: -20,
                    life: 0.8 + Math.random() * 0.4,
                    maxLife: 1.2,
                });
            }
        }

        _showTurnBanner(text) {
            this.bannerMessage = text;
            this.bannerTimer = 1.6;
        }

        _updateEffects(dt) {
            // Clouds & wind streaks
            const windSigned = this.windSpeed * this.windDirection;
            for (const c of this.clouds) {
                c.x += (c.speed + windSigned * 8) * dt;
                if (c.x > CANVAS_WIDTH + c.w) c.x = -c.w;
                if (c.x < -c.w) c.x = CANVAS_WIDTH + c.w;
            }
            for (const w of this.windParticles) {
                w.x += windSigned * 48 * dt;
                if (w.x > CANVAS_WIDTH + 30) w.x = -30;
                if (w.x < -30) w.x = CANVAS_WIDTH + 30;
            }

            // Explosion particles
            for (let i = this.particles.length - 1; i >= 0; i--) {
                const p = this.particles[i];
                p.vy += p.gravity * dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.life -= dt;
                if (p.life <= 0) this.particles.splice(i, 1);
            }

            // Shockwaves
            for (let i = this.shockwaves.length - 1; i >= 0; i--) {
                const s = this.shockwaves[i];
                s.r += (s.maxR - s.r) * Math.min(1, dt * 11);
                s.alpha -= dt * 2.2;
                if (s.alpha <= 0) this.shockwaves.splice(i, 1);
            }

            // Floating damage/heal texts
            for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
                const ft = this.floatingTexts[i];
                ft.y -= 36 * dt;
                ft.life -= dt;
                if (ft.life <= 0) this.floatingTexts.splice(i, 1);
            }

            if (this.screenShake > 0) {
                this.screenShake = Math.max(0, this.screenShake - dt * 28);
            }
            if (this.bannerTimer > 0) {
                this.bannerTimer = Math.max(0, this.bannerTimer - dt);
            }
        }

        // ---------------------------------------------------------------------
        // MAIN 60FPS GAME LOOP & RENDERER
        // ---------------------------------------------------------------------
        _loop(now) {
            const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
            this.lastFrameTime = now;

            this._updateMovementAndAiming(dt);
            this._updateSimulationAnimations(dt);
            this._updateEffects(dt);
            this._render();

            this.rafId = requestAnimationFrame(this._loop);
        }

        _render() {
            const ctx = this.ctx;
            // Pixel-perfect rendering: never let the browser blend a sprite.
            ctx.imageSmoothingEnabled = false;
            ctx.msImageSmoothingEnabled = false;
            ctx.webkitImageSmoothingEnabled = false;
            const theme = MAP_THEMES[this.mapId] || MAP_THEMES.green_valley;
            this.uiHitboxes = [];

            ctx.save();
            if (this.screenShake > 0.2) {
                const sx = (Math.random() - 0.5) * this.screenShake;
                const sy = (Math.random() - 0.5) * this.screenShake;
                ctx.translate(sx, sy);
            }

            // 0. New-chapter background art (dungeon stageBg) replaces the
            // procedural sky when loaded; terrain canvas still draws on top.
            let stageBgDrawn = false;
            if (this.dungeonMode && this.dungeonMode.dungeon && this.dungeonMode.dungeon.stageBg && global.WeaponConfig) {
                const bgImg = global.WeaponConfig.getSpriteImage(this.dungeonMode.dungeon.stageBg);
                if (bgImg) {
                    ctx.drawImage(bgImg, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
                    stageBgDrawn = true;
                }
            }

            // 1. Sky gradient & parallax mountains (skipped when stageBg shown)
            if (!stageBgDrawn) {
                const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
                skyGrad.addColorStop(0, theme.skyTop);
                skyGrad.addColorStop(1, theme.skyBottom);
                ctx.fillStyle = skyGrad;
                ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
                this._drawParallaxHills(ctx, theme);
            }
            this._drawCloudsAndWind(ctx);

            // 2. Destructible terrain canvas
            ctx.drawImage(this.terrainCanvas, 0, 0);

            // 2b. Themed ambient motes (pollen, bubbles, embers, snow, stars)
            this._drawAmbientParticles(ctx);

            // 3. Abyss danger glow at y >= 700
            const abyssGrad = ctx.createLinearGradient(0, PITFALL_Y - 10, 0, CANVAS_HEIGHT);
            abyssGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
            abyssGrad.addColorStop(1, 'rgba(239, 68, 68, 0.35)');
            ctx.fillStyle = abyssGrad;
            ctx.fillRect(0, PITFALL_Y - 10, CANVAS_WIDTH, CANVAS_HEIGHT - PITFALL_Y + 10);

            // 4. Characters & aiming guide
            if (this.players.host) this._drawCharacter(ctx, this.players.host, '#38bdf8');
            if (this.dungeonMode && Array.isArray(this.dungeonAllies)) {
                for (const al of this.dungeonAllies) {
                    if (al.hp > 0) this._drawCharacter(ctx, al, '#a78bfa');
                }
            }
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0) {
                for (const en of this.dungeonEnemies) {
                    if (en.hp > 0) this._drawCharacter(ctx, en, '#f43f5e');
                }
            } else if (this.players.guest) {
                this._drawCharacter(ctx, this.players.guest, '#f43f5e');
            }
            if (this._isMyTurn() && !this.isAnimating && this.status === 'active') {
                this._drawAimingGuide(ctx);
            }

            // 5. Projectiles & trails
            this._drawProjectiles(ctx);

            // 6. Shockwaves, explosion particles & floating texts
            this._drawEffects(ctx);

            ctx.restore();

            // 7. Crisp HUD & Control Deck (unshaken)
            this._drawHUD(ctx);
            this._syncHtmlHud();

            // 8. Turn banner & Victory/Defeat modal
            if (this.bannerTimer > 0 && this.bannerMessage && this.status === 'active') {
                this._drawBanner(ctx, this.bannerMessage, Math.min(1, this.bannerTimer * 1.8));
            }
            if (this.status === 'finished') {
                if (!this._victoryBgmPlayed && typeof global.AudioEngine !== 'undefined') {
                    this._victoryBgmPlayed = true;
                    const me = this._me();
                    const isWin = this._didMyTeamWin();
                    global.AudioEngine.playVictory(isWin);
                }
                if (this.useHtmlHud && typeof global.showBattleOverScreen === 'function') {
                    if (!this.isAnimating && !this._htmlGameOverShown) {
                        this._finishWait += 1 / 60;
                        if (this._finishWait >= 0.85) {
                            this._htmlGameOverShown = true;
                            global.showBattleOverScreen(this._buildGameOverSummary());
                        }
                    }
                } else {
                    this._drawResultModal(ctx);
                }
            }
        }

        _didMyTeamWin() {
            const me = this._me();
            if (!me) return false;
            if (Number(this.winnerId) === Number(me.user_id)) return true;
            if (Array.isArray(this.dungeonAllies) && this.dungeonAllies.some((a) => Number(a.user_id) === Number(this.winnerId))) return true;
            return false;
        }

        _buildGameOverSummary() {
            const me = this._me() || this.players.host || {};
            const opp = this._opponent() || this.players.guest || {};
            const myRole = this.myRole === 'guest' ? 'guest' : 'host';
            const oppRole = myRole === 'host' ? 'guest' : 'host';
            const isWin = this._didMyTeamWin();

            const myRaw = (this.matchStats && this.matchStats[myRole]) || { damage: 0, heal: 0, shots: 0, hits: 0 };
            const oppRaw = (this.matchStats && this.matchStats[oppRole]) || { damage: 0, heal: 0, shots: 0, hits: 0 };

            let rewardObj = null;
            if (this.mode === 'sandbox' && this.sandboxStats.rewardData) {
                rewardObj = this.sandboxStats.rewardData;
            } else if (this.rewards && me && this.rewards[String(me.user_id)]) {
                rewardObj = this.rewards[String(me.user_id)];
            }

            const myAcc = myRaw.shots > 0 ? Math.min(100, Math.round((myRaw.hits / myRaw.shots) * 100)) : 0;
            const oppAcc = oppRaw.shots > 0 ? Math.min(100, Math.round((oppRaw.hits / oppRaw.shots) * 100)) : 0;

            const expGained = Number(rewardObj?.exp_gained || (isWin ? 85 : 25));
            const coinsGained = Number(rewardObj?.coins_gained || (isWin ? 60 : 15));

            return {
                mode: this.mode,
                difficulty: this.sandboxDifficulty || 'normal',
                mapId: this.mapId,
                sessionId: this.sessionId || null,
                drawToken: this.sandboxDrawToken || null,
                isWin,
                turns: this.mode === 'sandbox' ? this.sandboxStats.turns : this.turnNumber,
                rewards: rewardObj,
                me: {
                    display_name: me.display_name || me.username || 'Hero',
                    level: Number(me.level || 1),
                    skin_color: me.skin_color || '#f1c27d',
                    hair_color: me.hair_color || '#3b2f2f',
                    hair_style: Number(me.hair_style || 1),
                    gender: me.gender || 'male',
                    class_type: me.class_type || 'gunner',
                    fashion_body: me.fashion_body,
                    fashion_head: me.fashion_head,
                    fashion_weapon: me.fashion_weapon,
                    equipped: me.equipped || {},
                    damage: Math.round(myRaw.damage || this.sandboxStats.damageDealt || 0),
                    heal: Math.round(myRaw.heal || 0),
                    accuracy: myAcc,
                    exp_gained: expGained,
                    coins_gained: coinsGained,
                    score: Math.round((myRaw.damage || 0) * 1.2 + (myRaw.heal || 0) * 0.5 + myAcc * 8 + (isWin ? 500 : 100)),
                },
                opponent: {
                    display_name: opp.display_name || opp.username || 'Opponent',
                    level: Number(opp.level || 1),
                    skin_color: opp.skin_color || '#f1c27d',
                    hair_color: opp.hair_color || '#3b2f2f',
                    hair_style: Number(opp.hair_style || 1),
                    gender: opp.gender || 'male',
                    class_type: opp.class_type || 'warrior',
                    fashion_body: opp.fashion_body,
                    fashion_head: opp.fashion_head,
                    fashion_weapon: opp.fashion_weapon,
                    equipped: opp.equipped || {},
                    damage: Math.round(oppRaw.damage || 0),
                    heal: Math.round(oppRaw.heal || 0),
                    accuracy: oppAcc,
                    exp_gained: isWin ? 20 : 80,
                    coins_gained: isWin ? 15 : 60,
                    score: Math.round((oppRaw.damage || 0) * 1.2 + (oppRaw.heal || 0) * 0.5 + oppAcc * 8 + (!isWin ? 500 : 100)),
                },
            };
        }

        _drawParallaxHills(ctx, theme) {
            ctx.fillStyle = theme.hillFar;
            ctx.beginPath();
            ctx.moveTo(0, CANVAS_HEIGHT);
            for (let x = 0; x <= CANVAS_WIDTH; x += 40) {
                const y = 390 - Math.sin(x * 0.004) * 55 - Math.cos(x * 0.009) * 28;
                ctx.lineTo(x, y);
            }
            ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = theme.hillNear;
            ctx.beginPath();
            ctx.moveTo(0, CANVAS_HEIGHT);
            for (let x = 0; x <= CANVAS_WIDTH; x += 40) {
                const y = 435 - Math.cos(x * 0.0055) * 42 + Math.sin(x * 0.011) * 20;
                ctx.lineTo(x, y);
            }
            ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT);
            ctx.closePath();
            ctx.fill();
        }

        _ambientStyle() {
            const s = {
                green_valley:    { color: '#d9f99d', glow: '#ecfccb', rise: 6,  sway: 9,  size: 1.8 },
                canyon_bridge:   { color: '#fdba74', glow: '#fed7aa', rise: -14, sway: 14, size: 1.6 },
                sky_fortress:    { color: '#e0f2fe', glow: '#f0f9ff', rise: -10, sway: 16, size: 1.7 },
                sky_temple:      { color: '#fef9c3', glow: '#fffbeb', rise: -8,  sway: 12, size: 1.7 },
                ocean_palace:    { color: '#7dd3fc', glow: '#e0f2fe', rise: -18, sway: 6,  size: 2.0 },
                volcano_keep:    { color: '#fb923c', glow: '#fde68a', rise: -22, sway: 10, size: 1.5 },
                crystal_cavern:  { color: '#c4b5fd', glow: '#ede9fe', rise: -6,  sway: 8,  size: 1.6 },
                ghost_galleon:   { color: '#cbd5e1', glow: '#e2e8f0', rise: -12, sway: 18, size: 1.5 },
                clockwork_tower: { color: '#fde68a', glow: '#fef3c7', rise: -12, sway: 7,  size: 1.6 },
                pharaoh_pyramid:{ color: '#fcd34d', glow: '#fef3c7', rise: -6,  sway: 22, size: 1.5 },
                cursed_woods:    { color: '#a3e635', glow: '#d9f99d', rise: 4,   sway: 11, size: 1.7 },
                frost_glacier:   { color: '#e0f2fe', glow: '#ffffff', rise: -6,  sway: 14, size: 1.9 },
                molten_caldera:  { color: '#f97316', glow: '#fdba74', rise: -24, sway: 12, size: 1.6 },
                elven_sky:       { color: '#fbcfe8', glow: '#fce7f3', rise: -5,  sway: 20, size: 1.7 },
                demon_citadel:   { color: '#ef4444', glow: '#fca5a5', rise: -18, sway: 9,  size: 1.6 },
                astral_cosmos:   { color: '#c4b5fd', glow: '#f5f3ff', rise: -4,  sway: 12, size: 1.8 },
            };
            return s[this.mapId] || s.green_valley;
        }

        _makeAmbientParticles() {
            const style = this._ambientStyle();
            const count = 34;
            const list = [];
            for (let i = 0; i < count; i++) {
                list.push({
                    x: Math.random() * CANVAS_WIDTH,
                    y: Math.random() * CANVAS_HEIGHT,
                    r: style.size * (0.6 + Math.random() * 0.9),
                    alpha: 0.20 + Math.random() * 0.42,
                    phase: Math.random() * Math.PI * 2,
                    speed: 0.55 + Math.random() * 0.9,
                });
            }
            return list;
        }

        _drawAmbientParticles(ctx) {
            if (!this.ambientParticles || !this.ambientParticles.length) return;
            const style = this._ambientStyle();
            const now = performance.now();
            const dt = Math.min(0.05, (now - (this.ambientClock || now)) / 1000);
            this.ambientClock = now;

            ctx.save();
            for (const p of this.ambientParticles) {
                p.y += style.rise * dt * p.speed;
                p.x += Math.sin(now * 0.0006 + p.phase) * style.sway * dt;
                if (p.y < -10) p.y = CANVAS_HEIGHT + 8;
                if (p.y > CANVAS_HEIGHT + 10) p.y = -8;
                if (p.x < -10) p.x = CANVAS_WIDTH + 8;
                if (p.x > CANVAS_WIDTH + 10) p.x = -8;

                const twinkle = 0.65 + Math.sin(now * 0.002 + p.phase) * 0.35;
                ctx.globalAlpha = p.alpha * twinkle;
                ctx.fillStyle = p.r > 1.9 ? style.glow : style.color;
                ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.max(1, Math.round(p.r)), Math.max(1, Math.round(p.r)));
            }
            ctx.restore();
        }

        _drawCloudsAndWind(ctx) {
            for (const c of this.clouds) {
                ctx.fillStyle = `rgba(255,255,255,${c.alpha})`;
                ctx.beginPath();
                ctx.ellipse(c.x, c.y, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2);
                ctx.ellipse(c.x - c.w * 0.25, c.y + 6, c.w * 0.32, c.h * 0.4, 0, 0, Math.PI * 2);
                ctx.ellipse(c.x + c.w * 0.25, c.y + 6, c.w * 0.34, c.h * 0.42, 0, 0, Math.PI * 2);
                ctx.fill();
            }

            if (this.windSpeed > 0.1) {
                ctx.lineWidth = 1.5;
                for (const w of this.windParticles) {
                    ctx.strokeStyle = `rgba(255,255,255,${w.alpha * Math.min(1, this.windSpeed / 2)})`;
                    ctx.beginPath();
                    ctx.moveTo(w.x, w.y);
                    ctx.lineTo(w.x + w.len * this.windDirection, w.y);
                    ctx.stroke();
                }
            }
        }

        _drawCharacter(ctx, player, accentColor) {
            const px = player.x;
            const py = player.renderY !== undefined ? player.renderY : player.y;
            if (py >= CANVAS_HEIGHT + 30) return;

            const isTurn = this.status === 'active' && Number(this.currentTurnUserId) === Number(player.user_id);
            const dead = player.hp <= 0;
            const nowMs = performance.now();

            // Walk hop + melee lunge offsets
            let animX = 0;
            let animY = 0;
            if (player.walkAnim && !dead) {
                const w = player.walkAnim;
                const t = (nowMs - w.start) / Math.max(1, w.dur);
                if (t >= 1) {
                    player.walkAnim = null;
                } else if (t >= 0) {
                    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
                    animX = (w.fromX + (w.toX - w.fromX) * e) - px;
                    animY = (w.fromY + (w.toY - w.fromY) * e) - py;
                    if (!player.flying) animY -= Math.abs(Math.sin(t * Math.PI * 3)) * 5;
                    if (!player.flying && nowMs - (player._lastDust || 0) > 90) {
                        player._lastDust = nowMs;
                        this.particles.push({
                            x: px + (Math.random() - 0.5) * 10,
                            y: py - 2,
                            vx: (Math.random() - 0.5) * 30,
                            vy: -8 - Math.random() * 18,
                            r: 2 + Math.random() * 2,
                            color: 'rgba(203, 213, 225, 0.55)',
                            life: 0.3,
                            maxLife: 0.3,
                        });
                    }
                }
            }
            if (this.meleeAnim && this.meleeAnim.id === player.user_id && !dead) {
                const m = this.meleeAnim;
                const t = (nowMs - m.start) / m.dur;
                if (t >= 1) {
                    this.meleeAnim = null;
                } else if (t > 0) {
                    animX += Math.sin(t * Math.PI) * 16 * (m.dir || 1);
                }
            }

            ctx.save();
            // Round the anchor so a moving sprite never shivers between pixels.
            ctx.translate(Math.round(px + animX), Math.round(py + animY));

            // Ground shadow
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.beginPath();
            ctx.ellipse(0, 2, 16, 5, 0, 0, Math.PI * 2);
            ctx.fill();

            this._drawDeployedPet(ctx, player, animX, animY);

            // Active turn ring
            if (isTurn && !dead) {
                const pulse = 0.65 + Math.sin(performance.now() * 0.008) * 0.25;
                ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.ellipse(0, 0, 24, 8, 0, 0, Math.PI * 2);
                ctx.stroke();
            }

            if (dead) {
                ctx.globalAlpha = 0.45;
            }

            // Dungeon Boss & Minion High-Detail Pixel Art Sprite Rendering (Idle Breathing / Floating)
            if (player.dungeonSprite && global.WeaponConfig) {
                const dImg = global.WeaponConfig.getSpriteImage(player.dungeonSprite);
                const dSize = Number(player.dungeonSize || 48);
                // Bosses use their file size (160/180/200) clamped so tall
                // bosses still fit under the HUD; minions stay at 64.
                const drawW = player.isBoss ? Math.min(168, Math.max(96, dSize)) : 64;
                const drawH = drawW;
                const floatY = player.flying
                    ? Math.sin(performance.now() * 0.0045 + px) * 6
                    : Math.sin(performance.now() * 0.005 + px) * 2;

                let castScale = 1;
                if (this.bossCastAnim && this.bossCastAnim.id === player.user_id) {
                    const ct = (performance.now() - this.bossCastAnim.start) / this.bossCastAnim.dur;
                    if (ct >= 1) this.bossCastAnim = null;
                    else if (ct > 0) castScale = 1 + Math.sin(ct * Math.PI) * 0.09;
                }

                if (dImg) {
                    ctx.save();
                    ctx.imageSmoothingEnabled = false;
                    if (castScale !== 1) ctx.scale(castScale, castScale);
                    ctx.scale(player.facing >= 0 ? -1 : 1, 1); // Bosses face left by default
                    ctx.drawImage(dImg, -drawW / 2, Math.round(-drawH + floatY + 2), drawW, drawH);
                    ctx.restore();
                }
            } else if (global.PixelAuth && typeof global.PixelAuth.drawPixelAvatar === 'function') {
                const isFrozen = player.skillRuntime && player.skillRuntime.frozenTurns > 0;
                const animTick = (!dead && !isFrozen) ? Math.floor(performance.now() / 180) : 0;
                const activeProf = this._getActiveWeaponProfile(player);
                const hideHand = Boolean(
                    activeProf &&
                    activeProf.hideHandWhileFlying &&
                    this.activeAnimations &&
                    this.activeAnimations.sim &&
                    Number(this.activeAnimations.sim.shooter_id) === Number(player.user_id) &&
                    this.activeAnimations.projectiles.some((pr) => pr.triggered && !pr.finished)
                );

                global.PixelAuth.drawPixelAvatar(ctx, 0, -21, 2.35, {
                    skin_color: player.skin_color || '#f1c27d',
                    hair_color: player.hair_color || '#3b2f2f',
                    hair_style: Number(player.hair_style || 1),
                    gender: player.gender || 'male',
                    class_type: player.class_type || 'gunner',
                    fashion_body: player.fashion_body,
                    fashion_head: player.fashion_head,
                    fashion_weapon: player.fashion_weapon,
                    hideWeaponHand: hideHand,
                    facing: player.facing >= 0 ? 1 : -1,
                    equipped: player.equipped || {},
                    noEnhanceEffects: true,
                    hideAura: true,
                    showAura: false,
                    timeSec: performance.now() / 1000,
                    blinkSeed: Number(player.user_id || 0),
                    moving: this.isMoving && player === this._me(),
                }, animTick);

                // Compact pixel aim pip when active turn
                if (isTurn && !dead) {
                    const barrelAngle = (player === this._me() ? this.angle : 45) * (Math.PI / 180);
                    ctx.save();
                    ctx.scale(player.facing >= 0 ? 1 : -1, 1);
                    ctx.translate(10, -20);
                    ctx.rotate(-barrelAngle);
                    ctx.fillStyle = accentColor;
                    ctx.fillRect(10, -2, 6, 4);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(14, -1, 2, 2);
                    ctx.restore();
                }
            } else {
                // Fallback chibi character
                ctx.save();
                ctx.scale(player.facing, 1);

                ctx.fillStyle = '#1e293b';
                ctx.fillRect(-10, -8, 8, 8);
                ctx.fillRect(2, -8, 8, 8);

                ctx.fillStyle = accentColor;
                ctx.beginPath();
                ctx.roundRect(-12, -26, 24, 19, 6);
                ctx.fill();
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 2;
                ctx.stroke();

                const barrelAngle = (player === this._me() ? this.angle : 45) * (Math.PI / 180);
                ctx.save();
                ctx.translate(4, -20);
                ctx.rotate(-barrelAngle);
                ctx.fillStyle = '#334155';
                ctx.fillRect(0, -4, 18, 8);
                ctx.fillStyle = '#94a3b8';
                ctx.fillRect(14, -5, 5, 10);
                ctx.restore();

                ctx.fillStyle = '#fde68a';
                ctx.beginPath();
                ctx.arc(0, -34, 11, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = accentColor;
                ctx.beginPath();
                ctx.arc(0, -37, 11.5, Math.PI, 0);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = '#0f172a';
                ctx.fillRect(2, -36, 6, 4);
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(3, -35, 4, 2);

                ctx.restore();
            }

            // Frozen ice block visual
            const frozenTurns = player.skillRuntime ? Number(player.skillRuntime.frozenTurns || 0) : 0;
            if (frozenTurns > 0 && !dead) {
                ctx.save();
                ctx.fillStyle = 'rgba(103, 232, 249, 0.34)';
                ctx.strokeStyle = '#a5f3fc';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.roundRect(-22, -46, 44, 50, 6);
                ctx.fill();
                ctx.stroke();
                ctx.font = 'bold 10px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#cffafe';
                ctx.fillText('FROZEN (' + frozenTurns + ')', 0, -49);
                ctx.restore();
            }

            // Nameplate & mini HP bar above character (compact, high-contrast)
            const hpPct = clamp(player.hp / Math.max(1, player.max_hp), 0, 1);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
            ctx.fillRect(-21, -58, 42, 5);
            ctx.fillStyle = hpPct > 0.45 ? '#22c55e' : (hpPct > 0.2 ? '#f59e0b' : '#ef4444');
            ctx.fillRect(-20, -57, 40 * hpPct, 3);

            ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = 'rgba(0,0,0,0.8)';
            ctx.shadowBlur = 4;
            ctx.fillText(player.display_name || player.username, 0, -62);

            ctx.restore();
        }

        _drawAimingGuide(ctx) {
            const me = this._me();
            if (!me) return;
            const cx = me.x + me.facing * 4;
            const cy = (me.renderY !== undefined ? me.renderY : me.y) - 20;
            const rad = degToRad(this.angle);

            ctx.save();
            ctx.translate(cx, cy);

            // Angle sector wedge
            ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            if (me.facing >= 0) {
                ctx.arc(0, 0, 68, -rad, 0);
            } else {
                ctx.arc(0, 0, 68, Math.PI, Math.PI + rad);
            }
            ctx.closePath();
            ctx.fill();

            // Aim line + tip arrowhead
            const dirX = Math.cos(rad) * me.facing;
            const dirY = -Math.sin(rad);
            const len = 84;
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(dirX * len, dirY * len);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(dirX * len, dirY * len, 4.5, 0, Math.PI * 2);
            ctx.fill();

            // Angle text near reticle
            ctx.font = 'bold 13px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fef08a';
            ctx.fillText(Math.round(this.angle) + '°', dirX * (len + 18), dirY * (len + 18) + 4);

            ctx.restore();
        }

        _drawProjectiles(ctx) {
            if (!this.activeAnimations) return;
            for (const p of this.activeAnimations.projectiles) {
                if (!p.triggered || p.finished) continue;

                const scale = Number(p.data.scale || 1.0);
                const et = String(p.data.effect_type || 'NORMAL').toUpperCase();
                const shooterObj = (this.activeAnimations.sim && Number(this.activeAnimations.sim.shooter_id) === Number(this.players.host.user_id))
                    ? this.players.host
                    : this.players.guest;
                const isBossShot = Boolean(shooterObj && shooterObj.isBoss);
                const bMeta = isBossShot ? this._bossBulletMeta(shooterObj) : null;
                const wDef = isBossShot ? null : this._getActiveWeaponProfile(shooterObj);
                const wId = wDef ? wDef.id : 'cannon';
                const bulletSrc = bMeta ? bMeta.src : (wDef ? wDef.bulletSrc : null);
                const bulletImg = (bulletSrc && global.WeaponConfig) ? global.WeaponConfig.getSpriteImage(bulletSrc) : null;
                const trailRgba = bMeta ? bMeta.color : (et === 'TELEPORT'
                    ? '192, 132, 252'
                    : (et === 'FREEZE' ? '103, 232, 249' : (wId === 'staff' ? '56, 189, 248' : (scale > 1.2 ? '239, 68, 68' : '251, 146, 60'))));

                // Pixel trail
                for (let i = 0; i < p.trail.length; i++) {
                    const t = p.trail[i];
                    const ratio = (i + 1) / p.trail.length;
                    const trSize = Math.max(2, Math.round((2 + ratio * 4) * scale));
                    ctx.fillStyle = `rgba(${trailRgba}, ${ratio * 0.6})`;
                    ctx.fillRect(Math.round(t.x - trSize * 0.5), Math.round(t.y - trSize * 0.5), trSize, trSize);
                }

                // True Pixel Art Bullet Sprite
                if (bulletImg) {
                    const bSize = Math.round((bMeta ? 30 : 26) * scale);
                    ctx.save();
                    ctx.imageSmoothingEnabled = false;
                    ctx.translate(Math.round(p.curX), Math.round(p.curY));
                    let rot = ((p.rotationDeg || 0) * Math.PI) / 180;
                    if (bMeta) {
                        const tr = p.trail;
                        if (bMeta.align !== 'spin' && tr.length >= 2) {
                            const a = tr[tr.length - 2];
                            const b = tr[tr.length - 1];
                            const va = Math.atan2(b.y - a.y, b.x - a.x);
                            rot = va + (bMeta.align === 'up' ? Math.PI / 2 : Math.PI / 4);
                        } else {
                            rot = ((performance.now() / 1000) * 1.8) % (Math.PI * 2);
                        }
                    }
                    if (rot) ctx.rotate(rot);
                    ctx.drawImage(bulletImg, -Math.round(bSize * 0.5), -Math.round(bSize * 0.5), bSize, bSize);
                    ctx.restore();
                } else {
                    const strokeCol = et === 'TELEPORT' ? '#a855f7' : (et === 'FREEZE' ? '#06b6d4' : '#ef4444');
                    ctx.fillStyle = scale > 1.2 ? '#fef08a' : '#ffffff';
                    ctx.beginPath();
                    ctx.arc(p.curX, p.curY, 7 * scale, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.strokeStyle = strokeCol;
                    ctx.lineWidth = 2.5 * Math.min(1.6, scale);
                    ctx.stroke();
                }
            }
        }

        _drawEffects(ctx) {
            for (const s of this.shockwaves) {
                ctx.strokeStyle = `rgba(253, 224, 71, ${s.alpha})`;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
                ctx.stroke();
            }

            for (const p of this.particles) {
                ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;

            for (const ft of this.floatingTexts) {
                ctx.save();
                ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
                ctx.font = `900 ${ft.size}px system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.lineWidth = 4;
                ctx.strokeStyle = 'rgba(0,0,0,0.85)';
                ctx.strokeText(ft.text, ft.x, ft.y);
                ctx.fillStyle = ft.color;
                ctx.fillText(ft.text, ft.x, ft.y);
                ctx.restore();
            }
        }

        _drawHUD(ctx) {
            if (this.useHtmlHud) return;
            const host = this.players.host;
            const guest = this.players.guest;
            if (!host || !guest) return;

            // Top player cards (Host left, Guest right)
            this._drawPlayerCard(ctx, 20, 14, host, '#38bdf8', false);
            this._drawPlayerCard(ctx, CANVAS_WIDTH - 340, 14, guest, '#f43f5e', true);

            // Top center Wind + Turn + Delay comparison card
            ctx.save();
            ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(CANVAS_WIDTH / 2 - 140, 12, 280, 74, 12);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.font = 'bold 12px system-ui, sans-serif';
            ctx.fillStyle = '#94a3b8';
            ctx.fillText(`TURN ${this.turnNumber}  •  ${this.mode === 'sandbox' ? 'SANDBOX PvE' : 'ARENA PvP'}`, CANVAS_WIDTH / 2, 31);

            const windVal = (this.windSpeed * this.windDirection).toFixed(1);
            const arrow = this.windSpeed < 0.05 ? '•' : (this.windDirection >= 0 ? '→' : '←');
            ctx.font = 'bold 20px system-ui, sans-serif';
            ctx.fillStyle = this.windSpeed >= 2.5 ? '#fb923c' : '#e2e8f0';
            ctx.fillText(`WIND  ${arrow} ${Math.abs(Number(windVal)).toFixed(1)}`, CANVAS_WIDTH / 2, 57);

            ctx.font = '11px system-ui, sans-serif';
            ctx.fillStyle = '#cbd5e1';
            ctx.fillText(`Delay: ${host.delay} vs ${guest.delay}`, CANVAS_WIDTH / 2, 76);
            ctx.restore();

            if (!this.useHtmlHud) {
                // Mute button top-right below card
                const muteBox = { x: CANVAS_WIDTH - 92, y: 92, w: 72, h: 26 };
                ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
                ctx.beginPath();
                ctx.roundRect(muteBox.x, muteBox.y, muteBox.w, muteBox.h, 6);
                ctx.fill();
                ctx.font = 'bold 11px system-ui, sans-serif';
                ctx.fillStyle = '#e2e8f0';
                ctx.textAlign = 'center';
                ctx.fillText(SoundFX.muted ? 'SFX: OFF' : 'SFX: ON', muteBox.x + muteBox.w / 2, muteBox.y + 17);
                this.uiHitboxes.push({
                    x: muteBox.x,
                    y: muteBox.y,
                    w: muteBox.w,
                    h: muteBox.h,
                    onDown: () => { SoundFX.muted = !SoundFX.muted; },
                });

                // Bottom Control Deck
                this._drawControlDeck(ctx);
            }
        }

        _drawPlayerCard(ctx, x, y, player, color, alignRight) {
            const w = 320;
            const h = 68;
            const isTurn = this.status === 'active' && Number(this.currentTurnUserId) === Number(player.user_id);

            ctx.save();
            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.strokeStyle = isTurn ? '#facc15' : 'rgba(148, 163, 184, 0.3)';
            ctx.lineWidth = isTurn ? 2.5 : 1.5;
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, 12);
            ctx.fill();
            ctx.stroke();

            ctx.font = 'bold 14px system-ui, sans-serif';
            ctx.fillStyle = color;
            ctx.textAlign = alignRight ? 'right' : 'left';
            const nameX = alignRight ? x + w - 14 : x + 14;
            ctx.fillText(`${player.display_name || player.username} (Lv.${player.level || 1})`, nameX, y + 23);

            // HP Bar
            const barX = x + 14;
            const barY = y + 32;
            const barW = w - 28;
            const barH = 16;
            const pct = clamp(player.hp / Math.max(1, player.max_hp), 0, 1);

            ctx.fillStyle = '#1e293b';
            ctx.beginPath();
            ctx.roundRect(barX, barY, barW, barH, 6);
            ctx.fill();

            if (pct > 0) {
                ctx.fillStyle = pct > 0.45 ? '#22c55e' : (pct > 0.2 ? '#f59e0b' : '#ef4444');
                ctx.beginPath();
                ctx.roundRect(barX, barY, barW * pct, barH, 6);
                ctx.fill();
            }

            ctx.font = 'bold 11px system-ui, sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.fillText(`${player.hp} / ${player.max_hp} HP`, barX + barW / 2, barY + 12);

            ctx.font = '11px system-ui, sans-serif';
            ctx.fillStyle = '#94a3b8';
            ctx.textAlign = alignRight ? 'right' : 'left';
            ctx.fillText(`Delay: ${player.delay}${isTurn ? '  •  ACTIVE' : ''}`, nameX, y + 61);
            ctx.restore();
        }

        _drawControlDeck(ctx) {
            const me = this._me();
            if (!me) return;
            const canAct = this._isMyTurn() && !this.isAnimating && !this.isRequestPending;

            const deckX = 110;
            const deckY = CANVAS_HEIGHT - 98;
            const deckW = CANVAS_WIDTH - 220;
            const deckH = 84;

            ctx.save();
            ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(deckX, deckY, deckW, deckH, 14);
            ctx.fill();
            ctx.stroke();

            // 1. Angle & Move controls (Left cluster)
            ctx.fillStyle = '#facc15';
            ctx.font = 'bold 24px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`${Math.round(this.angle)}°`, deckX + 54, deckY + 38);
            ctx.font = '11px system-ui, sans-serif';
            ctx.fillStyle = '#94a3b8';
            ctx.fillText('ANGLE (↑/↓)', deckX + 54, deckY + 56);

            // Touch/mouse quick angle/move buttons
            const quickBtns = [
                { label: '◀', x: deckX + 102, y: deckY + 12, w: 30, h: 28, key: 'ArrowLeft', flag: '_touchLeft' },
                { label: '▶', x: deckX + 136, y: deckY + 12, w: 30, h: 28, key: 'ArrowRight', flag: '_touchRight' },
                { label: '▲', x: deckX + 102, y: deckY + 44, w: 30, h: 28, key: 'ArrowUp', flag: '_touchUp' },
                { label: '▼', x: deckX + 136, y: deckY + 44, w: 30, h: 28, key: 'ArrowDown', flag: '_touchDown' },
            ];
            for (const b of quickBtns) {
                ctx.fillStyle = 'rgba(51, 65, 85, 0.85)';
                ctx.beginPath();
                ctx.roundRect(b.x, b.y, b.w, b.h, 6);
                ctx.fill();
                ctx.fillStyle = '#e2e8f0';
                ctx.font = 'bold 12px sans-serif';
                ctx.fillText(b.label, b.x + b.w / 2, b.y + 18);
                this.uiHitboxes.push({
                    x: b.x,
                    y: b.y,
                    w: b.w,
                    h: b.h,
                    onDown: () => {
                        this.keys[b.key] = true;
                        this.keys[b.flag] = true;
                    },
                });
            }

            // 2. Skill buttons (Middle-Left)
            let sx = deckX + 184;
            for (const sk of SKILLS) {
                const selected = this.selectedSkill === sk.id;
                ctx.fillStyle = selected ? sk.color : 'rgba(30, 41, 59, 0.9)';
                ctx.strokeStyle = selected ? '#ffffff' : 'rgba(148,163,184,0.35)';
                ctx.lineWidth = selected ? 2 : 1;
                ctx.beginPath();
                ctx.roundRect(sx, deckY + 12, 62, 58, 8);
                ctx.fill();
                ctx.stroke();

                ctx.textAlign = 'center';
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 11px system-ui, sans-serif';
                ctx.fillText(`[${sk.key}] ${sk.label}`, sx + 31, deckY + 30);
                ctx.font = 'bold 12px system-ui, sans-serif';
                ctx.fillText(sk.short, sx + 31, deckY + 47);
                ctx.font = '10px system-ui, sans-serif';
                ctx.fillStyle = selected ? '#f8fafc' : '#94a3b8';
                ctx.fillText(`+${sk.delay}d`, sx + 31, deckY + 62);

                const skillId = sk.id;
                this.uiHitboxes.push({
                    x: sx,
                    y: deckY + 12,
                    w: 62,
                    h: 58,
                    onDown: () => {
                        if (!canAct || this.isCharging) return;
                        this.selectedSkill = skillId;
                        if (skillId === 'heal') this._executeShot(50);
                    },
                });
                sx += 68;
            }

            // 3. Power Bar + Previous Power Marker + Stamina Bar
            const pBarX = sx + 8;
            const pBarY = deckY + 16;
            const pBarW = deckX + deckW - 188 - pBarX;
            const pBarH = 26;

            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = 'rgba(148,163,184,0.4)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(pBarX, pBarY, pBarW, pBarH, 8);
            ctx.fill();
            ctx.stroke();

            // Active Power fill
            if (this.power > 0) {
                const pGrad = ctx.createLinearGradient(pBarX, 0, pBarX + pBarW, 0);
                pGrad.addColorStop(0, '#22c55e');
                pGrad.addColorStop(0.55, '#eab308');
                pGrad.addColorStop(1, '#ef4444');
                ctx.fillStyle = pGrad;
                ctx.beginPath();
                ctx.roundRect(pBarX + 2, pBarY + 2, (pBarW - 4) * (this.power / 100), pBarH - 4, 6);
                ctx.fill();
            }

            // Ruler ticks (25, 50, 75)
            ctx.strokeStyle = 'rgba(255,255,255,0.22)';
            ctx.lineWidth = 1;
            [0.25, 0.5, 0.75].forEach((tick) => {
                const tx = pBarX + pBarW * tick;
                ctx.beginPath();
                ctx.moveTo(tx, pBarY + 3);
                ctx.lineTo(tx, pBarY + pBarH - 3);
                ctx.stroke();
            });

            // Previous Power Marker
            if (this.prevPower !== null) {
                const markerX = pBarX + pBarW * (clamp(this.prevPower, 0, 100) / 100);
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(markerX, pBarY - 4);
                ctx.lineTo(markerX, pBarY + pBarH + 4);
                ctx.stroke();

                ctx.fillStyle = '#38bdf8';
                ctx.font = 'bold 10px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(Math.round(this.prevPower), markerX, pBarY - 6);
            }

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 12px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(
                this.isCharging ? `POWER: ${Math.round(this.power)}%` : 'HOLD SPACE TO FIRE',
                pBarX + pBarW / 2,
                pBarY + 17
            );

            // Stamina / Move bar underneath Power bar
            const movePct = clamp(1 - (me.move_used || 0) / MAX_MOVE_PER_TURN, 0, 1);
            const mBarY = deckY + 52;
            ctx.fillStyle = '#1e293b';
            ctx.beginPath();
            ctx.roundRect(pBarX, mBarY, pBarW, 14, 6);
            ctx.fill();
            if (movePct > 0) {
                ctx.fillStyle = '#0ea5e9';
                ctx.beginPath();
                ctx.roundRect(pBarX + 1, mBarY + 1, (pBarW - 2) * movePct, 12, 5);
                ctx.fill();
            }
            ctx.fillStyle = '#e2e8f0';
            ctx.font = '10px system-ui, sans-serif';
            ctx.fillText(`MOVE (A/D): ${Math.round(movePct * 100)}%`, pBarX + pBarW / 2, mBarY + 10.5);

            // 4. FIRE & SKIP buttons (Right cluster)
            const fireBox = { x: deckX + deckW - 172, y: deckY + 12, w: 96, h: 60 };
            ctx.fillStyle = canAct ? (this.isCharging ? '#dc2626' : '#f97316') : '#334155';
            ctx.beginPath();
            ctx.roundRect(fireBox.x, fireBox.y, fireBox.w, fireBox.h, 10);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 16px system-ui, sans-serif';
            ctx.fillText('FIRE', fireBox.x + fireBox.w / 2, fireBox.y + 34);
            ctx.font = '10px system-ui, sans-serif';
            ctx.fillText('HOLD', fireBox.x + fireBox.w / 2, fireBox.y + 50);

            this.uiHitboxes.push({
                x: fireBox.x,
                y: fireBox.y,
                w: fireBox.w,
                h: fireBox.h,
                onDown: () => {
                    if (!canAct) return;
                    if (this.selectedSkill === 'heal') {
                        this._executeShot(50);
                        return;
                    }
                    this.fireBtnHeld = true;
                    this.isCharging = true;
                    this.power = 0;
                    this.chargeDir = 1;
                },
            });

            const skipBox = { x: deckX + deckW - 68, y: deckY + 12, w: 56, h: 60 };
            ctx.fillStyle = canAct ? '#475569' : '#1e293b';
            ctx.beginPath();
            ctx.roundRect(skipBox.x, skipBox.y, skipBox.w, skipBox.h, 10);
            ctx.fill();
            ctx.fillStyle = '#e2e8f0';
            ctx.font = 'bold 12px system-ui, sans-serif';
            ctx.fillText('SKIP', skipBox.x + skipBox.w / 2, skipBox.y + 32);
            ctx.font = '10px system-ui, sans-serif';
            ctx.fillText('[P]', skipBox.x + skipBox.w / 2, skipBox.y + 48);

            this.uiHitboxes.push({
                x: skipBox.x,
                y: skipBox.y,
                w: skipBox.w,
                h: skipBox.h,
                onDown: () => {
                    if (canAct && !this.isCharging) this._executeSkip();
                },
            });

            ctx.restore();
        }

        _drawBanner(ctx, text, alpha) {
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(CANVAS_WIDTH / 2 - 210, 140, 420, 58, 14);
            ctx.fill();
            ctx.stroke();

            ctx.font = '900 28px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#facc15';
            ctx.fillText(text, CANVAS_WIDTH / 2, 179);
            ctx.restore();
        }

        _drawResultModal(ctx) {
            const me = this._me();
            const isWin = this._didMyTeamWin();

            ctx.save();
            ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
            ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

            const mw = 460;
            const mh = 270;
            const mx = CANVAS_WIDTH / 2 - mw / 2;
            const my = CANVAS_HEIGHT / 2 - mh / 2;

            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = isWin ? '#22c55e' : '#ef4444';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(mx, my, mw, mh, 18);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.font = '900 42px system-ui, sans-serif';
            ctx.fillStyle = isWin ? '#4ade80' : '#f87171';
            ctx.fillText(isWin ? 'VICTORY!' : 'DEFEAT', CANVAS_WIDTH / 2, my + 68);

            ctx.font = '15px system-ui, sans-serif';
            ctx.fillStyle = '#cbd5e1';
            const sub = this.mode === 'sandbox'
                ? `Turns: ${this.sandboxStats.turns}  •  Total Damage: ${this.sandboxStats.damageDealt}`
                : `Match Finished in ${this.turnNumber} turns`;
            ctx.fillText(sub, CANVAS_WIDTH / 2, my + 104);

            // Reward line
            let rewardText = '';
            if (this.mode === 'sandbox' && this.sandboxStats.rewardData) {
                const r = this.sandboxStats.rewardData;
                rewardText = `+${r.exp_gained} EXP  •  +${r.coins_gained} Coins${r.leveled_up ? '  (LEVEL UP!)' : ''}`;
            } else if (this.rewards && me && this.rewards[String(me.user_id)]) {
                const r = this.rewards[String(me.user_id)];
                rewardText = `+${r.exp_gained} EXP  •  +${r.coins_gained} Coins${r.leveled_up ? '  (LEVEL UP!)' : ''}`;
            }
            if (rewardText) {
                ctx.font = 'bold 16px system-ui, sans-serif';
                ctx.fillStyle = '#facc15';
                ctx.fillText(rewardText, CANVAS_WIDTH / 2, my + 142);
            }

            // Action Buttons
            if (this.mode === 'sandbox') {
                const retryBox = { x: mx + 44, y: my + 184, w: 175, h: 48 };
                ctx.fillStyle = '#22c55e';
                ctx.beginPath();
                ctx.roundRect(retryBox.x, retryBox.y, retryBox.w, retryBox.h, 10);
                ctx.fill();
                ctx.fillStyle = '#052e16';
                ctx.font = 'bold 16px system-ui, sans-serif';
                ctx.fillText('PLAY AGAIN', retryBox.x + retryBox.w / 2, retryBox.y + 30);
                this.uiHitboxes.push({
                    x: retryBox.x,
                    y: retryBox.y,
                    w: retryBox.w,
                    h: retryBox.h,
                    onDown: () => this.startSandbox({ mapId: this.mapId, difficulty: this.sandboxDifficulty }),
                });

                const lobbyBox = { x: mx + mw - 219, y: my + 184, w: 175, h: 48 };
                ctx.fillStyle = '#334155';
                ctx.beginPath();
                ctx.roundRect(lobbyBox.x, lobbyBox.y, lobbyBox.w, lobbyBox.h, 10);
                ctx.fill();
                ctx.fillStyle = '#f8fafc';
                ctx.fillText('BACK TO LOBBY', lobbyBox.x + lobbyBox.w / 2, lobbyBox.y + 30);
                this.uiHitboxes.push({
                    x: lobbyBox.x,
                    y: lobbyBox.y,
                    w: lobbyBox.w,
                    h: lobbyBox.h,
                    onDown: () => {
                        if (typeof global.stopBattle === 'function') global.stopBattle();
                        if (typeof global.showScreen === 'function') global.showScreen('screen-lobby');
                        if (typeof global.refreshCharacterHUD === 'function') global.refreshCharacterHUD();
                    },
                });
            } else {
                const lobbyBox = { x: CANVAS_WIDTH / 2 - 110, y: my + 184, w: 220, h: 48 };
                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.roundRect(lobbyBox.x, lobbyBox.y, lobbyBox.w, lobbyBox.h, 10);
                ctx.fill();
                ctx.fillStyle = '#082f49';
                ctx.font = 'bold 16px system-ui, sans-serif';
                ctx.fillText('RETURN TO LOBBY', lobbyBox.x + lobbyBox.w / 2, lobbyBox.y + 30);
                this.uiHitboxes.push({
                    x: lobbyBox.x,
                    y: lobbyBox.y,
                    w: lobbyBox.w,
                    h: lobbyBox.h,
                    onDown: () => {
                        if (typeof global.stopBattle === 'function') global.stopBattle();
                        if (typeof global.showScreen === 'function') global.showScreen('screen-lobby');
                        if (typeof global.refreshCharacterHUD === 'function') global.refreshCharacterHUD();
                    },
                });
            }

            ctx.restore();
        }

        _syncHtmlHud() {
            const pEl = document.getElementById('hud-current-player');
            const dEl = document.getElementById('hud-delays');
            const wEl = document.getElementById('wind-value');
            const aEl = document.getElementById('hud-angle-val');
            const pwEl = document.getElementById('hud-power-val');
            const pwFill = document.getElementById('power-bar-fill');
            const host = this.players.host;
            const guest = this.players.guest;
            if (pEl && host && guest) {
                const activeP = Number(this.currentTurnUserId) === Number(host.user_id) ? host : guest;
                pEl.textContent = activeP.display_name || activeP.username || '---';
            }
            if (dEl && host && guest) {
                dEl.textContent = `P1: ${host.delay || 0} | P2: ${guest.delay || 0}`;
            }
            if (wEl) {
                const dir = this.windSpeed < 0.05 ? '=' : (this.windDirection >= 0 ? '→' : '←');
                wEl.textContent = `${dir} ${Number(this.windSpeed || 0).toFixed(1)}`;
            }
            if (aEl) aEl.textContent = `${Math.round(this.angle)}°`;
            const pct = Math.round(this.power);
            if (pwEl) pwEl.textContent = `${pct}%`;
            if (pwFill) pwFill.style.width = `${pct}%`;

            // Sync Mana, Rage, and 8-Skill Bar Buttons
            const me = this._me();
            if (me && me.skillRuntime) {
                const rt = me.skillRuntime;
                const manaCur = Math.round(rt.currentMana || 0);
                const manaMax = Math.max(1, rt.maxMana || 100);
                const rageCur = Math.round(rt.currentRage || 0);
                const rageMax = Math.max(1, rt.maxRage || 100);

                const manaFill = document.getElementById('hud-mana-fill');
                const manaText = document.getElementById('hud-mana-text');
                const rageFill = document.getElementById('hud-rage-fill');
                const rageText = document.getElementById('hud-rage-text');
                if (manaFill) manaFill.style.width = `${Math.min(100, (manaCur / manaMax) * 100)}%`;
                if (manaText) manaText.textContent = `${manaCur}/${manaMax}`;
                if (rageFill) rageFill.style.width = `${Math.min(100, (rageCur / rageMax) * 100)}%`;
                if (rageText) rageText.textContent = `${rageCur}/${rageMax}`;

                if (global.SkillConfig && Array.isArray(global.SkillConfig.SKILLS)) {
                    const playerCtx = {
                        isMyTurn: this._isMyTurn(),
                        isFiring: this.isCharging || this.isAnimating || this.isRequestPending,
                        skillRuntime: rt,
                    };
                    global.SkillConfig.SKILLS.forEach((sk) => {
                        if (sk.category === 'PET') return;
                        const btn = document.getElementById(`skill-btn-${sk.id}`);
                        if (!btn) return;
                        const st = rt.skills[sk.id] || { usedCount: 0, currentCooldown: 0, usedThisTurn: false };
                        const check = global.SkillConfig.canUseSkill(playerCtx, sk);

                        btn.classList.toggle('active', Boolean(st.usedThisTurn));
                        btn.classList.toggle('disabled', !check.ok && !st.usedThisTurn);
                        btn.disabled = !check.ok && !st.usedThisTurn;

                        const cdEl = btn.querySelector('.skill-cd-overlay');
                        if (cdEl) {
                            if (st.currentCooldown > 0) {
                                cdEl.textContent = String(st.currentCooldown);
                                cdEl.style.display = 'flex';
                            } else {
                                cdEl.style.display = 'none';
                            }
                        }

                        const quotaEl = btn.querySelector('.skill-quota-badge');
                        if (quotaEl && sk.maxUsesPerMatch !== null) {
                            const left = Math.max(0, sk.maxUsesPerMatch - st.usedCount);
                            quotaEl.textContent = left <= 0 ? 'หมด' : `${left}/${sk.maxUsesPerMatch}`;
                            quotaEl.classList.toggle('empty', left <= 0);
                            btn.classList.toggle('exhausted', left <= 0);
                        }
                    });

                    const petBtn = document.getElementById('skill-btn-pet');
                    if (petBtn) {
                        const petSkillId = this._activePetSkillId(me);
                        const petSt = petSkillId && rt.skills[petSkillId] ? rt.skills[petSkillId] : { usedCount: 0, currentCooldown: 0, usedThisTurn: false };
                        const petSk = petSkillId ? (global.SkillConfig.SKILL_MAP[petSkillId] || null) : null;
                        const petCheck = petSk ? global.SkillConfig.canUseSkill(playerCtx, petSk) : { ok: false };
                        petBtn.style.display = petSkillId ? '' : 'none';
                        petBtn.classList.toggle('active', Boolean(petSt.usedThisTurn));
                        petBtn.classList.toggle('disabled', !petCheck.ok && !petSt.usedThisTurn);
                        petBtn.disabled = !petCheck.ok && !petSt.usedThisTurn;
                        const cdEl = petBtn.querySelector('.skill-cd-overlay');
                        if (cdEl) {
                            if (petSt.currentCooldown > 0) {
                                cdEl.textContent = String(petSt.currentCooldown);
                                cdEl.style.display = 'flex';
                            } else {
                                cdEl.style.display = 'none';
                            }
                        }
                        const labelEl = petBtn.querySelector('.skill-pet-label');
                        if (labelEl && petSk) labelEl.textContent = petSk.shortName;
                    }
                }
            }

            if (global.BattleProps && typeof global.BattleProps.render === 'function') {
                global.BattleProps.render();
            }

            // --- Battle HUD v2 sync: player card, target card, wind colors, deck energy ---
            {
                const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
                const myTurn = this._isMyTurn();
                const activePill = document.getElementById('hud-active-pill');
                if (activePill) activePill.style.display = myTurn ? '' : 'none';
                const topHpFill = document.getElementById('hud-top-hp-fill');
                const topHpText = document.getElementById('hud-top-hp-text');
                if (me && topHpFill && topHpText) {
                    const mh = Math.max(1, Number(me.max_hp) || 1);
                    topHpFill.style.width = `${clamp((Number(me.hp) || 0) / mh, 0, 1) * 100}%`;
                    topHpText.textContent = `${fmt(me.hp)} / ${fmt(mh)} HP`;
                }
                const topDelay = document.getElementById('hud-top-delay');
                if (topDelay && me) topDelay.textContent = `Delay: ${Math.round(Number(me.delay) || 0)}`;
                const nameEl = document.getElementById('hud-avatar-name');
                if (nameEl && me) nameEl.textContent = me.display_name || me.username || 'Hero';
                const lvEl = document.getElementById('hud-avatar-vip');
                if (lvEl && me) lvEl.textContent = `Lv.${me.level || 1}`;

                const targetName = document.getElementById('hud-target-name');
                const targetHpFill = document.getElementById('hud-target-hp-fill');
                const targetHpText = document.getElementById('hud-target-hp-text');
                const targetDelay = document.getElementById('hud-target-delay');
                const targetSprite = document.getElementById('hud-target-sprite');
                const foe = (!this.dungeonMode && guest && guest !== me) ? guest
                    : (this.dungeonMode && Array.isArray(this.dungeonEnemies)
                        ? (this.dungeonEnemies.find((e) => e.hp > 0) || this.dungeonEnemies[0] || null) : guest);
                if (foe) {
                    if (targetName) targetName.textContent = foe.display_name || foe.username || 'เป้าหมาย';
                    if (targetHpFill && targetHpText) {
                        const fh = Math.max(1, Number(foe.max_hp) || 1);
                        targetHpFill.style.width = `${clamp((Number(foe.hp) || 0) / fh, 0, 1) * 100}%`;
                        targetHpText.textContent = `${fmt(foe.hp)} / ${fmt(fh)} HP`;
                    }
                    if (targetDelay) targetDelay.textContent = `Delay: ${Math.round(Number(foe.delay) || 0)}`;
                    if (targetSprite) {
                        const src = foe.dungeonSprite || '';
                        if (src && targetSprite.getAttribute('data-src') !== src) {
                            targetSprite.setAttribute('data-src', src);
                            targetSprite.src = src;
                        }
                    }
                }
                const windArrow = document.getElementById('hud-wind-arrow');
                const windVal = document.getElementById('wind-value');
                const helping = Number(this.windSpeed || 0) >= 0.05 && Number(this.windDirection || 0) >= 0;
                if (windArrow) { windArrow.textContent = helping ? '\u25B8' : '\u25C0'; windArrow.classList.toggle('wind-help', helping); }
                if (windVal) windVal.classList.toggle('wind-help', helping);
                const deckFill = document.getElementById('hud-deck-energy-fill');
                const deckText = document.getElementById('hud-deck-energy-text');
                if (me && me.skillRuntime) {
                    const cur = Math.round(me.skillRuntime.currentMana || 0);
                    const mx = Math.max(1, me.skillRuntime.maxMana || 100);
                    if (deckFill) deckFill.style.width = `${Math.min(100, (cur / mx) * 100)}%`;
                    if (deckText) deckText.textContent = `Energy ${cur}/${mx}`;
                }
                const needle = document.getElementById('hud-angle-needle');
                if (needle) needle.setAttribute('transform', `rotate(${-Number(this.angle || 0)} 50 82)`);
                const lastWindEl = document.getElementById('hud-last-wind');
                if (lastWindEl && this.prevWindSpeed !== null && this.prevWindSpeed !== undefined) {
                    const pd = this.prevWindDir >= 0 ? '\u25B8' : '\u25C0';
                    lastWindEl.textContent = `เทิร์นก่อน: ${pd} ${Number(this.prevWindSpeed || 0).toFixed(1)}`;
                }
                const lvBadge = document.getElementById('hud-lv-badge');
                if (lvBadge && me) lvBadge.textContent = `Lv.${me.level || 1}`;
                const timerEl = document.getElementById('hud-timer');
                if (timerEl && this.turnDeadline) {
                    const remain = Math.max(0, Math.ceil((this.turnDeadline - Date.now()) / 1000));
                    timerEl.textContent = String(remain);
                    timerEl.classList.toggle('timer-low', remain < 5 && remain > 0);
                }
                const lastMarker = document.getElementById('power-bar-last-marker');
                if (lastMarker && this.prevPower !== null && this.prevPower !== undefined) {
                    lastMarker.style.left = `${clamp(Number(this.prevPower) || 0, 0, 100)}%`;
                }
                const powBtn = document.getElementById('skill-btn-pow_ultimate');
                if (powBtn && me && me.skillRuntime) {
                    const rCur = Math.round(me.skillRuntime.currentRage || 0);
                    const rMax = Math.max(1, me.skillRuntime.maxRage || 100);
                    powBtn.classList.toggle('pow-ready', rCur >= rMax);
                }
            }

            const mm = document.getElementById('canvas-minimap');
            if (mm && this.terrainCanvas) {
                const mctx = mm.getContext('2d');
                if (mctx) {
                    mctx.clearRect(0, 0, mm.width, mm.height);
                    mctx.drawImage(this.terrainCanvas, 0, 0, mm.width, mm.height);
                    if (host) {
                        mctx.fillStyle = '#38bdf8';
                        mctx.fillRect((host.x / CANVAS_WIDTH) * mm.width - 3, (host.y / CANVAS_HEIGHT) * mm.height - 5, 6, 6);
                    }
                    if (guest) {
                        mctx.fillStyle = '#f43f5e';
                        mctx.fillRect((guest.x / CANVAS_WIDTH) * mm.width - 3, (guest.y / CANVAS_HEIGHT) * mm.height - 5, 6, 6);
                    }
                }
            }
        }
    }

    // Export & Auto-bootstrap on DOMContentLoaded
    global.BoomZGameEngine = BoomZGameEngine;
    global.BoomZPhysics = {
        CANVAS_WIDTH,
        CANVAS_HEIGHT,
        PITFALL_Y,
        MAX_MOVE_PER_TURN,
        MAX_CLIMB_HEIGHT,
        POWER_MULTIPLIER,
        GRAVITY,
        WIND_MULTIPLIER,
        SIM_DT,
        normalizeMapId,
        getTerrainHeight,
        isSolid,
        findGroundY,
    };

    function bindBattleDomControls() {
        const fireBtn = document.getElementById('btn-giant-fire');
        if (fireBtn && !fireBtn.dataset.bound) {
            fireBtn.dataset.bound = '1';
            const startCharge = (e) => {
                e.preventDefault();
                const eng = global.BoomZGame;
                if (!eng || eng.status !== 'active' || !eng._isMyTurn() || eng.isAnimating || eng.isRequestPending) return;
                eng.fireBtnHeld = true;
                eng.isCharging = true;
                eng.power = 0;
                eng.chargeDir = 1;
            };
            const endCharge = () => {
                const eng = global.BoomZGame;
                if (!eng || !eng.fireBtnHeld) return;
                eng.fireBtnHeld = false;
                if (eng.isCharging) {
                    eng.isCharging = false;
                    eng._executeShot(Math.max(1, eng.power));
                }
            };
            fireBtn.addEventListener('pointerdown', startCharge);
            global.addEventListener('pointerup', endCharge);
        }

        document.querySelectorAll('#mobile-controls [data-ctrl]').forEach((btn) => {
            if (btn.dataset.bound) return;
            btn.dataset.bound = '1';
            const dir = btn.dataset.ctrl;
            const keyMap = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
            const code = keyMap[dir];
            if (!code) return;
            btn.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                if (global.BoomZGame) global.BoomZGame.keys[code] = true;
            });
            const release = () => {
                if (global.BoomZGame) {
                    global.BoomZGame.keys[code] = false;
                    if (dir === 'left' || dir === 'right') global.BoomZGame._scheduleDebouncedMove();
                }
            };
            btn.addEventListener('pointerup', release);
            btn.addEventListener('pointerleave', release);
        });
    }

    global.closeBattleUnitInspect = function () {
        const m = document.getElementById('modal-battle-inspect');
        if (!m) return;
        m.classList.remove('show', 'active');
        m.setAttribute('aria-hidden', 'true');
        m.style.display = 'none';
    };

    global.toggleBattleHudInfo = function () {
        const box = document.getElementById('hud-info-box');
        if (box) box.classList.toggle('collapsed');
    };

    global.startDungeonBattle = function (dungeon, difficulty, character = {}, equipped = {}, allies = []) {
        if (global.BoomZGame && typeof global.BoomZGame.destroy === 'function') {
            global.BoomZGame.destroy();
        }
        const ds = global.DungeonDataStore;
        const themeObj = (ds && ds.TERRAIN_THEMES[dungeon.theme]) || { mapId: 'green_valley' };
        const st = (global.LobbyState && global.LobbyState.stats) || {};
        const teamAllies = (Array.isArray(allies) ? allies : []).slice(0, 3).filter((a) => a && a.name);
        const engine = new BoomZGameEngine({
            mode: 'sandbox',
            mapId: themeObj.mapId,
            difficulty: difficulty || 'normal',
            userId: Number(character.user_id || character.id || 1),
            playerStats: {
                user_id: Number(character.user_id || character.id || 1),
                username: character.name || 'Hero',
                display_name: character.name || 'Hero',
                skin_color: character.skin_color || '#f1c27d',
                hair_color: character.hair_color || '#3b2f2f',
                hair_style: Number(character.hair_style || 1),
                gender: character.gender || 'male',
                class_type: character.class_type || 'gunner',
                fashion_body: character.fashion_body || null,
                fashion_head: character.fashion_head || null,
                fashion_weapon: character.fashion_weapon || null,
                equipped: equipped || {},
                level: Number(character.level || 1),
                max_hp: Number(st.total_hp || st.hp || character.hp || 1200),
                atk: Number(st.total_atk || st.atk || character.atk || 120),
                def: Number(st.total_def || st.def || character.def || 60),
                agi: Number(st.total_agi || st.agi || character.agi || 35),
                luck: Number(st.total_luk || st.luk || character.luk || 25),
                crit_rate: Number(st.crit_rate || st.crit || 10),
                dodge_rate: Number(st.dodge_rate || 5),
                lifesteal: Number(st.lifesteal_rate || 0),
                deployed_pet: (global.LobbyState && (global.LobbyState.activePet || global.LobbyState.deployed_pet)) || (st && st.active_pet ? {
                    id: st.active_pet.id,
                    pet_code: st.active_pet.code,
                    code: st.active_pet.code,
                    nickname: st.active_pet.nickname,
                    level: st.active_pet.pet_level,
                    evolution_stage: st.active_pet.evolution_stage,
                    stars: st.active_pet.stars,
                    is_deployed: st.active_pet.is_deployed,
                } : null),
            },
        });
        global.BoomZGame = engine;
        engine._victoryBgmPlayed = false;
        engine._setupCanvas();
        if (dungeon.stageBg && global.WeaponConfig) global.WeaponConfig.getSpriteImage(dungeon.stageBg);
        engine._initAtmosphere();
        engine._bindEvents();
        engine.startSandbox({
            mapId: themeObj.mapId,
            difficulty: difficulty || 'normal',
            playerStats: engine.options.playerStats,
            dungeonMode: {
                dungeon,
                difficulty: difficulty || 'normal',
                waveIndex: 0,
                totalWaves: (dungeon.waves || []).length,
                bossSummoned: false,
                stickyPlayer: false,
                manaDrainPending: 0,
                allies: teamAllies,
            },
        });
        engine._spawnDungeonWave(0);
        engine._ensureDungeonAllies();
        engine.lastFrameTime = performance.now();
        engine.rafId = requestAnimationFrame(engine._loop);
        bindBattleDomControls();
        if (typeof global.AudioEngine !== 'undefined') global.AudioEngine.playBGM('battle');
    };

    global.startTeamBattle = function (opts = {}) {
        if (global.BoomZGame && typeof global.BoomZGame.destroy === 'function') {
            global.BoomZGame.destroy();
        }
        const redTeam = Array.isArray(opts.redTeam) ? opts.redTeam : (opts.teams && opts.teams.red) || [];
        const blueTeam = Array.isArray(opts.blueTeam) ? opts.blueTeam : (opts.teams && opts.teams.blue) || [];
        const myChar = (global.LobbyState && global.LobbyState.character) || {};
        const myEq = (global.LobbyState && global.LobbyState.equipped) || {};
        const myId = Number(opts.myId || opts.myUserId || myChar.id || myChar.user_id || 1);

        const inBlue = blueTeam.some((u) => Number(u.char_id || u.user_id || u.id) === myId || u.is_me);
        const myTeamKey = inBlue ? 'blue' : 'red';
        const enemyTeamKey = inBlue ? 'red' : 'blue';
        const myTeamList = inBlue ? blueTeam : redTeam;
        const enemyTeamList = inBlue ? redTeam : blueTeam;

        const allies = myTeamList
            .filter((u) => !(Number(u.char_id || u.user_id || u.id) === myId || u.is_me))
            .slice(0, 3)
            .map((u, idx) => ({
                name: u.name || u.display_name || ('Ally ' + (idx + 1)),
                level: Number(u.level || myChar.level || 1),
                class_type: u.class_type || 'gunner',
                fc: Number(u.combat_power || u.fc || 15000),
                is_bot: Boolean(u.is_bot !== false),
            }));

        const mapId = normalizeMapId(opts.mapId || 'green_valley');
        const st = (global.LobbyState && global.LobbyState.stats) || {};
        const engine = new BoomZGameEngine({
            mode: 'sandbox',
            mapId,
            difficulty: 'normal',
            userId: Number(myChar.user_id || myChar.id || myId || 1),
            playerStats: {
                user_id: Number(myChar.user_id || myChar.id || myId || 1),
                username: myChar.name || 'Hero',
                display_name: myChar.name || 'Hero',
                skin_color: myChar.skin_color || '#f1c27d',
                hair_color: myChar.hair_color || '#3b2f2f',
                hair_style: Number(myChar.hair_style || 1),
                gender: myChar.gender || 'male',
                class_type: myChar.class_type || 'gunner',
                equipped: myEq || {},
                level: Number(myChar.level || 1),
                max_hp: Number(st.total_hp || st.hp || myChar.hp || 1800),
                atk: Number(st.total_atk || st.atk || myChar.atk || 160),
                def: Number(st.total_def || st.def || myChar.def || 80),
                agi: Number(st.total_agi || st.agi || myChar.agi || 40),
                luck: Number(st.total_luk || st.luk || myChar.luk || 25),
                crit_rate: Number(st.crit_rate || st.crit || 12),
                dodge_rate: Number(st.dodge_rate || 5),
                lifesteal: Number(st.lifesteal_rate || 0),
            },
        });
        global.BoomZGame = engine;
        engine._victoryBgmPlayed = false;
        engine._teamBattleMeta = { myTeamKey, enemyTeamKey, onMatchEnd: opts.onMatchEnd || null, mode: opts.mode || '2v2' };
        engine._setupCanvas();
        engine._initAtmosphere();
        engine._bindEvents();
        engine.startSandbox({
            mapId,
            difficulty: 'normal',
            playerStats: engine.options.playerStats,
            dungeonMode: {
                dungeon: {
                    id: 'team_battle_' + (opts.mode || '2v2'),
                    name: 'Team Battle (' + String(opts.mode || '2v2').toUpperCase() + ')',
                    waves: [{ wave: 1, enemies: [] }],
                },
                difficulty: 'normal',
                waveIndex: 0,
                totalWaves: 1,
                bossSummoned: false,
                stickyPlayer: false,
                manaDrainPending: 0,
                isTeamBattle: true,
                allies,
            },
        });

        // Spawn opposing team fighters on the right side of the battlefield
        const oppList = enemyTeamList.length ? enemyTeamList : [{ name: 'AI Rival', level: Number(myChar.level || 1), class_type: 'warrior', combat_power: 15000 }];
        const baseX = CANVAS_WIDTH - 140;
        const stepX = oppList.length > 1 ? Math.min(110, Math.floor(340 / oppList.length)) : 0;
        engine.dungeonEnemies = oppList.slice(0, 4).map((opp, idx) => {
            const ex = Math.max(CANVAS_WIDTH * 0.56, baseX - idx * stepX);
            const ey = getTerrainHeight(mapId, ex);
            const lv = Math.max(1, Number(opp.level || myChar.level || 1));
            const fc = Math.max(5000, Number(opp.combat_power || opp.fc || lv * 5000));
            const maxHp = Math.max(1200, Math.round(Number(engine.players.host.max_hp || 2000) * (0.82 + (idx % 2) * 0.12)));
            const atk = Math.max(90, Math.round(Number(engine.players.host.atk || 150) * 0.85));
            const def = Math.max(40, Math.round(Number(engine.players.host.def || 70) * 0.85));
            return {
                user_id: 9000 + idx,
                role: 'guest',
                username: opp.name || ('Rival ' + (idx + 1)),
                display_name: opp.name || ('Rival ' + (idx + 1)),
                level: lv,
                skin_color: opp.skin_color || '#f1c27d',
                hair_color: opp.hair_color || '#1e1b18',
                hair_style: Number(opp.hair_style || ((idx % 5) + 1)),
                gender: opp.gender || 'male',
                class_type: opp.class_type || 'warrior',
                fashion_body: opp.fashion_body || null,
                fashion_head: opp.fashion_head || null,
                fashion_weapon: opp.fashion_weapon || 'cannon',
                equipped: opp.equipped || {},
                x: ex,
                y: ey,
                facing: -1,
                hp: maxHp,
                max_hp: maxHp,
                atk,
                def,
                agi: Math.max(20, 22 + lv),
                luck: 20,
                crit_rate: 10,
                dodge_rate: 5,
                delay: 900 + idx * 45,
                is_bot: true,
                combat_power: fc,
                skillRuntime: global.SkillConfig ? global.SkillConfig.createUnitRuntime() : null,
            };
        });
        engine._syncDungeonPrimaryGuest();
        engine._ensureDungeonAllies();
        engine.lastFrameTime = performance.now();
        engine.rafId = requestAnimationFrame(engine._loop);
        bindBattleDomControls();
        if (typeof global.AudioEngine !== 'undefined') global.AudioEngine.playBGM('battle');
    };

    global.startSandboxBattle = function (character = {}, equipped = {}) {
        if (global.BoomZGame && typeof global.BoomZGame.destroy === 'function') {
            global.BoomZGame.destroy();
        }
        const st = (global.LobbyState && global.LobbyState.stats) || {};
        const engine = new BoomZGameEngine({
            mode: 'sandbox',
            mapId: 'green_valley',
            difficulty: 'normal',
            userId: Number(character.user_id || character.id || 1),
            playerStats: {
                user_id: Number(character.user_id || character.id || 1),
                username: character.name || 'Hero',
                display_name: character.name || 'Hero',
                skin_color: character.skin_color || '#f1c27d',
                hair_color: character.hair_color || '#3b2f2f',
                hair_style: Number(character.hair_style || 1),
                gender: character.gender || 'male',
                class_type: character.class_type || 'gunner',
                fashion_body: character.fashion_body || null,
                fashion_head: character.fashion_head || null,
                fashion_weapon: character.fashion_weapon || null,
                equipped: equipped || {},
                level: Number(character.level || 1),
                max_hp: Number(st.total_hp || st.hp || character.hp || 1200),
                atk: Number(st.total_atk || st.atk || character.atk || 120),
                def: Number(st.total_def || st.def || character.def || 60),
                agi: Number(st.total_agi || st.agi || character.agi || 35),
                luck: Number(st.total_luk || st.luk || character.luk || 25),
                crit_rate: Number(st.crit_rate || st.crit || 10),
                dodge_rate: Number(st.dodge_rate || 5),
                lifesteal: Number(st.lifesteal_rate || 0),
                deployed_pet: (global.LobbyState && (global.LobbyState.activePet || global.LobbyState.deployed_pet)) || (st && st.active_pet ? {
                    id: st.active_pet.id,
                    pet_code: st.active_pet.code,
                    code: st.active_pet.code,
                    nickname: st.active_pet.nickname,
                    level: st.active_pet.pet_level,
                    evolution_stage: st.active_pet.evolution_stage,
                    stars: st.active_pet.stars,
                    is_deployed: st.active_pet.is_deployed,
                } : null),
            },
        });
        global.BoomZGame = engine;
        engine._victoryBgmPlayed = false;
        engine._setupCanvas();
        engine._initAtmosphere();
        engine._bindEvents();
        engine.startSandbox({ mapId: 'green_valley', difficulty: 'normal', playerStats: engine.options.playerStats });
        engine.lastFrameTime = performance.now();
        engine.rafId = requestAnimationFrame(engine._loop);
        bindBattleDomControls();
        if (typeof global.AudioEngine !== 'undefined') global.AudioEngine.playBGM('battle');
    };

    global.startPvPMatch = function (roomData = {}) {
        if (global.BoomZGame && typeof global.BoomZGame.destroy === 'function') {
            global.BoomZGame.destroy();
        }
        const me = (global.LobbyState && global.LobbyState.character) || {};
        const engine = new BoomZGameEngine({
            mode: 'pvp',
            roomId: roomData.id || null,
            sessionId: roomData.session_id || null,
            mapId: roomData.map_id || roomData.map || 'green_valley',
            userId: Number(me.user_id || 0),
        });
        global.BoomZGame = engine;
        engine._victoryBgmPlayed = false;
        engine.init();
        bindBattleDomControls();
        if (typeof global.AudioEngine !== 'undefined') global.AudioEngine.playBGM('battle');
    };

    global.activateBattleSkill = function (skillId) {
        const eng = global.BoomZGame;
        if (!eng) return false;
        return eng.activateBattleSkill(skillId);
    };

    global.setBattleSkill = function (skillKey) {
        const eng = global.BoomZGame;
        if (!eng) return false;
        return eng.activateBattleSkill(skillKey);
    };

    global.skipBattleTurn = function () {
        const eng = global.BoomZGame;
        if (!eng || eng.status !== 'active' || !eng._isMyTurn() || eng.isAnimating || eng.isRequestPending || eng.isCharging) return;
        eng._executeSkip();
    };

    global.toggleBattleSfx = function () {
        SoundFX.muted = !SoundFX.muted;
        const btn = document.getElementById('btn-battle-sfx');
        if (btn) btn.textContent = SoundFX.muted ? 'SFX: OFF' : 'SFX: ON';
    };

    global.stopBattle = function () {
        if (global.BoomZGame && typeof global.BoomZGame.destroy === 'function') {
            global.BoomZGame.destroy();
            global.BoomZGame = null;
        }
    };

    function autoStart() {
        if (global.BOOMZ_NO_AUTO_INIT || document.getElementById('screen-lobby')) return;
        const cfg = global.GAME_CONFIG || {};
        const engine = new BoomZGameEngine(cfg);
        global.BoomZGame = engine;
        engine.init();
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', autoStart);
        } else {
            autoStart();
        }
    }
})(typeof window !== 'undefined' ? window : globalThis);
