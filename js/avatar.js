/* AetherLoom v1.2.1 — Build 20261212_0005 | Last Modified: 2026-12-12 00:05 HKT | File: js/avatar.js | Author: Aria Vance-Sato (14) & Kai Lindqvist (17) | AL-110-01: 11-Part Articulated Multi-Mesh 3D Avatar Rig & 360-Degree Turntable Studio */
(function (global) {
  'use strict';

  const DYE_PALETTES = Object.freeze({
    solar_gold: Object.freeze({ label: 'Solar Gold', primary: '#facc15', secondary: '#0f172a', accent: '#38bdf8', cape: '#fb923c', trim: '#fef08a' }),
    aether_cyan: Object.freeze({ label: 'Aether Cyan', primary: '#38bdf8', secondary: '#1e293b', accent: '#facc15', cape: '#818cf8', trim: '#bae6fd' }),
    origami_coral: Object.freeze({ label: 'Origami Coral', primary: '#fb7185', secondary: '#1e1b4b', accent: '#fde047', cape: '#f472b6', trim: '#fecdd3' }),
    verdant_moss: Object.freeze({ label: 'Verdant Moss', primary: '#4ade80', secondary: '#064e3b', accent: '#facc15', cape: '#34d399', trim: '#bbf7d0' }),
    prism_violet: Object.freeze({ label: 'Prism Violet', primary: '#c084fc', secondary: '#1e1b4b', accent: '#38bdf8', cape: '#e879f9', trim: '#f5d0fe' }),
  });

  const GEAR_META = Object.freeze({
    glider_wings: Object.freeze({ label: '🪽 Glider Wings', short: 'Glider' }),
    hoverboard: Object.freeze({ label: '🛹 Neon Hoverboard', short: 'Hoverboard' }),
    grapple_gauntlet: Object.freeze({ label: '🪝 Grapple Gauntlet', short: 'Grapple' }),
    light_staff: Object.freeze({ label: '🪄 Light-Staff', short: 'Light-Staff' }),
  });

  const VISOR_COLORS = Object.freeze({
    cyan: '#38bdf8',
    gold: '#facc15',
    neon: '#f472b6',
    clear: '#e2e8f0',
  });

  const SILHOUETTE_SCALES = Object.freeze({
    sleek: Object.freeze({ width: 1.0, height: 1.0 }),
    athletic: Object.freeze({ width: 1.14, height: 1.04 }),
    tall: Object.freeze({ width: 0.96, height: 1.14 }),
    compact: Object.freeze({ width: 1.06, height: 0.88 }),
  });

  const AVATAR_RIG_PARTS = Object.freeze([
    'ground_ao_shadow',
    'left_leg_boot',
    'right_leg_boot',
    'layered_tunic_torso',
    'beveled_waist_belt',
    'left_shoulder_pauldron',
    'right_shoulder_pauldron',
    'left_arm_gauntlet',
    'right_arm_gauntlet',
    'origami_cape_fold',
    'sculpted_head_visor_crest',
  ]);

  function getPalette(key = 'solar_gold') {
    return DYE_PALETTES[key] || DYE_PALETTES.solar_gold;
  }

  function getGearMeta(key = 'glider_wings') {
    return GEAR_META[key] || GEAR_META.glider_wings;
  }

  function getAvatarRigSpec() {
    return {
      partsCount: AVATAR_RIG_PARTS.length,
      parts: AVATAR_RIG_PARTS,
      articulatedLimbs: true,
      pbrShaded: true,
    };
  }

  function shadeHex(hex, ny, nx, rough, ao) {
    if (global.AetherTextures && typeof global.AetherTextures.shadeFacePBR === 'function') {
      return global.AetherTextures.shadeFacePBR(hex, { x: nx, y: ny, z: 0.5 }, rough, ao, 0.04);
    }
    return hex;
  }

  function drawArticulatedRig(ctx, s, sil, pal, visorHex, gear, angleRad, timeSec, isGliding, isGrounded, isMoving, reducedMotion) {
    const turnSin = Math.sin(angleRad || 0);
    const turnCos = Math.cos(angleRad || 0);
    const stride = (!reducedMotion && isMoving && isGrounded) ? Math.sin(timeSec * 10.5) * 16 * s : 0;
    const armSwing = (!reducedMotion && isMoving && isGrounded) ? -stride * 0.85 : (isGliding ? -18 * s : 0);
    const capeSway = reducedMotion ? 0 : Math.sin(timeSec * 4.2) * (isGliding ? 16 : 6) * s;

    // 1. Ground Ambient-Occlusion Shadow
    ctx.beginPath();
    ctx.ellipse(0, 118 * s * sil.height, 44 * s * sil.width, 12 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = isGrounded ? 'rgba(15, 23, 42, 0.42)' : 'rgba(15, 23, 42, 0.22)';
    ctx.fill();

    // 2. Back Traversal Gear (Glider Wings / Hoverboard / Light-Staff)
    if (gear === 'glider_wings') {
      const wingSpread = (isGliding ? 132 : 98) * s;
      const flap = reducedMotion ? 0 : Math.sin(timeSec * 3.8) * 6 * s;
      ctx.beginPath();
      ctx.moveTo(0, -30 * s * sil.height);
      ctx.lineTo(-wingSpread, (-66 + flap) * s * sil.height);
      ctx.lineTo(-wingSpread * 0.72, 12 * s * sil.height);
      ctx.lineTo(0, -4 * s * sil.height);
      ctx.lineTo(wingSpread * 0.72, 12 * s * sil.height);
      ctx.lineTo(wingSpread, (-66 + flap) * s * sil.height);
      ctx.closePath();
      ctx.fillStyle = shadeHex(pal.accent, 0.75, 0.2, 0.28, 0.92);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = pal.trim;
      ctx.stroke();
      // Feather rib crease lines
      ctx.beginPath();
      ctx.moveTo(-wingSpread * 0.38, -28 * s * sil.height);
      ctx.lineTo(-wingSpread * 0.82, -48 * s * sil.height);
      ctx.moveTo(wingSpread * 0.38, -28 * s * sil.height);
      ctx.lineTo(wingSpread * 0.82, -48 * s * sil.height);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.stroke();
    } else if (gear === 'hoverboard') {
      ctx.beginPath();
      ctx.ellipse(0, 112 * s * sil.height, 68 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = shadeHex(pal.accent, 0.8, 0.3, 0.2, 0.95);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = pal.primary;
      ctx.stroke();
    } else if (gear === 'light_staff') {
      ctx.beginPath();
      ctx.moveTo(52 * s * sil.width, 96 * s * sil.height);
      ctx.lineTo(44 * s * sil.width, -86 * s * sil.height);
      ctx.lineWidth = Math.max(3, 5 * s);
      ctx.strokeStyle = pal.primary;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(44 * s * sil.width, -92 * s * sil.height, 10 * s, 0, Math.PI * 2);
      ctx.fillStyle = pal.accent;
      ctx.fill();
    }

    // 3. Multi-Facet Origami Cape
    ctx.beginPath();
    ctx.moveTo(-26 * s * sil.width, -34 * s * sil.height);
    ctx.lineTo(26 * s * sil.width, -34 * s * sil.height);
    ctx.lineTo(38 * s * sil.width + capeSway, 72 * s * sil.height);
    ctx.lineTo(0 + capeSway * 0.6, 86 * s * sil.height);
    ctx.lineTo(-38 * s * sil.width + capeSway, 72 * s * sil.height);
    ctx.closePath();
    ctx.fillStyle = shadeHex(pal.cape, 0.45, -0.35, 0.55, 0.84);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.stroke();

    // 4 & 5. Articulated Left & Right Legs + Armored Boots
    const legW = 14 * s * sil.width;
    const legH = 54 * s * sil.height;
    const leftLegY = 48 * s * sil.height + stride * 0.45;
    const rightLegY = 48 * s * sil.height - stride * 0.45;
    // Left leg
    ctx.fillStyle = shadeHex(pal.secondary, 0.4, -0.4, 0.72, 0.85);
    ctx.fillRect(-20 * s * sil.width, leftLegY, legW, legH);
    ctx.fillStyle = shadeHex(pal.primary, 0.6, -0.2, 0.32, 0.92);
    ctx.fillRect(-22 * s * sil.width, leftLegY + legH * 0.66, legW + 4 * s, legH * 0.36);
    // Right leg
    ctx.fillStyle = shadeHex(pal.secondary, 0.5, 0.4, 0.72, 0.9);
    ctx.fillRect(6 * s * sil.width, rightLegY, legW, legH);
    ctx.fillStyle = shadeHex(pal.primary, 0.7, 0.35, 0.32, 0.95);
    ctx.fillRect(4 * s * sil.width, rightLegY + legH * 0.66, legW + 4 * s, legH * 0.36);

    // 6. Layered Solarpunk Tunic Torso (left shaded facet + right sunlit facet)
    ctx.beginPath();
    ctx.moveTo(0, -40 * s * sil.height);
    ctx.lineTo(-32 * s * sil.width, -28 * s * sil.height);
    ctx.lineTo(-24 * s * sil.width, 52 * s * sil.height);
    ctx.lineTo(0, 58 * s * sil.height);
    ctx.closePath();
    ctx.fillStyle = shadeHex(pal.primary, 0.55, -0.45, 0.48, 0.88);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -40 * s * sil.height);
    ctx.lineTo(32 * s * sil.width, -28 * s * sil.height);
    ctx.lineTo(24 * s * sil.width, 52 * s * sil.height);
    ctx.lineTo(0, 58 * s * sil.height);
    ctx.closePath();
    ctx.fillStyle = shadeHex(pal.primary, 0.82, 0.55, 0.42, 0.98);
    ctx.fill();
    // AL-111-01: Crisp silhouette rim contrast for bright sky-island readability
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.58)';
    ctx.stroke();

    // 7. Beveled Waist Belt + Center Buckle
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(-26 * s * sil.width, 32 * s * sil.height, 52 * s * sil.width, 12 * s * sil.height);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(-7 * s * sil.width, 33 * s * sil.height, 14 * s * sil.width, 10 * s * sil.height);

    // 8 & 9. Brass Shoulder Pauldrons + Articulated Arms & Gauntlets
    const armW = 12 * s * sil.width;
    const armH = 48 * s * sil.height;
    // Left arm
    ctx.fillStyle = shadeHex(pal.accent, 0.72, -0.35, 0.25, 0.92);
    ctx.beginPath();
    ctx.ellipse(-34 * s * sil.width, -26 * s * sil.height, 13 * s, 9 * s, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shadeHex(pal.secondary, 0.48, -0.3, 0.62, 0.88);
    ctx.fillRect(-42 * s * sil.width, -20 * s * sil.height + armSwing * 0.4, armW, armH);
    // Right arm (with grapple gauntlet accent if equipped)
    ctx.fillStyle = shadeHex(pal.accent, 0.85, 0.45, 0.22, 0.98);
    ctx.beginPath();
    ctx.ellipse(34 * s * sil.width, -26 * s * sil.height, 13 * s, 9 * s, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = gear === 'grapple_gauntlet' ? pal.accent : shadeHex(pal.secondary, 0.58, 0.35, 0.6, 0.92);
    ctx.fillRect(30 * s * sil.width, -20 * s * sil.height - armSwing * 0.4, armW, armH);

    // 10 & 11. Sculpted Head + Expressive Specular Visor + Origami Crest
    const headY = -66 * s * sil.height;
    ctx.beginPath();
    ctx.arc(0, headY, 26 * s * sil.width, 0, Math.PI * 2);
    ctx.fillStyle = shadeHex('#f8fafc', 0.82, 0.3, 0.35, 0.98);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = pal.secondary;
    ctx.stroke();

    // Origami Crown Crest
    ctx.beginPath();
    ctx.moveTo(0, headY - 38 * s);
    ctx.lineTo(-14 * s, headY - 18 * s);
    ctx.lineTo(14 * s, headY - 18 * s);
    ctx.closePath();
    ctx.fillStyle = shadeHex(pal.primary, 0.92, 0.4, 0.24, 1.0);
    ctx.fill();

    // Visor (visible when facing camera or 3/4 view)
    if (turnCos > -0.35) {
      const vx = turnSin * 11 * s * sil.width;
      ctx.beginPath();
      ctx.ellipse(vx, headY + 2 * s, 19 * s * sil.width, 8 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = visorHex;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(vx + 5 * s, headY - 1 * s, 7 * s, 2.5 * s, -0.15, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.fill();
    }
  }

  function renderTurntableAvatar2D(ctx, width, height, avatarCfg, angleRad = 0, timeSec = 0) {
    if (!ctx) return { ok: false, reason: 'NO_CTX' };
    const cfg = avatarCfg || {};
    const pal = getPalette(cfg.dyePalette);
    const sil = SILHOUETTE_SCALES[cfg.silhouette] || SILHOUETTE_SCALES.sleek;
    const visorHex = VISOR_COLORS[cfg.visor] || VISOR_COLORS.cyan;
    const cx = Math.round(width * 0.36);
    const cy = Math.round(height * 0.56);
    const s = Math.min(width, height) * 0.0024;
    const bob = Math.sin(timeSec * 2.4) * 4;

    ctx.save();
    ctx.translate(cx, cy + 125 * s * sil.height);
    ctx.beginPath();
    ctx.ellipse(0, 0, 96 * s, 26 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = pal.accent;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy + bob);
    drawArticulatedRig(ctx, s, sil, pal, visorHex, cfg.gear || 'glider_wings', angleRad, timeSec, false, true, false, false);
    ctx.restore();
    return { ok: true, mode: 'turntable', partsRendered: AVATAR_RIG_PARTS.length };
  }

  function renderThirdPersonAvatar2D(ctx, sx, sy, scale, avatarCfg, relYaw = Math.PI, isGliding = false, isGrounded = true, timeSec = 0, isMoving = false, reducedMotion = false) {
    if (!ctx) return { ok: false, reason: 'NO_CTX' };
    const cfg = avatarCfg || {};
    const pal = getPalette(cfg.dyePalette);
    const sil = SILHOUETTE_SCALES[cfg.silhouette] || SILHOUETTE_SCALES.sleek;
    const visorHex = VISOR_COLORS[cfg.visor] || VISOR_COLORS.cyan;
    const s = Math.max(0.18, Math.min(1.4, (scale || 18) * 0.0145));

    ctx.save();
    ctx.translate(sx, sy - 64 * s * sil.height);
    drawArticulatedRig(ctx, s, sil, pal, visorHex, cfg.gear || 'glider_wings', relYaw, timeSec, isGliding, isGrounded, isMoving, reducedMotion);
    ctx.restore();
    return { ok: true, mode: '3rd-person', partsRendered: AVATAR_RIG_PARTS.length };
  }

  global.AetherAvatar = Object.freeze({
    DYE_PALETTES,
    GEAR_META,
    VISOR_COLORS,
    SILHOUETTE_SCALES,
    AVATAR_RIG_PARTS,
    getPalette,
    getGearMeta,
    getAvatarRigSpec,
    renderTurntableAvatar2D,
    renderThirdPersonAvatar2D,
  });
})(typeof window !== 'undefined' ? window : globalThis);
