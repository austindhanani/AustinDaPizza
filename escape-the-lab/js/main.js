import { input, initTouchControls } from './engine/input.js';
import { audio } from './engine/audio.js';
import { clampDt } from './systems/antiCheat.js';
import { Player } from './entities/player.js';
import { Level, TOTAL_CHECKPOINTS } from './world/level.js';
import { Camera, drawBackground, drawWorld, drawPlayer, ParticleSystem, VictoryFX } from './render.js';
import { Timer, formatTime } from './systems/timer.js';
import { CoinBank, computeEscapeReward } from './systems/coins.js';
import { CosmeticsStore } from './systems/cosmetics.js';
import { validateRun } from './systems/antiCheat.js';
import { submitScore } from './systems/leaderboard.js';
import { loadJSON, saveJSON, runEconomyResetOnce } from './systems/save.js';
import { UI } from './ui.js';

runEconomyResetOnce(2);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let viewW = window.innerWidth, viewH = window.innerHeight;
let dpr = Math.min(2, window.devicePixelRatio || 1);

function resize() {
  viewW = window.innerWidth; viewH = window.innerHeight;
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  canvas.style.width = viewW + 'px';
  canvas.style.height = viewH + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();
initTouchControls();

const coinBank = new CoinBank();
const cosmetics = new CosmeticsStore();
const timer = new Timer();
const camera = new Camera();
const particles = new ParticleSystem();
const victoryFX = new VictoryFX();

let level = null;
let player = null;
let state = 'start'; // start | playing | paused | victory
let prevAlive = true;
let respawnTimer = 0;
let totalCoinsAvailable = 0;

const FUNNY_LINES = [
  "You pressed it anyway, didn't you?",
  'Nothing happened. Or did it?',
  'A distant alarm blares for no reason.',
  'The button was, in fact, decorative.',
];

const ui = new UI({
  coinBank,
  cosmetics,
  handlers: {
    onPlay: beginRun,
    onResume: () => { state = 'playing'; ui.hidePause(); },
    onRestart: () => { ui.hidePause(); beginRun(); },
    onQuit: quitToMenu,
  },
});

const LOADING_SCREEN_MS = 2000;

function beginRun() {
  ui.hideStartScreen();
  ui.hideVictory();
  ui.showLoadingScreen();
  state = 'loading';
  setTimeout(() => {
    ui.hideLoadingScreen();
    startRun();
  }, LOADING_SCREEN_MS);
}

function startRun() {
  level = new Level();
  totalCoinsAvailable = level.rooms.reduce((sum, r) => sum + r.coins.length, 0);
  const sp = level.spawnPoint();
  player = new Player(sp.x, sp.y);
  player.setCheckpoint(sp.x, sp.y, 1);
  player.speedBoostMul = cosmetics.speedMultiplier();
  player.invincible = cosmetics.isInvincible();
  player.flying = cosmetics.canFly();
  prevAlive = true;
  respawnTimer = 0;
  coinBank.resetRun();
  particles.reset();
  timer.start();
  audio.stopAlarm();
  camera.x = Math.max(0, sp.x - viewW * 0.42);
  camera.y = 0;
  ui.hideStartScreen();
  ui.hideVictory();
  ui.showHUD();
  state = 'playing';
}

function quitToMenu() {
  if (coinBank.runCoins > 0) coinBank.commitRun();
  timer.stop();
  audio.stopAlarm();
  ui.hidePause();
  ui.hideHUD();
  state = 'start';
  ui.showStartScreen();
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'checkpoint') {
      ui.toast(`✅ Checkpoint ${ev.index}/${TOTAL_CHECKPOINTS} saved — ${ev.name}`);
    } else if (ev.type === 'enterRoom') {
      ui.roomBanner(ev.name.toUpperCase());
    } else if (ev.type === 'coin') {
      coinBank.collect(1);
    } else if (ev.type === 'funny') {
      ui.toast(FUNNY_LINES[Math.floor(Math.random() * FUNNY_LINES.length)]);
    } else if (ev.type === 'switch') {
      ui.toast('⚡ Relay activated');
    } else if (ev.type === 'lockdown') {
      ui.toast('🚨 LOCKDOWN ENGAGED — GET TO THE EXIT!');
      audio.startAlarm();
    } else if (ev.type === 'escape') {
      finishRun();
    }
  }
}

