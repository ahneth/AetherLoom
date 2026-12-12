/* AetherLoom v1.2.1 — Build 20261212_0005 | Last Modified: 2026-12-12 00:05 HKT | File: js/camera.js | Author: Ronan Sterling-Kwan (15), Victor Lin (03) & Kai Lindqvist (17) | 3rd-Person Follow-Orbit Camera (Minecraft/Roblox Style) with Pinch/Spread Zoom & Swipe-to-Orbit */
(function (global) {
  'use strict';

  const MIN_RADIUS = 4.5;
  const MAX_RADIUS = 18.0;
  const DEFAULT_RADIUS = 9.0;
  const MIN_PITCH = 0.14;
  const MAX_PITCH = 1.12;
  const DEFAULT_PITCH = 0.34;
  const MIN_GROUND_CLEARANCE = 1.2;
  const ORBIT_DAMPING = 11.5;
  const ZOOM_DAMPING = 10.0;
  const BLOCK_COLLISION_CLEARANCE = 1.15;
  const ZOOM_PRESETS = Object.freeze({
    near: 5.5,
    mid: 9.0,
    far: 14.5,
  });

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function wrapAngle(rad) {
    const twoPi = Math.PI * 2;
    let a = Number(rad || 0) % twoPi;
    if (a > Math.PI) a -= twoPi;
    if (a < -Math.PI) a += twoPi;
    return a;
  }

  function createDefaultCameraState() {
    return {
      yaw: 0,
      pitch: DEFAULT_PITCH,
      radius: DEFAULT_RADIUS,
      targetYaw: 0,
      targetPitch: DEFAULT_PITCH,
      targetRadius: DEFAULT_RADIUS,
      zoomPreset: 'mid',
      yawVel: 0,
      pitchVel: 0,
      radiusVel: 0,
      terrainClipPrevented: false,
    };
  }

  function ensureCam(state) {
    if (!state.camera) state.camera = createDefaultCameraState();
    return state.camera;
  }

  function inferZoomPreset(radius) {
    if (radius <= 6.8) return 'near';
    if (radius >= 12.2) return 'far';
    return 'mid';
  }

  function orbitBy(deltaYaw, deltaPitch, state) {
    const cam = ensureCam(state);
    cam.targetYaw = wrapAngle(cam.targetYaw + Number(deltaYaw || 0));
    cam.targetPitch = clamp(cam.targetPitch + Number(deltaPitch || 0), MIN_PITCH, MAX_PITCH);
    if (state.comfort && state.comfort.reducedMotion) {
      cam.yaw = cam.targetYaw;
      cam.pitch = cam.targetPitch;
    }
    return {
      ok: true,
      yaw: cam.targetYaw,
      pitch: cam.targetPitch,
      radius: cam.targetRadius,
    };
  }

  function zoomBy(deltaRadius, state) {
    const cam = ensureCam(state);
    cam.targetRadius = clamp(cam.targetRadius + Number(deltaRadius || 0), MIN_RADIUS, MAX_RADIUS);
    cam.zoomPreset = inferZoomPreset(cam.targetRadius);
    if (state.comfort && state.comfort.reducedMotion) {
      cam.radius = cam.targetRadius;
    }
    return {
      ok: true,
      radius: Number(cam.targetRadius.toFixed(2)),
      zoomPreset: cam.zoomPreset,
    };
  }

  function setZoomPreset(preset, state) {
    const cam = ensureCam(state);
    const key = Object.prototype.hasOwnProperty.call(ZOOM_PRESETS, preset) ? preset : 'mid';
    cam.targetRadius = ZOOM_PRESETS[key];
    cam.zoomPreset = key;
    if (state.comfort && state.comfort.reducedMotion) {
      cam.radius = cam.targetRadius;
    }
    return { ok: true, radius: cam.targetRadius, zoomPreset: key };
  }

  function resetCamera(state) {
    const cam = ensureCam(state);
    cam.yaw = 0;
    cam.pitch = DEFAULT_PITCH;
    cam.radius = DEFAULT_RADIUS;
    cam.targetYaw = 0;
    cam.targetPitch = DEFAULT_PITCH;
    cam.targetRadius = DEFAULT_RADIUS;
    cam.zoomPreset = 'mid';
    return { ok: true, yaw: 0, pitch: DEFAULT_PITCH, radius: DEFAULT_RADIUS, zoomPreset: 'mid' };
  }

  function applySwipeOrbit(dx, dy, state) {
    const yawDelta = -Number(dx || 0) * 0.0068;
    const pitchDelta = Number(dy || 0) * 0.0048;
    return orbitBy(yawDelta, pitchDelta, state);
  }

  function applyPinchZoom(prevDist, nextDist, state) {
    const p = Number(prevDist || 0);
    const n = Number(nextDist || 0);
    if (p <= 0 || n <= 0) return { ok: false, reason: 'INVALID_PINCH_DIST' };
    // Spreading fingers apart (nextDist > prevDist) zooms IN (reduces radius); pinching zooms OUT
    const delta = (p - n) * 0.032;
    return zoomBy(delta, state);
  }

  function applyWheelZoom(deltaY, state) {
    const step = clamp(Number(deltaY || 0) * 0.008, -2.5, 2.5);
    return zoomBy(step, state);
  }


  // AL-102-03: Smoothly orient 3rd-person camera behind avatar facing a world target (Clan Wonder or Hub Portal)
  function focusOnWorldTarget(worldX, worldY, worldZ, state, label = 'Clan Wonder') {
    const cam = ensureCam(state);
    const p = state.player || { x: 0, y: 1.6, z: 10 };
    const dx = Number(worldX || 0) - Number(p.x || 0);
    const dz = Number(worldZ || 0) - Number(p.z || 0);
    const dist = Math.hypot(dx, dz);
    // Camera sits at (+sinYaw, +cosYaw) behind avatar looking along (-sinYaw, -cosYaw)
    const desiredYaw = dist > 0.05 ? wrapAngle(Math.atan2(-dx, -dz)) : 0;
    const dy = Number(worldY || 0) - Number(p.y || 1.6);
    const desiredPitch = clamp(dy > 4 ? 0.24 : 0.34, MIN_PITCH, MAX_PITCH);
    cam.targetYaw = desiredYaw;
    cam.targetPitch = desiredPitch;
    cam.targetRadius = clamp(10.5, MIN_RADIUS, MAX_RADIUS);
    cam.zoomPreset = inferZoomPreset(cam.targetRadius);
    if (state.player) {
      state.player.facingYaw = desiredYaw;
    }
    if (state.comfort && state.comfort.reducedMotion) {
      cam.yaw = cam.targetYaw;
      cam.pitch = cam.targetPitch;
      cam.radius = cam.targetRadius;
    }
    return {
      ok: true,
      focusedTarget: String(label || 'Clan Wonder'),
      targetYaw: Number(desiredYaw.toFixed(4)),
      targetPitch: Number(desiredPitch.toFixed(4)),
      targetRadius: cam.targetRadius,
    };
  }

  function stepCamera(dt, state) {
    const cam = ensureCam(state);
    const safeDt = Math.min(0.05, Math.max(0.004, Number(dt) || 0.016));
    const reduced = Boolean(state.comfort && state.comfort.reducedMotion);
    // AL-104-01: Frame-rate independent exponential damping for orbit & zoom-to-avatar transitions
    const orbitAlpha = reduced ? 1.0 : (1 - Math.exp(-ORBIT_DAMPING * safeDt));
    const zoomAlpha = reduced ? 1.0 : (1 - Math.exp(-ZOOM_DAMPING * safeDt));
    const yawDiff = wrapAngle(cam.targetYaw - cam.yaw);
    const pitchDiff = cam.targetPitch - cam.pitch;
    const radiusDiff = cam.targetRadius - cam.radius;
    cam.yawVel = reduced ? 0 : Number((yawDiff / safeDt).toFixed(4));
    cam.pitchVel = reduced ? 0 : Number((pitchDiff / safeDt).toFixed(4));
    cam.radiusVel = reduced ? 0 : Number((radiusDiff / safeDt).toFixed(4));
    cam.yaw = wrapAngle(cam.yaw + yawDiff * orbitAlpha);
    cam.pitch = clamp(cam.pitch + pitchDiff * orbitAlpha, MIN_PITCH, MAX_PITCH);
    cam.radius = clamp(cam.radius + radiusDiff * zoomAlpha, MIN_RADIUS, MAX_RADIUS);
    cam.zoomPreset = inferZoomPreset(cam.radius);
    if (state.player) {
      state.player.yaw = cam.yaw;
    }
    return computeCameraPose(state.player || { x: 0, y: 1.6, z: 10 }, cam);
  }


  // AL-103-02: Deterministic Cardinal Compass Heading from active 3rd-person camera yaw
  function getCompassHeading(yawRad = 0) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    // Camera yaw 0 looks along -Z (North); positive yaw rotates left (West), so heading deg = (-yaw * 180/PI) mod 360
    const rawDeg = ((-Number(yawRad || 0) * 180) / Math.PI) % 360;
    const deg = Math.round((rawDeg + 360) % 360) % 360;
    const idx = Math.floor(((deg + 22.5) % 360) / 45);
    return { cardinal: dirs[idx] || 'N', degrees: deg };
  }

  function computeCameraPose(player, camState) {
    const p = player || { x: 0, y: 1.6, z: 10 };
    const cam = camState || createDefaultCameraState();
    const target = {
      x: Number(p.x || 0),
      y: Number(p.y || 1.6) + 1.15,
      z: Number(p.z || 0),
    };
    const cosPitch = Math.cos(cam.pitch);
    const sinPitch = Math.sin(cam.pitch);
    const sinYaw = Math.sin(cam.yaw);
    const cosYaw = Math.cos(cam.yaw);
    let posX = target.x + sinYaw * cosPitch * cam.radius;
    let posY = target.y + sinPitch * cam.radius;
    let posZ = target.z + cosYaw * cosPitch * cam.radius;

    // AL-102-01: Enforce minimum terrain ground-clearance so camera never clips below sky-island deck
    let groundClamped = false;
    let floorY = -28;
    if (global.AetherScene && typeof global.AetherScene.findGroundHeight === 'function') {
      const g = global.AetherScene.findGroundHeight(posX, posZ);
      if (g && Number.isFinite(g.height) && g.height > -20) {
        floorY = g.height;
      }
    }
    let effectiveRadius = cam.radius;
    let terrainClipPrevented = false;
    // AL-104-01: Prevent 3rd-person camera from clipping into placed Loomcraft terrain blocks
    if (global.AetherBuilder && typeof global.AetherBuilder.getBuilderState === 'function') {
      const bState = global.AetherBuilder.getBuilderState();
      const pieces = (bState && Array.isArray(bState.pieces)) ? bState.pieces : [];
      for (let i = 0; i < pieces.length; i += 1) {
        const piece = pieces[i];
        const meta = (global.AetherBuilder.PIECE_CATALOG && global.AetherBuilder.PIECE_CATALOG[piece.type]) || { height: 2.0 };
        const dxB = posX - Number(piece.x || 0);
        const dzB = posZ - Number(piece.z || 0);
        const horizDist = Math.hypot(dxB, dzB);
        const blockTop = Number(piece.y || 0) + Number(meta.height || 2.0) + BLOCK_COLLISION_CLEARANCE;
        if (horizDist < 2.2 && posY < blockTop) {
          posY = Math.max(posY, blockTop);
          effectiveRadius = clamp(cam.radius * 0.88, MIN_RADIUS, MAX_RADIUS);
          terrainClipPrevented = true;
        }
      }
    }

    const minCamY = floorY > -20 ? floorY + MIN_GROUND_CLEARANCE : target.y - 0.4;
    if (posY < minCamY) {
      posY = minCamY;
      groundClamped = true;
      terrainClipPrevented = true;
    }
    cam.terrainClipPrevented = terrainClipPrevented;

    const position = { x: posX, y: posY, z: posZ };
    return {
      perspective: '3rd-person',
      target,
      position,
      yaw: cam.yaw,
      pitch: cam.pitch,
      radius: cam.radius,
      effectiveRadius: Number(effectiveRadius.toFixed(2)),
      groundClamped,
      terrainClipPrevented,
      groundClearanceMeters: floorY > -20 ? Number((posY - floorY).toFixed(2)) : Number(MIN_GROUND_CLEARANCE.toFixed(2)),
    };
  }

  // Movement relative to active camera yaw: pushing forward always moves where camera faces
  function getCameraRelativeMove(forward, strafe, cameraYaw) {
    const fwd = Number(forward || 0);
    const str = Number(strafe || 0);
    const sinY = Math.sin(cameraYaw || 0);
    const cosY = Math.cos(cameraYaw || 0);
    // Camera sits at (+sinY, +cosY) behind target, so forward direction is (-sinY, -cosY), right is (+cosY, -sinY)
    const dirX = str * cosY - fwd * sinY;
    const dirZ = -fwd * cosY - str * sinY;
    const mag = Math.hypot(dirX, dirZ);
    if (mag > 1) {
      return { dirX: dirX / mag, dirZ: dirZ / mag, moving: true };
    }
    return { dirX, dirZ, moving: mag > 0.02 };
  }

  function bindCameraGestures(canvas, callbacks = {}) {
    if (!canvas || typeof window === 'undefined') {
      return { ok: true, mode: 'headless' };
    }
    let isOrbitDragging = false;
    let activePointerId = null;
    let lastX = 0;
    let lastY = 0;
    let pinchPrevDist = 0;

    const getStateFn = typeof callbacks.getState === 'function' ? callbacks.getState : () => global.AetherState.getState();
    const onCameraChange = typeof callbacks.onCameraChange === 'function' ? callbacks.onCameraChange : () => {};

    // 1-finger / mouse drag to orbit (only when initiated directly on viewport canvas, outside joystick/HUD)
    canvas.addEventListener('pointerdown', (e) => {
      if (e.target !== canvas) return;
      if (pinchPrevDist > 0) return;
      isOrbitDragging = true;
      activePointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    window.addEventListener('pointermove', (e) => {
      if (!isOrbitDragging || e.pointerId !== activePointerId) return;
      if (pinchPrevDist > 0) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      applySwipeOrbit(dx, dy, getStateFn());
      onCameraChange();
    });

    const endDrag = (e) => {
      if (activePointerId !== null && e.pointerId === activePointerId) {
        isOrbitDragging = false;
        activePointerId = null;
      }
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    // 2-finger pinch / spread touch zoom
    canvas.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 2) {
        isOrbitDragging = false;
        activePointerId = null;
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        pinchPrevDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches.length === 2) {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const nextDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        if (pinchPrevDist > 0) {
          applyPinchZoom(pinchPrevDist, nextDist, getStateFn());
          onCameraChange();
        }
        pinchPrevDist = nextDist;
      }
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      if (!e.touches || e.touches.length < 2) {
        pinchPrevDist = 0;
      }
    }, { passive: true });

    // Desktop mouse scroll wheel zoom
    canvas.addEventListener('wheel', (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      applyWheelZoom(e.deltaY, getStateFn());
      onCameraChange();
    }, { passive: false });

    return { ok: true, mode: 'interactive', gestures: ['swipe_orbit', 'pinch_zoom', 'wheel_zoom', 'mouse_drag'] };
  }

  global.AetherCamera = Object.freeze({
    MIN_RADIUS,
    MAX_RADIUS,
    DEFAULT_RADIUS,
    MIN_PITCH,
    MAX_PITCH,
    DEFAULT_PITCH,
    ZOOM_PRESETS,
    createDefaultCameraState,
    orbitBy,
    zoomBy,
    setZoomPreset,
    resetCamera,
    focusOnWorldTarget,
    MIN_GROUND_CLEARANCE,
    ORBIT_DAMPING,
    ZOOM_DAMPING,
    applySwipeOrbit,
    applyPinchZoom,
    applyWheelZoom,
    stepCamera,
    computeCameraPose,
    getCompassHeading,
    getCameraRelativeMove,
    bindCameraGestures,
  });
})(typeof window !== 'undefined' ? window : globalThis);
