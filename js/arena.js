/* AetherLoom v1.0.0 — Build 20261207_1140 | Last Modified: 2026-12-07 11:40 HKT | File: js/arena.js | Author: Ronan Sterling-Kwan (15), Kai Lindqvist (17) & Priya Nair (18) | AL-1203: Non-Violent Drop-In Competitive Arenas (Sky-Drift Race & 90s Loom-Build Speed Duel) */
(function (global) {
  'use strict';

  const RACE_CHECKPOINTS_TOTAL = 5;
  const DUEL_DURATION_SEC = 90;
  const DUEL_THEMES = Object.freeze(['Solar Archway', 'Floating Tea Garden', 'Origami Lighthouse']);

  let activeMode = null;
  let raceCheckpointsHit = 0;
  let raceStartMs = 0;
  let bestRaceSplitMs = null;
  let duelTheme = DUEL_THEMES[0];
  let duelVotesCount = 0;

  function startSkyDriftRace(nowMs = Date.now()) {
    activeMode = 'sky_drift_race';
    raceCheckpointsHit = 0;
    raceStartMs = Number(nowMs) || Date.now();
    return {
      ok: true,
      mode: activeMode,
      totalCheckpoints: RACE_CHECKPOINTS_TOTAL,
      nonViolent: true,
      zeroPii: true,
    };
  }

  function hitRaceCheckpoint(nowMs = Date.now()) {
    if (activeMode !== 'sky_drift_race') {
      return { ok: false, reason: 'RACE_NOT_ACTIVE' };
    }
    raceCheckpointsHit += 1;
    const splitMs = Math.max(100, (Number(nowMs) || Date.now()) - raceStartMs);
    if (raceCheckpointsHit >= RACE_CHECKPOINTS_TOTAL) {
      if (bestRaceSplitMs === null || splitMs < bestRaceSplitMs) bestRaceSplitMs = splitMs;
      activeMode = null;
      if (global.AetherState && typeof global.AetherState.awardAetherThread === 'function') {
        global.AetherState.awardAetherThread(80, 'arena_sky_drift_race');
      }
      return {
        ok: true,
        finished: true,
        splitMs,
        bestRaceSplitMs,
        threadAwarded: 80,
        zeroPayToWin: true,
        zeroPii: true,
      };
    }
    return {
      ok: true,
      finished: false,
      checkpointsHit: raceCheckpointsHit,
      totalCheckpoints: RACE_CHECKPOINTS_TOTAL,
      splitMs,
    };
  }

  function startBuildDuel(themeIndex = 0) {
    activeMode = 'loom_build_duel';
    duelTheme = DUEL_THEMES[Math.abs(Math.floor(Number(themeIndex) || 0)) % DUEL_THEMES.length];
    duelVotesCount = 0;
    return {
      ok: true,
      mode: activeMode,
      theme: duelTheme,
      durationSec: DUEL_DURATION_SEC,
      nonViolent: true,
      zeroPii: true,
    };
  }

  function submitBuildDuelVote() {
    if (activeMode !== 'loom_build_duel') return { ok: false, reason: 'DUEL_NOT_ACTIVE' };
    duelVotesCount += 1;
    return { ok: true, duelVotesCount, theme: duelTheme, deterministicVote: true, zeroPii: true };
  }

  function finishArenaMatch() {
    const prev = activeMode;
    activeMode = null;
    if (prev === 'loom_build_duel' && global.AetherState && typeof global.AetherState.awardAetherThread === 'function') {
      global.AetherState.awardAetherThread(65, 'arena_loom_build_duel');
      return { ok: true, finishedMode: prev, duelVotesCount, threadAwarded: 65, zeroPayToWin: true };
    }
    return { ok: true, finishedMode: prev, threadAwarded: 0 };
  }

  function getArenaStatus() {
    return {
      activeMode,
      raceCheckpointsHit,
      raceTotal: RACE_CHECKPOINTS_TOTAL,
      bestRaceSplitMs,
      duelTheme,
      duelDurationSec: DUEL_DURATION_SEC,
      duelVotesCount,
      nonViolent: true,
      zeroPii: true,
    };
  }

  global.AetherArena = Object.freeze({
    RACE_CHECKPOINTS_TOTAL,
    DUEL_DURATION_SEC,
    DUEL_THEMES,
    startSkyDriftRace,
    hitRaceCheckpoint,
    startBuildDuel,
    submitBuildDuelVote,
    finishArenaMatch,
    getArenaStatus,
  });
})(typeof window !== 'undefined' ? window : globalThis);
