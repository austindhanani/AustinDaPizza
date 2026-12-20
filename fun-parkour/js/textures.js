// Procedural canvas textures & cached materials.
import * as THREE from 'three';

const texCache = new Map();

function canvasTex(key, size, draw, repeat = 1) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.repeat.set(repeat, repeat);
  texCache.set(key, t);
  return t;
}

export const Tex = {
  checker: (a = '#ffffff', b = '#222222') =>
    canvasTex(`checker${a}${b}`, 128, (g, s) => {
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          g.fillStyle = (x + y) % 2 ? a : b;
          g.fillRect((x * s) / 8, (y * s) / 8, s / 8, s / 8);
        }
    }),
  stripes: (a = '#ffcc00', b = '#222222') =>
    canvasTex(`stripes${a}${b}`, 128, (g, s) => {
      g.fillStyle = b;
      g.fillRect(0, 0, s, s);
      g.fillStyle = a;
      for (let i = -s; i < s * 2; i += 32) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + 16, 0);
        g.lineTo(i + 16 - s, s);
        g.lineTo(i - s, s);
        g.closePath();
        g.fill();
      }
    }),
  grid: (line = '#00ffff', bg = '#0a0420') =>
    canvasTex(`grid${line}${bg}`, 128, (g, s) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, s, s);
      g.strokeStyle = line;
      g.lineWidth = 4;
      g.strokeRect(2, 2, s - 4, s - 4);
    }),
  conveyor: () =>
    canvasTex('conveyor', 128, (g, s) => {
      g.fillStyle = '#2b2b2b';
      g.fillRect(0, 0, s, s);
      g.fillStyle = '#ffb300';
      for (let i = 0; i < 4; i++) {
        const y = (i * s) / 4;
        g.beginPath();
        g.moveTo(s * 0.2, y + 24);
        g.lineTo(s * 0.5, y + 6);
        g.lineTo(s * 0.8, y + 24);
        g.lineTo(s * 0.8, y + 30);
        g.lineTo(s * 0.5, y + 12);
        g.lineTo(s * 0.2, y + 30);
        g.fill();
      }
    }),
  noise: (base = '#5cc25c', spread = 30) =>
    canvasTex(`noise${base}${spread}`, 128, (g, s) => {
      g.fillStyle = base;
      g.fillRect(0, 0, s, s);
      const c = new THREE.Color(base);
      for (let i = 0; i < 1400; i++) {
        const k = ((Math.random() - 0.5) * spread) / 255;
        g.fillStyle = `rgba(${255 * clamp(c.r + k)},${255 * clamp(c.g + k)},${255 * clamp(c.b + k)},0.6)`;
        g.beginPath();
        g.arc(Math.random() * s, Math.random() * s, 1 + Math.random() * 2, 0, Math.PI * 2);
        g.fill();
      }
    }),
  lava: () =>
    canvasTex('lava', 256, (g, s) => {
      const grd = g.createLinearGradient(0, 0, s, s);
      grd.addColorStop(0, '#ff3d00');
      grd.addColorStop(0.5, '#ff9100');
      grd.addColorStop(1, '#ff1744');
      g.fillStyle = grd;
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(255,${200 + Math.random() * 55},80,${0.3 + Math.random() * 0.5})`;
        g.beginPath();
        g.arc(Math.random() * s, Math.random() * s, 4 + Math.random() * 18, 0, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < 25; i++) {
        g.fillStyle = 'rgba(120,0,0,0.35)';
        g.beginPath();
        g.arc(Math.random() * s, Math.random() * s, 6 + Math.random() * 14, 0, Math.PI * 2);
        g.fill();
      }
    }),
  arrow: () =>
    canvasTex('arrow', 128, (g, s) => {
      g.fillStyle = '#1e88e5';
      g.fillRect(0, 0, s, s);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(s / 2, 10);
      g.lineTo(s - 16, s / 2);
      g.lineTo(s * 0.65, s / 2);
      g.lineTo(s * 0.65, s - 10);
      g.lineTo(s * 0.35, s - 10);
      g.lineTo(s * 0.35, s / 2);
      g.lineTo(16, s / 2);
      g.closePath();
      g.fill();
    }),
};

function clamp(v) {
  return Math.max(0, Math.min(1, v));
}

const matCache = new Map();
/** Cached MeshStandardMaterial. opts: { emissive, emissiveIntensity, rough, metal, map, transparent, opacity } */
export function mat(color, opts = {}) {
  // Build the cache key by hand: JSON.stringify would call Texture.toJSON(),
  // which encodes the whole image as a PNG data URL (very slow).
  let key = String(color);
  for (const k of Object.keys(opts).sort()) {
    const v = opts[k];
    key += `|${k}=${v && v.isTexture ? v.uuid : v}`;
  }
  if (!opts.unique && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.55,
    metalness: opts.metal ?? 0.05,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    map: opts.map ?? null,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    flatShading: !!opts.flat,
  });
  if (!opts.unique) matCache.set(key, m);
  return m;
}

export function basic(color, opts = {}) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: opts.depthWrite ?? !opts.additive,
    side: opts.side ?? THREE.FrontSide,
    map: opts.map ?? null,
  });
}

/** A sprite showing text, for in-world signs. */
export function textSprite(text, { color = '#ffffff', bg = 'rgba(0,0,0,0.55)', size = 64, scale = 1, stroke = null } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = `900 ${size}px "Baloo 2", "Arial Rounded MT Bold", system-ui, sans-serif`;
  const lines = text.split('\n');
  const w = Math.max(...lines.map((l) => g.measureText(l).width)) + size;
  const h = lines.length * size * 1.15 + size * 0.5;
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  g.font = `900 ${size}px "Baloo 2", "Arial Rounded MT Bold", system-ui, sans-serif`;
  if (bg) {
    g.fillStyle = bg;
    roundRect(g, 0, 0, c.width, c.height, size * 0.4);
    g.fill();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((l, i) => {
    const y = size * 0.25 + size * 1.15 * (i + 0.5) + size * 0.05;
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = size * 0.16;
      g.strokeText(l, c.width / 2, y);
    }
    g.fillStyle = color;
    g.fillText(l, c.width / 2, y);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  const k = (scale * 0.01 * 64) / size;
  s.scale.set(c.width * k, c.height * k, 1);
  return s;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
