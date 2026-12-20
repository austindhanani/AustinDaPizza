// Keyboard, mouse (pointer lock or drag) and touch input.

export const Input = {
  keys: new Set(),
  mx: 0,
  mz: 0,
  jumpPressed: false,
  jumpHeld: false,
  up: false,
  down: false,
  lookDX: 0,
  lookDY: 0,
  zoom: 0,
  touchActive: false,
  joy: { id: null, ox: 0, oy: 0, x: 0, y: 0 },
  touchJump: false,
  touchUp: false,
  touchDown: false,
  onAction: null, // (name) => void   for pause/fly/respawn/mute
  enabled: false,
  canvas: null,
  locked: false,

  init(canvas) {
    this.canvas = canvas;
    addEventListener('keydown', (e) => {
      if (e.repeat && (e.code === 'Space')) { e.preventDefault(); return; }
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT') return;
      this.keys.add(e.code);
      if (e.code === 'Space') {
        if (this.enabled) e.preventDefault();
        this.jumpPressed = true;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.enabled) e.preventDefault();
      const map = { Escape: 'pause', KeyP: 'pause', KeyF: 'fly', KeyR: 'respawn', KeyM: 'mute' };
      if (map[e.code] && this.onAction) this.onAction(map[e.code]);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    // Mouse look
    canvas.addEventListener('click', () => {
      if (this.enabled && !this.touchActive && canvas.requestPointerLock) {
        try {
          const r = canvas.requestPointerLock();
          if (r && r.catch) r.catch(() => {});
        } catch (e) { /* not supported */ }
      }
    });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (was && !this.locked && this.enabled && this.onAction) this.onAction('lockLost');
    });
    let dragging = false, lx = 0, ly = 0;
    canvas.addEventListener('mousedown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; });
    addEventListener('mouseup', () => (dragging = false));
    addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked) {
        this.lookDX += e.movementX;
        this.lookDY += e.movementY;
      } else if (dragging) {
        this.lookDX += e.clientX - lx;
        this.lookDY += e.clientY - ly;
        lx = e.clientX;
        ly = e.clientY;
      }
    });
    canvas.addEventListener('wheel', (e) => { if (this.enabled) this.zoom += Math.sign(e.deltaY); }, { passive: true });

    // Touch: joystick (left half) + camera drag (right half)
    const look = { id: null, x: 0, y: 0 };
    const joyEl = document.getElementById('joystick');
    const knob = document.getElementById('joy-knob');
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      this.setTouch(true);
      if (e.clientX < innerWidth * 0.45 && this.joy.id === null) {
        this.joy.id = e.pointerId;
        this.joy.ox = e.clientX;
        this.joy.oy = e.clientY;
        this.joy.x = this.joy.y = 0;
        joyEl.style.left = `${e.clientX}px`;
        joyEl.style.top = `${e.clientY}px`;
        joyEl.classList.add('active');
        knob.style.transform = 'translate(-50%, -50%)';
      } else if (look.id === null) {
        look.id = e.pointerId;
        look.x = e.clientX;
        look.y = e.clientY;
      }
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch') return;
      if (e.pointerId === this.joy.id) {
        const R = 55;
        let dx = e.clientX - this.joy.ox, dy = e.clientY - this.joy.oy;
        const l = Math.hypot(dx, dy);
        if (l > R) { dx *= R / l; dy *= R / l; }
        this.joy.x = dx / R;
        this.joy.y = dy / R;
        knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      } else if (e.pointerId === look.id) {
        this.lookDX += (e.clientX - look.x) * 1.6;
        this.lookDY += (e.clientY - look.y) * 1.6;
        look.x = e.clientX;
        look.y = e.clientY;
      }
    });
    const end = (e) => {
      if (e.pointerId === this.joy.id) {
        this.joy.id = null;
        this.joy.x = this.joy.y = 0;
        joyEl.classList.remove('active');
        knob.style.transform = 'translate(-50%, -50%)';
      }
      if (e.pointerId === look.id) look.id = null;
    };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);

    const hold = (id, prop, onDown) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.setTouch(e.pointerType === 'touch' || this.touchActive);
        if (prop) this[prop] = true;
        if (onDown) onDown();
        el.classList.add('pressed');
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      });
      const up = () => { if (prop) this[prop] = false; el.classList.remove('pressed'); };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    };
    hold('btn-jump', 'touchJump', () => (this.jumpPressed = true));
    hold('btn-up', 'touchUp');
    hold('btn-down', 'touchDown');
    hold('btn-fly', null, () => this.onAction && this.onAction('fly'));

    if (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) this.setTouch(true);
  },

  setTouch(on) {
    if (this.touchActive === on) return;
    this.touchActive = on;
    document.body.classList.toggle('touch', on);
  },

  /** Read the current movement state. */
  poll() {
    const k = this.keys;
    let x = 0, z = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) z += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) z -= 1;
    if (this.joy.id !== null) {
      const dead = 0.12;
      const l = Math.hypot(this.joy.x, this.joy.y);
      if (l > dead) {
        const s = Math.min(1, (l - dead) / (1 - dead)) / l;
        x += this.joy.x * s;
        z += -this.joy.y * s;
      }
    }
    this.mx = Math.max(-1, Math.min(1, x));
    this.mz = Math.max(-1, Math.min(1, z));
    this.jumpHeld = k.has('Space') || this.touchJump;
    this.up = this.touchUp || k.has('Space');
    this.down = this.touchDown || k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyC') || k.has('ControlLeft');
    let camKeys = 0;
    if (k.has('KeyQ')) camKeys -= 1;
    if (k.has('KeyE')) camKeys += 1;
    return camKeys;
  },

  consume() {
    const j = this.jumpPressed;
    this.jumpPressed = false;
    const lx = this.lookDX, ly = this.lookDY, zm = this.zoom;
    this.lookDX = this.lookDY = this.zoom = 0;
    return { jump: j, lx, ly, zoom: zm };
  },

  releaseLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  },
};
