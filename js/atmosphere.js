/* AetherLoom v1.2.1 — Build 20261212_0005 | Last Modified: 2026-12-12 00:05 HKT | File: js/atmosphere.js | Author: Aria Vance-Sato (14), Elena Park (16) & Kai Lindqvist (17) | AL-121-03: 4-Preset Sky & Lighting Mood Switcher (Dawn, Noon, Golden Hour, Starlight) with Smooth RGB Lerp & Reduced-Motion Cut */
(function (global) {
  'use strict';

  const MOOD_ORDER = Object.freeze(['dawn', 'noon', 'golden_hour', 'starlight']);

  const SKY_MOODS = Object.freeze({
    dawn: Object.freeze({
      key: 'dawn',
      label: '🌅 Dawn',
      stop0: [76, 81, 148],
      stop1: [167, 139, 250],
      stop2: [251, 182, 168],
      stop3: [254, 240, 199],
      orb: [253, 224, 71],
      orbAlpha: 0.90,
      starAlpha: 0.20,
      fogTint: 'rgba(253, 186, 116, 0.14)',
    }),
    noon: Object.freeze({
      key: 'noon',
      label: '☀️ Noon',
      stop0: [2, 132, 199],
      stop1: [56, 189, 248],
      stop2: [186, 230, 253],
      stop3: [254, 249, 195],
      orb: [254, 249, 195],
      orbAlpha: 0.92,
      starAlpha: 0.0,
      fogTint: 'rgba(186, 230, 253, 0.08)',
    }),
    golden_hour: Object.freeze({
      key: 'golden_hour',
      label: '🌇 Golden Hour',
      stop0: [49, 46, 129],
      stop1: [194, 65, 12],
      stop2: [249, 115, 22],
      stop3: [254, 215, 170],
      orb: [251, 146, 60],
      orbAlpha: 0.96,
      starAlpha: 0.12,
      fogTint: 'rgba(251, 146, 60, 0.18)',
    }),
    starlight: Object.freeze({
      key: 'starlight',
      label: '🌌 Starlight',
      stop0: [15, 23, 42],
      stop1: [30, 41, 82],
      stop2: [51, 65, 115],
      stop3: [100, 116, 165],
      orb: [224, 242, 254],
      orbAlpha: 0.95,
      starAlpha: 0.92,
      fogTint: 'rgba(56, 189, 248, 0.12)',
    }),
  });

  let activeMoodKey = 'noon';
  const current = {
    stop0: SKY_MOODS.noon.stop0.slice(),
    stop1: SKY_MOODS.noon.stop1.slice(),
    stop2: SKY_MOODS.noon.stop2.slice(),
    stop3: SKY_MOODS.noon.stop3.slice(),
    orb: SKY_MOODS.noon.orb.slice(),
    orbAlpha: SKY_MOODS.noon.orbAlpha,
    starAlpha: SKY_MOODS.noon.starAlpha,
  };

  function toRgbStr(arr) {
    return `rgb(${Math.round(arr[0])}, ${Math.round(arr[1])}, ${Math.round(arr[2])})`;
  }

  function toRgbaStr(arr, alpha) {
    return `rgba(${Math.round(arr[0])}, ${Math.round(arr[1])}, ${Math.round(arr[2])}, ${Number(alpha).toFixed(2)})`;
  }

  function lerpArr(cur, tgt, t) {
    for (let i = 0; i < 3; i += 1) {
      cur[i] += (tgt[i] - cur[i]) * t;
    }
  }

  function setSkyMood(moodKey, immediate = false) {
    const clean = String(moodKey || 'noon').toLowerCase().trim();
    const target = SKY_MOODS[clean] || SKY_MOODS.noon;
    activeMoodKey = target.key;
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (immediate || prefersReduced) {
      current.stop0 = target.stop0.slice();
      current.stop1 = target.stop1.slice();
      current.stop2 = target.stop2.slice();
      current.stop3 = target.stop3.slice();
      current.orb = target.orb.slice();
      current.orbAlpha = target.orbAlpha;
      current.starAlpha = target.starAlpha;
    }
    return {
      ok: true,
      moodKey: target.key,
      label: target.label,
      instantCut: Boolean(immediate || prefersReduced),
    };
  }

  function cycleSkyMood(immediate = false) {
    const idx = MOOD_ORDER.indexOf(activeMoodKey);
    const nextKey = MOOD_ORDER[(idx + 1) % MOOD_ORDER.length];
    return setSkyMood(nextKey, immediate);
  }

  function getInterpolatedPalette(dtSec = 0.016, reducedMotion = false) {
    const target = SKY_MOODS[activeMoodKey] || SKY_MOODS.noon;
    const prefersReduced =
      Boolean(reducedMotion) ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const t = prefersReduced ? 1 : Math.min(1, Math.max(0.08, Number(dtSec || 0.016) * 4.5));
    lerpArr(current.stop0, target.stop0, t);
    lerpArr(current.stop1, target.stop1, t);
    lerpArr(current.stop2, target.stop2, t);
    lerpArr(current.stop3, target.stop3, t);
    lerpArr(current.orb, target.orb, t);
    current.orbAlpha += (target.orbAlpha - current.orbAlpha) * t;
    current.starAlpha += (target.starAlpha - current.starAlpha) * t;
    return {
      moodKey: target.key,
      label: target.label,
      stop0: toRgbStr(current.stop0),
      stop1: toRgbStr(current.stop1),
      stop2: toRgbStr(current.stop2),
      stop3: toRgbStr(current.stop3),
      orbFill: toRgbaStr(current.orb, current.orbAlpha),
      starAlpha: Number(current.starAlpha.toFixed(3)),
      fogTint: target.fogTint,
      reducedMotionCut: prefersReduced,
    };
  }

  function getAtmosphereState() {
    const meta = SKY_MOODS[activeMoodKey] || SKY_MOODS.noon;
    return {
      moodKey: meta.key,
      label: meta.label,
      presets: MOOD_ORDER.slice(),
    };
  }

  global.AetherAtmosphere = Object.freeze({
    MOOD_ORDER,
    SKY_MOODS,
    setSkyMood,
    cycleSkyMood,
    getInterpolatedPalette,
    getAtmosphereState,
  });
})(typeof window !== 'undefined' ? window : globalThis);
