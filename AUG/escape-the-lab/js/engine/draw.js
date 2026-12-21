// Reusable canvas drawing helpers that give the lab its detailed, non-blocky look.

let hazardPatternCache = null;
function hazardStripePattern(ctx) {
  if (hazardPatternCache) return hazardPatternCache;
  const pc = document.createElement('canvas');
  pc.width = 20; pc.height = 20;
  const pctx = pc.getContext('2d');
  pctx.fillStyle = '#161a10';
  pctx.fillRect(0, 0, 20, 20);
  pctx.fillStyle = '#ffb703';
  pctx.save();
  pctx.translate(10, 10);
  pctx.rotate(Math.PI / 4);
  pctx.fillRect(-20, -5, 40, 10);
  pctx.restore();
  hazardPatternCache = ctx.createPattern(pc, 'repeat');
  return hazardPatternCache;
}

export function drawMetalPanel(ctx, x, y, w, h, opts = {}) {
  const { accent = '#34e2ff', rivets = true, hazard = false } = opts;
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#3a4756');
  grad.addColorStop(0.08, '#2a3540');
  grad.addColorStop(0.5, '#1a222b');
  grad.addColorStop(1, '#0e141b');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  if (hazard && h > 10) {
    ctx.fillStyle = hazardStripePattern(ctx);
    ctx.fillRect(x, y, w, Math.min(8, h));
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  ctx.strokeStyle = accent + '33';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + 0.5);
  ctx.lineTo(x + w, y + 0.5);
  ctx.stroke();

  if (rivets && w > 24) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    const count = Math.max(2, Math.floor(w / 46));
    for (let i = 0; i < count; i++) {
      const rx = x + 12 + (i * (w - 24)) / Math.max(1, count - 1);
      ctx.beginPath();
      ctx.arc(rx, y + 8, 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (h > 20) {
        ctx.beginPath();
        ctx.arc(rx, y + h - 8, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function drawGlassPanel(ctx, x, y, w, h) {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(120,210,255,0.22)');
  grad.addColorStop(0.5, 'rgba(60,140,190,0.10)');
  grad.addColorStop(1, 'rgba(30,80,110,0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(160,230,255,0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.15, y);
  ctx.lineTo(x + w * 0.35, y);
  ctx.lineTo(x + w * 0.15, y + h);
  ctx.lineTo(x + w * 0.05, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawPipe(ctx, x1, y1, x2, y2, opts = {}) {
  const { r = 7, color = '#3f5568' } = opts;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = r * 0.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1 - r * 0.4);
  ctx.lineTo(x2, y2 - r * 0.4);
  ctx.stroke();
  ctx.fillStyle = '#283743';
  ctx.beginPath(); ctx.arc(x1, y1, r + 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x2, y2, r + 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawWarningLight(ctx, x, y, t, color = '#ff3860') {
  const pulse = 0.5 + 0.5 * Math.sin(t * 6);
  ctx.save();
  const grad = ctx.createRadialGradient(x, y, 0, x, y, 22);
  grad.addColorStop(0, color + 'cc');
  grad.addColorStop(1, color + '00');
  ctx.fillStyle = grad;
  ctx.globalAlpha = 0.25 + pulse * 0.55;
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const SCREEN_LINES = [
  'SYS.INTEGRITY: 61%', 'CONTAINMENT BREACH', 'SUBJECT: AT LARGE',
  'DO NOT PRESS RED BTN', 'COFFEE MACHINE: OFFLINE', 'PROJECT ICARUS v4.2',
  'AUTH REQUIRED', 'PANIC LEVEL: RISING', '...calculating...', 'LAB RAT ESCAPED (again)',
];
let screenLineIndexSeed = 0;
export function drawScreen(ctx, x, y, w, h, t, seed = 0) {
  ctx.save();
  ctx.fillStyle = '#020a06';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#0c2015';
  ctx.strokeRect(x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const flicker = Math.random() > 0.985 ? 0.4 : 1;
  ctx.fillStyle = `rgba(70,255,140,${0.65 * flicker})`;
  ctx.font = '8px monospace';
  const lineIdx = Math.floor(t * 0.6 + seed) % SCREEN_LINES.length;
  ctx.fillText(SCREEN_LINES[lineIdx], x + 4, y + 12);
  ctx.fillStyle = `rgba(70,255,140,${0.3 * flicker})`;
  for (let i = 1; i < Math.floor(h / 10); i++) {
    ctx.fillRect(x + 4, y + 12 + i * 10, Math.max(4, (w - 8) * ((Math.sin(t + i + seed) + 1) / 2)), 3);
  }
  ctx.restore();
  ctx.restore();
}

export function drawHazardStripe(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = hazardStripePattern(ctx);
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
