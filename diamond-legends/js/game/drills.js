// Training facility drills: batting cage, bullpen session, infield and outfield practice.
// Each drill reuses the match's pitch, swing and fielding systems in an empty, scoreless park.
import * as THREE from '../../vendor/three.module.min.js';
import { chooseTrajectory, makeTrajectory, predict, stepBall, intercept, fielderSpeed, runnerSpeed, throwSpeed, DEF_SPOTS, OUTFIELD, BASE_LEN } from './play.js';
import { BASES } from '../world/stadium.js';
import { sound, umpire } from '../audio.js';
import { rand, chance, clamp, weighted } from '../util.js';
import { playerName } from '../data.js';

const GEMS = '<span class="tpn-gem">◆</span>';

export async function runDrill(m) {
  // The visitors bat, the home side fields; nobody keeps score.
  m.gs.half = 'top';
  m.userSide = m.drill === 'hitting' ? 'away' : 'home';
  m.drillGems = 0;
  if (m.drill === 'hitting') return hittingDrill(m);
  if (m.drill === 'pitching') return pitchingDrill(m);
  buildBucket(m);
  if (m.drill === 'infield') return infieldDrill(m);
  return outfieldDrill(m);
}

function reward(m, n) {
  const u = m.app.season.teams.USER;
  u.diamonds = (u.diamonds || 0) + n;
  m.drillGems += n;
  m.app.save();
}

// Relabel the matchup card: the machine pitches, the coach hits fungoes.
function matchupLabel(m, row, title, sub) {
  const r = m.hud.matchup.querySelector(row === 'pitcher' ? '.mu-row.pitcher' : '.mu-row:not(.pitcher)');
  if (!r) return;
  if (title == null) { r.style.display = 'none'; return; }
  r.innerHTML = `<span class="mu-num">${row === 'pitcher' ? 'P' : '—'}</span><div><b>${title}</b><small>${sub}</small></div>`;
}

function resetState(m, bases = [null, null, null]) {
  const gs = m.gs;
  m.noUmp = m.drill !== 'pitching'; // only the bullpen session needs balls and strikes called
  gs.balls = 0; gs.strikes = 0; gs.outs = 0;
  gs.bases = bases.slice();
}

async function countdown(m, sec, label, stats) {
  for (let n = sec; n > 0; n--) {
    stats(`<small>${label} in ${n}…</small>`);
    await m.sleep(1);
  }
  stats('');
}

// ---------------- Hitting: the pitching machine ----------------
function buildMachine(m) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: '#6b7684', metalness: 0.5, roughness: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: '#23272e', roughness: 0.7 });
  const accent = new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 8), dark);
    leg.position.set(Math.sin(a) * 0.32, 0.62, Math.cos(a) * 0.32);
    leg.rotation.set(Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25);
    g.add(leg);
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.5), metal);
  body.position.set(0, 1.35, 0);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.51), accent);
  stripe.position.set(0, 1.22, 0);
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.35, 12), dark);
  hopper.position.set(0, 1.72, 0.08);
  const wheels = [-1, 1].map((s) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.09, 18), dark);
    w.position.set(s * 0.17, 1.45, -0.32);
    g.add(w);
    return w;
  });
  g.add(body, stripe, hopper);
  g.position.set(0, 0.2, 18.1);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  m.group.add(g);
  m.machine = {
    g,
    mouth: new THREE.Vector3(0, 1.65, 17.7),
    spin(dt) { for (const w of wheels) w.rotation.y += dt * 45; },
  };
}

