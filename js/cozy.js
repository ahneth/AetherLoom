/* AetherLoom v1.2.1 — Build 20261212_0005 | Last Modified: 2026-12-12 00:05 HKT | File: js/cozy.js | Author: Aria Vance-Sato (14), Elena Park (16) & Kai Lindqvist (17) | AL-120-04: Zero-Grind Cozy Discovery Loop (No-FOMO Creative Prompts & Architectural Unlocks) */
(function (global) {
  'use strict';

  const COZY_STORAGE_KEY = 'aetherloom_cozy_discovery_v1';

  const PROMPTS = Object.freeze([
    Object.freeze({
      id: 'light_beacons',
      title: 'Light 3 Sky Beacons',
      target: 3,
      unlockKey: 'sunburst_gazebo',
      unlockLabel: '☀️ Sunburst Gazebo',
    }),
    Object.freeze({
      id: 'rest_bench',
      title: 'Sit & Rest on a Solar Bench',
      target: 1,
      unlockKey: 'cloud_hammock',
      unlockLabel: '☁️ Cloud Hammock',
    }),
    Object.freeze({
      id: 'chime_melody',
      title: 'Play a 3-Note Wind Chime Melody',
      target: 3,
      unlockKey: 'crystal_pergola',
      unlockLabel: '💎 Crystal Pergola',
    }),
  ]);

  const progress = {
    light_beacons: 0,
    rest_bench: 0,
    chime_melody: 0,
  };
  const unlockedPieces = [];

  function persistCozy() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(COZY_STORAGE_KEY, JSON.stringify({ progress, unlockedPieces }));
      }
    } catch (_e) {}
  }

  function hydrateCozy() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(COZY_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.progress) {
            PROMPTS.forEach((p) => {
              const v = Number(parsed.progress[p.id] || 0);
              progress[p.id] = Math.max(0, Math.min(p.target, Math.floor(v)));
            });
          }
          if (parsed && Array.isArray(parsed.unlockedPieces)) {
            parsed.unlockedPieces.forEach((k) => {
              if (PROMPTS.some((p) => p.unlockKey === k) && unlockedPieces.indexOf(k) === -1) {
                unlockedPieces.push(k);
              }
            });
          }
        }
      }
    } catch (_e) {}
  }

  function recordCozyEvent(promptId, amount = 1) {
    const prompt = PROMPTS.find((p) => p.id === promptId);
    if (!prompt) return { ok: false, reason: 'UNKNOWN_PROMPT' };
    const before = progress[prompt.id] || 0;
    const after = Math.min(prompt.target, before + Math.max(1, Number(amount || 1)));
    progress[prompt.id] = after;
    let newlyUnlocked = null;
    if (after >= prompt.target && unlockedPieces.indexOf(prompt.unlockKey) === -1) {
      unlockedPieces.push(prompt.unlockKey);
      newlyUnlocked = prompt.unlockLabel;
    }
    persistCozy();
    return {
      ok: true,
      promptId: prompt.id,
      count: after,
      target: prompt.target,
      completed: after >= prompt.target,
      newlyUnlocked,
      unlockedCount: unlockedPieces.length,
      zeroPii: true,
      zeroRng: true,
    };
  }

  function getCozySummary() {
    const items = PROMPTS.map((p) => ({
      id: p.id,
      title: p.title,
      count: progress[p.id] || 0,
      target: p.target,
      completed: (progress[p.id] || 0) >= p.target,
      unlockKey: p.unlockKey,
      unlockLabel: p.unlockLabel,
    }));
    const completedCount = items.filter((i) => i.completed).length;
    return {
      items,
      completedCount,
      totalPrompts: PROMPTS.length,
      unlockedPieces: unlockedPieces.slice(),
      zeroGrind: true,
      zeroLootBoxes: true,
      zeroPii: true,
    };
  }

  function resetCozy() {
    PROMPTS.forEach((p) => { progress[p.id] = 0; });
    unlockedPieces.length = 0;
    persistCozy();
    return { ok: true };
  }

  hydrateCozy();

  global.AetherCozy = Object.freeze({
    PROMPTS,
    recordCozyEvent,
    getCozySummary,
    resetCozy,
  });
})(typeof window !== 'undefined' ? window : globalThis);
