// Small secondary renderer for menu previews (avatars, weapons, victory poses) and portrait snapshots.
import * as THREE from '../lib/three.module.min.js';
import { Save } from './save.js';
import { buildAvatar, buildWeapon, applySkin } from './models.js';

export class Preview {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'preview-canvas';
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.05, 50);
    this.scene.add(new THREE.HemisphereLight(0xdde8ff, 0x332a40, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(2, 4, 3); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x35e7ff, 1.6); rim.position.set(-3, 2, -3); this.scene.add(rim);
    const rim2 = new THREE.DirectionalLight(0xff3ec9, 1.2); rim2.position.set(3, 1, -2); this.scene.add(rim2);
    this.pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.12, 40), new THREE.MeshStandardMaterial({ color: 0x1b2030, metalness: 0.6, roughness: 0.3, emissive: 0x0a2a3a }));
    this.pedestal.position.y = -0.06;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.015, 8, 48), new THREE.MeshBasicMaterial({ color: 0x35e7ff }));
    this.ring.rotation.x = Math.PI / 2;
    this.scene.add(this.pedestal, this.ring);
    this.turn = new THREE.Group();
    this.scene.add(this.turn);
    this.subject = null;
    this.mode = 'avatar';
    this.anim = 'idle';
    this.t = 0;
    this.host = null;
    this.raf = null;
    this.drag = 0; this.dragging = false; this.lastX = 0;
    this.canvas.addEventListener('pointerdown', e => { this.dragging = true; this.lastX = e.clientX; });
    window.addEventListener('pointerup', () => { this.dragging = false; });
    window.addEventListener('pointermove', e => { if (this.dragging) { this.drag += (e.clientX - this.lastX) * 0.01; this.lastX = e.clientX; } });
    this.fireworks = [];
  }

  mount(host) {
    this.host = host;
    host.appendChild(this.canvas);
    this.resize();
    if (!this.raf) {
      let last = performance.now();
      const loop = now => {
        this.raf = requestAnimationFrame(loop);
        if (!this.host || !this.host.isConnected || this.host.offsetParent === null) return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        this.resize();
        this.tick(dt);
        this.renderer.render(this.scene, this.camera);
      };
      this.raf = requestAnimationFrame(loop);
    }
  }

  resize() {
    if (!this.host) return;
    const w = this.host.clientWidth || 300, h = this.host.clientHeight || 300;
    if (this.canvas.width !== Math.round(w * this.renderer.getPixelRatio()) || this.canvas.height !== Math.round(h * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  clearSubject() {
    this.effectPalette = null;
    if (this.subject) this.turn.remove(this.subject);
    this.subject = null;
    for (const f of this.fireworks) this.scene.remove(f.mesh);
    this.fireworks = [];
  }

  // accessory: Christmas merch to wear (defaults to what you have on)
  showAvatar(av, anim = 'idle', weaponIndex = null, skin = 'default', accessory = Save.data.accessory) {
    this.clearSubject();
    this.mode = 'avatar';
    this.anim = anim;
    this.t = 0;
    const m = buildAvatar(av, accessory);
    m.rotation.y = Math.PI; // models face -Z; turn them toward the camera
    const holder = new THREE.Group();
    holder.add(m);
    holder.userData.parts = m.userData.parts;
    const parts = m.userData.parts;
    if (weaponIndex !== null) {
      const w = buildWeapon(weaponIndex);
      applySkin(w, skin);
      w.rotation.x = -Math.PI / 2;
      parts.weaponMount.add(w);
      parts.armR.rotation.x = Math.PI / 2.4;
    }
    this.subject = holder;
    this.turn.add(holder);
    this.pedestal.visible = this.ring.visible = true;
    this.camera.position.set(0, 1.3, 4.6);
    this.camera.lookAt(0, 0.95, 0);
  }

  showWeapon(index, skin = 'default') {
    this.clearSubject();
    this.mode = 'weapon';
    this.t = 0;
    const w = buildWeapon(index);
    applySkin(w, skin);
    const box = new THREE.Box3().setFromObject(w);
    const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    const g = new THREE.Group();
    w.position.sub(center);
    g.add(w);
    const s = 1.3 / Math.max(size.x, size.y, size.z);
    g.scale.setScalar(s);
    g.position.y = 0.9;
    this.subject = g;
    this.turn.add(g);
    this.pedestal.visible = this.ring.visible = false;
    this.camera.position.set(0, 1.0, 2.2);
    this.camera.lookAt(0, 0.9, 0);
  }

  tick(dt) {
    this.t += dt;
    const t = this.t;
    this.ring.material.color.setHSL((t * 0.05) % 1, 0.8, 0.6);
    if (!this.subject) return;
    if (this.mode === 'weapon') {
      this.turn.rotation.y = -Math.PI / 2 + Math.sin(t * 0.7) * 0.7 + this.drag;
      this.subject.rotation.x = Math.sin(t * 0.8) * 0.15;
      return;
    }
    this.effectTick(dt);
    const p = this.subject.userData.parts;
    const a = this.anim;
    this.turn.rotation.y = (a === 'idle' ? Math.sin(t * 0.5) * 0.5 + 0.3 : 0) + this.drag;
    this.subject.position.y = 0;
    this.subject.rotation.y = 0;
    this.subject.scale.setScalar(1);
    p.armL.rotation.set(0, 0, 0); p.armR.rotation.z = 0; p.legL.rotation.x = 0; p.legR.rotation.x = 0;
    p.body.rotation.set(0, 0, 0);
    p.head.rotation.set(0, 0, 0);
    if (a === 'idle') {
      p.body.position.y = Math.sin(t * 2) * 0.015;
      p.armL.rotation.x = Math.sin(t * 2) * 0.05;
      p.head.rotation.y = Math.sin(t * 0.7) * 0.3;
    } else if (a === 'spin') {
      this.subject.rotation.y = t * 4;
      p.armL.rotation.z = -2.6; p.armR.rotation.z = 2.6; p.armR.rotation.x = 0;
    } else if (a === 'jump') {
      this.subject.position.y = Math.abs(Math.sin(t * 5)) * 0.5;
      p.armL.rotation.z = -2.8; p.armR.rotation.z = 2.8; p.armR.rotation.x = 0;
      p.legL.rotation.x = -Math.abs(Math.sin(t * 5)) * 0.6; p.legR.rotation.x = Math.abs(Math.sin(t * 5)) * 0.4;
    } else if (a === 'flex') {
      p.armL.rotation.z = -1.5; p.armR.rotation.z = 1.5; p.armR.rotation.x = 0;
      p.armL.rotation.x = Math.sin(t * 6) > 0 ? 0 : 0;
      p.armL.rotation.y = 0;
      const k = (Math.sin(t * 4) + 1) / 2;
      p.armL.rotation.z = -1.4 - k * 0.3; p.armR.rotation.z = 1.4 + k * 0.3;
      p.body.rotation.x = -0.1; p.head.rotation.x = -0.2;
      this.subject.scale.setScalar(1 + k * 0.04);
    } else if (a === 'dance') {
      this.subject.rotation.y = Math.sin(t * 3) * 0.6;
      p.body.rotation.z = Math.sin(t * 6) * 0.15;
      p.armL.rotation.z = -1.2 + Math.sin(t * 6) * 0.8; p.armR.rotation.z = 1.2 + Math.sin(t * 6 + 1) * 0.8; p.armR.rotation.x = 0;
      p.legL.rotation.x = Math.max(0, Math.sin(t * 6)) * 0.6; p.legR.rotation.x = Math.max(0, -Math.sin(t * 6)) * 0.6;
      this.subject.position.y = Math.abs(Math.sin(t * 6)) * 0.08;
    } else if (a === 'fireworks') {
      p.armR.rotation.z = 2.9; p.armR.rotation.x = 0; p.armL.rotation.z = -0.3;
      this.subject.rotation.y = Math.sin(t) * 0.3;
      if (Math.random() < dt * 2.5) this.launch();
    }
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const f = this.fireworks[i];
      f.life -= dt;
      f.vel.y -= 2.5 * dt;
      f.mesh.position.addScaledVector(f.vel, dt);
      f.mesh.material.opacity = Math.max(0, f.life / f.max);
      if (f.life <= 0) { this.scene.remove(f.mesh); this.fireworks.splice(i, 1); }
    }
  }

  showEffect(av, palette) {
    this.showAvatar(av, 'idle');
    this.effectPalette = palette;
    this.effectT = 0.3;
  }

  effectTick(dt) {
    if (!this.effectPalette) return;
    this.effectT -= dt;
    if (this.effectT > 0) return;
    this.effectT = 1.4;
    const geo = new THREE.BoxGeometry(0.05, 0.05, 0.05);
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: this.effectPalette[i % this.effectPalette.length], transparent: true }));
      m.position.set(0, 1.1, 0.3);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.2).normalize().multiplyScalar(1 + Math.random() * 1.5);
      this.scene.add(m);
      this.fireworks.push({ mesh: m, vel: v, life: 1, max: 1 });
    }
  }

  launch() {
    const center = new THREE.Vector3((Math.random() - 0.5) * 2.4, 2 + Math.random() * 0.8, -1 - Math.random());
    const col = new THREE.Color().setHSL(Math.random(), 1, 0.6);
    const geo = new THREE.SphereGeometry(0.025, 6, 4);
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true }));
      m.position.copy(center);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(1.2 + Math.random() * 0.4);
      this.scene.add(m);
      this.fireworks.push({ mesh: m, vel: v, life: 1.2, max: 1.2 });
    }
    this.onFirework?.();
  }

  // Render a head-and-shoulders portrait of an avatar to a data URL
  portrait(av, size = 96) {
    const prevHost = this.host;
    this.host = null;
    this.clearSubject();
    const m = buildAvatar(av);
    m.rotation.y = Math.PI;
    this.turn.rotation.y = 0.35;
    this.turn.add(m);
    this.subject = m;
    this.pedestal.visible = this.ring.visible = false;
    this.renderer.setSize(size, size, false);
    this.camera.aspect = 1; this.camera.updateProjectionMatrix();
    this.camera.position.set(0, 1.6, 1.55);
    this.camera.lookAt(0, 1.52, 0);
    this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL('image/png');
    this.clearSubject();
    this.host = prevHost;
    return url;
  }

  weaponIcon(index, size = 128) {
    const prevHost = this.host;
    this.host = null;
    this.clearSubject();
    this.showWeapon(index);
    this.turn.rotation.y = -Math.PI / 2;
    this.subject.rotation.x = 0;
    this.renderer.setSize(size * 2, size, false);
    this.camera.aspect = 2; this.camera.updateProjectionMatrix();
    this.camera.position.set(0, 0.9, 1.45);
    this.camera.lookAt(0, 0.9, 0);
    this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL('image/png');
    this.clearSubject();
    this.host = prevHost;
    return url;
  }
}
