// FUN PARKOUR — main game loop, camera, UI and progression.
import * as THREE from 'three';
import { STAGES, SKINS, ABILITIES, CHECKPOINTS_PER_STAGE, PHYS } from './config.js';
import { Save, GameClock, skinAvailability, isChristmas } from './save.js';
import { SFX, unlockAudio, setMuted, startMusic, setMusic } from './audio.js';
import { makeCharacter, animateCharacter } from './characters.js';
import { World } from './world.js';
import { buildStage, buildShowcase } from './stages.js';
import { Player } from './player.js';
import { Effects } from './effects.js';
import { Input } from './input.js';

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2;
const ABIL = Object.fromEntries(ABILITIES.map((a) => [a.id, a]));
const SKIN = Object.fromEntries(SKINS.map((s) => [s.id, s]));

Save.load();

// ── Renderer / scene ─────────────────────────────────────────
const canvas = $('game');
const isCoarse = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isCoarse || devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isCoarse ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1600);

const skyMat = new THREE.ShaderMaterial({
  uniforms: { top: { value: new THREE.Color('#3fa9f5') }, bottom: { value: new THREE.Color('#d6f1ff') } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.4+0.25,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.8)),1.0);\n#include <colorspace_fragment>\n}',
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), skyMat);
sky.renderOrder = -1;
scene.add(sky);
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(40, 32), new THREE.MeshBasicMaterial({ color: '#fff6d5', fog: false, transparent: true, opacity: 0.9 }));
scene.add(sunDisc);

const hemi = new THREE.HemisphereLight('#cfe8ff', '#6aa84f', 1.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff4e0', 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(isCoarse ? 1024 : 2048, isCoarse ? 1024 : 2048);
const sc = sun.shadow.camera;
sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 160;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const SUN_OFF = new THREE.Vector3(30, 55, 25);

const effects = new Effects(scene);
const player = new Player();
let world = null;
let theme = null;
let char = null;

function applyTheme(th) {
  skyMat.uniforms.top.value.set(th.sky[0]);
  skyMat.uniforms.bottom.value.set(th.sky[1]);
  scene.fog = new THREE.Fog(th.fog[0], th.fog[1], th.fog[2]);
  hemi.color.set(th.hemi[0]);
  hemi.groundColor.set(th.hemi[1]);
  hemi.intensity = th.hemi[2];
  sun.color.set(th.sun[0]);
  sun.intensity = th.sun[1];
  sunDisc.material.color.set(th.sun[0]);
  document.body.style.background = th.sky[1];
  document.querySelector('meta[name="theme-color"]').content = th.sky[0];
}

function setWorld(builder) {
  if (world) world.dispose();
  effects.clear();
  world = new World(scene);
  theme = builder(world);
  applyTheme(theme);
}

function ensureChar() {
  if (char && char.skinId === Save.data.skin) return char;
  if (char) scene.remove(char.root);
  char = makeCharacter(Save.data.skin);
  scene.add(char.root);
  return char;
}

// ── Game state ───────────────────────────────────────────────
const G = {
  mode: 'loading', // loading | menu | playing | paused | complete
  stage: 1,
  cpIndex: 0,
  runCoins: 0,
  runCpCoins: 0,
  runBonus: 0,
  newCps: 0,
  deaths: 0,
  time: 0,
  dying: 0,
  completed: false,
  completeTimer: 0,
  fireworkTimer: 0,
  camYaw: 0,
  camPitch: 0.38,
  camDist: 9,
  camTarget: new THREE.Vector3(),
  lastLook: 0,
  wrongToast: 0,
  pauseToggle: 0,
  shopReturn: 'menu',
  shopTab: 'skins',
  screen: null,
  menuSpin: 0,
};

// ── Screens ──────────────────────────────────────────────────
const MENU_SCREENS = new Set(['menu', 'stages', 'shop', 'wardrobe', 'abilities', 'settings', 'continue', 'confirm', 'codes']);

function show(id) {
  document.querySelectorAll('.screen:not(#loading)').forEach((s) => s.classList.remove('show'));
  G.screen = id;
  if (id) $(id).classList.add('show');
  const menuBar = id && MENU_SCREENS.has(id);
  $('menubar').classList.toggle('hidden', !menuBar);
  refreshCoins();
}

function go(target) {
  SFX.click();
  if (target === 'menu') return enterMenu();
  if (target === 'stages') { renderStages(); return show('stages'); }
  if (target === 'shop') return openShop(G.shopTab, G.screen === 'pause' ? 'pause' : G.screen || 'menu');
  if (target === 'wardrobe') { renderWardrobe(); return show('wardrobe'); }
  if (target === 'abilities') { renderAbilities(); return show('abilities'); }
  if (target === 'codes') {
    $('code-input').value = '';
    $('code-msg').textContent = '';
    $('code-msg').className = 'code-msg';
    return show('codes');
  }
  if (target === 'settings') { renderSettings(); G.settingsReturn = G.screen; return show('settings'); }
}
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));

function enterMenu() {
  Input.enabled = false;
  Input.releaseLock();
  $('hud').classList.add('hidden');
  $('touch-ui').classList.add('hidden');
  document.body.classList.remove('playing');
  const christmas = isChristmas();
  document.body.classList.toggle('christmas', christmas);
  if (G.mode !== 'menu' || !world || !world.isShowcase || world.christmas !== christmas) {
    setWorld((w) => buildShowcase(w, { christmas }));
    world.isShowcase = true;
    world.christmas = christmas;
    world.checkpoints[0].activate();
  }
  G.mode = 'menu';
  ensureChar();
  player.reset(new THREE.Vector3(0, 0.02, 0));
  char.root.position.set(0, 0.02, 0);
  char.root.visible = true;
  $('menu-skin-name').textContent = SKIN[Save.data.skin].name;
  const done = Save.data.completed.length;
  $('menu-progress').textContent = done >= STAGES.length ? '🏆 All 10 stages escaped!' : `Stages cleared: ${done}/10`;
  show('menu');
}

// ── Toasts & floaters ────────────────────────────────────────
function toast(msg, kind = '') {
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.textContent = msg;
  $('toasts').appendChild(t);
  setTimeout(() => t.remove(), 2700);
  while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
}

