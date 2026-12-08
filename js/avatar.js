/* AetherLoom v1.0.2 — Build 20261208_1140 | Last Modified: 2026-12-08 11:40 HKT | File: js/avatar.js | Author: Aria Vance-Sato (14) & Kai Lindqvist (17) | The Loom Wardrobe: Stylized Non-Blocky 3D Avatar & 360-Degree Turntable Renderer */
(function (global) {
  'use strict';

  const DYE_PALETTES = Object.freeze({
    solar_gold: Object.freeze({ label: 'Solar Gold', primary: '#facc15', secondary: '#0f172a', accent: '#38bdf8', cape: '#fb923c' }),
    aether_cyan: Object.freeze({ label: 'Aether Cyan', primary: '#38bdf8', secondary: '#1e293b', accent: '#facc15', cape: '#818cf8' }),
    origami_coral: Object.freeze({ label: 'Origami Coral', primary: '#fb7185', secondary: '#1e1b4b', accent: '#fde047', cape: '#f472b6' }),
    verdant_moss: Object.freeze({ label: 'Verdant Moss', primary: '#4ade80', secondary: '#064e3b', accent: '#facc15', cape: '#34d399' }),
    prism_violet: Object.freeze({ label: 'Prism Violet', primary: '#c084fc', secondary: '#1e1b4b', accent: '#38bdf8', cape: '#e879f9' }),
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

  function getPalette(key = 'solar_gold') {
    return DYE_PALETTES[key] || DYE_PALETTES.solar_gold;
  }

  function getGearMeta(key = 'glider_wings') {
    return GEAR_META[key] || GEAR_META.glider_wings;
  }

  function renderTurntableAvatar2D(ctx, width, height, avatarCfg, angleRad = 0, timeSec = 0) {
    if (!ctx) return { ok: false, reason: 'NO_CTX' };
    const pal = getPalette(avatarCfg.dyePalette);
    const sil = SILHOUETTE_SCALES[avatarCfg.silhouette] || SILHOUETTE_SCALES.sleek;
    const visorHex = VISOR_COLORS[avatarCfg.visor] || VISOR_COLORS.cyan;
    const cx = Math.round(width * 0.36);
    const cy = Math.round(height * 0.56);
    const s = Math.min(width, height) * 0.0024;
    const turnCos = Math.cos(angleRad);
    const turnSin = Math.sin(angleRad);
    const bob = Math.sin(timeSec * 2.4) * 5;

    // Turntable Origami Pedestal
    ctx.save();
    ctx.translate(cx, cy + 125 * s * sil.height);
    ctx.beginPath();
    ctx.ellipse(0, 0, 96 * s, 26 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = pal.accent;
    ctx.stroke();

    // Pedestal degree tick marks
    for (let i = 0; i < 8; i += 1) {
      const a = angleRad + (i * Math.PI) / 4;
      const tx = Math.cos(a) * 84 * s;
      const ty = Math.sin(a) * 20 * s;
      ctx.beginPath();
      ctx.arc(tx, ty, 3, 0, Math.PI * 2);
      ctx.fillStyle = pal.primary;
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy + bob);

    // Traversal Gear Behind Avatar (Origami Glider Wings / Hoverboard / Light-Staff)
    if (avatarCfg.gear === 'glider_wings') {
      const wingSpread = (112 + Math.sin(timeSec * 3.2) * 8) * s;
      ctx.beginPath();
      ctx.moveTo(0, -34 * s * sil.height);
      ctx.lineTo(-wingSpread, -74 * s * sil.height);
      ctx.lineTo(-wingSpread * 0.72, 6 * s * sil.height);
      ctx.lineTo(0, -8 * s * sil.height);
      ctx.lineTo(wingSpread * 0.72, 6 * s * sil.height);
      ctx.lineTo(wingSpread, -74 * s * sil.height);
      ctx.closePath();
      ctx.fillStyle = pal.accent;
      ctx.globalAlpha = 0.86;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    } else if (avatarCfg.gear === 'hoverboard') {
      ctx.beginPath();
      ctx.ellipse(0, 108 * s * sil.height, 74 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = pal.accent;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = pal.primary;
      ctx.stroke();
    } else if (avatarCfg.gear === 'light_staff') {
      ctx.beginPath();
      ctx.moveTo(58 * s * sil.width, 96 * s * sil.height);
      ctx.lineTo(68 * s * sil.width, -110 * s * sil.height);
      ctx.lineWidth = 5;
      ctx.strokeStyle = pal.primary;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(68 * s * sil.width, -114 * s * sil.height, 13 * s, 0, Math.PI * 2);
      ctx.fillStyle = pal.accent;
      ctx.fill();
    }

    // Fluttering Solarpunk Cape
    if (avatarCfg.capeEnabled) {
      const flutter = Math.sin(timeSec * 4.5) * 14 * s;
      ctx.beginPath();
      ctx.moveTo(-24 * s * sil.width, -40 * s * sil.height);
      ctx.lineTo(24 * s * sil.width, -40 * s * sil.height);
      ctx.lineTo(44 * s * sil.width + flutter, 72 * s * sil.height);
      ctx.lineTo(-40 * s * sil.width + flutter, 68 * s * sil.height);
      ctx.closePath();
      ctx.fillStyle = pal.cape;
      ctx.fill();
    }

    // Stylized Non-Blocky Legs & Boots
    ctx.lineWidth = 11 * s * sil.width;
    ctx.lineCap = 'round';
    ctx.strokeStyle = pal.secondary;
    ctx.beginPath();
    ctx.moveTo(-14 * s * sil.width, 28 * s * sil.height);
    ctx.lineTo(-18 * s * sil.width, 98 * s * sil.height);
    ctx.moveTo(14 * s * sil.width, 28 * s * sil.height);
    ctx.lineTo(18 * s * sil.width, 98 * s * sil.height);
    ctx.stroke();

    // Layered Streetwear-Solarpunk Jacket Torso (Tapered Origami Facet)
    ctx.beginPath();
    ctx.moveTo(-34 * s * sil.width, -42 * s * sil.height);
    ctx.lineTo(34 * s * sil.width, -42 * s * sil.height);
    ctx.lineTo(24 * s * sil.width, 32 * s * sil.height);
    ctx.lineTo(-24 * s * sil.width, 32 * s * sil.height);
    ctx.closePath();
    ctx.fillStyle = pal.primary;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Grapple Gauntlet Glow on Right Arm
    if (avatarCfg.gear === 'grapple_gauntlet') {
      ctx.beginPath();
      ctx.arc(42 * s * sil.width, 6 * s * sil.height, 14 * s, 0, Math.PI * 2);
      ctx.fillStyle = pal.accent;
      ctx.fill();
    }

    // Head & Hair Geometry
    const headY = -74 * s * sil.height;
    ctx.beginPath();
    ctx.arc(0, headY, 24 * s, 0, Math.PI * 2);
    ctx.fillStyle = '#fde68a';
    ctx.fill();

    // Hair Silhouette
    ctx.beginPath();
    if (avatarCfg.hair === 'origami_crest') {
      ctx.moveTo(-26 * s, headY - 4 * s);
      ctx.lineTo(-8 * s, headY - 42 * s);
      ctx.lineTo(16 * s, headY - 34 * s);
      ctx.lineTo(28 * s, headY - 4 * s);
    } else if (avatarCfg.hair === 'prism_crown') {
      ctx.moveTo(-26 * s, headY - 6 * s);
      ctx.lineTo(-14 * s, headY - 38 * s);
      ctx.lineTo(0, headY - 44 * s);
      ctx.lineTo(14 * s, headY - 38 * s);
      ctx.lineTo(26 * s, headY - 6 * s);
    } else {
      ctx.arc(0, headY - 6 * s, 26 * s, Math.PI, 0);
    }
    ctx.closePath();
    ctx.fillStyle = pal.secondary;
    ctx.fill();

    // Animated Eye Visor (Rotates smoothly with turntable cosine)
    if (turnCos > -0.25) {
      const vx = turnSin * 10 * s;
      ctx.fillStyle = visorHex;
      ctx.fillRect(vx - 16 * s, headY - 6 * s, 32 * s, 10 * s);
    }

    ctx.restore();
    return { ok: true, gear: avatarCfg.gear, dyePalette: avatarCfg.dyePalette };
  }


  function renderThirdPersonAvatar2D(ctx, sx, sy, projScale, avatarCfg, relativeYawRad = 0, isGliding = false, isGrounded = true, timeSec = 0) {
    if (!ctx) return { ok: false, reason: 'NO_CTX' };
    const pal = getPalette(avatarCfg.dyePalette);
    const sil = SILHOUETTE_SCALES[avatarCfg.silhouette] || SILHOUETTE_SCALES.sleek;
    const visorHex = VISOR_COLORS[avatarCfg.visor] || VISOR_COLORS.cyan;
    const s = Math.max(0.28, Math.min(2.2, (projScale || 40) * 0.0115));
    const bob = isGliding ? Math.sin(timeSec * 4.0) * 4 * s : (isGrounded ? Math.sin(timeSec * 3.0) * 1.8 * s : 0);
    const turnCos = Math.cos(relativeYawRad);
    const turnSin = Math.sin(relativeYawRad);

    // Ground Contact Shadow on Island Deck
    ctx.save();
    ctx.translate(sx, sy + 64 * s * sil.height);
    ctx.beginPath();
    ctx.ellipse(0, 0, 34 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = isGrounded ? 'rgba(15, 23, 42, 0.38)' : 'rgba(15, 23, 42, 0.16)';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(sx, sy + bob);

    // Equipped Traversal Gear (Glider Wings, Neon Hoverboard, Light-Staff)
    if (avatarCfg.gear === 'glider_wings') {
      const spreadMul = isGliding ? 1.35 : 0.92;
      const wingSpread = (88 * spreadMul + Math.sin(timeSec * 4.2) * 6) * s;
      ctx.beginPath();
      ctx.moveTo(0, -24 * s * sil.height);
      ctx.lineTo(-wingSpread, -54 * s * sil.height);
      ctx.lineTo(-wingSpread * 0.68, 4 * s * sil.height);
      ctx.lineTo(0, -4 * s * sil.height);
      ctx.lineTo(wingSpread * 0.68, 4 * s * sil.height);
      ctx.lineTo(wingSpread, -54 * s * sil.height);
      ctx.closePath();
      ctx.fillStyle = pal.accent;
      ctx.globalAlpha = isGliding ? 0.92 : 0.78;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = Math.max(1.5, 2 * s);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    } else if (avatarCfg.gear === 'hoverboard') {
      ctx.beginPath();
      ctx.ellipse(0, 62 * s * sil.height, 46 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = pal.accent;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, 2 * s);
      ctx.strokeStyle = pal.primary;
      ctx.stroke();
    } else if (avatarCfg.gear === 'light_staff') {
      ctx.beginPath();
      ctx.moveTo(34 * s * sil.width, 52 * s * sil.height);
      ctx.lineTo(42 * s * sil.width, -72 * s * sil.height);
      ctx.lineWidth = Math.max(2, 3.5 * s);
      ctx.strokeStyle = pal.primary;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(42 * s * sil.width, -76 * s * sil.height, 8 * s, 0, Math.PI * 2);
      ctx.fillStyle = pal.accent;
      ctx.fill();
    }

    // Stylized Legs & Boots
    ctx.lineWidth = Math.max(3, 8 * s * sil.width);
    ctx.lineCap = 'round';
    ctx.strokeStyle = pal.secondary;
    ctx.beginPath();
    ctx.moveTo(-10 * s * sil.width, 16 * s * sil.height);
    ctx.lineTo(-12 * s * sil.width, 58 * s * sil.height);
    ctx.moveTo(10 * s * sil.width, 16 * s * sil.height);
    ctx.lineTo(12 * s * sil.width, 58 * s * sil.height);
    ctx.stroke();

    // Streetwear-Solarpunk Jacket Torso
    ctx.beginPath();
    ctx.moveTo(-22 * s * sil.width, -28 * s * sil.height);
    ctx.lineTo(22 * s * sil.width, -28 * s * sil.height);
    ctx.lineTo(16 * s * sil.width, 20 * s * sil.height);
    ctx.lineTo(-16 * s * sil.width, 20 * s * sil.height);
    ctx.closePath();
    ctx.fillStyle = pal.primary;
    ctx.fill();
    ctx.lineWidth = Math.max(1.8, 2.4 * s);
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    // Fluttering Solarpunk Cape (Rendered on back in 3rd-person view)
    if (avatarCfg.capeEnabled) {
      const flutter = Math.sin(timeSec * (isGliding ? 8.5 : 4.5)) * (isGliding ? 14 : 8) * s;
      ctx.beginPath();
      ctx.moveTo(-17 * s * sil.width, -24 * s * sil.height);
      ctx.lineTo(17 * s * sil.width, -24 * s * sil.height);
      ctx.lineTo(26 * s * sil.width + flutter, 42 * s * sil.height);
      ctx.lineTo(-24 * s * sil.width + flutter, 40 * s * sil.height);
      ctx.closePath();
      ctx.fillStyle = pal.cape;
      ctx.fill();
      if (avatarCfg.capeTrim && avatarCfg.capeTrim !== 'none') {
        ctx.lineWidth = Math.max(1.5, 2.2 * s);
        ctx.strokeStyle = avatarCfg.capeTrim === 'prism_edge' ? '#38bdf8' : '#facc15';
        ctx.stroke();
      }
    }

    // Grapple Gauntlet Accent
    if (avatarCfg.gear === 'grapple_gauntlet') {
      ctx.beginPath();
      ctx.arc(26 * s * sil.width, 4 * s * sil.height, 9 * s, 0, Math.PI * 2);
      ctx.fillStyle = pal.accent;
      ctx.fill();
    }

    // Head & Hair Silhouette
    const headY = -48 * s * sil.height;
    ctx.beginPath();
    ctx.arc(0, headY, 16 * s, 0, Math.PI * 2);
    ctx.fillStyle = '#fde68a';
    ctx.fill();
    ctx.lineWidth = Math.max(1.4, 2 * s);
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    ctx.beginPath();
    if (avatarCfg.hair === 'origami_crest') {
      ctx.moveTo(-18 * s, headY - 2 * s);
      ctx.lineTo(-5 * s, headY - 28 * s);
      ctx.lineTo(10 * s, headY - 22 * s);
      ctx.lineTo(18 * s, headY - 2 * s);
    } else if (avatarCfg.hair === 'prism_crown') {
      ctx.moveTo(-18 * s, headY - 4 * s);
      ctx.lineTo(-9 * s, headY - 26 * s);
      ctx.lineTo(0, headY - 30 * s);
      ctx.lineTo(9 * s, headY - 26 * s);
      ctx.lineTo(18 * s, headY - 4 * s);
    } else {
      ctx.arc(0, headY - 4 * s, 17 * s, Math.PI, 0);
    }
    ctx.closePath();
    ctx.fillStyle = pal.secondary;
    ctx.fill();

    // Visor visible when camera orbits around to front/side of avatar
    if (turnCos > -0.15) {
      const vx = turnSin * 7 * s;
      ctx.fillStyle = visorHex;
      ctx.fillRect(vx - 10 * s, headY - 4 * s, 20 * s, 6 * s);
    }

    ctx.restore();
    return { ok: true, avatarRendered: true };
  }

  global.AetherAvatar = Object.freeze({
    DYE_PALETTES,
    GEAR_META,
    VISOR_COLORS,
    SILHOUETTE_SCALES,
    getPalette,
    getGearMeta,
    renderTurntableAvatar2D,
    renderThirdPersonAvatar2D,
  });
})(typeof window !== 'undefined' ? window : globalThis);
