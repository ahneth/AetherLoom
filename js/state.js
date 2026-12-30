/* AetherLoom v1.5.1 — Build 20261229_2345 | Last Modified: 2026-12-29 23:45 HKT | File: js/state.js | Author: Priya Nair (18) & Kai Lindqvist (17) | LocalStorage Zero-PII Avatar, Traversal & 3rd-Person Camera State */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'aetherloom_state_v1';
  const VALID_SILHOUETTES = Object.freeze(['sleek', 'athletic', 'tall', 'compact']);
  const VALID_HAIRS = Object.freeze(['origami_crest', 'solar_bob', 'wind_swept', 'prism_crown']);
  const VALID_VISORS = Object.freeze(['cyan', 'gold', 'neon', 'clear']);
  const VALID_DYES = Object.freeze(['solar_gold', 'aether_cyan', 'origami_coral', 'verdant_moss', 'prism_violet']);
  const VALID_GEARS = Object.freeze(['glider_wings', 'hoverboard', 'grapple_gauntlet', 'light_staff']);

  function createDefaultState() {
    return {
      mode: 'explore',
      perspective: '3rd-person',
      cameraOpen: false,
      gestureHintDismissed: false,
      turntableAutoSpin: true,
      avatar: {
        silhouette: 'sleek',
        hair: 'origami_crest',
        visor: 'cyan',
        dyePalette: 'solar_gold',
        capeEnabled: true,
        capeTrim: 'none',
        trailStyle: 'none',
        gear: 'glider_wings',
      },
      comfort: {
        reducedMotion: false,
      },
      accessibility: {
        reducedMotion: false,
        osReducedMotion: false,
      },
      camera: {
        yaw: 0,
        pitch: 0.34,
        radius: 9.0,
        targetYaw: 0,
        targetPitch: 0.34,
        targetRadius: 9.0,
        zoomPreset: 'mid',
      },
      player: {
        x: 0,
        y: 1.6,
        z: 10,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        facingYaw: 0,
        pitch: -0.08,
        isGrounded: true,
        isGliding: false,
        activeIslandName: 'Solar Plaza',
        collectedRingIds: [],
      },
      aetherThread: 0,
      completedMissionIds: [],
      unlockedCosmetics: [],
      zeroPii: true,
      syntheticPlayersCount: 0,
    };
  }

  let currentState = createDefaultState();
  let reducedMotionMql = null;
  let reducedMotionCallbacks = [];

  function detectOsReducedMotion() {
    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      }
    } catch (_e) {}
    return false;
  }

  function applyOsReducedMotion(matches, notify = true) {
    const val = Boolean(matches);
    if (!currentState.accessibility) currentState.accessibility = { reducedMotion: false, osReducedMotion: false };
    currentState.accessibility.osReducedMotion = val;
    currentState.accessibility.reducedMotion = val || Boolean(currentState.comfort && currentState.comfort.reducedMotion);
    if (notify) {
      for (let i = 0; i < reducedMotionCallbacks.length; i += 1) {
        try { reducedMotionCallbacks[i](currentState.accessibility.reducedMotion); } catch (_e) {}
      }
    }
    return currentState.accessibility.reducedMotion;
  }

  function initReducedMotionListener(onChangeCb) {
    if (typeof onChangeCb === 'function' && !reducedMotionCallbacks.includes(onChangeCb)) {
      reducedMotionCallbacks.push(onChangeCb);
    }
    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        if (!reducedMotionMql) {
          reducedMotionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
          const handler = (ev) => applyOsReducedMotion(Boolean(ev && ev.matches), true);
          if (typeof reducedMotionMql.addEventListener === 'function') {
            reducedMotionMql.addEventListener('change', handler);
          } else if (typeof reducedMotionMql.addListener === 'function') {
            reducedMotionMql.addListener(handler);
          }
        }
        applyOsReducedMotion(Boolean(reducedMotionMql.matches), false);
      }
    } catch (_e) {}
    return Boolean(currentState.accessibility && currentState.accessibility.reducedMotion);
  }

  function isReducedMotion(st) {
    const target = st || currentState;
    const osNow = detectOsReducedMotion();
    if (target && target.accessibility) {
      target.accessibility.osReducedMotion = osNow;
      target.accessibility.reducedMotion = Boolean(osNow || (target.comfort && target.comfort.reducedMotion));
    }
    return Boolean(
      osNow ||
        (target && target.accessibility && target.accessibility.reducedMotion) ||
        (target && target.comfort && target.comfort.reducedMotion)
    );
  }

  function loadState() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.avatar) {
            currentState.avatar = Object.assign({}, currentState.avatar, parsed.avatar);
          }
          if (parsed && parsed.comfort && typeof parsed.comfort.reducedMotion === 'boolean') {
            currentState.comfort.reducedMotion = parsed.comfort.reducedMotion;
          }
          if (parsed && typeof parsed.gestureHintDismissed === 'boolean') {
            currentState.gestureHintDismissed = parsed.gestureHintDismissed;
          }
          if (parsed && parsed.camera) {
            const rad = Number(parsed.camera.radius);
            if (Number.isFinite(rad)) {
              const clamped = Math.min(18.0, Math.max(4.5, rad));
              currentState.camera.radius = clamped;
              currentState.camera.targetRadius = clamped;
            }
          }
        }
      }
    } catch (_e) {}
    return currentState;
  }

  function persistState() {
    try {
      if (typeof localStorage !== 'undefined') {
        const safePayload = {
          avatar: currentState.avatar,
          comfort: { reducedMotion: Boolean(currentState.comfort.reducedMotion) },
          camera: {
            radius: Number(currentState.camera.targetRadius || 9.0),
            zoomPreset: currentState.camera.zoomPreset || 'mid',
          },
          gestureHintDismissed: Boolean(currentState.gestureHintDismissed),
          zeroPii: true,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(safePayload));
      }
    } catch (_e) {}
    return { ok: true, zeroPii: true };
  }

  function getState() {
    return currentState;
  }

  function setMode(nextMode = 'explore') {
    const validModes = ['explore', 'wardrobe', 'missions', 'builder', 'social', 'arena', 'clans', 'pass'];
    const clean = validModes.includes(nextMode) ? nextMode : 'explore';
    currentState.mode = clean;
    return { ok: true, mode: clean };
  }

  function setAvatarField(field, value) {
    const val = String(value || '').toLowerCase().trim();
    if (field === 'silhouette' && VALID_SILHOUETTES.includes(val)) currentState.avatar.silhouette = val;
    else if (field === 'hair' && VALID_HAIRS.includes(val)) currentState.avatar.hair = val;
    else if (field === 'visor' && VALID_VISORS.includes(val)) currentState.avatar.visor = val;
    else if (field === 'dyePalette' && VALID_DYES.includes(val)) currentState.avatar.dyePalette = val;
    else if (field === 'gear' && VALID_GEARS.includes(val)) currentState.avatar.gear = val;
    else return { ok: false, reason: 'INVALID_AVATAR_OPTION' };
    persistState();
    return { ok: true, field, value: val, avatar: Object.assign({}, currentState.avatar), zeroPii: true };
  }

  function toggleCape(forceVal = null) {
    currentState.avatar.capeEnabled = typeof forceVal === 'boolean' ? forceVal : !currentState.avatar.capeEnabled;
    persistState();
    return { ok: true, capeEnabled: currentState.avatar.capeEnabled, zeroPii: true };
  }

  function toggleReducedMotion(forceVal = null) {
    const next = typeof forceVal === 'boolean' ? forceVal : !Boolean(currentState.comfort.reducedMotion);
    currentState.comfort.reducedMotion = next;
    if (!currentState.accessibility) currentState.accessibility = { reducedMotion: next, osReducedMotion: detectOsReducedMotion() };
    currentState.accessibility.userForcedReducedMotion = next;
    currentState.accessibility.reducedMotion = next || Boolean(currentState.accessibility.osReducedMotion);
    persistState();
    return { ok: true, reducedMotion: currentState.accessibility.reducedMotion, zeroPii: true };
  }

  function dismissGestureHint() {
    if (!currentState.gestureHintDismissed) {
      currentState.gestureHintDismissed = true;
      persistState();
    }
    return { ok: true, gestureHintDismissed: true };
  }

  function resetAvatar() {
    currentState.avatar = createDefaultState().avatar;
    persistState();
    return { ok: true, avatar: Object.assign({}, currentState.avatar), zeroPii: true };
  }

  function resetState() {
    currentState = createDefaultState();
    persistState();
    return { ok: true, zeroPii: true };
  }

  const UNLOCK_CATALOG = Object.freeze({
    cape_solar_weave: Object.freeze({ id: 'cape_solar_weave', field: 'capeTrim', value: 'solar_weave', cost: 50, label: '✨ Solar Weave Trim' }),
    cape_prism_edge: Object.freeze({ id: 'cape_prism_edge', field: 'capeTrim', value: 'prism_edge', cost: 100, label: '💎 Prism Edge Trim' }),
    trail_sun_ribbons: Object.freeze({ id: 'trail_sun_ribbons', field: 'trailStyle', value: 'sun_ribbons', cost: 50, label: '☀️ Sun Ribbons Trail' }),
    trail_aether_sparks: Object.freeze({ id: 'trail_aether_sparks', field: 'trailStyle', value: 'aether_sparks', cost: 100, label: '⚡ Aether Sparks Trail' }),
  });

  function awardAetherThread(amount = 50, missionId = '') {
    const add = Math.max(0, Math.round(Number(amount) || 0));
    currentState.aetherThread = Math.max(0, Number(currentState.aetherThread || 0)) + add;
    if (missionId && !currentState.completedMissionIds.includes(missionId)) {
      currentState.completedMissionIds.push(missionId);
    }
    persistState();
    return {
      ok: true,
      aetherThread: currentState.aetherThread,
      completedMissionsCount: currentState.completedMissionIds.length,
      zeroPayToWin: true,
      zeroLootBoxes: true,
      zeroPii: true,
    };
  }

  function unlockOrEquipCosmetic(unlockId) {
    const item = UNLOCK_CATALOG[String(unlockId || '').trim()];
    if (!item) return { ok: false, reason: 'UNKNOWN_COSMETIC' };
    const already = currentState.unlockedCosmetics.includes(item.id);
    if (!already) {
      if ((currentState.aetherThread || 0) < item.cost) {
        return {
          ok: false,
          reason: 'INSUFFICIENT_AETHER_THREAD',
          needed: item.cost,
          current: currentState.aetherThread || 0,
        };
      }
      currentState.aetherThread -= item.cost;
      currentState.unlockedCosmetics.push(item.id);
    }
    currentState.avatar[item.field] = item.value;
    persistState();
    return {
      ok: true,
      unlockedId: item.id,
      equippedField: item.field,
      equippedValue: item.value,
      aetherThread: currentState.aetherThread,
      zeroPayToWin: true,
      zeroLootBoxes: true,
      zeroPii: true,
    };
  }

  global.AetherState = Object.freeze({
    UNLOCK_CATALOG,
    awardAetherThread,
    unlockOrEquipCosmetic,
    STORAGE_KEY,
    VALID_SILHOUETTES,
    VALID_HAIRS,
    VALID_VISORS,
    VALID_DYES,
    VALID_GEARS,
    loadState,
    persistState,
    getState,
    setMode,
    setAvatarField,
    toggleCape,
    toggleReducedMotion,
    initReducedMotionListener,
    isReducedMotion,
    dismissGestureHint,
    resetAvatar,
    resetState,
  });
})(typeof window !== 'undefined' ? window : globalThis);
