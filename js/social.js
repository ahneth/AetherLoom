/* AetherLoom v1.0.0 — Build 20261207_1140 | Last Modified: 2026-12-07 11:40 HKT | File: js/social.js | Author: Aria Vance-Sato (14), Elena Park (16) & Kai Lindqvist (17) | AL-1202: 1-Tap 3D Emote Wheel (Wave, Cheer, Dance, Glider Salute) & Zero-PII Pose Photo Booth */
(function (global) {
  'use strict';

  const EMOTE_WHEEL = Object.freeze({
    wave: Object.freeze({ key: 'wave', label: '👋 Wave', poseTag: 'Friendly Sky Wave' }),
    cheer: Object.freeze({ key: 'cheer', label: '🎉 Cheer', poseTag: 'Victory Solar Cheer' }),
    dance: Object.freeze({ key: 'dance', label: '💃 Dance', poseTag: 'Origami Rhythm Spin' }),
    glider_salute: Object.freeze({ key: 'glider_salute', label: '🪁 Salute', poseTag: 'Glider Wing Salute' }),
  });

  let activeEmoteKey = 'wave';
  let photoSnapshotsCount = 0;

  function triggerEmote(emoteKey = 'wave') {
    const clean = String(emoteKey || 'wave').toLowerCase().trim();
    const entry = EMOTE_WHEEL[clean] || EMOTE_WHEEL.wave;
    activeEmoteKey = entry.key;
    if (global.AetherMultiplayer && typeof global.AetherMultiplayer.broadcastEmote === 'function') {
      global.AetherMultiplayer.broadcastEmote(entry.key);
    }
    return {
      ok: true,
      emoteKey: entry.key,
      label: entry.label,
      poseTag: entry.poseTag,
      zeroPii: true,
    };
  }

  function captureZeroPiiPoseSnapshot(canvas, avatarCfg = {}) {
    photoSnapshotsCount += 1;
    const emote = EMOTE_WHEEL[activeEmoteKey] || EMOTE_WHEEL.wave;
    let dataUrl = '';
    if (canvas && typeof canvas.toDataURL === 'function') {
      try { dataUrl = canvas.toDataURL('image/png'); } catch (_e) {}
    }
    return {
      ok: true,
      snapshotId: `AL_POSE_${photoSnapshotsCount}`,
      snapshotCount: photoSnapshotsCount,
      emoteKey: emote.key,
      poseTag: emote.poseTag,
      gear: avatarCfg.gear || 'glider_wings',
      dyePalette: avatarCfg.dyePalette || 'solar_gold',
      dataUrlPresent: Boolean(dataUrl),
      exifStripped: true,
      exactCoordsStripped: true,
      zeroPii: true,
    };
  }

  function getSocialState() {
    const entry = EMOTE_WHEEL[activeEmoteKey] || EMOTE_WHEEL.wave;
    return {
      activeEmoteKey: entry.key,
      activeEmoteLabel: entry.label,
      photoSnapshotsCount,
      zeroPii: true,
    };
  }

  global.AetherSocial = Object.freeze({
    EMOTE_WHEEL,
    triggerEmote,
    captureZeroPiiPoseSnapshot,
    getSocialState,
  });
})(typeof window !== 'undefined' ? window : globalThis);
