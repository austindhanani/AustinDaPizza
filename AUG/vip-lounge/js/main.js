import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createRegistry, buildShell, buildLogoWall, buildNeonDecor, buildFloaties, buildOutside, ROOM } from './world.js';
import { buildLounge, buildCars, buildArcade, buildPool, buildPingPong, buildBar, buildDJ, buildTrophies, buildStudio, buildBalconyProps, buildMisc, CARS } from './props.js';
import { buildAvatar, animateAvatar, DEFAULT_LOOK, OPTIONS, randomLook, setAvatarEnv } from './avatar.js';
import { BotManager } from './bots.js';
import { AudioEngine, TRACKS } from './audio.js';
import { openGame, GAMES } from './minigames.js';
import { clamp, damp, angleLerp, rand, pick, storeGet, storeSet, glowSpriteTexture, textSprite } from './util.js';

const $ = (s) => document.querySelector(s);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

// ---------------------------------------------------------------- Renderer
const canvas = $('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(window.devicePixelRatio, isTouch ? 1.25 : 1.5);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#05040b');
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 3000);
const pmrem = new THREE.PMREMGenerator(renderer);
const env = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
setAvatarEnv(env);
scene.add(new THREE.HemisphereLight('#a99dff', '#2a1a40', 1.7));
scene.add(new THREE.AmbientLight('#6a5aa0', 0.6));

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.6, 0.4, 0.95);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------- Game API (used by world/props)
const audio = new AudioEngine();
const ui = { open: false };
const state = {
  look: { ...DEFAULT_LOOK, ...storeGet('look', {}) },
  name: storeGet('name', 'VIP_' + Math.floor(rand(100, 999))),
  zones: new Set(), eggs: new Set(), ach: new Set(), carsSeen: new Set(), snacks: new Set(),
  potted: 0, danceT: 0, sitT: 0, buffs: {}, pressCount: 0,
};
const ACH = [
  { id: 'welcome', name: 'Welcome, VIP', desc: 'Entered the AUG VIP Lounge' },
  { id: 'explorer', name: 'Explorer', desc: 'Discovered every area' },
  { id: 'arcade', name: 'Arcade Rookie', desc: 'Played an arcade game' },
  { id: 'highscore', name: 'Arcade Legend', desc: 'Hit a big score in the arcade' },
  { id: 'pong', name: 'Ping-Pong Champ', desc: 'Beat the bots at VIP Pong' },
  { id: 'pool', name: 'Pool Shark', desc: 'Potted 3 pool balls' },
  { id: 'snack', name: 'Snack Attack', desc: 'Tried 3 different snacks' },
  { id: 'dance', name: 'Dance Machine', desc: 'Danced on the floor for 10s' },
  { id: 'dj', name: 'Guest DJ', desc: 'Dropped the beat at the booth' },
  { id: 'fashion', name: 'Fashion Icon', desc: 'Restyled your avatar' },
  { id: 'couch', name: 'Couch Potato', desc: 'Chilled on a seat for 15s' },
  { id: 'cars', name: 'Car Spotter', desc: 'Inspected all 3 supercars' },
  { id: 'eggs', name: 'Egg Hunter', desc: 'Found all 8 easter eggs' },
];
const EGG_TOTAL = 8;
const HIGH = { snake: 15, orbdash: 150, whack: 30, skyhop: 8, pong: 999 };

const G = {
  sfx: audio,
  partyMode: false,
  toast, egg, unlock,
  camForward: () => new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)),
  playerDist: (x, z) => Math.hypot(player.pos.x - x, player.pos.z - z),
  playerName: () => state.name,
  trackName: () => `${TRACKS[audio.track].name} — ${TRACKS[audio.track].artist}`,
  sit: (seat) => sitDown(seat),
  playGame, openSnacks, openDJ, openStudio, carCard, trophyCard, telescope: enterTelescope, claw, doNotPress,
  potted: () => { state.potted++; toast(`🎱 Nice pot! (${state.potted})`); audio.coin(); if (state.potted >= 3) unlock('pool'); },
};

// ---------------------------------------------------------------- Build the world
const W = createRegistry();
W.camera = camera;
buildShell(scene, W, env);
buildLogoWall(scene, W);
buildNeonDecor(scene);
buildFloaties(scene, W);
buildOutside(scene, W);
buildLounge(scene, W, G, env);
buildCars(scene, W, G, env);
buildArcade(scene, W, G);
buildPool(scene, W, G, env);
buildPingPong(scene, W, G);
buildBar(scene, W, G, env);
buildDJ(scene, W, G, env);
buildTrophies(scene, W, G, env);
buildStudio(scene, W, G, env);
buildBalconyProps(scene, W, G);
buildMisc(scene, W);
W.drawBoard(ACH, state.ach);
const bots = new BotManager(scene, W, G);