function finishRun() {
  timer.stop();
  audio.stopAlarm();
  audio.victory();
  const elapsedMs = timer.elapsedMs();
  const checkpointsReached = new Set([...level.activatedCheckpoints].filter((i) => i > 0));
  const { valid, reasons } = validateRun({
    elapsedMs,
    checkpointsReached,
    totalCheckpoints: TOTAL_CHECKPOINTS,
    coinsCollected: coinBank.runCoins,
    totalCoinsAvailable,
  });
  if (!valid) console.warn('Run failed validation, rewards withheld:', reasons);

  const prevBest = loadJSON('bestTimeMs', null);
  const isNewBest = valid && (prevBest == null || elapsedMs < prevBest);

  const bonus = valid ? computeEscapeReward(elapsedMs, isNewBest) : 0;
  if (bonus > 0) coinBank.collect(bonus);
  coinBank.commitRun();

  if (isNewBest) saveJSON('bestTimeMs', elapsedMs);
  const bestMs = isNewBest ? elapsedMs : (prevBest ?? elapsedMs);
  if (valid) submitScore(elapsedMs);

  ui.hideHUD();
  ui.showVictory({ timeMs: elapsedMs, bestMs, isNewBest, coinsEarned: bonus, addedToLeaderboard: valid });
  victoryFX.start(valid ? cosmetics.victoryEffect() : 'victory_none', viewW, viewH);
  state = 'victory';
  if (!valid) ui.toast('Run flagged as invalid — bonus coins withheld.');
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (state === 'playing') { state = 'paused'; ui.showPause(); audio.resume(); }
    else if (state === 'paused') { state = 'playing'; ui.hidePause(); }
  }
});

let lastT = performance.now();
function frame(now) {
  const rawDt = (now - lastT) / 1000;
  lastT = now;
  const dt = clampDt(rawDt);

  if (state === 'playing') {
    input.consumePause();
    const room = level.update(dt, player, input);
    const events = level.drainEvents();
    handleEvents(events);

    if (player.alive && !prevAlive) {
      // resurrected (shouldn't normally fire; guard kept for symmetry)
    }
    if (!player.alive && prevAlive) {
      ui.flashDeath();
      respawnTimer = 0.7;
    }
    prevAlive = player.alive;
    if (!player.alive) {
      respawnTimer -= dt;
      if (respawnTimer <= 0) {
        level.resetDynamicState();
        player.respawn();
      }
    }

    camera.follow(player, level.worldWidth, viewW, viewH, dt);
    ui.updateHUD({
      checkpoint: level.currentCheckpointIndex,
      total: TOTAL_CHECKPOINTS,
      coins: coinBank.total + coinBank.runCoins,
      timeMs: timer.elapsedMs(),
      bestMs: loadJSON('bestTimeMs', null),
    });

    ctx.clearRect(0, 0, viewW, viewH);
    drawBackground(ctx, camera, viewW, viewH, room, level.time);
    drawWorld(ctx, level, camera, viewW, viewH, level.time);
    drawPlayer(ctx, player, camera, level.time, cosmetics.trailColor(), cosmetics.emoteId());
    particles.update(dt);
    particles.draw(ctx, camera);
    if (level.lockdownActive && !level.escaped) drawLockdownVignette(ctx, viewW, viewH, level.time);
  } else if (state === 'paused') {
    // freeze — just keep last frame, no updates
  } else if (state === 'victory') {
    victoryFX.update(dt, viewW, viewH);
    ctx.clearRect(0, 0, viewW, viewH);
    if (level) {
      drawBackground(ctx, camera, viewW, viewH, level.roomAt(player.x), level.time);
      drawWorld(ctx, level, camera, viewW, viewH, level.time);
      drawPlayer(ctx, player, camera, level.time, cosmetics.trailColor(), cosmetics.emoteId());
    }
    ctx.save();
    ctx.fillStyle = 'rgba(3,5,7,0.55)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
    victoryFX.draw(ctx, viewW, viewH);
  } else {
    ctx.clearRect(0, 0, viewW, viewH);
    drawBackground(ctx, camera, viewW, viewH, null, performance.now() / 1000);
  }

  requestAnimationFrame(frame);
}

function drawLockdownVignette(c, w, h, t) {
  c.save();
  const pulse = 0.18 + 0.1 * Math.sin(t * 6);
  const grad = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
  grad.addColorStop(0, 'rgba(255,20,40,0)');
  grad.addColorStop(1, `rgba(255,20,40,${pulse + 0.25})`);
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  c.restore();
}

ui.showStartScreen();
requestAnimationFrame((t) => { lastT = t; requestAnimationFrame(frame); });
