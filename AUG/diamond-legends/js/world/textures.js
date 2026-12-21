// Procedural canvas textures for the stadium, uniforms, and the ball.
import * as THREE from '../../vendor/three.module.min.js';
import { shade, textOn } from '../util.js';
import { logoDataURL } from '../logos.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

function noise(ctx, w, h, amount, alpha = 0.08) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.8;
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalAlpha = alpha;
  for (let i = 0; i < (w * h) / 60; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? '#000' : '#fff';
    ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1 + Math.random() * 2);
  }
  ctx.globalAlpha = 1;
}

// Mown grass in a checkerboard pattern, mapped in world space.
export function grassTexture() {
  const S = 512;
  const [c, ctx] = canvas(S, S);
  const a = '#3b8636', b = '#378030';
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
    ctx.fillStyle = (x + y) % 2 ? a : b;
    ctx.fillRect(x * S / 2, y * S / 2, S / 2, S / 2);
  }
  noise(ctx, S, S, 22, 0.12);
  return tex(c, [1, 1]);
}

export function dirtTexture() {
  const S = 256;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#b07a4a';
  ctx.fillRect(0, 0, S, S);
  noise(ctx, S, S, 30, 0.18);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = `rgba(${90 + Math.random() * 60},${60 + Math.random() * 30},30,0.25)`;
    ctx.beginPath();
    ctx.arc(Math.random() * S, Math.random() * S, Math.random() * 2.2, 0, 7);
    ctx.fill();
  }
  return tex(c, [1, 1]);
}

export function trackTexture() {
  const S = 128;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#8a5a35';
  ctx.fillRect(0, 0, S, S);
  noise(ctx, S, S, 34, 0.2);
  return tex(c, [1, 1]);
}

export function wallTexture() {
  const [c, ctx] = canvas(256, 64);
  ctx.fillStyle = '#1d4a35';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#163a29';
  for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 2, 64);
  ctx.fillStyle = '#f2c500';
  ctx.fillRect(0, 0, 256, 4);
  return tex(c, [1, 1]);
}

export function seatTexture() {
  const [c, ctx] = canvas(128, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#2a3140';
    ctx.fillRect(0, y, 128, 16);
    ctx.fillStyle = '#3c4659';
    ctx.fillRect(0, y, 128, 5);
    ctx.fillStyle = '#1a1f29';
    ctx.fillRect(0, y + 14, 128, 2);
  }
  // Aisles
  ctx.fillStyle = '#555c66';
  ctx.fillRect(60, 0, 8, 256);
  return tex(c, [24, 3]);
}

