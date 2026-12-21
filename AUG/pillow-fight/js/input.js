/* Input: rebindable keyboard + multi-touch buttons feeding one action state. */
PF.Input = (function () {
  const ACTIONS = ['left', 'right', 'jump', 'swing', 'ability', 'quick2', 'quick3', 'slot1', 'slot2', 'slot3', 'pause'];
  const held = {}, pressed = {};
  const touchHeld = {};
  let captureCb = null;   // for key rebinding

  ACTIONS.forEach((a) => { held[a] = false; pressed[a] = false; touchHeld[a] = 0; });

  function actionForCode(code) {
    const b = PF.Save.data.settings.bindings;
    for (const k in b) if (b[k] === code) return k;
    if (code === 'Digit1' || code === 'Numpad1') return 'slot1';
    if (code === 'Digit2' || code === 'Numpad2') return 'slot2';
    if (code === 'Digit3' || code === 'Numpad3') return 'slot3';
    if (code === 'Escape' || code === 'KeyP') return 'pause';
    return null;
  }

  function onKeyDown(e) {
    PF.Audio.unlock();
    if (captureCb) { e.preventDefault(); const cb = captureCb; captureCb = null; cb(e.code); return; }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const a = actionForCode(e.code);
    if (!a) return;
    if (PF.Game && PF.Game.active) e.preventDefault();
    if (!held[a]) pressed[a] = true;
    held[a] = true;
  }
  function onKeyUp(e) {
    const a = actionForCode(e.code);
    if (a) held[a] = touchHeld[a] > 0;
  }

  function press(a) { if (!held[a]) pressed[a] = true; touchHeld[a]++; held[a] = true; }
  function release(a) { touchHeld[a] = Math.max(0, touchHeld[a] - 1); if (touchHeld[a] === 0) held[a] = false; }

  function bindTouchButton(el, action) {
    const active = new Set();
    const down = (e) => {
      e.preventDefault(); PF.Audio.unlock();
      if (active.has(e.pointerId)) return;
      active.add(e.pointerId);
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      el.classList.add('pressed'); press(action);
    };
    const up = (e) => {
      if (!active.has(e.pointerId)) return;
      active.delete(e.pointerId);
      if (active.size === 0) el.classList.remove('pressed');
      release(action);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function consume(a) { const v = pressed[a]; pressed[a] = false; return v; }
  function clearAll() {
    ACTIONS.forEach((a) => { pressed[a] = false; held[a] = false; touchHeld[a] = 0; });
    document.querySelectorAll('.tbtn.pressed').forEach((b) => b.classList.remove('pressed'));
  }
  function captureNextKey(cb) { captureCb = cb; }
  function cancelCapture() { captureCb = null; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearAll);
  window.addEventListener('pointerdown', () => PF.Audio.unlock(), { capture: true });

  return { held, pressed, consume, clearAll, bindTouchButton, captureNextKey, cancelCapture, press, release };
})();
