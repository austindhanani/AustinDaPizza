// Bootstrap: renderer, scene, lighting, settings and the app state machine.
import * as THREE from '../lib/three.module.min.js';
import { AVATARS, WEAPONS, GRAPHICS_LEVELS } from './data.js';
import { Save } from './save.js';
import { Arena, HALF } from './arena.js';
import { Effects } from './effects.js';
import { ViewModel } from './viewmodel.js';
import { Controls, isTouch, detectedTouch, applyDevice } from './controls.js';
import { HUD } from './hud.js';
import { Game } from './game.js';
import { UI, toast } from './ui.js';
import { Preview } from './preview.js';
import { themeNow } from './event.js';
import { unlockAudio, setVolumes, playMusic, setMuted } from './audio.js';

const $ = id => document.getElementById(id);
const loadBar = $('loadbar');
const setLoad = (k, msg) => { loadBar.style.width = (k * 100) + '%'; if (msg) $('loadmsg').textContent = msg; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

const bootStart = performance.now();
const MIN_COVER_MS = 2000; // keep the game cover up long enough to be seen

async function boot() {
  Save.load();
  applyDevice(Save.data.settings);
  if (Save.isNew && detectedTouch) { Save.data.settings.graphics = 2; Save.save(); }
  setLoad(0.05, 'Starting engine…');
  await nextFrame();

  const canvas = $('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x1a2240, 60, 160);
  const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 220);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  // Sky dome
  const makeSky = stops => {
    const c = document.createElement('canvas'); c.width = 16; c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    for (const [k, col] of stops) gr.addColorStop(k, col);
    g.fillStyle = gr; g.fillRect(0, 0, 16, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const SKIES = {
    normal: { fog: 0x1a2240, stops: [[0, '#070a1f'], [0.22, '#241a52'], [0.36, '#6a2f8a'], [0.44, '#ff5f8f'], [0.49, '#ffb36b'], [0.53, '#3a2a4a'], [1, '#141020']] },
    // Christmas: snowy winter night with a red and green glow on the horizon
    xmas: { fog: 0x14262e, stops: [[0, '#04081a'], [0.22, '#0c2140'], [0.36, '#14503f'], [0.44, '#c8142a'], [0.49, '#ffc83d'], [0.53, '#173a2a'], [1, '#0c1a14']] },
  };
  const skyTexes = {};
  const skyTex = (skyTexes.normal = makeSky(SKIES.normal.stops));
  // Dome follows the camera and is drawn first, so it never clips against the far plane
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false }));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  // Lights
  scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x4a3a5a, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.position.set(30, 50, 18);
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);
  const sc = sun.shadow.camera;
  sc.left = -HALF - 4; sc.right = HALF + 4; sc.top = HALF + 4; sc.bottom = -HALF - 4; sc.near = 10; sc.far = 120;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.04;
  const fill = new THREE.DirectionalLight(0x8fb8ff, 0.6);
  fill.position.set(-30, 20, -25);
  scene.add(fill);

  setLoad(0.15, 'Building CHAOS ARENA…');
  await nextFrame();
  let theme = themeNow();
  const arena = new Arena(theme);
  scene.add(arena.group);
  // Christmas look while the event runs; switches back the first time it's checked after it ends
  function applyTheme() {
    const t = themeNow();
    if (arena.retheme(t)) scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
    theme = t;
    sky.material.map = skyTexes[t] ||= makeSky(SKIES[t].stops);
    sky.material.needsUpdate = true;
    scene.fog.color.setHex(SKIES[t].fog);
    document.body.classList.toggle('xmas', t === 'xmas');
  }
  applyTheme();
  const effects = new Effects(scene);

  // View-model scene (rendered on top so weapons never clip into walls)
  const vmScene = new THREE.Scene();
  const vmCamera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 10);
  vmScene.add(new THREE.HemisphereLight(0xdde8ff, 0x403040, 1.8));
  const vmKey = new THREE.DirectionalLight(0xffffff, 2.2); vmKey.position.set(1, 2, 1); vmScene.add(vmKey);
  const vmRim = new THREE.DirectionalLight(0x35e7ff, 0.8); vmRim.position.set(-2, 1, -1); vmScene.add(vmRim);
  const viewmodel = new ViewModel(vmScene);

  setLoad(0.3, 'Painting avatars…');
  await nextFrame();
  const preview = new Preview();
  const portraits = {};
  for (let i = 0; i < AVATARS.length; i++) {
    portraits[AVATARS[i].id] = preview.portrait(AVATARS[i]);
    if (i % 5 === 4) { setLoad(0.3 + 0.35 * i / AVATARS.length); await nextFrame(); }
  }
  setLoad(0.65, 'Forging 20 weapons…');
  await nextFrame();
  const weaponIcons = [];
  for (let i = 0; i < WEAPONS.length; i++) {
    weaponIcons.push(preview.weaponIcon(i));
    if (i % 5 === 4) { setLoad(0.65 + 0.3 * i / WEAPONS.length); await nextFrame(); }
  }

  const controls = new Controls(canvas, $('touch'));
  const hud = new HUD(camera, portraits);
  hud.weaponIcons = weaponIcons;
  const game = new Game({ scene, camera, viewmodel, arena, effects, controls, hud });

  let appState = 'menu'; // menu | match | paused | results
  let lastGfx = -1;

  function applySettings() {
    const st = Save.data.settings;
    applyDevice(st);
    const lvl = Math.max(1, Math.min(5, st.graphics));
    const g = GRAPHICS_LEVELS[lvl - 1];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, g.pixelRatio));
    renderer.setSize(innerWidth, innerHeight, false);
    if (lvl !== lastGfx) {
      lastGfx = lvl;
      renderer.shadowMap.enabled = g.shadows;
      renderer.shadowMap.type = lvl >= 4 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
      sun.castShadow = g.shadows;
      if (g.shadows) { sun.shadow.mapSize.set(g.shadowSize, g.shadowSize); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
      arena.decor.visible = g.decor;
      arena.lights.visible = g.lights;
      fill.visible = lvl >= 2;
      effects.setQuality(g.particles, g.lights);
      game.setCharacterShadows(lvl >= 4);
      camera.far = g.far; camera.updateProjectionMatrix();
      scene.fog.near = g.far * 0.35; scene.fog.far = g.far * 0.95;
      scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
    }
    setVolumes(st.sfxVolume, st.musicVolume);
    setMuted(st.muted);
    const mb = $('muteBtn');
    mb.textContent = st.muted ? '🔇' : '🔊';
    mb.classList.toggle('off', st.muted);
    mb.setAttribute('aria-label', st.muted ? 'Turn sound on' : 'Mute all sound');
    mb.title = (st.muted ? 'Turn sound on' : 'Mute all sound') + ' (M)';
    game.sensitivity = st.sensitivity;
    hud.applyCrosshair();
  }

  // Sound button (bottom-right) and M key mute or unmute everything
  const toggleMute = () => { Save.data.settings.muted = !Save.data.settings.muted; Save.save(); unlockAudio(); applySettings(); };
  $('muteBtn').addEventListener('click', e => { e.stopPropagation(); toggleMute(); });
  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyM' || e.repeat || e.target.closest?.('input, select, textarea')) return;
    toggleMute();
  });

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = vmCamera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix(); vmCamera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  const ui = new UI({
    preview, portraits, weaponIcons,
    actions: {
      startMatch() {
        unlockAudio();
        applyTheme();
        game.startMatch({ ranked: Save.data.settings.mode === 'ranked' });
        appState = 'match';
        ui.show(null);
        hud.show(true);
        controls.enabled = true;
        controls.resetTouch();
        $('touch').classList.toggle('hidden', !isTouch);
        controls.lock();
        playMusic('combat');
      },
      resume() {
        if (game.state === 'ended') return;
        game.paused = false;
        appState = 'match';
        ui.show(null);
        controls.enabled = true;
        controls.resetTouch();
        $('touch').classList.toggle('hidden', !isTouch);
        controls.lock();
      },
      abandon() {
        game.abandon();
        toMenu();
      },
      applySettings,
    },
  });

  function pause() {
    if (appState !== 'match' || game.state === 'ended' || game.state === 'idle') return;
    appState = 'paused';
    game.paused = true;
    controls.enabled = false;
    controls.keys.clear();
    controls.mouseDown = false; controls.rightDown = false;
    controls.resetTouch();
    controls.unlock();
    $('touch').classList.add('hidden');
    ui.show('pause');
  }
  controls.onPause = pause;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  // Clicking the game while the pause screen is closed but unlocked re-locks the pointer (handled in Controls)

  function toMenu() {
    appState = 'menu';
    hud.show(false);
    controls.enabled = false;
    controls.unlock();
    $('touch').classList.add('hidden');
    document.body.classList.remove('ranked-match');
    game.startMatch({ demo: true });
    ui.show('menu');
    playMusic('menu');
  }

  game.onEnd = result => {
    appState = 'results';
    hud.show(false);
    controls.enabled = false;
    $('touch').classList.add('hidden');
    ui.show('results', result);
    if (result.bonus) toast(`+${result.bonus} coin win bonus!`);
    playMusic('menu');
  };

  // Results "Main Menu" should restart the demo background
  const origShow = ui.show.bind(ui);
  ui.show = (name, opts) => {
    if (name === 'menu') applyTheme();
    if (name === 'menu' && appState !== 'menu') { appState = 'menu'; hud.show(false); game.startMatch({ demo: true }); playMusic('menu'); }
    if (name === 'pause' || (name === 'settings' && appState === 'paused')) { /* stays paused */ }
    return origShow(name, opts);
  };

  applySettings();
  resize();
  setLoad(1, 'Ready!');
  await nextFrame();
  const wait = MIN_COVER_MS - (performance.now() - bootStart);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  $('loading').classList.add('done'); // fade the cover out
  setTimeout(() => $('loading').classList.add('hidden'), 550);
  toMenu();

  const unlock = () => { unlockAudio(); playMusic(appState === 'match' ? 'combat' : 'menu'); };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });

  // Main loop
  let last = performance.now();
  let fpsAcc = 0, fpsN = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    game.update(dt);
    arena.update(dt, now / 1000);
    sky.position.copy(camera.position);
    renderer.clear();
    renderer.render(scene, camera);
    if (game.player && !game.demo && game.state !== 'idle') {
      renderer.clearDepth();
      renderer.render(vmScene, vmCamera);
    }
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 1) { window.__fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  }
  requestAnimationFrame(frame);

  // Debug/test hook
  window.__20kill = { game, Save, ui, applySettings, renderer, scene, camera };
}

boot().catch(err => {
  console.error(err);
  const m = $('loadmsg');
  if (m) m.textContent = 'Failed to start: ' + err.message + ' — WebGL may be unavailable.';
});