// ---------------------------------------------------------------- Confetti
const CONF = 400;
const confMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.05), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONF);
confMesh.frustumCulled = false;
const conf = Array.from({ length: CONF }, () => ({ p: new THREE.Vector3(0, -50, 0), v: new THREE.Vector3(), r: new THREE.Euler(), s: new THREE.Vector3(), life: 0 }));
const tmpC = new THREE.Color();
conf.forEach((c, i) => confMesh.setColorAt(i, tmpC.setHSL(Math.random(), 1, 0.55)));
scene.add(confMesh);
let confIdx = 0;
function confetti(pos, n = 120, spread = 6) {
  for (let k = 0; k < n; k++) {
    const c = conf[confIdx++ % CONF];
    c.p.copy(pos); c.v.set(rand(-1, 1) * spread * 0.4, rand(4, 9), rand(-1, 1) * spread * 0.4); c.s.set(rand(-8, 8), rand(-8, 8), rand(-8, 8)); c.life = rand(3, 5);
  }
}
const cm4 = new THREE.Matrix4(), cq = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
function updateConfetti(dt) {
  for (let i = 0; i < CONF; i++) {
    const c = conf[i];
    if (c.life > 0) {
      c.life -= dt; c.v.y -= 9 * dt; c.v.multiplyScalar(1 - dt * 1.5); c.v.y = Math.max(c.v.y, -1.2);
      c.p.addScaledVector(c.v, dt); if (c.p.y < 0.02) { c.p.y = 0.02; c.v.set(0, 0, 0); }
      c.r.x += c.s.x * dt; c.r.y += c.s.y * dt; c.r.z += c.s.z * dt;
      if (c.life <= 0) c.p.y = -50;
    }
    cm4.compose(c.p, cq.setFromEuler(c.r), one); confMesh.setMatrixAt(i, cm4);
  }
  confMesh.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------- Player
const player = {
  pos: new THREE.Vector3(0, 0, 12.5), vy: 0, grounded: true, facing: Math.PI, vel: new THREE.Vector3(),
  mode: 'walk', seat: null, dance: false, slipT: 0, scale: 1, obj: new THREE.Group(), av: null, hand: null,
};
scene.add(player.obj);
const playerLight = new THREE.PointLight('#fff4e8', 9, 7, 1.6); playerLight.position.set(0, 2.6, 1.6); player.obj.add(playerLight);
const nameTag = { sprite: null };
function rebuildPlayer() {
  if (player.av) player.obj.remove(player.av.root);
  player.av = buildAvatar(state.look);
  player.obj.add(player.av.root);
  if (nameTag.sprite) player.obj.remove(nameTag.sprite);
  nameTag.sprite = textSprite('★ ' + state.name, { size: 34, height: 0.24, color: '#ffd25c', bg: 'rgba(10,8,25,0.7)', border: '#ffd25c' });
  nameTag.sprite.position.y = 2.4; player.obj.add(nameTag.sprite);
  if (player.handItem) { player.av.parts.handR.add(player.handItem); }
}
rebuildPlayer();
const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSpriteTexture(), color: '#ff3ec9', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
glowSprite.scale.set(3, 3, 1); glowSprite.position.y = 1; glowSprite.visible = false; player.obj.add(glowSprite);

const cam = { yaw: 0, pitch: 0.32, dist: 6.5, target: new THREE.Vector3(), tele: null };

// ---------------------------------------------------------------- Input
const keys = new Set();
const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
let konamiBuf = [];
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (e.target instanceof HTMLInputElement) { if (k === 'enter' && !started) { e.preventDefault(); enterLounge(); } return; }
  konamiBuf.push(k); konamiBuf = konamiBuf.slice(-10);
  if (konamiBuf.join() === KONAMI.join()) partyTime();
  if (!started) { if (k === ' ' || k === 'e' || k === 'enter') { e.preventDefault(); enterLounge(); } return; }
  if (paused) { if (k === 'p' || k === 'escape') { e.preventDefault(); setPaused(false); } return; }
  if (k === 'p') { setPaused(true); return; }
  if (k === 'escape') { if (cam.tele) exitTelescope(); else if (ui.open) closePanel(); else setPaused(true); return; }
  if (ui.open) return;
  if (cam.tele) { if (k === 'e') exitTelescope(); return; }
  keys.add(k);
  if (k === 'e' || k === 'enter') { interact(); e.preventDefault(); }
  if (k === ' ' || e.code === 'Space') { jump(); e.preventDefault(); }
  if (k === 'g') toggleDance();
  if (k === 'm') toggleMute();
  if (k === 'h') $('#help').classList.toggle('show');
  if (k === 'n') $('#minimap').classList.toggle('hide');
  if (k.startsWith('arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

// Look around: hold the right mouse button on desktop, drag with a finger on touch screens.
let drag = null;
function look(dx, dy, s) {
  if (cam.tele) { cam.tele.yaw -= dx * 0.0008; cam.tele.pitch = clamp(cam.tele.pitch - dy * 0.0008, -0.2, 0.3); return; }
  cam.yaw -= dx * s; cam.pitch = clamp(cam.pitch + dy * s, -0.15, 1.25);
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 2 || !started) return;
  e.preventDefault();
  drag = { mouse: true };
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* pointer lock is optional */ }
});
addEventListener('mousemove', (e) => { if (drag && drag.mouse) look(e.movementX, e.movementY, 0.0035); });
addEventListener('mouseup', (e) => {
  if (e.button !== 2 || !drag || !drag.mouse) return;
  drag = null;
  if (document.pointerLockElement) document.exitPointerLock();
});
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  if (e.clientX < innerWidth * 0.4 && e.clientY > innerHeight * 0.45) return; // joystick area
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
  look(dx, dy, 0.008);
});
canvas.addEventListener('pointerup', (e) => { if (drag && drag.id === e.pointerId) drag = null; });
canvas.addEventListener('wheel', (e) => { cam.dist = clamp(cam.dist + e.deltaY * 0.005, 2.2, 12); }, { passive: true });

// Mobile joystick + buttons
const joy = { x: 0, y: 0, active: false, id: null };
if (isTouch) {
  document.body.classList.add('touch');
  const base = $('#joy'), knob = $('#joy-knob');
  base.addEventListener('pointerdown', (e) => { joy.active = true; joy.id = e.pointerId; base.setPointerCapture(e.pointerId); moveJoy(e); });
  base.addEventListener('pointermove', (e) => { if (joy.active && e.pointerId === joy.id) moveJoy(e); });
  const end = () => { joy.active = false; joy.x = joy.y = 0; knob.style.transform = 'translate(-50%,-50%)'; };
  base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
  function moveJoy(e) {
    const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    joy.x = dx; joy.y = dy; knob.style.transform = `translate(calc(-50% + ${dx * 40}px), calc(-50% + ${dy * 40}px))`;
  }
  $('#btn-e').addEventListener('pointerdown', (e) => { e.preventDefault(); if (cam.tele) exitTelescope(); else interact(); });
  $('#btn-jump').addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); });
  $('#btn-dance').addEventListener('pointerdown', (e) => { e.preventDefault(); toggleDance(); });
}
$('#btn-help').onclick = (e) => { $('#help').classList.toggle('show'); e.currentTarget.blur(); };
$('#btn-mute').onclick = (e) => { toggleMute(); e.currentTarget.blur(); };

