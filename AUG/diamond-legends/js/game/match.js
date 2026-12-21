// The live game: innings flow, pitching, batting, cameras, presentation.
import * as THREE from '../../vendor/three.module.min.js';
import { Player3D } from '../world/player3d.js';
import { FIELD, BASES } from '../world/stadium.js';
import { makeBall, Trail, makeMarker, makeControlRing, Fireworks, Confetti } from '../world/effects.js';
import { LivePlay, DEF_SPOTS, chooseTrajectory, makeTrajectory, predict, stepBall, intercept, fielderSpeed, reactionTime, runnerSpeed, OUTFIELD, BALL_R } from './play.js';
import { HUD, ZONE_ORDER } from './hud.js';
import { newBox, boxBat, boxPit, simRemaining, simRemainingFor } from './sim.js';
import { input } from '../input.js';
import { sound, umpire, setCrowdIntensity, setCrowdMode } from '../audio.js';
import { weighted, rand, clamp, lerp, chance, el, fmtAvg, fmtERA, fmtIP, textOn } from '../util.js';
import { POSITIONS, shortName, playerName } from '../data.js';
import { logoSVG } from '../logos.js';
import { runDrill } from './drills.js';

const ZONE = { hw: 0.25, cy: 0.78, hh: 0.3, edge: 0.14 };
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];
const ordinal = (n) => (n < ORD.length ? ORD[n] : `${n}th`);

// Spec'd timing-zone outcome tables (never shown to the player).
const SWING_TABLE = {
  green: { HR: 30, '2B': 40, '3B': 30 },
  lime: { '3B': 30, '2B': 50, '1B': 20 },
  yellow: { '1B': 70, '2B': 30 },
  orange: { '1B': 20, foul: 30, strike: 50 },
  redorange: { strike: 60, '1B': 10, foul: 30 },
  red: { strike: 90, foul: 7, '1B': 3 },
};
// Spec'd pitch-location outcome tables.
const PITCH_TABLE = {
  center: { hit: 70, foul: 20, strike: 10 },
  zone: { hit: 60, foul: 10, strike: 30 },
  edge: { hit: 30, foul: 30, strike: 40 },
};
const ROB_CHANCE = { green: 0.15, lime: 0.22, yellow: 0.3, orange: 0.4, redorange: 0.45, red: 0.5 };
const ZONE_QUALITY = { green: 1, lime: 0.9, yellow: 0.78, orange: 0.55, redorange: 0.45, red: 0.4 };

class Abort extends Error {}
class Mercy extends Error {}

export class Match {
  constructor(app, opts) {
    this.app = app;
    this.scene = app.scene;
    this.camera = app.camera;
    this.settings = app.settings;
    this.home = opts.home;
    this.away = opts.away;
    this.userSide = opts.home.user ? 'home' : 'away';
    this.isFinal = !!opts.isFinal;
    // Training facility: friendly scrimmage, no score, never ends, never saved.
    // Drills (hitting | pitching | infield | outfield) are a kind of practice too.
    this.drill = opts.drill || null;
    this.drillInfo = opts.drillInfo || {};
    this.training = !!opts.training || !!this.drill;
    this.gs = opts.saved || this.freshState();
    if (!opts.saved && !this.training) {
      // Join the game in a later inning; the early innings are simulated.
      const start = Math.max(1, Math.min(8, Number(this.settings.startInning) || 1));
      if (start > 1) {
        simRemaining(this.gs, this.home, this.away, { inning: start, half: 'top' });
        this.gs.lateStart = start;
      }
    }
    this.dead = false;
    this.paused = false;
    this.sleepers = [];
    this.time = 0;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.hud = new HUD(app.uiRoot, this.settings);
    this.hud.setTraining(this.training, this.drill);
    if (this.drill) this.hud.scorebug.classList.add('hidden');
    this.cam = { pos: new THREE.Vector3(0, 30, -40), look: new THREE.Vector3(0, 0, 40), fov: 45, damp: 4, wantPos: new THREE.Vector3(), wantLook: new THREE.Vector3(), wantFov: 45 };
    this.aim = new THREE.Vector2(0, ZONE.cy);
    this.raycaster = new THREE.Raycaster();
    this.fireworks = new Fireworks(this.scene);
    this.confetti = new Confetti(this.scene);
    // Practice happens in an empty, quiet ballpark.
    app.stadium.setCrowdVisible(!this.training);
    setCrowdMode(this.training ? 'empty' : 'game');

    this.buildModels();
    const { ball, shadow, ring } = makeBall();
    this.ball = ball; this.ballShadow = shadow; this.ballRing = ring;
    this.group.add(ball, shadow, ring);
    this.trail = new Trail(this.group);
    this.marker = makeMarker();
    this.ctrlRing = makeControlRing();
    this.group.add(this.marker, this.ctrlRing);
    this.ballVel = new THREE.Vector3();

    this.unsub = [
      input.on('swing', () => this.onSwingInput()),
      input.on('pitch', () => this.onPitchInput()),
      input.on('throw', (n) => this.onThrowInput(n)),
      input.on('pause', () => this.togglePause()),
      // W: mercy while batting, intentional walk while pitching.
      input.on('mercy', () => (this.userBatting ? this.mercy() : this.intentionalWalk())),
      input.on('ibb', () => this.intentionalWalk()),
      input.on('steal', () => this.armSteal()),
      input.on('bunt', () => this.squareToBunt()),
      input.on('cutoff', () => this.onCutoffInput()),
      input.on('bullpen', () => this.openBullpen()),
    ];
    this.onMouseMove = (e) => this.updateAimFromPointer(e.clientX, e.clientY);
    this.onMouseDown = (e) => {
      if (e.target.closest && e.target.closest('button, .pause-menu')) return;
      if (this.phase === 'aim') {
        this.updateAimFromPointer(e.clientX, e.clientY);
        if (!this.hud.touchEnabled) this.onPitchInput();
      } else if (this.skippable) this.skip = true;
    };
    this.onTouch = (e) => {
      if (e.target.closest && e.target.closest('button, .pause-menu, .joy-base')) return;
      const t = e.changedTouches[0];
      if (this.phase === 'aim') this.updateAimFromPointer(t.clientX, t.clientY);
      else if (this.skippable) this.skip = true;
    };
    const cv = app.renderer.domElement;
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('touchstart', this.onTouch, { passive: true });
    window.addEventListener('touchmove', this.onTouch, { passive: true });
    this.app.stadium.setTeams(this.home, this.away);
    this.updateScoreboards();
    this.run().catch((e) => { if (!(e instanceof Abort)) console.error(e); });
  }

  freshState() {
    const snap = (t) => JSON.parse(JSON.stringify(t.lineup));
    return {
      inning: 1, half: 'top', outs: 0, balls: 0, strikes: 0,
      score: { home: 0, away: 0 }, hits: { home: 0, away: 0 },
      line: { home: [], away: [] },
      bases: [null, null, null],
      batIdx: { home: 0, away: 0 },
      lineups: { home: snap(this.home), away: snap(this.away) },
      box: newBox(),
      log: [],
      final: false,
    };
  }

  // ---------- setup ----------
  buildModels() {
    this.models = { home: new Map(), away: new Map() };
    for (const side of ['home', 'away']) {
      const team = this[side];
      const kit = team.uniform[side];
      const lu = this.gs.lineups[side];
      const ids = new Set([...lu.order, ...Object.values(lu.positions)]);
      for (const id of ids) this.makeModel(side, id);
    }
    const umpKit = { jersey: '#1d2433', pants: '#6b6f78', cap: '#111', socks: '#111', helmet: '#111', trim: '#1d2433' };
    this.ump = new Player3D({ id: 'UMP', primary: '#1d2433', secondary: '#888', uniform: { pattern: 'plain' } }, umpKit, { plainJersey: true, glove: false, mask: true, padColor: '#1d2433', skin: '#e0ac7e', longSleeve: true });
    this.ump.root.position.set(0, 0, -2.0);
    this.ump.setState('umpire');
    this.group.add(this.ump.root);
  }

  makeModel(side, id) {
    if (this.models[side].has(id)) return this.models[side].get(id);
    const team = this[side];
    const p = this.player(side, id);
    // The drill coach wears a black T-shirt with the team logo instead of a jersey.
    const kit = p.coach ? { jersey: '#141414', pants: '#3a3a3a', cap: team.primary, socks: '#141414', helmet: '#141414', trim: '#141414' } : team.uniform[side];
    const m = new Player3D(team, kit, { num: p.num, name: p.coach ? '' : p.last, coachShirt: !!p.coach, skin: p.skin, hair: p.hair, beard: p.beard, build: p.build });
    m.data = p;
    m.root.visible = false;
    this.group.add(m.root);
    this.models[side].set(id, m);
    return m;
  }

  // Bring a reliever in for `side`; he takes the pitcher's spot in the batting order.
  changePitcher(side, newId) {
    const lu = this.gs.lineups[side];
    const old = lu.positions.SP;
    if (old === newId) return;
    lu.positions.SP = newId;
    lu.order = lu.order.map((id) => (id === old ? newId : id));
    lu.reliever = true;
    this.gs.usedPitchers ||= { home: [], away: [] };
    this.gs.usedPitchers[side].push(old);
    this.makeModel(side, newId);
    boxPit(this.gs.box, newId).g = 1;
    const p = this.player(side, newId);
    this.hud.showPlay('PITCHING CHANGE', `${playerName(p)} comes in from the bullpen`, '#7fd3ff', 2200);
    this.saveProgress();
  }

  // CPU managers go to the bullpen in the 7th.
  maybeCpuRelief() {
    const side = this.fieldingSide;
    if (this.training || side === this.userSide || this.gs.inning < 7 || this.gs.lineups[side].reliever) return;
    const team = this[side];
    const best = (team.bullpen || []).map((id) => this.player(side, id)).filter(Boolean).sort((a, b) => b.attrs.pitching + b.attrs.arm - (a.attrs.pitching + a.attrs.arm))[0];
    if (best) this.changePitcher(side, best.id);
  }

  player(side, id) {
    return this[side].roster.find((p) => p.id === id);
  }

  get codes() { return this.settings.codes || {}; }

  get battingSide() { return this.gs.half === 'top' ? 'away' : 'home'; }
  get fieldingSide() { return this.gs.half === 'top' ? 'home' : 'away'; }
  get userBatting() { return this.battingSide === this.userSide; }

  currentBatter() {
    const side = this.battingSide;
    const lu = this.gs.lineups[side];
    return this.player(side, lu.order[this.gs.batIdx[side] % lu.order.length]);
  }
  currentPitcher() {
    const side = this.fieldingSide;
    return this.player(side, this.gs.lineups[side].positions.SP);
  }

  defense() {
    const side = this.fieldingSide;
    const pos = this.gs.lineups[side].positions;
    // Outfield drill: no infielders, just the outfielders and a catcher.
    // Fielding drills: infielders only, or outfielders only (no catcher; in the
    // outfield drill the 'C' slot is the coach, who takes throws home).
    const keys = this.drill === 'outfield' ? ['C', 'LF', 'CF', 'RF'] : this.drill === 'infield' ? ['SP', '1B', '2B', 'SS', '3B'] : POSITIONS;
    return keys.map((key) => {
      const id = pos[key];
      return { key, data: this.player(side, id), model: this.models[side].get(id) };
    });
  }

