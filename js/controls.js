/* AetherLoom v1.0.0 — Build 20261207_1140 | Last Modified: 2026-12-07 11:40 HKT | File: js/controls.js | Author: Kai Lindqvist (17) & Elena Park (16) | Multi-Modal Input Pipeline (Desktop WASD/Mouse + Mobile Dual-Thumbstick + VR Hooks) */
(function (global) {
  'use strict';

  const inputState = {
    forward: 0,
    strafe: 0,
    jumpRequested: false,
    glideToggle: false,
    turnDelta: 0,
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
      } else if (e.code === 'KeyQ' && typeof callbacks.onSnapTurn === 'function') {
        callbacks.onSnapTurn(-1);
      } else if (e.code === 'KeyE' && typeof callbacks.onSnapTurn === 'function') {
        callbacks.onSnapTurn(1);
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
      const resetStick = () => {
        dragging = false;
        stickKnob.style.transform = 'translate(0px, 0px)';
        inputState.strafe = 0;
        inputState.forward = 0;
      };
      stickPad.addEventListener('pointerdown', (e) => {
        dragging = true;
        updateStick(e.clientX, e.clientY);
      });
      window.addEventListener('pointermove', (e) => {
        if (dragging) updateStick(e.clientX, e.clientY);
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