function toggleMute() { audio.muted = !audio.muted; $('#btn-mute').textContent = audio.muted ? '🔇' : '🔊'; }

// ---------------------------------------------------------------- Player actions
function jump() {
  if (ui.open || cam.tele) return;
  if (player.mode === 'sit') { standUp(); return; }
  if (player.grounded && player.mode === 'walk') { player.vy = state.buffs.moon ? 9 : 6.2; player.grounded = false; player.dance = false; audio.tone(500, 0.12, 'sine', 0.06, 0, 900); }
}
function toggleDance() {
  if (player.mode === 'sit') standUp();
  player.dance = !player.dance;
  if (player.dance) toast('💃 Dance mode! Move to stop.');
}
function sitDown(seat) {
  if (seat.by && seat.by !== 'player') { toast('Seat taken — a bot got there first 😅'); return; }
  player.mode = 'sit'; player.seat = seat; seat.by = 'player'; player.dance = false;
  player.pos.set(seat.x, seat.y, seat.z); player.facing = seat.face; state.sitT = 0;
  toast('😌 Chilling... (move or jump to stand)');
}
function standUp() {
  if (player.seat) { player.seat.by = null; const nf = bots.nav.nearestFree(...bots.nav.cell(player.pos.x, player.pos.z)); if (nf) { const c = bots.nav.center(...nf); player.pos.x = c.x; player.pos.z = c.z; } }
  player.seat = null; player.mode = 'walk'; player.pos.y = 0;
}
function currentInteract() {
  if (player.mode === 'slip') return null;
  let best = null, bd = Infinity;
  for (const it of W.interact) {
    if (it.seat && (it.seat.by && it.seat.by !== 'player')) continue;
    if (it.seat && player.mode === 'sit') continue;
    const d = Math.hypot(player.pos.x - it.x, player.pos.z - it.z);
    if (d < it.r && d - it.r * 0.3 < bd) { bd = d - it.r * 0.3; best = it; }
  }
  return best;
}
function interact() {
  if (ui.open) return;
  const it = currentInteract();
  if (it) { audio.click(); it.fn(); }
}

function collide(p, r = 0.38) {
  for (const c of W.colliders) {
    const cx = clamp(p.x, c.minX, c.maxX), cz = clamp(p.z, c.minZ, c.maxZ);
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x += (dx / d) * (r - d); p.z += (dz / d) * (r - d); }
      else { // inside: push out along smallest axis
        const opts = [[c.minX - r - p.x, 0], [c.maxX + r - p.x, 0], [0, c.minZ - r - p.z], [0, c.maxZ + r - p.z]];
        opts.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1])); p.x += opts[0][0]; p.z += opts[0][1];
      }
    }
  }
}

function updatePlayer(dt, t) {
  const P = player;
  let mx = 0, mz = 0;
  if (!ui.open && !cam.tele) {
    if (keys.has('w') || keys.has('arrowup')) mz += 1;
    if (keys.has('s') || keys.has('arrowdown')) mz -= 1;
    if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
    if (keys.has('d') || keys.has('arrowright')) mx += 1;
    if (joy.active) { mx += joy.x; mz -= joy.y; }
  }
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }
  const moving = len > 0.1;
  if (P.mode === 'sit') {
    if (moving) standUp();
    else { state.sitT += dt; if (state.sitT > 15) unlock('couch'); }
  }
  let anim = 'idle';
  if (P.mode === 'slip') {
    P.slipT -= dt;
    P.pos.addScaledVector(P.vel, dt); P.vel.multiplyScalar(1 - dt * 2.5); collide(P.pos);
    P.facing += dt * 10 * Math.max(0, P.slipT - 0.6);
    anim = P.slipT < 0.9 ? 'slip' : 'jump';
    if (P.slipT <= 0) { P.mode = 'walk'; toast('...classic.'); }
  } else if (P.mode === 'walk') {
    const run = keys.has('shift') || (joy.active && Math.hypot(joy.x, joy.y) > 0.92);
    const speed = (run ? 7.2 : 4.4) * (state.buffs.soda ? 1.7 : 1) * (P.scale < 0.8 ? 0.8 : 1);
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    const tx = (fx * mz + rx * mx) * speed, tz = (fz * mz + rz * mx) * speed;
    P.vel.x = damp(P.vel.x, tx, 12, dt); P.vel.z = damp(P.vel.z, tz, 12, dt);
    P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt;
    collide(P.pos, 0.38 * Math.max(0.7, P.scale));
    if (moving) { P.facing = angleLerp(P.facing, Math.atan2(tx, tz), Math.min(1, dt * 12)); P.dance = false; }
    // gravity
    const grav = state.buffs.moon ? 7 : 18;
    P.vy -= grav * dt; P.pos.y += P.vy * dt;
    if (P.pos.y <= 0) { P.pos.y = 0; P.vy = 0; P.grounded = true; }
    const hs = Math.hypot(P.vel.x, P.vel.z);
    anim = !P.grounded ? 'jump' : hs > 5.5 ? 'run' : hs > 0.4 ? 'walk' : P.dance ? 'dance' : 'idle';
    if (P.dance && inZone('dj')) { state.danceT += dt; if (state.danceT > 10) unlock('dance'); }
    // Banana peel!
    if (Math.hypot(P.pos.x - W.banana.x, P.pos.z - W.banana.z) < 0.5 && hs > 1 && P.grounded) {
      P.mode = 'slip'; P.slipT = 1.6; P.vel.set(P.vel.x * 1.4, 0, P.vel.z * 1.4); audio.slip();
      egg('banana', 'Banana Peel of Destiny', 'Someone left a banana peel by the snack bar. You stepped on it. Iconic.');
      bots.bots.forEach((b) => { if (Math.hypot(b.obj.position.x - P.pos.x, b.obj.position.z - P.pos.z) < 10) b.say(pick(['LOL 😂', 'oof!', 'are you ok??', 'classic banana'])); });
    }
  } else if (P.mode === 'sit') {
    anim = 'sit';
    P.pos.set(P.seat.x, P.seat.y, P.seat.z); P.facing = P.seat.face;
  }
  P.obj.position.copy(P.pos);
  P.obj.rotation.y = P.facing;
  const targetScale = state.buffs.big ? 1.6 : state.buffs.tiny ? 0.45 : 1;
  P.scale = damp(P.scale, targetScale, 4, dt); P.obj.scale.setScalar(P.scale);
  if (player.handItem && anim === 'idle' && Math.sin(t * 0.8) > 0.6) anim = 'drink';
  animateAvatar(P.av, anim, t, Math.hypot(P.vel.x, P.vel.z) / 4.4);
  glowSprite.visible = !!state.buffs.glow;
  if (glowSprite.visible) { glowSprite.material.color.setHSL((t * 0.3) % 1, 1, 0.6); glowSprite.material.opacity = 0.6 + Math.sin(t * 6) * 0.2; }
}

