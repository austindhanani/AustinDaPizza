// Match engine: players, AI, ball rules, serving, power moves, scoring flow, and camera.
import * as THREE from '../vendor/three.module.min.js';
import {
  BALL_R, HALF_L, SERVICE_Z, COURT_WIDTHS, EV_BOUNCE, EV_NET, EV_NET_CORD,
  makeBall, stepBall, solveShot, predict, G,
} from './physics.js';
import { TennisScore } from './scoring.js';
import { Character, glowTexture } from './characters.js';
import { buildArena } from './arena.js';
import { Effects } from './effects.js';
import {
  RACKETS, SKINS, DIFFICULTY, TEAMMATE, MATCH_LENGTHS, RIVAL_TEAMS, RIVAL_NAMES, racketById, skinById,
} from './data.js';

const DT = 1 / 120;
const HUMAN_SPEED = 7.0;
const SWING_TIME = 0.34;
const SWING_WINDOW = 0.26;
const HUMAN_REACH = 1.45;
const AI_REACH = 1.3;
const BODY_R = 0.22;

// Formation slots per team size: [x as fraction of half-width, depth z] for the near team.
const FORMATIONS = {
  1: [[0, 12.3]],
  2: [[-0.45, 11.9], [0.45, 11.9]],
  3: [[0, 12.1], [-0.55, 5.4], [0.55, 5.4]],
  4: [[-0.45, 12.0], [0.45, 12.0], [-0.5, 5.0], [0.5, 5.0]],
  5: [[0, 12.3], [-0.62, 9.0], [0.62, 9.0], [-0.36, 4.4], [0.36, 4.4]],
};

const TEAM_COLORS = [[0x2979ff, 0x00b0ff, 0x3d5afe, 0x18ffff, 0x448aff], [0xff1744, 0xff6d00, 0xf50057, 0xff3d00, 0xd50000]];
const RING_COLORS = [0x2979ff, 0xff1744];

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

class Player {
  constructor(game, team, idx, opts) {
    this.game = game;
    this.team = team;
    this.idx = idx;
    this.isHuman = !!opts.human;
    this.name = opts.name;
    this.racket = opts.racket;
    this.skin = opts.skin;
    this.char = new Character(opts.skin, opts.racket, { shirt: opts.shirt });
    this.char.root.scale.setScalar(1.12);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.knock = new THREE.Vector3();
    this.jumpY = 0; this.jumpV = 0;
    this.swingT = -1; this.swingKind = 'fore'; this.swingType = 'drive'; this.swingHit = false;
    this.power = 0; this.armed = false;
    this.slow = 0; this.stun = 0; this.celebrate = 0;
    this.plan = null; this.chasing = false; this.cover = false; this.leave = false;
    this.reactT = 0; this.prevD = 99;
    this.serveTarget = new THREE.Vector3();

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.55, 32),
      new THREE.MeshBasicMaterial({ color: this.isHuman ? 0xffea00 : RING_COLORS[team], transparent: true, opacity: 0.85, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.012;
    this.ring = ring;

    const ice = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.5, 1.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x9ff3ff, transparent: true, opacity: 0.45, emissive: 0x4fc3f7, emissiveIntensity: 0.6, roughness: 0.1 }),
    );
    ice.position.y = 0.55;
    ice.visible = false;
    this.ice = ice;
    this.char.root.add(ice);

    if (this.isHuman) {
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.3, 4),
        new THREE.MeshBasicMaterial({ color: 0xffea00 }),
      );
      arrow.rotation.x = Math.PI;
      arrow.position.y = 2.35;
      this.arrow = arrow;
      this.char.root.add(arrow);
    }
  }

  get side() { return this.team === 0 ? 1 : -1; }
  get facing() { return this.team === 0 ? -1 : 1; }
  get ai() { return !this.isHuman || this.game.autoplay; }

  maxSpeed() {
    let s = this.isHuman ? HUMAN_SPEED : this.game.prof(this).speed;
    if (this.isHuman && this.game.autoplay) s = HUMAN_SPEED;
    if (this.slow > 0) s *= 0.3;
    return s;
  }
}

export class Game {
  constructor(renderer, audio, input, ui, save) {
    this.renderer = renderer;
    this.audio = audio;
    this.input = input;
    this.ui = ui;
    this.save = save;
    this.active = false;
    this.paused = false;
    this.timeScale = 1;
    this.autoplay = false;
  }

  start(cfg) {
    this.stop();
    this.cfg = cfg;
    const n = cfg.teamSize;
    const settings = this.save.settings;
    this.n = n;
    this.halfW = COURT_WIDTHS[n] / 2;
    this.diff = DIFFICULTY[cfg.difficulty] || DIFFICULTY.normal;
    const ml = MATCH_LENGTHS[cfg.matchLength] || MATCH_LENGTHS.quick;
    this.matchLength = ml;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x9fd0ff, 60, 170);
    this.arena = buildArena(this.halfW, settings.quality, settings.shadows);
    this.scene.add(this.arena.group);
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
    this.camPos = new THREE.Vector3(0, 8, HALF_L + 10);
    this.camLook = new THREE.Vector3(0, 0, -2);
    this.camera.position.copy(this.camPos);
    this.fx = new Effects(this.scene, settings.quality === 'low' ? 600 : 1500);

