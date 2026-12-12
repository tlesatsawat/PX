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
    const MAX_CLIMB_HEIGHT = 25;
    const BOT_MAX_STEP_CLIMB = 45;
    const MAX_LUK = 1000;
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

    // Full vertical terrain scan: pulls buried units up to surface or drops mid-air units onto ground
    function getGroundY(mapId, x, currentY, carves) {
        const ix = Math.max(0, Math.min(CANVAS_WIDTH - 1, Math.round(x)));
        const yCur = Math.max(0, Math.min(CANVAS_HEIGHT - 1, Math.round(currentY)));

        if (isSolid(mapId, ix, yCur - 2, carves)) {
            for (let y = yCur; y >= 40; y--) {
                if (!isSolid(mapId, ix, y - 1, carves)) {
                    return y;
                }
            }
        }
        for (let scanY = Math.max(0, yCur - 4); scanY < CANVAS_HEIGHT; scanY++) {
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
            this.mode = options.mode || 'pvp'; // 'pvp' | 'sandbox' | 'team'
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
            this.prevWindSpeed = 0;
            this.prevWindDirection = 1;
            this.turnStartMs = performance.now();
            this._lastHudTurnId = null;
            this._lastAvatarHudMs = 0;
            this.battleLogLines = [];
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
            this.scorchMarks = [];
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
            this.dungeonLootResult = null;
            this.dungeonEnemies = [];
            this.teamMode = options.teamMode || null; // 'team' | 'guild_war' | null
            this.teamUnits = [];
            this.energyOrbs = [];
            this.battleRoomId = options.battleRoomId || null;
            this.battleRoomCode = options.roomCode || null;
            this.lastActionId = 0;
            this.teamPollTimer = null;
            this.onTeamMatchEnd = typeof options.onMatchEnd === 'function' ? options.onMatchEnd : null;
            this.ghostSpriteImg = null;
            if (typeof Image !== 'undefined') {
                this.ghostSpriteImg = new Image();
                this.ghostSpriteImg.src = 'assets/sprites/ghost_spirit.png?v=1';
            }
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
            canvas.style.display = 'block';
            canvas.style.width = '100%';
            canvas.style.height = '100%';
            if (!canvas.style.touchAction) {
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
            if (this.teamPollTimer) clearInterval(this.teamPollTimer);
            if (this._exitPollTimer) clearInterval(this._exitPollTimer);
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

            // Replay all existing terrain craters (skipped when terrain is locked in Boss/PVE/Dungeon)
            if (!this._isTerrainIndestructible()) {
                for (let i = 0; i < this.carves.length; i++) {
                    const c = this.carves[i];
                    this._carveTerrainCircle(c.x, c.y, c.r);
                }
            }
        }

        _isTerrainIndestructible() {
            return (
                this.mode === 'sandbox' ||
                this.mode === 'dungeon' ||
                this.mode === 'pve' ||
                Boolean(this.dungeonMode) ||
                (Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.some((e) => e && e.isBoss))
            );
        }

        _carveTerrainCircle(cx, cy, radius) {
            if (!radius || radius <= 0) return;
            if (this._isTerrainIndestructible()) {
                return;
            }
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

            // Ghost Mode free-flight controls to collect sky Energy Orbs
            if (me.isGhost) {
                let gx = 0; let gy = 0;
                if (this.keys.ArrowLeft || this.keys.KeyA) gx -= 1;
                if (this.keys.ArrowRight || this.keys.KeyD) gx += 1;
                if (this.keys.ArrowUp || this.keys.KeyW) gy -= 1;
                if (this.keys.ArrowDown || this.keys.KeyS) gy += 1;
                if ((gx !== 0 || gy !== 0) && (me.ghostMoveUsed || 0) < 460) {
                    const len = Math.hypot(gx, gy);
                    const step = Math.min(460 - (me.ghostMoveUsed || 0), 185 * dt);
                    me.x = clamp(me.x + (gx / len) * step, 40, CANVAS_WIDTH - 40);
                    me.y = clamp(me.y + (gy / len) * step, 80, 540);
                    me.renderY = me.y;
                    if (gx !== 0) me.facing = gx > 0 ? 1 : -1;
                    me.ghostMoveUsed = (me.ghostMoveUsed || 0) + step;
                    this._checkGhostOrbPickup(me);
                }
                return;
            }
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
            if (Array.isArray(this.teamUnits) && this.teamUnits.length > 0) {
                const byFlag = this.teamUnits.find((u) => u && u.isLocalPlayer === true);
                if (byFlag) return byFlag;
                const byUid = this.teamUnits.find((u) => u && !u.isBot && Number(u.user_id) === Number(this.myUserId));
                if (byUid) return byUid;
                const byCid = this.teamUnits.find((u) => u && !u.isBot && this.myCharId && Number(u.char_id) === Number(this.myCharId));
                if (byCid) return byCid;
                const anyHuman = this.teamUnits.find((u) => u && !u.isBot);
                if (anyHuman) return anyHuman;
            }
            return this.players[this.myRole] || null;
        }

        _opponent() {
            if (Array.isArray(this.teamUnits) && this.teamUnits.length > 0) {
                const me = this._me();
                const myTeam = me ? me.team : 'blue';
                return this.teamUnits.find((u) => u && u.team !== myTeam && u.hp > 0)
                    || this.teamUnits.find((u) => u && u.team !== myTeam)
                    || null;
            }
            return this.players[this.myRole === 'host' ? 'guest' : 'host'] || null;
        }

        _getAlliesOf(unit) {
            if (!unit) return [];
            if (Array.isArray(this.teamUnits) && this.teamUnits.length > 0) {
                return this.teamUnits.filter((u) => u && u.team === unit.team && u.hp > 0 && !u.isGhost);
            }
            return unit.hp > 0 ? [unit] : [];
        }

        _getEnemiesOf(unit) {
            if (!unit) return [];
            if (Array.isArray(this.teamUnits) && this.teamUnits.length > 0) {
                return this.teamUnits.filter((u) => u && u.team !== unit.team && u.hp > 0 && !u.isGhost);
            }
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && unit === this.players.host) {
                return this.dungeonEnemies.filter((e) => e && e.hp > 0);
            }
            const opp = unit === this.players.host ? this.players.guest : this.players.host;
            return (opp && opp.hp > 0) ? [opp] : [];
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

            if (skillId === 'prop_stealth_team') {
                const allies = this._getAlliesOf(me);
                allies.forEach((ally) => {
                    if (!ally.skillRuntime) ally.skillRuntime = this._createSkillRuntime();
                    ally.skillRuntime.stealthTurns = 2;
                    this.floatingTexts.push({
                        x: ally.x,
                        y: ally.y - 58,
                        text: 'TEAM STEALTH!',
                        color: '#c084fc',
                        size: 16,
                        life: 1.2,
                        maxLife: 1.2,
                    });
                });
                if (global.AudioEngine && typeof global.AudioEngine.play === 'function') global.AudioEngine.play('click');
                this._appendBattleLog(`${me.display_name || 'Hero'} ใช้ ม่านหมอกล่องหนทีม (${allies.length} คน)`, 'sys');
                if (this.mode === 'team' && this.battleRoomId) {
                    this._sendTeamAction('support', { skill_id: 'prop_stealth_team', actor_id: me.user_id });
                }
            } else if (skillId === 'prop_heal_team') {
                const allies = this._getAlliesOf(me);
                let totalHealed = 0;
                allies.forEach((ally) => {
                    const healAmt = Math.max(1, Math.round((ally.max_hp || 1000) * 0.20));
                    const prev = ally.hp;
                    ally.hp = Math.min(ally.max_hp, ally.hp + healAmt);
                    totalHealed += Math.max(0, ally.hp - prev);
                    this._spawnHealParticles(ally.x, ally.y - 22);
                    this.floatingTexts.push({
                        x: ally.x,
                        y: ally.y - 54,
                        text: `+${healAmt} HP`,
                        color: '#4ade80',
                        size: 20,
                        life: 1.4,
                        maxLife: 1.4,
                    });
                });
                SoundFX.playHeal();
                if (this.matchStats && this.matchStats[this.myRole]) {
                    this.matchStats[this.myRole].heal += totalHealed;
                }
                this._appendBattleLog(`${me.display_name || 'Hero'} ใช้ คฑาฟื้นพลังหมู่ (+20% HP ทั้งทีม)`, 'heal');
                if (this.mode === 'team' && this.battleRoomId) {
                    this._sendTeamAction('support', { skill_id: 'prop_heal_team', actor_id: me.user_id });
                }
            } else if (skillId === 'stealth_cloak') {
                if (global.AudioEngine && typeof global.AudioEngine.play === 'function') {
                    global.AudioEngine.play('click');
                }
                this.floatingTexts.push({
                    x: me.x,
                    y: me.y - 58,
                    text: 'STEALTH!',
                    color: '#c084fc',
                    size: 18,
                    life: 1.1,
                    maxLife: 1.1,
                });
                this._appendBattleLog(`${me.display_name || 'Hero'} ใช้สกิล ล่องหน (ลดดาเมจ 35% 2 เทิร์น)`, 'sys');
            } else if (skillId === 'emergency_heal' || skillId === 'pet_slime_heal') {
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

            // Ghost Mode free-flight controls to collect sky Energy Orbs
            if (me.isGhost) {
                let gx = 0; let gy = 0;
                if (this.keys.ArrowLeft || this.keys.KeyA) gx -= 1;
                if (this.keys.ArrowRight || this.keys.KeyD) gx += 1;
                if (this.keys.ArrowUp || this.keys.KeyW) gy -= 1;
                if (this.keys.ArrowDown || this.keys.KeyS) gy += 1;
                if ((gx !== 0 || gy !== 0) && (me.ghostMoveUsed || 0) < 460) {
                    const len = Math.hypot(gx, gy);
                    const step = Math.min(460 - (me.ghostMoveUsed || 0), 185 * dt);
                    me.x = clamp(me.x + (gx / len) * step, 40, CANVAS_WIDTH - 40);
                    me.y = clamp(me.y + (gy / len) * step, 80, 540);
                    me.renderY = me.y;
                    if (gx !== 0) me.facing = gx > 0 ? 1 : -1;
                    me.ghostMoveUsed = (me.ghostMoveUsed || 0) + step;
                    this._checkGhostOrbPickup(me);
                }
                return;
            }

            // Cancel any pending debounced move since final_x/final_y are sent directly with shoot
            if (this.moveDebounceTimer) {
                clearTimeout(this.moveDebounceTimer);
                this.moveDebounceTimer = null;
            }

            const clampedPower = clamp(Math.round(finalPower), 1, 100);
            this.prevPower = clampedPower;
            this.power = 0;
            this.isCharging = false;
            this.fireBtnHeld = false;
            const pwFillReset = document.getElementById('power-bar-fill');
            if (pwFillReset) pwFillReset.style.width = '0%';
            const pwValReset = document.getElementById('hud-power-val');
            if (pwValReset) pwValReset.textContent = '0%';
            const fireBtnReset = document.getElementById('btn-giant-fire');
            if (fireBtnReset) fireBtnReset.classList.remove('charging');

            const mods = (me.skillRuntime && me.skillRuntime.activeTurnModifiers)
                ? Object.assign({}, me.skillRuntime.activeTurnModifiers)
                : (global.SkillConfig ? global.SkillConfig.getDefaultModifiers() : { burstCount: 1, splitWays: 1, damageMultiplier: 1, radiusMultiplier: 1, projectileScale: 1, effectType: 'NORMAL', skillsUsed: [] });

            if (this.mode === 'team') {
                try {
                    this._runTeamShot(me, this.angle, clampedPower, mods, me.facing);
                } catch (err) {
                    console.error('Fire Error (team):', err);
                    this.isCharging = false;
                    this.fireBtnHeld = false;
                    this.isAnimating = false;
                }
                return;
            }
            if (this.mode === 'sandbox') {
                try {
                    this._runSandboxShot(this.myRole, this.angle, clampedPower, mods, me.facing);
                } catch (err) {
                    console.error('Fire Error (sandbox):', err);
                    this.isCharging = false;
                    this.fireBtnHeld = false;
                    this.isAnimating = false;
                }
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

            if (this.mode === 'team') {
                this._runTeamSkip(this._me(), fromFreeze);
                return;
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
            this.scorchMarks = [];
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
            this.dungeonLootResult = null;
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
                active_pet: pStats.active_pet || null,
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
                    luck: Math.min(MAX_LUK, Math.max(0, Number(pStats.luck || 15))),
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
            return this._petSkillIdFor(p ? (p.deployed_pet || p.active_pet) : null);
        }

        _drawDeployedPet(ctx, player, animX, animY) {
            const pet = player ? (player.deployed_pet || player.active_pet) : null;
            if (!player || !pet || player.hp <= 0 || !global.PetConfig) return;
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
            const nowMs = performance.now();
            const atkStart = Number(player._petAttackStart || 0);
            const attacking = atkStart > 0 && (nowMs - atkStart) < 520;
            const row = attacking ? 1 : 0;
            const col = attacking ? global.PetConfig.attackFrame(nowMs, atkStart) : global.PetConfig.idleFrame(nowMs);
            global.PetConfig.drawPet(ctx, pet, Math.round(relX), Math.round(relY), 56, { row, col, flip: facing < 0 });
        }

        _simulateLocalHitDamage(attackerStats, targetStats, dmgMult, falloff, forceCrit = false, ignoreDef = false, targetRuntime = null) {
            const a = attackerStats || {};
            const t = targetStats || {};
            const num = (v, fb = 0) => {
                const n = Number(v);
                return Number.isFinite(n) ? n : fb;
            };
            const atk = Math.max(1, num(a.atk ?? a.attack ?? a.damage, 120));
            const def = Math.max(0, num(t.def ?? t.defense, 40));
            const pen = clamp(num(a.penetration ?? a.armor_pen, 0), 0, 75);
            const dodgeRate = clamp(num(t.dodge_rate ?? t.dodge, 5), 0, 60);
            const critRate = clamp(num(a.crit_rate ?? a.crit, 10), 0, 100);
            const effectiveLuk = clamp(num(a.luck ?? a.luk, 0), 0, MAX_LUK);
            const lifesteal = clamp(num(a.lifesteal ?? a.lifesteal_rate, 0), 0, 50);
            const safeDmgMult = Math.max(0.05, num(dmgMult, 1.0));
            const safeFalloff = clamp(num(falloff, 1.0), 0.1, 1.5);
            const stealthMult = (targetRuntime && num(targetRuntime.stealthTurns, 0) > 0) ? 0.65 : 1.0;

            const dodgeChance = clamp((dodgeRate - pen * 0.25) / 100, 0.02, 0.45);
            if (Math.random() <= dodgeChance) {
                return { damage: 0, is_crit: false, is_dodge: true, lifesteal_heal: 0 };
            }
            const penRatio = clamp(pen / 100, 0, 0.75);
            const effectiveDef = ignoreDef ? 0 : Math.max(0, def * (1 - penRatio));
            const mitigation = 100 / (100 + effectiveDef * 0.85);
            const variance = 0.95 + Math.random() * 0.1;
            let rawDmg = atk * safeDmgMult * safeFalloff * mitigation * variance;

            const critChance = clamp((critRate + effectiveLuk * 0.12) / 100, 0.05, 0.65);
            const isCrit = forceCrit ? true : (Math.random() <= critChance);
            if (isCrit) rawDmg *= 1.55;

            const finalCalc = Math.round(rawDmg * stealthMult);
            const damage = Math.max(1, Number.isFinite(finalCalc) ? finalCalc : Math.round(atk * 0.5));
            const lifestealHeal = lifesteal > 0 ? Math.max(0, Math.round(damage * (lifesteal / 100))) : 0;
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

        _getWeaponEvolutionMultiplier(player) {
            const w = player && player.equipped && player.equipped.weapon;
            if (!w || !w.evolution_stages) return 1.0;
            let stages = w.evolution_stages;
            if (typeof stages === 'string') {
                try { stages = JSON.parse(stages); } catch (_) { stages = null; }
            }
            if (!Array.isArray(stages) || stages.length === 0) return 1.0;
            const enhLv = Number((w.refine && w.refine.level) ?? w.enhance_level ?? 0);
            let mult = 1.0;
            for (const st of stages) {
                if (st && enhLv >= Number(st.min_enhance || 0) && Number(st.damage_multiplier || 0) > 0) {
                    mult = Math.max(mult, Number(st.damage_multiplier));
                }
            }
            return mult;
        }

        _getActiveWeaponProfile(player) {
            const wc = global.WeaponConfig;
            const p = player || {};
            const wId = wc ? wc.resolveWeaponId(p.fashion_weapon || (p.equipped && p.equipped.weapon), p.class_type) : 'cannon';
            const evoMult = this._getWeaponEvolutionMultiplier(p);
            const base = wc ? Object.assign({}, wc.getWeapon(wId)) : {
                id: wId, bulletSrc: 'assets/sprites/weapons/cannon_bullet.png',
                damageMultiplier: 1.0, radiusMultiplier: 1.8, spinDegPerFrame: 0,
                hideHandWhileFlying: false, trailType: 'smoke_sparks', explosionTheme: 'cannon',
            };
            const custom = p.equipped && p.equipped.weapon && p.equipped.weapon.weapon_config;
            if (!custom || typeof custom !== 'object') {
                base.damageMultiplier = Number((Number(base.damageMultiplier || 1.0) * evoMult).toFixed(4));
                return base;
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
                bulletSrc: custom.bullet_sprite || defaultBullet,
                damageMultiplier: Number((dmgMult * evoMult).toFixed(4)),
                radiusMultiplier: radMult,
                spinDegPerFrame: Number(custom.spin_speed ?? (style === 'throw_spin' ? 20 : 0)),
                hideHandWhileFlying: Boolean(Number(custom.hide_hand_on_fly) === 1),
                trailType: custom.trail_effect || 'smoke_sparks',
                explosionTheme: impact,
            };
        }

        _spawnEnergyOrbs(count = 5) {
            this.energyOrbs = [];
            for (let i = 0; i < count; i++) {
                const kind = i % 2 === 0 ? 'rage' : 'heal';
                this.energyOrbs.push({
                    id: i + 1,
                    x: Math.round(160 + ((i + 0.5) / count) * (CANVAS_WIDTH - 320)),
                    y: Math.round(115 + (i % 3) * 58),
                    kind,
                    collected: false,
                    phase: i * 1.1,
                });
            }
        }

        _drawEnergyOrbs(ctx) {
            if (!Array.isArray(this.energyOrbs) || this.energyOrbs.length === 0) return;
            const now = performance.now();
            this.energyOrbs.forEach((orb) => {
                if (!orb || orb.collected) return;
                const oy = orb.y + Math.sin(now * 0.004 + orb.phase) * 7;
                ctx.save();
                const isRage = orb.kind === 'rage';
                ctx.fillStyle = isRage ? 'rgba(250, 204, 21, 0.25)' : 'rgba(74, 222, 128, 0.25)';
                ctx.beginPath();
                ctx.arc(orb.x, oy, 18, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = isRage ? '#facc15' : '#4ade80';
                ctx.strokeStyle = '#16111d';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(orb.x, oy, 10, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(orb.x - 3, oy - 3, 3, 0, Math.PI * 2);
                ctx.fill();
                ctx.font = 'bold 10px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.strokeStyle = '#000';
                ctx.lineWidth = 3;
                const lbl = isRage ? '+20 POW' : '+10% HP';
                ctx.strokeText(lbl, orb.x, oy - 15);
                ctx.fillStyle = isRage ? '#fef08a' : '#bbf7d0';
                ctx.fillText(lbl, orb.x, oy - 15);
                ctx.restore();
            });
        }

        _checkGhostOrbPickup(unit) {
            if (!unit || !unit.isGhost || !Array.isArray(this.energyOrbs)) return;
            for (const orb of this.energyOrbs) {
                if (!orb || orb.collected) continue;
                if (Math.hypot(unit.x - orb.x, (unit.y - 24) - orb.y) <= 34) {
                    orb.collected = true;
                    const allies = this._getAlliesOf(unit);
                    if (orb.kind === 'rage') {
                        allies.forEach((a) => {
                            if (!a.skillRuntime) a.skillRuntime = this._createSkillRuntime();
                            a.skillRuntime.currentRage = Math.min(100, Number(a.skillRuntime.currentRage || 0) + 20);
                        });
                        this._appendBattleLog(`${unit.display_name} (Ghost) เก็บลูกแก้ว POW +20 ให้ทีม!`, 'sys');
                        this.floatingTexts.push({ x: orb.x, y: orb.y - 12, text: 'TEAM POW +20!', color: '#facc15', size: 16, life: 1.3, maxLife: 1.3 });
                    } else {
                        allies.forEach((a) => {
                            const amt = Math.max(1, Math.round((a.max_hp || 1000) * 0.10));
                            a.hp = Math.min(a.max_hp, a.hp + amt);
                            this._spawnHealParticles(a.x, a.y - 20);
                        });
                        SoundFX.playHeal();
                        this._appendBattleLog(`${unit.display_name} (Ghost) เก็บลูกแก้วฟื้นฟู +10% HP ให้ทีม!`, 'heal');
                        this.floatingTexts.push({ x: orb.x, y: orb.y - 12, text: 'TEAM HP +10%!', color: '#4ade80', size: 16, life: 1.3, maxLife: 1.3 });
                    }
                    if (this.mode === 'team' && this.battleRoomId && !unit.isBot) {
                        this._sendTeamAction('ghost_orb', { orb_id: orb.id, kind: orb.kind, actor_id: unit.user_id });
                    }
                }
            }
            if (this.energyOrbs.length > 0 && this.energyOrbs.every((o) => o.collected)) {
                this._spawnEnergyOrbs(5);
            }
        }

        _serializeTeamUnitsForSync() {
            return (this.teamUnits || []).map((u) => ({
                user_id: Number(u.user_id),
                team: u.team,
                display_name: u.display_name,
                level: Number(u.level || 1),
                hp: Math.max(0, Math.round(u.hp || 0)),
                max_hp: Math.max(1, Math.round(u.max_hp || 1000)),
                x: Math.round(u.x),
                y: Math.round(u.y),
                facing: u.facing >= 0 ? 1 : -1,
                delay: Number(u.delay || 0),
                isGhost: Boolean(u.isGhost),
                isBot: Boolean(u.isBot),
                rage: Number(u.skillRuntime?.currentRage || 0),
                stealthTurns: Number(u.skillRuntime?.stealthTurns || 0),
                frozenTurns: Number(u.skillRuntime?.frozenTurns || 0),
            }));
        }

        async _sendTeamAction(actionType, payload = {}, extra = {}) {
            if (!this.battleRoomId) return;
            try {
                await this._apiCall('team_action', Object.assign({
                    battle_room_id: this.battleRoomId,
                    turn_number: this.turnNumber,
                    action_type: actionType,
                    payload,
                    units: this._serializeTeamUnitsForSync(),
                    wind_speed: this.windSpeed,
                    wind_direction: this.windDirection,
                    terrain_carves: this.carves,
                }, extra));
            } catch (_) {}
        }

        convertToGhost(targetId, playerName = '') {
            if (!Array.isArray(this.teamUnits)) return false;
            const unit = this.teamUnits.find((u) => u && (Number(u.char_id) === Number(targetId) || Number(u.user_id) === Number(targetId)));
            if (!unit || unit.isGhost) return false;
            unit.hp = 0;
            unit.isGhost = true;
            unit.isDead = true;
            const nm = playerName || unit.display_name || unit.username || 'ผู้เล่น';
            this._showBattleBanner(`${nm} ออกจากสนามรบ เปลี่ยนร่างเป็นวิญญาณ!`, false);
            this._appendBattleLog(`${nm} ออกจากสนามรบ ตัวละครเปลี่ยนร่างเป็นวิญญาณ!`, 'sys');
            this._buildTurnOrderQueue();
            this._updateTeamRosterHud();
            if (Number(this.currentTurnUserId) === Number(unit.user_id) && !this.isAnimating) {
                this._runTeamSkip(unit, false);
            }
            return true;
        }

        _startExitSyncPolling() {
            if (this._exitPollTimer) clearInterval(this._exitPollTimer);
            if (!this.battleRoomId) return;
            this._exitPollTimer = setInterval(async () => {
                if (this.status !== 'active' || !this.battleRoomId) {
                    clearInterval(this._exitPollTimer);
                    this._exitPollTimer = null;
                    return;
                }
                try {
                    const res = await fetch(`api/arena.php?action=poll_exit&room_id=${encodeURIComponent(this.battleRoomId)}`, { credentials: 'include' });
                    const data = await res.json();
                    if (!data || !data.success) return;
                    if (data.room_status === 'opponent_forfeit') {
                        clearInterval(this._exitPollTimer);
                        this._exitPollTimer = null;
                        this.status = 'finished';
                        this.isAnimating = false;
                        const myTeam = (this._me() && this._me().team) || 'blue';
                        this._showBattleBanner('ฝ่ายตรงข้ามยอมแพ้ / ออกจากสนามรบ!', false);
                        fetch('api/arena.php', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            credentials: 'include',
                            body: JSON.stringify({ action: 'finish', room_id: this.battleRoomId }),
                        }).catch(() => {});
                        if (typeof this.onTeamMatchEnd === 'function') {
                            this.onTeamMatchEnd({ winnerTeam: myTeam, forfeit: true });
                        }
                        return;
                    }
                    if (Array.isArray(data.ghost_players)) {
                        data.ghost_players.forEach((g) => {
                            if (g && g.char_id) this.convertToGhost(g.char_id, g.name);
                        });
                    }
                } catch (_) {}
            }, 3000);
        }

        _startTeamPolling() {
            if (this.teamPollTimer) clearInterval(this.teamPollTimer);
            this.teamPollTimer = setInterval(async () => {
                if (this.mode !== 'team' || !this.battleRoomId || this.status !== 'active' || this.isAnimating) return;
                try {
                    const data = await this._apiCall('team_state', {
                        battle_room_id: this.battleRoomId,
                        after_action_id: this.lastActionId || 0,
                    }, 'GET');
                    if (!data || !data.success || !data.battle_room) return;
                    const room = data.battle_room;
                    const acts = Array.isArray(data.actions) ? data.actions : [];
                    if (acts.length > 0) {
                        this.lastActionId = Math.max(this.lastActionId || 0, Number(acts[acts.length - 1].id || 0));
                    }
                    const myId = Number(this.myUserId);
                    for (const act of acts) {
                        if (Number(act.actor_user_id) === myId) continue;
                        const p = act.payload || {};
                        if (act.action_type === 'shoot' && p.simulation) {
                            this._startSimulationAnimation(p.simulation, null);
                            return;
                        }
                        if (act.action_type === 'skip' && p.simulation) {
                            this._startSimulationAnimation(p.simulation, null);
                            return;
                        }
                    }
                    // Apply room unit HP/positions/turn if idle
                    if (Array.isArray(room.units)) {
                        room.units.forEach((su) => {
                            const localU = this._findUnitById(su.user_id);
                            if (localU && Number(localU.user_id) !== myId) {
                                localU.hp = Number(su.hp ?? localU.hp);
                                localU.isGhost = Boolean(su.isGhost);
                                localU.delay = Number(su.delay ?? localU.delay);
                            }
                        });
                    }
                    if (room.winner_team && this.status === 'active') {
                        const myTeam = this._me()?.team || 'blue';
                        this.status = 'finished';
                        this.winnerId = room.winner_team === myTeam ? myId : -999;
                        if (this.onTeamMatchEnd) this.onTeamMatchEnd({ winnerTeam: room.winner_team });
                    }
                } catch (_) {}
            }, 1500);
        }

        _runTeamShot(shooter, angleDeg, powerVal, mods, facingDir) {
            if (!shooter || shooter.isGhost) {
                this._runTeamSkip(shooter, false);
                return;
            }
            const simCarves = this.carves.slice();
            const unitsSnap = this.teamUnits.map((u) => ({
                unit: u,
                hp: u.hp,
                x: u.x,
                y: u.y,
                rage: Number(u.skillRuntime?.currentRage || 0),
            }));
            const snapById = new Map(unitsSnap.map((s) => [Number(s.unit.user_id), s]));

            const wDef = this._getActiveWeaponProfile(shooter);
            const weaponId = global.WeaponConfig ? global.WeaponConfig.resolveWeaponId(shooter.fashion_weapon || (shooter.equipped && shooter.equipped.weapon), shooter.class_type) : 'cannon';
            const effectType = String(mods.effectType || 'NORMAL').toUpperCase();
            const wDmgMult = (wDef && effectType !== 'TELEPORT') ? Number(wDef.damageMultiplier || 1.0) : 1.0;
            const wRadMult = (wDef && effectType !== 'TELEPORT') ? Number(wDef.radiusMultiplier || 1.0) : 1.0;
            const dmgMult = Number(mods.damageMultiplier ?? 1.0) * wDmgMult;
            const radiusMult = Number(mods.radiusMultiplier ?? 1.0) * wRadMult;
            const projScale = Number(mods.projectileScale || 1.0);
            const carveR = effectType === 'TELEPORT' ? 0 : Math.round(42 * radiusMult);
            const splashR = effectType === 'TELEPORT' ? 40 : Math.round(56 * radiusMult);
            const burstCount = Math.max(1, Number(mods.burstCount || 1));
            const burstGapSec = Number(mods.burstDelayMs || 350) / 1000;
            const splitOffsets = Number(mods.splitWays || 1) >= 3 ? [0, 5, -5] : [0];
            const windForce = this.windSpeed * this.windDirection * WIND_MULTIPLIER;

            const projectilesOut = [];
            const explosionsOut = [];
            const teleportsOut = [];
            const freezesOut = [];
            let shotSeq = 0;

            for (let b = 0; b < burstCount; b++) {
                const burstBaseDelay = b * burstGapSec;
                splitOffsets.forEach((offset) => {
                    const shotAngle = clamp(angleDeg + offset, 0, 90);
                    const angleRad = degToRad(shotAngle);
                    const speed = powerVal * POWER_MULTIPLIER;
                    let vx = Math.cos(angleRad) * speed * facingDir;
                    let vy = -Math.sin(angleRad) * speed;
                    const shooterSnap = snapById.get(Number(shooter.user_id));
                    let px = shooterSnap.x + facingDir * MUZZLE_OFFSET_X;
                    let py = shooterSnap.y + MUZZLE_OFFSET_Y;
                    let t = 0;
                    let step = 0;
                    let hitType = 'oob';
                    let directHitUnit = null;
                    const path = [{ t: 0, x: px, y: py }];

                    while (t < MAX_SIM_TIME) {
                        vx += windForce * SIM_DT;
                        vy += GRAVITY * SIM_DT;
                        px += vx * SIM_DT;
                        py += vy * SIM_DT;
                        t += SIM_DT;
                        step += 1;
                        if (step % 2 === 0) path.push({ t: Number(t.toFixed(3)), x: Number(px.toFixed(1)), y: Number(py.toFixed(1)) });
                        if (px < -40 || px > CANVAS_WIDTH + 40 || py > CANVAS_HEIGHT + 40) { hitType = 'oob'; break; }

                        for (const s of unitsSnap) {
                            if (s.hp <= 0 || s.unit.isGhost) continue;
                            if (Number(s.unit.user_id) === Number(shooter.user_id) && t < 0.25) continue;
                            if (Math.hypot(px - s.x, py - (s.y + CHAR_HITBOX_OFFSET_Y)) <= 17) {
                                hitType = 'player';
                                directHitUnit = s.unit;
                                break;
                            }
                        }
                        if (directHitUnit) { path.push({ t: Number(t.toFixed(3)), x: Number(px.toFixed(1)), y: Number(py.toFixed(1)) }); break; }
                        if (py >= 0 && isSolid(this.mapId, px, py, simCarves)) {
                            hitType = 'terrain';
                            path.push({ t: Number(t.toFixed(3)), x: Number(px.toFixed(1)), y: Number(py.toFixed(1)) });
                            break;
                        }
                    }

                    projectilesOut.push({ index: shotSeq, delay: Number(burstBaseDelay.toFixed(3)), path, hit_type: hitType, impact_t: Number(t.toFixed(3)), impact_x: Number(px.toFixed(1)), impact_y: Number(py.toFixed(1)) });

                    if (hitType !== 'oob') {
                        if (effectType === 'TELEPORT') {
                            const safeX = clamp(px, 28, CANVAS_WIDTH - 28);
                            const safeY = findGroundY(this.mapId, safeX, Math.max(0, py - 14), simCarves);
                            shooterSnap.x = safeX; shooterSnap.y = safeY;
                            teleportsOut.push({ trigger_t: Number((burstBaseDelay + t).toFixed(3)), user_id: shooter.user_id, x: Number(safeX.toFixed(1)), y: Number(safeY.toFixed(1)) });
                        } else {
                            if (carveR > 0) simCarves.push({ x: px, y: py + carveR * 0.65, r: Math.round(carveR * 0.85) });
                            const hits = [];
                            for (const s of unitsSnap) {
                                if (s.hp <= 0 || s.unit.isGhost) continue;
                                const dist = Math.hypot(px - s.x, py - (s.y + CHAR_HITBOX_OFFSET_Y));
                                const effDist = Math.max(0, dist - 12);
                                const isDirect = directHitUnit && Number(directHitUnit.user_id) === Number(s.unit.user_id);
                                if (isDirect || effDist <= splashR) {
                                    const falloff = isDirect ? 1.0 : Math.max(0.35, 1.0 - (effDist / splashR) * 0.65);
                                    const res = this._simulateLocalHitDamage(shooter.stats, s.unit.stats, dmgMult, falloff, Boolean(mods.forceCrit), Boolean(mods.ignoreDef));
                                    if (!res.is_dodge && res.damage > 0) {
                                        if (s.unit.skillRuntime && Number(s.unit.skillRuntime.frozenTurns || 0) > 0) res.damage = Math.max(1, Math.round(res.damage * 0.5));
                                        if (s.unit.skillRuntime && Number(s.unit.skillRuntime.stealthTurns || 0) > 0) res.damage = Math.max(1, Math.round(res.damage * 0.65));
                                        s.hp = Math.max(0, s.hp - res.damage);
                                        if (s.unit.team !== shooter.team) {
                                            shooterSnap.rage = Math.min(100, shooterSnap.rage + 20);
                                            s.rage = Math.min(100, s.rage + 25);
                                            if (shooter === this._me()) this.sandboxStats.damageDealt += res.damage;
                                        }
                                    }
                                    if (effectType === 'FREEZE' && s.unit.team !== shooter.team) {
                                        if (!s.unit.skillRuntime) s.unit.skillRuntime = this._createSkillRuntime();
                                        s.unit.skillRuntime.frozenTurns = 2;
                                        freezesOut.push({ user_id: s.unit.user_id, turns: 2, x: s.x, y: s.y });
                                    }
                                    hits.push({ user_id: s.unit.user_id, damage: res.damage, is_crit: res.is_crit, is_dodge: res.is_dodge, new_hp: s.hp, x: s.x, y: s.y });
                                }
                            }
                            explosionsOut.push({ index: shotSeq, trigger_t: Number((burstBaseDelay + t).toFixed(3)), x: Number(px.toFixed(1)), y: Number(py.toFixed(1)), carve_radius: carveR, splash_radius: splashR, effect_type: effectType, hits });
                        }
                    }
                    shotSeq += 1;
                });
            }

            if (global.SkillConfig && shooter.skillRuntime) global.SkillConfig.onTurnEnd(shooter.skillRuntime);
            const addedDelay = Math.max(80, 150 - Math.floor(shooter.stats?.agi || 20)) + Math.round((shooter.move_used || 0) * 0.5);
            shooter.delay = Number(shooter.delay || 0) + addedDelay;

            const blueAlive = unitsSnap.some((s) => s.unit.team === 'blue' && s.hp > 0);
            const redAlive = unitsSnap.some((s) => s.unit.team === 'red' && s.hp > 0);
            let winnerTeam = null;
            if (!redAlive) winnerTeam = 'blue';
            else if (!blueAlive) winnerTeam = 'red';

            const q = this._buildTurnOrderQueue();
            const nextTurnId = q.length > 0 ? q[0].user_id : shooter.user_id;
            const tenths = Math.floor(Math.random() * 81) - 40;
            const newWindDir = tenths < 0 ? -1 : 1;
            const newWindSpeed = Math.round(Math.abs(tenths)) / 10;

            const sim = {
                turn_number: this.turnNumber,
                shooter_id: shooter.user_id,
                weapon_id: weaponId,
                facing: facingDir,
                angle: angleDeg,
                power: powerVal,
                projectiles: projectilesOut,
                explosions: explosionsOut,
                heals: [],
                falls: [],
                teleports: teleportsOut,
                freezes: freezesOut,
                team_hp_updates: unitsSnap.map((s) => ({ user_id: s.unit.user_id, hp: s.hp, rage: s.rage })),
                next_turn: nextTurnId,
                new_wind: { speed: newWindSpeed, direction: newWindDir, value: newWindSpeed * newWindDir },
                winner_team: winnerTeam,
                winner_id: winnerTeam ? (winnerTeam === (this._me()?.team || 'blue') ? this.myUserId : -999) : null,
            };

            if (this.battleRoomId && !shooter.isBot) {
                this._sendTeamAction('shoot', { simulation: sim }, {
                    next_turn_user_id: nextTurnId,
                    next_turn_number: this.turnNumber + 1,
                    winner_team: winnerTeam,
                });
            }
            this._startSimulationAnimation(sim, null);
        }

        _runTeamSkip(shooter, fromFreeze = false) {
            if (!shooter) return;
            if (global.SkillConfig && shooter.skillRuntime) global.SkillConfig.onTurnEnd(shooter.skillRuntime);
            const addedDelay = shooter.isGhost ? 100 : (Math.max(80, 150 - Math.floor(shooter.stats?.agi || 20)) + Math.round((shooter.move_used || 0) * 0.5));
            shooter.delay = Number(shooter.delay || 0) + addedDelay;
            const q = this._buildTurnOrderQueue();
            const nextTurnId = q.length > 0 ? q[0].user_id : shooter.user_id;
            const tenths = Math.floor(Math.random() * 81) - 40;
            const newWindDir = tenths < 0 ? -1 : 1;
            const newWindSpeed = Math.round(Math.abs(tenths)) / 10;
            const sim = {
                turn_number: this.turnNumber,
                shooter_id: shooter.user_id,
                skill: fromFreeze ? 'frozen_skip' : (shooter.isGhost ? 'ghost_pass' : 'skip'),
                projectiles: [], explosions: [], heals: [], falls: [], teleports: [], freezes: [],
                next_turn: nextTurnId,
                new_wind: { speed: newWindSpeed, direction: newWindDir, value: newWindSpeed * newWindDir },
                winner_id: null,
            };
            if (this.battleRoomId && !shooter.isBot) {
                this._sendTeamAction('skip', { simulation: sim }, {
                    next_turn_user_id: nextTurnId,
                    next_turn_number: this.turnNumber + 1,
                });
            }
            this._startSimulationAnimation(sim, null);
        }

        _runTeamBotAI() {
            if (this.mode !== 'team' || this.status !== 'active' || this.isAnimating) return;
            const bot = this._findUnitById(this.currentTurnUserId);
            if (!bot || !bot.isBot) return;
            if (bot.isGhost) {
                const orb = (this.energyOrbs || []).find((o) => o && !o.collected);
                if (orb) {
                    bot.x = clamp(orb.x, 40, CANVAS_WIDTH - 40);
                    bot.y = clamp(orb.y + 24, 80, 540);
                    this._checkGhostOrbPickup(bot);
                }
                setTimeout(() => this._runTeamSkip(bot, false), 650);
                return;
            }
            const enemies = this._getEnemiesOf(bot);
            if (enemies.length === 0) return;
            const target = enemies[Math.floor(Math.random() * enemies.length)];
            const facingDir = target.x >= bot.x ? 1 : -1;
            bot.facing = facingDir;
            const angleDeg = clamp(42 + (Math.random() * 14 - 7), 22, 68);
            const dist = Math.abs(target.x - bot.x);
            const roughPower = clamp(Math.round(28 + dist * 0.068 + (Math.random() * 14 - 7)), 15, 95);
            const mods = global.SkillConfig ? global.SkillConfig.getDefaultModifiers() : { burstCount: 1, splitWays: 1, damageMultiplier: 1, radiusMultiplier: 1, projectileScale: 1, effectType: 'NORMAL', skillsUsed: [] };
            this._runTeamShot(bot, angleDeg, roughPower, mods, facingDir);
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
            const enemySimHps = new Map();
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies)) {
                this.dungeonEnemies.forEach((en, idx) => {
                    if (en) enemySimHps.set(idx, Number(en.hp || 0));
                });
            }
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
                            if (this.dungeonMode && shooterRole === 'host' && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0) {
                                for (let idx = 0; idx < this.dungeonEnemies.length; idx++) {
                                    const en = this.dungeonEnemies[idx];
                                    const eHp = enemySimHps.get(idx) ?? 0;
                                    if (!en || eHp <= 0) continue;
                                    const cx = en.x;
                                    const cy = en.y + (en.isBoss ? -40 : CHAR_HITBOX_OFFSET_Y);
                                    const dx = px - cx;
                                    const dy = py - cy;
                                    const hitRad = (en.isBoss ? 44 : CHAR_HITBOX_RADIUS + 4) + (projScale > 1 ? 6 : 0);
                                    if (dx * dx + dy * dy <= hitRad * hitRad) {
                                        hitPlayer = true;
                                        hitType = 'player';
                                        directTargetRole = 'enemy_' + idx;
                                        break;
                                    }
                                }
                            } else {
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
                                if (!this._isTerrainIndestructible()) {
                                    simCarves.push({ x: px, y: py, r: carveR });
                                    if (wDef && (wDef.explosionTheme === 'axe' || wDef.explosionTheme === 'deep_slash')) {
                                        simCarves.push({ x: px, y: py + carveR * 0.65, r: Math.round(carveR * 0.85) });
                                    }
                                }
                                const hits = [];
                                if (this.dungeonMode && this.dungeonEnemies && this.dungeonEnemies.length > 0) {
                                    const targets = [
                                        { key: 'host', obj: this.players.host, isEnemy: false, getHp: () => hps.host, setHp: (v) => { hps.host = v; }, pos: positions.host }
                                    ];
                                    this.dungeonEnemies.forEach((en, idx) => {
                                        if (en && (enemySimHps.get(idx) ?? 0) > 0) {
                                            targets.push({
                                                key: 'enemy_' + idx,
                                                idx,
                                                obj: en,
                                                isEnemy: true,
                                                getHp: () => Number(enemySimHps.get(idx) ?? 0),
                                                setHp: (v) => { enemySimHps.set(idx, Math.max(0, Number(v || 0))); },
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
                                        const isDirect = (!tInfo.isEnemy && directTargetRole === 'host')
                                            || (tInfo.isEnemy && (directTargetRole === tInfo.key || (directTargetRole === 'guest' && dist <= (rObj.isBoss ? 48 : 30))));
                                        if (isDirect || effDist <= maxR) {
                                            const falloff = isDirect ? 1.0 : Math.max(0.35, 1.0 - (effDist / maxR) * 0.65);
                                            const res = this._simulateLocalHitDamage(shooter.stats, rObj.stats, dmgMult, falloff, Boolean(mods.forceCrit), Boolean(mods.ignoreDef));

                                            const targetFrozen = rObj.skillRuntime && rObj.skillRuntime.frozenTurns > 0;
                                            if (targetFrozen && !res.is_dodge && res.damage > 0) {
                                                res.damage = Math.max(1, Math.round(res.damage * 0.5));
                                            }
                                            if (Number(mods.burnTurns || 0) > 0 && shooterRole === 'host' && tInfo.isEnemy && !res.is_dodge && res.damage > 0) {
                                                if (!rObj.skillRuntime) rObj.skillRuntime = {};
                                                rObj.skillRuntime.burnTurns = Math.max(Number(rObj.skillRuntime.burnTurns || 0), Number(mods.burnTurns || 0));
                                            }

                                            if (!res.is_dodge && res.damage > 0) {
                                                const prevHp = tInfo.getHp();
                                                const newHp = Math.max(0, prevHp - res.damage);
                                                tInfo.setHp(newHp);
                                                if (shooterRole === 'host' && tInfo.isEnemy) {
                                                    this.sandboxStats.damageDealt += res.damage;
                                                    if (prevHp > 0 && newHp === 0 && !rObj._killTracked) {
                                                        rObj._killTracked = true;
                                                        this._trackQuestEvent(rObj.isBoss ? 'CLEAR_DUNGEON' : 'KILL_MONSTER', 1, rObj.isBoss ? (this.dungeonMode && this.dungeonMode.dungeon && this.dungeonMode.dungeon.id) : null);
                                                    }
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
                                    // Compute simulated primary guest HP without mutating live sprites before impact
                                    let firstSimAliveHp = 0;
                                    for (let idx = 0; idx < this.dungeonEnemies.length; idx++) {
                                        const sh = Number(enemySimHps.get(idx) ?? 0);
                                        if (sh > 0) { firstSimAliveHp = sh; break; }
                                    }
                                    hps.guest = firstSimAliveHp;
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

                                            if (Number(mods.burnTurns || 0) > 0 && r !== shooterRole && !res.is_dodge && res.damage > 0) {
                                                if (!this.players[r].skillRuntime) this.players[r].skillRuntime = {};
                                                this.players[r].skillRuntime.burnTurns = Math.max(Number(this.players[r].skillRuntime.burnTurns || 0), Number(mods.burnTurns || 0));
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
                                                freezesOut.push({
                                                    user_id: this.players[r].user_id,
                                                    turns: 2,
                                                    x: positions[r].x,
                                                    y: positions[r].y,
                                                });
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

                if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0) {
                    const checkUnits = [
                        { unit: this.players.host, role: 'host', idx: -1 },
                        ...this.dungeonEnemies.map((e, idx) => ({ unit: e, role: 'enemy', idx })),
                    ];
                    checkUnits.forEach(({ unit, role, idx }) => {
                        const liveSimHp = role === 'host' ? hps.host : Number(enemySimHps.get(idx) ?? 0);
                        if (!unit || liveSimHp <= 0 || unit.flying) return;
                        const oldY = role === 'host' ? positions.host.y : unit.y;
                        const ux = role === 'host' ? positions.host.x : unit.x;
                        const newY = getGroundY(this.mapId, ux, oldY, simCarves);
                        if (newY > oldY + 0.5) {
                            const died = newY >= PITFALL_Y;
                            if (died) {
                                if (role === 'host') hps.host = 0;
                                else {
                                    enemySimHps.set(idx, 0);
                                    if (!unit._killTracked) {
                                        unit._killTracked = true;
                                        this._trackQuestEvent(unit.isBoss ? 'CLEAR_DUNGEON' : 'KILL_MONSTER', 1, unit.isBoss ? (this.dungeonMode && this.dungeonMode.dungeon && this.dungeonMode.dungeon.id) : null);
                                    }
                                }
                            }
                            fallsOut.push({
                                user_id: unit.user_id,
                                from_x: ux,
                                from_y: oldY,
                                to_x: ux,
                                to_y: newY,
                                died,
                            });
                        }
                    });
                } else {
                    for (const r of ['host', 'guest']) {
                        const oldY = positions[r].y;
                        const newY = getGroundY(this.mapId, positions[r].x, oldY, simCarves);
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
            }

            if (global.SkillConfig && shooter.skillRuntime) {
                global.SkillConfig.onTurnEnd(shooter.skillRuntime);
            }

            const baseDelay = Math.max(100, 300 - Math.floor(shooter.stats.agi * 2));
            const moveDelay = Math.round((shooter.move_used || 0) * 0.5);
            const addedDelay = baseDelay + moveDelay + addedSkillDelay;

            let hostDelay = this.players.host.delay;
            let guestDelay = this.players.guest.delay;
            let shooterDelay = shooter.delay + addedDelay;
            if (shooterRole === 'host') hostDelay = shooterDelay;
            else guestDelay = shooterDelay;

            let nextTurnUserId = hostDelay <= guestDelay ? this.players.host.user_id : this.players.guest.user_id;
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0) {
                shooter.delay = shooterDelay;
                const aliveQueue = [
                    hps.host > 0 ? this.players.host : null,
                    ...this.dungeonEnemies.filter((e, idx) => e && Number(enemySimHps.get(idx) ?? e.hp) > 0),
                ].filter(Boolean).sort((a, b) => (a.delay - b.delay) || (b.user_id - a.user_id));
                this.turnOrderQueue = aliveQueue;
                if (aliveQueue.length > 0) {
                    nextTurnUserId = aliveQueue[0].user_id;
                }
            }

            const tenths = Math.floor(Math.random() * 81) - 40;
            const newWindDir = tenths < 0 ? -1 : 1;
            const newWindSpeed = Math.round(Math.abs(tenths)) / 10;

            let winnerId = null;
            let advanceWave = false;
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0) {
                const anyAlive = this.dungeonEnemies.some((e, idx) => e && Number(enemySimHps.get(idx) ?? e.hp) > 0);
                if (hps.host <= 0) {
                    winnerId = (this.players.guest && this.players.guest.user_id) || -1000;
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
                min_wait: mods.melee ? Math.max(0.45, Number(mods.meleeTriggerT || 0.4) + 0.35) : undefined,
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
                final_enemy_hps: (this.dungeonMode && Array.isArray(this.dungeonEnemies))
                    ? this.dungeonEnemies.map((e, idx) => ({
                        user_id: e.user_id,
                        hp: Math.max(0, Number(enemySimHps.get(idx) ?? e.hp)),
                    }))
                    : null,
                delays: { host: hostDelay, guest: guestDelay, shooter_delay: shooterDelay, added: addedDelay },
                next_turn: advanceWave ? this.players.host.user_id : nextTurnUserId,
                advance_wave: advanceWave,
                new_wind: { speed: newWindSpeed, direction: newWindDir, value: newWindSpeed * newWindDir },
                winner_id: winnerId,
            };

            this._startSimulationAnimation(simulation, null);
        }

        _runSandboxSkip(shooterRole, fromFreeze = false, extraOpts = {}) {
            const shooter = this._findUnitById(this.currentTurnUserId) || this.players[shooterRole];
            const opponentRole = shooterRole === 'host' ? 'guest' : 'host';
            const burnsOut = [];
            let burnWinnerId = null;

            const burnTargets = (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0 && shooterRole === 'host')
                ? this.dungeonEnemies
                : (this.players[opponentRole] ? [this.players[opponentRole]] : []);
            burnTargets.forEach((opp) => {
                if (opp && opp.skillRuntime && Number(opp.skillRuntime.burnTurns || 0) > 0 && opp.hp > 0) {
                    const prevHp = opp.hp;
                    const burnDmg = Math.max(1, Math.round((opp.max_hp || 1000) * 0.05));
                    opp.hp = Math.max(0, opp.hp - burnDmg);
                    opp.skillRuntime.burnTurns = Math.max(0, Number(opp.skillRuntime.burnTurns || 0) - 1);
                    burnsOut.push({
                        user_id: opp.user_id,
                        damage: burnDmg,
                        new_hp: opp.hp,
                        x: opp.x,
                        y: opp.y,
                    });
                    this.floatingTexts.push({
                        x: opp.x,
                        y: opp.y - 56,
                        text: '-' + burnDmg + ' BURN',
                        color: '#fb923c',
                        size: 18,
                        life: 1.2,
                        maxLife: 1.2,
                    });
                    if (shooterRole === 'host' && prevHp > 0 && opp.hp === 0 && !opp._killTracked && opp !== this.players.host) {
                        opp._killTracked = true;
                        this._trackQuestEvent(opp.isBoss ? 'CLEAR_DUNGEON' : 'KILL_MONSTER', 1, opp.isBoss ? (this.dungeonMode && this.dungeonMode.dungeon && this.dungeonMode.dungeon.id) : null);
                    }
                }
            });
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0) {
                this._syncDungeonPrimaryGuest();
                if (this.players.host && this.players.host.hp <= 0) burnWinnerId = this.players.guest ? this.players.guest.user_id : null;
                else if (!this.dungeonEnemies.some((e) => e.hp > 0) && this.dungeonMode.waveIndex + 1 >= this.dungeonMode.totalWaves) {
                    burnWinnerId = this.players.host.user_id;
                }
            } else if (this.players[opponentRole] && this.players[opponentRole].hp <= 0 && shooter.hp > 0) {
                burnWinnerId = shooter.user_id;
            }

            if (global.SkillConfig && shooter.skillRuntime) {
                global.SkillConfig.onTurnEnd(shooter.skillRuntime);
            }
            const baseDelay = Math.max(80, 150 - Math.floor(shooter.stats.agi));
            const moveDelay = Math.round((shooter.move_used || 0) * 0.5);
            const addedDelay = baseDelay + moveDelay;

            let hostDelay = this.players.host.delay;
            let guestDelay = this.players.guest.delay;
            let shooterDelay = shooter.delay + addedDelay;
            if (shooter === this.players.host) hostDelay = shooterDelay;
            else guestDelay = shooterDelay;

            let nextTurnUserId = hostDelay <= guestDelay ? this.players.host.user_id : this.players.guest.user_id;
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0) {
                shooter.delay = shooterDelay;
                const aliveQueue = this._buildTurnOrderQueue();
                if (aliveQueue.length > 0) nextTurnUserId = aliveQueue[0].user_id;
            }
            const tenths = Math.floor(Math.random() * 81) - 40;
            const newWindDir = tenths < 0 ? -1 : 1;
            const newWindSpeed = Math.round(Math.abs(tenths)) / 10;

            this.sandboxStats.turns += 1;
            const simulation = {
                turn_number: this.turnNumber,
                shooter_id: shooter.user_id,
                skill: fromFreeze ? 'frozen_skip' : 'skip',
                min_wait: extraOpts.minWait || undefined,
                projectiles: [],
                explosions: [],
                heals: [],
                falls: [],
                teleports: [],
                freezes: [],
                burns: burnsOut,
                hp_updates: { host: this.players.host.hp, guest: this.players.guest.hp },
                delays: { host: hostDelay, guest: guestDelay, shooter_delay: shooterDelay, added: addedDelay },
                next_turn: nextTurnUserId,
                new_wind: { speed: newWindSpeed, direction: newWindDir, value: newWindSpeed * newWindDir },
                winner_id: burnWinnerId,
            };
            this._startSimulationAnimation(simulation, null);
        }

        _scheduleBotTurn() {
            if (this.mode !== 'sandbox' || this.status !== 'active') return;
            if (this.botTurnTimeout) clearTimeout(this.botTurnTimeout);
            this.botTurnTimeout = setTimeout(() => {
                this._runBotAI();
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
                    const groundY = getGroundY(this.mapId, spawnX, 0, this.carves);
                    const spawnY = tpl.flying ? Math.max(160, groundY - 95) : groundY;
                    const baseHostDelay = this.players.host ? this.players.host.delay : 900;

                    this.dungeonEnemies.push({
                        user_id: -1000 - seq - (waveIdx * 20),
                        role: 'guest',
                        username: tpl.id,
                        display_name: tpl.name + (cnt > 1 ? ` #${i + 1}` : ''),
                        dungeonSprite: tpl.sprite,
                        dungeonSize: isBoss ? 96 : (tpl.size || 48),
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
                        delay: baseHostDelay + 120 + seq * 75,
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
            if (this.players.host) {
                this.currentTurnUserId = this.players.host.user_id;
            }
            this._buildTurnOrderQueue();
            const isBossWave = this.dungeonEnemies.some((e) => e.isBoss);
            this._showTurnBanner(isBossWave ? `WAVE ${waveIdx + 1}/${d.waves.length}: BOSS!` : `WAVE ${waveIdx + 1}/${d.waves.length}`);
        }

        _findUnitById(userId) {
            const uid = Number(userId);
            if (Array.isArray(this.teamUnits) && this.teamUnits.length > 0) {
                const tu = this.teamUnits.find((u) => u && Number(u.user_id) === uid);
                if (tu) return tu;
            }
            if (this.players.host && Number(this.players.host.user_id) === uid) return this.players.host;
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies)) {
                const match = this.dungeonEnemies.find((e) => e && Number(e.user_id) === uid);
                if (match) return match;
            }
            if (this.players.guest && Number(this.players.guest.user_id) === uid) return this.players.guest;
            return null;
        }

        _getAliveTurnUnits() {
            if (Array.isArray(this.teamUnits) && this.teamUnits.length > 0) {
                const blueAlive = this.teamUnits.some((u) => u && u.team === 'blue' && u.hp > 0);
                const redAlive = this.teamUnits.some((u) => u && u.team === 'red' && u.hp > 0);
                return this.teamUnits.filter((u) => {
                    if (!u) return false;
                    if (u.hp > 0) return true;
                    // Ghost Mode stays in turn queue while at least 1 teammate is alive
                    return Boolean(u.isGhost && ((u.team === 'blue' && blueAlive) || (u.team === 'red' && redAlive)));
                });
            }
            const units = [];
            if (this.players.host && this.players.host.hp > 0) units.push(this.players.host);
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0) {
                this.dungeonEnemies.forEach((e) => {
                    if (e && e.hp > 0) units.push(e);
                });
            } else if (this.players.guest && this.players.guest.hp > 0) {
                units.push(this.players.guest);
            }
            return units;
        }

        _buildTurnOrderQueue() {
            const units = this._getAliveTurnUnits();
            units.sort((a, b) => (Number(a.delay || 0) - Number(b.delay || 0)) || ((b.stats?.agi || 0) - (a.stats?.agi || 0)) || (Number(b.user_id) - Number(a.user_id)));
            this.turnOrderQueue = units;
            return units;
        }

        _syncDungeonPrimaryGuest() {
            if (!this.dungeonMode || !Array.isArray(this.dungeonEnemies)) return;
            const activeUnit = this._findUnitById(this.currentTurnUserId);
            if (activeUnit && activeUnit !== this.players.host && activeUnit.hp > 0) {
                this.players.guest = activeUnit;
                return;
            }
            if (!this.players.guest || this.players.guest.hp <= 0) {
                const nextEnemy = (this.turnOrderQueue || []).find((u) => u !== this.players.host && u.hp > 0)
                    || this.dungeonEnemies.find((e) => e && e.hp > 0);
                if (nextEnemy) this.players.guest = nextEnemy;
            }
        }

        _runBotAI() {
            if (this.mode !== 'sandbox' || this.status !== 'active' || this.isAnimating) return;
            let bot = this.players.guest;
            if (this.dungeonMode) {
                const queuedUnit = this._findUnitById(this.currentTurnUserId);
                if (queuedUnit && queuedUnit !== this.players.host && queuedUnit.hp > 0) {
                    bot = queuedUnit;
                    this.players.guest = queuedUnit;
                } else {
                    this._syncDungeonPrimaryGuest();
                    bot = this.players.guest;
                }
            }
            const player = this.players.host;
            if (!bot || !player || bot.hp <= 0) return;
            if (!this.dungeonMode && Number(this.currentTurnUserId) !== Number(bot.user_id)) return;

            // Face player
            bot.facing = player.x >= bot.x ? 1 : -1;

            // Minions close in step-by-step on foot. Only bosses keep shooting.
            let minionWalkRes = { moved: 0, durMs: 0 };
            if (this.dungeonMode && !bot.isBoss) {
                minionWalkRes = this._advanceMinionTowardPlayer(bot, player);
            } else if (!bot.flying) {
                const moveStep = (Math.random() * 60 - 30);
                if (Math.abs(moveStep) > 10) {
                    const targetX = clamp(bot.x + moveStep, 520, CANVAS_WIDTH - 60);
                    const dir = targetX >= bot.x ? 1 : -1;
                    const steps = Math.floor(Math.abs(targetX - bot.x));
                    for (let i = 0; i < steps; i++) {
                        const nx = bot.x + dir;
                        const ny = this._tryStepOnTerrain(bot.x, bot.y, nx, BOT_MAX_STEP_CLIMB);
                        if (ny === null || ny >= PITFALL_Y - 12 || (bot.y - ny) > BOT_MAX_STEP_CLIMB || (ny - bot.y) > BOT_MAX_STEP_CLIMB) break;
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
                            const sy = getGroundY(this.mapId, sx, 0, this.carves);
                            this.dungeonEnemies.push({
                                user_id: -2000 - s, role: 'guest', username: tpl.id, display_name: tpl.name,
                                dungeonSprite: tpl.sprite, dungeonSize: 48, flying: false, isBoss: false, accuracy: 62,
                                level: 8, hp: 320, max_hp: 320, x: sx, y: sy, renderY: sy, facing: -1, delay: (bot.delay || 900) + 150 + s * 80, move_used: 0, maxMove: 400,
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
                        player.y = getGroundY(this.mapId, player.x, player.y, this.carves);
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
                    // Melee strike immediately once within attack range (<= 70px); otherwise advance as close as possible and end turn smoothly.
                    const distToPlayer = Math.hypot(bot.x - player.x, (bot.y - player.y) * 0.45);
                    if (Math.abs(bot.x - player.x) <= 70 || distToPlayer <= 70) {
                        this._runMinionMelee(bot, player);
                    } else {
                        this._runSandboxSkip('guest', false, { minWait: Math.max(0.45, (minionWalkRes.durMs || 0) / 1000 + 0.18) });
                    }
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
            const meleeGap = 58;
            const side = player.x >= bot.x ? -1 : 1;
            const desiredX = clamp(player.x + side * meleeGap, 40, CANVAS_WIDTH - 40);
            const dx = desiredX - bot.x;
            bot.facing = player.x >= bot.x ? 1 : -1;
            if (Math.abs(bot.x - player.x) <= 64 || Math.abs(dx) < 3) return { moved: 0, durMs: 0 };

            const dir = dx > 0 ? 1 : -1;
            const startX = bot.x;
            const startY = bot.y;
            const stepPx = 3;
            const maxTurnStep = Math.min(420, Math.abs(dx));
            const waypoints = [{ x: startX, y: startY }];
            let moved = 0;
            let distWalked = 0;
            let iter = 0;

            while (distWalked < maxTurnStep && iter < 220) {
                iter++;
                if (Math.abs(bot.x - player.x) <= 64) break;
                const prevX = bot.x;
                const nx = clamp(bot.x + dir * stepPx, 24, CANVAS_WIDTH - 24);
                if (Math.abs(nx - bot.x) < 0.5) break;

                if (bot.flying) {
                    const groundBelow = getGroundY(this.mapId, nx, 0, this.carves);
                    const ny = Math.max(140, groundBelow - 95);
                    bot.x = nx;
                    bot.y = ny;
                    bot.renderY = ny;
                    waypoints.push({ x: nx, y: ny });
                    distWalked += stepPx;
                    moved += stepPx;
                    continue;
                }

                const ny = this._tryStepOnTerrain(bot.x, bot.y, nx, BOT_MAX_STEP_CLIMB);
                const slopeOk = ny !== null
                    && ny < PITFALL_Y - 12
                    && (bot.y - ny) <= BOT_MAX_STEP_CLIMB
                    && (ny - bot.y) <= BOT_MAX_STEP_CLIMB;

                if (slopeOk) {
                    bot.x = nx;
                    bot.y = ny;
                    bot.renderY = ny;
                    waypoints.push({ x: nx, y: ny });
                    distWalked += stepPx;
                    moved += stepPx;
                    continue;
                }

                // Jump Step: leap across small pits, crater rims, or steeper ledges (> 45px)
                let jumped = false;
                for (let jumpSpan = 16; jumpSpan <= 72; jumpSpan += 14) {
                    let jx = clamp(bot.x + dir * jumpSpan, 24, CANVAS_WIDTH - 24);
                    if ((dir > 0 && jx > desiredX) || (dir < 0 && jx < desiredX)) {
                        jx = desiredX;
                    }
                    if (Math.abs(jx - bot.x) < 6) continue;

                    const jy = getGroundY(this.mapId, jx, Math.max(40, bot.y - 68), this.carves);
                    if (jy >= PITFALL_Y - 12 || (bot.y - jy) > 68 || (jy - bot.y) > 110) {
                        continue;
                    }
                    const midX = (bot.x + jx) * 0.5;
                    const apexClearY = Math.max(10, Math.min(bot.y, jy) - 34);
                    if (isSolid(this.mapId, midX, apexClearY, this.carves)) {
                        continue;
                    }

                    const sx0 = bot.x;
                    const sy0 = bot.y;
                    const arcSegments = 4;
                    for (let s = 1; s <= arcSegments; s++) {
                        const frac = s / arcSegments;
                        const ax = sx0 + (jx - sx0) * frac;
                        const baseAy = sy0 + (jy - sy0) * frac;
                        const arcLift = Math.sin(frac * Math.PI) * 26;
                        waypoints.push({ x: ax, y: baseAy - arcLift, jump: s < arcSegments });
                    }
                    bot.x = jx;
                    bot.y = jy;
                    bot.renderY = jy;
                    const jumpMoved = Math.abs(jx - prevX);
                    distWalked += jumpMoved;
                    moved += jumpMoved;
                    jumped = true;
                    break;
                }

                if (!jumped) {
                    break;
                }
            }

            bot.move_used = Math.min(MAX_MOVE_PER_TURN, (bot.move_used || 0) + moved);
            bot.facing = player.x >= bot.x ? 1 : -1;
            const durMs = waypoints.length > 1 ? Math.min(2200, Math.max(240, waypoints.length * 16)) : 0;
            if (waypoints.length > 1) {
                bot.walkAnim = {
                    waypoints,
                    fromX: startX,
                    fromY: startY,
                    toX: bot.x,
                    toY: bot.y,
                    start: performance.now(),
                    dur: durMs,
                };
            }
            return { moved, durMs };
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

        async _reportDungeonComplete(result) {
            if (this.sandboxStats.rewardSent) return;
            this.sandboxStats.rewardSent = true;
            if (result !== 'win' || !this.dungeonMode || !this.dungeonMode.dungeon) {
                this.sandboxStats.rewardSent = false;
                return this._reportSandboxComplete(result);
            }
            const dungeon = this.dungeonMode.dungeon;
            const diff = this.dungeonMode.difficulty || 'normal';
            try {
                const ds = global.DungeonDataStore;
                const loot = ds ? ds.getLootPreview(dungeon, diff) : { goldMin: 200, goldMax: 400, stoneLv: 1, stoneQty: 2, drops: [] };
                const headers = { 'Content-Type': 'application/json' };
                try {
                    const tok = localStorage.getItem('pl_auth_token');
                    if (tok) headers['Authorization'] = 'Bearer ' + tok;
                } catch (_) {}
                const res = await fetch('api/dungeon.php?action=claim_reward', {
                    method: 'POST',
                    headers,
                    credentials: 'include',
                    body: JSON.stringify({ dungeon_id: dungeon.id, difficulty: diff, loot }),
                });
                const data = await res.json();
                if (data && data.success) {
                    this.dungeonLootResult = data;
                    this.sandboxStats.rewardData = {
                        exp_gained: Number(data.exp_gained || 0),
                        coins_gained: Number(data.gold_gained || 0),
                        level: Number(data.level || 1),
                    };
                    if (typeof global.updateBattleOverRewards === 'function') {
                        global.updateBattleOverRewards({
                            rewards: this.sandboxStats.rewardData,
                            dungeonLoot: data,
                        });
                    }
                    if (typeof global.refreshCharacterHUD === 'function') {
                        global.refreshCharacterHUD();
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
                        if (this._isTerrainIndestructible()) {
                            this.scorchMarks.push({
                                x: ex,
                                y: ey,
                                r: Math.max(18, Math.round(cr * 0.72)),
                                life: 3.2,
                                maxLife: 3.2,
                            });
                        } else {
                            this.carves.push({ x: ex, y: ey, r: cr });
                            this._carveTerrainCircle(ex, ey, cr);
                            if (expTheme === 'axe' || expTheme === 'deep_slash') {
                                this.carves.push({ x: ex, y: ey + cr * 0.65, r: Math.round(cr * 0.85) });
                                this._carveTerrainCircle(ex, ey + cr * 0.65, Math.round(cr * 0.85));
                            }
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

                    // Floating damage numbers & immediate HP feedback ONLY at actual bullet impact
                    for (const h of exp.data.hits || []) {
                        const targetUnit = this._findUnitById(h.user_id) || this.players.guest;
                        if (targetUnit) {
                            const prevLiveHp = Number(targetUnit.hp || 0);
                            targetUnit.hp = Number(h.new_hp);
                            if (prevLiveHp > 0 && targetUnit.hp <= 0 && targetUnit !== this.players.host && !targetUnit.deathAnim) {
                                this._triggerUnitDeathAnim(targetUnit);
                            }
                        }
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
                            if (h.is_crit && typeof this._showBattleBanner === 'function') {
                                this._showBattleBanner('แม่นเวอร์! CRITICAL HIT', true);
                            }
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
                    const fallUnit = this._findUnitById(f.data.user_id) || this.players.guest;
                    if (!fallUnit) { f.finished = true; continue; }
                    f.vy += GRAVITY * 1.3 * dt;
                    f.curY += f.vy * dt;
                    if (f.curY >= Number(f.data.to_y)) {
                        f.curY = Number(f.data.to_y);
                        f.finished = true;
                        fallUnit.y = f.curY;
                        fallUnit.renderY = f.curY;
                        if (f.data.died) {
                            const prevFallHp = Number(fallUnit.hp || 0);
                            fallUnit.hp = 0;
                            if (prevFallHp > 0 && fallUnit !== this.players.host && !fallUnit.deathAnim) {
                                this._triggerUnitDeathAnim(fallUnit);
                            }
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
                        fallUnit.renderY = f.curY;
                        fallUnit.y = f.curY;
                        pendingFalls = true;
                    }
                }
                if (!pendingFalls) {
                    anim.fallsDone = true;
                }
            }

            // 4. Wait for projectiles, falls & death animations to play out before advancing turn/wave
            const allExplosionsDone = anim.explosions.every((e) => e.triggered);
            const hasPendingDeath = (
                (Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.some((e) => e && e.deathAnim && !e.deathAnim.done)) ||
                (this.players.guest && this.players.guest.deathAnim && !this.players.guest.deathAnim.done)
            );
            if (allProjectilesDone && allExplosionsDone && anim.fallsDone) {
                anim.postWait += dt;
                const minWait = anim.sim.min_wait ? Number(anim.sim.min_wait) : (anim.sim.skill === 'heal' ? 0.65 : (anim.sim.skill === 'skip' ? 0.35 : 0.45));
                if (anim.postWait >= minWait && (!hasPendingDeath || anim.postWait >= minWait + 1.5)) {
                    this._finalizeSimulationAnimation();
                }
            }
        }

        _triggerUnitDeathAnim(unit) {
            if (!unit || unit.deathAnim) return;
            const isBoss = Boolean(unit.isBoss);
            const dur = isBoss ? 1250 : 750;
            unit.deathAnim = {
                start: performance.now(),
                dur,
                isBoss,
                burstStep: 0,
                done: false,
            };
            const cx = unit.x;
            const cy = unit.y + (isBoss ? -48 : -24);
            if (isBoss) {
                this.screenShake = Math.max(this.screenShake, 14);
                this.shockwaves.push({ x: cx, y: cy, r: 12, maxR: 135, alpha: 1.0 });
                SoundFX.playExplosion(true);
            } else {
                SoundFX.playExplosion(false);
            }
            const count = isBoss ? 48 : 22;
            for (let k = 0; k < count; k++) {
                const ang = (Math.PI * 2 * k) / count + (Math.random() - 0.5) * 0.2;
                const spd = (isBoss ? 90 : 50) + Math.random() * (isBoss ? 160 : 85);
                this.particles.push({
                    x: cx + (Math.random() - 0.5) * (isBoss ? 44 : 18),
                    y: cy + (Math.random() - 0.5) * (isBoss ? 44 : 18),
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 45,
                    r: (isBoss ? 4 : 2.5) + Math.random() * 3,
                    color: k % 3 === 0 ? '#fef08a' : (k % 3 === 1 ? '#f87171' : '#e2e8f0'),
                    gravity: 160,
                    life: (isBoss ? 0.95 : 0.6) + Math.random() * 0.35,
                    maxLife: isBoss ? 1.3 : 0.95,
                });
            }
        }

        _finalizeSimulationAnimation() {
            const anim = this.activeAnimations;
            if (!anim) return;
            const sim = anim.sim;

            // Apply authoritative HP, Delays, Wind, Turn, and Winner ONLY after animation completes
            if (sim.hp_updates) {
                if (sim.hp_updates.host !== undefined) this.players.host.hp = Number(sim.hp_updates.host);
                if (!this.dungeonMode && sim.hp_updates.guest !== undefined) {
                    const prevG = Number(this.players.guest.hp || 0);
                    this.players.guest.hp = Number(sim.hp_updates.guest);
                    if (prevG > 0 && this.players.guest.hp <= 0 && !this.players.guest.deathAnim) {
                        this._triggerUnitDeathAnim(this.players.guest);
                    }
                }
            }
            if (this.dungeonMode && Array.isArray(sim.final_enemy_hps) && Array.isArray(this.dungeonEnemies)) {
                sim.final_enemy_hps.forEach((fh) => {
                    const en = this._findUnitById(fh.user_id);
                    if (en) {
                        const prevE = Number(en.hp || 0);
                        en.hp = Number(fh.hp);
                        if (prevE > 0 && en.hp <= 0 && !en.deathAnim) {
                            this._triggerUnitDeathAnim(en);
                        }
                    }
                });
            }
            if (sim.delays) {
                const shooterUnit = this._findUnitById(sim.shooter_id);
                if (shooterUnit && sim.delays.shooter_delay !== undefined) {
                    shooterUnit.delay = Number(sim.delays.shooter_delay);
                } else {
                    if (sim.delays.host !== undefined) this.players.host.delay = Number(sim.delays.host);
                    if (sim.delays.guest !== undefined) this.players.guest.delay = Number(sim.delays.guest);
                }
            }
            if (this.windSpeed !== Number(sim.new_wind.speed) || this.windDirection !== Number(sim.new_wind.direction)) {
                this.prevWindSpeed = this.windSpeed;
                this.prevWindDirection = this.windDirection;
            }
            if (sim.new_wind) {
                this.windSpeed = Number(sim.new_wind.speed);
                this.windDirection = Number(sim.new_wind.direction);
            }

            this.players.host.move_used = 0;
            this.players.guest.move_used = 0;
            if (Array.isArray(this.dungeonEnemies)) {
                this.dungeonEnemies.forEach((e) => { if (e) e.move_used = 0; });
            }
            if (Array.isArray(this.teamUnits) && this.teamUnits.length > 0) {
                const blueAlive = (sim.team_hp_updates || []).some((u) => {
                    const unit = this._findUnitById(u.user_id);
                    return unit && unit.team === 'blue' && u.hp > 0;
                }) || this.teamUnits.some((u) => u && u.team === 'blue' && u.hp > 0);
                const redAlive = (sim.team_hp_updates || []).some((u) => {
                    const unit = this._findUnitById(u.user_id);
                    return unit && unit.team === 'red' && u.hp > 0;
                }) || this.teamUnits.some((u) => u && u.team === 'red' && u.hp > 0);
                if (Array.isArray(sim.team_hp_updates)) {
                    sim.team_hp_updates.forEach((tu) => {
                        const unit = this._findUnitById(tu.user_id);
                        if (!unit) return;
                        unit.hp = Number(tu.hp);
                        if (unit.skillRuntime && tu.rage !== undefined) unit.skillRuntime.currentRage = Number(tu.rage);
                        if (unit.hp <= 0 && !unit.isGhost) {
                            const hasAlly = unit.team === 'blue' ? blueAlive : redAlive;
                            if (hasAlly) {
                                unit.isGhost = true;
                                unit.y = Math.max(150, unit.y - 80);
                                unit.renderY = unit.y;
                                if (!this.energyOrbs || this.energyOrbs.length === 0) this._spawnEnergyOrbs(5);
                                this._appendBattleLog(`${unit.display_name} เข้าสู่ Ghost Mode!`, 'sys');
                            }
                        }
                    });
                }
                this.teamUnits.forEach((u) => {
                    if (u) { u.move_used = 0; u.ghostMoveUsed = 0; }
                });
                this._buildTurnOrderQueue();
            }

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
            if (this.dungeonMode) {
                this._buildTurnOrderQueue();
                const nextEnemy = this._findUnitById(this.currentTurnUserId);
                if (nextEnemy && nextEnemy !== this.players.host && nextEnemy.hp > 0) {
                    this.players.guest = nextEnemy;
                } else {
                    this._syncDungeonPrimaryGuest();
                }
            }

            const nextPlayer = this._findUnitById(this.currentTurnUserId) || this.players.host;
            const nextRole = Number(this.currentTurnUserId) === Number(this.players.host.user_id) ? 'host' : 'guest';
            if (nextPlayer && nextPlayer.skillRuntime && global.SkillConfig) {
                global.SkillConfig.onTurnStart(nextPlayer.skillRuntime);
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
                    const won = Number(this.winnerId) === Number(this.players.host.user_id);
                    this._reportDungeonComplete(won ? 'win' : 'loss');
                } else if (this.mode === 'sandbox') {
                    const won = Number(this.winnerId) === Number(this.players.host.user_id);
                    this._reportSandboxComplete(won ? 'win' : 'loss');
                } else if (this.mode === 'team' && this.onTeamMatchEnd) {
                    this.onTeamMatchEnd({ winnerTeam: sim.winner_team || (Number(this.winnerId) === Number(this.myUserId) ? (this._me()?.team || 'blue') : 'red') });
                }
            } else {
                const bannerName = nextPlayer && nextPlayer.display_name ? nextPlayer.display_name : 'BOT TURN';
                this._showTurnBanner(this._isMyTurn() ? 'YOUR TURN!' : ((this.mode === 'sandbox' || this.mode === 'team') ? `TURN: ${bannerName}` : 'OPPONENT TURN'));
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
                } else if (this.mode === 'team' && nextPlayer && nextPlayer.isBot) {
                    setTimeout(() => this._runTeamBotAI(), 750);
                }
            }
        }

        // ---------------------------------------------------------------------
        // SMOOTH 60FPS MOVEMENT & TERRAIN SNAPPING
        // ---------------------------------------------------------------------
        _tryStepOnTerrain(curX, curY, nextX, maxClimb = MAX_CLIMB_HEIGHT) {
            if (nextX < 24 || nextX > CANVAS_WIDTH - 24) return null;
            if (!isSolid(this.mapId, nextX, curY - 1, this.carves)) {
                return findGroundY(this.mapId, nextX, curY, this.carves);
            }
            for (let climb = 1; climb <= maxClimb; climb++) {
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

            // Ghost Mode free-flight controls to collect sky Energy Orbs
            if (me.isGhost) {
                let gx = 0; let gy = 0;
                if (this.keys.ArrowLeft || this.keys.KeyA) gx -= 1;
                if (this.keys.ArrowRight || this.keys.KeyD) gx += 1;
                if (this.keys.ArrowUp || this.keys.KeyW) gy -= 1;
                if (this.keys.ArrowDown || this.keys.KeyS) gy += 1;
                if ((gx !== 0 || gy !== 0) && (me.ghostMoveUsed || 0) < 460) {
                    const len = Math.hypot(gx, gy);
                    const step = Math.min(460 - (me.ghostMoveUsed || 0), 185 * dt);
                    me.x = clamp(me.x + (gx / len) * step, 40, CANVAS_WIDTH - 40);
                    me.y = clamp(me.y + (gy / len) * step, 80, 540);
                    me.renderY = me.y;
                    if (gx !== 0) me.facing = gx > 0 ? 1 : -1;
                    me.ghostMoveUsed = (me.ghostMoveUsed || 0) + step;
                    this._checkGhostOrbPickup(me);
                }
                return;
            }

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
                const pwFill = document.getElementById('power-bar-fill');
                if (pwFill) pwFill.style.width = `${Math.max(0, Math.min(100, this.power))}%`;
                const pwVal = document.getElementById('hud-power-val');
                if (pwVal) pwVal.textContent = `${Math.round(this.power)}%`;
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
                            if (this.mode === 'team') {
                this._runTeamSkip(this._me(), fromFreeze);
                return;
            }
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

            // Skill hotkeys 1-8, F, R, Q, E, Y, B (POW), U (Pet)
            if (global.SkillConfig && Array.isArray(global.SkillConfig.SKILLS) && !this.isCharging) {
                const match = global.SkillConfig.SKILLS.find((s) => {
                    const k = String(s.key || '').toUpperCase();
                    return 'Digit' + k === e.code || 'Numpad' + k === e.code || 'Key' + k === e.code;
                });
                if (match) {
                    this.activateBattleSkill(match.id);
                    return;
                }
            }
            if (e.code === 'KeyU' && !this.isCharging && typeof global.selectPetSkill === 'function') {
                global.selectPetSkill();
                return;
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

        _trackQuestEvent(conditionType, amount = 1, targetId = null) {
            try {
                const headers = { 'Content-Type': 'application/json' };
                const tok = localStorage.getItem('pl_auth_token');
                if (tok) headers['Authorization'] = 'Bearer ' + tok;
                fetch('api/quest.php?action=track', {
                    method: 'POST',
                    headers,
                    credentials: 'include',
                    body: JSON.stringify({
                        condition_type: conditionType,
                        amount: Math.max(1, Number(amount || 1)),
                        target_id: targetId || null,
                    }),
                }).then(() => {
                    if (typeof global.refreshQuestBadge === 'function') global.refreshQuestBadge();
                }).catch(() => {});
            } catch (_) {}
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

            // Faint temporary scorch marks on indestructible PVE/Boss ground
            for (let i = this.scorchMarks.length - 1; i >= 0; i--) {
                const sm = this.scorchMarks[i];
                sm.life -= dt;
                if (sm.life <= 0) this.scorchMarks.splice(i, 1);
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
        _enforceGroundSnap(dt) {
            if (this.status !== 'active' || this.isAnimating) return;
            const allUnits = this._getAliveTurnUnits();
            for (const u of allUnits) {
                if (!u || u.hp <= 0 || u.flying || u.walkAnim) continue;
                const groundY = getGroundY(this.mapId, u.x, u.y, this.carves);
                if (u.y > groundY + 0.5) {
                    // Push unit cleanly up onto surface if buried in terrain
                    u.y = groundY;
                    u.renderY = groundY;
                    u._fallVy = 0;
                } else if (u.y < groundY - 0.5) {
                    // Smoothly drop unit via gravity onto crater floor
                    u._fallVy = Math.min(900, (u._fallVy || 0) + GRAVITY * 1.4 * dt);
                    u.y = Math.min(groundY, u.y + u._fallVy * dt);
                    u.renderY = u.y;
                    if (u.y >= PITFALL_Y) {
                        u.hp = 0;
                    }
                } else {
                    u._fallVy = 0;
                }
            }
        }

        _loop(now) {
            const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
            this.lastFrameTime = now;

            this._updateMovementAndAiming(dt);
            this._updateSimulationAnimations(dt);
            this._enforceGroundSnap(dt);
            this._updateEffects(dt);
            this._render();

            this.rafId = requestAnimationFrame(this._loop);
        }

        _getActiveBgSrc() {
            if (this.dungeonMode && this.dungeonMode.dungeon) {
                const d = this.dungeonMode.dungeon;
                if (d.stageBg) return d.stageBg;
                const mapCore = {
                    slime_forest: 'assets/pve_stages/stage_1_bg.png',
                    sky_sanctuary: 'assets/pve_stages/stage_2_bg.png',
                    ocean_palace: 'assets/pve_stages/stage_3_bg.png',
                };
                if (mapCore[d.id]) return mapCore[d.id];
            }
            return 'Play_BG.png';
        }

        _getBgImage(src) {
            if (!this._bgCache) this._bgCache = Object.create(null);
            let entry = this._bgCache[src];
            if (!entry) {
                const img = new Image();
                entry = { img, ready: false };
                this._bgCache[src] = entry;
                img.onload = () => { entry.ready = Boolean(img.naturalWidth > 0); };
                img.onerror = () => { entry.ready = false; };
                img.src = src + (src.includes('?') ? '' : '?v=128');
            }
            return entry.ready ? entry.img : null;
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

            // 1. Real Stage / Play_BG Background Image (Fallback: sky gradient + castle parallax)
            const bgImg = this._getBgImage(this._getActiveBgSrc()) || this._getBgImage('Play_BG.png');
            if (bgImg && bgImg.naturalWidth > 0) {
                const scale = Math.max(CANVAS_WIDTH / bgImg.naturalWidth, CANVAS_HEIGHT / bgImg.naturalHeight);
                const dw = Math.round(bgImg.naturalWidth * scale);
                const dh = Math.round(bgImg.naturalHeight * scale);
                const dx = Math.round((CANVAS_WIDTH - dw) * 0.5);
                const dy = Math.round((CANVAS_HEIGHT - dh) * 0.5);
                ctx.drawImage(bgImg, dx, dy, dw, dh);
            } else {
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

            // 2a. Temporary scorch decals on indestructible terrain
            this._drawScorchMarks(ctx);

            // 2b. Themed ambient motes (pollen, bubbles, embers, snow, stars)
            this._drawAmbientParticles(ctx);

            // 3. Abyss danger glow at y >= 700
            const abyssGrad = ctx.createLinearGradient(0, PITFALL_Y - 10, 0, CANVAS_HEIGHT);
            abyssGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
            abyssGrad.addColorStop(1, 'rgba(239, 68, 68, 0.35)');
            ctx.fillStyle = abyssGrad;
            ctx.fillRect(0, PITFALL_Y - 10, CANVAS_WIDTH, CANVAS_HEIGHT - PITFALL_Y + 10);

            // 4. Characters & aiming guide (keep dying monsters/bosses visible until deathAnim ends)
            if (Array.isArray(this.teamUnits) && this.teamUnits.length > 0) {
                this._drawEnergyOrbs(ctx);
                for (const u of this.teamUnits) {
                    if (u && (u.hp > 0 || u.isGhost || (u.deathAnim && !u.deathAnim.done))) {
                        this._drawCharacter(ctx, u, u.team === 'red' ? '#ff4d4d' : '#38bdf8');
                    }
                }
            } else {
                if (this.players.host) this._drawCharacter(ctx, this.players.host, '#38bdf8');
                if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0) {
                    for (const en of this.dungeonEnemies) {
                        if (en && (en.hp > 0 || (en.deathAnim && !en.deathAnim.done))) {
                            this._drawCharacter(ctx, en, '#f43f5e');
                        }
                    }
                } else if (this.players.guest) {
                    this._drawCharacter(ctx, this.players.guest, '#f43f5e');
                }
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
                    const isWin = Boolean(me && Number(this.winnerId) === Number(me.user_id));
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

        _buildGameOverSummary() {
            const me = this._me() || this.players.host || {};
            const opp = this._opponent() || this.players.guest || {};
            const myRole = this.myRole === 'guest' ? 'guest' : 'host';
            const oppRole = myRole === 'host' ? 'guest' : 'host';
            const isWin = Boolean(me && Number(this.winnerId) === Number(me.user_id));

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
                isDungeon: Boolean(this.dungeonMode),
                dungeonId: (this.dungeonMode && this.dungeonMode.dungeon && this.dungeonMode.dungeon.id) || null,
                dungeonName: (this.dungeonMode && this.dungeonMode.dungeon && this.dungeonMode.dungeon.name) || null,
                dungeonObj: (this.dungeonMode && this.dungeonMode.dungeon) || null,
                difficulty: (this.dungeonMode && this.dungeonMode.difficulty) || this.sandboxDifficulty || 'normal',
                mapId: this.mapId,
                sessionId: this.sessionId || null,
                drawToken: this.sandboxDrawToken || null,
                isWin,
                turns: this.mode === 'sandbox' ? this.sandboxStats.turns : this.turnNumber,
                rewards: rewardObj,
                dungeonLoot: this.dungeonLootResult || null,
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
                    active_pet: me.active_pet || null,
                    deployed_pet: me.deployed_pet || me.active_pet || null,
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
                    active_pet: opp.active_pet || null,
                    deployed_pet: opp.deployed_pet || opp.active_pet || null,
                    isBoss: Boolean(this.dungeonMode),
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

            // Logo-inspired Fortress Castle Silhouette in Parallax Background
            if (this.mapId === 'green_valley' || this.mapId === 'sky_fortress' || this.mapId === 'elven_sky') {
                ctx.save();
                ctx.globalAlpha = 0.55;
                const cx = 640;
                const cy = 340;
                // Central keep & towers
                ctx.fillStyle = '#334155';
                ctx.fillRect(cx - 110, cy - 30, 220, 120);
                ctx.fillRect(cx - 145, cy - 55, 48, 145);
                ctx.fillRect(cx + 97, cy - 55, 48, 145);
                ctx.fillRect(cx - 38, cy - 82, 76, 172);
                // Battlements
                ctx.fillStyle = '#475569';
                for (let bx = cx - 145; bx <= cx + 135; bx += 18) {
                    ctx.fillRect(bx, cy - 64, 10, 10);
                }
                // Sapphire Crystal Spire on top
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(cx - 6, cy - 104, 12, 20);
                ctx.fillStyle = '#facc15';
                ctx.fillRect(cx - 10, cy - 86, 20, 6);
                // Left Blue Gold-Cross Banner & Right Royal Purple Banner
                ctx.fillStyle = '#2563eb';
                ctx.fillRect(cx - 131, cy - 10, 20, 44);
                ctx.fillStyle = '#facc15';
                ctx.fillRect(cx - 123, cy - 4, 4, 30);
                ctx.fillRect(cx - 129, cy + 4, 16, 4);
                ctx.fillStyle = '#7e22ce';
                ctx.fillRect(cx + 111, cy - 10, 20, 44);
                ctx.fillStyle = '#e2e8f0';
                ctx.fillRect(cx + 117, cy + 2, 8, 14);
                ctx.restore();
            }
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
                    let curStepX;
                    let curStepY;
                    let isJumpingStep = false;
                    if (Array.isArray(w.waypoints) && w.waypoints.length > 1) {
                        const fIdx = Math.min(w.waypoints.length - 1, t * (w.waypoints.length - 1));
                        const i0 = Math.floor(fIdx);
                        const i1 = Math.min(w.waypoints.length - 1, i0 + 1);
                        const frac = fIdx - i0;
                        const p0 = w.waypoints[i0];
                        const p1 = w.waypoints[i1];
                        curStepX = p0.x + (p1.x - p0.x) * frac;
                        curStepY = p0.y + (p1.y - p0.y) * frac;
                        isJumpingStep = Boolean((p0 && p0.jump) || (p1 && p1.jump));
                    } else {
                        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
                        curStepX = w.fromX + (w.toX - w.fromX) * e;
                        curStepY = w.fromY + (w.toY - w.fromY) * e;
                    }
                    animX = curStepX - px;
                    animY = curStepY - py;
                    if (!player.flying && !isJumpingStep) animY -= Math.abs(Math.sin(t * Math.PI * 5)) * 4;
                    if (!player.flying && nowMs - (player._lastDust || 0) > 90) {
                        player._lastDust = nowMs;
                        this.particles.push({
                            x: px + animX + (Math.random() - 0.5) * 10,
                            y: py + animY - 2,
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

            let deathAlpha = 1;
            let deathScaleX = 1;
            let deathScaleY = 1;
            let deathShakeX = 0;
            let deathLiftY = 0;
            let deathFlashWhite = false;
            if (dead && player.deathAnim) {
                const da = player.deathAnim;
                const dFrac = (nowMs - da.start) / Math.max(1, da.dur);
                if (dFrac >= 1) {
                    da.done = true;
                    return;
                }
                if (da.isBoss) {
                    // Dramatic boss multi-burst death sequence
                    const stepMarks = [0.22, 0.48, 0.74];
                    if (da.burstStep < stepMarks.length && dFrac >= stepMarks[da.burstStep]) {
                        da.burstStep++;
                        const bx = px + (Math.random() - 0.5) * 64;
                        const by = py - 48 + (Math.random() - 0.5) * 56;
                        this._spawnExplosion(bx, by, 38);
                        this.screenShake = Math.max(this.screenShake, 8);
                    }
                    deathShakeX = Math.sin(dFrac * 58) * 8 * (1 - dFrac * 0.4);
                    const swell = 1 + Math.sin(dFrac * Math.PI) * 0.14;
                    deathScaleX = swell;
                    deathScaleY = swell;
                    deathAlpha = dFrac < 0.65 ? 1 : Math.max(0, 1 - (dFrac - 0.65) / 0.35);
                    deathFlashWhite = Math.floor(dFrac * 18) % 2 === 0;
                } else {
                    // Minion squash/lift dissolve death animation
                    deathShakeX = Math.sin(dFrac * 42) * 5 * (1 - dFrac);
                    deathScaleX = 1 + dFrac * 0.25;
                    deathScaleY = Math.max(0.12, 1 - dFrac * 0.78);
                    deathLiftY = -Math.sin(Math.min(1, dFrac * 1.4) * Math.PI) * 14;
                    deathAlpha = Math.max(0, 1 - Math.pow(dFrac, 1.35));
                    deathFlashWhite = dFrac < 0.28;
                }
            }

            ctx.save();
            // Round the anchor so a moving sprite never shivers between pixels.
            ctx.translate(Math.round(px + animX + deathShakeX), Math.round(py + animY + deathLiftY));

            // Ground shadow
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.beginPath();
            ctx.ellipse(0, 2, 16, 5, 0, 0, Math.PI * 2);
            ctx.fill();

            // Active turn ring
            if (isTurn && !dead) {
                const pulse = 0.65 + Math.sin(performance.now() * 0.008) * 0.25;
                ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.ellipse(0, 0, 24, 8, 0, 0, Math.PI * 2);
                ctx.stroke();
            }

            this._drawDeployedPet(ctx, player, animX, animY);

            if (player.isGhost) {
                const ghostFloat = Math.sin(performance.now() * 0.005 + px) * 6;
                ctx.save();
                ctx.globalAlpha = 0.88;
                ctx.strokeStyle = player.team === 'red' ? 'rgba(255,77,77,0.75)' : 'rgba(56,189,248,0.75)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(0, -28 + ghostFloat, 28, 0, Math.PI * 2);
                ctx.stroke();
                if (this.ghostSpriteImg && this.ghostSpriteImg.complete && this.ghostSpriteImg.naturalWidth > 0) {
                    ctx.imageSmoothingEnabled = false;
                    ctx.scale(player.facing >= 0 ? 1 : -1, 1);
                    ctx.drawImage(this.ghostSpriteImg, -30, -60 + ghostFloat, 60, 60);
                } else {
                    ctx.fillStyle = '#7dd3fc';
                    ctx.beginPath();
                    ctx.arc(0, -28 + ghostFloat, 16, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            } else if (dead) {
                ctx.globalAlpha = player.deathAnim ? deathAlpha : 0.45;
                if (player.deathAnim && (deathScaleX !== 1 || deathScaleY !== 1)) {
                    ctx.scale(deathScaleX, deathScaleY);
                }
            } else if (player.skillRuntime && Number(player.skillRuntime.stealthTurns || 0) > 0) {
                const meUnit = this._me();
                const sameTeam = meUnit && player.team && meUnit.team === player.team;
                ctx.globalAlpha = sameTeam ? 0.46 : 0.16;
            }

            // Dungeon Boss & Minion High-Detail Pixel Art Sprite Rendering (Idle Breathing / Floating)
            if (player.isGhost) {
                // Ghost sprite already drawn above
            } else if (player.dungeonSprite && global.WeaponConfig) {
                const dImg = global.WeaponConfig.getSpriteImage(player.dungeonSprite);
                const dSize = Number(player.dungeonSize || 48);
                // Integer scale only (1:1 for bosses, 1:2 for minions) so every
                // source pixel maps to whole screen pixels. No mixels.
                const drawW = player.isBoss ? 128 : 64;
                const drawH = drawW;
                const floatY = (player.flying
                    ? Math.sin(performance.now() * 0.0045 + px) * 6
                    : Math.sin(performance.now() * 0.005 + px) * 2) * (dead ? 0 : 1);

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
                    if (deathFlashWhite) {
                        ctx.filter = 'brightness(2.4) contrast(1.15)';
                    }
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
                    active_pet: player.active_pet || null,
                    noPetOverlay: Boolean((player.deployed_pet || player.active_pet) && global.PetConfig),
                    noEnhanceEffects: true,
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

            // Nameplate & mini HP bar above character (Team Red #ff4d4d vs Team Blue #38bdf8 with black border)
            if (!player.isGhost) {
                const hpPct = clamp(player.hp / Math.max(1, player.max_hp), 0, 1);
                ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
                ctx.fillRect(-26, -62, 52, 7);
                ctx.fillStyle = hpPct > 0.45 ? '#22c55e' : (hpPct > 0.2 ? '#f59e0b' : '#ef4444');
                ctx.fillRect(-25, -61, 50 * hpPct, 5);
            }

            const teamNameColor = player.team === 'red' ? '#ff4d4d' : (player.team === 'blue' ? '#38bdf8' : accentColor || '#ffffff');
            const nameText = `${player.isGhost ? '[GHOST] ' : ''}Lv.${Number(player.level || 1)} ${player.display_name || player.username || 'Hero'}`;
            ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = '#000000';
            ctx.strokeText(nameText, 0, -68);
            ctx.fillStyle = teamNameColor;
            ctx.fillText(nameText, 0, -68);

            ctx.restore();
        }

        _drawAimingGuide(ctx) {
            const me = this._me();
            if (!me) return;

            // Ghost Mode free-flight controls to collect sky Energy Orbs
            if (me.isGhost) {
                let gx = 0; let gy = 0;
                if (this.keys.ArrowLeft || this.keys.KeyA) gx -= 1;
                if (this.keys.ArrowRight || this.keys.KeyD) gx += 1;
                if (this.keys.ArrowUp || this.keys.KeyW) gy -= 1;
                if (this.keys.ArrowDown || this.keys.KeyS) gy += 1;
                if ((gx !== 0 || gy !== 0) && (me.ghostMoveUsed || 0) < 460) {
                    const len = Math.hypot(gx, gy);
                    const step = Math.min(460 - (me.ghostMoveUsed || 0), 185 * dt);
                    me.x = clamp(me.x + (gx / len) * step, 40, CANVAS_WIDTH - 40);
                    me.y = clamp(me.y + (gy / len) * step, 80, 540);
                    me.renderY = me.y;
                    if (gx !== 0) me.facing = gx > 0 ? 1 : -1;
                    me.ghostMoveUsed = (me.ghostMoveUsed || 0) + step;
                    this._checkGhostOrbPickup(me);
                }
                return;
            }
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

        _drawScorchMarks(ctx) {
            if (!this.scorchMarks || !this.scorchMarks.length) return;
            ctx.save();
            for (const sm of this.scorchMarks) {
                const alpha = clamp(sm.life / sm.maxLife, 0, 1);
                ctx.globalAlpha = alpha * 0.45;
                ctx.fillStyle = '#0f0a08';
                ctx.beginPath();
                ctx.ellipse(sm.x, sm.y, sm.r, Math.max(6, sm.r * 0.42), 0, 0, Math.PI * 2);
                ctx.fill();

                if (alpha > 0.35) {
                    ctx.globalAlpha = (alpha - 0.35) * 0.45;
                    ctx.fillStyle = '#fb923c';
                    ctx.beginPath();
                    ctx.ellipse(sm.x, sm.y, sm.r * 0.55, Math.max(3, sm.r * 0.22), 0, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.restore();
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

            // Ghost Mode free-flight controls to collect sky Energy Orbs
            if (me.isGhost) {
                let gx = 0; let gy = 0;
                if (this.keys.ArrowLeft || this.keys.KeyA) gx -= 1;
                if (this.keys.ArrowRight || this.keys.KeyD) gx += 1;
                if (this.keys.ArrowUp || this.keys.KeyW) gy -= 1;
                if (this.keys.ArrowDown || this.keys.KeyS) gy += 1;
                if ((gx !== 0 || gy !== 0) && (me.ghostMoveUsed || 0) < 460) {
                    const len = Math.hypot(gx, gy);
                    const step = Math.min(460 - (me.ghostMoveUsed || 0), 185 * dt);
                    me.x = clamp(me.x + (gx / len) * step, 40, CANVAS_WIDTH - 40);
                    me.y = clamp(me.y + (gy / len) * step, 80, 540);
                    me.renderY = me.y;
                    if (gx !== 0) me.facing = gx > 0 ? 1 : -1;
                    me.ghostMoveUsed = (me.ghostMoveUsed || 0) + step;
                    this._checkGhostOrbPickup(me);
                }
                return;
            }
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
            const isWin = me && Number(this.winnerId) === Number(me.user_id);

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
            if (this.mode === 'team') {
                this._runTeamSkip(this._me(), fromFreeze);
                return;
            }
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

        _appendBattleLog(msg, cls = 'sys') {
            if (!msg) return;
            this.battleLogLines = this.battleLogLines || [];
            this.battleLogLines.push({ msg: String(msg), cls });
            if (this.battleLogLines.length > 5) {
                this.battleLogLines = this.battleLogLines.slice(-5);
            }
            const feed = document.getElementById('battle-hud-chat-log');
            if (!feed) return;
            feed.innerHTML = this.battleLogLines.map((item) => {
                const safe = String(item.msg).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                return `<div class="battle-chat-line ${item.cls}">${safe}</div>`;
            }).join('');
        }

        _showBattleBanner(text, isCrit = false) {
            const el = document.getElementById('battle-turn-banner');
            if (!el) return;
            el.textContent = text;
            el.classList.remove('show', 'is-crit');
            if (isCrit) el.classList.add('is-crit');
            void el.offsetWidth;
            el.classList.add('show');
        }

        _triggerPowCutin() {
            const ov = document.getElementById('pow-cutin-overlay');
            if (!ov) return;
            ov.classList.remove('active');
            void ov.offsetWidth;
            ov.classList.add('active');
            setTimeout(() => ov.classList.remove('active'), 1120);
        }

        _syncHtmlHud() {
            const pEl = document.getElementById('hud-current-player');
            const dEl = document.getElementById('hud-delays');
            const wEl = document.getElementById('wind-value');
            const lwEl = document.getElementById('hud-last-wind');
            const aEl = document.getElementById('hud-angle-val');
            const pwEl = document.getElementById('hud-power-val');
            const pwFill = document.getElementById('power-bar-fill');
            const lastPwMarker = document.getElementById('power-bar-last-marker');
            const host = this.players.host;
            const guest = this.players.guest;
            const me = this._me();
            const activeP = this._findUnitById(this.currentTurnUserId) || (host && Number(this.currentTurnUserId) === Number(host.user_id) ? host : guest);

            // Reset turn timer whenever active turn owner or turn number changes
            const turnKey = `${this.turnNumber}_${this.currentTurnUserId}`;
            const isMyTurnNow = this._isMyTurn();
            const gameScreenEl = document.getElementById('screen-game');
            if (gameScreenEl) {
                const shouldHide = Boolean(this.status === 'active' && (this.isAnimating || !isMyTurnNow));
                gameScreenEl.classList.toggle('hud-auto-hide', shouldHide);
            }
            if (this._lastHudTurnId !== turnKey) {
                this._lastHudTurnId = turnKey;
                this.turnStartMs = performance.now();
                this.isCharging = false;
                this.fireBtnHeld = false;
                this.power = 0;
                const pf = document.getElementById('power-bar-fill');
                if (pf) pf.style.width = '0%';
                const pv = document.getElementById('hud-power-val');
                if (pv) pv.textContent = '0%';
                const fb = document.getElementById('btn-giant-fire');
                if (fb) fb.classList.remove('charging');
                if (activeP) {
                    this._appendBattleLog(`เทิร์น ${this.turnNumber}: ${activeP.display_name || activeP.username || 'Unit'}`, 'sys');
                }
                if (this.status === 'active' && isMyTurnNow) {
                    this._showBattleBanner('ถึงรอบคุณยิง!!', false);
                }
            }

            if (pEl && activeP) {
                pEl.textContent = activeP.display_name || activeP.username || '---';
            }
            if (dEl && host) {
                if (this.dungeonMode && Array.isArray(this.turnOrderQueue) && this.turnOrderQueue.length > 1) {
                    const qText = this.turnOrderQueue.slice(0, 3).map((u, idx) => {
                        const shortName = u === host ? 'P1' : (u.display_name || 'Bot').slice(0, 10);
                        return (idx === 0 ? '▶ ' : '') + `${shortName}:${u.delay || 0}`;
                    }).join(' | ');
                    dEl.textContent = qText;
                } else if (guest) {
                    dEl.textContent = `P1: ${host.delay || 0} | P2: ${guest.delay || 0}`;
                }
            }
            if (wEl) {
                const dir = this.windSpeed < 0.05 ? '•' : (this.windDirection >= 0 ? '→' : '←');
                wEl.textContent = `${dir} ${Number(this.windSpeed || 0).toFixed(1)}`;
            }
            if (lwEl) {
                const pDir = this.prevWindSpeed < 0.05 ? '•' : (this.prevWindDirection >= 0 ? '→' : '←');
                lwEl.textContent = `Last Round ${pDir} ${Number(this.prevWindSpeed || 0).toFixed(1)}`;
            }
            const timerEl = document.getElementById('hud-timer');
            if (timerEl) {
                const elapsed = Math.floor((performance.now() - (this.turnStartMs || performance.now())) / 1000);
                const left = Math.max(1, 20 - (elapsed % 20));
                timerEl.textContent = String(left);
                timerEl.classList.toggle('urgent', left <= 5);
            }

            if (aEl) aEl.textContent = `${Math.round(this.angle)}°`;
            const pct = Math.round(this.power);
            if (pwEl) pwEl.textContent = `${pct}%`;
            if (pwFill) pwFill.style.width = `${pct}%`;
            if (lastPwMarker) {
                if (this.prevPower !== null && this.prevPower >= 0) {
                    lastPwMarker.style.display = 'block';
                    lastPwMarker.style.left = `${clamp(Math.round(this.prevPower), 0, 100)}%`;
                } else {
                    lastPwMarker.style.display = 'none';
                }
            }

            // Angle dial needle rotation
            const dialCanvas = document.getElementById('hud-angle-dial-needle');
            if (dialCanvas) {
                const dCtx = dialCanvas.getContext('2d');
                if (dCtx) {
                    const dw = dialCanvas.width;
                    const dh = dialCanvas.height;
                    dCtx.clearRect(0, 0, dw, dh);
                    const rad = -(Number(this.angle || 45) * Math.PI) / 180;
                    const rLen = dw * 0.34;
                    dCtx.save();
                    dCtx.translate(dw / 2, dh / 2);
                    dCtx.strokeStyle = '#ffd700';
                    dCtx.lineWidth = 3;
                    dCtx.lineCap = 'round';
                    dCtx.beginPath();
                    dCtx.moveTo(0, 0);
                    dCtx.lineTo(Math.cos(rad) * rLen, Math.sin(rad) * rLen);
                    dCtx.stroke();
                    dCtx.restore();
                }
            }

            // Zone 1: Player Avatar, Pet & Level/Nameplate (throttled ~90ms)
            const nowMs = performance.now();
            if (me && nowMs - (this._lastAvatarHudMs || 0) >= 90) {
                this._lastAvatarHudMs = nowMs;
                const avName = document.getElementById('hud-avatar-name');
                const avVip = document.getElementById('hud-avatar-vip');
                if (avName) avName.textContent = me.display_name || me.username || 'Hero';
                if (avVip) avVip.textContent = `Lv.${Number(me.level || 1)}`;

                const avCv = document.getElementById('hud-avatar-canvas');
                if (avCv && global.PixelAuth && typeof global.PixelAuth.drawPixelAvatar === 'function') {
                    const actx = avCv.getContext('2d');
                    actx.imageSmoothingEnabled = false;
                    actx.clearRect(0, 0, avCv.width, avCv.height);
                    global.PixelAuth.drawPixelAvatar(actx, 64, 72, 1.9, {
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
                        noPetOverlay: true,
                        timeSec: nowMs / 1000,
                    }, Math.floor(nowMs / 100));
                }

                const petObj = me.deployed_pet || me.active_pet || null;
                const petLvEl = document.getElementById('hud-pet-lv');
                const petCv = document.getElementById('hud-pet-avatar-canvas');
                if (petObj && petCv && global.PetConfig && typeof global.PetConfig.drawPet === 'function') {
                    const pctx = petCv.getContext('2d');
                    pctx.imageSmoothingEnabled = false;
                    pctx.clearRect(0, 0, petCv.width, petCv.height);
                    global.PetConfig.drawPet(pctx, petObj, 32, 54, 44, {
                        row: 0,
                        col: global.PetConfig.idleFrame(nowMs),
                        flip: false,
                    });
                    if (petLvEl) {
                        petLvEl.style.display = 'block';
                        petLvEl.textContent = `LV.${Number(petObj.level || 1)}`;
                    }
                } else {
                    if (petLvEl) petLvEl.style.display = 'none';
                    if (petCv) petCv.getContext('2d')?.clearRect(0, 0, petCv.width, petCv.height);
                }

                // Zone 2: Active Turn Portrait
                const turnCv = document.getElementById('hud-turn-avatar-canvas');
                if (turnCv && activeP) {
                    const tctx = turnCv.getContext('2d');
                    tctx.imageSmoothingEnabled = false;
                    tctx.clearRect(0, 0, turnCv.width, turnCv.height);
                    if (!activeP.isDungeonUnit && global.PixelAuth && typeof global.PixelAuth.drawPixelAvatar === 'function') {
                        global.PixelAuth.drawPixelAvatar(tctx, 42, 48, 1.35, {
                            skin_color: activeP.skin_color || '#f1c27d',
                            hair_color: activeP.hair_color || '#3b2f2f',
                            hair_style: Number(activeP.hair_style || 1),
                            gender: activeP.gender || 'male',
                            class_type: activeP.class_type || 'gunner',
                            fashion_body: activeP.fashion_body,
                            fashion_head: activeP.fashion_head,
                            fashion_weapon: activeP.fashion_weapon,
                            facing: 1,
                            equipped: activeP.equipped || {},
                            noEnhanceEffects: true,
                            noPetOverlay: true,
                        }, 0);
                    } else if (activeP.sprite && global.DungeonDataStore && typeof global.DungeonDataStore.getSpriteImage === 'function') {
                        const spImg = global.DungeonDataStore.getSpriteImage(activeP.sprite);
                        if (spImg && spImg.complete && spImg.naturalWidth > 0) {
                            tctx.drawImage(spImg, 10, 10, 64, 64);
                        }
                    }
                }
            }

            // Zone 3: Difficulty, Round & INFO Mission Box
            const diffEl = document.getElementById('hud-diff-badge');
            const roundEl = document.getElementById('hud-round-val');
            const infoEl = document.getElementById('hud-info-content');
            const diffMap = { easy: 'Easy', normal: 'Normal', hard: 'Hard', heroic: 'Heroic' };
            const diffText = this.mode === 'pvp' ? 'PvP' : (diffMap[String((this.dungeonMode && this.dungeonMode.difficulty) || this.sandboxDifficulty || 'normal').toLowerCase()] || 'Normal');
            if (diffEl) diffEl.textContent = diffText;
            if (roundEl) roundEl.textContent = `${this.turnNumber}/200`;
            if (infoEl) {
                if (this.dungeonMode && Array.isArray(this.dungeonEnemies)) {
                    const total = this.dungeonEnemies.length;
                    const killed = this.dungeonEnemies.filter((e) => !e || e.hp <= 0).length;
                    const dName = (this.dungeonMode.dungeon && this.dungeonMode.dungeon.name) || 'Dungeon';
                    infoEl.innerHTML = `<div style="font-weight:800;color:#fde047;">${dName}</div><div>Round ${this.turnNumber}/200 • Wave ${(this.dungeonMode.waveIndex || 0) + 1}/${this.dungeonMode.totalWaves || 1}</div><div style="color:#7dd3fc;">กำจัดศัตรู ${killed}/${total}</div>`;
                } else {
                    infoEl.innerHTML = `<div style="font-weight:800;color:#fde047;">Round ${this.turnNumber}/200</div><div>เป้าหมาย: กำจัดคู่ต่อสู้</div>`;
                }
            }

            // Sync HP, Energy (Mana), Rage (POW) & Skill Slots
            if (me) {
                const hpCur = Math.max(0, Math.round(me.hp || 0));
                const hpMax = Math.max(1, Math.round(me.max_hp || 1000));
                const hpFill = document.getElementById('hud-hp-fill');
                const hpText = document.getElementById('hud-hp-text');
                if (hpFill) hpFill.style.width = `${Math.min(100, (hpCur / hpMax) * 100)}%`;
                if (hpText) hpText.textContent = hpCur.toLocaleString();
            }

            if (me && me.skillRuntime) {
                const rt = me.skillRuntime;
                const manaCur = Math.round(rt.currentMana || 0);
                const manaMax = Math.max(1, rt.maxMana || 100);
                const rageCur = Math.round(rt.currentRage || 0);
                const rageMax = Math.max(1, rt.maxRage || 100);

                const manaFill = document.getElementById('hud-mana-fill');
                const manaText = document.getElementById('hud-mana-text');
                const rageText = document.getElementById('hud-rage-text');
                const powBtn = document.getElementById('skill-btn-pow_ultimate');
                if (manaFill) manaFill.style.width = `${Math.min(100, (manaCur / manaMax) * 100)}%`;
                if (manaText) manaText.textContent = `${manaCur}/${manaMax}`;
                if (rageText) rageText.textContent = `${rageCur}/${rageMax}`;
                if (powBtn) powBtn.classList.toggle('pow-ready', rageCur >= rageMax);

                if (global.SkillConfig && Array.isArray(global.SkillConfig.SKILLS)) {
                    const playerCtx = {
                        isMyTurn: this._isMyTurn(),
                        isFiring: this.isCharging || this.isAnimating || this.isRequestPending,
                        skillRuntime: rt,
                    };
                    global.SkillConfig.SKILLS.forEach((sk) => {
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

            const mm = document.getElementById('canvas-minimap');
            if (mm && this.terrainCanvas) {
                const mctx = mm.getContext('2d');
                if (mctx) {
                    mctx.clearRect(0, 0, mm.width, mm.height);
                    mctx.drawImage(this.terrainCanvas, 0, 0, mm.width, mm.height);
                    if (Array.isArray(this.teamUnits) && this.teamUnits.length > 0) {
                        this.teamUnits.forEach((tu) => {
                            if (tu && (tu.hp > 0 || tu.isGhost)) {
                                mctx.fillStyle = tu.isGhost ? '#cbd5e1' : (tu.team === 'red' ? '#ff4d4d' : '#38bdf8');
                                mctx.fillRect((tu.x / CANVAS_WIDTH) * mm.width - 3, (tu.y / CANVAS_HEIGHT) * mm.height - 5, 6, 6);
                            }
                        });
                    } else {
                        if (host) {
                            mctx.fillStyle = '#38bdf8';
                            mctx.fillRect((host.x / CANVAS_WIDTH) * mm.width - 3, (host.y / CANVAS_HEIGHT) * mm.height - 5, 6, 6);
                        }
                        if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0) {
                            this.dungeonEnemies.forEach((en) => {
                                if (en && en.hp > 0) {
                                    mctx.fillStyle = en.isBoss ? '#facc15' : '#f43f5e';
                                    mctx.fillRect((en.x / CANVAS_WIDTH) * mm.width - 3, (en.y / CANVAS_HEIGHT) * mm.height - 5, 6, 6);
                                }
                            });
                        } else if (guest) {
                            mctx.fillStyle = '#f43f5e';
                            mctx.fillRect((guest.x / CANVAS_WIDTH) * mm.width - 3, (guest.y / CANVAS_HEIGHT) * mm.height - 5, 6, 6);
                        }
                    }

            // Render 8-Player Turn Queue Strip in Team/Dungeon Modes
            const tqEl = document.getElementById('hud-turn-queue-strip');
            if (tqEl) {
                const qList = (this.turnOrderQueue && this.turnOrderQueue.length > 0) ? this.turnOrderQueue : this._buildTurnOrderQueue();
                if (qList.length > 1) {
                    tqEl.style.display = 'flex';
                    tqEl.innerHTML = qList.slice(0, 8).map((u, idx) => {
                        const isCur = Number(u.user_id) === Number(this.currentTurnUserId) || idx === 0;
                        const borderCol = u.team === 'red' ? '#ff4d4d' : '#38bdf8';
                        const nm = String(u.display_name || u.username || 'U').slice(0, 5);
                        const gIco = u.isGhost ? '<img src="assets/sprites/ghost_spirit.png" alt="" style="width:12px;height:12px;vertical-align:middle;image-rendering:pixelated;margin-right:2px;">' : '';
                        return `<span class="hud-tq-chip ${isCur ? 'active' : ''}" style="border-color:${borderCol};color:${borderCol};">${gIco}${nm}</span>`;
                    }).join('');
                } else {
                    tqEl.style.display = 'none';
                }
            }
                }
            }
            this._updateTeamRosterHud();
        }

        _getRosterTeams() {
            const me = this._me();
            if (Array.isArray(this.teamUnits) && this.teamUnits.length > 0) {
                const myTeam = me && me.team === 'red' ? 'red' : 'blue';
                const left = this.teamUnits.filter((u) => u && u.team === myTeam).slice(0, 4);
                const right = this.teamUnits.filter((u) => u && u.team !== myTeam).slice(0, 4);
                left.sort((a, b) => (a.isLocalPlayer ? -1 : 0) - (b.isLocalPlayer ? -1 : 0));
                return { left, right };
            }
            const left = [];
            const right = [];
            if (this.players.host) left.push(this.players.host);
            if (this.dungeonMode && Array.isArray(this.dungeonEnemies) && this.dungeonEnemies.length > 0) {
                this.dungeonEnemies.slice(0, 4).forEach((en) => { if (en) right.push(en); });
            } else if (this.players.guest) {
                right.push(this.players.guest);
            }
            return { left, right };
        }

        _drawUnitAvatarCanvas(canvas, unit, size = 64) {
            if (!canvas || !unit) return;
            const c = canvas.getContext('2d');
            if (!c) return;
            c.clearRect(0, 0, canvas.width, canvas.height);
            c.imageSmoothingEnabled = false;
            if (global.CharacterRenderer && typeof global.CharacterRenderer.drawCharacter === 'function') {
                const scale = size >= 96 ? 1.55 : 0.9;
                global.CharacterRenderer.drawCharacter(c, unit, Math.round(canvas.width / 2), Math.round(canvas.height * 0.88), {
                    scale,
                    facing: 1,
                    hideAura: true,
                    showAura: false,
                    noEnhanceEffects: true,
                });
            }
        }

        _updateTeamRosterHud() {
            const blueEl = document.getElementById('hud-roster-blue');
            const redEl = document.getElementById('hud-roster-red');
            const screenEl = document.getElementById('screen-game');
            if (!blueEl || !redEl) return;
            const { left, right } = this._getRosterTeams();
            if (!left.length && !right.length) {
                blueEl.classList.remove('has-units');
                redEl.classList.remove('has-units');
                if (screenEl) screenEl.classList.remove('has-roster-hud');
                return;
            }
            blueEl.classList.add('has-units');
            redEl.classList.add('has-units');
            if (screenEl) screenEl.classList.add('has-roster-hud');

            const me = this._me();
            const myUid = me ? Number(me.user_id) : -99999;
            const sig = [
                ...left.map((u) => `L:${u.user_id}:${u.display_name || u.username}:${u.level || 1}:${u.isBoss ? 1 : 0}`),
                ...right.map((u) => `R:${u.user_id}:${u.display_name || u.username}:${u.level || 1}:${u.isBoss ? 1 : 0}`),
            ].join('|');

            const renderSide = (container, units, teamClass) => {
                container.innerHTML = units.map((u) => {
                    const uid = Number(u.user_id || 0);
                    const isLocal = Boolean(u.isLocalPlayer || uid === myUid);
                    const nm = String(u.display_name || u.username || 'Hero');
                    const lv = Number(u.level || 1);
                    const avatarHtml = (u.isBoss || u.dungeonSprite)
                        ? `<img src="${u.dungeonSprite || 'assets/sprites/dungeons/slime_boss.png'}" class="roster-boss-img" alt="">`
                        : `<canvas class="roster-cv" data-uid="${uid}" width="64" height="64"></canvas>`;
                    return `<button type="button" class="roster-chip ${teamClass} ${isLocal ? 'is-local' : ''}" data-uid="${uid}" onclick="openBattleUnitInspect(${uid})" title="${nm} (Lv.${lv})">
                        <div class="roster-avatar-ring">
                            ${avatarHtml}
                            ${isLocal ? `<span class="roster-lv-pill">Lv.${lv}</span>` : ''}
                            <span class="roster-ghost-badge" style="display:none;"><img src="assets/sprites/ghost_spirit.png" alt=""></span>
                        </div>
                        <div class="roster-hp-track"><div class="roster-hp-fill" style="width:100%;"></div></div>
                        <span class="roster-name">${nm.slice(0, 7)}</span>
                    </button>`;
                }).join('');
                container.querySelectorAll('canvas.roster-cv').forEach((cv) => {
                    const uid = Number(cv.dataset.uid);
                    const u = units.find((x) => Number(x.user_id || 0) === uid);
                    if (u) this._drawUnitAvatarCanvas(cv, u, 64);
                });
            };

            if (this._rosterSig !== sig) {
                this._rosterSig = sig;
                renderSide(blueEl, left, 'team-blue');
                renderSide(redEl, right, 'team-red');
            }

            // Live status update (Turn glow, HP bar, Dead/Ghost overlay)
            const curUid = Number(this.currentTurnUserId || 0);
            const allMap = new Map([...left, ...right].map((u) => [Number(u.user_id || 0), u]));
            [blueEl, redEl].forEach((container) => {
                container.querySelectorAll('.roster-chip').forEach((chip) => {
                    const uid = Number(chip.dataset.uid || 0);
                    const u = allMap.get(uid);
                    if (!u) return;
                    const maxHp = Math.max(1, Number(u.max_hp || 100));
                    const curHp = Math.max(0, Number(u.hp ?? maxHp));
                    const isDead = curHp <= 0 || Boolean(u.isGhost);
                    chip.classList.toggle('is-turn', uid === curUid && this.status === 'active');
                    chip.classList.toggle('is-dead', isDead);
                    const fill = chip.querySelector('.roster-hp-fill');
                    if (fill) fill.style.width = `${Math.round((curHp / maxHp) * 100)}%`;
                    const ghost = chip.querySelector('.roster-ghost-badge');
                    if (ghost) ghost.style.display = isDead ? 'flex' : 'none';
                });
            });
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
            fireBtn.style.touchAction = 'none';
            const startCharge = (e) => {
                if (e && e.cancelable) e.preventDefault();
                const eng = global.BoomZGame;
                if (!eng || eng.status !== 'active' || !eng._isMyTurn() || eng.isAnimating || eng.isRequestPending) return;
                if (eng.fireBtnHeld) return;
                eng.fireBtnHeld = true;
                eng.isCharging = true;
                eng.power = 0;
                eng.chargeDir = 1;
                fireBtn.classList.add('charging');
                const pwFill = document.getElementById('power-bar-fill');
                if (pwFill) pwFill.style.width = '0%';
                const pwVal = document.getElementById('hud-power-val');
                if (pwVal) pwVal.textContent = '0%';
            };
            const endCharge = (e) => {
                const eng = global.BoomZGame;
                if (!eng || !eng.fireBtnHeld) return;
                if (e && e.cancelable && e.type && e.type.startsWith('touch')) e.preventDefault();
                eng.fireBtnHeld = false;
                fireBtn.classList.remove('charging');
                if (eng.isCharging) {
                    eng.isCharging = false;
                    const finalPower = Math.max(5, Math.min(100, eng.power || 5));
                    eng.prevPower = finalPower;
                    eng._executeShot(finalPower);
                }
            };
            fireBtn.addEventListener('pointerdown', startCharge, { passive: false });
            fireBtn.addEventListener('touchstart', startCharge, { passive: false });
            fireBtn.addEventListener('mousedown', startCharge);
            global.addEventListener('pointerup', endCharge);
            global.addEventListener('pointercancel', endCharge);
            global.addEventListener('touchend', endCharge, { passive: false });
            global.addEventListener('touchcancel', endCharge);
            global.addEventListener('mouseup', endCharge);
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

    function ensureBattleSceneVisible() {
        if (typeof global.showScreen === 'function') {
            global.showScreen('screen-game');
        } else {
            document.querySelectorAll('.modal-overlay.active').forEach((m) => m.classList.remove('active'));
            const lobby = document.getElementById('screen-lobby');
            if (lobby) {
                lobby.classList.remove('active');
                lobby.style.display = 'none';
            }
            const room = document.getElementById('screen-room');
            if (room) {
                room.classList.remove('active');
                room.style.display = 'none';
            }
        }
        const gameScreen = document.getElementById('screen-game');
        if (gameScreen) {
            gameScreen.classList.add('active');
            gameScreen.classList.remove('hud-auto-hide');
            gameScreen.style.display = 'block';
            gameScreen.style.position = 'fixed';
            gameScreen.style.inset = '0';
            gameScreen.style.width = '100vw';
            gameScreen.style.height = '100dvh';
            gameScreen.style.zIndex = '50';
        }
    }

    global.startDungeonBattle = function (dungeon, difficulty, character = {}, equipped = {}) {
        ensureBattleSceneVisible();
        if (global.BoomZGame && typeof global.BoomZGame.destroy === 'function') {
            global.BoomZGame.destroy();
        }
        const ds = global.DungeonDataStore;
        const themeObj = (ds && ds.TERRAIN_THEMES[dungeon.theme]) || { mapId: 'green_valley' };
        const st = (global.LobbyState && global.LobbyState.stats) || {};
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
                active_pet: character.active_pet || null,
                deployed_pet: (global.LobbyState && (global.LobbyState.activePet || global.LobbyState.deployed_pet)) || (character && character.active_pet ? {
                    id: Number(character.active_pet.char_pet_id || character.active_pet.id || 0),
                    pet_code: character.active_pet.code,
                    code: character.active_pet.code,
                    nickname: character.active_pet.nickname,
                    level: Number(character.active_pet.pet_level || character.active_pet.level || 1),
                    evolution_stage: Number(character.active_pet.evolution_stage || 1),
                    stars: Number(character.active_pet.stars || 1),
                    is_deployed: Number(character.active_pet.is_deployed ?? 1),
                    pixel_sprite: character.active_pet.pixel_sprite || null,
                    wear_sprite: character.active_pet.wear_sprite || null,
                } : null),
                level: Number(character.level || 1),
                max_hp: Number(st.total_hp || st.hp || character.hp || 1200),
                atk: Number(st.total_atk || st.atk || character.atk || 120),
                def: Number(st.total_def || st.def || character.def || 60),
                agi: Number(st.total_agi || st.agi || character.agi || 35),
                luck: Math.min(MAX_LUK, Math.max(0, Number(st.total_luk || st.luk || character.luk || 25))),
                crit_rate: Number(st.crit_rate || st.crit || 10),
                dodge_rate: Number(st.dodge_rate || 5),
                lifesteal: Number(st.lifesteal_rate || 0),
            },
        });
        global.BoomZGame = engine;
        engine._victoryBgmPlayed = false;
        engine._setupCanvas();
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
            },
        });
        engine._spawnDungeonWave(0);
        engine._render();
        engine.lastFrameTime = performance.now();
        engine.rafId = requestAnimationFrame(engine._loop);
        bindBattleDomControls();
        if (typeof global.AudioEngine !== 'undefined') global.AudioEngine.playBGM('battle');
    };

    global.startTeamBattle = async function (config = {}) {
        ensureBattleSceneVisible();
        if (global.BoomZGame && typeof global.BoomZGame.destroy === 'function') {
            global.BoomZGame.destroy();
        }
        const rawBlue = Array.isArray(config.blueTeam) ? config.blueTeam : (config.teams && Array.isArray(config.teams.blue) ? config.teams.blue : []);
        const rawRed = Array.isArray(config.redTeam) ? config.redTeam : (config.teams && Array.isArray(config.teams.red) ? config.teams.red : []);
        const blueList = rawBlue.slice(0, 4);
        const redList = rawRed.slice(0, 4);
        const mapId = normalizeMapId(config.mapId || 'green_valley');
        const lobbyChar = (global.LobbyState && global.LobbyState.character) || null;
        const myCharId = Number(config.myId || (lobbyChar && lobbyChar.id) || 0);
        const myId = Number(config.myUserId || (lobbyChar && lobbyChar.user_id) || myCharId || 1);

        const engine = new BoomZGameEngine({
            mode: 'team',
            teamMode: config.mode || 'team',
            mapId,
            userId: myId,
            battleRoomId: config.battleRoomId || null,
            roomCode: config.roomCode || null,
            onMatchEnd: config.onMatchEnd || null,
        });
        engine.mode = 'team';
        engine.myCharId = myCharId;
        engine.battleRoomId = config.battleRoomId || null;
        engine.roomCode = config.roomCode || null;
        engine.onTeamMatchEnd = config.onMatchEnd || null;
        global.BoomZGame = engine;
        engine._victoryBgmPlayed = false;
        engine._setupCanvas();
        engine._initAtmosphere();
        engine._bindEvents();
        engine.carves = [];
        engine._rebuildTerrainCanvas();

        const getSpawnX = (team, idx, total) => {
            if (team === 'blue') {
                if (total <= 1) return Math.round(CANVAS_WIDTH * 0.22);
                if (total === 2) return Math.round(CANVAS_WIDTH * (idx === 0 ? 0.18 : 0.28));
                const frac = 0.12 + (idx / (total - 1)) * 0.22;
                return Math.round(CANVAS_WIDTH * frac);
            }
            if (total <= 1) return Math.round(CANVAS_WIDTH * 0.78);
            if (total === 2) return Math.round(CANVAS_WIDTH * (idx === 0 ? 0.72 : 0.82));
            const frac = 0.66 + (idx / (total - 1)) * 0.22;
            return Math.round(CANVAS_WIDTH * frac);
        };

        const mkUnit = (raw, team, idx, total) => {
            const isBot = Boolean(raw.isBot || raw.kind === 'bot' || Number(raw.is_bot || 0) === 1);
            const rawCharId = Number(raw.char_id || 0);
            const rawUserId = Number(raw.user_id || 0);
            const isLocalPlayer = Boolean(
                raw.isLocalPlayer === true ||
                (!isBot && (
                    (myCharId > 0 && rawCharId === myCharId) ||
                    (myId > 0 && rawUserId === myId) ||
                    (myCharId > 0 && Number(raw.id || 0) === myCharId)
                ))
            );
            const uniqueUid = isLocalPlayer
                ? (rawUserId || rawCharId || myId)
                : isBot
                    ? (team === 'blue' ? -101 - idx : -201 - idx)
                    : (rawUserId || rawCharId || (team === 'blue' ? 1000 + idx : 2000 + idx));
            const sx = getSpawnX(team, idx, total);
            const sy = findGroundY(mapId, sx, 0, []);
            const maxHp = Math.max(200, Number(raw.max_hp || raw.hp || 1200));
            return {
                user_id: Number(uniqueUid),
                char_id: rawCharId || (isLocalPlayer ? myCharId : 0),
                team,
                username: raw.username || raw.display_name || raw.name || (team === 'blue' ? `Blue#${idx + 1}` : `Red#${idx + 1}`),
                display_name: raw.display_name || raw.name || (team === 'blue' ? `Blue#${idx + 1}` : `Red#${idx + 1}`),
                level: Number(raw.level || 1),
                x: sx,
                y: sy,
                renderY: sy,
                facing: team === 'blue' ? 1 : -1,
                hp: maxHp,
                max_hp: maxHp,
                delay: Math.max(0, 100 - Math.floor(Number(raw.agi || 20) * 0.5)) + idx * 5,
                move_used: 0,
                ghostMoveUsed: 0,
                isGhost: false,
                isBot,
                isLocalPlayer,
                skin_color: raw.skin_color || '#f1c27d',
                hair_color: raw.hair_color || '#3b2f2f',
                hair_style: Number(raw.hair_style || 1),
                gender: raw.gender || 'male',
                class_type: raw.class_type || 'gunner',
                fashion_body: raw.fashion_body || null,
                fashion_head: raw.fashion_head || null,
                fashion_weapon: raw.fashion_weapon || null,
                equipped: raw.equipped || {},
                active_pet: raw.active_pet || null,
                deployed_pet: raw.deployed_pet || raw.active_pet || null,
                stats: {
                    atk: Number(raw.atk || 120),
                    def: Number(raw.def || 55),
                    agi: Number(raw.agi || 25),
                    luck: Math.min(MAX_LUK, Math.max(0, Number(raw.luck || raw.luk || 20))),
                    crit_rate: Number(raw.crit_rate || 10),
                    dodge_rate: Number(raw.dodge_rate || 5),
                    penetration: Number(raw.penetration || raw.armor_pen || 0),
                    lifesteal: Number(raw.lifesteal || 0),
                },
                skillRuntime: engine._createSkillRuntime(),
            };
        };

        const blues = blueList.map((u, i) => mkUnit(u, 'blue', i, blueList.length));
        const reds = redList.map((u, i) => mkUnit(u, 'red', i, redList.length));
        engine.teamUnits = [...blues, ...reds];
        const localUnit = engine.teamUnits.find((u) => u.isLocalPlayer)
            || engine.teamUnits.find((u) => !u.isBot)
            || blues[0]
            || reds[0]
            || null;
        if (localUnit) {
            localUnit.isLocalPlayer = true;
            engine.myUserId = Number(localUnit.user_id);
        }
        engine.players.host = localUnit;
        engine.players.guest = (localUnit && localUnit.team === 'red' ? blues[0] : reds[0]) || null;
        engine.myRole = 'host';
        engine._buildTurnOrderQueue();
        engine.currentTurnUserId = engine.turnOrderQueue[0] ? engine.turnOrderQueue[0].user_id : (localUnit ? localUnit.user_id : myId);
        engine.status = 'active';
        engine._spawnEnergyOrbs(5);

        if (config.roomCode && !engine.battleRoomId && !config.localOnly) {
            try {
                const res = await engine._apiCall('team_create', {
                    room_code: config.roomCode,
                    mode: config.mode || 'team',
                    map_id: mapId,
                    units: engine._serializeTeamUnitsForSync(),
                    current_turn_user_id: engine.currentTurnUserId,
                    wind_speed: engine.windSpeed,
                    wind_direction: engine.windDirection,
                });
                if (res && res.battle_room_id) engine.battleRoomId = Number(res.battle_room_id);
            } catch (_) {}
        }
        if (engine.battleRoomId) {
            engine._startTeamPolling();
            const realHumans = engine.teamUnits.filter((u) => u && !u.isBot).length;
            if (realHumans > 1) engine._startExitSyncPolling();
        }

        engine._render();
        engine.lastFrameTime = performance.now();
        engine.rafId = requestAnimationFrame(engine._loop);
        bindBattleDomControls();
        if (typeof global.AudioEngine !== 'undefined') global.AudioEngine.playBGM('battle');
        const firstU = engine._findUnitById(engine.currentTurnUserId);
        if (firstU && firstU.isBot) setTimeout(() => engine._runTeamBotAI(), 800);
        return engine;
    };

    global.startSandboxBattle = function (character = {}, equipped = {}) {
        ensureBattleSceneVisible();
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
                active_pet: character.active_pet || null,
                deployed_pet: (global.LobbyState && (global.LobbyState.activePet || global.LobbyState.deployed_pet)) || (character && character.active_pet ? {
                    id: Number(character.active_pet.char_pet_id || character.active_pet.id || 0),
                    pet_code: character.active_pet.code,
                    code: character.active_pet.code,
                    nickname: character.active_pet.nickname,
                    level: Number(character.active_pet.pet_level || character.active_pet.level || 1),
                    evolution_stage: Number(character.active_pet.evolution_stage || 1),
                    stars: Number(character.active_pet.stars || 1),
                    is_deployed: Number(character.active_pet.is_deployed ?? 1),
                    pixel_sprite: character.active_pet.pixel_sprite || null,
                    wear_sprite: character.active_pet.wear_sprite || null,
                } : null),
                level: Number(character.level || 1),
                max_hp: Number(st.total_hp || st.hp || character.hp || 1200),
                atk: Number(st.total_atk || st.atk || character.atk || 120),
                def: Number(st.total_def || st.def || character.def || 60),
                agi: Number(st.total_agi || st.agi || character.agi || 35),
                luck: Math.min(MAX_LUK, Math.max(0, Number(st.total_luk || st.luk || character.luk || 25))),
                crit_rate: Number(st.crit_rate || st.crit || 10),
                dodge_rate: Number(st.dodge_rate || 5),
                lifesteal: Number(st.lifesteal_rate || 0),
            },
        });
        global.BoomZGame = engine;
        engine._victoryBgmPlayed = false;
        engine._setupCanvas();
        engine._initAtmosphere();
        engine._bindEvents();
        engine.startSandbox({ mapId: 'green_valley', difficulty: 'normal', playerStats: engine.options.playerStats });
        engine._render();
        engine.lastFrameTime = performance.now();
        engine.rafId = requestAnimationFrame(engine._loop);
        bindBattleDomControls();
        if (typeof global.AudioEngine !== 'undefined') global.AudioEngine.playBGM('battle');
    };

    global.startPvPMatch = function (roomData = {}) {
        ensureBattleSceneVisible();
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
        const ok = eng.activateBattleSkill(skillId);
        if (ok && skillId === 'pow_ultimate' && typeof eng._triggerPowCutin === 'function') {
            eng._triggerPowCutin();
        }
        return ok;
    };

    global.openBattleUnitInspect = function (unitId) {
        const eng = global.BoomZGame;
        const modal = document.getElementById('modal-battle-inspect');
        const body = document.getElementById('bi-modal-body');
        if (!eng || !modal || !body) return;
        const { left, right } = eng._getRosterTeams();
        const u = [...left, ...right].find((x) => Number(x.user_id || 0) === Number(unitId));
        if (!u) return;

        const maxHp = Math.max(1, Number(u.max_hp || 1000));
        const curHp = Math.max(0, Math.min(maxHp, Number(u.hp ?? maxHp)));
        const mana = Math.max(0, Math.min(100, Number(u.skillRuntime?.currentMana ?? 100)));
        const st = u.stats || {};
        const atk = Math.round(Number(st.atk ?? u.atk ?? 120));
        const def = Math.round(Number(st.def ?? u.def ?? 50));
        const agi = Math.round(Number(st.agi ?? u.agi ?? 25));
        const luk = Math.round(Number(st.luck ?? st.luk ?? u.luk ?? 15));
        const fc = Number(u.combat_power || 0) || Math.round(maxHp * 0.4 + atk * 2.8 + def * 2.1 + agi * 1.8 + luk * 1.5);
        const eq = u.equipped || {};
        const fmtItem = (slot, fallbackName, icon) => {
            const it = eq[slot];
            if (!it) return `<div class="bi-gear-item"><img src="${icon}" alt=""><span class="bi-gear-text" style="color:#64748b;">${fallbackName}: ว่าง</span></div>`;
            const enh = Number(it.enhance_level || 0);
            const nm = String(it.name || it.item_name || fallbackName);
            const ico = it.icon || it.pixel_sprite || icon;
            return `<div class="bi-gear-item"><img src="${ico}" alt=""><span class="bi-gear-text">${nm}${enh > 0 ? ` <strong style="color:#fde047;">+${enh}</strong>` : ''}</span></div>`;
        };
        const pet = u.deployed_pet || u.active_pet || null;
        const petHtml = pet
            ? `<div class="bi-gear-item"><img src="images/icon_pet.png" alt=""><span class="bi-gear-text">${String(pet.nickname || pet.name || 'Pet')} Lv.${Number(pet.level || 1)}</span></div>`
            : `<div class="bi-gear-item"><img src="images/icon_pet.png" alt=""><span class="bi-gear-text" style="color:#64748b;">สัตว์เลี้ยง: ไม่มี</span></div>`;

        const stageInner = (u.isBoss || u.dungeonSprite)
            ? `<img src="${u.dungeonSprite || 'assets/sprites/dungeons/slime_boss.png'}" alt="">`
            : `<canvas id="bi-avatar-canvas" width="128" height="128"></canvas>`;

        const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
        body.innerHTML = `
          <div class="bi-layout">
            <div class="bi-left">
              <div class="bi-avatar-stage">${stageInner}</div>
              <div class="bi-name">${esc(u.display_name || u.username || 'Hero')}</div>
              <div class="bi-sub">Lv.${Number(u.level || 1)}${u.guild_name ? ` • ${esc(u.guild_name)}` : ''}</div>
              <div class="bi-fc-pill">FC: ${fc.toLocaleString()}</div>
            </div>
            <div class="bi-right">
              <div class="bi-bar-row">
                <div class="bi-bar-label"><span>HP</span><span>${curHp.toLocaleString()} / ${maxHp.toLocaleString()}</span></div>
                <div class="bi-bar-track"><div class="bi-bar-fill hp" style="width:${Math.round((curHp / maxHp) * 100)}%;"></div></div>
              </div>
              <div class="bi-bar-row">
                <div class="bi-bar-label"><span>Energy</span><span>${Math.round(mana)} / 100</span></div>
                <div class="bi-bar-track"><div class="bi-bar-fill en" style="width:${Math.round(mana)}%;"></div></div>
              </div>
              <div class="bi-stat-grid">
                <div class="bi-stat-cell"><div class="bi-stat-k">ATK</div><div class="bi-stat-v">${atk}</div></div>
                <div class="bi-stat-cell"><div class="bi-stat-k">DEF</div><div class="bi-stat-v">${def}</div></div>
                <div class="bi-stat-cell"><div class="bi-stat-k">AGI</div><div class="bi-stat-v">${agi}</div></div>
                <div class="bi-stat-cell"><div class="bi-stat-k">LUK</div><div class="bi-stat-v">${luk}</div></div>
              </div>
              <div class="bi-gear-list">
                ${fmtItem('weapon', 'อาวุธ', 'images/icon_battle.png')}
                ${fmtItem('body', 'ชุด', 'images/icon_armor.png')}
                ${fmtItem('head', 'หมวก', 'images/icon_hat.png')}
                ${fmtItem('ring', 'เครื่องประดับ', 'images/icon_ring.png')}
                ${petHtml}
              </div>
            </div>
          </div>`;
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        const cv = document.getElementById('bi-avatar-canvas');
        if (cv) eng._drawUnitAvatarCanvas(cv, u, 128);
    };

    global.closeBattleUnitInspect = function () {
        const modal = document.getElementById('modal-battle-inspect');
        if (modal) {
            modal.classList.remove('active');
            modal.setAttribute('aria-hidden', 'true');
        }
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

    global.toggleBattleHudInfo = function () {
        const box = document.getElementById('hud-info-box');
        if (box) box.classList.toggle('collapsed');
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
