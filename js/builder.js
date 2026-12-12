/* AetherLoom v1.2.1 — Build 20261212_0005 | Last Modified: 2026-12-12 00:05 HKT | File: js/builder.js | Author: Kai Lindqvist (17) & Priya Nair (18) | AL-1102 + AL-120-01 Interactive Placed Props & AL-120-03 Shareable URL/JSON Blueprints */
(function (global) {
  'use strict';

  const BLUEPRINT_STORAGE_KEY = 'aetherloom_loomcraft_blueprint_v1';
  const MAX_PIECES = 64;
  const MAX_HISTORY = 20;
  const SNAP_MODES = Object.freeze([
    Object.freeze({ key: 'free', label: '📐 Snap: Free', step: 0 }),
    Object.freeze({ key: '0.5m', label: '📐 Snap: 0.5m', step: 0.5 }),
    Object.freeze({ key: '1.0m', label: '📐 Snap: 1.0m', step: 1.0 }),
  ]);
  const PENTATONIC_HZ = Object.freeze([523.25, 587.33, 659.25, 783.99, 880.0]);
  const SKY_TELEPORT_TIERS = Object.freeze([
    Object.freeze({ name: 'Solar Plaza', x: 0, y: 1.6, z: 10 }),
    Object.freeze({ name: 'Prism Terrace', x: -24, y: 4.6, z: -20 }),
    Object.freeze({ name: 'Wind Observatory', x: 26, y: 5.6, z: -18 }),
  ]);

  const PIECE_CATALOG = Object.freeze({
    platform: Object.freeze({ key: 'platform', label: '🟦 Platform', color: '#38bdf8', accent: '#f8fafc', height: 0.6, interactive: false }),
    arch: Object.freeze({ key: 'arch', label: '⛩️ Origami Arch', color: '#facc15', accent: '#fb7185', height: 3.2, interactive: false }),
    lantern: Object.freeze({ key: 'lantern', label: '🏮 Lantern', color: '#fde047', accent: '#f97316', height: 2.2, interactive: true, action: 'toggle_beacon' }),
    bounce_pad: Object.freeze({ key: 'bounce_pad', label: '⚡ Bounce Pad', color: '#4ade80', accent: '#ffffff', height: 0.5, interactive: false }),
    zip_anchor: Object.freeze({ key: 'zip_anchor', label: '🪝 Zip Anchor', color: '#c084fc', accent: '#38bdf8', height: 2.8, interactive: false }),
    solar_bench: Object.freeze({ key: 'solar_bench', label: '🪑 Solar Bench', color: '#f59e0b', accent: '#fef3c7', height: 1.1, interactive: true, action: 'sit_bench' }),
    solar_beacon: Object.freeze({ key: 'solar_beacon', label: '🔥 Solar Beacon', color: '#facc15', accent: '#38bdf8', height: 2.8, interactive: true, action: 'toggle_beacon' }),
    wind_chime: Object.freeze({ key: 'wind_chime', label: '🔔 Wind Chime', color: '#38bdf8', accent: '#fde047', height: 2.6, interactive: true, action: 'play_chime' }),
    sky_teleporter: Object.freeze({ key: 'sky_teleporter', label: '🌀 Sky Teleporter', color: '#a855f7', accent: '#38bdf8', height: 0.8, interactive: true, action: 'teleport_tier' }),
  });

  let selectedPieceKey = 'platform';
  let currentRotationDeg = 0;
  let placedPieces = [];
  let undoStack = [];
  let redoStack = [];
  let snapModeIndex = 2; // Default 1.0m snap
  let chimeStepIndex = 0;
  let teleportTierIndex = 0;
  let lastShareCode = '';

  function clonePieces(arr) {
    return arr.map((pc) => ({ ...pc }));
  }

  function pushUndoSnapshot() {
    undoStack.push(clonePieces(placedPieces));
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack = [];
  }

  function getSnapMeta() {
    return SNAP_MODES[snapModeIndex] || SNAP_MODES[2];
  }

  function snapCoord(val) {
    const n = Number(val || 0);
    const step = getSnapMeta().step;
    if (!step || step <= 0) return Math.round(n * 100) / 100;
    return Math.round(n / step) * step;
  }

  function setSnapGridMode(modeKey) {
    const clean = String(modeKey || '1.0m').toLowerCase().trim();
    const idx = SNAP_MODES.findIndex((m) => m.key === clean);
    if (idx < 0) return { ok: false, reason: 'INVALID_SNAP_MODE' };
    snapModeIndex = idx;
    const meta = getSnapMeta();
    return { ok: true, snapMode: meta.key, snapLabel: meta.label, snapStep: meta.step };
  }

  function cycleSnapGrid() {
    snapModeIndex = (snapModeIndex + 1) % SNAP_MODES.length;
    const meta = getSnapMeta();
    return { ok: true, snapMode: meta.key, snapLabel: meta.label, snapStep: meta.step };
  }

  function undoLastAction() {
    if (undoStack.length === 0) {
      return { ok: false, reason: 'EMPTY_UNDO_STACK', totalPieces: placedPieces.length, undoDepth: 0, redoDepth: redoStack.length };
    }
    redoStack.push(clonePieces(placedPieces));
    if (redoStack.length > MAX_HISTORY) redoStack.shift();
    placedPieces = undoStack.pop();
    return { ok: true, totalPieces: placedPieces.length, undoDepth: undoStack.length, redoDepth: redoStack.length };
  }

  function redoLastAction() {
    if (redoStack.length === 0) {
      return { ok: false, reason: 'EMPTY_REDO_STACK', totalPieces: placedPieces.length, undoDepth: undoStack.length, redoDepth: 0 };
    }
    undoStack.push(clonePieces(placedPieces));
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    placedPieces = redoStack.pop();
    return { ok: true, totalPieces: placedPieces.length, undoDepth: undoStack.length, redoDepth: redoStack.length };
  }

  function playHarmonicNote(freqHz) {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return false;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freqHz;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.56);
      return true;
    } catch (_e) {
      return false;
    }
  }

  function selectPieceType(pieceKey) {
    const clean = String(pieceKey || 'platform').toLowerCase().trim();
    if (!PIECE_CATALOG[clean]) return { ok: false, reason: 'INVALID_PIECE' };
    selectedPieceKey = clean;
    return { ok: true, selectedPieceKey, pieceMeta: PIECE_CATALOG[clean] };
  }

  function rotateSelection(deltaDeg = 45) {
    currentRotationDeg = (currentRotationDeg + Number(deltaDeg || 45) + 360) % 360;
    return { ok: true, rotationDeg: currentRotationDeg };
  }

  function placePieceNearPlayer(player) {
    if (placedPieces.length >= MAX_PIECES) {
      return { ok: false, reason: 'BLUEPRINT_LIMIT_REACHED', count: placedPieces.length };
    }
    const p = player || { x: 0, y: 1.6, z: 10, yaw: 0 };
    const forwardDist = 6;
    const wx = snapCoord(p.x - Math.sin(p.yaw || 0) * forwardDist);
    const wz = snapCoord(p.z - Math.cos(p.yaw || 0) * forwardDist);
    const wy = Math.max(0, Math.round((p.y || 1.6) - 1.6));
    const piece = {
      id: `LC_${placedPieces.length + 1}_${selectedPieceKey}`,
      type: selectedPieceKey,
      x: wx,
      y: wy,
      z: wz,
      rotDeg: currentRotationDeg,
      lit: selectedPieceKey === 'solar_beacon' || selectedPieceKey === 'lantern',
    };
    pushUndoSnapshot();
    placedPieces.push(piece);
    return { ok: true, piece, totalPieces: placedPieces.length, snapMode: getSnapMeta().key, undoDepth: undoStack.length, redoDepth: redoStack.length, zeroPii: true };
  }

  // AL-120-01: Live E / btnActionInteract on placed interactive Solarpunk props
  function interactWithNearestProp(player, maxDist = 14) {
    if (!player || placedPieces.length === 0) return { ok: false, reason: 'NO_NEARBY_PROP' };
    let best = null;
    let bestD = maxDist;
    for (let i = 0; i < placedPieces.length; i += 1) {
      const pc = placedPieces[i];
      const meta = PIECE_CATALOG[pc.type];
      if (!meta || !meta.interactive) continue;
      const dx = (pc.x || 0) - (player.x || 0);
      const dz = (pc.z || 0) - (player.z || 0);
      const d = Math.hypot(dx, dz);
      if (d <= bestD) {
        bestD = d;
        best = pc;
      }
    }
    if (!best) return { ok: false, reason: 'NO_NEARBY_PROP' };
    const meta = PIECE_CATALOG[best.type];
    if (meta.action === 'sit_bench') {
      player.isSeated = !player.isSeated;
      if (global.AetherCozy && typeof global.AetherCozy.recordCozyEvent === 'function' && player.isSeated) {
        global.AetherCozy.recordCozyEvent('rest_bench', 1);
      }
      return { ok: true, action: 'sit_bench', pieceId: best.id, isSeated: player.isSeated, label: player.isSeated ? '🪑 Resting on Solar Bench (+Aura)' : '🚶 Stood up from Solar Bench' };
    }
    if (meta.action === 'toggle_beacon') {
      best.lit = !best.lit;
      if (best.lit && global.AetherCozy && typeof global.AetherCozy.recordCozyEvent === 'function') {
        global.AetherCozy.recordCozyEvent('light_beacons', 1);
      }
      return { ok: true, action: 'toggle_beacon', pieceId: best.id, lit: best.lit, label: best.lit ? '🔥 Solar Beacon Lit — Warm Glow & Light Recharge Active!' : '🌙 Solar Beacon Dimmed' };
    }
    if (meta.action === 'play_chime') {
      const freq = PENTATONIC_HZ[chimeStepIndex % PENTATONIC_HZ.length];
      chimeStepIndex += 1;
      const audioPlayed = playHarmonicNote(freq);
      if (global.AetherCozy && typeof global.AetherCozy.recordCozyEvent === 'function') {
        global.AetherCozy.recordCozyEvent('chime_melody', 1);
      }
      return { ok: true, action: 'play_chime', pieceId: best.id, freqHz: freq, audioPlayed, label: `🔔 Harmonic Wind Chime (${Math.round(freq)}Hz Pentatonic)` };
    }
    if (meta.action === 'teleport_tier') {
      teleportTierIndex = (teleportTierIndex + 1) % SKY_TELEPORT_TIERS.length;
      const dest = SKY_TELEPORT_TIERS[teleportTierIndex];
      player.x = dest.x;
      player.y = dest.y;
      player.z = dest.z;
      player.vy = 0;
      player.isGrounded = true;
      player.isGliding = false;
      player.activeIslandName = dest.name;
      return { ok: true, action: 'teleport_tier', pieceId: best.id, destination: dest.name, label: `🌀 Sky-Teleported to ${dest.name}!` };
    }
    return { ok: false, reason: 'UNSUPPORTED_ACTION' };
  }

  function deleteLastPiece() {
    if (undoStack.length > 0) return undoLastAction();
    if (placedPieces.length === 0) return { ok: false, reason: 'EMPTY_BLUEPRINT', totalPieces: 0 };
    pushUndoSnapshot();
    const removed = placedPieces.pop();
    return { ok: true, removed, totalPieces: placedPieces.length, undoDepth: undoStack.length, redoDepth: redoStack.length };
  }

  function clearBlueprint() {
    if (placedPieces.length > 0) pushUndoSnapshot();
    placedPieces = [];
    return { ok: true, totalPieces: 0, undoDepth: undoStack.length, redoDepth: redoStack.length };
  }

  function exportBlueprintJson() {
    return JSON.stringify({
      schema: 'aetherloom_blueprint_v2',
      zeroPii: true,
      pieces: placedPieces,
    });
  }

  function importBlueprintJson(rawJson) {
    try {
      const parsed = JSON.parse(String(rawJson || '{}'));
      if (!parsed || !Array.isArray(parsed.pieces)) {
        return { ok: false, reason: 'INVALID_SCHEMA' };
      }
      const clean = [];
      for (let i = 0; i < Math.min(MAX_PIECES, parsed.pieces.length); i += 1) {
        const it = parsed.pieces[i];
        if (it && PIECE_CATALOG[it.type]) {
          clean.push({
            id: `LC_${clean.length + 1}_${it.type}`,
            type: it.type,
            x: snapCoord(it.x),
            y: Math.max(-10, Math.min(60, Math.round(Number(it.y || 0)))),
            z: snapCoord(it.z),
            rotDeg: Math.round(Number(it.rotDeg || 0)) % 360,
            lit: Boolean(it.lit),
          });
        }
      }
      pushUndoSnapshot();
      placedPieces = clean;
      return { ok: true, totalPieces: placedPieces.length, undoDepth: undoStack.length, redoDepth: redoStack.length, zeroPii: true };
    } catch (_e) {
      return { ok: false, reason: 'JSON_PARSE_ERROR' };
    }
  }

  // AL-120-03: 1-Click Shareable Island Blueprints (Compact base64url #bp= code, $0.000000 server cost)
  function encodeBase64Url(str) {
    if (typeof btoa === 'function') {
      return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(str, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    return '';
  }

  function decodeBase64Url(b64u) {
    const clean = String(b64u || '').replace(/-/g, '+').replace(/_/g, '/');
    const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
    if (typeof atob === 'function') {
      return decodeURIComponent(escape(atob(clean + pad)));
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(clean + pad, 'base64').toString('utf8');
    }
    return '';
  }

  function exportShareableBlueprintUrl() {
    const compact = {
      v: 2,
      p: placedPieces.map((pc) => [pc.type, pc.x, pc.y, pc.z, pc.rotDeg, pc.lit ? 1 : 0]),
    };
    const code = encodeBase64Url(JSON.stringify(compact));
    lastShareCode = code;
    let url = `#bp=${code}`;
    try {
      if (typeof window !== 'undefined' && window.location && window.location.href) {
        const base = window.location.href.split('#')[0];
        url = `${base}#bp=${code}`;
      }
    } catch (_e) {}
    return { ok: true, code, url, totalPieces: placedPieces.length, zeroPii: true, serverCostUsd: '0.000000' };
  }

  function importShareableBlueprintCode(rawCodeOrUrl) {
    try {
      const raw = String(rawCodeOrUrl || lastShareCode || '').trim();
      const idx = raw.indexOf('#bp=');
      const token = idx >= 0 ? raw.slice(idx + 4) : raw;
      if (!token) return { ok: false, reason: 'EMPTY_SHARE_CODE' };
      const jsonStr = decodeBase64Url(token);
      const parsed = JSON.parse(jsonStr);
      if (!parsed || !Array.isArray(parsed.p)) return { ok: false, reason: 'INVALID_SHARE_SCHEMA' };
      const mapped = parsed.p.slice(0, MAX_PIECES).map((row) => ({
        type: row[0], x: row[1], y: row[2], z: row[3], rotDeg: row[4], lit: Boolean(row[5]),
      }));
      return importBlueprintJson(JSON.stringify({ schema: 'aetherloom_blueprint_v2', pieces: mapped }));
    } catch (_e) {
      return { ok: false, reason: 'INVALID_SHARE_CODE' };
    }
  }

  function hydrateBlueprintFromHash() {
    try {
      if (typeof window !== 'undefined' && window.location && window.location.hash && window.location.hash.indexOf('#bp=') === 0) {
        return importShareableBlueprintCode(window.location.hash);
      }
    } catch (_e) {}
    return { ok: false, reason: 'NO_HASH_BLUEPRINT' };
  }

  function saveBlueprintToStorage() {
    const jsonStr = exportBlueprintJson();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(BLUEPRINT_STORAGE_KEY, jsonStr);
      }
    } catch (_e) {}
    return { ok: true, totalPieces: placedPieces.length, bytes: jsonStr.length, zeroPii: true };
  }

  function loadBlueprintFromStorage() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(BLUEPRINT_STORAGE_KEY);
        if (raw) return importBlueprintJson(raw);
      }
    } catch (_e) {}
    return { ok: true, totalPieces: placedPieces.length, zeroPii: true };
  }

  function getBuilderState() {
    const litBeaconsCount = placedPieces.filter((pc) => (pc.type === 'solar_beacon' || pc.type === 'lantern') && pc.lit).length;
    return {
      selectedPieceKey,
      rotationDeg: currentRotationDeg,
      totalPieces: placedPieces.length,
      maxPieces: MAX_PIECES,
      litBeaconsCount,
      lastShareCode,
      snapMode: getSnapMeta().key,
      snapLabel: getSnapMeta().label,
      snapStep: getSnapMeta().step,
      undoDepth: undoStack.length,
      redoDepth: redoStack.length,
      maxHistory: MAX_HISTORY,
      pieces: placedPieces.slice(),
    };
  }

  global.AetherBuilder = Object.freeze({
    BLUEPRINT_STORAGE_KEY,
    PIECE_CATALOG,
    selectPieceType,
    rotateSelection,
    placePieceNearPlayer,
    interactWithNearestProp,
    setSnapGridMode,
    cycleSnapGrid,
    undoLastAction,
    redoLastAction,
    deleteLastPiece,
    clearBlueprint,
    exportBlueprintJson,
    importBlueprintJson,
    exportShareableBlueprintUrl,
    importShareableBlueprintCode,
    hydrateBlueprintFromHash,
    saveBlueprintToStorage,
    loadBlueprintFromStorage,
    getBuilderState,
  });
})(typeof window !== 'undefined' ? window : globalThis);