  setupField() {
    // Hide everyone, then place the defense, runners, and batter.
    for (const side of ['home', 'away']) for (const m of this.models[side].values()) m.root.visible = false;
    for (const f of this.defense()) {
      const m = f.model;
      m.root.visible = true;
      m.setHeadwear(false);
      m.setBat(false);
      m.setMirror(f.data.throws === 'L');
      m.ik.left = m.ik.right = null;
      const [x, z] = DEF_SPOTS[f.key];
      m.root.position.set(x, 0, z);
      m.faceTowards(0, 0, true);
      if (f.key === 'C') { m.root.position.set(0, 0, -1.05); m.faceTowards(0, 30, true); m.setState('catcher'); }
      else if (f.key === 'SP') { m.root.position.set(0, 0, 18.44); m.faceTowards(0, 0, true); m.setState('stand'); }
      else m.setState('ready');
    }
    const bside = this.battingSide;
    this.gs.bases.forEach((id, i) => {
      if (!id) return;
      const m = this.models[bside].get(id);
      if (!m) { this.gs.bases[i] = null; return; }
      m.root.visible = true;
      m.setHeadwear(true);
      m.setBat(false);
      m.setMirror(false);
      const b = BASES[i + 1];
      const lead = new THREE.Vector3().subVectors(BASES[i + 2] || FIELD.home, b).setY(0).normalize().multiplyScalar(i === 2 ? 1.5 : 2.6);
      m.root.position.set(b.x + lead.x, 0, b.z + lead.z);
      m.faceTowards(0, 18, true);
      m.setState('lead');
    });
    const batter = this.currentBatter();
    const bm = this.models[bside].get(batter.id);
    this.batterModel = bm;
    bm.root.visible = true;
    bm.setHeadwear(true);
    bm.setBat(true);
    const lefty = batter.bats === 'L';
    bm.setMirror(lefty);
    bm.root.position.set(lefty ? -0.95 : 0.95, 0, 0.12);
    bm.yaw = bm.targetYaw = lefty ? Math.PI / 2 : -Math.PI / 2;
    bm.setState('batStance');
    this.pitcherModel = this.models[this.fieldingSide].get(this.gs.lineups[this.fieldingSide].positions.SP);
    this.catcherModel = this.models[this.fieldingSide].get(this.gs.lineups[this.fieldingSide].positions.C);
    this.ump.setState('umpire');
    this.ball.visible = true;
    this.ballRing.visible = false;
    this.marker.visible = false;
    this.ctrlRing.visible = false;
    this.trail.reset();
    this.hud.setMatchup(batter, this.currentPitcher(), this[bside]);
  }

  // ---------- timing helpers ----------
  sleep(sec) {
    return new Promise((res, rej) => {
      if (this.dead) return rej(new Abort());
      this.sleepers.push({ t: sec, res, rej });
    });
  }
  async waitUntil(fn, max = 60) {
    const t0 = this.time;
    while (!fn() && this.time - t0 < max) await this.sleep(0);
  }
  async skippableSleep(sec) {
    this.skip = false;
    this.skippable = true;
    const offSkip = input.on('swing', () => (this.skip = true));
    const t0 = this.time;
    while (this.time - t0 < sec && !this.skip) await this.sleep(0);
    offSkip();
    this.skippable = false;
    return this.skip;
  }

  // ---------- main flow ----------
  async run() {
    if (this.drill) return runDrill(this);
    this.setupField();
    if (!this.training) await this.intro();
    while (!this.gs.final) {
      await this.halfInning();
      if (this.gs.final) break;
    }
    await this.gameOver();
  }

  async intro() {
    const gs = this.gs;
    const fresh = (gs.inning === 1 && gs.half === 'top' && gs.outs === 0 && gs.score.home === 0 && gs.score.away === 0 && gs.batIdx.away === 0) || (gs.lateStart && !gs.lateShown);
    this.hud.showBanner(
      el('div', { class: 'intro-teams' },
        el('span', { html: logoSVG(this.away, 90) }), el('b', {}, '@'), el('span', { html: logoSVG(this.home, 90) })),
      this.training ? 'TRAINING FACILITY · Friendly scrimmage · No score' : `${this.away.name} at ${this.home.name} · ${this.home.stadium}${this.isFinal ? ' · DIAMOND CHAMPIONSHIP' : ''}`, 'intro');
    sound.organJingle();
    sound.roar(0.6, 3);
    const t0 = this.time;
    this.camMode = 'orbit';
    await this.skippableSleep(fresh ? 4.2 : 2.2);
    this.hud.hideBanner();
    this.camMode = null;
    if (fresh && !gs.lateStart) { this.hud.showPlay('PLAY BALL!', '', '#ffffff', 1400); umpire('Play ball!'); }
  }

  async halfInning() {
    const gs = this.gs;
    const freshHalf = gs.outs === 0 && gs.balls === 0 && gs.strikes === 0 && !gs.bases.some(Boolean);
    if (gs.line[this.battingSide].length < gs.inning) gs.line[this.battingSide][gs.inning - 1] = 0;
    this.maybeCpuRelief();
    this.setupField();
    this.updateScoreboards();
    if (freshHalf && !this.training) {
      const bt = this[this.battingSide];
      this.hud.showBanner(`${gs.half === 'top' ? 'TOP' : 'BOTTOM'} ${ordinal(gs.inning).toUpperCase()}`, `${gs.lateStart === gs.inning && gs.half === 'top' ? `Joining in progress · ${this.away.abbr} ${gs.score.away} – ${this.home.abbr} ${gs.score.home} · ` : ''}${bt.name} batting${this.training ? ' — pick BAT or PITCH each at-bat' : this.userBatting ? ' — you are up!' : ' — take the mound!'}`, 'half');
      this.setCam('broadcastWide', true);
      await this.skippableSleep(2.2);
      this.hud.hideBanner();
    }
    while (gs.outs < 3 && !gs.final) {
      try {
        await this.plateAppearance();
      } catch (e) {
        if (!(e instanceof Mercy)) throw e;
        this.cleanupForMercy();
        break;
      }
      this.saveProgress();
      if (this.checkWalkoff()) return;
    }
    if (gs.final) return;
    await this.endHalf();
  }

  checkWalkoff() {
    const gs = this.gs;
    if (this.training) return false;
    if (gs.half === 'bottom' && gs.inning >= 9 && gs.score.home > gs.score.away) {
      gs.final = true;
      gs.walkoff = true;
      return true;
    }
    return false;
  }

  async endHalf() {
    const gs = this.gs;
    this.hud.setMode('none');
    const wasTop = gs.half === 'top';
    // Game over checks (practice never ends).
    if (!this.training && wasTop && gs.inning >= 9 && gs.score.home > gs.score.away) {
      gs.line.home[gs.inning - 1] = 'X';
      gs.final = true;
      return;
    }
    if (!this.training && !wasTop && gs.inning >= 9 && gs.score.home !== gs.score.away) { gs.final = true; return; }
    if (this.training) {
      // No inning intros in practice: a quick note and keep playing.
      this.hud.showPlay('3 OUTS — SWITCH SIDES', `${this[wasTop ? 'home' : 'away'].name} bat`, '#7fd3ff', 1300);
      await this.sleep(1.3);
    } else {
      this.hud.showBanner(`END OF THE ${wasTop ? 'TOP' : 'BOTTOM'} OF THE ${ordinal(gs.inning).toUpperCase()}`,
        `${this.away.abbr} ${gs.score.away} — ${this.home.abbr} ${gs.score.home}${!wasTop && gs.inning === 9 ? ' · EXTRA INNINGS!' : ''}`, 'half');
      sound.organCharge();
      this.setCam('broadcastWide', false);
      await this.skippableSleep(2.4);
      this.hud.hideBanner();
    }
    gs.outs = 0; gs.balls = 0; gs.strikes = 0;
    gs.bases = [null, null, null];
    if (wasTop) gs.half = 'bottom';
    else { gs.half = 'top'; gs.inning++; }
    this.saveProgress();
  }

  // Training: before each at-bat, choose to control the batter or the pitcher.
  async chooseControl() {
    const bat = this.currentBatter(), pit = this.currentPitcher();
    const last = this.trainPick || 'bat';
    let pick = null;
    this.hud.setMode('none');
    this.setCam('broadcastWide', false);
    const choose = (k) => { pick = k; };
    const card = (k, title, p, team, key) => el('button', { class: `tp-opt ${k === last ? 'last' : ''}`, onclick: () => choose(k) },
      el('b', {}, title), el('span', {}, `#${p.num} ${playerName(p)}`), el('small', {}, `${team.name} · ${p.ovr} OVR`), el('kbd', {}, key));
    const box = el('div', { class: 'train-pick' },
      el('h3', {}, 'WHO DO YOU WANT TO CONTROL?'),
      el('div', { class: 'tp-row' },
        card('bat', 'BAT', bat, this[this.battingSide], 'B'),
        card('pitch', 'PITCH', pit, this[this.fieldingSide], 'P')),
      el('p', {}, `Space = same as last time (${last === 'bat' ? 'BAT' : 'PITCH'}) · ${this.gs.outs} out${this.gs.outs === 1 ? '' : 's'}`));
    this.hud.root.appendChild(box);
    const offs = [input.on('swing', () => choose(last)), input.on('bunt', () => choose('bat'))];
    const onKey = (e) => { if (e.code === 'KeyP' && !e.repeat) { e.stopImmediatePropagation(); choose('pitch'); } };
    window.addEventListener('keydown', onKey, true);
    try {
      while (!pick) await this.sleep(0);
    } finally {
      offs.forEach((f) => f());
      window.removeEventListener('keydown', onKey, true);
      box.remove();
    }
    this.trainPick = pick;
    this.userSide = pick === 'bat' ? this.battingSide : this.fieldingSide;
  }

  async plateAppearance() {
    const gs = this.gs;
    if (this.training && !this.drill) await this.chooseControl();
    this.setupField();
    this.updateScoreboards();
    const batter = this.currentBatter();
    const pitcher = this.currentPitcher();
    while (true) {
      this.setupField();
      const res = this.userBatting ? await this.aiPitch(batter, pitcher) : await this.userPitch(batter, pitcher);
      this.hud.hideTiming();
      this.hud.setSteal(null);
      // Resolve a steal attempt unless the batter made contact or walked.
      if (this.stealRun) {
        const walk = res.kind === 'ball' && gs.balls === 3;
        const inningOverOnK = res.kind === 'strike' && gs.strikes === 2 && gs.outs === 2;
        if (res.kind === 'foul' || res.kind === 'inplay' || res.kind === 'bunt' || walk || inningOverOnK) this.stealRun = null;
        else {
          await this.resolveSteal(pitcher);
          if (gs.outs >= 3) { gs.balls = 0; gs.strikes = 0; this.updateScoreboards(); return; } // batter leads off next inning
        }
      }
      if (res.kind === 'ball') {
        gs.balls++;
        if (gs.balls >= 4) { await this.walk(batter, pitcher); break; }
      } else if (res.kind === 'strike') {
        gs.strikes++;
        if (gs.strikes >= 3) { await this.strikeout(batter, pitcher, res.looking); break; }
      } else if (res.kind === 'foul') {
        if (gs.strikes < 2) gs.strikes++;
      } else if (res.kind === 'inplay') {
        await this.ballInPlay(batter, pitcher, res.plan);
        break;
      } else if (res.kind === 'bunt') {
        await this.buntPlay(batter, pitcher);
        break;
      } else if (res.kind === 'ibb') {
        await this.walk(batter, pitcher, true);
        break;
      }
      this.updateScoreboards();
      this.saveProgress();
      await this.sleep(0.3);
    }
    gs.balls = 0; gs.strikes = 0;
    gs.batIdx[this.battingSide]++;
    this.updateScoreboards();
  }

  // ---------- pitch mechanics ----------
  pitchSpeed(pitcher) {
    // Arm strength adds a little velocity on top of pitching skill.
    return Math.round(80 + pitcher.attrs.pitching * 0.1 + pitcher.attrs.arm * 0.08 + rand(-1.5, 1.5));
  }
  flightTime(mph) {
    const slow = { rookie: 2.75, pro: 2.35, legend: 2.0 }[this.settings.difficulty] || 2.35;
    return ((18.44 / (mph * 0.447)) * slow) / (this.settings.pitchSpeed || 1);
  }
  releasePoint() {
    if (this.machine) return this.machine.mouth.clone();
    const p = this.pitcherModel.handWorld('r', new THREE.Vector3());
    p.y = Math.max(1.8, p.y);
    p.z = Math.min(p.z, 17.6);
    return p;
  }

  // Animate the pitcher, then fly the ball to `target` (x,y at the plate) over T seconds.
  async deliver(target, T, onFlight) {
    const pm = this.pitcherModel;
    this.catcherModel.ik.left = new THREE.Vector3(target.x, target.y, -0.75);
    if (this.machine) {
      // Pitching machine: the ball feeds into the wheels, a short whirr, then fires.
      this.ball.position.copy(this.machine.mouth);
      sound.whoosh();
      let t = 0;
      while (t < 0.7) { await this.sleep(0); t += this.lastDt; this.machine.spin(this.lastDt); }
    } else {
      pm.pitchDur = 1.45;
      pm.setState('pitch');
      // Ball sits in the pitcher's glove until release.
      const releaseAt = pm.pitchDur * 0.66;
      let t = 0;
      while (t < releaseAt) {
        this.ball.position.copy(pm.handWorld(t < releaseAt * 0.5 ? 'l' : 'r', new THREE.Vector3()));
        await this.sleep(0);
        t += this.lastDt;
      }
    }
    sound.pitch();
    const from = this.releasePoint();
    const to = new THREE.Vector3(target.x, target.y, 0);
    const end = new THREE.Vector3(target.x * 1.05, target.y - 0.06, -0.85);
    this.pitchFlight = { from, to, end, T, t: 0, done: false };
    let ft = 0;
    while (true) {
      await this.sleep(0);
      ft += this.lastDt;
      this.pitchFlight.t = ft;
      if (this.pitchFlight.stop) return this.pitchFlight;
      this.placePitchBall(ft);
      if (onFlight && onFlight(ft) === 'stop') return this.pitchFlight;
      if (ft >= T * 1.12) {
        if (!this.pitchFlight.caught) {
          this.pitchFlight.caught = true;
          sound.pop();
        }
      }
      if (ft >= T * 1.12 + (this.pitchFlight.linger ?? 0.45)) break;
    }
    return this.pitchFlight;
  }

