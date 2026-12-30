/* AetherLoom v1.5.1 — Build 20261229_2345 | Last Modified: 2026-12-29 23:45 HKT | File: js/audio.js | Author: Kai Lindqvist (17) & Priya Nair (18) | Approved by: Victor Lin (03), Ronan Sterling-Kwan (15) & Aria Vance-Sato (14) | Sprint: APPROVED_SPRINT_20261229_132 (AL-136-02: Subtle Wind-Chime Cadence Tuning across Dawn/Noon/Sunset/Starlight & Autoplay-Safe Zero-COGS WebAudio Engine) */
(function (global) {
  'use strict';

  const AUDIO_STORAGE_KEY = 'aetherloom_audio_pref_v2';
  const DEFAULT_VOLUME = 0.55;

  // AL-136-02: Atmosphere-aware wind-chime harmonic spacing & envelope presets ($0.000000 COGS WebAudio)
  const WIND_CHIME_PRESETS = Object.freeze({
    dawn: Object.freeze({
      key: 'dawn',
      label: 'Dawn Pentatonic Upper',
      notes: Object.freeze([587.33, 659.25, 783.99, 880.0, 1046.5]),
      attackSec: 0.032,
      decaySec: 0.72,
      spacingSec: 0.095,
      filterFreq: 1950,
      filterQ: 1.4,
      breezeQ: 1.15,
      reverbPadGain: 0.025,
      reverbDecaySec: 0.95,
    }),
    noon: Object.freeze({
      key: 'noon',
      label: 'Noon Bright Tri-Tone',
      notes: Object.freeze([523.25, 739.99, 1046.5]),
      attackSec: 0.014,
      decaySec: 0.24,
      spacingSec: 0.055,
      filterFreq: 2400,
      filterQ: 1.8,
      breezeQ: 0.95,
      reverbPadGain: 0.0,
      reverbDecaySec: 0.28,
    }),
    sunset: Object.freeze({
      key: 'sunset',
      label: 'Sunset Grounded Intervals',
      notes: Object.freeze([392.0, 493.88, 587.33, 739.99]),
      attackSec: 0.026,
      decaySec: 0.54,
      spacingSec: 0.088,
      filterFreq: 1380,
      filterQ: 0.55,
      breezeQ: 0.58,
      reverbPadGain: 0.018,
      reverbDecaySec: 0.72,
    }),
    starlight: Object.freeze({
      key: 'starlight',
      label: 'Starlight Ambient Overtone',
      notes: Object.freeze([440.0, 659.25, 987.77, 1318.51]),
      attackSec: 0.048,
      decaySec: 1.05,
      spacingSec: 0.135,
      filterFreq: 1620,
      filterQ: 0.85,
      breezeQ: 0.72,
      reverbPadGain: 0.042,
      reverbDecaySec: 1.45,
    }),
  });

  function normalizeAtmosphereKey(moodKey) {
    const raw = String(moodKey || 'noon').toLowerCase();
    if (raw === 'dawn') return 'dawn';
    if (raw === 'sunset' || raw === 'golden_hour' || raw === 'golden') return 'sunset';
    if (raw === 'starlight' || raw === 'night') return 'starlight';
    return 'noon';
  }

  const audioState = {
    enabled: false, // Strict autoplay safety: muted/suspended until explicit user-gesture unmute
    volume: DEFAULT_VOLUME,
    initialized: false,
    supported: false,
    breezeActive: false,
    windSweepCount: 0,
    fmChimeMode: true,
    activePreset: 'noon',
    lastChime: 'none',
    chimeCount: 0,
    toggleCount: 0,
  };

  let audioCtx = null;
  let masterGain = null;
  let breezeGain = null;
  let breezeFilter = null;
  let breezeSource = null;
  let windSweepTimer = null;
  let sweepSeed = 132107;

  function nextSweepRand() {
    sweepSeed = (sweepSeed * 1664525 + 1013904223) >>> 0;
    return sweepSeed / 4294967295;
  }

  function persistAudioPref() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(
          AUDIO_STORAGE_KEY,
          JSON.stringify({
            enabled: Boolean(audioState.enabled),
            volume: Number(audioState.volume.toFixed(2)),
          })
        );
      }
    } catch (_e) {}
  }

  function hydrateAudioPref() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Number.isFinite(Number(parsed.volume))) {
            audioState.volume = Math.min(1.0, Math.max(0.0, Number(parsed.volume)));
          }
        }
      }
    } catch (_e) {}
  }

  function createSolarpunkNoiseBuffer(ctx, durationSec = 2.4) {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.max(1024, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 132098;
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i += 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const white = (seed / 4294967295) * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 0.1052691;
      data[i] = (b0 + b1 + b2 + white * 0.145) * 0.085;
    }
    return buffer;
  }

  function scheduleWindFilterSweep() {
    if (!audioCtx || !breezeFilter || !breezeGain) return;
    try {
      const now = audioCtx.currentTime || 0;
      const preset = WIND_CHIME_PRESETS[audioState.activePreset] || WIND_CHIME_PRESETS.noon;
      const targetFreq = 240 + nextSweepRand() * 440;
      const targetQ = Math.max(0.42, preset.breezeQ + (nextSweepRand() - 0.5) * 0.35);
      const targetGain = audioState.enabled ? 0.032 + nextSweepRand() * 0.024 : 0.0;
      breezeFilter.frequency.cancelScheduledValues(now);
      breezeFilter.frequency.setValueAtTime(breezeFilter.frequency.value || 340, now);
      breezeFilter.frequency.exponentialRampToValueAtTime(Math.max(120, targetFreq), now + 2.6);
      breezeFilter.Q.setTargetAtTime(targetQ, now, 0.8);
      breezeGain.gain.setTargetAtTime(targetGain, now, 0.6);
      audioState.windSweepCount += 1;
    } catch (_e) {}
  }

  function startWindSweepLoop() {
    if (windSweepTimer) return;
    scheduleWindFilterSweep();
    if (typeof setInterval === 'function') {
      windSweepTimer = setInterval(() => {
        if (audioState.enabled && audioCtx && breezeFilter) {
          scheduleWindFilterSweep();
        }
      }, 2800);
    }
  }

  function safeResumeContext() {
    if (!audioCtx || typeof audioCtx.resume !== 'function') return;
    try {
      if (audioCtx.state === 'suspended') {
        const p = audioCtx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (_e) {}
  }

  function initOnGesture() {
    if (audioState.initialized) {
      if (audioState.enabled) safeResumeContext();
      return { ok: true, alreadyInitialized: true, enabled: audioState.enabled };
    }
    const Ctx =
      typeof window !== 'undefined'
        ? window.AudioContext || window.webkitAudioContext || null
        : null;
    if (!Ctx) {
      audioState.supported = false;
      audioState.initialized = true;
      return { ok: true, supported: false, enabled: audioState.enabled };
    }
    try {
      audioCtx = new Ctx();
      audioState.supported = true;
      masterGain = audioCtx.createGain();
      masterGain.gain.value = audioState.enabled ? audioState.volume : 0.0;
      masterGain.connect(audioCtx.destination);

      const noiseBuf = createSolarpunkNoiseBuffer(audioCtx, 2.4);
      breezeSource = audioCtx.createBufferSource();
      breezeSource.buffer = noiseBuf;
      breezeSource.loop = true;

      const preset = WIND_CHIME_PRESETS[audioState.activePreset] || WIND_CHIME_PRESETS.noon;
      breezeFilter = audioCtx.createBiquadFilter();
      breezeFilter.type = 'bandpass';
      breezeFilter.frequency.value = 360;
      breezeFilter.Q.value = preset.breezeQ;

      breezeGain = audioCtx.createGain();
      breezeGain.gain.value = audioState.enabled ? 0.045 : 0.0;

      breezeSource.connect(breezeFilter);
      breezeFilter.connect(breezeGain);
      breezeGain.connect(masterGain);
      breezeSource.start(0);

      audioState.breezeActive = true;
      audioState.initialized = true;
      startWindSweepLoop();
      if (audioState.enabled) safeResumeContext();
      return { ok: true, supported: true, enabled: audioState.enabled, breezeActive: true };
    } catch (_e) {
      audioState.supported = false;
      audioState.initialized = true;
      return { ok: true, supported: false, enabled: audioState.enabled };
    }
  }

  function applyGainTarget() {
    if (audioCtx && masterGain) {
      try {
        const now = audioCtx.currentTime || 0;
        const target = audioState.enabled ? audioState.volume : 0.0;
        masterGain.gain.setTargetAtTime(target, now, 0.03);
        if (breezeGain) {
          breezeGain.gain.setTargetAtTime(audioState.enabled ? 0.045 : 0.0, now, 0.15);
        }
        if (audioState.enabled) {
          safeResumeContext();
          scheduleWindFilterSweep();
        }
      } catch (_e) {}
    }
  }

  function setAtmospherePreset(moodKey) {
    const normalized = normalizeAtmosphereKey(moodKey);
    audioState.activePreset = normalized;
    if (audioCtx && breezeFilter) {
      try {
        const now = audioCtx.currentTime || 0;
        const preset = WIND_CHIME_PRESETS[normalized];
        breezeFilter.Q.setTargetAtTime(preset.breezeQ, now, 0.35);
      } catch (_e) {}
    }
    return { ok: true, activePreset: normalized, preset: WIND_CHIME_PRESETS[normalized] };
  }

  function setSoundEnabled(flag) {
    audioState.enabled = Boolean(flag);
    audioState.toggleCount += 1;
    if (audioState.enabled && !audioState.initialized) {
      initOnGesture();
    }
    applyGainTarget();
    persistAudioPref();
    return getAudioState();
  }

  function setVolume(vol) {
    const clamped = Math.min(1.0, Math.max(0.0, Number(vol)));
    if (Number.isFinite(clamped)) {
      audioState.volume = clamped;
      audioState.enabled = clamped > 0.01;
      if (audioState.enabled && !audioState.initialized) initOnGesture();
      applyGainTarget();
      persistAudioPref();
    }
    return getAudioState();
  }

  function toggleSound() {
    return setSoundEnabled(!audioState.enabled);
  }

  // AL-136-02: Procedural Solarpunk wind-chime synthesizer with preset harmonic spacing,
  // smooth attack/decay envelopes, Q-shaped filtering, optional reverb pad, and deterministic node cleanup
  function playChime(kind = 'place') {
    const cleanKind = String(kind || 'place').toLowerCase();
    audioState.lastChime = cleanKind;
    audioState.chimeCount += 1;
    const activePreset = WIND_CHIME_PRESETS[audioState.activePreset] || WIND_CHIME_PRESETS.noon;
    if (!audioState.enabled) {
      return { ok: true, muted: true, kind: cleanKind, activePreset: activePreset.key };
    }
    if (!audioState.initialized) initOnGesture();
    if (!audioCtx || !masterGain) {
      return { ok: true, muted: false, kind: cleanKind, activePreset: activePreset.key, synthesized: false };
    }

    try {
      safeResumeContext();
      const now = audioCtx.currentTime || 0;
      const useWindChimeCadence = cleanKind === 'chime' || cleanKind === 'mood';
      const actionPresets = {
        place: [523.25, 659.25],
        build: [523.25, 659.25, 783.99],
        undo: [440.0, 349.23],
        heart: [587.33, 783.99, 1046.5],
        updraft: [329.63, 493.88, 659.25],
        beacon: [523.25, 659.25, 783.99, 1046.5],
        photo: [783.99, 1046.5],
        camera: [493.88, 659.25],
        ui: [523.25],
      };
      const notes = useWindChimeCadence ? activePreset.notes : (actionPresets[cleanKind] || actionPresets.place);
      const attackSec = useWindChimeCadence ? activePreset.attackSec : 0.018;
      const decaySec = useWindChimeCadence ? activePreset.decaySec : 0.34;
      const spacingSec = useWindChimeCadence ? activePreset.spacingSec : 0.068;

      for (let i = 0; i < notes.length; i += 1) {
        const carrier = audioCtx.createOscillator();
        const modulator = audioCtx.createOscillator();
        const modGain = audioCtx.createGain();
        const voiceFilter = audioCtx.createBiquadFilter();
        const envGain = audioCtx.createGain();

        const t0 = now + i * spacingSec;
        const baseFreq = notes[i];
        carrier.type = 'sine';
        carrier.frequency.setValueAtTime(baseFreq, t0);

        modulator.type = 'sine';
        modulator.frequency.setValueAtTime(baseFreq * 2.0, t0);
        modGain.gain.setValueAtTime(baseFreq * 0.28, t0);
        modGain.gain.exponentialRampToValueAtTime(0.01, t0 + Math.min(0.32, decaySec * 0.75));

        voiceFilter.type = 'lowpass';
        voiceFilter.frequency.setValueAtTime(activePreset.filterFreq, t0);
        voiceFilter.Q.setValueAtTime(activePreset.filterQ, t0);

        const peakGain = useWindChimeCadence ? 0.092 : 0.105;
        envGain.gain.setValueAtTime(0.0001, t0);
        envGain.gain.exponentialRampToValueAtTime(peakGain, t0 + attackSec);
        envGain.gain.exponentialRampToValueAtTime(0.0001, t0 + attackSec + decaySec);

        modulator.connect(modGain);
        modGain.connect(carrier.frequency);
        carrier.connect(voiceFilter);
        voiceFilter.connect(envGain);
        envGain.connect(masterGain);

        let padOsc = null;
        let padGain = null;
        if (useWindChimeCadence && activePreset.reverbPadGain > 0.001) {
          padOsc = audioCtx.createOscillator();
          padGain = audioCtx.createGain();
          padOsc.type = 'triangle';
          padOsc.frequency.setValueAtTime(baseFreq * 0.5, t0 + 0.04);
          padGain.gain.setValueAtTime(0.0001, t0 + 0.04);
          padGain.gain.exponentialRampToValueAtTime(activePreset.reverbPadGain, t0 + 0.04 + attackSec * 1.6);
          padGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.04 + activePreset.reverbDecaySec);
          padOsc.connect(voiceFilter);
          padOsc.connect(padGain);
          padGain.connect(masterGain);
          padOsc.start(t0 + 0.04);
          padOsc.stop(t0 + 0.08 + activePreset.reverbDecaySec);
          padOsc.onended = () => {
            try { padOsc.disconnect(); padGain.disconnect(); } catch (_e) {}
          };
        }

        const stopAt = t0 + attackSec + decaySec + 0.04;
        carrier.onended = () => {
          try {
            modulator.disconnect();
            modGain.disconnect();
            carrier.disconnect();
            voiceFilter.disconnect();
            envGain.disconnect();
          } catch (_e) {}
        };

        modulator.start(t0);
        carrier.start(t0);
        modulator.stop(stopAt);
        carrier.stop(stopAt);
      }
      return {
        ok: true,
        muted: false,
        kind: cleanKind,
        activePreset: activePreset.key,
        synthesized: true,
        fmBell: true,
        reverbPadActive: Boolean(useWindChimeCadence && activePreset.reverbPadGain > 0.001),
      };
    } catch (_e) {
      return { ok: true, muted: false, kind: cleanKind, activePreset: activePreset.key, synthesized: false };
    }
  }

  function getAudioState() {
    const preset = WIND_CHIME_PRESETS[audioState.activePreset] || WIND_CHIME_PRESETS.noon;
    return {
      ok: true,
      enabled: audioState.enabled,
      muted: !audioState.enabled,
      volume: Number(audioState.volume.toFixed(2)),
      storageKey: AUDIO_STORAGE_KEY,
      initialized: audioState.initialized,
      supported: audioState.supported,
      contextState: audioCtx ? audioCtx.state : 'suspended',
      breezeActive: audioState.breezeActive,
      windSweepCount: audioState.windSweepCount,
      fmChimeMode: audioState.fmChimeMode,
      activePreset: preset.key,
      activePresetLabel: preset.label,
      availablePresets: Object.keys(WIND_CHIME_PRESETS),
      lastChime: audioState.lastChime,
      chimeCount: audioState.chimeCount,
      toggleCount: audioState.toggleCount,
      zeroAsset: true,
      zeroPii: true,
      serverCostUsd: '0.000000',
    };
  }

  hydrateAudioPref();

  global.AetherAudio = Object.freeze({
    AUDIO_STORAGE_KEY,
    WIND_CHIME_PRESETS,
    initOnGesture,
    setAtmospherePreset,
    setSoundEnabled,
    setVolume,
    toggleSound,
    playChime,
    getAudioState,
  });
})(typeof window !== 'undefined' ? window : globalThis);
