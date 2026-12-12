/* AetherLoom v1.2.1 — Build 20261212_0005 | Last Modified: 2026-12-12 00:05 HKT | File: js/social.js | Author: Aria Vance-Sato (14), Elena Park (16) & Kai Lindqvist (17) | AL-120-02: 6-Emote Non-Verbal Wheel, Co-Op Proximity Light-Sharing Aura & Zero-PII Pose Photo Booth */
(function (global) {
  'use strict';

  const EMOTE_WHEEL = Object.freeze({
    wave: Object.freeze({ key: 'wave', label: '👋 Wave', poseTag: 'Friendly Sky Wave' }),
    cheer: Object.freeze({ key: 'cheer', label: '🎉 Cheer', poseTag: 'Victory Solar Cheer' }),
    sit_rest: Object.freeze({ key: 'sit_rest', label: '🪑 Sit / Rest', poseTag: 'Calm Solarpunk Rest' }),
    light_beacon: Object.freeze({ key: 'light_beacon', label: '🔥 Light Beacon', poseTag: 'Co-Op Light Share' }),
    musical_chime: Object.freeze({ key: 'musical_chime', label: '🔔 Musical Chime', poseTag: 'Pentatonic Sky Chime' }),
    heart_spark: Object.freeze({ key: 'heart_spark', label: '💛 Heart Spark', poseTag: 'Warm Gratitude Spark' }),
    dance: Object.freeze({ key: 'dance', label: '💃 Dance', poseTag: 'Origami Rhythm Spin' }),
    glider_salute: Object.freeze({ key: 'glider_salute', label: '🪁 Salute', poseTag: 'Glider Wing Salute' }),
  });

  let activeEmoteKey = 'wave';
  let photoSnapshotsCount = 0;
  let lightEnergyPct = 100;
  let auraRecharging = false;

  function triggerEmote(emoteKey = 'wave') {
    const clean = String(emoteKey || 'wave').toLowerCase().trim();
    const entry = EMOTE_WHEEL[clean] || EMOTE_WHEEL.wave;
    activeEmoteKey = entry.key;
    if (entry.key === 'light_beacon' || entry.key === 'heart_spark') {
      lightEnergyPct = Math.min(100, lightEnergyPct + 15);
      auraRecharging = true;
      if (entry.key === 'light_beacon' && global.AetherCozy && typeof global.AetherCozy.recordCozyEvent === 'function') {
        global.AetherCozy.recordCozyEvent('light_beacons', 1);
      }
    } else if (entry.key === 'sit_rest' && global.AetherCozy && typeof global.AetherCozy.recordCozyEvent === 'function') {
      global.AetherCozy.recordCozyEvent('rest_bench', 1);
    } else if (entry.key === 'musical_chime' && global.AetherCozy && typeof global.AetherCozy.recordCozyEvent === 'function') {
      global.AetherCozy.recordCozyEvent('chime_melody', 1);
    }
    if (global.AetherMultiplayer && typeof global.AetherMultiplayer.broadcastEmote === 'function') {
      global.AetherMultiplayer.broadcastEmote(entry.key);
    }
    return {
      ok: true,
      emoteKey: entry.key,
      label: entry.label,
      poseTag: entry.poseTag,
      lightEnergyPct,
      zeroPii: true,
    };
  }

  function updateProximityLightAura(player, pieces = [], mpStatus = {}) {
    let nearBeacon = false;
    const px = (player && player.x) || 0;
    const pz = (player && player.z) || 0;
    for (let i = 0; i < pieces.length; i += 1) {
      const pc = pieces[i];
      if ((pc.type === 'solar_beacon' || pc.type === 'lantern') && pc.lit) {
        if (Math.hypot((pc.x || 0) - px, (pc.z || 0) - pz) <= 14) {
          nearBeacon = true;
          break;
        }
      }
    }
    const nearPeer = Boolean(mpStatus && Number(mpStatus.connectedPeers || 0) > 0);
    auraRecharging = nearBeacon || nearPeer;
    if (auraRecharging) {
      lightEnergyPct = Math.min(100, lightEnergyPct + 10);
    }
    return {
      lightEnergyPct,
      auraRecharging,
      source: nearBeacon ? 'Solar Beacon' : nearPeer ? 'Plaza Companion' : 'Steady',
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
      lightEnergyPct,
      auraRecharging,
      zeroPii: true,
    };
  }

  global.AetherSocial = Object.freeze({
    EMOTE_WHEEL,
    triggerEmote,
    updateProximityLightAura,
    captureZeroPiiPoseSnapshot,
    getSocialState,
  });
})(typeof window !== 'undefined' ? window : globalThis);
