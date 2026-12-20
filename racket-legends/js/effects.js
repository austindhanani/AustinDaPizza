// Pooled particles (sparks, fire, confetti), ball trail, shockwave rings, and screen shake.
import * as THREE from '../vendor/three.module.min.js';
import { glowTexture } from './characters.js';

export class Effects {
  constructor(scene, max = 1500) {
    this.scene = scene;
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.base = new Float32Array(max * 3);
    this.cursor = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({
      size: 0.28, map: glowTexture(), vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -100;

    // Trail.
    this.trailN = 26;
    this.trailPos = new Float32Array(this.trailN * 3);
    this.trailCol = new Float32Array(this.trailN * 3);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(this.trailPos, 3).setUsage(THREE.DynamicDrawUsage));
    tg.setAttribute('color', new THREE.BufferAttribute(this.trailCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.trail.frustumCulled = false;
    scene.add(this.trail);
    this.trailColor = new THREE.Color(0xffffff);
    this.trailHist = [];

    this.rings = [];
    this.shake = 0;
    this.flashEl = document.getElementById('flash');
  }

  emit(p, n, color, speed = 3, life = 0.6, gravity = 4, spread = 1) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      const s = speed * (0.4 + Math.random() * 0.6);
      this.vel[i * 3] = Math.sin(ph) * Math.cos(th) * s * spread;
      this.vel[i * 3 + 1] = Math.abs(Math.cos(ph)) * s;
      this.vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * s * spread;
      this.base[i * 3] = c.r; this.base[i * 3 + 1] = c.g; this.base[i * 3 + 2] = c.b;
      this.life[i] = this.maxLife[i] = life * (0.6 + Math.random() * 0.6);
      this.grav[i] = gravity;
    }
  }

  confetti(center, n = 160, radius = 8) {
    const colors = [0xff1744, 0xffea00, 0x00e676, 0x2979ff, 0xd500f9, 0xff9100, 0xffffff];
    for (let k = 0; k < n; k++) {
      const p = new THREE.Vector3(center.x + (Math.random() - 0.5) * radius, center.y + 4 + Math.random() * 4, center.z + (Math.random() - 0.5) * radius);
      this.emit(p, 1, colors[k % colors.length], 2, 2.6, 1.6, 1.5);
    }
  }

  ring(p, color, maxScale = 6, life = 0.6) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 0.85, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, 0.05, p.z);
    this.scene.add(m);
    this.rings.push({ m, t: 0, life, maxScale });
  }

  flash(color = '#ffffff', strength = 0.5) {
    if (!this.flashEl) return;
    this.flashEl.style.transition = 'none';
    this.flashEl.style.background = color;
    this.flashEl.style.opacity = String(strength);
    requestAnimationFrame(() => {
      this.flashEl.style.transition = 'opacity 0.45s ease-out';
      this.flashEl.style.opacity = '0';
    });
  }

  addShake(a) { this.shake = Math.min(1.2, this.shake + a); }

  setTrailColor(hex) { this.trailColor.setHex(hex); }

  pushTrail(p, visible) {
    this.trailHist.unshift(p.x, p.y, p.z);
    if (this.trailHist.length > this.trailN * 3) this.trailHist.length = this.trailN * 3;
    this.trail.visible = visible;
  }

  clearTrail() { this.trailHist.length = 0; }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const j = i * 3;
      if (this.life[i] <= 0) { this.pos[j + 1] = -100; continue; }
      this.vel[j + 1] -= this.grav[i] * dt;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      if (this.pos[j + 1] < 0.03) { this.pos[j + 1] = 0.03; this.vel[j + 1] *= -0.3; }
      const f = this.life[i] / this.maxLife[i];
      this.col[j] = this.base[j] * f; this.col[j + 1] = this.base[j + 1] * f; this.col[j + 2] = this.base[j + 2] * f;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;

    const h = this.trailHist, n = this.trailN;
    const cnt = h.length / 3;
    for (let i = 0; i < n; i++) {
      const k = Math.min(i, Math.max(0, cnt - 1)) * 3;
      this.trailPos[i * 3] = h[k] ?? 0; this.trailPos[i * 3 + 1] = h[k + 1] ?? -10; this.trailPos[i * 3 + 2] = h[k + 2] ?? 0;
      const f = Math.max(0, 1 - i / n);
      this.trailCol[i * 3] = this.trailColor.r * f; this.trailCol[i * 3 + 1] = this.trailColor.g * f; this.trailCol[i * 3 + 2] = this.trailColor.b * f;
    }
    this.trail.geometry.attributes.position.needsUpdate = true;
    this.trail.geometry.attributes.color.needsUpdate = true;

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      const f = r.t / r.life;
      r.m.scale.setScalar(1 + f * r.maxScale);
      r.m.material.opacity = 0.9 * (1 - f);
      if (f >= 1) {
        this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose();
        this.rings.splice(i, 1);
      }
    }
    this.shake = Math.max(0, this.shake - dt * 2.5);
  }

  dispose() {
    this.scene.remove(this.points, this.trail);
    this.points.geometry.dispose(); this.trail.geometry.dispose();
    this.points.material.dispose(); this.trail.material.dispose();
    for (const r of this.rings) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); }
    this.rings = [];
  }
}