const camPos = new THREE.Vector3();
function updateCamera(dt) {
  if (cam.tele) {
    const tl = cam.tele;
    camera.position.set(10, 1.75, 28.7);
    const dir = new THREE.Vector3(Math.sin(tl.yaw) * Math.cos(tl.pitch), Math.sin(tl.pitch), Math.cos(tl.yaw) * Math.cos(tl.pitch));
    camera.lookAt(camera.position.clone().add(dir));
    camera.fov = damp(camera.fov, 4, 3, dt); camera.updateProjectionMatrix();
    return;
  }
  if (Math.abs(camera.fov - 60) > 0.01) { camera.fov = damp(camera.fov, 60, 6, dt); camera.updateProjectionMatrix(); }
  const tgt = player.pos.clone(); tgt.y += 1.55 * player.scale;
  if (studioMode) { const wide = innerWidth > 800; tgt.y -= wide ? 0.45 : 0.1; if (wide) tgt.add(new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)).multiplyScalar(1.4)); else tgt.y -= 1.0; }
  cam.target.lerp(tgt, 1 - Math.exp(-12 * dt));
  const d = cam.dist * (0.6 + player.scale * 0.4);
  camPos.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)).multiplyScalar(d).add(cam.target);
  // keep the camera inside the room / balcony
  const onBalc = player.pos.z > ROOM.maxZ + 0.3;
  const m = 0.4;
  camPos.y = clamp(camPos.y, 0.4, ROOM.H - 0.4);
  if (onBalc && camPos.z > ROOM.maxZ - m) {
    camPos.x = clamp(camPos.x, ROOM.balc.minX + m, ROOM.balc.maxX - m); camPos.z = Math.min(camPos.z, ROOM.balc.maxZ + 1.5);
    if (camPos.z > ROOM.balc.maxZ - m) camPos.y = Math.max(camPos.y, 1.3);
  } else {
    camPos.x = clamp(camPos.x, ROOM.minX + m, ROOM.maxX - m); camPos.z = clamp(camPos.z, ROOM.minZ + m, ROOM.maxZ - m);
  }
  camera.position.copy(camPos);
  camera.lookAt(cam.target);
}

// ---------------------------------------------------------------- Zones / achievements / eggs
function inZone(id) { const z = W.zones.find((q) => q.id === id); const p = player.pos; return z && p.x > z.minX && p.x < z.maxX && p.z > z.minZ && p.z < z.maxZ; }
function checkZones() {
  const p = player.pos;
  for (const z of W.zones) {
    if (p.x > z.minX && p.x < z.maxX && p.z > z.minZ && p.z < z.maxZ && !state.zones.has(z.id)) {
      state.zones.add(z.id); audio.discover();
      toast(`📍 Discovered: <b>${z.name}</b> (${state.zones.size}/${W.zones.length})`, z.color);
      if (state.zones.size === W.zones.length) unlock('explorer');
      updateHud();
    }
  }
}
function unlock(id) {
  if (state.ach.has(id)) return;
  const a = ACH.find((q) => q.id === id); if (!a) return;
  state.ach.add(id); audio.achievement();
  toast(`🏆 <b>Achievement unlocked:</b> ${a.name}<br><small>${a.desc}</small>`, '#ffd25c', 4500);
  W.drawBoard(ACH, state.ach); updateHud();
  confetti(player.pos.clone().add(new THREE.Vector3(0, 2, 0)), 60, 3);
}
function egg(id, title, msg) {
  if (!state.eggs.has(id)) {
    state.eggs.add(id);
    audio.achievement();
    toast(`🥚 <b>EASTER EGG FOUND!</b> (${state.eggs.size}/${EGG_TOTAL})<br>${title}`, '#7dff6a', 4500);
    card({ title: `🥚 ${title}`, color: '#7dff6a', html: `<p>${msg}</p><p class="muted">Easter eggs found: ${state.eggs.size}/${EGG_TOTAL}</p>` });
    if (state.eggs.size >= EGG_TOTAL) unlock('eggs');
    updateHud();
  } else toast(msg);
}

