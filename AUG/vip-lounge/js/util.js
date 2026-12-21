import * as THREE from 'three';

export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function angleLerp(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function canvasTex(w, h, draw) {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.canvas = c;
  t.userData.ctx = g;
  return t;
}

// Bright (HDR) unlit material so bloom picks it up.
export function glow(color, intensity = 2.5, opts = {}) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), ...opts });
}

export function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...opts });
}

export function mesh(geo, mat, x = 0, y = 0, z = 0, parent = null) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}

export function box(w, h, d, mat, x = 0, y = 0, z = 0, parent = null) {
  return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Neon text sign as a transparent plane.
export function neonSign(text, { color = '#ff3ec9', font = 'bold 120px Arial', w = 1024, h = 256, width = 6, intensity = 1.8, outline = true, sub = null, subColor = '#fff' } = {}) {
  const tex = canvasTex(w, h, (g) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = font;
    const cy = sub ? h * 0.42 : h / 2;
    for (const blur of [40, 20, 8]) {
      g.shadowColor = color; g.shadowBlur = blur;
      if (outline) { g.strokeStyle = color; g.lineWidth = 10; g.strokeText(text, w / 2, cy); }
      g.fillStyle = color; g.fillText(text, w / 2, cy);
    }
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillText(text, w / 2, cy);
    if (sub) {
      g.font = font.replace(/\d+px/, (m) => Math.round(parseInt(m) * 0.32) + 'px');
      g.shadowColor = subColor; g.shadowBlur = 16;
      g.fillStyle = subColor;
      g.fillText(sub, w / 2, h * 0.82);
    }
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: new THREE.Color(intensity, intensity, intensity), side: THREE.DoubleSide });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, width * h / w), mat);
  return m;
}

// Text label sprite (name tags, bubbles).
export function textSprite(text, { color = '#fff', bg = 'rgba(10,12,24,0.75)', size = 44, border = null, height = 0.32, bold = true } = {}) {
  const c = makeCanvas(16, 16);
  let g = c.getContext('2d');
  const font = `${bold ? 'bold ' : ''}${size}px Arial`;
  g.font = font;
  const tw = Math.ceil(g.measureText(text).width) + size;
  c.width = tw; c.height = Math.ceil(size * 1.6);
  g = c.getContext('2d');
  g.font = font;
  if (bg) { g.fillStyle = bg; roundRect(g, 2, 2, c.width - 4, c.height - 4, c.height / 2 - 2); g.fill(); }
  if (border) { g.strokeStyle = border; g.lineWidth = 4; roundRect(g, 2, 2, c.width - 4, c.height - 4, c.height / 2 - 2); g.stroke(); }
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
  s.scale.set(height * c.width / c.height, height, 1);
  return s;
}

export function glowSpriteTexture() {
  return canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,255,255,0.6)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
}

export function storeGet(key, def) {
  try { const v = localStorage.getItem('augvip.' + key); return v == null ? def : JSON.parse(v); } catch { return def; }
}
export function storeSet(key, val) {
  try { localStorage.setItem('augvip.' + key, JSON.stringify(val)); } catch { /* ignore */ }
}
