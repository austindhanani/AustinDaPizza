/* DODGE OR DIE — renderer, game state machine and main loop. */
(function (DOD) {
  'use strict';

  var A = DOD.ARENA;

  /** Drop focus from menu buttons so Space/Enter can't "click" them mid-run. */
  function blurFocus() {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  var Game = {
    state: 'menu',        // menu | countdown | playing | paused | dying | results
    pausedFrom: null,
    difficulty: DOD.DIFFICULTIES.easy,
    runTime: 0,           // seconds survived (simulated, pause-proof)
    countdownT: 0,
    dyingT: 0,
    goFlash: 0,
    shake: 0,
    clock: 0,             // animation clock (freezes while paused)
    lastFrame: 0,
    result: null,
    input: { left: false, right: false, jumpHeld: false, jumpPressed: false },
  };

  Game.init = function () {
    var canvas = document.getElementById('game');
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.setClearColor('#1a2030');
    this.renderer = renderer;

    var scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#aab7cf', 40, 80);
    this.scene = scene;

    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
    this.camPos = new THREE.Vector3(0, 5.2, 10.5);
    this.camLook = new THREE.Vector3(0, 2.2, -10);

    this.arena = DOD.buildArena(scene);
    this.particles = new DOD.Particles(scene, 320);
    this.balls = new DOD.BallSystem(scene, this.particles, 48);
    this.player = new DOD.Player(scene, this.particles);
    this.player.setAvatar(DOD.Save.data.equipped);
    this.spawner = new DOD.Spawner(this.arena.ports, this.balls, this.arena);

    this.applyGraphics(DOD.Save.data.settings.graphics);
    this.resize();
    window.addEventListener('resize', this.resize.bind(this));
    this.bindInput();

    this.lastFrame = performance.now();
    requestAnimationFrame(this.frame.bind(this));
  };

  Game.resize = function () {
    var w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the whole lane visible on narrow / portrait screens
    this.camera.fov = w / h < 1 ? 55 + (1 - w / h) * 30 : 55;
    this.camera.updateProjectionMatrix();
    if (DOD.Preview) DOD.Preview.resize();
  };

  Game.applyGraphics = function (id) {
    var q = DOD.GRAPHICS[id] || DOD.GRAPHICS.high;
    q.id = id;
    this.quality = q;
    var r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    r.shadowMap.enabled = q.shadows;
    r.shadowMap.type = q.softShadows ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    // Linear tone mapping keeps the cartoon colours punchy while taming hot highlights
    r.toneMapping = q.toneMapping ? THREE.LinearToneMapping : THREE.NoToneMapping;
    r.toneMappingExposure = 1.0;
    this.arena.setQuality(q);
    this.particles.scale = q.particles;
    this.balls.setTrails(q.trails);
    this.player.setQuality(q);
    this.scene.fog.near = q.detail >= 2 ? 40 : 55;
    // shadow / tone-mapping changes need shader recompiles
    this.scene.traverse(function (o) {
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { m.needsUpdate = true; });
    });
    this.resize();
    if (DOD.Preview) DOD.Preview.applyQuality(q);
  };

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------
  function keyRole(e) {
    var k = (e.key || '').toLowerCase();
    var c = e.code;
    if (k === 'a' || c === 'KeyA' || c === 'ArrowLeft') return 'left';
    if (k === 'd' || c === 'KeyD' || c === 'ArrowRight') return 'right';
    if (k === 'w' || c === 'KeyW' || c === 'ArrowUp' || c === 'Space') return 'jump';
    if (c === 'Escape' || k === 'escape') return 'pause';
    return null;
  }

  Game.bindInput = function () {
    var self = this, inp = this.input;
    window.addEventListener('keydown', function (e) {
      DOD.Audio.unlock();
      var role = keyRole(e);
      var tag = (e.target && e.target.tagName) || '';
      if (role && role !== 'pause' && (self.state === 'playing' || self.state === 'countdown')) e.preventDefault();
      if (role === 'left') inp.left = true;
      else if (role === 'right') inp.right = true;
      else if (role === 'jump') { if (!inp.jumpHeld) inp.jumpPressed = true; inp.jumpHeld = true; }
      else if (role === 'pause' && !e.repeat) { e.preventDefault(); self.togglePause(); }
      if (e.key === 'Enter' && self.state === 'results' && tag !== 'BUTTON') { e.preventDefault(); self.playAgain(); }
    });
    window.addEventListener('keyup', function (e) {
      var role = keyRole(e);
      if (role === 'left') inp.left = false;
      else if (role === 'right') inp.right = false;
      else if (role === 'jump') inp.jumpHeld = false;
    });
    window.addEventListener('blur', function () {
      inp.left = inp.right = inp.jumpHeld = false;
      if (self.state === 'playing' || self.state === 'countdown') self.pause();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && (self.state === 'playing' || self.state === 'countdown')) self.pause();
    });
  };

  Game.clearInput = function () {
    var i = this.input; i.left = i.right = i.jumpHeld = i.jumpPressed = false;
  };

  // ---------------------------------------------------------------------------
  // Run lifecycle
  // ---------------------------------------------------------------------------
  Game.startRun = function (diffId) {
    this.difficulty = DOD.DIFFICULTIES[diffId] || this.difficulty;
    // the avatar can only change between runs
    this.player.setAvatar(DOD.Save.data.equipped);
    this.player.reset();
    this.balls.clear(false);
    this.particles.clear();
    this.arena.resetPorts();
    this.spawner.reset(this.difficulty);
    this.runTime = 0;
    this.countdownT = 3;
    this.lastCount = 4;
    this.goFlash = 0;
    this.shake = 0;
    this.result = null;
    this.clearInput();
    blurFocus();
    this.state = 'countdown';
    DOD.UI.showRun(this.difficulty);
    DOD.UI.updateHud(0, 0);
    DOD.Audio.musicStop();
  };

  Game.playAgain = function () { this.startRun(this.difficulty.id); };

  Game.pause = function () {
    if (this.state !== 'playing' && this.state !== 'countdown') return;
    this.pausedFrom = this.state;
    this.state = 'paused';
    this.clearInput();
    DOD.Audio.musicPause(true);
    DOD.UI.showPause(true, this.pointsNow());
  };

  Game.resume = function () {
    if (this.state !== 'paused') return;
    this.state = this.pausedFrom;
    this.clearInput();
    this.lastFrame = performance.now();
    blurFocus();
    DOD.Audio.musicPause(false);
    DOD.UI.showPause(false);
  };

  Game.togglePause = function () {
    if (this.state === 'paused') this.resume();
    else this.pause();
  };

  Game.pointsNow = function () {
    return DOD.pointsFor(this.runTime * 1000, this.difficulty.multiplier);
  };

  /** Leave an unfinished run (from the pause menu). Points earned so far are kept. */
  Game.abandonRun = function () {
    if (this.pausedFrom === 'playing' && this.runTime > 0) DOD.Save.addPoints(this.pointsNow());
    this.spawner.stop();
    this.balls.clear(false);
    this.particles.clear();
    this.arena.resetPorts();
    DOD.Audio.musicStop();
  };

  Game.restartFromPause = function () {
    this.abandonRun();
    DOD.UI.showPause(false);
    this.startRun(this.difficulty.id);
  };

  Game.quitToMenu = function () {
    if (this.state === 'paused') this.abandonRun();
    this.state = 'menu';
    this.player.reset();
    this.balls.clear(false);
    this.particles.clear();
    this.arena.resetPorts();
    DOD.Audio.musicStop();
    DOD.UI.showMenu();
  };

  Game.die = function (ball) {
    // Final time is exact to the sub-step where the ball touched the player.
    var ms = Math.floor(this.runTime * 1000);
    var pts = DOD.pointsFor(ms, this.difficulty.multiplier);
    var rec = DOD.Save.recordRun(this.difficulty.id, ms);
    DOD.Save.addPoints(pts);
    this.result = {
      ms: ms, points: pts, difficulty: this.difficulty,
      best: DOD.Save.data.bests[this.difficulty.id], isNewBest: rec.isNewBest, previousBest: rec.previousBest,
      balance: DOD.Save.data.points,
    };
    this.state = 'dying';
    this.dyingT = 0;
    this.shake = 0.6;
    this.spawner.stop();
    this.player.die(ball.vel, ball.pos);
    this.balls.kill(ball, false);
    // pop every other ball out of the air
    var self = this, k = 0;
    this.balls.balls.forEach(function (b) {
      if (b.active) { self.balls.kill(b, true); DOD.Audio.pop(0.05 + (k++) * 0.04); }
    });
    DOD.Audio.musicStop();
    DOD.Audio.death();
    DOD.UI.updateHud(ms, pts);
    DOD.UI.onDeath();
  };

  // ---------------------------------------------------------------------------
  // Main loop
  // ---------------------------------------------------------------------------
  Game.frame = function (now) {
    requestAnimationFrame(this.frame.bind(this));
    var dt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 0.1); // long stalls (tab switch) never skip ahead in a run
    this.update(dt);
    this.render(dt);
    this.input.jumpPressed = false;
  };

  Game.update = function (dt) {
    var st = this.state;
    if (st === 'paused') return; // the ENTIRE simulation freezes

    this.clock += dt;
    var t = this.clock;

    if (st === 'menu' || st === 'results') {
      this.player.update(dt, t, this.input, false);
      this.arena.update(dt, false);
      this.particles.update(dt);
      return;
    }

    if (st === 'countdown') {
      this.countdownT -= dt;
      var n = Math.ceil(this.countdownT);
      if (n !== this.lastCount && n > 0) { this.lastCount = n; DOD.UI.showCount(String(n)); DOD.Audio.countdown(); }
      this.player.update(dt, t, this.input, true);
      this.arena.update(dt, false);
      this.particles.update(dt);
      if (this.countdownT <= 0) {
        // carry over the overshoot so timing stays exact
        var over = -this.countdownT;
        this.state = 'playing';
        this.runTime = 0;
        DOD.UI.showCount('GO!', true);
        DOD.Audio.go();
        DOD.Audio.musicStart();
        this.stepPlaying(over, t);
      }
      return;
    }

    if (st === 'playing') { this.stepPlaying(dt, t); return; }

    if (st === 'dying') {
      this.dyingT += dt;
      this.player.update(dt, t, this.input, false);
      this.arena.update(dt, false);
      this.particles.update(dt);
      if (this.dyingT > 1.7) {
        this.state = 'results';
        DOD.UI.showResults(this.result);
      }
    }
  };

  Game.stepPlaying = function (dt, t) {
    if (dt <= 0) return;
    var prev = this.runTime;
    this.runTime += dt;
    this.player.update(dt, t, this.input, true);
    this.spawner.update(dt, this.runTime, this.player);
    this.arena.update(dt, this.spawner.ramp(this.runTime) > 0.8);
    this.particles.update(dt);
    DOD.Audio.musicIntensity(this.spawner.ramp(this.runTime));
    var hit = this.balls.update(dt, this.player.box, this.player.x);
    if (hit) {
      this.runTime = prev + dt * this.balls.hitFrac;
      this.die(hit);
      return;
    }
    DOD.UI.updateHud(this.runTime * 1000, this.pointsNow());
  };

  // ---------------------------------------------------------------------------
  // Camera & render
  // ---------------------------------------------------------------------------
  var tmpLook = new THREE.Vector3();
  Game.render = function (dt) {
    var cam = this.camera, p = this.player, st = this.state;
    var targetPos, targetLook;
    if (st === 'menu') {
      var a = this.clock * 0.18;
      targetPos = new THREE.Vector3(-2.6 + Math.sin(a) * 0.6, 2.7, 6.4);
      targetLook = new THREE.Vector3(-1.9, 1.75, -3);
      // face the camera in the menu
      p.container.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - A.playerZ) * 0.85;
    } else {
      // portrait screens can't fit the whole lane, so the camera tracks the player closely
      var follow = cam.aspect < 1 ? 0.92 : 0.5;
      targetPos = new THREE.Vector3(p.x * follow, 5.2, 10.5);
      targetLook = new THREE.Vector3(p.x * follow * 0.6, 2.3, -10);
    }
    var k = st === 'menu' ? 1 - Math.pow(0.02, dt) : 1 - Math.pow(0.0005, dt);
    if (this.snapCamera) { k = 1; this.snapCamera = false; }
    this.camPos.lerp(targetPos, k);
    this.camLook.lerp(targetLook, k);
    cam.position.copy(this.camPos);
    if (this.shake > 0 && st !== 'paused') {
      this.shake = Math.max(0, this.shake - dt);
      var s = this.shake * 0.5;
      cam.position.x += DOD.rand(-s, s); cam.position.y += DOD.rand(-s, s);
    }
    tmpLook.copy(this.camLook);
    cam.lookAt(tmpLook);
    this.renderer.render(this.scene, cam);
    if (DOD.Preview) DOD.Preview.render(dt);
  };

  DOD.Game = Game;
})(window.DOD);
