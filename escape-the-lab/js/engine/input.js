import { loadJSON, saveJSON } from '../systems/save.js';

const KEYMAP = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['ArrowUp', 'KeyW', 'Space'],
  up: ['KeyE'],
  down: ['KeyQ'],
  dance: ['KeyS'],
  respawn: ['KeyR'],
  pause: ['Escape'],
};

class Input {
  constructor() {
    this.state = { left: false, right: false, jump: false, up: false, down: false, dance: false, respawn: false, pause: false };
    this.jumpPressedEdge = false;
    this.dancePressedEdge = false;
    this._down = new Set();
    window.addEventListener('keydown', (e) => this._onKey(e, true));
    window.addEventListener('keyup', (e) => this._onKey(e, false));
    window.addEventListener('blur', () => this._clear());
    this._touch = { left: false, right: false, jump: false };
  }

  _onKey(e, isDown) {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return; // let text fields (e.g. agent name) type normally
    if (KEYMAP.jump.includes(e.code) && isDown) {
      if (!this._down.has(e.code)) this.jumpPressedEdge = true;
    }
    if (KEYMAP.dance.includes(e.code) && isDown) {
      if (!this._down.has(e.code)) this.dancePressedEdge = true;
    }
    if (isDown) this._down.add(e.code); else this._down.delete(e.code);
    for (const [action, codes] of Object.entries(KEYMAP)) {
      if (codes.includes(e.code)) {
        this.state[action] = isDown;
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }
      }
    }
  }

  _clear() {
    this._down.clear();
    for (const k of Object.keys(this.state)) this.state[k] = false;
  }

  setTouch(action, isDown) {
    this._touch[action] = isDown;
    if (action === 'jump' && isDown) this.jumpPressedEdge = true;
  }

  get left() { return this.state.left || this._touch.left; }
  get right() { return this.state.right || this._touch.right; }
  get jumpHeld() { return this.state.jump || this._touch.jump; }
  get up() { return this.state.up || this._touch.up; }
  get down() { return this.state.down || this._touch.down; }
  get respawn() { return this.state.respawn; }
  get pause() { return this.state.pause; }

  consumeJumpEdge() {
    const v = this.jumpPressedEdge;
    this.jumpPressedEdge = false;
    return v;
  }

  consumeDanceEdge() {
    const v = this.dancePressedEdge;
    this.dancePressedEdge = false;
    return v;
  }

  consumeRespawn() {
    const v = this.state.respawn;
    this.state.respawn = false;
    return v;
  }

  consumePause() {
    const v = this.state.pause;
    this.state.pause = false;
    return v;
  }
}

export const input = new Input();

export function initTouchControls() {
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  const el = document.getElementById('touch-controls');
  const toggleBtn = document.getElementById('mobile-toggle-btn');

  const applyVisible = (on) => {
    el.classList.toggle('hidden', !on);
    toggleBtn.classList.toggle('on', on);
  };

  let on = loadJSON('touchControlsOn', null);
  if (on === null) on = isTouch; // default: auto-enable on touch devices
  applyVisible(on);

  toggleBtn.addEventListener('click', () => {
    on = !on;
    saveJSON('touchControlsOn', on);
    applyVisible(on);
  });

  const bind = (id, action) => {
    const btn = document.getElementById(id);
    const onPress = (e) => { e.preventDefault(); input.setTouch(action, true); };
    const onRelease = (e) => { e.preventDefault(); input.setTouch(action, false); };
    btn.addEventListener('touchstart', onPress, { passive: false });
    btn.addEventListener('touchend', onRelease, { passive: false });
    btn.addEventListener('touchcancel', onRelease, { passive: false });
    btn.addEventListener('mousedown', onPress);
    btn.addEventListener('mouseup', onRelease);
    btn.addEventListener('mouseleave', onRelease);
  };
  bind('touch-left', 'left');
  bind('touch-right', 'right');
  bind('touch-jump', 'jump');
  bind('touch-fly-up', 'up');
  bind('touch-fly-down', 'down');

  const danceBtn = document.getElementById('touch-dance');
  danceBtn.addEventListener('touchstart', (e) => { e.preventDefault(); input.dancePressedEdge = true; }, { passive: false });
  danceBtn.addEventListener('click', () => { input.dancePressedEdge = true; });

  const pauseBtn = document.getElementById('touch-pause');
  const triggerPause = (e) => { e.preventDefault(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); };
  pauseBtn.addEventListener('touchstart', triggerPause, { passive: false });
  pauseBtn.addEventListener('click', triggerPause);
}
