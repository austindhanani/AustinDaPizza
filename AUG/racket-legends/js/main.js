// Bootstrap: renderer, main loop, and switching between the menu backdrop and matches.
import * as THREE from '../vendor/three.module.min.js';
import { save } from './save.js';
import { AudioFX } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Game } from './game.js';
import { MenuScene, renderThumbnails } from './menu.js';

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const params = new URLSearchParams(location.search);
const audio = new AudioFX(save.settings);
const input = new Input();

const app = {
  mode: 'menu',
  audio,
  startMatch(cfg) {
    audio.unlock();
    app.mode = 'game';
    app.game.start(cfg);
    app.game.resize(window.innerWidth, window.innerHeight);
  },
  quitMatch() {
    app.game.stop();
    app.mode = 'menu';
    app.ui.show('menu');
    audio.playMusic('menu');
  },
  applySettings(rebuild = false) {
    const q = save.settings.quality;
    const dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio(q === 'high' ? Math.min(dpr, 2) : q === 'medium' ? Math.min(dpr, 1.5) : Math.min(dpr, 1));
    renderer.shadowMap.enabled = save.settings.shadows && q !== 'low';
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    audio.applyVolumes();
    if (rebuild && app.menu) {
      app.menu.build();
      app.menu.resize(window.innerWidth, window.innerHeight);
      // Material programs must recompile when the shadow setting flips.
      renderer.shadowMap.needsUpdate = true;
    }
  },
};

app.applySettings();
app.menu = new MenuScene(renderer, save);
app.ui = new UI(app);
app.game = new Game(renderer, audio, input, app.ui, save);
app.game.autoplay = params.has('autoplay');
app.game.timeScale = parseFloat(params.get('speed') || '1') || 1;
window.__RL = app;

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  app.menu.resize(w, h);
  app.game.resize(w, h);
  document.body.classList.toggle('portrait', h > w);
}
window.addEventListener('resize', resize);
resize();

const unlock = () => {
  audio.unlock();
  audio.playMusic(app.mode === 'game' ? 'game' : 'menu');
};
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && app.mode === 'game' && app.game.active && !app.game.paused) app.game.togglePause(true);
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (app.mode === 'game' && app.game.active) app.game.update(dt);
  else app.menu.update(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Render shop thumbnails after the first frame, then reveal the menu.
// The loading art stays up for at least 2.5 s, then fades into the menu.
const bootStart = performance.now();
setTimeout(() => {
  try { app.ui.setThumbs(renderThumbnails()); } catch (e) { console.warn('Thumbnail render failed', e); }
  app.ui.show('menu');
  const loading = document.getElementById('loading');
  const hide = () => {
    loading.classList.add('fading');
    setTimeout(() => loading.classList.remove('show'), 500);
  };
  setTimeout(hide, params.has('mode') ? 0 : Math.max(0, 2500 - (performance.now() - bootStart)));
  if (params.has('mode')) {
    app.startMatch({
      teamSize: parseInt(params.get('mode'), 10) || 1,
      difficulty: params.get('diff') || save.settings.difficulty,
      matchLength: params.get('len') || save.settings.matchLength,
    });
  }
}, 60);