// Fly the batted ball; the nearest fielder chases it. Returns true if it was fielded.
async function battedBall(m, batter, plan, { fielded = null, fielders = true } = {}) {
  const contactPt = new THREE.Vector3(m.batterModel.root.position.x * 0.35, 0.95, 0.35);
  const hr = plan.type === 'HR';
  sound.crack(hr ? 1.3 : 1);
  m.app.shake(hr ? 0.2 : 0.06);
  const def = fielders ? m.defense().filter((f) => f.key !== 'SP' && f.key !== 'C') : [];
  const finfo = def.map((f) => ({ key: f.key, pos: f.model.root.position.clone(), speed: fielderSpeed(f.data), react: 0.2 }));
  const traj = chooseTrajectory(hr ? ['hr'] : plan.kinds, clamp(plan.quality ?? 0.5, 0, 1), contactPt, finfo.length ? finfo : [{ key: 'CF', pos: new THREE.Vector3(0, 0, 91), speed: 7, react: 0.3 }]);
  const pr = predict(contactPt, traj.vel);
  // Outfielders get the same slow first read on gappers/triples as in real games.
  const pd = { 1: 0, 2: 0.9, 3: 6 }[plan.bases] || 0;
  let chaser = null, best = Infinity;
  for (const f of def) {
    const react = 0.25 + (OUTFIELD.includes(f.key) && !plan.robbed ? pd : 0);
    const ic = intercept(f.model.root.position, fielderSpeed(f.data), react, pr.samples);
    const tt = ic.s.t - ic.margin;
    if (tt < best) { best = tt; chaser = { f, ic }; }
  }
  if (fielded == null) {
    // Same call a real game makes: caught in the air, or fielded in time to beat the batter to first.
    if (hr) fielded = false;
    else if (plan.robbed) fielded = true;
    else if (!chaser) fielded = false;
    else if (chaser.ic.air && !chaser.ic.late) fielded = true;
    else if (!OUTFIELD.includes(chaser.f.key) && !chaser.ic.late) {
      const s = chaser.ic.s;
      const tThrow = 0.55 + Math.hypot(s.x - BASES[1].x, s.z - BASES[1].z) / throwSpeed(chaser.f.data);
      fielded = s.t + tThrow < 0.35 + BASE_LEN / runnerSpeed(batter);
    } else fielded = false;
  }
  const b = { pos: m.ball.position.copy(contactPt), vel: traj.vel.clone(), rolling: false, landed: false };
  m.batterModel.setBat(true);
  m.setCam('broadcastBall', false);
  m.trail.reset();
  m.phase = 'inplay';
  const tmp = new THREE.Vector3();
  let t = 0, caught = false, caughtAt = 0;
  const spot = chaser ? new THREE.Vector3(chaser.ic.s.x, 0, chaser.ic.s.z) : null;
  const speed = chaser ? fielderSpeed(chaser.f.data) * (fielded ? 1.2 : 0.55) : 0;
  while (t < 7) {
    await m.sleep(0);
    const dt = m.lastDt;
    t += dt;
    if (!caught) {
      for (let k = 0; k < 4; k++) stepBall(b, dt / 4);
      if (!b.stopped) m.trail.push(m.ball.position);
    }
    if (chaser && !caught) {
      const fm = chaser.f.model, p = fm.root.position;
      const goal = fielded && b.landed ? b.pos : spot;
      const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz);
      if (d > 0.4 && t > 0.2) {
        const step = Math.min(d, speed * dt);
        p.x += (dx / d) * step; p.z += (dz / d) * step;
        fm.faceTowards(goal.x, goal.z);
        fm.speed = speed;
        if (fm.state !== 'run') fm.setState('run');
      } else if (fm.state === 'run') { fm.setState('ready'); fm.faceTowards(b.pos.x, b.pos.z); }
      if (fielded && b.pos.y < 2.4 && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < 1.4) {
        caught = true;
        caughtAt = t;
        sound.pop();
        fm.setState(b.landed ? 'ready' : 'catchHigh');
      }
    }
    if (caught) {
      m.ball.position.copy(chaser.f.model.handWorld('l', tmp));
      if (t - caughtAt > 0.9) break;
    }
    if (hr && b.overWall && b.landed && t > 2.4) break;
    if (!fielded && !hr && (b.stopped || t > 4.5)) break;
  }
  m.trail.reset();
  // A fielded ball that somehow never got reached still counts as picked up.
  return fielded;
}

