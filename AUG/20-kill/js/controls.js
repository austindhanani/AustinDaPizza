// Input: keyboard + mouse (pointer lock) on computers, virtual joystick + buttons on touch devices.
// What this device looks like on its own
export const detectedTouch = (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && window.matchMedia('(pointer: coarse)').matches;

// Device setting (Settings > DEVICE). Basic: computer | auto | mobile (default auto).
// Advanced (optional, overrides basic): computer | phone | tablet | bigtablet | smallcomputer.
export const BASIC_DEVICES = [['computer', 'COMPUTER'], ['auto', 'AUTO'], ['mobile', 'MOBILE']];
export const ADVANCED_DEVICES = [['computer', 'COMPUTER'], ['phone', 'PHONE'], ['tablet', 'TABLET'], ['bigtablet', 'BIG TABLET'], ['smallcomputer', 'SMALL COMPUTER']];
const TOUCH_KINDS = ['mobile', 'phone', 'tablet', 'bigtablet'];
export let isTouch = detectedTouch; // touch controls in use (live: follows the setting)
export let deviceKind = detectedTouch ? 'mobile' : 'computer';
let autoDetected = true;
export function applyDevice(st) {
  const adv = ADVANCED_DEVICES.some(([k]) => k === st.deviceAdvanced) ? st.deviceAdvanced : '';
  const basic = BASIC_DEVICES.some(([k]) => k === st.device) ? st.device : 'auto';
  autoDetected = !adv && basic === 'auto';
  deviceKind = adv || (basic === 'auto' ? (detectedTouch ? 'mobile' : 'computer') : basic);
  isTouch = TOUCH_KINDS.includes(deviceKind);
  document.body.classList.toggle('touch', isTouch);
  document.body.dataset.device = deviceKind;
}
// Auto shoot only works when the device is set to AUTO (no advanced choice) and it detects a touch device
export const autoShootAllowed = () => autoDetected && detectedTouch;

export class Controls {
  constructor(canvas, touchRoot) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseDown = false;
    this.rightDown = false;
    this.lookDX = 0; this.lookDY = 0;
    this.pressedQueue = new Set();
    this.enabled = false;
    this.onPause = null;
    this.locked = false;
    this.touch = { moveId: null, moveX: 0, moveY: 0, ox: 0, oy: 0, lookId: null, lx: 0, ly: 0, fire: false, sprint: false, ads: false };

    window.addEventListener('keydown', e => {
      if (!this.enabled) return;
      if (e.code === 'Escape') return; // handled by pointerlockchange / pause
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressedQueue.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', e => {
      this.keys.delete(e.code);
      if (e.code === 'Escape' && this.enabled && !isTouch && !this.locked) this.onPause?.();
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; this.rightDown = false; });
    canvas.addEventListener('mousedown', e => {
      if (!this.enabled || isTouch) return;
      if (!this.locked && !this.fallback) { this.lock(); return; }
      if (e.button === 0) { this.mouseDown = true; this.pressedQueue.add('Mouse0'); }
      if (e.button === 2) this.rightDown = true;
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) this.rightDown = false;
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('mousemove', e => {
      if (!this.enabled || !(this.locked || this.fallback)) return;
      // ignore spurious huge jumps some browsers emit on lock
      if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
      this.lookDX += e.movementX; this.lookDY += e.movementY;
    });
    // If the host refuses pointer lock, fall back to plain mouse-move look
    document.addEventListener('pointerlockerror', () => { this.fallback = true; });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (was && !this.locked && this.enabled) { this.mouseDown = false; this.onPause?.(); }
    });

    if (touchRoot) this.setupTouch(touchRoot);
  }

  lock() {
    if (isTouch) return;
    try {
      const p = this.canvas.requestPointerLock?.({ unadjustedMovement: true });
      if (p && p.catch) p.catch(() => { try { this.canvas.requestPointerLock(); } catch { this.fallback = true; } });
    } catch { this.fallback = true; }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  setupTouch(root) {
    const stick = root.querySelector('.stick');
    const knob = root.querySelector('.knob');
    const t = this.touch;
    const btn = (sel, down, up) => {
      const el = root.querySelector(sel);
      el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); down(); }, { passive: false });
      const end = e => { e.preventDefault(); el.classList.remove('down'); up && up(); };
      el.addEventListener('touchend', end, { passive: false });
      el.addEventListener('touchcancel', end, { passive: false });
    };
    btn('.t-fire', () => { t.fire = true; this.pressedQueue.add('Mouse0'); }, () => { t.fire = false; });
    btn('.t-jump', () => this.pressedQueue.add('Space'));
    btn('.t-reload', () => this.pressedQueue.add('KeyR'));
    btn('.t-crouch', () => this.pressedQueue.add('KeyC'));
    btn('.t-sprint', () => { t.sprint = !t.sprint; root.querySelector('.t-sprint').classList.toggle('on', t.sprint); });
    btn('.t-ads', () => { t.ads = !t.ads; root.querySelector('.t-ads').classList.toggle('on', t.ads); });
    btn('.t-pause', () => this.onPause?.());

    const area = root.querySelector('.t-area');
    area.addEventListener('touchstart', e => {
      e.preventDefault();
      for (const tc of e.changedTouches) {
        if (tc.clientX < window.innerWidth * 0.42 && t.moveId === null) {
          t.moveId = tc.identifier; t.ox = tc.clientX; t.oy = tc.clientY; t.moveX = t.moveY = 0;
          const half = stick.offsetWidth / 2; // joystick size scales with the screen
          stick.style.left = (tc.clientX - half) + 'px'; stick.style.top = (tc.clientY - half) + 'px'; stick.style.bottom = 'auto';
          stick.classList.add('active');
        } else if (t.lookId === null) {
          t.lookId = tc.identifier; t.lx = tc.clientX; t.ly = tc.clientY;
        }
      }
    }, { passive: false });
    area.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const tc of e.changedTouches) {
        if (tc.identifier === t.moveId) {
          let dx = tc.clientX - t.ox, dy = tc.clientY - t.oy;
          const d = Math.hypot(dx, dy), max = stick.offsetWidth * 0.42;
          if (d > max) { dx = dx / d * max; dy = dy / d * max; }
          t.moveX = dx / max; t.moveY = dy / max;
          knob.style.transform = `translate(${dx}px, ${dy}px)`;
        } else if (tc.identifier === t.lookId) {
          this.lookDX += (tc.clientX - t.lx) * 2.2; this.lookDY += (tc.clientY - t.ly) * 2.2;
          t.lx = tc.clientX; t.ly = tc.clientY;
        }
      }
    }, { passive: false });
    const end = e => {
      for (const tc of e.changedTouches) {
        if (tc.identifier === t.moveId) { t.moveId = null; t.moveX = t.moveY = 0; knob.style.transform = ''; stick.classList.remove('active'); }
        if (tc.identifier === t.lookId) t.lookId = null;
      }
    };
    area.addEventListener('touchend', end);
    area.addEventListener('touchcancel', end);
    // Fire button doubles as a look pad while held
    const fire = root.querySelector('.t-fire');
    let fid = null, fx = 0, fy = 0;
    fire.addEventListener('touchstart', e => { const tc = e.changedTouches[0]; fid = tc.identifier; fx = tc.clientX; fy = tc.clientY; });
    fire.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const tc of e.changedTouches) if (tc.identifier === fid) { this.lookDX += (tc.clientX - fx) * 2.2; this.lookDY += (tc.clientY - fy) * 2.2; fx = tc.clientX; fy = tc.clientY; }
    }, { passive: false });
  }

  resetTouch() {
    const t = this.touch;
    t.fire = false; t.moveId = null; t.lookId = null; t.moveX = t.moveY = 0;
  }

  // Build an input snapshot for this frame
  read() {
    const k = this.keys, t = this.touch;
    let mx = 0, mz = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) mz += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) mz -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) mx += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) mx -= 1;
    if (isTouch) { mx += t.moveX; mz -= t.moveY; }
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    const q = this.pressedQueue;
    const inp = {
      mx, mz,
      sprint: k.has('ShiftLeft') || k.has('ShiftRight') || t.sprint,
      jump: q.has('Space') || k.has('Space'),
      crouch: k.has('KeyC') || k.has('ControlLeft') || this.crouchToggle,
      fire: this.mouseDown || t.fire,
      firePressed: q.has('Mouse0'),
      reload: q.has('KeyR'),
      ads: this.rightDown || t.ads,
      lookDX: this.lookDX, lookDY: this.lookDY,
    };
    if (isTouch && q.has('KeyC')) this.crouchToggle = !this.crouchToggle;
    q.clear();
    this.lookDX = 0; this.lookDY = 0;
    return inp;
  }
}
