/* SHATTERLINE — Configuration, Palettes, Ranks & Upgrade Pool */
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
      unlockDesc: 'Default Blade',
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
      unlockDesc: 'Reach 5,000 score',
      unlockCheck: (stats) => stats.bestScore >= 5000,
    },
    {
      id: 'sakura',
      name: 'SAKURA GLASS',
      accent: '#fb7185',
      accentRgb: '251, 113, 133',
      secondary: '#f0abfc',
      secondaryRgb: '240, 171, 252',
      trail: '#fda4af',
      core: '#fff1f2',
      unlockDesc: 'Hit a x15 chain',
      unlockCheck: (stats) => stats.maxCombo >= 15,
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
      unlockDesc: 'Slice 4+ in one dash',
      unlockCheck: (stats) => stats.bestSlice >= 4,
    },
    {
      id: 'sovereign',
      name: 'OBSIDIAN GOLD',
      accent: '#ffd166',
      accentRgb: '255, 209, 102',
      secondary: '#a855f7',
      secondaryRgb: '168, 85, 247',
      trail: '#fde68a',
      core: '#fffdf2',
      unlockDesc: 'Reach 25,000 score',
      unlockCheck: (stats) => stats.bestScore >= 25000,
    },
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
    'APEX WARDEN',
    'SHATTERSTORM',
    'TERMINUS',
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
      desc: 'Shattered enemies discharge lightning to nearby foes (up to 180px).',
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
      desc: '+65% shard magnet pull and +35% longer combo decay window.',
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
      desc: 'Parries and 3+ multikills burst into 3 golden homing seeker shards.',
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
      desc: 'Focus drains 35% slower, refills 50% faster, and dash recovers faster.',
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

  const COLORS = {
    bg: '#060911',
    drifter: '#ff5470',
    lancer: '#ff9f1c',
    splitter: '#a855f7',
    shard: '#c084fc',
    sentinel: '#f43f5e',
    shielder: '#7dd3fc',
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

  function getPalette(id) {
    return PALETTES.find((p) => p.id === id) || PALETTES[0];
  }

  global.SLConfig = {
    PALETTES,
    RANKS,
    WAVE_TITLES,
    UPGRADES,
    COLORS,
    getRank,
    getPalette,
  };
})(window);