// ---------------------------------------------------------------- UI helpers
function toast(html, color = '#35e7ff', ms = 3000) {
  const el = document.createElement('div'); el.className = 'toast'; el.style.setProperty('--c', color); el.innerHTML = html;
  $('#toasts').appendChild(el);
  setTimeout(() => el.classList.add('out'), ms); setTimeout(() => el.remove(), ms + 400);
}
let closeCurrent = null;
function openPanel(html, onClose) {
  closePanel(true);
  ui.open = true; keys.clear();
  const ov = $('#overlay'); ov.innerHTML = html; ov.classList.add('show');
  closeCurrent = onClose || null;
  ov.querySelectorAll('.x').forEach((b) => (b.onclick = () => closePanel()));
  return ov;
}
function closePanel(silent) {
  const ov = $('#overlay');
  if (!ui.open) return;
  const cb = closeCurrent; closeCurrent = null;
  ov.classList.remove('show', 'side'); ov.innerHTML = '';
  ui.open = false; studioMode = false;
  if (cb) cb();
  if (!silent) audio.click();
}
function card({ title, html, color = '#35e7ff', buttons = [] }) {
  const ov = openPanel(`<div class="panel card" style="--c:${color}"><button class="x">✕</button><h2>${title}</h2>${html}<div class="btns">${buttons.map((b, i) => `<button data-i="${i}">${b.label}</button>`).join('')}</div></div>`);
  ov.querySelectorAll('.btns button').forEach((el) => (el.onclick = () => buttons[+el.dataset.i].fn()));
}

function playGame(id) {
  audio.coin();
  ui.open = true; keys.clear();
  const ov = $('#overlay'); ov.classList.add('show');
  unlock('arcade');
  audio.setMuffled(true);
  closeCurrent = () => audio.setMuffled(false);
  const near = bots.bots.filter((b) => Math.hypot(b.obj.position.x - player.pos.x, b.obj.position.z - player.pos.z) < 6);
  if (near.length) pick(near).say(pick(['go go go!', 'you got this!', 'beat my score 😤']));
  const closeGame = openGame(id, ov, audio, (score, closed) => {
    if (score >= HIGH[id]) unlock('highscore');
    if (id === 'pong' && score >= 50) { unlock('pong'); }
    if (closed) { ov.classList.remove('show'); ui.open = false; audio.setMuffled(false); closeCurrent = null; }
  });
  closeCurrent = () => { closeGame(); audio.setMuffled(false); };
}

const SNACKS = [
  { id: 'soda', icon: '🥤', name: 'Turbo Soda', desc: 'Zoom around 70% faster for 25s', dur: 25, color: '#35e7ff' },
  { id: 'moon', icon: '🍬', name: 'Moon Gum', desc: 'Low gravity mega-jumps for 25s', dur: 25, color: '#a06bff' },
  { id: 'glow', icon: '🥛', name: 'Glow Shake', desc: 'You literally glow for 30s', dur: 30, color: '#ff3ec9' },
  { id: 'popcorn', icon: '🍿', name: 'Golden Popcorn', desc: 'Instant confetti party', dur: 0, color: '#ffd25c' },
  { id: 'burger', icon: '🍔', name: 'Mystery Burger', desc: 'Might make you giant. Might make you tiny.', dur: 20, color: '#ff7a00' },
  { id: 'slushie', icon: '🧊', name: 'Galaxy Slushie', desc: 'Brain freeze… in COLOR (15s)', dur: 15, color: '#7dff6a' },
];
function openSnacks() {
  const ov = openPanel(`<div class="panel card wide" style="--c:#ff3ec9"><button class="x">✕</button><h2>🍹 VIP Snack Bar</h2><p class="muted">Barista Bot: "Everything's free for VIPs. Choose wisely… or don't!"</p>
    <div class="snacks">${SNACKS.map((s) => `<button class="snack" data-id="${s.id}" style="--c:${s.color}"><span class="ic">${s.icon}</span><b>${s.name}</b><small>${s.desc}</small><em>FREE</em></button>`).join('')}</div></div>`);
  ov.querySelectorAll('.snack').forEach((b) => (b.onclick = () => { closePanel(true); eat(b.dataset.id); }));
}
const handGeo = { soda: () => new THREE.CylinderGeometry(0.05, 0.05, 0.16, 12), shake: () => new THREE.CylinderGeometry(0.06, 0.045, 0.2, 12) };
function eat(id) {
  const s = SNACKS.find((q) => q.id === id);
  state.snacks.add(id); if (state.snacks.size >= 3) unlock('snack');
  audio.gulp();
  bots.bartender.say(pick(['Enjoy! 😋', 'Great choice!', 'One ' + s.name + ', coming up!', 'On the house!']));
  // In-hand item
  if (player.handItem) player.handItem.parent?.remove(player.handItem);
  const item = new THREE.Mesh(id === 'glow' ? handGeo.shake() : handGeo.soda(), new THREE.MeshBasicMaterial({ color: new THREE.Color(s.color).multiplyScalar(1.8) }));
  item.position.y = -0.02; player.handItem = item; player.av.parts.handR.add(item);
  setTimeout(() => { if (player.handItem === item) { item.parent?.remove(item); player.handItem = null; } }, 20000);
  if (id === 'popcorn') { confetti(player.pos.clone().add(new THREE.Vector3(0, 2, 0)), 160, 6); audio.pop(); toast('🍿 POP POP POP!'); return; }
  if (id === 'burger') { const big = Math.random() < 0.5; delete state.buffs.big; delete state.buffs.tiny; state.buffs[big ? 'big' : 'tiny'] = { t: s.dur, name: big ? '🍔 GIANT MODE' : '🍔 tiny mode' }; toast(big ? '🍔 You are now ENORMOUS!' : '🍔 You are now teeny tiny!'); return; }
  state.buffs[id] = { t: s.dur, name: `${s.icon} ${s.name}` };
  toast(`${s.icon} ${s.name}: ${s.desc}`, s.color);
}
function updateBuffs(dt) {
  const el = $('#buffs'); let html = '';
  for (const [k, b] of Object.entries(state.buffs)) {
    b.t -= dt; if (b.t <= 0) { delete state.buffs[k]; continue; }
    html += `<div class="buff">${b.name} <span>${Math.ceil(b.t)}s</span></div>`;
  }
  if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  canvas.style.filter = state.buffs.slushie ? `hue-rotate(${(performance.now() / 8) % 360}deg) saturate(1.6)` : '';
}