async function hittingDrill(m) {
  buildMachine(m);
  const st = { pitches: 0, hits: 0, fielded: 0, hr: 0 };
  let note = '';
  const show = (n = note) => {
    note = n;
    m.hud.setDrillStats(`<b>${st.hits}</b> hits · <b>${st.fielded}</b> fielded · ${GEMS} <b>+${m.drillGems}</b>${note ? `<br>${note}` : ''}`);
  };
  show();
  const batter0 = m.currentBatter();
  m.hud.showPlay('BATTING CAGE', `${playerName(batter0)} vs game-speed pitching · +5 diamonds per hit`, '#ffd84d', 2600);
  await m.sleep(1.5);
  while (true) {
    resetState(m);
    m.setupField();
    m.pitcherModel.root.visible = false; // the machine does the pitching
    matchupLabel(m, 'pitcher', 'Pitching Machine', `~${m.drillInfo.mph || 92} MPH · game speed`);
    const batter = m.currentBatter(), pitcher = m.currentPitcher();
    const res = await m.aiPitch(batter, pitcher);
    m.hud.hideTiming();
    st.pitches++;
    if (res.kind === 'inplay') {
      const hr = res.plan.type === 'HR';
      // No running in the cage: watch where it goes. Hit or out is judged like a real game
      // (caught in the air, or fielded in time to beat your batter to first).
      const fielded = await battedBall(m, batter, res.plan);
      if (fielded) {
        st.fielded++;
        m.hud.showPlay('OUT', 'The defense made the play', '#ff8a8a', 1500);
      } else {
        st.hits++;
        if (hr) st.hr++;
        reward(m, 5);
        m.hud.showPlay('HIT!', '+5 diamonds', '#3dff7a', 1500);
        sound.success();
      }
    }
    show('');
    await countdown(m, 3, 'Next pitch', show);
  }
}

// ---------------- Pitching: face your whole lineup ----------------
async function pitchingDrill(m) {
  const st = { batters: 0, ks: 0, walks: 0, inplay: 0 };
  let note = '';
  const show = (n = note) => {
    note = n;
    m.hud.setDrillStats(`<b>${st.ks}</b> K · ${st.batters} batters · ${GEMS} <b>+${m.drillGems}</b><br><small>Count ${m.gs.balls}-${m.gs.strikes}${note ? ` · ${note}` : ''}</small>`);
  };
  m.hud.showPlay('BULLPEN SESSION', `${playerName(m.currentPitcher())} · +3 diamonds per strikeout`, '#ffd84d', 2600);
  await m.sleep(1.5);
  while (true) {
    resetState(m);
    m.setupField();
    const batter = m.currentBatter(), pitcher = m.currentPitcher();
    st.batters++;
    show(`#${batter.num} ${batter.last} up`);
    let done = false;
    while (!done) {
      const res = await m.userPitch(batter, pitcher);
      const gs = m.gs;
      if (res.kind === 'ball') {
        gs.balls++;
        if (gs.balls >= 4) {
          st.walks++;
          umpire('Ball four');
          m.hud.showPlay('WALK', `${batter.last} takes his base`, '#7fd3ff', 1400);
          done = true;
        }
      } else if (res.kind === 'strike') {
        gs.strikes++;
        if (gs.strikes >= 3) {
          st.ks++;
          reward(m, 3);
          umpire("Strike three! You're out!");
          m.ump.setState('strikeCall');
          m.batterModel.setState('dejected');
          m.hud.showPlay('STRIKEOUT!', '+3 diamonds', '#3dff7a', 1500);
          sound.success();
          done = true;
        }
      } else if (res.kind === 'foul') {
        if (gs.strikes < 2) gs.strikes++;
      } else if (res.kind === 'inplay') {
        st.inplay++;
        await battedBall(m, batter, res.plan, { fielded: false, fielders: false });
        m.hud.showPlay('PUT IN PLAY', 'No fielding today: next batter', '#ffb36b', 1400);
        done = true;
      }
      show();
      await m.sleep(done ? 1.6 : 0.35);
    }
    m.gs.batIdx.away++;
  }
}

// ---------------- Infield: the coach hits grounders ----------------
function grounderTo(key, from) {
  let tx, tz;
  if (key === 'SP') { tx = rand(-1.4, 1.4); tz = 16.5; }
  else {
    const [x, z] = DEF_SPOTS[key];
    // A few steps either side so it's not always right at him.
    const side = new THREE.Vector2(z, -x).normalize().multiplyScalar(rand(-3, 3));
    tx = x + side.x; tz = z + side.y;
  }
  const ang = Math.atan2(tx - from.x, tz - from.z);
  const sp = key === 'SP' ? rand(17, 21) : rand(23, 30);
  const la = (rand(-5, 1) * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(ang) * Math.cos(la) * sp, Math.sin(la) * sp, Math.cos(ang) * Math.cos(la) * sp);
}

