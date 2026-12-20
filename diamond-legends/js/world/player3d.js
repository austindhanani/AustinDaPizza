// Procedurally built, procedurally animated baseball player.
import * as THREE from '../../vendor/three.module.min.js';
import { jerseyTexture, logoTexture, coachShirtTexture } from './textures.js';
import { lerp, clamp } from '../util.js';

const G = {
  thigh: new THREE.CapsuleGeometry(0.092, 0.28, 4, 10),
  shinUpper: new THREE.CapsuleGeometry(0.078, 0.14, 4, 10),
  sock: new THREE.CapsuleGeometry(0.062, 0.2, 4, 10),
  foot: new THREE.BoxGeometry(0.12, 0.09, 0.28),
  hips: new THREE.CylinderGeometry(0.19, 0.18, 0.22, 14),
  torso: new THREE.CylinderGeometry(0.235, 0.19, 0.52, 18, 1, false, -Math.PI / 2),
  belt: new THREE.CylinderGeometry(0.193, 0.193, 0.05, 14),
  neck: new THREE.CylinderGeometry(0.058, 0.068, 0.1, 8),
  head: new THREE.SphereGeometry(0.112, 18, 14),
  eye: new THREE.SphereGeometry(0.014, 6, 6),
  nose: new THREE.SphereGeometry(0.02, 6, 6),
  capDome: new THREE.SphereGeometry(0.12, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  brim: new THREE.CylinderGeometry(0.1, 0.1, 0.012, 14, 1, false, -Math.PI / 2, Math.PI),
  helmet: new THREE.SphereGeometry(0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
  flap: new THREE.SphereGeometry(0.06, 10, 8),
  hair: new THREE.SphereGeometry(0.116, 12, 8, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.4),
  beard: new THREE.SphereGeometry(0.108, 12, 8, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.55, Math.PI * 0.3),
  upperArm: new THREE.CapsuleGeometry(0.068, 0.2, 4, 10),
  forearm: new THREE.CapsuleGeometry(0.053, 0.2, 4, 10),
  hand: new THREE.SphereGeometry(0.052, 10, 8),
  glove: new THREE.SphereGeometry(0.085, 12, 10),
  bat: new THREE.CylinderGeometry(0.034, 0.014, 0.86, 12),
  batKnob: new THREE.CylinderGeometry(0.022, 0.022, 0.02, 10),
  mask: new THREE.TorusGeometry(0.1, 0.012, 6, 14, Math.PI),
  pad: new THREE.BoxGeometry(0.34, 0.36, 0.08),
  shadow: new THREE.CircleGeometry(0.42, 20),
  chest: new THREE.SphereGeometry(0.235, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  delt: new THREE.SphereGeometry(0.082, 12, 10),
};
G.bat.translate(0, 0.43 + 0.02, 0);
G.glove.scale(1, 1.15, 0.55);

const matCache = new Map();
function m(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0, ...opts }));
  return matCache.get(key);
}
const BLACK = m('#16181c');
const GLOVE = m('#7a4a22', { roughness: 0.6 });
const BAT = m('#c8955a', { roughness: 0.45 });
const BLOB = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.28, depthWrite: false });

const logoCache = new Map();
function capLogo(team) {
  if (!logoCache.has(team.id)) logoCache.set(team.id, logoTexture(team, 128, { text: false }));
  return logoCache.get(team.id);
}

const POSE_KEYS = ['pelvisY', 'pelvisRotY', 'pelvisRotX', 'spineX', 'spineY', 'spineZ', 'headX', 'headY',
  'lShX', 'lShY', 'lShZ', 'lElX', 'rShX', 'rShY', 'rShZ', 'rElX', 'lHipX', 'lHipZ', 'lKnX', 'rHipX', 'rHipZ', 'rKnX'];
const zeroPose = () => Object.fromEntries(POSE_KEYS.map((k) => [k, 0]));

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const DOWN = new THREE.Vector3(0, -1, 0);

