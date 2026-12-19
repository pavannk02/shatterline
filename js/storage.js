/* SHATTERLINE — Safe localStorage Persistence */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'shatterline_save_v1';

  const DEFAULT_SAVE = {
    bestArcade: 0,
    bestFrenzy: 0,
    bestScore: 0,
    maxCombo: 1,
    bestSlice: 0,
    maxWave: 1,
    totalKills: 0,
    paletteId: 'cyan',
    muted: false,
    mode: 'arcade',
  };

  function load() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SAVE };
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_SAVE, ...parsed };
    } catch (_) {
      return { ...DEFAULT_SAVE };
    }
  }

  function save(data) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {
      // Ignore storage quota or sandbox errors cleanly
    }
  }

  function getUnlockedPaletteIds(stats) {
    return global.SLConfig.PALETTES.filter((p) => p.unlockCheck(stats)).map((p) => p.id);
  }

  function recordRun(currentSave, summary) {
    const beforeUnlocked = new Set(getUnlockedPaletteIds(currentSave));
    const modeKey = summary.mode === 'frenzy' ? 'bestFrenzy' : 'bestArcade';
    const prevModeBest = currentSave[modeKey] || 0;
    const isNewBest = summary.score > prevModeBest && summary.score > 0;

    if (summary.score > prevModeBest) currentSave[modeKey] = summary.score;
    currentSave.bestScore = Math.max(currentSave.bestArcade || 0, currentSave.bestFrenzy || 0);
    currentSave.maxCombo = Math.max(currentSave.maxCombo || 1, summary.maxCombo || 1);
    currentSave.bestSlice = Math.max(currentSave.bestSlice || 0, summary.bestSlice || 0);
    currentSave.maxWave = Math.max(currentSave.maxWave || 1, summary.wave || 1);
    currentSave.totalKills = (currentSave.totalKills || 0) + (summary.kills || 0);

    const afterUnlocked = getUnlockedPaletteIds(currentSave);
    const newlyUnlocked = afterUnlocked
      .filter((id) => !beforeUnlocked.has(id))
      .map((id) => global.SLConfig.getPalette(id));

    save(currentSave);

    return {
      isNewBest,
      modeBest: currentSave[modeKey],
      newlyUnlocked,
    };
  }

  global.SLStorage = {
    load,
    save,
    getUnlockedPaletteIds,
    recordRun,
  };
})(window);
