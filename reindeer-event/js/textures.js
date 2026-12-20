// Procedural canvas textures (no image assets needed).
import * as THREE from 'three';

const cache = new Map();
function make(key, w, h, draw, { repeat = null, srgb = true } = {}) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  cache.set(key, t);
  return t;
}
const hex = c => '#' + new THREE.Color(c).getHexString();

export function glowTexture() {
  return make('glow', 128, 128, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.2, 'rgba(255,255,255,0.65)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.18)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
  });
}

export function snowflakeTexture() {
  return make('flake', 64, 64, (g, w) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.8)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(32, 32, 32, 0, Math.PI * 2); g.fill();
  });
}

export function sparkleTexture() {
  return make('sparkle', 64, 64, (g) => {
    g.translate(32, 32);
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 30);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    for (let i = 0; i < 2; i++) {
      g.save(); g.rotate(i * Math.PI / 4 * 2 + Math.PI / 4 * i);
      g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(3, -3, 30, 0); g.quadraticCurveTo(3, 3, 0, 30); g.quadraticCurveTo(-3, 3, -30, 0); g.quadraticCurveTo(-3, -3, 0, -30); g.fill();
      g.restore();
    }
  });
}

export function snowGroundTexture() {
  return make('snowground', 512, 512, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = Math.random() * 2.2;
      const v = 225 + Math.random() * 30;
      g.fillStyle = `rgba(${v - 12},${v - 4},${v + 10},${0.25 + Math.random() * 0.3})`;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random()})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    }
  }, { repeat: [60, 60] });
}

export function stripeTexture(c1, c2, n = 8, diagonal = true) {
  return make(`stripe${c1}${c2}${n}${diagonal}`, 256, 256, (g, w, h) => {
    g.fillStyle = hex(c1); g.fillRect(0, 0, w, h);
    g.fillStyle = hex(c2);
    const step = w / n;
    for (let i = -n; i < n * 2; i++) {
      g.beginPath();
      if (diagonal) { g.moveTo(i * step, 0); g.lineTo(i * step + step / 2, 0); g.lineTo(i * step + step / 2 + h, h); g.lineTo(i * step + h, h); }
      else { g.rect(i * step, 0, step / 2, h); }
      g.fill();
    }
  }, { repeat: [1, 1] });
}

export function woodTexture(base = 0x7a4a26) {
  return make('wood' + base, 256, 256, (g, w, h) => {
    const c = new THREE.Color(base);
    g.fillStyle = hex(base); g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      g.fillStyle = `rgba(0,0,0,0.25)`; g.fillRect(0, y, w, 2);
      for (let i = 0; i < 30; i++) {
        g.strokeStyle = `rgba(${c.r * 120 | 0},${c.g * 80 | 0},${c.b * 50 | 0},${0.2 + Math.random() * 0.25})`;
        g.beginPath(); const yy = y + 4 + Math.random() * 26; g.moveTo(0, yy);
        g.bezierCurveTo(w * 0.3, yy + Math.random() * 6 - 3, w * 0.6, yy + Math.random() * 6 - 3, w, yy); g.stroke();
      }
    }
  }, { repeat: [1, 1] });
}

export function logTexture() {
  return make('logs', 256, 256, (g, w, h) => {
    g.fillStyle = '#6b4226'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      const grd = g.createLinearGradient(0, y, 0, y + 32);
      grd.addColorStop(0, '#4a2c17'); grd.addColorStop(0.3, '#8a5a34'); grd.addColorStop(0.7, '#7a4c2a'); grd.addColorStop(1, '#3b2212');
      g.fillStyle = grd; g.fillRect(0, y, w, 32);
      for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(40,20,10,0.3)'; g.fillRect(Math.random() * w, y + 8 + Math.random() * 16, 20 + Math.random() * 40, 1.5); }
    }
  }, { repeat: [1, 1] });
}

export function brickTexture(base = '#a8432f') {
  return make('brick' + base, 256, 256, (g, w, h) => {
    g.fillStyle = '#d8cfc4'; g.fillRect(0, 0, w, h);
    const bh = 24, bw = 56;
    for (let r = 0; r < h / bh; r++) {
      for (let c = -1; c < w / bw + 1; c++) {
        const x = c * bw + (r % 2 ? bw / 2 : 0);
        g.fillStyle = base; g.globalAlpha = 0.8 + Math.random() * 0.2;
        g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
      }
    }
    g.globalAlpha = 1;
  }, { repeat: [1, 1] });
}