function openDJ() {
  const render = () => `<div class="panel card wide" style="--c:#35e7ff"><button class="x">✕</button><h2>🎧 DJ VOLT's Booth</h2><p class="muted">DJ Volt: "Yo VIP! Take the controls — don't break anything."</p>
    <div class="tracks">${TRACKS.map((tr, i) => `<button class="track ${i === audio.track ? 'on' : ''}" data-i="${i}"><b>${tr.name}</b><small>${tr.bpm} BPM</small></button>`).join('')}</div>
    <div class="djbtns"><button class="big drop">💥 DROP THE BEAT</button><button class="big horn">📯 AIRHORN</button><button class="big party">🪩 PARTY MODE</button></div>
    <label class="vol">Music volume <input type="range" min="0" max="1" step="0.05" value="${audio.musicVol}"></label></div>`;
  const ov = openPanel(render());
  const bind = () => {
    ov.querySelectorAll('.track').forEach((b) => (b.onclick = () => { audio.setTrack(+b.dataset.i); audio.airhorn(); toast(`🎵 Now playing: ${TRACKS[audio.track].name}`); ov.innerHTML = render(); ov.querySelector('.x').onclick = () => closePanel(); bind(); updateHud(); }));
    ov.querySelector('.drop').onclick = () => { audio.triggerDrop(); unlock('dj'); toast('💥 Drop incoming… get ready!', '#ff3ec9'); setTimeout(() => { bots.cheerAll(3); confetti(new THREE.Vector3(-20, 6, -1), 200, 10); }, (60 / TRACKS[audio.track].bpm) * 4 * 1000 + 300); };
    ov.querySelector('.horn').onclick = () => { audio.airhorn(); bots.cheerAll(1.5); };
    ov.querySelector('.party').onclick = () => { closePanel(true); partyTime(true); };
    ov.querySelector('input').oninput = (e) => { audio.musicVol = +e.target.value; };
  };
  bind();
}

let studioMode = false;
function openStudio() {
  const p = W.special.studio;
  player.pos.set(p.x, 0, p.z); player.facing = Math.PI / 2; player.mode = 'walk'; player.vel.set(0, 0, 0); player.dance = false;
  studioMode = true; cam.yaw = Math.PI / 2; cam.pitch = 0.12; cam.dist = 4.2;
  const sw = (key, list) => `<div class="sw">${list.map((c) => `<button class="swatch ${state.look[key] === c ? 'on' : ''}" data-k="${key}" data-v="${c}" style="background:${c}"></button>`).join('')}</div>`;
  const opts = (key, label) => `<div class="row"><h4>${label}</h4><div class="opts">${OPTIONS[key].map(([v, n]) => `<button class="opt ${state.look[key] === v ? 'on' : ''}" data-k="${key}" data-v="${v}">${n}<i>FREE</i></button>`).join('')}</div></div>`;
  const render = () => `<div class="panel studio" style="--c:#ff3ec9"><button class="x">✕</button><h2>👔 Style Studio</h2><p class="muted">Every item is free. You're VIP, after all.</p>
    <div class="scroll">
      <div class="row"><h4>VIP Name</h4><input class="name" maxlength="16" value="${state.name.replace(/"/g, '')}"></div>
      ${opts('outfit', 'Outfit')}<div class="row"><h4>Suit / Outfit Color</h4>${sw('color', OPTIONS.color)}</div>
      ${opts('hat', 'Headwear')}${opts('glasses', 'Eyewear')}${opts('extra', 'Bling & Gear')}${opts('aura', 'VIP Aura')}
      ${opts('hair', 'Hair')}<div class="row"><h4>Hair Color</h4>${sw('hairColor', OPTIONS.hairColor)}</div>
      <div class="row"><h4>Skin</h4>${sw('skin', OPTIONS.skin)}</div>
    </div>
    <div class="btns"><button class="rand">🎲 Randomize</button><button class="done">✔ Looking good!</button></div></div>`;
  const ov = openPanel(render(), () => { studioMode = false; cam.dist = 6.5; cam.pitch = 0.32; });
  ov.classList.add('side');
  const bind = () => {
    ov.querySelector('.x').onclick = () => closePanel();
    ov.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { state.look[b.dataset.k] = b.dataset.v; changed(); }));
    ov.querySelector('.rand').onclick = () => { const r = randomLook(); r.aura = pick(OPTIONS.aura)[0]; Object.assign(state.look, r); changed(); };
    ov.querySelector('.done').onclick = () => { closePanel(); toast('✨ Fresh fit unlocked! The bots are jealous.', '#ff3ec9'); bots.bots.forEach((b) => { if (Math.random() < 0.4) b.say(pick(['😍 that fit!', 'drip check ✅', 'VIP STYLE'])); }); };
    const nm = ov.querySelector('.name');
    nm.onchange = () => applyName(nm.value);
    nm.onkeydown = (e) => e.stopPropagation();
  };
  const changed = () => {
    audio.blip(); storeSet('look', state.look); rebuildPlayer(); unlock('fashion');
    const sc = ov.querySelector('.scroll').scrollTop; ov.innerHTML = render(); ov.querySelector('.scroll').scrollTop = sc; bind();
  };
  bind();
}