  placePitchBall(ft) {
    const pf = this.pitchFlight;
    if (ft <= pf.T) {
      const k = ft / pf.T;
      this.ball.position.lerpVectors(pf.from, pf.to, k);
      this.ball.position.y += 0.18 * 4 * k * (1 - k);
    } else {
      const k = Math.min(1, (ft - pf.T) / (pf.T * 0.12));
      this.ball.position.lerpVectors(pf.to, pf.end, k);
    }
    this.ball.rotation.x += 0.6;
  }

  zoneRegion(x, y) {
    const dx = Math.abs(x) / ZONE.hw, dy = Math.abs(y - ZONE.cy) / ZONE.hh;
    if (dx < 1 / 3 && dy < 1 / 3) return 'center';
    if (dx <= 1 && dy <= 1) return 'zone';
    if (Math.abs(x) <= ZONE.hw + ZONE.edge && Math.abs(y - ZONE.cy) <= ZONE.hh + ZONE.edge) return 'edge';
    return 'out';
  }
  isStrike(x, y) {
    const r = this.zoneRegion(x, y);
    const inZ = r === 'center' || r === 'zone';
    // Umpire occasionally misses borderline calls.
    const border = Math.abs(Math.abs(x) - ZONE.hw) < 0.04 || Math.abs(Math.abs(y - ZONE.cy) - ZONE.hh) < 0.04;
    return border && chance(0.06) ? !inZ : inZ;
  }

  // --- User batting: AI pitches, user times the swing ---
  timingZones(batter) {
    const diff = { rookie: 1.3, pro: 1, legend: 0.78 }[this.settings.difficulty] || 1;
    const skill = 0.85 + (batter.attrs.contact / 100) * 0.3;
    const s = diff * skill * (this.codes.AUSTIN ? 1.6 : 1);
    const W = 0.46;
    const half = { green: 0.045 * s, lime: 0.05 * s, yellow: 0.055 * s, orange: 0.06 * s, redorange: 0.06 * s };
    half.red = Math.max(0.05, W - (half.green + half.lime + half.yellow + half.orange + half.redorange));
    const total = 2 * W;
    const zones = ZONE_ORDER.map((name, i) => ({ name, w: (name === 'green' ? half.green * 2 : half[name]) / total }));
    return { zones, W };
  }

  zoneAt(zones, u) {
    let acc = 0;
    for (const z of zones) {
      acc += z.w;
      if (u <= acc) return z.name;
    }
    return 'red';
  }

  async aiPitch(batter, pitcher) {
    const hud = this.hud;
    this.pitchFlight = null;
    this.contactMade = false;
    this.buntReq = false;
    this.stealRun = null;
    this.phase = 'batting';
    this.refreshStealBadge();
    this.setCam('batting', true);
    hud.setMode('batting');
    if (this.drill) hud.showHint('drillbat', this.hud.touchEnabled ? 'Tap <b>BAT</b> when the marker hits <b style="color:#1fbf4c">GREEN</b>.' : 'Press <kbd>SPACE</kbd> to swing when the marker reaches <b style="color:#1fbf4c">GREEN</b>.');
    else hud.showHint('bat2', this.hud.touchEnabled ? 'Tap <b>BAT</b> when the marker hits <b style="color:#1fbf4c">GREEN</b>, or <b>BUNT</b> for a 50/50 shot at first.' : 'Press <kbd>SPACE</kbd> to swing when the marker reaches <b style="color:#1fbf4c">GREEN</b>. Press <kbd>B</kbd> to bunt.');
    await this.sleep(0.45);
    // Pitch location: mostly strikes, some chase pitches.
    const inZone = chance(0.56 + (pitcher.attrs.pitching - 60) * 0.003);
    let tx, ty;
    if (inZone) { tx = rand(-ZONE.hw, ZONE.hw) * 0.92; ty = ZONE.cy + rand(-ZONE.hh, ZONE.hh) * 0.92; }
    else {
      const ang = rand(0, Math.PI * 2);
      tx = Math.cos(ang) * (ZONE.hw + rand(0.04, 0.32));
      ty = ZONE.cy + Math.sin(ang) * (ZONE.hh + rand(0.04, 0.3));
    }
    const sc = 0.015 + (100 - pitcher.attrs.pitching) * 0.0006;
    tx += rand(-sc, sc); ty += rand(-sc, sc);
    ty = clamp(ty, 0.15, 1.7);
    const mph = this.pitchSpeed(pitcher);
    const T = this.flightTime(mph);
    const { zones, W } = this.timingZones(batter);
    hud.showTiming(zones);
    this.swingReq = null;
    let swung = null;
    const pf = await this.deliver({ x: tx, y: ty }, T, (ft) => {
      const u = 0.5 + (ft - T) / (2 * W);
      if (!swung) hud.setIndicator(u);
      if (ft > 0.05 && this.pitchFlight && !this.pitchFlight.mphShown) { this.pitchFlight.mphShown = true; hud.showSpeed(mph); }
      if (this.buntReq && !swung) {
        // Bunt: meet the ball at the plate.
        if (ft >= T) { swung = { bunt: true }; return 'stop'; }
        return null;
      }
      if (this.swingReq && !swung) {
        swung = { u: clamp(u, 0, 1), ft };
        hud.markSwing(swung.u);
        return 'stop';
      }
      if (u > 1.02 && !swung) { /* took the pitch */ }
      return null;
    });
    this.lastPitchMark = { x: tx, y: ty, t: 1.6 };
    if (!swung) {
      // Took the pitch.
      const strike = this.isStrike(tx, ty);
      await this.callPitch(strike, true);
      return { kind: strike ? 'strike' : 'ball', looking: true };
    }
    if (swung.bunt) { this.contactMade = true; hud.hideTiming(); return { kind: 'bunt' }; }
    // Swung.
    const zone = this.zoneAt(zones, swung.u);
    const outcome = weighted(SWING_TABLE[zone]);
    const early = swung.u < 0.5;
    const contact = outcome !== 'strike';
    const remain = T - swung.ft;
    const bm = this.batterModel;
    const startSwing = async () => { bm.setState('swing'); bm.swingT = 0; this.swingAnim = { m: bm, t: 0, dur: 0.32 }; sound.whoosh(); };
    if (contact && remain > 0.14) {
      // Keep flying, swing so contact lands as the ball reaches the plate.
      let ft = swung.ft;
      let started = false;
      while (ft < T) {
        if (!started && T - ft <= 0.14) { startSwing(); started = true; }
        await this.sleep(0);
        ft += this.lastDt;
        this.placePitchBall(Math.min(ft, T));
      }
      if (!started) startSwing();
    } else {
      startSwing();
    }
    const label = { green: ['PERFECT TIMING!', '#3dff7a'], lime: ['GREAT HIT!', '#b8ff3d'], yellow: ['GOOD CONTACT', '#ffe14d'] }[zone]
      || [early ? 'EARLY SWING' : 'LATE SWING', '#ff8a3d'];
    if (outcome === 'strike') {
      // Let the ball continue to the catcher.
      let ft = swung.ft;
      while (ft < T * 1.12) { await this.sleep(0); ft += this.lastDt; this.placePitchBall(ft); }
      sound.pop();
      hud.flash(label[0], label[1]);
      hud.showPlay('STRIKE', 'Swing and miss', '#ff5a5a', 1100);
      umpire('Strike!');
      this.ump.setState('strikeCall');
      await this.sleep(0.85);
      return { kind: 'strike' };
    }
    if (outcome === 'foul') {
      await this.foulBall(label);
      return { kind: 'foul' };
    }
    hud.flash(label[0], label[1], zone === 'green');
    this.contactMade = true;
    const plan = this.planHit(outcome, ZONE_QUALITY[zone] + (batter.attrs.power - 60) * 0.003);
    // Even good contact can be hit right at someone: the defense gets a real chance at an out.
    const rob = (1 - (batter.attrs.contact - 60) * 0.004) * ((ROB_CHANCE[zone] || 0.4) + ({ rookie: -0.08, pro: 0, legend: 0.08 }[this.settings.difficulty] || 0)) * (this.codes.AUSTIN ? 0.3 : 1);
    if (plan.type !== 'HR' && chance(rob)) {
      plan.robbed = true;
      plan.quality = 0.1;
      if (plan.bases > 1) plan.kinds = ['fly', 'fly', 'liner'];
    }
    return { kind: 'inplay', plan };
  }

  // hitType: HR | 1B | 2B | 3B. Applies the 50/45/5 infield/outfield/HR split.
  planHit(hitType, quality) {
    const loc = weighted({ HR: 5, infield: 50, outfield: 45 });
    if (hitType === 'HR' || loc === 'HR') return { type: 'HR' };
    if (hitType === '1B') {
      if (loc === 'infield') return { type: '1B', kinds: ['ground', 'ground', 'ground', 'popup', 'ifliner'], quality, bases: 1 };
      return { type: '1B', kinds: ['liner', 'liner', 'ground', 'fly'], quality, bases: 1 };
    }
    if (hitType === '2B') return { type: '2B', kinds: ['gap', 'gap', 'fly'], quality, bases: 2 };
    return { type: '3B', kinds: ['triple'], quality, bases: 3 };
  }

  async callPitch(strike, looking) {
    if (strike) {
      this.hud.showPlay('STRIKE', looking ? 'Called strike' : '', '#ff5a5a', 1100);
      umpire('Strike!');
      this.ump.setState('strikeCall');
      sound.pop();
    } else {
      this.hud.showPlay('BALL', '', '#7fd3ff', 1000);
      umpire('Ball');
    }
    await this.sleep(0.85);
  }

  async foulBall(label) {
    this.contactMade = true;
    sound.foul();
    if (label) this.hud.flash(label[0], label[1]);
    const from = new THREE.Vector3(this.batterModel.root.position.x * 0.3, 0.9, 0.3);
    const vel = makeTrajectory('foul', from);
    this.ball.position.copy(from);
    this.trail.reset();
    const b = { pos: this.ball.position, vel, rolling: false, landed: false };
    this.setCam('followBall', false);
    this.followTarget = this.ball.position;
    let t = 0;
    while (t < 1.8) {
      await this.sleep(0);
      for (let k = 0; k < 3; k++) stepBall(b, this.lastDt / 3);
      this.trail.push(this.ball.position);
      t += this.lastDt;
    }
    this.followTarget = null;
    this.hud.showPlay('FOUL BALL', '', '#ffd84d', 1000);
    umpire('Foul ball');
    this.trail.reset();
    await this.sleep(0.6);
  }