const tmpV = new THREE.Vector3();
function floater(text, worldPos, big = false) {
  tmpV.copy(worldPos).project(camera);
  const el = document.createElement('div');
  el.className = `floater${big ? ' big' : ''}`;
  el.innerHTML = `<span class="coin-icon"></span>${text}`;
  el.style.left = `${((tmpV.x + 1) / 2) * innerWidth}px`;
  el.style.top = `${((1 - tmpV.y) / 2) * innerHeight}px`;
  $('floaters').appendChild(el);
  setTimeout(() => el.remove(), 1400);
}

function refreshCoins(bump = false) {
  for (const id of ['menu-coins', 'hud-coins']) {
    $(id).textContent = Save.data.coins;
    if (bump) {
      const pill = $(id).parentElement;
      pill.classList.remove('bump');
      void pill.offsetWidth;
      pill.classList.add('bump');
    }
  }
}

function flash(red = false) {
  const f = $('flash');
  f.classList.toggle('red', red);
  f.style.transition = 'none';
  f.style.opacity = red ? 0.45 : 0.7;
  requestAnimationFrame(() => {
    f.style.transition = 'opacity 0.5s';
    f.style.opacity = 0;
  });
}

// ── Loading overlay ──────────────────────────────────────────
function showLoading(text) {
  G.loading = true;
  $('loadtext').textContent = text;
  $('loadfill').style.width = '60%';
  $('loading').classList.add('show', 'quick');
}
function hideLoading() {
  G.loading = false;
  $('loadfill').style.width = '100%';
  $('loading').classList.remove('show');
}

// ── Stage flow ───────────────────────────────────────────────
/** Shows a short loading card, builds the stage, and pre-compiles its shaders so play starts smoothly. */
function startStage(id, resumeCp = 0) {
  if (G.loading) return;
  showLoading(`Stage ${id} · ${STAGES[id - 1].name}`);
  requestAnimationFrame(() => setTimeout(async () => {
    try {
      startStageNow(id, resumeCp);
      await renderer.compileAsync(scene, camera);
      updateCamera(0.016, 0);
      renderer.render(scene, camera);
    } catch (e) {
      console.error(e);
    }
    hideLoading();
  }, 20));
}

function startStageNow(id, resumeCp = 0) {
  setWorld((w) => buildStage(w, id));
  world.isShowcase = false;
  G.stage = id;
  G.cpIndex = 0;
  G.runCoins = G.runCpCoins = G.runBonus = G.newCps = 0;
  G.deaths = 0;
  G.time = 0;
  G.dying = 0;
  G.completed = false;
  G.completeTimer = 0;
  if (world.checkpoints.length !== CHECKPOINTS_PER_STAGE) console.error(`Stage ${id} has ${world.checkpoints.length} checkpoints!`);
  resumeCp = Math.min(resumeCp, CHECKPOINTS_PER_STAGE - 1);
  for (let k = 0; k < resumeCp; k++) world.checkpoints[k].activate();
  G.cpIndex = resumeCp;
  ensureChar();
  char.root.visible = true;
  player.flying = false;
  applyLoadout();
  respawn(true);
  G.mode = 'playing';
  Input.enabled = true;
  show(null);
  $('hud').classList.remove('hidden');
  $('touch-ui').classList.remove('hidden');
  document.body.classList.add('playing');
  const s = STAGES[id - 1];
  $('hud-stage').textContent = `Stage ${id} · ${s.name}`;
  updateHud();
  const hints = [];
  if (!Input.touchActive) hints.push('Click the game to steer the camera with your mouse · Q/E rotate · R = respawn');
  if (player.canFly) hints.push('F = toggle flight · Space up · Shift down');
  setHint(hints.join('   •   '), 9);
  toast(resumeCp ? `Continuing from checkpoint ${resumeCp}` : `Stage ${id}: ${s.name}`, 'good');
  unlockAudio();
}

function respawnPoint() {
  if (G.cpIndex > 0) {
    const cp = world.checkpoints[G.cpIndex - 1];
    return { pos: cp.pos.clone().add(new THREE.Vector3(0, 0.05, 0)), heading: cp.heading };
  }
  return { pos: world.spawn.clone(), heading: 0 };
}

function respawn(initial = false) {
  const r = respawnPoint();
  G.camYaw = (r.heading * Math.PI) / 2;
  G.camPitch = 0.38;
  player.reset(r.pos, G.camYaw + Math.PI);
  player.flying = false;
  G.camTarget.copy(r.pos).add(new THREE.Vector3(0, 1.5, 0));
  world.resetDynamic();
  char.root.visible = true;
  if (!initial) {
    SFX.respawn();
    effects.ring(r.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), '#69f0ae', 30, 4);
    effects.burst(r.pos.clone().add(new THREE.Vector3(0, 1, 0)), ['#ffffff', '#69f0ae'], 20, 3, 0.7, -2);
  }
  updateHud();
}

function die(reason) {
  if (G.dying > 0 || G.mode !== 'playing' || G.completed) return;
  G.dying = 0.85;
  G.deaths++;
  SFX.death();
  const p = player.pos.clone().add(new THREE.Vector3(0, 1, 0));
  effects.burst(p, reason === 'lava' ? ['#ff6d00', '#ffd740'] : ['#ffffff', '#ff4081', '#40c4ff'], 50, 8, 0.9, 6);
  char.root.visible = false;
  flash(true);
  player.vel.set(0, 0, 0);
}

function checkCheckpoints(dt) {
  const p = player.pos;
  G.wrongToast -= dt;
  for (const cp of world.checkpoints) {
    if (cp.activated) continue;
    const inside = Math.abs(p.x - cp.pos.x) < cp.half.x + 0.3 && Math.abs(p.z - cp.pos.z) < cp.half.z + 0.3 && p.y > cp.pos.y - 0.4 && p.y < cp.pos.y + 4;
    if (!inside) continue;
    if (cp.idx !== G.cpIndex + 1) {
      if (G.wrongToast <= 0) {
        toast(`Reach checkpoint ${G.cpIndex + 1} first!`, 'bad');
        G.wrongToast = 3;
      }
      continue;
    }
    activateCheckpoint(cp);
  }
}

