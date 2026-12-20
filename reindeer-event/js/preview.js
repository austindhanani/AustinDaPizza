// UI thumbnails and live 3D previews.
// Renders with the game's own WebGL renderer into an off-screen target and
// copies the pixels into a plain 2D canvas. Using a single WebGL context
// avoids the browser dropping the game's context (a black screen) on devices
// that struggle with two at once.
import * as THREE from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildReindeer, buildSleigh, buildAvatar, buildSleighRig, disposeTree } from './models.js';
import { REINDEER_BY_ID, SLEIGH_BY_ID, AVATAR_BY_ID } from './data.js';

export class Preview {
  constructor(renderer) {
    this.renderer = renderer;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'preview-canvas';
    this.ctx2d = this.canvas.getContext('2d');
    this.thumbCanvas = document.createElement('canvas');
    this.thumbCtx = this.thumbCanvas.getContext('2d');
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x6a5a7a, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(4, 8, 6); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xffc89a, 1.2); rim.position.set(-6, 3, -5); this.scene.add(rim);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 0.25, 40), new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: 0.6 }));
    ped.position.y = -0.125; this.ped = ped; this.scene.add(ped);
    // linear HDR target for the scene, then tone-map + sRGB into an 8-bit target we can read
    const halfFloatOk = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.rtScene = new THREE.WebGLRenderTarget(1, 1, { type: halfFloatOk ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 });
    this.rtOut = new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType });
    this.output = new OutputPass();
    this.cache = new Map();
    this.models = new Map();
    this.live = null;
    this.raf = null;
    this.buf = null;
  }

  model(kind, id) {
    const key = kind + ':' + id;
    if (this.models.has(key)) return this.models.get(key);
    let m;
    if (kind === 'reindeer') m = buildReindeer(REINDEER_BY_ID[id]);
    else if (kind === 'sleigh') m = buildSleigh(SLEIGH_BY_ID[id]);
    else if (kind === 'avatar') m = buildAvatar(AVATAR_BY_ID[id]);
    this.models.set(key, m);
    return m;
  }

  frame(kind, obj) {
    const c = this.camera;
    if (kind === 'reindeer') { c.position.set(4.4, 2.5, 5.6); c.lookAt(0, 1.35, 0.1); this.ped.scale.setScalar(1); }
    else if (kind === 'sleigh') { c.position.set(4.8, 3.2, 5.8); c.lookAt(0, 0.6, 0.15); this.ped.scale.setScalar(1.35); }
    else if (kind === 'avatar') { c.position.set(2.4, 2.0, 4.6); c.lookAt(0, 1.15, 0); this.ped.scale.setScalar(0.75); }
    else if (kind === 'rig') {
      const len = obj.userData.len || 4;
      const d = 8 + len * 1.45;
      c.position.set(d * 0.8, d * 0.42, d * 0.6); c.lookAt(0, 0.9, 0); this.ped.scale.setScalar(0.001);
    }
  }

  /** Render the preview scene at w×h pixels into a 2D canvas (the live one by default). */
  render(w, h, canvas = this.canvas, ctx = this.ctx2d) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const r = this.renderer;
    if (this.rtScene.width !== w || this.rtScene.height !== h) {
      this.rtScene.setSize(w, h); this.rtOut.setSize(w, h);
      this.buf = new Uint8Array(w * h * 4);
    }
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const img = ctx.createImageData(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const prevRT = r.getRenderTarget(), prevColor = r.getClearColor(new THREE.Color()), prevAlpha = r.getClearAlpha();
    const prevExposure = r.toneMappingExposure, prevShadowAuto = r.shadowMap.autoUpdate;
    r.toneMappingExposure = 1.15;
    r.shadowMap.autoUpdate = false;
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.rtScene); r.clear(); r.render(this.scene, this.camera);
    this.output.render(r, this.rtOut, this.rtScene);
    r.readRenderTargetPixels(this.rtOut, 0, 0, w, h, this.buf);
    r.setRenderTarget(prevRT); r.setClearColor(prevColor, prevAlpha);
    r.toneMappingExposure = prevExposure; r.shadowMap.autoUpdate = prevShadowAuto;
    // WebGL rows are bottom-up; flip and un-premultiply soft edges
    const src = this.buf, dst = img.data, row = w * 4;
    for (let y = 0; y < h; y++) {
      const s0 = (h - 1 - y) * row, d0 = y * row;
      for (let x = 0; x < row; x += 4) {
        const a = src[s0 + x + 3];
        if (a > 0 && a < 255) { const k = 255 / a; dst[d0 + x] = Math.min(255, src[s0 + x] * k); dst[d0 + x + 1] = Math.min(255, src[s0 + x + 1] * k); dst[d0 + x + 2] = Math.min(255, src[s0 + x + 2] * k); }
        else { dst[d0 + x] = src[s0 + x]; dst[d0 + x + 1] = src[s0 + x + 1]; dst[d0 + x + 2] = src[s0 + x + 2]; }
        dst[d0 + x + 3] = a;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  /** Animate a model for display. Avatars take (time, walkSpeed); reindeer/rigs take (time, mode, speed). */
  pose(kind, m, t) {
    if (kind === 'avatar') m.userData.update?.(t, 0);
    else if (kind === 'rig') m.userData.update?.(t, 'fly', 0.5);
    else m.userData.update?.(t, 'idle', 0.5);
  }

  /** Returns a cached PNG data URL thumbnail. */
  thumb(kind, id, size = 220) {
    const key = kind + id + size;
    if (this.cache.has(key)) return this.cache.get(key);
    const m = this.model(kind, id);
    const wasLive = this.live && this.live.m === m;
    if (!wasLive) this.scene.add(m);
    const rot = m.rotation.y;
    m.rotation.y = kind === 'avatar' ? 0.35 : kind === 'reindeer' ? 0.95 : 0.55;
    this.pose(kind, m, 0);
    const hidden = [];
    if (this.live && !wasLive) { this.live.m.visible = false; hidden.push(this.live.m); }
    this.frame(kind, m);
    this.render(size, size, this.thumbCanvas, this.thumbCtx);
    const url = this.thumbCanvas.toDataURL('image/png');
    hidden.forEach(o => { o.visible = true; });
    if (!wasLive) this.scene.remove(m); else m.rotation.y = rot;
    if (this.live) this.frame(this.live.kind, this.live.m);
    this.cache.set(key, url);
    return url;
  }

  /** Mount a live, slowly rotating preview into a container element. */
  mountLive(container, kind, id, opts = {}) {
    this.unmountLive();
    let m;
    if (kind === 'rig') {
      // centre the rig on its own middle so it spins in place
      const rig = buildSleighRig(SLEIGH_BY_ID[opts.sleigh], opts.team, AVATAR_BY_ID[opts.avatar]);
      const len = rig.userData.length + 1.6;
      rig.position.z = -(len / 2 - 1.6);
      m = new THREE.Group(); m.add(rig);
      m.userData.len = len; m.userData.rig = rig;
      m.userData.update = (t, mode, sp) => rig.userData.update(t, mode, sp);
    }
    else m = this.model(kind, id);
    this.scene.add(m);
    this.frame(kind, m);
    container.appendChild(this.canvas);
    const start = performance.now();
    let dragging = false, lastX = 0, rot = kind === 'rig' ? -0.5 : kind === 'reindeer' ? 0.95 : 0.5, last = 0;
    const down = e => { dragging = true; lastX = e.clientX; };
    const move = e => { if (!dragging) return; rot += (e.clientX - lastX) * 0.01; lastX = e.clientX; };
    const up = () => { dragging = false; };
    this.canvas.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    const scale = Math.min(1.25, window.devicePixelRatio || 1);
    const loop = (now) => {
      this.raf = requestAnimationFrame(loop);
      if (now - last < 40) return; // ~25 FPS is plenty for a turntable
      last = now;
      const t = (performance.now() - start) / 1000;
      if (!dragging) rot += kind === 'rig' ? 0.004 : 0.016;
      m.rotation.y = rot;
      this.pose(kind, m, t);
      const r = container.getBoundingClientRect();
      if (r.width > 0) this.render(Math.min(720, r.width * scale), Math.min(540, r.height * scale));
    };
    this.raf = requestAnimationFrame(loop);
    this.live = { m, kind, cleanup: () => { this.canvas.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); } };
  }

  unmountLive() {
    if (!this.live) return;
    cancelAnimationFrame(this.raf);
    this.scene.remove(this.live.m);
    if (this.live.kind === 'rig') disposeTree(this.live.m);
    this.live.cleanup();
    this.canvas.remove();
    this.live = null;
  }
}
