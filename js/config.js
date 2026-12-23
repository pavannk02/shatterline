/* SHATTERLINE — Configuration, Palettes, Trails, Missions, Ranks & Upgrade Pool */
(function (global) {
  'use strict';

  const PALETTES = [
    {
      id: 'cyan',
      name: 'CYAN PULSE',
      accent: '#22d3ee',
      accentRgb: '34, 211, 238',
      secondary: '#ffd166',
      secondaryRgb: '255, 209, 102',
      trail: '#67e8f9',
      core: '#e8fbff',
      shardCost: 0,
      unlockDesc: 'Default Blade',
      progressStat: () => ({ current: 1, target: 1, label: 'Unlocked' }),
      unlockCheck: () => true,
    },
    {
      id: 'solar',
      name: 'SOLAR FLARE',
      accent: '#ff9f1c',
      accentRgb: '255, 159, 28',
      secondary: '#ff5470',
      secondaryRgb: '255, 84, 112',
      trail: '#ffd166',
      core: '#fff8e7',
      shardCost: 160,
      unlockDesc: 'Reach 5,000 score',
      progressStat: (s) => ({ current: s.bestScore || 0, target: 5000, label: 'Score' }),
      unlockCheck: (s) => (s.bestScore || 0) >= 5000,
    },
    {
      id: 'emerald',
      name: 'EMERALD VOID',
      accent: '#34d399',
      accentRgb: '52, 211, 153',
      secondary: '#22d3ee',
      secondaryRgb: '34, 211, 238',
      trail: '#6ee7b7',
      core: '#ecfdf5',
      shardCost: 220,
      unlockDesc: 'Slice 4+ in one dash',
      progressStat: (s) => ({ current: s.bestSlice || 0, target: 4, label: 'Slice' }),
      unlockCheck: (s) => (s.bestSlice || 0) >= 4,
    },
    {
      id: 'sakura',
      name: 'CRIMSON ROSE',
      accent: '#fb7185',
      accentRgb: '251, 113, 133',
      secondary: '#fde047',
      secondaryRgb: '253, 224, 71',
      trail: '#fda4af',
      core: '#fff1f2',
      shardCost: 300,
      unlockDesc: 'Hit a x15 chain',
      progressStat: (s) => ({ current: s.maxCombo || 1, target: 15, label: 'Chain' }),
      unlockCheck: (s) => (s.maxCombo || 1) >= 15,
    },
    {
      id: 'cobalt',
      name: 'ARCTIC EDGE',
      accent: '#60a5fa',
      accentRgb: '96, 165, 250',
      secondary: '#38bdf8',
      secondaryRgb: '56, 189, 248',
      trail: '#bae6fd',
      core: '#f0f9ff',
      shardCost: 360,
      unlockDesc: 'Defeat 120 total foes',
      progressStat: (s) => ({ current: s.totalKills || 0, target: 120, label: 'Kills' }),
      unlockCheck: (s) => (s.totalKills || 0) >= 120,
    },
    {
      id: 'sovereign',
      name: 'OBSIDIAN GOLD',
      accent: '#ffd166',
      accentRgb: '255, 209, 102',
      secondary: '#fb7185',
      secondaryRgb: '251, 113, 133',
      trail: '#fde68a',
      core: '#fffdf2',
      shardCost: 520,
      unlockDesc: 'Reach 25,000 score',
      progressStat: (s) => ({ current: s.bestScore || 0, target: 25000, label: 'Score' }),
      unlockCheck: (s) => (s.bestScore || 0) >= 25000,
    },
  ];

  const TRAILS = [
    {
      id: 'plasma',
      name: 'PLASMA',
      desc: 'Clean incandescent blade ribbon.',
      shardCost: 0,
      preview: 'linear-gradient(90deg, #22d3ee, #ffffff)',
    },
    {
      id: 'voltage',
      name: 'VOLTAGE',
      desc: 'Crackling arc filaments trail every slice.',
      shardCost: 180,
      preview: 'linear-gradient(90deg, #38bdf8, #fde047, #ffffff)',
    },
    {
      id: 'starlight',
      name: 'STARLIGHT',
      desc: 'Shards scatter crystalline sparks along your path.',
      shardCost: 260,
      preview: 'linear-gradient(90deg, #fb7185, #ffd166, #ffffff)',
    },
    {
      id: 'afterimage',
      name: 'AFTERIMAGE',
      desc: 'Phantom ghost blades echo behind your velocity.',
      shardCost: 380,
      preview: 'linear-gradient(90deg, #34d399, #22d3ee, #f8fafc)',
    },
  ];

  const COMBO_TIERS = [
    { min: 45, name: 'GODSLAYER', scoreMult: 4.0, isFever: true, color: '#ffffff' },
    { min: 25, name: 'OVERDRIVE', scoreMult: 2.5, isFever: true, color: '#ff6b4a' },
    { min: 10, name: 'FEVER', scoreMult: 1.5, isFever: true, color: null },
    { min: 0, name: 'CHAIN', scoreMult: 1.0, isFever: false, color: null },
  ];

  const RANKS = [
    { min: 0, name: 'DRIFTER' },
    { min: 2500, name: 'SPARK' },
    { min: 7500, name: 'BLADE' },
    { min: 15000, name: 'PHANTOM' },
    { min: 30000, name: 'VECTOR' },
    { min: 60000, name: 'SOVEREIGN' },
    { min: 100000, name: 'OVERLORD' },
  ];

  const WAVE_TITLES = [
    'BREACH',
    'CONVERGE',
    'VELOCITY',
    'RICOCHET',
    'WARDEN PROTOCOL',
    'FRACTURE',
    'OVERCLOCK',
    'HYPERLANE',
    'SINGULARITY',
    'SERAPH PROTOCOL',
    'SHATTERSTORM',
    'TERMINUS',
  ];

  const BOSS_NAMES = [
    'PRISM WARDEN',
    'AEGIS SERAPH',
    'CHRONO ARCHITECT',
    'SOLAR SOVEREIGN',
  ];

  // Crisp inline SVG icons (no external icon library or emojis)
  const UPGRADES = [
    {
      id: 'ricochet',
      name: 'Ricochet Lens',
      short: 'BANK',
      rarity: 'rare',
      maxStack: 3,
      desc: '+1 wall bounce on every dash and +45% bank-shot score bonus.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 18 10 6 15 16 20 8"></polyline><circle cx="10" cy="6" r="1.5" fill="currentColor"></circle><circle cx="15" cy="16" r="1.5" fill="currentColor"></circle></svg>',
      apply: (mods) => {
        mods.bounces += 1;
        mods.bankBonus += 0.45;
      },
    },
    {
      id: 'echo',
      name: 'Twin Echo',
      short: 'ECHO',
      rarity: 'apex',
      maxStack: 2,
      desc: 'Every dash leaves a ghost blade that re-slices your path shortly after.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19L15 5"></path><path d="M10 19L20 5" opacity="0.5"></path></svg>',
      apply: (mods) => {
        mods.echoes += 1;
      },
    },
    {
      id: 'arc',
      name: 'Arc Lightning',
      short: 'ARC',
      rarity: 'rare',
      maxStack: 3,
      desc: 'Shattered enemies discharge lightning to nearby foes (up to 240px).',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>',
      apply: (mods) => {
        mods.arcChains += 2;
        mods.arcRange += 30;
      },
    },
    {
      id: 'lance',
      name: 'Phase Lance',
      short: 'LANCE',
      rarity: 'common',
      maxStack: 3,
      desc: '+110 dash range and +24% wider slice corridor for effortless multikills.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="20" x2="19" y2="5"></line><polyline points="12 5 19 5 19 12"></polyline></svg>',
      apply: (mods) => {
        mods.dashLength += 110;
        mods.bladeRadius += 5.5;
      },
    },
    {
      id: 'magnet',
      name: 'Fever Magnet',
      short: 'MAG',
      rarity: 'common',
      maxStack: 3,
      desc: '+65% shard magnet pull and +1.0s longer combo decay window.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4v7a6 6 0 0 0 12 0V4"></path><line x1="6" y1="8" x2="9" y2="8"></line><line x1="15" y1="8" x2="18" y2="8"></line></svg>',
      apply: (mods) => {
        mods.magnetRadius += 120;
        mods.comboDuration += 1.0;
      },
    },
    {
      id: 'prism',
      name: 'Prism Split',
      short: 'SPLIT',
      rarity: 'rare',
      maxStack: 3,
      desc: 'Parries and 3+ multikills burst into golden homing seeker shards.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 21 19 3 19 12 3"></polygon><line x1="12" y1="3" x2="12" y2="19" opacity="0.5"></line></svg>',
      apply: (mods) => {
        mods.prismShards += 3;
      },
    },
    {
      id: 'chrono',
      name: 'Chrono Core',
      short: 'TIME',
      rarity: 'common',
      maxStack: 3,
      desc: 'Focus drains 32% slower, refills 45% faster, and dash recovers faster.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 16 14"></polyline></svg>',
      apply: (mods) => {
        mods.focusDrainMul *= 0.68;
        mods.focusRegenMul *= 1.45;
        mods.dashCooldownMul *= 0.78;
      },
    },
    {
      id: 'nova',
      name: 'Nova Capacitor',
      short: 'NOVA',
      rarity: 'common',
      maxStack: 3,
      desc: 'Kills charge Nova Blast 45% faster and widen blast radius by 25%.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"></path></svg>',
      apply: (mods) => {
        mods.novaGainMul *= 1.45;
        mods.novaRadius *= 1.25;
      },
    },
    {
      id: 'aegis',
      name: 'Aegis Plating',
      short: 'HP+',
      rarity: 'common',
      maxStack: 3,
      desc: 'Gain +1 maximum Integrity Shield and repair 1 shield immediately.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>',
      apply: (mods, player) => {
        player.maxHp += 1;
        player.hp = Math.min(player.maxHp, player.hp + 1);
      },
    },
    {
      id: 'overdrive',
      name: 'Glass Overdrive',
      short: 'SCORE',
      rarity: 'apex',
      maxStack: 3,
      desc: '+50% global score multiplier and +18% faster dash velocity.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4 14h6l-1 8 11-12h-7l0-8z" fill="currentColor" fill-opacity="0.2"></path></svg>',
      apply: (mods) => {
        mods.scoreMul += 0.5;
        mods.dashSpeedMul *= 1.18;
      },
    },
    {
      id: 'singularity',
      name: 'Singularity Land',
      short: 'PULL',
      rarity: 'rare',
      maxStack: 2,
      desc: 'Ending a dash creates a gravity pulse that pulls nearby enemies inward.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3" fill="currentColor"></circle><circle cx="12" cy="12" r="8" stroke-dasharray="3 3"></circle></svg>',
      apply: (mods) => {
        mods.landPull += 1;
      },
    },
    {
      id: 'volatile',
      name: 'Blast Resonance',
      short: 'BLAST',
      rarity: 'rare',
      maxStack: 2,
      desc: 'Volatile Cells explode 35% wider, and bank kills ignite a 30% chance mini-blast.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 14.5 9 22 9.5 16 14 18 21.5 12 17 6 21.5 8 14 2 9.5 9.5 9 12 2"></polygon></svg>',
      apply: (mods) => {
        mods.blastRadiusMul += 0.35;
        mods.bankBlastChance = Math.min(0.75, mods.bankBlastChance + 0.3);
      },
    },
    {
      id: 'graze',
      name: 'Slipstream',
      short: 'GRAZE',
      rarity: 'common',
      maxStack: 2,
      desc: 'Wider near-miss Graze halo, +100% graze score & Nova charge.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12c4-5 10-5 14 0s4 5 6 0"></path><path d="M2 17c4-4 10-4 14 0" opacity="0.55"></path></svg>',
      apply: (mods) => {
        mods.grazeRadius += 24;
        mods.grazeBonusMul += 1.0;
      },
    },
    {
      id: 'reaper',
      name: 'Chain Reaper',
      short: 'REAP',
      rarity: 'apex',
      maxStack: 1,
      desc: 'Slicing 3+ foes in one dash surges +20% Nova and refills combo timer.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20L19 5"></path><path d="M10 4c4 0 8 2 10 6"></path></svg>',
      apply: (mods) => {
        mods.reaper = true;
      },
    },
    {
      id: 'vampiric',
      name: 'Vampiric Chain',
      short: 'LEECH',
      rarity: 'apex',
      maxStack: 1,
      desc: 'Every 20-hit streak restores 1 shattered Integrity Shield automatically.',
      icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"></path></svg>',
      apply: (mods) => {
        mods.vampiric = true;
      },
    },
  ];

  const OVERCLOCK_CACHE = {
    id: 'overclock_cache',
    name: 'Overclock Cache',
    short: 'CORE+',
    rarity: 'apex',
    maxStack: 99,
    repeatable: true,
    desc: 'Repair 1 Shield, charge Nova to 100%, and gain +25% score multiplier.',
    icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 20 7 20 17 12 22 4 17 4 7 12 2"></polygon><circle cx="12" cy="12" r="3" fill="currentColor"></circle></svg>',
    apply: (mods, player) => {
      mods.scoreMul += 0.25;
      player.hp = Math.min(player.maxHp, player.hp + 1);
      player.nova = 100;
    },
  };

  // Rotating skill missions that award persistent Plasma Shards
  const MISSIONS = [
    { id: 'm_kills_20', label: 'Shatter 20 foes in one run', stat: 'kills', target: 20, reward: 45, singleRun: true },
    { id: 'm_combo_12', label: 'Hit a x12 chain', stat: 'maxCombo', target: 12, reward: 50, singleRun: true },
    { id: 'm_slice_3', label: 'Slice 3+ foes in one dash', stat: 'bestSlice', target: 3, reward: 45, singleRun: true },
    { id: 'm_banks_4', label: 'Score 4 wall-bank kills in a run', stat: 'banks', target: 4, reward: 55, singleRun: true },
    { id: 'm_parry_3', label: 'Parry 3 plasma orbs in a run', stat: 'parries', target: 3, reward: 60, singleRun: true },
    { id: 'm_graze_4', label: 'Trigger 4 close-call grazes', stat: 'grazes', target: 4, reward: 50, singleRun: true },
    { id: 'm_blast_2', label: 'Detonate 2 Volatile Cells', stat: 'blasts', target: 2, reward: 55, singleRun: true },
    { id: 'm_prism_1', label: 'Shatter a Golden Prism drone', stat: 'prisms', target: 1, reward: 60, singleRun: true },
    { id: 'm_wave_4', label: 'Reach Wave 4 in Arcade', stat: 'wave', target: 4, reward: 65, singleRun: true },
    { id: 'm_score_8k', label: 'Score 8,000 in a single run', stat: 'score', target: 8000, reward: 70, singleRun: true },
    { id: 'm_slice_5', label: 'Slice 5+ foes in one dash', stat: 'bestSlice', target: 5, reward: 95, singleRun: true },
    { id: 'm_combo_25', label: 'Enter OVERDRIVE (x25 chain)', stat: 'maxCombo', target: 25, reward: 110, singleRun: true },
  ];

  // Playable Kinetic Frames (balanced starter playstyles for huge replay value)
  const FRAMES = [
    {
      id: 'vanguard',
      name: 'VANGUARD',
      tag: 'BALANCED',
      desc: '3 Shields · Standard reach · Clean 1-bounce precision.',
      shardCost: 0,
      accent: '#22d3ee',
      hp: 3,
      apply: () => {},
    },
    {
      id: 'ricochet',
      name: 'PINBALL',
      tag: 'TRICKSHOT',
      desc: '3 Shields · Starts with +1 bounce & +35% bank bonus.',
      shardCost: 140,
      accent: '#ffd166',
      hp: 3,
      apply: (mods) => {
        mods.bounces += 1;
        mods.bankBonus += 0.35;
        mods.dashLength = 395;
      },
    },
    {
      id: 'phantom',
      name: 'PHANTOM',
      tag: 'GLASS BLADE',
      desc: '2 Shields · Starts with Twin Echo ghost blade & +16% speed.',
      shardCost: 220,
      accent: '#34d399',
      hp: 2,
      apply: (mods) => {
        mods.echoes += 1;
        mods.dashSpeedMul *= 1.16;
      },
    },
    {
      id: 'solaris',
      name: 'SOLARIS',
      tag: 'DEMOLITION',
      desc: '3 Shields · Starts with Blast Resonance & +25% Nova charge.',
      shardCost: 280,
      accent: '#ff6b4a',
      hp: 3,
      apply: (mods) => {
        mods.blastRadiusMul += 0.25;
        mods.bankBlastChance += 0.28;
        mods.novaGainMul *= 1.25;
      },
    },
  ];

  // Game-breaking Synergy Evolutions discovered by combining two upgrades in a run
  const SYNERGIES = [
    {
      id: 'thunder_bank',
      name: 'THUNDER BANK',
      requires: ['ricochet', 'arc'],
      color: '#67e8f9',
      desc: 'Every wall or bumper bounce zaps the 2 nearest foes with chain lightning.',
    },
    {
      id: 'echo_nova',
      name: 'ECHO NOVA',
      requires: ['echo', 'volatile'],
      color: '#ff6b4a',
      desc: 'Twin Echo ghost blades trigger mini-explosions on every slice.',
    },
    {
      id: 'gravity_prism',
      name: 'GRAVITY PRISM',
      requires: ['singularity', 'prism'],
      color: '#ffe066',
      desc: 'Ending a dash pulls foes in and launches 3 golden homing seekers.',
    },
    {
      id: 'phantom_reaper',
      name: 'PHASE REAPER',
      requires: ['chrono', 'reaper'],
      color: '#34d399',
      desc: 'Any 3+ slice grants a 1.6s Phase Shield of full invulnerability.',
    },
    {
      id: 'solar_overload',
      name: 'SOLAR OVERLOAD',
      requires: ['overdrive', 'nova'],
      color: '#ffd166',
      desc: 'Supernova fires a twin gold shockwave and surges +10 combo instantly.',
    },
  ];

  // Dynamic Arena Sectors with reflective Crystal Bumpers (normalized rx/ry coords)
  const SECTORS = [
    {
      id: 'core',
      name: 'OBSIDIAN CORE',
      minWave: 1,
      bumpers: [],
      bgTint: '#0d1527',
    },
    {
      id: 'pylons',
      name: 'TWIN PYLONS',
      minWave: 3,
      bumpers: [
        { rx: 0.2, ry: 0.5, r: 32 },
        { rx: 0.8, ry: 0.5, r: 32 },
      ],
      bgTint: '#0d1b2d',
    },
    {
      id: 'vault',
      name: 'PRISM VAULT',
      minWave: 6,
      bumpers: [
        { rx: 0.26, ry: 0.3, r: 26 },
        { rx: 0.74, ry: 0.3, r: 26 },
        { rx: 0.26, ry: 0.7, r: 26 },
        { rx: 0.74, ry: 0.7, r: 26 },
      ],
      bgTint: '#111a2e',
    },
    {
      id: 'sanctum',
      name: 'SOLAR SANCTUM',
      minWave: 9,
      bumpers: [
        { rx: 0.5, ry: 0.5, r: 34 },
        { rx: 0.22, ry: 0.28, r: 24 },
        { rx: 0.78, ry: 0.28, r: 24 },
        { rx: 0.22, ry: 0.72, r: 24 },
        { rx: 0.78, ry: 0.72, r: 24 },
      ],
      bgTint: '#171729',
    },
  ];

  const COLORS = {
    bg: '#060911',
    drifter: '#ff5470',
    lancer: '#ff9f1c',
    splitter: '#a855f7',
    shard: '#c084fc',
    sentinel: '#f43f5e',
    shielder: '#7dd3fc',
    volatile: '#ff6b4a',
    prism: '#ffe066',
    bumper: '#38bdf8',
    boss: '#ff4d6d',
    orb: '#ffd166',
    seeker: '#fde047',
    emerald: '#34d399',
  };

  function getRank(score) {
    let rank = RANKS[0].name;
    for (let i = 0; i < RANKS.length; i++) {
      if (score >= RANKS[i].min) rank = RANKS[i].name;
    }
    return rank;
  }

  function getNextRank(score) {
    for (let i = 0; i < RANKS.length; i++) {
      if (score < RANKS[i].min) return RANKS[i];
    }
    return null;
  }

  function getComboTier(combo) {
    for (let i = 0; i < COMBO_TIERS.length; i++) {
      if (combo >= COMBO_TIERS[i].min) return COMBO_TIERS[i];
    }
    return COMBO_TIERS[COMBO_TIERS.length - 1];
  }

  function getPalette(id) {
    return PALETTES.find((p) => p.id === id) || PALETTES[0];
  }

  function getTrail(id) {
    return TRAILS.find((t) => t.id === id) || TRAILS[0];
  }

  function getFrame(id) {
    return FRAMES.find((f) => f.id === id) || FRAMES[0];
  }

  function getSectorForWave(wave) {
    let sector = SECTORS[0];
    for (let i = 0; i < SECTORS.length; i++) {
      if (wave >= SECTORS[i].minWave) sector = SECTORS[i];
    }
    return sector;
  }

  function getSectorForFrenzy(elapsed) {
    if (elapsed >= 35) return SECTORS[2];
    if (elapsed >= 15) return SECTORS[1];
    return SECTORS[0];
  }

  function getDailyDateKey(dateObj = new Date()) {
    const y = dateObj.getUTCFullYear();
    const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getDailyNumber(dateObj = new Date()) {
    const epoch = Date.UTC(2026, 0, 1);
    const today = Date.UTC(dateObj.getUTCFullYear(), dateObj.getUTCMonth(), dateObj.getUTCDate());
    return Math.max(1, Math.floor((today - epoch) / 86400000) + 1);
  }

  function createSeededRng(seedStr) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    let a = h >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  global.SLConfig = {
    PALETTES,
    TRAILS,
    FRAMES,
    SYNERGIES,
    SECTORS,
    COMBO_TIERS,
    RANKS,
    WAVE_TITLES,
    BOSS_NAMES,
    UPGRADES,
    OVERCLOCK_CACHE,
    MISSIONS,
    COLORS,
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
  };
})(window);
