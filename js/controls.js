/* AetherLoom v1.0.2 — Build 20261208_1140 | Last Modified: 2026-12-08 11:40 HKT | File: js/controls.js | Author: Kai Lindqvist (17) & Elena Park (16) | Multi-Modal 3rd-Person Input Pipeline (Desktop WASD/Mouse + Mobile Thumbstick + Orbit/Zoom) */
(function (global) {
  'use strict';

  const inputState = {
    forward: 0,
    strafe: 0,
    jumpRequested: false,
    glideToggle: false,
  };

  const pressedKeys = new Set();

  function recomputeKeyboardAxes() {
    let fwd = 0;
    let str = 0;
    if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp')) fwd += 1;
    if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) fwd -= 1;
    if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) str += 1;
    if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft')) str -= 1;
    inputState.forward = fwd;
    inputState.strafe = str;
  }

  function bindInputListeners(callbacks = {}) {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return { ok: true, mode: 'headless' };
    }
    window.addEventListener('keydown', (e) => {
      pressedKeys.add(e.code);
      recomputeKeyboardAxes();
      if (e.code === 'Space') {
        inputState.jumpRequested = true;
        if (typeof callbacks.onJump === 'function') callbacks.onJump();
      } else if (e.code === 'KeyQ' && typeof callbacks.onOrbitStep === 'function') {
        callbacks.onOrbitStep(-1);
      } else if (e.code === 'KeyE' && typeof callbacks.onOrbitStep === 'function') {
        callbacks.onOrbitStep(1);
      } else if ((e.code === 'Equal' || e.code === 'NumpadAdd') && typeof callbacks.onZoomStep === 'function') {
        callbacks.onZoomStep(-1.5);
      } else if ((e.code === 'Minus' || e.code === 'NumpadSubtract') && typeof callbacks.onZoomStep === 'function') {
        callbacks.onZoomStep(1.5);
      }
    });

    window.addEventListener('keyup', (e) => {
      pressedKeys.delete(e.code);
      recomputeKeyboardAxes();
    });

    const stickPad = document.getElementById('alStickMove');
    const stickKnob = document.getElementById('alStickMoveKnob');
    if (stickPad && stickKnob) {
      let dragging = false;
      let stickPointerId = null;
      const updateStick = (clientX, clientY) => {
        const rect = stickPad.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = Math.max(18, rect.width * 0.36);
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        stickKnob.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
        inputState.strafe = Number((dx / maxR).toFixed(2));
        inputState.forward = Number((-dy / maxR).toFixed(2));
      };
      const resetStick = (e) => {
        if (stickPointerId !== null && e && e.pointerId !== undefined && e.pointerId !== stickPointerId) return;
        dragging = false;
        stickPointerId = null;
        stickKnob.style.transform = 'translate(0px, 0px)';
        inputState.strafe = 0;
        inputState.forward = 0;
      };
      stickPad.addEventListener('pointerdown', (e) => {
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        dragging = true;
        stickPointerId = e.pointerId;
        updateStick(e.clientX, e.clientY);
      });
      window.addEventListener('pointermove', (e) => {
        if (dragging && e.pointerId === stickPointerId) updateStick(e.clientX, e.clientY);
      });
      window.addEventListener('pointerup', resetStick);
      window.addEventListener('pointercancel', resetStick);
    }

    return { ok: true, mode: 'interactive' };
  }

  function getInputSnapshot() {
    return Object.assign({}, inputState);
  }

  function consumeJumpRequest() {
    const val = inputState.jumpRequested;
    inputState.jumpRequested = false;
    return val;
  }

  global.AetherControls = Object.freeze({
    bindInputListeners,
    getInputSnapshot,
    consumeJumpRequest,
  });
})(typeof window !== 'undefined' ? window : globalThis);
