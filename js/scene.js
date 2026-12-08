/* AetherLoom v1.0.2 — Build 20261208_1140 | Last Modified: 2026-12-08 11:40 HKT | File: js/scene.js | Author: Kai Lindqvist (17), Ronan Sterling-Kwan (15) & Victor Lin (03) | Sunlit Kinetic-Origami & Solarpunk 3D Third-Person Sky-Archipelago Engine & 60 FPS Traversal Physics */
(function (global) {
  'use strict';

  const SKY_ISLANDS = Object.freeze([
    { id: 'solar_plaza', name: 'Solar Plaza', x: 0, y: 0, z: 0, radius: 18, color: '#fde68a', rim: '#4ade80' },
    { id: 'origami_spire', name: 'Origami Windmill Spire', x: -24, y: 5, z: -26, radius: 13, color: '#bae6fd', rim: '#38bdf8' },
    { id: 'prism_terrace', name: 'Prism Launch Terrace', x: 26, y: 7, z: -22, radius: 14, color: '#fbcfe8', rim: '#f472b6' },
    { id: 'cloud_sanctuary', name: 'Cloud Sanctuary', x: 0, y: 12, z: -48, radius: 15, color: '#ddd6fe', rim: '#c084fc' },
  ]);

  const PRISM_JUMP_PADS = Object.freeze([
    { id: 'PAD_PLAZA_NORTH', x: 0, y: 0.3, z: -11, boostVy: 15.5 },
    { id: 'PAD_SPIRE_EAST', x: -16, y: 5.3, z: -24, boostVy: 16.5 },
    { id: 'PAD_TERRACE_WEST', x: 18, y: 7.3, z: -22, boostVy: 16.5 },
  ]);

  const SKY_RELIC_RINGS = Object.freeze([
    { id: 'RING_1', x: 0, y: 5.5, z: -14 },
    { id: 'RING_2', x: -12, y: 8.5, z: -20 },
    { id: 'RING_3', x: -24, y: 9.0, z: -26 },
    { id: 'RING_4', x: 14, y: 10.0, z: -18 },
    { id: 'RING_5', x: 26, y: 11.5, z: -22 },
    { id: 'RING_6', x: 0, y: 16.0, z: -44 },
  ]);

  function findGroundHeight(x, z) {
    for (let i = 0; i < SKY_ISLANDS.length; i += 1) {
      const isl = SKY_ISLANDS[i];
      const d = Math.hypot(x - isl.x, z - isl.z);
      if (d <= isl.radius) {
        return { height: isl.y, islandName: isl.name };
      }
    }
    return { height: -28, islandName: 'Open Sky' };
  }

  function stepPhysics(dt, input, state) {
    const safeDt = Math.min(0.05, Math.max(0.004, Number(dt) || 0.016));
    const p = state.player;
    const speed = p.isGliding ? 13.5 : 8.5;

    // Step smooth 3rd-person orbit camera first so movement uses active camera yaw
    const camYaw = state.camera ? state.camera.yaw : p.yaw;
    const moveVec = global.AetherCamera.getCameraRelativeMove(input.forward || 0, input.strafe || 0, camYaw);
    p.vx = moveVec.dirX * speed;
    p.vz = moveVec.dirZ * speed;
    if (moveVec.moving) {
      p.facingYaw = Math.atan2(-moveVec.dirX, -moveVec.dirZ);
    }

    const gravity = p.isGliding && p.vy < 0 ? -3.4 : -22.0;
    p.vy += gravity * safeDt;
    if (p.isGliding && p.vy < -2.4) p.vy = -2.4;

    p.x += p.vx * safeDt;
    p.y += p.vy * safeDt;
    p.z += p.vz * safeDt;

    const ground = findGroundHeight(p.x, p.z);
    if (p.y <= ground.height + 1.6 && ground.height > -20) {
      p.y = ground.height + 1.6;
      p.vy = 0;
      p.isGrounded = true;
      p.isGliding = false;
      p.activeIslandName = ground.islandName;
    } else {
      p.isGrounded = false;
      if (ground.islandName !== 'Open Sky') p.activeIslandName = ground.islandName;
    }

    if (p.y < -18) {
      p.x = 0;
      p.y = 2.0;
      p.z = 10;
      p.vy = 0;
      p.isGliding = false;
      p.isGrounded = true;
      p.activeIslandName = 'Solar Plaza';
    }

    let triggeredPad = false;
    for (let i = 0; i < PRISM_JUMP_PADS.length; i += 1) {
      const pad = PRISM_JUMP_PADS[i];
      if (Math.hypot(p.x - pad.x, p.z - pad.z) < 2.6 && Math.abs(p.y - (pad.y + 1.6)) < 2.2) {
        p.vy = pad.boostVy;
        p.isGrounded = false;
        p.isGliding = true;
        triggeredPad = true;
      }
    }

    let newRingCollected = null;
    for (let i = 0; i < SKY_RELIC_RINGS.length; i += 1) {
      const r = SKY_RELIC_RINGS[i];
      if (!p.collectedRingIds.includes(r.id)) {
        const dist3 = Math.hypot(p.x - r.x, p.y - r.y, p.z - r.z);
        if (dist3 < 3.6) {
          p.collectedRingIds.push(r.id);
          newRingCollected = r.id;
        }
      }
    }

    global.AetherCamera.stepCamera(safeDt, state);

    return {
      ok: true,
      triggeredPad,
      newRingCollected,
      altitudeMeters: Math.max(0, Math.round(p.y - 1.6)),
      activeIslandName: p.activeIslandName,
      perspective: '3rd-person',
    };
  }

  // 3D Perspective Projection from 3rd-Person Orbit Camera Pose (Yaw + Pitch)
  function projectPoint(wx, wy, wz, camPose, width, height) {
    const dx = wx - camPose.position.x;
    const dy = wy - camPose.position.y;
    const dz = wz - camPose.position.z;

    // Rotate by -camera.yaw around Y axis
    const cosY = Math.cos(-camPose.yaw);
    const sinY = Math.sin(-camPose.yaw);
    const vx = dx * cosY - dz * sinY;
    const vz1 = dx * sinY + dz * cosY;

    // Rotate by +camera.pitch around X axis (camera looks down at target -> vy=0, vz=-radius)
    const cosP = Math.cos(camPose.pitch);
    const sinP = Math.sin(camPose.pitch);
    const vy = dy * cosP - vz1 * sinP;
    const vz = dy * sinP + vz1 * cosP;

    if (vz > -0.8) return null;
    const fov = Math.min(width, height) * 0.92;
    const scale = fov / -vz;
    return {
      sx: width / 2 + vx * scale,
      sy: height * 0.50 - vy * scale,
      scale,
      depth: -vz,
    };
  }

  function renderFrame(canvas, state, timeSec = 0) {
    if (!canvas || typeof canvas.getContext !== 'function') {
      return { ok: false, reason: 'NO_CANVAS' };
    }
    const ctx = canvas.getContext('2d');
    const w = canvas.width || 1280;
    const h = canvas.height || 720;

    // Sunlit Solarpunk Sky Gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, '#0284c7');
    skyGrad.addColorStop(0.55, '#7dd3fc');
    skyGrad.addColorStop(1, '#fef3c7');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Warm Solarpunk Sun Halo
    ctx.save();
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.18, 52, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.92)';
    ctx.fill();
    ctx.restore();

    // Drifting Origami Cloud Polygons
    for (let i = 0; i < 6; i += 1) {
      const cx = ((i * 260 + timeSec * (8 + i * 2)) % (w + 220)) - 110;
      const cy = h * (0.16 + (i % 3) * 0.12);
      ctx.beginPath();
      ctx.moveTo(cx - 56, cy + 12);
      ctx.lineTo(cx - 18, cy - 18);
      ctx.lineTo(cx + 26, cy - 10);
      ctx.lineTo(cx + 62, cy + 12);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.fill();
    }

    if (state.mode === 'wardrobe') {
      const spinAngle = state.turntableAutoSpin && !state.comfort.reducedMotion ? timeSec * 0.85 : 0.35;
      global.AetherAvatar.renderTurntableAvatar2D(ctx, w, h, state.avatar, spinAngle, timeSec);
      return { ok: true, mode: 'wardrobe', perspective: '3rd-person' };
    }

    // 3rd-Person Explore Mode: Compute Camera Pose Behind & Above Visible Avatar
    const p = state.player;
    const camPose = global.AetherCamera.computeCameraPose(p, state.camera);
    const drawables = [];

    SKY_ISLANDS.forEach((isl) => {
      const proj = projectPoint(isl.x, isl.y, isl.z, camPose, w, h);
      if (proj) drawables.push({ type: 'island', depth: proj.depth + 2.0, proj, data: isl });
    });
    PRISM_JUMP_PADS.forEach((pad) => {
      const proj = projectPoint(pad.x, pad.y, pad.z, camPose, w, h);
      if (proj) drawables.push({ type: 'pad', depth: proj.depth, proj, data: pad });
    });
    SKY_RELIC_RINGS.forEach((ring) => {
      if (!p.collectedRingIds.includes(ring.id)) {
        const proj = projectPoint(ring.x, ring.y, ring.z, camPose, w, h);
        if (proj) drawables.push({ type: 'ring', depth: proj.depth, proj, data: ring });
      }
    });
    if (global.AetherMissions && typeof global.AetherMissions.getActiveMissionStatus === 'function') {
      const ms = global.AetherMissions.getActiveMissionStatus();
      if (ms.active && Array.isArray(ms.beacons)) {
        ms.beacons.forEach((b, idx) => {
          if (idx >= ms.beaconIndex) {
            const proj = projectPoint(b.x, b.y, b.z, camPose, w, h);
            if (proj) drawables.push({ type: 'beacon', depth: proj.depth, proj, data: { b, isNext: idx === ms.beaconIndex, color: ms.beaconColor } });
          }
        });
      }
    }
    if (global.AetherBuilder && typeof global.AetherBuilder.getBuilderState === 'function') {
      const bs = global.AetherBuilder.getBuilderState();
      bs.pieces.forEach((pc) => {
        const proj = projectPoint(pc.x, pc.y + 0.8, pc.z, camPose, w, h);
        if (proj) drawables.push({ type: 'piece', depth: proj.depth, proj, data: pc });
      });
    }
    if (global.AetherClans && typeof global.AetherClans.getClanSummary === 'function') {
      const cs = global.AetherClans.getClanSummary();
      Object.keys(global.AetherClans.WORLD_WONDERS).forEach((wk) => {
        const wm = global.AetherClans.WORLD_WONDERS[wk];
        const wp = cs.wonders[wk];
        if (wp && wp.stage > 0) {
          const proj = projectPoint(wm.x, wm.y + wp.stage * 1.5, wm.z, camPose, w, h);
          if (proj) drawables.push({ type: 'wonder', depth: proj.depth, proj, data: { wm, stage: wp.stage } });
        }
      });
    }

    // Player's Visible 3D Avatar in 3rd-Person Space (Minecraft / Roblox Style)
    const avatarProj = projectPoint(p.x, p.y, p.z, camPose, w, h);
    let avatarRendered = false;
    if (avatarProj) {
      drawables.push({ type: 'player_avatar', depth: avatarProj.depth - 0.15, proj: avatarProj, data: p });
    }

    drawables.sort((a, b) => b.depth - a.depth);
    drawables.forEach((item) => {
      const { sx, sy, scale } = item.proj;
      if (item.type === 'island') {
        const rx = Math.max(18, item.data.radius * scale * 0.85);
        const ry = Math.max(8, rx * 0.32);
        ctx.beginPath();
        ctx.moveTo(sx - rx, sy);
        ctx.lineTo(sx, sy + rx * 0.65);
        ctx.lineTo(sx + rx, sy);
        ctx.closePath();
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = item.data.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = item.data.rim;
        ctx.stroke();
      } else if (item.type === 'pad') {
        const r = Math.max(8, 2.2 * scale);
        ctx.beginPath();
        ctx.ellipse(sx, sy, r, r * 0.42, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#4ade80';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      } else if (item.type === 'ring') {
        const r = Math.max(10, 2.5 * scale);
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#facc15';
        ctx.stroke();
      } else if (item.type === 'beacon') {
        const r = Math.max(11, 2.6 * scale);
        ctx.beginPath();
        ctx.moveTo(sx, sy - r * 2.4);
        ctx.lineTo(sx, sy);
        ctx.lineWidth = item.data.isNext ? 5 : 2;
        ctx.strokeStyle = item.data.color || '#38bdf8';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fillStyle = item.data.isNext ? 'rgba(250, 204, 21, 0.7)' : 'rgba(56, 189, 248, 0.35)';
        ctx.fill();
      } else if (item.type === 'piece') {
        const meta = global.AetherBuilder.PIECE_CATALOG[item.data.type] || { color: '#38bdf8', accent: '#ffffff' };
        const sz = Math.max(12, 2.2 * scale);
        ctx.fillStyle = meta.color;
        ctx.fillRect(sx - sz, sy - sz * 0.6, sz * 2, sz * 1.2);
        ctx.strokeStyle = meta.accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(sx - sz, sy - sz * 0.6, sz * 2, sz * 1.2);
      } else if (item.type === 'wonder') {
        const sz = Math.max(18, (2.5 + item.data.stage * 1.1) * scale);
        // High-contrast faceted origami shadow base
        ctx.beginPath();
        ctx.moveTo(sx, sy - sz * 1.65);
        ctx.lineTo(sx - sz * 1.06, sy + sz * 0.54);
        ctx.lineTo(sx + sz * 1.06, sy + sz * 0.54);
        ctx.closePath();
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        // Sunlit monument spire
        ctx.beginPath();
        ctx.moveTo(sx, sy - sz * 1.55);
        ctx.lineTo(sx - sz * 0.92, sy + sz * 0.45);
        ctx.lineTo(sx + sz * 0.92, sy + sz * 0.45);
        ctx.closePath();
        ctx.fillStyle = item.data.wm.color || '#facc15';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        // Crown prism beacon
        ctx.beginPath();
        ctx.arc(sx, sy - sz * 1.68, Math.max(4, sz * 0.16), 0, Math.PI * 2);
        ctx.fillStyle = '#fef08a';
        ctx.fill();
      } else if (item.type === 'player_avatar') {
        const relYaw = (p.facingYaw || 0) - camPose.yaw + Math.PI;
        global.AetherAvatar.renderThirdPersonAvatar2D(
          ctx,
          sx,
          sy,
          scale,
          state.avatar,
          relYaw,
          p.isGliding,
          p.isGrounded,
          timeSec
        );
        avatarRendered = true;
      }
    });

    return {
      ok: true,
      mode: 'explore',
      perspective: '3rd-person',
      avatarRendered,
      renderedCount: drawables.length,
      cameraRadius: Number(camPose.radius.toFixed(2)),
    };
  }

  global.AetherScene = Object.freeze({
    SKY_ISLANDS,
    PRISM_JUMP_PADS,
    SKY_RELIC_RINGS,
    findGroundHeight,
    stepPhysics,
    projectPoint,
    renderFrame,
  });
})(typeof window !== 'undefined' ? window : globalThis);