function activateCheckpoint(cp) {
  cp.activate();
  G.cpIndex = cp.idx;
  const head = player.pos.clone().add(new THREE.Vector3(0, 2.2, 0));
  const coins = Save.claimCheckpoint(G.stage, cp.idx);
  if (coins > 0) {
    G.runCpCoins += coins;
    G.newCps++;
    floater(`+${coins}`, head);
    setTimeout(() => SFX.coin(), 120);
    refreshCoins(true);
    effects.burst(head, ['#ffd740', '#fff59d'], 26, 5, 0.9, 4);
  }
  SFX.checkpoint();
  effects.ring(cp.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), '#69f0ae', 36, 7);
  effects.burst(cp.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), ['#69f0ae', '#ffffff'], 30, 6, 1, 3);
  if (cp.final) {
    completeStage(cp);
  } else {
    Save.setCheckpoint(G.stage, cp.idx);
    toast(`Checkpoint ${cp.idx}/${CHECKPOINTS_PER_STAGE} ✓${coins ? '' : ' (reward already collected)'}`, 'good');
  }
  updateHud();
}

function completeStage(cp) {
  G.completed = true;
  const bonus = Save.claimStageBonus(G.stage);
  G.runBonus = bonus;
  G.runCoins = G.runCpCoins + bonus;
  const best = Save.data.bestTimes[G.stage];
  G.newBest = !best || G.time < best;
  Save.completeStage(G.stage, G.time);
  refreshCoins(true);
  if (bonus) setTimeout(() => floater(`+${bonus} BONUS`, player.pos.clone().add(new THREE.Vector3(0, 3.2, 0)), true), 500);
  SFX.victory();
  effects.confetti(cp.pos.clone().add(new THREE.Vector3(0, 2, 0)), 220, 10);
  G.completeTimer = G.stage === 10 ? 5 : 2.6;
  G.fireworkTimer = 0;
  Input.enabled = false;
  Input.releaseLock();
  $('touch-ui').classList.add('hidden');
}

function showComplete() {
  G.mode = 'complete';
  const s = STAGES[G.stage - 1];
  const html = [];
  html.push(row('Checkpoint coins', G.runCpCoins ? `+${G.runCpCoins}` : '0', G.runCpCoins ? `${G.newCps} new × 7` : 'already collected'));
  html.push(row('Stage bonus', G.runBonus ? `+${G.runBonus}` : '0', G.runBonus ? '' : 'already collected'));
  html.push(`<div class="row total"><span>Coins earned</span><b><span class="coin-icon"></span>${G.runCoins}</b></div>`);
  html.push(`<div class="row"><span>Time</span><b>${fmtTime(G.time)}${G.newBest ? ' 🏅 Best!' : ''}</b></div>`);
  html.push(`<div class="row"><span>Falls</span><b>${G.deaths}</b></div>`);
  html.push(`<div class="row"><span>Balance</span><b><span class="coin-icon"></span>${Save.data.coins}</b></div>`);
  if (!G.runCoins) html.push('<div class="muted">Rewards are one-time only — replays are just for fun and best times.</div>');
  if (G.stage === 10) {
    $('final-summary').innerHTML = html.join('');
    show('final');
    return;
  }
  $('complete-title').textContent = `${s.name} Complete!`;
  $('complete-summary').innerHTML = html.join('');
  $('btn-next').textContent = `Stage ${G.stage + 1} ▶`;
  show('complete');
}

function row(label, val, sub) {
  return `<div class="row"><span>${label}${sub ? ` <span class="muted">(${sub})</span>` : ''}</span><b>${val !== '0' ? '<span class="coin-icon"></span>' : ''}${val}</b></div>`;
}

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function pause() {
  if (G.mode !== 'playing' || G.completed) return;
  G.mode = 'paused';
  G.pauseToggle = performance.now();
  Input.releaseLock();
  Input.keys.clear();
  show('pause');
}
function resume() {
  if (G.mode !== 'paused') return;
  G.mode = 'playing';
  G.pauseToggle = performance.now();
  show(null);
  applyLoadout();
  if (!Input.touchActive && canvas.requestPointerLock) {
    try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ }
  }
}

Input.onAction = (a) => {
  if (a === 'mute') return toggleMute();
  if (a === 'pause') {
    if (performance.now() - G.pauseToggle < 350) return;
    if (G.mode === 'playing') pause();
    else if (G.mode === 'paused' && G.screen === 'pause') resume();
    return;
  }
  if (a === 'lockLost') return pause();
  if (G.mode !== 'playing' || G.completed) return;
  if (a === 'fly') toggleFly();
  if (a === 'respawn' && G.dying <= 0) respawn();
};

function toggleFly() {
  if (!player.canFly) {
    if (Save.data.abilitiesOwned.includes('flight')) toast('Equip Flight in Abilities to use it');
    return;
  }
  player.flying = !player.flying;
  if (player.flying) player.vel.y = Math.max(player.vel.y, 3);
  SFX.fly();
  toast(player.flying ? '🕊️ Flight ON' : 'Flight OFF');
  updateHud();
}

function toggleMute() {
  setMuted(!Save.data.muted);
  updateMuteIcons();
}
function updateMuteIcons() {
  for (const id of ['btn-mute', 'btn-mute-menu']) $(id).textContent = Save.data.muted ? '🔇' : '🔊';
}

// ── Loadout & HUD ────────────────────────────────────────────
function applyLoadout() {
  const eq = Save.data.equipped;
  player.maxJumps = eq.jump ? ABIL[eq.jump].jumps : 1;
  player.speedMult = eq.speed ? ABIL[eq.speed].mult : 1;
  player.canFly = !!eq.flight;
  if (!player.canFly) player.flying = false;
  ensureChar();
  if (world && !world.isShowcase && G.mode !== 'menu') char.root.visible = G.dying <= 0;
  updateHud();
}

function updateHud() {
  $('hud-cp').textContent = `${G.cpIndex}/${CHECKPOINTS_PER_STAGE}`;
  $('hud-cpfill').style.width = `${(G.cpIndex / CHECKPOINTS_PER_STAGE) * 100}%`;
  const eq = Save.data.equipped;
  const chips = [];
  if (eq.jump) chips.push(`<span class="chip">${ABIL[eq.jump].icon} ${ABIL[eq.jump].name}</span>`);
  chips.push(`<span class="chip speed">💨 Speed x${player.speedMult}</span>`);
  if (eq.flight) chips.push(`<span class="chip fly ${player.flying ? 'on' : ''}">🕊️ Flight ${player.flying ? 'ON' : 'OFF'}</span>`);
  $('hud-chips').innerHTML = chips.join('');
  $('hud-skin').textContent = `👕 ${SKIN[Save.data.skin].name}`;
  $('btn-fly').classList.toggle('hidden', !player.canFly);
  $('btn-fly').classList.toggle('on', player.flying);
  $('btn-fly').querySelector('small').textContent = player.flying ? 'STOP' : 'FLY';
  $('fly-pad').classList.toggle('hidden', !player.flying);
  refreshCoins();
}

