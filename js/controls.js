/* AetherLoom v1.5.1 — Build 20261229_2345 | Last Modified: 2026-12-29 23:45 HKT | File: js/controls.js | Author: Kai Lindqvist (17) & Elena Park (16) | AL-123-02 & AL-123-04: Zero-Dead-Input Keyboard Manager (window.blur flush, preventDefault scroll guard) & >=112x112px Touch-Safe Mobile Thumbstick */
(function (global) {
  'use strict';

  const STICK_DEADZONE = 0.08;

  const inputState = {
    forward: 0,
    strafe: 0,
    sprint: false,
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
    inputState.sprint = pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight');
  }

  function flushStuckKeys() {
    pressedKeys.clear();
    inputState.forward = 0;
    inputState.strafe = 0;
    inputState.sprint = false;
    inputState.jumpRequested = false;
  }

  function applyDeadzone(val) {
    const n = Number(val || 0);
    if (Math.abs(n) < STICK_DEADZONE) return 0;
    const sign = n < 0 ? -1 : 1;
    return Number((sign * ((Math.abs(n) - STICK_DEADZONE) / (1 - STICK_DEADZONE))).toFixed(2));
  }

  function bindInputListeners(callbacks = {}) {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return { ok: true, mode: 'headless', deadzone: STICK_DEADZONE };
    }
    const scrollBlockCodes = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    window.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
      if (scrollBlockCodes.has(e.code) && typeof e.preventDefault === 'function') {
        e.preventDefault();
      }
      pressedKeys.add(e.code);
      recomputeKeyboardAxes();
      if (e.code === 'Space') {
        inputState.jumpRequested = true;
        if (typeof callbacks.onJump === 'function') callbacks.onJump();
      } else if ((e.code === 'KeyF' || e.code === 'KeyE') && typeof callbacks.onInteract === 'function') {
        callbacks.onInteract();
      } else if (e.code === 'KeyR' && typeof callbacks.onResetCamera === 'function') {
        callbacks.onResetCamera();
      } else if (e.code === 'KeyQ' && typeof callbacks.onOrbitStep === 'function') {
        callbacks.onOrbitStep(-1);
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

    // AL-123-02: Flush stuck key-state buffers immediately on window blur / tab switch
    window.addEventListener('blur', flushStuckKeys);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) flushStuckKeys();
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
        const maxR = Math.max(24, rect.width * 0.36);
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        stickKnob.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
        inputState.strafe = applyDeadzone(dx / maxR);
        inputState.forward = applyDeadzone(-dy / maxR);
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
        if (typeof e.preventDefault === 'function') e.preventDefault();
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

    return { ok: true, mode: 'interactive', deadzone: STICK_DEADZONE };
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
    STICK_DEADZONE,
    applyDeadzone,
    flushStuckKeys,
    bindInputListeners,
    getInputSnapshot,
    consumeJumpRequest,
  });
})(typeof window !== 'undefined' ? window : globalThis);