export class Player3D {
  // kit: { jersey, pants, cap, socks, helmet, trim }, role: 'fielder' | 'batter' | 'umpire' | 'catcher'
  constructor(team, kit, info = {}) {
    this.team = team;
    this.info = info;
    this.root = new THREE.Group();
    this.state = 'stand';
    this.stateT = 0;
    this.prevPose = null;
    this.blend = 1;
    this.phase = Math.random() * 6;
    this.speed = 0;
    this.yaw = 0;
    this.targetYaw = 0;
    this.ik = { left: null, right: null };
    this.swingT = -1;
    this.lefty = false;
    this.build(team, kit, info);
    if (info.lefty) this.setMirror(true);
  }

  build(team, kit, info) {
    const s = info.build || 1;
    const skin = m(info.skin || '#e0ac7e', { roughness: 0.6 });
    const pants = m(kit.pants);
    const socks = m(kit.socks);
    const jerseyMat = info.plainJersey
      ? m(kit.jersey)
      : info.coachShirt ? new THREE.MeshStandardMaterial({ map: coachShirtTexture(team), roughness: 0.85 })
      : new THREE.MeshStandardMaterial({ map: jerseyTexture(team, kit, info.num ?? 0, team.uniform?.pattern, info.name), roughness: 0.75 });
    this.jerseyMap = jerseyMat.map || null;
    const sleeve = m(team.uniform?.pattern === 'raglan' ? kit.trim : kit.jersey);
    const add = (parent, geo, mat, x = 0, y = 0, z = 0, shadow = true) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = shadow;
      parent.add(mesh);
      return mesh;
    };
    const body = new THREE.Group();
    body.scale.set(s, 1, s);
    this.root.add(body);
    this.body = body;

    const blob = new THREE.Mesh(G.shadow, BLOB);
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.025;
    this.root.add(blob);