  // --- User pitching: aim, AI batter outcome by location ---
  async userPitch(batter, pitcher) {
    const hud = this.hud;
    this.pitchFlight = null;
    this.phase = 'aim';
    this.setCam('aim', true);
    hud.setMode('pitching');
    hud.showHint('pitch', this.hud.touchEnabled ? 'Tap to aim inside or outside the zone, then press <b>PITCH</b>.' : 'Aim with the <b>mouse</b>, then <b>click</b> or press <kbd>SPACE</kbd> to throw.');
    this.pitchReq = false;
    this.ibbReq = false;
    // The overlay is drawn in updateCamera, in step with the rendered frame.
    while (!this.pitchReq && !this.ibbReq) await this.sleep(0);
    if (this.ibbReq) {
      this.ibbReq = false;
      hud.clearZone();
      return { kind: 'ibb' };
    }
    this.phase = 'delivery';
    // Actual location scatters with pitcher control.
    const strikeCode = !!this.codes['0308'];
    const sc = strikeCode ? 0 : 0.02 + (100 - pitcher.attrs.pitching) * 0.0008;
    const ax = this.aim.x + rand(-sc, sc), ay = this.aim.y + rand(-sc, sc);
    const region = this.zoneRegion(ax, ay);
    hud.clearZone();
    let outcome;
    if (region === 'out') {
      const chase = chance(strikeCode ? 0.65 : 0.32 - (batter.attrs.contact - 60) * 0.004);
      outcome = chase ? weighted(strikeCode ? { hit: 8, foul: 22, strike: 70 } : { hit: 15, foul: 30, strike: 55 }) : 'ball';
    } else {
      const t = { ...PITCH_TABLE[region] };
      if (strikeCode) t.strike += 45; // code 0308: hitters miss a lot more
      if (this.codes.AUSTIN) t.hit *= 0.75;
      outcome = weighted(t);
    }
    const swing = outcome !== 'ball' && !(outcome === 'strike' && (region === 'zone' || region === 'center') && chance(0.5));
    const mph = this.pitchSpeed(pitcher);
    const T = this.flightTime(mph);
    this.setCam('delivery', true);
    const bm = this.batterModel;
    let swingStarted = false;
    const contact = outcome === 'hit' || outcome === 'foul';
    await this.deliver({ x: ax, y: ay }, T, (ft) => {
      if (ft > 0.05 && !this.pitchFlight.mphShown) { this.pitchFlight.mphShown = true; hud.showSpeed(mph); }
      const lead = contact ? 0.14 : 0.1;
      if (swing && !swingStarted && ft >= T - lead) {
        swingStarted = true;
        bm.setState('swing');
        this.swingAnim = { m: bm, t: 0, dur: 0.32 };
        sound.whoosh();
      }
      if (contact && ft >= T) return 'stop';
      return null;
    });
    // Show where the pitch actually went.
    this.lastPitchMark = { x: ax, y: ay, t: 1.4 };
    if (outcome === 'ball') { await this.callPitch(false); return { kind: 'ball' }; }
    if (outcome === 'strike') {
      if (swing) {
        hud.showPlay('STRIKE', 'Swing and miss', '#ff5a5a', 1100);
        umpire('Strike!');
        this.ump.setState('strikeCall');
        await this.sleep(0.85);
        return { kind: 'strike' };
      }
      await this.callPitch(true, true);
      return { kind: 'strike', looking: true };
    }
    if (outcome === 'foul') { await this.foulBall(); return { kind: 'foul' }; }
    // Hit: location split then type by batter power.
    const diffAdj = { rookie: -0.08, pro: 0, legend: 0.08 }[this.settings.difficulty] || 0;
    const quality = { center: 0.58, zone: 0.48, edge: 0.38, out: 0.25 }[region] + (batter.attrs.contact - 60) * 0.003 + diffAdj - (this.codes.AUSTIN ? 0.15 : 0);
    const loc = weighted({ HR: 5, infield: 50, outfield: 45 });
    let plan;
    if (loc === 'HR') plan = { type: 'HR' };
    else if (loc === 'infield') plan = { type: '1B', kinds: ['ground', 'ground', 'ground', 'popup', 'ifliner'], quality, bases: 1 };
    else {
      const pw = batter.attrs.power, spd = batter.attrs.speed;
      const t = weighted({ '1B': Math.max(30, 60 - (pw - 60) * 0.5), '2B': 30 + (pw - 60) * 0.3, '3B': Math.max(2, 6 + (spd - 60) * 0.12) });
      plan = this.planHitFixed(t, quality);
    }
    return { kind: 'inplay', plan };
  }

  planHitFixed(t, quality) {
    if (t === '1B') return { type: '1B', kinds: ['liner', 'liner', 'ground', 'fly'], quality, bases: 1 };
    if (t === '2B') return { type: '2B', kinds: ['gap', 'gap', 'fly'], quality, bases: 2 };
    return { type: '3B', kinds: ['triple'], quality, bases: 3 };
  }

