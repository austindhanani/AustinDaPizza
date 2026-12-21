/*
 * DASHCORE — game controller: state machine, input, game loop, UI screens.
 * States: menu | playing | paused | dead | over
 */
(function () {
  'use strict';

  const L = window.DCLogic, C = L.C;
  const Save = window.DCSave, Music = window.DCMusic;
  const { SKINS, drawPreview } = window.DCSkins;
  const { Renderer, ENVS, envIndexFor } = window.DCRender;

  const $ = (id) => document.getElementById(id);
  const save = Save.load();

  const canvas = $('game');
  const renderer = new Renderer(canvas);
  renderer.setQuality(save.graphics);
  Music.setVolume(save.musicVolume);
  Music.setMuted(save.musicMuted);

  // ------------------------------------------------------------------ state
  const game = {
    state: 'menu',
    mode: 'endless',
    player: L.createPlayer(),
    prevX: 0, prevY: 0,
    obs: [],
    gen: new L.Generator(),
    time: 0,
    dist: 0,
    acc: 0,
    buffer: 0,
    env: 0,
    prevBest: 0,
    announcedBest: false,
    deadT: 0, overT: 0,
    shake: 0, flash: 0,
    newUnlocks: [],
    vis: { angle: 0, sx: 1, sy: 1, visible: true }
  };
  const particles = [];
  const demo = { player: L.createPlayer(), timer: 0.6, vis: { angle: 0, sx: 1, sy: 1, visible: true } };
  let elapsed = 0;

  const skin = () => SKINS[save.selectedSkin] || SKINS[0];

  // ------------------------------------------------------------------ screens
  let activeScreen = 'screen-menu';
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    activeScreen = id;
    if (id === 'screen-skins') refreshSkins();
    if (id === 'screen-best') refreshBest();
    if (id === 'screen-settings') refreshSettings();
  }
  function hideScreens() {
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    activeScreen = null;
  }

  // ------------------------------------------------------------------ toasts
  const toastEl = $('toast');
  const toastQueue = [];
  let toastBusy = false;
  function toast(text, cls) {
    toastQueue.push({ text, cls });
    if (!toastBusy) nextToast();
  }
  function nextToast() {
    const t = toastQueue.shift();
    if (!t) { toastBusy = false; return; }
    toastBusy = true;
    toastEl.className = '';
    void toastEl.offsetWidth; // restart animation
    toastEl.textContent = t.text;
    toastEl.className = 'show ' + (t.cls || '');
    setTimeout(nextToast, 1500);
  }
  function clearToasts() { toastQueue.length = 0; toastBusy = false; toastEl.className = ''; }

  // ------------------------------------------------------------------ run control
  function startRun(mode) {
    game.mode = mode;
    const jm = save.codeAustin && save.highJump ? C.HIGH_JUMP_MUL : 1;
    game.player = L.createPlayer(jm);
    game.gen.jumpMul = jm;
    game.invincible = mode === 'endless' && !!(save.code0308 && save.invincible);
    const perks = [];
    if (jm !== 1) perks.push('HIGH JUMP');
    if (game.invincible) perks.push('INVINCIBLE');
    $('hud-perk').textContent = perks.join(' · ');
    $('hud-perk').classList.toggle('hidden', !perks.length);
    $('btn-endrun').classList.toggle('hidden', !game.invincible);
    $('btn-pause-endrun').classList.toggle('hidden', !game.invincible);
    game.prevX = game.player.x; game.prevY = 0;
    game.obs = [];
    game.gen.reset();
    game.time = 0; game.dist = 0; game.acc = 0; game.buffer = 0;
    game.env = 0; game.deadT = 0; game.overT = 0; game.shake = 0; game.flash = 0; game.ghost = 0;
    game.prevBest = save.bestDistance;
    game.announcedBest = false;
    game.newUnlocks = [];
    game.vis = { angle: 0, sx: 1, sy: 1, visible: true };
    particles.length = 0;
    clearToasts();
    ensureObstacles();
    game.lastResult = null;
    game.committed = false;
    game.endedManually = false;
    game.checkpoint = 0;
    renderer.setEnv(0, true);
    Music.play(1, true);
    $('practice-badge').classList.toggle('hidden', mode !== 'practice');
    $('hud').classList.remove('hidden');
    updateHud();
    hideScreens();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    game.state = 'playing';
  }

  function ensureObstacles() {
    const ahead = game.player.x + renderer.viewBlocks + 12;
    let guard = 0;
    while (game.gen.cursor < ahead && guard++ < 20) game.gen.next(game.obs);
    // prune obstacles that are well behind the camera
    const behind = game.player.x - renderer.playerScreenX / renderer.scale - 3;
    let cut = 0;
    while (cut < game.obs.length && game.obs[cut].x + game.obs[cut].w < behind) cut++;
    if (cut) game.obs.splice(0, cut);
  }

  function crash() {
    game.state = 'dead';
    game.deadT = 0;
    game.vis.visible = false;
    game.shake = 1;
    explode(game.player.x + 0.5, game.player.y + 0.5, skin().color);
    commitRun();
  }

  /** Save records from an Endless run (on crash or quitting mid-run). */
  function commitRun() {
    if (game.mode !== 'endless' || game.committed) return game.lastResult || { newBest: false };
    game.committed = true;
    const dist = Math.floor(game.dist);
    saveRecords({ attempts: save.attempts + 1 });
    checkUnlocks(false);
    // compare against the best from before this run (checkpoints may already have saved it)
    game.lastResult = { dist, time: game.time, newBest: dist > game.prevBest && dist > 0 };
    return game.lastResult;
  }

  /** Write best distance/time from the current Endless run (also used as a mid-run checkpoint). */
  function saveRecords(extra) {
    if (game.mode !== 'endless') return;
    const patch = Object.assign({}, extra);
    const dist = Math.floor(game.dist);
    if (dist > save.bestDistance) patch.bestDistance = dist;
    if (game.time > save.bestTime) patch.bestTime = Math.round(game.time * 10) / 10;
    if (Object.keys(patch).length) Save.set(patch);
  }

  /** END RUN: finish an Endless run on purpose (used when invincible), save it and show results. */
  function endRun() {
    if (game.mode !== 'endless' || (game.state !== 'playing' && game.state !== 'paused')) return;
    if (game.state === 'paused') { hideScreens(); Music.resume(); }
    game.endedManually = true;
    commitRun();
    showGameOver();
  }

  function checkUnlocks(announce) {
    const best = Math.max(save.bestDistance, game.mode === 'endless' ? Math.floor(game.dist) : 0);
    let changed = false;
    SKINS.forEach((s) => {
      if (s.req <= best && save.unlocked.indexOf(s.id) < 0) {
        save.unlocked.push(s.id);
        game.newUnlocks.push(s);
        changed = true;
        if (announce) toast('UNLOCKED: ' + s.name, 'green');
      }
    });
    if (changed) Save.save();
  }

  function showGameOver() {
    game.state = 'over';
    game.overT = 0;
    const r = game.lastResult || { dist: Math.floor(game.dist), time: game.time, newBest: false };
    $('over-title').textContent = game.endedManually ? 'RUN SAVED' : 'GAME OVER';
    $('over-title').classList.toggle('saved', !!game.endedManually);
    $('over-dist').textContent = r.dist + ' m';
    $('over-time').textContent = fmtTime(r.time);
    $('over-best').textContent = save.bestDistance + ' m';
    const nb = $('new-best');
    nb.classList.add('hidden');
    if (r.newBest) { void nb.offsetWidth; nb.classList.remove('hidden'); }
    const un = $('over-unlock');
    if (game.newUnlocks.length) {
      un.textContent = 'NEW SKIN' + (game.newUnlocks.length > 1 ? 'S' : '') + ' UNLOCKED: ' + game.newUnlocks.map((s) => s.name).join(', ');
      un.classList.remove('hidden');
    } else un.classList.add('hidden');
    $('hud').classList.add('hidden');
    showScreen('screen-over');
  }

  function pause() {
    if (game.state !== 'playing') return;
    game.state = 'paused';
    Music.pause();
    $('pause-info').textContent = (game.mode === 'practice' ? 'PRACTICE · ' : 'ENDLESS · ') + Math.floor(game.dist) + ' m';
    showScreen('screen-pause');
  }

  function resume() {
    if (game.state !== 'paused') return;
    hideScreens();
    Music.resume();
    game.acc = 0;
    game.buffer = 0;
    game.state = 'playing';
  }

  function goMenu() {
    if (game.state === 'paused' || game.state === 'playing') commitRun();
    game.state = 'menu';
    $('hud').classList.add('hidden');
    clearToasts();
    particles.length = 0;
    Music.resume();
    Music.play(0, false);
    renderer.setEnv(0);
    showScreen('screen-menu');
  }

  // ------------------------------------------------------------------ simulation
  function fixedUpdate() {
    const p = game.player;
    game.prevX = p.x; game.prevY = p.y;
    const r = L.step(p, game.obs, game.buffer > 0, 0);
    if (r.jumped) {
      game.buffer = 0;
      if (!skin().rotates) { game.vis.sy = 1.28; game.vis.sx = 0.8; }
    } else {
      game.buffer = Math.max(0, game.buffer - C.STEP);
    }
    if (r.landed && !skin().rotates) { game.vis.sy = 0.74; game.vis.sx = 1.22; }

    if (r.hit) {
      if (game.mode === 'endless' && !game.invincible) { crash(); return; }
      if (!game.ghost) game.flash = 0.18;   // flash once per obstacle touched
      game.ghost = 0.25;                    // cube turns see-through while passing through
    } else {
      game.ghost = Math.max(0, (game.ghost || 0) - C.STEP);
    }

    updateRotation(game.vis, p, C.STEP);
    game.time += C.STEP;
    game.dist = Math.max(0, p.x - C.START_X);

    // trail particles
    const q = renderer.quality;
    if (q.particles > 0 && p.grounded && Math.random() < 0.35 * q.particles) {
      spawn(p.x + 0.05, p.y + 0.06, -2 - Math.random() * 3, 1 + Math.random() * 2.5, skin().color, 0.12 + Math.random() * 0.1, 0.35);
    }

    // zones & music
    const e = envIndexFor(game.dist);
    if (e !== game.env) {
      game.env = e;
      renderer.setEnv(e);
      Music.play(e + 1, false);
      toast(ENVS[e].name);
    }

    if (game.mode === 'endless') {
      game.checkpoint += C.STEP;
      if (game.checkpoint >= 3) { game.checkpoint = 0; saveRecords(); }
      if (!game.announcedBest && game.prevBest > 0 && game.dist > game.prevBest) {
        game.announcedBest = true;
        toast('NEW BEST!', 'gold');
      }
      checkUnlocks(true);
    }
  }

  function updateRotation(vis, p, dt) {
    if (skin().rotates) {
      const quarter = Math.PI / 2;
      if (!p.grounded) {
        vis.angle += (Math.PI / (C.AIR_TIME * (p.jumpMul || 1))) * dt;
      } else {
        const target = Math.round(vis.angle / quarter) * quarter;
        vis.angle += (target - vis.angle) * Math.min(1, dt * 28);
      }
      vis.sx = vis.sy = 1;
    } else {
      vis.angle = 0;
    }
  }

  function updateVisuals(dt) {
    for (const v of [game.vis, demo.vis]) {
      v.sx += (1 - v.sx) * Math.min(1, dt * 12);
      v.sy += (1 - v.sy) * Math.min(1, dt * 12);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { particles.splice(i, 1); continue; }
      pt.vy -= (pt.g || 0) * dt;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.rot += pt.vr * dt;
      if (pt.y < 0.05 && pt.g) { pt.y = 0.05; pt.vy *= -0.4; pt.vx *= 0.7; }
    }
    game.shake = Math.max(0, game.shake - dt * 2.5);
    game.flash = Math.max(0, game.flash - dt);
    renderer.update(dt);
  }

  function spawn(x, y, vx, vy, color, size, life, g) {
    if (particles.length > 300) return;
    particles.push({ x, y, vx, vy, color, size, life, max: life, rot: Math.random() * 3, vr: (Math.random() - 0.5) * 8, g: g || 0, shrink: true });
  }

  function explode(x, y, color) {
    const n = renderer.quality.explode;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 9;
      spawn(x, y, Math.cos(a) * sp + 2, Math.sin(a) * sp + 3, i % 3 === 0 ? '#ffffff' : color, 0.12 + Math.random() * 0.22, 0.6 + Math.random() * 0.6, 22);
    }
  }

  // ------------------------------------------------------------------ demo (menu background)
  function updateDemo(dt) {
    const p = demo.player;
    demo.timer -= dt;
    let steps = Math.min(12, Math.round(dt / C.STEP));
    while (steps-- > 0) {
      const want = demo.timer <= 0 && p.grounded;
      const r = L.step(p, [], want, 0);
      if (r.jumped) { demo.timer = 0.7 + Math.random() * 0.9; if (!skin().rotates) { demo.vis.sy = 1.28; demo.vis.sx = 0.8; } }
      if (r.landed && !skin().rotates) { demo.vis.sy = 0.74; demo.vis.sx = 1.22; }
      updateRotation(demo.vis, p, C.STEP);
      // the demo cube runs slowly: undo part of the forward motion
      p.x -= L.speedAt(p.x) * C.STEP * 0.45;
    }
    if (renderer.quality.particles > 0 && p.grounded && Math.random() < 0.3 * renderer.quality.particles) {
      spawn(p.x + 0.05, 0.06, -2 - Math.random() * 2, 1 + Math.random() * 2, skin().color, 0.15, 0.35);
    }
  }

  // ------------------------------------------------------------------ HUD
  const hudDist = $('hud-dist'), hudTime = $('hud-time'), hudBar = $('hud-progress-bar');
  let lastHudDist = -1;
  function updateHud() {
    const d = Math.floor(game.dist);
    if (d !== lastHudDist) {
      lastHudDist = d;
      hudDist.innerHTML = d + '<span>m</span>';
      // progress bar: towards the next zone
      const cur = envStart(d), next = cur + nextZoneLen(d);
      hudBar.style.width = Math.min(100, ((d - cur) / (next - cur)) * 100) + '%';
    }
    hudTime.textContent = fmtTime(game.time);
  }
  function envStart(d) {
    const last = ENVS[ENVS.length - 1].at;
    if (d >= last) return last + Math.floor((d - last) / 1000) * 1000;
    let s = 0; ENVS.forEach((e) => { if (d >= e.at) s = e.at; }); return s;
  }
  function nextZoneLen(d) {
    const last = ENVS[ENVS.length - 1].at;
    if (d >= last) return 1000;
    for (const e of ENVS) if (e.at > d) return e.at - envStart(d);
    return 1000;
  }
  const fmtTime = (t) => {
    t = Math.max(0, t || 0);
    if (t < 60) return t.toFixed(1) + 's';
    const m = Math.floor(t / 60), s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  };

  // ------------------------------------------------------------------ main loop
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 0.1);
    elapsed += dt;

    let alpha = 1;
    if (game.state === 'playing') {
      game.acc += dt;
      let n = 0;
      while (game.acc >= C.STEP && n++ < 24) {
        fixedUpdate();
        game.acc -= C.STEP;
        if (game.state !== 'playing') break;
      }
      if (game.state === 'playing') {
        ensureObstacles();
        alpha = Math.min(1, game.acc / C.STEP);
        updateHud();
      }
    } else if (game.state === 'dead') {
      game.deadT += dt;
      if (game.deadT > 0.75) showGameOver();
    } else if (game.state === 'over') {
      game.overT += dt;
    } else if (game.state === 'menu') {
      updateDemo(dt);
    }

    if (game.state !== 'paused') updateVisuals(dt);
    draw(alpha);
    if (activeScreen === 'screen-skins') animateSkinPreviews();
    requestAnimationFrame(frame);
  }

  function draw(alpha) {
    const inGame = game.state !== 'menu';
    const pulse = Music.pulse();
    if (inGame) {
      const p = game.player;
      const x = game.prevX + (p.x - game.prevX) * alpha;
      const y = game.prevY + (p.y - game.prevY) * alpha;
      renderer.draw({
        camX: x,
        player: { x, y, angle: game.vis.angle, sx: game.vis.sx, sy: game.vis.sy, visible: game.vis.visible, alpha: game.ghost > 0 ? 0.45 : 1 },
        skin: skin(), obs: game.obs, particles, time: elapsed, pulse,
        shake: game.shake, flash: game.flash,
        bestX: game.mode === 'endless' && game.prevBest > 0 ? C.START_X + game.prevBest : 0
      });
    } else {
      const p = demo.player;
      renderer.draw({
        camX: p.x,
        player: { x: p.x, y: p.y, angle: demo.vis.angle, sx: demo.vis.sx, sy: demo.vis.sy },
        skin: skin(), obs: [], particles, time: elapsed, pulse, shake: 0, flash: 0, bestX: 0
      });
    }
  }

  // ------------------------------------------------------------------ input
  function jumpPress() {
    if (game.state === 'playing') game.buffer = C.BUFFER_TIME;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    jumpPress();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW'];
  window.addEventListener('keydown', (e) => {
    Music.unlock();
    if (JUMP_KEYS.indexOf(e.code) >= 0) {
      if (game.state === 'playing' || game.state === 'over' || game.state === 'dead') e.preventDefault();
      if (e.repeat) return;                 // holding a key never produces extra jumps
      if (game.state === 'playing') jumpPress();
      else if (game.state === 'over' && game.overT > 0.35 && e.code === 'Space') startRun(game.mode);
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      if (game.state === 'playing') pause();
      else if (game.state === 'paused') resume();
    } else if (e.code === 'Enter' && game.state === 'over' && game.overT > 0.35) {
      e.preventDefault();
      startRun(game.mode);
    }
  });
  // stop Space from "clicking" a focused button while playing
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && game.state !== 'menu' && game.state !== 'paused') e.preventDefault();
  });

  // first gesture anywhere unlocks audio (browser autoplay policy)
  window.addEventListener('pointerdown', () => Music.unlock(), { capture: true });

  $('btn-pause').addEventListener('pointerdown', (e) => e.stopPropagation());
  $('btn-endrun').addEventListener('pointerdown', (e) => e.stopPropagation());
  $('btn-endrun').addEventListener('click', (e) => { e.preventDefault(); e.currentTarget.blur(); endRun(); });
  $('btn-pause').addEventListener('click', (e) => { e.preventDefault(); pause(); e.currentTarget.blur(); });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (game.state === 'playing') pause();
      if (game.state === 'paused') saveRecords();
      Music.pause();
    } else if (game.state !== 'paused') {
      Music.resume();
    }
  });
  window.addEventListener('pagehide', () => { if (game.state === 'playing' || game.state === 'paused') saveRecords(); });
  window.addEventListener('blur', () => { if (game.state === 'playing') pause(); });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { renderer.resize(); if (game.state === 'playing') ensureObstacles(); }, 60);
  });

  // ------------------------------------------------------------------ buttons
  document.querySelectorAll('[data-action]').forEach((b) => {
    b.addEventListener('click', () => {
      Music.unlock();
      const a = b.dataset.action;
      switch (a) {
        case 'play': showScreen('screen-mode'); break;
        case 'skins': showScreen('screen-skins'); break;
        case 'settings': showScreen('screen-settings'); break;
        case 'best': showScreen('screen-best'); break;
        case 'back': showScreen('screen-menu'); break;
        case 'endless': startRun('endless'); break;
        case 'practice': startRun('practice'); break;
        case 'resume': resume(); break;
        case 'restart': startRun(game.mode); break;
        case 'menu': goMenu(); break;
        case 'endrun': endRun(); break;
      }
    });
  });

  // ------------------------------------------------------------------ skins screen
  const grid = $('skin-grid');
  const cards = SKINS.map((s) => {
    const el = document.createElement('button');
    el.className = 'skin-card';
    el.type = 'button';
    el.innerHTML = `<canvas></canvas><div class="name">${s.name}</div>` +
      `<div class="tag">${s.rotates ? '⟳ ROTATES' : '■ STATIC'}</div><div class="status"></div>`;
    el.addEventListener('click', () => {
      if (save.unlocked.indexOf(s.id) < 0) return;
      Save.set({ selectedSkin: s.id });
      demo.vis.angle = 0;
      refreshSkins();
    });
    grid.appendChild(el);
    return { el, canvas: el.querySelector('canvas'), status: el.querySelector('.status'), skin: s };
  });

  function refreshSkins() {
    let count = 0;
    cards.forEach((c) => {
      const unlocked = save.unlocked.indexOf(c.skin.id) >= 0;
      if (unlocked) count++;
      const sel = save.selectedSkin === c.skin.id;
      c.el.classList.toggle('locked', !unlocked);
      c.el.classList.toggle('selected', sel);
      let lock = c.el.querySelector('.lock');
      if (!unlocked && !lock) { lock = document.createElement('div'); lock.className = 'lock'; c.el.appendChild(lock); }
      if (unlocked && lock) lock.remove();
      c.status.textContent = sel ? 'SELECTED' : unlocked ? 'TAP TO EQUIP' : 'REACH ' + c.skin.req + ' m';
      c.el.setAttribute('aria-label', c.skin.name + (unlocked ? '' : ', locked, reach ' + c.skin.req + ' metres'));
    });
    $('skins-count').textContent = `UNLOCKED ${count} / ${SKINS.length} · Unlock skins by reaching distances in Endless Mode`;
    animateSkinPreviews();
  }
  function animateSkinPreviews() {
    cards.forEach((c) => drawPreview(c.canvas, c.skin, elapsed, save.unlocked.indexOf(c.skin.id) < 0));
  }

  // ------------------------------------------------------------------ best screen
  function refreshBest() {
    $('best-dist').textContent = save.bestDistance + ' m';
    $('best-time').textContent = fmtTime(save.bestTime);
    $('best-attempts').textContent = save.attempts;
    $('best-skins').textContent = save.unlocked.length + ' / ' + SKINS.length;
    const next = SKINS.find((s) => save.unlocked.indexOf(s.id) < 0);
    $('best-next').textContent = next
      ? `NEXT UNLOCK: ${next.name} at ${next.req} m (${Math.max(0, next.req - save.bestDistance)} m to go)`
      : 'ALL SKINS UNLOCKED — LEGEND!';
  }

  // ------------------------------------------------------------------ settings screen
  const GFX_DESC = {
    low: 'Low: no glow, no particles, flat background. Best for older devices.',
    medium: 'Medium: soft glow, parallax background, some particles.',
    high: 'High: full glow, beat-reactive visuals, trails and particles, sharpest resolution.'
  };
  document.querySelectorAll('#gfx-select button').forEach((b) => {
    b.addEventListener('click', () => {
      Save.set({ graphics: b.dataset.gfx });
      renderer.setQuality(b.dataset.gfx);
      refreshSettings();
    });
  });
  const vol = $('vol');
  vol.addEventListener('input', () => {
    const v = Number(vol.value) / 100;
    Music.setVolume(v);
    save.musicVolume = v;
    $('vol-val').textContent = vol.value + '%';
    vol.style.setProperty('--fill', vol.value + '%');
  });
  vol.addEventListener('change', () => Save.save());
  // ---- special codes ----
  // Each code saves a "redeemed" flag and turns its perk on; perks toggle in Settings.
  const CODES = {
    AUSTIN: {
      flag: 'codeAustin',
      apply: () => ({ highJump: true, unlocked: SKINS.map((s) => s.id) }),
      msg: 'AUSTIN redeemed! All 10 skins unlocked and High Jump is on.'
    },
    '0308': {
      flag: 'code0308',
      apply: () => ({ invincible: true }),
      msg: '0308 redeemed! Invincibility is on in Endless mode.'
    }
  };
  function redeemCode() {
    const input = $('code-input'), msg = $('code-msg');
    const code = input.value.trim().toUpperCase();
    const def = CODES[code];
    msg.classList.remove('good', 'bad');
    if (!code) { msg.textContent = 'Type a code, then press REDEEM.'; return; }
    if (!def) { msg.textContent = 'That code isn\'t valid. Check the spelling and try again.'; msg.classList.add('bad'); return; }
    input.value = '';
    msg.classList.add('good');
    if (save[def.flag]) { msg.textContent = 'Code ' + code + ' is already redeemed. Use the toggle below.'; return; }
    Save.set(Object.assign({ [def.flag]: true }, def.apply()));
    msg.textContent = def.msg;
    refreshSettings();
  }
  $('btn-redeem').addEventListener('click', redeemCode);
  $('code-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); redeemCode(); } });
  $('btn-highjump').addEventListener('click', () => {
    Save.set({ highJump: !save.highJump });
    refreshSettings();
  });
  $('btn-invincible').addEventListener('click', () => {
    Save.set({ invincible: !save.invincible });
    refreshSettings();
  });
  function perkToggle(id, unlocked, on, label) {
    const b = $(id);
    b.classList.toggle('hidden', !unlocked);
    b.textContent = label + ': ' + (on ? 'ON' : 'OFF');
    b.classList.toggle('off', !on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  $('btn-mute').addEventListener('click', () => {
    Save.set({ musicMuted: !save.musicMuted });
    Music.setMuted(save.musicMuted);
    refreshSettings();
  });
  function refreshSettings() {
    document.querySelectorAll('#gfx-select button').forEach((b) => b.classList.toggle('on', b.dataset.gfx === save.graphics));
    $('gfx-desc').textContent = GFX_DESC[save.graphics];
    vol.value = Math.round(save.musicVolume * 100);
    vol.style.setProperty('--fill', vol.value + '%');
    $('vol-val').textContent = vol.value + '%';
    perkToggle('btn-highjump', save.codeAustin, save.highJump, 'HIGH JUMP (+70%)');
    perkToggle('btn-invincible', save.code0308, save.invincible, 'INVINCIBLE (ENDLESS)');
    const mb = $('btn-mute');
    mb.textContent = save.musicMuted ? 'MUSIC: MUTED' : 'MUSIC: ON';
    mb.classList.toggle('off', save.musicMuted);
    $('track-name').textContent = 'Each zone has its own original synthesized track.';
  }

  // ------------------------------------------------------------------ boot
  checkUnlocks(false);
  game.newUnlocks = [];
  Music.play(0, true);
  showScreen('screen-menu');
  requestAnimationFrame(frame);

  // exposed for automated testing / debugging
  window.DASHCORE = { game, save, startRun, pause, resume, goMenu, endRun, renderer };
})();