    const pelvis = new THREE.Group();
    pelvis.position.y = 0.98;
    body.add(pelvis);
    add(pelvis, G.hips, pants, 0, 0.02, 0).scale.z = 0.75;
    const legs = {};
    for (const side of ['l', 'r']) {
      const sx = side === 'l' ? 1 : -1;
      const hip = new THREE.Group();
      hip.position.set(0.1 * sx, -0.04, 0);
      pelvis.add(hip);
      add(hip, G.thigh, pants, 0, -0.2, 0);
      const knee = new THREE.Group();
      knee.position.y = -0.44;
      hip.add(knee);
      add(knee, G.shinUpper, pants, 0, -0.08, 0);
      add(knee, G.sock, socks, 0, -0.27, 0);
      const foot = add(knee, G.foot, BLACK, 0, -0.47, 0.06);
      foot.castShadow = true;
      legs[side] = { hip, knee };
    }
    const spine = new THREE.Group();
    spine.position.y = 0.1;
    pelvis.add(spine);
    const torso = add(spine, G.torso, jerseyMat, 0, 0.27, 0);
    torso.scale.z = 0.72;
    add(spine, G.chest, sleeve, 0, 0.525, 0).scale.set(1, 0.32, 0.72);
    add(spine, G.delt, sleeve, 0.255, 0.465, 0);
    add(spine, G.delt, sleeve, -0.255, 0.465, 0);
    add(spine, G.belt, BLACK, 0, 0.0, 0).scale.z = 0.75;
    const neck = new THREE.Group();
    neck.position.y = 0.56;
    spine.add(neck);
    add(neck, G.neck, skin, 0, 0.03, 0);
    const head = new THREE.Group();
    head.position.y = 0.1;
    neck.add(head);
    add(head, G.head, skin, 0, 0.06, 0).scale.set(0.95, 1.1, 1);
    add(head, G.eye, BLACK, 0.04, 0.08, 0.098, false);
    add(head, G.eye, BLACK, -0.04, 0.08, 0.098, false);
    add(head, G.nose, skin, 0, 0.05, 0.11, false);
    add(head, G.hair, m(info.hair || '#2a1a0e'), 0, 0.055, -0.004, false);
    if (info.beard) add(head, G.beard, m(info.hair || '#2a1a0e'), 0, 0.055, 0.004, false);
    // Headwear group so it can swap between cap and helmet.
    this.capGroup = new THREE.Group();
    head.add(this.capGroup);
    const capMat = m(kit.cap);
    add(this.capGroup, G.capDome, capMat, 0, 0.1, 0);
    const brim = add(this.capGroup, G.brim, capMat, 0, 0.1, 0.07);
    brim.rotation.x = 0.12;
    if (!info.plainJersey) {
      const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), new THREE.MeshBasicMaterial({ map: capLogo(team), transparent: true }));
      logo.position.set(0, 0.165, 0.098);
      logo.rotation.x = -0.45;
      this.capGroup.add(logo);
    }
    this.helmetGroup = new THREE.Group();
    head.add(this.helmetGroup);
    const helmMat = m(kit.helmet || kit.cap, { roughness: 0.25, metalness: 0.1 });
    add(this.helmetGroup, G.helmet, helmMat, 0, 0.07, -0.005);
    const hbrim = add(this.helmetGroup, G.brim, helmMat, 0, 0.085, 0.08);
    hbrim.rotation.x = 0.15;
    hbrim.scale.set(1.05, 1, 0.8);
    add(this.helmetGroup, G.flap, helmMat, 0.1, 0.03, -0.01).scale.set(0.6, 1, 1);
    this.helmetGroup.visible = false;
    if (info.mask) {
      const mask = add(head, G.mask, m('#22252b', { metalness: 0.5, roughness: 0.4 }), 0, 0.05, 0.11);
      mask.rotation.z = Math.PI;
      mask.scale.set(1, 1.2, 1);
      add(spine, G.pad, m(info.padColor || kit.cap), 0, 0.28, 0.14);
    }

    const arms = {};
    for (const side of ['l', 'r']) {
      const sx = side === 'l' ? 1 : -1;
      const sh = new THREE.Group();
      sh.position.set(0.275 * sx, 0.46, 0);
      spine.add(sh);
      add(sh, G.upperArm, sleeve, 0, -0.14, 0);
      const el = new THREE.Group();
      el.position.y = -0.29;
      sh.add(el);
      add(el, G.forearm, info.longSleeve ? sleeve : skin, 0, -0.13, 0);
      const hand = new THREE.Group();
      hand.position.y = -0.28;
      el.add(hand);
      add(hand, G.hand, skin);
      arms[side] = { sh, el, hand };
    }
    // Glove on the non-throwing hand (left for right-handers; mirroring handles lefties).
    this.glove = add(arms.l.hand, G.glove, GLOVE, 0.02, -0.05, 0.04);
    this.glove.visible = info.glove !== false;

    // Bat is held by a pivot in torso space; hands follow via IK.
    this.batPivot = new THREE.Group();
    spine.add(this.batPivot);
    const bat = add(this.batPivot, G.bat, BAT);
    add(this.batPivot, G.batKnob, BAT, 0, 0.01, 0);
    this.bat = bat;
    this.batPivot.visible = false;

    this.j = { pelvis, spine, neck, head, arms, legs };
    this.upperLen = 0.29;
    this.foreLen = 0.28;
  }

  setHeadwear(helmet) {
    this.helmetGroup.visible = helmet;
    this.capGroup.visible = !helmet;
  }

  setBat(on) {
    this.batPivot.visible = on;
    if (on) this.glove.visible = false;
    else this.glove.visible = this.info.glove !== false;
  }

  setState(state, reset = true) {
    if (this.state === state && !reset) return;
    if (this.state !== state) {
      this.prevPose = this.currentPose ? { ...this.currentPose } : null;
      this.blend = 0;
    }
    this.state = state;
    this.stateT = 0;
  }

  get position() { return this.root.position; }

  faceTowards(x, z, instant = false) {
    const dx = x - this.root.position.x, dz = z - this.root.position.z;
    if (dx * dx + dz * dz < 1e-6) return;
    this.targetYaw = Math.atan2(dx, dz);
    if (instant) this.yaw = this.targetYaw;
  }

  handWorld(side, out = new THREE.Vector3()) {
    return this.j.arms[side].hand.getWorldPosition(out);
  }

  // Mirror the whole body for left-handed batting/throwing.
  setMirror(on) {
    if (this.lefty === on) return;
    this.lefty = on;
    this.body.scale.x = Math.abs(this.body.scale.x) * (on ? -1 : 1);
    if (this.jerseyMap) {
      this.jerseyMap.wrapS = THREE.RepeatWrapping;
      this.jerseyMap.repeat.x = on ? -1 : 1;
      this.jerseyMap.offset.x = on ? 0.5 : 0;
      this.jerseyMap.needsUpdate = true;
    }
  }
  gloveWorld(out = new THREE.Vector3()) {
    return this.glove.getWorldPosition(out);
  }
  throwHandWorld(out) { return this.handWorld('r', out); }

  pose() {
    const p = zeroPose();
    const t = this.stateT;
    p.lShZ = 0.12; p.rShZ = -0.12; p.lElX = -0.25; p.rElX = -0.25;
    switch (this.state) {
      case 'stand': {
        const br = Math.sin(t * 1.6 + this.phase) * 0.02;
        p.spineX = 0.02 + br; p.headX = -br;
        break;
      }
      case 'ready': {
        const sway = Math.sin(t * 2 + this.phase) * 0.04;
        p.pelvisY = -0.14; p.spineX = 0.45; p.headX = -0.35;
        p.lHipX = -0.55; p.rHipX = -0.55; p.lKnX = 0.9; p.rKnX = 0.9; p.lHipZ = 0.18; p.rHipZ = -0.18;
        p.lShX = -0.9 + sway; p.rShX = -0.9 - sway; p.lElX = -0.6; p.rElX = -0.6; p.lShZ = 0.25; p.rShZ = -0.25;
        break;
      }
      case 'run': {
        const ph = this.phase;
        const amp = clamp(this.speed / 7, 0.35, 1);
        const s = Math.sin(ph);
        p.pelvisY = Math.abs(Math.cos(ph)) * 0.06 * amp - 0.04;
        p.spineX = 0.18 + 0.1 * amp;
        p.headX = -0.15;
        p.lHipX = -s * 0.95 * amp; p.rHipX = s * 0.95 * amp;
        p.lKnX = 0.25 + Math.max(0, Math.cos(ph)) * 1.4 * amp;
        p.rKnX = 0.25 + Math.max(0, -Math.cos(ph)) * 1.4 * amp;
        p.lShX = s * 0.9 * amp; p.rShX = -s * 0.9 * amp;
        p.lElX = -1.4; p.rElX = -1.4;
        p.spineY = s * 0.12 * amp;
        break;
      }
      case 'bunt': {
        // Squared around to bunt: chest to the pitcher, knees bent.
        p.pelvisY = -0.16; p.lHipX = -0.45; p.rHipX = -0.35; p.lKnX = 0.75; p.rKnX = 0.75;
        p.lHipZ = 0.25; p.rHipZ = -0.25; p.pelvisRotY = 0.9;
        p.spineX = 0.3; p.spineY = 0.5; p.headY = 0.2; p.headX = -0.15;
        break;
      }
      case 'batStance': {
        const w = Math.sin(t * 3) * 0.03;
        p.pelvisY = -0.07; p.lHipX = -0.2; p.rHipX = -0.15; p.lKnX = 0.35; p.rKnX = 0.4;
        p.lHipZ = 0.22; p.rHipZ = -0.22;
        p.spineX = 0.22; p.spineY = -0.25 + w; p.headY = 1.15; p.headX = -0.1;
        break;
      }
      case 'swing': {
        const k = clamp(this.swingT, 0, 1);
        p.pelvisY = -0.07; p.lKnX = 0.25; p.rKnX = 0.5 + k * 0.3; p.lHipZ = 0.22; p.rHipZ = -0.22;
        p.lHipX = -0.25; p.rHipX = -0.1 + k * 0.2;
        p.pelvisRotY = lerp(-0.1, 0.9, smoothstep(0.1, 0.6, k));
        p.spineX = 0.22; p.spineY = lerp(-0.3, 0.7, smoothstep(0.05, 0.75, k));
        p.headY = lerp(1.15, 0.4, k);
        break;
      }
      case 'pitch': {
        const k = clamp(t / this.pitchDur, 0, 1);
        pitchPose(p, k);
        break;
      }
      case 'throw': {
        const k = clamp(t / 0.55, 0, 1);
        throwPose(p, k);
        break;
      }
      case 'catcher': {
        p.pelvisY = -0.52; p.lHipX = -1.5; p.rHipX = -1.5; p.lKnX = 2.3; p.rKnX = 2.3; p.lHipZ = 0.45; p.rHipZ = -0.45;
        p.spineX = 0.25; p.headX = -0.2;
        p.rShX = -0.4; p.rElX = -1.2; p.rShZ = -0.3;
        p.lShX = -1.2; p.lElX = -0.6; p.lShZ = 0.3;
        break;
      }
      case 'umpire': {
        p.pelvisY = -0.25; p.lHipX = -0.6; p.rHipX = -0.6; p.lKnX = 1.0; p.rKnX = 1.0; p.lHipZ = 0.25; p.rHipZ = -0.25;
        p.spineX = 0.6; p.headX = -0.5;
        p.lShX = -0.6; p.rShX = -0.6; p.lElX = -0.9; p.rElX = -0.9;
        break;
      }
      case 'strikeCall': {
        p.spineX = 0.1; p.rShX = -0.4; p.rShZ = -1.4; p.rElX = -1.8 * clamp(t * 4, 0, 1);
        p.lShX = -0.3;
        break;
      }
      case 'safeCall': {
        const a = clamp(t * 5, 0, 1);
        p.lShZ = 1.5 * a; p.rShZ = -1.5 * a; p.lElX = -0.1; p.rElX = -0.1; p.spineX = 0.15;
        break;
      }
      case 'catchHigh': {
        p.lShX = -2.6; p.lShZ = 0.2; p.lElX = -0.3; p.rShX = -2.2; p.rElX = -0.5; p.headX = -0.6; p.spineX = -0.1;
        break;
      }
      case 'celebrate': {
        const j = Math.abs(Math.sin(t * 7 + this.phase));
        p.pelvisY = j * 0.12; p.lShX = -2.9; p.rShX = -2.9; p.lShZ = 0.4; p.rShZ = -0.4; p.lElX = -0.3; p.rElX = -0.3;
        p.lKnX = j * 0.6; p.rKnX = j * 0.6; p.headX = -0.3;
        break;
      }
      case 'dejected': {
        p.spineX = 0.4; p.headX = 0.5; p.lShX = 0.1; p.rShX = 0.1;
        break;
      }
      case 'lead': { // runner leading off
        p.pelvisY = -0.12; p.spineX = 0.4; p.lHipX = -0.3; p.rHipX = -0.3; p.lKnX = 0.6; p.rKnX = 0.6; p.lHipZ = 0.3; p.rHipZ = -0.3;
        p.lShX = -0.4; p.rShX = -0.4; p.lElX = -0.8; p.rElX = -0.8; p.headY = -1.0;
        break;
      }
    }
    return p;
  }

  update(dt) {
    this.stateT += dt;
    if (this.state === 'run') this.phase += dt * (5 + this.speed * 1.05);
    this.blend = Math.min(1, this.blend + dt / 0.14);
    // Smooth yaw.
    let dy = this.targetYaw - this.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.yaw += dy * Math.min(1, dt * 12);
    this.root.rotation.y = this.yaw;

    let p = this.pose();
    if (this.prevPose && this.blend < 1) {
      const b = smoothstep(0, 1, this.blend);
      for (const k of POSE_KEYS) p[k] = lerp(this.prevPose[k], p[k], b);
    }
    this.currentPose = p;
    const { pelvis, spine, head, arms, legs } = this.j;
    pelvis.position.y = 0.98 + p.pelvisY;
    pelvis.rotation.set(p.pelvisRotX, p.pelvisRotY, 0);
    spine.rotation.set(p.spineX, p.spineY, p.spineZ);
    head.rotation.set(p.headX, p.headY, 0);
    arms.l.sh.rotation.set(p.lShX, p.lShY, p.lShZ);
    arms.l.el.rotation.set(p.lElX, 0, 0);
    arms.r.sh.rotation.set(p.rShX, p.rShY, p.rShZ);
    arms.r.el.rotation.set(p.rElX, 0, 0);
    legs.l.hip.rotation.set(p.lHipX, 0, p.lHipZ);
    legs.l.knee.rotation.set(p.lKnX, 0, 0);
    legs.r.hip.rotation.set(p.rHipX, 0, p.rHipZ);
    legs.r.knee.rotation.set(p.rKnX, 0, 0);

    if (this.state === 'batStance' || this.state === 'swing' || this.state === 'bunt') this.updateBat();
    this.root.updateMatrixWorld(true);
    if (this.batPivot.visible) {
      // Top hand at the knob end, bottom hand just below it.
      const top = this.batPivot.localToWorld(_v3.set(0, 0.1, 0));
      const bottom = this.batPivot.localToWorld(_v4.set(0, 0.03, 0));
      this.solveArm('r', top, this.batPivot.localToWorld(new THREE.Vector3(-0.4, -0.3, -0.3)));
      this.solveArm('l', bottom, this.batPivot.localToWorld(new THREE.Vector3(0.4, -0.3, -0.2)));
    } else {
      if (this.ik.left) this.solveArm('l', this.ik.left, null);
      if (this.ik.right) this.solveArm('r', this.ik.right, null);
    }
  }

  // Bat pivot keyframes in spine space for stance -> load -> contact -> finish.
  updateBat() {
    if (this.state === 'bunt') {
      // Bat held level out over the plate.
      this.batPivot.position.set(0.12, 0.4, 0.36);
      this.batPivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _v1.set(-1, 0.1, 0.15).normalize());
      return;
    }
    const k = this.state === 'swing' ? clamp(this.swingT, 0, 1) : 0;
    const keys = [
      { t: 0, p: [-0.16, 0.52, -0.08], d: [0.12, 0.85, -0.5] },
      { t: 0.2, p: [-0.2, 0.5, -0.14], d: [0.05, 0.7, -0.75] },
      { t: 0.45, p: [-0.02, 0.3, 0.3], d: [0.15, -0.02, 1] },
      { t: 0.62, p: [0.22, 0.32, 0.3], d: [1, 0.05, 0.25] },
      { t: 1, p: [0.25, 0.55, 0.05], d: [0.2, 0.45, -0.9] },
    ];
    let a = keys[0], b = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i++) if (k >= keys[i].t && k <= keys[i + 1].t) { a = keys[i]; b = keys[i + 1]; break; }
    const f = b.t === a.t ? 0 : (k - a.t) / (b.t - a.t);
    this.batPivot.position.set(lerp(a.p[0], b.p[0], f), lerp(a.p[1], b.p[1], f), lerp(a.p[2], b.p[2], f));
    _v1.set(...a.d).normalize();
    _v2.set(...b.d).normalize();
    _q1.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _v1);
    _q2.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _v2);
    this.batPivot.quaternion.slerpQuaternions(_q1, _q2, f);
  }

  // Analytic two-bone IK. Works in world space, writes local quaternions.
  solveArm(side, target, pole) {
    const { sh, el } = this.j.arms[side];
    const S = sh.getWorldPosition(new THREE.Vector3());
    const L1 = this.upperLen, L2 = this.foreLen;
    const toT = _v1.subVectors(target, S);
    let d = toT.length();
    if (d < 1e-4) return;
    const dir = toT.clone().normalize();
    d = Math.min(d, (L1 + L2) * 0.999);
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const pv = pole ? pole.clone().sub(S) : new THREE.Vector3(0, -1, 0).add(_v2.set(0, 0, -0.3).applyQuaternion(this.root.quaternion));
    pv.sub(dir.clone().multiplyScalar(pv.dot(dir))).normalize();
    const E = S.clone().add(dir.clone().multiplyScalar(a)).add(pv.multiplyScalar(h));
    const T = S.clone().add(dir.clone().multiplyScalar(d));
    // Shoulder.
    const parentQ = sh.parent.getWorldQuaternion(new THREE.Quaternion());
    const wq = new THREE.Quaternion().setFromUnitVectors(DOWN, E.clone().sub(S).normalize());
    sh.quaternion.copy(parentQ.clone().invert().multiply(wq));
    sh.updateMatrixWorld(true);
    // Elbow.
    const shQ = sh.getWorldQuaternion(new THREE.Quaternion());
    const wq2 = new THREE.Quaternion().setFromUnitVectors(DOWN, T.clone().sub(E).normalize());
    el.quaternion.copy(shQ.invert().multiply(wq2));
    el.updateMatrixWorld(true);
  }

  dispose() {
    this.root.traverse((o) => {
      if (o.isMesh && o.material && o.material.map && !matCache.has(o.material)) {
        if (o.material.map.image instanceof HTMLCanvasElement && o.material !== BLOB) {
          // jersey textures are per player
          if (!o.material.map.isShared) o.material.map.dispose();
        }
      }
    });
  }
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Windup -> leg kick -> stride -> release (~0.68) -> follow-through.
function pitchPose(p, k) {
  const kick = smoothstep(0.05, 0.35, k) * (1 - smoothstep(0.4, 0.6, k));
  const stride = smoothstep(0.4, 0.62, k);
  const arm = smoothstep(0.42, 0.6, k);
  const release = smoothstep(0.6, 0.72, k);
  const follow = smoothstep(0.7, 1, k);
  p.pelvisRotY = lerp(-1.3 * smoothstep(0.02, 0.3, k), 0.35, release);
  p.spineY = lerp(0, -0.3, arm) * (1 - release) + release * 0.4;
  p.spineX = 0.05 + release * 0.55 - follow * 0.1;
  p.lHipX = -1.4 * kick - 0.7 * stride * (1 - follow * 0.3);
  p.lKnX = 1.7 * kick + 0.3 * stride;
  p.rKnX = 0.25 + stride * 0.4 + follow * 0.8;
  p.rHipX = stride * 0.5 + follow * 0.6;
  p.pelvisY = -0.06 * stride - 0.1 * follow;
  // Glove arm.
  p.lShX = lerp(-0.9, -1.3, arm) * (1 - release) + release * -0.3;
  p.lElX = -1.5 * (1 - release) - 0.6;
  p.lShZ = 0.2 + arm * 0.5 - release * 0.4;
  // Throwing arm: hands together, cock back, whip over the top.
  p.rShX = lerp(-0.9, 0.4, arm) * (1 - release) + release * lerp(-2.7, -0.7, follow);
  p.rShZ = lerp(-0.2, -1.5, arm) * (1 - release) - release * 0.2 + follow * 0.6;
  p.rElX = lerp(-1.6, -1.7, arm) * (1 - release) + release * lerp(-0.3, -0.5, follow);
  p.headY = lerp(1.3 * smoothstep(0.02, 0.3, k), 0, release);
}

function throwPose(p, k) {
  const back = smoothstep(0, 0.35, k);
  const rel = smoothstep(0.35, 0.55, k);
  const fol = smoothstep(0.55, 1, k);
  p.pelvisRotY = lerp(-0.8 * back, 0.3, rel);
  p.spineX = 0.1 + rel * 0.35;
  p.lHipX = -0.5 * back; p.lKnX = 0.3;
  p.rKnX = 0.3 + fol * 0.5; p.rHipX = rel * 0.3;
  p.lShX = -1.3 * back * (1 - rel) - 0.3; p.lShZ = 0.4; p.lElX = -0.5;
  p.rShX = lerp(0.3, -2.4, rel) * (back > 0 ? 1 : 0) + fol * 1.6;
  p.rShZ = -1.3 * back * (1 - rel) - 0.2;
  p.rElX = -1.5 * (1 - rel) - 0.3;
}