function carCard(spec, i, fx) {
  state.carsSeen.add(i); if (state.carsSeen.size >= 3) unlock('cars');
  card({
    title: `🏎️ ${spec.name}`, color: spec.glow,
    html: `<div class="stats"><div><small>POWER</small><b>${spec.hp}</b></div><div><small>TOP SPEED</small><b>${spec.top}</b></div><div><small>0-60</small><b>${spec.zero}</b></div><div><small>PRICE</small><b>FREE*</b></div></div><p>${spec.note}</p><p class="muted">*Display only. The keys are in a vault on the moon.</p>`,
    buttons: [
      { label: '🔥 Rev engine', fn: () => { audio.rev(); fx.rev(); } },
      { label: '📯 Honk', fn: () => audio.honk() },
      { label: '💡 Flash lights', fn: () => { fx.flash(); audio.blip(); } },
    ],
  });
}
function trophyCard(tr) {
  card({ title: `🏆 ${tr.name}`, color: '#ffd25c', html: `<p>${tr.desc}</p><p class="muted">Your own achievements are on the board to the right →  (${state.ach.size}/${ACH.length})</p>` });
}

function enterTelescope() {
  const s = W.secretIsland.position;
  const dir = new THREE.Vector3(s.x - 10, s.y + 45 - 1.75, s.z - 28.7).normalize();
  cam.tele = { yaw: Math.atan2(dir.x, dir.z), pitch: Math.asin(dir.y) };
  $('#scope').classList.add('show');
  if (W.telescope) W.telescope.visible = false;
  audio.whoosh();
  toast('🔭 Drag to look around. Press E / Esc to stop.');
  setTimeout(() => { if (cam.tele) egg('telescope', 'The UFO Sighting', 'Through the telescope you spot a hidden island far past the city... and a UFO beaming up a cow. Nobody at the bar believes you.'); }, 3500);
}
function exitTelescope() { cam.tele = null; if (W.telescope) W.telescope.visible = true; $('#scope').classList.remove('show'); }

function claw() {
  const prizes = ['a rubber chicken 🐔', 'a tiny gold crown 👑', 'a plush AUG orb 🔵', 'absolutely nothing 😐', 'a sock. just one. 🧦', 'a VIP sticker ⭐', 'a coupon for 0% off'];
  const p = pick(prizes);
  if (p.includes('nothing')) { audio.tone(200, 0.4, 'sawtooth', 0.1, 0, 90); toast(`🕹️ The claw grabbed... ${p}`); }
  else { audio.coin(); toast(`🕹️ YOU WON ${p}!`, '#ff3ec9'); confetti(new THREE.Vector3(-17.8, 2, -19.5), 40, 2); }
}
function doNotPress(pos) {
  state.pressCount++;
  audio.airhorn(); audio.pop();
  confetti(pos.clone().add(new THREE.Vector3(0, 0.5, 0)), 250, 9);
  bots.cheerAll(2.5);
  const lines = ['You pressed it. Of course you did.', 'Seriously? Again?', 'Okay FINE. Party time.', 'The button is tired now.', 'The button has filed a complaint.'];
  const msg = lines[Math.min(state.pressCount - 1, lines.length - 1)];
  egg('button', 'The Forbidden Button', 'It said DO NOT PRESS. You pressed it. A confetti cannon fires and everyone cheers anyway.');
  if (state.pressCount > 1) toast(`🔴 ${msg}`, '#ff3e5f');
  if (state.pressCount === 3) partyTime(true);
}
let partyT = 0;
function partyTime(fromUi) {
  if (!started) return;
  partyT = 30; G.partyMode = true;
  audio.airhorn(); audio.triggerDrop();
  confetti(player.pos.clone().add(new THREE.Vector3(0, 3, 0)), 300, 12);
  toast('🪩 <b>PARTY MODE ACTIVATED!</b> Everybody dance!', '#ff3ec9', 4000);
  if (!fromUi) egg('konami', 'The Konami Code', '↑↑↓↓←→←→BA — the ancient gamer spell. PARTY MODE activated for the whole lounge!');
  bots.bots.forEach((b) => b.say(pick(['PARTY!!! 🪩', 'LET\'S GOOO', 'who did that?!', '🕺💃🕺'])));
}

// ---------------------------------------------------------------- HUD + minimap
function updateHud() {
  $('#stat-zones').textContent = `${state.zones.size}/${W.zones.length}`;
  $('#stat-eggs').textContent = `${state.eggs.size}/${EGG_TOTAL}`;
  $('#stat-ach').textContent = `${state.ach.size}/${ACH.length}`;
  $('#np').textContent = G.trackName();
}
const mm = $('#minimap canvas'), mg = mm.getContext('2d');
const MS = 2.6, mmX = (x) => (x - ROOM.minX) * MS + 4, mmZ = (z) => (z - ROOM.minZ) * MS + 4;
function drawMinimap() {
  mg.clearRect(0, 0, mm.width, mm.height);
  mg.fillStyle = 'rgba(12,10,28,0.85)'; mg.strokeStyle = '#35e7ff'; mg.lineWidth = 1.5;
  mg.fillRect(mmX(ROOM.minX), mmZ(ROOM.minZ), 64 * MS, 44 * MS); mg.strokeRect(mmX(ROOM.minX), mmZ(ROOM.minZ), 64 * MS, 44 * MS);
  mg.fillRect(mmX(-14), mmZ(22), 28 * MS, 8 * MS); mg.strokeRect(mmX(-14), mmZ(22), 28 * MS, 8 * MS);
  for (const z of W.zones) {
    const found = state.zones.has(z.id);
    mg.fillStyle = found ? z.color + '55' : 'rgba(255,255,255,0.05)';
    mg.fillRect(mmX(z.minX) + 1, mmZ(z.minZ) + 1, (z.maxX - z.minX) * MS - 2, (z.maxZ - z.minZ) * MS - 2);
    if (!found) { mg.fillStyle = 'rgba(255,255,255,0.35)'; mg.font = 'bold 10px Arial'; mg.textAlign = 'center'; mg.fillText('?', mmX((z.minX + z.maxX) / 2), mmZ((z.minZ + z.maxZ) / 2) + 4); }
  }
  mg.fillStyle = '#fff';
  for (const b of bots.allBots()) { mg.beginPath(); mg.arc(mmX(b.obj.position.x), mmZ(b.obj.position.z), 1.6, 0, 7); mg.fill(); }
  const px = mmX(player.pos.x), pz = mmZ(player.pos.z);
  mg.save(); mg.translate(px, pz); mg.rotate(-player.facing + Math.PI);
  mg.fillStyle = '#ffd25c'; mg.beginPath(); mg.moveTo(0, -6); mg.lineTo(4.5, 4.5); mg.lineTo(-4.5, 4.5); mg.closePath(); mg.fill(); mg.restore();
}

