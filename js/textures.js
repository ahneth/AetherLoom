/* AetherLoom v1.2.1 — Build 20261212_0005 | Last Modified: 2026-12-12 00:05 HKT | File: js/textures.js | Author: Aria Vance-Sato (14), Kai Lindqvist (17) & Victor Lin (03) | AL-110-02: Deterministic Multi-Layer Procedural Texture & PBR Surface System (Albedo + Normal/Bump + Roughness/Specular + AO, $0.000000 COGS) */
(function (global) {
  'use strict';

  const SUN_LIGHT_DIR = Object.freeze({ x: 0.45, y: 0.82, z: 0.35 });

  const MATERIAL_LAYERS = Object.freeze({
    solarpunk_grass: Object.freeze({
      key: 'solarpunk_grass',
      label: 'Solarpunk Turf',
      baseHex: '#4ade80',
      grainHex: '#22c55e',
      highlightHex: '#bbf7d0',
      aoHex: '#14532d',
      roughness: 0.86,
      bumpStrength: 0.35,
      emissive: 0.0,
      layers: Object.freeze(['albedo_turf', 'blade_bump', 'micro_roughness', 'rim_ao']),
    }),
    carved_limestone: Object.freeze({
      key: 'carved_limestone',
      label: 'Carved Limestone',
      baseHex: '#fef3c7',
      grainHex: '#e7d5a8',
      highlightHex: '#fffbeb',
      aoHex: '#92400e',
      roughness: 0.78,
      bumpStrength: 0.48,
      emissive: 0.0,
      layers: Object.freeze(['ashlar_albedo', 'mortar_normal', 'stone_roughness', 'crevice_ao']),
    }),
    warm_cedar_wood: Object.freeze({
      key: 'warm_cedar_wood',
      label: 'Warm Cedar Plank',
      baseHex: '#d97706',
      grainHex: '#b45309',
      highlightHex: '#fde68a',
      aoHex: '#78350f',
      roughness: 0.52,
      bumpStrength: 0.42,
      emissive: 0.0,
      layers: Object.freeze(['plank_albedo', 'wood_grain_bump', 'varnish_specular', 'joint_ao']),
    }),
    brushed_solar_brass: Object.freeze({
      key: 'brushed_solar_brass',
      label: 'Brushed Solar Brass',
      baseHex: '#facc15',
      grainHex: '#eab308',
      highlightHex: '#fef9c3',
      aoHex: '#854d0e',
      roughness: 0.22,
      bumpStrength: 0.25,
      emissive: 0.14,
      layers: Object.freeze(['metallic_albedo', 'anisotropic_normal', 'brass_specular', 'bevel_ao']),
    }),
    prism_glass: Object.freeze({
      key: 'prism_glass',
      label: 'Prism Crystal Glass',
      baseHex: '#38bdf8',
      grainHex: '#818cf8',
      highlightHex: '#e0f2fe',
      aoHex: '#1e3a8a',
      roughness: 0.12,
      bumpStrength: 0.18,
      emissive: 0.28,
      layers: Object.freeze(['crystal_albedo', 'facet_normal', 'glass_specular', 'emissive_core']),
    }),
    sky_water: Object.freeze({
      key: 'sky_water',
      label: 'Sunlit Sky Water',
      baseHex: '#0ea5e9',
      grainHex: '#38bdf8',
      highlightHex: '#bae6fd',
      aoHex: '#0369a1',
      roughness: 0.14,
      bumpStrength: 0.30,
      emissive: 0.10,
      layers: Object.freeze(['depth_albedo', 'caustic_normal', 'water_specular', 'shore_ao']),
    }),
    origami_fabric: Object.freeze({
      key: 'origami_fabric',
      label: 'Kinetic Origami Weave',
      baseHex: '#f8fafc',
      grainHex: '#cbd5e1',
      highlightHex: '#ffffff',
      aoHex: '#475569',
      roughness: 0.58,
      bumpStrength: 0.38,
      emissive: 0.04,
      layers: Object.freeze(['weave_albedo', 'crease_normal', 'satin_roughness', 'fold_ao']),
    }),
  });

  const patternCache = new Map();

  // Deterministic 2D integer hash (0.0 .. 1.0) — strictly deterministic integer hash
  function deterministicHash(ix, iy, seed = 17) {
    let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = h ^ (h >>> 16);
    return (h >>> 0) / 4294967295;
  }

  function hexToRgb(hex) {
    const clean = String(hex || '#ffffff').replace('#', '');
    const full = clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0').slice(0, 6);
    const n = parseInt(full, 16) || 0;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function clamp255(v) {
    return Math.max(0, Math.min(255, Math.round(v)));
  }

  // Deterministic PBR face shading: Lambert diffuse + Blinn-Phong specular + ambient occlusion + emissive lift
  function shadeFacePBR(baseHex, normal3, roughness = 0.65, ao = 1.0, emissive = 0.0) {
    const rgb = hexToRgb(baseHex);
    const nx = Number(normal3 && normal3.x || 0);
    const ny = Number(normal3 && normal3.y || 1);
    const nz = Number(normal3 && normal3.z || 0);
    const nLen = Math.hypot(nx, ny, nz) || 1;
    const dot = Math.max(0, (nx / nLen) * SUN_LIGHT_DIR.x + (ny / nLen) * SUN_LIGHT_DIR.y + (nz / nLen) * SUN_LIGHT_DIR.z);
    const rough = Math.max(0.08, Math.min(1.0, Number(roughness)));
    // AL-111-01: Balanced sunlit diffuse/AO contrast so avatars & bridge rails pop in bright scenes
    const aoFactor = Math.max(0.42, Math.min(1.0, Number(ao)));
    const specPower = 4 + (1 - rough) * 28;
    const specStrength = (1 - rough) * 0.46 * Math.pow(dot, specPower * 0.25);
    const diffuse = ((0.38 + 0.64 * dot) * aoFactor * 1.04) + Number(emissive || 0);
    const r = clamp255(rgb.r * diffuse + 255 * specStrength);
    const g = clamp255(rgb.g * diffuse + 252 * specStrength);
    const b = clamp255(rgb.b * diffuse + 235 * specStrength);
    return `rgb(${r}, ${g}, ${b})`;
  }

  function buildProceduralTexture(materialKey, size = 48) {
    const mat = MATERIAL_LAYERS[materialKey] || MATERIAL_LAYERS.carved_limestone;
    const dim = Math.max(16, Math.min(128, Math.round(Number(size) || 48)));
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return {
        ok: true,
        headless: true,
        key: mat.key,
        size: dim,
        layers: mat.layers,
        roughness: mat.roughness,
        bumpStrength: mat.bumpStrength,
      };
    }
    const off = document.createElement('canvas');
    off.width = dim;
    off.height = dim;
    const g = off.getContext && off.getContext('2d');
    if (!g) {
      return { ok: true, headless: true, key: mat.key, size: dim, layers: mat.layers };
    }

    // Layer 1: Base Albedo
    g.fillStyle = mat.baseHex;
    g.fillRect(0, 0, dim, dim);

    // Layer 2 & 3: Material-specific normal/bump & grain relief
    const step = Math.max(4, Math.floor(dim / 8));
    for (let y = 0; y < dim; y += step) {
      for (let x = 0; x < dim; x += step) {
        const h = deterministicHash(x, y, mat.key.length * 13);
        if (mat.key === 'carved_limestone') {
          const offset = (Math.floor(y / step) % 2) * Math.floor(step / 2);
          g.strokeStyle = mat.aoHex;
          g.globalAlpha = 0.22;
          g.strokeRect((x + offset) % dim, y, step, step);
          g.fillStyle = h > 0.55 ? mat.highlightHex : mat.grainHex;
          g.globalAlpha = 0.26;
          g.fillRect(x + 1, y + 1, step - 2, step - 2);
        } else if (mat.key === 'warm_cedar_wood') {
          g.fillStyle = h > 0.5 ? mat.grainHex : mat.highlightHex;
          g.globalAlpha = 0.24;
          g.fillRect(0, y, dim, Math.max(2, step * 0.45));
          g.fillStyle = mat.aoHex;
          g.globalAlpha = 0.18;
          g.fillRect(0, y + step - 1, dim, 1);
        } else if (mat.key === 'solarpunk_grass') {
          g.fillStyle = h > 0.62 ? mat.highlightHex : mat.grainHex;
          g.globalAlpha = 0.35;
          g.fillRect(x, y, Math.max(2, step * 0.5), Math.max(3, step * 0.8));
        } else if (mat.key === 'brushed_solar_brass' || mat.key === 'prism_glass') {
          g.fillStyle = h > 0.48 ? mat.highlightHex : mat.grainHex;
          g.globalAlpha = 0.28;
          g.beginPath();
          g.moveTo(x, y + step);
          g.lineTo(x + step, y);
          g.lineTo(x + step, y + Math.max(2, step * 0.35));
          g.closePath();
          g.fill();
        } else if (mat.key === 'sky_water') {
          g.strokeStyle = mat.highlightHex;
          g.globalAlpha = 0.32;
          g.beginPath();
          g.arc(x + step * 0.5, y + step * 0.5, step * (0.28 + h * 0.22), 0, Math.PI);
          g.stroke();
        } else {
          // origami_fabric diamond crease weave
          g.strokeStyle = mat.aoHex;
          g.globalAlpha = 0.2;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + step, y + step);
          g.stroke();
        }
      }
    }
    g.globalAlpha = 1;
    return {
      ok: true,
      headless: false,
      key: mat.key,
      size: dim,
      canvas: off,
      layers: mat.layers,
      roughness: mat.roughness,
      bumpStrength: mat.bumpStrength,
    };
  }

  function getMaterialPattern(ctx, materialKey) {
    const mat = MATERIAL_LAYERS[materialKey] || MATERIAL_LAYERS.carved_limestone;
    if (!ctx || typeof ctx.createPattern !== 'function') {
      return mat.baseHex;
    }
    if (patternCache.has(mat.key)) {
      return patternCache.get(mat.key);
    }
    const built = buildProceduralTexture(mat.key, 48);
    if (built && built.canvas) {
      const pat = ctx.createPattern(built.canvas, 'repeat');
      if (pat) {
        patternCache.set(mat.key, pat);
        return pat;
      }
    }
    return mat.baseHex;
  }

  function getTextureManifest() {
    const keys = Object.keys(MATERIAL_LAYERS);
    return {
      materialCount: keys.length,
      materials: keys,
      proceduralZeroCdn: true,
      deterministicZeroRandom: true,
      pbrChannels: ['albedo', 'normal_bump', 'roughness_specular', 'ambient_occlusion', 'emissive'],
      contrastProfile: 'sunlit_balanced_v111',
    };
  }

  global.AetherTextures = Object.freeze({
    SUN_LIGHT_DIR,
    MATERIAL_LAYERS,
    deterministicHash,
    shadeFacePBR,
    buildProceduralTexture,
    getMaterialPattern,
    getTextureManifest,
  });
})(typeof window !== 'undefined' ? window : globalThis);
