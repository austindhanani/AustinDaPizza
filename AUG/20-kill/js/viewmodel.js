// First-person weapon view model with bob, sway, recoil, equip, reload, swing and draw animations.
import * as THREE from '../lib/three.module.min.js';
import { WEAPONS } from './data.js';
import { buildWeapon, applySkin, mat } from './models.js';

// position, rotation (x,y,z) per weapon index
const G = [[0.15, -0.15, -0.36], [0, 0.12, 0]];
const POSES = [
  G,
  [[0.25, -0.3, -0.42], [-0.5, 0, 0.35]],
  [[0.13, -0.13, -0.34], [0, 0.1, 0]],
  G,
  [[0.17, -0.12, -0.28], [0, 0.08, 0]],
  [[0.13, -0.13, -0.34], [0, 0.1, 0]],
  [[0.25, -0.32, -0.42], [-0.5, 0, 0.35]],
  [[0.07, -0.17, -0.32], [0.1, 0, 0]],
  G,
  [[0.12, -0.13, -0.34], [0, 0, 0]],
  [[0.17, -0.16, -0.3], [-0.4, 0, 0.3], 1.6],
  G,
  [[0.17, -0.16, -0.3], [-0.4, 0, 0.3], 1.4],
  G, G, G,
  [[0.04, -0.06, -0.38], [0, 0, -0.25]],
  G, G,
  [[0.27, -0.6, -0.6], [-0.25, 0, 0.15]],
];
const TWO_HANDED = new Set([0, 3, 4, 8, 11, 13, 14, 15, 17, 18]);

export class ViewModel {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.holder = new THREE.Group();
    this.root.add(this.holder);
    this.model = null;
    this.index = -1;
    this.bobT = 0;
    this.kick = 0;
    this.kickRot = 0;
    this.equipT = 0;
    this.swingT = 0;
    this.swingDur = 0.35;
    this.swayX = 0; this.swayY = 0;
    this.side = 0;
  }

  setWeapon(index, skinId, handColor) {
    if (this.model) this.holder.remove(this.model);
    this.index = index;
    const g = new THREE.Group();
    const w = buildWeapon(index);
    applySkin(w, skinId || 'default');
    g.add(w);
    this.weapon = w;
    // hands
    const handM = mat(handColor ?? 0xe8333a);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), handM);
    hand.scale.set(1, 1.2, 1.3);
    const melee = WEAPONS[index].type === 'melee' || WEAPONS[index].god;
    if (index === 16) hand.position.set(0, 0.1, -0.11);
    else if (melee) hand.position.set(0, 0.0, 0);
    else hand.position.set(0, -0.01, 0.01);
    g.add(hand);
    const addHand = (x, y, z) => { const h = hand.clone(); h.position.set(x, y, z); g.add(h); };
    if (TWO_HANDED.has(index)) addHand(0, 0.03, index === 4 ? -0.3 : -0.28);
    if (index === 9) addHand(-0.34, -0.01, 0.01);
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
    g.scale.setScalar(0.52 * (POSES[index][2] || 1));
    this.model = g;
    this.holder.add(g);
    const [p, r] = POSES[index];
    this.basePos = new THREE.Vector3(...p);
    this.baseRot = new THREE.Euler(...r);
    this.equipT = 0.35;
    this.swingT = 0;
  }

  fire(w) {
    if (w.type === 'melee') { this.swingDur = Math.min(0.4, w.interval * 0.75); this.swingT = this.swingDur; return; }
    if (w.god) { this.kick = 0.12; this.kickRot = 0.5; return; }
    this.kick = Math.min(0.12, 0.03 + w.recoil * 0.7);
    this.kickRot = Math.min(0.35, w.recoil * 3 + 0.05);
    this.side = 1 - this.side;
  }

  update(dt, s) {
    if (!this.model) return;
    const w = WEAPONS[this.index];
    this.holder.visible = !s.scoped && s.alive;
    const speed = s.speed;
    this.bobT += dt * (s.onGround ? speed * 1.4 : 0);
    const bobAmt = Math.min(1, speed / 7) * (s.ads ? 0.3 : 1);
    this.swayX += (-s.lookDX * 0.0015 - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (s.lookDY * 0.0015 - this.swayY) * Math.min(1, dt * 10);
    this.kick = Math.max(0, this.kick - dt * 0.6);
    this.kickRot = Math.max(0, this.kickRot - dt * 3);
    this.equipT = Math.max(0, this.equipT - dt);
    this.swingT = Math.max(0, this.swingT - dt);

    const pos = this.root.position, rot = this.root.rotation;
    pos.copy(this.basePos);
    rot.copy(this.baseRot);
    if (s.ads && w.type !== 'melee' && !w.god && !w.charge) { pos.x = 0.0; pos.y += 0.07; pos.z += 0.05; }
    pos.x += Math.sin(this.bobT) * 0.012 * bobAmt + this.swayX;
    pos.y += Math.abs(Math.cos(this.bobT)) * 0.012 * bobAmt + this.swayY;
    if (!s.onGround) pos.y += 0.02;
    pos.z += this.kick;
    rot.x += this.kickRot;
    // equip: raise from below
    if (this.equipT > 0) { const k = this.equipT / 0.35; pos.y -= k * k * 0.35; rot.x -= k * 0.8; }
    // reload: dip and tilt
    if (s.reloadK >= 0) { const k = Math.sin(s.reloadK * Math.PI); pos.y -= k * 0.12; rot.z += k * 0.5; rot.x += k * 0.25; }
    // melee swing
    if (this.swingT > 0) {
      const k = 1 - this.swingT / this.swingDur;
      const a = Math.sin(k * Math.PI);
      rot.x -= a * 1.3; rot.y += a * 0.9; pos.x -= a * 0.22; pos.z -= a * 0.1;
    }
    // per-weapon details
    const W = this.weapon;
    if (this.index === 16) {
      const k = s.charge;
      const str = W.getObjectByName('string'), arr = W.getObjectByName('arrow');
      if (str) { str.position.z = 0.02 + k * 0.22; str.children[0].rotation.x = -k * 0.45; str.children[1].rotation.x = k * 0.45; }
      if (arr) { arr.position.z = 0.02 + k * 0.22; arr.visible = s.ready; }
    }
    if (this.index === 4) { const wh = W.getObjectByName('warhead'); if (wh) wh.visible = s.ammo > 0; }
    if (this.index === 17) { const b = W.getObjectByName('bolt'); if (b) b.visible = s.ammo > 0; }
    if (this.index === 7) { const pb = W.getObjectByName('pebble'); if (pb) pb.visible = s.ready; }
    if (this.index === 12) { const b = W.getObjectByName('blade'); if (b) b.rotation.y = this.equipT > 0 ? this.equipT * 40 : 0; }
    if (this.index === 13) { const d = W.getObjectByName('disc'); if (d) d.rotation.y += dt * 10; }
    if (this.index === 19) { const o = W.getObjectByName('orb'); if (o) { o.rotation.y += dt * 2; o.scale.setScalar(1 + Math.sin(performance.now() * 0.006) * 0.08); } }
  }

  muzzleWorld(out, camera) {
    // Approximate muzzle position in world space by mapping view-model muzzle through the main camera.
    const m = (this.side && this.weapon?.userData.muzzle2) || this.weapon?.userData.muzzle;
    if (!m) return out.set(0, 0, -1).applyMatrix4(camera.matrixWorld);
    m.updateWorldMatrix(true, false);
    out.setFromMatrixPosition(m.matrixWorld); // in vm-camera space (vm camera sits at origin)
    return out.applyMatrix4(camera.matrixWorld);
  }
}