// A bucket of balls beside home plate for the coach's fungoes.
function buildBucket(m) {
  const g = new THREE.Group();
  const pail = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.21, 0.5, 18, 1, true), new THREE.MeshStandardMaterial({ color: '#e8742a', roughness: 0.6, side: THREE.DoubleSide }));
  pail.position.y = 0.25;
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.21, 18), new THREE.MeshStandardMaterial({ color: '#b5531a' }));
  bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.01;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.015, 6, 24), new THREE.MeshStandardMaterial({ color: '#c9c9c9', metalness: 0.6 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.5;
  g.add(pail, bottom, rim);
  const ballMat = new THREE.MeshStandardMaterial({ color: '#f5f2e8', roughness: 0.5 });
  for (let i = 0; i < 14; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), ballMat);
    const a = Math.random() * Math.PI * 2, r = Math.random() * 0.17;
    b.position.set(Math.cos(a) * r, 0.43 + Math.random() * 0.1, Math.sin(a) * r);
    g.add(b);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.position.set(1.8, 0, -0.9);
  m.group.add(g);
  m.bucket = g;
}

// The coach reaches into the bucket, tosses the ball up to himself and swings.
async function fungo(m, coachModel) {
  const cm = coachModel || m.batterModel;
  m.setCam('broadcastWide', true);
  m.ball.visible = true;
  const tmp = new THREE.Vector3();
  const bucketTop = new THREE.Vector3(1.8, 0.55, -0.9);
  // Grab a ball.
  let t = 0;
  while (t < 0.7) {
    await m.sleep(0);
    t += m.lastDt;
    const k = Math.min(1, t / 0.7);
    m.ball.position.lerpVectors(bucketTop, cm.handWorld('l', tmp), k);
  }
  // Self-toss: up in front of the plate, then swing as it drops.
  const start = cm.handWorld('l', new THREE.Vector3());
  const top = new THREE.Vector3(cm.root.position.x * 0.35, 1.9, 0.35);
  t = 0;
  let swung = false;
  while (t < 0.75) {
    await m.sleep(0);
    t += m.lastDt;
    const k = Math.min(1, t / 0.75);
    m.ball.position.set(start.x + (top.x - start.x) * k, start.y + (top.y - start.y) * k + 1.0 * 4 * k * (1 - k), start.z + (top.z - start.z) * k);
    if (!swung && t > 0.5) {
      swung = true;
      cm.setState('swing');
      cm.swingT = 0;
      m.swingAnim = { m: cm, t: 0, dur: 0.32 };
      sound.whoosh();
    }
  }
}

// Outfield drill: the coach (in the catcher's slot) steps in to hit from the plate.
function placeCoachAtPlate(m) {
  const cm = m.models.home.get(m.drillInfo.coachId);
  if (!cm) return null;
  cm.root.position.set(0.95, 0, 0.12);
  cm.yaw = cm.targetYaw = -Math.PI / 2;
  cm.setBat(true);
  cm.setHeadwear(true);
  cm.setState('batStance');
  m.batterModel.root.visible = false; // the stand-in runner stays unseen
  return cm;
}

