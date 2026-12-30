/* AetherLoom v1.5.1 — Build 20261229_2345 | Last Modified: 2026-12-29 23:45 HKT | File: js/camera.js | Author: Ronan Sterling-Kwan (15), Victor Lin (03), Elena Park (16) & Kai Lindqvist (17) | AL-131-02: Spherical Raycast Camera Collision Smoothing & Responsive 3rd-Person Follow-Orbit Rig */
(function (global) {
  'use strict';

  const MIN_RADIUS = 4.5;
  const MAX_RADIUS = 18.0;
  const DEFAULT_RADIUS = 9.0;
  const MIN_PITCH = 0.14;
  const MAX_PITCH = 1.12;
  const DEFAULT_PITCH = 0.34;
  const MIN_GROUND_CLEARANCE = 1.2;
  const ORBIT_DAMPING = 14.0;
  const ZOOM_DAMPING = 12.0;
  const BLOCK_COLLISION_CLEARANCE = 1.15;
  const CAMERA_SPHERE_RADIUS = 0.72;
  const COLLISION_SMOOTH_RATE = 10.5;
  const RAYCAST_STEPS = 8;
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
      pointerLockActive: false,
      terrainClipPrevented: false,
      smoothedCollisionRadius: DEFAULT_RADIUS,
      collisionMitigated: false,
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

  // AL-123-02: Immediate responsive blend + target tracking so both live rendering and telemetry reflect deltas immediately
  function orbitBy(deltaYaw, deltaPitch, state) {
    const cam = ensureCam(state);
    const dy = Number(deltaYaw || 0);
    const dp = Number(deltaPitch || 0);
    cam.resetDampingActive = false;
    cam.targetYaw = wrapAngle(cam.targetYaw + dy);
    cam.targetPitch = clamp(cam.targetPitch + dp, MIN_PITCH, MAX_PITCH);
    const reduced = isCameraReducedMotion(state);
    const blend = reduced ? 1.0 : 0.72;
    cam.yaw = wrapAngle(cam.yaw + wrapAngle(cam.targetYaw - cam.yaw) * blend);
    cam.pitch = clamp(cam.pitch + (cam.targetPitch - cam.pitch) * blend, MIN_PITCH, MAX_PITCH);
    if (state.player) {
      state.player.yaw = cam.yaw;
    }
    return {
      ok: true,
      yaw: cam.yaw,
      targetYaw: cam.targetYaw,
      pitch: cam.pitch,
      radius: cam.radius,
    };
  }

  function zoomBy(deltaRadius, state) {
    const cam = ensureCam(state);
    cam.resetDampingActive = false;
    cam.targetRadius = clamp(cam.targetRadius + Number(deltaRadius || 0), MIN_RADIUS, MAX_RADIUS);
    const reduced = isCameraReducedMotion(state);
    const blend = reduced ? 1.0 : 0.75;
    cam.radius = clamp(cam.radius + (cam.targetRadius - cam.radius) * blend, MIN_RADIUS, MAX_RADIUS);
    cam.zoomPreset = inferZoomPreset(cam.radius);
    return {
      ok: true,
      radius: Number(cam.radius.toFixed(2)),
      targetRadius: Number(cam.targetRadius.toFixed(2)),
      zoomPreset: cam.zoomPreset,
    };
  }

  function setZoomPreset(preset, state) {
    const cam = ensureCam(state);
    const key = Object.prototype.hasOwnProperty.call(ZOOM_PRESETS, preset) ? preset : 'mid';
    cam.targetRadius = ZOOM_PRESETS[key];
    cam.radius = ZOOM_PRESETS[key];
    cam.zoomPreset = key;
    return { ok: true, radius: cam.radius, zoomPreset: key };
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
    if (state.player) state.player.yaw = 0;
    return { ok: true, yaw: 0, pitch: DEFAULT_PITCH, radius: DEFAULT_RADIUS, zoomPreset: 'mid' };
  }

  // AL-134-01: Pre-allocated zero-GC scratch structures for 1-tap spherical camera reset
  // AL-1413-02: Calibrated smooth spherical damping (lerpFactor: 0.12) with instant snap under reduced motion
  const RESET_DAMPING_K = 0.12;
  function isCameraReducedMotion(state) {
    return Boolean(
      (global.AetherState && typeof global.AetherState.isReducedMotion === 'function' && global.AetherState.isReducedMotion(state)) ||
      (state && state.accessibility && state.accessibility.reducedMotion) ||
      (state && state.comfort && state.comfort.reducedMotion) ||
      (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }
  const RESET_TARGET_PITCH = 0.2618; // 15 deg
  const RESET_TARGET_RADIUS = 8.5;
  const ISLAND_CENTER_X = 0;
  const ISLAND_CENTER_Y = 1.5;
  const ISLAND_CENTER_Z = 0;
  const _resetResultScratch = {
    ok: true,
    smooth: true,
    reducedMotion: false,
    instantSnap: false,
    dampingK: RESET_DAMPING_K,
    yaw: 0,
    targetYaw: 0,
    pitch: RESET_TARGET_PITCH,
    targetPitch: RESET_TARGET_PITCH,
    radius: RESET_TARGET_RADIUS,
    targetRadius: RESET_TARGET_RADIUS,
    zoomPreset: 'mid',
    centerTargetY: ISLAND_CENTER_Y,
  };

  // AL-134-01: Smoothly recenter 3rd-person orbit camera behind avatar facing Solarpunk island centerpiece (0, 1.5, 0)
  function smoothResetBehindAvatar(state) {
    const cam = ensureCam(state);
    const p = state && state.player ? state.player : null;
    const vx = p ? Number(p.x || 0) : 0;
    const vz = p ? Number(p.z || 0) : 10;
    const dx = vx - ISLAND_CENTER_X;
    const dz = vz - ISLAND_CENTER_Z;
    let desiredYaw = 0;
    if (Math.hypot(dx, dz) > 0.15) {
      desiredYaw = wrapAngle(Math.atan2(dx, dz));
    } else if (p && Number.isFinite(Number(p.facingYaw))) {
      desiredYaw = wrapAngle(Number(p.facingYaw));
    }
    cam.targetYaw = desiredYaw;
    cam.targetPitch = clamp(RESET_TARGET_PITCH, MIN_PITCH, MAX_PITCH);
    cam.targetRadius = clamp(RESET_TARGET_RADIUS, MIN_RADIUS, MAX_RADIUS);
    const reduced = Boolean(
      (global.AetherState && typeof global.AetherState.isReducedMotion === 'function' && global.AetherState.isReducedMotion(state)) ||
        (state && state.accessibility && state.accessibility.reducedMotion) ||
        (state && state.comfort && state.comfort.reducedMotion) ||
        (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
    if (reduced) {
      cam.yaw = cam.targetYaw;
      cam.pitch = cam.targetPitch;
      cam.radius = cam.targetRadius;
      cam.yawVel = 0;
      cam.pitchVel = 0;
      cam.radiusVel = 0;
      cam.resetDampingActive = false;
    } else {
      // Immediate first step + continuous zero-allocation k=0.085 slerp convergence in stepCamera
      cam.resetDampingActive = true;
      const initStep = 0.28;
      cam.yaw = wrapAngle(cam.yaw + wrapAngle(cam.targetYaw - cam.yaw) * initStep);
      cam.pitch = clamp(cam.pitch + (cam.targetPitch - cam.pitch) * initStep, MIN_PITCH, MAX_PITCH);
      cam.radius = clamp(cam.radius + (cam.targetRadius - cam.radius) * initStep, MIN_RADIUS, MAX_RADIUS);
    }
    cam.zoomPreset = inferZoomPreset(cam.radius);
    if (p) {
      p.yaw = cam.yaw;
    }
    _resetResultScratch.smooth = !reduced;
    _resetResultScratch.reducedMotion = reduced;
    _resetResultScratch.instantSnap = reduced;
    _resetResultScratch.yaw = Number(cam.yaw.toFixed(4));
    _resetResultScratch.targetYaw = Number(cam.targetYaw.toFixed(4));
    _resetResultScratch.pitch = Number(cam.pitch.toFixed(4));
    _resetResultScratch.targetPitch = cam.targetPitch;
    _resetResultScratch.radius = Number(cam.radius.toFixed(2));
    _resetResultScratch.targetRadius = cam.targetRadius;
    _resetResultScratch.zoomPreset = cam.zoomPreset;
    return _resetResultScratch;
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
    const delta = (p - n) * 0.032;
    return zoomBy(delta, state);
  }

  function applyWheelZoom(deltaY, state) {
    const step = clamp(Number(deltaY || 0) * 0.008, -2.5, 2.5);
    return zoomBy(step, state);
  }

  function focusOnWorldTarget(worldX, worldY, worldZ, state, label = 'Clan Wonder') {
    const cam = ensureCam(state);
    const p = state.player || { x: 0, y: 1.6, z: 10 };
    const dx = Number(worldX || 0) - Number(p.x || 0);
    const dz = Number(worldZ || 0) - Number(p.z || 0);
    const dist = Math.hypot(dx, dz);
    const desiredYaw = dist > 0.05 ? wrapAngle(Math.atan2(-dx, -dz)) : 0;
    const dy = Number(worldY || 0) - Number(p.y || 1.6);
    const desiredPitch = clamp(dy > 4 ? 0.24 : 0.34, MIN_PITCH, MAX_PITCH);
    cam.targetYaw = desiredYaw;
    cam.targetPitch = desiredPitch;
    cam.targetRadius = clamp(10.5, MIN_RADIUS, MAX_RADIUS);
    cam.yaw = desiredYaw;
    cam.pitch = desiredPitch;
    cam.radius = cam.targetRadius;
    cam.zoomPreset = inferZoomPreset(cam.radius);
    if (state.player) {
      state.player.facingYaw = desiredYaw;
      state.player.yaw = desiredYaw;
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
    const reduced = isCameraReducedMotion(state);
    const frameRatio = safeDt * 60;
    const resetAlpha = reduced ? 1.0 : (1 - Math.pow(1 - RESET_DAMPING_K, frameRatio));
    const orbitAlpha = reduced ? 1.0 : (cam.resetDampingActive ? resetAlpha : (1 - Math.exp(-ORBIT_DAMPING * safeDt)));
    const zoomAlpha = reduced ? 1.0 : (cam.resetDampingActive ? resetAlpha : (1 - Math.exp(-ZOOM_DAMPING * safeDt)));
    const yawDiff = wrapAngle(cam.targetYaw - cam.yaw);
    const pitchDiff = cam.targetPitch - cam.pitch;
    const radiusDiff = cam.targetRadius - cam.radius;
    cam.yawVel = reduced ? 0 : Number((yawDiff / safeDt).toFixed(4));
    cam.pitchVel = reduced ? 0 : Number((pitchDiff / safeDt).toFixed(4));
    cam.radiusVel = reduced ? 0 : Number((radiusDiff / safeDt).toFixed(4));
    cam.yaw = wrapAngle(cam.yaw + yawDiff * orbitAlpha);
    cam.pitch = clamp(cam.pitch + pitchDiff * orbitAlpha, MIN_PITCH, MAX_PITCH);
    cam.radius = clamp(cam.radius + radiusDiff * zoomAlpha, MIN_RADIUS, MAX_RADIUS);
    if (cam.resetDampingActive && Math.abs(yawDiff) < 0.001 && Math.abs(pitchDiff) < 0.001 && Math.abs(radiusDiff) < 0.01) {
      cam.yaw = cam.targetYaw;
      cam.pitch = cam.targetPitch;
      cam.radius = cam.targetRadius;
      cam.resetDampingActive = false;
    }
    cam.zoomPreset = inferZoomPreset(cam.radius);
    if (state.player) {
      state.player.yaw = cam.yaw;
    }
    return computeCameraPose(state.player || { x: 0, y: 1.6, z: 10 }, cam);
  }

  function getCompassHeading(yawRad = 0) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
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

    let groundClamped = false;
    let floorY = -28;
    if (global.AetherScene && typeof global.AetherScene.findGroundHeight === 'function') {
      const g = global.AetherScene.findGroundHeight(posX, posZ);
      if (g && Number.isFinite(g.height) && g.height > -20) {
        floorY = g.height;
      }
    }
    // AL-131-02: Spherical raycast collision mitigation + exponential damping around Solarpunk structures
    let desiredSafeRadius = cam.radius;
    let terrainClipPrevented = false;
    let collisionMitigated = false;
    const pieces =
      global.AetherBuilder && typeof global.AetherBuilder.getBuilderState === 'function'
        ? (global.AetherBuilder.getBuilderState().pieces || [])
        : [];
    if (pieces.length > 0) {
      for (let s = 1; s <= RAYCAST_STEPS; s += 1) {
        const frac = s / RAYCAST_STEPS;
        const sampleDist = cam.radius * frac;
        const sx = target.x + sinYaw * cosPitch * sampleDist;
        const sy = target.y + sinPitch * sampleDist;
        const sz = target.z + cosYaw * cosPitch * sampleDist;
        for (let i = 0; i < pieces.length; i += 1) {
          const piece = pieces[i];
          const pxB = Number(piece.x || 0);
          const pyB = Number(piece.y || 0);
          const pzB = Number(piece.z || 0);
          const horizDist = Math.hypot(sx - pxB, sz - pzB);
          const blockBottom = pyB - 0.5;
          const blockTop = pyB + 2.4 + BLOCK_COLLISION_CLEARANCE;
          if (horizDist < 2.25 + CAMERA_SPHERE_RADIUS && sy >= blockBottom && sy <= blockTop) {
            const pulledRadius = clamp(sampleDist - CAMERA_SPHERE_RADIUS, MIN_RADIUS * 0.72, cam.radius);
            if (pulledRadius < desiredSafeRadius) {
              desiredSafeRadius = pulledRadius;
              collisionMitigated = true;
              terrainClipPrevented = true;
            }
          }
        }
      }
    }

    const prevSmoothed = Number.isFinite(cam.smoothedCollisionRadius) ? cam.smoothedCollisionRadius : cam.radius;
    const dampAlpha = 1 - Math.exp(-COLLISION_SMOOTH_RATE * 0.016);
    const smoothedRadius = clamp(
      prevSmoothed + (desiredSafeRadius - prevSmoothed) * dampAlpha,
      MIN_RADIUS * 0.72,
      MAX_RADIUS
    );
    cam.smoothedCollisionRadius = smoothedRadius;
    cam.collisionMitigated = collisionMitigated;

    posX = target.x + sinYaw * cosPitch * smoothedRadius;
    posY = target.y + sinPitch * smoothedRadius;
    posZ = target.z + cosYaw * cosPitch * smoothedRadius;

    if (global.AetherScene && typeof global.AetherScene.findGroundHeight === 'function') {
      const g2 = global.AetherScene.findGroundHeight(posX, posZ);
      if (g2 && Number.isFinite(g2.height) && g2.height > -20) {
        floorY = g2.height;
      }
    }

    const minCamY = floorY > -20 ? floorY + MIN_GROUND_CLEARANCE : target.y - 0.4;
    if (posY < minCamY) {
      posY = minCamY;
      groundClamped = true;
      terrainClipPrevented = true;
    }
    cam.terrainClipPrevented = terrainClipPrevented;

    return {
      perspective: '3rd-person',
      target,
      position: { x: posX, y: posY, z: posZ },
      yaw: cam.yaw,
      pitch: cam.pitch,
      radius: cam.radius,
      effectiveRadius: Number(smoothedRadius.toFixed(2)),
      smoothedRadius: Number(smoothedRadius.toFixed(2)),
      collisionMitigated,
      collisionDampingActive: Math.abs(smoothedRadius - cam.radius) > 0.04,
      groundClamped,
      terrainClipPrevented,
      groundClearanceMeters: floorY > -20 ? Number((posY - floorY).toFixed(2)) : Number(MIN_GROUND_CLEARANCE.toFixed(2)),
    };
  }

  function getCameraRelativeMove(forward, strafe, cameraYaw) {
    const fwd = Number(forward || 0);
    const str = Number(strafe || 0);
    const sinY = Math.sin(cameraYaw || 0);
    const cosY = Math.cos(cameraYaw || 0);
    const dirX = str * cosY - fwd * sinY;
    const dirZ = -fwd * cosY - str * sinY;
    const mag = Math.hypot(dirX, dirZ);
    if (mag > 1) return { dirX: dirX / mag, dirZ: dirZ / mag, moving: true };
    return { dirX, dirZ, moving: mag > 0.02 };
  }

  function togglePointerLock(canvas, state) {
    if (typeof document === 'undefined' || !canvas) return { ok: false, locked: false };
    const cam = ensureCam(state);
    try {
      if (document.pointerLockElement === canvas) {
        if (typeof document.exitPointerLock === 'function') document.exitPointerLock();
        cam.pointerLockActive = false;
        return { ok: true, locked: false };
      }
      if (typeof canvas.requestPointerLock === 'function') {
        const res = canvas.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
        cam.pointerLockActive = true;
        return { ok: true, locked: true };
      }
    } catch (_e) {}
    return { ok: false, locked: false };
  }

  function bindCameraGestures(canvas, callbacks = {}) {
    if (!canvas || typeof window === 'undefined') {
      return { ok: true, mode: 'headless' };
    }
    let isOrbitDragging = false;
    let activePointerId = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let totalDragDist = 0;
    let pinchPrevDist = 0;
    let touchLookId = null;

    const getStateFn = typeof callbacks.getState === 'function' ? callbacks.getState : () => global.AetherState.getState();
    const onCameraChange = typeof callbacks.onCameraChange === 'function' ? callbacks.onCameraChange : () => {};
    const onCanvasBuildClick = typeof callbacks.onCanvasBuildClick === 'function' ? callbacks.onCanvasBuildClick : null;
    const onCanvasBuildRemove = typeof callbacks.onCanvasBuildRemove === 'function' ? callbacks.onCanvasBuildRemove : null;

    // Unified pointer + mouse drag orbit & click-to-place detection
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      if (typeof canvas.focus === 'function') canvas.focus();
      if (pinchPrevDist > 0) return;
      isOrbitDragging = true;
      activePointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      totalDragDist = 0;
    });

    window.addEventListener('pointermove', (e) => {
      // Optional PointerLock free-look
      if (typeof document !== 'undefined' && document.pointerLockElement === canvas) {
        applySwipeOrbit(e.movementX || 0, e.movementY || 0, getStateFn());
        onCameraChange();
        return;
      }
      if (!isOrbitDragging) return;
      if (activePointerId !== null && e.pointerId !== undefined && e.pointerId !== activePointerId) return;
      if (pinchPrevDist > 0) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      totalDragDist += Math.hypot(dx, dy);
      if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
        applySwipeOrbit(dx, dy, getStateFn());
        onCameraChange();
      }
    });

    const endDrag = (e) => {
      if (!isOrbitDragging) return;
      if (activePointerId !== null && e && e.pointerId !== undefined && e.pointerId !== activePointerId) return;
      const wasClick = totalDragDist <= 6;
      const cx = e && Number.isFinite(e.clientX) ? e.clientX : startX;
      const cy = e && Number.isFinite(e.clientY) ? e.clientY : startY;
      isOrbitDragging = false;
      activePointerId = null;
      if (wasClick && onCanvasBuildClick) {
        const st = getStateFn();
        if (st && st.mode === 'builder') {
          onCanvasBuildClick(cx, cy);
        }
      }
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    // Fallback mouse events for legacy synthetic mouse dispatches
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2) return;
      if (typeof canvas.focus === 'function') canvas.focus();
      if (!isOrbitDragging) {
        isOrbitDragging = true;
        activePointerId = null;
        startX = e.clientX;
        startY = e.clientY;
        lastX = e.clientX;
        lastY = e.clientY;
        totalDragDist = 0;
      }
    });
    window.addEventListener('mousemove', (e) => {
      if (!isOrbitDragging || activePointerId !== null) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      totalDragDist += Math.hypot(dx, dy);
      if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
        applySwipeOrbit(dx, dy, getStateFn());
        onCameraChange();
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (isOrbitDragging && activePointerId === null) endDrag(e);
    });

    // Build mode right-click-to-remove
    canvas.addEventListener('contextmenu', (e) => {
      const st = getStateFn();
      if (st && st.mode === 'builder' && onCanvasBuildRemove) {
        e.preventDefault();
        onCanvasBuildRemove(e.clientX, e.clientY);
      }
    });

    // 2-finger pinch zoom + decoupled right-side touch-look on mobile
    canvas.addEventListener('touchstart', (e) => {
      if (!e.touches) return;
      if (e.touches.length === 2) {
        isOrbitDragging = false;
        activePointerId = null;
        touchLookId = null;
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        pinchPrevDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      } else if (e.touches.length === 1) {
        const t = e.touches[0];
        touchLookId = t.identifier;
        lastX = t.clientX;
        lastY = t.clientY;
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
      if (!e.touches) return;
      if (e.touches.length === 2) {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const nextDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        if (pinchPrevDist > 0) {
          applyPinchZoom(pinchPrevDist, nextDist, getStateFn());
          onCameraChange();
        }
        pinchPrevDist = nextDist;
      } else if (e.touches.length === 1 && touchLookId !== null) {
        const t = e.touches[0];
        if (t.identifier === touchLookId) {
          const dx = t.clientX - lastX;
          const dy = t.clientY - lastY;
          lastX = t.clientX;
          lastY = t.clientY;
          if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
            applySwipeOrbit(dx, dy, getStateFn());
            onCameraChange();
          }
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      if (!e.touches || e.touches.length < 2) pinchPrevDist = 0;
      if (!e.touches || e.touches.length === 0) touchLookId = null;
    }, { passive: true });

    // Desktop mouse scroll wheel zoom
    canvas.addEventListener('wheel', (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      applyWheelZoom(e.deltaY, getStateFn());
      onCameraChange();
    }, { passive: false });

    if (typeof document !== 'undefined') {
      document.addEventListener('pointerlockchange', () => {
        const st = getStateFn();
        if (st && st.camera) {
          st.camera.pointerLockActive = document.pointerLockElement === canvas;
          onCameraChange();
        }
      });
    }

    return { ok: true, mode: 'interactive', gestures: ['swipe_orbit', 'pinch_zoom', 'wheel_zoom', 'mouse_drag', 'pointer_lock', 'raycast_build'] };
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
    smoothResetBehindAvatar,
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
    togglePointerLock,
    bindCameraGestures,
  });
})(typeof window !== 'undefined' ? window : globalThis);
