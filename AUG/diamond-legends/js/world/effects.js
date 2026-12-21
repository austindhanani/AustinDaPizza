// Visual effects: ball, ball trail, landing marker, control ring, fireworks.
import * as THREE from '../../vendor/three.module.min.js';
import { ballTexture, markerTexture, glowTexture } from './textures.js';

export function makeBall() {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.5 }));
  ball.castShadow = true;
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  // Ground ring that marks the ball's position on the field.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  return { ball, shadow, ring };
}

export class Trail {
  constructor(scene, n = 40) {
    this.n = n;
    this.pts = [];
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = i / n; colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = a; }
    this.geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.line = new THREE.Line(this.geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.line.frustumCulled = false;
    this.line.visible = false;
    scene.add(this.line);
  }
  reset() { this.pts = []; this.line.visible = false; }
  push(p) {
    this.pts.push(p.clone());
    if (this.pts.length > this.n) this.pts.shift();
    const a = this.geo.attributes.position.array;
    const off = this.n - this.pts.length;
    for (let i = 0; i < this.n; i++) {
      const q = this.pts[Math.max(0, i - off)] || p;
      a[i * 3] = q.x; a[i * 3 + 1] = q.y; a[i * 3 + 2] = q.z;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.line.visible = true;
  }
}

export function makeMarker() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: markerTexture(), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.09;
  m.visible = false;
  m.renderOrder = 2;
  return m;
}

export function makeControlRing() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 36), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.9, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.07;
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.35, 4), new THREE.MeshBasicMaterial({ color: '#ffd23f' }));
  arrow.rotation.x = Math.PI;
  arrow.position.y = 2.45;
  g.add(ring, arrow);
  g.visible = false;
  g.arrow = arrow;
  return g;
}

export class Fireworks {
  constructor(scene) {
    this.scene = scene;
    this.bursts = [];
    this.tex = glowTexture('#ffffff');
  }
  burst(pos, color) {
    const n = 90;
    const geo = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3);
    const v = [];
    for (let i = 0; i < n; i++) {
      p[i * 3] = pos.x; p[i * 3 + 1] = pos.y; p[i * 3 + 2] = pos.z;
      const dir = new THREE.Vector3().randomDirection().multiplyScalar(10 + Math.random() * 8);
      v.push(dir);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const mat = new THREE.PointsMaterial({ size: 2.2, map: this.tex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.scene.add(pts);
    this.bursts.push({ pts, v, t: 0 });
  }
  show(count = 6, colors = ['#ff4d4d', '#ffd23f', '#4dd2ff', '#9dff6b', '#ff7bf0']) {
    for (let i = 0; i < count; i++) {
      setTimeout(() => this.burst(new THREE.Vector3((Math.random() - 0.5) * 90, 45 + Math.random() * 25, 120 + Math.random() * 30), colors[i % colors.length]), i * 280);
    }
  }
  update(dt) {
    for (const b of this.bursts) {
      b.t += dt;
      const a = b.pts.geometry.attributes.position.array;
      for (let i = 0; i < b.v.length; i++) {
        b.v[i].y -= 6 * dt;
        b.v[i].multiplyScalar(1 - dt * 0.8);
        a[i * 3] += b.v[i].x * dt; a[i * 3 + 1] += b.v[i].y * dt; a[i * 3 + 2] += b.v[i].z * dt;
      }
      b.pts.geometry.attributes.position.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, 1 - b.t / 2.2);
    }
    this.bursts = this.bursts.filter((b) => {
      if (b.t > 2.3) { this.scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); return false; }
      return true;
    });
  }
}

// Confetti: thousands of colored paper bits fluttering down over the field.
export class Confetti {
  constructor(scene) {
    this.scene = scene;
    this.drops = [];
  }
  rain(count = 1800, colors = ['#ff4d4d', '#ffd23f', '#4dd2ff', '#9dff6b', '#ff7bf0', '#ffffff'], dur = 7) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
    const v = [], c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      // Spread over the infield and the stands behind home and down the lines.
      pos[i * 3] = (Math.random() - 0.5) * 120;
      pos[i * 3 + 1] = 25 + Math.random() * 35;
      pos[i * 3 + 2] = -20 + Math.random() * 90;
      c.set(colors[i % colors.length]);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      v.push({ fall: 2 + Math.random() * 2.5, sway: 0.6 + Math.random() * 1.4, ph: Math.random() * 6.28, f: 1.5 + Math.random() * 2 });
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: 0.9, vertexColors: true, transparent: true, depthWrite: false });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.scene.add(pts);
    this.drops.push({ pts, v, t: 0, dur });
  }
  update(dt) {
    for (const d of this.drops) {
      d.t += dt;
      const a = d.pts.geometry.attributes.position.array;
      for (let i = 0; i < d.v.length; i++) {
        const q = d.v[i];
        if (a[i * 3 + 1] <= 0.05) continue; // landed
        a[i * 3] += Math.sin(d.t * q.f + q.ph) * q.sway * dt;
        a[i * 3 + 1] = Math.max(0.05, a[i * 3 + 1] - q.fall * dt);
        a[i * 3 + 2] += Math.cos(d.t * q.f * 0.7 + q.ph) * q.sway * 0.5 * dt;
      }
      d.pts.geometry.attributes.position.needsUpdate = true;
      d.pts.material.opacity = Math.max(0, Math.min(1, (d.dur - d.t) / 1.5));
    }
    this.drops = this.drops.filter((d) => {
      if (d.t > d.dur) { this.scene.remove(d.pts); d.pts.geometry.dispose(); d.pts.material.dispose(); return false; }
      return true;
    });
  }
  clear() {
    for (const d of this.drops) { this.scene.remove(d.pts); d.pts.geometry.dispose(); d.pts.material.dispose(); }
    this.drops = [];
  }
}