export function skyTexture() {
  const [c, ctx] = canvas(16, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#0b1230');
  g.addColorStop(0.35, '#1f2d63');
  g.addColorStop(0.62, '#5a4b8c');
  g.addColorStop(0.78, '#e2866a');
  g.addColorStop(0.86, '#f6c27a');
  g.addColorStop(1, '#2a2a3a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 512);
  return tex(c);
}

export function skylineTexture() {
  const [c, ctx] = canvas(1024, 128);
  ctx.clearRect(0, 0, 1024, 128);
  let x = 0;
  while (x < 1024) {
    const w = 20 + Math.random() * 50;
    const h = 30 + Math.random() * 95;
    ctx.fillStyle = '#141a2c';
    ctx.fillRect(x, 128 - h, w, h);
    for (let wy = 128 - h + 4; wy < 124; wy += 7) {
      for (let wx = x + 3; wx < x + w - 3; wx += 6) {
        if (Math.random() < 0.35) {
          ctx.fillStyle = Math.random() < 0.8 ? '#f7d58a' : '#9fd3ff';
          ctx.fillRect(wx, wy, 3, 3);
        }
      }
    }
    x += w + Math.random() * 6;
  }
  const t = tex(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function ballTexture() {
  const [c, ctx] = canvas(256, 128);
  ctx.fillStyle = '#f7f4ea';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#c8202a';
  ctx.lineWidth = 3;
  for (const off of [0, 128]) {
    ctx.beginPath();
    for (let x = 0; x <= 128; x += 2) {
      const y = 64 + Math.sin((x / 128) * Math.PI * 2) * 34 * (off ? -1 : 1);
      if (x === 0) ctx.moveTo(x + off, y);
      else ctx.lineTo(x + off, y);
    }
    ctx.stroke();
  }
  ctx.setLineDash([2, 3]);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(200,32,42,0.6)';
  ctx.stroke();
  return tex(c);
}

export function textTexture(text, { w = 512, h = 128, color = '#fff', bg = null, font = 'bold 72px Impact, Arial Black, sans-serif', stroke = null } = {}) {
  const [c, ctx] = canvas(w, h);
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineWidth = 6; ctx.strokeStyle = stroke; ctx.strokeText(text, w / 2, h / 2); }
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, h / 2);
  return tex(c);
}

// Wrap-around jersey: team wordmark on the chest (u≈0.25) and number on the back (u≈0.75).
export function jerseyTexture(team, kit, number, pattern, name = '') {
  const W = 512, H = 256;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = kit.jersey;
  ctx.fillRect(0, 0, W, H);
  const trim = kit.trim || team.secondary;
  ctx.fillStyle = trim;
  if (pattern === 'pinstripe') {
    ctx.globalAlpha = 0.55;
    for (let x = 0; x < W; x += 14) ctx.fillRect(x, 0, 2, H);
    ctx.globalAlpha = 1;
  } else if (pattern === 'stripes') {
    ctx.fillRect(0, H * 0.78, W, 10);
    ctx.fillRect(0, H * 0.84, W, 5);
  } else if (pattern === 'sash') {
    ctx.save();
    ctx.translate(W * 0.25, H * 0.5);
    ctx.rotate(-0.45);
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-120, -10, 240, 20);
    ctx.restore();
  }
  // Collar trim + placket.
  ctx.fillRect(0, 0, W, 8);
  ctx.globalAlpha = 0.9;
  ctx.fillRect(W * 0.25 - 2, 0, 4, H);
  ctx.globalAlpha = 1;
  // Chest wordmark.
  const word = (team.name || team.abbr).toUpperCase();
  const textColor = kit.jersey.toLowerCase() === team.primary.toLowerCase() ? team.secondary : team.primary;
  ctx.font = `bold ${word.length > 9 ? 30 : 38}px "Brush Script MT", Impact, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = shade(textColor, textOn(textColor) === '#ffffff' ? 0.75 : -0.6);
  ctx.save();
  ctx.translate(W * 0.25, H * 0.36);
  ctx.rotate(-0.06);
  ctx.strokeText(word, 0, 0);
  ctx.fillStyle = textColor;
  ctx.fillText(word, 0, 0);
  ctx.restore();
  // Small front number.
  ctx.font = 'bold 30px Impact, "Arial Black", sans-serif';
  ctx.strokeText(String(number), W * 0.18, H * 0.62);
  ctx.fillText(String(number), W * 0.18, H * 0.62);
  // Last name across the shoulders: short names get bigger letters, long names shrink to fit.
  const last = String(name || '').toUpperCase();
  if (last) {
    let size = last.length <= 3 ? 60 : last.length <= 5 ? 50 : last.length <= 7 ? 42 : 36;
    const maxW = W * 0.3; // width of the back that's visible on the model
    ctx.font = `bold ${size}px Impact, "Arial Black", sans-serif`;
    while (size > 14 && ctx.measureText(last).width > maxW) {
      size -= 2;
      ctx.font = `bold ${size}px Impact, "Arial Black", sans-serif`;
    }
    ctx.lineWidth = Math.max(3, size / 9);
    ctx.strokeText(last, W * 0.75, H * 0.2);
    ctx.fillText(last, W * 0.75, H * 0.2);
  }
  // Big back number.
  ctx.font = `bold ${last ? 96 : 110}px Impact, "Arial Black", sans-serif`;
  ctx.lineWidth = 8;
  const ny = last ? H * 0.6 : H * 0.52;
  ctx.strokeText(String(number), W * 0.75, ny);
  ctx.fillText(String(number), W * 0.75, ny);
  return tex(c);
}

// Coach's black T-shirt: just the team logo on the chest (no name or number).
export function coachShirtTexture(team) {
  const W = 512, H = 256;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = '#141414';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#222';
  ctx.fillRect(0, 0, W, 6);
  const t = tex(c);
  const img = new Image();
  img.onload = () => { ctx.drawImage(img, W * 0.25 - 45, H * 0.42 - 45, 90, 90); t.needsUpdate = true; };
  img.src = logoDataURL(team, 128);
  return t;
}

// Logo drawn from SVG into a texture (async image load).
export function logoTexture(team, size = 256, opts) {
  const [c, ctx] = canvas(size, size);
  const t = tex(c);
  const img = new Image();
  img.onload = () => {
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    t.needsUpdate = true;
  };
  img.src = logoDataURL(team, size, opts);
  return t;
}

export function loadImage(src) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

export function glowTexture(color = '#ffffff') {
  const [c, ctx] = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, color);
  g.addColorStop(0.2, color);
  g.addColorStop(0.45, 'rgba(255,255,255,0.25)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return tex(c);
}

export function markerTexture() {
  // Baseball-shaped landing marker for fly balls.
  const [c, ctx] = canvas(256, 256);
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ffcc00';
  ctx.stroke();
  ctx.strokeStyle = '#d0202a';
  ctx.lineWidth = 9;
  ctx.setLineDash([14, 9]);
  ctx.beginPath();
  ctx.arc(-10, 128, 96, -0.95, 0.95);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(266, 128, 96, Math.PI - 0.95, Math.PI + 0.95);
  ctx.stroke();
  return tex(c);
}
