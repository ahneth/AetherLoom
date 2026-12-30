/* AetherLoom v1.5.1 — Build 20261229_2345 | Last Modified: 2026-12-29 23:45 HKT | File: js/scene.js | Author: Kai Lindqvist (17) & Elena Park (16) | Approved by: Victor Lin (03), Ronan Sterling-Kwan (15) & Aria Vance-Sato (14) | AL-131-02: WebGL2 Billboarded Emote Reaction Sprites & Solarpunk Sky-Island Engine */
(function (global) {
  'use strict';

  const MAX_STEP_UP = 1.25;
  const SKY_MOTE_LOW_COUNT = 32;
  const SKY_MOTE_STANDARD_COUNT = 96;
  const SKY_MOTE_RICH_COUNT = 160;
  const SKY_MOTE_FULL_COUNT = SKY_MOTE_STANDARD_COUNT;
  const SKY_MOTE_LITE_COUNT = SKY_MOTE_LOW_COUNT;
  let preferredSkyMoteDensity = 'standard';

  function normalizeSkyMoteDensity(mode) {
    const raw = String(mode || '').toLowerCase().trim();
    if (raw === 'low' || raw === 'lite') return 'low';
    if (raw === 'rich') return 'rich';
    return 'standard';
  }

  function getMoteCountForDensity(mode) {
    const m = normalizeSkyMoteDensity(mode);
    if (m === 'low') return SKY_MOTE_LOW_COUNT;
    if (m === 'rich') return SKY_MOTE_RICH_COUNT;
    return SKY_MOTE_STANDARD_COUNT;
  }

  const SKY_ISLANDS = Object.freeze([
    { id: 'solar_plaza', name: 'Solar Plaza', x: 0, y: 0, z: 0, radius: 18, color: '#4ade80', rim: '#fef3c7', material: 'solarpunk_grass', rimMaterial: 'carved_limestone', hasPool: true },
    { id: 'origami_spire', name: 'Origami Windmill Spire', x: -24, y: 5, z: -26, radius: 13, color: '#38bdf8', rim: '#fef3c7', material: 'carved_limestone', rimMaterial: 'brushed_solar_brass', hasPool: false },
    { id: 'prism_terrace', name: 'Prism Launch Terrace', x: 26, y: 7, z: -22, radius: 14, color: '#4ade80', rim: '#facc15', material: 'solarpunk_grass', rimMaterial: 'carved_limestone', hasPool: false },
    { id: 'cloud_sanctuary', name: 'Cloud Sanctuary', x: 0, y: 12, z: -48, radius: 15, color: '#c084fc', rim: '#facc15', material: 'origami_fabric', rimMaterial: 'brushed_solar_brass', hasPool: true },
  ]);


  // AL-127-01: 3-Point 1-Tap Teleport Beacons (Spawn Plaza, Thermal Spire, Shrine Cove)
  const TELEPORT_BEACONS = Object.freeze([
    Object.freeze({ id: 'spawn_plaza', label: 'Spawn Plaza', icon: '🏝️', island: 'Solar Plaza', x: 0, y: 0, z: 3.5 }),
    Object.freeze({ id: 'thermal_spire', label: 'Thermal Spire', icon: '🌀', island: 'Origami Windmill Spire', x: -24, y: 5, z: -24 }),
    Object.freeze({ id: 'shrine_cove', label: 'Shrine Cove', icon: '⛩️', island: 'Cloud Sanctuary', x: 0, y: 12, z: -45 }),
  ]);

  // AL-129-01: Live 3D Euclidean distance (meters) from player to each Teleport Beacon
  function getBeaconDistances(player) {
    const px = Number((player && player.x) || 0);
    const py = Number((player && player.y) || 1.6);
    const pz = Number((player && player.z) || 0);
    const out = {};
    for (let i = 0; i < TELEPORT_BEACONS.length; i += 1) {
      const b = TELEPORT_BEACONS[i];
      const by = Number(b.y || 0) + 1.6;
      out[b.id] = Math.max(0, Math.round(Math.hypot(b.x - px, by - py, b.z - pz)));
    }
    return out;
  }

  // AL-127-02: Procedural CanvasTexture Swatch Map for Build Palette
  const PIECE_SWATCH_CONFIG = Object.freeze({
    platform: Object.freeze({ texKey: 'stone', tint: '#38bdf8', rim: '#e0f2fe' }),
    arch: Object.freeze({ texKey: 'stone', tint: '#facc15', rim: '#fef3c7' }),
    lantern: Object.freeze({ texKey: 'wood', tint: '#fde047', rim: '#f97316' }),
    bounce_pad: Object.freeze({ texKey: 'grass', tint: '#4ade80', rim: '#bbf7d0' }),
    zip_anchor: Object.freeze({ texKey: 'silk', tint: '#c084fc', rim: '#38bdf8' }),
    solar_bench: Object.freeze({ texKey: 'wood', tint: '#f59e0b', rim: '#fef3c7' }),
    solar_beacon: Object.freeze({ texKey: 'stone', tint: '#facc15', rim: '#38bdf8' }),
    wind_chime: Object.freeze({ texKey: 'water', tint: '#38bdf8', rim: '#e0f2fe' }),
    sky_teleporter: Object.freeze({ texKey: 'silk', tint: '#38bdf8', rim: '#c084fc' }),
  });

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function startBeaconTeleport(beaconId, state) {
    const target = TELEPORT_BEACONS.find((b) => b.id === beaconId) || TELEPORT_BEACONS[0];
    if (!state || !state.player) {
      return { ok: false, reason: 'missing_state' };
    }
    const p = state.player;
    const reduced = Boolean(state.comfort && state.comfort.reducedMotion);
    const groundY = findGroundHeight(target.x, target.z);
    const destY = Number.isFinite(groundY) ? groundY : target.y;
    const duration = reduced ? 0.02 : 0.35;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.gliding = false;
    p.teleportAnim = {
      active: true,
      beaconId: target.id,
      label: target.label,
      island: target.island,
      fromX: Number(p.x || 0),
      fromY: Number(p.y || 0),
      fromZ: Number(p.z || 0),
      toX: target.x,
      toY: destY,
      toZ: target.z,
      elapsed: 0,
      duration,
    };
    state.activeBeaconId = target.id;
    // Note: Deliberately DO NOT mutate state.camera.yaw / pitch / radius so orbit angle & zoom stay preserved.
    triggerVisualCue('beacon_teleport');
    return {
      ok: true,
      beacon: target,
      preservedCamera: state.camera
        ? { yaw: state.camera.yaw, pitch: state.camera.pitch, radius: state.camera.radius }
        : null,
    };
  }

  const SKY_BRIDGES = Object.freeze([
    { id: 'bridge_plaza_spire', name: 'West Wind Bridge', x1: -11, y1: 0.2, z1: -11, x2: -17, y2: 5.0, z2: -18, width: 3.6, material: 'warm_cedar_wood' },
    { id: 'bridge_plaza_terrace', name: 'East Prism Bridge', x1: 12, y1: 0.2, z1: -10, x2: 18, y2: 7.0, z2: -16, width: 3.6, material: 'warm_cedar_wood' },
    { id: 'bridge_spire_sanctuary', name: 'Sanctuary Skyway', x1: -14, y1: 5.2, z1: -33, x2: -8, y2: 12.0, z2: -40, width: 3.4, material: 'warm_cedar_wood' },
  ]);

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

  const MAX_VISUAL_CUES = 12;
  const visualCues = [];

  function triggerVisualCue(type, worldPos, opts = {}) {
    const cleanType = type === 'block_place' ? 'block_place' : 'waypoint_snap';
    const pos = worldPos || { x: 0, y: 0, z: 0 };
    const now = Number(opts.nowMs || Date.now());
    const durationMs = Math.max(200, Math.min(1400, Number(opts.durationMs || 650)));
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
    return { ok: true, cue, activeCount: visualCues.length };
  }

  function findGroundHeight(wx, wz) {
    let bestH = -30;
    let bestName = 'Open Sky';
    for (let i = 0; i < SKY_ISLANDS.length; i += 1) {
      const isl = SKY_ISLANDS[i];
      if (Math.hypot(wx - isl.x, wz - isl.z) <= isl.radius) {
        if (isl.y > bestH) {
          bestH = isl.y;
          bestName = isl.name;
        }
      }
    }
    for (let i = 0; i < SKY_BRIDGES.length; i += 1) {
      const b = SKY_BRIDGES[i];
      const dx = b.x2 - b.x1;
      const dz = b.z2 - b.z1;
      const lenSq = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((wx - b.x1) * dx + (wz - b.z1) * dz) / lenSq));
      const px = b.x1 + dx * t;
      const pz = b.z1 + dz * t;
      if (Math.hypot(wx - px, wz - pz) <= b.width * 0.65) {
        const archLift = Math.sin(t * Math.PI) * 0.85;
        const bh = b.y1 + (b.y2 - b.y1) * t + archLift;
        if (bh > bestH) {
          bestH = bh;
          bestName = b.name;
        }
      }
    }
    if (global.AetherBuilder && typeof global.AetherBuilder.getBuilderState === 'function') {
      const bState = global.AetherBuilder.getBuilderState();
      const pieces = bState && Array.isArray(bState.pieces) ? bState.pieces : [];
      for (let i = 0; i < pieces.length; i += 1) {
        const pc = pieces[i];
        if (Math.hypot(wx - pc.x, wz - pc.z) <= 1.8) {
          const topY = Number(pc.y || 0) + 1.1;
          if (topY > bestH) {
            bestH = topY;
            bestName = 'Loomcraft Deck';
          }
        }
      }
    }
    return { height: Number(bestH.toFixed(3)), islandName: bestName };
  }

  function stepPhysics(dt, input, state) {
        const safeStepDt = Math.min(0.05, Math.max(0.001, Number(dt || 0.016)));
    if (state && state.player && state.player.teleportAnim && state.player.teleportAnim.active) {
      const tp = state.player;
      const anim = tp.teleportAnim;
      anim.elapsed += safeStepDt;
      const rawT = Math.min(1, anim.elapsed / Math.max(0.01, anim.duration));
      const eased = easeInOutCubic(rawT);
      const arcLift = Math.sin(rawT * Math.PI) * 2.1;
      tp.x = anim.fromX + (anim.toX - anim.fromX) * eased;
      tp.z = anim.fromZ + (anim.toZ - anim.fromZ) * eased;
      tp.y = anim.fromY + (anim.toY - anim.fromY) * eased + arcLift;
      tp.vx = 0;
      tp.vy = 0;
      tp.vz = 0;
      tp.currentIsland = anim.island || tp.currentIsland;
      if (rawT >= 1) {
        tp.x = anim.toX;
        tp.y = anim.toY;
        tp.z = anim.toZ;
        tp.grounded = true;
        anim.active = false;
      } else {
        tp.grounded = false;
      }
      return {
        grounded: Boolean(tp.grounded),
        teleporting: Boolean(anim.active),
        beaconId: anim.beaconId,
        island: tp.currentIsland,
      };
    }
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

    const updraftRes =
      global.AetherWildlife && typeof global.AetherWildlife.applyThermalUpdraft === 'function'
        ? global.AetherWildlife.applyThermalUpdraft(p, safeDt)
        : { inUpdraft: false, updraftId: null };
    p.inThermalUpdraft = Boolean(updraftRes && updraftRes.inUpdraft);

    const nextX = p.x + p.vx * safeDt;
    const nextZ = p.z + p.vz * safeDt;
    const curGround = findGroundHeight(p.x, p.z);
    const nextGround = findGroundHeight(nextX, nextZ);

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

    for (let i = 0; i < PRISM_JUMP_PADS.length; i += 1) {
      const pad = PRISM_JUMP_PADS[i];
      if (Math.hypot(p.x - pad.x, p.z - pad.z) < 2.3 && Math.abs(p.y - (pad.y + 1.6)) < 1.8) {
        p.vy = pad.boostVy;
        p.isGrounded = false;
      }
    }

    let collectedNow = null;
    for (let i = 0; i < SKY_RELIC_RINGS.length; i += 1) {
      const ring = SKY_RELIC_RINGS[i];
      const collectedRings = (state.world && Array.isArray(state.world.collectedRings)) ? state.world.collectedRings : [];
      if (!collectedRings.includes(ring.id)) {
        if (Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z) < 3.4) {
          if (global.AetherState && typeof global.AetherState.markRingCollected === 'function') { global.AetherState.markRingCollected(ring.id); } else if (state.world && Array.isArray(state.world.collectedRings) && !state.world.collectedRings.includes(ring.id)) { state.world.collectedRings.push(ring.id); }
          collectedNow = ring.id;
        }
      }
    }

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

    return {
      ok: true,
      collectedNow,
      newRingCollected: Boolean(collectedNow),
      island: p.currentIsland,
      grounded: p.isGrounded,
      stepUpEnabled: true,
      inUpdraft: Boolean(updraftRes.inUpdraft),
      updraftId: updraftRes.updraftId || null,
    };
  }

  // --- TRUE THREE.JS WEBGL2 3D ENGINE (AL-123-01 & AL-123-05) ---
  let engine = null;

  function seededHash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function makeProceduralPBRTextures(THREE, kind) {
    const size = 256;
    const cAlb = document.createElement('canvas');
    cAlb.width = size;
    cAlb.height = size;
    const ctx = cAlb.getContext('2d');

    const cBump = document.createElement('canvas');
    cBump.width = size;
    cBump.height = size;
    const bctx = cBump.getContext('2d');

    if (kind === 'grass') {
      ctx.fillStyle = '#4ea85c';
      ctx.fillRect(0, 0, size, size);
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 650; i += 1) {
        const x = seededHash(i * 3.1) * size;
        const y = seededHash(i * 7.3) * size;
        const h = 4 + seededHash(i * 11.7) * 9;
        ctx.fillStyle = i % 3 === 0 ? '#65c466' : i % 3 === 1 ? '#3b8c4c' : '#86efac';
        ctx.fillRect(x, y, 2, h);
        bctx.fillStyle = i % 2 === 0 ? '#b8b8b8' : '#585858';
        bctx.fillRect(x, y, 2, h);
      }
      // Sunlit wildflowers
      for (let i = 0; i < 42; i += 1) {
        const x = seededHash(i * 19.3 + 5) * size;
        const y = seededHash(i * 23.7 + 9) * size;
        ctx.fillStyle = i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#fbcfe8' : '#e0f2fe';
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'stone') {
      ctx.fillStyle = '#e7e0d2';
      ctx.fillRect(0, 0, size, size);
      bctx.fillStyle = '#a0a0a0';
      bctx.fillRect(0, 0, size, size);
      const rows = 8;
      const rowH = size / rows;
      for (let r = 0; r < rows; r += 1) {
        const offset = (r % 2) * 32;
        for (let c = -1; c < 5; c += 1) {
          const bx = c * 64 + offset;
          const by = r * rowH;
          const shade = 216 + Math.floor(seededHash(r * 17 + c * 31) * 24);
          ctx.fillStyle = `rgb(${shade}, ${shade - 6}, ${shade - 18})`;
          ctx.fillRect(bx + 2, by + 2, 60, rowH - 4);
          bctx.fillStyle = '#d4d4d4';
          bctx.fillRect(bx + 2, by + 2, 60, rowH - 4);
          ctx.strokeStyle = '#b7ab96';
          ctx.lineWidth = 2;
          ctx.strokeRect(bx + 1, by + 1, 62, rowH - 2);
        }
      }
    } else if (kind === 'wood') {
      ctx.fillStyle = '#b46a34';
      ctx.fillRect(0, 0, size, size);
      bctx.fillStyle = '#888888';
      bctx.fillRect(0, 0, size, size);
      for (let p = 0; p < 8; p += 1) {
        const py = p * 32;
        const delta = Math.floor((seededHash(p * 13.7) - 0.5) * 22);
        ctx.fillStyle = `rgb(${176 + delta}, ${104 + delta}, ${54 + delta})`;
        ctx.fillRect(0, py + 1, size, 30);
        for (let g = 0; g < 16; g += 1) {
          const gy = py + 2 + g * 1.8;
          ctx.fillStyle = g % 2 === 0 ? 'rgba(92,45,18,0.18)' : 'rgba(254,215,170,0.12)';
          ctx.fillRect(0, gy, size, 1.2);
          bctx.fillStyle = g % 2 === 0 ? '#606060' : '#b0b0b0';
          bctx.fillRect(0, gy, size, 1.2);
        }
      }
    } else if (kind === 'water') {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#0ea5e9');
      grad.addColorStop(0.5, '#38bdf8');
      grad.addColorStop(1, '#2dd4bf');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 60; i += 1) {
        const x = seededHash(i * 9.1) * size;
        const y = seededHash(i * 5.7) * size;
        const w = 18 + seededHash(i * 2.3) * 34;
        ctx.fillStyle = 'rgba(224, 242, 254, 0.34)';
        ctx.fillRect(x, y, w, 2.5);
        bctx.fillStyle = '#cccccc';
        bctx.fillRect(x, y, w, 2.5);
      }
    } else {
      // Origami silk / pastel sanctuary fabric
      ctx.fillStyle = '#ddd6fe';
      ctx.fillRect(0, 0, size, size);
      bctx.fillStyle = '#909090';
      bctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.25)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= size; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(size, size - i);
        ctx.moveTo(0, i);
        ctx.lineTo(size - i, size);
        ctx.stroke();
      }
    }

    const map = new THREE.CanvasTexture(cAlb);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(3, 3);

    const bumpMap = new THREE.CanvasTexture(cBump);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(3, 3);

    return { map, bumpMap };
  }

  function createArticulatedAvatar(THREE) {
    const root = new THREE.Group();
    const tunicMat = new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.45, metalness: 0.15 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.3, metalness: 0.6 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.55, metalness: 0.05 });
    const capeMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide });
    const wingMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.35, roughness: 0.3, side: THREE.DoubleSide });
    const legMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 });

    // Torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.92, 12), tunicMat);
    torso.position.y = 1.05;
    torso.castShadow = true;
    root.add(torso);

    // Solar brass collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.055, 8, 18), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.48;
    root.add(collar);

    // Head
    const headGroup = new THREE.Group();
    headGroup.position.y = 1.74;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), skinMat);
    head.castShadow = true;
    headGroup.add(head);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.32, 6), trimMat);
    hat.position.y = 0.28;
    hat.castShadow = true;
    headGroup.add(hat);
    root.add(headGroup);

    // Articulated Limbs
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.68, 8), tunicMat);
    leftArm.position.set(-0.42, 1.08, 0);
    leftArm.castShadow = true;
    root.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.68, 8), tunicMat);
    rightArm.position.set(0.42, 1.08, 0);
    rightArm.castShadow = true;
    root.add(rightArm);

    const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.68, 8), legMat);
    leftLeg.position.set(-0.16, 0.34, 0);
    leftLeg.castShadow = true;
    root.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.68, 8), legMat);
    rightLeg.position.set(0.16, 0.34, 0);
    rightLeg.castShadow = true;
    root.add(rightLeg);

    // Flowing Origami Cape
    const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.05), capeMat);
    cape.position.set(0, 1.02, 0.34);
    cape.rotation.x = 0.24;
    cape.castShadow = true;
    root.add(cape);

    // Glider Wings (unfurl during glide / updrafts)
    const gliderGroup = new THREE.Group();
    gliderGroup.position.set(0, 1.32, 0.22);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.52), wingMat);
    wingL.position.set(-0.82, 0.08, 0);
    wingL.rotation.z = 0.14;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.52), wingMat);
    wingR.position.set(0.82, 0.08, 0);
    wingR.rotation.z = -0.14;
    gliderGroup.add(wingL, wingR);
    gliderGroup.visible = false;
    root.add(gliderGroup);

    // Grounded soft contact shadow ring
    const contactShadow = new THREE.Mesh(
      new THREE.RingGeometry(0.01, 0.58, 20),
      new THREE.MeshBasicMaterial({ color: '#0f172a', transparent: true, opacity: 0.32, side: THREE.DoubleSide })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.04;
    root.add(contactShadow);

    return { root, headGroup, leftArm, rightArm, leftLeg, rightLeg, cape, gliderGroup, tunicMat, capeMat };
  }

  function showWebGL2FatalOverlay(canvas) {
    if (typeof document === 'undefined') return;
    if (document.getElementById('alWebGL2FatalOverlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'alWebGL2FatalOverlay';
    overlay.setAttribute('role', 'alert');
    overlay.setAttribute('aria-live', 'assertive');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,0.92);color:#f8fafc;padding:24px;text-align:center;';
    const box = document.createElement('div');
    box.style.cssText = 'max-width:420px;padding:20px 24px;border-radius:16px;background:rgba(15,23,42,0.96);border:1px solid rgba(56,189,248,0.55);';
    const heading = document.createElement('h2');
    heading.textContent = 'WebGL2 Required';
    heading.style.cssText = 'margin:0 0 8px 0;font-size:1.15rem;color:#f8fafc;';
    const body = document.createElement('p');
    body.textContent = 'AetherLoom requires hardware-accelerated WebGL2 rendering. 2D canvas and Experimental WebGL fallbacks are disabled.';
    body.style.cssText = 'margin:0;font-size:0.92rem;line-height:1.5;color:#cbd5e1;';
    box.appendChild(heading);
    box.appendChild(body);
    overlay.appendChild(box);
    if (canvas && canvas.parentElement) {
      canvas.parentElement.appendChild(overlay);
    } else if (document.body) {
      document.body.appendChild(overlay);
    }
  }

  function initThreeEngine(canvas) {
    const THREE = global.THREE;
    if (!THREE || !canvas) return null;

    // AL-1411-03: Enforce strict non-fallback WebGL2 context acquisition
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      showWebGL2FatalOverlay(canvas);
      return null;
    }

    const renderer = new THREE.WebGLRenderer({
      canvas,
      context: gl,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#bae6fd', 0.0062);

    const rect = canvas.getBoundingClientRect();
    const initW = Math.max(320, Math.round(rect.width || canvas.clientWidth || 1280));
    const initH = Math.max(240, Math.round(rect.height || canvas.clientHeight || 720));
    renderer.setSize(initW, initH, false);

    const camera = new THREE.PerspectiveCamera(54, initW / initH, 0.2, 420);

    // Multi-Light Rig (AL-123-05)
    const hemiLight = new THREE.HemisphereLight('#bae6fd', '#86efac', 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff7ed', 2.25);
    sunLight.position.set(36, 58, 28);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 165;
    sunLight.shadow.camera.left = -48;
    sunLight.shadow.camera.right = 48;
    sunLight.shadow.camera.top = 48;
    sunLight.shadow.camera.bottom = -48;
    sunLight.shadow.bias = -0.0006;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.65);
    rimLight.position.set(-42, 24, -38);
    scene.add(rimLight);

    // Atmospheric Gradient Sky Dome (GLSL ShaderMaterial)
    const skyUniforms = {
      uTopColor: { value: new THREE.Color('#0284c7') },
      uMidColor: { value: new THREE.Color('#38bdf8') },
      uBottomColor: { value: new THREE.Color('#fef9c3') },
    };
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(260, 28, 18),
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uBottomColor;
          varying vec3 vWorldPos;
          void main() {
            float h = normalize(vWorldPos).y;
            vec3 col = h > 0.0
              ? mix(uMidColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.7))
              : mix(uMidColor, uBottomColor, clamp(-h * 3.0 + 0.35, 0.0, 1.0));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    scene.add(skyDome);

    // Sun / Moon Celestial Orb
    const sunOrbMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
    const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(10, 20, 16), sunOrbMat);
    sunOrb.position.set(78, 86, -120);
    scene.add(sunOrb);

    // Starlight 3D Starfield
    const starGroup = new THREE.Group();
    const starMat = new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.0 });
    const starGeo = new THREE.SphereGeometry(0.45, 6, 6);
    for (let i = 0; i < 72; i += 1) {
      const theta = seededHash(i * 4.7) * Math.PI * 2;
      const phi = 0.15 + seededHash(i * 9.3) * 0.95;
      const r = 195;
      const st = new THREE.Mesh(starGeo, starMat);
      st.position.set(Math.cos(theta) * Math.sin(phi) * r, Math.cos(phi) * r + 25, Math.sin(theta) * Math.sin(phi) * r);
      starGroup.add(st);
    }
    scene.add(starGroup);

    // Volumetric-Style Procedural 3D Clouds
    const clouds = [];
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, metalness: 0.0, transparent: true, opacity: 0.88 });
    for (let i = 0; i < 9; i += 1) {
      const cg = new THREE.Group();
      const baseAngle = (i / 9) * Math.PI * 2;
      const dist = 55 + (i % 3) * 28;
      cg.position.set(Math.cos(baseAngle) * dist, 28 + (i % 4) * 7, Math.sin(baseAngle) * dist - 18);
      for (let p = 0; p < 4; p += 1) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(4.2 + (p % 2) * 2.1, 12, 10), cloudMat);
        puff.position.set((p - 1.5) * 3.8, (p % 2) * 1.3, (p % 3 - 1) * 1.8);
        puff.scale.set(1.3, 0.72, 1.0);
        cg.add(puff);
      }
      scene.add(cg);
      clouds.push({ group: cg, speed: 0.25 + (i % 3) * 0.12 });
    }

    // Procedural PBR Material Library (AL-123-05)
    const texGrass = makeProceduralPBRTextures(THREE, 'grass');
    const texStone = makeProceduralPBRTextures(THREE, 'stone');
    const texWood = makeProceduralPBRTextures(THREE, 'wood');
    const texWater = makeProceduralPBRTextures(THREE, 'water');
    const texSilk = makeProceduralPBRTextures(THREE, 'silk');

    const matGrass = new THREE.MeshStandardMaterial({ map: texGrass.map, bumpMap: texGrass.bumpMap, bumpScale: 0.16, roughness: 0.84, metalness: 0.04 });
    const matStone = new THREE.MeshStandardMaterial({ map: texStone.map, bumpMap: texStone.bumpMap, bumpScale: 0.22, roughness: 0.78, metalness: 0.08 });
    const matWood = new THREE.MeshStandardMaterial({ map: texWood.map, bumpMap: texWood.bumpMap, bumpScale: 0.18, roughness: 0.72, metalness: 0.06 });
    const matBrass = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.28, metalness: 0.76 });
    const matSilk = new THREE.MeshStandardMaterial({ map: texSilk.map, roughness: 0.65, metalness: 0.1 });
    const matWater = new THREE.MeshStandardMaterial({ map: texWater.map, bumpMap: texWater.bumpMap, bumpScale: 0.1, roughness: 0.16, metalness: 0.28, transparent: true, opacity: 0.88 });
    const matRock = new THREE.MeshStandardMaterial({ color: '#78716c', bumpMap: texStone.bumpMap, bumpScale: 0.3, roughness: 0.92, metalness: 0.04 });

    // Terrain Raycast Targets
    const terrainMeshes = [];

    // Build 4 Sculpted Solarpunk Sky-Islands
    SKY_ISLANDS.forEach((isl) => {
      const topMat = isl.material === 'carved_limestone' ? matStone : isl.material === 'origami_fabric' ? matSilk : matGrass;
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(isl.radius, isl.radius * 0.96, 1.2, 28), topMat);
      deck.position.set(isl.x, isl.y - 0.6, isl.z);
      deck.receiveShadow = true;
      deck.castShadow = true;
      deck.userData = { terrain: true, islandId: isl.id };
      scene.add(deck);
      terrainMeshes.push(deck);

      // Limestone decorative rim
      const rim = new THREE.Mesh(new THREE.TorusGeometry(isl.radius - 0.2, 0.42, 8, 32), isl.rimMaterial === 'brushed_solar_brass' ? matBrass : matStone);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(isl.x, isl.y - 0.08, isl.z);
      rim.receiveShadow = true;
      scene.add(rim);

      // Tapered floating rock underside
      const under = new THREE.Mesh(new THREE.ConeGeometry(isl.radius * 0.92, isl.radius * 0.75, 14), matRock);
      under.rotation.x = Math.PI;
      under.position.set(isl.x, isl.y - 1.2 - isl.radius * 0.37, isl.z);
      under.castShadow = true;
      scene.add(under);

      // Shimmering animated water pool
      if (isl.hasPool) {
        const pool = new THREE.Mesh(new THREE.CylinderGeometry(isl.radius * 0.32, isl.radius * 0.32, 0.12, 24), matWater);
        pool.position.set(isl.x, isl.y + 0.04, isl.z - 2.0);
        pool.receiveShadow = true;
        scene.add(pool);
      }
    });

    // Build 3 Walkable Arched Cedar & Solar-Brass Sky-Bridges
    SKY_BRIDGES.forEach((b) => {
      const steps = 10;
      for (let s = 0; s < steps; s += 1) {
        const t = (s + 0.5) / steps;
        const bx = b.x1 + (b.x2 - b.x1) * t;
        const bz = b.z1 + (b.z2 - b.z1) * t;
        const by = b.y1 + (b.y2 - b.y1) * t + Math.sin(t * Math.PI) * 0.85;
        const plank = new THREE.Mesh(new THREE.BoxGeometry(b.width, 0.32, 1.45), matWood);
        plank.position.set(bx, by - 0.16, bz);
        plank.rotation.y = Math.atan2(b.x2 - b.x1, b.z2 - b.z1);
        plank.receiveShadow = true;
        plank.castShadow = true;
        plank.userData = { terrain: true, bridgeId: b.id };
        scene.add(plank);
        terrainMeshes.push(plank);
      }
    });

    // Build 8 Multi-Tier Solarpunk Foliage Trees
    FOLIAGE_TREES.forEach((tr) => {
      const tg = new THREE.Group();
      tg.position.set(tr.x, tr.y, tr.z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, tr.height * 0.48, 8), matWood);
      trunk.position.y = tr.height * 0.24;
      trunk.castShadow = true;
      tg.add(trunk);
      const crownMat = new THREE.MeshStandardMaterial({ color: tr.crownColor, roughness: 0.72, metalness: 0.04 });
      for (let tier = 0; tier < 3; tier += 1) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75 - tier * 0.36, 1.7, 7), crownMat);
        cone.position.y = tr.height * 0.46 + tier * 0.95;
        cone.castShadow = true;
        cone.receiveShadow = true;
        tg.add(cone);
      }
      scene.add(tg);
    });

    // Prism Jump Pads
    PRISM_JUMP_PADS.forEach((pad) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.65, 0.35, 12),
        new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#34d399', emissiveIntensity: 0.6, roughness: 0.25 })
      );
      m.position.set(pad.x, pad.y, pad.z);
      m.receiveShadow = true;
      scene.add(m);
    });

    // Sky-Relic Rings
    const ringMeshes = SKY_RELIC_RINGS.map((r) => {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(1.35, 0.16, 10, 24),
        new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.85 })
      );
      mesh.position.set(r.x, r.y, r.z);
      mesh.castShadow = true;
      scene.add(mesh);
      return { id: r.id, mesh };
    });

    // AL-122-03: Thermal Wind Updraft Columns (3D Luminous Air Currents)
    const updraftVisuals = [];
    if (global.AetherWildlife && Array.isArray(global.AetherWildlife.THERMAL_UPDRAFTS)) {
      global.AetherWildlife.THERMAL_UPDRAFTS.forEach((u) => {
        const h = u.topY - u.baseY;
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(u.radius * 0.42, u.radius * 0.58, h, 16, 1, true),
          new THREE.MeshBasicMaterial({ color: u.color || '#38bdf8', transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
        );
        col.position.set(u.x, u.baseY + h * 0.5, u.z);
        scene.add(col);
        const rings = [];
        for (let r = 0; r < 3; r += 1) {
          const rm = new THREE.Mesh(
            new THREE.TorusGeometry(u.radius * 0.46, 0.06, 6, 20),
            new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.58 })
          );
          rm.rotation.x = Math.PI / 2;
          scene.add(rm);
          rings.push(rm);
        }
        updraftVisuals.push({ u, rings });
      });
    }

    // AL-122-01: 3D Living Sky-Wildlife Pools (Butterflies, Fireflies, Pettable Sky-Birds)
    const butterflyMeshes = [];
    for (let i = 0; i < 6; i += 1) {
      const bg = new THREE.Group();
      const wMat = new THREE.MeshBasicMaterial({ color: '#fbbf24', side: THREE.DoubleSide });
      const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.22), wMat);
      wl.position.x = -0.16;
      const wr = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.22), wMat);
      wr.position.x = 0.16;
      bg.add(wl, wr);
      scene.add(bg);
      butterflyMeshes.push({ group: bg, wl, wr, wMat });
    }

    const fireflyMeshes = [];
    for (let i = 0; i < 12; i += 1) {
      const fm = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.9 })
      );
      fm.visible = false;
      scene.add(fm);
      fireflyMeshes.push(fm);
    }

    const birdMeshes = [];
    for (let i = 0; i < 3; i += 1) {
      const bg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.45 }));
      body.castShadow = true;
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), matBrass);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.04, 0.34);
      const heart = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.22, 0),
        new THREE.MeshBasicMaterial({ color: '#fb7185' })
      );
      heart.position.y = 0.78;
      heart.visible = false;
      bg.add(body, beak, heart);
      scene.add(bg);
      birdMeshes.push({ group: bg, body, heart });
    }


    // AL-125-02: Procedural Three.js Points Ambient Weather Particle Layer (140 mood-synced particles)
    const WEATHER_COUNT = 140;
    const weatherPositions = new Float32Array(WEATHER_COUNT * 3);
    const weatherColors = new Float32Array(WEATHER_COUNT * 3);
    const weatherSeeds = new Float32Array(WEATHER_COUNT * 4);
    for (let i = 0; i < WEATHER_COUNT; i += 1) {
      const s1 = ((i * 73 + 19) % 1000) / 1000;
      const s2 = ((i * 137 + 41) % 1000) / 1000;
      const s3 = ((i * 251 + 83) % 1000) / 1000;
      const s4 = ((i * 389 + 17) % 1000) / 1000;
      weatherPositions[i * 3] = (s1 - 0.5) * 64;
      weatherPositions[i * 3 + 1] = 1.5 + s2 * 24;
      weatherPositions[i * 3 + 2] = (s3 - 0.5) * 64;
      weatherSeeds[i * 4] = s1 * Math.PI * 2;
      weatherSeeds[i * 4 + 1] = 0.65 + s2 * 0.7;
      weatherSeeds[i * 4 + 2] = s3;
      weatherSeeds[i * 4 + 3] = s4;
      weatherColors[i * 3] = 0.98;
      weatherColors[i * 3 + 1] = 0.81;
      weatherColors[i * 3 + 2] = 0.91;
    }
    const weatherGeo = new THREE.BufferGeometry();
    weatherGeo.setAttribute('position', new THREE.BufferAttribute(weatherPositions, 3));
    weatherGeo.setAttribute('color', new THREE.BufferAttribute(weatherColors, 3));
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 64;
    pCanvas.height = 64;
    const pCtx = pCanvas.getContext('2d');
    if (pCtx) {
      const g = pCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
      g.addColorStop(0, 'rgba(255,255,255,1.0)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.88)');
      g.addColorStop(1, 'rgba(255,255,255,0.0)');
      pCtx.fillStyle = g;
      pCtx.beginPath();
      pCtx.ellipse(32, 32, 26, 18, Math.PI * 0.18, 0, Math.PI * 2);
      pCtx.fill();
    }
    const weatherTex = new THREE.CanvasTexture(pCanvas);
    const weatherMat = new THREE.PointsMaterial({
      size: 0.42,
      map: weatherTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
    weatherPoints.frustumCulled = false;
    scene.add(weatherPoints);

    // AL-129-02: Cozy Ambient Sky Motes & Lantern Firefly Polish (96 GPU-light THREE.Points)
    const SKY_MOTE_COUNT = SKY_MOTE_RICH_COUNT;
    const motePositions = new Float32Array(SKY_MOTE_COUNT * 3);
    const moteColors = new Float32Array(SKY_MOTE_COUNT * 3);
    const moteSeeds = new Float32Array(SKY_MOTE_COUNT * 4);
    for (let i = 0; i < SKY_MOTE_COUNT; i += 1) {
      const s1 = ((i * 61 + 13) % 1000) / 1000;
      const s2 = ((i * 149 + 37) % 1000) / 1000;
      const s3 = ((i * 269 + 71) % 1000) / 1000;
      const s4 = ((i * 401 + 29) % 1000) / 1000;
      moteSeeds[i * 4] = s1 * Math.PI * 2;
      moteSeeds[i * 4 + 1] = 0.65 + s2 * 0.85;
      moteSeeds[i * 4 + 2] = s3;
      moteSeeds[i * 4 + 3] = s4;
      motePositions[i * 3] = (s1 - 0.5) * 18;
      motePositions[i * 3 + 1] = 1.5 + s2 * 6;
      motePositions[i * 3 + 2] = (s3 - 0.5) * 18;
      if (i % 2 === 0) {
        // Warm solar-lantern firefly mote
        moteColors[i * 3] = 0.99;
        moteColors[i * 3 + 1] = 0.88;
        moteColors[i * 3 + 2] = 0.35;
      } else {
        // Cool thermal-updraft sky mote
        moteColors[i * 3] = 0.49;
        moteColors[i * 3 + 1] = 0.85;
        moteColors[i * 3 + 2] = 0.98;
      }
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    moteGeo.setAttribute('color', new THREE.BufferAttribute(moteColors, 3));
    const mCanvas = document.createElement('canvas');
    mCanvas.width = 48;
    mCanvas.height = 48;
    const mCtx = mCanvas.getContext('2d');
    if (mCtx) {
      const mg = mCtx.createRadialGradient(24, 24, 2, 24, 24, 22);
      mg.addColorStop(0, 'rgba(255,255,255,1)');
      mg.addColorStop(0.45, 'rgba(255,248,210,0.68)');
      mg.addColorStop(1, 'rgba(255,248,210,0)');
      mCtx.fillStyle = mg;
      mCtx.fillRect(0, 0, 48, 48);
    }
    const moteTex = new THREE.CanvasTexture(mCanvas);
    const skyMotesMat = new THREE.PointsMaterial({
      size: 0.48,
      map: moteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    moteGeo.setDrawRange(0, getMoteCountForDensity(preferredSkyMoteDensity));
    const skyMotesPoints = new THREE.Points(moteGeo, skyMotesMat);
    skyMotesPoints.frustumCulled = false;
    scene.add(skyMotesPoints);

    // AL-133-01: Subtle Solarpunk Avatar Footstep Mote Trail (48-slot fixed static WebGL2 pool, zero per-frame GC)
    const FOOTSTEP_MOTE_POOL_SIZE = 48;
    const footstepPositions = new Float32Array(FOOTSTEP_MOTE_POOL_SIZE * 3);
    const footstepColors = new Float32Array(FOOTSTEP_MOTE_POOL_SIZE * 3);
    const footstepAges = new Float32Array(FOOTSTEP_MOTE_POOL_SIZE);
    const footstepActive = new Uint8Array(FOOTSTEP_MOTE_POOL_SIZE);
    const footstepBaseY = new Float32Array(FOOTSTEP_MOTE_POOL_SIZE);
    for (let i = 0; i < FOOTSTEP_MOTE_POOL_SIZE; i += 1) {
      footstepPositions[i * 3] = 0;
      footstepPositions[i * 3 + 1] = -9999;
      footstepPositions[i * 3 + 2] = 0;
      footstepColors[i * 3] = 0;
      footstepColors[i * 3 + 1] = 0;
      footstepColors[i * 3 + 2] = 0;
      footstepAges[i] = 0;
      footstepActive[i] = 0;
      footstepBaseY[i] = 0;
    }
    const footstepGeo = new THREE.BufferGeometry();
    footstepGeo.setAttribute('position', new THREE.BufferAttribute(footstepPositions, 3));
    footstepGeo.setAttribute('color', new THREE.BufferAttribute(footstepColors, 3));
    const footstepMat = new THREE.PointsMaterial({
      size: 0.34,
      map: moteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const footstepMotesPoints = new THREE.Points(footstepGeo, footstepMat);
    footstepMotesPoints.frustumCulled = false;
    scene.add(footstepMotesPoints);

    // Articulated 3rd-Person Avatar
    const avatarRig = createArticulatedAvatar(THREE);
    scene.add(avatarRig.root);

    // Dynamic Loomcraft Placed Pieces Group
    const piecesGroup = new THREE.Group();
    scene.add(piecesGroup);

    const raycaster = new THREE.Raycaster();

    // AL-126-01: Shared 6-PointLight Pool + Permanent Plaza Shrine Lanterns (60fps sustained)
    const LANTERN_LIGHT_POOL_SIZE = 6;
    const lanternLightPool = [];
    for (let i = 0; i < LANTERN_LIGHT_POOL_SIZE; i += 1) {
      const pl = new THREE.PointLight(0xffb84d, 0, 15, 1.75);
      pl.position.set(0, -50, 0);
      scene.add(pl);
      lanternLightPool.push(pl);
    }

    const plazaLanternCoords = [
      { id: 'plaza_lantern_w', x: -6.2, y: 1.15, z: 6.2 },
      { id: 'plaza_lantern_e', x: 6.2, y: 1.15, z: 6.2 },
    ];
    const plazaLanternVisuals = [];
    const lanternPostMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.72 });
    for (let i = 0; i < plazaLanternCoords.length; i += 1) {
      const lc = plazaLanternCoords[i];
      const g = new THREE.Group();
      g.position.set(lc.x, 0, lc.z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.45, 8), lanternPostMat);
      post.position.y = 0.72;
      post.castShadow = true;
      g.add(post);
      const orbMat = new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#f59e0b',
        emissiveIntensity: 0.9,
        roughness: 0.2,
      });
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), orbMat);
      orb.position.y = 1.62;
      g.add(orb);
      const haloMat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), haloMat);
      halo.position.y = 1.62;
      g.add(halo);
      scene.add(g);
      plazaLanternVisuals.push({ id: lc.id, x: lc.x, y: 1.85, z: lc.z, orbMat, halo, haloMat });
    }

    // AL-126-02: Thermal Updraft Sky-Glider Dual Wingtip Ribbon & 48-Sparkle Trail
    const GLIDER_TRAIL_SEGS = 20;
    function createGliderRibbon(hexColor) {
      const geo = new THREE.BufferGeometry();
      const verts = new Float32Array(GLIDER_TRAIL_SEGS * 2 * 3);
      const cols = new Float32Array(GLIDER_TRAIL_SEGS * 2 * 3);
      const indices = [];
      for (let i = 0; i < GLIDER_TRAIL_SEGS - 1; i += 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      geo.setIndex(indices);
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      const mat = new THREE.MeshBasicMaterial({
        color: hexColor,
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      scene.add(mesh);
      return { geo, mat, mesh, history: [] };
    }
    const gliderRibbonL = createGliderRibbon('#fef08a');
    const gliderRibbonR = createGliderRibbon('#7dd3fc');

    const GLIDER_SPARKLE_COUNT = 48;
    const gSparkPos = new Float32Array(GLIDER_SPARKLE_COUNT * 3);
    const gSparkCol = new Float32Array(GLIDER_SPARKLE_COUNT * 3);
    const gSparkLife = new Float32Array(GLIDER_SPARKLE_COUNT);
    const gSparkVel = new Float32Array(GLIDER_SPARKLE_COUNT * 3);
    for (let i = 0; i < GLIDER_SPARKLE_COUNT; i += 1) {
      gSparkPos[i * 3 + 1] = -60;
      gSparkLife[i] = 0;
    }
    const gliderSparkGeo = new THREE.BufferGeometry();
    gliderSparkGeo.setAttribute('position', new THREE.BufferAttribute(gSparkPos, 3));
    gliderSparkGeo.setAttribute('color', new THREE.BufferAttribute(gSparkCol, 3));
    const gliderSparkMat = new THREE.PointsMaterial({
      size: 0.36,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const gliderSparkPoints = new THREE.Points(gliderSparkGeo, gliderSparkMat);
    gliderSparkPoints.frustumCulled = false;
    gliderSparkPoints.visible = false;
    scene.add(gliderSparkPoints);

    // AL-131-02: Lightweight WebGL2 Billboarded Reaction Emote Sprite above 3rd-Person Avatar
    const emoteCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (emoteCanvas) {
      emoteCanvas.width = 256;
      emoteCanvas.height = 96;
    }
    const emoteTexture = emoteCanvas ? new THREE.CanvasTexture(emoteCanvas) : null;
    if (emoteTexture) {
      emoteTexture.colorSpace = THREE.SRGBColorSpace;
    }
    const emoteSpriteMat = new THREE.MeshBasicMaterial({
      map: emoteTexture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    });
    const emoteSprite = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.94), emoteSpriteMat);
    emoteSprite.visible = false;
    emoteSprite.renderOrder = 25;
    scene.add(emoteSprite);

    const engineObj = {
      emoteSprite,
      emoteSpriteMat,
      emoteCanvas,
      emoteTexture,
      emoteSpriteState: {
        active: false,
        emoteKey: '',
        label: '',
        startedAt: 0,
        durationSec: 3.2,
        opacity: 0,
        worldY: 0,
      },
      THREE,
      canvas,
      renderer,
      scene,
      camera,
      hemiLight,
      sunLight,
      rimLight,
      skyUniforms,
      sunOrb,
      sunOrbMat,
      starMat,
      clouds,
      texWater,
      proceduralTextures: { grass: texGrass, stone: texStone, wood: texWood, water: texWater, silk: texSilk },
      materialSwatchesReady: false,
      matStone,
      matWood,
      matBrass,
      terrainMeshes,
      ringMeshes,
      updraftVisuals,
      butterflyMeshes,
      fireflyMeshes,
      birdMeshes,
      weatherPoints,
      weatherGeo,
      weatherMat,
      weatherSeeds,
      weatherCount: WEATHER_COUNT,
      weatherLastMood: '',
      weatherEnabled: true,
      weatherMode: 'sakura_petals',
      skyMotesPoints,
      skyMotesGeo: moteGeo,
      skyMotesMat,
      skyMotesSeeds: moteSeeds,
      skyMotesCount: SKY_MOTE_COUNT,
      skyMoteDensityMode: preferredSkyMoteDensity,
      activeSkyMotesCount: getMoteCountForDensity(preferredSkyMoteDensity),
      footstepMotesPoints,
      footstepGeo,
      footstepMat,
      footstepPositions,
      footstepColors,
      footstepAges,
      footstepActive,
      footstepBaseY,
      footstepPoolCap: FOOTSTEP_MOTE_POOL_SIZE,
      footstepCursor: 0,
      footstepEmitAccum: 0.065,
      footstepActiveCount: 0,
      footstepTotalEmitted: 0,
      footstepLastX: 0,
      footstepLastZ: 0,
      footstepHasLastPos: false,
      footstepPresetHex: '#f8fafc',
      footstepPresetRgba: 'rgba(248, 250, 252, 0.55)',
      footstepPresetKey: 'noon',
      hasWebGL2: Boolean(renderer.capabilities && renderer.capabilities.isWebGL2),
      plazaLanternCoords,
      avatarRig,
      piecesGroup,
      pieceMeshMap: new Map(),
      lanternLightPool,
      plazaLanternVisuals,
      lanternGlowEnabled: true,
      activeLanternLights: 0,
      lanternMoodBoost: 0.6,
      lanternPulseBuffer: new Float32Array(4),
      lanternLightCoords: new Float32Array(LANTERN_LIGHT_POOL_SIZE * 5),
      lanternAnchorBuffer: new Float32Array(10 * 3),
      gliderRibbonL,
      gliderRibbonR,
      gliderTrailSegs: GLIDER_TRAIL_SEGS,
      gliderSparkGeo,
      gliderSparkMat,
      gliderSparkPoints,
      gliderSparkLife: gSparkLife,
      gliderSparkVel: gSparkVel,
      gliderSparkCount: GLIDER_SPARKLE_COUNT,
      gliderSparkCursor: 0,
      gliderTrailActive: false,
      gliderTrailPoints: 0,
      gliderActiveSparkles: 0,
      inThermalUpdraft: false,
      raycaster,
      lastWidth: initW,
      lastHeight: initH,
    };
    if (global.AetherRealism && typeof global.AetherRealism.attachToEngine === 'function') {
      try {
        global.AetherRealism.attachToEngine(engineObj, FOLIAGE_TREES);
      } catch (_ultraErr) {}
    }
    return engineObj;
  }

  function syncPlacedPieces(eng) {
    if (!global.AetherBuilder || typeof global.AetherBuilder.getBuilderState !== 'function') return;
    const THREE = eng.THREE;
    const pieces = global.AetherBuilder.getBuilderState().pieces || [];
    const aliveIds = new Set();

    for (let i = 0; i < pieces.length; i += 1) {
      const pc = pieces[i];
      aliveIds.add(pc.id);
      let mesh = eng.pieceMeshMap.get(pc.id);
      if (!mesh) {
        const isLantern = pc.type === 'lantern' || pc.type === 'solar_beacon' || pc.type === 'sky_teleporter';
        const geo =
          pc.type === 'arch'
            ? new THREE.TorusGeometry(1.1, 0.25, 8, 18, Math.PI)
            : isLantern
            ? new THREE.OctahedronGeometry(0.72, 0)
            : new THREE.BoxGeometry(2.0, 1.1, 2.0);
        const mat = isLantern
          ? new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#f59e0b', emissiveIntensity: 0.75, roughness: 0.25 })
          : pc.type === 'bounce_pad'
          ? new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#34d399', emissiveIntensity: 0.45, roughness: 0.35 })
          : pc.type === 'solar_bench'
          ? eng.matWood
          : eng.matStone;
        mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { placedPieceId: pc.id, pieceType: pc.type };
        if (pc.type === 'lantern' || pc.type === 'solar_beacon') {
          const haloMat = new THREE.MeshBasicMaterial({
            color: pc.type === 'solar_beacon' ? '#fb923c' : '#fde047',
            transparent: true,
            opacity: 0.34,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const halo = new THREE.Mesh(new THREE.SphereGeometry(1.18, 12, 10), haloMat);
          halo.raycast = () => {};
          mesh.add(halo);
          mesh.userData.lanternHalo = halo;
          mesh.userData.lanternHaloMat = haloMat;
        }
        eng.piecesGroup.add(mesh);
        eng.pieceMeshMap.set(pc.id, mesh);
      }
      mesh.position.set(Number(pc.x || 0), Number(pc.y || 0) + 0.55, Number(pc.z || 0));
      mesh.rotation.y = (Number(pc.rotDeg || 0) * Math.PI) / 180;
      mesh.userData.lit = Boolean(pc.lit !== false);
    }

    for (const [id, mesh] of eng.pieceMeshMap.entries()) {
      if (!aliveIds.has(id)) {
        eng.piecesGroup.remove(mesh);
        eng.pieceMeshMap.delete(id);
      }
    }
  }

  // AL-123-03: Raycast click-to-place against 3D terrain and placed voxel colliders
  function raycastBuildSurface(clientX, clientY) {
    if (!engine || !engine.canvas) return { ok: false, reason: 'NO_WEBGL_ENGINE' };
    const rect = engine.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { ok: false, reason: 'ZERO_RECT' };
    const ndc = new engine.THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    engine.raycaster.setFromCamera(ndc, engine.camera);
    const targets = engine.terrainMeshes.concat(Array.from(engine.pieceMeshMap.values()));
    const hits = engine.raycaster.intersectObjects(targets, false);
    if (hits && hits.length > 0) {
      const pt = hits[0].point;
      return { ok: true, hit: true, x: pt.x, y: Math.max(0, pt.y), z: pt.z };
    }
    // Clean fallback: intersect y=0 solar plaza plane along ray so clicking open plaza sky-deck always resolves
    const ray = engine.raycaster.ray;
    if (Math.abs(ray.direction.y) > 0.01) {
      const t = (0 - ray.origin.y) / ray.direction.y;
      if (t > 0.5 && t < 120) {
        const pt = ray.origin.clone().addScaledVector(ray.direction, t);
        return { ok: true, hit: true, x: pt.x, y: 0, z: pt.z, fallbackPlane: true };
      }
    }
    return { ok: false, hit: false, reason: 'NO_SURFACE_HIT' };
  }

  // AL-123-03: Raycast right-click-to-remove against placed 3D pieces
  function raycastPlacedPiece(clientX, clientY) {
    if (!engine || !engine.canvas) return { ok: false, reason: 'NO_WEBGL_ENGINE' };
    const rect = engine.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { ok: false, reason: 'ZERO_RECT' };
    const ndc = new engine.THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    engine.raycaster.setFromCamera(ndc, engine.camera);
    const pieceMeshes = Array.from(engine.pieceMeshMap.values());
    const hits = engine.raycaster.intersectObjects(pieceMeshes, false);
    if (hits && hits.length > 0 && hits[0].object && hits[0].object.userData && hits[0].object.userData.placedPieceId) {
      return { ok: true, pieceId: hits[0].object.userData.placedPieceId };
    }
    return { ok: false, pieceId: null };
  }

  function renderFrame(canvas, state, timeSec = 0) {
    if (!canvas || !state) return { ok: false };
    if (!engine || engine.canvas !== canvas) {
      engine = initThreeEngine(canvas);
    }
    if (!engine) return { ok: false, reason: 'WEBGL_UNAVAILABLE' };
    lastRenderTimeSec = Number(timeSec || 0);

    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || canvas.clientWidth || 1280));
    const h = Math.max(240, Math.round(rect.height || canvas.clientHeight || 720));
    if (w !== engine.lastWidth || h !== engine.lastHeight) {
      engine.renderer.setSize(w, h, false);
      engine.camera.aspect = w / h;
      engine.camera.updateProjectionMatrix();
      engine.lastWidth = w;
      engine.lastHeight = h;
    }

    // Smooth Sky Mood Palette Sync (Dawn / Noon / Golden Hour / Starlight)
    const skyReducedMotion = Boolean(
      (global.AetherState && typeof global.AetherState.isReducedMotion === 'function' && global.AetherState.isReducedMotion(state)) ||
        (state.accessibility && state.accessibility.reducedMotion) ||
        (state.comfort && state.comfort.reducedMotion) ||
        (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
    engine.reducedMotionActive = skyReducedMotion;
    const pal =
      global.AetherAtmosphere && typeof global.AetherAtmosphere.getInterpolatedPalette === 'function'
        ? global.AetherAtmosphere.getInterpolatedPalette(0.016, skyReducedMotion)
        : { moodKey: 'noon', stop0: '#0284c7', stop1: '#38bdf8', stop3: '#fef9c3', starAlpha: 0 };

    engine.skyUniforms.uTopColor.value.set(pal.stop0);
    engine.skyUniforms.uMidColor.value.set(pal.stop1);
    engine.skyUniforms.uBottomColor.value.set(pal.stop3);
    engine.scene.fog.color.set(pal.fogColor || pal.stop1);
    if (typeof pal.fogDensity === 'number') engine.scene.fog.density = pal.fogDensity;
    engine.starMat.opacity = Number(pal.starAlpha || 0);
    if (Array.isArray(pal.sunPos)) {
      engine.sunLight.position.set(pal.sunPos[0], pal.sunPos[1], pal.sunPos[2]);
      if (engine.sunOrb) {
        engine.sunOrb.position.set(pal.sunPos[0] * 1.45, Math.max(18, pal.sunPos[1] * 1.25), pal.sunPos[2] * 1.45);
      }
    }
    if (pal.sunColor) engine.sunLight.color.set(pal.sunColor);
    if (pal.orbRgb && engine.sunOrb && engine.sunOrb.material) engine.sunOrb.material.color.set(pal.orbRgb);
    engine.sunLight.intensity = typeof pal.sunIntensity === 'number' ? pal.sunIntensity : 2.25;
    if (pal.hemiSky) engine.hemiLight.color.set(pal.hemiSky);
    if (pal.hemiGround) engine.hemiLight.groundColor.set(pal.hemiGround);
    engine.hemiLight.intensity = typeof pal.hemiIntensity === 'number' ? pal.hemiIntensity : 0.85;


    // AL-125-02: Sync Procedural Ambient Weather Particles (THREE.Points)
    if (engine.weatherPoints && engine.weatherGeo && engine.weatherMat) {
      const wEnabled = pal.weatherEnabled !== false;
      const wCfg = pal.weather || {
        mode: 'sakura_petals',
        colors: ['#fbcfe8', '#86efac', '#fef08a', '#f9a8d4'],
        size: 0.42,
        speedY: -0.85,
        driftX: 1.05,
        driftZ: 0.55,
        opacity: 0.86,
      };
      engine.weatherEnabled = wEnabled;
      engine.weatherMode = wCfg.mode;
      engine.weatherPoints.visible = wEnabled;
      if (wEnabled) {
        engine.weatherMat.size = wCfg.size;
        engine.weatherMat.opacity = wCfg.opacity;
        if (engine.weatherLastMood !== pal.moodKey) {
          const colAttr = engine.weatherGeo.getAttribute('color');
          const tmpCol = new engine.THREE.Color();
          const palette = wCfg.colors || ['#ffffff'];
          for (let i = 0; i < engine.weatherCount; i += 1) {
            tmpCol.set(palette[i % palette.length]);
            colAttr.setXYZ(i, tmpCol.r, tmpCol.g, tmpCol.b);
          }
          colAttr.needsUpdate = true;
          engine.weatherLastMood = pal.moodKey;
        }
        const posAttr = engine.weatherGeo.getAttribute('position');
        const arr = posAttr.array;
        const seeds = engine.weatherSeeds;
        const dtStep = skyReducedMotion ? 0.005 : 0.016;
        const pCenter = state.player || { x: 0, y: 1.6, z: 10 };
        for (let i = 0; i < engine.weatherCount; i += 1) {
          const idx = i * 3;
          const phase = seeds[i * 4];
          const spd = seeds[i * 4 + 1];
          let px = arr[idx] + (Math.sin(timeSec * 0.85 + phase) * wCfg.driftX + wCfg.driftX * 0.35) * dtStep * spd;
          let py = arr[idx + 1] + wCfg.speedY * dtStep * spd;
          let pz = arr[idx + 2] + Math.cos(timeSec * 0.72 + phase) * wCfg.driftZ * dtStep * spd;
          if (py < 0.8) py = 24.5;
          if (py > 25.5) py = 1.2;
          if (px - pCenter.x > 34) px -= 68;
          if (px - pCenter.x < -34) px += 68;
          if (pz - pCenter.z > 34) pz -= 68;
          if (pz - pCenter.z < -34) pz += 68;
          arr[idx] = px;
          arr[idx + 1] = py;
          arr[idx + 2] = pz;
        }
        posAttr.needsUpdate = true;
      }
    }

    // Animate water & clouds
    engine.texWater.map.offset.x = (timeSec * 0.04) % 1;
    engine.texWater.map.offset.y = (timeSec * 0.025) % 1;
    for (let i = 0; i < engine.clouds.length; i += 1) {
      engine.clouds[i].group.position.x += engine.clouds[i].speed * 0.016;
      if (engine.clouds[i].group.position.x > 110) engine.clouds[i].group.position.x = -110;
    }

    // Rotate Sky-Relic Rings
    const collected = (state.world && Array.isArray(state.world.collectedRings)) ? state.world.collectedRings : [];
    for (let i = 0; i < engine.ringMeshes.length; i += 1) {
      const rm = engine.ringMeshes[i];
      rm.mesh.visible = !collected.includes(rm.id);
      rm.mesh.rotation.y = timeSec * 1.4 + i;
    }

    // Animate Thermal Wind Updraft Rings
    for (let i = 0; i < engine.updraftVisuals.length; i += 1) {
      const uv = engine.updraftVisuals[i];
      for (let r = 0; r < uv.rings.length; r += 1) {
        const frac = (timeSec * 0.52 + r * 0.33 + i * 0.17) % 1;
        uv.rings[r].position.set(uv.u.x, uv.u.baseY + frac * (uv.u.topY - uv.u.baseY), uv.u.z);
        const s = 0.85 + Math.sin(frac * Math.PI) * 0.32;
        uv.rings[r].scale.set(s, s, 1);
      }
    }

    // Sync Living Sky-Wildlife in 3D
    if (global.AetherWildlife) {
      const bfs = global.AetherWildlife.getButterflyPositions(timeSec, pal.moodKey);
      for (let i = 0; i < engine.butterflyMeshes.length; i += 1) {
        const bm = engine.butterflyMeshes[i];
        if (i < bfs.length) {
          const bf = bfs[i];
          bm.group.visible = true;
          bm.group.position.set(bf.x, bf.y, bf.z);
          bm.wMat.color.set(bf.wingColor);
          const angle = 0.25 + bf.flap * 0.85;
          bm.wl.rotation.y = angle;
          bm.wr.rotation.y = -angle;
        } else {
          bm.group.visible = false;
        }
      }

      const ffMood = (pal.fireflyAlpha || 0) > 0.05 ? 'starlight' : pal.moodKey;
      const ffs = global.AetherWildlife.getFireflyPositions(timeSec, ffMood);
      const ffAlpha = typeof pal.fireflyAlpha === 'number' ? pal.fireflyAlpha : (pal.moodKey === 'starlight' ? 1 : 0);
      let activeFireflies = 0;
      for (let i = 0; i < engine.fireflyMeshes.length; i += 1) {
        const fm = engine.fireflyMeshes[i];
        if (ffAlpha > 0.05 && i < ffs.length) {
          const ff = ffs[i];
          fm.visible = true;
          fm.position.set(ff.x, ff.y, ff.z);
          fm.material.opacity = Math.min(1, ff.glow * ffAlpha);
          const sc = 0.75 + ff.glow * 0.75 * ffAlpha;
          fm.scale.set(sc, sc, sc);
          activeFireflies += 1;
        } else {
          fm.visible = false;
        }
      }
      engine.activeFireflies = activeFireflies;

      const birds = global.AetherWildlife.getSkyBirds(Date.now());
      for (let i = 0; i < engine.birdMeshes.length; i += 1) {
        const bm = engine.birdMeshes[i];
        if (i < birds.length) {
          const b = birds[i];
          bm.group.visible = true;
          bm.group.position.set(b.x, b.y, b.z);
          bm.body.material.color.set(b.bodyColor);
          bm.heart.visible = Boolean(b.heartActive);
          if (b.heartActive) {
            bm.heart.rotation.y = timeSec * 4.0;
            bm.heart.position.y = 0.78 + Math.sin(timeSec * 6.0) * 0.12;
          }
        }
      }
    }

    // Sync Articulated 3D Avatar & Wardrobe Colors
    const p = state.player || { x: 0, y: 1.6, z: 10, facingYaw: 0 };
    const rig = engine.avatarRig;
    rig.root.position.set(p.x, Math.max(-20, p.y - 1.6), p.z);
    rig.root.rotation.y = Number(p.facingYaw || 0);
    if (state.avatar && state.avatar.primaryColor) rig.tunicMat.color.set(state.avatar.primaryColor);
    if (state.avatar && state.avatar.accentColor) rig.capeMat.color.set(state.avatar.accentColor);
    const swing = p.isMoving && !skyReducedMotion ? Math.sin(timeSec * 10.0) * 0.55 : 0;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.8;
    rig.rightArm.rotation.x = swing * 0.8;
    rig.cape.rotation.x = 0.24 + (p.isMoving || p.isGliding ? 0.35 + Math.sin(timeSec * 7.0) * 0.08 : 0);
    rig.gliderGroup.visible = Boolean(p.isGliding);

    // Sync Dynamic Loomcraft Placed Pieces
    syncPlacedPieces(engine);

    // AL-126-01 & AL-135-02: Zero-GC Sinusoidal Solarpunk Lantern Ambient Pulse (I(t) = I_base + A * sin(omega * t + phi))
    const glowOn =
      global.AetherBuilder && typeof global.AetherBuilder.isLanternGlowEnabled === 'function'
        ? global.AetherBuilder.isLanternGlowEnabled()
        : true;
    const moodBoost = typeof pal.lanternGlow === 'number' ? pal.lanternGlow : 0.85;
    const pulseAmp = typeof pal.lanternPulseAmp === 'number' ? pal.lanternPulseAmp : 0.04;
    const pulseOmega = typeof pal.lanternPulseOmega === 'number' ? pal.lanternPulseOmega : 1.6;
    const lanternTintHex = typeof pal.lanternColorHex === 'number' ? pal.lanternColorHex : 0xffc864;
    const primaryPulseIntensity = skyReducedMotion
      ? moodBoost
      : Math.max(0.2, moodBoost + pulseAmp * Math.sin(pulseOmega * timeSec));
    const pulseBuf = engine.lanternPulseBuffer;
    pulseBuf[0] = moodBoost;
    pulseBuf[1] = pulseAmp;
    pulseBuf[2] = pulseOmega;
    pulseBuf[3] = primaryPulseIntensity;
    engine.lanternGlowEnabled = glowOn;
    engine.lanternMoodBoost = moodBoost;
    engine.atmosphereMoodKey = pal.moodKey || 'noon';
    engine.crossfadeProgress = typeof pal.crossfadeProgress === 'number' ? pal.crossfadeProgress : 1.0;

    const lightCoords = engine.lanternLightCoords;
    const maxPoolLights = engine.lanternLightPool.length;
    let lightCount = 0;
    let lanternIdx = 0;
    for (const [, mesh] of engine.pieceMeshMap.entries()) {
      const pType = mesh.userData && mesh.userData.pieceType;
      if (pType === 'lantern' || pType === 'solar_beacon') {
        const pieceLit = glowOn && mesh.userData.lit !== false;
        const phi = lanternIdx * 1.17;
        const itemI = skyReducedMotion
          ? moodBoost
          : Math.max(0.2, moodBoost + pulseAmp * Math.sin(pulseOmega * timeSec + phi));
        lanternIdx += 1;
        if (mesh.material && typeof mesh.material.emissiveIntensity === 'number') {
          mesh.material.emissiveIntensity = pieceLit ? 0.85 * itemI : 0.1;
        }
        if (mesh.userData.lanternHalo && mesh.userData.lanternHaloMat) {
          mesh.userData.lanternHalo.visible = pieceLit;
          mesh.userData.lanternHaloMat.opacity = Math.min(0.68, 0.24 * itemI);
          const hs = 0.92 + 0.14 * itemI;
          mesh.userData.lanternHalo.scale.set(hs, hs, hs);
        }
        if (pieceLit && lightCount < maxPoolLights) {
          const base = lightCount * 5;
          lightCoords[base] = mesh.position.x;
          lightCoords[base + 1] = mesh.position.y + 0.4;
          lightCoords[base + 2] = mesh.position.z;
          lightCoords[base + 3] = (pType === 'solar_beacon' ? 2.4 : 1.85) * itemI;
          lightCoords[base + 4] = pType === 'solar_beacon' ? 0xfb923c : lanternTintHex;
          lightCount += 1;
        }
      }
    }
    for (let i = 0; i < engine.plazaLanternVisuals.length; i += 1) {
      const pv = engine.plazaLanternVisuals[i];
      const phi = (lanternIdx + i) * 1.17;
      const itemI = skyReducedMotion
        ? moodBoost
        : Math.max(0.2, moodBoost + pulseAmp * Math.sin(pulseOmega * timeSec + phi));
      pv.orbMat.emissiveIntensity = glowOn ? 0.85 * itemI : 0.08;
      pv.halo.visible = glowOn;
      pv.haloMat.opacity = Math.min(0.66, 0.22 * itemI);
      const pHs = 0.94 + 0.11 * itemI;
      pv.halo.scale.set(pHs, pHs, pHs);
      if (glowOn && lightCount < maxPoolLights) {
        const base = lightCount * 5;
        lightCoords[base] = pv.x;
        lightCoords[base + 1] = pv.y;
        lightCoords[base + 2] = pv.z;
        lightCoords[base + 3] = 1.75 * itemI;
        lightCoords[base + 4] = lanternTintHex;
        lightCount += 1;
      }
    }
    for (let i = 0; i < maxPoolLights; i += 1) {
      const pl = engine.lanternLightPool[i];
      if (i < lightCount) {
        const base = i * 5;
        pl.position.set(lightCoords[base], lightCoords[base + 1], lightCoords[base + 2]);
        pl.intensity = lightCoords[base + 3];
        pl.color.setHex(lightCoords[base + 4]);
      } else {
        pl.intensity = 0;
      }
    }
    engine.activeLanternLights = lightCount;

    // AL-129-02 & AL-135-02: Zero-GC Ambient Sky Motes around Lit Lanterns & Thermal Updrafts
    if (engine.skyMotesPoints && engine.skyMotesGeo && engine.skyMotesMat) {
      const mPos = engine.skyMotesGeo.getAttribute('position');
      const mArr = mPos.array;
      const mSeeds = engine.skyMotesSeeds;
      const updrafts =
        global.AetherWildlife && Array.isArray(global.AetherWildlife.THERMAL_UPDRAFTS)
          ? global.AetherWildlife.THERMAL_UPDRAFTS
          : [];
      const anchorBuf = engine.lanternAnchorBuffer;
      let anchorCount = 0;
      if (glowOn) {
        if (Array.isArray(engine.plazaLanternCoords)) {
          for (let k = 0; k < engine.plazaLanternCoords.length && anchorCount < 10; k += 1) {
            const pc = engine.plazaLanternCoords[k];
            const ab = anchorCount * 3;
            anchorBuf[ab] = pc.x;
            anchorBuf[ab + 1] = pc.y;
            anchorBuf[ab + 2] = pc.z;
            anchorCount += 1;
          }
        }
        for (let k = 0; k < lightCount && anchorCount < 10; k += 1) {
          const lb = k * 5;
          const ab = anchorCount * 3;
          anchorBuf[ab] = lightCoords[lb];
          anchorBuf[ab + 1] = lightCoords[lb + 1];
          anchorBuf[ab + 2] = lightCoords[lb + 2];
          anchorCount += 1;
        }
      }
      // AL-139-01: Suppress high-frequency sinusoidal noise and drift vectors when prefers-reduced-motion is active
      const speedScale = skyReducedMotion ? 0.0 : 1.0;
      const tMote = timeSec * speedScale;
      engine.moteDriftDampened = Boolean(skyReducedMotion);
      const activeMotes = Math.max(
        1,
        Math.min(
          engine.skyMotesCount,
          getMoteCountForDensity(engine.skyMoteDensityMode)
        )
      );
      if (engine.activeSkyMotesCount !== activeMotes) {
        engine.activeSkyMotesCount = activeMotes;
        if (typeof engine.skyMotesGeo.setDrawRange === 'function') {
          engine.skyMotesGeo.setDrawRange(0, activeMotes);
        }
      }
      for (let i = 0; i < activeMotes; i += 1) {
        const idx = i * 3;
        const phase = mSeeds[i * 4];
        const spd = mSeeds[i * 4 + 1];
        const s3 = mSeeds[i * 4 + 2];
        const s4 = mSeeds[i * 4 + 3];
        if (i % 2 === 0 && anchorCount > 0) {
          const ab = ((i >> 1) % anchorCount) * 3;
          const r = 0.8 + s3 * 1.9;
          const ang = phase + tMote * 0.65 * spd;
          mArr[idx] = anchorBuf[ab] + Math.cos(ang) * r;
          mArr[idx + 1] = anchorBuf[ab + 1] + 0.35 + Math.sin(tMote * 1.3 * spd + phase) * 0.65 + s4 * 0.9;
          mArr[idx + 2] = anchorBuf[ab + 2] + Math.sin(ang) * r;
        } else if (updrafts.length > 0) {
          const u = updrafts[(i >> 1) % updrafts.length];
          const span = Math.max(4, (u.topY || 14) - (u.baseY || 0));
          const frac = (s3 + tMote * 0.14 * spd) % 1;
          const r = (u.radius || 3.5) * (0.28 + 0.45 * s4);
          const ang = phase + tMote * 1.1 * spd + frac * Math.PI * 2;
          mArr[idx] = u.x + Math.cos(ang) * r;
          mArr[idx + 1] = (u.baseY || 0) + frac * span;
          mArr[idx + 2] = u.z + Math.sin(ang) * r;
        } else {
          const ang = phase + tMote * 0.45 * spd;
          mArr[idx] = Math.cos(ang) * (4 + s3 * 10);
          mArr[idx + 1] = 1.6 + s4 * 5 + Math.sin(tMote + phase) * 0.5;
          mArr[idx + 2] = Math.sin(ang) * (4 + s3 * 10);
        }
      }
      mPos.needsUpdate = true;
      const baseMoteOp = typeof pal.moteOpacity === 'number' ? pal.moteOpacity : 0.68;
      const smoothMoteOp = Math.min(0.98, Math.max(0.22, glowOn ? baseMoteOp : baseMoteOp * 0.58));
      engine.skyMotesMat.opacity = smoothMoteOp;
      if (pal.moteColorRgb && engine.skyMotesMat.color) {
        engine.skyMotesMat.color.set(pal.moteColorRgb);
      }
      engine.skyMotesOpacity = smoothMoteOp;
      engine.skyMotesPoints.visible = true;
    }

    // AL-133-01: Update 48-Slot Static Solarpunk Avatar Footstep Mote Pool (zero GC, 650ms decay, +0.12m drift)
    if (engine.footstepMotesPoints && engine.footstepGeo && engine.footstepMat) {
      const moodKey = String((state.world && state.world.skyMood) || engine.atmosphereMoodKey || 'noon');
      let tintR = 248 / 255;
      let tintG = 250 / 255;
      let tintB = 252 / 255;
      let tintAlpha = 0.55;
      let tintHex = '#f8fafc';
      let tintRgba = 'rgba(248, 250, 252, 0.55)';
      if (moodKey === 'dawn') {
        tintR = 251 / 255; tintG = 191 / 255; tintB = 36 / 255; tintAlpha = 0.45;
        tintHex = '#fbbf24'; tintRgba = 'rgba(251, 191, 36, 0.45)';
      } else if (moodKey === 'golden_hour' || moodKey === 'sunset') {
        tintR = 251 / 255; tintG = 113 / 255; tintB = 133 / 255; tintAlpha = 0.45;
        tintHex = '#fb7185'; tintRgba = 'rgba(251, 113, 133, 0.45)';
      } else if (moodKey === 'starlight') {
        tintR = 56 / 255; tintG = 189 / 255; tintB = 248 / 255; tintAlpha = 0.50;
        tintHex = '#38bdf8'; tintRgba = 'rgba(56, 189, 248, 0.50)';
      }
      engine.footstepPresetKey = moodKey;
      engine.footstepPresetHex = tintHex;
      engine.footstepPresetRgba = tintRgba;

      const fsDt = Math.min(0.05, Math.max(0.008, typeof engine.lastFootstepTimeSec === 'number' ? (timeSec - engine.lastFootstepTimeSec) : 0.016)); engine.lastFootstepTimeSec = timeSec;
      const velMag = Math.hypot(Number(p.vx || 0), Number(p.vz || 0));
      let posMag = 0;
      if (engine.footstepHasLastPos) {
        posMag = Math.hypot(Number(p.x || 0) - engine.footstepLastX, Number(p.z || 0) - engine.footstepLastZ) / fsDt;
      }
      engine.footstepLastX = Number(p.x || 0);
      engine.footstepLastZ = Number(p.z || 0);
      engine.footstepHasLastPos = true;
      const effSpeed = Math.max(velMag, posMag);

      if (effSpeed > 0.05 && !p.isGliding) {
        engine.footstepEmitAccum += fsDt;
        if (engine.footstepEmitAccum >= 0.065) {
          engine.footstepEmitAccum = 0;
          const slot = engine.footstepCursor % engine.footstepPoolCap;
          engine.footstepCursor = (slot + 1) % engine.footstepPoolCap;
          const footSide = (engine.footstepTotalEmitted % 2 === 0) ? 0.14 : -0.14;
          const yaw = Number(p.facingYaw || 0);
          const offX = Math.cos(yaw) * footSide;
          const offZ = -Math.sin(yaw) * footSide;
          const groundFootY = Math.max(-20, Number(p.y || 1.6) - 1.54);
          engine.footstepActive[slot] = 1;
          engine.footstepAges[slot] = 0;
          engine.footstepBaseY[slot] = groundFootY;
          engine.footstepPositions[slot * 3] = Number(p.x || 0) + offX;
          engine.footstepPositions[slot * 3 + 1] = groundFootY;
          engine.footstepPositions[slot * 3 + 2] = Number(p.z || 0) + offZ;
          engine.footstepTotalEmitted += 1;
        }
      } else {
        engine.footstepEmitAccum = 0.065;
      }

      const T_DECAY = 0.65;
      const DRIFT_Y = 0.12;
      const fPosAttr = engine.footstepGeo.getAttribute('position');
      const fColAttr = engine.footstepGeo.getAttribute('color');
      let liveCount = 0;
      for (let i = 0; i < engine.footstepPoolCap; i += 1) {
        const idx3 = i * 3;
        if (engine.footstepActive[i] === 1) {
          const age = engine.footstepAges[i] + fsDt;
          if (age >= T_DECAY) {
            engine.footstepActive[i] = 0;
            engine.footstepAges[i] = 0;
            engine.footstepPositions[idx3 + 1] = -9999;
            engine.footstepColors[idx3] = 0;
            engine.footstepColors[idx3 + 1] = 0;
            engine.footstepColors[idx3 + 2] = 0;
          } else {
            engine.footstepAges[i] = age;
            const prog = age / T_DECAY;
            const alphaRamp = (1.0 - prog) * (0.65 + tintAlpha * 0.7);
            engine.footstepPositions[idx3 + 1] = engine.footstepBaseY[i] + DRIFT_Y * prog;
            engine.footstepColors[idx3] = tintR * alphaRamp;
            engine.footstepColors[idx3 + 1] = tintG * alphaRamp;
            engine.footstepColors[idx3 + 2] = tintB * alphaRamp;
            liveCount += 1;
          }
        }
      }
      engine.footstepActiveCount = liveCount;
      fPosAttr.needsUpdate = true;
      fColAttr.needsUpdate = true;
    }

    // AL-126-02: Thermal Updraft Sky-Glider Dual Wingtip Ribbon & Sparkle Trail
    const inUpdraft = Boolean(p.inThermalUpdraft);
    const trailActive = Boolean(inUpdraft || p.isGliding);
    engine.inThermalUpdraft = inUpdraft;
    engine.gliderTrailActive = trailActive;
    const yawRad = Number(p.facingYaw || 0);
    const cosY = Math.cos(yawRad);
    const sinY = Math.sin(yawRad);
    const wingSpan = 1.48;
    const wingY = Math.max(-20, p.y - 1.6) + 1.38;
    const leftTip = { x: p.x - cosY * wingSpan, y: wingY, z: p.z + sinY * wingSpan };
    const rightTip = { x: p.x + cosY * wingSpan, y: wingY, z: p.z - sinY * wingSpan };

    function updateRibbon(ribbon, tip, isThermal) {
      if (trailActive) {
        ribbon.history.unshift({ x: tip.x, y: tip.y, z: tip.z });
        if (ribbon.history.length > engine.gliderTrailSegs) ribbon.history.pop();
      } else if (ribbon.history.length > 0) {
        ribbon.history.pop();
      }
      const len = ribbon.history.length;
      if (len < 2) {
        ribbon.mesh.visible = false;
        return 0;
      }
      ribbon.mesh.visible = true;
      ribbon.mat.opacity = isThermal ? 0.85 : 0.56;
      const posAttr = ribbon.geo.getAttribute('position');
      const colAttr = ribbon.geo.getAttribute('color');
      const halfW = isThermal ? 0.24 : 0.14;
      for (let i = 0; i < engine.gliderTrailSegs; i += 1) {
        const pt = ribbon.history[Math.min(i, len - 1)];
        const fade = Math.max(0, 1 - i / Math.max(1, len - 1));
        const wOff = halfW * fade;
        const v0 = i * 2;
        const v1 = v0 + 1;
        posAttr.setXYZ(v0, pt.x, pt.y + wOff, pt.z);
        posAttr.setXYZ(v1, pt.x, pt.y - wOff, pt.z);
        const rC = isThermal ? 1.0 * fade : 0.55 * fade;
        const gC = isThermal ? 0.92 * fade : 0.88 * fade;
        const bC = isThermal ? 0.45 * fade + 0.45 * (1 - fade) * fade : 1.0 * fade;
        colAttr.setXYZ(v0, rC, gC, bC);
        colAttr.setXYZ(v1, rC, gC, bC);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      return len;
    }
    const rLenL = updateRibbon(engine.gliderRibbonL, leftTip, inUpdraft);
    const rLenR = updateRibbon(engine.gliderRibbonR, rightTip, inUpdraft);
    engine.gliderTrailPoints = rLenL + rLenR;

    const spPos = engine.gliderSparkGeo.getAttribute('position');
    const spCol = engine.gliderSparkGeo.getAttribute('color');
    if (trailActive && !skyReducedMotion) {
      const spawns = inUpdraft ? 3 : 1;
      for (let s = 0; s < spawns; s += 1) {
        const idx = engine.gliderSparkCursor % engine.gliderSparkCount;
        engine.gliderSparkCursor += 1;
        const useL = idx % 2 === 0;
        const srcTip = useL ? leftTip : rightTip;
        const jitter = ((idx * 37) % 100) / 100 - 0.5;
        spPos.setXYZ(idx, srcTip.x + jitter * 0.45, srcTip.y + jitter * 0.2, srcTip.z - jitter * 0.45);
        engine.gliderSparkVel[idx * 3] = jitter * 0.9;
        engine.gliderSparkVel[idx * 3 + 1] = inUpdraft ? 1.35 : -0.35;
        engine.gliderSparkVel[idx * 3 + 2] = -jitter * 0.9;
        engine.gliderSparkLife[idx] = 1.0;
      }
    }
    let liveSparkles = 0;
    for (let i = 0; i < engine.gliderSparkCount; i += 1) {
      let life = engine.gliderSparkLife[i];
      if (life > 0.02) {
        life = Math.max(0, life - 0.028);
        engine.gliderSparkLife[i] = life;
        const nx = spPos.getX(i) + engine.gliderSparkVel[i * 3] * 0.016;
        const ny = spPos.getY(i) + engine.gliderSparkVel[i * 3 + 1] * 0.016;
        const nz = spPos.getZ(i) + engine.gliderSparkVel[i * 3 + 2] * 0.016;
        spPos.setXYZ(i, nx, ny, nz);
        spCol.setXYZ(i, life, life * 0.92, inUpdraft ? life * 0.55 : life);
        liveSparkles += 1;
      } else {
        spPos.setXYZ(i, 0, -80, 0);
        spCol.setXYZ(i, 0, 0, 0);
      }
    }
    spPos.needsUpdate = true;
    spCol.needsUpdate = true;
    engine.gliderSparkPoints.visible = liveSparkles > 0;
    engine.gliderActiveSparkles = liveSparkles;

    // AL-131-02: Animate WebGL2 Billboarded Reaction Emote Sprite with cubic alpha-falloff easing
    if (engine.emoteSprite && engine.emoteSpriteState && engine.emoteSpriteState.active) {
      const es = engine.emoteSpriteState;
      const age = Math.max(0, timeSec - es.startedAt);
      if (age >= es.durationSec) {
        es.active = false;
        es.opacity = 0;
        engine.emoteSpriteMat.opacity = 0;
        engine.emoteSprite.visible = false;
      } else {
        const fadeIn = Math.min(1, age / 0.22);
        const rem = Math.max(0, es.durationSec - age);
        const fadeOutRaw = Math.min(1, rem / 0.95);
        const fadeOutEase = fadeOutRaw * fadeOutRaw * (3 - 2 * fadeOutRaw);
        const alpha = Math.max(0, Math.min(1, fadeIn * fadeOutEase));
        const floatRise = Math.min(0.65, age * 0.22) + Math.sin(age * 4.2) * 0.08;
        const baseY = Math.max(-20, p.y - 1.6) + 2.75 + floatRise;
        engine.emoteSprite.position.set(p.x, baseY, p.z);
        engine.emoteSpriteMat.opacity = alpha;
        engine.emoteSprite.visible = alpha > 0.01;
        es.opacity = Number(alpha.toFixed(3));
        es.worldY = Number(baseY.toFixed(2));
      }
    }

    // Update 3rd-Person Follow-Orbit Camera
    if (state.mode === 'wardrobe') {
      const a = Number((state.avatar && state.avatar.turntableAngle) || timeSec * 0.6);
      engine.camera.position.set(p.x + Math.sin(a) * 4.2, p.y + 0.9, p.z + Math.cos(a) * 4.2);
      engine.camera.lookAt(p.x, p.y - 0.3, p.z);
    } else {
      const camPose = global.AetherCamera.computeCameraPose(p, state.camera);
      engine.camera.position.set(camPose.position.x, camPose.position.y, camPose.position.z);
      engine.camera.lookAt(camPose.target.x, camPose.target.y, camPose.target.z);
    }

    if (engine.emoteSprite && engine.emoteSprite.visible) {
      engine.emoteSprite.quaternion.copy(engine.camera.quaternion);
    }
    if (global.AetherRealism && typeof global.AetherRealism.updateAndRender === 'function' && engine.ultra) {
      global.AetherRealism.updateAndRender(engine, pal, p, state.camera, timeSec, skyReducedMotion);
    } else {
      engine.renderer.render(engine.scene, engine.camera);
    }
    return {
      ok: true,
      hasWebGL: true,
      hasWebGL2: Boolean(engine.hasWebGL2),
      has2d: false,
      footstepMotePoolCap: engine.footstepPoolCap,
      footstepMoteActiveCount: engine.footstepActiveCount,
      footstepMotePresetHex: engine.footstepPresetHex,
      renderer: 'THREE.WebGLRenderer',
      toneMapping: 'ACESFilmicToneMapping',
      shadowMap: 'PCFSoftShadowMap',
      pixelRatio: engine.renderer.getPixelRatio(),
      width: w,
      height: h,
      avatarRendered: true,
    };
  }

  // AL-127-02: Render live procedural CanvasTexture albedo snapshots into build-bar mini-swatches
  function paintMaterialSwatches() {
    if (typeof document === 'undefined') return { ok: false, count: 0 };
    const swatches = document.querySelectorAll('canvas.al-piece-swatch[data-swatch-piece]');
    if (!swatches || swatches.length === 0) return { ok: false, count: 0 };
    const texBank = engine && engine.proceduralTextures ? engine.proceduralTextures : null;
    let painted = 0;
    swatches.forEach((cv) => {
      const pieceKey = cv.getAttribute('data-swatch-piece') || 'platform';
      const cfg = PIECE_SWATCH_CONFIG[pieceKey] || PIECE_SWATCH_CONFIG.platform;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const w = cv.width || 24;
      const h = cv.height || 24;
      ctx.clearRect(0, 0, w, h);
      const texObj = texBank && texBank[cfg.texKey] && texBank[cfg.texKey].map ? texBank[cfg.texKey].map.image : null;
      if (texObj) {
        ctx.drawImage(texObj, 0, 0, w, h);
        ctx.fillStyle = cfg.tint;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1.0;
      } else {
        ctx.fillStyle = cfg.tint;
        ctx.fillRect(0, 0, w, h);
      }
      // Subtle diagonal specular sheen + piece rim accent
      const sheen = ctx.createLinearGradient(0, 0, w, h);
      sheen.addColorStop(0, 'rgba(255,255,255,0.42)');
      sheen.addColorStop(0.55, 'rgba(255,255,255,0.0)');
      sheen.addColorStop(1, 'rgba(15,23,42,0.22)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = cfg.rim;
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w - 2, h - 2);
      cv.dataset.swatchReady = 'true';
      cv.dataset.swatchTex = cfg.texKey;
      painted += 1;
    });
    if (engine) {
      engine.materialSwatchesReady = painted > 0;
      engine.materialSwatchCount = painted;
    }
    return { ok: painted > 0, count: painted };
  }

  // AL-131-02: Paint crisp procedural CanvasTexture badge & spawn billboarded reaction sprite
  let lastRenderTimeSec = 0;
  function triggerEmoteSprite(emoteKey, label) {
    if (!engine || !engine.emoteSprite || !engine.emoteSpriteState) {
      return { ok: false, reason: 'ENGINE_NOT_READY' };
    }
    const cleanKey = String(emoteKey || 'wave');
    const cleanLabel = String(label || '👋 Wave');
    if (engine.emoteCanvas) {
      const ctx = engine.emoteCanvas.getContext('2d');
      if (ctx) {
        const cw = engine.emoteCanvas.width;
        const ch = engine.emoteCanvas.height;
        ctx.clearRect(0, 0, cw, ch);
        const r = 34;
        ctx.beginPath();
        ctx.moveTo(12 + r, 12);
        ctx.lineTo(cw - 12 - r, 12);
        ctx.quadraticCurveTo(cw - 12, 12, cw - 12, 12 + r);
        ctx.lineTo(cw - 12, ch - 12 - r);
        ctx.quadraticCurveTo(cw - 12, ch - 12, cw - 12 - r, ch - 12);
        ctx.lineTo(12 + r, ch - 12);
        ctx.quadraticCurveTo(12, ch - 12, 12, ch - 12 - r);
        ctx.lineTo(12, 12 + r);
        ctx.quadraticCurveTo(12, 12, 12 + r, 12);
        ctx.closePath();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#38bdf8';
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cleanLabel, cw / 2, ch / 2 + 1);
        if (engine.emoteTexture) engine.emoteTexture.needsUpdate = true;
      }
    }
    engine.emoteSpriteState.active = true;
    engine.emoteSpriteState.emoteKey = cleanKey;
    engine.emoteSpriteState.label = cleanLabel;
    engine.emoteSpriteState.startedAt = lastRenderTimeSec;
    engine.emoteSpriteState.durationSec = 3.2;
    engine.emoteSpriteState.opacity = 1.0;
    engine.emoteSpriteMat.opacity = 1.0;
    engine.emoteSprite.visible = true;
    return {
      ok: true,
      emoteKey: cleanKey,
      label: cleanLabel,
      billboarded: true,
      alphaFalloffEasing: true,
    };
  }

  function getEngineDiagnostics() {
    if (!engine) return { initialized: false, hasWebGL: false, has2d: false };
    return {
      initialized: true,
      hasWebGL: true,
      hasWebGL2: Boolean(engine.renderer && engine.renderer.capabilities && engine.renderer.capabilities.isWebGL2),
      has2d: false,
      pixelRatio: engine.renderer.getPixelRatio(),
      outputColorSpace: engine.renderer.outputColorSpace,
      toneMapping: engine.renderer.toneMapping,
      shadowMapEnabled: engine.renderer.shadowMap.enabled,
      shadowMapType: engine.renderer.shadowMap.type,
      shadowMapSize: engine.sunLight.shadow.mapSize.width,
      fogType: 'FogExp2',
      placedMeshes: engine.pieceMeshMap.size,
      width: engine.lastWidth,
      height: engine.lastHeight,
      emoteSprite: engine.emoteSpriteState ? {
        active: Boolean(engine.emoteSpriteState.active),
        emoteKey: String(engine.emoteSpriteState.emoteKey || ''),
        opacity: Number(engine.emoteSpriteState.opacity || 0),
        worldY: Number(engine.emoteSpriteState.worldY || 0),
      } : { active: false, emoteKey: '', opacity: 0, worldY: 0 },
    };
  }

  // AL-137-01 & AL-1412-01: 3-Tier Sky Mote Density Budget Controller (Low 32 / Standard 96 / Rich 160, $0.000000 COGS)
  function setSkyMoteDensity(mode) {
    const normalized = normalizeSkyMoteDensity(mode);
    preferredSkyMoteDensity = normalized;
    const count = getMoteCountForDensity(normalized);
    if (engine) {
      engine.skyMoteDensityMode = normalized;
      engine.activeSkyMotesCount = count;
      if (engine.skyMotesGeo && typeof engine.skyMotesGeo.setDrawRange === 'function') {
        engine.skyMotesGeo.setDrawRange(0, count);
      }
    }
    return {
      ok: true,
      mode: normalized,
      activeCount: count,
      lowBudget: SKY_MOTE_LOW_COUNT,
      standardBudget: SKY_MOTE_STANDARD_COUNT,
      richBudget: SKY_MOTE_RICH_COUNT,
      fullBudget: SKY_MOTE_STANDARD_COUNT,
      liteBudget: SKY_MOTE_LOW_COUNT,
    };
  }

  function getSkyMoteDensity() {
    const mode = normalizeSkyMoteDensity(engine ? engine.skyMoteDensityMode || preferredSkyMoteDensity : preferredSkyMoteDensity);
    const count = getMoteCountForDensity(mode);
    return {
      mode,
      activeCount: count,
      lowBudget: SKY_MOTE_LOW_COUNT,
      standardBudget: SKY_MOTE_STANDARD_COUNT,
      richBudget: SKY_MOTE_RICH_COUNT,
      fullBudget: SKY_MOTE_STANDARD_COUNT,
      liteBudget: SKY_MOTE_LOW_COUNT,
    };
  }

  function getAtmosphereDiagnostics() {
    if (!engine) return { ok: false };
    return {
      ok: true,
      sunPos: [
        Number(engine.sunLight.position.x.toFixed(2)),
        Number(engine.sunLight.position.y.toFixed(2)),
        Number(engine.sunLight.position.z.toFixed(2)),
      ],
      sunIntensity: Number(engine.sunLight.intensity.toFixed(3)),
      hemiIntensity: Number(engine.hemiLight.intensity.toFixed(3)),
      fogDensity: Number((engine.scene.fog ? engine.scene.fog.density : 0).toFixed(5)),
      starOpacity: Number((engine.starMat ? engine.starMat.opacity : 0).toFixed(3)),
      activeFireflies: Number(engine.activeFireflies || 0),
      weatherEnabled: Boolean(engine.weatherEnabled),
      weatherPointsVisible: Boolean(engine.weatherPoints && engine.weatherPoints.visible),
      weatherMode: String(engine.weatherMode || 'sakura_petals'),
      weatherParticleCount: engine.weatherPoints && engine.weatherPoints.visible ? Number(engine.weatherCount || 0) : 0,
      moodKey: String(engine.atmosphereMoodKey || 'noon'),
      crossfadeProgress: Number((typeof engine.crossfadeProgress === 'number' ? engine.crossfadeProgress : 1).toFixed(3)),
      skyMotesVisible: Boolean(engine.skyMotesPoints && engine.skyMotesPoints.visible),
      skyMotesCount: engine.skyMotesPoints && engine.skyMotesPoints.visible ? Number(engine.activeSkyMotesCount || engine.skyMotesCount || 0) : 0,
      skyMoteDensityMode: String(engine.skyMoteDensityMode || preferredSkyMoteDensity || 'full'),
      skyMoteBudgetFull: SKY_MOTE_FULL_COUNT,
      skyMoteBudgetLite: SKY_MOTE_LITE_COUNT,
      skyMotesOpacity: Number((engine.skyMotesOpacity || (engine.skyMotesMat ? engine.skyMotesMat.opacity : 0)).toFixed(3)),
      lanternGlowEnabled: Boolean(engine.lanternGlowEnabled),
      activeLanternLights: Number(engine.activeLanternLights || 0),
      lanternLightPoolSize: engine.lanternLightPool ? engine.lanternLightPool.length : 0,
      lanternMoodBoost: Number((engine.lanternMoodBoost || 0).toFixed(3)),
      lanternPulseBase: Number((engine.lanternPulseBuffer ? engine.lanternPulseBuffer[0] : 0).toFixed(3)),
      lanternPulseAmp: Number((engine.lanternPulseBuffer ? engine.lanternPulseBuffer[1] : 0).toFixed(3)),
      lanternPulseOmega: Number((engine.lanternPulseBuffer ? engine.lanternPulseBuffer[2] : 0).toFixed(3)),
      lanternPulseValue: Number((engine.lanternPulseBuffer ? engine.lanternPulseBuffer[3] : 0).toFixed(3)),
      lanternZeroGcBuffers: Boolean(
        engine.lanternPulseBuffer instanceof Float32Array &&
          engine.lanternLightCoords instanceof Float32Array &&
          engine.lanternAnchorBuffer instanceof Float32Array
      ),
      inThermalUpdraft: Boolean(engine.inThermalUpdraft),
      teleportBeaconCount: TELEPORT_BEACONS.length,
      materialSwatchesReady: Boolean(engine.materialSwatchesReady),
      materialSwatchCount: Number(engine.materialSwatchCount || 0),
      gliderTrailActive: Boolean(engine.gliderTrailActive),
      gliderTrailPoints: Number(engine.gliderTrailPoints || 0),
      gliderActiveSparkles: Number(engine.gliderActiveSparkles || 0),
      hasWebGL2: Boolean(engine.hasWebGL2),
      reducedMotionActive: Boolean(engine.reducedMotionActive),
      moteDriftDampened: Boolean(engine.moteDriftDampened),
      footstepMotePoolCap: Number(engine.footstepPoolCap || 48),
      footstepMoteActiveCount: Number(engine.footstepActiveCount || 0),
      footstepMoteTotalEmitted: Number(engine.footstepTotalEmitted || 0),
      footstepMotePresetKey: String(engine.footstepPresetKey || 'noon'),
      footstepMotePresetHex: String(engine.footstepPresetHex || '#f8fafc'),
      footstepMotePresetRgba: String(engine.footstepPresetRgba || 'rgba(248, 250, 252, 0.55)'),
      ultraRealism: global.AetherRealism && typeof global.AetherRealism.getDiagnostics === 'function'
        ? global.AetherRealism.getDiagnostics(engine)
        : null,
    };
  }

  global.AetherScene = Object.freeze({
    SKY_ISLANDS,
    TELEPORT_BEACONS,
    PIECE_SWATCH_CONFIG,
    getBeaconDistances,
    startBeaconTeleport,
    paintMaterialSwatches,
    SKY_BRIDGES,
    FOLIAGE_TREES,
    PRISM_JUMP_PADS,
    SKY_RELIC_RINGS,
    findGroundHeight,
    stepPhysics,
    triggerVisualCue,
    triggerEmoteSprite,
    raycastBuildSurface,
    raycastPlacedPiece,
    renderFrame,
    setSkyMoteDensity,
    getSkyMoteDensity,
    getEngineDiagnostics,
    getAtmosphereDiagnostics,
  });
})(typeof window !== 'undefined' ? window : globalThis);
