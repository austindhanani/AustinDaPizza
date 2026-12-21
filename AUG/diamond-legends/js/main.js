// App bootstrap: renderer, render loop, menu backdrop scene, save handling.
import * as THREE from '../vendor/three.module.min.js';
import { buildStadium } from './world/stadium.js';
import { Player3D } from './world/player3d.js';
import { DEF_SPOTS } from './game/play.js';
import { Match, drawStadiumBoard } from './game/match.js';
import { input } from './input.js';
import { initAudio, applyAudioSettings, sound } from './audio.js';
import { loadSave, writeSave, loadSettings, writeSettings, persistent } from './save.js';
import { setNextId, getNextId, POSITIONS, applyBoost, isPitcher, autoLineup, makePlayer } from './data.js';
import { finishUserGame, currentEvent, migrateSeason } from './season.js';
import { UI } from './ui.js';
import { clamp, shuffle } from './util.js';

class App {
  constructor() {
    this.settings = loadSettings();
    this.state = loadSave();
    if (this.state) setNextId(this.state.nextId || 1000);
    if (this.state?.season) migrateSeason(this.state.season);
    this.uiRoot = document.getElementById('ui');
    this.initRenderer();
    this.stadium = buildStadium(this.scene, this.settings);
    drawStadiumBoard(this.stadium.scoreboard, null, DEFAULT_TEAM, DEFAULT_TEAM_B, null);
    this.match = null;
    this.menuActors = [];
    this.shakeAmt = 0;
    this.timeScale = Number(new URLSearchParams(location.search).get('timescale')) || 1;
    this.clock = new THREE.Clock();
    this.menuT = 0;
    this.ui = new UI(this);
    this.syncCodes();
    this.buildMenuScene();
    this.applySettings();
    const unlock = () => { initAudio(); applyAudioSettings(this.settings); };
    window.addEventListener('pointerdown', unlock, { once: false });
    window.addEventListener('keydown', unlock, { once: false });
    this.ui.show('title');
    document.getElementById('boot')?.remove();
    this.loop();
  }

