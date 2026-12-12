/* AetherLoom v1.2.1 — Build 20261212_0005 | Last Modified: 2026-12-12 00:05 HKT | File: js/missions.js | Author: Ronan Sterling-Kwan (15), Kai Lindqvist (17) & Priya Nair (18) | AL-1101: 3 Playable 3D Solo Missions with Glowing Beacon Trails & Aether Thread Rewards */
(function (global) {
  'use strict';

  const MISSION_CATALOG = Object.freeze([
    Object.freeze({
      id: 'sky_glider_run',
      title: 'Sky-Relic Glider Run',
      shortLabel: '🪂 Glider Run',
      threadReward: 60,
      beaconColor: '#38bdf8',
      beacons: Object.freeze([
        { id: 'GR_1', x: 0, y: 5.5, z: -12 },
        { id: 'GR_2', x: -12, y: 8.5, z: -20 },
        { id: 'GR_3', x: -24, y: 9.0, z: -26 },
        { id: 'GR_4', x: 0, y: 15.0, z: -44 },
      ]),
    }),
    Object.freeze({
      id: 'prism_resonance',
      title: 'Prism Resonance Puzzle',
      shortLabel: '💎 Prism Puzzle',
      threadReward: 75,
      beaconColor: '#f472b6',
      beacons: Object.freeze([
        { id: 'PR_1', x: 10, y: 2.5, z: -8 },
        { id: 'PR_2', x: 22, y: 8.0, z: -18 },
        { id: 'PR_3', x: 26, y: 9.5, z: -24 },
      ]),
    }),
    Object.freeze({
      id: 'vista_parkour',
      title: 'Vista Parkour Trial',
      shortLabel: '⛰️ Vista Trial',
      threadReward: 90,
      beaconColor: '#facc15',
      beacons: Object.freeze([
        { id: 'VP_1', x: -6, y: 3.5, z: -8 },
        { id: 'VP_2', x: -16, y: 6.5, z: -18 },
        { id: 'VP_3', x: -10, y: 11.0, z: -34 },
        { id: 'VP_4', x: 0, y: 14.5, z: -48 },
      ]),
    }),
  ]);

  let activeMissionId = null;
  let activeBeaconIndex = 0;

  function listMissions() {
    return MISSION_CATALOG;
  }

  function getMissionById(id) {
    return MISSION_CATALOG.find((m) => m.id === String(id || '').trim()) || null;
  }

  function startMission(missionId) {
    const m = getMissionById(missionId);
    if (!m) return { ok: false, reason: 'UNKNOWN_MISSION' };
    activeMissionId = m.id;
    activeBeaconIndex = 0;
    return {
      ok: true,
      missionId: m.id,
      title: m.title,
      totalBeacons: m.beacons.length,
      threadReward: m.threadReward,
      nextBeacon: m.beacons[0],
      zeroPii: true,
    };
  }

  function abortMission() {
    activeMissionId = null;
    activeBeaconIndex = 0;
    return { ok: true, activeMissionId: null };
  }

  function getActiveMissionStatus() {
    const m = getMissionById(activeMissionId);
    if (!m) {
      return { active: false, missionId: null, title: 'Free Explore', beaconIndex: 0, totalBeacons: 0, beacons: [] };
    }
    return {
      active: true,
      missionId: m.id,
      title: m.title,
      shortLabel: m.shortLabel,
      beaconColor: m.beaconColor,
      beaconIndex: activeBeaconIndex,
      totalBeacons: m.beacons.length,
      nextBeacon: m.beacons[activeBeaconIndex] || null,
      beacons: m.beacons,
      threadReward: m.threadReward,
    };
  }

  function advanceBeacon(stateRef) {
    const m = getMissionById(activeMissionId);
    if (!m) return { ok: false, reason: 'NO_ACTIVE_MISSION' };
    activeBeaconIndex += 1;
    if (activeBeaconIndex >= m.beacons.length) {
      const reward = m.threadReward;
      const completedId = m.id;
      const completedTitle = m.title;
      activeMissionId = null;
      activeBeaconIndex = 0;
      if (stateRef && global.AetherState && typeof global.AetherState.awardAetherThread === 'function') {
        global.AetherState.awardAetherThread(reward, completedId);
      }
      return {
        ok: true,
        completed: true,
        missionId: completedId,
        title: completedTitle,
        threadAwarded: reward,
        zeroPii: true,
      };
    }
    return {
      ok: true,
      completed: false,
      missionId: m.id,
      beaconIndex: activeBeaconIndex,
      totalBeacons: m.beacons.length,
      nextBeacon: m.beacons[activeBeaconIndex],
    };
  }

  function checkPlayerBeaconProximity(player, stateRef) {
    const m = getMissionById(activeMissionId);
    if (!m || !player) return null;
    const target = m.beacons[activeBeaconIndex];
    if (!target) return null;
    const dist = Math.hypot(player.x - target.x, player.y - target.y, player.z - target.z);
    if (dist < 4.0) {
      return advanceBeacon(stateRef);
    }
    return null;
  }

  global.AetherMissions = Object.freeze({
    MISSION_CATALOG,
    listMissions,
    getMissionById,
    startMission,
    abortMission,
    getActiveMissionStatus,
    advanceBeacon,
    checkPlayerBeaconProximity,
  });
})(typeof window !== 'undefined' ? window : globalThis);
