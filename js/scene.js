/* AetherLoom v1.2.2 — Build 20261212_1140 | Last Modified: 2026-12-12 00:05 HKT | File: js/scene.js | Author: Kai Lindqvist (17), Ronan Sterling-Kwan (15), Aria Vance-Sato (14) & Victor Lin (03) | AL-110-01..03: Multi-Mesh 3D Sky-Archipelago Engine, Procedural PBR Texture Layers & Snag-Free Step-Up Physics */
(function (global) {
  'use strict';

  const MAX_STEP_UP = 1.25;

  const SKY_ISLANDS = Object.freeze([
    { id: 'solar_plaza', name: 'Solar Plaza', x: 0, y: 0, z: 0, radius: 18, color: '#4ade80', rim: '#fef3c7', material: 'solarpunk_grass', rimMaterial: 'carved_limestone', hasPool: true },
    { id: 'origami_spire', name: 'Origami Windmill Spire', x: -24, y: 5, z: -26, radius: 13, color: '#38bdf8', rim: '#fef3c7', material: 'carved_limestone', rimMaterial: 'brushed_solar_brass', hasPool: false },
    { id: 'prism_terrace', name: 'Prism Launch Terrace', x: 26, y: 7, z: -22, radius: 14, color: '#4ade80', rim: '#facc15', material: 'solarpunk_grass', rimMaterial: 'carved_limestone', hasPool: false },
    { id: 'cloud_sanctuary', name: 'Cloud Sanctuary', x: 0, y: 12, z: -48, radius: 15, color: '#c084fc', rim: '#facc15', material: 'origami_fabric', rimMaterial: 'brushed_solar_brass', hasPool: true },
  ]);

  // AL-110-01 & AL-110-03: Walkable Arched Cedar & Solar-Brass Sky-Bridges connecting islands
  const SKY_BRIDGES = Object.freeze([
    { id: 'bridge_plaza_spire', name: 'West Wind Bridge', x1: -11, y1: 0.2, z1: -11, x2: -17, y2: 5.0, z2: -18, width: 3.6, material: 'warm_cedar_wood' },
    { id: 'bridge_plaza_terrace', name: 'East Prism Bridge', x1: 12, y1: 0.2, z1: -10, x2: 18, y2: 7.0, z2: -16, width: 3.6, material: 'warm_cedar_wood' },
    { id: 'bridge_spire_sanctuary', name: 'Sanctuary Skyway', x1: -14, y1: 5.2, z1: -33, x2: -8, y2: 12.0, z2: -40, width: 3.4, material: 'warm_cedar_wood' },
  ]);

  // AL-110-01: Sculpted Multi-Crown Solarpunk Foliage Trees
  const FOLIAGE_TREES = Object.freeze([
    { id: 'tree_1', x: -10, y: 0, z: 7, height: 4.8, crownColor: '#22c55e', accent: '#bbf7d0' },
    { id: 'tree_2', x: 11, y: 0, z: 6, height: 5.2, crownColor: '#4ade80', accent: '#fef08a' },
    { id: 'tree_3', x: -9, y: 0, z: -9, height: 4.4, crownColor: '#34d399', accent: '#a7f3d0' },
    { id: 'tree_4', x: 12, y: 0, z: -8, height: 4.9, crownColor: '#f472b6', accent: '#fbcfe8' },
    { id: 'tree_5', x: -29, y: 5, z: -22, height: 5.0, crownColor: '#38bdf8', accent: '#bae6fd' },
    { id: 'tree_6', x: 31, y: 7, z: -18, height: 5.1, crownColor: '#4ade80', accent: '#fef08a' },
    { id: 'tree_7', x: -8, y: 12, z: -53, height: 5.4, crownColor: '#c084fc', accent: '#f5d0fe' },
    { id: 'tree_8', x: 8, y: 12, z: -53, height: 5.4, crownColor: '#facc15', accent: '#fef9c3' },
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

  // AL-104-03: Zero-Audio Visual Tactile Cue Queue
  const MAX_VISUAL_CUES = 12;
  const visualCues = [];

  function triggerVisualCue(type, worldPos, opts = {}) {
    const cleanType = type === 'block_place' ? 'block_place' : 'waypoint_snap';
    const pos = worldPos || { x: 0, y: 0, z: 0 };
    const now = Number(opts.nowMs || Date.now());
    const durationMs = Math.max(200, Math.min(1400, Number(opts.durationMs || (cleanType === 'block_place' ? 650 : 750))));
    const cue = {
      id: `CUE_${now}_${visualCues.length + 1}`,
      type: cleanType,
      x: Number(pos.x || 0),
      y: Number(pos.y || 0),
      z: Number(pos.z || 0),
      color: String(opts.color || (cleanType === 'block_place' ? '#38bdf8' : '#facc15')),
      createdAt: now,
      durationMs,
    };
    visualCues.push(cue);
    while (visualCues.length > MAX_VISUAL_CUES) visualCues.shift();
    return { ok: true, cue, activeCount: visualCues.length, zeroAudio: true };
  }

  function getActiveVisualCues(nowMs = Date.now()) {
    const now = Number(nowMs || Date.now());
    for (let i = visualCues.length - 1; i >= 0; i -= 1) {
      if (now - visualCues[i].createdAt > visualCues[i].durationMs) {
        visualCues.splice(i, 1);
      }
    }
    return visualCues.slice();
  }

  // AL-110-03: Unified terrain, arched sky-bridge, and placed Loomcraft block ground height resolver
  function findGroundHeight(x, z) {
    let bestH = -28;
    let bestName = 'Open Sky';

    // 1. Check tiered Sky-Islands
    for (let i = 0; i < SKY_ISLANDS.length; i += 1) {
      const isl = SKY_ISLANDS[i];
      const d = Math.hypot(x - isl.x, z - isl.z);
      if (d <= isl.radius) {
        // Gentle terraced crown lift toward center (+0.35m) for architectural relief
        const terraceLift = d < isl.radius * 0.45 ? 0.35 : 0;
        const h = isl.y + terraceLift;
        if (h > bestH) {
          bestH = h;
          bestName = isl.name;
        }
      }
    }

    // 2. Check walkable arched Sky-Bridges
    for (let i = 0; i < SKY_BRIDGES.length; i += 1) {
      const b = SKY_BRIDGES[i];
      const vx = b.x2 - b.x1;
      const vz = b.z2 - b.z1;
      const lenSq = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((x - b.x1) * vx + (z - b.z1) * vz) / lenSq));
      const px = b.x1 + vx * t;
      const pz = b.z1 + vz * t;
      const perpDist = Math.hypot(x - px, z - pz);
      if (perpDist <= b.width * 0.65) {
        const arch = Math.sin(t * Math.PI) * 0.85;
        const h = b.y1 + (b.y2 - b.y1) * t + arch;
        if (h > bestH) {
          bestH = h;
          bestName = b.name;
        }
      }
    }

    // 3. Check walkable placed Loomcraft platforms & bounce pads
    if (global.AetherBuilder && typeof global.AetherBuilder.getBuilderState === 'function') {
      const bState = global.AetherBuilder.getBuilderState();
      const pieces = (bState && Array.isArray(bState.pieces)) ? bState.pieces : [];
      for (let i = 0; i < pieces.length; i += 1) {
        const piece = pieces[i];
        if (piece.type === 'platform' || piece.type === 'bounce_pad') {
          if (Math.abs(x - piece.x) <= 2.1 && Math.abs(z - piece.z) <= 2.1) {
            const topY = Number(piece.y || 0) + (piece.type === 'platform' ? 0.6 : 0.5);
            if (topY > bestH) {
              bestH = topY;
              bestName = 'Loomcraft Deck';
            }
          }
        }
      }
    }

    return { height: Number(bestH.toFixed(3)), islandName: bestName };
  }

  function stepPhysics(dt, input, state) {
    const safeDt = Math.min(0.05, Math.max(0.004, Number(dt) || 0.016));
    const p = state.player;
    const sprintMult = input && input.sprint ? 1.28 : 1.0;
    const speed = (p.isGliding ? 13.5 : 8.5) * sprintMult;

    const camYaw = state.camera ? state.camera.yaw : p.yaw;
    const moveVec = global.AetherCamera.getCameraRelativeMove(input.forward || 0, input.strafe || 0, camYaw);
    p.vx = moveVec.dirX * speed;
    p.vz = moveVec.dirZ * speed;
    p.isMoving = Boolean(moveVec.moving);

    if (moveVec.moving) {
      const desiredFacing = Math.atan2(-moveVec.dirX, -moveVec.dirZ);
      p.targetFacingYaw = desiredFacing;
      const twoPi = Math.PI * 2;
      let diff = (desiredFacing - Number(p.facingYaw || 0)) % twoPi;
      if (diff > Math.PI) diff -= twoPi;
      if (diff < -Math.PI) diff += twoPi;
      const turnLerp = state.comfort && state.comfort.reducedMotion ? 1.0 : Math.min(1.0, safeDt * 12.0);
      p.facingYaw = Number(p.facingYaw || 0) + diff * turnLerp;
    }

    const gravity = p.isGliding && p.vy < 0 ? -3.4 : -22.0;
    p.vy += gravity * safeDt;
    if (p.isGliding && p.vy < -2.4) p.vy = -2.4;

    // AL-122-03: Thermal Wind Updrafts smoothly elevate avatar between lower & upper sky-island terraces
    const updraftRes =
      global.AetherWildlife && typeof global.AetherWildlife.applyThermalUpdraft === 'function'
        ? global.AetherWildlife.applyThermalUpdraft(p, safeDt)
        : { inUpdraft: false, updraftId: null };

    const nextX = p.x + p.vx * safeDt;
    const nextZ = p.z + p.vz * safeDt;
    const curGround = findGroundHeight(p.x, p.z);
    const nextGround = findGroundHeight(nextX, nextZ);

    // AL-110-03: Snag-free step-up resolution (allows stepping smoothly up <= 1.25m ledges, bridges & Loomcraft decks)
    const feetY = p.y - 1.6;
    if (nextGround.height > -20 && nextGround.height > feetY && (nextGround.height - feetY) <= MAX_STEP_UP) {
      p.x = nextX;
      p.z = nextZ;
      p.y = nextGround.height + 1.6;
      p.vy = Math.max(0, p.vy);
      p.isGrounded = true;
      p.isGliding = false;
      p.currentIsland = nextGround.islandName;
    } else {
      p.x = nextX;
      p.z = nextZ;
      p.y += p.vy * safeDt;
      const ground = nextGround.height > -20 ? nextGround : curGround;
      if (p.y <= ground.height + 1.6 && ground.height > -20) {
        p.y = ground.height + 1.6;
        p.vy = 0;
        p.isGrounded = true;
        p.isGliding = false;
        p.currentIsland = ground.islandName;
      } else {
        p.isGrounded = false;
      }
    }

    // Auto-boost on Prism Jump Pads
    for (let i = 0; i < PRISM_JUMP_PADS.length; i += 1) {
      const pad = PRISM_JUMP_PADS[i];
      if (Math.hypot(p.x - pad.x, p.z - pad.z) < 2.3 && Math.abs(p.y - (pad.y + 1.6)) < 1.8) {
        p.vy = pad.boostVy;
        p.isGrounded = false;
      }
    }

    // Collect nearby Sky Relic Rings
    let collectedNow = null;
    for (let i = 0; i < SKY_RELIC_RINGS.length; i += 1) {
      const ring = SKY_RELIC_RINGS[i];
      const collectedRings = (state.world && Array.isArray(state.world.collectedRings)) ? state.world.collectedRings : (Array.isArray(state.collectedRings) ? state.collectedRings : []);
      if (!collectedRings.includes(ring.id)) {
        const dist3 = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
        if (dist3 < 3.4) {
          global.AetherState.markRingCollected(ring.id);
          collectedNow = ring.id;
        }
      }
    }

    // Safe sky-island respawn if fallen into clouds
    if (p.y < -18) {
      p.x = 0;
      p.y = 2.0;
      p.z = 10;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.isGrounded = true;
      p.isGliding = false;
      p.currentIsland = 'Solar Plaza';
    }

    return { ok: true, collectedNow, island: p.currentIsland, grounded: p.isGrounded, stepUpEnabled: true, inUpdraft: Boolean(updraftRes.inUpdraft), updraftId: updraftRes.updraftId || null };
  }

  function projectPoint(wx, wy, wz, camPose, w, h) {
    const camPos = camPose.position;
    const dx = wx - camPos.x;
    const dy = wy - camPos.y;
    const dz = wz - camPos.z;

    const cosY = Math.cos(camPose.yaw);
    const sinY = Math.sin(camPose.yaw);
    const rx = dx * cosY - dz * sinY;
    const rz1 = dx * sinY + dz * cosY;

    const cosP = Math.cos(camPose.pitch);
    const sinP = Math.sin(camPose.pitch);
    const ry = dy * cosP + rz1 * sinP;
    const rz = -dy * sinP + rz1 * cosP;

    const depth = -rz;
    if (depth < 0.6) return null;
    const fov = Math.min(w, h) * 0.88;
    const scale = fov / depth;
    return {
      x: w * 0.5 + rx * scale,
      y: h * 0.52 - ry * scale,
      depth,
      scale,
    };
  }

  function fillPoly(ctx, pts, fillStyle, strokeStyle, lineWidth = 1.5) {
    if (!pts || pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function shade(hex, nx, ny, nz, rough, ao, emissive = 0) {
    if (global.AetherTextures && typeof global.AetherTextures.shadeFacePBR === 'function') {
      return global.AetherTextures.shadeFacePBR(hex, { x: nx, y: ny, z: nz }, rough, ao, emissive);
    }
    return hex;
  }

  // AL-110-01: Render a beveled 3D prism block (top + sunlit front + shaded side + brass trim)
  function renderBeveledPrism3D(ctx, cx, cy, cz, hw, hh, hd, baseHex, trimHex, camPose, w, h, materialKey) {
    const t0 = projectPoint(cx - hw, cy + hh, cz - hd, camPose, w, h);
    const t1 = projectPoint(cx + hw, cy + hh, cz - hd, camPose, w, h);
    const t2 = projectPoint(cx + hw, cy + hh, cz + hd, camPose, w, h);
    const t3 = projectPoint(cx - hw, cy + hh, cz + hd, camPose, w, h);
    const b1 = projectPoint(cx + hw, cy, cz - hd, camPose, w, h);
    const b2 = projectPoint(cx + hw, cy, cz + hd, camPose, w, h);
    const b3 = projectPoint(cx - hw, cy, cz + hd, camPose, w, h);
    if (!t0 || !t1 || !t2 || !t3 || !b1 || !b2 || !b3) return false;

    // Front face (+Z)
    fillPoly(ctx, [t3, t2, b2, b3], shade(baseHex, 0, 0.25, 0.9, 0.55, 0.92), trimHex, 1.4);
    // Side face (+X)
    fillPoly(ctx, [t2, t1, b1, b2], shade(baseHex, 0.85, 0.2, 0.2, 0.65, 0.78), trimHex, 1.4);
    // Top face (+Y) with procedural texture layer overlay
    const topFill = shade(baseHex, 0.1, 1.0, 0.1, 0.45, 1.0);
    fillPoly(ctx, [t0, t1, t2, t3], topFill, trimHex, 1.8);
    if (materialKey && global.AetherTextures && typeof global.AetherTextures.getMaterialPattern === 'function') {
      const pat = global.AetherTextures.getMaterialPattern(ctx, materialKey);
      if (pat && typeof pat !== 'string') {
        ctx.save();
        ctx.globalAlpha = 0.34;
        fillPoly(ctx, [t0, t1, t2, t3], pat, null, 0);
        ctx.restore();
      }
    }
    return true;
  }

  function getSceneMetrics() {
    return {
      islandsCount: SKY_ISLANDS.length,
      bridgesCount: SKY_BRIDGES.length,
      foliageTreesCount: FOLIAGE_TREES.length,
      jumpPadsCount: PRISM_JUMP_PADS.length,
      relicRingsCount: SKY_RELIC_RINGS.length,
      maxStepUpMeters: MAX_STEP_UP,
      multiMesh3D: true,
      pbrTextureLayers: global.AetherTextures ? global.AetherTextures.getTextureManifest().materialCount : 0,
    };
  }

  function renderFrame(canvas, state, timeSec = 0) {
    if (!canvas || !canvas.getContext) return { ok: false, reason: 'NO_CANVAS' };
    const ctx = canvas.getContext('2d');
    if (!ctx) return { ok: false, reason: 'NO_CTX' };
    const w = canvas.width || 1280;
    const h = canvas.height || 720;

    // AL-121-03: Dynamic 4-Preset Solarpunk Sky & Lighting Mood (Dawn, Noon, Golden Hour, Starlight)
    const skyReducedMotion = Boolean(state && state.comfort && state.comfort.reducedMotion);
    const pal = global.AetherAtmosphere && typeof global.AetherAtmosphere.getInterpolatedPalette === 'function'
      ? global.AetherAtmosphere.getInterpolatedPalette(0.016, skyReducedMotion)
      : { stop0: '#0284c7', stop1: '#38bdf8', stop2: '#bae6fd', stop3: '#fef9c3', orbFill: 'rgba(254, 249, 195, 0.92)', starAlpha: 0 };
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, pal.stop0);
    grad.addColorStop(0.42, pal.stop1);
    grad.addColorStop(0.76, pal.stop2);
    grad.addColorStop(1, pal.stop3);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Deterministic Starlight field when dusk/starlight mood is active
    if (pal.starAlpha > 0.02) {
      ctx.save();
      ctx.fillStyle = `rgba(248, 250, 252, ${pal.starAlpha})`;
      for (let s = 0; s < 28; s += 1) {
        const sx = ((s * 197 + 41) % 997) / 997 * w;
        const sy = ((s * 313 + 73) % 509) / 509 * (h * 0.48);
        const sr = (s % 3 === 0) ? 2.2 : 1.3;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Sun / Moon disc + distant parallax cloud strata
    ctx.save();
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.16, Math.min(w, h) * 0.055, 0, Math.PI * 2);
    ctx.fillStyle = pal.orbFill;
    ctx.fill();
    for (let c = 0; c < 4; c += 1) {
      const cx = ((w * 0.18 * (c + 1)) + timeSec * (4 + c * 1.5)) % (w + 180) - 90;
      const cy = h * (0.22 + c * 0.055);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 76 + c * 14, 16 + c * 3, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.fill();
    }
    ctx.restore();

    if (state.mode === 'wardrobe') {
      const res = global.AetherAvatar.renderTurntableAvatar2D(ctx, w, h, state.avatar, state.avatar.turntableAngle || 0, timeSec);
      return { ok: true, mode: 'wardrobe', perspective: '3rd-person', details: res };
    }

    const p = state.player;
    const camPose = global.AetherCamera.computeCameraPose(p, state.camera);

    const drawables = [];

    // 1. Tiered 3D Sky-Islands
    SKY_ISLANDS.forEach((isl) => {
      const pr = projectPoint(isl.x, isl.y, isl.z, camPose, w, h);
      if (pr) drawables.push({ type: 'island', depth: pr.depth + 8, pr, data: isl });
    });

    // 2. Walkable Arched Sky-Bridges
    SKY_BRIDGES.forEach((br) => {
      const mx = (br.x1 + br.x2) * 0.5;
      const my = (br.y1 + br.y2) * 0.5 + 0.5;
      const mz = (br.z1 + br.z2) * 0.5;
      const pr = projectPoint(mx, my, mz, camPose, w, h);
      if (pr) drawables.push({ type: 'bridge', depth: pr.depth + 4, pr, data: br });
    });

    // 3. Sculpted Foliage Canopies
    FOLIAGE_TREES.forEach((tr) => {
      const pr = projectPoint(tr.x, tr.y, tr.z, camPose, w, h);
      if (pr) drawables.push({ type: 'tree', depth: pr.depth, pr, data: tr });
    });

    // 4. Prism Jump Pads
    PRISM_JUMP_PADS.forEach((pad) => {
      const pr = projectPoint(pad.x, pad.y, pad.z, camPose, w, h);
      if (pr) drawables.push({ type: 'pad', depth: pr.depth, pr, data: pad });
    });

    // 5. Sky Relic Rings
    SKY_RELIC_RINGS.forEach((ring) => {
      const collectedRings = (state.world && Array.isArray(state.world.collectedRings)) ? state.world.collectedRings : (Array.isArray(state.collectedRings) ? state.collectedRings : []);
      if (!collectedRings.includes(ring.id)) {
        const pr = projectPoint(ring.x, ring.y, ring.z, camPose, w, h);
        if (pr) drawables.push({ type: 'ring', depth: pr.depth, pr, data: ring });
      }
    });

    // 6. Active Mission Beacons
    if (global.AetherMissions && typeof global.AetherMissions.getActiveBeacons === 'function') {
      const beacons = global.AetherMissions.getActiveBeacons();
      beacons.forEach((bc) => {
        const pr = projectPoint(bc.x, bc.y, bc.z, camPose, w, h);
        if (pr) drawables.push({ type: 'beacon', depth: pr.depth, pr, data: bc });
      });
    }

    // 7. Placed Loomcraft 3D Pieces
    if (global.AetherBuilder && typeof global.AetherBuilder.getBuilderState === 'function') {
      const bState = global.AetherBuilder.getBuilderState();
      bState.pieces.forEach((pc) => {
        const pr = projectPoint(pc.x, pc.y + 0.5, pc.z, camPose, w, h);
        if (pr) drawables.push({ type: 'piece', depth: pr.depth, pr, data: pc });
      });
    }

    // 8. Multi-Mesh Clan Wonders
    if (global.AetherClans && typeof global.AetherClans.getClanSummary === 'function') {
      const cs = global.AetherClans.getClanSummary();
      const wmMap = global.AetherClans.WORLD_WONDERS || {};
      Object.keys(wmMap).forEach((k) => {
        const wm = wmMap[k];
        const stage = (cs.wonders && cs.wonders[k] && cs.wonders[k].stage) || 0;
        const pr = projectPoint(wm.x, wm.y, wm.z, camPose, w, h);
        if (pr) drawables.push({ type: 'wonder', depth: pr.depth, pr, data: { wm, stage } });
      });
    }

    // 9. Ground Target Ring + Articulated 3rd-Person Player Avatar
    const groundInfo = findGroundHeight(p.x, p.z);
    const ringY = groundInfo.height > -20 ? groundInfo.height + 0.08 : p.y - 1.55;
    const ringProj = projectPoint(p.x, ringY, p.z, camPose, w, h);
    if (ringProj) {
      drawables.push({ type: 'ground_ring', depth: ringProj.depth + 0.25, pr: ringProj, data: { isGrounded: p.isGrounded, facingYaw: p.facingYaw || 0, camYaw: camPose.yaw } });
    }
    const avatarProj = projectPoint(p.x, p.y, p.z, camPose, w, h);
    if (avatarProj) {
      drawables.push({ type: 'player_avatar', depth: avatarProj.depth, pr: avatarProj, data: p });
    }

    drawables.sort((a, b) => b.depth - a.depth);

    let avatarRendered = false;
    let groundRingRendered = false;
    let texturedMeshesRendered = 0;

    drawables.forEach((item) => {
      const { x: sx, y: sy, scale } = item.pr;
      if (item.type === 'island') {
        const isl = item.data;
        const rx = Math.max(22, isl.radius * scale * 0.92);
        const ry = Math.max(9, rx * 0.36);
        const cliffH = Math.max(12, rx * 0.34);

        // Tapered rocky floating underside crag (ambient occlusion dark stone)
        ctx.beginPath();
        ctx.moveTo(sx - rx * 0.96, sy + ry * 0.15);
        ctx.lineTo(sx - rx * 0.45, sy + cliffH * 1.45);
        ctx.lineTo(sx, sy + cliffH * 1.95);
        ctx.lineTo(sx + rx * 0.52, sy + cliffH * 1.38);
        ctx.lineTo(sx + rx * 0.96, sy + ry * 0.15);
        ctx.closePath();
        ctx.fillStyle = shade('#64748b', -0.2, -0.7, 0.2, 0.88, 0.65);
        ctx.fill();

        // Beveled Limestone Cliff Rim
        ctx.beginPath();
        ctx.ellipse(sx, sy + cliffH * 0.22, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = shade(isl.rim, 0.3, 0.45, 0.5, 0.78, 0.85);
        ctx.fill();

        // Top Deck with Procedural PBR Texture Layer
        ctx.beginPath();
        ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = shade(isl.color, 0.1, 1.0, 0.1, 0.78, 1.0);
        ctx.fill();
        if (global.AetherTextures && typeof global.AetherTextures.getMaterialPattern === 'function') {
          const pat = global.AetherTextures.getMaterialPattern(ctx, isl.material);
          if (pat && typeof pat !== 'string') {
            ctx.save();
            ctx.globalAlpha = 0.38;
            ctx.fillStyle = pat;
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = isl.rim;
        ctx.stroke();

        // Sunlit Sky-Water Reflection Pool on Plaza/Sanctuary
        if (isl.hasPool) {
          ctx.beginPath();
          ctx.ellipse(sx, sy + ry * 0.04, rx * 0.34, ry * 0.32, 0, 0, Math.PI * 2);
          ctx.fillStyle = shade('#0ea5e9', 0.2, 0.95, 0.2, 0.14, 1.0, 0.12);
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#bae6fd';
          ctx.stroke();
        }
        texturedMeshesRendered += 1;
      } else if (item.type === 'bridge') {
        const b = item.data;
        const p1 = projectPoint(b.x1, b.y1 + 0.15, b.z1, camPose, w, h);
        const pMid = projectPoint((b.x1 + b.x2) * 0.5, (b.y1 + b.y2) * 0.5 + 0.85, (b.z1 + b.z2) * 0.5, camPose, w, h);
        const p2 = projectPoint(b.x2, b.y2 + 0.15, b.z2, camPose, w, h);
        if (p1 && pMid && p2) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(pMid.x, pMid.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineWidth = Math.max(8, 2.2 * scale);
          ctx.strokeStyle = shade('#d97706', 0.2, 0.9, 0.2, 0.52, 0.95);
          ctx.stroke();
          // AL-111-01: High-contrast sunlit brass handrails + dark edge separation for bright-sky clarity
          ctx.lineWidth = Math.max(3, 0.65 * scale);
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
          ctx.stroke();
          ctx.lineWidth = Math.max(2, 0.42 * scale);
          ctx.strokeStyle = '#fde047';
          ctx.stroke();
          ctx.restore();
          texturedMeshesRendered += 1;
        }
      } else if (item.type === 'tree') {
        const tr = item.data;
        const baseP = projectPoint(tr.x, tr.y, tr.z, camPose, w, h);
        const topP = projectPoint(tr.x, tr.y + tr.height, tr.z, camPose, w, h);
        if (baseP && topP) {
          const trunkW = Math.max(3, 0.55 * scale);
          // Ground AO shadow
          ctx.beginPath();
          ctx.ellipse(baseP.x, baseP.y, Math.max(8, 1.8 * scale), Math.max(3, 0.65 * scale), 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
          ctx.fill();
          // Tapered cedar trunk
          ctx.fillStyle = shade('#92400e', 0.3, 0.4, 0.5, 0.62, 0.88);
          ctx.fillRect(baseP.x - trunkW * 0.5, topP.y + (baseP.y - topP.y) * 0.42, trunkW, (baseP.y - topP.y) * 0.58);
          // 3 Stacked Faceted Foliage Crowns
          for (let tier = 0; tier < 3; tier += 1) {
            const ty = topP.y + (baseP.y - topP.y) * (0.14 + tier * 0.18);
            const tw = Math.max(9, (1.2 + tier * 0.72) * scale);
            const th = Math.max(8, (1.1 + tier * 0.35) * scale);
            fillPoly(
              ctx,
              [{ x: baseP.x, y: ty - th }, { x: baseP.x - tw, y: ty + th * 0.35 }, { x: baseP.x + tw, y: ty + th * 0.35 }],
              shade(tr.crownColor, 0.35 - tier * 0.1, 0.85, 0.3, 0.82, 0.96 - tier * 0.06),
              tr.accent,
              1.2
            );
          }
          texturedMeshesRendered += 1;
        }
      } else if (item.type === 'pad') {
        const r = Math.max(10, 1.9 * scale);
        ctx.beginPath();
        ctx.ellipse(sx, sy, r, r * 0.42, 0, 0, Math.PI * 2);
        ctx.fillStyle = shade('#4ade80', 0.2, 0.95, 0.2, 0.2, 1.0, 0.2);
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      } else if (item.type === 'ring') {
        const r = Math.max(10, 1.7 * scale);
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(3, 0.35 * scale);
        ctx.strokeStyle = '#facc15';
        ctx.stroke();
      } else if (item.type === 'beacon') {
        const r = Math.max(10, 1.5 * scale);
        ctx.beginPath();
        ctx.moveTo(sx, sy - r * 2.5);
        ctx.lineTo(sx, sy);
        ctx.lineWidth = item.data.isNext ? 5 : 2;
        ctx.strokeStyle = item.data.color || '#38bdf8';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fillStyle = item.data.isNext ? 'rgba(250, 204, 21, 0.78)' : 'rgba(56, 189, 248, 0.38)';
        ctx.fill();
      } else if (item.type === 'piece') {
        const pc = item.data;
        const meta = (global.AetherBuilder && global.AetherBuilder.PIECE_CATALOG[pc.type]) || { color: '#38bdf8', accent: '#ffffff', height: 1.2 };
        const matKey = pc.type === 'platform' ? 'carved_limestone' : (pc.type === 'arch' ? 'brushed_solar_brass' : 'prism_glass');
        renderBeveledPrism3D(ctx, pc.x, pc.y, pc.z, 1.6, meta.height || 1.2, 1.6, meta.color, meta.accent, camPose, w, h, matKey);
        texturedMeshesRendered += 1;
      } else if (item.type === 'wonder') {
        const wm = item.data.wm;
        const stg = item.data.stage || 0;
        // Multi-Mesh Wonder: Stepped Limestone Plinth + Rotating Solar Brass Rings + Prism Spire Core
        renderBeveledPrism3D(ctx, wm.x, wm.y, wm.z, 2.8, 1.2, 2.8, '#fef3c7', '#facc15', camPose, w, h, 'carved_limestone');
        const sz = Math.max(20, (2.6 + stg * 1.15) * scale);
        // Rotating Brass Halo Ring
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(sx, sy - sz * 0.92, sz * 0.92, sz * 0.28, Math.sin(timeSec * 0.8) * 0.18, 0, Math.PI * 2);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#facc15';
        ctx.stroke();
        ctx.restore();
        // Faceted Dual-Tone Origami Spire (Left Shaded + Right Sunlit)
        fillPoly(ctx, [{ x: sx, y: sy - sz * 1.72 }, { x: sx - sz * 0.88, y: sy + sz * 0.12 }, { x: sx, y: sy + sz * 0.34 }], shade(wm.color || '#facc15', -0.45, 0.55, 0.3, 0.28, 0.86), '#ffffff', 1.8);
        fillPoly(ctx, [{ x: sx, y: sy - sz * 1.72 }, { x: sx + sz * 0.88, y: sy + sz * 0.12 }, { x: sx, y: sy + sz * 0.34 }], shade(wm.color || '#facc15', 0.55, 0.88, 0.4, 0.22, 1.0, 0.14), '#ffffff', 1.8);
        // Emissive Crown Prism Beacon
        ctx.beginPath();
        ctx.arc(sx, sy - sz * 1.82, Math.max(5, sz * 0.18), 0, Math.PI * 2);
        ctx.fillStyle = '#fef08a';
        ctx.fill();
        texturedMeshesRendered += 1;
      } else if (item.type === 'ground_ring') {
        const rr = Math.max(14, 1.55 * scale);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(sx, sy, rr, rr * 0.36, 0, 0, Math.PI * 2);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = item.data.isGrounded ? 'rgba(250, 204, 21, 0.92)' : 'rgba(56, 189, 248, 0.85)';
        ctx.stroke();
        const relA = (item.data.facingYaw || 0) - (item.data.camYaw || 0);
        const hx = sx - Math.sin(relA) * rr * 1.18;
        const hy = sy - Math.cos(relA) * rr * 0.42;
        ctx.beginPath();
        ctx.arc(hx, hy, Math.max(3, rr * 0.16), 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.restore();
        groundRingRendered = true;
      } else if (item.type === 'player_avatar') {
        const relYaw = (p.facingYaw || 0) - camPose.yaw + Math.PI;
        const reduced = Boolean(state.comfort && state.comfort.reducedMotion);
        global.AetherAvatar.renderThirdPersonAvatar2D(
          ctx, sx, sy, scale, state.avatar, relYaw, p.isGliding, p.isGrounded, timeSec, Boolean(p.isMoving), reduced
        );
        avatarRendered = true;
      }
    });

    // AL-122-03: Draw Thermal Wind Updrafts (luminous rising Solarpunk air currents)
    if (global.AetherWildlife && Array.isArray(global.AetherWildlife.THERMAL_UPDRAFTS)) {
      const updrafts = global.AetherWildlife.THERMAL_UPDRAFTS;
      for (let i = 0; i < updrafts.length; i += 1) {
        const u = updrafts[i];
        const baseP = projectPoint(u.x, u.baseY, u.z, camPose, w, h);
        const topP = projectPoint(u.x, u.topY, u.z, camPose, w, h);
        if (baseP && topP) {
          ctx.save();
          const grad = ctx.createLinearGradient(baseP.x, baseP.y, topP.x, topP.y);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
          grad.addColorStop(0.55, 'rgba(52, 211, 153, 0.24)');
          grad.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
          const colW = Math.max(10, Math.min(48, (baseP.scale || 1) * 1.6));
          ctx.strokeStyle = grad;
          ctx.lineWidth = colW;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(baseP.x, baseP.y);
          ctx.lineTo(topP.x, topP.y);
          ctx.stroke();

          // Animated rising wind ribbons
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
          ctx.lineWidth = 2;
          for (let r = 0; r < 3; r += 1) {
            const frac = ((timeSec * 0.55 + r * 0.33 + i * 0.17) % 1);
            const ry = u.baseY + frac * (u.topY - u.baseY);
            const swirlX = u.x + Math.cos(timeSec * 2.5 + r * 2.1) * 0.9;
            const swirlZ = u.z + Math.sin(timeSec * 2.5 + r * 2.1) * 0.9;
            const rp = projectPoint(swirlX, ry, swirlZ, camPose, w, h);
            if (rp) {
              ctx.beginPath();
              ctx.arc(rp.x, rp.y, Math.max(2.5, (rp.scale || 1) * 0.16), 0, Math.PI * 2);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      }
    }

    // AL-122-01: Draw Living Sky-Wildlife (Day Butterflies, Starlight Fireflies, Pettable Sky-Birds)
    if (global.AetherWildlife) {
      const moodKey = pal.moodKey || 'noon';
      const butterflies = global.AetherWildlife.getButterflyPositions(timeSec, moodKey);
      for (let i = 0; i < butterflies.length; i += 1) {
        const bf = butterflies[i];
        const bp = projectPoint(bf.x, bf.y, bf.z, camPose, w, h);
        if (bp) {
          const wingSpan = Math.max(4, Math.min(12, (bp.scale || 1) * 0.28));
          const flapH = Math.max(1.5, wingSpan * (0.35 + 0.65 * bf.flap));
          ctx.save();
          ctx.fillStyle = bf.wingColor;
          ctx.beginPath();
          ctx.ellipse(bp.x - wingSpan * 0.55, bp.y, wingSpan * 0.55, flapH * 0.5, -0.35, 0, Math.PI * 2);
          ctx.ellipse(bp.x + wingSpan * 0.55, bp.y, wingSpan * 0.55, flapH * 0.5, 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = bf.accent;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, Math.max(1.2, wingSpan * 0.16), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      const fireflies = global.AetherWildlife.getFireflyPositions(timeSec, moodKey);
      for (let i = 0; i < fireflies.length; i += 1) {
        const ff = fireflies[i];
        const fp = projectPoint(ff.x, ff.y, ff.z, camPose, w, h);
        if (fp) {
          const rad = Math.max(3, Math.min(10, (fp.scale || 1) * 0.22));
          ctx.save();
          const g = ctx.createRadialGradient(fp.x, fp.y, 0.5, fp.x, fp.y, rad * 2.2);
          g.addColorStop(0, `rgba(254, 240, 138, ${ff.glow.toFixed(2)})`);
          g.addColorStop(0.5, `rgba(163, 230, 53, ${(ff.glow * 0.55).toFixed(2)})`);
          g.addColorStop(1, 'rgba(163, 230, 53, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(fp.x, fp.y, rad * 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      const birds = global.AetherWildlife.getSkyBirds(Date.now());
      for (let i = 0; i < birds.length; i += 1) {
        const b = birds[i];
        const bp = projectPoint(b.x, b.y, b.z, camPose, w, h);
        if (bp) {
          const sz = Math.max(5, Math.min(14, (bp.scale || 1) * 0.34));
          ctx.save();
          ctx.fillStyle = b.bodyColor;
          ctx.beginPath();
          ctx.ellipse(bp.x, bp.y, sz * 0.85, sz * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = b.wingColor;
          ctx.beginPath();
          ctx.moveTo(bp.x - sz * 0.4, bp.y);
          ctx.lineTo(bp.x + sz * 0.5, bp.y - sz * (b.hopping ? 0.95 : 0.35));
          ctx.lineTo(bp.x + sz * 0.3, bp.y + sz * 0.3);
          ctx.closePath();
          ctx.fill();
          if (b.heartActive) {
            ctx.font = `bold ${Math.max(12, Math.round(sz * 1.4))}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fb7185';
            ctx.fillText('❤️', bp.x, bp.y - sz * 1.35);
          }
          ctx.restore();
        }
      }
    }

        // AL-104-03: Zero-Audio Visual Tactile Cues
    const activeCues = getActiveVisualCues(Date.now());
    const reducedMotion = Boolean(state.comfort && state.comfort.reducedMotion);
    let renderedCues = 0;
    for (let ci = 0; ci < activeCues.length; ci += 1) {
      const cue = activeCues[ci];
      const proj = projectPoint(cue.x, cue.y + 0.25, cue.z, camPose, w, h);
      if (!proj) continue;
      const elapsed = Math.max(0, Date.now() - cue.createdAt);
      const t = reducedMotion ? 0.35 : Math.min(1, elapsed / cue.durationMs);
      const alpha = Number(Math.max(0.15, 1 - t).toFixed(2));
      ctx.save();
      if (cue.type === 'block_place') {
        const boxSz = Math.max(14, (2.2 + t * 0.85) * proj.scale);
        ctx.strokeStyle = cue.color || '#38bdf8';
        ctx.lineWidth = 3;
        ctx.strokeRect(proj.x - boxSz, proj.y - boxSz * 0.65, boxSz * 2, boxSz * 1.3);
      } else {
        const pulseR = Math.max(16, (1.6 + t * 2.4) * proj.scale);
        ctx.beginPath();
        ctx.ellipse(proj.x, proj.y, pulseR, pulseR * 0.38, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(250, 204, 21, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.restore();
      renderedCues += 1;
    }

    return {
      ok: true,
      mode: 'explore',
      perspective: '3rd-person',
      avatarRendered,
      groundRingRendered,
      texturedMeshesRendered,
      activeCueCount: activeCues.length,
      renderedCues,
      renderedCount: drawables.length,
      cameraRadius: Number(camPose.radius.toFixed(2)),
    };
  }

  global.AetherScene = Object.freeze({
    MAX_STEP_UP,
    SKY_ISLANDS,
    SKY_BRIDGES,
    FOLIAGE_TREES,
    PRISM_JUMP_PADS,
    SKY_RELIC_RINGS,
    findGroundHeight,
    stepPhysics,
    projectPoint,
    renderFrame,
    triggerVisualCue,
    getActiveVisualCues,
    getSceneMetrics,
  });
})(typeof window !== 'undefined' ? window : globalThis);