async function infieldDrill(m) {
  // mode 'first': plays to first (+7 per out). mode 'dp': the assistant coach is on first,
  // turn the double play (+12 per double play).
  const dp = m.drillInfo.mode === 'dp';
  const asst = m.drillInfo.assistantId;
  const st = { reps: 0, outs: 0, dps: 0 };
  const show = () => m.hud.setDrillStats(dp
    ? `<b>${st.dps}</b> double plays on <b>${st.reps}</b> grounders · ${GEMS} <b>+${m.drillGems}</b><br><small>+12 per double play</small>`
    : `<b>${st.outs}</b> outs on <b>${st.reps}</b> grounders · ${GEMS} <b>+${m.drillGems}</b><br><small>+7 per play to first</small>`);
  show();
  m.hud.showPlay(dp ? 'DOUBLE PLAY DRILL' : 'PLAY TO FIRST', dp ? 'Runner on first: get the force at second (2), then throw to first (1)' : 'The coach hits grounders: field it and beat him to first', '#ffd84d', 2800);
  await m.sleep(1.5);
  while (true) {
    resetState(m, dp ? [asst, null, null] : [null, null, null]);
    m.setupField();
    const coach = m.currentBatter(), pitcher = m.currentPitcher();
    matchupLabel(m, 'batter', 'Head Coach', 'Fungo grounders');
    matchupLabel(m, 'pitcher', null);
    await fungo(m);
    const key = weighted({ SS: 30, '2B': 30, '3B': 30, SP: 5, '1B': 5 });
    const from = new THREE.Vector3(m.batterModel.root.position.x * 0.35, 0.95, 0.35);
    // The fielder it's hit to makes the play (nobody cuts it off).
    const plan = { type: '1B', bases: 1, kind: 'ground', quality: 0.5, vel: grounderTo(key, from), chaserKey: key };
    await m.ballInPlay(coach, pitcher, plan);
    st.reps++;
    const outs = m.gs.outs;
    if (dp) {
      if (outs >= 2) {
        st.dps++;
        reward(m, 12);
        m.hud.showPlay('DOUBLE PLAY!', '+12 diamonds', '#3dff7a', 1500);
        sound.success();
        await m.sleep(1.2);
      } else if (outs === 1) m.hud.flash('Only one out — turn two for +12', '#ffb36b');
    } else if (outs > 0) {
      st.outs++;
      reward(m, 7);
      m.hud.flash('+7 diamonds', '#4dd8ff');
    }
    show();
    await m.sleep(1.2);
  }
}

// ---------------- Outfield: fungo flies and a runner tagging from third ----------------
function flyBall(from) {
  for (let i = 0; i < 40; i++) {
    const v = makeTrajectory('fly', from);
    const pr = predict(from, v);
    const d = Math.hypot(pr.landPos.x, pr.landPos.z);
    if (!pr.overWall && d > 58 && d < 96) return v;
  }
  return makeTrajectory('fly', from);
}

async function outfieldDrill(m) {
  const runnerId = m.drillInfo.runnerId;
  const st = { reps: 0, catches: 0, homeOuts: 0 };
  const show = () => m.hud.setDrillStats(`<b>${st.catches}</b> catches · <b>${st.homeOuts}</b> out at home · ${GEMS} <b>+${m.drillGems}</b><br><small>${st.reps} fly balls · +1 per catch, +4 more per runner thrown out</small>`);
  show();
  m.hud.showPlay('OUTFIELD PRACTICE', 'Catch the fly, then throw HOME (4): he tags from third', '#ffd84d', 2800);
  await m.sleep(1.5);
  while (true) {
    resetState(m, [null, null, runnerId]);
    m.setupField();
    const coach = m.currentBatter(), pitcher = m.currentPitcher();
    matchupLabel(m, 'batter', 'Head Coach', 'Fungo fly balls');
    matchupLabel(m, 'pitcher', null);
    const cm = placeCoachAtPlate(m);
    await fungo(m, cm);
    cm?.setBat(false);
    const from = new THREE.Vector3(m.batterModel.root.position.x * 0.35, 0.95, 0.35);
    let runnerOut = false;
    // No dice rolls: he tags and goes, committed. A quick, on-target throw home gets him; a slow one doesn't.
    m.drillHooks = {
      // He tags up on every catch and goes, no matter what: beat him with your throw.
      onStart: (play) => { for (const r of play.runners) if (r.data.id === runnerId) r.tagUp = true; },
      onOut: (r) => { if (r.data.id === runnerId) runnerOut = true; },
    };
    await m.ballInPlay(coach, pitcher, { type: '1B', bases: 1, kind: 'fly', quality: 0.5, vel: flyBall(from) });
    m.drillHooks = null;
    st.reps++;
    const res = m.lastPlayRes || {};
    if (res.flyCaught) { st.catches++; reward(m, 1); }
    if (runnerOut) {
      st.homeOuts++;
      reward(m, 4);
      m.hud.showPlay('OUT AT HOME!', 'Great throw · +4 diamonds', '#3dff7a', 1600);
      sound.success();
      await m.sleep(1.6);
    }
    show();
    await m.sleep(1.0);
  }
}