  updateAimFromPointer(cx, cy) {
    if (this.phase !== 'aim') return;
    const ndc = new THREE.Vector2((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const r = this.raycaster.ray;
    if (Math.abs(r.direction.z) < 1e-5) return;
    const t = -r.origin.z / r.direction.z;
    const p = r.origin.clone().addScaledVector(r.direction, t);
    this.aim.set(clamp(p.x, -0.9, 0.9), clamp(p.y, 0.05, 1.7));
  }

  drawAim(batting = false) {
    const proj = (x, y) => {
      const v = new THREE.Vector3(x, y, 0).project(this.camera);
      return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
    };
    const tl = proj(ZONE.hw, ZONE.cy + ZONE.hh), br = proj(-ZONE.hw, ZONE.cy - ZONE.hh);
    const otl = proj(ZONE.hw + ZONE.edge, ZONE.cy + ZONE.hh + ZONE.edge), obr = proj(-ZONE.hw - ZONE.edge, ZONE.cy - ZONE.hh - ZONE.edge);
    const z = { l: Math.min(tl.x, br.x), r: Math.max(tl.x, br.x), t: tl.y, b: br.y, ol: Math.min(otl.x, obr.x), or: Math.max(otl.x, obr.x), ot: otl.y, ob: obr.y };
    const mark = this.lastPitchMark && this.lastPitchMark.t > 0 ? proj(this.lastPitchMark.x, this.lastPitchMark.y) : null;
    if (batting) return this.hud.drawZone(z, null, null, mark, true);
    const a = proj(this.aim.x, this.aim.y);
    this.hud.drawZone(z, a, this.zoneRegion(this.aim.x, this.aim.y), mark);
  }

  // ---------- results ----------
  async walk(batter, pitcher, intentional = false) {
    const gs = this.gs;
    const bb = boxBat(gs.box, batter.id), pp = boxPit(gs.box, pitcher.id);
    bb.pa++; bb.g = 1; bb.bb++; pp.bb++; pp.g = 1;
    this.hud.showPlay(intentional ? 'INTENTIONAL WALK' : 'WALK', `${shortName(batter)} takes first`, '#7fd3ff', 1500);
    umpire(intentional ? 'Take your base' : 'Ball four');
    // Force advances.
    const side = this.battingSide;
    const nb = gs.bases.slice();
    const moves = [];
    let runs = 0;
    if (nb[0]) {
      if (nb[1]) {
        if (nb[2]) { runs++; boxBat(gs.box, nb[2]).r++; moves.push([nb[2], 3, 4]); }
        moves.push([nb[1], 2, 3]);
        nb[2] = nb[1];
      }
      moves.push([nb[0], 1, 2]);
      nb[1] = nb[0];
    }
    nb[0] = batter.id;
    moves.push([batter.id, 0, 1]);
    await this.trot(moves.map(([id, a, b]) => ({ m: this.models[side].get(id), from: a, to: b })), 6.5, 2.2);
    gs.bases = nb;
    if (runs) { this.addRuns(runs); bb.rbi += runs; pp.r += runs; }
    this.updateScoreboards();
  }

  async strikeout(batter, pitcher, looking) {
    const gs = this.gs;
    const bb = boxBat(gs.box, batter.id), pp = boxPit(gs.box, pitcher.id);
    bb.pa++; bb.ab++; bb.g = 1; bb.k++; pp.k++; pp.outs++; pp.g = 1;
    gs.outs++;
    this.hud.showPlay('STRIKE THREE!', looking ? 'Caught looking' : 'Struck out swinging', '#ff5a5a', 1600);
    umpire("Strike three! You're out!");
    this.ump.setState('strikeCall');
    this.batterModel.setState('dejected');
    this.crowd(this.fieldingSide, 0.6, 1.6);
    this.updateScoreboards();
    await this.sleep(1.6);
  }

  addRuns(n) {
    const gs = this.gs;
    const side = this.battingSide;
    gs.score[side] += n;
    gs.line[side][gs.inning - 1] = (gs.line[side][gs.inning - 1] || 0) + n;
    if (n > 0) this.hud.flash(n === 1 ? 'RUN SCORES!' : `${n} RUNS SCORE!`, '#ffd84d', true);
  }

  // Tween runners along the base paths (walks, home run trots).
  async trot(moves, speed, maxT = 20) {
    const legs = moves.map((mv) => ({ ...mv, at: mv.from, prog: 0, done: mv.from >= mv.to }));
    for (const l of legs) { l.m.root.visible = true; l.m.setBat(false); l.m.setHeadwear(true); l.m.setState('run'); l.m.speed = speed; }
    let t = 0;
    while (legs.some((l) => !l.done) && t < maxT) {
      await this.sleep(0);
      const dt = this.lastDt;
      t += dt;
      for (const l of legs) {
        if (l.done) continue;
        l.prog += (speed * dt) / 27.43;
        if (l.prog >= 1) { l.prog = 0; l.at++; if (l.at >= l.to) { l.done = true; l.m.setState(l.to >= 4 ? 'celebrate' : 'lead'); } }
        const a = BASES[l.at], b = BASES[Math.min(4, l.at + 1)];
        if (!l.done) {
          l.m.root.position.lerpVectors(a, b, l.prog);
          l.m.faceTowards(b.x, b.z);
        } else {
          l.m.root.position.copy(BASES[l.to]);
        }
      }
    }
    for (const l of legs) if (l.to >= 4) l.m.root.visible = l.done;
  }

  // ---------- ball in play ----------
  async ballInPlay(batter, pitcher, plan) {
    const gs = this.gs;
    const side = this.battingSide;
    const contactPt = new THREE.Vector3(this.batterModel.root.position.x * 0.35, 0.95, 0.35);
    sound.crack(plan.type === 'HR' ? 1.3 : 1);
    this.app.shake(plan.type === 'HR' ? 0.25 : 0.08);
    const bb = boxBat(gs.box, batter.id), pp = boxPit(gs.box, pitcher.id);
    bb.pa++; bb.ab++; bb.g = 1; pp.g = 1;
    if (plan.type === 'HR') return this.homeRun(batter, pitcher, contactPt);

    const def = this.defense();
    const finfo = def.map((f) => ({ key: f.key, pos: f.model.root.position.clone(), speed: fielderSpeed(f.data), react: reactionTime(f.data) + this.aiReactBonus() }));
    // Drills can hand in an exact trajectory (grounders to a spot, fungo flies).
    const traj = plan.vel ? { vel: plan.vel.clone(), kind: plan.kind } : chooseTrajectory(plan.kinds, clamp(plan.quality, 0, 1), contactPt, finfo);
    // Infield ball if an infielder can field it before it reaches the outfield grass.
    const pr = traj.pr || predict(contactPt, traj.vel);
    let first = null, firstT = Infinity;
    for (const f of finfo) {
      const ic = intercept(f.pos, f.speed, f.react, pr.samples);
      const tt = ic.s.t - ic.margin;
      if (tt < firstT) { firstT = tt; first = { f, ic }; }
    }
    const infieldBall = plan.bases === 1 && first && !OUTFIELD.includes(first.f.key) && !first.ic.air;
    this.ball.position.copy(contactPt);
    const userDefense = !this.userBatting;
    this.hud.setMode(userDefense ? 'fielding' : 'none');
    if (userDefense) this.hud.showHint('field', this.hud.touchEnabled ? 'Your fielder runs to the ball automatically. Check the runner map, then tap a <b>base</b> to throw.' : 'Your fielder runs to the ball automatically (steer with <kbd>WASD</kbd> if you want). Check the runner map, then throw with <kbd>1</kbd>–<kbd>4</kbd>.');

    // Swap batter's bat for running.
    this.batterModel.setBat(false);
    this.catcherModel.ik.left = null;
    const runners = [];
    gs.bases.forEach((id, i) => { if (id) runners.push({ data: this.player(side, id), model: this.models[side].get(id), base: i + 1 }); });
    for (const r of runners) {
      const b = BASES[r.base];
      r.model.root.position.set(b.x, 0, b.z);
    }
    let finished = null;
    const play = new LivePlay({
      // CPU outfielders get a slow first read on extra-base hits so your best swings pay off.
      pursuitDelay: this.userBatting && !plan.robbed ? { 1: 0, 2: 0.9, 3: 6 }[plan.bases] || 0 : 0,
      ball: { pos: this.ball.position, vel: traj.vel.clone() },
      fielders: def,
      runners,
      batter: { data: batter, model: this.batterModel },
      hitBases: plan.bases,
      infieldBall,
      outs: gs.outs,
      userDefense,
      autoRun: this.settings.autoRun !== false,
      chaserKey: plan.chaserKey || null,
      camera: this.camera,
      input,
      hooks: {
        onControl: () => {},
        onPickup: (f, air) => {
          sound.pop();
          if (air) {
            this.hud.showPlay('CAUGHT!', `${f.key} ${shortName(f.data)}`, '#ffffff', 1200);
            this.crowd(this.fieldingSide, 0.6, 1.5);
            f.model.setState('catchHigh');
            setTimeout(() => f.model.state === 'catchHigh' && f.model.setState('ready'), 500);
          }
        },
        onCatchThrow: () => sound.pop(),
        onThrow: (h, base) => { sound.whoosh(); this.drillHooks?.onThrow?.(h, base, play); },
        onLand: () => sound.thud(),
        onWall: () => { sound.thud(); this.app.shake(0.05); },
        onBobble: (f) => this.hud.flash('BOBBLED!', '#ff9a3d'),
        onOut: (r, how, base) => {
          umpire("He's out!");
          this.hud.flash(how === 'fly' ? 'OUT!' : how === 'force' ? 'FORCE OUT!' : how === 'doubled' ? 'DOUBLED OFF!' : 'TAGGED OUT!', '#ff5a5a', true);
          this.crowd(this.fieldingSide, 0.5, 1.2);
          this.drillHooks?.onOut?.(r, how, base);
        },
        onRun: (r) => {
          this.drillHooks?.onRun?.(r);
          this.crowd(this.battingSide, 0.9, 1.8);
          this.hud.flash('RUN SCORES!', '#ffd84d', true);
        },
        onFinish: (res) => (finished = res),
      },
    });
    this.play = play;
    this.drillHooks?.onStart?.(play);
    this.phase = 'inplay';
    this.trail.reset();
    this.setCam(userDefense ? 'fielding' : 'broadcastBall', false);
    if (this.battingSide === 'home' && !this.training) { setCrowdIntensity(0.8); this.app.stadium.cheer(0.4, 2); }
    const isAir = play.airBall;
    while (!finished) {
      await this.sleep(0);
      const dt = this.lastDt;
      play.update(dt);
      if (play.ballState === 'free' && !play.ball.stopped) this.trail.push(this.ball.position);
      else this.trail.line.visible = this.trail.line.visible && play.ballState === 'free';
      // Landing marker for fly balls when the user is fielding.
      const b = play.ball;
      this.marker.visible = !b.landed && play.ballState === 'free' && play.airBall;
      if (this.marker.visible) {
        const lp = play.pred.landPos;
        this.marker.position.set(lp.x, 0.09, lp.z);
        const s = 1 + Math.sin(this.time * 8) * 0.08;
        this.marker.scale.set(s, s, s);
      }
      this.hud.drawMiniMap({
        runners: play.runners.map((r) => ({ x: r.model.root.position.x, z: r.model.root.position.z, target: r.to !== r.from ? r.to : r.goal > r.from ? r.from + 1 : null, forced: r.forced, out: r.out, scored: r.scored })),
        ball: { x: b.pos.x, z: b.pos.z },
        ctrl: userDefense && play.controlled ? { x: play.controlled.pos.x, z: play.controlled.pos.z } : null,
        cutoff: play.cutoffMan && play.cutoffMan !== play.holder ? { x: play.cutoffMan.pos.x, z: play.cutoffMan.pos.z } : null,
      });
      if (userDefense) {
        const c = play.controlled;
        this.ctrlRing.visible = !!c;
        if (c) {
          this.ctrlRing.position.set(c.pos.x, c.pos.y, c.pos.z);
          this.ctrlRing.arrow.position.y = 2.45 + Math.sin(this.time * 6) * 0.1;
        }
        this.hud.setMode(play.ballState === 'held' && play.holder === c ? 'fieldingBall' : 'fielding');
        this.hud.setCutoff(play.ballState === 'held' && play.holder === c && play.cutoffAvailable(c));
      }
    }
    this.play = null;
    this.lastPlayRes = finished;
    this.hud.hideMiniMap();
    this.marker.visible = false;
    this.ctrlRing.visible = false;
    this.hud.setMode('none');
    setCrowdIntensity(0.3);
    await this.resolvePlay(batter, pitcher, finished, plan, isAir, traj.kind);
  }

  aiReactBonus() {
    // Difficulty tunes how sharp the CPU defense is.
    return { rookie: 0.18, pro: 0.06, legend: -0.03 }[this.settings.difficulty] || 0.06;
  }

  async resolvePlay(batter, pitcher, res, plan, isAir, kind) {
    const gs = this.gs;
    const side = this.battingSide;
    const bb = boxBat(gs.box, batter.id), pp = boxPit(gs.box, pitcher.id);
    const outs = res.outs.length;
    gs.outs = Math.min(3, gs.outs + outs);
    pp.outs += outs;
    const runs = res.runs.length;
    for (const r of res.runs) boxBat(gs.box, r.data.id).r++;
    if (runs) { this.addRuns(runs); pp.r += runs; bb.rbi += res.flyCaught && outs > 1 ? 0 : runs; }
    gs.bases = res.bases;
    // Hit credit.
    let text, sub = '', color = '#ffd84d';
    const hit = !res.batterOut && !res.flyCaught && !res.forceOut;
    if (hit) {
      const b = clamp(res.batterBase, 1, 3);
      bb.h++; pp.h++;
      gs.hits[side]++;
      if (b === 2) bb.d++;
      if (b === 3) bb.t++;
      text = ['', 'SINGLE!', 'DOUBLE!', 'TRIPLE!'][b];
      if (outs) sub = 'Runner thrown out';
      this.crowd(side, 0.7 + b * 0.15, 2);
    } else if (outs >= 3) { text = 'TRIPLE PLAY!'; color = '#ff5a5a'; }
    else if (outs === 2) { text = 'DOUBLE PLAY!'; color = '#ff5a5a'; }
    else if (res.flyCaught) {
      text = kind === 'popup' ? 'POP OUT' : kind === 'liner' || kind === 'ifliner' ? 'LINE OUT' : 'FLY OUT';
      color = '#ff8a8a';
      if (runs) sub = 'Sacrifice fly!';
    } else if (res.batterOut) { text = res.infield ? 'GROUND OUT' : 'OUT AT FIRST'; color = '#ff8a8a'; }
    else if (res.forceOut) { text = "FIELDER'S CHOICE"; color = '#ffb36b'; }
    else { text = 'SAFE'; }
    if (runs && !sub) sub = runs === 1 ? '1 run scores' : `${runs} runs score`;
    this.hud.showPlay(text, sub, color, 1900);
    this.updateScoreboards();
    await this.sleep(2.0);
  }

  async homeRun(batter, pitcher, contactPt) {
    const gs = this.gs;
    const side = this.battingSide;
    const def = this.defense();
    const finfo = def.map((f) => ({ key: f.key, pos: f.model.root.position.clone(), speed: 7, react: 0.3 }));
    const traj = chooseTrajectory(['hr'], 1, contactPt, finfo);
    const vel = traj.vel.clone();
    const b = { pos: this.ball.position.copy(contactPt), vel, rolling: false, landed: false };
    const record = [];
    this.trail.reset();
    this.batterModel.setBat(false);
    this.phase = 'homerun';
    this.setCam('hrTrack', false);
    this.followTarget = this.ball.position;
    // Home crowd goes crazy (a grand slam is 4x as loud); away homers just get chatter.
    const slam = gs.bases.every(Boolean);
    const homeHR = side === 'home' && !this.training;
    if (homeHR) {
      sound.roar(slam ? 8 : 2, slam ? 7 : 5);
      this.app.stadium.cheer(1, slam ? 9 : 6);
      setCrowdIntensity(1);
    } else this.crowd(side, 0, 3);
    // Outfielders drift back hopelessly.
    let t = 0, announced = false;
    while (t < 4.6) {
      await this.sleep(0);
      const dt = this.lastDt;
      t += dt;
      for (let k = 0; k < 4; k++) stepBall(b, dt / 4);
      record.push(this.ball.position.clone());
      this.trail.push(this.ball.position);
      for (const f of def) if (OUTFIELD.includes(f.key)) {
        const p = f.model.root.position;
        const dx = b.pos.x - p.x, dz = b.pos.z - p.z, d = Math.hypot(dx, dz);
        if (d > 3 && Math.hypot(p.x, p.z) < 110) { p.x += (dx / d) * 7 * dt; p.z += (dz / d) * 7 * dt; f.model.faceTowards(b.pos.x, b.pos.z); f.model.speed = 7; if (f.model.state !== 'run') f.model.setState('run'); }
        else if (f.model.state === 'run') f.model.setState('stand');
      }
      if (b.overWall && !announced) {
        announced = true;
        this.hud.showBanner(slam ? 'GRAND SLAM!' : 'HOME RUN!', `${playerName(batter)}`, 'hr');
        if (homeHR) {
          sound.horn(slam ? 3 : 1);
          sound.organCharge();
          this.fireworks.show(slam ? 16 : 8, [this[side].primary, this[side].secondary, '#ffffff', '#ffd23f']);
          for (let i = 0; i < (slam ? 10 : 4); i++) setTimeout(() => sound.firework(), 300 + i * 300);
          if (slam) this.confetti.rain(2600, [this[side].primary, this[side].secondary, '#ffffff', '#ffd23f', '#ff4d4d', '#4dd2ff'], 9);
        }
      }
      if (b.landed && b.overWall && t > 2.5) break;
    }
    this.followTarget = null;
    this.trail.reset();
    // Trot around the bases (abbreviated) with an orbiting camera.
    const runnersHome = [{ m: this.batterModel, from: 0, to: 4 }];
    gs.bases.forEach((id, i) => { if (id) runnersHome.push({ m: this.models[side].get(id), from: i + 1, to: 4 }); });
    this.setCam('hrOrbit', false);
    this.orbitT = 0;
    const trotP = this.trot(runnersHome, 7.5, 2.8);
    trotP.catch(() => {});
    await this.skippableSleep(2.8);
    await trotP;
    // Replay of the ball flight from a low angle.
    this.hud.hideBanner();
    if (!this.skip) {
      this.hud.setReplay(true);
      this.setCam('replay', true);
      this.followTarget = this.ball.position;
      this.skip = false;
      this.skippable = true;
      const offSkip = input.on('swing', () => (this.skip = true));
      for (let i = 0; i < record.length && !this.skip; i += 0.6 * Math.max(1, (this.lastDt || 0.016) * 60)) {
        this.ball.position.copy(record[Math.floor(i)]);
        this.trail.push(this.ball.position);
        await this.sleep(0);
      }
      offSkip();
      this.skippable = false;
      this.followTarget = null;
      this.hud.setReplay(false);
      this.trail.reset();
    }
    // Score it.
    const runs = runnersHome.length;
    const bb = boxBat(gs.box, batter.id), pp = boxPit(gs.box, pitcher.id);
    bb.h++; bb.hr++; bb.rbi += runs; pp.h++; pp.hr++; pp.r += runs;
    gs.hits[side]++;
    for (const r of runnersHome) boxBat(gs.box, r.m.data.id).r++;
    gs.bases = [null, null, null];
    this.addRuns(runs);
    this.hud.showPlay(runs === 4 ? 'GRAND SLAM!' : 'HOME RUN!', runs === 1 ? 'Solo shot' : `${runs}-run homer`, '#ffd84d', 2200);
    setCrowdIntensity(0.3);
    this.updateScoreboards();
    this.setCam('broadcastWide', true);
    for (const r of runnersHome) { r.m.root.visible = true; r.m.root.position.set(rand(-2, 2), 0, rand(-3, -1)); r.m.setState('celebrate'); r.m.faceTowards(0, 10, true); }
    await this.sleep(2.2);
  }

  // ---------- input ----------
  onSwingInput() {
    if (this.paused) return;
    if (this.phase === 'aim') { this.pitchReq = true; return; } // Space also throws the pitch
    if (this.phase === 'batting' && this.pitchFlight && !this.pitchFlight.stop && !this.swingReq && !this.buntReq) {
      this.swingReq = true;
    } else if (this.phase === 'batting' && !this.pitchFlight) {
      // Swing before the pitch is released: counts as a very early swing once it's thrown.
    }
  }
  onPitchInput() {
    if (this.paused) return;
    if (this.phase === 'aim') this.pitchReq = true;
  }
  onThrowInput(n) {
    if (this.paused) return;
    const p = this.play;
    if (!p || !p.userDefense || p.ballState !== 'held' || p.holder !== p.controlled) return;
    p.throwTo(p.holder, n);
  }

  // E / CUT: outfielder throws to the cutoff man instead of all the way to a base.
  onCutoffInput() {
    if (this.paused) return;
    const p = this.play;
    if (!p || !p.userDefense || p.ballState !== 'held' || p.holder !== p.controlled) return;
    if (p.throwToCutoff(p.holder)) this.hud.flash('CUTOFF!', '#4db8ff');
  }

  togglePause(force) {
    if (this.gs.final && !this.paused) return;
    this.paused = force ?? !this.paused;
    if (this.paused) this.showPauseMenu();
    else this.hidePauseMenu();
  }

  showPauseMenu() {
    this.hidePauseMenu();
    input.reset();
    const s = this.settings;
    const slider = (label, key) => el('label', { class: 'pm-slider' }, label,
      el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s[key], oninput: (e) => { s[key] = Number(e.target.value); this.app.applySettings(); } }));
    this.pauseEl = el('div', { class: 'pause-menu' },
      el('div', { class: 'pm-card' },
        el('h2', {}, 'PAUSED'),
        el('div', { class: 'pm-score' }, `${this.away.abbr} ${this.gs.score.away} — ${this.home.abbr} ${this.gs.score.home} · ${this.gs.half === 'top' ? 'Top' : 'Bot'} ${ordinal(this.gs.inning)}`),
        el('button', { class: 'btn primary', onclick: () => this.togglePause(false) }, 'RESUME'),
        el('label', { class: 'pm-slider' }, 'Sound',
          el('input', { type: 'checkbox', class: 'switch', checked: s.soundOn !== false, onchange: (e) => { s.soundOn = e.target.checked; this.app.applySettings(); if (!s.soundOn) try { speechSynthesis.cancel(); } catch { /* ignore */ } } })),
        slider('Master volume', 'master'),
        slider('Crowd', 'crowd'),
        el('label', { class: 'pm-slider' }, 'Touch buttons',
          el('select', { id: 'pm-touch', onchange: (e) => { s.touch = e.target.value; this.app.applySettings(); this.hud.setMode(this.hud.mode); } },
            ...[['on', 'On'], ['auto', 'Automatic'], ['off', 'Off']].map(([v, l]) => el('option', { value: v, selected: s.touch === v }, l)))),
        el('div', { class: 'pm-controls', html: '<b>Controls</b><br>Bat: <kbd>Space</kbd> · Pitch: aim with mouse, click or <kbd>Space</kbd>, <kbd>W</kbd> intentional walk · Field: <kbd>WASD</kbd>/<kbd>Arrows</kbd>, <kbd>Shift</kbd> sprint, <kbd>1</kbd>-<kbd>4</kbd> throw, <kbd>E</kbd> cutoff · <kbd>Esc</kbd> pause' }),
        this.training ? '' : this.isFinal ? el('p', { class: 'pm-note' }, 'The Diamond Championship has to be played. It can’t be simulated.') : el('button', { class: 'btn', onclick: (e) => {
          // Two-tap confirm: the viewer can't show confirm() dialogs.
          if (e.currentTarget.dataset.armed) return this.simRest();
          e.currentTarget.dataset.armed = '1';
          e.currentTarget.textContent = 'TAP AGAIN TO SIM THE REST';
        } }, 'SIM REST OF GAME'),
        this.drill ? '' : el('button', { class: 'btn', onclick: () => this.lineupsMenu(this.battingSide) }, 'LINEUPS & STATS'),
        this.drill ? '' : el('button', { class: 'btn', onclick: () => this.bullpenMenu() }, 'PITCHING CHANGE'),
        this.canMercy ? el('button', { class: 'btn', onclick: () => this.mercy() }, 'MERCY — END YOUR AT-BATS (W)') : '',
        this.canIBB ? el('button', { class: 'btn', onclick: () => this.intentionalWalk() }, 'INTENTIONAL WALK (W)') : '',
        this.training ? '' : el('button', { class: 'btn', onclick: () => this.quit('uniforms') }, 'EDIT UNIFORMS'),
        el('button', { class: 'btn', onclick: () => this.quit() }, this.drill ? 'END DRILL' : this.training ? 'END PRACTICE' : 'SAVE & EXIT TO MENU'),
        el('p', { class: 'pm-note' }, this.training ? 'Practice doesn’t count: no score, no stats, nothing is saved. Three outs still switch sides.' : 'Progress is saved after every pitch. Resume this game from the calendar; uniform changes show when you return.')));
    this.app.uiRoot.appendChild(this.pauseEl);
  }
  get canBullpen() {
    return !this.dead && !this.gs.final && !this.drill && !this.userBatting && ['aim', 'delivery', 'inplay'].includes(this.phase);
  }

