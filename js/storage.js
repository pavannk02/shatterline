/* SHATTERLINE — Safe localStorage Persistence, Progression & Leaderboards */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'shatterline_save_v1';

  const DEFAULT_SAVE = {
    bestArcade: 0,
    bestFrenzy: 0,
    bestDaily: 0,
    bestDailyDate: '',
    bestScore: 0,
    maxCombo: 1,
    bestSlice: 0,
    maxWave: 1,
    totalKills: 0,
    totalRuns: 0,
    shards: 0,
    dailyStreak: 0,
    lastDailyDate: '',
    paletteId: 'cyan',
    trailId: 'plasma',
    frameId: 'vanguard',
    purchasedPalettes: ['cyan'],
    unlockedTrails: ['plasma'],
    unlockedFrames: ['vanguard'],
    discoveredSynergies: [],
    activeMissionIds: [],
    missionSeedIdx: 0,
    missionsCleared: 0,
    topScores: {
      arcade: [],
      frenzy: [],
      daily: [],
    },
    settings: {
      reducedShake: false,
      lowFlash: false,
      showHints: true,
    },
    muted: false,
    mode: 'arcade',
  };

  function ensureMissions(save) {
    const allMissions = global.SLConfig.MISSIONS;
    if (!Array.isArray(save.activeMissionIds)) save.activeMissionIds = [];
    save.activeMissionIds = save.activeMissionIds.filter((id) =>
      allMissions.some((m) => m.id === id)
    );
    while (save.activeMissionIds.length < 3) {
      const idx = save.missionSeedIdx % allMissions.length;
      const candidate = allMissions[idx].id;
      save.missionSeedIdx += 1;
      if (!save.activeMissionIds.includes(candidate)) {
        save.activeMissionIds.push(candidate);
      }
    }
  }

  function load() {
    let data = {
      ...DEFAULT_SAVE,
      topScores: { arcade: [], frenzy: [], daily: [] },
      settings: { ...DEFAULT_SAVE.settings },
      purchasedPalettes: ['cyan'],
      unlockedTrails: ['plasma'],
      unlockedFrames: ['vanguard'],
      discoveredSynergies: [],
      activeMissionIds: [],
    };
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        data = {
          ...data,
          ...parsed,
          topScores: {
            arcade: Array.isArray(parsed?.topScores?.arcade) ? parsed.topScores.arcade : [],
            frenzy: Array.isArray(parsed?.topScores?.frenzy) ? parsed.topScores.frenzy : [],
            daily: Array.isArray(parsed?.topScores?.daily) ? parsed.topScores.daily : [],
          },
          settings: {
            ...DEFAULT_SAVE.settings,
            ...(parsed?.settings || {}),
          },
          purchasedPalettes: Array.isArray(parsed?.purchasedPalettes)
            ? parsed.purchasedPalettes
            : ['cyan'],
          unlockedTrails: Array.isArray(parsed?.unlockedTrails)
            ? parsed.unlockedTrails
            : ['plasma'],
          unlockedFrames: Array.isArray(parsed?.unlockedFrames)
            ? parsed.unlockedFrames
            : ['vanguard'],
          discoveredSynergies: Array.isArray(parsed?.discoveredSynergies)
            ? parsed.discoveredSynergies
            : [],
          activeMissionIds: Array.isArray(parsed?.activeMissionIds)
            ? parsed.activeMissionIds
            : [],
        };
      }
    } catch (_) {
      // Ignore storage quota or sandbox errors cleanly
    }

    // Reset daily best automatically if UTC date changed
    const today = global.SLConfig.getDailyDateKey();
    if (data.bestDailyDate !== today) {
      data.bestDaily = 0;
      data.bestDailyDate = today;
    }

    ensureMissions(data);
    return data;
  }

  function save(data) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {
      // Ignore storage quota or sandbox errors cleanly
    }
  }

  function getUnlockedPaletteIds(stats) {
    const bought = new Set(stats.purchasedPalettes || ['cyan']);
    return global.SLConfig.PALETTES.filter(
      (p) => p.unlockCheck(stats) || bought.has(p.id)
    ).map((p) => p.id);
  }

  function getNextPaletteProgress(stats) {
    const unlocked = new Set(getUnlockedPaletteIds(stats));
    let bestCandidate = null;
    let bestPct = -1;
    for (const p of global.SLConfig.PALETTES) {
      if (unlocked.has(p.id)) continue;
      const prog = p.progressStat(stats);
      const pct = prog.target > 0 ? Math.min(0.99, prog.current / prog.target) : 0;
      if (pct > bestPct) {
        bestPct = pct;
        bestCandidate = {
          palette: p,
          current: prog.current,
          target: prog.target,
          label: prog.label,
          pct,
        };
      }
    }
    return bestCandidate;
  }

  function getActiveMissions(stats) {
    ensureMissions(stats);
    return stats.activeMissionIds
      .map((id) => global.SLConfig.MISSIONS.find((m) => m.id === id))
      .filter(Boolean);
  }

  function unlockPaletteWithShards(currentSave, paletteId) {
    const palette = global.SLConfig.getPalette(paletteId);
    if (!palette || palette.id !== paletteId) return false;
    const unlocked = new Set(getUnlockedPaletteIds(currentSave));
    if (unlocked.has(paletteId)) return true;
    if ((currentSave.shards || 0) < palette.shardCost) return false;
    currentSave.shards -= palette.shardCost;
    if (!currentSave.purchasedPalettes.includes(paletteId)) {
      currentSave.purchasedPalettes.push(paletteId);
    }
    save(currentSave);
    return true;
  }

  function unlockTrailWithShards(currentSave, trailId) {
    const trail = global.SLConfig.getTrail(trailId);
    if (!trail || trail.id !== trailId) return false;
    if (currentSave.unlockedTrails.includes(trailId)) return true;
    if ((currentSave.shards || 0) < trail.shardCost) return false;
    currentSave.shards -= trail.shardCost;
    currentSave.unlockedTrails.push(trailId);
    save(currentSave);
    return true;
  }

  function _prevUtcDateKey(dateKey) {
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() - 1);
    return global.SLConfig.getDailyDateKey(dt);
  }

  function computeMissionStatValue(summary, statKey) {
    return Number(summary[statKey] || 0);
  }

  function recordRun(currentSave, summary) {
    const today = global.SLConfig.getDailyDateKey();
    if (currentSave.bestDailyDate !== today) {
      currentSave.bestDaily = 0;
      currentSave.bestDailyDate = today;
    }

    const beforeUnlocked = new Set(getUnlockedPaletteIds(currentSave));
    const modeKey =
      summary.mode === 'frenzy'
        ? 'bestFrenzy'
        : summary.mode === 'daily'
          ? 'bestDaily'
          : 'bestArcade';

    const prevModeBest = currentSave[modeKey] || 0;
    const isNewBest = summary.score > prevModeBest && summary.score > 0;
    const percentOfBest = prevModeBest > 0 ? Math.round((summary.score / prevModeBest) * 100) : 100;

    if (summary.score > prevModeBest) currentSave[modeKey] = summary.score;
    currentSave.bestScore = Math.max(
      currentSave.bestArcade || 0,
      currentSave.bestFrenzy || 0,
      currentSave.bestDaily || 0,
      currentSave.bestScore || 0
    );
    currentSave.maxCombo = Math.max(currentSave.maxCombo || 1, summary.maxCombo || 1);
    currentSave.bestSlice = Math.max(currentSave.bestSlice || 0, summary.bestSlice || 0);
    currentSave.maxWave = Math.max(currentSave.maxWave || 1, summary.wave || 1);
    currentSave.totalKills = (currentSave.totalKills || 0) + (summary.kills || 0);
    currentSave.totalRuns = (currentSave.totalRuns || 0) + 1;

    const didEarnProgress = (summary.kills || 0) > 0 || (summary.score || 0) > 0;

    // Daily streak tracking (requires actually playing the run)
    let streakUpdated = false;
    if (summary.mode === 'daily' && didEarnProgress) {
      if (currentSave.lastDailyDate !== today) {
        const yesterday = _prevUtcDateKey(today);
        if (currentSave.lastDailyDate === yesterday) {
          currentSave.dailyStreak = (currentSave.dailyStreak || 0) + 1;
        } else {
          currentSave.dailyStreak = 1;
        }
        currentSave.lastDailyDate = today;
        streakUpdated = true;
      }
    }

    // Check active missions
    const active = getActiveMissions(currentSave);
    const completedMissions = [];
    let missionShardBonus = 0;
    active.forEach((m) => {
      const val = computeMissionStatValue(summary, m.stat);
      if (val >= m.target) {
        completedMissions.push(m);
        missionShardBonus += m.reward;
        currentSave.activeMissionIds = currentSave.activeMissionIds.filter((id) => id !== m.id);
        currentSave.missionsCleared = (currentSave.missionsCleared || 0) + 1;
      }
    });
    ensureMissions(currentSave);

    // Base Plasma Shards earned from run performance
    const runShards = didEarnProgress
      ? Math.max(
          5,
          Math.floor(summary.kills * 1.2) +
            Math.floor(summary.score / 420) +
            (summary.parries || 0) * 2 +
            (summary.banks || 0) * 2 +
            (summary.prisms || 0) * 8
        ) +
        (isNewBest && prevModeBest > 0 ? 15 : 0) +
        (streakUpdated ? 20 : 0)
      : 0;

    const totalShardsEarned = runShards + missionShardBonus;
    currentSave.shards = (currentSave.shards || 0) + totalShardsEarned;

    // Save local Top-5 Leaderboard entry for this mode
    const lbKey = summary.mode === 'frenzy' ? 'frenzy' : summary.mode === 'daily' ? 'daily' : 'arcade';
    if (summary.score > 0) {
      const list = Array.isArray(currentSave.topScores[lbKey]) ? currentSave.topScores[lbKey] : [];
      list.push({
        score: summary.score,
        wave: summary.wave || 1,
        maxCombo: summary.maxCombo || 1,
        date: today,
      });
      list.sort((a, b) => b.score - a.score);
      currentSave.topScores[lbKey] = list.slice(0, 5);
    }

    const afterUnlocked = getUnlockedPaletteIds(currentSave);
    const newlyUnlocked = afterUnlocked
      .filter((id) => !beforeUnlocked.has(id))
      .map((id) => global.SLConfig.getPalette(id));

    save(currentSave);

    return {
      isNewBest,
      prevModeBest,
      percentOfBest,
      modeBest: currentSave[modeKey],
      newlyUnlocked,
      runShards,
      missionShardBonus,
      totalShardsEarned,
      completedMissions,
      streakUpdated,
      nextUnlock: getNextPaletteProgress(currentSave),
      topScores: currentSave.topScores[lbKey] || [],
    };
  }

  function unlockFrameWithShards(currentSave, frameId) {
    const frame = global.SLConfig.getFrame(frameId);
    if (!frame || frame.id !== frameId) return false;
    if (!Array.isArray(currentSave.unlockedFrames)) currentSave.unlockedFrames = ['vanguard'];
    if (currentSave.unlockedFrames.includes(frameId)) return true;
    if ((currentSave.shards || 0) < frame.shardCost) return false;
    currentSave.shards -= frame.shardCost;
    currentSave.unlockedFrames.push(frameId);
    save(currentSave);
    return true;
  }

  function markSynergyDiscovered(currentSave, synergyId) {
    if (!Array.isArray(currentSave.discoveredSynergies)) currentSave.discoveredSynergies = [];
    if (currentSave.discoveredSynergies.includes(synergyId)) return false;
    currentSave.discoveredSynergies.push(synergyId);
    save(currentSave);
    return true;
  }

  function addBonusShards(currentSave, amount) {
    if (!amount || amount <= 0) return;
    currentSave.shards = (currentSave.shards || 0) + Math.floor(amount);
    save(currentSave);
  }

  global.SLStorage = {
    load,
    save,
    getUnlockedPaletteIds,
    getNextPaletteProgress,
    getActiveMissions,
    unlockPaletteWithShards,
    unlockTrailWithShards,
    unlockFrameWithShards,
    markSynergyDiscovered,
    recordRun,
    addBonusShards,
  };
})(window);
