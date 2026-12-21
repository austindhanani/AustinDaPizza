// Visual effects: pooled particles, tracers, flashes, explosions and kill effects.
import * as THREE from '../lib/three.module.min.js';

const MAX_P = 900;

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.quality = 1;
    // Particles as one instanced mesh
    this.pGeo = new THREE.BoxGeometry(1, 1, 1);
    this.pMat = new THREE.MeshBasicMaterial({ toneMapped: false });
    this.pMesh = new THREE.InstancedMesh(this.pGeo, this.pMat, MAX_P);
    this.pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pMesh.frustumCulled = false;
    this.parts = [];
    for (let i = 0; i < MAX_P; i++) {
      this.parts.push({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 0.1, g: 0, drag: 0, spin: 0, rot: 0 });
      this.pMesh.setColorAt(i, new THREE.Color(1, 1, 1));
      this.pMesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    }
    this.pNext = 0;
    scene.add(this.pMesh);

    // Tracers
    this.tracers = [];
    const tg = new THREE.BoxGeometry(1, 1, 1); tg.translate(0, 0, -0.5);
    for (let i = 0; i < 60; i++) {
      const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      m.visible = false; m.frustumCulled = false;
      scene.add(m);
      this.tracers.push({ mesh: m, life: 0, max: 0.1, width: 0.02 });
    }
    this.tNext = 0;

    // Flashes / explosion spheres
    this.flashes = [];
    const sg = new THREE.SphereGeometry(1, 16, 12);
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0xffaa33, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      m.visible = false;
      scene.add(m);
      this.flashes.push({ mesh: m, life: 0, max: 0.1, from: 0.1, to: 0.2 });
    }
    this.fNext = 0;

    // Shared dynamic light for explosions (enabled on high graphics)
    this.light = new THREE.PointLight(0xffa040, 0, 18, 2);
    scene.add(this.light);
    this.lightLife = 0;
    this.useLight = false;
    this._c = new THREE.Color();
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._s = new THREE.Vector3();
  }

  setQuality(q, lights) { this.quality = q; this.useLight = lights; }

  spawn(pos, vel, color, size, life, g = 0, drag = 0) {
    const idx = this.pNext;
    const pt = this.parts[idx];
    this.pNext = (idx + 1) % MAX_P;
    pt.alive = true; pt.p.copy(pos); pt.v.copy(vel); pt.life = life; pt.max = life; pt.size = size; pt.g = g; pt.drag = drag;
    pt.spin = (Math.random() - 0.5) * 12; pt.rot = Math.random() * 6;
    this.pMesh.setColorAt(idx, this._c.set(color));
    return pt;
  }

  burst(pos, { count = 10, color = 0xffaa33, colors = null, speed = 4, size = 0.08, life = 0.5, g = 9, spread = 1, up = 0, drag = 1 } = {}) {
    const n = Math.max(1, Math.round(count * this.quality));
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.set(Math.random() - 0.5, Math.random() - 0.5 + up, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8) * spread);
      const c = colors ? colors[(Math.random() * colors.length) | 0] : color;
      this.spawn(pos, v, c, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.8), g, drag);
    }
  }

  tracer(from, to, color, width = 0.02, life = 0.07) {
    const t = this.tracers[this.tNext];
    this.tNext = (this.tNext + 1) % this.tracers.length;
    const len = from.distanceTo(to);
    t.mesh.position.copy(from);
    t.mesh.lookAt(to);
    t.mesh.scale.set(width, width, len);
    t.mesh.material.color.set(color);
    t.mesh.material.opacity = 1;
    t.mesh.visible = true;
    t.life = life; t.max = life; t.width = width;
  }

  flash(pos, color, from, to, life) {
    const f = this.flashes[this.fNext];
    this.fNext = (this.fNext + 1) % this.flashes.length;
    f.mesh.position.copy(pos);
    f.mesh.material.color.set(color);
    f.mesh.material.opacity = 1;
    f.mesh.scale.setScalar(from);
    f.mesh.visible = true;
    f.life = life; f.max = life; f.from = from; f.to = to;
  }

  muzzle(pos, color = 0xffd27a, size = 0.12) {
    this.flash(pos, color, size, size * 1.6, 0.05);
  }

  impact(pos, normal, color = 0xffe0a0) {
    const v = new THREE.Vector3();
    const n = Math.max(1, Math.round(5 * this.quality));
    for (let i = 0; i < n; i++) {
      v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2);
      if (normal) v.addScaledVector(normal, 2.5);
      this.spawn(pos, v, color, 0.04, 0.25, 12, 1);
    }
  }

  blood(pos) {
    // stylised hit sparks rather than gore
    this.burst(pos, { count: 6, colors: [0xffffff, 0xffe066], speed: 3, size: 0.06, life: 0.25, g: 6 });
  }

  explosion(pos, radius) {
    this.flash(pos, 0xffcc55, radius * 0.2, radius * 0.9, 0.35);
    this.flash(pos, 0xff5a1f, radius * 0.1, radius * 0.7, 0.5);
    this.burst(pos, { count: 26, colors: [0xffd84d, 0xff8a1f, 0xff3d1f, 0x444444], speed: radius * 3, size: 0.18, life: 0.8, g: 5, up: 0.4, drag: 1.5 });
    this.burst(pos, { count: 12, color: 0x333333, speed: radius * 1.2, size: 0.35, life: 1.1, g: -1.5, up: 0.6, drag: 1 });
    if (this.useLight) { this.light.position.copy(pos); this.light.intensity = 120; this.lightLife = 0.3; }
  }

  godBlast(pos) {
    this.flash(pos, 0xfff3a0, 0.3, 2.4, 0.45);
    this.burst(pos, { count: 30, colors: [0xffd84d, 0xffffff, 0xfff3a0], speed: 8, size: 0.12, life: 0.7, g: -2, drag: 2 });
    if (this.useLight) { this.light.position.copy(pos); this.light.color.set(0xffe066); this.light.intensity = 90; this.lightLife = 0.3; }
  }

  // Cosmetic kill effects at the victim's position
  killEffect(pos, id) {
    const p = pos.clone(); p.y += 1;
    switch (id) {
      case 'confetti':
        this.burst(p, { count: 40, colors: [0xff3d4f, 0x3d8bff, 0xffcc1f, 0x34d46a, 0xff3ec9, 0xffffff], speed: 6, size: 0.1, life: 1.4, g: 4, up: 0.8, drag: 2 });
        break;
      case 'fire':
        this.flash(p, 0xff7a1f, 0.3, 1.6, 0.4);
        this.burst(p, { count: 34, colors: [0xffd84d, 0xff8a1f, 0xff3d1f], speed: 3, size: 0.2, life: 0.9, g: -5, up: 0.5, drag: 2 });
        break;
      case 'pixels':
        this.burst(p, { count: 36, colors: [0x35e7ff, 0x2f6cf0, 0xffffff, 0xff3ec9], speed: 3.5, size: 0.18, life: 1.2, g: 8, up: 0.3, drag: 0.5 });
        break;
      case 'lightning':
        this.flash(p, 0x9fe6ff, 0.4, 2, 0.25);
        for (let i = 0; i < 4; i++) {
          const a = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 3 + Math.random() * 2, (Math.random() - 0.5) * 2));
          this.tracer(a, p, 0x9fe6ff, 0.06, 0.25);
        }
        this.burst(p, { count: 24, colors: [0x9fe6ff, 0xffffff], speed: 7, size: 0.06, life: 0.5, g: 0, drag: 3 });
        break;
      case 'coins':
        this.burst(p, { count: 30, colors: [0xffc83d, 0xffe066, 0xd4a017], speed: 5, size: 0.14, life: 1.5, g: 12, up: 1.2, drag: 0.3 });
        break;
      default:
        this.burst(p, { count: 24, colors: [0xffaa33, 0xffd84d, 0xff5a1f], speed: 5, size: 0.09, life: 0.7, g: 8, up: 0.4 });
        this.flash(p, 0xffaa33, 0.2, 1, 0.2);
    }
  }

  update(dt) {
    const m = this._m, q = this._q, e = this._e, s = this._s;
    for (let i = 0; i < MAX_P; i++) {
      const pt = this.parts[i];
      if (!pt.alive) { continue; }
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.alive = false;
        m.makeScale(0, 0, 0);
        this.pMesh.setMatrixAt(i, m);
        continue;
      }
      pt.v.y -= pt.g * dt;
      if (pt.drag) pt.v.multiplyScalar(Math.max(0, 1 - pt.drag * dt));
      pt.p.addScaledVector(pt.v, dt);
      if (pt.p.y < 0.02 && pt.v.y < 0) { pt.p.y = 0.02; pt.v.y *= -0.3; pt.v.x *= 0.6; pt.v.z *= 0.6; }
      pt.rot += pt.spin * dt;
      const k = pt.life / pt.max;
      const sz = pt.size * (0.3 + 0.7 * k);
      e.set(pt.rot, pt.rot * 0.7, 0);
      q.setFromEuler(e);
      s.set(sz, sz, sz);
      m.compose(pt.p, q, s);
      this.pMesh.setMatrixAt(i, m);
    }
    this.pMesh.instanceMatrix.needsUpdate = true;
    if (this.pMesh.instanceColor) this.pMesh.instanceColor.needsUpdate = true;

    for (const t of this.tracers) {
      if (!t.mesh.visible) continue;
      t.life -= dt;
      if (t.life <= 0) { t.mesh.visible = false; continue; }
      const k = t.life / t.max;
      t.mesh.material.opacity = k;
      t.mesh.scale.x = t.mesh.scale.y = t.width * (0.5 + 0.5 * k);
    }
    for (const f of this.flashes) {
      if (!f.mesh.visible) continue;
      f.life -= dt;
      if (f.life <= 0) { f.mesh.visible = false; continue; }
      const k = 1 - f.life / f.max;
      f.mesh.scale.setScalar(f.from + (f.to - f.from) * k);
      f.mesh.material.opacity = 1 - k;
    }
    if (this.lightLife > 0) {
      this.lightLife -= dt;
      this.light.intensity = Math.max(0, this.lightLife / 0.3) * 120;
      if (this.lightLife <= 0) { this.light.intensity = 0; this.light.color.set(0xffa040); }
    }
  }

  clear() {
    for (const pt of this.parts) pt.alive = false;
    for (let i = 0; i < MAX_P; i++) this.pMesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    this.pMesh.instanceMatrix.needsUpdate = true;
    for (const t of this.tracers) t.mesh.visible = false;
    for (const f of this.flashes) f.mesh.visible = false;
    this.light.intensity = 0;
  }
}