  // HUD BULLPEN button: pause and pick a reliever.
  openBullpen() {
    if (!this.canBullpen) return;
    if (!this.paused) this.togglePause(true);
    this.bullpenMenu(true);
  }

  bullpenMenu(fromHud = false) {
    const side = this.userSide;
    const team = this[side];
    const lu = this.gs.lineups[side];
    const used = new Set(this.gs.usedPitchers?.[side] || []);
    const cur = this.player(side, lu.positions.SP);
    const arms = [...(team.bullpen || []), ...(team.rotation || [])].filter((id, i, a) => a.indexOf(id) === i && id !== cur.id && !used.has(id) && !Object.values(lu.positions).includes(id))
      .map((id) => this.player(side, id)).filter(Boolean);
    const card = this.pauseEl.querySelector('.pm-card');
    card.replaceChildren(
      el('h2', {}, 'BULLPEN'),
      el('div', { class: 'pm-score' }, `Pitching now: ${playerName(cur)} · ${cur.ovr} OVR`),
      ...arms.map((p) => el('button', { class: 'btn bp-pick', onclick: () => { this.changePitcher(side, p.id); this.togglePause(false); } },
        `${(team.bullpen || []).includes(p.id) ? 'RP' : 'SP'} · ${playerName(p)} · ${p.ovr} OVR`)),
      arms.length ? '' : el('p', { class: 'pm-note' }, 'No fresh arms left.'),
      el('p', { class: 'pm-note' }, 'The new pitcher takes over on the next pitch.'),
      el('button', { class: 'btn ghost', onclick: () => (fromHud ? this.togglePause(false) : this.showPauseMenu()) }, fromHud ? 'CANCEL' : 'BACK'));
  }

  // Both teams' batting orders with today's line and season stats.
  lineupsMenu(side) {
    const card = this.pauseEl.querySelector('.pm-card');
    card.classList.add('pm-wide');
    const gs = this.gs;
    const team = this[side];
    const lu = gs.lineups[side];
    const atBat = side === this.battingSide ? lu.order[gs.batIdx[side] % 9] : null;
    const posOf = Object.fromEntries(Object.entries(lu.positions).map(([pos, id]) => [id, pos]));
    const today = (id) => gs.box.bat[id] || {};
    const rows = lu.order.map((id, i) => {
      const p = this.player(side, id);
      if (!p) return '';
      const t = today(id), b = p.bat;
      // Season numbers include what's happened so far in this game.
      const h = b.h + (t.h || 0), ab = b.ab + (t.ab || 0);
      return el('tr', { class: id === atBat ? 'at-bat' : '' },
        el('td', {}, String(i + 1)),
        el('td', { class: 'tn' }, `#${p.num} ${shortName(p)}`),
        el('td', {}, id === lu.dh ? 'DH' : posOf[id] === 'SP' ? 'P' : posOf[id] || p.pos),
        el('td', {}, `${t.h || 0}-${t.ab || 0}`),
        el('td', {}, fmtAvg(h, ab)),
        el('td', {}, String(b.hr + (t.hr || 0))),
        el('td', {}, String(b.rbi + (t.rbi || 0))),
        el('td', {}, String(p.ovr)));
    });
    const sp = this.player(side, lu.positions.SP);
    const pt = gs.box.pit[sp?.id] || {};
    const tab = (sd) => el('button', { class: `btn small ${sd === side ? 'on' : ''}`, onclick: () => this.lineupsMenu(sd) },
      el('span', { class: 'pm-tlogo', html: logoSVG(this[sd], 22, { text: false }) }), `${this[sd].abbr} ${sd === 'away' ? '(AWAY)' : '(HOME)'}`);
    card.replaceChildren(
      el('h2', {}, 'LINEUPS'),
      el('div', { class: 'pm-tabs' }, tab('away'), tab('home')),
      el('div', { class: 'pm-score' }, `${team.name} · ${gs.score[side]} runs`),
      el('div', { class: 'pm-lineup' }, el('table', { class: 'mini box' },
        el('tr', {}, ...['#', 'PLAYER', 'POS', 'TODAY', 'AVG', 'HR', 'RBI', 'OVR'].map((h) => el('th', {}, h))), ...rows)),
      sp ? el('p', { class: 'pm-note' }, `Pitching: #${sp.num} ${playerName(sp)} · ${sp.ovr} OVR · today ${fmtIP(pt.outs || 0)} IP, ${pt.h || 0} H, ${pt.r || 0} R, ${pt.k || 0} K · season ${fmtERA(sp.pit.r + (pt.r || 0), sp.pit.outs + (pt.outs || 0))} ERA`) : '',
      atBat ? el('p', { class: 'pm-note' }, 'Highlighted: batting now. AVG, HR and RBI are for the season, including today.') : el('p', { class: 'pm-note' }, 'AVG, HR and RBI are for the season, including today.'),
      el('button', { class: 'btn ghost', onclick: () => this.showPauseMenu() }, 'BACK'));
  }

  hidePauseMenu() {
    if (this.pauseEl) { this.pauseEl.remove(); this.pauseEl = null; }
  }

  quit(goTo) {
    this.saveProgress();
    this.destroy();
    this.app.onMatchExit(null, this.training ? 'training' : goTo);
  }

  saveProgress() {
    if (this.gs.final || this.training) return;
    this.app.saveInProgress(this.gs);
  }

  // ---------- end ----------
  finalizeBox() {
    const gs = this.gs;
    const winSide = gs.score.home > gs.score.away ? 'home' : 'away';
    const wp = gs.lineups[winSide].positions.SP, lp = gs.lineups[winSide === 'home' ? 'away' : 'home'].positions.SP;
    boxPit(gs.box, wp).w = 1;
    boxPit(gs.box, lp).l = 1;
    for (const side of ['home', 'away']) {
      for (const id of gs.lineups[side].order) boxBat(gs.box, id).g = 1;
      boxPit(gs.box, gs.lineups[side].positions.SP).g = 1;
    }
    return winSide;
  }

  buildResult() {
    const gs = this.gs;
    return {
      homeScore: gs.score.home, awayScore: gs.score.away,
      homeHits: gs.hits.home, awayHits: gs.hits.away,
      line: gs.line,
      box: gs.box,
      innings: gs.inning,
      walkoff: !!gs.walkoff,
      lineups: gs.lineups,
    };
  }

  // ---------- bunting ----------
  squareToBunt() {
    if (this.drill) return; // no bunting in the batting cage
    if (this.paused || !this.userBatting || this.phase !== 'batting' || this.buntReq || this.swingReq || this.contactMade) return;
    if (this.pitchFlight && this.pitchFlight.t >= this.pitchFlight.T * 0.95) return; // too late
    this.buntReq = true;
    this.batterModel.setState('bunt');
    this.hud.flash('BUNT!', '#ffd84d');
  }

