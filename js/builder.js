/* AetherLoom v1.0.0 — Build 20261207_1140 | Last Modified: 2026-12-07 11:40 HKT | File: js/builder.js | Author: Kai Lindqvist (17) & Priya Nair (18) | AL-1102: Loomcraft Snap-Together 3D World Builder & LocalStorage JSON Blueprint Save/Load */
(function (global) {
  'use strict';

  const BLUEPRINT_STORAGE_KEY = 'aetherloom_loomcraft_blueprint_v1';
  const MAX_PIECES = 64;
  const GRID_STEP = 2;

  const PIECE_CATALOG = Object.freeze({
    platform: Object.freeze({ key: 'platform', label: '🟦 Platform', color: '#38bdf8', accent: '#f8fafc', height: 0.6 }),
    arch: Object.freeze({ key: 'arch', label: '⛩️ Origami Arch', color: '#facc15', accent: '#fb7185', height: 3.2 }),
    lantern: Object.freeze({ key: 'lantern', label: '🏮 Lantern', color: '#fde047', accent: '#f97316', height: 2.2 }),
    bounce_pad: Object.freeze({ key: 'bounce_pad', label: '⚡ Bounce Pad', color: '#4ade80', accent: '#ffffff', height: 0.5 }),
    zip_anchor: Object.freeze({ key: 'zip_anchor', label: '🪝 Zip Anchor', color: '#c084fc', accent: '#38bdf8', height: 2.8 }),
  });

  let selectedPieceKey = 'platform';
  let currentRotationDeg = 0;
  let placedPieces = [];

  function snapCoord(val) {
    return Math.round(Number(val || 0) / GRID_STEP) * GRID_STEP;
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
    };
    placedPieces.push(piece);
    return { ok: true, piece, totalPieces: placedPieces.length, zeroPii: true };
  }

  function deleteLastPiece() {
    if (placedPieces.length === 0) return { ok: false, reason: 'EMPTY_BLUEPRINT', totalPieces: 0 };
    const removed = placedPieces.pop();
    return { ok: true, removed, totalPieces: placedPieces.length };
  }

  function clearBlueprint() {
    placedPieces = [];
    return { ok: true, totalPieces: 0 };
  }

  function exportBlueprintJson() {
    return JSON.stringify({
      schema: 'aetherloom_blueprint_v1',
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
          });
        }
      }
      placedPieces = clean;
      return { ok: true, totalPieces: placedPieces.length, zeroPii: true };
    } catch (_e) {
      return { ok: false, reason: 'JSON_PARSE_ERROR' };
    }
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
    return {
      selectedPieceKey,
      rotationDeg: currentRotationDeg,
      totalPieces: placedPieces.length,
      maxPieces: MAX_PIECES,
      pieces: placedPieces.slice(),
    };
  }

  global.AetherBuilder = Object.freeze({
    BLUEPRINT_STORAGE_KEY,
    PIECE_CATALOG,
    selectPieceType,
    rotateSelection,
    placePieceNearPlayer,
    deleteLastPiece,
    clearBlueprint,
    exportBlueprintJson,
    importBlueprintJson,
    saveBlueprintToStorage,
    loadBlueprintFromStorage,
    getBuilderState,
  });
})(typeof window !== 'undefined' ? window : globalThis);
