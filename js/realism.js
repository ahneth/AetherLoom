/* AetherLoom v1.5.1 — Build 20261229_2345 | Last Modified: 2026-12-29 23:45 HKT | File: js/realism.js | Author: Kai Lindqvist (17) & Elena Park (16) | Approved by: Victor Lin (03), Ronan Sterling-Kwan (15) & Aria Vance-Sato (14) | Sprint: APPROVED_SPRINT_20261229_132 (AL-1510-01..03) — 11 Ultra-Realistic Procedural WebGL2 Enhancements + Adaptive Software Fallback ($0.000000 COGS, Zero External CDN) */
(function (global) {
  'use strict';

  const FEATURE_LIST = Object.freeze([
    'procedural_noise',
    'normal_maps_tire_tracks',
    'roughness_maps',
    'ambient_occlusion',
    'hdri_sky_pmrem',
    'soft_shadows',
    'planar_reflection',
    'subsurface_scattering',
    'magical_powder_particles',
    'volumetric_headlight_beams',
    'motion_blur_pass',
  ]);

  let ultraRealismEnabled = true;

  // Deterministic 2D integer hash (0..1)
  function hash2(ix, iy, seed) {
    let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = h ^ (h >>> 16);
    return (h >>> 0) / 4294967295;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)));
    return t * t * (3 - 2 * t);
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function clamp255(v) {
    const r = Math.round(v);
    return r < 0 ? 0 : r > 255 ? 255 : r;
  }


  // AL-1510-02: Lightweight WebGL2 renderer detection for adaptive software/headless scaling
  function detectRendererProfile(renderer) {
    let rendererStr = '';
    let vendorStr = '';
    try {
      const gl = renderer && typeof renderer.getContext === 'function' ? renderer.getContext() : null;
      if (gl) {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
          vendorStr = String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || '');
        }
        if (!rendererStr) {
          rendererStr = String(gl.getParameter(gl.RENDERER) || '');
        }
        if (!vendorStr) {
          vendorStr = String(gl.getParameter(gl.VENDOR) || '');
        }
      }
    } catch (_e) {}
    const combined = (rendererStr + ' ' + vendorStr).toLowerCase();
    const isSoftware = /swiftshader|llvmpipe|softpipe|mesa offscreen|microsoft basic render|software rasterizer|subzero/.test(combined);
    return {
      rendererStr: rendererStr || 'WebGL2',
      vendorStr: vendorStr || 'Unknown',
      isSoftware,
      qualityTier: isSoftware ? 'adaptive_software' : 'hardware_ultra',
      textureSize: isSoftware ? 128 : 256,
      reflectionSize: isSoftware ? 256 : 512,
      reflectionFrameInterval: isSoftware ? 3 : 1,
      hdriWidth: isSoftware ? 64 : 128,
      hdriHeight: isSoftware ? 32 : 64,
    };
  }

  // Tileable value noise with period wrapping
  function tileableValueNoise(x, y, period, seed) {
    const p = Math.max(1, period | 0);
    const fx = ((x % p) + p) % p;
    const fy = ((y % p) + p) % p;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const ix1 = (ix + 1) % p;
    const iy1 = (iy + 1) % p;
    const a = hash2(ix, iy, seed);
    const b = hash2(ix1, iy, seed);
    const c = hash2(ix, iy1, seed);
    const d = hash2(ix1, iy1, seed);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }

  // Tileable multi-octave fractal Brownian motion (fBM)
  function tileableFBM(u, v, basePeriod, octaves, seed) {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let period = basePeriod;
    for (let o = 0; o < octaves; o += 1) {
      sum += tileableValueNoise(u * period, v * period, period, seed + o * 31) * amp;
      norm += amp;
      amp *= 0.5;
      period *= 2;
    }
    return norm > 0 ? sum / norm : 0.5;
  }

  // Build tangent-space normal map DataTexture from a height array (Float32Array of size*size)
  function buildNormalTexture(THREE, heights, size, strength, repeatX, repeatY) {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y += 1) {
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      for (let x = 0; x < size; x += 1) {
        const xm = (x - 1 + size) % size;
        const xp = (x + 1) % size;
        // Sobel-like gradient for crisp pressed-in detail
        const hL = heights[y * size + xm];
        const hR = heights[y * size + xp];
        const hD = heights[ym * size + x];
        const hU = heights[yp * size + x];
        const dx = (hR - hL) * strength;
        const dy = (hU - hD) * strength;
        let nx = -dx;
        let ny = -dy;
        let nz = 1.0;
        const inv = 1.0 / Math.hypot(nx, ny, nz);
        nx *= inv;
        ny *= inv;
        nz *= inv;
        const idx = (y * size + x) * 4;
        data[idx] = clamp255((nx * 0.5 + 0.5) * 255);
        data[idx + 1] = clamp255((ny * 0.5 + 0.5) * 255);
        data[idx + 2] = clamp255((nz * 0.5 + 0.5) * 255);
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX || 1, repeatY || 1);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  function buildRGBADataTexture(THREE, data, size, isSRGB, repeatX, repeatY) {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    if (isSRGB && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX || 1, repeatY || 1);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  // 1. PROCEDURAL NOISE + 2. NORMAL MAPS (incl. pressed-in tire tracks) + 3. ROUGHNESS MAPS + 4. AO MAPS
  function createUltraMaterialPack(THREE, kind, opts) {
    const size = (opts && opts.size) || 256;
    const rx = (opts && opts.repeatX) || 3;
    const ry = (opts && opts.repeatY) || 3;
    const heights = new Float32Array(size * size);
    const albedo = new Uint8Array(size * size * 4);
    const rough = new Uint8Array(size * size * 4);
    const ao = new Uint8Array(size * size * 4);

    for (let y = 0; y < size; y += 1) {
      const v = y / size;
      for (let x = 0; x < size; x += 1) {
        const u = x / size;
        const i = y * size + x;
        const p4 = i * 4;

        let h = 0.5;
        let r = 128;
        let g = 128;
        let b = 128;
        let roughnessVal = 0.85;
        let aoVal = 1.0;

        if (kind === 'road') {
          // Dirt / stone path with PRESSED-IN parallel tire tracks & chevron tread marks
          const baseNoise = tileableFBM(u, v, 8, 5, 101);
          const grit = tileableFBM(u, v, 32, 3, 211);
          const pebbles = smoothstep(0.68, 0.84, tileableValueNoise(u * 40, v * 40, 40, 313));

          // Two parallel wheel tracks centered at u = 0.28 and u = 0.72
          const dLeft = Math.abs(u - 0.28);
          const dRight = Math.abs(u - 0.72);
          const dTrack = Math.min(dLeft, dRight);

          // Main pressed-in rut profile (deep negative depression + raised displaced lip on edges)
          const rutDepth = (1.0 - smoothstep(0.0, 0.095, dTrack)) * 0.58;
          const rimPush = smoothstep(0.075, 0.115, dTrack) * (1.0 - smoothstep(0.115, 0.175, dTrack)) * 0.18;

          // Pressed-in chevron tire tread ribs inside the rut
          const sideSign = dLeft < dRight ? (u - 0.28) : (u - 0.72);
          const treadWave = Math.sin((v * 26.0 + Math.abs(sideSign) * 18.0) * Math.PI * 2.0);
          const treadGroove = (1.0 - smoothstep(0.0, 0.08, dTrack)) * (treadWave * 0.5 + 0.5) * 0.16;

          h = clamp01(0.58 + (baseNoise - 0.5) * 0.24 + (grit - 0.5) * 0.14 + pebbles * 0.12 + rimPush - rutDepth - treadGroove);

          // Slightly darker damp compacted earth inside pressed tire tracks
          const damp = clamp01((rutDepth + treadGroove * 0.6) * 1.45);
          const dryR = 166 + (baseNoise - 0.5) * 42 + pebbles * 26;
          const dryG = 148 + (baseNoise - 0.5) * 36 + pebbles * 22;
          const dryB = 122 + (baseNoise - 0.5) * 30 + pebbles * 18;
          r = dryR * (1 - damp * 0.34);
          g = dryG * (1 - damp * 0.34);
          b = dryB * (1 - damp * 0.32);

          // Roughness: tire tracks slightly damp/compressed (0.34-0.55), dry rock/gravel very matte (0.86-0.97)
          roughnessVal = clamp01(0.88 - damp * 0.48 + (grit - 0.5) * 0.10 + pebbles * 0.08);
          // Ambient occlusion: deep shade inside pressed-in tire treads and grit crevices
          aoVal = clamp01(1.0 - damp * 0.38 - (1.0 - baseNoise) * 0.12);
        } else if (kind === 'grass') {
          const macro = tileableFBM(u, v, 6, 4, 41);
          const blades = tileableFBM(u, v, 28, 3, 73);
          const moss = smoothstep(0.55, 0.85, tileableFBM(u, v, 10, 3, 97));
          h = clamp01(0.45 + (macro - 0.5) * 0.32 + (blades - 0.5) * 0.36);

          r = 56 + macro * 38 + blades * 26 + moss * 14;
          g = 128 + macro * 48 + blades * 32 - moss * 12;
          b = 64 + macro * 22 + blades * 16;

          // Subtle wildflowers
          const fl = tileableValueNoise(u * 24, v * 24, 24, 509);
          if (fl > 0.945) {
            r = 250;
            g = 236;
            b = 160;
          }
          roughnessVal = clamp01(0.80 + (1.0 - blades) * 0.14);
          aoVal = clamp01(0.68 + h * 0.32);
        } else if (kind === 'stone') {
          const macro = tileableFBM(u, v, 6, 4, 151);
          const micro = tileableFBM(u, v, 24, 3, 193);
          // Ashlar block joints
          const row = Math.floor(v * 6);
          const uShift = (u + (row % 2) * 0.165) % 1.0;
          const mortarU = Math.min((uShift * 3) % 1, 1 - ((uShift * 3) % 1));
          const mortarV = Math.min((v * 6) % 1, 1 - ((v * 6) % 1));
          const inMortar = 1.0 - smoothstep(0.025, 0.06, Math.min(mortarU * 1.4, mortarV));
          const blockShade = hash2(Math.floor(uShift * 3), row, 29) * 28;
          h = clamp01(0.65 + (macro - 0.5) * 0.22 + (micro - 0.5) * 0.16 - inMortar * 0.42);
          r = (204 + blockShade + (macro - 0.5) * 26) * (1 - inMortar * 0.32);
          g = (196 + blockShade + (macro - 0.5) * 24) * (1 - inMortar * 0.32);
          b = (180 + blockShade + (macro - 0.5) * 22) * (1 - inMortar * 0.30);
          // Stone is matte (high roughness)
          roughnessVal = clamp01(0.84 + micro * 0.12 + inMortar * 0.06);
          aoVal = clamp01(1.0 - inMortar * 0.52 - (1 - macro) * 0.10);
        } else if (kind === 'rock') {
          const ridge = tileableFBM(u, v, 6, 5, 307);
          const crag = Math.abs(tileableFBM(u, v, 12, 4, 409) * 2.0 - 1.0);
          const detail = tileableFBM(u, v, 32, 3, 521);
          h = clamp01(ridge * 0.52 + (1.0 - crag) * 0.32 + detail * 0.16);
          const base = 92 + h * 76;
          r = base + (ridge - 0.5) * 18;
          g = base - 2 + (ridge - 0.5) * 14;
          b = base - 6 + (detail - 0.5) * 12;
          // ROCK DOESN'T SHINE (ultra-matte roughness 0.90–0.98!)
          roughnessVal = clamp01(0.90 + (1.0 - h) * 0.08);
          aoVal = clamp01(0.55 + h * 0.45);
        } else if (kind === 'wood') {
          const plank = Math.floor(v * 8);
          const plankEdge = Math.min((v * 8) % 1, 1 - ((v * 8) % 1));
          const seam = 1.0 - smoothstep(0.02, 0.055, plankEdge);
          const warp = tileableFBM(u, v, 4, 3, 77) * 0.15;
          const rings = Math.sin((v * 42 + warp * 18 + plank * 2.3) * Math.PI) * 0.5 + 0.5;
          const tone = hash2(plank, 3, 91) * 28 - 14;
          h = clamp01(0.60 + (rings - 0.5) * 0.18 - seam * 0.42);
          r = (146 + tone + rings * 28) * (1 - seam * 0.45);
          g = (92 + tone * 0.7 + rings * 20) * (1 - seam * 0.45);
          b = (50 + tone * 0.4 + rings * 10) * (1 - seam * 0.45);
          roughnessVal = clamp01(0.62 + (1.0 - rings) * 0.18 + seam * 0.14);
          aoVal = clamp01(1.0 - seam * 0.55 - (1 - rings) * 0.10);
        } else {
          // water micro-ripple normal/roughness helper
          const w1 = tileableFBM(u, v, 8, 4, 617);
          const w2 = tileableFBM(u, v, 20, 3, 719);
          h = clamp01(w1 * 0.65 + w2 * 0.35);
          r = 18 + w1 * 38;
          g = 128 + w1 * 56;
          b = 182 + w2 * 52;
          // SEA & WATER SHINES (very low roughness 0.04–0.12!)
          roughnessVal = clamp01(0.04 + w2 * 0.08);
          aoVal = 1.0;
        }

        heights[i] = h;
        albedo[p4] = clamp255(r);
        albedo[p4 + 1] = clamp255(g);
        albedo[p4 + 2] = clamp255(b);
        albedo[p4 + 3] = 255;

        const rv = clamp255(roughnessVal * 255);
        rough[p4] = rv;
        rough[p4 + 1] = rv;
        rough[p4 + 2] = rv;
        rough[p4 + 3] = 255;

        const av = clamp255(aoVal * 255);
        ao[p4] = av;
        ao[p4 + 1] = av;
        ao[p4 + 2] = av;
        ao[p4 + 3] = 255;
      }
    }

    const normalStrength = kind === 'road' ? 5.6 : kind === 'rock' ? 4.4 : kind === 'stone' ? 3.8 : 2.6;
    return {
      map: buildRGBADataTexture(THREE, albedo, size, true, rx, ry),
      normalMap: buildNormalTexture(THREE, heights, size, normalStrength, rx, ry),
      roughnessMap: buildRGBADataTexture(THREE, rough, size, false, rx, ry),
      aoMap: buildRGBADataTexture(THREE, ao, size, false, rx, ry),
    };
  }

  // 4. AMBIENT OCCLUSION — soft contact shade discs under trees, rocks, lanterns
  function createTreeAOMaterial(THREE) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      uniforms: {
        uOpacity: { value: 0.56 },
        uColor: { value: new THREE.Color('#09131c') },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float falloff = exp(-d * d * 2.8) * smoothstep(1.0, 0.35, d);
          gl_FragColor = vec4(uColor, falloff * uOpacity);
        }
      `,
    });
  }

  // 5. HDRI SKY — procedural equirectangular sky & evening environment texture for PMREM reflections
  function buildHDRISkyEnv(THREE, renderer, pal, dims) {
    const w = (dims && dims.hdriWidth) || 128;
    const h = (dims && dims.hdriHeight) || 64;
    const data = new Uint8Array(w * h * 4);
    const topC = new THREE.Color(pal.stop0 || '#0284c7');
    const midC = new THREE.Color(pal.stop1 || '#38bdf8');
    const botC = new THREE.Color(pal.stop3 || '#fef9c3');
    const sunC = new THREE.Color(pal.sunColor || '#fff7ed');
    const moodKey = String(pal.moodKey || 'noon');

    const sp = Array.isArray(pal.sunPos) ? pal.sunPos : [36, 78, 28];
    const sLen = Math.hypot(sp[0], sp[1], sp[2]) || 1;
    const sx = sp[0] / sLen;
    const sy = sp[1] / sLen;
    const sz = sp[2] / sLen;

    for (let y = 0; y < h; y += 1) {
      const v = y / (h - 1); // 0 = bottom (-Y), 1 = top (+Y)
      const phi = (v - 0.5) * Math.PI;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      for (let x = 0; x < w; x += 1) {
        const u = x / w;
        const theta = u * Math.PI * 2;
        const dx = Math.cos(theta) * cosP;
        const dy = sinP;
        const dz = Math.sin(theta) * cosP;

        let cr;
        let cg;
        let cb;
        if (dy >= 0) {
          const t = Math.pow(clamp01(dy), 0.65);
          cr = midC.r + (topC.r - midC.r) * t;
          cg = midC.g + (topC.g - midC.g) * t;
          cb = midC.b + (topC.b - midC.b) * t;
          // Procedural soft cloud band near horizon
          const cloud = smoothstep(0.50, 0.80, tileableFBM(u, v * 2.0, 6, 4, 88)) * (1.0 - smoothstep(0.08, 0.58, dy));
          const cBoost = moodKey === 'starlight' ? 0.14 : moodKey === 'golden_hour' ? 0.48 : 0.62;
          cr = cr + (sunC.r * 0.92 + 0.08 - cr) * cloud * cBoost;
          cg = cg + (sunC.g * 0.90 + 0.08 - cg) * cloud * cBoost;
          cb = cb + (sunC.b * 0.92 + 0.10 - cb) * cloud * cBoost;
        } else {
          const t = clamp01(-dy * 2.8 + 0.25);
          cr = midC.r + (botC.r - midC.r) * t * 0.82;
          cg = midC.g + (botC.g - midC.g) * t * 0.82;
          cb = midC.b + (botC.b - midC.b) * t * 0.82;
        }

        // Mie solar/lunar scattering glow halo
        const dotSun = clamp01(dx * sx + dy * sy + dz * sz);
        const halo = Math.pow(dotSun, 14) * 0.55 + Math.pow(dotSun, 128) * 1.4;
        const star = moodKey === 'starlight' && dy > 0.12 && hash2(x, y, 777) > 0.985 ? 0.95 : 0.0;

        const idx = (y * w + x) * 4;
        data[idx] = clamp255(clamp01(cr + sunC.r * halo + star) * 255);
        data[idx + 1] = clamp255(clamp01(cg + sunC.g * halo + star) * 255);
        data[idx + 2] = clamp255(clamp01(cb + sunC.b * halo + star) * 255);
        data[idx + 3] = 255;
      }
    }

    const equirect = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    equirect.mapping = THREE.EquirectangularReflectionMapping;
    if (THREE.SRGBColorSpace) equirect.colorSpace = THREE.SRGBColorSpace;
    equirect.needsUpdate = true;

    let envRT = null;
    if (THREE.PMREMGenerator && renderer) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      envRT = pmrem.fromEquirectangular(equirect);
      pmrem.dispose();
    }
    return { equirect, envRT, texture: envRT ? envRT.texture : equirect };
  }

  // 7. PLANAR REFLECTION + 8. SUBSURFACE SCATTERING — Unified Reflective Sea / Pool / Puddle Shader
  function createReflectiveWaterMaterial(THREE, reflectionRT, normalMap, opts) {
    const isPuddle = Boolean(opts && opts.isPuddle);
    const isSea = Boolean(opts && opts.isSea);
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: !isPuddle,
      uniforms: {
        uTime: { value: 0 },
        uReflTex: { value: reflectionRT.texture },
        uNormalMap: { value: normalMap },
        uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.35).normalize() },
        uSunColor: { value: new THREE.Color('#fff5d6') },
        uDeepColor: { value: new THREE.Color(isSea ? '#033c5a' : '#0b6d8f') },
        uShallowColor: { value: new THREE.Color(isSea ? '#0ea5e9' : '#22d3ee') },
        uSssColor: { value: new THREE.Color('#34f5c5') },
        uOpacity: { value: isPuddle ? 0.88 : isSea ? 0.94 : 0.90 },
        uReflStrength: { value: isPuddle ? 0.92 : isSea ? 0.82 : 0.85 },
        uIsPuddle: { value: isPuddle ? 1.0 : 0.0 },
        uWaveAmp: { value: isPuddle ? 0.014 : isSea ? 0.038 : 0.022 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec4 vClipPos;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uIsPuddle;
        void main() {
          vUv = uv;
          vec3 pos = position;
          if (uIsPuddle < 0.5) {
            float wave = sin(pos.x * 0.22 + uTime * 1.45) * cos(pos.z * 0.19 + uTime * 1.15) * 0.12;
            pos.y += wave;
          }
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          vClipPos = projectionMatrix * viewMatrix * wp;
          gl_Position = vClipPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform sampler2D uReflTex;
        uniform sampler2D uNormalMap;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSssColor;
        uniform float uOpacity;
        uniform float uReflStrength;
        uniform float uIsPuddle;
        uniform float uWaveAmp;
        varying vec3 vWorldPos;
        varying vec4 vClipPos;
        varying vec2 vUv;

        void main() {
          // Animated dual-layer procedural ripple normals
          vec2 uv1 = vWorldPos.xz * 0.08 + vec2(uTime * 0.028, uTime * 0.016);
          vec2 uv2 = vWorldPos.xz * 0.13 - vec2(uTime * 0.022, -uTime * 0.026);
          vec3 n1 = texture2D(uNormalMap, uv1).rgb * 2.0 - 1.0;
          vec3 n2 = texture2D(uNormalMap, uv2).rgb * 2.0 - 1.0;
          vec3 N = normalize(vec3((n1.x + n2.x) * (uIsPuddle > 0.5 ? 0.14 : 0.48), 1.0, (n1.y + n2.y) * (uIsPuddle > 0.5 ? 0.14 : 0.48)));

          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          // Planar reflection screen-space mirrored sample
          vec2 ndc = (vClipPos.xy / max(0.0001, vClipPos.w)) * 0.5 + 0.5;
          vec2 reflUv = vec2(ndc.x, 1.0 - ndc.y) + N.xz * uWaveAmp;
          reflUv = clamp(reflUv, 0.004, 0.996);
          vec3 reflCol = texture2D(uReflTex, reflUv).rgb;

          // Schlick Fresnel so grazing angles become crystal mirrors
          float ndotv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = 0.08 + 0.92 * pow(1.0 - ndotv, 4.0);
          fresnel = clamp(fresnel * uReflStrength + (uIsPuddle > 0.5 ? 0.34 : 0.12), 0.0, 0.96);

          // Base water color
          float waveCrest = clamp((n1.x + n2.y) * 0.5 + 0.5, 0.0, 1.0);
          vec3 waterBase = mix(uDeepColor, uShallowColor, 0.25 + 0.45 * waveCrest);

          // Subsurface scattering — sunshine glowing through water waves
          float backScatter = pow(clamp(dot(V, -L + N * 0.42), 0.0, 1.0), 2.8);
          float wrapSun = clamp((dot(N, L) + 0.45) / 1.45, 0.0, 1.0);
          float sssFactor = (backScatter * 0.95 + pow(1.0 - ndotv, 2.0) * wrapSun * 0.55) * (0.45 + 0.55 * waveCrest);
          vec3 sssGlow = mix(uSssColor, uSunColor, 0.42) * sssFactor * 0.85;

          // Low-roughness specular sun glint (water shines!)
          vec3 H = normalize(L + V);
          float spec = pow(clamp(dot(N, H), 0.0, 1.0), 140.0) * 1.45 + pow(clamp(dot(N, H), 0.0, 1.0), 28.0) * 0.22;

          vec3 finalCol = mix(waterBase, reflCol, fresnel) + sssGlow + uSunColor * spec;

          // Soft elliptical edge feather for road puddles
          float alpha = uOpacity;
          if (uIsPuddle > 0.5) {
            float ed = length((vUv - 0.5) * 2.0);
            alpha *= smoothstep(1.0, 0.58, ed);
            if (alpha < 0.02) discard;
          }
          gl_FragColor = vec4(finalCol, alpha);
        }
      `,
    });
  }

  // 9. PARTICLES — Magical Powder (iridescent glowing twinkling GPU shader motes)
  function createMagicalPowderSystem(THREE, count) {
    const n = count || 220;
    const positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const seeds = new Float32Array(n * 3);
    const palette = [
      [1.0, 0.92, 0.55], // warm gold
      [0.48, 0.94, 1.0], // prism cyan
      [0.98, 0.68, 0.92], // sakura pink
      [0.72, 1.0, 0.82], // biolum mint
    ];

    for (let i = 0; i < n; i += 1) {
      const a = hash2(i, 1, 901) * Math.PI * 2;
      const r = 1.5 + Math.sqrt(hash2(i, 2, 907)) * 18.0;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 0.6 + hash2(i, 3, 911) * 8.5;
      positions[i * 3 + 2] = Math.sin(a) * r;
      const col = palette[i % palette.length];
      colors[i * 3] = col[0];
      colors[i * 3 + 1] = col[1];
      colors[i * 3 + 2] = col[2];
      seeds[i * 3] = hash2(i, 4, 919) * Math.PI * 2; // phase
      seeds[i * 3 + 1] = 0.55 + hash2(i, 5, 929) * 1.45; // size
      seeds[i * 3 + 2] = 0.7 + hash2(i, 6, 937) * 1.6; // twinkle freq
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 1.0 },
        uMotionScale: { value: 1.0 },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uMotionScale;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float t = uTime * uMotionScale;
          vec3 p = position;
          p.x += sin(t * 0.55 + aSeed.x) * 0.9;
          p.y += sin(t * 0.85 + aSeed.x * 1.7) * 0.65;
          p.z += cos(t * 0.48 + aSeed.x * 1.3) * 0.9;
          float twinkle = 0.35 + 0.65 * (0.5 + 0.5 * sin(t * aSeed.z * 2.2 + aSeed.x));
          vColor = aColor;
          vAlpha = twinkle;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp((18.0 * aSeed.y) / max(1.0, -mv.z) * 14.0, 2.5, 22.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uIntensity;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c) * 2.0;
          if (d > 1.0) discard;
          float core = exp(-d * d * 5.2);
          float halo = exp(-d * d * 1.9) * 0.45;
          float sparkle = core + halo;
          gl_FragColor = vec4(vColor * (1.0 + core * 0.7), sparkle * vAlpha * uIntensity);
        }
      `,
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.name = 'ultraMagicalPowder';
    return { points, mat, count: n };
  }

  // 10. VOLUMETRIC LIGHT — smooth Fresnel-softened additive beam cone for headlights / lanterns / sun shafts
  function createVolumetricBeamMaterial(THREE, colorHex, intensity) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(colorHex || '#c7f5ff') },
        uIntensity: { value: typeof intensity === 'number' ? intensity : 0.42 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vec3 V = normalize(vViewPos);
          // Smoothly fade beam edges so there are no hard cone silhouettes
          float edge = pow(abs(dot(normalize(vNormalView), V)), 1.6);
          // Fade along beam length (bright at lamp lens, soft scatter at tip)
          float lengthFade = smoothstep(0.0, 0.92, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
          float dust = 0.84 + 0.16 * sin(vUv.y * 18.0 - uTime * 2.2 + vUv.x * 12.0);
          float alpha = edge * lengthFade * dust * uIntensity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
  }

  // 11. MOTION BLUR — Lightweight WebGL2 full-screen velocity / radial zoom blur pass
  function createMotionBlurPost(THREE, width, height) {
    const rt = new THREE.WebGLRenderTarget(Math.max(256, width), Math.max(256, height), {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    const postScene = new THREE.Scene();
    const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: rt.texture },
        uBlurStrength: { value: 0.0 },
        uBlurDir: { value: new THREE.Vector2(0.0, 0.0) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uBlurStrength;
        uniform vec2 uBlurDir;
        varying vec2 vUv;
        void main() {
          if (uBlurStrength < 0.002) {
            gl_FragColor = texture2D(tDiffuse, vUv);
            return;
          }
          vec2 fromCenter = (vUv - 0.5) * uBlurStrength * 0.045;
          vec2 stepVec = fromCenter + uBlurDir * uBlurStrength * 0.018;
          vec4 acc = vec4(0.0);
          float wSum = 0.0;
          for (int i = 0; i < 8; i++) {
            float t = (float(i) / 7.0) - 0.5;
            float w = 1.0 - abs(t) * 0.65;
            vec2 sampleUv = clamp(vUv + stepVec * t, 0.002, 0.998);
            acc += texture2D(tDiffuse, sampleUv) * w;
            wSum += w;
          }
          gl_FragColor = acc / wSum;
        }
      `,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    postScene.add(quad);
    return { rt, postScene, postCam, mat };
  }

  // Build the Solarpunk Road + Pressed Tire Tracks + Reflective Puddles + Sky-Cart with Volumetric Headlights
  function buildShowcaseProps(THREE, engine, packs, reflectionRT) {
    const group = new THREE.Group();
    group.name = 'ultraRealismShowcase';

    // Curved-feel plaza road segment leading past the player spawn toward the bridge
    const roadMat = new THREE.MeshStandardMaterial({
      map: packs.road.map,
      normalMap: packs.road.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: packs.road.roughnessMap,
      roughness: 1.0,
      aoMap: packs.road.aoMap,
      aoMapIntensity: 0.9,
      metalness: 0.04,
    });
    const roadGeo = new THREE.PlaneGeometry(4.8, 22.0, 1, 1);
    roadGeo.setAttribute('uv2', roadGeo.attributes.uv);
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0.0, 0.03, 1.0);
    roadMesh.receiveShadow = true;
    roadMesh.name = 'ultraTireTrackRoad';
    group.add(roadMesh);

    // Reflective Puddles resting along the pressed-in tire tracks
    const puddleMat = createReflectiveWaterMaterial(THREE, reflectionRT, packs.water.normalMap, { isPuddle: true });
    const puddleConfigs = [
      { x: -1.05, z: 5.2, rx: 1.35, rz: 2.35 },
      { x: 1.08, z: -2.4, rx: 1.15, rz: 1.95 },
      { x: -0.92, z: -7.2, rx: 1.25, rz: 2.1 },
    ];
    const puddles = [];
    puddleConfigs.forEach((pc, idx) => {
      const pGeo = new THREE.PlaneGeometry(pc.rx * 2, pc.rz * 2);
      const pm = new THREE.Mesh(pGeo, puddleMat);
      pm.rotation.x = -Math.PI / 2;
      pm.position.set(pc.x, 0.046, pc.z);
      pm.name = `ultraRoadPuddle_${idx}`;
      group.add(pm);
      puddles.push(pm);
    });

    // Vast Mirrored Aether Sea beneath the floating sky islands (SSS + planar reflection)
    const seaMat = createReflectiveWaterMaterial(THREE, reflectionRT, packs.water.normalMap, { isSea: true });
    const seaMesh = new THREE.Mesh(new THREE.PlaneGeometry(360, 360, 48, 48), seaMat);
    seaMesh.rotation.x = -Math.PI / 2;
    seaMesh.position.set(0, -14.5, -18);
    seaMesh.name = 'ultraAetherSea';
    group.add(seaMesh);

    // Roadside stone boulders (ultra-matte rock roughness map + contact AO)
    const rockMat = new THREE.MeshStandardMaterial({
      map: packs.rock.map,
      normalMap: packs.rock.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: packs.rock.roughnessMap,
      roughness: 1.0,
      aoMap: packs.rock.aoMap,
      aoMapIntensity: 0.95,
      metalness: 0.02,
    });
    const aoMat = createTreeAOMaterial(THREE);
    const rockCoords = [
      { x: -3.6, z: 6.4, s: 0.72 },
      { x: 3.4, z: 3.2, s: 0.58 },
      { x: -3.9, z: -2.0, s: 0.85 },
      { x: 3.8, z: -5.4, s: 0.68 },
    ];
    rockCoords.forEach((rc) => {
      const geo = new THREE.DodecahedronGeometry(rc.s, 1);
      geo.setAttribute('uv2', geo.attributes.uv);
      const mesh = new THREE.Mesh(geo, rockMat);
      mesh.position.set(rc.x, rc.s * 0.48, rc.z);
      mesh.scale.set(1.25, 0.76, 1.05);
      mesh.rotation.set(rc.x * 0.3, rc.z * 0.7, 0.12);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);

      const disc = new THREE.Mesh(new THREE.PlaneGeometry(rc.s * 3.2, rc.s * 3.2), aoMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(rc.x, 0.036, rc.z);
      group.add(disc);
    });

    // Solarpunk Road Rover / Sky-Cart with Twin Headlights & Volumetric Light Beams
    const cart = new THREE.Group();
    cart.position.set(0.0, 0.0, -5.8);
    cart.rotation.y = 0.0;
    cart.name = 'ultraSolarRover';

    const chassisMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.34, metalness: 0.68 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.25, metalness: 0.82 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.62 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.92, metalness: 0.05 });
    const lampMat = new THREE.MeshBasicMaterial({ color: '#e0faff' });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.68, 3.4), chassisMat);
    body.position.y = 0.68;
    body.castShadow = true;
    body.receiveShadow = true;
    cart.add(body);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.26, 1.35), trimMat);
    hood.position.set(0, 1.06, 0.92);
    hood.castShadow = true;
    cart.add(hood);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 1.65), canopyMat);
    canopy.position.set(0, 1.36, -0.35);
    canopy.castShadow = true;
    cart.add(canopy);

    // 4 rugged tires aligned with the pressed-in tire tracks
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    [[-1.08, 1.1], [1.08, 1.1], [-1.08, -1.1], [1.08, -1.1]].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.42, wz);
      w.castShadow = true;
      w.receiveShadow = true;
      cart.add(w);
    });

    // Twin Headlights + Volumetric Beams
    const beamMat = createVolumetricBeamMaterial(THREE, '#c8f6ff', 0.44);
    const beams = [];
    const headLights = [];
    [-0.68, 0.68].forEach((hx) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), lampMat);
      lamp.position.set(hx, 0.78, 1.72);
      cart.add(lamp);

      const coneGeo = new THREE.ConeGeometry(1.55, 8.2, 24, 1, true);
      const beam = new THREE.Mesh(coneGeo, beamMat);
      // Orient cone tip at headlight extending forward along +Z slightly downward
      beam.rotation.x = -Math.PI / 2 + 0.08;
      beam.position.set(hx, 0.46, 5.75);
      cart.add(beam);
      beams.push(beam);

      const pl = new THREE.PointLight('#d8f8ff', 2.4, 12, 1.8);
      pl.position.set(hx, 0.72, 2.35);
      cart.add(pl);
      headLights.push(pl);
    });

    // Grounded contact AO under the rover
    const cartAO = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.2), aoMat);
    cartAO.rotation.x = -Math.PI / 2;
    cartAO.position.set(0, 0.042, 0);
    cart.add(cartAO);

    group.add(cart);

    // Volumetric Lantern Cones for Plaza Shrine Lanterns
    const lanternBeamMat = createVolumetricBeamMaterial(THREE, '#ffdf91', 0.24);
    const lanternBeams = [];
    if (Array.isArray(engine.plazaLanternVisuals)) {
      engine.plazaLanternVisuals.forEach((pv) => {
        const lBeam = new THREE.Mesh(new THREE.ConeGeometry(1.85, 3.2, 18, 1, true), lanternBeamMat);
        lBeam.position.set(pv.x, 0.95, pv.z);
        lBeam.name = `ultraLanternBeam_${pv.id}`;
        group.add(lBeam);
        lanternBeams.push(lBeam);

        const lAO = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), aoMat);
        lAO.rotation.x = -Math.PI / 2;
        lAO.position.set(pv.x, 0.036, pv.z);
        group.add(lAO);
      });
    }

    return {
      group,
      roadMesh,
      puddles,
      puddleMat,
      seaMesh,
      seaMat,
      cart,
      beams,
      beamMat,
      headLights,
      lanternBeams,
      lanternBeamMat,
      aoMat,
    };
  }

  // Initialize the full Ultra-Realism suite inside the existing Three.js WebGL2 engine
  function attachToEngine(engine, FOLIAGE_TREES) {
    if (!engine || !engine.THREE || !engine.renderer || !engine.scene) return null;
    const THREE = engine.THREE;
    const maxAniso = engine.renderer.capabilities && engine.renderer.capabilities.getMaxAnisotropy
      ? Math.min(8, engine.renderer.capabilities.getMaxAnisotropy())
      : 4;

    const profile = detectRendererProfile(engine.renderer);
    const texSize = profile.textureSize;
    const packs = {
      road: createUltraMaterialPack(THREE, 'road', { size: texSize, repeatX: 1, repeatY: 4 }),
      grass: createUltraMaterialPack(THREE, 'grass', { size: texSize, repeatX: 4, repeatY: 4 }),
      stone: createUltraMaterialPack(THREE, 'stone', { size: texSize, repeatX: 4, repeatY: 4 }),
      rock: createUltraMaterialPack(THREE, 'rock', { size: texSize, repeatX: 3, repeatY: 3 }),
      wood: createUltraMaterialPack(THREE, 'wood', { size: texSize, repeatX: 2, repeatY: 2 }),
      water: createUltraMaterialPack(THREE, 'water', { size: texSize, repeatX: 4, repeatY: 4 }),
    };

    Object.keys(packs).forEach((k) => {
      const p = packs[k];
      if (p.map) p.map.anisotropy = maxAniso;
      if (p.normalMap) p.normalMap.anisotropy = maxAniso;
      if (p.roughnessMap) p.roughnessMap.anisotropy = maxAniso;
      if (p.aoMap) p.aoMap.anisotropy = maxAniso;
    });

    // Planar reflection render target (512x512 on hardware GPU; 256x256 adaptive on software/headless WebGL2)
    const reflectionRT = new THREE.WebGLRenderTarget(profile.reflectionSize, profile.reflectionSize, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    });
    const reflectionCamera = new THREE.PerspectiveCamera();

    // Soft shadow tuning for crisp-yet-soft shadows on the road
    engine.sunLight.shadow.bias = -0.0004;
    engine.sunLight.shadow.normalBias = 0.035;
    engine.sunLight.shadow.radius = 4.2;

    // Upgrade existing island/bridge/rock materials with procedural noise + normal + roughness + AO
    if (engine.terrainMeshes) {
      engine.terrainMeshes.forEach((mesh) => {
        if (!mesh.material || !mesh.geometry) return;
        if (!mesh.geometry.attributes.uv2 && mesh.geometry.attributes.uv) {
          mesh.geometry.setAttribute('uv2', mesh.geometry.attributes.uv);
        }
        if (mesh.userData && mesh.userData.bridgeId) {
          mesh.material.map = packs.wood.map;
          mesh.material.normalMap = packs.wood.normalMap;
          mesh.material.normalScale = new THREE.Vector2(1.0, 1.0);
          mesh.material.roughnessMap = packs.wood.roughnessMap;
          mesh.material.roughness = 1.0;
          mesh.material.aoMap = packs.wood.aoMap;
          mesh.material.aoMapIntensity = 0.72;
          mesh.material.needsUpdate = true;
        } else if (mesh.userData && mesh.userData.islandId) {
          const isStone = mesh.userData.islandId === 'origami_spire';
          const pk = isStone ? packs.stone : packs.grass;
          mesh.material.map = pk.map;
          mesh.material.normalMap = pk.normalMap;
          mesh.material.normalScale = new THREE.Vector2(isStone ? 1.1 : 0.9, isStone ? 1.1 : 0.9);
          mesh.material.roughnessMap = pk.roughnessMap;
          mesh.material.roughness = 1.0;
          mesh.material.aoMap = pk.aoMap;
          mesh.material.aoMapIntensity = 0.65;
          mesh.material.needsUpdate = true;
        }
      });
    }

    // Upgrade underside rock cliffs to ultra-matte rock texture pack (rock doesn't shine!)
    engine.scene.traverse((obj) => {
      if (obj.isMesh && obj.geometry && obj.geometry.type === 'ConeGeometry' && obj.material && obj.material.color) {
        const cHex = obj.material.color.getHexString();
        if (cHex === '78716c') {
          obj.material.map = packs.rock.map;
          obj.material.normalMap = packs.rock.normalMap;
          obj.material.roughnessMap = packs.rock.roughnessMap;
          obj.material.roughness = 1.0;
          obj.material.metalness = 0.02;
          obj.material.needsUpdate = true;
        }
      }
      // Upgrade existing plaza water pools with Planar Reflection + SSS shader
      if (obj.isMesh && obj.geometry && obj.geometry.type === 'CylinderGeometry' && obj.material && obj.material.transparent && obj.material.opacity >= 0.85 && obj.material.opacity <= 0.92) {
        obj.material = createReflectiveWaterMaterial(THREE, reflectionRT, packs.water.normalMap, { isSea: false, isPuddle: false });
        obj.userData.ultraWaterPool = true;
      }
    });

    // Showcase road, tire tracks, puddles, sea, boulders, rover & volumetric beams
    const showcase = buildShowcaseProps(THREE, engine, packs, reflectionRT);
    engine.scene.add(showcase.group);

    // 4. Soft Ambient Occlusion shade discs under EVERY tree
    const treeAOs = [];
    if (Array.isArray(FOLIAGE_TREES)) {
      FOLIAGE_TREES.forEach((tr) => {
        const disc = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 5.8), showcase.aoMat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(tr.x, tr.y + 0.032, tr.z);
        disc.name = `ultraTreeAO_${tr.id}`;
        engine.scene.add(disc);
        treeAOs.push(disc);
      });
    }

    // 9. Magical Powder shimmering GPU particles
    const magicalPowder = createMagicalPowderSystem(THREE, 220);
    engine.scene.add(magicalPowder.points);

    // 11. Motion Blur post-processing pass
    const motionBlur = createMotionBlurPost(THREE, engine.lastWidth || 1280, engine.lastHeight || 720);

    // Collect reflective pool materials for uniform sync
    const poolMats = [];
    engine.scene.traverse((obj) => {
      if (obj.userData && obj.userData.ultraWaterPool && obj.material && obj.material.uniforms) {
        poolMats.push(obj.material);
      }
    });

    const ctx = {
      profile,
      packs,
      reflectionRT,
      reflectionCamera,
      showcase,
      treeAOs,
      magicalPowder,
      motionBlur,
      poolMats,
      envMoodKey: '',
      envRT: null,
      frameIndex: 0,
      lastCamYaw: 0,
      lastCamPitch: 0,
      hasLastCam: false,
      blurStrength: 0,
      enabled: ultraRealismEnabled,
    };

    engine.ultra = ctx;
    return ctx;
  }

  function setEnabled(flag) {
    ultraRealismEnabled = Boolean(flag);
    return ultraRealismEnabled;
  }

  function isEnabled() {
    return ultraRealismEnabled;
  }

  function updateAndRender(engine, pal, player, camState, timeSec, reducedMotion) {
    if (!engine || !engine.ultra) return false;
    const u = engine.ultra;
    const THREE = engine.THREE;
    u.enabled = ultraRealismEnabled;

    // Toggle visibility of Ultra Realism layers
    u.showcase.group.visible = ultraRealismEnabled;
    u.magicalPowder.points.visible = ultraRealismEnabled;
    for (let i = 0; i < u.treeAOs.length; i += 1) {
      u.treeAOs[i].visible = ultraRealismEnabled;
    }

    if (!ultraRealismEnabled) {
      engine.scene.environment = null;
      engine.renderer.setRenderTarget(null);
      engine.renderer.render(engine.scene, engine.camera);
      return true;
    }

    // 5. Rebuild procedural HDRI sky PMREM environment whenever mood changes
    const moodKey = String((pal && pal.moodKey) || 'noon');
    if (u.envMoodKey !== moodKey) {
      const nextEnv = buildHDRISkyEnv(THREE, engine.renderer, pal || {}, u.profile);
      if (u.envRT && typeof u.envRT.dispose === 'function') u.envRT.dispose();
      u.envRT = nextEnv.envRT;
      engine.scene.environment = nextEnv.texture;
      u.envMoodKey = moodKey;
    }

    // Sync sun direction & color to all water/SSS shaders
    const sp = (pal && Array.isArray(pal.sunPos)) ? pal.sunPos : [36, 78, 28];
    const sunDir = new THREE.Vector3(sp[0], Math.max(8, sp[1]), sp[2]).normalize();
    const sunColor = new THREE.Color((pal && pal.sunColor) || '#fff7ed');
    const sssHex = moodKey === 'golden_hour' ? '#ffcf6b' : moodKey === 'starlight' ? '#5eead4' : moodKey === 'dawn' ? '#a5f3fc' : '#2dd4bf';
    const isNight = moodKey === 'starlight';
    const isDusk = moodKey === 'golden_hour' || moodKey === 'dawn';

    const waterMats = [u.showcase.seaMat, u.showcase.puddleMat].concat(u.poolMats);
    for (let i = 0; i < waterMats.length; i += 1) {
      const wm = waterMats[i];
      if (wm.uniforms) {
        wm.uniforms.uTime.value = timeSec;
        wm.uniforms.uSunDir.value.copy(sunDir);
        wm.uniforms.uSunColor.value.copy(sunColor);
        wm.uniforms.uSssColor.value.set(sssHex);
      }
    }

    // 9. Update Magical Powder particles
    u.magicalPowder.mat.uniforms.uTime.value = timeSec;
    u.magicalPowder.mat.uniforms.uMotionScale.value = reducedMotion ? 0.12 : 1.0;
    u.magicalPowder.mat.uniforms.uIntensity.value = isNight ? 1.18 : isDusk ? 1.02 : 0.78;

    // 10. Update Volumetric Headlight Beams & Lantern Cones
    u.showcase.beamMat.uniforms.uTime.value = timeSec;
    u.showcase.beamMat.uniforms.uIntensity.value = isNight ? 0.62 : isDusk ? 0.48 : 0.30;
    u.showcase.lanternBeamMat.uniforms.uTime.value = timeSec;
    u.showcase.lanternBeamMat.uniforms.uIntensity.value = isNight ? 0.42 : isDusk ? 0.28 : 0.14;
    for (let i = 0; i < u.showcase.headLights.length; i += 1) {
      u.showcase.headLights[i].intensity = isNight ? 3.8 : isDusk ? 2.8 : 1.6;
    }

    // 7. Real-time Planar Reflection Pass (mirror camera across water plane; throttled on software WebGL2)
    const prevRT = engine.renderer.getRenderTarget();
    const reflInterval = (u.profile && u.profile.reflectionFrameInterval) || 1;
    const shouldRenderRefl = (u.frameIndex % reflInterval) === 0;
    u.frameIndex += 1;
    if (shouldRenderRefl) {
      const cam = engine.camera;
      const rc = u.reflectionCamera;
      rc.copy(cam);
      rc.position.set(cam.position.x, -cam.position.y + 0.08, cam.position.z);
      const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
      const target = cam.position.clone().add(lookDir.multiplyScalar(20));
      rc.lookAt(target.x, -target.y + 0.08, target.z);
      rc.updateProjectionMatrix();

      // Hide reflective water meshes during mirror render to avoid self-feedback
      u.showcase.seaMesh.visible = false;
      for (let i = 0; i < u.showcase.puddles.length; i += 1) u.showcase.puddles[i].visible = false;
      const hiddenPools = [];
      engine.scene.traverse((obj) => {
        if (obj.userData && obj.userData.ultraWaterPool && obj.visible) {
          obj.visible = false;
          hiddenPools.push(obj);
        }
      });

      engine.renderer.setRenderTarget(u.reflectionRT);
      engine.renderer.clear();
      engine.renderer.render(engine.scene, rc);

      u.showcase.seaMesh.visible = true;
      for (let i = 0; i < u.showcase.puddles.length; i += 1) u.showcase.puddles[i].visible = true;
      for (let i = 0; i < hiddenPools.length; i += 1) hiddenPools[i].visible = true;
    }

    // 11. Motion Blur calculation from player & camera velocity
    const curYaw = camState ? Number(camState.yaw || 0) : 0;
    const curPitch = camState ? Number(camState.pitch || 0) : 0;
    let camVel = 0;
    if (u.hasLastCam) {
      let dy = curYaw - u.lastCamYaw;
      if (dy > Math.PI) dy -= Math.PI * 2;
      if (dy < -Math.PI) dy += Math.PI * 2;
      const dp = curPitch - u.lastCamPitch;
      camVel = Math.min(2.5, Math.hypot(dy, dp) * 14.0);
    }
    u.lastCamYaw = curYaw;
    u.lastCamPitch = curPitch;
    u.hasLastCam = true;

    const pSpeed = player ? Math.hypot(Number(player.vx || 0), Number(player.vy || 0) * 0.35, Number(player.vz || 0)) : 0;
    const targetBlur = reducedMotion ? 0.0 : Math.min(1.0, Math.max(0.0, (pSpeed - 4.0) / 14.0 + camVel * 0.38));
    u.blurStrength += (targetBlur - u.blurStrength) * 0.22;

    if (u.motionBlur.rt.width !== engine.lastWidth || u.motionBlur.rt.height !== engine.lastHeight) {
      u.motionBlur.rt.setSize(Math.max(256, engine.lastWidth), Math.max(256, engine.lastHeight));
    }

    if (u.blurStrength > 0.008) {
      engine.renderer.setRenderTarget(u.motionBlur.rt);
      engine.renderer.clear();
      engine.renderer.render(engine.scene, engine.camera);
      u.motionBlur.mat.uniforms.uBlurStrength.value = u.blurStrength;
      u.motionBlur.mat.uniforms.uBlurDir.value.set(Math.sin(curYaw) * 0.25, 0.0);
      engine.renderer.setRenderTarget(prevRT);
      engine.renderer.render(u.motionBlur.postScene, u.motionBlur.postCam);
    } else {
      engine.renderer.setRenderTarget(prevRT);
      engine.renderer.render(engine.scene, engine.camera);
    }
    return true;
  }

  function getDiagnostics(engine) {
    const u = engine && engine.ultra ? engine.ultra : null;
    return {
      enabled: ultraRealismEnabled,
      featureCount: FEATURE_LIST.length,
      features: FEATURE_LIST,
      attached: Boolean(u),
      envMoodKey: u ? u.envMoodKey : '',
      hasPlanarReflectionRT: Boolean(u && u.reflectionRT),
      magicalPowderCount: u ? u.magicalPowder.count : 0,
      treeAOCount: u ? u.treeAOs.length : 0,
      roadPuddleCount: u ? u.showcase.puddles.length : 0,
      volumetricBeamCount: u ? (u.showcase.beams.length + u.showcase.lanternBeams.length) : 0,
      motionBlurStrength: u ? Number(u.blurStrength.toFixed(3)) : 0,
      rendererInfo: u && u.profile ? u.profile.rendererStr : '',
      isSoftwareRenderer: Boolean(u && u.profile && u.profile.isSoftware),
      qualityTier: u && u.profile ? u.profile.qualityTier : 'hardware_ultra',
      textureSize: u && u.profile ? u.profile.textureSize : 256,
      reflectionSize: u && u.profile ? u.profile.reflectionSize : 512,
      reflectionFrameInterval: u && u.profile ? u.profile.reflectionFrameInterval : 1,
      zeroExternalCdn: true,
      thirdPersonOnly: true,
      incrementalCogsUsd: '0.000000',
    };
  }

  global.AetherRealism = Object.freeze({
    FEATURE_LIST,
    attachToEngine,
    updateAndRender,
    setEnabled,
    isEnabled,
    getDiagnostics,
  });
})(typeof window !== 'undefined' ? window : globalThis);
