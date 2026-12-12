/* AetherLoom v1.2.2 — Build 20261212_1140 | Last Modified: 2026-12-12 11:40 HKT | File: js/wildlife.js | Author: Aria Vance-Sato (14), Elena Park (16), Kai Lindqvist (17) & Priya Nair (18) | AL-122-01 Living Sky-Wildlife (Day Butterflies, Starlight Fireflies, Pettable Sky-Birds) & AL-122-03 Thermal Wind Updrafts */
(function (global) {
  'use strict';

  // AL-122-01: 6 Deterministic Day Butterflies drifting near Solarpunk flowerbeds (Dawn/Noon/Golden Hour)
  const DAY_BUTTERFLIES = Object.freeze([
    { id: 'BF_1', homeX: -7.5, homeY: 1.6, homeZ: 5.5, radius: 2.8, speed: 0.95, phase: 0.2, wingColor: '#fbbf24', accent: '#fef08a' },
    { id: 'BF_2', homeX: 8.2, homeY: 1.9, homeZ: 4.8, radius: 3.1, speed: 0.82, phase: 1.4, wingColor: '#38bdf8', accent: '#e0f2fe' },
    { id: 'BF_3', homeX: -6.0, homeY: 1.7, homeZ: -6.5, radius: 2.5, speed: 1.05, phase: 2.6, wingColor: '#f472b6', accent: '#fce7f3' },
    { id: 'BF_4', homeX: 9.0, homeY: 2.1, homeZ: -5.5, radius: 2.9, speed: 0.88, phase: 3.8, wingColor: '#34d399', accent: '#d1fae5' },
    { id: 'BF_5', homeX: 25.0, homeY: 8.8, homeZ: -20.0, radius: 3.2, speed: 0.90, phase: 4.5, wingColor: '#facc15', accent: '#fef9c3' },
    { id: 'BF_6', homeX: 0.0, homeY: 13.8, homeZ: -46.0, radius: 3.4, speed: 0.78, phase: 5.3, wingColor: '#c084fc', accent: '#f3e8ff' },
  ]);

  // AL-122-01: 12 Deterministic Glowing Fireflies auto-spawning in Starlight mode
  const STARLIGHT_FIREFLIES = Object.freeze([
    { id: 'FF_1', homeX: -6.0, homeY: 1.8, homeZ: 7.0, radius: 2.4, speed: 0.65, phase: 0.0 },
    { id: 'FF_2', homeX: -2.0, homeY: 2.3, homeZ: 4.0, radius: 2.1, speed: 0.72, phase: 0.7 },
    { id: 'FF_3', homeX: 4.5, homeY: 1.9, homeZ: 6.5, radius: 2.6, speed: 0.58, phase: 1.3 },
    { id: 'FF_4', homeX: 9.5, homeY: 2.5, homeZ: 1.5, radius: 2.2, speed: 0.80, phase: 2.0 },
    { id: 'FF_5', homeX: -9.0, homeY: 2.2, homeZ: -3.5, radius: 2.5, speed: 0.61, phase: 2.8 },
    { id: 'FF_6', homeX: 3.0, homeY: 2.6, homeZ: -8.0, radius: 2.8, speed: 0.69, phase: 3.4 },
    { id: 'FF_7', homeX: -12.0, homeY: 3.2, homeZ: -12.0, radius: 2.3, speed: 0.75, phase: 4.1 },
    { id: 'FF_8', homeX: 13.0, homeY: 3.8, homeZ: -11.0, radius: 2.7, speed: 0.64, phase: 4.9 },
    { id: 'FF_9', homeX: -22.0, homeY: 6.8, homeZ: -25.0, radius: 3.0, speed: 0.55, phase: 5.5 },
    { id: 'FF_10', homeX: 25.0, homeY: 8.8, homeZ: -21.0, radius: 3.0, speed: 0.60, phase: 1.9 },
    { id: 'FF_11', homeX: -4.0, homeY: 13.6, homeZ: -47.0, radius: 3.2, speed: 0.66, phase: 2.4 },
    { id: 'FF_12', homeX: 5.0, homeY: 14.0, homeZ: -49.0, radius: 3.2, speed: 0.71, phase: 3.7 },
  ]);

  // AL-122-01: 3 Friendly Pettable Solarpunk Sky-Birds
  const skyBirds = [
    { id: 'BIRD_PIP', name: 'Pip the Sunfinch', x: -3.5, y: 0.35, z: 6.2, bodyColor: '#fbbf24', wingColor: '#f59e0b', hopUntilMs: 0, heartUntilMs: 0, petCount: 0 },
    { id: 'BIRD_LUMI', name: 'Lumi the Origami Wren', x: 4.8, y: 0.35, z: 5.2, bodyColor: '#38bdf8', wingColor: '#0284c7', hopUntilMs: 0, heartUntilMs: 0, petCount: 0 },
    { id: 'BIRD_SOL', name: 'Sol the Breeze Dove', x: 1.2, y: 0.35, z: -5.5, bodyColor: '#f8fafc', wingColor: '#94a3b8', hopUntilMs: 0, heartUntilMs: 0, petCount: 0 },
  ];

  // AL-122-03: 3 Luminous Thermal Wind Updrafts connecting lower and upper sky-island terraces
  const THERMAL_UPDRAFTS = Object.freeze([
    { id: 'UPDRAFT_WEST_SPIRE', name: 'West Wind Updraft', x: -13.0, baseY: 0.0, topY: 7.5, z: -13.0, radius: 3.5, liftSpeed: 8.8, color: '#38bdf8' },
    { id: 'UPDRAFT_EAST_PRISM', name: 'East Prism Updraft', x: 14.0, baseY: 0.0, topY: 9.5, z: -12.0, radius: 3.5, liftSpeed: 9.2, color: '#34d399' },
    { id: 'UPDRAFT_CLOUD_RISE', name: 'Sanctuary Thermal', x: -8.5, baseY: 5.0, topY: 14.8, z: -36.0, radius: 3.8, liftSpeed: 9.5, color: '#c084fc' },
  ]);

  let totalPets = 0;
  let lastUpdraftId = null;
  let updraftTriggers = 0;

  function getActiveMoodKey() {
    if (global.AetherAtmosphere && typeof global.AetherAtmosphere.getAtmosphereState === 'function') {
      return global.AetherAtmosphere.getAtmosphereState().moodKey || 'noon';
    }
    return 'noon';
  }

  function isFireflyMood(moodKey) {
    const clean = String(moodKey || getActiveMoodKey()).toLowerCase();
    return clean === 'starlight';
  }

  function isButterflyMood(moodKey) {
    const clean = String(moodKey || getActiveMoodKey()).toLowerCase();
    return clean === 'dawn' || clean === 'noon' || clean === 'golden_hour';
  }

  function getButterflyPositions(timeSec = 0, moodKey = null) {
    const m = moodKey || getActiveMoodKey();
    if (!isButterflyMood(m)) return [];
    const t = Number(timeSec || 0);
    return DAY_BUTTERFLIES.map((bf) => {
      const a = t * bf.speed + bf.phase;
      return {
        id: bf.id,
        x: bf.homeX + Math.cos(a) * bf.radius,
        y: bf.homeY + Math.sin(a * 2.1) * 0.55,
        z: bf.homeZ + Math.sin(a * 0.85) * bf.radius,
        flap: Math.abs(Math.sin(t * 11.0 + bf.phase)),
        wingColor: bf.wingColor,
        accent: bf.accent,
      };
    });
  }

  function getFireflyPositions(timeSec = 0, moodKey = null) {
    const m = moodKey || getActiveMoodKey();
    if (!isFireflyMood(m)) return [];
    const t = Number(timeSec || 0);
    return STARLIGHT_FIREFLIES.map((ff) => {
      const a = t * ff.speed + ff.phase;
      return {
        id: ff.id,
        x: ff.homeX + Math.sin(a) * ff.radius,
        y: ff.homeY + Math.cos(a * 1.4) * 0.65,
        z: ff.homeZ + Math.cos(a * 0.9) * ff.radius,
        glow: 0.45 + 0.55 * Math.abs(Math.sin(t * 2.4 + ff.phase)),
      };
    });
  }

  function getSkyBirds(nowMs = Date.now()) {
    const t = Number(nowMs || Date.now());
    return skyBirds.map((b) => {
      const hopping = t < b.hopUntilMs;
      const heartActive = t < b.heartUntilMs;
      const hopPhase = hopping ? Math.sin(((b.hopUntilMs - t) / 900) * Math.PI * 2) : 0;
      return {
        id: b.id,
        name: b.name,
        x: b.x,
        y: b.y + (hopping ? Math.abs(hopPhase) * 0.85 : 0),
        z: b.z,
        bodyColor: b.bodyColor,
        wingColor: b.wingColor,
        hopping,
        heartActive,
        petCount: b.petCount,
      };
    });
  }

  function petNearestBird(playerPos, maxDist = 14.0, nowMs = Date.now()) {
    const p = playerPos || { x: 0, y: 2, z: 10 };
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < skyBirds.length; i += 1) {
      const b = skyBirds[i];
      const d = Math.hypot((p.x || 0) - b.x, (p.z || 0) - b.z);
      if (d <= maxDist && d < bestDist) {
        best = b;
        bestDist = d;
      }
    }
    if (!best) return { ok: false, reason: 'NO_BIRD_IN_RANGE' };
    const t = Number(nowMs || Date.now());
    best.hopUntilMs = t + 950;
    best.heartUntilMs = t + 2200;
    best.petCount += 1;
    totalPets += 1;
    return {
      ok: true,
      action: 'pet_sky_bird',
      birdId: best.id,
      birdName: best.name,
      heartSparkActive: true,
      birdsPettedCount: totalPets,
      label: `❤️ Petted ${best.name}! Heart Spark emitted.`,
    };
  }

  // AL-122-03: Smooth, snag-free vertical lift inside any thermal updraft column
  function applyThermalUpdraft(player, dtSec = 0.016) {
    if (!player) return { inUpdraft: false, updraftId: null };
    const safeDt = Math.min(0.05, Math.max(0.004, Number(dtSec) || 0.016));
    for (let i = 0; i < THERMAL_UPDRAFTS.length; i += 1) {
      const u = THERMAL_UPDRAFTS[i];
      const horiz = Math.hypot((player.x || 0) - u.x, (player.z || 0) - u.z);
      if (horiz <= u.radius && player.y >= u.baseY - 0.5 && player.y <= u.topY + 1.2) {
        const targetVy = u.liftSpeed;
        const nextVy = Math.min(targetVy, Math.max(Number(player.vy || 0) + 32.0 * safeDt, 4.6));
        player.vy = nextVy;
        player.isGrounded = false;
        player.isGliding = true;
        if (lastUpdraftId !== u.id) {
          lastUpdraftId = u.id;
          updraftTriggers += 1;
        }
        return {
          inUpdraft: true,
          updraftId: u.id,
          updraftName: u.name,
          vy: Number(player.vy.toFixed(3)),
          topY: u.topY,
        };
      }
    }
    lastUpdraftId = null;
    return { inUpdraft: false, updraftId: null };
  }

  function getWildlifeSnapshot(moodKey = null, timeSec = 0, nowMs = Date.now()) {
    const m = moodKey || getActiveMoodKey();
    const butterflies = getButterflyPositions(timeSec, m);
    const fireflies = getFireflyPositions(timeSec, m);
    const birds = getSkyBirds(nowMs);
    const activeHearts = birds.filter((b) => b.heartActive).length;
    return {
      ok: true,
      moodKey: m,
      butterfliesVisible: butterflies.length,
      firefliesVisible: fireflies.length,
      birdsCount: birds.length,
      birdsPettedCount: totalPets,
      activeHeartSparks: activeHearts,
      updraftsCount: THERMAL_UPDRAFTS.length,
      updraftTriggers,
      updrafts: THERMAL_UPDRAFTS.map((u) => ({ id: u.id, name: u.name, x: u.x, baseY: u.baseY, topY: u.topY, z: u.z, radius: u.radius })),
    };
  }

  global.AetherWildlife = Object.freeze({
    DAY_BUTTERFLIES,
    STARLIGHT_FIREFLIES,
    THERMAL_UPDRAFTS,
    getButterflyPositions,
    getFireflyPositions,
    getSkyBirds,
    petNearestBird,
    applyThermalUpdraft,
    getWildlifeSnapshot,
  });
})(typeof window !== 'undefined' ? window : globalThis);