// ---------------------------------------------------------------- Start
let started = false;
const nameInput = $('#vip-name');
nameInput.value = state.name;
function applyName(raw) {
  const n = String(raw || '').replace(/[<>]/g, '').trim().slice(0, 16);
  if (!n || n === state.name) return;
  state.name = n; storeSet('name', n); rebuildPlayer();
}
function enterLounge() {
  if (started) return;
  applyName(nameInput.value);
  nameInput.blur();
  started = true;
  try { audio.init(); } catch (err) { console.warn('Audio unavailable', err); }
  canvas.focus();
  cam.yaw = 0; cam.pitch = 0.32; cam.dist = 6.5;
  $('#intro').classList.add('hide');
  setTimeout(() => $('#intro').remove(), 900);
  setTimeout(() => unlock('welcome'), 800);
  setTimeout(() => toast('Explore the lounge! Find the <b>8 hidden easter eggs</b> 🥚', '#7dff6a', 5000), 2500);
  updateHud();
}
$('#enter').addEventListener('click', enterLounge);
$('#enter').disabled = false;
$('#enter').textContent = 'ENTER THE LOUNGE';
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------- Loop
const clock = new THREE.Clock();
// ---------------------------------------------------------------- Pause
let paused = false;
function setPaused(p) {
  if (!started || p === paused) return;
  paused = p; window.__augPaused = p;
  keys.clear(); drag = null; joy.active = false; joy.x = joy.y = 0;
  if (document.pointerLockElement) document.exitPointerLock();
  $('#pause').hidden = !p;
  $('#btn-pause').textContent = p ? '▶' : '⏸';
  $('#btn-pause').title = p ? 'Resume (P)' : 'Pause (P)';
  if (audio.ctx) { if (p) audio.ctx.suspend(); else audio.ctx.resume(); }
  if (!p) { clock.getDelta(); canvas.focus(); }
}
$('#btn-pause').onclick = (e) => { setPaused(!paused); e.currentTarget.blur(); };
$('#resume').onclick = () => setPaused(false);
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
addEventListener('blur', () => setPaused(true));
let t = 0, perfAcc = 0, perfFrames = 0, mmAcc = 0;
const DJPOS = new THREE.Vector2(-27, -1);
function frame() {
  requestAnimationFrame(frame);
  if (paused) return;
  const rawDt = clock.getDelta(), dt = Math.min(0.05, rawDt);
  t += dt;
  const mu = audio.now();
  for (const u of W.updaters) u(dt, t, mu);
  bots.update(dt, t, mu, player.pos);
  updatePlayer(dt, t);
  updateCamera(dt);
  updateConfetti(dt);
  if (started) {
    updateBuffs(dt);
    checkZones();
    const it = !ui.open && !cam.tele ? currentInteract() : null;
    const pr = $('#prompt');
    const label = it ? `<kbd>${isTouch ? '✋' : 'E'}</kbd> ${it.label}` : '';
    if (pr.dataset.l !== label) { pr.innerHTML = label; pr.dataset.l = label; pr.classList.toggle('show', !!it); }
    $('#btn-e')?.classList.toggle('ready', !!it || !!cam.tele);
    // Music proximity
    const d = DJPOS.distanceTo(new THREE.Vector2(player.pos.x, player.pos.z));
    const onBalc = player.pos.z > ROOM.maxZ;
    audio.setProximity(onBalc ? 0.35 : clamp(1.15 - (d - 10) / 40, 0.45, 1));
    if (!ui.open) audio.setMuffled(onBalc);
    if (partyT > 0) { partyT -= dt; if (partyT <= 0) { G.partyMode = false; toast('Party mode over… for now 😎'); } }
    mmAcc += dt; if (mmAcc > 0.1) { mmAcc = 0; drawMinimap(); }
  } else {
    // Intro: slow orbit
    cam.yaw = Math.sin(t * 0.1) * 0.6; cam.pitch = 0.25; cam.dist = 9;
  }
  bloom.strength = G.partyMode ? 0.85 + mu.pulse * 0.3 : 0.6 + (mu.sec === 'drop' ? mu.pulse * 0.2 : 0);
  composer.render();
  // Adaptive quality
  perfAcc += rawDt; perfFrames++;
  if (perfAcc > 3) {
    const fps = perfFrames / perfAcc; perfAcc = 0; perfFrames = 0;
    if (fps < 32 && pixelRatio > 0.6) { pixelRatio = Math.max(0.6, pixelRatio - 0.2); renderer.setPixelRatio(pixelRatio); composer.setPixelRatio(pixelRatio); composer.setSize(innerWidth, innerHeight); }
  }
}
frame();
window.__aug = { player, cam, state, W, bots, G, unlock, egg, renderer };