  initRenderer() {
    const q = this.settings.quality;
    const renderer = new THREE.WebGLRenderer({ antialias: q !== 'low', powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1));
    renderer.setSize(innerWidth, innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = this.settings.shadows && q !== 'low';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.getElementById('stage').appendChild(renderer.domElement);
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 2000);
    this.camera.position.set(0, 30, -40);
    window.addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      renderer.setSize(innerWidth, innerHeight);
    });
  }

  // Keep the AUSTIN boost on your roster in step with the code setting.
  syncCodes() {
    const team = this.season?.teams.USER;
    if (!team) return;
    applyBoost(team, !!this.settings.codes?.AUSTIN);
    this.save();
  }

  applySettings() {
    applyAudioSettings(this.settings);
    writeSettings(this.settings);
  }

  // Graphics changes need a reload to rebuild the renderer/stadium cleanly.
  get needsReloadFor() { return ['quality', 'shadows']; }

  save() {
    if (!this.state) return;
    this.state.nextId = getNextId();
    this.state.savedAt = Date.now();
    writeSave(this.state);
  }

  get season() { return this.state?.season; }

  shake(a) { if (this.settings.cameraShake) this.shakeAmt = Math.max(this.shakeAmt, a); }

  // ---------- menu backdrop ----------
  buildMenuScene() {
    for (const a of this.menuActors) this.scene.remove(a.root);
    this.menuActors = [];
    const team = this.season?.teams.USER || DEFAULT_TEAM;
    const opp = this.season ? this.season.teams[currentEvent(this.season)?.home === 'USER' ? currentEvent(this.season)?.away : currentEvent(this.season)?.home] || this.season.teams.TIG : DEFAULT_TEAM_B;
    this.stadium.setTeams(team, opp || DEFAULT_TEAM_B);
    const roster = team.roster || [];
    const lu = team.lineup;
    for (const key of POSITIONS) {
      const p = lu ? roster.find((x) => x.id === lu.positions[key]) : null;
      const m = new Player3D(team, team.uniform.home, { num: p?.num ?? (10 + POSITIONS.indexOf(key) * 3), name: p?.last, skin: p?.skin, hair: p?.hair, beard: p?.beard, build: p?.build });
      const [x, z] = DEF_SPOTS[key];
      m.root.position.set(x, key === 'SP' ? 0.26 : 0, key === 'SP' ? 18.44 : z);
      m.faceTowards(0, 0, true);
      m.setState(key === 'C' ? 'catcher' : key === 'SP' ? 'stand' : 'ready');
      if (key === 'C') { m.root.position.set(0, 0, -1.05); m.faceTowards(0, 30, true); }
      m.key = key;
      this.scene.add(m.root);
      this.menuActors.push(m);
    }
    this.menuBall = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshStandardMaterial({ color: '#f5f2e8' }));
    this.scene.add(this.menuBall);
    this.menuActors.push({ root: this.menuBall, update() {} });
    this.pitchLoop = { t: 0 };
  }

  setMenuVisible(v) {
    for (const a of this.menuActors) a.root.visible = v;
  }

  updateMenu(dt) {
    this.menuT += dt;
    const t = this.menuT;
    const view = this.ui.cameraView || 'orbit';
    if (view === 'showcase' && this.showcase) {
      const a = Math.PI + Math.sin(t * 0.4) * 0.7;
      this.camera.position.set(Math.sin(a) * 6.2, 1.35, 6 - Math.cos(a) * 6.2);
      this.camera.lookAt(0, 1.0, 6);
      if (this.camera.fov !== 32) { this.camera.fov = 32; this.camera.updateProjectionMatrix(); }
    } else {
      // Orbit inside the bowl so the camera never clips the stands.
      const a = t * 0.06;
      this.camera.position.set(Math.sin(a) * 54, 27 + Math.sin(t * 0.1) * 4, 40 - Math.cos(a) * 60);
      this.camera.lookAt(0, 3, 40);
      if (this.camera.fov !== 50) { this.camera.fov = 50; this.camera.updateProjectionMatrix(); }
    }
    // Pitcher-to-catcher warmup loop.
    const P = this.menuActors.find((m) => m.key === 'SP');
    const C = this.menuActors.find((m) => m.key === 'C');
    const pl = this.pitchLoop;
    pl.t += dt;
    if (P && C) {
      if (pl.t > 4.2) { pl.t = 0; P.pitchDur = 1.45; P.setState('pitch'); }
      const rel = 1.45 * 0.66;
      if (P.state === 'pitch' && pl.t < rel) this.menuBall.position.copy(P.handWorld(pl.t < rel * 0.5 ? 'l' : 'r', new THREE.Vector3()));
      else if (P.state === 'pitch' && pl.t < rel + 0.9) {
        const k = (pl.t - rel) / 0.9;
        this.menuBall.position.set(0, 1.9 + (0.8 - 1.9) * k + 0.25 * 4 * k * (1 - k), 17.6 * (1 - k) - 0.9 * k);
        if (k > 0.97 && !pl.popped) { pl.popped = true; }
      } else { pl.popped = false; if (P.state === 'pitch' && P.stateT > 1.6) P.setState('stand'); C.gloveWorld(this.menuBall.position); }
      C.ik.left = new THREE.Vector3(0, 0.85, -0.7);
    }
    for (const m of this.menuActors) m.update(dt);
    if (this.showcase) this.showcase.update(dt);
  }

  setShowcase(team, kit, info) {
    if (this.showcase) { this.scene.remove(this.showcase.root); this.showcase = null; }
    if (!team) return;
    const m = new Player3D(team, kit, info);
    m.root.position.set(0, 0, 6);
    m.faceTowards(0, 0, true);
    this.showcase = m;
    m.yaw = m.targetYaw = 0;
    m.setState('stand');
    this.scene.add(m.root);
    this.showcase = m;
  }

  // ---------- matches ----------
  startMatch(ev) {
    const s = this.season;
    const home = s.teams[ev.home], away = s.teams[ev.away];
    initAudio();
    this.setMenuVisible(false);
    this.setShowcase(null);
    this.ui.hideAll();
    const saved = s.inProgress && s.inProgress.date === ev.date ? s.inProgress.gs : null;
    if (!saved) s.inProgress = null;
    this.match = new Match(this, { home, away, saved, isFinal: ev.type === 'final' });
  }

  // Training facility: your roster (copies, so nothing here touches the season)
  // split into two random squads for a no-score friendly.
  startTraining() {
    const user = this.season.teams.USER;
    const copy = JSON.parse(JSON.stringify(user.roster));
    const hitters = shuffle(copy.filter((p) => !isPitcher(p)));
    const pitchers = shuffle(copy.filter(isPitcher));
    const squads = [[], []];
    hitters.forEach((p, i) => squads[i % 2].push(p));
    pitchers.forEach((p, i) => squads[(i + 1) % 2].push(p));
    const base = { ...user, user: false, rotation: null, bullpen: [], rotIdx: 0 };
    const [home, away] = [['HOM', 'Home Squad'], ['AWY', 'Away Squad']].map(([abbr, name], i) => {
      const t = { ...base, id: `TRAIN${i}`, abbr, name, roster: squads[i] };
      autoLineup(t);
      t.bullpen = squads[i].filter((p) => isPitcher(p) && p.id !== t.lineup.positions.SP).map((p) => p.id);
      return t;
    });
    initAudio();
    this.setMenuVisible(false);
    this.setShowcase(null);
    this.ui.hideAll();
    this.match = new Match(this, { home, away, training: true });
  }

  // Training drills: copies of your team, an empty park, no score.
  // kind: hitting (info.batterId) | pitching (info.pitcherId) | infield | outfield
  startDrill(kind, info = {}) {
    const user = this.season.teams.USER;
    const copy = (id) => ({ ...JSON.parse(JSON.stringify(user)), id, user: false });
    const field = copy('DRILL_F');
    let bat;
    if (kind === 'hitting') {
      // Same difficulty as a real game: the machine throws like a league-average
      // starter (speed and control), and normal fielders play the ball for real.
      const starters = Object.values(this.season.teams).filter((t) => !t.user)
        .flatMap((t) => (t.rotation || []).map((id) => t.roster.find((p) => p.id === id))).filter(Boolean);
      const avg = (k) => Math.round(starters.reduce((a, p) => a + p.attrs[k], 0) / Math.max(1, starters.length));
      const sp = field.roster.find((p) => p.id === field.lineup.positions.SP);
      if (sp && starters.length) { sp.attrs.pitching = avg('pitching'); sp.attrs.arm = avg('arm'); }
      info.mph = sp ? Math.round(80 + sp.attrs.pitching * 0.1 + sp.attrs.arm * 0.08) : 92;
      bat = copy('DRILL_B');
      bat.lineup = { positions: {}, dh: null, order: [info.batterId] };
    } else if (kind === 'pitching') {
      const pos = field.lineup.positions;
      const old = pos.SP;
      const where = Object.keys(pos).find((k) => pos[k] === info.pitcherId);
      pos.SP = info.pitcherId;
      if (where && where !== 'SP') pos[where] = old;
      bat = copy('DRILL_B');
      const hitters = shuffle(bat.roster.filter((p) => !isPitcher(p)).map((p) => p.id));
      bat.lineup = { positions: {}, dh: null, order: hitters };
    } else {
      // The coach hits fungoes; in the outfield drill a fast teammate waits on third to tag up.
      const coach = makePlayer('1B', 60);
      Object.assign(coach, { first: 'Head', last: 'Coach', num: 0, coach: true, bats: 'R', beard: true });
      coach.attrs.speed = 55;
      bat = copy('DRILL_B');
      bat.roster = [coach];
      bat.lineup = { positions: {}, dh: null, order: [coach.id] };
      if (kind === 'infield' && info.mode === 'dp') {
        // Double-play drill: the assistant coach (also in black) leads off first.
        const asst = makePlayer('1B', 55);
        Object.assign(asst, { first: 'Assistant', last: 'Coach', num: 0, coach: true, bats: 'R' });
        asst.attrs.speed = 55;
        bat.roster.push(asst);
        bat.lineup.positions = { R1: asst.id };
        info.assistantId = asst.id;
      }
      if (kind === 'outfield') {
        // No catcher: the coach hits from the plate and then takes the throw home himself.
        // (An unseen batter-runner stands in for him on the base paths.)
        field.roster.push(coach);
        field.lineup.positions.C = coach.id;
        const ghost = makePlayer('1B', 50);
        Object.assign(ghost, { first: 'Fungo', last: 'Hitter', ghost: true });
        const pool = user.roster.filter((p) => !isPitcher(p));
        const runner = JSON.parse(JSON.stringify(pool[Math.floor(Math.random() * pool.length)]));
        runner.attrs.speed = Math.max(60, runner.attrs.speed); // real speed (fast enough to always tag up)
        bat.roster = [ghost, runner];
        bat.lineup = { positions: { R3: runner.id }, dh: null, order: [ghost.id] };
        info.runnerId = runner.id;
        info.coachId = coach.id;
      }
    }
    initAudio();
    this.setMenuVisible(false);
    this.setShowcase(null);
    this.ui.hideAll();
    this.match = new Match(this, { home: field, away: bat, drill: kind, drillInfo: info });
  }

  saveInProgress(gs) {
    const ev = currentEvent(this.season);
    this.season.inProgress = { date: ev.date, gs: JSON.parse(JSON.stringify(gs)) };
    this.save();
  }

  onMatchExit(result, goTo) {
    this.match = null;
    input.reset();
    this.setMenuVisible(true);
    this.buildMenuScene();
    if (result) {
      const ev = currentEvent(this.season);
      result.summary = this.ui.buildSummary(result, ev);
      finishUserGame(this.season, result);
      this.save();
      this.ui.show('calendar', { summaryFor: ev });
    } else if (goTo === 'training') {
      this.ui.show('training');
    } else if (goTo === 'uniforms') {
      this.ui.show('create', { edit: true, back: 'calendar' });
    } else {
      this.ui.show('calendar');
    }
  }

  // ---------- loop ----------
  loop() {
    requestAnimationFrame(() => this.loop());
    const raw = clamp(this.clock.getDelta(), 0, 0.1) * this.timeScale;
    input.update();
    // Physics substeps internally; game flow advances once per frame.
    const dt = raw;
    if (this.match) this.match.update(dt);
    else this.updateMenu(Math.min(dt, 0.05));
    this.stadium.update(dt, performance.now() / 1000);
    if (this.shakeAmt > 0.001) {
      const s = this.shakeAmt;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.shakeAmt *= Math.exp(-dt * 8);
    }
    this.renderer.render(this.scene, this.camera);
  }
}

const DEFAULT_TEAM = {
  id: 'DEMO', name: 'Legends', abbr: 'DL', primary: '#0e3a7a', secondary: '#f2b705', stadium: 'Diamond Legends Park',
  logo: { shape: 'shield', icon: 'bats' },
  uniform: { pattern: 'pinstripe', home: { jersey: '#f5f5f0', pants: '#f5f5f0', cap: '#0e3a7a', socks: '#0e3a7a', helmet: '#0e3a7a', trim: '#0e3a7a' }, away: { jersey: '#0e3a7a', pants: '#cfcfcf', cap: '#0e3a7a', socks: '#f2b705', helmet: '#0e3a7a', trim: '#f2b705' } },
  roster: [],
};
const DEFAULT_TEAM_B = { ...DEFAULT_TEAM, id: 'DEMO2', name: 'Visitors', abbr: 'VIS', primary: '#b8282e', secondary: '#ffffff' };
export { DEFAULT_TEAM };

try {
  window.app = new App();
} catch (e) {
  console.error(e);
  const boot = document.getElementById('boot');
  if (boot) boot.innerHTML = `<div class="boot-err"><h2>Diamond Legends couldn't start</h2><p>${e.message}</p><p>This game needs a browser with WebGL enabled.</p></div>`;
}
