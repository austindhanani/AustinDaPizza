// Unified keyboard / mouse / touch input. Gameplay code reads `input.move`
// and subscribes to discrete actions (swing, pitch, throw1-4, pause).
const listeners = new Map();
const keys = new Set();

export const input = {
  move: { x: 0, y: 0 }, // x: right, y: forward (camera-relative)
  sprint: false,
  joy: { x: 0, y: 0, active: false },
  on(action, fn) {
    if (!listeners.has(action)) listeners.set(action, new Set());
    listeners.get(action).add(fn);
    return () => listeners.get(action).delete(fn);
  },
  emit(action, data) {
    const set = listeners.get(action);
    if (set) for (const fn of [...set]) fn(data);
  },
  update() {
    let x = 0, y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
    if (this.joy.active) { x = this.joy.x; y = this.joy.y; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    this.move.x = x;
    this.move.y = y;
    this.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || this.touchSprint;
  },
  touchSprint: false,
  reset() {
    keys.clear();
    this.joy.active = false;
    this.touchSprint = false;
  },
};

const isTyping = (e) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName);

window.addEventListener('keydown', (e) => {
  if (isTyping(e)) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Space') input.emit('swing');
  if (e.code === 'Escape' || e.code === 'KeyP') input.emit('pause');
  const n = { Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Numpad1: 1, Numpad2: 2, Numpad3: 3, Numpad4: 4 }[e.code];
  if (n) input.emit('throw', n);
  if (e.code === 'Enter') input.emit('confirm');
  if (e.code === 'KeyS') input.emit('steal');
  if (e.code === 'KeyW') input.emit('mercy');
  if (e.code === 'KeyB') input.emit('bunt');
  if (e.code === 'KeyE') input.emit('cutoff');
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

// Virtual joystick bound to a DOM element.
export function bindJoystick(base, knob) {
  let id = null, cx = 0, cy = 0;
  const R = 50;
  const start = (e) => {
    const t = e.changedTouches ? e.changedTouches[0] : e;
    id = t.identifier ?? 'mouse';
    const r = base.getBoundingClientRect();
    cx = r.left + r.width / 2;
    cy = r.top + r.height / 2;
    input.joy.active = true;
    moveTo(t);
    e.preventDefault();
  };
  const moveTo = (t) => {
    let dx = t.clientX - cx, dy = t.clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    input.joy.x = dx / R;
    input.joy.y = -dy / R;
  };
  const move = (e) => {
    if (id === null) return;
    const list = e.changedTouches ? [...e.changedTouches] : [e];
    const t = list.find((x) => (x.identifier ?? 'mouse') === id);
    if (t) { moveTo(t); e.preventDefault(); }
  };
  const end = (e) => {
    const list = e.changedTouches ? [...e.changedTouches] : [e];
    if (!list.some((x) => (x.identifier ?? 'mouse') === id)) return;
    id = null;
    input.joy.active = false;
    input.joy.x = input.joy.y = 0;
    knob.style.transform = '';
  };
  base.addEventListener('touchstart', start, { passive: false });
  window.addEventListener('touchmove', move, { passive: false });
  window.addEventListener('touchend', end);
  window.addEventListener('touchcancel', end);
}
