/* AetherLoom v1.2.2 — Build 20261212_1140 | Last Modified: 2026-12-12 11:40 HKT | File: js/audio.js | Author: Kai Lindqvist (17) & Priya Nair (18) | Approved by: Victor Lin (03), Ronan Sterling-Kwan (15) & Aria Vance-Sato (14) | AL-122-02: Zero-Asset Procedural WebAudio Soundscape & 1-Tap Mute ($0.000000 COGS, Zero Non-Deterministic PRNG) */
(function (global) {
  'use strict';

  const audioState = {
    enabled: true,
    initialized: false,
    supported: false,
    breezeActive: false,
    lastChime: 'none',
    chimeCount: 0,
    toggleCount: 0,
  };

  let audioCtx = null;
  let masterGain = null;
  let breezeGain = null;
  let breezeSource = null;

  // Deterministic LCG PRNG for zero-asset pink-tinted breeze buffer (100% deterministic)
  function createDeterministicNoiseBuffer(ctx, durationSec = 2.0) {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.max(1024, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 122097;
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i += 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const white = (seed / 4294967295) * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.08;
    }
    return buffer;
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
      safeResumeContext();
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
      masterGain.gain.value = audioState.enabled ? 0.55 : 0.0;
      masterGain.connect(audioCtx.destination);

      // Gentle continuous Solarpunk sky-breeze layer
      const noiseBuf = createDeterministicNoiseBuffer(audioCtx, 2.0);
      breezeSource = audioCtx.createBufferSource();
      breezeSource.buffer = noiseBuf;
      breezeSource.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      filter.Q.value = 0.7;

      breezeGain = audioCtx.createGain();
      breezeGain.gain.value = 0.04;

      breezeSource.connect(filter);
      filter.connect(breezeGain);
      breezeGain.connect(masterGain);
      breezeSource.start(0);

      audioState.breezeActive = true;
      audioState.initialized = true;
      safeResumeContext();
      return { ok: true, supported: true, enabled: audioState.enabled, breezeActive: true };
    } catch (_e) {
      audioState.supported = false;
      audioState.initialized = true;
      return { ok: true, supported: false, enabled: audioState.enabled };
    }
  }

  function setSoundEnabled(flag) {
    audioState.enabled = Boolean(flag);
    audioState.toggleCount += 1;
    if (audioState.enabled && !audioState.initialized) {
      initOnGesture();
    }
    if (audioCtx && masterGain) {
      try {
        const now = audioCtx.currentTime || 0;
        masterGain.gain.setTargetAtTime(audioState.enabled ? 0.55 : 0.0, now, 0.03);
        if (audioState.enabled) safeResumeContext();
      } catch (_e) {}
    }
    return getAudioState();
  }

  function toggleSound() {
    return setSoundEnabled(!audioState.enabled);
  }

  function playChime(kind = 'place') {
    const cleanKind = String(kind || 'place').toLowerCase();
    audioState.lastChime = cleanKind;
    audioState.chimeCount += 1;
    if (!audioState.enabled) return { ok: true, muted: true, kind: cleanKind };
    if (!audioState.initialized) initOnGesture();
    if (!audioCtx || !masterGain) return { ok: true, muted: false, kind: cleanKind, synthesized: false };

    try {
      safeResumeContext();
      const now = audioCtx.currentTime || 0;
      const presets = {
        place: [523.25, 659.25],
        undo: [440.0, 349.23],
        heart: [587.33, 783.99, 1046.5],
        updraft: [329.63, 493.88, 659.25],
        mood: [392.0, 523.25],
      };
      const notes = presets[cleanKind] || presets.place;
      for (let i = 0; i < notes.length; i += 1) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = cleanKind === 'updraft' ? 'sine' : 'triangle';
        const t0 = now + i * 0.065;
        osc.frequency.setValueAtTime(notes[i], t0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.11, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.30);
      }
      return { ok: true, muted: false, kind: cleanKind, synthesized: true };
    } catch (_e) {
      return { ok: true, muted: false, kind: cleanKind, synthesized: false };
    }
  }

  function getAudioState() {
    return {
      ok: true,
      enabled: audioState.enabled,
      initialized: audioState.initialized,
      supported: audioState.supported,
      breezeActive: audioState.breezeActive,
      lastChime: audioState.lastChime,
      chimeCount: audioState.chimeCount,
      toggleCount: audioState.toggleCount,
      zeroAsset: true,
      serverCostUsd: '0.000000',
    };
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    const unlockOnce = () => {
      initOnGesture();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
  }

  global.AetherAudio = Object.freeze({
    initOnGesture,
    setSoundEnabled,
    toggleSound,
    playChime,
    getAudioState,
  });
})(typeof window !== 'undefined' ? window : globalThis);
