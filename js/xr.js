/* AetherLoom v1.0.0 — Build 20261207_1140 | Last Modified: 2026-12-07 11:40 HKT | File: js/xr.js | Author: Priya Nair (18) & Victor Lin (03) | Native WebXR VR Session Manager & VR Motion-Sickness Comfort Guard */
(function (global) {
  'use strict';

  let activeXrSession = null;
  let xrSupported = false;

  async function checkWebXrSupport() {
    if (typeof navigator !== 'undefined' && navigator.xr && typeof navigator.xr.isSessionSupported === 'function') {
      try {
        xrSupported = await navigator.xr.isSessionSupported('immersive-vr');
        return { ok: true, supported: xrSupported, mode: 'immersive-vr' };
      } catch (_e) {
        xrSupported = false;
      }
    }
    return { ok: true, supported: false, mode: 'desktop_mobile_fallback' };
  }

  async function requestVrSession() {
    const check = await checkWebXrSupport();
    if (!check.supported || typeof navigator === 'undefined' || !navigator.xr) {
      return {
        ok: false,
        reason: 'WEBXR_HEADSET_NOT_DETECTED',
        message: '🥽 No WebXR VR headset detected — playing in Desktop/Mobile 3D parity mode.',
      };
    }
    try {
      activeXrSession = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor'],
      });
      activeXrSession.addEventListener('end', () => {
        activeXrSession = null;
      });
      return { ok: true, inVr: true, message: '🥽 Entered WebXR Immersive VR Session!' };
    } catch (_err) {
      return {
        ok: false,
        reason: 'WEBXR_SESSION_DECLINED',
        message: '🥽 WebXR session cancelled — staying in 3D view.',
      };
    }
  }

  function getSnapTurnRadians(snapTurnMode = '30deg') {
    if (snapTurnMode === '45deg') return Math.PI / 4;
    if (snapTurnMode === 'smooth') return 0.12;
    return Math.PI / 6;
  }

  function computeComfortVignetteActive(comfortCfg, isMovingFast = false, justTurned = false) {
    if (!comfortCfg || !comfortCfg.vignetteEnabled) return false;
    return Boolean(isMovingFast || justTurned);
  }

  global.AetherXR = Object.freeze({
    checkWebXrSupport,
    requestVrSession,
    getSnapTurnRadians,
    computeComfortVignetteActive,
    isInVr: () => Boolean(activeXrSession),
  });
})(typeof window !== 'undefined' ? window : globalThis);