  // A bunt is a 50/50 race to first; runners move up a base either way.
  async buntPlay(batter, pitcher) {
    const gs = this.gs;
    const side = this.battingSide;
    const safe = chance(0.5);
    const bb = boxBat(gs.box, batter.id), pp = boxPit(gs.box, pitcher.id);
    bb.pa++; bb.g = 1; pp.g = 1;
    sound.foul();
    this.phase = 'inplay';
    this.setCam('broadcastWide', false);
    const bm = this.batterModel;
    bm.setBat(false);
    // Ball dribbles up the line.
    const dir = Math.random() < 0.5 ? 1 : -1;
    const ang = (dir * rand(22, 38) * Math.PI) / 180;
    const ball = { pos: this.ball.position.set(dir * 0.3, 0.6, 0.6), vel: new THREE.Vector3(Math.sin(ang) * 7, 1.2, Math.cos(ang) * 7), rolling: false, landed: false };
    // Who fields it: pitcher, catcher or the corner infielder, whoever is closest.
    const def = this.defense();
    const spot = new THREE.Vector3(Math.sin(ang) * 9, 0, Math.cos(ang) * 9);
    const fielder = def.filter((f) => ['SP', 'C', dir > 0 ? '3B' : '1B'].includes(f.key)).sort((a, b) => a.model.root.position.distanceTo(spot) - b.model.root.position.distanceTo(spot))[0];
    const firstBase = def.find((f) => f.key === (fielder.key === '1B' ? '2B' : '1B'));
    const runTime = 27.43 / runnerSpeed(batter) + 0.35;
    const pickT = 1.2;
    const throwT = Math.max(pickT + 0.25, safe ? runTime - 0.2 : runTime - 0.95);
    const legs = [{ m: bm, from: 0, to: 1, at: 0, p: batter }];
    gs.bases.forEach((id, i) => { if (id) legs.push({ m: this.models[side].get(id), from: i + 1, to: Math.min(4, i + 2), at: i + 1 }); });
    for (const l of legs) { l.m.setState('run'); l.m.speed = 7.5; }
    const fStart = fielder.model.root.position.clone();
    const coverStart = firstBase.model.root.position.clone();
    let t = 0, thrown = false, throwFrom = null;
    const runnerDur = (l) => (l === legs[0] ? runTime - 0.35 : 3.4);
    while (t < Math.max(runTime, throwT + 0.6) + 0.4) {
      await this.sleep(0);
      const dt = this.lastDt;
      t += dt;
      // Runners.
      for (const l of legs) {
        const k = Math.min(1, Math.max(0, (t - (l === legs[0] ? 0.35 : 0)) / runnerDur(l)));
        const a = BASES[l.from], b = BASES[l.to];
        l.m.root.position.lerpVectors(a, b, k);
        l.m.faceTowards(b.x, b.z);
        if (k >= 1 && l.m.state === 'run') l.m.setState(l.to >= 4 ? 'celebrate' : 'lead');
      }
      // Cover man runs to first.
      firstBase.model.root.position.lerpVectors(coverStart, new THREE.Vector3(BASES[1].x + 0.6, 0, BASES[1].z + 0.4), Math.min(1, t / 1.2));
      // Fielder charges, picks up, throws.
      if (t < pickT) {
        for (let k = 0; k < 3; k++) stepBall(ball, dt / 3);
        fielder.model.root.position.lerpVectors(fStart, this.ball.position.clone().setY(0), Math.min(1, t / pickT));
        fielder.model.faceTowards(this.ball.position.x, this.ball.position.z);
        if (fielder.model.state !== 'run') { fielder.model.setState('run'); fielder.model.speed = 7; }
      } else if (t < throwT) {
        if (fielder.model.state !== 'throw') { fielder.model.setState('throw'); fielder.model.faceTowards(BASES[1].x, BASES[1].z); }
        fielder.model.handWorld('r', this.ball.position);
      } else {
        if (!thrown) { thrown = true; throwFrom = this.ball.position.clone(); sound.whoosh(); }
        const k = Math.min(1, (t - throwT) / 0.5);
        this.ball.position.lerpVectors(throwFrom, new THREE.Vector3(BASES[1].x, 1.3, BASES[1].z), k);
        if (k >= 1 && !this._buntPop) { this._buntPop = true; sound.pop(); }
      }
    }
    this._buntPop = false;
    // Score it.
    const outsBefore = gs.outs;
    let runs = 0;
    const nb = [null, null, null];
    const advance = () => {
      if (gs.bases[2]) { runs++; boxBat(gs.box, gs.bases[2]).r++; }
      nb[2] = gs.bases[1]; nb[1] = gs.bases[0];
    };
    let text, sub, color;
    if (safe) {
      advance();
      nb[0] = batter.id;
      bb.ab++; bb.h++; pp.h++; gs.hits[side]++;
      text = 'BUNT SINGLE!'; sub = `${shortName(batter)} beats the throw`; color = '#3dff7a';
      umpire('Safe!');
      this.crowd(side, 0.7, 1.5);
    } else {
      gs.outs++;
      pp.outs++;
      bm.setState('dejected');
      umpire("He's out!");
      const hadRunners = gs.bases.some(Boolean);
      if (gs.outs < 3) advance();
      if (hadRunners && gs.outs < 3) { text = 'SACRIFICE BUNT'; sub = 'Runners move up'; } else { text = 'OUT AT FIRST'; sub = 'Thrown out on the bunt'; bb.ab++; }
      color = '#ff8a8a';
      this.crowd(this.fieldingSide, 0.5, 1.2);
    }
    gs.bases = gs.outs >= 3 ? [null, null, null] : nb;
    if (runs && gs.outs < 3) { this.addRuns(runs); bb.rbi += runs; pp.r += runs; sub += ` · ${runs} run scores`; }
    this.hud.showPlay(text, sub, color, 1900);
    this.updateScoreboards();
    await this.sleep(2.0);
    void outsBefore;
  }

  // ---------- stealing ----------
  // Runners who can steal: 1st→2nd and 2nd→3rd when the base ahead is open (or being vacated).
  stealCandidates() {
    const b = this.gs.bases;
    const out = [];
    if (b[1] && !b[2]) out.push({ id: b[1], from: 2 });
    if (b[0] && (!b[1] || out.length)) out.push({ id: b[0], from: 1 });
    return out.map((c) => ({ ...c, p: this.player(this.battingSide, c.id) })).filter((c) => c.p);
  }

  refreshStealBadge() {
    const c = this.userBatting && this.phase === 'batting' ? this.stealCandidates() : [];
    if (!c.length) return this.hud.setSteal(null);
    const speed = Math.max(...c.map((x) => x.p.attrs.speed));
    // Good time to run: a fast runner (81+ speed) and fewer than two strikes on the batter.
    this.hud.setSteal({ situation: speed >= 81 && this.gs.strikes < 2, armed: !!this.stealRun, speed });
  }

  armSteal() {
    if (this.paused || !this.userBatting || this.phase !== 'batting' || this.stealRun || this.contactMade) return;
    if (this.pitchFlight && this.pitchFlight.t >= this.pitchFlight.T) return; // too late
    const c = this.stealCandidates();
    if (!c.length) return;
    const side = this.battingSide;
    this.stealRun = c.map((x) => ({ ...x, m: this.models[side].get(x.id), prog: 0 }));
    this.hud.flash('STEAL!', '#4db8ff', true);
    this.refreshStealBadge();
  }

  // Runners break with the pitch: they move once the ball is released.
  updateSteal(dt) {
    if (!this.stealRun || !this.pitchFlight || this.stealResolving) return;
    for (const r of this.stealRun) {
      if (!r.m) continue;
      r.prog = Math.min(0.8, r.prog + (runnerSpeed(r.p) * dt) / 27.43);
      const a = BASES[r.from], b = BASES[r.from + 1];
      r.m.root.position.lerpVectors(a, b, r.prog);
      r.m.faceTowards(b.x, b.z);
      r.m.speed = runnerSpeed(r.p);
      if (r.m.state !== 'run') r.m.setState('run');
    }
  }

  async resolveSteal(pitcher) {
    const gs = this.gs;
    const runs = this.stealRun;
    this.stealResolving = true;
    const side = this.battingSide;
    // Catcher pops up and throws.
    this.catcherModel?.setState('throw');
    for (const r of runs) {
      const safe = chance(r.p.attrs.speed >= 81 ? 0.4 : 0.2);
      const to = r.from + 1;
      const bp = BASES[to];
      const start = this.ball.position.clone();
      const startPos = r.m ? r.m.root.position.clone() : null;
      let t = 0;
      sound.whoosh();
      while (t < 0.5) {
        await this.sleep(0);
        t += this.lastDt;
        const k = Math.min(1, t / 0.5);
        this.ball.position.lerpVectors(start, new THREE.Vector3(bp.x, 1.2, bp.z), k);
        this.ball.position.y += Math.sin(k * Math.PI) * 1.2;
        if (r.m && startPos) r.m.root.position.lerpVectors(startPos, bp, safe ? k : k * 0.92);
      }
      sound.pop();
      const bb = boxBat(gs.box, r.id);
      if (safe) {
        gs.bases[r.from - 1] = null;
        gs.bases[to - 1] = r.id;
        bb.sb = (bb.sb || 0) + 1;
        r.m?.setState('lead');
        umpire('Safe!');
        this.hud.showPlay('STOLEN BASE!', `${shortName(r.p)} swipes ${to === 2 ? 'second' : 'third'}`, '#3dff7a', 1600);
        this.crowd(this.battingSide, 0.7, 1.5);
      } else {
        gs.bases[r.from - 1] = null;
        gs.outs++;
        bb.cs = (bb.cs || 0) + 1;
        boxPit(gs.box, pitcher.id).outs++;
        r.m?.setState('dejected');
        umpire("He's out!");
        this.hud.showPlay('CAUGHT STEALING', `${shortName(r.p)} is out at ${to === 2 ? 'second' : 'third'}`, '#ff5a5a', 1600);
        this.crowd(this.fieldingSide, 0.6, 1.5);
      }
      this.updateScoreboards();
      await this.sleep(1.3);
      if (gs.outs >= 3) break;
    }
    this.stealRun = null;
    this.stealResolving = false;
  }

  // MERCY: while you're batting, end your half-inning right now and switch sides.
  get canMercy() {
    return !this.dead && !this.gs.final && !this.training && this.userBatting && ['batting', 'inplay', 'homerun'].includes(this.phase);
  }

  mercy() {
    if (!this.canMercy) return;
    this.mercyCalled = true;
    this.stealRun = null;
    this.stealResolving = false;
    this.hud.setSteal(null);
    if (this.paused) this.togglePause(false);
    const pending = this.sleepers;
    this.sleepers = [];
    for (const s of pending) s.rej(new Mercy());
  }

  // Intentional walk (W while pitching): the batter goes straight to first.
  get canIBB() {
    return !this.dead && !this.gs.final && !this.drill && !this.userBatting && this.phase === 'aim';
  }
  intentionalWalk() {
    if (!this.canIBB) return;
    if (this.paused) this.togglePause(false);
    this.ibbReq = true;
  }

  cleanupForMercy() {
    const gs = this.gs;
    gs.outs = 3; gs.balls = 0; gs.strikes = 0;
    gs.bases = [null, null, null];
    this.play = null;
    this.pitchFlight = null;
    this.phase = 'mercy';
    this.skippable = false;
    this.followTarget = null;
    this.trail.reset();
    this.marker.visible = false;
    this.ctrlRing.visible = false;
    this.ballRing.visible = false;
    this.hud.hideMiniMap();
    this.hud.hideTiming();
    this.hud.hideBanner();
    this.hud.setReplay(false);
    this.hud.setMode('none');
    this.hud.showPlay('MERCY RULE', 'Switching sides', '#7fd3ff', 1800);
    sound.organCharge();
    this.updateScoreboards();
    this.mercyCalled = false;
  }

  // Pause menu: finish the game instantly using the ratings-based sim.
  simRest() {
    if (this.gs.final || this.dead) return;
    // Normal sims are a coin flip for your team; code 0308 makes it 90%.
    simRemainingFor(this.gs, this.home, this.away, this.userSide, this.codes['0308'] ? 0.9 : 0.5);
    this.finalizeBox();
    const result = this.buildResult();
    result.partialSim = true;
    this.destroy();
    this.app.onMatchExit(result);
  }

  async gameOver() {
    const gs = this.gs;
    gs.final = true;
    this.hud.setMode('none');
    const winSide = this.finalizeBox();
    const userWon = winSide === this.userSide;
    if (gs.walkoff) this.hud.showPlay('WALK-OFF!', `${this.home.name} win it!`, '#ffd84d', 3000);
    for (const m of this.models[winSide].values()) { if (m.root.visible) m.setState('celebrate'); }
    if (winSide === 'home') {
      // Home win: the place goes wild.
      this.app.stadium.cheer(1, 6);
      sound.roar(1.8, 6);
      sound.horn(2);
      sound.organJingle();
      this.fireworks.show(12, [this.home.primary, this.home.secondary, '#ffffff', '#ffd23f']);
      this.confetti.rain(2000, [this.home.primary, this.home.secondary, '#ffffff', '#ffd23f'], 8);
    } else {
      // Home loss: dead silence, then a sad "awww".
      setCrowdMode('hushed');
      setTimeout(() => sound.aww(), 450);
    }
    this.setCam('broadcastWide', false);
    await this.sleep(3.5);
    const result = this.buildResult();
    this.finalResult = result;
    this.destroy();
    this.app.onMatchExit(result);
  }