let hintTimer = 0;
function setHint(text, secs) {
  $('hud-hint').textContent = text;
  hintTimer = secs;
}

// ── Stage select ─────────────────────────────────────────────
const STAGE_COLORS = [
  ['#43a047', '#9ccc65'], ['#ec407a', '#ffb74d'], ['#d84315', '#ffb300'], ['#1e88e5', '#26c6da'], ['#7e57c2', '#ffab91'],
  ['#00838f', '#263238'], ['#6d4c41', '#ffa000'], ['#2e7d32', '#00897b'], ['#d500f9', '#1a237e'], ['#ffb300', '#7c4dff'],
];

function renderStages() {
  const grid = $('stage-grid');
  grid.innerHTML = '';
  STAGES.forEach((s, i) => {
    const unlocked = s.id <= Save.data.unlocked;
    const done = Save.data.completed.includes(s.id);
    const prog = Save.data.stageProgress[s.id];
    const best = Save.data.bestTimes[s.id];
    const el = document.createElement('button');
    el.className = `stage-card${unlocked ? '' : ' locked'}`;
    el.style.background = `linear-gradient(145deg, ${STAGE_COLORS[i][0]}, ${STAGE_COLORS[i][1]})`;
    let status = done ? `✅ Completed${best ? ` · ${fmtTime(best)}` : ''}` : prog ? `▶ In progress · CP ${prog}/10` : unlocked ? '✨ New!' : '';
    el.innerHTML = `
      <span class="icon">${s.icon}</span>
      <span class="num">STAGE ${s.id}</span>
      <span class="name">${s.name}</span>
      <span class="theme">${s.theme}</span>
      <span class="diff">${'★'.repeat(s.difficulty)}${'☆'.repeat(7 - s.difficulty)}</span>
      ${status ? `<span class="status">${status}</span>` : ''}
      ${unlocked ? '' : `<span class="lock"><span><b>🔒</b>Complete Stage ${s.id - 1} to unlock</span></span>`}`;
    el.addEventListener('click', () => {
      if (!unlocked) { SFX.error(); return toast(`Complete Stage ${s.id - 1} to unlock ${s.name}`, 'bad'); }
      SFX.click();
      if (prog) {
        $('continue-title').textContent = `Stage ${s.id} · ${s.name}`;
        $('continue-text').textContent = `You reached checkpoint ${prog}/10 last time. Pick up where you left off?`;
        $('btn-continue').onclick = () => { SFX.click(); startStage(s.id, prog); };
        $('btn-startover').onclick = () => { SFX.click(); Save.clearStageProgress(s.id); startStage(s.id, 0); };
        show('continue');
      } else startStage(s.id, 0);
    });
    grid.appendChild(el);
  });
}

// ── Thumbnails for skins ─────────────────────────────────────
// Drawn in the background after the menu appears, one skin at a time, so
// they never delay startup. Cards show a placeholder until theirs is ready.
const thumbs = {};
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
function thumbImg(id, style = '') {
  return `<img data-thumb="${id}" src="${thumbs[id] || BLANK}" class="${thumbs[id] ? '' : 'pending'}" alt="${SKIN[id].name}" style="${style}">`;
}
function startThumbs() {
  const queue = SKINS.map((s) => s.id).filter((id) => !thumbs[id]);
  if (!queue.length) return;
  let r, s, cam;
  const setup = () => {
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1);
    r.setSize(200, 200);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    s = new THREE.Scene();
    s.add(new THREE.HemisphereLight('#ffffff', '#8877cc', 1.6));
    const d = new THREE.DirectionalLight('#ffffff', 2.4);
    d.position.set(2, 4, 5);
    s.add(d);
    cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    cam.position.set(0, 1.35, 4.6);
    cam.lookAt(0, 1.05, 0);
  };
  const next = () => {
    const id = queue.shift();
    if (!id) {
      r.dispose();
      r.forceContextLoss?.();
      return;
    }
    if (!r) setup();
    const c = makeCharacter(id);
    c.root.rotation.y = -0.45;
    animateCharacter(c, { speed01: 0, grounded: true, vy: 0, flying: false, dt: 0.016, t: 0 });
    s.add(c.root);
    r.render(s, cam);
    thumbs[id] = r.domElement.toDataURL('image/png');
    s.remove(c.root);
    document.querySelectorAll(`img[data-thumb="${id}"]`).forEach((img) => { img.src = thumbs[id]; img.classList.remove('pending'); });
    schedule();
  };
  const schedule = () => (window.requestIdleCallback ? requestIdleCallback(next, { timeout: 300 }) : setTimeout(next, 30));
  setTimeout(schedule, 400);
}

