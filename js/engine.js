/* SHATTERLINE — Core Simulation, Physics & Canvas Renderer */
(function (global) {
  'use strict';

  const {
    COLORS,
    WAVE_TITLES,
    BOSS_NAMES,
    UPGRADES,
    OVERCLOCK_CACHE,
    PALETTES,
    TRAILS,
    FRAMES,
    SYNERGIES,
    SECTORS,
    getRank,
    getNextRank,
    getComboTier,
    getPalette,
    getTrail,
    getFrame,
    getSectorForWave,
    getSectorForFrenzy,
    getDailyDateKey,
    getDailyNumber,
    createSeededRng,
  } = global.SLConfig;
  const Storage = global.SLStorage;
  const SoundEngine = global.SLSound;
  const AdManager = global.SLAds;

  const PLAYER_RADIUS = 13;
  const WALL_PAD = 18;
  const DAILY_WORLD_W = 960;
  const DAILY_WORLD_H = 640;
  const FEVER_COMBO = 10;
  const DASH_COOLDOWN_BASE = 0.2;
  const FOCUS_REGEN_RATE = 0.78;
  const BASE_DASH_SPEED = 2150;
  const MAX_PARTICLES = 220;
  const MAX_RIBBONS = 140;
  const MAX_SCARS = 40;
  const MAX_LIGHTNINGS = 40;

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function distSq(ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    return dx * dx + dy * dy;
  }

  function distToSegment(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1e-6) {
      return { dist: Math.hypot(px - ax, py - ay), t: 0, cx: ax, cy: ay };
    }
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
    const cx = ax + abx * t;
    const cy = ay + aby * t;
    return { dist: Math.hypot(px - cx, py - cy), t, cx, cy };
  }

  function normalizeAngleDiff(a, b) {
    let diff = a - b;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  class ShatterlineGame {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.ctx = this.canvas.getContext('2d');

      this.save = Storage.load();
      this.sound = new SoundEngine(this.save.muted);
      this.palette = getPalette(this.save.paletteId);
      this.trail = getTrail(this.save.trailId);
      this.frame = getFrame(this.save.frameId);
      this.trialFrameId = null;
      this.bumpers = [];
      this.currentSector = SECTORS[0];
      this.activeSynergies = new Set();
      this.mode = ['arcade', 'frenzy', 'daily'].includes(this.save.mode) ? this.save.mode : 'arcade';
      this.prefersReducedMotion = Boolean(
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
      this._pausedByAd = false;
      this._stateBeforeAd = null;
      this.ads = AdManager
        ? new AdManager({
            onPause: () => this._handleAdPause(),
            onResume: () => this._handleAdResume(),
          })
        : null;

      // Seeded RNG streams used in Daily mode (fall back to Math.random otherwise)
      this._spawnRng = Math.random;
      this._upgradeRng = Math.random;
      this._rng = Math.random;

      // Bind DOM elements
      this.el = {
        feverEdge: document.getElementById('feverEdge'),
        damageFlash: document.getElementById('damageFlash'),
        hud: document.getElementById('hud'),
        hudBottom: document.getElementById('hudBottom'),
        hudScore: document.getElementById('hudScore'),
        hudPace: document.getElementById('hudPace'),
        hudBest: document.getElementById('hudBest'),
        hudShards: document.getElementById('hudShards'),
        hudComboWrap: document.getElementById('hudComboWrap'),
        hudCombo: document.getElementById('hudCombo'),
        hudComboTag: document.getElementById('hudComboTag'),
        hudComboBar: document.getElementById('hudComboBar'),
        hudWavePill: document.getElementById('hudWavePill'),
        hudWaveLabel: document.getElementById('hudWaveLabel'),
        hudWaveValue: document.getElementById('hudWaveValue'),
        hudWaveProgress: document.getElementById('hudWaveProgress'),
        hudBossBarWrap: document.getElementById('hudBossBarWrap'),
        hudBossName: document.getElementById('hudBossName'),
        hudBossBar: document.getElementById('hudBossBar'),
        hudBossHpText: document.getElementById('hudBossHpText'),
        hudShields: document.getElementById('hudShields'),
        btnNova: document.getElementById('btnNova'),
        hudNovaPct: document.getElementById('hudNovaPct'),
        activeUpgrades: document.getElementById('activeUpgrades'),
        bannerToast: document.getElementById('bannerToast'),
        bannerSub: document.getElementById('bannerSub'),
        bannerTitle: document.getElementById('bannerTitle'),

        titleScreen: document.getElementById('titleScreen'),
        modeArcade: document.getElementById('modeArcade'),
        modeFrenzy: document.getElementById('modeFrenzy'),
        modeDaily: document.getElementById('modeDaily'),
        dailyBadge: document.getElementById('dailyBadge'),
        btnPlay: document.getElementById('btnPlay'),
        btnTitleArmory: document.getElementById('btnTitleArmory'),
        btnTitleSettings: document.getElementById('btnTitleSettings'),
        btnTitleMute: document.getElementById('btnTitleMute'),
        titleSoundOn: document.getElementById('titleSoundOn'),
        titleSoundOff: document.getElementById('titleSoundOff'),
        paletteSwatches: document.getElementById('paletteSwatches'),
        titleBest: document.getElementById('titleBest'),
        titleRank: document.getElementById('titleRank'),
        titleShards: document.getElementById('titleShards'),
        titleStreak: document.getElementById('titleStreak'),
        titleBestLabel: document.getElementById('titleBestLabel'),

        btnMute: document.getElementById('btnMute'),
        iconSoundOn: document.getElementById('iconSoundOn'),
        iconSoundOff: document.getElementById('iconSoundOff'),
        btnPause: document.getElementById('btnPause'),

        upgradeScreen: document.getElementById('upgradeScreen'),
        upgradeWaveTag: document.getElementById('upgradeWaveTag'),
        upgradeCards: document.getElementById('upgradeCards'),
        btnRerollFree: document.getElementById('btnRerollFree'),
        btnRerollAd: document.getElementById('btnRerollAd'),

        pauseScreen: document.getElementById('pauseScreen'),
        btnResume: document.getElementById('btnResume'),
        btnPauseSettings: document.getElementById('btnPauseSettings'),
        btnPauseRestart: document.getElementById('btnPauseRestart'),
        btnPauseMenu: document.getElementById('btnPauseMenu'),

        armoryScreen: document.getElementById('armoryScreen'),
        armoryShards: document.getElementById('armoryShards'),
        armoryTabBlades: document.getElementById('armoryTabBlades'),
        armoryTabMissions: document.getElementById('armoryTabMissions'),
        armoryTabRecords: document.getElementById('armoryTabRecords'),
        armoryPanelBlades: document.getElementById('armoryPanelBlades'),
        armoryPanelMissions: document.getElementById('armoryPanelMissions'),
        armoryPanelRecords: document.getElementById('armoryPanelRecords'),
        btnArmoryClose: document.getElementById('btnArmoryClose'),

        settingsScreen: document.getElementById('settingsScreen'),
        toggleShake: document.getElementById('toggleShake'),
        toggleFlash: document.getElementById('toggleFlash'),
        toggleHints: document.getElementById('toggleHints'),
        btnSettingsClose: document.getElementById('btnSettingsClose'),

        gameOverScreen: document.getElementById('gameOverScreen'),
        newBestRibbon: document.getElementById('newBestRibbon'),
        gameOverMode: document.getElementById('gameOverMode'),
        finalScore: document.getElementById('finalScore'),
        finalRank: document.getElementById('finalRank'),
        finalShards: document.getElementById('finalShards'),
        nearMissText: document.getElementById('nearMissText'),
        sumKills: document.getElementById('sumKills'),
        sumCombo: document.getElementById('sumCombo'),
        sumSlice: document.getElementById('sumSlice'),
        sumParries: document.getElementById('sumParries'),
        sumBanks: document.getElementById('sumBanks'),
        sumGrazes: document.getElementById('sumGrazes'),
        missionAlerts: document.getElementById('missionAlerts'),
        nextUnlockWrap: document.getElementById('nextUnlockWrap'),
        nextUnlockLabel: document.getElementById('nextUnlockLabel'),
        nextUnlockFill: document.getElementById('nextUnlockFill'),
        nextUnlockValue: document.getElementById('nextUnlockValue'),
        unlockToast: document.getElementById('unlockToast'),
        unlockName: document.getElementById('unlockName'),
        btnReviveAd: document.getElementById('btnReviveAd'),
        btnDoubleShardsAd: document.getElementById('btnDoubleShardsAd'),
        btnRetry: document.getElementById('btnRetry'),
        btnShare: document.getElementById('btnShare'),
        btnShareCard: document.getElementById('btnShareCard'),
        sharePayload: document.getElementById('sharePayload'),
        gameOverSynergies: document.getElementById('gameOverSynergies'),
        titleFrameLabel: document.getElementById('titleFrameLabel'),
        hudSectorLabel: document.getElementById('hudSectorLabel'),
        btnMenu: document.getElementById('btnMenu'),
      };

      // Viewport & virtual world metrics
      this.viewW = 1280;
      this.viewH = 720;
      this.dpr = 1;
      this.arenaRect = { x: 20, y: 74, w: 1240, h: 616 };
      this.worldScale = 1;
      this.worldW = 1240;
      this.worldH = 616;

      // State: 'title' | 'playing' | 'upgrade' | 'paused' | 'gameover'
      this.state = 'title';
      this._modalReturnFocus = null;
      this._activeArmoryTab = 'blades';
      this._settingsFromPause = false;
      this._lastRunSummary = null;
      this._lastRunShardsEarned = 0;
      this._doubleShardsClaimed = false;
      this._preEndGameSave = null;
      this.lastTime = 0;
      this.elapsed = 0;
      this.hitstop = 0;
      this.timeScale = 1;
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.zoomPunch = 0;
      this.chromatic = 0;
      this.hudDirtyTimer = 0;

      // Input state (tracks pointerId so multi-touch never interrupts aim)
      this.pointer = {
        id: null,
        active: false,
        down: false,
        downTime: 0,
        worldX: 0,
        worldY: 0,
        startScreenX: 0,
        startScreenY: 0,
        ignoreRelease: false,
      };
      this.keys = new Set();

      // Entities & FX
      this.grid = [];
      this.gridCols = 0;
      this.gridRows = 0;
      this.stars = [];
      this.wallGlow = { top: 0, bottom: 0, left: 0, right: 0 };
      this.enemies = [];
      this.spawns = [];
      this.orbs = [];
      this.seekers = [];
      this.pickups = [];
      this.particles = [];
      this.shockwaves = [];
      this.ribbons = [];
      this.afterimages = [];
      this.echoQueue = [];
      this.lightnings = [];
      this.callouts = [];
      this.scars = [];
      this.pendingChoices = [];

      // Player & run stats
      this.player = this._createPlayer();
      this.mods = this._createMods();
      this.upgradeStacks = {};
      this.run = this._createRunStats();

      // Cached HUD state
      this._lastScoreRendered = -1;
      this._lastComboRendered = -1;
      this._lastTierNameRendered = '';
      this._lastHpRendered = -1;
      this._lastMaxHpRendered = -1;
      this._lastNovaPctRendered = -1;
      this._lastWaveRendered = '';
      this._lastBossShown = false;
      this._lastShardsRendered = -1;

      // Init
      this._applyPalette(this.palette.id, false);
      this._updateMuteIcons();
      this._updateTitleUI();
      this._resize();
      this._initStars();
      this._initAttractMode();
      this._bindEvents();

      this.lastTime = performance.now();
      this._rafId = requestAnimationFrame((t) => this._loop(t));
    }

    _rand(min, max) {
      return min + this._rng() * (max - min);
    }

    _createPlayer() {
      return {
        x: this.worldW * 0.5,
        y: this.worldH * 0.5,
        vx: 0,
        vy: 0,
        angle: -Math.PI * 0.25,
        hp: 3,
        maxHp: 3,
        invuln: 0,
        focus: 1,
        dashCooldown: 0,
        dashing: false,
        dashSegments: [],
        dashSegIdx: 0,
        dashSegT: 0,
        dashTotalHits: 0,
        dashTotalBanks: 0,
        dashTotalParries: 0,
        dashHitIds: new Set(),
        dashBlockedIds: new Set(),
        nova: 25, // start partially charged for quick taste
        trail: [],
      };
    }

    _createMods() {
      return {
        bounces: 1,
        bankBonus: 1.0,
        echoes: 0,
        arcChains: 0,
        arcRange: 150,
        dashLength: 430,
        bladeRadius: 22,
        magnetRadius: 150,
        comboDuration: 3.3,
        prismShards: 0,
        focusDrainMul: 1.0,
        focusRegenMul: 1.0,
        dashCooldownMul: 1.0,
        novaGainMul: 1.0,
        novaRadius: 260,
        scoreMul: 1.0,
        dashSpeedMul: 1.0,
        landPull: 0,
        blastRadiusMul: 1.0,
        bankBlastChance: 0,
        grazeRadius: 46,
        grazeBonusMul: 1.0,
        reaper: false,
        vampiric: false,
      };
    }

    _createRunStats() {
      const modeBest =
        this.mode === 'frenzy'
          ? this.save.bestFrenzy
          : this.mode === 'daily'
            ? this.save.bestDaily
            : this.save.bestArcade;
      return {
        score: 0,
        displayScore: 0,
        combo: 0,
        maxCombo: 1,
        comboTier: 'CHAIN',
        comboTimer: 0,
        waveGraceTimer: 0,
        vampiricCounter: 0,
        wave: 1,
        waveQuota: 7,
        waveKills: 0,
        waveSpawned: 0,
        waveSpawnTimer: 0.4,
        waveClearDelay: 0,
        frenzyTime: 60,
        frenzySpawnTimer: 0.25,
        frenzyLastTickSec: 11,
        prismTimer: 11,
        volatileTimer: 8.5,
        kills: 0,
        bestSlice: 0,
        parries: 0,
        banks: 0,
        grazes: 0,
        blasts: 0,
        prisms: 0,
        freeRerolls: 1,
        draftRollIdx: 0,
        reviveUsed: false,
        hasDashedOnce: false,
        passedBest: false,
        bestAtStart: modeBest || 0,
        nextId: 1,
        bossActive: false,
        attractTimer: 0.8,
        attractSpawnTimer: 0.2,
      };
    }

    /* ---------------- SETUP & EVENTS ---------------- */

    _bindEvents() {
      window.addEventListener('resize', () => this._resize());
      window.addEventListener('blur', () => {
        if (this.state === 'playing' && !this._pausedByAd) this.pauseGame();
      });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.sound.setAdSuspended(true);
          if (this.state === 'playing' && !this._pausedByAd) this.pauseGame();
        } else if (!this._pausedByAd) {
          this.sound.setAdSuspended(false);
          this.lastTime = performance.now();
        }
      });

      // Pointer controls on canvas
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      this.canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
      window.addEventListener('pointermove', (e) => this._onPointerMove(e));
      window.addEventListener('pointerup', (e) => this._onPointerUp(e));
      window.addEventListener('pointercancel', (e) => this._onPointerUp(e));

      // Keyboard controls
      window.addEventListener('keydown', (e) => this._onKeyDown(e));
      window.addEventListener('keyup', (e) => this.keys.delete(e.code));

      // Title Mode Buttons
      this.el.modeArcade?.addEventListener('click', () => this._setMode('arcade'));
      this.el.modeFrenzy?.addEventListener('click', () => this._setMode('frenzy'));
      this.el.modeDaily?.addEventListener('click', () => this._setMode('daily'));

      this.el.btnPlay?.addEventListener('click', () => {
        this.sound.unlock();
        this.startGame();
      });
      this.el.btnTitleArmory?.addEventListener('click', () => this.openArmory('blades'));
      this.el.btnTitleSettings?.addEventListener('click', () => this.openSettings(false));
      this.el.btnTitleMute?.addEventListener('click', () => this.toggleMute());
      this.el.btnMute?.addEventListener('click', () => this.toggleMute());
      this.el.btnPause?.addEventListener('click', () => this.pauseGame());
      this.el.btnResume?.addEventListener('click', () => this.resumeGame());
      this.el.btnPauseSettings?.addEventListener('click', () => this.openSettings(true));
      this.el.btnPauseRestart?.addEventListener('click', () => this._requestRestart('restart'));
      this.el.btnPauseMenu?.addEventListener('click', () => this._requestReturnToMenu());
      this.el.btnRetry?.addEventListener('click', () => this._requestRestart('retry'));
      this.el.btnMenu?.addEventListener('click', () => this._requestReturnToMenu());

      this.el.btnNova?.addEventListener('pointerdown', (e) => e.stopPropagation());
      this.el.btnNova?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.sound.unlock();
        this.triggerNova();
      });

      // Upgrade Draft Rerolls
      this.el.btnRerollFree?.addEventListener('click', () => this._rerollUpgrades(false));
      this.el.btnRerollAd?.addEventListener('click', () => this._rerollUpgrades(true));

      // Game Over Rewarded Offers & PNG Card
      this.el.btnReviveAd?.addEventListener('click', () => this._attemptReviveAd());
      this.el.btnDoubleShardsAd?.addEventListener('click', () => this._attemptDoubleShardsAd());
      this.el.btnShareCard?.addEventListener('click', () => this._downloadScoreCardPng());
      this.el.titleFrameLabel?.addEventListener('click', () => this.openArmory('blades'));

      // Armory & Settings
      this.el.armoryTabBlades?.addEventListener('click', () => this._switchArmoryTab('blades'));
      this.el.armoryTabMissions?.addEventListener('click', () => this._switchArmoryTab('missions'));
      this.el.armoryTabRecords?.addEventListener('click', () => this._switchArmoryTab('records'));
      this.el.btnArmoryClose?.addEventListener('click', () => this.closeArmory());

      this.el.toggleShake?.addEventListener('change', (e) => {
        this.save.settings.reducedShake = Boolean(e.target.checked);
        Storage.save(this.save);
      });
      this.el.toggleFlash?.addEventListener('change', (e) => {
        this.save.settings.lowFlash = Boolean(e.target.checked);
        Storage.save(this.save);
      });
      this.el.toggleHints?.addEventListener('change', (e) => {
        this.save.settings.showHints = Boolean(e.target.checked);
        Storage.save(this.save);
      });
      this.el.btnSettingsClose?.addEventListener('click', () => this.closeSettings());
    }

    _handleAdPause() {
      this._pausedByAd = true;
      this._stateBeforeAd = this.state;
      this.pointer.down = false;
      this.pointer.id = null;
      this.sound.setAdSuspended(true);
    }

    _handleAdResume() {
      this._pausedByAd = false;
      this.sound.setAdSuspended(false);
      this.lastTime = performance.now();
    }

    _resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.viewW = window.innerWidth;
      this.viewH = window.innerHeight;
      this.canvas.width = Math.floor(this.viewW * this.dpr);
      this.canvas.height = Math.floor(this.viewH * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      const isShort = this.viewH < 500;
      const compact = this.viewW < 640 || isShort;
      const topPad = isShort ? 50 : compact ? 64 : 74;
      const sidePad = compact ? 10 : 24;
      const bottomPad = isShort ? 44 : compact ? 76 : 62;

      const aw = Math.max(300, this.viewW - sidePad * 2);
      const ah = Math.max(220, this.viewH - topPad - bottomPad);
      const prevW = this.worldW || aw;
      const prevH = this.worldH || ah;

      if (this.mode === 'daily' && this.state !== 'title') {
        // Fixed logical arena size so Daily Challenge spawns & geometry match across all devices
        const scale = Math.min(aw / DAILY_WORLD_W, ah / DAILY_WORLD_H);
        const rw = DAILY_WORLD_W * scale;
        const rh = DAILY_WORLD_H * scale;
        this.arenaRect = {
          x: sidePad + (aw - rw) * 0.5,
          y: topPad + (ah - rh) * 0.5,
          w: rw,
          h: rh,
        };
        this.worldScale = scale;
        this.worldW = DAILY_WORLD_W;
        this.worldH = DAILY_WORLD_H;
      } else {
        this.arenaRect = { x: sidePad, y: topPad, w: aw, h: ah };
        // Keep simulation density consistent and enemies readable on short landscape phones
        const minScale = isShort ? 0.72 : 0.56;
        this.worldScale = clamp(Math.min(aw / 1080, ah / 620), minScale, 1.24);
        this.worldW = aw / this.worldScale;
        this.worldH = ah / this.worldScale;
      }

      if (this.player) {
        this.player.x = clamp((this.player.x / prevW) * this.worldW, WALL_PAD, this.worldW - WALL_PAD);
        this.player.y = clamp((this.player.y / prevH) * this.worldH, WALL_PAD, this.worldH - WALL_PAD);
      }

      this._initGrid();
      this._layoutBumpers();
    }

    _initGrid() {
      const spacing = 58;
      this.gridCols = Math.ceil(this.worldW / spacing) + 1;
      this.gridRows = Math.ceil(this.worldH / spacing) + 1;
      this.grid = [];
      for (let r = 0; r < this.gridRows; r++) {
        const y = (r / (this.gridRows - 1)) * this.worldH;
        for (let c = 0; c < this.gridCols; c++) {
          const x = (c / (this.gridCols - 1)) * this.worldW;
          this.grid.push({ bx: x, by: y, x, y, vx: 0, vy: 0 });
        }
      }
    }

    _initStars() {
      this.stars = [];
      for (let i = 0; i < 65; i++) {
        this.stars.push({
          x: Math.random(),
          y: Math.random(),
          size: rand(0.8, 2.2),
          alpha: rand(0.12, 0.45),
          speed: rand(0.004, 0.018),
        });
      }
    }

    _applyGridImpulse(cx, cy, radius, strength) {
      const scale = this.save.settings.reducedShake || this.prefersReducedMotion ? 0.3 : 1;
      const s = strength * scale;
      const rSq = radius * radius;
      for (let i = 0; i < this.grid.length; i++) {
        const p = this.grid[i];
        const dx = p.x - cx;
        const dy = p.y - cy;
        const dSq = dx * dx + dy * dy;
        if (dSq < rSq && dSq > 0.1) {
          const d = Math.sqrt(dSq);
          const falloff = 1 - d / radius;
          const force = s * falloff * falloff;
          p.vx += (dx / d) * force;
          p.vy += (dy / d) * force;
        }
      }
    }

    _screenToWorld(clientX, clientY) {
      return {
        x: (clientX - this.arenaRect.x) / this.worldScale,
        y: (clientY - this.arenaRect.y) / this.worldScale,
      };
    }

    _onPointerDown(e) {
      this.sound.unlock();
      if (this.state !== 'playing' || this._pausedByAd) return;
      if (e.button === 2) {
        if (this.pointer.down) {
          // Right-click while aiming cancels aim cleanly if Nova isn't ready
          if (this.player.nova >= 100) this.triggerNova();
          else {
            this.pointer.down = false;
            this.pointer.id = null;
          }
        } else {
          this.triggerNova();
        }
        return;
      }
      if (this.pointer.down && this.pointer.id !== null) return;
      const w = this._screenToWorld(e.clientX, e.clientY);
      this.pointer.id = e.pointerId;
      this.pointer.worldX = w.x;
      this.pointer.worldY = w.y;
      this.pointer.down = true;
      this.pointer.active = true;
      this.pointer.downTime = performance.now();
      this.pointer.startScreenX = e.clientX;
      this.pointer.startScreenY = e.clientY;
      this.pointer.ignoreRelease = false;
    }

    _onPointerMove(e) {
      if (this.pointer.down && this.pointer.id !== null && e.pointerId !== this.pointer.id) return;
      const w = this._screenToWorld(e.clientX, e.clientY);
      this.pointer.worldX = w.x;
      this.pointer.worldY = w.y;
      this.pointer.active = true;
    }

    _onPointerUp(e) {
      if (!this.pointer.down) return;
      if (this.pointer.id !== null && e.pointerId !== this.pointer.id) return;
      const heldMs = performance.now() - this.pointer.downTime;
      const w = this._screenToWorld(e.clientX, e.clientY);
      this.pointer.worldX = w.x;
      this.pointer.worldY = w.y;
      this.pointer.down = false;
      this.pointer.id = null;

      if (this.state !== 'playing' || this.pointer.ignoreRelease || this._pausedByAd) return;
      this._attemptDash(heldMs < 140);
    }

    _onKeyDown(e) {
      if (this._pausedByAd) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        // Don't hijack Space when a button/input is intentionally focused inside modal
        const activeTag = document.activeElement?.tagName;
        if (this.state === 'playing' || (activeTag !== 'BUTTON' && activeTag !== 'INPUT')) {
          e.preventDefault();
        }
      }
      this.keys.add(e.code);
      this.sound.unlock();

      if (e.code === 'KeyM') {
        this.toggleMute();
        return;
      }

      if (e.code === 'Escape') {
        if (!this.el.armoryScreen.classList.contains('hidden')) {
          this.closeArmory();
          return;
        }
        if (!this.el.settingsScreen.classList.contains('hidden')) {
          this.closeSettings();
          return;
        }
      }

      if (this.state === 'title') {
        const subModalOpen =
          !this.el.armoryScreen.classList.contains('hidden') ||
          !this.el.settingsScreen.classList.contains('hidden');
        if (!subModalOpen && (e.code === 'Space' || e.code === 'Enter')) {
          this.startGame();
        }
        return;
      }

      if (this.state === 'gameover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') {
          this._requestRestart('retry');
        }
        return;
      }

      if (this.state === 'upgrade') {
        if (e.code === 'Digit1' && this.pendingChoices[0]) this._pickUpgrade(this.pendingChoices[0]);
        if (e.code === 'Digit2' && this.pendingChoices[1]) this._pickUpgrade(this.pendingChoices[1]);
        if (e.code === 'Digit3' && this.pendingChoices[2]) this._pickUpgrade(this.pendingChoices[2]);
        if (e.code === 'KeyR' && this.run.freeRerolls > 0) this._rerollUpgrades(false);
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.state === 'playing') this.pauseGame();
        else if (this.state === 'paused') this.resumeGame();
        return;
      }

      if (e.code === 'KeyR' && (this.state === 'playing' || this.state === 'paused')) {
        this._requestRestart('restart');
        return;
      }

      if (this.state === 'playing' && (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE')) {
        this.triggerNova();
      }
    }

    /* ---------------- UI & STATE FLOW ---------------- */

    _setMode(mode) {
      this.mode = ['arcade', 'frenzy', 'daily'].includes(mode) ? mode : 'arcade';
      this.save.mode = this.mode;
      Storage.save(this.save);
      this._updateTitleUI();
    }

    _applyPalette(id, persist = true) {
      const p = getPalette(id);
      this.palette = p;
      const root = document.documentElement.style;
      root.setProperty('--accent', p.accent);
      root.setProperty('--accent-rgb', p.accentRgb);
      root.setProperty('--accent-secondary', p.secondary);
      root.setProperty('--accent-secondary-rgb', p.secondaryRgb);
      if (persist) {
        this.save.paletteId = p.id;
        Storage.save(this.save);
      }
      this._renderPaletteSwatches();
    }

    _applyTrail(id) {
      const t = getTrail(id);
      this.trail = t;
      this.save.trailId = t.id;
      Storage.save(this.save);
    }

    _applyFrame(id, persist = true) {
      const f = getFrame(id);
      this.frame = f;
      if (persist) {
        this.trialFrameId = null;
        this.save.frameId = f.id;
        Storage.save(this.save);
      }
      this._updateTitleUI();
    }

    _getActiveFrame() {
      return getFrame(this.trialFrameId || this.save.frameId || 'vanguard');
    }

    _renderPaletteSwatches() {
      const unlocked = new Set(Storage.getUnlockedPaletteIds(this.save));
      this.el.paletteSwatches.innerHTML = '';
      PALETTES.forEach((p) => {
        const isUnlocked = unlocked.has(p.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'swatch-btn' + (p.id === this.palette.id ? ' active' : '') + (isUnlocked ? '' : ' locked');
        btn.style.background = `linear-gradient(135deg, ${p.accent} 0%, ${p.secondary} 100%)`;
        btn.title = isUnlocked ? p.name : `${p.name} — ${p.unlockDesc} or ${p.shardCost} Shards`;
        btn.setAttribute('aria-label', btn.title);
        btn.addEventListener('click', () => {
          this.sound.unlock();
          if (isUnlocked) {
            this._applyPalette(p.id, true);
            this.sound.playPickup(5);
          } else {
            this.openArmory('blades');
          }
        });
        this.el.paletteSwatches.appendChild(btn);
      });
    }

    _updateTitleUI() {
      const best =
        this.mode === 'frenzy'
          ? this.save.bestFrenzy
          : this.mode === 'daily'
            ? this.save.bestDaily
            : this.save.bestArcade;
      this.el.modeArcade?.classList.toggle('active', this.mode === 'arcade');
      this.el.modeFrenzy?.classList.toggle('active', this.mode === 'frenzy');
      this.el.modeDaily?.classList.toggle('active', this.mode === 'daily');
      this.el.modeArcade?.setAttribute('aria-selected', String(this.mode === 'arcade'));
      this.el.modeFrenzy?.setAttribute('aria-selected', String(this.mode === 'frenzy'));
      this.el.modeDaily?.setAttribute('aria-selected', String(this.mode === 'daily'));

      if (this.el.dailyBadge) {
        this.el.dailyBadge.textContent = `DAY #${getDailyNumber()}`;
      }
      if (this.el.titleBestLabel) {
        this.el.titleBestLabel.textContent = this.mode === 'daily' ? 'TODAY BEST' : 'BEST';
      }
      if (this.el.titleFrameLabel) {
        const af = this._getActiveFrame();
        this.el.titleFrameLabel.textContent = this.trialFrameId ? `${af.name} (TRIAL)` : af.name;
      }
      this.el.titleBest.textContent = (best || 0).toLocaleString();
      this.el.titleRank.textContent = getRank(this.save.bestScore || 0);
      if (this.el.titleShards) this.el.titleShards.textContent = String(this.save.shards || 0);
      if (this.el.titleStreak) {
        const streak = this.save.dailyStreak || 0;
        this.el.titleStreak.textContent = streak > 0 ? `${streak}D` : '0D';
      }
      this._renderPaletteSwatches();
    }

    openArmory(tab = 'blades') {
      this.sound.unlock();
      this._modalReturnFocus = document.activeElement;
      this.el.titleScreen.classList.add('hidden');
      this.el.armoryScreen.classList.remove('hidden');
      this._switchArmoryTab(tab);
      this.el.btnArmoryClose?.focus();
    }

    closeArmory() {
      this.el.armoryScreen.classList.add('hidden');
      if (this.state === 'title') {
        this.el.titleScreen.classList.remove('hidden');
        this._updateTitleUI();
      }
      this._modalReturnFocus?.focus?.();
    }

    _switchArmoryTab(tab) {
      this._activeArmoryTab = tab;
      this.el.armoryShards.textContent = String(this.save.shards || 0);
      this.el.armoryTabBlades.classList.toggle('active', tab === 'blades');
      this.el.armoryTabMissions.classList.toggle('active', tab === 'missions');
      this.el.armoryTabRecords.classList.toggle('active', tab === 'records');
      this.el.armoryTabBlades.setAttribute('aria-selected', String(tab === 'blades'));
      this.el.armoryTabMissions.setAttribute('aria-selected', String(tab === 'missions'));
      this.el.armoryTabRecords.setAttribute('aria-selected', String(tab === 'records'));

      this.el.armoryPanelBlades.classList.toggle('hidden', tab !== 'blades');
      this.el.armoryPanelMissions.classList.toggle('hidden', tab !== 'missions');
      this.el.armoryPanelRecords.classList.toggle('hidden', tab !== 'records');

      if (tab === 'blades') this._renderArmoryBlades();
      else if (tab === 'missions') this._renderArmoryMissions();
      else this._renderArmoryRecords();
    }

    _renderArmoryBlades() {
      const unlockedFrames = new Set(this.save.unlockedFrames || ['vanguard']);
      const unlockedPalettes = new Set(Storage.getUnlockedPaletteIds(this.save));
      const unlockedTrails = new Set(this.save.unlockedTrails || ['plasma']);
      const activeFrameId = this._getActiveFrame().id;
      const shards = this.save.shards || 0;
      const adReady = Boolean(this.ads && this.ads.isRewardedAvailable());

      const frameCards = FRAMES.map((f) => {
        const owned = unlockedFrames.has(f.id);
        const equipped = f.id === activeFrameId;
        const canBuy = !owned && shards >= f.shardCost;
        const trialBtn =
          !owned && adReady
            ? `<button type="button" class="armory-action-btn trial-btn" data-kind="frame-trial" data-id="${f.id}">▶ TRY 1</button>`
            : '';
        return `
          <div class="armory-item ${equipped ? 'equipped' : ''}">
            <div class="armory-frame-badge mono" style="border-color: ${f.accent}; color: ${f.accent}">${f.tag.slice(0, 3)}</div>
            <div class="armory-info">
              <strong class="mono">${f.name} · <em style="color:${f.accent};font-style:normal">${f.tag}</em></strong>
              <span>${f.desc}</span>
            </div>
            <div class="armory-btn-group">
              ${trialBtn}
              <button type="button" class="armory-action-btn ${equipped ? 'is-equipped' : canBuy ? 'can-buy' : ''}"
                data-kind="frame" data-id="${f.id}" ${!owned && !canBuy ? 'disabled' : ''}>
                ${equipped ? (this.trialFrameId === f.id ? 'TRIAL' : 'ACTIVE') : owned ? 'EQUIP' : `${f.shardCost} ◆`}
              </button>
            </div>
          </div>
        `;
      }).join('');

      const paletteCards = PALETTES.map((p) => {
        const owned = unlockedPalettes.has(p.id);
        const equipped = p.id === this.palette.id;
        const canBuy = !owned && shards >= p.shardCost;
        return `
          <div class="armory-item ${equipped ? 'equipped' : ''}">
            <div class="armory-swatch" style="background: linear-gradient(135deg, ${p.accent} 0%, ${p.secondary} 100%)"></div>
            <div class="armory-info">
              <strong class="mono">${p.name}</strong>
              <span>${owned ? p.unlockDesc : `${p.unlockDesc} · or ${p.shardCost} Shards`}</span>
            </div>
            <button type="button" class="armory-action-btn ${equipped ? 'is-equipped' : canBuy ? 'can-buy' : ''}"
              data-kind="palette" data-id="${p.id}" ${!owned && !canBuy ? 'disabled' : ''}>
              ${equipped ? 'ACTIVE' : owned ? 'EQUIP' : `${p.shardCost} ◆`}
            </button>
          </div>
        `;
      }).join('');

      const trailCards = TRAILS.map((t) => {
        const owned = unlockedTrails.has(t.id);
        const equipped = t.id === this.trail.id;
        const canBuy = !owned && shards >= t.shardCost;
        return `
          <div class="armory-item ${equipped ? 'equipped' : ''}">
            <div class="armory-trail-preview" style="background: ${t.preview}"></div>
            <div class="armory-info">
              <strong class="mono">${t.name} TRAIL</strong>
              <span>${t.desc}</span>
            </div>
            <button type="button" class="armory-action-btn ${equipped ? 'is-equipped' : canBuy ? 'can-buy' : ''}"
              data-kind="trail" data-id="${t.id}" ${!owned && !canBuy ? 'disabled' : ''}>
              ${equipped ? 'ACTIVE' : owned ? 'EQUIP' : `${t.shardCost} ◆`}
            </button>
          </div>
        `;
      }).join('');

      this.el.armoryPanelBlades.innerHTML = `
        <div class="armory-section-label mono">KINETIC FRAMES (PLAYSTYLE)</div>
        <div class="armory-list">${frameCards}</div>
        <div class="armory-section-label mono">BLADE PALETTES</div>
        <div class="armory-list">${paletteCards}</div>
        <div class="armory-section-label mono">DASH TRAILS</div>
        <div class="armory-list">${trailCards}</div>
      `;

      this.el.armoryPanelBlades.querySelectorAll('.armory-action-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          this.sound.unlock();
          const kind = btn.getAttribute('data-kind');
          const id = btn.getAttribute('data-id');
          if (kind === 'frame-trial') {
            if (!this.ads || !this.ads.isRewardedAvailable()) return;
            const ok = await this.ads.showRewarded(`1-RUN TRIAL: ${getFrame(id).name}`);
            if (!ok) return;
            this.trialFrameId = id;
            this.sound.playSynergy();
            this._updateTitleUI();
          } else if (kind === 'frame') {
            if (!unlockedFrames.has(id)) {
              if (!Storage.unlockFrameWithShards(this.save, id)) return;
              this.sound.playMissionComplete();
            } else {
              this.sound.playPickup(6);
            }
            this._applyFrame(id, true);
          } else if (kind === 'palette') {
            if (!unlockedPalettes.has(id)) {
              if (!Storage.unlockPaletteWithShards(this.save, id)) return;
              this.sound.playMissionComplete();
            } else {
              this.sound.playPickup(6);
            }
            this._applyPalette(id, true);
          } else {
            if (!unlockedTrails.has(id)) {
              if (!Storage.unlockTrailWithShards(this.save, id)) return;
              this.sound.playMissionComplete();
            } else {
              this.sound.playPickup(6);
            }
            this._applyTrail(id);
          }
          this.el.armoryShards.textContent = String(this.save.shards || 0);
          this._renderArmoryBlades();
        });
      });
    }

    _renderArmoryMissions() {
      const missions = Storage.getActiveMissions(this.save);
      const discovered = new Set(this.save.discoveredSynergies || []);
      const html = missions
        .map(
          (m) => `
          <div class="mission-row">
            <div class="mission-copy">
              <strong>${m.label}</strong>
              <span class="mono">Single run contract</span>
            </div>
            <span class="mission-reward mono">+${m.reward} ◆</span>
          </div>`
        )
        .join('');

      const synHtml = SYNERGIES.map((s) => {
        const found = discovered.has(s.id);
        const reqNames = s.requires
          .map((id) => UPGRADES.find((u) => u.id === id)?.short || id.toUpperCase())
          .join(' + ');
        return `
          <div class="mission-row ${found ? 'syn-found' : ''}">
            <div class="mission-copy">
              <strong style="${found ? `color:${s.color}` : ''}">${found ? s.name : 'UNDISCOVERED EVOLUTION'}</strong>
              <span class="mono">${found ? s.desc : `Combine: ${reqNames}`}</span>
            </div>
            <span class="mission-reward mono">${found ? 'EVOLVED' : '+40 ◆'}</span>
          </div>
        `;
      }).join('');

      this.el.armoryPanelMissions.innerHTML = `
        <div class="armory-section-label mono">ACTIVE CONTRACTS · ${this.save.missionsCleared || 0} CLEARED</div>
        <div class="armory-list">${html}</div>
        <div class="armory-section-label mono">SYNERGY CODEX · ${discovered.size} / ${SYNERGIES.length}</div>
        <div class="armory-list">${synHtml}</div>
        <p class="armory-footnote">Pair two matching augments in Arcade or Daily to trigger an Apex Synergy evolution and earn bonus Plasma Shards.</p>
      `;
    }

    _renderArmoryRecords() {
      const renderBoard = (title, rows) => {
        const body =
          rows && rows.length
            ? rows
                .map(
                  (r, i) => `
                <div class="record-row mono">
                  <span class="record-pos">#${i + 1}</span>
                  <span class="record-score">${Number(r.score || 0).toLocaleString()}</span>
                  <span class="record-meta">W${String(r.wave || 1).padStart(2, '0')} · x${r.maxCombo || 1}</span>
                </div>`
                )
                .join('')
            : '<div class="record-empty">No runs recorded yet.</div>';
        return `
          <div class="record-group">
            <div class="armory-section-label mono">${title}</div>
            ${body}
          </div>
        `;
      };

      this.el.armoryPanelRecords.innerHTML = `
        <div class="records-summary mono">
          <span>KILLS <b>${(this.save.totalKills || 0).toLocaleString()}</b></span>
          <span>RUNS <b>${this.save.totalRuns || 0}</b></span>
          <span>MAX CHAIN <b>x${this.save.maxCombo || 1}</b></span>
          <span>BEST SLICE <b>${this.save.bestSlice || 0}</b></span>
        </div>
        ${renderBoard('ARCADE TOP 5', this.save.topScores.arcade)}
        ${renderBoard('FRENZY 60 TOP 5', this.save.topScores.frenzy)}
        ${renderBoard(`DAILY #${getDailyNumber()} TOP 5`, this.save.topScores.daily)}
      `;
    }

    openSettings(fromPause = false) {
      this._settingsFromPause = fromPause;
      this._modalReturnFocus = document.activeElement;
      if (fromPause) this.el.pauseScreen.classList.add('hidden');
      else this.el.titleScreen.classList.add('hidden');

      this.el.toggleShake.checked = Boolean(this.save.settings.reducedShake);
      this.el.toggleFlash.checked = Boolean(this.save.settings.lowFlash);
      this.el.toggleHints.checked = this.save.settings.showHints !== false;
      this.el.settingsScreen.classList.remove('hidden');
      this.el.btnSettingsClose?.focus();
    }

    closeSettings() {
      this.el.settingsScreen.classList.add('hidden');
      if (this._settingsFromPause && this.state === 'paused') {
        this.el.pauseScreen.classList.remove('hidden');
      } else if (this.state === 'title') {
        this.el.titleScreen.classList.remove('hidden');
      }
      this._modalReturnFocus?.focus?.();
    }

    toggleMute() {
      this.sound.unlock();
      this.save.muted = !this.save.muted;
      this.sound.setMuted(this.save.muted);
      Storage.save(this.save);
      this._updateMuteIcons();
    }

    _updateMuteIcons() {
      const m = this.save.muted;
      this.el.iconSoundOn.classList.toggle('hidden', m);
      this.el.iconSoundOff.classList.toggle('hidden', !m);
      this.el.titleSoundOn.classList.toggle('hidden', m);
      this.el.titleSoundOff.classList.toggle('hidden', !m);
    }

    _showBanner(sub, title) {
      const el = this.el.bannerToast;
      this.el.bannerSub.textContent = sub;
      this.el.bannerTitle.textContent = title;
      el.classList.remove('hidden');
      el.style.animation = 'none';
      void el.offsetWidth; // restart keyframe cleanly
      el.style.animation = '';
      clearTimeout(this._bannerTimeout);
      this._bannerTimeout = setTimeout(() => el.classList.add('hidden'), 1750);
    }

    _clearEntities() {
      this.enemies = [];
      this.spawns = [];
      this.orbs = [];
      this.seekers = [];
      this.pickups = [];
      this.particles = [];
      this.shockwaves = [];
      this.ribbons = [];
      this.afterimages = [];
      this.echoQueue = [];
      this.lightnings = [];
      this.callouts = [];
      this.scars = [];
      this.bumpers = [];
      this.wallGlow = { top: 0, bottom: 0, left: 0, right: 0 };
    }

    _layoutBumpers() {
      const sector = this.currentSector || SECTORS[0];
      const specs = sector.bumpers || [];
      this.bumpers = specs.map((b, i) => ({
        id: `b_${i}`,
        rx: b.rx,
        ry: b.ry,
        x: this.worldW * b.rx,
        y: this.worldH * b.ry,
        r: b.r,
        glow: this.bumpers[i]?.glow || 0,
        pulse: this.bumpers[i]?.pulse || 0,
      }));
    }

    _setSector(sector, announce = true) {
      if (!sector || sector.id === this.currentSector?.id) return;
      this.currentSector = sector;
      this._layoutBumpers();
      // Gently push player & enemies out of newly materialized bumpers
      for (const b of this.bumpers) {
        this._spawnShockwave(b.x, b.y, b.r * 2.8, COLORS.bumper, 0.55);
        this._applyGridImpulse(b.x, b.y, 160, 260);
      }
      this._resolveBumperPush(this.player, PLAYER_RADIUS + 10);
      for (const e of this.enemies) {
        this._resolveBumperPush(e, e.radius + 8);
      }
      if (this.el.hudSectorLabel) {
        this.el.hudSectorLabel.textContent = sector.name;
      }
      if (announce && this.state === 'playing' && sector.bumpers.length > 0) {
        this.sound.playBumper(2);
        this._spawnCallout(this.worldW * 0.5, this.worldH * 0.16, `SECTOR · ${sector.name}`, COLORS.bumper, 1.2);
      }
    }

    _resolveBumperPush(ent, radius) {
      if (!ent || !this.bumpers.length) return;
      for (const b of this.bumpers) {
        const dx = ent.x - b.x;
        const dy = ent.y - b.y;
        const minD = b.r + radius;
        const dSq = dx * dx + dy * dy;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq) || 1;
          ent.x = clamp(b.x + (dx / d) * (minD + 1), WALL_PAD, this.worldW - WALL_PAD);
          ent.y = clamp(b.y + (dy / d) * (minD + 1), WALL_PAD, this.worldH - WALL_PAD);
        }
      }
    }

    _initAttractMode() {
      this._spawnRng = Math.random;
      this._upgradeRng = Math.random;
      this._rng = Math.random;
      this._clearEntities();
      this.currentSector = SECTORS[1];
      this._layoutBumpers();
      this.player = this._createPlayer();
      this.mods = this._createMods();
      this.run = this._createRunStats();
      for (let i = 0; i < 6; i++) {
        this._spawnAttractEnemy();
      }
    }

    _spawnAttractEnemy() {
      const types = ['drifter', 'splitter', 'lancer'];
      const type = types[Math.floor(Math.random() * types.length)];
      const x = rand(WALL_PAD + 70, this.worldW - WALL_PAD - 70);
      const y = rand(WALL_PAD + 70, this.worldH - WALL_PAD - 70);
      this.enemies.push(this._makeEnemy(type, x, y));
    }

    async _requestRestart(placement = 'retry') {
      if (this.ads && this.state === 'gameover') {
        await this.ads.maybeShowInterstitial(placement);
      }
      this.startGame();
    }

    async _requestReturnToMenu() {
      if (this.ads && this.state === 'gameover') {
        await this.ads.maybeShowInterstitial('menu');
      }
      this.returnToMenu();
    }

    startGame() {
      this.sound.unlock();
      this.sound.setSlowMo(0);
      this._clearEntities();

      // Switch state & resize FIRST so Daily Challenge locks to the fixed 960x640 world on all devices
      this.state = 'playing';
      this._resize();

      // Daily Challenge uses 3 independent date-seeded RNG streams so spawns & drafts never drift
      if (this.mode === 'daily') {
        const key = getDailyDateKey();
        this._spawnRng = createSeededRng(`shatterline-${key}-spawns`);
        this._upgradeRng = createSeededRng(`shatterline-${key}-upgrades`);
        this._rng = createSeededRng(`shatterline-${key}-ai`);
      } else {
        this._spawnRng = Math.random;
        this._upgradeRng = Math.random;
        this._rng = Math.random;
      }

      this.mods = this._createMods();
      this.upgradeStacks = {};
      this.activeSynergies = new Set();
      this.player = this._createPlayer();

      // Apply active Kinetic Frame (or consume 1-run rewarded trial frame!)
      const activeFrame = this._getActiveFrame();
      this.frame = activeFrame;
      this.trialFrameId = null;
      this.player.maxHp = activeFrame.hp;
      this.player.hp = activeFrame.hp;
      activeFrame.apply(this.mods, this.player);

      this.currentSector = SECTORS[0];
      this._layoutBumpers();
      if (this.el.hudSectorLabel) this.el.hudSectorLabel.textContent = this.currentSector.name;

      this.run = this._createRunStats();
      this.hitstop = 0;
      this.timeScale = 1;
      this.shakeMag = 0;
      this.zoomPunch = 0;
      this.chromatic = 0;
      this.pointer.down = false;
      this.pointer.id = null;
      this.pointer.ignoreRelease = false;
      this._preEndGameSave = null;
      this._doubleShardsClaimed = false;
      this._lastRunShardsEarned = 0;

      // Reset HUD cache
      this._lastScoreRendered = -1;
      this._lastComboRendered = -1;
      this._lastTierNameRendered = '';
      this._lastHpRendered = -1;
      this._lastMaxHpRendered = -1;
      this._lastNovaPctRendered = -1;
      this._lastWaveRendered = '';
      this._lastBossShown = false;
      this._lastShardsRendered = -1;

      this.el.titleScreen.classList.add('hidden');
      this.el.armoryScreen.classList.add('hidden');
      this.el.settingsScreen.classList.add('hidden');
      this.el.upgradeScreen.classList.add('hidden');
      this.el.pauseScreen.classList.add('hidden');
      this.el.gameOverScreen.classList.add('hidden');
      this.el.hud.classList.remove('hidden');
      this.el.hudBottom.classList.remove('hidden');
      this.el.hudBossBarWrap.classList.add('hidden');
      this.el.feverEdge.classList.remove('active');
      this.el.feverEdge.classList.remove('overdrive');
      this.el.feverEdge.classList.remove('godslayer');
      this._renderActiveUpgrades();
      this._syncHUD(true);
      this.ads?.notifyGameplayStart();

      if (this.mode === 'frenzy') {
        this._showBanner('60 SECOND RUSH', 'FRENZY');
        for (let i = 0; i < 6; i++) this._queueRandomEnemy('drifter');
        this._queueRandomEnemy('volatile');
      } else {
        if (this.mode === 'daily') {
          this._showBanner(`DAILY #${getDailyNumber()} · SEEDED`, 'BREACH');
        }
        this._beginWave(1);
      }
      this.lastTime = performance.now();
    }

    pauseGame() {
      if (this.state !== 'playing') return;
      this.state = 'paused';
      this.pointer.down = false;
      this.pointer.id = null;
      this.sound.setSlowMo(0.45);
      this.ads?.notifyGameplayStop();
      this.el.pauseScreen.classList.remove('hidden');
      this.el.btnResume?.focus();
    }

    resumeGame() {
      if (this.state !== 'paused') return;
      this.state = 'playing';
      this.sound.setSlowMo(0);
      this.el.pauseScreen.classList.add('hidden');
      this.ads?.notifyGameplayStart();
      this.lastTime = performance.now();
    }

    returnToMenu() {
      this.state = 'title';
      this._preEndGameSave = null;
      this.sound.setSlowMo(0);
      this.ads?.notifyGameplayStop();
      this.el.hud.classList.add('hidden');
      this.el.hudBottom.classList.add('hidden');
      this.el.upgradeScreen.classList.add('hidden');
      this.el.pauseScreen.classList.add('hidden');
      this.el.armoryScreen.classList.add('hidden');
      this.el.settingsScreen.classList.add('hidden');
      this.el.gameOverScreen.classList.add('hidden');
      this.el.feverEdge.classList.remove('active', 'overdrive', 'godslayer');
      this.el.titleScreen.classList.remove('hidden');
      this._resize();
      this._updateTitleUI();
      this._initAttractMode();
    }

    async _attemptReviveAd() {
      if (!this.ads || this.run.reviveUsed || this.state !== 'gameover') return;
      const rewarded = await this.ads.showRewarded(
        this.mode === 'frenzy' ? '+12 SECONDS' : 'SHIELD RESTORE'
      );
      if (!rewarded) return;
      this._reviveRun();
    }

    _reviveRun() {
      // Roll back the provisional recordRun() save so ending the run again never double-counts stats/shards/leaderboards
      if (this._preEndGameSave) {
        const keepMuted = this.save.muted;
        this.save = JSON.parse(JSON.stringify(this._preEndGameSave));
        this.save.muted = keepMuted;
        Storage.save(this.save);
        this._preEndGameSave = null;
        this._lastRunSummary = null;
        this._lastRunShardsEarned = 0;
        this._lastShardsRendered = -1;
        this.ads?.revertRunFinished?.(this.save.totalRuns);
      }

      this.run.reviveUsed = true;
      this.state = 'playing';
      this.el.gameOverScreen.classList.add('hidden');
      this.el.hud.classList.remove('hidden');
      this.el.hudBottom.classList.remove('hidden');
      this.player.invuln = 2.4;
      this.player.focus = 1;
      this.player.dashCooldown = 0;

      if (this.mode === 'frenzy') {
        this.run.frenzyTime = 12.0;
        this.run.frenzyLastTickSec = 11;
        this._spawnCallout(this.player.x, this.player.y - 44, '+12.0s OVERCLOCK!', COLORS.emerald, 1.35);
      } else {
        this.player.hp = Math.min(this.player.maxHp, 2);
        this._spawnCallout(this.player.x, this.player.y - 44, 'SHIELDS RESTORED!', COLORS.emerald, 1.35);
      }

      // Clear dangerous orbs & push nearby foes back safely
      this.orbs = [];
      this._spawnShockwave(this.player.x, this.player.y, 260, COLORS.emerald, 0.55);
      this._applyGridImpulse(this.player.x, this.player.y, 280, 420);
      for (const e of this.enemies) {
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 220) {
          e.vx = (dx / d) * 420;
          e.vy = (dy / d) * 420;
        }
      }

      this.sound.playRevive();
      this._syncHUD(true);
      this.ads?.notifyGameplayStart();
      this.lastTime = performance.now();
    }

    async _attemptDoubleShardsAd() {
      if (!this.ads || this._doubleShardsClaimed || this._lastRunShardsEarned <= 0) return;
      const rewarded = await this.ads.showRewarded(`+${this._lastRunShardsEarned} SHARDS`);
      if (!rewarded) return;
      this._doubleShardsClaimed = true;
      Storage.addBonusShards(this.save, this._lastRunShardsEarned);
      this.el.finalShards.textContent = `+${this._lastRunShardsEarned * 2} ◆`;
      this.el.btnDoubleShardsAd.classList.add('hidden');
      this.sound.playMissionComplete();
    }

    _endGame() {
      this.state = 'gameover';
      this.pointer.down = false;
      this.pointer.id = null;
      this.sound.setSlowMo(0);
      this.sound.playGameOver();
      this.ads?.notifyGameplayStop();
      this.el.feverEdge.classList.remove('active', 'overdrive', 'godslayer');

      const summary = {
        mode: this.mode,
        score: Math.floor(this.run.score),
        wave: this.run.wave,
        kills: this.run.kills,
        maxCombo: this.run.maxCombo,
        bestSlice: this.run.bestSlice,
        parries: this.run.parries,
        banks: this.run.banks,
        grazes: this.run.grazes,
        blasts: this.run.blasts,
        prisms: this.run.prisms,
      };
      this._lastRunSummary = summary;
      // Snapshot before recording so a Revive rolls back the provisional run cleanly (no double-counting!)
      this._preEndGameSave = JSON.parse(JSON.stringify(this.save));
      const result = Storage.recordRun(this.save, summary);
      this._lastRunShardsEarned = result.totalShardsEarned;
      if (this._doubleShardsClaimed && result.totalShardsEarned > 0) {
        Storage.addBonusShards(this.save, result.totalShardsEarned);
      }
      this.ads?.markRunFinished(this.save.totalRuns);

      if (result.isNewBest || result.completedMissions.length > 0) {
        this.ads?.notifyHappyTime();
      }
      if (result.completedMissions.length > 0) {
        this.sound.playMissionComplete();
      }

      this.el.newBestRibbon.classList.toggle('hidden', !result.isNewBest);
      this.el.gameOverMode.textContent =
        this.mode === 'frenzy'
          ? 'FRENZY 60 · COMPLETE'
          : this.mode === 'daily'
            ? `DAILY #${getDailyNumber()} · WAVE ${String(this.run.wave).padStart(2, '0')}`
            : `ARCADE · WAVE ${String(this.run.wave).padStart(2, '0')}`;
      this.el.finalScore.textContent = summary.score.toLocaleString();
      this.el.finalRank.textContent = `RANK · ${getRank(summary.score)}`;
      this.el.finalShards.textContent = this._doubleShardsClaimed
        ? `+${result.totalShardsEarned * 2} ◆ (2×)`
        : `+${result.totalShardsEarned} ◆`;

      // "Almost there" replay hook
      if (this.el.nearMissText) {
        if (result.isNewBest) {
          this.el.nearMissText.textContent = result.prevModeBest > 0
            ? `Crushed previous best by +${(summary.score - result.prevModeBest).toLocaleString()}!`
            : 'First benchmark locked in. Beat it next run!';
          this.el.nearMissText.classList.remove('hidden');
        } else if (result.percentOfBest >= 75 && result.prevModeBest > 0) {
          const gap = result.prevModeBest - summary.score;
          this.el.nearMissText.textContent = `So close — ${result.percentOfBest}% of your best (${gap.toLocaleString()} pts away)!`;
          this.el.nearMissText.classList.remove('hidden');
        } else {
          const nextRank = getNextRank(summary.score);
          if (nextRank) {
            this.el.nearMissText.textContent = `Best: ${result.modeBest.toLocaleString()} · Next rank ${nextRank.name} at ${nextRank.min.toLocaleString()}`;
            this.el.nearMissText.classList.remove('hidden');
          } else {
            this.el.nearMissText.classList.add('hidden');
          }
        }
      }

      this.el.sumKills.textContent = String(this.run.kills);
      this.el.sumCombo.textContent = `x${this.run.maxCombo}`;
      this.el.sumSlice.textContent = String(this.run.bestSlice);
      this.el.sumParries.textContent = String(this.run.parries);
      this.el.sumBanks.textContent = String(this.run.banks);
      this.el.sumGrazes.textContent = String(this.run.grazes);

      // Completed missions toast pills
      if (this.el.missionAlerts) {
        if (result.completedMissions.length > 0) {
          this.el.missionAlerts.innerHTML = result.completedMissions
            .map(
              (m) =>
                `<div class="mission-clear-pill"><span>CONTRACT CLEARED · ${m.label}</span><strong class="mono">+${m.reward} ◆</strong></div>`
            )
            .join('');
          this.el.missionAlerts.classList.remove('hidden');
        } else {
          this.el.missionAlerts.classList.add('hidden');
        }
      }

      // Next closest Blade unlock progress bar
      if (this.el.nextUnlockWrap && result.nextUnlock) {
        const nu = result.nextUnlock;
        this.el.nextUnlockLabel.textContent = `NEXT BLADE · ${nu.palette.name}`;
        this.el.nextUnlockFill.style.width = `${Math.round(nu.pct * 100)}%`;
        this.el.nextUnlockValue.textContent = `${Math.min(nu.current, nu.target).toLocaleString()} / ${nu.target.toLocaleString()} ${nu.label}`;
        this.el.nextUnlockWrap.classList.remove('hidden');
      } else {
        this.el.nextUnlockWrap?.classList.add('hidden');
      }

      if (result.newlyUnlocked.length > 0) {
        this.el.unlockName.textContent = result.newlyUnlocked.map((p) => p.name).join(' · ');
        this.el.unlockToast.classList.remove('hidden');
      } else {
        this.el.unlockToast.classList.add('hidden');
      }

      // Show evolved Synergies on Game Over card
      if (this.el.gameOverSynergies) {
        if (this.activeSynergies.size > 0) {
          this.el.gameOverSynergies.innerHTML = Array.from(this.activeSynergies)
            .map((id) => {
              const s = SYNERGIES.find((x) => x.id === id);
              if (!s) return '';
              return `<span class="syn-badge mono" style="border-color:${s.color};color:${s.color}">${s.name}</span>`;
            })
            .join('');
          this.el.gameOverSynergies.classList.remove('hidden');
        } else {
          this.el.gameOverSynergies.classList.add('hidden');
        }
      }

      // Prepare shareable score text for the Copy/Share button
      if (this.el.sharePayload) {
        const modeLabel =
          this.mode === 'frenzy'
            ? 'FRENZY 60'
            : this.mode === 'daily'
              ? `DAILY #${getDailyNumber()}`
              : `WAVE ${this.run.wave}`;
        const synText = this.activeSynergies.size
          ? ` | Synergies: ${Array.from(this.activeSynergies).map((id) => SYNERGIES.find((s) => s.id === id)?.name || id).join(', ')}`
          : '';
        this.el.sharePayload.textContent =
          `SHATTER//LINE [${modeLabel} · ${this.frame?.name || 'VANGUARD'}]\n` +
          `Score: ${summary.score.toLocaleString()} (${getRank(summary.score)})\n` +
          `Chain: x${this.run.maxCombo} | Best Slice: ${this.run.bestSlice} | Banks: ${this.run.banks} | Parries: ${this.run.parries}${synText}\n` +
          `Can you beat my chain?`;
      }

      // Show opt-in rewarded ad buttons ONLY when a real ad provider (or ?ads=demo) is active
      // Always include the standard video play icon (▶) per Poki guidelines
      const adReady = Boolean(this.ads && this.ads.isRewardedAvailable());
      if (this.el.btnReviveAd) {
        const showRevive = adReady && !this.run.reviveUsed && summary.score >= 300;
        this.el.btnReviveAd.classList.toggle('hidden', !showRevive);
        this.el.btnReviveAd.textContent =
          this.mode === 'frenzy'
            ? `▶ +12s RUSH`
            : `▶ REVIVE +2 SHIELDS`;
      }
      if (this.el.btnDoubleShardsAd) {
        const showDouble = adReady && !this._doubleShardsClaimed && result.totalShardsEarned > 0;
        this.el.btnDoubleShardsAd.classList.toggle('hidden', !showDouble);
        this.el.btnDoubleShardsAd.textContent = `▶ 2× SHARDS (+${result.totalShardsEarned} ◆)`;
      }

      this.el.gameOverScreen.classList.remove('hidden');
      this.el.btnRetry?.focus();
    }

    _downloadScoreCardPng() {
      const s = this._lastRunSummary;
      if (!s) return;
      const c = document.createElement('canvas');
      c.width = 1200;
      c.height = 630;
      const g = c.getContext('2d');

      // Deep obsidian architectural backdrop
      const bg = g.createRadialGradient(600, 300, 80, 600, 315, 720);
      bg.addColorStop(0, '#121d36');
      bg.addColorStop(0.65, '#070b15');
      bg.addColorStop(1, '#04060b');
      g.fillStyle = bg;
      g.fillRect(0, 0, 1200, 630);

      // Subtle grid lines
      g.strokeStyle = `rgba(${this.palette.accentRgb}, 0.08)`;
      g.lineWidth = 1;
      for (let x = 0; x <= 1200; x += 60) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 630); g.stroke();
      }
      for (let y = 0; y <= 630; y += 60) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(1200, y); g.stroke();
      }

      // Dramatic slash beam across background
      g.save();
      g.strokeStyle = this.palette.accent;
      g.globalAlpha = 0.25;
      g.lineWidth = 28;
      g.beginPath(); g.moveTo(90, 560); g.lineTo(1080, 90); g.stroke();
      g.strokeStyle = '#ffffff';
      g.globalAlpha = 0.7;
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(90, 560); g.lineTo(1080, 90); g.stroke();
      g.restore();

      // Frame border & corner ticks
      g.strokeStyle = `rgba(${this.palette.accentRgb}, 0.35)`;
      g.lineWidth = 3;
      g.strokeRect(36, 36, 1128, 558);

      // Header text
      g.fillStyle = this.palette.accent;
      g.font = '800 22px "JetBrains Mono", monospace';
      const modeTag =
        s.mode === 'frenzy'
          ? 'FRENZY 60'
          : s.mode === 'daily'
            ? `DAILY #${getDailyNumber()}`
            : `ARCADE · WAVE ${String(s.wave).padStart(2, '0')}`;
      g.fillText(`SHATTER//LINE  ·  ${modeTag}  ·  ${this.frame?.name || 'VANGUARD'}`, 82, 108);

      // Big hero score
      g.fillStyle = '#f8fafc';
      g.font = '800 124px "Space Grotesk", sans-serif';
      g.fillText(s.score.toLocaleString(), 78, 260);

      g.fillStyle = this.palette.secondary;
      g.font = '800 28px "JetBrains Mono", monospace';
      g.fillText(`RANK · ${getRank(s.score)}`, 82, 314);

      // Stats row
      const items = [
        ['MAX CHAIN', `x${s.maxCombo}`],
        ['BEST SLICE', String(s.bestSlice)],
        ['BANK HITS', String(s.banks)],
        ['PARRIES', String(s.parries)],
        ['GRAZES', String(s.grazes || 0)],
      ];
      items.forEach(([label, val], i) => {
        const bx = 82 + i * 212;
        g.fillStyle = 'rgba(15, 23, 42, 0.72)';
        g.fillRect(bx, 368, 192, 106);
        g.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        g.lineWidth = 2;
        g.strokeRect(bx, 368, 192, 106);
        g.fillStyle = '#94a3b8';
        g.font = '700 15px "JetBrains Mono", monospace';
        g.fillText(label, bx + 20, 404);
        g.fillStyle = '#ffffff';
        g.font = '800 38px "JetBrains Mono", monospace';
        g.fillText(val, bx + 20, 452);
      });

      // Evolved Synergies line
      g.fillStyle = '#cbd5e1';
      g.font = '700 18px "JetBrains Mono", monospace';
      const synNames = Array.from(this.activeSynergies)
        .map((id) => SYNERGIES.find((sy) => sy.id === id)?.name || id)
        .join('  ·  ');
      g.fillText(synNames ? `SYNERGIES: ${synNames}` : 'CAN YOU BEAT MY CHAIN?', 82, 534);

      g.fillStyle = this.palette.accent;
      g.textAlign = 'right';
      g.fillText(this.currentSector?.name || 'OBSIDIAN CORE', 1118, 534);

      // Trigger PNG download
      try {
        const url = c.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = url;
        link.download = `shatterline-${s.score}.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        this.sound.playPickup(7);
      } catch (_) {
        // Ignore download blocks safely
      }
    }

    /* ---------------- WAVES & UPGRADES ---------------- */

    _beginWave(waveNum) {
      this.run.wave = waveNum;
      this.run.waveKills = 0;
      this.run.waveSpawned = 0;
      this.run.waveClearDelay = 0;
      this.run.waveGraceTimer = 1.6;
      this.run.draftRollIdx = 0;
      this.run.bossActive = false;

      // Evolve arena sector bumpers smoothly by wave
      this._setSector(getSectorForWave(waveNum), waveNum > 1);

      const isBossWave = waveNum % 5 === 0;
      if (isBossWave) {
        const bossIdx = Math.floor((waveNum / 5 - 1) % BOSS_NAMES.length);
        const bossName = BOSS_NAMES[bossIdx];
        this.run.waveQuota = 1;
        this.run.waveSpawned = 1;
        this.run.bossActive = true;
        this._queueSpawn('boss', this.worldW * 0.5, this.worldH * 0.28, 1.0);
        if (this.el.hudBossName) this.el.hudBossName.textContent = bossName;
        this._showBanner(`WAVE ${String(waveNum).padStart(2, '0')}`, bossName);
        this.sound.playNova();
      } else {
        this.run.waveQuota = Math.round(6 + waveNum * 2.8);
        this.run.waveSpawnTimer = 0.25;
        const title = WAVE_TITLES[(waveNum - 1) % WAVE_TITLES.length];
        this._showBanner(
          this.mode === 'daily'
            ? `DAILY #${getDailyNumber()} · W${String(waveNum).padStart(2, '0')}`
            : `WAVE ${String(waveNum).padStart(2, '0')}`,
          title
        );

        // Action-movie choreographed Wave 1 opening line + Volatile Cell so dash #1 pops!
        if (waveNum === 1 && this.mode === 'arcade') {
          const cx = this.player.x;
          const cy = this.player.y;
          const dirX = 1;
          this._queueSpawn('drifter', clamp(cx + dirX * 155, 80, this.worldW - 80), cy, 0.35);
          this._queueSpawn('drifter', clamp(cx + dirX * 265, 80, this.worldW - 80), clamp(cy - 30, 80, this.worldH - 80), 0.42);
          this._queueSpawn('drifter', clamp(cx + dirX * 265, 80, this.worldW - 80), clamp(cy + 36, 80, this.worldH - 80), 0.48);
          this._queueSpawn('volatile', clamp(cx + dirX * 215, 80, this.worldW - 80), cy + 6, 0.4);
          this.run.waveSpawned = 3;
        } else {
          const opener = Math.min(4, this.run.waveQuota);
          for (let i = 0; i < opener; i++) {
            this._spawnForWave();
          }
          if (waveNum >= 2) {
            this._queueRandomEnemy('volatile');
          }
        }
      }
      this._syncHUD(true);
    }

    _pickWaveEnemyType(wave) {
      const pool = ['drifter', 'drifter'];
      if (wave >= 2) pool.push('lancer', 'drifter');
      if (wave >= 3) pool.push('splitter', 'lancer');
      if (wave >= 4) pool.push('sentinel', 'splitter');
      if (wave >= 6) pool.push('shielder', 'shielder');
      return pool[Math.floor(this._spawnRng() * pool.length)];
    }

    _spawnForWave() {
      if (this.run.waveSpawned >= this.run.waveQuota) return;
      const type = this._pickWaveEnemyType(this.run.wave);
      this._queueRandomEnemy(type);
      this.run.waveSpawned += 1;
    }

    _queueRandomEnemy(forcedType) {
      const type = forcedType || this._pickWaveEnemyType(this.run.wave);
      let x = this.worldW * 0.5;
      let y = this.worldH * 0.5;
      const margin = WALL_PAD + 48;
      // In Daily mode, measure clearance against arena center so spawns stay identical for everyone
      const refX = this.mode === 'daily' ? this.worldW * 0.5 : this.player.x;
      const refY = this.mode === 'daily' ? this.worldH * 0.5 : this.player.y;
      for (let attempt = 0; attempt < 24; attempt++) {
        x = margin + this._spawnRng() * (this.worldW - margin * 2);
        y = margin + this._spawnRng() * (this.worldH - margin * 2);
        if (distSq(x, y, refX, refY) <= 170 * 170) continue;
        const hitsBumper = this.bumpers.some(
          (b) => distSq(x, y, b.x, b.y) < (b.r + 40) * (b.r + 40)
        );
        if (!hitsBumper) break;
      }
      this._queueSpawn(type, x, y, type === 'boss' ? 1.1 : 0.8);
    }

    _queueSpawn(type, x, y, delay = 0.8) {
      this.spawns.push({
        type,
        x,
        y,
        timer: delay,
        maxTimer: delay,
        color: COLORS[type] || COLORS.drifter,
      });
    }

    _makeEnemy(type, x, y) {
      const id = this.run.nextId++;
      const waveScale = 1 + (this.run.wave - 1) * 0.045;
      const base = {
        id,
        type,
        x,
        y,
        vx: 0,
        vy: 0,
        angle: rand(0, Math.PI * 2),
        rotSpeed: rand(-1.6, 1.6),
        hp: 1,
        maxHp: 1,
        radius: 17,
        color: COLORS[type] || COLORS.drifter,
        score: 100,
        flash: 0,
        age: 0,
        // Type-specific state
        state: 'idle',
        timer: this._rand(0.8, 1.9),
        maxLife: 0,
        aimAngle: 0,
        shieldAngle: this._rand(0, Math.PI * 2),
        shieldArc: Math.PI * 0.52, // generous front arc
        phase: 0,
        grazedCharge: false,
      };

      if (type === 'drifter') {
        base.radius = 16;
        base.speed = this._rand(72, 102) * waveScale;
        base.score = 100;
      } else if (type === 'lancer') {
        base.radius = 17;
        base.speed = 68 * waveScale;
        base.score = 180;
        base.timer = this._rand(1.1, 2.0);
      } else if (type === 'splitter') {
        base.radius = 22;
        base.speed = this._rand(56, 76) * waveScale;
        base.score = 160;
      } else if (type === 'shard') {
        base.radius = 11;
        base.speed = this._rand(125, 165) * waveScale;
        base.score = 90;
      } else if (type === 'sentinel') {
        base.radius = 21;
        base.speed = 24;
        base.score = 220;
        base.timer = this._rand(1.2, 2.1);
      } else if (type === 'shielder') {
        base.radius = 21;
        base.speed = 62 * waveScale;
        base.score = 260;
      } else if (type === 'volatile') {
        base.radius = 19;
        base.speed = 18;
        base.score = 150;
        base.rotSpeed = 0.9;
        base.maxLife = 18;
        base.timer = 18;
      } else if (type === 'prism') {
        base.radius = 20;
        base.speed = 115;
        base.score = 450;
        base.rotSpeed = 2.6;
        base.maxLife = 8.5;
        base.timer = 8.5;
        const a = this._rand(0, Math.PI * 2);
        base.vx = Math.cos(a) * base.speed;
        base.vy = Math.sin(a) * base.speed;
      } else if (type === 'boss') {
        base.radius = 52;
        base.hp = 10 + Math.floor(this.run.wave * 0.8);
        base.maxHp = base.hp;
        base.score = 2000;
        base.speed = 46;
        base.timer = 1.6;
        base.rotSpeed = 0.7;
      }
      return base;
    }

    _rollUpgradeChoices() {
      const available = UPGRADES.filter((u) => (this.upgradeStacks[u.id] || 0) < u.maxStack);
      const pool = [...available];
      const choices = [];
      const rng =
        this.mode === 'daily'
          ? createSeededRng(`shatterline-${getDailyDateKey()}-upg-w${this.run.wave}-r${this.run.draftRollIdx || 0}`)
          : this._upgradeRng;
      while (choices.length < 3 && pool.length > 0) {
        const idx = Math.floor(rng() * pool.length);
        choices.push(pool.splice(idx, 1)[0]);
      }
      // Graceful fallback when almost every upgrade is maxed out
      while (choices.length < 3) {
        choices.push(OVERCLOCK_CACHE);
      }
      return choices;
    }

    _getSynergyHint(upgradeId) {
      for (const s of SYNERGIES) {
        if (this.activeSynergies.has(s.id)) continue;
        if (s.requires.includes(upgradeId)) {
          const other = s.requires.find((id) => id !== upgradeId);
          if ((this.upgradeStacks[other] || 0) > 0) return s;
        }
      }
      return null;
    }

    _checkSynergies() {
      for (const s of SYNERGIES) {
        if (this.activeSynergies.has(s.id)) continue;
        const ready = s.requires.every((id) => (this.upgradeStacks[id] || 0) > 0);
        if (ready) {
          this.activeSynergies.add(s.id);
          const firstTime = Storage.markSynergyDiscovered(this.save, s.id);
          if (firstTime) {
            Storage.addBonusShards(this.save, 40);
          }
          this.sound.playSynergy();
          this._showBanner(
            firstTime ? 'CODEX EVOLUTION · +40 ◆' : 'SYNERGY EVOLVED',
            s.name
          );
          this._spawnShockwave(this.player.x, this.player.y, 260, s.color, 0.72);
          this.ads?.notifyHappyTime();
        }
      }
    }

    _renderUpgradeDraft() {
      this.el.upgradeWaveTag.textContent = `WAVE ${String(this.run.wave).padStart(2, '0')} CLEARED`;
      this.el.upgradeCards.innerHTML = '';

      this.pendingChoices.forEach((u, i) => {
        const stack = this.upgradeStacks[u.id] || 0;
        const stackLabel = u.repeatable
          ? `REPEATABLE · +${stack}`
          : `LVL ${stack} -> ${Math.min(u.maxStack, stack + 1)} / ${u.maxStack}`;
        const syn = this._getSynergyHint(u.id);
        const synBadge = syn
          ? `<div class="card-syn-badge mono" style="color:${syn.color};border-color:${syn.color}">EVOLVES -> ${syn.name}</div>`
          : '';
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `upgrade-card card-rarity-${u.rarity}${syn ? ' has-synergy' : ''}`;
        card.innerHTML = `
          <div class="card-top-row">
            <div class="card-icon">${u.icon}</div>
            <div class="card-meta">
              <span class="card-rarity">${u.rarity.toUpperCase()}</span>
              <span class="card-key">${i + 1}</span>
            </div>
          </div>
          <div class="card-title">${u.name}</div>
          <div class="card-desc">${u.desc}</div>
          ${synBadge}
          <div class="card-stack">${stackLabel}</div>
        `;
        card.addEventListener('click', () => this._pickUpgrade(u));
        this.el.upgradeCards.appendChild(card);
      });

      if (this.el.btnRerollFree) {
        const hasFree = this.run.freeRerolls > 0;
        this.el.btnRerollFree.classList.toggle('hidden', !hasFree);
        this.el.btnRerollFree.textContent = `REROLL (${this.run.freeRerolls}) · R`;
      }
      if (this.el.btnRerollAd) {
        const showAdReroll =
          this.run.freeRerolls <= 0 && Boolean(this.ads && this.ads.isRewardedAvailable());
        this.el.btnRerollAd.classList.toggle('hidden', !showAdReroll);
        this.el.btnRerollAd.textContent = `▶ REROLL`;
      }
    }

    _openUpgradeDraft() {
      this.state = 'upgrade';
      this.pointer.down = false;
      this.pointer.id = null;
      this.sound.setSlowMo(0.5);
      this.ads?.notifyGameplayStop();

      this.pendingChoices = this._rollUpgradeChoices();
      this._renderUpgradeDraft();

      this.el.upgradeScreen.classList.remove('hidden');
      this.sound.playUpgrade();
      this.el.upgradeCards.querySelector('.upgrade-card')?.focus();
    }

    async _rerollUpgrades(useAd = false) {
      if (this.state !== 'upgrade') return;
      if (useAd) {
        if (!this.ads || !this.ads.isRewardedAvailable()) return;
        const ok = await this.ads.showRewarded('UPGRADE REROLL');
        if (!ok) return;
      } else {
        if (this.run.freeRerolls <= 0) return;
        this.run.freeRerolls -= 1;
      }
      this.run.draftRollIdx = (this.run.draftRollIdx || 0) + 1;
      this.pendingChoices = this._rollUpgradeChoices();
      this._renderUpgradeDraft();
      this.sound.playPickup(7);
    }

    _pickUpgrade(u) {
      this.sound.unlock();
      this.upgradeStacks[u.id] = (this.upgradeStacks[u.id] || 0) + 1;
      u.apply(this.mods, this.player);
      this.sound.playUpgrade();
      this.sound.setSlowMo(0);
      this.el.upgradeScreen.classList.add('hidden');
      this.state = 'playing';
      this.ads?.notifyGameplayStart();
      this._beginWave(this.run.wave + 1);
      this._checkSynergies();
      this._renderActiveUpgrades();
      this._spawnCallout(this.player.x, this.player.y - 34, `${u.name.toUpperCase()}!`, this.palette.accent, 1.15);
      this._spawnShockwave(this.player.x, this.player.y, 170, this.palette.accent, 0.45);
      this.lastTime = performance.now();
    }

    _renderActiveUpgrades() {
      const container = this.el.activeUpgrades;
      container.innerHTML = '';
      this.activeSynergies.forEach((synId) => {
        const s = SYNERGIES.find((x) => x.id === synId);
        if (!s) return;
        const chip = document.createElement('span');
        chip.className = 'upg-chip syn-chip';
        chip.style.borderColor = s.color;
        chip.style.color = s.color;
        chip.textContent = `★ ${s.name}`;
        container.appendChild(chip);
      });
      Object.entries(this.upgradeStacks).forEach(([id, count]) => {
        const u = id === OVERCLOCK_CACHE.id ? OVERCLOCK_CACHE : UPGRADES.find((x) => x.id === id);
        if (!u) return;
        const chip = document.createElement('span');
        chip.className = 'upg-chip';
        chip.innerHTML = `${u.short} <b>×${count}</b>`;
        container.appendChild(chip);
      });
    }

    /* ---------------- DASH RAYCAST & COMBAT ---------------- */

    // Single source of truth for BOTH predicted aim laser AND executed dash path
    // Includes exact wall reflections AND Crystal Bumper circle reflections!
    _computeDashPath(sx, sy, dx, dy, maxDist, maxBounces) {
      const len = Math.hypot(dx, dy);
      let vx = len > 1e-4 ? dx / len : Math.cos(this.player.angle);
      let vy = len > 1e-4 ? dy / len : Math.sin(this.player.angle);

      let cx = clamp(sx, WALL_PAD, this.worldW - WALL_PAD);
      let cy = clamp(sy, WALL_PAD, this.worldH - WALL_PAD);
      let remaining = maxDist;
      const segments = [];

      const minX = WALL_PAD;
      const maxX = this.worldW - WALL_PAD;
      const minY = WALL_PAD;
      const maxY = this.worldH - WALL_PAD;

      for (let b = 0; b <= maxBounces && remaining > 4; b++) {
        let bestT = remaining;
        let hitWall = null;
        let hitBumper = null;
        let hitNx = 0;
        let hitNy = 0;

        // 1. Outer arena walls
        if (vx < -1e-5) {
          const t = (minX - cx) / vx;
          if (t >= 0 && t < bestT) { bestT = t; hitWall = 'left'; hitBumper = null; }
        } else if (vx > 1e-5) {
          const t = (maxX - cx) / vx;
          if (t >= 0 && t < bestT) { bestT = t; hitWall = 'right'; hitBumper = null; }
        }
        if (vy < -1e-5) {
          const t = (minY - cy) / vy;
          if (t >= 0 && t < bestT) { bestT = t; hitWall = 'top'; hitBumper = null; }
        } else if (vy > 1e-5) {
          const t = (maxY - cy) / vy;
          if (t >= 0 && t < bestT) { bestT = t; hitWall = 'bottom'; hitBumper = null; }
        }

        // 2. Interior Crystal Bumpers (ray-circle intersection)
        if (this.bumpers && this.bumpers.length) {
          for (const bmp of this.bumpers) {
            const hitR = bmp.r + PLAYER_RADIUS * 0.45;
            const ocx = bmp.x - cx;
            const ocy = bmp.y - cy;
            const proj = ocx * vx + ocy * vy;
            if (proj <= 0) continue;
            const perpSq = ocx * ocx + ocy * ocy - proj * proj;
            if (perpSq >= hitR * hitR) continue;
            const thc = Math.sqrt(hitR * hitR - perpSq);
            const tCircle = proj - thc;
            if (tCircle >= 1.0 && tCircle < bestT) {
              bestT = tCircle;
              hitWall = null;
              hitBumper = bmp;
              const ix = cx + vx * tCircle;
              const iy = cy + vy * tCircle;
              const nd = Math.hypot(ix - bmp.x, iy - bmp.y) || 1;
              hitNx = (ix - bmp.x) / nd;
              hitNy = (iy - bmp.y) / nd;
            }
          }
        }

        const nx = cx + vx * bestT;
        const ny = cy + vy * bestT;
        segments.push({
          x1: cx,
          y1: cy,
          x2: nx,
          y2: ny,
          dx: vx,
          dy: vy,
          len: Math.max(0.001, bestT),
          bounce: b,
          hitWall,
          hitBumper,
        });

        remaining -= bestT;
        if ((!hitWall && !hitBumper) || remaining <= 4) break;

        if (hitBumper) {
          const dot = vx * hitNx + vy * hitNy;
          vx = vx - 2 * dot * hitNx;
          vy = vy - 2 * dot * hitNy;
          const vLen = Math.hypot(vx, vy) || 1;
          vx /= vLen;
          vy /= vLen;
          const exitR = hitBumper.r + PLAYER_RADIUS * 0.45 + 1.5;
          cx = clamp(hitBumper.x + hitNx * exitR, minX + 0.5, maxX - 0.5);
          cy = clamp(hitBumper.y + hitNy * exitR, minY + 0.5, maxY - 0.5);
        } else if (hitWall === 'left' || hitWall === 'right') {
          vx = -vx;
          cx = hitWall === 'left' ? minX + 0.5 : maxX - 0.5;
          cy = clamp(ny, minY + 0.5, maxY - 0.5);
        } else {
          vy = -vy;
          cx = clamp(nx, minX + 0.5, maxX - 0.5);
          cy = hitWall === 'top' ? minY + 0.5 : maxY - 0.5;
        }
      }

      return segments;
    }

    _getAimDashParams(quickClick = false) {
      let dx = this.pointer.worldX - this.player.x;
      let dy = this.pointer.worldY - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) {
        dx = Math.cos(this.player.angle);
        dy = Math.sin(this.player.angle);
      }
      let len = this.mods.dashLength;
      if (quickClick && dist > 30) {
        len = clamp(dist + 95, 220, this.mods.dashLength);
      }
      return { dx, dy, len };
    }

    _attemptDash(quickClick = false) {
      if (this.player.dashing || this.player.dashCooldown > 0) return;

      const { dx, dy, len } = this._getAimDashParams(quickClick);
      const segs = this._computeDashPath(this.player.x, this.player.y, dx, dy, len, this.mods.bounces);
      if (segs.length === 0) return;

      this.run.hasDashedOnce = true;
      this.player.dashing = true;
      this.player.dashSegments = segs;
      this.player.dashSegIdx = 0;
      this.player.dashSegT = 0;
      this.player.dashTotalHits = 0;
      this.player.dashTotalBanks = 0;
      this.player.dashTotalParries = 0;
      this.player.dashHitIds.clear();
      this.player.dashBlockedIds.clear();
      this.player.angle = Math.atan2(segs[0].dy, segs[0].dx);

      // Schedule Twin Echo delayed ghost blade(s)
      for (let e = 0; e < this.mods.echoes; e++) {
        this.echoQueue.push({
          delay: 0.14 * (e + 1),
          segments: segs.map((s) => ({ ...s })),
          color: this.palette.secondary,
        });
      }

      this.sound.playDash(segs.length - 1);
      this._applyGridImpulse(this.player.x, this.player.y, 130, 120);
      this._spawnBurst(this.player.x, this.player.y, this.palette.accent, 9, 260, 0.32);
    }

    _finishDash() {
      const p = this.player;
      p.dashing = false;
      p.invuln = Math.max(p.invuln, 0.18);

      if (this.state !== 'playing') {
        p.dashCooldown = 0;
        return;
      }

      // Eject player cleanly outside boss body if dash ended overlapping it
      for (const e of this.enemies) {
        if (e.type === 'boss') {
          const dx = p.x - e.x;
          const dy = p.y - e.y;
          const d = Math.hypot(dx, dy);
          const minD = e.radius + PLAYER_RADIUS + 20;
          if (d < minD) {
            const ang = d > 0.1 ? Math.atan2(dy, dx) : p.angle;
            p.x = clamp(e.x + Math.cos(ang) * minD, WALL_PAD, this.worldW - WALL_PAD);
            p.y = clamp(e.y + Math.sin(ang) * minD, WALL_PAD, this.worldH - WALL_PAD);
          }
        }
      }

      // Refund cooldown & focus on ANY hit/parry — otherwise short vulnerability cooldown
      if (p.dashTotalHits > 0 || p.dashTotalParries > 0) {
        p.dashCooldown = 0;
        p.focus = clamp(p.focus + 0.68, 0, 1);
      } else {
        p.dashCooldown = DASH_COOLDOWN_BASE * this.mods.dashCooldownMul;
      }

      // Multikill celebration!
      if (p.dashTotalHits >= 2) {
        const labels = ['', '', 'DOUBLE!', 'TRIPLE!', 'QUAD!', 'OVERKILL!', 'GODLIKE!'];
        const label = p.dashTotalHits >= 6 ? `×${p.dashTotalHits} GODLIKE!` : `×${p.dashTotalHits} ${labels[p.dashTotalHits]}`;
        this._spawnCallout(p.x, p.y - 42, label, this.palette.secondary, p.dashTotalHits >= 4 ? 1.45 : 1.2);
        this.sound.playMultikillChord(p.dashTotalHits);
        this.hitstop = Math.max(this.hitstop, p.dashTotalHits >= 4 ? 0.052 : 0.036);
        this.zoomPunch = Math.max(this.zoomPunch, Math.min(0.055, 0.015 * p.dashTotalHits));
        this._addShake(8 + p.dashTotalHits * 2.4);
        this._spawnShockwave(p.x, p.y, 120 + p.dashTotalHits * 24, this.palette.secondary, 0.42);
        this._awardBonusScore(p.dashTotalHits * p.dashTotalHits * 80);

        if (this.mods.prismShards > 0 && p.dashTotalHits >= 3) {
          this._spawnSeekers(p.x, p.y, Math.min(6, this.mods.prismShards));
        }
        // Chain Reaper apex upgrade
        if (this.mods.reaper && p.dashTotalHits >= 3) {
          p.nova = Math.min(100, p.nova + 20 * this.mods.novaGainMul);
          this.run.comboTimer = this.mods.comboDuration;
          this._spawnCallout(p.x, p.y - 68, 'REAPER +20% NOVA', COLORS.emerald, 0.95);
        }
        // Phantom Reaper synergy: 3+ slice grants 1.6s invulnerability!
        if (this.activeSynergies.has('phantom_reaper') && p.dashTotalHits >= 3) {
          p.invuln = Math.max(p.invuln, 1.6);
          this._spawnCallout(p.x, p.y - 92, 'PHASE SHIELD!', COLORS.emerald, 1.15);
        }
      }

      if (p.dashTotalHits > this.run.bestSlice) {
        this.run.bestSlice = p.dashTotalHits;
      }

      // Singularity Land upgrade gravity pull
      if (this.mods.landPull > 0) {
        const pullR = 175 + this.mods.landPull * 55;
        this._spawnShockwave(p.x, p.y, pullR, '#a855f7', 0.38);
        this._applyGridImpulse(p.x, p.y, pullR, -180);
        for (const e of this.enemies) {
          if (e.type === 'boss') continue;
          const dx = p.x - e.x;
          const dy = p.y - e.y;
          const d = Math.hypot(dx, dy);
          if (d < pullR && d > 28) {
            const pull = (1 - d / pullR) * (110 + this.mods.landPull * 40);
            e.vx += (dx / d) * pull * 3;
            e.vy += (dy / d) * pull * 3;
          }
        }
        // Gravity Prism synergy: spawn 3 golden homing seekers on landing!
        if (this.activeSynergies.has('gravity_prism')) {
          this._spawnSeekers(p.x, p.y, 3);
        }
      }
    }

    _addShake(amount) {
      if (this.save.settings.reducedShake || this.prefersReducedMotion) {
        this.shakeMag = Math.max(this.shakeMag, amount * 0.25);
      } else {
        this.shakeMag = Math.max(this.shakeMag, amount);
      }
    }

    _addChromatic(amount) {
      if (this.save.settings.lowFlash || this.prefersReducedMotion) return;
      this.chromatic = Math.max(this.chromatic, amount);
    }

    triggerNova() {
      if (this.state !== 'playing' || this.player.nova < 100) return;
      this.player.nova = 0;
      this.player.invuln = Math.max(this.player.invuln, 0.55);
      this.player.dashCooldown = 0;
      this.player.focus = 1;

      const r = this.mods.novaRadius;
      this.sound.playNova();
      this.hitstop = Math.max(this.hitstop, 0.075);
      this._addShake(22);
      this.zoomPunch = Math.max(this.zoomPunch, 0.065);
      this._addChromatic(1.0);

      this._applyGridImpulse(this.player.x, this.player.y, r * 1.45, 520);
      this._spawnShockwave(this.player.x, this.player.y, r, COLORS.emerald, 0.55);
      this._spawnShockwave(this.player.x, this.player.y, r * 0.72, '#ffffff', 0.38);
      this._spawnBurst(this.player.x, this.player.y, COLORS.emerald, 38, 480, 0.65);
      this._spawnCallout(this.player.x, this.player.y - 46, 'SUPERNOVA!', COLORS.emerald, 1.4);

      // Vaporize all enemy orbs inside radius (turn them into score!)
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        if (distSq(o.x, o.y, this.player.x, this.player.y) <= r * r) {
          this._spawnBurst(o.x, o.y, COLORS.orb, 8, 220, 0.35);
          this.orbs.splice(i, 1);
          this._awardBonusScore(120);
        }
      }

      // Blast all enemies inside radius (unblockable!)
      const victims = this.enemies.filter(
        (e) => distSq(e.x, e.y, this.player.x, this.player.y) <= (r + e.radius) * (r + e.radius)
      );
      victims.forEach((e) => this._damageEnemy(e, 4, 1, false, 'nova'));

      if (this.activeSynergies.has('solar_overload')) {
        this._spawnShockwave(this.player.x, this.player.y, r * 1.25, COLORS.prism, 0.62);
        this._incrementCombo(10);
        this._spawnCallout(this.player.x, this.player.y - 76, 'SOLAR OVERLOAD! +10', COLORS.prism, 1.25);
      }
    }

    _processDashCollisions(seg, xA, yA, xB, yB, isEcho = false) {
      const bladeR = this.mods.bladeRadius + (isEcho ? 4 : 0);

      // 1. Check parryable orbs first!
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        const hit = distToSegment(o.x, o.y, xA, yA, xB, yB);
        if (hit.dist <= o.radius + bladeR) {
          this._parryOrb(i, isEcho);
        }
      }

      // 2. Check enemies
      const snapshot = [...this.enemies];
      for (const e of snapshot) {
        if (!this.enemies.includes(e)) continue;
        if (!isEcho && this.player.dashHitIds.has(e.id)) {
          continue;
        }
        if (!isEcho && seg.bounce === 0 && this.player.dashBlockedIds.has(e.id)) {
          continue;
        }
        const hit = distToSegment(e.x, e.y, xA, yA, xB, yB);
        if (hit.dist > e.radius + bladeR) continue;

        // Check Shielder front barrier (banks from behind or echo/nova bypass!)
        if (!isEcho && e.type === 'shielder') {
          const shieldDx = Math.cos(e.shieldAngle);
          const shieldDy = Math.sin(e.shieldAngle);
          const incomingDot = seg.dx * shieldDx + seg.dy * shieldDy;
          if (incomingDot < -0.25) {
            this.player.dashBlockedIds.add(e.id);
            this.sound.playShieldClank();
            this._spawnBurst(e.x + shieldDx * e.radius, e.y + shieldDy * e.radius, COLORS.shielder, 12, 260, 0.3);
            this._spawnCallout(e.x, e.y - 30, 'BLOCKED · FLANK!', COLORS.shielder, 0.9);
            e.vx += seg.dx * 210;
            e.vy += seg.dy * 210;
            this._addShake(6);
            continue;
          }
        }

        if (!isEcho) {
          this.player.dashHitIds.add(e.id);
        }

        const bounceCount = seg.bounce || 0;
        const isCounter = e.type === 'lancer' && (e.state === 'telegraph' || e.state === 'charge');
        const dmg = e.type === 'boss' ? (bounceCount > 0 ? 2 : 1) : 99;
        this._damageEnemy(e, dmg, bounceCount, isCounter, isEcho ? 'echo' : 'dash');
      }
    }

    _parryOrb(index, isEcho) {
      const o = this.orbs[index];
      this.orbs.splice(index, 1);
      this.sound.playParry();
      this.run.parries += 1;
      if (!isEcho) this.player.dashTotalParries += 1;
      this.hitstop = Math.max(this.hitstop, 0.048);
      this._addShake(9);
      this._incrementCombo(1);
      this._awardBonusScore(220);
      this.player.nova = Math.min(100, this.player.nova + 12 * this.mods.novaGainMul);
      this._spawnBurst(o.x, o.y, COLORS.orb, 16, 310, 0.4);
      this._spawnShockwave(o.x, o.y, 72, COLORS.orb, 0.3);
      this._spawnCallout(o.x, o.y - 24, 'PARRY!', COLORS.orb, 1.12);

      // Convert orb into homing golden seeker shard (+ extra shards if Prism Split!)
      const count = 1 + (this.mods.prismShards > 0 ? 2 : 0);
      this._spawnSeekers(o.x, o.y, count);
    }

    _spawnSeekers(x, y, count) {
      for (let i = 0; i < count; i++) {
        const ang = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
        this.seekers.push({
          x,
          y,
          vx: Math.cos(ang) * 320,
          vy: Math.sin(ang) * 320,
          life: 2.8,
          trail: [],
        });
      }
    }

    _detonateVolatile(cx, cy, radius, isMini = false) {
      const r = radius * this.mods.blastRadiusMul;
      this.sound.playVolatileBlast();
      this.hitstop = Math.max(this.hitstop, isMini ? 0.032 : 0.062);
      this._addShake(isMini ? 11 : 18);
      this._addChromatic(isMini ? 0.45 : 0.75);
      this._applyGridImpulse(cx, cy, r * 1.25, isMini ? 280 : 460);
      this._spawnShockwave(cx, cy, r, COLORS.volatile, isMini ? 0.34 : 0.48);
      this._spawnShockwave(cx, cy, r * 0.62, '#fff7ed', 0.26);
      this._spawnBurst(cx, cy, COLORS.volatile, isMini ? 16 : 28, isMini ? 320 : 440, 0.5);
      if (!isMini) {
        this._spawnCallout(cx, cy - 30, 'DETONATE!', COLORS.volatile, 1.28);
        this.run.blasts += 1;
      }

      // Vaporize enemy orbs caught in blast
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        if (distSq(o.x, o.y, cx, cy) <= r * r) {
          this._spawnBurst(o.x, o.y, COLORS.orb, 6, 180, 0.28);
          this.orbs.splice(i, 1);
          this._awardBonusScore(90);
        }
      }

      // Damage caught enemies (triggers chain reactions with other Volatile Cells!)
      const victims = this.enemies.filter(
        (en) => distSq(en.x, en.y, cx, cy) <= (r + en.radius) * (r + en.radius)
      );
      victims.forEach((en) => this._damageEnemy(en, en.type === 'boss' ? 2 : 99, 0, false, 'blast'));
    }

    _damageEnemy(e, dmg, bankBounces, isCounter, source = 'dash') {
      const idx = this.enemies.indexOf(e);
      if (idx === -1) return;

      const isBank = Boolean(bankBounces && bankBounces > 0);
      e.hp -= dmg;
      e.flash = 0.14;

      if (e.hp > 0) {
        // Boss hit feedback
        this.sound.playSlice(this.run.combo + 1, false);
        this.hitstop = Math.max(this.hitstop, 0.028);
        this._addShake(8);
        this._incrementCombo(1);
        this._awardBonusScore(isBank ? 280 * bankBounces : 160);
        this._spawnBurst(e.x, e.y, e.color, 16, 280, 0.36);
        this._applyGridImpulse(e.x, e.y, 180, 220);
        if (source === 'dash') this.player.dashTotalHits += 1;
        if (isBank) {
          this.run.banks += 1;
          this._spawnCallout(
            e.x,
            e.y - 36,
            bankBounces >= 2 ? `TRICKSHOT ×${bankBounces + 1}!` : 'BANK ×2!',
            this.palette.secondary,
            1.1
          );
        }
        return;
      }

      // Enemy shattered!
      this.enemies.splice(idx, 1);
      const inPlay = this.state === 'playing';
      const isBonusEntity = e.type === 'volatile' || e.type === 'prism';
      if (inPlay) {
        if (!isBonusEntity) {
          this.run.kills += 1;
          if (this.mode !== 'frenzy') this.run.waveKills += 1;
        }
      }

      if (e.type === 'boss') {
        this.run.bossActive = false;
        if (inPlay) {
          this.orbs = [];
          const escorts = [...this.enemies];
          this.enemies = [];
          escorts.forEach((es) => {
            this._spawnGlassShatter(es.x, es.y, es.color, 12, 260);
            this._awardBonusScore(es.score);
          });
          this.spawns = [];
          this._addChromatic(1.0);
          this._spawnCallout(e.x, e.y - 44, 'WARDEN SHATTERED!', COLORS.orb, 1.5);
          this.ads?.notifyHappyTime();
        }
      }

      if (source === 'dash') {
        this.player.dashTotalHits += 1;
      }
      if (inPlay && isBank) {
        this.run.banks += 1;
        this.player.dashTotalBanks += 1;
      }

      if (inPlay) {
        this._incrementCombo(1);

        let pts = e.score;
        if (isBank) {
          const bMult = bankBounces >= 2 ? 2.5 + this.mods.bankBonus * 0.6 : 1.8 + this.mods.bankBonus * 0.4;
          pts = Math.round(pts * bMult);
        }
        if (isCounter) pts = Math.round(pts * 2.0);
        this._awardBonusScore(pts);

        // Charge Nova & refill focus
        const novaBase = e.type === 'boss' ? 45 : e.type === 'prism' ? 18 : 7.5;
        this.player.nova = Math.min(100, this.player.nova + novaBase * this.mods.novaGainMul);
        this.player.focus = Math.min(1, this.player.focus + 0.18);

        // Vampiric Chain restore
        if (this.mods.vampiric && !isBonusEntity) {
          this.run.vampiricCounter += 1;
          if (this.run.vampiricCounter >= 20) {
            this.run.vampiricCounter = 0;
            if (this.player.hp < this.player.maxHp) {
              this.player.hp += 1;
              this._spawnCallout(this.player.x, this.player.y - 50, '+1 SHIELD', COLORS.emerald, 1.15);
            }
          }
        }

        // Audio & tactile juice
        if (e.type === 'prism') {
          this.run.prisms += 1;
          this.sound.playPrismShatter();
          this._addChromatic(0.5);
          if (this.mode === 'frenzy') {
            this.run.frenzyTime += 3.0;
            this._spawnCallout(e.x, e.y - 30, 'PRISM! +3.0s', COLORS.prism, 1.3);
          } else {
            this._spawnCallout(e.x, e.y - 30, 'GOLDEN PRISM!', COLORS.prism, 1.3);
          }
        } else if (e.type !== 'volatile') {
          this.sound.playSlice(this.run.combo, e.type === 'boss');
        }
        this.hitstop = Math.max(this.hitstop, e.type === 'boss' ? 0.1 : 0.022);
        this._addShake(e.type === 'boss' ? 24 : 5.5);
      }

      // Glass shatter burst + fading scar + grid ripple
      const shardCount = e.type === 'boss' ? 42 : e.type === 'prism' ? 26 : e.type === 'shard' ? 10 : 16;
      this._spawnGlassShatter(e.x, e.y, e.color, shardCount, e.type === 'boss' ? 460 : 280);
      this._spawnShockwave(e.x, e.y, e.type === 'boss' ? 260 : e.type === 'prism' ? 110 : 64, e.color, e.type === 'boss' ? 0.6 : 0.28);
      this._applyGridImpulse(e.x, e.y, e.type === 'boss' ? 320 : 145, e.type === 'boss' ? 500 : 185);
      if (this.scars.length >= MAX_SCARS) this.scars.shift();
      this.scars.push({ x: e.x, y: e.y, angle: this.player.angle, len: e.radius * 3.1, color: e.color, life: 1.0 });

      // Score/Tag callouts
      if (inPlay && e.type !== 'prism' && e.type !== 'volatile') {
        if (isCounter) {
          this._spawnCallout(e.x, e.y - 26, 'COUNTER ×2', COLORS.lancer, 1.1);
        } else if (bankBounces >= 2) {
          this._spawnCallout(e.x, e.y - 26, `TRICKSHOT ×${bankBounces + 1}!`, this.palette.secondary, 1.18);
        } else if (isBank) {
          this._spawnCallout(e.x, e.y - 24, 'BANK!', this.palette.secondary, 1.05);
        }
      }

      // Drop fever combo shard pickup
      if (inPlay) {
        const drops = e.type === 'boss' ? 7 : e.type === 'prism' ? 4 : 1;
        for (let d = 0; d < drops; d++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = rand(40, 150);
          this.pickups.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 6.5,
            value: e.type === 'boss' ? 140 : e.type === 'prism' ? 95 : 45,
            gold: Math.random() < 0.22 || e.type === 'boss' || e.type === 'prism',
          });
        }
      }

      // Volatile Cell detonation!
      if (inPlay && e.type === 'volatile') {
        this._detonateVolatile(e.x, e.y, 185, false);
      }

      // Blast Resonance upgrade: bank kills have chance to emit a mini-blast!
      if (inPlay && isBank && this.mods.bankBlastChance > 0 && source !== 'blast' && e.type !== 'volatile') {
        if (Math.random() < this.mods.bankBlastChance) {
          this._detonateVolatile(e.x, e.y, 110, true);
        }
      }

      // Echo Nova synergy: ghost echo kills detonate into mini-blasts!
      if (inPlay && source === 'echo' && this.activeSynergies.has('echo_nova') && e.type !== 'volatile') {
        this._detonateVolatile(e.x, e.y, 95, true);
      }

      // Splitter bursts into 2 fast small Shards (pure multikill bait!)
      if (e.type === 'splitter' && source !== 'nova') {
        for (let s = 0; s < 2; s++) {
          const ang = this.player.angle + (s === 0 ? Math.PI * 0.5 : -Math.PI * 0.5) + rand(-0.3, 0.3);
          const sh = this._makeEnemy('shard', e.x + Math.cos(ang) * 14, e.y + Math.sin(ang) * 14);
          sh.vx = Math.cos(ang) * 260;
          sh.vy = Math.sin(ang) * 260;
          this.enemies.push(sh);
          if (inPlay && this.mode !== 'frenzy') this.run.waveQuota += 1;
        }
      }

      // Arc Lightning chain upgrade
      if (inPlay && this.mods.arcChains > 0 && source !== 'arc' && this.enemies.length > 0) {
        this._triggerArcLightning(e.x, e.y, this.mods.arcChains, this.mods.arcRange);
      }
    }

    _triggerArcLightning(ox, oy, maxTargets, range) {
      const sorted = this.enemies
        .map((en) => ({ en, d: Math.hypot(en.x - ox, en.y - oy) }))
        .filter((o) => o.d <= range)
        .sort((a, b) => a.d - b.d)
        .slice(0, maxTargets);

      sorted.forEach(({ en }) => {
        if (this.lightnings.length >= MAX_LIGHTNINGS) this.lightnings.shift();
        this.lightnings.push({ x1: ox, y1: oy, x2: en.x, y2: en.y, life: 0.22, color: '#67e8f9' });
        this._damageEnemy(en, 1, 0, false, 'arc');
      });
    }

    _incrementCombo(n = 1) {
      const prevTier = this.run.comboTier;
      this.run.combo += n;
      this.run.comboTimer = this.mods.comboDuration;
      if (this.run.combo > this.run.maxCombo) this.run.maxCombo = this.run.combo;

      const tier = getComboTier(this.run.combo);
      this.run.comboTier = tier.name;
      if (tier.name !== prevTier && this.run.combo >= FEVER_COMBO) {
        const col = tier.color || this.palette.secondary;
        this._spawnCallout(this.player.x, this.player.y - 62, `${tier.name}! ×${tier.scoreMult}`, col, 1.38);
        this.sound.playMultikillChord(tier.name === 'GODSLAYER' ? 6 : tier.name === 'OVERDRIVE' ? 5 : 3);
      }

      // Trigger CSS pop bounce on combo pill
      this.el.hudComboWrap.classList.remove('pop');
      void this.el.hudComboWrap.offsetWidth;
      this.el.hudComboWrap.classList.add('pop');
    }

    _awardBonusScore(basePts) {
      const mult = Math.max(1, this.run.combo) * this.mods.scoreMul;
      const tier = getComboTier(this.run.combo);
      const gained = Math.round(basePts * (1 + (mult - 1) * 0.25) * tier.scoreMult);
      this.run.score += gained;

      if (!this.run.passedBest && this.run.bestAtStart > 0 && this.run.score > this.run.bestAtStart) {
        this.run.passedBest = true;
        this.sound.playNewBest();
        this._spawnCallout(this.player.x, this.player.y - 54, 'NEW BEST!', COLORS.orb, 1.35);
      }
    }

    _hurtPlayer(srcX, srcY) {
      if (this.state !== 'playing' || this.player.invuln > 0 || this.player.dashing) return;

      this.sound.playDamage();
      this.hitstop = Math.max(this.hitstop, 0.09);
      this._addShake(20);
      this._addChromatic(1.0);

      // Red vignette flash (dampened when lowFlash is enabled)
      if (!this.save.settings.lowFlash && !this.prefersReducedMotion) {
        this.el.damageFlash.classList.add('show');
        setTimeout(() => this.el.damageFlash.classList.remove('show'), 90);
      }

      // Push enemies & orbs safely back
      this._spawnShockwave(this.player.x, this.player.y, 210, COLORS.drifter, 0.42);
      this._applyGridImpulse(this.player.x, this.player.y, 240, 380);
      this.orbs = this.orbs.filter((o) => distSq(o.x, o.y, this.player.x, this.player.y) > 155 * 155);

      const dx = this.player.x - srcX;
      const dy = this.player.y - srcY;
      const d = Math.hypot(dx, dy) || 1;
      this.player.vx = (dx / d) * 320;
      this.player.vy = (dy / d) * 320;

      if (this.mode === 'frenzy') {
        this.player.invuln = 1.25;
        this.run.combo = Math.floor(this.run.combo * 0.5);
        this.run.comboTier = getComboTier(this.run.combo).name;
        this.run.frenzyTime = Math.max(0, this.run.frenzyTime - 3.0);
        this._spawnCallout(this.player.x, this.player.y - 36, '-3.0s', COLORS.drifter, 1.25);
        return;
      }

      this.player.hp -= 1;
      this.player.invuln = 1.45;
      this.run.combo = 0;
      this.run.comboTier = 'CHAIN';
      this.run.comboTimer = 0;
      this._spawnCallout(this.player.x, this.player.y - 36, 'SHIELD CRACKED', COLORS.drifter, 1.15);

      if (this.player.hp <= 0) {
        this._spawnGlassShatter(this.player.x, this.player.y, this.palette.accent, 36, 420);
        this._endGame();
      }
    }

    /* ---------------- FX HELPERS ---------------- */

    _spawnBurst(x, y, color, count, speed, life) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
        const ang = Math.random() * Math.PI * 2;
        const spd = rand(speed * 0.35, speed);
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: rand(2.2, 5.2),
          color,
          life: rand(life * 0.6, life),
          maxLife: life,
          rot: Math.random() * Math.PI * 2,
          vrot: rand(-10, 10),
          shape: 'spark',
        });
      }
    }

    _spawnGlassShatter(x, y, color, count, speed) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
        const ang = Math.random() * Math.PI * 2;
        const spd = rand(speed * 0.25, speed);
        const life = rand(0.32, 0.72);
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: rand(4, 11),
          color: i % 4 === 0 ? '#ffffff' : color,
          life,
          maxLife: life,
          rot: Math.random() * Math.PI * 2,
          vrot: rand(-14, 14),
          shape: 'shard',
        });
      }
    }

    _spawnShockwave(x, y, maxR, color, duration) {
      this.shockwaves.push({ x, y, r: 8, maxR, color, life: duration, maxLife: duration });
    }

    _spawnCallout(x, y, text, color, scale = 1) {
      if (this.state === 'title') return;
      this.callouts.push({
        x: clamp(x, 60, this.worldW - 60),
        y: clamp(y, 40, this.worldH - 40),
        text,
        color,
        scale,
        life: 0.78,
        maxLife: 0.78,
      });
    }

    _pushRibbon(x1, y1, x2, y2, width, color, life = 0.34) {
      if (this.ribbons.length >= MAX_RIBBONS) this.ribbons.shift();
      this.ribbons.push({ x1, y1, x2, y2, width, color, life, maxLife: life });

      // Trail cosmetics
      if (this.trail?.id === 'voltage') {
        if (this.lightnings.length >= MAX_LIGHTNINGS) this.lightnings.shift();
        this.lightnings.push({ x1, y1, x2, y2, life: 0.2, color: '#fde047' });
      } else if (this.trail?.id === 'starlight') {
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        this._spawnBurst(mx, my, Math.random() < 0.5 ? '#ffd166' : '#fda4af', 2, 160, 0.36);
      } else if (this.trail?.id === 'afterimage') {
        this.afterimages.push({
          x: (x1 + x2) * 0.5,
          y: (y1 + y2) * 0.5,
          angle: Math.atan2(y2 - y1, x2 - x1),
          life: 0.28,
          maxLife: 0.28,
        });
      }
    }

    _triggerGraze(x, y) {
      this.run.grazes += 1;
      const bonus = Math.round(80 * this.mods.grazeBonusMul);
      const novaGain = 6 * this.mods.grazeBonusMul * this.mods.novaGainMul;
      this.player.nova = Math.min(100, this.player.nova + novaGain);
      this.run.comboTimer = Math.min(this.mods.comboDuration, this.run.comboTimer + 0.8);
      this._awardBonusScore(bonus);
      this.sound.playGraze();
      this._spawnBurst(x, y, '#e0f2fe', 5, 190, 0.22);
      this._spawnCallout(x, y - 22, `GRAZE +${bonus}`, '#e0f2fe', 0.88);
    }

    /* ---------------- MAIN LOOP ---------------- */

    _loop(now) {
      if (document.hidden || this._pausedByAd) {
        this.lastTime = now;
        this._rafId = requestAnimationFrame((t) => this._loop(t));
        return;
      }
      const realDt = clamp((now - this.lastTime) / 1000, 0.001, 0.05);
      this.lastTime = now;
      this.elapsed += realDt;

      if (this.state === 'playing' || this.state === 'title') {
        this._update(realDt);
      } else {
        // Gentle idle FX decay when paused/upgrade/gameover
        this._updateGrid(realDt);
        this.shakeMag *= Math.pow(0.01, realDt);
        this.zoomPunch *= Math.pow(0.01, realDt);
        this.chromatic *= Math.pow(0.02, realDt);
      }

      this._render();
      this._rafId = requestAnimationFrame((t) => this._loop(t));
    }

    _update(realDt) {
      const isPlaying = this.state === 'playing';
      const aiming =
        isPlaying &&
        this.pointer.down &&
        !this.player.dashing &&
        this.player.dashCooldown <= 0 &&
        this.player.focus > 0.02;

      // Focus & Chrono-Aim time dilation
      if (aiming) {
        this.player.focus = Math.max(0, this.player.focus - realDt * 0.36 * this.mods.focusDrainMul);
        if (this.player.focus <= 0.01) {
          this.pointer.down = false;
          this.pointer.id = null;
          this.pointer.ignoreRelease = true;
          this._attemptDash(false);
        }
      } else if (!this.player.dashing) {
        this.player.focus = Math.min(1, this.player.focus + realDt * FOCUS_REGEN_RATE * this.mods.focusRegenMul);
      }

      const targetScale = aiming ? 0.18 : 1.0;
      this.timeScale = lerp(this.timeScale, targetScale, 1 - Math.exp(-realDt * 18));
      if (isPlaying) {
        this.sound.setSlowMo(clamp((1 - this.timeScale) / 0.82, 0, 1));
        this.sound.tickPulse(realDt, this.run.combo, true);
      }

      // Hitstop freezes simulation briefly for crunchy impact
      if (this.hitstop > 0) {
        this.hitstop = Math.max(0, this.hitstop - realDt);
        this.shakeMag *= Math.pow(0.02, realDt * 0.35);
        this._updateGrid(realDt);
        this._syncHUD(false);
        return;
      }

      const dt = realDt * this.timeScale;

      // Screen juice decay
      this.shakeMag *= Math.pow(0.002, realDt);
      if (this.shakeMag > 0.25) {
        this.shakeX = (Math.random() * 2 - 1) * this.shakeMag;
        this.shakeY = (Math.random() * 2 - 1) * this.shakeMag;
      } else {
        this.shakeX = 0;
        this.shakeY = 0;
      }
      this.zoomPunch *= Math.pow(0.005, realDt);
      this.chromatic *= Math.pow(0.004, realDt);

      // Wall glow decay
      this.wallGlow.top = Math.max(0, this.wallGlow.top - realDt * 2.8);
      this.wallGlow.bottom = Math.max(0, this.wallGlow.bottom - realDt * 2.8);
      this.wallGlow.left = Math.max(0, this.wallGlow.left - realDt * 2.8);
      this.wallGlow.right = Math.max(0, this.wallGlow.right - realDt * 2.8);

      // Combo decay (paused during wave-clear & wave-start grace windows!)
      if (isPlaying && this.run.waveGraceTimer > 0) {
        this.run.waveGraceTimer = Math.max(0, this.run.waveGraceTimer - dt);
      }
      if (isPlaying && this.run.combo > 0 && this.run.waveClearDelay <= 0 && this.run.waveGraceTimer <= 0) {
        this.run.comboTimer -= dt;
        if (this.run.comboTimer <= 0) {
          this.run.combo = 0;
          this.run.comboTier = 'CHAIN';
          this.run.comboTimer = 0;
        }
      }

      // Attract Mode AI demo behind title screen
      if (this.state === 'title') {
        this._updateAttractAI(dt);
      }

      // Wave / Frenzy spawner
      if (isPlaying) {
        this._updateSpawner(dt);
      }

      // Player motion
      this._updatePlayer(dt, realDt, aiming);

      // Ghost Echo delayed slices
      this._updateEchoes(dt);

      // Spawn telegraphs -> materialize enemies
      this._updateSpawns(dt);

      // Enemies AI & collision
      this._updateEnemies(dt);

      // Orbs, Seekers, Pickups
      this._updateOrbs(dt);
      this._updateSeekers(dt);
      this._updatePickups(dt);

      // Particles, shockwaves, ribbons, grid, callouts
      this._updateFX(realDt, dt);
      this._updateGrid(realDt);

      // Smooth score roll-up
      this.run.displayScore = lerp(this.run.displayScore, this.run.score, 1 - Math.exp(-realDt * 16));

      if (isPlaying) {
        this.hudDirtyTimer += realDt;
        if (this.hudDirtyTimer >= 0.04) {
          this.hudDirtyTimer = 0;
          this._syncHUD(false);
        }
      }
    }

    _updateAttractAI(dt) {
      this.run.attractSpawnTimer -= dt;
      if (this.run.attractSpawnTimer <= 0 && this.enemies.length < 7) {
        this.run.attractSpawnTimer = 0.7;
        this._spawnAttractEnemy();
      }
      this.run.attractTimer -= dt;
      if (this.run.attractTimer <= 0 && !this.player.dashing && this.enemies.length > 0) {
        this.run.attractTimer = rand(0.95, 1.55);
        const target = this.enemies[Math.floor(Math.random() * this.enemies.length)];
        const dx = target.x - this.player.x;
        const dy = target.y - this.player.y;
        const segs = this._computeDashPath(this.player.x, this.player.y, dx, dy, 420, 1);
        this.player.dashing = true;
        this.player.dashSegments = segs;
        this.player.dashSegIdx = 0;
        this.player.dashSegT = 0;
        this.player.dashTotalHits = 0;
        this.player.dashHitIds.clear();
        this.player.dashBlockedIds.clear();
        this.player.angle = Math.atan2(segs[0].dy, segs[0].dx);
      }
    }

    _updateSpawner(dt) {
      // Periodic Golden Prism & Volatile Cell bonus events
      this.run.prismTimer -= dt;
      if (this.run.prismTimer <= 0) {
        const hasPrism = this.enemies.some((e) => e.type === 'prism');
        if (!hasPrism && !this.run.bossActive) {
          this._queueRandomEnemy('prism');
        }
        this.run.prismTimer = this.mode === 'frenzy' ? 14 : 18;
      }

      this.run.volatileTimer -= dt;
      if (this.run.volatileTimer <= 0) {
        const volCount = this.enemies.filter((e) => e.type === 'volatile').length;
        if (volCount < 2 && (this.mode === 'frenzy' || this.run.wave >= 2) && !this.run.bossActive) {
          this._queueRandomEnemy('volatile');
        }
        this.run.volatileTimer = this.mods.blastRadiusMul > 1.0 ? 7.5 : 10.5;
      }

      if (this.mode === 'frenzy') {
        this.run.frenzyTime -= dt;
        const ceilSec = Math.ceil(this.run.frenzyTime);
        if (ceilSec <= 10 && ceilSec > 0 && ceilSec < this.run.frenzyLastTickSec) {
          this.run.frenzyLastTickSec = ceilSec;
          this.sound.playCountdownTick(ceilSec <= 3);
        }
        if (this.run.frenzyTime <= 0) {
          this.run.frenzyTime = 0;
          this._endGame();
          return;
        }
        const elapsedFrenzy = 60 - this.run.frenzyTime;
        this._setSector(getSectorForFrenzy(elapsedFrenzy), true);
        const targetCap = Math.min(20, 7 + Math.floor(elapsedFrenzy / 6));
        this.run.frenzySpawnTimer -= dt;
        if (this.run.frenzySpawnTimer <= 0 && this.enemies.length + this.spawns.length < targetCap) {
          this.run.frenzySpawnTimer = Math.max(0.32, 0.92 - elapsedFrenzy * 0.01);
          const pool = ['drifter', 'drifter', 'splitter', 'lancer'];
          if (elapsedFrenzy > 15) pool.push('sentinel');
          if (elapsedFrenzy > 30) pool.push('shielder');
          this._queueRandomEnemy(pool[Math.floor(this._rng() * pool.length)]);
        }
        return;
      }

      // Arcade / Daily wave mode (exclude bonus volatile & prism entities from blocking wave clear!)
      const activeHostiles =
        this.enemies.filter((e) => e.type !== 'volatile' && e.type !== 'prism').length +
        this.spawns.filter((s) => s.type !== 'volatile' && s.type !== 'prism').length;

      if (this.run.waveSpawned < this.run.waveQuota) {
        this.run.waveSpawnTimer -= dt;
        const maxAlive = Math.min(18, 5 + Math.floor(this.run.wave * 1.4));
        if (this.run.waveSpawnTimer <= 0 && activeHostiles < maxAlive) {
          this._spawnForWave();
          this.run.waveSpawnTimer = Math.max(0.35, 1.15 - this.run.wave * 0.055);
        }
      } else if (activeHostiles === 0) {
        this.run.waveClearDelay += dt;
        if (this.run.waveClearDelay >= 0.65) {
          this._openUpgradeDraft();
        }
      }
    }

    _updatePlayer(dt, realDt, aiming) {
      const p = this.player;
      p.invuln = Math.max(0, p.invuln - realDt);
      p.dashCooldown = Math.max(0, p.dashCooldown - realDt);

      if (p.dashing) {
        // Blistering dash speed stays crisp even coming out of slow-mo!
        const dashSpeed = BASE_DASH_SPEED * this.mods.dashSpeedMul;
        let moveLeft = dashSpeed * realDt;

        while (moveLeft > 0 && p.dashing) {
          const seg = p.dashSegments[p.dashSegIdx];
          if (!seg) {
            this._finishDash();
            break;
          }
          const segRemaining = (1 - p.dashSegT) * seg.len;
          const prevX = p.x;
          const prevY = p.y;

          if (moveLeft >= segRemaining) {
            p.x = seg.x2;
            p.y = seg.y2;
            moveLeft -= segRemaining;
            this._processDashCollisions(seg, prevX, prevY, p.x, p.y, false);
            this._pushRibbon(
              prevX,
              prevY,
              p.x,
              p.y,
              15,
              seg.bounce > 0 ? this.palette.secondary : this.palette.trail,
              0.34
            );
            this._applyGridImpulse((prevX + p.x) * 0.5, (prevY + p.y) * 0.5, 95, 75);

            // Crystal Bumper or Wall bounce effect!
            if (seg.hitBumper && p.dashSegIdx < p.dashSegments.length - 1) {
              const bmp = seg.hitBumper;
              bmp.glow = 1.0;
              bmp.pulse = 0.28;
              if (this.state === 'playing') {
                this.sound.playBumper(seg.bounce + 1);
                p.nova = Math.min(100, p.nova + 6 * this.mods.novaGainMul);
                p.focus = Math.min(1, p.focus + 0.18);
                this._awardBonusScore(75);
                this.run.banks += 1;
                if (this.activeSynergies.has('thunder_bank')) {
                  this._triggerArcLightning(p.x, p.y, 2, 230);
                }
              }
              this._spawnBurst(p.x, p.y, COLORS.bumper, 14, 260, 0.34);
              this._spawnShockwave(p.x, p.y, 68, COLORS.bumper, 0.3);
              this._applyGridImpulse(bmp.x, bmp.y, 175, 290);
            } else if (seg.hitWall && p.dashSegIdx < p.dashSegments.length - 1) {
              this.wallGlow[seg.hitWall] = 1.0;
              if (this.state === 'playing') {
                this.sound.playBank(seg.bounce + 1);
                if (this.activeSynergies.has('thunder_bank')) {
                  this._triggerArcLightning(p.x, p.y, 2, 230);
                }
              }
              this._spawnBurst(p.x, p.y, this.palette.secondary, 10, 220, 0.28);
              this._spawnShockwave(p.x, p.y, 44, this.palette.secondary, 0.24);
            }

            p.dashSegIdx += 1;
            p.dashSegT = 0;
            if (p.dashSegIdx >= p.dashSegments.length) {
              this._finishDash();
            } else {
              const nextSeg = p.dashSegments[p.dashSegIdx];
              p.angle = Math.atan2(nextSeg.dy, nextSeg.dx);
            }
          } else {
            p.dashSegT += moveLeft / seg.len;
            p.x = lerp(seg.x1, seg.x2, p.dashSegT);
            p.y = lerp(seg.y1, seg.y2, p.dashSegT);
            moveLeft = 0;
            this._processDashCollisions(seg, prevX, prevY, p.x, p.y, false);
            this._pushRibbon(
              prevX,
              prevY,
              p.x,
              p.y,
              15,
              seg.bounce > 0 ? this.palette.secondary : this.palette.trail,
              0.34
            );
            this._applyGridImpulse((prevX + p.x) * 0.5, (prevY + p.y) * 0.5, 90, 65);
          }
        }
      } else {
        // Gentle responsive WASD/Arrow strafing + inertia drift
        let ix = 0;
        let iy = 0;
        if (this.state === 'playing') {
          if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
          if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
          if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
          if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
        }
        if (ix !== 0 || iy !== 0) {
          const l = Math.hypot(ix, iy);
          const strafeSpeed = 240;
          p.vx = lerp(p.vx, (ix / l) * strafeSpeed, 1 - Math.exp(-realDt * 12));
          p.vy = lerp(p.vy, (iy / l) * strafeSpeed, 1 - Math.exp(-realDt * 12));
        } else {
          p.vx *= Math.pow(0.004, dt);
          p.vy *= Math.pow(0.004, dt);
        }

        const moveDt = aiming ? realDt * 0.45 : dt;
        p.x = clamp(p.x + p.vx * moveDt, WALL_PAD, this.worldW - WALL_PAD);
        p.y = clamp(p.y + p.vy * moveDt, WALL_PAD, this.worldH - WALL_PAD);
        this._resolveBumperPush(p, PLAYER_RADIUS + 2);

        if (this.state === 'playing' && this.pointer.active) {
          const dx = this.pointer.worldX - p.x;
          const dy = this.pointer.worldY - p.y;
          if (dx * dx + dy * dy > 16) {
            p.angle = Math.atan2(dy, dx);
          }
        }
      }

      // Soft visual trail behind core
      p.trail.unshift({ x: p.x, y: p.y });
      if (p.trail.length > 10) p.trail.pop();
    }

    _updateEchoes(dt) {
      for (let i = this.echoQueue.length - 1; i >= 0; i--) {
        const echo = this.echoQueue[i];
        echo.delay -= dt;
        if (echo.delay <= 0) {
          this.echoQueue.splice(i, 1);
          echo.segments.forEach((seg) => {
            this._processDashCollisions(seg, seg.x1, seg.y1, seg.x2, seg.y2, true);
            this._pushRibbon(seg.x1, seg.y1, seg.x2, seg.y2, 10, echo.color, 0.38);
          });
          this.sound.playBank(1);
        }
      }
    }

    _updateSpawns(dt) {
      for (let i = this.spawns.length - 1; i >= 0; i--) {
        const sp = this.spawns[i];
        sp.timer -= dt;
        if (sp.timer <= 0) {
          this.spawns.splice(i, 1);
          this.enemies.push(this._makeEnemy(sp.type, sp.x, sp.y));
          this._spawnShockwave(sp.x, sp.y, sp.type === 'boss' ? 120 : 42, sp.color, 0.25);
        }
      }
    }

    _updateEnemies(dt) {
      const p = this.player;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        e.age += dt;
        e.flash = Math.max(0, e.flash - dt);
        e.angle += e.rotSpeed * dt;

        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = dx / dist;
        const ny = dy / dist;

        if (e.type === 'drifter' || e.type === 'splitter' || e.type === 'shard') {
          e.vx = lerp(e.vx, nx * e.speed, 1 - Math.exp(-dt * 3.8));
          e.vy = lerp(e.vy, ny * e.speed, 1 - Math.exp(-dt * 3.8));
        } else if (e.type === 'volatile') {
          e.timer -= dt;
          e.vx *= Math.pow(0.25, dt);
          e.vy *= Math.pow(0.25, dt);
          if (e.timer <= 0) {
            this.enemies.splice(i, 1);
            continue;
          }
        } else if (e.type === 'prism') {
          e.timer -= dt;
          if (e.timer <= 0) {
            this._spawnBurst(e.x, e.y, COLORS.prism, 10, 180, 0.3);
            this.enemies.splice(i, 1);
            continue;
          }
          // Ricochet gracefully off arena walls
          if (e.x < WALL_PAD + e.radius + 4 && e.vx < 0) e.vx = -e.vx;
          if (e.x > this.worldW - WALL_PAD - e.radius - 4 && e.vx > 0) e.vx = -e.vx;
          if (e.y < WALL_PAD + e.radius + 4 && e.vy < 0) e.vy = -e.vy;
          if (e.y > this.worldH - WALL_PAD - e.radius - 4 && e.vy > 0) e.vy = -e.vy;
        } else if (e.type === 'lancer') {
          e.timer -= dt;
          if (e.state === 'idle') {
            e.vx = lerp(e.vx, nx * e.speed, 1 - Math.exp(-dt * 3));
            e.vy = lerp(e.vy, ny * e.speed, 1 - Math.exp(-dt * 3));
            e.aimAngle = Math.atan2(dy, dx);
            if (e.timer <= 0 && this.state === 'playing') {
              e.state = 'telegraph';
              e.timer = 0.78;
              e.grazedCharge = false;
              this.sound.playTelegraph();
            }
          } else if (e.state === 'telegraph') {
            e.vx *= Math.pow(0.02, dt);
            e.vy *= Math.pow(0.02, dt);
            if (e.timer > 0.28) {
              e.aimAngle += normalizeAngleDiff(Math.atan2(dy, dx), e.aimAngle) * Math.min(1, dt * 6);
            }
            if (e.timer <= 0) {
              e.state = 'charge';
              e.timer = 0.45;
              e.vx = Math.cos(e.aimAngle) * 560;
              e.vy = Math.sin(e.aimAngle) * 560;
            }
          } else if (e.state === 'charge') {
            e.vx *= Math.pow(0.65, dt);
            e.vy *= Math.pow(0.65, dt);
            // Reward close-call dodge near charging Lancer!
            if (this.state === 'playing' && !p.dashing && !e.grazedCharge) {
              const hitR = e.radius + PLAYER_RADIUS - 4;
              const grR = e.radius + this.mods.grazeRadius;
              const dSq = distSq(p.x, p.y, e.x, e.y);
              if (dSq > hitR * hitR && dSq <= grR * grR) {
                e.grazedCharge = true;
                this._triggerGraze(p.x, p.y);
              }
            }
            if (e.timer <= 0) {
              e.state = 'idle';
              e.timer = this._rand(1.4, 2.2);
            }
          }
        } else if (e.type === 'sentinel') {
          const keepDist = dist < 190 ? -1 : dist > 320 ? 1 : 0;
          e.vx = lerp(e.vx, nx * e.speed * keepDist - ny * 26, 1 - Math.exp(-dt * 3));
          e.vy = lerp(e.vy, ny * e.speed * keepDist + nx * 26, 1 - Math.exp(-dt * 3));
          e.timer -= dt;
          if (e.timer <= 0 && this.state === 'playing') {
            e.timer = this._rand(2.3, 3.1);
            const aim = Math.atan2(dy, dx);
            const count = this.run.wave >= 6 ? 3 : 2;
            const spread = 0.28;
            for (let b = 0; b < count; b++) {
              const a = aim + (b - (count - 1) / 2) * spread;
              this.orbs.push({
                x: e.x + Math.cos(a) * (e.radius + 6),
                y: e.y + Math.sin(a) * (e.radius + 6),
                vx: Math.cos(a) * 185,
                vy: Math.sin(a) * 185,
                radius: 8.5,
                life: 6.5,
                grazed: false,
              });
            }
          }
        } else if (e.type === 'shielder') {
          e.vx = lerp(e.vx, nx * e.speed, 1 - Math.exp(-dt * 3.5));
          e.vy = lerp(e.vy, ny * e.speed, 1 - Math.exp(-dt * 3.5));
          const targetAng = Math.atan2(dy, dx);
          e.shieldAngle += normalizeAngleDiff(targetAng, e.shieldAngle) * Math.min(1, dt * 2.4);
        } else if (e.type === 'boss') {
          e.vx = lerp(e.vx, nx * e.speed * (dist > 200 ? 1 : -0.35), 1 - Math.exp(-dt * 2));
          e.vy = lerp(e.vy, ny * e.speed * (dist > 200 ? 1 : -0.35), 1 - Math.exp(-dt * 2));
          e.timer -= dt;
          if (e.timer <= 0 && this.state === 'playing') {
            e.phase = (e.phase + 1) % 3;
            if (e.phase === 0) {
              const shots = 10;
              const baseAng = e.angle;
              for (let s = 0; s < shots; s++) {
                const a = baseAng + (s / shots) * Math.PI * 2;
                this.orbs.push({
                  x: e.x + Math.cos(a) * (e.radius + 8),
                  y: e.y + Math.sin(a) * (e.radius + 8),
                  vx: Math.cos(a) * 165,
                  vy: Math.sin(a) * 165,
                  radius: 9,
                  life: 6.5,
                  grazed: false,
                });
              }
              e.timer = 2.0;
            } else if (e.phase === 1) {
              const aim = Math.atan2(dy, dx);
              for (let s = -2; s <= 2; s++) {
                const a = aim + s * 0.22;
                this.orbs.push({
                  x: e.x + Math.cos(a) * (e.radius + 8),
                  y: e.y + Math.sin(a) * (e.radius + 8),
                  vx: Math.cos(a) * 230,
                  vy: Math.sin(a) * 230,
                  radius: 9,
                  life: 6.0,
                  grazed: false,
                });
              }
              e.timer = 1.65;
            } else {
              if (this.enemies.length < 7) {
                for (let k = 0; k < 2; k++) {
                  const a = this._rand(0, Math.PI * 2);
                  this._queueSpawn(
                    k === 0 ? 'drifter' : 'lancer',
                    clamp(e.x + Math.cos(a) * 120, WALL_PAD + 36, this.worldW - WALL_PAD - 36),
                    clamp(e.y + Math.sin(a) * 120, WALL_PAD + 36, this.worldH - WALL_PAD - 36),
                    0.8
                  );
                }
              }
              e.timer = 1.9;
            }
          }
        }

        // Gentle enemy separation so silhouettes stay crisp & readable
        for (let j = i - 1; j >= 0; j--) {
          const o = this.enemies[j];
          const sdx = e.x - o.x;
          const sdy = e.y - o.y;
          const sdSq = sdx * sdx + sdy * sdy;
          const minD = e.radius + o.radius + 6;
          if (sdSq < minD * minD && sdSq > 0.1) {
            const sd = Math.sqrt(sdSq);
            const push = ((minD - sd) / minD) * 110 * dt;
            e.x += (sdx / sd) * push;
            e.y += (sdy / sd) * push;
            o.x -= (sdx / sd) * push;
            o.y -= (sdy / sd) * push;
          }
        }

        e.x = clamp(e.x + e.vx * dt, WALL_PAD + e.radius * 0.6, this.worldW - WALL_PAD - e.radius * 0.6);
        e.y = clamp(e.y + e.vy * dt, WALL_PAD + e.radius * 0.6, this.worldH - WALL_PAD - e.radius * 0.6);

        if (this.bumpers.length) {
          if (e.type === 'prism') {
            for (const b of this.bumpers) {
              const bdx = e.x - b.x;
              const bdy = e.y - b.y;
              const minD = b.r + e.radius + 2;
              const dSq = bdx * bdx + bdy * bdy;
              if (dSq < minD * minD) {
                const d = Math.sqrt(dSq) || 1;
                const bnx = bdx / d;
                const bny = bdy / d;
                e.x = clamp(b.x + bnx * (minD + 1), WALL_PAD, this.worldW - WALL_PAD);
                e.y = clamp(b.y + bny * (minD + 1), WALL_PAD, this.worldH - WALL_PAD);
                const dot = e.vx * bnx + e.vy * bny;
                if (dot < 0) {
                  e.vx -= 2 * dot * bnx;
                  e.vy -= 2 * dot * bny;
                }
              }
            }
          } else {
            this._resolveBumperPush(e, e.radius + 2);
          }
        }

        // Player contact damage (Volatile Cells & Golden Prisms are safe to touch!)
        if (this.state === 'playing' && !p.dashing && p.invuln <= 0 && e.type !== 'volatile' && e.type !== 'prism') {
          const hitR = e.radius + PLAYER_RADIUS - 4;
          if (distSq(p.x, p.y, e.x, e.y) <= hitR * hitR) {
            this._hurtPlayer(e.x, e.y);
          }
        }
      }
    }

    _updateOrbs(dt) {
      const p = this.player;
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.life -= dt;

        if (
          o.life <= 0 ||
          o.x < WALL_PAD - 10 ||
          o.x > this.worldW - WALL_PAD + 10 ||
          o.y < WALL_PAD - 10 ||
          o.y > this.worldH - WALL_PAD + 10
        ) {
          this.orbs.splice(i, 1);
          continue;
        }

        if (this.state === 'playing' && !p.dashing) {
          const hitR = o.radius + PLAYER_RADIUS - 3;
          const grR = o.radius + this.mods.grazeRadius;
          const dSq = distSq(o.x, o.y, p.x, p.y);
          if (p.invuln <= 0 && dSq <= hitR * hitR) {
            this.orbs.splice(i, 1);
            this._hurtPlayer(o.x, o.y);
          } else if (!o.grazed && dSq > hitR * hitR && dSq <= grR * grR) {
            o.grazed = true;
            this._triggerGraze(o.x, o.y);
          }
        }
      }
    }

    _updateSeekers(dt) {
      for (let i = this.seekers.length - 1; i >= 0; i--) {
        const s = this.seekers[i];
        s.life -= dt;
        if (s.life <= 0) {
          this.seekers.splice(i, 1);
          continue;
        }
        // Home to nearest hostile (ignore volatile cells so seekers don't waste hits)
        let best = null;
        let bestD = Infinity;
        for (const e of this.enemies) {
          if (e.type === 'volatile') continue;
          const d = distSq(s.x, s.y, e.x, e.y);
          if (d < bestD) { bestD = d; best = e; }
        }
        if (best) {
          const dx = best.x - s.x;
          const dy = best.y - s.y;
          const d = Math.hypot(dx, dy) || 1;
          const speed = 780;
          s.vx = lerp(s.vx, (dx / d) * speed, 1 - Math.exp(-dt * 12));
          s.vy = lerp(s.vy, (dy / d) * speed, 1 - Math.exp(-dt * 12));
        }

        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.trail.unshift({ x: s.x, y: s.y });
        if (s.trail.length > 7) s.trail.pop();

        // Check enemy hit
        for (const e of this.enemies) {
          if (e.type === 'volatile') continue;
          if (distSq(s.x, s.y, e.x, e.y) <= (e.radius + 14) * (e.radius + 14)) {
            this._damageEnemy(e, e.type === 'boss' ? 2 : 99, 0, false, 'seeker');
            this.seekers.splice(i, 1);
            break;
          }
        }
      }
    }

    _updatePickups(dt) {
      const p = this.player;
      const magSq = this.mods.magnetRadius * this.mods.magnetRadius;
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const k = this.pickups[i];
        k.life -= dt;
        if (k.life <= 0) {
          this.pickups.splice(i, 1);
          continue;
        }
        const dx = p.x - k.x;
        const dy = p.y - k.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < magSq) {
          const d = Math.sqrt(dSq) || 1;
          const pull = (1 - d / this.mods.magnetRadius) * 860 + 220;
          k.vx = lerp(k.vx, (dx / d) * pull, 1 - Math.exp(-dt * 14));
          k.vy = lerp(k.vy, (dy / d) * pull, 1 - Math.exp(-dt * 14));
        } else {
          k.vx *= Math.pow(0.06, dt);
          k.vy *= Math.pow(0.06, dt);
        }
        k.x = clamp(k.x + k.vx * dt, WALL_PAD, this.worldW - WALL_PAD);
        k.y = clamp(k.y + k.vy * dt, WALL_PAD, this.worldH - WALL_PAD);

        if (dSq < (PLAYER_RADIUS + 14) * (PLAYER_RADIUS + 14)) {
          this.pickups.splice(i, 1);
          if (this.state === 'playing') {
            this.run.comboTimer = Math.min(this.mods.comboDuration, this.run.comboTimer + 0.55);
            this.player.nova = Math.min(100, this.player.nova + (k.gold ? 4 : 1.5) * this.mods.novaGainMul);
            this._awardBonusScore(k.gold ? k.value * 2 : k.value);
            this.sound.playPickup(this.run.combo);
          }
        }
      }
    }

    _updateFX(realDt, dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= realDt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.08, dt);
        pt.vy *= Math.pow(0.08, dt);
        pt.rot += pt.vrot * dt;
        if (pt.x < WALL_PAD || pt.x > this.worldW - WALL_PAD) pt.vx *= -0.7;
        if (pt.y < WALL_PAD || pt.y > this.worldH - WALL_PAD) pt.vy *= -0.7;
      }

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.life -= realDt;
        if (sw.life <= 0) { this.shockwaves.splice(i, 1); continue; }
        const prog = 1 - sw.life / sw.maxLife;
        sw.r = sw.maxR * (1 - Math.pow(1 - prog, 3));
      }

      for (let i = this.ribbons.length - 1; i >= 0; i--) {
        this.ribbons[i].life -= realDt;
        if (this.ribbons[i].life <= 0) this.ribbons.splice(i, 1);
      }

      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life -= realDt;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }

      for (let i = this.lightnings.length - 1; i >= 0; i--) {
        this.lightnings[i].life -= realDt;
        if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
      }

      for (let i = this.callouts.length - 1; i >= 0; i--) {
        const c = this.callouts[i];
        c.life -= realDt;
        c.y -= realDt * 42;
        if (c.life <= 0) this.callouts.splice(i, 1);
      }

      for (let i = this.scars.length - 1; i >= 0; i--) {
        this.scars[i].life -= realDt * 0.72;
        if (this.scars[i].life <= 0) this.scars.splice(i, 1);
      }

      for (let i = 0; i < this.bumpers.length; i++) {
        const b = this.bumpers[i];
        b.glow = Math.max(0, (b.glow || 0) - realDt * 2.8);
        b.pulse = Math.max(0, (b.pulse || 0) - realDt * 1.4);
      }
    }

    _updateGrid(dt) {
      const k = 28; // spring stiffness
      const damping = Math.pow(0.025, dt);
      for (let i = 0; i < this.grid.length; i++) {
        const p = this.grid[i];
        p.vx += (p.bx - p.x) * k * dt;
        p.vy += (p.by - p.y) * k * dt;
        p.vx *= damping;
        p.vy *= damping;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    /* ---------------- HUD SYNC ---------------- */

    _syncHUD(force) {
      const sc = Math.floor(this.run.displayScore);
      if (force || sc !== this._lastScoreRendered) {
        this._lastScoreRendered = sc;
        this.el.hudScore.textContent = sc.toLocaleString();
      }

      const best = Math.max(this.run.bestAtStart, Math.floor(this.run.score));
      this.el.hudBest.textContent = best.toLocaleString();

      // Live personal-best pace readout
      if (this.el.hudPace) {
        if (this.run.bestAtStart > 0 && this.run.score > 0) {
          if (this.run.score > this.run.bestAtStart) {
            this.el.hudPace.textContent = 'NEW BEST';
            this.el.hudPace.classList.add('beating');
            this.el.hudPace.classList.remove('hidden');
          } else {
            const pct = Math.min(99, Math.floor((this.run.score / this.run.bestAtStart) * 100));
            this.el.hudPace.textContent = `${pct}% BEST`;
            this.el.hudPace.classList.remove('beating', 'hidden');
          }
        } else {
          this.el.hudPace.classList.add('hidden');
        }
      }

      if (this.el.hudShards && (force || this.save.shards !== this._lastShardsRendered)) {
        this._lastShardsRendered = this.save.shards;
        this.el.hudShards.textContent = String(this.save.shards || 0);
      }

      const c = this.run.combo;
      const tier = getComboTier(c);
      const isOverdrive = c >= 25;
      const isGodslayer = c >= 45;
      this.el.hudComboWrap.classList.toggle('hidden', c <= 1);
      this.el.hudComboWrap.classList.toggle('fever', tier.isFever);
      this.el.hudComboWrap.classList.toggle('overdrive', isOverdrive);
      this.el.hudComboWrap.classList.toggle('godslayer', isGodslayer);

      const fxEnabled = !this.save.settings.lowFlash && !this.prefersReducedMotion;
      this.el.feverEdge.classList.toggle('active', tier.isFever && fxEnabled && this.state === 'playing');
      this.el.feverEdge.classList.toggle('overdrive', isOverdrive && fxEnabled && this.state === 'playing');
      this.el.feverEdge.classList.toggle('godslayer', isGodslayer && fxEnabled && this.state === 'playing');

      if (force || c !== this._lastComboRendered || tier.name !== this._lastTierNameRendered) {
        this._lastComboRendered = c;
        this._lastTierNameRendered = tier.name;
        this.el.hudCombo.textContent = `x${Math.max(1, c)}`;
        this.el.hudComboTag.textContent = tier.scoreMult > 1 ? `${tier.name} ×${tier.scoreMult}` : 'CHAIN';
      }
      const comboPct = clamp(this.run.comboTimer / this.mods.comboDuration, 0, 1);
      this.el.hudComboBar.style.transform = `scaleX(${comboPct})`;

      // Wave / Frenzy timer pill
      if (this.mode === 'frenzy') {
        const sec = this.run.frenzyTime.toFixed(1);
        this.el.hudWaveLabel.textContent = 'TIME';
        this.el.hudWaveValue.textContent = sec;
        this.el.hudWavePill.classList.toggle('urgent', this.run.frenzyTime <= 10 && this.run.frenzyTime > 0);
        this.el.hudWaveProgress.style.width = `${clamp((this.run.frenzyTime / 60) * 100, 0, 100)}%`;
      } else {
        this.el.hudWavePill.classList.remove('urgent');
        const wKey = `${this.run.wave}-${this.run.waveKills}`;
        if (force || wKey !== this._lastWaveRendered) {
          this._lastWaveRendered = wKey;
          this.el.hudWaveLabel.textContent = this.mode === 'daily' ? 'DAILY' : 'WAVE';
          this.el.hudWaveValue.textContent = String(this.run.wave).padStart(2, '0');
          const pct = this.run.waveQuota > 0 ? clamp((this.run.waveKills / this.run.waveQuota) * 100, 0, 100) : 0;
          this.el.hudWaveProgress.style.width = `${pct}%`;
        }
      }

      // Boss HP bar
      const boss = this.enemies.find((e) => e.type === 'boss');
      const showBoss = Boolean(boss);
      if (showBoss !== this._lastBossShown) {
        this._lastBossShown = showBoss;
        this.el.hudBossBarWrap.classList.toggle('hidden', !showBoss);
      }
      if (boss) {
        const bpct = clamp((boss.hp / boss.maxHp) * 100, 0, 100);
        this.el.hudBossBar.style.width = `${bpct}%`;
        this.el.hudBossHpText.textContent = `${Math.ceil(bpct)}%`;
      }

      // Integrity shields (Arcade & Daily)
      if (force || this.player.hp !== this._lastHpRendered || this.player.maxHp !== this._lastMaxHpRendered) {
        this._lastHpRendered = this.player.hp;
        this._lastMaxHpRendered = this.player.maxHp;
        this.el.hudShields.innerHTML = '';
        if (this.mode !== 'frenzy') {
          for (let i = 0; i < this.player.maxHp; i++) {
            const pip = document.createElement('span');
            pip.className = 'shield-pip' + (i >= this.player.hp ? ' empty' : '');
            this.el.hudShields.appendChild(pip);
          }
        }
      }

      // Nova charge
      const novaPct = Math.floor(clamp(this.player.nova, 0, 100));
      if (force || novaPct !== this._lastNovaPctRendered) {
        this._lastNovaPctRendered = novaPct;
        this.el.hudNovaPct.textContent = novaPct >= 100 ? 'READY' : `${novaPct}%`;
        this.el.btnNova.style.setProperty('--nova-pct', novaPct);
        this.el.btnNova.classList.toggle('ready', novaPct >= 100);
      }
    }

    /* ---------------- RENDERING ---------------- */

    _render() {
      const ctx = this.ctx;
      ctx.save();

      // Deep obsidian radial backdrop shifts subtly hotter in Fever/Overdrive
      const bgGrad = ctx.createRadialGradient(
        this.viewW * 0.5,
        this.viewH * 0.48,
        30,
        this.viewW * 0.5,
        this.viewH * 0.5,
        Math.max(this.viewW, this.viewH) * 0.72
      );
      const centerColor =
        this.state !== 'playing'
          ? '#0d1527'
          : this.run.combo >= 45
            ? '#1e1926'
            : this.run.combo >= 25
              ? '#1c1522'
              : this.run.combo >= FEVER_COMBO
                ? '#13182f'
                : '#0d1527';
      bgGrad.addColorStop(0, centerColor);
      bgGrad.addColorStop(0.7, '#070b14');
      bgGrad.addColorStop(1, '#04060b');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Drifting parallax dust motes
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const y = (s.y + this.elapsed * s.speed) % 1;
        ctx.fillStyle = `rgba(186, 230, 253, ${s.alpha})`;
        ctx.fillRect(s.x * this.viewW, y * this.viewH, s.size, s.size);
      }

      // Apply arena clip & camera transform (shake + zoom punch)
      const ar = this.arenaRect;
      ctx.save();
      ctx.translate(ar.x + ar.w * 0.5 + this.shakeX, ar.y + ar.h * 0.5 + this.shakeY);
      const z = 1 + this.zoomPunch;
      ctx.scale(this.worldScale * z, this.worldScale * z);
      ctx.translate(-this.worldW * 0.5, -this.worldH * 0.5);

      // Subtle arena floor panel
      ctx.fillStyle = 'rgba(7, 11, 22, 0.58)';
      ctx.fillRect(0, 0, this.worldW, this.worldH);

      // Clip interior content to arena bounds
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, this.worldW, this.worldH);
      ctx.clip();

      this._renderSpringGrid(ctx);
      this._renderScars(ctx);
      this._renderSpawns(ctx);
      this._renderAfterimages(ctx);
      this._renderRibbons(ctx);
      this._renderLightnings(ctx);
      this._renderShockwaves(ctx);
      this._renderBumpers(ctx);

      // Zero-text diegetic onboarding hint for brand-new players
      if (
        this.state === 'playing' &&
        !this.run.hasDashedOnce &&
        !this.pointer.down &&
        this.save.settings.showHints !== false
      ) {
        this._renderOnboardingHint(ctx);
      }

      // Chrono-aim laser sightline + smart lock-on / block / blast preview!
      if (this.state === 'playing' && this.pointer.down && !this.player.dashing && this.player.dashCooldown <= 0) {
        this._renderAimPreview(ctx);
      }

      this._renderPickups(ctx);
      this._renderOrbs(ctx);
      this._renderSeekers(ctx);
      this._renderEnemies(ctx);
      this._renderPlayer(ctx);
      this._renderParticles(ctx);
      this._renderCallouts(ctx);

      // Chrono-aim subtle cyan tint overlay inside arena
      if (this.timeScale < 0.85 && this.state === 'playing') {
        const tint = clamp((0.85 - this.timeScale) / 0.67, 0, 1);
        ctx.fillStyle = `rgba(${this.palette.accentRgb}, ${tint * 0.08})`;
        ctx.fillRect(0, 0, this.worldW, this.worldH);
      }

      ctx.restore(); // unclip arena

      // Glowing architectural arena frame & wall-bank energy bars
      this._renderArenaFrame(ctx);

      ctx.restore(); // restore camera transform

      // Brief chromatic impact edge pulse
      if (this.chromatic > 0.05) {
        ctx.strokeStyle = `rgba(255, 84, 112, ${this.chromatic * 0.35})`;
        ctx.lineWidth = 6 * this.chromatic;
        ctx.strokeRect(ar.x - 3, ar.y, ar.w + 6, ar.h);
        ctx.strokeStyle = `rgba(${this.palette.accentRgb}, ${this.chromatic * 0.35})`;
        ctx.strokeRect(ar.x + 3, ar.y, ar.w - 6, ar.h);
      }

      ctx.restore();
    }

    _renderBumpers(ctx) {
      if (!this.bumpers.length) return;
      ctx.save();
      for (const b of this.bumpers) {
        const scale = 1 + b.pulse;
        const glow = clamp(b.glow || 0, 0, 1);
        const breath = 0.5 + 0.5 * Math.sin(this.elapsed * 2.8 + b.rx * 6);
        const r = b.r;

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(scale, scale);

        // Soft ambient ring halo
        const halo = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.9);
        halo.addColorStop(0, `rgba(56, 189, 248, ${0.24 + glow * 0.35 + breath * 0.08})`);
        halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Outer reflective bumper rim
        ctx.fillStyle = glow > 0.15 ? 'rgba(224, 242, 254, 0.25)' : 'rgba(10, 22, 42, 0.88)';
        ctx.strokeStyle = glow > 0.2 ? '#f0f9ff' : COLORS.bumper;
        ctx.lineWidth = 2.8 + glow * 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Subtle hexagonal inner frame
        ctx.strokeStyle = `rgba(186, 230, 253, ${0.35 + glow * 0.55})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + this.elapsed * 0.25;
          const hx = Math.cos(a) * (r * 0.72);
          const hy = Math.sin(a) * (r * 0.72);
          if (i === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();

        // Inner rotating prism diamond
        ctx.save();
        ctx.rotate(-this.elapsed * 0.55 + b.ry * 4);
        const dr = r * 0.36;
        ctx.fillStyle = glow > 0.15 ? '#ffffff' : `rgba(56, 189, 248, ${0.55 + breath * 0.25})`;
        ctx.beginPath();
        ctx.moveTo(0, -dr);
        ctx.lineTo(dr * 0.8, 0);
        ctx.lineTo(0, dr);
        ctx.lineTo(-dr * 0.8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Bright flash overlay on ricochet impact
        if (glow > 0.02) {
          ctx.fillStyle = `rgba(224, 242, 254, ${glow * 0.52})`;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
      ctx.restore();
    }

    _renderOnboardingHint(ctx) {
      const target = this.enemies[0];
      if (!target) return;
      const pulse = 0.55 + Math.sin(this.elapsed * 5) * 0.3;
      ctx.save();
      ctx.strokeStyle = this.palette.accent;
      ctx.globalAlpha = pulse * 0.72;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(this.player.x, this.player.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle guide ring around first enemy
      ctx.beginPath();
      ctx.arc(target.x, target.y, target.radius + 14 + Math.sin(this.elapsed * 6) * 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.92;
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      const hintText = this.viewW < 780 ? 'HOLD & RELEASE TO SLICE' : 'HOLD CLICK -> AIM -> RELEASE';
      ctx.fillText(hintText, this.player.x, this.player.y + 42);
      ctx.restore();
    }

    _renderAfterimages(ctx) {
      for (const ai of this.afterimages) {
        const a = clamp(ai.life / ai.maxLife, 0, 1);
        ctx.save();
        ctx.translate(ai.x, ai.y);
        ctx.rotate(ai.angle);
        ctx.scale(1.35, 0.78);
        ctx.globalAlpha = a * 0.42;
        ctx.strokeStyle = this.palette.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-10, -10);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-10, 10);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    _renderSpringGrid(ctx) {
      const cols = this.gridCols;
      const rows = this.gridRows;
      const c = this.run.combo;
      const inPlay = this.state === 'playing';
      ctx.strokeStyle =
        inPlay && c >= 45
          ? 'rgba(255, 255, 255, 0.13)'
          : inPlay && c >= 25
            ? 'rgba(255, 107, 74, 0.12)'
            : inPlay && c >= FEVER_COMBO
              ? `rgba(${this.palette.secondaryRgb}, 0.095)`
              : `rgba(${this.palette.accentRgb}, 0.068)`;
      ctx.lineWidth = 1;
      ctx.beginPath();

      for (let r = 0; r < rows; r++) {
        const rowOff = r * cols;
        ctx.moveTo(this.grid[rowOff].x, this.grid[rowOff].y);
        for (let cIdx = 1; cIdx < cols; cIdx++) {
          const p = this.grid[rowOff + cIdx];
          ctx.lineTo(p.x, p.y);
        }
      }
      for (let cIdx = 0; cIdx < cols; cIdx++) {
        ctx.moveTo(this.grid[cIdx].x, this.grid[cIdx].y);
        for (let r = 1; r < rows; r++) {
          const p = this.grid[r * cols + cIdx];
          ctx.lineTo(p.x, p.y);
        }
      }
      ctx.stroke();
    }

    _renderArenaFrame(ctx) {
      const w = this.worldW;
      const h = this.worldH;
      const c = this.run.combo;
      const fever = c >= FEVER_COMBO && this.state === 'playing';

      ctx.strokeStyle =
        c >= 25 && this.state === 'playing'
          ? 'rgba(255, 107, 74, 0.55)'
          : fever
            ? `rgba(${this.palette.secondaryRgb}, 0.45)`
            : `rgba(${this.palette.accentRgb}, 0.25)`;
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, w, h);

      // Corner bracket ticks
      const tick = 24;
      ctx.strokeStyle = c >= 25 && this.state === 'playing' ? '#ff6b4a' : fever ? this.palette.secondary : this.palette.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, tick); ctx.lineTo(0, 0); ctx.lineTo(tick, 0);
      ctx.moveTo(w - tick, 0); ctx.lineTo(w, 0); ctx.lineTo(w, tick);
      ctx.moveTo(0, h - tick); ctx.lineTo(0, h); ctx.lineTo(tick, h);
      ctx.moveTo(w - tick, h); ctx.lineTo(w, h); ctx.lineTo(w, h - tick);
      ctx.stroke();

      // Dynamic wall-bounce flashes
      const g = this.wallGlow;
      ctx.lineCap = 'round';
      if (g.top > 0.02) {
        ctx.strokeStyle = `rgba(${this.palette.secondaryRgb}, ${g.top})`;
        ctx.lineWidth = 5 * g.top + 2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.stroke();
      }
      if (g.bottom > 0.02) {
        ctx.strokeStyle = `rgba(${this.palette.secondaryRgb}, ${g.bottom})`;
        ctx.lineWidth = 5 * g.bottom + 2;
        ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, h); ctx.stroke();
      }
      if (g.left > 0.02) {
        ctx.strokeStyle = `rgba(${this.palette.secondaryRgb}, ${g.left})`;
        ctx.lineWidth = 5 * g.left + 2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, h); ctx.stroke();
      }
      if (g.right > 0.02) {
        ctx.strokeStyle = `rgba(${this.palette.secondaryRgb}, ${g.right})`;
        ctx.lineWidth = 5 * g.right + 2;
        ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w, h); ctx.stroke();
      }
    }

    _renderScars(ctx) {
      for (const s of this.scars) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = s.life * 0.28;
        ctx.lineWidth = 2.5 * s.life;
        ctx.beginPath();
        ctx.moveTo(-s.len * 0.5, 0);
        ctx.lineTo(s.len * 0.5, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    _renderSpawns(ctx) {
      for (const sp of this.spawns) {
        const prog = 1 - sp.timer / sp.maxTimer;
        const r = lerp(sp.type === 'boss' ? 92 : 38, sp.type === 'boss' ? 48 : 16, prog);
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(prog * Math.PI * 0.5);
        ctx.strokeStyle = sp.color;
        ctx.globalAlpha = 0.25 + prog * 0.65;
        ctx.lineWidth = sp.type === 'boss' ? 3 : 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = prog * 0.28;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.45 * prog, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    _renderAimPreview(ctx) {
      const { dx, dy, len } = this._getAimDashParams(false);
      const segs = this._computeDashPath(this.player.x, this.player.y, dx, dy, len, this.mods.bounces);
      if (segs.length === 0) return;

      // Highlight laser path & wall bounce reflection
      ctx.save();
      segs.forEach((seg, idx) => {
        const isBank = idx > 0;
        const col = isBank ? this.palette.secondary : this.palette.accent;

        ctx.strokeStyle = col;
        ctx.globalAlpha = isBank ? 0.14 : 0.16;
        ctx.lineWidth = this.mods.bladeRadius * 1.45;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        ctx.globalAlpha = isBank ? 0.85 : 0.92;
        ctx.lineWidth = isBank ? 2.2 : 2.6;
        ctx.setLineDash(isBank ? [8, 6] : []);
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (seg.hitWall && idx < segs.length - 1) {
          ctx.globalAlpha = 0.95;
          ctx.strokeStyle = this.palette.secondary;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(seg.x2, seg.y2, 8, 0, Math.PI * 2);
          ctx.stroke();
        } else if (seg.hitBumper && idx < segs.length - 1) {
          ctx.globalAlpha = 0.98;
          ctx.strokeStyle = COLORS.bumper;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(seg.x2, seg.y2, 11 + Math.sin(this.elapsed * 18) * 1.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.arc(seg.x2, seg.y2, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Exact landing spot reticle chevron
      const last = segs[segs.length - 1];
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = last.bounce > 0 ? this.palette.secondary : '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(last.x2, last.y2, 11 + Math.sin(this.elapsed * 12) * 2, 0, Math.PI * 2);
      ctx.stroke();

      // Smart lock-on reticles, Shielder front-block warning & Volatile blast radius preview!
      let lockCount = 0;
      const marked = new Set();
      segs.forEach((seg) => {
        for (const e of this.enemies) {
          if (marked.has(e.id)) continue;
          if (distToSegment(e.x, e.y, seg.x1, seg.y1, seg.x2, seg.y2).dist <= e.radius + this.mods.bladeRadius) {
            marked.add(e.id);
            const bankHit = seg.bounce > 0;

            // Detect blocked front hit on Shielder
            let blockedFront = false;
            if (e.type === 'shielder') {
              const sdx = Math.cos(e.shieldAngle);
              const sdy = Math.sin(e.shieldAngle);
              blockedFront = seg.dx * sdx + seg.dy * sdy < -0.25;
            }

            if (blockedFront) {
              ctx.save();
              ctx.translate(e.x, e.y);
              ctx.strokeStyle = COLORS.shielder;
              ctx.lineWidth = 2.6;
              ctx.globalAlpha = 0.92;
              const sz = 11;
              ctx.beginPath();
              ctx.moveTo(-sz, -sz); ctx.lineTo(sz, sz);
              ctx.moveTo(sz, -sz); ctx.lineTo(-sz, sz);
              ctx.stroke();
              ctx.font = '800 10px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.fillStyle = COLORS.shielder;
              ctx.fillText('FLANK!', 0, -e.radius - 14);
              ctx.restore();
              continue;
            }

            if (e.type !== 'volatile') lockCount += 1;

            // Preview Volatile Cell blast radius right while aiming!
            if (e.type === 'volatile') {
              const br = 185 * this.mods.blastRadiusMul;
              ctx.save();
              ctx.strokeStyle = COLORS.volatile;
              ctx.fillStyle = 'rgba(255, 107, 74, 0.08)';
              ctx.globalAlpha = 0.72;
              ctx.lineWidth = 1.8;
              ctx.setLineDash([8, 6]);
              ctx.beginPath();
              ctx.arc(e.x, e.y, br, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();
            }

            ctx.save();
            ctx.translate(e.x, e.y);
            ctx.rotate(Math.PI * 0.25 + this.elapsed * 2.5);
            ctx.strokeStyle =
              e.type === 'volatile'
                ? COLORS.volatile
                : e.type === 'prism'
                  ? COLORS.prism
                  : bankHit
                    ? this.palette.secondary
                    : '#ffffff';
            ctx.lineWidth = 2.4;
            ctx.globalAlpha = 0.95;
            const sz = e.radius + 9;
            ctx.strokeRect(-sz, -sz, sz * 2, sz * 2);
            ctx.restore();

            if (e.type === 'shielder' && bankHit) {
              ctx.save();
              ctx.font = '800 10px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.fillStyle = this.palette.secondary;
              ctx.fillText('PIERCE!', e.x, e.y - e.radius - 14);
              ctx.restore();
            }
          }
        }
        for (const o of this.orbs) {
          if (distToSegment(o.x, o.y, seg.x1, seg.y1, seg.x2, seg.y2).dist <= o.radius + this.mods.bladeRadius) {
            ctx.strokeStyle = COLORS.orb;
            ctx.lineWidth = 2.2;
            ctx.globalAlpha = 0.95;
            ctx.beginPath();
            ctx.arc(o.x, o.y, o.radius + 8, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      });

      if (lockCount >= 2) {
        ctx.globalAlpha = 0.96;
        ctx.font = '800 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = this.palette.secondary;
        ctx.fillText(`LOCK ×${lockCount}`, this.player.x, this.player.y - 34);
      }

      ctx.restore();
    }

    _renderRibbons(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const r of this.ribbons) {
        const a = r.life / r.maxLife;
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = a * 0.72;
        ctx.lineWidth = r.width * a;
        ctx.beginPath();
        ctx.moveTo(r.x1, r.y1);
        ctx.lineTo(r.x2, r.y2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = a * 0.85;
        ctx.lineWidth = Math.max(1.5, r.width * 0.32 * a);
        ctx.beginPath();
        ctx.moveTo(r.x1, r.y1);
        ctx.lineTo(r.x2, r.y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderLightnings(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const l of this.lightnings) {
        const a = l.life / 0.22;
        ctx.strokeStyle = l.color;
        ctx.globalAlpha = a;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(l.x1, l.y1);
        const steps = 5;
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          const jx = (Math.random() - 0.5) * 18;
          const jy = (Math.random() - 0.5) * 18;
          ctx.lineTo(lerp(l.x1, l.x2, t) + jx, lerp(l.y1, l.y2, t) + jy);
        }
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderShockwaves(ctx) {
      for (const sw of this.shockwaves) {
        const a = sw.life / sw.maxLife;
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = a * 0.78;
        ctx.lineWidth = 4 * a + 1;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    _renderPickups(ctx) {
      for (const k of this.pickups) {
        const pulse = 1 + Math.sin(this.elapsed * 12 + k.x) * 0.18;
        ctx.save();
        ctx.translate(k.x, k.y);
        ctx.rotate(this.elapsed * 3.5);
        ctx.fillStyle = k.gold ? COLORS.orb : this.palette.accent;
        ctx.globalAlpha = Math.min(1, k.life * 0.8);
        const s = (k.gold ? 6.2 : 4.2) * pulse;
        ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    _renderOrbs(ctx) {
      for (const o of this.orbs) {
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.fillStyle = 'rgba(255, 209, 102, 0.24)';
        ctx.beginPath();
        ctx.arc(0, 0, o.radius + 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = COLORS.orb;
        ctx.beginPath();
        ctx.arc(0, 0, o.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fffdf2';
        ctx.beginPath();
        ctx.arc(0, 0, o.radius * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _renderSeekers(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const s of this.seekers) {
        if (s.trail.length > 1) {
          ctx.strokeStyle = COLORS.seeker;
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.trail[0].x, s.trail[0].y);
          for (let i = 1; i < s.trail.length; i++) ctx.lineTo(s.trail[i].x, s.trail[i].y);
          ctx.stroke();
        }
        ctx.fillStyle = '#fffef0';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderEnemies(ctx) {
      for (const e of this.enemies) {
        if (e.type === 'lancer' && e.state === 'telegraph') {
          const warn = 1 - e.timer / 0.78;
          ctx.save();
          ctx.strokeStyle = COLORS.lancer;
          ctx.globalAlpha = 0.25 + warn * 0.65;
          ctx.lineWidth = 1.5 + warn * 2;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(e.aimAngle) * 420, e.y + Math.sin(e.aimAngle) * 420);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(e.x, e.y);
        const col = e.flash > 0 ? '#ffffff' : e.color;
        const r = e.radius;

        if (e.type === 'drifter') {
          ctx.rotate(e.angle);
          ctx.fillStyle = 'rgba(255, 84, 112, 0.2)';
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(0, -r); ctx.lineTo(r, 0); ctx.lineTo(0, r); ctx.lineTo(-r, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
        } else if (e.type === 'volatile') {
          // Pulsing explosive cell with subtle ring signaling "Slice to Detonate!"
          const pulse = 1 + Math.sin(this.elapsed * 7) * 0.08;
          ctx.strokeStyle = 'rgba(255, 107, 74, 0.4)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, r + 9 * pulse, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.rotate(e.angle);
          ctx.fillStyle = 'rgba(255, 107, 74, 0.26)';
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          for (let s = 0; s < 6; s++) {
            const a = (s / 6) * Math.PI * 2;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#fff7ed';
          ctx.beginPath();
          ctx.arc(0, 0, 5.5 * pulse, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.type === 'prism') {
          // High-value Golden Prism loot drone with escape countdown arc
          const leftPct = clamp(e.timer / Math.max(0.1, e.maxLife || 8.5), 0, 1);
          ctx.strokeStyle = 'rgba(255, 224, 102, 0.85)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, r + 8, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * leftPct);
          ctx.stroke();

          ctx.rotate(e.angle);
          ctx.fillStyle = 'rgba(255, 224, 102, 0.28)';
          ctx.strokeStyle = '#fffdf0';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(r * 0.8, 0);
          ctx.lineTo(0, r);
          ctx.lineTo(-r * 0.8, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.rotate(-e.angle * 2);
          ctx.fillStyle = COLORS.prism;
          ctx.fillRect(-5, -5, 10, 10);
        } else if (e.type === 'lancer') {
          ctx.rotate(e.state === 'idle' ? Math.atan2(this.player.y - e.y, this.player.x - e.x) : e.aimAngle);
          ctx.fillStyle = 'rgba(255, 159, 28, 0.22)';
          ctx.strokeStyle = e.state === 'telegraph' ? '#fff3d1' : col;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(r * 1.25, 0);
          ctx.lineTo(-r * 0.85, -r * 0.82);
          ctx.lineTo(-r * 0.42, 0);
          ctx.lineTo(-r * 0.85, r * 0.82);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (e.type === 'splitter' || e.type === 'shard') {
          ctx.rotate(e.angle);
          ctx.fillStyle = e.type === 'splitter' ? 'rgba(168, 85, 247, 0.22)' : 'rgba(192, 132, 252, 0.35)';
          ctx.strokeStyle = col;
          ctx.lineWidth = e.type === 'splitter' ? 2.5 : 2;
          const sides = e.type === 'splitter' ? 6 : 3;
          ctx.beginPath();
          for (let s = 0; s < sides; s++) {
            const a = (s / sides) * Math.PI * 2;
            if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (e.type === 'splitter') {
            ctx.fillStyle = '#f3e8ff';
            ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
          }
        } else if (e.type === 'sentinel') {
          ctx.rotate(e.angle);
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(244, 63, 94, 0.2)';
          ctx.fill();
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2;
            ctx.fillStyle = COLORS.orb;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#ffe4e6';
          ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
        } else if (e.type === 'shielder') {
          ctx.fillStyle = 'rgba(125, 211, 252, 0.16)';
          ctx.strokeStyle = '#ff6b8b';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = e.flash > 0 ? '#ffffff' : COLORS.shielder;
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, r + 3, e.shieldAngle - e.shieldArc, e.shieldAngle + e.shieldArc);
          ctx.stroke();
        } else if (e.type === 'boss') {
          ctx.save();
          ctx.rotate(e.angle);
          ctx.strokeStyle = col;
          ctx.fillStyle = 'rgba(255, 77, 109, 0.16)';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          for (let s = 0; s < 8; s++) {
            const a = (s / 8) * Math.PI * 2;
            const rad = s % 2 === 0 ? r : r * 0.78;
            if (s === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.rotate(-e.angle * 1.6);
          ctx.strokeStyle = COLORS.orb;
          ctx.lineWidth = 2.8;
          ctx.strokeRect(-r * 0.42, -r * 0.42, r * 0.84, r * 0.84);
          ctx.restore();

          ctx.fillStyle = '#fff1f2';
          ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
        }

        ctx.restore();
      }
    }

    _renderPlayer(ctx) {
      const p = this.player;
      const fever = this.run.combo >= FEVER_COMBO && this.state === 'playing';
      const blink = p.invuln > 0 && Math.floor(this.elapsed * 20) % 2 === 0 && !p.dashing;

      // Soft ribbon tail behind player core
      if (p.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < p.trail.length - 1; i++) {
          const a = 1 - i / p.trail.length;
          ctx.strokeStyle = fever ? this.palette.secondary : this.palette.accent;
          ctx.globalAlpha = a * 0.35;
          ctx.lineWidth = 10 * a;
          ctx.beginPath();
          ctx.moveTo(p.trail[i].x, p.trail[i].y);
          ctx.lineTo(p.trail[i + 1].x, p.trail[i + 1].y);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(p.x, p.y);

      // Diegetic Focus Ring (shows Chrono-Aim time remaining right on player!)
      if (p.focus < 0.99 && this.state === 'playing') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = this.palette.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 26, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * p.focus);
        ctx.stroke();
      }

      // Diegetic Dash Cooldown Ring
      if (p.dashCooldown > 0 && !p.dashing) {
        const cdPct = 1 - clamp(p.dashCooldown / (DASH_COOLDOWN_BASE * this.mods.dashCooldownMul), 0, 1);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 21, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * cdPct);
        ctx.stroke();
      }

      // Ready Nova aura ring around player
      if (p.nova >= 100 && this.state === 'playing') {
        ctx.strokeStyle = COLORS.emerald;
        ctx.globalAlpha = 0.45 + Math.sin(this.elapsed * 9) * 0.25;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 31 + Math.sin(this.elapsed * 9) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      if (!blink) {
        // Outer glow
        ctx.fillStyle = `rgba(${fever ? this.palette.secondaryRgb : this.palette.accentRgb}, 0.22)`;
        ctx.beginPath();
        ctx.arc(0, 0, p.dashing ? 24 : 20, 0, Math.PI * 2);
        ctx.fill();

        // Crisp razor arrow-blade silhouette
        ctx.rotate(p.angle);
        ctx.scale(p.dashing ? 1.45 : 1, p.dashing ? 0.72 : 1);
        ctx.fillStyle = this.palette.core;
        ctx.strokeStyle = fever ? this.palette.secondary : this.palette.accent;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-11, -11);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-11, 11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }

    _renderParticles(ctx) {
      for (const pt of this.particles) {
        const a = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        if (pt.shape === 'shard') {
          ctx.beginPath();
          ctx.moveTo(0, -pt.size);
          ctx.lineTo(pt.size * 0.65, pt.size * 0.75);
          ctx.lineTo(-pt.size * 0.55, pt.size * 0.45);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size);
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    _renderCallouts(ctx) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const c of this.callouts) {
        const prog = 1 - c.life / c.maxLife;
        const pop = prog < 0.14 ? lerp(0.5, 1.15, prog / 0.14) : prog < 0.28 ? lerp(1.15, 1.0, (prog - 0.14) / 0.14) : 1.0;
        const alpha = prog > 0.6 ? 1 - (prog - 0.6) / 0.4 : 1;
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.font = `800 ${Math.round(14 * c.scale * pop)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillText(c.text, c.x, c.y + 2);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, c.x, c.y);
      }
      ctx.restore();
    }
  }

  // Accessible Share/Copy button (Invoker Commands + feature-detected fallback)
  (function initCopyButtons() {
    const timers = new WeakMap();
    let lastMessage = '';

    function legacyCopy(text) {
      const previousFocus = document.activeElement;
      const field = Object.assign(document.createElement('textarea'), { value: text });
      field.setAttribute('readonly', '');
      field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
      document.body.append(field);
      field.select();
      try {
        return document.execCommand('copy');
      } finally {
        field.remove();
        previousFocus?.focus?.({ preventScroll: true });
      }
    }

    function report(button, ok) {
      const tip = button.nextElementSibling;
      if (!tip) return;
      clearTimeout(timers.get(button));
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      let message = ok ? 'Copied!' : 'Copy failed';
      if (message === lastMessage) message += '\u00A0';
      lastMessage = message;
      tip.textContent = '';
      void button.offsetWidth;
      button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
      requestAnimationFrame(() => {
        tip.textContent = message;
      });
      timers.set(
        button,
        setTimeout(() => {
          button.removeAttribute('data-copied');
          button.removeAttribute('data-failed');
          tip.textContent = '';
        }, 2000)
      );
    }

    async function copyTarget(button, target) {
      const text = target.textContent.trim();
      if (!text) return;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          report(button, true);
          return;
        }
        throw new Error('Clipboard API unavailable');
      } catch (_) {
        report(button, legacyCopy(text));
      }
    }

    document.addEventListener(
      'command',
      (event) => {
        if (event.command === '--copy') {
          copyTarget(event.source, event.target);
        }
      },
      true
    );

    if (!('CommandEvent' in global)) {
      document.addEventListener('click', (event) => {
        if (event.defaultPrevented) return;
        const button = event.target.closest('button[command="--copy"]');
        if (!button) return;
        const target = document.getElementById(button.getAttribute('commandfor'));
        if (target) copyTarget(button, target);
      });
    }
  })();

  // Boot once DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      global.game = new ShatterlineGame();
    });
  } else {
    global.game = new ShatterlineGame();
  }
})(window);