  // Crowd reactions follow the HOME team: their fans roar for home plays
  // and just talk quietly through anything the away team does.
  crowd(side, level = 0.7, dur = 2) {
    if (this.training) return;
    if (side === 'home') { sound.roar(level, dur); this.app.stadium.cheer(Math.min(1, level), dur); }
    else { sound.murmur(dur); this.app.stadium.cheer(0.15, dur); }
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    this.confetti.clear();
    this.app.stadium.setCrowdVisible(true);
    setCrowdMode('game');
    for (const s of this.sleepers) s.rej(new Abort());
    this.sleepers = [];
    this.unsub.forEach((f) => f());
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('touchstart', this.onTouch);
    window.removeEventListener('touchmove', this.onTouch);
    this.hidePauseMenu();
    this.hud.destroy();
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.isMesh && o.material?.map && o.material.map.image instanceof HTMLCanvasElement && o.material.map !== this.ball.material.map) {
        // per-player jersey textures
        if (!o.material.map.userData.keep) o.material.map.dispose();
      }
    });
  }

  // ---------- per-frame ----------
  update(dt) {
    if (this.dead) return;
    if (this.paused) return;
    this.lastDt = dt;
    this.time += dt;
    // Resolve sleepers.
    const ready = [];
    for (const s of this.sleepers) { s.t -= dt; if (s.t <= 0) ready.push(s); }
    this.sleepers = this.sleepers.filter((s) => s.t > 0);
    for (const s of ready) s.res();

    this.updateSteal(dt);
    if (this.swingAnim) {
      const sa = this.swingAnim;
      sa.t += dt;
      sa.m.swingT = sa.t / sa.dur;
      if (sa.t > sa.dur + 0.5) this.swingAnim = null;
    }
    if (this.lastPitchMark) {
      this.lastPitchMark.t -= dt;
    }
    for (const side of ['home', 'away']) for (const m of this.models[side].values()) if (m.root.visible) { this.groundY(m); m.update(dt); }
    this.ump.root.visible = this.camMode !== 'batting' && !this.noUmp;
    this.hud.mercyBtn.classList.toggle('hidden', !this.canMercy);
    this.hud.bullpenBtn.classList.toggle('hidden', !this.canBullpen);
    this.hud.walkBtn.classList.toggle('hidden', !this.canIBB);
    this.ump.update(dt);
    if (this.ump.state === 'strikeCall' && this.ump.stateT > 0.9) this.ump.setState('umpire');
    this.fireworks.update(dt);
    this.confetti.update(dt);
    // Ball shadow + ring.
    const bp = this.ball.position;
    this.ballShadow.position.set(bp.x, 0.05, bp.z);
    const h = Math.max(0, bp.y);
    this.ballShadow.scale.setScalar(1 + h * 0.08);
    this.ballShadow.material.opacity = Math.max(0.08, 0.38 - h * 0.012);
    this.ballRing.visible = this.phase === 'inplay' && this.play?.ballState === 'free';
    this.ballRing.position.set(bp.x, 0.06, bp.z);
    this.updateCamera(dt);
    this.app.stadium.focusShadow(clamp(bp.x, -40, 40), clamp(bp.z, 0, 60));
  }

  groundY(m) {
    const p = m.root.position;
    const d = Math.hypot(p.x - FIELD.mound.x, p.z - FIELD.mound.z);
    p.y = d < 1.4 ? 0.26 : d < 2.9 ? (0.26 * (2.9 - d)) / 1.5 : 0;
  }

  setCam(mode, cut) {
    this.camMode = mode;
    this.computeCam(0);
    if (cut) {
      this.cam.pos.copy(this.cam.wantPos);
      this.cam.look.copy(this.cam.wantLook);
      this.cam.fov = this.cam.wantFov;
      // Apply immediately so overlays projected this frame use the new view.
      this.camera.position.copy(this.cam.pos);
      this.camera.lookAt(this.cam.look);
      this.camera.fov = this.cam.fov;
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld();
    }
  }

  computeCam(dt) {
    const c = this.cam;
    const bp = this.ball.position;
    switch (this.camMode) {
      case 'batting': {
        const lefty = this.batterModel?.lefty;
        c.wantPos.set(lefty ? 0.35 : -0.35, 2.15, -5.6); c.wantLook.set(lefty ? -0.15 : 0.15, 1.05, 18.4); c.wantFov = 30; c.damp = 6;
        break;
      }
      case 'aim': c.wantPos.set(1.3, 2.2, 21.6); c.wantLook.set(0, 0.9, 0); c.wantFov = 10; c.damp = 6; break;
      case 'delivery': c.wantPos.set(0.9, 2.9, 25.5); c.wantLook.set(0, 1.0, 3); c.wantFov = 30; c.damp = 3; break;
      case 'broadcastWide': c.wantPos.set(0, 22, -26); c.wantLook.set(0, 0, 30); c.wantFov = 50; c.damp = 2; break;
      case 'followBall': {
        c.wantPos.set(0, 6, -10);
        c.wantLook.copy(this.followTarget || bp);
        c.wantFov = 55; c.damp = 3;
        break;
      }
      case 'broadcastBall': {
        const r = Math.hypot(bp.x, bp.z);
        const far = clamp((r - 20) / 70, 0, 1);
        c.wantPos.set(bp.x * 0.25, lerp(14, 26, far), lerp(-16, -6, far));
        c.wantLook.set(bp.x * 0.8, Math.min(bp.y, 12) * 0.5, bp.z * 0.85 + 4);
        c.wantFov = lerp(50, 42, far); c.damp = 3;
        break;
      }
      case 'fielding': {
        const p = this.play;
        const f = p?.controlled;
        const focus = f ? f.pos.clone() : bp.clone();
        if (p && p.ballState === 'free') focus.lerp(new THREE.Vector3(bp.x, 0, bp.z), 0.35);
        const dir = new THREE.Vector3(focus.x, 0, focus.z);
        const dist = dir.length();
        if (dist < 4) dir.set(0, 0, 1); else dir.normalize();
        const out = dist > 45;
        c.wantPos.set(focus.x - dir.x * (out ? 16 : 12), out ? 10 : 8, focus.z - dir.z * (out ? 16 : 12));
        c.wantLook.set(focus.x, 0.8, focus.z);
        c.wantFov = 55; c.damp = 3.5;
        break;
      }
      case 'hrTrack': {
        const ft = this.followTarget || bp;
        c.wantPos.set(ft.x * 0.3, 8 + ft.y * 0.25, -12 + ft.z * 0.3);
        c.wantLook.copy(ft);
        c.wantFov = 48; c.damp = 2.5;
        break;
      }
      case 'hrOrbit': {
        this.orbitT = (this.orbitT || 0) + dt * 0.35;
        const a = this.orbitT;
        const bm = this.batterModel.root.position;
        c.wantPos.set(bm.x + Math.sin(a) * 9, 3.5, bm.z - Math.cos(a) * 9);
        c.wantLook.set(bm.x, 1.2, bm.z);
        c.wantFov = 45; c.damp = 3;
        break;
      }
      case 'replay': {
        const ft = this.followTarget || bp;
        c.wantPos.set(-30, 2.5, 8);
        c.wantLook.copy(ft);
        c.wantFov = Math.max(14, 50 - Math.hypot(ft.x + 30, ft.z - 8) * 0.25);
        c.damp = 8;
        break;
      }
      case 'orbit': {
        const a = this.time * 0.15;
        c.wantPos.set(Math.sin(a) * 70, 30, 40 - Math.cos(a) * 85);
        c.wantLook.set(0, 0, 38);
        c.wantFov = 50; c.damp = 1.5;
        break;
      }
      default: break;
    }
  }

  updateCamera(dt) {
    this.computeCam(dt);
    const c = this.cam;
    const k = 1 - Math.exp(-c.damp * dt);
    c.pos.lerp(c.wantPos, k);
    c.look.lerp(c.wantLook, k);
    c.fov += (c.wantFov - c.fov) * k;
    this.camera.position.copy(c.pos);
    this.camera.lookAt(c.look);
    if (Math.abs(this.camera.fov - c.fov) > 0.01) { this.camera.fov = c.fov; this.camera.updateProjectionMatrix(); }
    if (this.phase === 'aim') { this.drawAim(); this.zoneDrawn = true; }
    else if (this.phase === 'batting' && this.camMode === 'batting' && !this.contactMade) { this.drawAim(true); this.zoneDrawn = true; }
    else if (this.zoneDrawn) { this.hud.clearZone(); this.zoneDrawn = false; }
  }

  updateScoreboards() {
    this.hud.hideScore = this.training;
    this.hud.updateScore(this.gs, this.home, this.away);
    drawStadiumBoard(this.app.stadium.scoreboard, this.training ? null : this.gs, this.home, this.away, this.currentBatterSafe());
  }
  currentBatterSafe() {
    try { return this.currentBatter(); } catch { return null; }
  }
}

// Large center-field video board.
export function drawStadiumBoard(sb, gs, home, away, batter) {
  const c = sb.canvas.getContext('2d');
  const W = sb.canvas.width, H = sb.canvas.height;
  c.fillStyle = '#05070c';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#0f1726';
  c.fillRect(12, 12, W - 24, H - 24);
  c.font = 'bold 40px Impact, Arial Black, sans-serif';
  c.textBaseline = 'middle';
  const n = Math.max(9, gs ? gs.line.home.length : 9, gs ? gs.line.away.length : 9);
  const colW = 52, x0 = 220;
  c.fillStyle = '#ffd23f';
  for (let i = 0; i < Math.min(n, 12); i++) { c.textAlign = 'center'; c.fillText(String(i + 1), x0 + i * colW, 60); }
  c.fillText('R', x0 + 12.5 * colW, 60); c.fillText('H', x0 + 13.5 * colW, 60);
  const rows = [[away, 'away', 130], [home, 'home', 200]];
  for (const [t, side, y] of rows) {
    c.fillStyle = t.primary;
    c.fillRect(24, y - 30, 170, 60);
    c.fillStyle = textOn(t.primary);
    c.textAlign = 'center';
    c.fillText(t.abbr, 109, y);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < Math.min(n, 12); i++) {
      const v = gs?.line[side][i];
      c.fillText(v == null ? '' : String(v), x0 + i * colW, y);
    }
    c.fillStyle = '#ffd23f';
    c.fillText(String(gs ? gs.score[side] : 0), x0 + 12.5 * colW, y);
    c.fillStyle = '#ffffff';
    c.fillText(String(gs ? gs.hits[side] : 0), x0 + 13.5 * colW, y);
  }
  if (!gs) return void (sb.texture.needsUpdate = true);
  c.textAlign = 'left';
  c.font = 'bold 44px Impact, Arial Black, sans-serif';
  c.fillStyle = '#9fb4d6';
  c.fillText('BALL', 40, 300); c.fillText('STRIKE', 40, 360); c.fillText('OUT', 40, 420);
  const dots = (y, nOn, total, col) => { for (let i = 0; i < total; i++) { c.beginPath(); c.arc(230 + i * 52, y, 18, 0, 7); c.fillStyle = i < nOn ? col : '#26324a'; c.fill(); } };
  dots(300, gs.balls, 3, '#3dff7a'); dots(360, gs.strikes, 2, '#ff4d4d'); dots(420, gs.outs, 2, '#ffd23f');
  // Bases.
  const bx = 520, by = 360, s = 34;
  const base = (x, y, on) => { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = on ? '#ffd23f' : '#26324a'; c.fillRect(-s / 2, -s / 2, s, s); c.restore(); };
  base(bx, by - 50, gs.bases[1]); base(bx - 55, by, gs.bases[2]); base(bx + 55, by, gs.bases[0]);
  c.fillStyle = '#ffffff';
  c.font = 'bold 40px Impact, Arial Black, sans-serif';
  c.fillText(`${gs.half === 'top' ? '▲' : '▼'} ${gs.inning}`, 640, 300);
  if (batter) {
    c.font = 'bold 34px Arial Black, sans-serif';
    c.fillText(`AT BAT: #${batter.num} ${batter.last.toUpperCase()}`, 640, 370);
    c.font = '30px Arial, sans-serif';
    c.fillStyle = '#9fb4d6';
    const h = batter.bat.h, ab = batter.bat.ab;
    c.fillText(`AVG ${fmtAvg(h, ab)}  HR ${batter.bat.hr}  RBI ${batter.bat.rbi}`, 640, 420);
  }
  sb.texture.needsUpdate = true;
}