    // Ball + shadow + markers.
    this.ball = makeBall();
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_R * 1.35, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xdfff3a, emissive: 0x7a8f00, emissiveIntensity: 0.5, roughness: 0.6 }),
    );
    this.ballMesh.castShadow = true;
    this.ballGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.ballGlow.scale.setScalar(0.9);
    this.ballGlow.visible = false;
    this.ballMesh.add(this.ballGlow);
    this.scene.add(this.ballMesh);
    this.ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.12, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.008;
    this.scene.add(this.ballShadow);
    this.landMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.32, 24),
      new THREE.MeshBasicMaterial({ color: 0x00e676, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    this.landMarker.rotation.x = -Math.PI / 2;
    this.landMarker.position.y = 0.015;
    this.landMarker.visible = false;
    this.scene.add(this.landMarker);
    this.bounceMark = new THREE.Mesh(
      new THREE.CircleGeometry(0.12, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, depthWrite: false }),
    );
    this.bounceMark.rotation.x = -Math.PI / 2;
    this.bounceMark.position.y = 0.011;
    this.scene.add(this.bounceMark);

    // Teams.
    const usedNames = new Set();
    const nameFor = () => {
      let nm; let tries = 0;
      do { nm = pick(RIVAL_NAMES); tries++; } while (usedNames.has(nm) && tries < 30);
      usedNames.add(nm);
      return nm;
    };
    const rivalTeam = pick(RIVAL_TEAMS);
    this.teams = [
      { name: n === 1 ? this.save.name : `${this.save.name}'s Squad`, players: [] },
      { name: n === 1 ? nameFor() : rivalTeam, players: [] },
    ];
    const racketPool = cfg.difficulty === 'easy' ? RACKETS.slice(0, 4) : cfg.difficulty === 'normal' ? RACKETS.slice(0, 7) : RACKETS;
    for (let t = 0; t < 2; t++) {
      for (let i = 0; i < n; i++) {
        const human = t === 0 && i === 0;
        const skin = human ? skinById(this.save.skin) : pick(SKINS);
        const racket = human ? racketById(this.save.racket) : pick(racketPool);
        const p = new Player(this, t, i, {
          human, skin, racket,
          name: human ? this.save.name : (t === 1 && n === 1 ? this.teams[1].name : nameFor()),
          shirt: human ? undefined : TEAM_COLORS[t][i % 5],
        });
        p.slot = FORMATIONS[n][i];
        this.scene.add(p.char.root, p.ring);
        this.teams[t].players.push(p);
      }
    }
    this.players = [...this.teams[0].players, ...this.teams[1].players];
    this.human = this.teams[0].players[0];

    this.score = new TennisScore({ gamesPerSet: ml.gamesPerSet, setsToWin: ml.setsToWin, teamSize: n, firstServingTeam: Math.random() < 0.5 ? 0 : 1 });
    this.stats = { pointsWon: 0, pointsLost: 0, aces: 0, doubleFaults: 0, winners: 0, smashes: 0, powerMoves: 0, longestRally: 0, midasBonus: 0 };
    this.time = 0;
    this.acc = 0;
    this.secondServe = false;
    this.pred = null;
    this.predTimer = 0;
    this.active = true;
    this.paused = false;
    this.state = 'countdown';
    this.stateT = 3.2;
    this.lastCount = 4;
    this.setupServe(true);
    this.ui.hudStart(this);
    this.ui.updateScore(this);
    this.input.enabled = true;
    this.input.clear();
    this.audio.playMusic('game');
    this.resize(window.innerWidth, window.innerHeight);
  }

  // Bot tuning for a player: teammates are fixed, rivals follow the chosen difficulty.
  prof(p) { return p.team === 0 ? TEAMMATE : this.diff; }

  stop() {
    if (!this.scene) return;
    this.active = false;
    this.input.enabled = false;
    this.fx.dispose();
    this.arena.dispose();
    // Character geometries are shared through a cache, so only materials are released here.
    this.scene.traverse((o) => {
      if (o.material && !Array.isArray(o.material)) o.material.dispose();
    });
    this.scene = null;
  }

  resize(w, h) {
    if (!this.camera) return;
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1 ? 68 : 55;
    this.camera.updateProjectionMatrix();
  }

  togglePause(force) {
    if (!this.active || this.state === 'matchOver') return;
    this.paused = force !== undefined ? force : !this.paused;
    this.ui.showPause(this.paused);
  }

  // ---------------------------------------------------------------- positions

  formationPos(p, out, shadeX = 0) {
    const [fx, fz] = p.slot;
    const x = fx * this.halfW + shadeX;
    out.set(p.side * x, 0, p.side * fz);
    return out;
  }

  serverSideSign() {
    // x-sign of the server's half of the baseline for the serving team.
    const st = this.score.servingTeam;
    const deuce = this.score.deuceSide;
    return (st === 0 ? 1 : -1) * (deuce ? 1 : -1);
  }

  computeServePositions() {
    const st = this.score.servingTeam, rt = 1 - st;
    const sx = this.serverSideSign();
    this.server = this.teams[st].players[this.score.serverOf(st)];
    this.receiver = this.teams[rt].players[this.score.receiverIndex()];
    for (const p of this.players) {
      if (p === this.server) {
        p.serveTarget.set(sx * Math.min(1.3, this.halfW * 0.25), 0, p.side * (HALF_L + 0.45));
      } else if (p === this.receiver) {
        p.serveTarget.set(-sx * this.halfW * 0.5, 0, p.side * (HALF_L + 0.6));
      } else {
        this.formationPos(p, p.serveTarget);
        if (p.team === st) p.serveTarget.z = p.side * Math.max(3.6, Math.abs(p.serveTarget.z) * 0.55);
        // Keep clear of the receiver.
        if (p.team === rt && p.serveTarget.distanceTo(this.receiver.serveTarget) < 2.5) p.serveTarget.x -= Math.sign(this.receiver.serveTarget.x || 1) * 2.5;
        if (p.team === st && p.serveTarget.distanceTo(this.server.serveTarget) < 2.0) p.serveTarget.x -= sx * 2.4;
      }
    }
  }

  setupServe(snap = true) {
    this.computeServePositions();
    for (const p of this.players) {
      if (snap) p.pos.copy(p.serveTarget);
      p.vel.set(0, 0, 0); p.knock.set(0, 0, 0);
      p.jumpY = 0; p.jumpV = 0; p.swingT = -1; p.plan = null; p.chasing = false; p.cover = false;
      p.celebrate = 0; p.stun = 0;
    }
    this.tossed = false;
    this.serveTimer = 0.55 + Math.random() * 0.5;
    this.autoToss = 6;
    this.decided = false;
    this.ball.v.set(0, 0, 0);
    this.ball.spin = 0; this.ball.curve = 0; this.ball.slice = false;
    this.ball.isServe = false; this.ball.bounces = 0; this.ball.netTouched = false;
    this.ball.lastHitTeam = this.score.servingTeam; this.ball.lastHitter = this.server;
    this.ball.power = null; this.ball.iceArmed = false; this.ball.dragon = false; this.ball.midas = false; this.ball.zig = false;
    this.rallyHits = 0;
    this.fx.clearTrail();
    this.fx.setTrailColor(0xffffff);
    this.holdBall();
    this.ui.updateScore(this);
    if (this.server.isHuman && !this.autoplay) this.ui.prompt('<b>Right-click</b> to toss, right-click again to serve · A/D to aim');
    else this.ui.prompt(null);
  }

  holdBall() {
    const s = this.server;
    const left = s.team === 0 ? -1 : 1;
    this.ball.p.set(s.pos.x + left * 0.3, 1.2, s.pos.z + s.facing * 0.35);
  }

  // ---------------------------------------------------------------- main update

  update(realDt) {
    if (!this.active) return;
    if (this.input.consume('pause')) this.togglePause();
    if (this.paused) { this.render(); return; }
    const dt = Math.min(0.05, realDt) * this.timeScale;
    this.axes = this.input.axes();
    this.acc += dt;
    let steps = 0;
    while (this.acc >= DT && steps < 40) {
      this.fixedStep(DT);
      this.acc -= DT;
      steps++;
    }
    this.visualUpdate(dt);
    this.render();
  }

  render() {
    if (this.scene) this.renderer.render(this.scene, this.camera);
  }

  fixedStep(dt) {
    this.time += dt;
    switch (this.state) {
      case 'countdown': {
        this.stateT -= dt;
        const c = Math.ceil(this.stateT);
        if (c !== this.lastCount && c > 0 && c <= 3) {
          this.lastCount = c;
          this.ui.countdown(String(c));
          this.audio.beep(false);
        }
        if (this.stateT <= 0) {
          this.ui.countdown('GO!');
          this.audio.beep(true);
          this.arena.cheer(0.6);
          this.state = 'serve';
          this.input.clear();
        }
        this.updatePlayers(dt, false);
        break;
      }
      case 'serve': this.updateServe(dt); break;
      case 'rally': this.updateRally(dt); break;
      case 'faultPause':
      case 'pointOver': this.updatePointOver(dt); break;
      case 'matchOver': this.updatePlayers(dt, false); this.updateFreeBall(dt); break;
      default: break;
    }
  }

  // ---------------------------------------------------------------- serving

  updateServe(dt) {
    const s = this.server;
    const humanServing = s.isHuman && !this.autoplay;
    this.updatePlayers(dt, false);
    this.handleHumanActions(false);
    if (!this.tossed) {
      this.holdBall();
      let toss = false;
      if (humanServing) {
        this.autoToss -= dt;
        if (this.consumeSwing() || this.autoToss <= 0) toss = true;
      } else {
        this.serveTimer -= dt;
        if (this.serveTimer <= 0) toss = true;
      }
      if (toss) {
        this.tossed = true;
        this.ball.v.set(0, 5.6, s.facing * 0.25);
        this.audio.whoosh();
        if (humanServing) this.ui.prompt('<b>Right-click</b> at the top of the toss!');
      }
    } else {
      this.ball.v.y -= G * dt;
      this.ball.p.addScaledVector(this.ball.v, dt);
      if (humanServing) {
        if (this.consumeSwing() && this.ball.p.y > 1.45) {
          const q = clamp(1 - Math.abs(this.ball.p.y - 2.65) / 1.3, 0.15, 1);
          this.strikeServe(s, q);
          return;
        }
      } else if (this.ball.v.y < 0 && this.ball.p.y < 2.6) {
        const q = clamp(this.prof(s).quality + gauss() * 0.15, 0.3, 1);
        this.strikeServe(s, q);
        return;
      }
      if (this.ball.p.y < 1.0) {
        this.tossed = false;
        this.autoToss = 4;
        this.serveTimer = 0.4;
        if (humanServing) this.ui.prompt('Toss again: <b>right-click</b>');
      }
    }
  }

  consumeSwing() {
    return this.input.consume('serve');
  }

  strikeServe(s, q) {
    const halfW = this.halfW;
    const boxSign = -Math.sign(s.pos.x) || -this.serverSideSign();
    let aim;
    if (s.isHuman && !this.autoplay) aim = clamp(0.5 + this.axes.x * boxSign * 0.45, 0.05, 0.95);
    else aim = 0.15 + Math.random() * 0.75;
    const first = !this.secondServe;
    const r = s.racket.stats;
    let tx = boxSign * (0.3 + aim * (halfW - 0.6));
    let tz = s.facing * (SERVICE_Z - 0.8 - Math.random() * 0.9);
    let speed = first ? 24 + r.power * 0.8 + q * 4 : 17 + r.power * 0.4;
    if (!s.isHuman || this.autoplay) speed *= this.prof(s).shot;
    let spin = first ? 5 : 10;
    let minClear = first ? 0.1 : 0.4;
    const errScale = (first ? 2.0 : 1.0) * (1.2 - r.control / 10);
    let err = (1 - q) * errScale;
    let netErr = false;
    if (!s.isHuman || this.autoplay) {
      const faultChance = first ? 0.1 + this.prof(s).error : this.prof(s).error * 0.3;
      if (Math.random() < faultChance) {
        const k = Math.random();
        if (k < 0.4) tz += s.facing * (1.0 + Math.random());
        else if (k < 0.7) tx += boxSign * (halfW * 0.4 + Math.random());
        else netErr = true;
      }
      err *= 0.4;
    }
    tx += gauss() * err;
    tz += s.facing * Math.abs(gauss()) * err * 0.9;
    if (q > 0.92 && first && s.isHuman) { this.ui.toast('PERFECT SERVE!', '#ffea00'); speed *= 1.08; }
    const opts = { tx, tz, speed, spin, curve: 0, slice: false, minClear, T: null, q };
    this.applyPower(s, opts, true);
    const target = new THREE.Vector3(opts.tx, BALL_R, opts.tz);
    const from = this.ball.p.clone();
    const T = opts.T || Math.hypot(target.x - from.x, target.z - from.z) / Math.min(opts.speed, 42);
    const sol = solveShot(from, target, T, opts.spin, opts.curve, halfW, opts.minClear);
    if (netErr) sol.v.y -= 2.2;
    this.launch(s, sol.v, opts);
    this.ball.isServe = true;
    this.serveBoxSign = boxSign;
    s.swingT = 0.1; s.swingKind = 'serve';
    this.state = 'rally';
    this.rallyT = 0;
    this.ui.prompt(null);
    this.predictAndPlan();
  }

  // ---------------------------------------------------------------- rally

  updateRally(dt) {
    this.rallyT += dt;
    this.predTimer -= dt;
    if (this.predTimer <= 0) this.predictAndPlan();
    this.updatePlayers(dt, true);
    this.handleHumanActions(true);
    this.checkHits();
    if (this.state !== 'rally') return;

    const b = this.ball;
    const prevSide = b.p.z > 0 ? 0 : 1;
    const ev = stepBall(b, dt, this.halfW);
    const side = b.p.z > 0 ? 0 : 1;
    if (ev & (EV_NET | EV_NET_CORD)) {
      b.netTouched = true;
      this.audio.net();
      this.fx.emit(b.p, 10, 0xffffff, 2, 0.4);
      if (ev & EV_NET_CORD) this.ui.toast('NET CORD!', '#fff');
      this.predictAndPlan();
    }
    if (prevSide !== side && side !== b.lastHitTeam && b.iceArmed) {
      b.iceArmed = false;
      for (const p of this.teams[side].players) {
        p.slow = 1.8;
        this.fx.emit(p.pos.clone().setY(1), 25, 0x9ff3ff, 3, 0.7, 2);
      }
      this.ui.toast('FROZEN!', '#9ff3ff');
      this.audio.power(0.5);
    }
    if (ev & EV_BOUNCE) this.onBounce();
    else if (b.p.y <= BALL_R + 1e-4 && b.v.y === 0) this.onBounce(); // ball rolling: counts as landing
    if (this.state !== 'rally') return;
    this.checkBodyHits();
    if (this.state !== 'rally') return;

    // Ball leaving the arena area without being played.
    if (Math.abs(b.p.x) > this.halfW + 6.4 || Math.abs(b.p.z) > HALF_L + 8) {
      if (b.bounces === 0) this.pointTo(1 - b.lastHitTeam, 'out');
      else this.pointTo(1 - b.bounceSide, b.isServe ? 'ace' : 'winner');
    }
    if (this.rallyT > 9 && this.state === 'rally') {
      // Failsafe: replay the point if the ball somehow gets stuck.
      this.ui.toast('REPLAY POINT', '#fff');
      this.state = 'faultPause'; this.stateT = 0.8; this.nextIsReplay = true;
    }
  }

  onBounce() {
    const b = this.ball;
    if (this.decided) return;
    const side = b.p.z > 0 ? 0 : 1;
    const hw = this.halfW + BALL_R;
    this.audio.bounce(Math.min(1, Math.abs(b.v.y) / 6));
    this.bounceMark.position.set(b.p.x, 0.011, b.p.z);
    this.bounceMark.material.opacity = 0.7;
    this.fx.emit(b.p, 6, 0xffffff, 1.5, 0.3);

    if (b.dragon && side !== b.lastHitTeam) {
      b.dragon = false;
      this.fx.ring(b.p, 0xff1744, 9, 0.7);
      this.fx.emit(b.p, 60, 0xff1744, 7, 0.8);
      this.fx.addShake(0.8);
      this.audio.boom();
      for (const p of this.teams[side].players) {
        const d = new THREE.Vector3(p.pos.x - b.p.x, 0, p.pos.z - b.p.z);
        const dist = d.length();
        if (dist < 7) {
          d.normalize().multiplyScalar(9 * (1 - dist / 8));
          p.knock.copy(d); p.stun = 0.5;
        }
      }
    }

    if (b.isServe && b.bounces === 0) {
      const recv = 1 - b.lastHitTeam;
      const inLength = Math.abs(b.p.z) <= SERVICE_Z + BALL_R;
      const inWidth = Math.abs(b.p.x) <= hw && (b.p.x * this.serveBoxSign >= -BALL_R);
      if (side === recv && inLength && inWidth) {
        if (b.netTouched) { this.let(); return; }
        b.bounces = 1; b.bounceSide = side;
        this.predictAndPlan();
      } else {
        this.fault(side !== recv ? 'FAULT' : (inLength ? 'FAULT — WIDE' : 'FAULT — LONG'));
      }
      return;
    }
    if (b.bounces === 0) {
      if (side === b.lastHitTeam) { this.pointTo(1 - b.lastHitTeam, 'net'); return; }
      const inCourt = Math.abs(b.p.x) <= hw && Math.abs(b.p.z) <= HALF_L + BALL_R;
      if (!inCourt) { this.pointTo(1 - b.lastHitTeam, 'out'); return; }
      b.bounces = 1; b.bounceSide = side;
      this.predictAndPlan();
      return;
    }
    this.pointTo(1 - b.bounceSide, b.isServe ? 'ace' : 'winner');
  }

  checkBodyHits() {
    const b = this.ball;
    for (const p of this.players) {
      if (p.team === b.lastHitTeam) continue; // the ball passes teammates of the hitter
      const dx = b.p.x - p.pos.x, dz = b.p.z - p.pos.z;
      if (dx * dx + dz * dz > (BODY_R + BALL_R) ** 2) continue;
      const y = b.p.y - p.jumpY;
      if (y < 0.15 || y > 1.85) continue;
      b.v.multiplyScalar(-0.25);
      this.ui.toast('OUCH!', '#ff8a80');
      this.pointTo(1 - p.team, 'body');
      return;
    }
  }

  canHit(p) {
    const b = this.ball;
    if (this.state !== 'rally' || this.decided) return false;
    if (b.lastHitTeam === p.team) return false;
    if ((b.p.z > 0 ? 0 : 1) !== p.team) return false;
    if (b.isServe && b.bounces === 0) return false;
    if (p.stun > 0) return false;
    return true;
  }

  inReach(p, reach) {
    const b = this.ball;
    const dx = b.p.x - p.pos.x, dz = b.p.z - p.pos.z;
    const d = Math.hypot(dx, dz);
    const y = b.p.y - p.jumpY;
    return { ok: d <= reach && y >= 0.08 && y <= 2.25, d, y };
  }

  checkHits() {
    const b = this.ball;
    // Human first so the player always gets priority over teammates.
    const order = [this.human, ...this.players.filter((p) => p !== this.human)];
    for (const p of order) {
      if (!this.canHit(p)) { p.prevD = 99; continue; }
      if (p.isHuman && !this.autoplay) {
        const r = this.inReach(p, HUMAN_REACH);
        const swinging = p.swingT >= 0 && p.swingT <= SWING_WINDOW && !p.swingHit;
        const auto = this.save.settings.autoSwing && r.ok && (r.d < 0.9 || r.d > p.prevD);
        p.prevD = r.d;
        if (r.ok && (swinging || auto)) {
          if (auto && !swinging) { p.swingType = 'drive'; p.swingT = 0.1; }
          const qd = 1 - Math.min(1, Math.abs(r.d - 0.75) / 0.85);
          const qh = 1 - Math.min(1, Math.abs(r.y - 1.0) / 1.3);
          const qt = auto && !swinging ? 0.75 : 1 - Math.min(1, Math.abs(p.swingT - 0.1) / 0.18);
          const q = clamp(0.3 + 0.7 * (0.45 * qd + 0.3 * qh + 0.25 * qt), 0, 1);
          p.swingHit = true;
          this.playerHit(p, p.swingType, q, r.y);
          return;
        }
      } else {
        const r = this.inReach(p, AI_REACH);
        const waitBounce = p.plan && p.plan.b === 1 && b.bounces === 0 && r.y < 1.9;
        if (r.ok && !waitBounce && !p.leave && (r.d < 0.95 || r.d > p.prevD + 0.001)) {
          p.prevD = 99;
          const q = clamp(this.prof(p).quality + gauss() * 0.12, 0.2, 1);
          this.playerHit(p, this.aiShotType(p, r.y), q, r.y);
          return;
        }
        p.prevD = r.d;
      }
    }
  }

  aiShotType(p, y) {
    if (y > 1.95) return 'smash';
    const opp = this.teams[1 - p.team].players;
    const avgDepth = opp.reduce((s, o) => s + Math.abs(o.pos.z), 0) / opp.length;
    if (avgDepth < 6 && Math.random() < 0.45) return 'lob';
    const rnd = Math.random();
    if (rnd < 0.12) return 'slice';
    if (rnd < 0.16) return 'lob';
    return 'drive';
  }

  playerHit(p, type, q, contactY) {
    const b = this.ball;
    const r = p.racket.stats;
    const halfW = this.halfW;
    if (type === 'drive' && contactY > 1.9) type = 'smash';
    const rel = (b.p.x - p.pos.x) * (p.team === 0 ? 1 : -1);
    p.swingKind = type === 'smash' ? 'serve' : (rel >= 0 ? 'fore' : 'back');
    if (p.swingT < 0 || p.ai) p.swingT = 0.1;

    let aimX, depthIn;
    if (p.isHuman && !this.autoplay) {
      const ax = this.axes;
      aimX = Math.abs(ax.x) > 0.2 ? ax.x * 0.85 : -Math.sign(p.pos.x || 1) * 0.35 + gauss() * 0.15;
      depthIn = ax.y;
    } else {
      const opp = this.teams[1 - p.team].players;
      let best = 0, bestGap = -1;
      for (let i = 0; i < 9; i++) {
        const cx = -0.85 + i * 0.2125;
        const wx = cx * (halfW - 0.5) * (p.team === 0 ? 1 : 1);
        const gap = Math.min(...opp.map((o) => Math.abs(o.pos.x - wx))) + Math.random() * 1.5;
        if (gap > bestGap) { bestGap = gap; best = cx; }
      }
      aimX = Math.random() < this.prof(p).aim ? best : (Math.random() - 0.5) * 0.9;
      depthIn = Math.random() * 1.2 - 0.3;
    }
    let tx = clamp(aimX, -0.9, 0.9) * (halfW - 0.5);
    let tz, speed = 0, T = null, spin, curve = 0, slice = false, minClear;
    switch (type) {
      case 'lob':
        tz = 10.0 + depthIn * 0.8; T = 1.9 + Math.random() * 0.3; spin = 1; minClear = 2.4; break;
      case 'slice':
        if (depthIn < -0.4) { tz = 3.4; T = 1.2; minClear = 0.3; this.ui.toastIf(p.isHuman, 'DROP SHOT', '#b2ff59'); }
        else { tz = 8.6 + depthIn * 1.6; speed = 13 + r.control * 0.4 + q * 2; minClear = 0.3; }
        spin = -3.2; slice = true; break;
      case 'smash':
        tz = 7.8 + depthIn * 2.2; speed = 25 + r.power * 1.3; spin = 4; minClear = 0.05;
        if (p.isHuman) this.stats.smashes++;
        this.ui.toastIf(p.team === 0, 'SMASH!', '#ff9100');
        this.fx.addShake(0.35);
        break;
      default:
        tz = 9.3 + depthIn * 1.5; speed = 15 + r.power * 0.9 + q * 4; spin = 2.5 + r.spin * 0.8; minClear = 0.4 - q * 0.2;
    }
    if (p.ai) { speed *= this.prof(p).shot; if (T) T /= Math.sqrt(this.prof(p).shot); }
    const opts = { tx, tz: Math.abs(tz), speed, spin, curve, slice, minClear, T, type, q };
    this.applyPower(p, opts, false);

    // Shot error from timing/positioning quality and racket control.
    const err = (1 - q) * (p.ai ? 2.8 : 2.5) * (1.2 - r.control / 10);
    opts.tx += gauss() * err;
    opts.tz += gauss() * err * 0.8;
    if (p.ai && !opts.power) {
      const incoming = b.v.length();
      if (Math.random() < this.prof(p).error * (1 + incoming / 25)) {
        const kind = Math.random();
        if (kind < 0.4) opts.tx += Math.sign(opts.tx || 1) * (1.2 + Math.random());
        else if (kind < 0.75) opts.tz += 1.6 + Math.random();
        else opts.netErr = true;
      }
    }
    const target = new THREE.Vector3(opts.tx, BALL_R, p.facing * Math.max(1.5, opts.tz));
    const from = b.p.clone();
    const Tf = opts.T || Math.hypot(target.x - from.x, target.z - from.z) / Math.min(opts.speed, 42);
    const sol = solveShot(from, target, Tf, opts.spin, opts.curve, halfW, opts.minClear);
    if (opts.netErr) sol.v.y -= 2.0 + Math.random();
    this.launch(p, sol.v, opts);
    this.predictAndPlan();
    if (p.isHuman && !this.autoplay) {
      if (q > 0.9) this.ui.toast('PERFECT!', '#ffea00');
      else if (q > 0.72) this.ui.toast('GREAT', '#b2ff59');
      else if (q < 0.42) this.ui.toast(contactY < 0.5 ? 'TOO LOW' : 'LATE', '#ff8a80');
    }
  }

  // Mutates shot options if the player has a power move armed.
  applyPower(p, o, isServe) {
    o.power = null;
    if (!p.armed) return;
    const mv = p.racket.move;
    p.armed = false;
    p.power = 0;
    o.power = mv.id;
    if (p.isHuman) this.stats.powerMoves++;
    const base = o.speed || 20;
    switch (mv.id) {
      case 'acedrive': o.speed = base * 1.45; o.spin += 2; o.minClear = 0.12; o.T = null; break;
      case 'lightning': o.speed = base * 1.55; o.spin += 3; o.minClear = 0.12; o.T = null; break;
      case 'ice': o.speed = base * 1.25; o.T = null; o.minClear = 0.2; break;
      case 'curve': {
        const s = Math.sign(o.tx) || 1;
        o.tx = s * (this.halfW - 0.7);
        o.curve = s * 16; o.speed = base * 1.3; o.T = null; o.minClear = 0.2;
        break;
      }
      case 'fireball': o.speed = base * 1.7; o.spin += 5; o.minClear = 0.1; o.T = null; break;
      case 'meteor': o.T = 1.7; o.spin = 22; o.minClear = 0.6; o.slice = false; if (!isServe) o.tz = 9.6; break;
      case 'midas': o.speed = base * 1.5; o.spin += 3; o.minClear = 0.12; o.T = null; break;
      case 'dragon': o.speed = base * 1.75; o.spin += 4; o.minClear = 0.1; o.T = null; break;
      default: break;
    }
    if (o.type === 'lob' && mv.id !== 'meteor') { o.T = null; o.tz = 9.6; o.speed = Math.max(o.speed, 26); }
    if (o.type === 'slice' && mv.id !== 'meteor') { o.slice = false; o.spin = Math.max(o.spin, 4); o.speed = Math.max(o.speed, 24); }
    this.ui.banner(mv.name.toUpperCase() + '!', p.name, 'power', 1.1);
    this.audio.power(1);
    this.fx.flash('#' + new THREE.Color(mv.color).getHexString(), 0.35);
    this.fx.addShake(0.6);
    this.fx.emit(this.ball.p, 50, mv.color, 6, 0.7);
    this.fx.ring(p.pos, mv.color, 5, 0.5);
    this.arena.cheer(0.6);
  }

  launch(p, v, o) {
    const b = this.ball;
    b.v.copy(v);
    b.spin = o.spin; b.curve = o.curve; b.slice = o.slice;
    b.lastHitTeam = p.team; b.lastHitter = p; b.hitTime = this.time;
    b.bounces = 0; b.isServe = false; b.netTouched = false;
    b.power = o.power;
    b.zig = o.power === 'lightning';
    b.iceArmed = o.power === 'ice';
    b.dragon = o.power === 'dragon';
    if (o.power === 'midas') b.midas = p.team;
    this.rallyHits++;
    this.rallyT = 0; // failsafe timer measures time since the last hit
    // Code 0308 perk: the player's power meter charges 50% faster.
    const charge = p.isHuman && this.save.perks.powerBoost ? 1.5 : 1;
    if (!o.power) p.power = Math.min(1, p.power + (0.11 + 0.08 * (o.q ?? 0.6)) * charge);
    if (p.isHuman && p.power >= 1 && !o.power) this.ui.toast('POWER READY! Press E', '#ff4081');
    for (const op of this.teams[1 - p.team].players) op.reactT = op.ai ? this.prof(op).reaction * (0.7 + Math.random() * 0.6) : 0;
    const strength = clamp(v.length() / 30, 0.4, 1.2);
    this.audio.hit(strength);
    this.fx.emit(b.p, 12, o.power ? new THREE.Color(p.racket.move.color).getHex() : 0xffffff, 3, 0.35);
    this.fx.setTrailColor(o.power ? p.racket.move.color : 0xffffff);
    this.fx.clearTrail();
  }

  // ---------------------------------------------------------------- prediction / AI planning

  predictAndPlan() {
    this.predTimer = 0.2;
    if (this.state !== 'rally') { this.pred = null; return; }
    this.pred = predict(this.ball, this.halfW, DT, 4.5, 2);
    const recvTeam = 1 - this.ball.lastHitTeam;
    const fb = this.pred.firstBounce;
    const willBeOut = !this.ball.isServe && this.ball.bounces === 0 && fb &&
      (fb.z > 0 ? 0 : 1) === recvTeam &&
      (Math.abs(fb.x) > this.halfW + BALL_R || Math.abs(fb.z) > HALF_L + BALL_R);
    const serveOut = this.ball.isServe && this.ball.bounces === 0 && fb &&
      ((fb.z > 0 ? 0 : 1) !== recvTeam || Math.abs(fb.z) > SERVICE_Z + BALL_R || Math.abs(fb.x) > this.halfW + BALL_R || fb.x * this.serveBoxSign < -BALL_R);
    this.predOut = willBeOut || serveOut;

    for (const p of this.teams[1 - recvTeam].players) { p.plan = null; p.chasing = false; p.cover = false; p.leave = false; }
    const team = this.teams[recvTeam].players;
    let best = null;
    for (const p of team) {
      p.plan = this.findIntercept(p);
      p.chasing = false; p.cover = false;
      if (this.predOut && p.ai) {
        if (p.leaveDecided !== this.ball.hitTime) {
          p.leaveDecided = this.ball.hitTime;
          p.leaveRoll = Math.random() > this.prof(p).playOut;
        }
        p.leave = p.leaveRoll || serveOut;
      } else p.leave = false;
      if (p.plan && (!best || p.plan.slack > best.plan.slack)) best = p;
    }
    if (!best) return;
    const h = this.human;
    let chaser = best;
    if (h.team === recvTeam && !this.autoplay && h.plan && h.plan.slack > -0.15 && h.plan.slack >= best.plan.slack - 0.45) chaser = h;
    chaser.chasing = true;
    if (chaser.isHuman && !this.autoplay) {
      // A teammate shadows the play as backup in case the human misses positioning.
      const backup = team.filter((p) => p !== chaser && p.plan).sort((a, b) => b.plan.slack - a.plan.slack)[0];
      if (backup) backup.cover = true;
    }
  }

  findIntercept(p) {
    const samples = this.pred.samples;
    const speed = p.maxSpeed();
    const react = p.ai ? this.prof(p).reaction * 0.5 : 0;
    const frontRow = Math.abs(p.slot[1]) < 7;
    let best = null, bestScore = Infinity, fb = null;
    for (const s of samples) {
      if (s.z * p.side <= 0.3) continue;
      if (s.b >= 2) break;
      if (this.ball.isServe && this.ball.bounces === 0 && s.b === 0) continue;
      if (s.y < 0.25 || s.y > 2.0) continue;
      if (Math.abs(s.z) > HALF_L + 5.5) continue;
      // Stand beside the ball on the forehand side, or backhand if that is much closer.
      const fx = p.team === 0 ? s.x - 0.65 : s.x + 0.65;
      const bx = p.team === 0 ? s.x + 0.65 : s.x - 0.65;
      const df = Math.hypot(fx - p.pos.x, s.z - p.pos.z);
      const db = Math.hypot(bx - p.pos.x, s.z - p.pos.z);
      const useFore = df <= db + 0.6;
      const sx = useFore ? fx : bx;
      const dist = useFore ? df : db;
      const travel = dist / speed + react;
      const slack = s.t - travel;
      if (slack >= 0) {
        const volleyPenalty = s.b === 0 ? (frontRow ? -0.1 : 0.35) : 0;
        const score = Math.abs(s.y - 1.0) * 1.0 + s.t * 0.35 + volleyPenalty;
        if (score < bestScore) { bestScore = score; best = { x: sx, z: s.z, t: s.t, b: s.b, slack, y: s.y }; }
      } else if (!fb || slack > fb.slack) {
        fb = { x: sx, z: s.z, t: s.t, b: s.b, slack, y: s.y };
      }
    }
    if (best) best.slack = Math.min(best.slack, 2);
    return best || fb;
  }

  // ---------------------------------------------------------------- players

  handleHumanActions(rally) {
    const h = this.human;
    if (this.autoplay) return;
    if (this.input.consume('jump') && h.jumpY <= 0.001 && h.stun <= 0) { h.jumpV = 4.8; this.audio.whoosh(); }
    if (this.input.consume('power')) {
      if (h.power >= 1 && !h.armed) {
        h.armed = true;
        this.ui.toast(`${h.racket.move.name.toUpperCase()} ARMED!`, '#ff4081');
        this.audio.power(0.6);
      } else if (!h.armed) {
        this.ui.toast('Power meter not full', '#bbb');
      }
    }
    if (!rally) {
      // Discard swing presses while not serving so they don't fire later.
      this.input.consume('hit');
      if (this.server !== h || this.state !== 'serve') this.input.consume('serve');
      return;
    }
    {
      this.input.consume('serve');
      for (const t of ['hit']) {
        if (this.input.consume(t) && (h.swingT < 0 || h.swingT > SWING_WINDOW)) {
          h.swingT = 0; h.swingHit = false; h.swingType = t === 'hit' ? 'drive' : t;
          const rel = (this.ball.p.x - h.pos.x);
          h.swingKind = rel >= 0 ? 'fore' : 'back';
          this.audio.whoosh();
        }
      }
    }
  }

  updatePlayers(dt, rally) {
    const b = this.ball;
    const tmp = new THREE.Vector3();
    for (const p of this.players) {
      p.slow = Math.max(0, p.slow - dt);
      p.stun = Math.max(0, p.stun - dt);
      p.celebrate = Math.max(0, p.celebrate - dt);
      if (p.swingT >= 0) { p.swingT += dt; if (p.swingT > SWING_TIME) p.swingT = -1; }
      // Jump physics.
      if (p.jumpY > 0 || p.jumpV > 0) {
        p.jumpV -= 14 * dt; p.jumpY += p.jumpV * dt;
        if (p.jumpY <= 0) { p.jumpY = 0; p.jumpV = 0; }
      }

      let desired = new THREE.Vector3();
      const speed = p.maxSpeed();
      const locked = this.state === 'serve' || this.state === 'countdown';
      if (locked) {
        tmp.copy(p.serveTarget);
        if (p === this.server) tmp.copy(p.pos);
        if (p.isHuman && !this.autoplay && p !== this.server) {
          desired.set(this.axes.x, 0, -this.axes.y).multiplyScalar(speed);
        } else {
          const d = tmp.clone().sub(p.pos).setY(0);
          if (d.length() > 0.05) desired.copy(d).normalize().multiplyScalar(Math.min(speed, d.length() * 5));
        }
      } else if (this.state === 'pointOver' || this.state === 'faultPause' || this.state === 'matchOver') {
        if (this.walkBack && this.state !== 'matchOver') {
          const d = p.serveTarget.clone().sub(p.pos).setY(0);
          if (d.length() > 0.05) desired.copy(d).normalize().multiplyScalar(Math.min(10, d.length() * 4));
        }
      } else if (p.isHuman && !this.autoplay) {
        desired.set(this.axes.x, 0, -this.axes.y).multiplyScalar(speed);
      } else if (rally) {
        if (p.reactT > 0) { p.reactT -= dt; }
        else {
          if (p.chasing && p.plan && !p.leave) tmp.set(p.plan.x, 0, p.plan.z);
          else {
            const shade = clamp(b.p.x * 0.35, -this.halfW * 0.4, this.halfW * 0.4) * p.side;
            this.formationPos(p, tmp, shade);
            if (p.cover && p.plan) tmp.lerp(new THREE.Vector3(p.plan.x, 0, p.plan.z), 0.5);
          }
          const d = tmp.sub(p.pos).setY(0);
          const dist = d.length();
          if (dist > 0.04) desired.copy(d).normalize().multiplyScalar(Math.min(speed, dist * 6));
        }
      }
      if (p.stun > 0) desired.set(0, 0, 0);
      p.vel.lerp(desired, Math.min(1, dt * 14));
      p.pos.addScaledVector(p.vel, dt);
      if (p.knock.lengthSq() > 0.01) {
        p.pos.addScaledVector(p.knock, dt);
        p.knock.multiplyScalar(Math.max(0, 1 - dt * 4));
      }
      // Bounds: own half, a bit beyond the lines.
      p.pos.x = clamp(p.pos.x, -(this.halfW + 4.5), this.halfW + 4.5);
      if (p.team === 0) p.pos.z = clamp(p.pos.z, 0.7, HALF_L + 5.5);
      else p.pos.z = clamp(p.pos.z, -(HALF_L + 5.5), -0.7);
    }
    // Separation so teammates don't overlap.
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i], c = this.players[j];
        if (a.team !== c.team) continue;
        const dx = c.pos.x - a.pos.x, dz = c.pos.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.75 && d > 1e-4) {
          const push = (0.75 - d) / 2;
          a.pos.x -= (dx / d) * push; a.pos.z -= (dz / d) * push;
          c.pos.x += (dx / d) * push; c.pos.z += (dz / d) * push;
        }
      }
    }
    // AI power move arming.
    for (const p of this.players) {
      if (p.ai && p.power >= 1 && !p.armed && this.state === 'rally' && p.chasing && Math.random() < this.prof(p).power * dt) {
        p.armed = true;
      }
    }
  }

  // ---------------------------------------------------------------- points

  fault(label) {
    if (this.decided) return;
    if (this.secondServe) { this.pointTo(1 - this.ball.lastHitTeam, 'double'); return; }
    this.secondServe = true;
    this.decided = true;
    this.ui.banner(label || 'FAULT', 'Second serve', 'fault', 0.9);
    this.audio.fault();
    this.state = 'faultPause';
    this.stateT = 1.1;
    this.walkBack = false;
    this.nextIsReplay = true;
  }

  let() {
    this.decided = true;
    this.ui.banner('LET', 'Replay the serve', 'fault', 0.9);
    this.audio.beep(false);
    this.state = 'faultPause';
    this.stateT = 1.0;
    this.walkBack = false;
    this.nextIsReplay = true;
  }

  pointTo(team, reason) {
    if (this.decided && reason !== 'double') return;
    if (this.state !== 'rally' && reason !== 'double') return;
    this.decided = true;
    this.secondServe = false;
    const b = this.ball;
    const ours = team === 0;
    const res = this.score.awardPoint(team);
    const st = this.stats;
    if (ours) st.pointsWon++; else st.pointsLost++;
    st.longestRally = Math.max(st.longestRally, this.rallyHits);
    if (reason === 'ace' && ours) st.aces++;
    if (reason === 'winner' && ours) st.winners++;
    if (reason === 'double' && !ours) st.doubleFaults++;
    if (b.midas === 0 && ours) { st.midasBonus += 25; this.ui.toast('+25 MIDAS COINS', '#ffd700'); }

    const labels = { ace: 'ACE!', winner: 'WINNER!', out: 'OUT!', net: 'NET!', double: 'DOUBLE FAULT', body: 'HIT BY BALL!' };
    let title = labels[reason] || 'POINT';
    let sub = `Point — ${this.teams[team].name}`;
    let cls = ours ? 'good' : 'bad';
    let dur = 1.45;
    if (res.type === 'game') {
      title = 'GAME!'; sub = `${this.teams[team].name}${res.tiebreakStarts ? ' · TIEBREAK!' : ''}`; dur = 2.1;
      ours ? this.audio.fanfare() : this.audio.groan();
    } else if (res.type === 'set') {
      title = 'SET!'; sub = this.teams[team].name; dur = 2.8;
      this.fx.confetti(new THREE.Vector3(0, 0, team === 0 ? 6 : -6));
      this.audio.fanfare();
    } else if (res.type === 'match') {
      title = ours ? 'VICTORY!' : 'DEFEAT'; sub = `${this.teams[team].name} win the match!`; dur = 3.2;
      this.fx.confetti(new THREE.Vector3(0, 0, team === 0 ? 6 : -6), 300, 14);
      this.audio.fanfare();
    }
    this.ui.banner(title, sub, cls + (res.type !== 'point' ? ' big' : ''), dur * 0.85);
    this.audio.cheer(res.type !== 'point' || reason === 'ace' || reason === 'winner');
    this.arena.cheer(res.type === 'point' ? 0.7 : 1.2);
    for (const p of this.teams[team].players) p.celebrate = res.type === 'point' ? 1.0 : 2.0;
    this.ui.updateScore(this);
    this.ui.prompt(null);
    this.landMarker.visible = false;
    this.state = 'pointOver';
    this.stateT = dur;
    this.walkBack = false;
    this.nextIsReplay = false;
    this.lastResult = res;
  }

  updatePointOver(dt) {
    this.stateT -= dt;
    this.updatePlayers(dt, false);
    this.updateFreeBall(dt);
    if (!this.walkBack && this.stateT < 0.85 && this.score.winner < 0) {
      this.walkBack = true;
      this.computeServePositions();
    }
    if (this.stateT <= 0) {
      if (this.state === 'pointOver' && this.score.winner >= 0) { this.endMatch(); return; }
      this.state = 'serve';
      this.setupServe(true);
      this.input.clear();
    }
  }

  updateFreeBall(dt) {
    stepBall(this.ball, dt, this.halfW);
  }

  endMatch() {
    this.state = 'matchOver';
    this.input.enabled = false;
    const won = this.score.winner === 0;
    const st = this.stats;
    const coins = {
      base: won ? 100 : 25,
      points: st.pointsWon * 3,
      aces: st.aces * 10,
      mode: (this.n - 1) * 10,
      midas: st.midasBonus,
    };
    const raw = coins.base + coins.points + coins.aces + coins.mode;
    coins.difficultyMul = this.diff.coinMul;
    coins.total = Math.round(raw * this.diff.coinMul) + coins.midas;
    const s = this.save;
    s.coins += coins.total;
    const g = s.stats;
    g.matches++;
    if (won) { g.wins++; g.modeWins[this.n] = (g.modeWins[this.n] || 0) + 1; } else g.losses++;
    g.pointsWon += st.pointsWon; g.pointsLost += st.pointsLost;
    g.aces += st.aces; g.winners += st.winners; g.smashes += st.smashes;
    g.powerMoves += st.powerMoves;
    g.longestRally = Math.max(g.longestRally, st.longestRally);
    g.coinsEarned += coins.total;
    for (const p of this.teams[this.score.winner].players) p.celebrate = 99;
    this.audio.coin();
    this.ui.showResults({ won, coins, stats: st, score: this.score, teams: this.teams, mode: this.n });
  }

  // ---------------------------------------------------------------- visuals

  visualUpdate(dt) {
    const b = this.ball;
    // Ball mesh (lightning shots zig-zag visually).
    this.ballMesh.position.copy(b.p);
    if (b.zig && this.state === 'rally' && b.bounces === 0) this.ballMesh.position.x += Math.sin(this.time * 45) * 0.22;
    const showBall = !(this.state === 'pointOver' && this.stateT < 0.5);
    this.ballMesh.visible = showBall;
    this.ballShadow.visible = showBall;
    this.ballShadow.position.x = b.p.x; this.ballShadow.position.z = b.p.z;
    this.ballShadow.scale.setScalar(1 + b.p.y * 0.25);
    this.ballShadow.material.opacity = Math.max(0.08, 0.4 - b.p.y * 0.05);
    const powered = b.power && this.state === 'rally';
    this.ballGlow.visible = !!powered;
    if (powered) {
      const mv = b.lastHitter.racket.move;
      this.ballGlow.material.color.setHex(mv.color);
      this.ballGlow.scale.setScalar(1.0 + Math.sin(this.time * 30) * 0.2);
      const n = b.power === 'fireball' || b.power === 'dragon' ? 4 : 2;
      this.fx.emit(this.ballMesh.position, n, mv.color, 0.8, 0.45, b.power === 'fireball' ? -2 : 0.5);
      if (b.power === 'fireball') this.fx.emit(this.ballMesh.position, 2, 0xffea00, 0.6, 0.3, -2);
    }
    if (this.state === 'rally' || this.state === 'pointOver') this.fx.pushTrail(this.ballMesh.position, true);
    else this.fx.pushTrail(this.ballMesh.position, false);
    this.bounceMark.material.opacity = Math.max(0, this.bounceMark.material.opacity - dt * 0.35);

    // Landing marker aid for incoming balls.
    const aids = this.save.settings.aids;
    if (aids && this.state === 'rally' && this.pred && this.pred.firstBounce && b.bounces === 0 && b.lastHitTeam === 1) {
      const fb = this.pred.firstBounce;
      this.landMarker.visible = true;
      this.landMarker.position.set(fb.x, 0.015, fb.z);
      this.landMarker.material.color.setHex(this.predOut ? 0xff1744 : 0x00e676);
      this.landMarker.scale.setScalar(1 + Math.sin(this.time * 10) * 0.12);
    } else this.landMarker.visible = false;

    // Players.
    for (const p of this.players) {
      const c = p.char;
      c.root.position.set(p.pos.x, 0, p.pos.z);
      let yaw = p.team === 0 ? Math.PI : 0;
      if (this.state === 'rally' && (b.p.z > 0 ? 0 : 1) === p.team) {
        const ang = Math.atan2(b.p.x - p.pos.x, b.p.z - p.pos.z);
        let diff = ang - yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        yaw += clamp(diff, -0.6, 0.6);
      }
      let dy = yaw - c.root.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      c.root.rotation.y += dy * Math.min(1, dt * 10);
      p.ring.position.set(p.pos.x, 0.012, p.pos.z);
      p.ice.visible = p.slow > 0;
      if (p.arrow) {
        p.arrow.position.y = 2.35 + Math.sin(this.time * 5) * 0.08;
        p.arrow.rotation.y += dt * 3;
      }
      const serving = this.state === 'serve' && p === this.server;
      c.update(dt, {
        move: Math.min(1, p.vel.length() / 6),
        swing: p.swingT >= 0 ? Math.min(1, p.swingT / SWING_TIME) : -1,
        kind: p.swingKind,
        jump: p.jumpY,
        celebrate: p.celebrate > 0,
        serveReady: serving && this.tossed,
        toss: serving && this.tossed,
        armed: p.armed,
      });
    }
    // Human hit-range ring feedback.
    const h = this.human;
    const hr = this.canHit(h) && this.inReach(h, HUMAN_REACH).ok;
    h.ring.material.color.setHex(hr ? 0x00e676 : 0xffea00);
    h.ring.scale.setScalar(hr ? 1.25 + Math.sin(this.time * 20) * 0.08 : 1);

    this.fx.update(dt);
    this.arena.update(dt);
    this.updateCamera(dt);
    this.ui.updatePower(h);
  }

  updateCamera(dt) {
    const h = this.human, b = this.ball;
    const aspect = this.camera.aspect;
    let s = Math.pow(this.halfW * 2 / 10.97, 0.7);
    if (aspect < 1) s *= 1.45;
    const mode = this.save.settings.camera;
    const pos = new THREE.Vector3(), look = new THREE.Vector3();
    if (this.state === 'matchOver') {
      const t = this.time * 0.25;
      const wz = this.score.winner === 0 ? 6 : -6;
      pos.set(Math.sin(t) * 9 * s, 4.5 * s, wz + Math.cos(t) * 9 * s);
      look.set(0, 1, wz);
    } else if (mode === 'close') {
      pos.set(h.pos.x * 0.85, 3.6 * s, h.pos.z + 6.2 * s);
      look.set(h.pos.x * 0.6, 1.0, h.pos.z - 10);
    } else if (mode === 'dynamic') {
      pos.set(b.p.x * 0.45, 7.2 * s, HALF_L + 8.5 * s + Math.min(0, b.p.z) * 0.15);
      look.set(b.p.x * 0.4, 0.5, b.p.z * 0.45 - 1.5);
    } else {
      pos.set(h.pos.x * 0.35, 6.0 * s, HALF_L + 7.6 * s);
      look.set(h.pos.x * 0.25, 0, -1.6);
    }
    const k = Math.min(1, dt * 4);
    this.camPos.lerp(pos, k);
    this.camLook.lerp(look, k);
    this.camera.position.copy(this.camPos);
    if (this.save.settings.shake && this.fx.shake > 0) {
      const a = this.fx.shake * 0.25;
      this.camera.position.x += (Math.random() - 0.5) * a;
      this.camera.position.y += (Math.random() - 0.5) * a;
    }
    this.camera.lookAt(this.camLook);
  }
}