export function roofTexture(base = '#7a2a2a') {
  return make('roof' + base, 256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 10; r++) for (let c = 0; c < 9; c++) {
      const x = c * 32 + (r % 2 ? 16 : 0), y = r * 26;
      g.fillStyle = `rgba(0,0,0,${0.15 + Math.random() * 0.15})`;
      g.beginPath(); g.arc(x, y + 26, 16, Math.PI, 0); g.fill();
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`;
      g.beginPath(); g.arc(x, y + 24, 14, Math.PI, 0); g.fill();
    }
  }, { repeat: [1, 1] });
}

export function iceTexture() {
  return make('ice', 512, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#bfe8ff'); grd.addColorStop(0.5, '#9fd4f5'); grd.addColorStop(1, '#c9eeff');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 70; i++) {
      g.lineWidth = Math.random() * 1.5 + 0.3;
      g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 80; y += (Math.random() - 0.5) * 80; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.4})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }, { repeat: [4, 4] });
}

export function gingerTexture() {
  return make('ginger', 256, 256, (g, w, h) => {
    g.fillStyle = '#a8642a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(80,40,10,${Math.random() * 0.3})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.lineCap = 'round';
    for (let x = 0; x <= w; x += 64) { g.beginPath(); for (let y = 0; y <= h; y += 8) g.lineTo(x + Math.sin(y / 12) * 8, y); g.stroke(); }
    g.fillStyle = '#ff5c8a'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(32 + (i % 4) * 64, 32 + Math.floor(i / 4) * 80, 7, 0, 7); g.fill(); }
  }, { repeat: [1, 1] });
}

export function goldTexture() {
  return make('goldfilig', 256, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#ffe58a'); grd.addColorStop(0.5, '#d4a017'); grd.addColorStop(1, '#a87a0a');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,250,210,0.8)'; g.lineWidth = 3;
    for (let x = 0; x < w; x += 64) for (let y = 0; y < h; y += 64) {
      g.beginPath(); g.arc(x + 32, y + 32, 18, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(x + 32, y + 6); g.lineTo(x + 32, y + 58); g.moveTo(x + 6, y + 32); g.lineTo(x + 58, y + 32); g.stroke();
    }
  }, { repeat: [1, 1] });
}

export function floralTexture() {
  return make('floral', 256, 256, (g, w, h) => {
    g.fillStyle = '#ff7a2e'; g.fillRect(0, 0, w, h);
    const cols = ['#ffe14a', '#ffffff', '#ff3f7f', '#2fd3c0'];
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 10 + Math.random() * 10;
      g.fillStyle = cols[i % 4];
      for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.5, r * 0.3, a, 0, 7); g.fill(); }
      g.fillStyle = '#7a3a00'; g.beginPath(); g.arc(x, y, r * 0.25, 0, 7); g.fill();
    }
    g.fillStyle = '#1f8a3e';
    for (let i = 0; i < 20; i++) { const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.ellipse(x, y, 10, 4, Math.random() * 3, 0, 7); g.fill(); }
  }, { repeat: [2, 2] });
}

export function flakePatternTexture(base, color) {
  return make('flakepat' + base + color, 256, 256, (g, w, h) => {
    g.fillStyle = hex(base); g.fillRect(0, 0, w, h);
    g.strokeStyle = hex(color); g.lineWidth = 2.5; g.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const x = (i % 4) * 64 + 32 + (Math.floor(i / 4) % 2) * 32, y = Math.floor(i / 4) * 85 + 30, r = 14;
      for (let a = 0; a < 6; a++) {
        const an = a / 6 * Math.PI * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); g.stroke();
        const mx = x + Math.cos(an) * r * 0.6, my = y + Math.sin(an) * r * 0.6;
        g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.cos(an + 0.7) * 5, my + Math.sin(an + 0.7) * 5); g.moveTo(mx, my); g.lineTo(mx + Math.cos(an - 0.7) * 5, my + Math.sin(an - 0.7) * 5); g.stroke();
      }
    }
  }, { repeat: [2, 2] });
}

export function presentTexture(c1, c2) {
  return make('present' + c1 + c2, 128, 128, (g, w, h) => {
    g.fillStyle = hex(c1); g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.13)';
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) g.fillRect(i * 22, j * 22, 22, 22);
    g.fillStyle = hex(c2); g.fillRect(w / 2 - 10, 0, 20, h);
  });
}

// Text sign texture
export function textTexture(text, { w = 512, h = 128, bg = '#7a1020', fg = '#fff6d8', border = '#f2c94c', font = 'bold 64px "Baloo 2", "Trebuchet MS", sans-serif', emoji = '' } = {}) {
  return make('txt' + text + bg + fg + w + h + emoji, w, h, (g) => {
    if (bg) {
      g.fillStyle = bg; roundRect(g, 4, 4, w - 8, h - 8, 22); g.fill();
      g.lineWidth = 8; g.strokeStyle = border; roundRect(g, 8, 8, w - 16, h - 16, 18); g.stroke();
    }
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
    g.fillText((emoji ? emoji + ' ' : '') + text, w / 2, h / 2 + 4, w - 40);
  });
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export function skyStarsTexture() {
  return make('stars', 1024, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) {
      const y = Math.pow(Math.random(), 1.6) * h * 0.75;
      const b = Math.random();
      g.fillStyle = `rgba(255,255,${220 + Math.random() * 35},${b})`;
      g.fillRect(Math.random() * w, y, b > 0.9 ? 2 : 1, b > 0.9 ? 2 : 1);
    }
  });
}
