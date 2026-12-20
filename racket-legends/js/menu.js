// Menu backdrop: stadium with a showcase of the equipped (or previewed) avatar and racket,
// two bots rallying in the background, plus offscreen thumbnail rendering for shop cards.
import * as THREE from '../vendor/three.module.min.js';
import { buildArena } from './arena.js';
import { Character, buildRacket } from './characters.js';
import { SKINS, RACKETS, racketById, skinById } from './data.js';

// Showcase spot on the apron beside the court, so the rally plays out behind it.
const SHOW = new THREE.Vector3(7.2, 0, 5.6);

export class MenuScene {
  constructor(renderer, save) {
    this.renderer = renderer;
    this.save = save;
    this.time = 0;
    this.build();
  }

  build() {
    if (this.arena) this.arena.dispose();
    const s = this.save.settings;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x9fd0ff, 50, 160);
    this.arena = buildArena(10.97 / 2, s.quality, s.shadows);
    this.scene.add(this.arena.group);
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);

    // Background rally bots.
    this.bots = [
      new Character(SKINS[3], RACKETS[4], { shirt: 0x2979ff }),
      new Character(SKINS[5], RACKETS[2], { shirt: 0xff1744 }),
    ];
    this.bots[0].root.position.set(0, 0, 11);
    this.bots[0].root.rotation.y = Math.PI;
    this.bots[1].root.position.set(0, 0, -11);
    this.scene.add(this.bots[0].root, this.bots[1].root);
    this.botSwing = [-1, -1];
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshStandardMaterial({ color: 0xdfff3a, emissive: 0x6a7f00 }));
    this.ball.castShadow = true;
    this.scene.add(this.ball);
    this.rally = { from: 0, t: 0, dur: 1.4, ax: 0, bx: 2 };

    this.showcase = null;
    this.setPreview(this.save.skin, this.save.racket);
  }

  setPreview(skinId, racketId) {
    const key = skinId + '/' + racketId;
    if (this.previewKey === key) return;
    this.previewKey = key;
    if (this.showcase) this.scene.remove(this.showcase.root);
    this.showcase = new Character(skinById(skinId), racketById(racketId));
    this.showcase.root.position.copy(SHOW);
    this.showcase.root.scale.setScalar(1.08);
    this.scene.add(this.showcase.root);
    this.spin = 0;
    this.celebrate = 0.9;
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.portrait = w < 860;
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    // Showcase: idle sway, gentle turn, occasional racket twirl.
    this.celebrate = Math.max(0, this.celebrate - dt);
    const sc = this.showcase;
    sc.root.rotation.y = Math.sin(t * 0.5) * 0.45 + 0.35;
    const swing = (t % 5.5) < 0.6 ? (t % 5.5) / 0.6 : -1;
    sc.update(dt, { move: 0, swing, kind: 'fore', celebrate: this.celebrate > 0 });

    // Background rally: parabolic ball flight between bots with a bounce.
    const r = this.rally;
    r.t += dt;
    if (r.t >= r.dur) {
      r.t = 0;
      r.from = 1 - r.from;
      r.ax = r.bx;
      r.bx = (Math.random() - 0.5) * 6;
      r.dur = 1.2 + Math.random() * 0.5;
      this.botSwing[r.from] = 0;
    }
    const f = r.t / r.dur;
    const z0 = r.from === 0 ? 10.4 : -10.4, z1 = -z0 * 0.8;
    const bounceF = 0.72;
    let x, y, z;
    if (f < bounceF) {
      const g = f / bounceF;
      x = r.ax + (r.bx - r.ax) * g * 0.8; z = z0 + (z1 - z0) * g;
      y = 1.1 * (1 - g) + 3.2 * g * (1 - g) + 0.08;
    } else {
      const g = (f - bounceF) / (1 - bounceF);
      x = r.ax + (r.bx - r.ax) * (0.8 + 0.2 * g); z = z1 + (-z0 * 1.0 - z1) * g;
      y = 0.08 + 2.6 * g * (1 - g) + g * 0.6;
    }
    this.ball.position.set(x, y, z);
    for (let i = 0; i < 2; i++) {
      const b = this.bots[i];
      const target = (r.from === i ? r.ax : r.bx) - (i === 0 ? 0.6 : -0.6);
      b.root.position.x += (target - b.root.position.x) * Math.min(1, dt * 3);
      if (this.botSwing[i] >= 0) { this.botSwing[i] += dt / 0.35; if (this.botSwing[i] > 1) this.botSwing[i] = -1; }
      b.update(dt, { move: Math.min(1, Math.abs(target - b.root.position.x)), swing: this.botSwing[i], kind: 'fore' });
    }
    this.arena.update(dt);

    // Camera framing: showcase on the right on wide screens, centered on narrow.
    const sway = Math.sin(t * 0.15) * 0.35;
    const R = 5.2, base = 0.55;
    const ang = base + sway;
    const camX = SHOW.x + Math.sin(ang) * R, camZ = SHOW.z + Math.cos(ang) * R;
    // Shift the look-at point sideways (perpendicular to the view) so the avatar sits right of center.
    const shift = this.portrait ? 0 : 1.25;
    this.camera.position.set(camX, 1.9, camZ);
    this.camera.lookAt(SHOW.x - Math.cos(ang) * shift, this.portrait ? 1.3 : 1.15, SHOW.z + Math.sin(ang) * shift);
    this.renderer.render(this.scene, this.camera);
  }
}

// Renders a portrait image for every skin and racket using a temporary offscreen renderer.
export function renderThumbnails() {
  const out = { skins: {}, rackets: {} };
  let r;
  try {
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch (e) { return out; }
  r.setPixelRatio(1);
  r.setSize(256, 256);
  r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x444466, 1.6));
  const d = new THREE.DirectionalLight(0xffffff, 2.2);
  d.position.set(2, 4, 5);
  scene.add(d);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  for (const s of SKINS) {
    const c = new Character(s, RACKETS[0]);
    c.racketHolder.visible = false;
    c.root.rotation.y = 0.35;
    c.update(0.016, { move: 0, swing: -1 });
    c.update(1, { move: 0, swing: -1 });
    scene.add(c.root);
    cam.position.set(0, 1.45, 2.6);
    cam.lookAt(0, 1.3, 0);
    r.render(scene, cam);
    out.skins[s.id] = r.domElement.toDataURL('image/png');
    scene.remove(c.root);
  }
  for (const rk of RACKETS) {
    const { group } = buildRacket(rk);
    group.rotation.set(0, 0.5, -0.65);
    group.position.set(-0.08, -0.33, 0);
    scene.add(group);
    cam.position.set(0, 0, 1.6);
    cam.lookAt(0, 0, 0);
    r.render(scene, cam);
    out.rackets[rk.id] = r.domElement.toDataURL('image/png');
    scene.remove(group);
  }
  r.dispose();
  r.forceContextLoss();
  return out;
}
