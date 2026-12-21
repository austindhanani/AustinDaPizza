// Particles: sparks (additive points) and confetti (instanced quads).
import * as THREE from 'three';

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    // ── sparks ──
    this.N = 1600;
    this.p = new Float32Array(this.N * 3);
    this.v = new Float32Array(this.N * 3);
    this.col = new Float32Array(this.N * 3);
    this.base = new Float32Array(this.N * 3);
    this.life = new Float32Array(this.N);
    this.max = new Float32Array(this.N);
    this.grav = new Float32Array(this.N);
    this.size = new Float32Array(this.N);
    this.next = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 0.45, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.points.frustumCulled = false;
    scene.add(this.points);
    for (let i = 0; i < this.N; i++) this.p[i * 3 + 1] = -9999;

    // ── confetti ──
    this.CN = 500;
    this.conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.34), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), this.CN);
    this.conf.frustumCulled = false;
    this.cp = [];
    const c = new THREE.Color();
    const palette = ['#ff4081', '#ffd740', '#40c4ff', '#69f0ae', '#e040fb', '#ff6e40'];
    for (let i = 0; i < this.CN; i++) {
      this.cp.push({ p: new THREE.Vector3(0, -9999, 0), v: new THREE.Vector3(), r: new THREE.Euler(), s: new THREE.Vector3(), life: 0 });
      this.conf.setColorAt(i, c.set(palette[i % palette.length]));
    }
    this.cnext = 0;
    this.m4 = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.one = new THREE.Vector3(1, 1, 1);
    scene.add(this.conf);
    this._c = new THREE.Color();
  }

  spark(pos, vel, color, life = 0.8, grav = 0) {
    const i = this.next;
    this.next = (this.next + 1) % this.N;
    this.p.set([pos.x, pos.y, pos.z], i * 3);
    this.v.set([vel.x, vel.y, vel.z], i * 3);
    this._c.set(color);
    this.base.set([this._c.r, this._c.g, this._c.b], i * 3);
    this.life[i] = life;
    this.max[i] = life;
    this.grav[i] = grav;
  }

  burst(pos, color, n = 30, speed = 6, life = 0.9, grav = 6) {
    const colors = Array.isArray(color) ? color : [color];
    for (let k = 0; k < n; k++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.6));
      this.spark(pos, v, colors[k % colors.length], life * (0.6 + Math.random() * 0.4), grav);
    }
  }

  ring(pos, color, n = 24, speed = 5) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      this.spark(pos, new THREE.Vector3(Math.cos(a) * speed, 0.6, Math.sin(a) * speed), color, 0.45, 0);
    }
  }

  dust(pos, n = 10) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      this.spark(new THREE.Vector3(pos.x, pos.y + 0.1, pos.z), new THREE.Vector3(Math.cos(a) * 3, Math.random() * 1.5, Math.sin(a) * 3), '#d7ccc8', 0.4, 2);
    }
  }

  firework(pos) {
    const cols = [['#ff4081', '#ffd740'], ['#40c4ff', '#ffffff'], ['#69f0ae', '#e040fb'], ['#ffd740', '#ff6e40']][Math.floor(Math.random() * 4)];
    this.burst(pos, cols, 90, 14, 1.6, 5);
  }

  confetti(pos, n = 160, spread = 6) {
    for (let k = 0; k < n; k++) {
      const c = this.cp[this.cnext];
      this.cnext = (this.cnext + 1) % this.CN;
      c.p.set(pos.x + (Math.random() - 0.5) * spread, pos.y + Math.random() * 2, pos.z + (Math.random() - 0.5) * spread);
      c.v.set((Math.random() - 0.5) * 8, 6 + Math.random() * 9, (Math.random() - 0.5) * 8);
      c.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.s.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
      c.life = 3 + Math.random() * 2;
    }
  }

  update(dt) {
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const j = i * 3;
      if (this.life[i] <= 0) {
        this.p[j + 1] = -9999;
        continue;
      }
      this.v[j + 1] -= this.grav[i] * dt;
      this.v[j] *= 1 - dt * 1.5;
      this.v[j + 2] *= 1 - dt * 1.5;
      this.p[j] += this.v[j] * dt;
      this.p[j + 1] += this.v[j + 1] * dt;
      this.p[j + 2] += this.v[j + 2] * dt;
      const k = this.life[i] / this.max[i];
      this.col[j] = this.base[j] * k;
      this.col[j + 1] = this.base[j + 1] * k;
      this.col[j + 2] = this.base[j + 2] * k;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;

    let any = false;
    for (let i = 0; i < this.CN; i++) {
      const c = this.cp[i];
      if (c.life <= 0) continue;
      any = true;
      c.life -= dt;
      c.v.y = Math.max(-3, c.v.y - 12 * dt);
      c.v.x *= 1 - dt * 1.2;
      c.v.z *= 1 - dt * 1.2;
      c.p.addScaledVector(c.v, dt);
      c.r.x += c.s.x * dt;
      c.r.y += c.s.y * dt;
      c.r.z += c.s.z * dt;
      if (c.life <= 0) c.p.y = -9999;
      this.q.setFromEuler(c.r);
      this.m4.compose(c.p, this.q, this.one);
      this.conf.setMatrixAt(i, this.m4);
    }
    if (any || this._confAny) this.conf.instanceMatrix.needsUpdate = true;
    this._confAny = any;
  }

  clear() {
    this.life.fill(0);
    for (let i = 0; i < this.N; i++) this.p[i * 3 + 1] = -9999;
    for (const c of this.cp) { c.life = 0; c.p.y = -9999; }
    for (let i = 0; i < this.CN; i++) {
      this.m4.compose(this.cp[i].p, this.q, this.one);
      this.conf.setMatrixAt(i, this.m4);
    }
    this.conf.instanceMatrix.needsUpdate = true;
  }
}
