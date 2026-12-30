/* AetherLoom v1.5.1 — Build 20261229_2345 | Last Modified: 2026-12-29 23:45 HKT | File: js/atmosphere.js | Author: Aria Vance-Sato (14), Elena Park (16) & Kai Lindqvist (17) | AL-130-01: Smooth 1-Tap Atmosphere Crossfade for Sky Motes (SKY_MOTE_COUNT=96) & Solar Lantern Glow Intensity across Dawn, Noon, Sunset, and Starlight */
(function (global) {
  'use strict';

  const MOOD_ORDER = Object.freeze(['dawn', 'noon', 'golden_hour', 'starlight']);

  const SKY_MOODS = Object.freeze({
    dawn: Object.freeze({
      key: 'dawn',
      label: '🌅 Dawn',
      shortLabel: 'Dawn',
      stop0: [76, 81, 148],
      stop1: [167, 139, 250],
      stop2: [251, 182, 168],
      stop3: [254, 240, 199],
      orb: [253, 224, 71],
      orbAlpha: 0.90,
      starAlpha: 0.22,
      fireflyAlpha: 0.35,
      sunPos: [-62, 34, -85],
      sunColor: [255, 205, 178],
      sunIntensity: 1.65,
      hemiSky: [196, 181, 253],
      hemiGround: [120, 96, 118],
      hemiIntensity: 0.78,
      fogColor: [233, 196, 212],
      fogDensity: 0.0070,
      fogTint: 'rgba(253, 186, 116, 0.14)',
      lanternGlowTarget: 1.05,
      lanternPulseAmp: 0.14,
      lanternPulseOmega: 2.4,
      lanternColorHex: 0xffc864,
      moteOpacityTarget: 0.72,
      moteColorTint: [253, 212, 168],
    }),
    noon: Object.freeze({
      key: 'noon',
      label: '☀️ Day',
      shortLabel: 'Day',
      stop0: [2, 132, 199],
      stop1: [56, 189, 248],
      stop2: [186, 230, 253],
      stop3: [254, 249, 195],
      orb: [254, 249, 195],
      orbAlpha: 0.92,
      starAlpha: 0.0,
      fireflyAlpha: 0.0,
      sunPos: [36, 78, 28],
      sunColor: [255, 247, 232],
      sunIntensity: 2.35,
      hemiSky: [186, 230, 253],
      hemiGround: [134, 176, 128],
      hemiIntensity: 0.90,
      fogColor: [186, 230, 253],
      fogDensity: 0.0056,
      fogTint: 'rgba(186, 230, 253, 0.08)',
      lanternGlowTarget: 0.60,
      lanternPulseAmp: 0.04,
      lanternPulseOmega: 1.6,
      lanternColorHex: 0xffe08a,
      moteOpacityTarget: 0.48,
      moteColorTint: [232, 248, 255],
    }),
    golden_hour: Object.freeze({
      key: 'golden_hour',
      label: '🌇 Golden',
      shortLabel: 'Golden',
      stop0: [49, 46, 129],
      stop1: [194, 65, 12],
      stop2: [249, 115, 22],
      stop3: [254, 215, 170],
      orb: [251, 146, 60],
      orbAlpha: 0.96,
      starAlpha: 0.14,
      fireflyAlpha: 0.58,
      sunPos: [82, 24, -68],
      sunColor: [255, 168, 92],
      sunIntensity: 2.05,
      hemiSky: [253, 186, 116],
      hemiGround: [120, 74, 66],
      hemiIntensity: 0.72,
      fogColor: [244, 164, 110],
      fogDensity: 0.0074,
      fogTint: 'rgba(251, 146, 60, 0.18)',
      lanternGlowTarget: 1.55,
      lanternPulseAmp: 0.24,
      lanternPulseOmega: 2.9,
      lanternColorHex: 0xffa94d,
      moteOpacityTarget: 0.86,
      moteColorTint: [255, 198, 118],
    }),
    starlight: Object.freeze({
      key: 'starlight',
      label: '🌌 Starlight',
      shortLabel: 'Starlight',
      stop0: [15, 23, 42],
      stop1: [30, 41, 82],
      stop2: [51, 65, 115],
      stop3: [100, 116, 165],
      orb: [224, 242, 254],
      orbAlpha: 0.95,
      starAlpha: 0.94,
      fireflyAlpha: 1.0,
      sunPos: [-40, 56, -72],
      sunColor: [148, 197, 255],
      sunIntensity: 0.72,
      hemiSky: [71, 85, 145],
      hemiGround: [30, 41, 59],
      hemiIntensity: 0.48,
      fogColor: [30, 41, 82],
      fogDensity: 0.0082,
      fogTint: 'rgba(56, 189, 248, 0.12)',
      lanternGlowTarget: 2.20,
      lanternPulseAmp: 0.38,
      lanternPulseOmega: 3.6,
      lanternColorHex: 0xffb347,
      moteOpacityTarget: 0.96,
      moteColorTint: [186, 232, 255],
    }),
  });


  const WEATHER_PRESETS = Object.freeze({
    dawn: Object.freeze({
      mode: 'sakura_petals',
      label: '🌸 Dawn Petals',
      icon: '🌸',
      colors: Object.freeze(['#fbcfe8', '#f9a8d4', '#fde68a', '#bbf7d0']),
      size: 0.44,
      speedY: -0.95,
      driftX: 1.15,
      driftZ: 0.65,
      opacity: 0.88,
    }),
    noon: Object.freeze({
      mode: 'sakura_petals',
      label: '🍃 Day Petals',
      icon: '🌸',
      colors: Object.freeze(['#fbcfe8', '#86efac', '#fef08a', '#f9a8d4']),
      size: 0.42,
      speedY: -0.85,
      driftX: 1.05,
      driftZ: 0.55,
      opacity: 0.86,
    }),
    golden_hour: Object.freeze({
      mode: 'golden_motes',
      label: '✨ Golden Motes',
      icon: '✨',
      colors: Object.freeze(['#fde047', '#fbbf24', '#fb923c', '#fef3c7']),
      size: 0.38,
      speedY: 0.40,
      driftX: 0.55,
      driftZ: 0.42,
      opacity: 0.92,
    }),
    starlight: Object.freeze({
      mode: 'aurora_shimmer',
      label: '🌌 Aurora Shimmer',
      icon: '🌌',
      colors: Object.freeze(['#67e8f9', '#a5b4fc', '#c084fc', '#e0f2fe']),
      size: 0.40,
      speedY: 0.48,
      driftX: 0.42,
      driftZ: 0.38,
      opacity: 0.94,
    }),
  });

  let weatherParticlesEnabled = true;

  function setWeatherParticlesEnabled(enabled) {
    weatherParticlesEnabled = Boolean(enabled);
    return getAtmosphereState();
  }

  function toggleWeatherParticles() {
    weatherParticlesEnabled = !weatherParticlesEnabled;
    return getAtmosphereState();
  }

  let activeMoodKey = 'noon';
  const current = {
    stop0: SKY_MOODS.noon.stop0.slice(),
    stop1: SKY_MOODS.noon.stop1.slice(),
    stop2: SKY_MOODS.noon.stop2.slice(),
    stop3: SKY_MOODS.noon.stop3.slice(),
    orb: SKY_MOODS.noon.orb.slice(),
    orbAlpha: SKY_MOODS.noon.orbAlpha,
    starAlpha: SKY_MOODS.noon.starAlpha,
    fireflyAlpha: SKY_MOODS.noon.fireflyAlpha,
    sunPos: SKY_MOODS.noon.sunPos.slice(),
    sunColor: SKY_MOODS.noon.sunColor.slice(),
    sunIntensity: SKY_MOODS.noon.sunIntensity,
    hemiSky: SKY_MOODS.noon.hemiSky.slice(),
    hemiGround: SKY_MOODS.noon.hemiGround.slice(),
    hemiIntensity: SKY_MOODS.noon.hemiIntensity,
    fogColor: SKY_MOODS.noon.fogColor.slice(),
    fogDensity: SKY_MOODS.noon.fogDensity,
    lanternGlow: SKY_MOODS.noon.lanternGlowTarget,
    lanternPulseAmp: SKY_MOODS.noon.lanternPulseAmp,
    lanternPulseOmega: SKY_MOODS.noon.lanternPulseOmega,
    moteOpacity: SKY_MOODS.noon.moteOpacityTarget,
    moteColorTint: SKY_MOODS.noon.moteColorTint.slice(),
    crossfadeProgress: 1.0,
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

  let lastTransitionSnapped = false;

  function isReducedMotionActive(explicitFlag) {
    if (explicitFlag) return true;
    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      }
    } catch (_e) {}
    return false;
  }

  function setSkyMood(moodKey, reducedMotion = false) {
    const normalized = moodKey === 'day' ? 'noon' : (moodKey === 'golden' || moodKey === 'sunset') ? 'golden_hour' : moodKey;
    const key = SKY_MOODS[normalized] ? normalized : 'noon';
    const shouldSnap = isReducedMotionActive(reducedMotion);
    activeMoodKey = key;
    lastTransitionSnapped = shouldSnap;
    if (shouldSnap) {
      const tgt = SKY_MOODS[key];
      current.stop0 = tgt.stop0.slice();
      current.stop1 = tgt.stop1.slice();
      current.stop2 = tgt.stop2.slice();
      current.stop3 = tgt.stop3.slice();
      current.orb = tgt.orb.slice();
      current.orbAlpha = tgt.orbAlpha;
      current.starAlpha = tgt.starAlpha;
      current.fireflyAlpha = tgt.fireflyAlpha;
      current.sunPos = tgt.sunPos.slice();
      current.sunColor = tgt.sunColor.slice();
      current.sunIntensity = tgt.sunIntensity;
      current.hemiSky = tgt.hemiSky.slice();
      current.hemiGround = tgt.hemiGround.slice();
      current.hemiIntensity = tgt.hemiIntensity;
      current.fogColor = tgt.fogColor.slice();
      current.fogDensity = tgt.fogDensity;
      current.lanternGlow = tgt.lanternGlowTarget;
      current.lanternPulseAmp = tgt.lanternPulseAmp;
      current.lanternPulseOmega = tgt.lanternPulseOmega;
      current.moteOpacity = tgt.moteOpacityTarget;
      current.moteColorTint = tgt.moteColorTint.slice();
      current.crossfadeProgress = 1.0;
    } else {
      current.crossfadeProgress = 0.0;
    }
    return getAtmosphereState();
  }

  function cycleSkyMood(reducedMotion = false) {
    const idx = MOOD_ORDER.indexOf(activeMoodKey);
    const next = MOOD_ORDER[(idx + 1) % MOOD_ORDER.length];
    return setSkyMood(next, reducedMotion);
  }

  function getInterpolatedPalette(dt = 0.016, reducedMotion = false) {
    const tgt = SKY_MOODS[activeMoodKey] || SKY_MOODS.noon;
    const safeDt = Math.min(0.1, Math.max(0.008, Number(dt || 0.016)));
    const shouldSnap = isReducedMotionActive(reducedMotion);
    const t = shouldSnap ? 1 : Math.min(1, 1 - Math.exp(-safeDt * 4.2));
    lerpArr(current.stop0, tgt.stop0, t);
    lerpArr(current.stop1, tgt.stop1, t);
    lerpArr(current.stop2, tgt.stop2, t);
    lerpArr(current.stop3, tgt.stop3, t);
    lerpArr(current.orb, tgt.orb, t);
    lerpArr(current.sunPos, tgt.sunPos, t);
    lerpArr(current.sunColor, tgt.sunColor, t);
    lerpArr(current.hemiSky, tgt.hemiSky, t);
    lerpArr(current.hemiGround, tgt.hemiGround, t);
    lerpArr(current.fogColor, tgt.fogColor, t);
    current.orbAlpha += (tgt.orbAlpha - current.orbAlpha) * t;
    current.starAlpha += (tgt.starAlpha - current.starAlpha) * t;
    current.fireflyAlpha += (tgt.fireflyAlpha - current.fireflyAlpha) * t;
    current.sunIntensity += (tgt.sunIntensity - current.sunIntensity) * t;
    current.hemiIntensity += (tgt.hemiIntensity - current.hemiIntensity) * t;
    current.fogDensity += (tgt.fogDensity - current.fogDensity) * t;
    current.lanternGlow += (tgt.lanternGlowTarget - current.lanternGlow) * t;
    current.lanternPulseAmp += (tgt.lanternPulseAmp - current.lanternPulseAmp) * t;
    current.lanternPulseOmega += (tgt.lanternPulseOmega - current.lanternPulseOmega) * t;
    current.moteOpacity += (tgt.moteOpacityTarget - current.moteOpacity) * t;
    lerpArr(current.moteColorTint, tgt.moteColorTint, t);
    const glowDelta = Math.abs(tgt.lanternGlowTarget - current.lanternGlow);
    const moteDelta = Math.abs(tgt.moteOpacityTarget - current.moteOpacity);
    const skyStopDelta = Math.max(
      Math.abs(tgt.stop0[0] - current.stop0[0]),
      Math.abs(tgt.stop0[1] - current.stop0[1]),
      Math.abs(tgt.stop0[2] - current.stop0[2]),
      Math.abs(tgt.stop1[0] - current.stop1[0]),
      Math.abs(tgt.stop1[1] - current.stop1[1]),
      Math.abs(tgt.stop1[2] - current.stop1[2])
    ) / 255.0;
    current.crossfadeProgress = shouldSnap || (glowDelta < 0.008 && moteDelta < 0.005 && skyStopDelta < 0.008)
      ? 1.0
      : Number(Math.min(0.99, Math.max(0.05, 1 - Math.max(glowDelta / 1.6, moteDelta / 0.5, skyStopDelta))).toFixed(3));

    return {
      moodKey: activeMoodKey,
      label: tgt.label,
      stop0: toRgbStr(current.stop0),
      stop1: toRgbStr(current.stop1),
      stop2: toRgbStr(current.stop2),
      stop3: toRgbStr(current.stop3),
      orbColor: toRgbaStr(current.orb, current.orbAlpha),
      orbRgb: toRgbStr(current.orb),
      starAlpha: Number(current.starAlpha.toFixed(3)),
      fireflyAlpha: Number(current.fireflyAlpha.toFixed(3)),
      sunPos: [
        Number(current.sunPos[0].toFixed(2)),
        Number(current.sunPos[1].toFixed(2)),
        Number(current.sunPos[2].toFixed(2)),
      ],
      sunColor: toRgbStr(current.sunColor),
      sunIntensity: Number(current.sunIntensity.toFixed(3)),
      hemiSky: toRgbStr(current.hemiSky),
      hemiGround: toRgbStr(current.hemiGround),
      hemiIntensity: Number(current.hemiIntensity.toFixed(3)),
      fogColor: toRgbStr(current.fogColor),
      fogDensity: Number(current.fogDensity.toFixed(5)),
      fogTint: tgt.fogTint,
      lanternGlow: Number(current.lanternGlow.toFixed(3)),
      lanternPulseAmp: Number(current.lanternPulseAmp.toFixed(3)),
      lanternPulseOmega: Number(current.lanternPulseOmega.toFixed(3)),
      lanternColorHex: tgt.lanternColorHex,
      moteOpacity: Number(current.moteOpacity.toFixed(3)),
      moteColorRgb: toRgbStr(current.moteColorTint),
      crossfadeProgress: Number(current.crossfadeProgress.toFixed(3)),
      snapped: Boolean(shouldSnap || lastTransitionSnapped),
      weatherEnabled: weatherParticlesEnabled,
      weather: WEATHER_PRESETS[activeMoodKey] || WEATHER_PRESETS.noon,
    };
  }

  function getAtmosphereState() {
    const tgt = SKY_MOODS[activeMoodKey] || SKY_MOODS.noon;
    return {
      moodKey: activeMoodKey,
      label: tgt.label,
      shortLabel: tgt.shortLabel,
      starAlpha: Number(current.starAlpha.toFixed(3)),
      fireflyAlpha: Number(current.fireflyAlpha.toFixed(3)),
      sunIntensity: Number(current.sunIntensity.toFixed(3)),
      hemiIntensity: Number(current.hemiIntensity.toFixed(3)),
      fogDensity: Number(current.fogDensity.toFixed(5)),
      lanternGlow: Number(current.lanternGlow.toFixed(3)),
      lanternPulseAmp: Number(current.lanternPulseAmp.toFixed(3)),
      lanternPulseOmega: Number(current.lanternPulseOmega.toFixed(3)),
      lanternColorHex: tgt.lanternColorHex,
      moteOpacity: Number(current.moteOpacity.toFixed(3)),
      moteColorRgb: toRgbStr(current.moteColorTint),
      crossfadeProgress: Number(current.crossfadeProgress.toFixed(3)),
      snapped: Boolean(lastTransitionSnapped),
      weatherEnabled: weatherParticlesEnabled,
      weatherMode: (WEATHER_PRESETS[activeMoodKey] || WEATHER_PRESETS.noon).mode,
      weatherLabel: (WEATHER_PRESETS[activeMoodKey] || WEATHER_PRESETS.noon).label,
      weatherIcon: (WEATHER_PRESETS[activeMoodKey] || WEATHER_PRESETS.noon).icon,
      presets: MOOD_ORDER.slice(),
    };
  }

  global.AetherAtmosphere = Object.freeze({
    MOOD_ORDER,
    SKY_MOODS,
    WEATHER_PRESETS,
    setSkyMood,
    cycleSkyMood,
    setWeatherParticlesEnabled,
    toggleWeatherParticles,
    getInterpolatedPalette,
    getAtmosphereState,
  });
})(typeof window !== 'undefined' ? window : globalThis);