// ── Shop / wardrobe / abilities ──────────────────────────────
function openShop(tab = 'skins', from = 'menu') {
  G.shopTab = tab;
  if (from !== 'shop') G.shopReturn = from;
  document.querySelectorAll('#shop .tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
  renderShop();
  show('shop');
}
document.querySelectorAll('#shop .tab').forEach((t) => t.addEventListener('click', () => { SFX.click(); openShop(t.dataset.tab, 'shop'); }));
$('shop-back').addEventListener('click', () => backTo(G.shopReturn));
$('wardrobe-back').addEventListener('click', () => backTo(G.wardrobeReturn || 'menu'));
$('abilities-back').addEventListener('click', () => backTo(G.abilitiesReturn || 'menu'));
$('settings-back').addEventListener('click', () => backTo(G.settingsReturn || 'menu'));
$('wardrobe-shop').addEventListener('click', () => { SFX.click(); openShop('skins', 'wardrobe'); });
$('abilities-shop').addEventListener('click', () => { SFX.click(); openShop('abilities', 'abilities'); });

function backTo(where) {
  SFX.click();
  if (where === 'pause') { applyLoadout(); return show('pause'); }
  if (where === 'final') return show('final');
  if (where === 'shop') return openShop(G.shopTab, 'shop');
  if (where === 'wardrobe') { renderWardrobe(); return show('wardrobe'); }
  if (where === 'abilities') { renderAbilities(); return show('abilities'); }
  if (where === 'stages') { renderStages(); return show('stages'); }
  return enterMenu();
}

function fmtDeadline(ms) {
  const d = new Date(ms - 1);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function fmtLeft(ms) {
  const h = Math.floor(ms / 3600000);
  if (h >= 48) return `${Math.floor(h / 24)} days left`;
  if (h >= 1) return `${h}h left`;
  return `${Math.max(1, Math.floor(ms / 60000))} min left`;
}

function priceTag(p) {
  return `<div class="price"><span class="coin-icon"></span>${p}</div>`;
}

function renderShop() {
  const grid = $('shop-grid');
  grid.innerHTML = '';
  const coins = Save.data.coins;
  let note = '';
  if (G.shopTab === 'skins') {
    const live = new Set();
    const gone = new Set();
    for (const sk of SKINS) {
      if (sk.free) continue;
      const owned = Save.data.skinsOwned.includes(sk.id);
      const av = skinAvailability(sk);
      if (av.state === 'expired' && !owned) { gone.add(sk.event); continue; }
      if (sk.limited && av.state === 'available') live.add(sk.event);
      const equipped = Save.data.skin === sk.id;
      const card = itemCard({
        thumb: thumbImg(sk.id),
        name: sk.name,
        badge: limitedBadge(sk, av),
        owned,
        sub: sk.limited ? (av.state === 'expired' ? '<div class="badge-sub expired">No longer sold</div>' : `<div class="badge-sub${sk.event === 'christmas' ? ' red' : ''}">Until ${fmtDeadline(av.deadline)} · ${fmtLeft(av.msLeft)}</div>`) : '',
        price: owned ? '' : priceTag(sk.price),
        equipped,
      });
      card.appendChild(actionButton({ owned, equipped, price: sk.price, coins, onBuy: () => confirmBuy('skin', sk), onEquip: () => equipSkin(sk.id) }));
      grid.appendChild(card);
    }
    const notes = [];
    if (live.has('christmas')) notes.push('🎄 Limited Christmas skins leave the shop after Dec 31. Owned skins are yours forever.');
    if (live.has('halloween')) notes.push('🎃 Limited Halloween skins leave the shop after their deadline. Owned skins are yours forever.');
    if (gone.has('halloween')) notes.push('🎃 The Halloween skins have left the shop.');
    if (gone.has('christmas')) notes.push('🎄 The Christmas skins have left the shop.');
    note = notes.join(' ');
  } else {
    for (const ab of ABILITIES) {
      const owned = Save.data.abilitiesOwned.includes(ab.id);
      const equipped = isEquipped(ab);
      const card = itemCard({
        thumb: `<span class="emoji">${ab.icon}</span>`,
        name: ab.name,
        badge: `<span class="badge slot">${ab.slot === 'jump' ? 'JUMP' : ab.slot === 'speed' ? 'SPEED' : 'FLIGHT'}</span>`,
        desc: ab.desc,
        price: owned ? '' : priceTag(ab.price),
        equipped,
      });
      card.appendChild(actionButton({ owned, equipped, price: ab.price, coins, onBuy: () => confirmBuy('ability', ab), onEquip: () => equipAbility(ab) }));
      grid.appendChild(card);
    }
    note = 'Abilities are bought one at a time. Only one jump upgrade and one speed boost can be active at once.';
  }
  $('shop-note').textContent = note;
  refreshCoins();
}

function limitedBadge(sk, av) {
  if (!sk.limited) return '';
  if (av.state === 'expired') return '<span class="badge expired">EXPIRED</span>';
  return `<span class="badge${sk.event === 'christmas' ? ' red' : ''}">LIMITED</span>`;
}

function itemCard({ thumb, name, badge = '', owned = false, sub = '', desc = '', price = '', equipped = false }) {
  const el = document.createElement('div');
  el.className = `item${equipped ? ' equipped' : ''}`;
  el.innerHTML = `${badge}${owned && !badge.includes('slot') ? '<span class="badge owned">OWNED</span>' : ''}
    <div class="thumb">${thumb}</div>
    <div class="iname">${name}</div>
    ${desc ? `<div class="idesc">${desc}</div>` : ''}${sub}${price}`;
  return el;
}

function actionButton({ owned, equipped, price, coins, onBuy, onEquip }) {
  const b = document.createElement('button');
  b.className = 'btn';
  if (owned && equipped) { b.textContent = 'Equipped'; b.className = 'btn equipped-label'; b.disabled = false; b.onclick = () => SFX.click(); }
  else if (owned) { b.textContent = 'Equip'; b.className = 'btn skins'; b.onclick = onEquip; }
  else if (coins >= price) { b.textContent = 'Buy'; b.className = 'btn play'; b.onclick = onBuy; }
  else { b.textContent = 'Not Enough Coins'; b.disabled = true; }
  return b;
}

function isEquipped(ab) {
  const eq = Save.data.equipped;
  return ab.slot === 'flight' ? !!eq.flight : eq[ab.slot] === ab.id;
}

function confirmBuy(kind, item) {
  SFX.click();
  $('confirm-title').textContent = `Buy ${item.name}?`;
  $('confirm-text').innerHTML = `This costs <b>${item.price}</b> coins. You have <b>${Save.data.coins}</b>.`;
  $('confirm-yes').textContent = `Buy for ${item.price}`;
  $('confirm-yes').className = 'btn play';
  $('confirm-yes').onclick = () => { purchase(kind, item); openShop(G.shopTab, 'shop'); };
  $('confirm-no').onclick = () => { SFX.click(); openShop(G.shopTab, 'shop'); };
  show('confirm');
}

function purchase(kind, item) {
  const list = kind === 'skin' ? Save.data.skinsOwned : Save.data.abilitiesOwned;
  if (list.includes(item.id)) { toast('You already own this!'); return false; }
  if (kind === 'skin' && skinAvailability(item).state === 'expired') { SFX.error(); toast('This limited skin is no longer available.', 'bad'); return false; }
  if (!Save.spend(item.price)) { SFX.error(); toast('Not enough coins!', 'bad'); return false; }
  list.push(item.id);
  if (kind === 'skin') Save.data.skin = item.id;
  else equipAbility(item, true);
  Save.write();
  SFX.buy();
  toast(`${item.name} unlocked & equipped!`, 'good');
  if (kind === 'skin') { ensureChar(); placeCharAfterSwap(); }
  applyLoadout();
  refreshCoins(true);
  return true;
}

function equipSkin(id) {
  if (!Save.data.skinsOwned.includes(id)) return;
  Save.data.skin = id;
  Save.write();
  SFX.click();
  ensureChar();
  placeCharAfterSwap();
  $('menu-skin-name').textContent = SKIN[id].name;
  toast(`${SKIN[id].name} equipped!`, 'good');
  rerenderCurrent();
  updateHud();
}

function placeCharAfterSwap() {
  char.root.position.copy(player.pos);
  char.root.rotation.y = player.facing;
}

function equipAbility(ab, silent = false) {
  if (!Save.data.abilitiesOwned.includes(ab.id)) return;
  const eq = Save.data.equipped;
  if (ab.slot === 'flight') eq.flight = true;
  else eq[ab.slot] = ab.id;
  Save.write();
  applyLoadout();
  if (!silent) { SFX.click(); toast(`${ab.name} equipped!`, 'good'); rerenderCurrent(); }
}

function unequipAbility(ab) {
  const eq = Save.data.equipped;
  if (ab.slot === 'flight') eq.flight = false;
  else if (eq[ab.slot] === ab.id) eq[ab.slot] = null;
  Save.write();
  applyLoadout();
  SFX.click();
  toast(`${ab.name} unequipped`);
  rerenderCurrent();
}

function rerenderCurrent() {
  if (G.screen === 'shop') renderShop();
  if (G.screen === 'wardrobe') renderWardrobe();
  if (G.screen === 'abilities') renderAbilities();
}

function renderWardrobe() {
  if (G.screen !== 'wardrobe') G.wardrobeReturn = G.screen === 'shop' ? 'menu' : G.screen || 'menu';
  const grid = $('wardrobe-grid');
  grid.innerHTML = '';
  for (const sk of SKINS) {
    const owned = Save.data.skinsOwned.includes(sk.id);
    const av = skinAvailability(sk);
    if (!owned && av.state === 'expired') continue;
    const equipped = Save.data.skin === sk.id;
    const card = itemCard({
      thumb: thumbImg(sk.id, owned ? '' : 'filter: grayscale(0.7) opacity(0.6)'),
      name: sk.name,
      badge: limitedBadge(sk, av),
      owned: owned && !sk.free,
      equipped,
      price: owned ? '' : priceTag(sk.price),
    });
    const b = document.createElement('button');
    if (owned && equipped) { b.className = 'btn equipped-label'; b.textContent = 'Equipped'; }
    else if (owned) { b.className = 'btn skins'; b.textContent = 'Equip'; b.onclick = () => equipSkin(sk.id); }
    else { b.className = 'btn shop'; b.textContent = '🛒 Get in Shop'; b.onclick = () => { SFX.click(); openShop('skins', 'wardrobe'); }; }
    card.appendChild(b);
    grid.appendChild(card);
  }
}
$('btn-settings').addEventListener('click', () => go('settings'));

function renderAbilities() {
  if (G.screen !== 'abilities') G.abilitiesReturn = G.screen === 'shop' ? 'menu' : G.screen || 'menu';
  const grid = $('abilities-grid');
  grid.innerHTML = '';
  for (const ab of ABILITIES) {
    const owned = Save.data.abilitiesOwned.includes(ab.id);
    const equipped = isEquipped(ab);
    const card = itemCard({
      thumb: `<span class="emoji" style="${owned ? '' : 'filter: grayscale(0.8) opacity(0.6)'}">${ab.icon}</span>`,
      name: ab.name,
      badge: `<span class="badge slot">${ab.slot === 'jump' ? 'JUMP' : ab.slot === 'speed' ? 'SPEED' : 'FLIGHT'}</span>`,
      desc: ab.desc,
      equipped,
      price: owned ? '' : priceTag(ab.price),
    });
    const b = document.createElement('button');
    if (owned && equipped) { b.className = 'btn ghost'; b.textContent = '✓ Equipped · Unequip'; b.onclick = () => unequipAbility(ab); }
    else if (owned) { b.className = 'btn abil'; b.textContent = 'Equip'; b.onclick = () => equipAbility(ab); }
    else { b.className = 'btn shop'; b.textContent = '🛒 Buy in Shop'; b.onclick = () => { SFX.click(); openShop('abilities', 'abilities'); }; }
    card.appendChild(b);
    grid.appendChild(card);
  }
}

// ── Codes ────────────────────────────────────────────────────
$('code-form').addEventListener('submit', (e) => {
  e.preventDefault();
  unlockAudio();
  const r = Save.redeemCode($('code-input').value);
  const msg = $('code-msg');
  if (r.ok) {
    SFX.buy();
    msg.className = 'code-msg good';
    msg.textContent = r.unlimited ? '🔁 MULTIPLE activated! Every code can now be redeemed as many times as you want.' : `🎉 Code ${r.code} redeemed! +${r.coins} coins`;
    $('code-input').value = '';
    refreshCoins(true);
  } else {
    SFX.error();
    msg.className = 'code-msg bad';
    msg.textContent = r.reason === 'used' ? 'You already used that code!' : r.reason === 'multiple-active' ? 'MULTIPLE is already on: you can reuse every code.' : r.reason === 'empty' ? 'Type a code first.' : "That code doesn't exist. Check the spelling!";
  }
});

// ── Settings ─────────────────────────────────────────────────
function renderSettings() {
  $('set-sound').checked = !Save.data.muted;
  $('set-music').checked = Save.data.music;
  const st = $('save-status');
  const clock = GameClock.source === 'server' ? 'Limited-time deadlines use the web server\'s clock.' : 'Limited-time deadlines use this device\'s clock (server time unavailable), and the clock can never be rolled back past the latest confirmed time.';
  if (Save.persistent) {
    st.className = 'save-status';
    st.textContent = `💾 Progress is saved automatically in this browser on this device (local storage). Clearing site data or using a private window will erase it. ${clock}`;
  } else {
    st.className = 'save-status warn';
    st.textContent = `⚠️ This browser is blocking storage, so progress only lasts until the page is closed. ${clock}`;
  }
}
$('set-sound').addEventListener('change', (e) => { setMuted(!e.target.checked); updateMuteIcons(); });
$('set-music').addEventListener('change', (e) => setMusic(e.target.checked));
$('btn-reset').addEventListener('click', () => {
  SFX.click();
  $('confirm-title').textContent = 'Reset all progress?';
  $('confirm-text').textContent = 'This erases your coins, skins, abilities and stage progress. This cannot be undone.';
  $('confirm-yes').textContent = 'Erase everything';
  $('confirm-yes').className = 'btn danger';
  $('confirm-yes').onclick = () => {
    Save.reset();
    ensureChar();
    applyLoadout();
    toast('Progress reset', 'bad');
    enterMenu();
  };
  $('confirm-no').onclick = () => { SFX.click(); renderSettings(); show('settings'); };
  show('confirm');
});

// ── Buttons ──────────────────────────────────────────────────
$('btn-pause').addEventListener('click', () => { SFX.click(); pause(); });
$('btn-mute').addEventListener('click', toggleMute);
$('btn-mute-menu').addEventListener('click', toggleMute);
$('btn-resume').addEventListener('click', () => { SFX.click(); resume(); });
$('btn-respawn').addEventListener('click', () => { SFX.click(); resume(); respawn(); });
$('btn-restart').addEventListener('click', () => { SFX.click(); Save.clearStageProgress(G.stage); startStage(G.stage, 0); });
$('btn-pause-shop').addEventListener('click', () => { SFX.click(); openShop(G.shopTab, 'pause'); });
$('btn-pause-menu').addEventListener('click', () => go('menu'));
$('btn-next').addEventListener('click', () => { SFX.click(); startStage(Math.min(10, G.stage + 1), Save.data.stageProgress[G.stage + 1] || 0); });
$('btn-replay').addEventListener('click', () => { SFX.click(); startStage(G.stage, 0); });
$('btn-complete-menu').addEventListener('click', () => go('menu'));
$('btn-final-shop').addEventListener('click', () => { SFX.click(); openShop('skins', 'final'); });
$('btn-final-stages').addEventListener('click', () => { G.mode = 'menu'; enterMenu(); renderStages(); show('stages'); });
$('btn-final-menu').addEventListener('click', () => go('menu'));
addEventListener('pointerdown', () => { unlockAudio(); startMusic(); }, { once: false });
addEventListener('keydown', () => { unlockAudio(); startMusic(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ── Update loops ─────────────────────────────────────────────
const _v = new THREE.Vector3();
const TRAIL_COLORS = { 2: '#40c4ff', 5: '#ffab40', 10: '#ff40d0' };
let trailAcc = 0;

function updateGame(dt) {
  G.time += G.completed ? 0 : dt;
  world.update(dt);

  const camKeys = Input.poll();
  const c = Input.consume();
  if (c.lx || c.ly) G.lastLook = 0;
  G.lastLook += dt;
  G.camYaw -= c.lx * 0.0032 + camKeys * dt * 2.2;
  G.camPitch = Math.min(1.2, Math.max(-0.3, G.camPitch + c.ly * 0.003));
  G.camDist = Math.min(16, Math.max(4.5, G.camDist + c.zoom * 0.8));

  const controlling = G.dying <= 0 && !G.completed;
  const input = controlling
    ? { mx: Input.mx, mz: Input.mz, jumpPressed: c.jump, jumpHeld: Input.jumpHeld, up: Input.up, down: Input.down }
    : { mx: 0, mz: 0, jumpPressed: false, jumpHeld: false, up: false, down: false };

  if (G.dying > 0) {
    const before = G.dying;
    G.dying -= dt;
    if (before > 0.3 && G.dying <= 0.3) { respawn(); flash(false); }
    if (G.dying <= 0) G.dying = 0;
  } else {
    player.update(dt, input, G.camYaw, world);
  }

  // events → feedback
  for (const e of player.events) {
    if (e === 'jump') { SFX.jump(); effects.dust(player.pos, 6); }
    else if (e === 'airjump') { SFX.airJump(); effects.ring(player.pos.clone(), '#b388ff', 18, 4); }
    else if (e === 'land') { SFX.land(); effects.dust(player.pos, 10); }
    else if (e === 'bounce') { SFX.bounce(); effects.ring(player.pos.clone(), '#ff4081', 20, 5); }
    else if (e === 'pad') { SFX.pad(); effects.ring(player.pos.clone(), '#00e676', 24, 6); }
  }

  if (G.dying <= 0 && !G.completed) {
    const hit = world.hazardHit(player.pos, player.r, player.h);
    if (hit) die(hit);
    else if (player.pos.y < world.killY) die('fall');
    else if (player.crush > 0.3) die('crush');
    else checkCheckpoints(dt);
  }

  // auto camera follow on touch when the player isn't steering the camera
  const hv = Math.hypot(player.vel.x, player.vel.z);
  if (Input.touchActive && G.lastLook > 1.2 && hv > 2 && Input.mz > 0.3) {
    const want = Math.atan2(-player.vel.x, -player.vel.z);
    let d = want - G.camYaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    G.camYaw += d * Math.min(1, dt * 1.2);
  }

  // speed trail + flight sparkle
  if (player.speedMult > 1 && hv > PHYS.runSpeed * 1.3 && G.dying <= 0) {
    trailAcc += dt * Math.min(80, hv * 1.5);
    while (trailAcc > 1) {
      trailAcc--;
      _v.set(player.pos.x + (Math.random() - 0.5) * 0.6, player.pos.y + 0.2 + Math.random() * 1.3, player.pos.z + (Math.random() - 0.5) * 0.6);
      effects.spark(_v, new THREE.Vector3(-player.vel.x * 0.05, 0.3, -player.vel.z * 0.05), TRAIL_COLORS[player.speedMult] || '#40c4ff', 0.35, 0);
    }
  }
  if (player.flying && G.dying <= 0 && Math.random() < dt * 30) {
    _v.set(player.pos.x + (Math.random() - 0.5) * 0.8, player.pos.y + 0.1, player.pos.z + (Math.random() - 0.5) * 0.8);
    effects.spark(_v, new THREE.Vector3(0, -1.2, 0), Math.random() < 0.5 ? '#fff59d' : '#ffffff', 0.6, 0);
  }

  // character
  if (char) {
    char.root.position.copy(player.pos);
    char.root.rotation.y = player.facing;
    const run = Math.min(1, hv / PHYS.runSpeed);
    animateCharacter(char, { speed01: run, grounded: player.grounded, vy: player.vel.y, flying: player.flying, dt, t: world.time });
    if (G.dying <= 0 && !char.root.visible && G.mode === 'playing') char.root.visible = true;
  }

  // completion sequence
  if (G.completed && G.completeTimer > 0) {
    G.completeTimer -= dt;
    G.fireworkTimer -= dt;
    if (G.fireworkTimer <= 0) {
      G.fireworkTimer = G.stage === 10 ? 0.28 : 0.6;
      const cp = world.checkpoints[world.checkpoints.length - 1];
      _v.copy(cp.pos).add(new THREE.Vector3((Math.random() - 0.5) * 24, 10 + Math.random() * 10, (Math.random() - 0.5) * 24));
      effects.firework(_v);
      SFX.firework();
      if (G.stage === 10 && Math.random() < 0.4) effects.confetti(cp.pos.clone().add(new THREE.Vector3(0, 6, 0)), 60, 14);
    }
    if (G.completeTimer <= 0) showComplete();
  }

  updateCamera(dt, hv);

  // HUD
  $('hud-timer').textContent = fmtTime(G.time);
  if (hintTimer > 0) {
    hintTimer -= dt;
    if (hintTimer <= 0) $('hud-hint').textContent = '';
  }
  if (player.flying !== G._lastFly) { G._lastFly = player.flying; updateHud(); }
}

function updateCamera(dt, hv) {
  const p = player.pos;
  const k = 1 - Math.exp(-9 * dt);
  G.camTarget.x += (p.x - G.camTarget.x) * Math.min(1, k * 3);
  G.camTarget.z += (p.z - G.camTarget.z) * Math.min(1, k * 3);
  G.camTarget.y += (p.y + 1.5 - G.camTarget.y) * k;
  const fast = Math.max(0, hv - PHYS.runSpeed) / PHYS.runSpeed;
  const dist = G.camDist * (1 + Math.min(0.5, fast * 0.08));
  const cp = Math.cos(G.camPitch);
  camera.position.set(
    G.camTarget.x + Math.sin(G.camYaw) * cp * dist,
    G.camTarget.y + Math.sin(G.camPitch) * dist,
    G.camTarget.z + Math.cos(G.camYaw) * cp * dist
  );
  camera.lookAt(G.camTarget);
  const fov = 60 + Math.min(16, fast * 4);
  if (Math.abs(camera.fov - fov) > 0.05) {
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();
  }
  sun.position.copy(p).add(SUN_OFF);
  sun.target.position.copy(p);
}

function updateMenu(dt) {
  world.update(dt);
  G.menuSpin += dt;
  if (char) {
    char.root.position.set(0, 0.02, 0);
    char.root.rotation.y = G.menuSpin * 0.7;
    animateCharacter(char, { speed01: 0, grounded: true, vy: 0, flying: false, dt, t: world.time });
  }
  const sway = Math.sin(G.menuSpin * 0.25) * 0.35;
  camera.position.set(Math.sin(sway) * 6.2, 2.4, Math.cos(sway) * 6.2);
  camera.lookAt(0, 1.4, -2.5);
  if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); }
  sun.position.set(0, 0, 0).add(SUN_OFF);
  sun.target.position.set(0, 0, 0);
}

function updateViewOffset() {
  const w = innerWidth, h = innerHeight;
  if (G.mode === 'menu' && w > 760 && w > h) camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
  else if (G.mode === 'menu') camera.setViewOffset(w, h, 0, -h * (h > w ? 0.2 : 0), w, h);
  else camera.clearViewOffset();
}

function onResize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  updateViewOffset();
  camera.updateProjectionMatrix();
}
addEventListener('resize', onResize);

let last = performance.now();
let lastMode = null;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (G.mode !== lastMode) { lastMode = G.mode; updateViewOffset(); camera.updateProjectionMatrix(); }
  if (G.loading) return;
  if (G.mode === 'menu' && world) updateMenu(dt);
  else if ((G.mode === 'playing' || G.mode === 'complete') && world) updateGame(dt);
  effects.update(G.mode === 'paused' ? 0 : dt);
  sky.position.copy(camera.position);
  sunDisc.position.copy(camera.position).addScaledVector(SUN_OFF.clone().normalize(), 1000);
  sunDisc.lookAt(camera.position);
  if (world && world.stars) world.stars.position.copy(camera.position);
  renderer.render(scene, camera);
}

// ── Debug / test hooks (used by automated tests) ─────────────
window.FP = {
  G, Save, player, get world() { return world; }, startStage: startStageNow, startStageAsync: startStage, activateCheckpoint, purchase, skinAvailability, GameClock,
  teleportToCheckpoint(i) {
    const cp = world.checkpoints[i];
    player.reset(cp.pos.clone().add(new THREE.Vector3(0, 0.1, 0)));
  },
  equipSkin, equipAbility, unequipAbility, applyLoadout, show, enterMenu, go, openShop,
  __setKey(code, on) { if (on) Input.keys.add(code); else Input.keys.delete(code); },
  __jump() { Input.jumpPressed = true; },
  ABILITIES, SKINS,
};

// ── Boot ─────────────────────────────────────────────────────
async function boot() {
  $('loading').classList.add('booted');
  const fill = $('loadfill');
  const step = (pct, txt) => new Promise((res) => {
    fill.style.width = `${pct}%`;
    $('loadtext').textContent = txt;
    requestAnimationFrame(() => setTimeout(res, 16));
  });
  await step(10, 'Waking up the runners…');
  Input.init(canvas);
  updateMuteIcons();
  GameClock.sync().then(() => {
    if (G.screen === 'shop') renderShop();
    if (G.mode === 'menu' && world && world.christmas !== isChristmas()) enterMenu();
  });
  setInterval(() => GameClock.sync().then(() => {
    if (G.screen === 'shop' || G.screen === 'wardrobe') rerenderCurrent();
    if (G.screen === 'menu' && world && world.christmas !== isChristmas()) enterMenu();
  }), 10 * 60 * 1000);
  await step(40, 'Building the course…');
  applyLoadout();
  enterMenu();
  await step(70, 'Warming up the graphics…');
  updateViewOffset();
  camera.updateProjectionMatrix();
  try { await renderer.compileAsync(scene, camera); } catch (e) { /* older browsers: compile on first frame */ }
  updateMenu(0.016);
  renderer.render(scene, camera); // finish any remaining GPU setup behind the loading screen
  await step(100, 'Ready!');
  hideLoading();
  requestAnimationFrame(frame);
  startThumbs();
}
boot().catch((e) => {
  console.error(e);
  $('loadtext').textContent = 'Oops — something went wrong starting the game. Try reloading.';
});
