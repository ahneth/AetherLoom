/* AetherLoom v1.5.1 — Build 20261229_2345 | Last Modified: 2026-12-29 23:45 HKT | File: js/builder.js | Author: Kai Lindqvist (17) & Priya Nair (18) | AL-130-02: 2-Tap Starter Island Blueprints (Windmill Terrace & Shrine Sanctuary) loaded via local JSON Blueprint Engine ($0.000000 COGS) */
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
  let lanternGlowEnabled = true;
  const WORLD_SLOT_PREFIX = 'aetherloom_world_slot_';
  const ACTIVE_WORLD_SLOT_KEY = 'aetherloom_active_world_slot';
  let activeWorldSlot = 1;
  try {
    if (typeof localStorage !== 'undefined') {
      const savedSlot = Number(localStorage.getItem(ACTIVE_WORLD_SLOT_KEY) || 1);
      if (savedSlot >= 1 && savedSlot <= 3) activeWorldSlot = savedSlot;
    }
  } catch (_e) {}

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

  // AL-123-03: Raycast Click-to-Place at exact snapped 3D surface coordinates
  function placePieceAt(wx, wy, wz) {
    if (placedPieces.length >= MAX_PIECES) {
      return { ok: false, reason: 'MAX_PIECES_REACHED', totalPieces: placedPieces.length };
    }
    pushUndoSnapshot();
    const meta = PIECE_CATALOG[selectedPieceKey] || PIECE_CATALOG.platform;
    const piece = {
      id: `PIECE_${Date.now()}_${placedPieces.length + 1}`,
      type: selectedPieceKey,
      name: meta.name,
      x: snapCoord(Number(wx || 0)),
      y: Math.max(0, Number(Number(wy || 0).toFixed(2))),
      z: snapCoord(Number(wz || 0)),
      rotDeg: currentRotationDeg,
      color: meta.color,
    };
    placedPieces.push(piece);
    return {
      ok: true,
      piece,
      totalPieces: placedPieces.length,
      snapMode: getSnapMeta().key,
      undoDepth: undoStack.length,
      redoDepth: redoStack.length,
    };
  }

  // AL-123-03: Raycast Right-Click-to-Remove specific 3D piece by ID
  function removePieceById(pieceId) {
    const idx = placedPieces.findIndex((p) => p.id === pieceId);
    if (idx === -1) {
      return { ok: false, reason: 'PIECE_NOT_FOUND', totalPieces: placedPieces.length };
    }
    pushUndoSnapshot();
    const removed = placedPieces.splice(idx, 1)[0];
    return {
      ok: true,
      removed,
      totalPieces: placedPieces.length,
      undoDepth: undoStack.length,
      redoDepth: redoStack.length,
    };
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
    activeIslandPresetKey = null;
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


  // AL-124-03: 3 Cozy Starter Blueprints (Deterministic, Proximate to Camera, 1-Tap Undoable)
  const STARTER_BLUEPRINTS = Object.freeze({
    archway: Object.freeze({
      key: 'archway',
      label: '⛩️ Archway',
      pieces: Object.freeze([
        Object.freeze({ type: 'platform', dx: 0, dy: 0, dz: 0, rot: 0 }),
        Object.freeze({ type: 'arch', dx: 0, dy: 0, dz: 0, rot: 0 }),
        Object.freeze({ type: 'lantern', dx: -2.0, dy: 0, dz: 0.4, rot: 0, lit: true }),
        Object.freeze({ type: 'lantern', dx: 2.0, dy: 0, dz: 0.4, rot: 0, lit: true }),
        Object.freeze({ type: 'wind_chime', dx: 0, dy: 0, dz: -1.4, rot: 0 }),
      ]),
    }),
    lantern_shrine: Object.freeze({
      key: 'lantern_shrine',
      label: '🏮 Lantern Shrine',
      pieces: Object.freeze([
        Object.freeze({ type: 'platform', dx: 0, dy: 0, dz: 0, rot: 0 }),
        Object.freeze({ type: 'solar_beacon', dx: 0, dy: 0, dz: 0, rot: 0, lit: true }),
        Object.freeze({ type: 'lantern', dx: -1.8, dy: 0, dz: -1.2, rot: 0, lit: true }),
        Object.freeze({ type: 'lantern', dx: 1.8, dy: 0, dz: -1.2, rot: 0, lit: true }),
        Object.freeze({ type: 'lantern', dx: 0, dy: 0, dz: -2.2, rot: 0, lit: true }),
        Object.freeze({ type: 'solar_bench', dx: 0, dy: 0, dz: 2.0, rot: 180 }),
      ]),
    }),
    garden_gazebo: Object.freeze({
      key: 'garden_gazebo',
      label: '🌿 Garden Gazebo',
      pieces: Object.freeze([
        Object.freeze({ type: 'platform', dx: -1.1, dy: 0, dz: 0, rot: 0 }),
        Object.freeze({ type: 'platform', dx: 1.1, dy: 0, dz: 0, rot: 0 }),
        Object.freeze({ type: 'arch', dx: 0, dy: 0, dz: -1.4, rot: 0 }),
        Object.freeze({ type: 'arch', dx: 0, dy: 0, dz: 1.4, rot: 0 }),
        Object.freeze({ type: 'solar_bench', dx: 0, dy: 0, dz: 0, rot: 0 }),
        Object.freeze({ type: 'lantern', dx: -2.2, dy: 0, dz: 1.4, rot: 0, lit: true }),
        Object.freeze({ type: 'lantern', dx: 2.2, dy: 0, dz: 1.4, rot: 0, lit: true }),
      ]),
    }),
  });

  function spawnStarterBlueprint(blueprintKey, player, camera) {
    const bp = STARTER_BLUEPRINTS[blueprintKey];
    if (!bp) return { ok: false, reason: 'UNKNOWN_BLUEPRINT' };
    const needed = bp.pieces.length;
    if (placedPieces.length + needed > MAX_PIECES) {
      return { ok: false, reason: 'MAX_PIECES_REACHED', needed, remaining: MAX_PIECES - placedPieces.length };
    }
    pushUndoSnapshot();
    const px = Number(player && player.x || 0);
    const py = Math.max(0, Number(player && player.y || 1.6) - 1.6);
    const pz = Number(player && player.z || 10);
    const yaw = Number(camera && typeof camera.yaw === 'number' ? camera.yaw : (player && player.facingYaw) || 0);
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const baseDist = 5.5;
    const cx = px + fwdX * baseDist;
    const cz = pz + fwdZ * baseDist;
    const baseRotDeg = Math.round(((yaw * 180) / Math.PI) / 45) * 45;
    const spawned = [];
    for (let i = 0; i < bp.pieces.length; i += 1) {
      const def = bp.pieces[i];
      const wx = snapCoord(cx + rightX * def.dx + fwdX * def.dz);
      const wz = snapCoord(cz + rightZ * def.dx + fwdZ * def.dz);
      const wy = Number((py + (def.dy || 0)).toFixed(2));
      const piece = {
        id: `bp_${bp.key}_${Date.now()}_${i}`,
        type: def.type,
        x: wx,
        y: wy,
        z: wz,
        rotationDeg: (baseRotDeg + (def.rot || 0) + 360) % 360,
        lit: Boolean(def.lit),
        chimeIndex: 0,
        blueprintKey: bp.key,
      };
      placedPieces.push(piece);
      spawned.push(piece);
    }
    saveBlueprintToStorage();
    return {
      ok: true,
      blueprintKey: bp.key,
      label: bp.label,
      addedCount: spawned.length,
      totalPieces: placedPieces.length,
      undoDepth: undoStack.length,
    };
  }


  // AL-130-02: 2-Tap Zero-COGS Solarpunk Starter Island Blueprints (Loaded via Local JSON Blueprint Engine)
  let activeIslandPresetKey = null;

  const STARTER_ISLAND_BLUEPRINTS = Object.freeze({
    windmill_terrace: Object.freeze({
      key: 'windmill_terrace',
      label: '🌬️ Windmill Terrace',
      json: Object.freeze({
        schema: 'aetherloom_blueprint_v2',
        presetKey: 'windmill_terrace',
        zeroPii: true,
        pieces: Object.freeze([
          Object.freeze({ type: 'platform', x: 0, y: 0, z: 2, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'platform', x: -3, y: 0, z: 2, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'platform', x: 3, y: 0, z: 2, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'platform', x: 0, y: 1, z: -1, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'arch', x: 0, y: 0, z: 4, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'arch', x: 0, y: 1, z: -1, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'solar_beacon', x: 0, y: 2, z: -1, rotDeg: 0, lit: true }),
          Object.freeze({ type: 'lantern', x: -3, y: 0, z: 4, rotDeg: 0, lit: true }),
          Object.freeze({ type: 'lantern', x: 3, y: 0, z: 4, rotDeg: 0, lit: true }),
          Object.freeze({ type: 'lantern', x: -3, y: 0, z: 0, rotDeg: 0, lit: true }),
          Object.freeze({ type: 'lantern', x: 3, y: 0, z: 0, rotDeg: 0, lit: true }),
          Object.freeze({ type: 'solar_bench', x: -2, y: 0, z: 2, rotDeg: 90, lit: false }),
          Object.freeze({ type: 'wind_chime', x: 2, y: 0, z: 2, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'bounce_pad', x: 0, y: 0, z: 6, rotDeg: 0, lit: false }),
        ]),
      }),
    }),
    shrine_sanctuary: Object.freeze({
      key: 'shrine_sanctuary',
      label: '⛩️ Shrine Sanctuary',
      json: Object.freeze({
        schema: 'aetherloom_blueprint_v2',
        presetKey: 'shrine_sanctuary',
        zeroPii: true,
        pieces: Object.freeze([
          Object.freeze({ type: 'platform', x: 0, y: 0, z: 2, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'platform', x: -2, y: 0, z: 2, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'platform', x: 2, y: 0, z: 2, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'platform', x: 0, y: 0, z: -1, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'arch', x: 0, y: 0, z: 5, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'arch', x: 0, y: 0, z: 2, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'arch', x: 0, y: 0, z: -1, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'solar_beacon', x: 0, y: 1, z: -1, rotDeg: 0, lit: true }),
          Object.freeze({ type: 'lantern', x: -3, y: 0, z: 5, rotDeg: 0, lit: true }),
          Object.freeze({ type: 'lantern', x: 3, y: 0, z: 5, rotDeg: 0, lit: true }),
          Object.freeze({ type: 'lantern', x: -3, y: 0, z: -1, rotDeg: 0, lit: true }),
          Object.freeze({ type: 'lantern', x: 3, y: 0, z: -1, rotDeg: 0, lit: true }),
          Object.freeze({ type: 'wind_chime', x: -2, y: 0, z: 3, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'solar_bench', x: 2, y: 0, z: 3, rotDeg: 270, lit: false }),
          Object.freeze({ type: 'platform', x: -2, y: 0, z: -1, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'platform', x: 2, y: 0, z: -1, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'platform', x: 0, y: 0, z: 5, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'lantern', x: -1, y: 0, z: 6, rotDeg: 0, lit: true }),
          Object.freeze({ type: 'lantern', x: 1, y: 0, z: 6, rotDeg: 0, lit: true }),
          Object.freeze({ type: 'wind_chime', x: 2, y: 0, z: -2, rotDeg: 0, lit: false }),
          Object.freeze({ type: 'solar_bench', x: -2, y: 0, z: -2, rotDeg: 90, lit: false }),
          Object.freeze({ type: 'bounce_pad', x: 0, y: 0, z: 7, rotDeg: 0, lit: false }),
        ]),
      }),
    }),
  });

  function loadStarterIslandBlueprint(presetKey) {
    const preset = STARTER_ISLAND_BLUEPRINTS[presetKey];
    if (!preset) return { ok: false, reason: 'UNKNOWN_ISLAND_PRESET' };
    const imported = importBlueprintJson(JSON.stringify(preset.json));
    if (!imported || !imported.ok) return imported || { ok: false, reason: 'IMPORT_FAILED' };
    activeIslandPresetKey = preset.key;
    saveBlueprintToStorage();
    return {
      ok: true,
      presetKey: preset.key,
      label: preset.label,
      totalPieces: imported.totalPieces,
      undoDepth: imported.undoDepth,
      viaJsonEngine: true,
      zeroPii: true,
      serverCostUsd: '0.000000',
    };
  }

  // AL-126-01: Interactive 1-Tap Lantern Glow Toggle (shared pool & mood-synced halos)
  function isLanternGlowEnabled() {
    return Boolean(lanternGlowEnabled);
  }

  function toggleLanternGlow(forceState) {
    lanternGlowEnabled = typeof forceState === 'boolean' ? forceState : !lanternGlowEnabled;
    for (let i = 0; i < placedPieces.length; i += 1) {
      const pc = placedPieces[i];
      if (pc.type === 'lantern' || pc.type === 'solar_beacon') {
        pc.lit = lanternGlowEnabled;
      }
    }
    return {
      ok: true,
      lanternGlowEnabled,
      litBeaconsCount: placedPieces.filter((pc) => (pc.type === 'solar_beacon' || pc.type === 'lantern') && pc.lit).length,
      label: lanternGlowEnabled
        ? '🏮 Lantern Glow On — Warm halos brightened for Golden & Starlight skies'
        : '🌙 Lantern Glow Dimmed — Cozy low-light mode active',
    };
  }

  // AL-126-03: 3-Slot Local World Save Switcher (localStorage, $0.000000 COGS, Zero-PII)
  function normalizeSlotNum(slotNum) {
    const n = Math.round(Number(slotNum || 1));
    return n >= 1 && n <= 3 ? n : 1;
  }

  function getActiveWorldSlot() {
    return activeWorldSlot;
  }

  function getWorldSlotsSummary() {
    const summary = [];
    for (let s = 1; s <= 3; s += 1) {
      let pieceCount = 0;
      let savedAt = null;
      if (s === activeWorldSlot) {
        pieceCount = placedPieces.length;
      }
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(WORLD_SLOT_PREFIX + s);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.pieces)) {
              if (s !== activeWorldSlot || pieceCount === 0) {
                pieceCount = parsed.pieces.length;
              }
              savedAt = parsed.savedAt || null;
            }
          }
        }
      } catch (_e) {}
      summary.push({
        slot: s,
        pieceCount,
        savedAt,
        active: s === activeWorldSlot,
      });
    }
    return summary;
  }

  function saveWorldSlot(slotNum) {
    const slot = normalizeSlotNum(slotNum || activeWorldSlot);
    activeWorldSlot = slot;
    const payload = JSON.stringify({
      schema: 'aetherloom_world_slot_v1',
      slot,
      savedAt: new Date().toISOString(),
      lanternGlowEnabled,
      zeroPii: true,
      pieces: placedPieces,
    });
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(WORLD_SLOT_PREFIX + slot, payload);
        localStorage.setItem(ACTIVE_WORLD_SLOT_KEY, String(slot));
      }
    } catch (_e) {}
    return {
      ok: true,
      slot,
      pieceCount: placedPieces.length,
      bytes: payload.length,
      serverCostUsd: '0.000000',
      zeroPii: true,
    };
  }

  function loadWorldSlot(slotNum) {
    const targetSlot = normalizeSlotNum(slotNum);
    // Auto-save current slot before switching so player builds are never lost
    if (targetSlot !== activeWorldSlot) {
      saveWorldSlot(activeWorldSlot);
    }
    activeWorldSlot = targetSlot;
    let loadedFromStorage = false;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(ACTIVE_WORLD_SLOT_KEY, String(targetSlot));
        const raw = localStorage.getItem(WORLD_SLOT_PREFIX + targetSlot);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.pieces)) {
            placedPieces = parsed.pieces.slice(0, MAX_PIECES).map((pc, idx) => ({
              id: String(pc.id || ('slot' + targetSlot + '_' + idx)),
              type: PIECE_CATALOG[pc.type] ? pc.type : 'platform',
              x: Number(pc.x || 0),
              y: Number(pc.y || 0),
              z: Number(pc.z || 0),
              rotDeg: Number(pc.rotDeg || 0),
              lit: typeof pc.lit === 'boolean' ? pc.lit : (pc.type === 'lantern' || pc.type === 'solar_beacon'),
            }));
            if (typeof parsed.lanternGlowEnabled === 'boolean') {
              lanternGlowEnabled = parsed.lanternGlowEnabled;
            }
            undoStack = [];
            redoStack = [];
            loadedFromStorage = true;
          }
        }
      }
    } catch (_e) {}
    if (!loadedFromStorage) {
      placedPieces = [];
      undoStack = [];
      redoStack = [];
    }
    return {
      ok: true,
      slot: targetSlot,
      pieceCount: placedPieces.length,
      loadedFromStorage,
      lanternGlowEnabled,
      serverCostUsd: '0.000000',
      zeroPii: true,
    };
  }

  function getBuilderState() {
    const litBeaconsCount = placedPieces.filter((pc) => (pc.type === 'solar_beacon' || pc.type === 'lantern') && pc.lit).length;
    return {
      selectedPieceKey,
      rotationDeg: currentRotationDeg,
      totalPieces: placedPieces.length,
      maxPieces: MAX_PIECES,
      litBeaconsCount,
      lanternGlowEnabled,
      activeWorldSlot,
      worldSlots: getWorldSlotsSummary(),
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
    STARTER_BLUEPRINTS,
    STARTER_ISLAND_BLUEPRINTS,
    spawnStarterBlueprint,
    loadStarterIslandBlueprint,
    selectPieceType,
    rotateSelection,
    placePieceNearPlayer,
    placePieceAt,
    removePieceById,
    interactWithNearestProp,
    setSnapGridMode,
    cycleSnapGrid,
    getDepth: () => undoStack.length,
    getMaxCapacity: () => MAX_HISTORY,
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
    isLanternGlowEnabled,
    toggleLanternGlow,
    getActiveWorldSlot,
    getWorldSlotsSummary,
    saveWorldSlot,
    loadWorldSlot,
    getBuilderState,
  });
})(typeof window !== 'undefined' ? window : globalThis);
