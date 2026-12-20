// Unified keyboard + touch (virtual joystick and buttons) + gamepad input.

const KEYMAP = {
  Space: 'jump', KeyE: 'power', ShiftLeft: 'power',
  Escape: 'pause', KeyP: 'pause',
};

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    this.held = new Set();
    this.joy = { x: 0, y: 0, active: false, id: null, cx: 0, cy: 0 };
    this.padPrev = {};
    this.enabled = false;

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT')) return;
      if (!this.keys.has(e.code)) {
        const a = KEYMAP[e.code];
        if (a) this.pressed.add(a);
      }
      this.keys.add(e.code);
      if (this.enabled && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    // Mouse: left click hits, right click serves (only during a match, not on HUD buttons).
    window.addEventListener('mousedown', (e) => {
      if (!this.enabled || e.target.closest('button, #touch-controls')) return;
      if (e.button === 0) this.pressed.add('hit');
      else if (e.button === 2) this.pressed.add('serve');
    });
    window.addEventListener('contextmenu', (e) => { if (this.enabled) e.preventDefault(); });

    // On-screen joystick: pointer events, so it works with fingers, pens and mice.
    const zone = document.getElementById('joy-zone');
    const knob = document.getElementById('joy-knob');
    const base = document.getElementById('joy-base');
    if (zone) {
      const R = 55;
      const setKnob = (dx, dy) => { knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; };
      zone.addEventListener('pointerdown', (e) => {
        if (this.joy.active) return;
        this.joy.id = e.pointerId; this.joy.active = true;
        this.joy.cx = e.clientX; this.joy.cy = e.clientY;
        base.style.left = `${e.clientX}px`; base.style.top = `${e.clientY}px`;
        base.classList.add('active');
        setKnob(0, 0);
        try { zone.setPointerCapture(e.pointerId); } catch (err) { /* capture is optional */ }
        e.preventDefault();
      });
      zone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.joy.id) return;
        let dx = e.clientX - this.joy.cx, dy = e.clientY - this.joy.cy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        this.joy.x = dx / R; this.joy.y = -dy / R;
        setKnob(dx, dy);
        e.preventDefault();
      });
      const end = (e) => {
        if (e.pointerId !== this.joy.id) return;
        this.joy.active = false; this.joy.id = null; this.joy.x = this.joy.y = 0;
        base.classList.remove('active');
        base.style.left = ''; base.style.top = '';
        setKnob(0, 0);
      };
      zone.addEventListener('pointerup', end);
      zone.addEventListener('pointercancel', end);
      zone.addEventListener('lostpointercapture', end);
    }
    document.querySelectorAll('[data-act]').forEach((btn) => {
      const a = btn.dataset.act;
      const down = (e) => { this.pressed.add(a); this.held.add(a); btn.classList.add('down'); e.preventDefault(); };
      const up = () => { this.held.delete(a); btn.classList.remove('down'); };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  _pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && Array.from(pads).find((g) => g);
    if (!p) return null;
    const map = { 0: 'hit', 1: 'serve', 3: 'jump', 5: 'power', 7: 'power', 9: 'pause' };
    for (const [i, a] of Object.entries(map)) {
      const down = p.buttons[i] && p.buttons[i].pressed;
      if (down && !this.padPrev[i]) this.pressed.add(a);
      this.padPrev[i] = down;
    }
    const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
    return { x: dz(p.axes[0] || 0), y: -dz(p.axes[1] || 0) };
  }

  // Movement axes in screen space: x right, y up (forward).
  axes() {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (this.joy.active) { x += this.joy.x; y += this.joy.y; }
    const pad = this._pollPad();
    if (pad) { x += pad.x; y += pad.y; }
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    return { x, y };
  }

  consume(action) {
    if (this.pressed.has(action)) { this.pressed.delete(action); return true; }
    return false;
  }

  clear() { this.pressed.clear(); }
}
