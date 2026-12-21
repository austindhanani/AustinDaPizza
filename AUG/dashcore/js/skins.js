/*
 * DASHCORE — 10 cube skins. Each draws itself centred on (0,0) with side `s`.
 * `rotates` skins spin while airborne; the others stay upright and squash instead.
 */
(function () {
  'use strict';

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function base(ctx, s, fill, edge) {
    const h = s / 2;
    ctx.fillStyle = fill;
    ctx.fillRect(-h, -h, s, s);
    ctx.lineWidth = Math.max(1.5, s * 0.08);
    ctx.strokeStyle = edge;
    ctx.strokeRect(-h + ctx.lineWidth / 2, -h + ctx.lineWidth / 2, s - ctx.lineWidth, s - ctx.lineWidth);
  }

  function eyes(ctx, s, color, y) {
    ctx.fillStyle = color;
    const e = s * 0.13;
    ctx.fillRect(-s * 0.26, (y || -s * 0.12) - e / 2, e, e * 1.4);
    ctx.fillRect(s * 0.13, (y || -s * 0.12) - e / 2, e, e * 1.4);
  }

  const SKINS = [
    {
      id: 0, name: 'CORE', req: 0, rotates: false, color: '#7dff4f',
      draw(ctx, s) {
        base(ctx, s, '#7dff4f', '#1b5e12');
        ctx.fillStyle = '#21c1ff';
        ctx.fillRect(-s * 0.22, -s * 0.22, s * 0.44, s * 0.44);
        ctx.fillStyle = '#0b2a40';
        ctx.fillRect(-s * 0.1, -s * 0.1, s * 0.2, s * 0.2);
      }
    },
    {
      id: 1, name: 'EMBER', req: 100, rotates: true, color: '#ff7a1a',
      draw(ctx, s) {
        base(ctx, s, '#ff5a1f', '#6b1500');
        ctx.save();
        ctx.beginPath(); ctx.rect(-s / 2 + s * 0.08, -s / 2 + s * 0.08, s * 0.84, s * 0.84); ctx.clip();
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = s * 0.1;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath(); ctx.moveTo(i * s * 0.32 - s, s); ctx.lineTo(i * s * 0.32 + s, -s); ctx.stroke();
        }
        ctx.restore();
        ctx.fillStyle = '#fff3c4';
        ctx.fillRect(-s * 0.12, -s * 0.12, s * 0.24, s * 0.24);
      }
    },
    {
      id: 2, name: 'FROST', req: 250, rotates: false, color: '#9be7ff',
      draw(ctx, s) {
        base(ctx, s, '#bdf2ff', '#1d6f9c');
        ctx.strokeStyle = '#2aa7e6'; ctx.lineWidth = s * 0.08; ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          ctx.save(); ctx.rotate(i * Math.PI / 4);
          ctx.beginPath(); ctx.moveTo(0, -s * 0.3); ctx.lineTo(0, s * 0.3); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-s * 0.08, -s * 0.22); ctx.lineTo(0, -s * 0.14); ctx.lineTo(s * 0.08, -s * 0.22); ctx.stroke();
          ctx.restore();
        }
        ctx.lineCap = 'butt';
      }
    },
    {
      id: 3, name: 'BOLT', req: 500, rotates: true, color: '#b14dff',
      draw(ctx, s) {
        base(ctx, s, '#7a2cff', '#22005e');
        ctx.fillStyle = '#ffe94d';
        ctx.beginPath();
        ctx.moveTo(s * 0.08, -s * 0.36); ctx.lineTo(-s * 0.2, s * 0.04); ctx.lineTo(-s * 0.01, s * 0.04);
        ctx.lineTo(-s * 0.1, s * 0.36); ctx.lineTo(s * 0.22, -s * 0.06); ctx.lineTo(s * 0.03, -s * 0.06);
        ctx.closePath(); ctx.fill();
      }
    },
    {
      id: 4, name: 'GRIN', req: 750, rotates: false, color: '#ff4fa3',
      draw(ctx, s) {
        base(ctx, s, '#ff4fa3', '#6e0039');
        eyes(ctx, s, '#2b0016');
        ctx.fillStyle = '#2b0016';
        ctx.fillRect(-s * 0.26, s * 0.1, s * 0.52, s * 0.1);
        ctx.fillRect(-s * 0.26, s * 0.02, s * 0.09, s * 0.12);
        ctx.fillRect(s * 0.17, s * 0.02, s * 0.09, s * 0.12);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-s * 0.23, -s * 0.16, s * 0.05, s * 0.05);
        ctx.fillRect(s * 0.16, -s * 0.16, s * 0.05, s * 0.05);
      }
    },
    {
      id: 5, name: 'CIRCUIT', req: 1000, rotates: true, color: '#18f0c8',
      draw(ctx, s) {
        base(ctx, s, '#0b3b3a', '#18f0c8');
        ctx.strokeStyle = '#18f0c8'; ctx.lineWidth = s * 0.06;
        ctx.beginPath();
        ctx.moveTo(-s * 0.4, -s * 0.18); ctx.lineTo(-s * 0.12, -s * 0.18); ctx.lineTo(-s * 0.12, s * 0.2);
        ctx.moveTo(s * 0.4, s * 0.16); ctx.lineTo(s * 0.12, s * 0.16); ctx.lineTo(s * 0.12, -s * 0.24);
        ctx.moveTo(-s * 0.12, s * 0.2); ctx.lineTo(s * 0.2, s * 0.36);
        ctx.stroke();
        ctx.fillStyle = '#c8fff4';
        [[-0.12, 0.2], [0.12, -0.24], [-0.4, -0.18], [0.4, 0.16]].forEach(([x, y]) => {
          ctx.beginPath(); ctx.arc(x * s, y * s, s * 0.06, 0, Math.PI * 2); ctx.fill();
        });
      }
    },
    {
      id: 6, name: 'TARGET', req: 1500, rotates: true, color: '#ff2e4d',
      draw(ctx, s) {
        const c = ['#ff2e4d', '#ffffff', '#ff2e4d', '#ffffff'];
        for (let i = 0; i < 4; i++) {
          const k = s * (1 - i * 0.23);
          ctx.fillStyle = c[i];
          ctx.fillRect(-k / 2, -k / 2, k, k);
        }
        ctx.lineWidth = Math.max(1.5, s * 0.06); ctx.strokeStyle = '#5a0010';
        ctx.strokeRect(-s / 2 + ctx.lineWidth / 2, -s / 2 + ctx.lineWidth / 2, s - ctx.lineWidth, s - ctx.lineWidth);
      }
    },
    {
      id: 7, name: 'PRISM', req: 2000, rotates: true, color: '#ffffff',
      draw(ctx, s, t) {
        const hue = ((t || 0) * 90) % 360;
        const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
        for (let i = 0; i <= 4; i++) g.addColorStop(i / 4, `hsl(${(hue + i * 72) % 360},100%,60%)`);
        ctx.fillStyle = g; ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.lineWidth = Math.max(1.5, s * 0.07); ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.strokeRect(-s / 2 + ctx.lineWidth / 2, -s / 2 + ctx.lineWidth / 2, s - ctx.lineWidth, s - ctx.lineWidth);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.moveTo(0, -s * 0.26); ctx.lineTo(s * 0.22, 0); ctx.lineTo(0, s * 0.26); ctx.lineTo(-s * 0.22, 0); ctx.closePath(); ctx.fill();
      }
    },
    {
      id: 8, name: 'SHADOW', req: 3000, rotates: false, color: '#ff3df5',
      draw(ctx, s, t) {
        base(ctx, s, '#07040d', '#ff3df5');
        const blink = ((t || 0) % 3) < 0.12 ? 0.25 : 1;
        ctx.fillStyle = '#ff3df5';
        ctx.save(); ctx.scale(1, blink);
        ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.12); ctx.lineTo(-s * 0.06, -s * 0.02); ctx.lineTo(-s * 0.3, s * 0.06); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.12); ctx.lineTo(s * 0.06, -s * 0.02); ctx.lineTo(s * 0.3, s * 0.06); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.fillRect(-s * 0.16, s * 0.2, s * 0.32, s * 0.05);
      }
    },
    {
      id: 9, name: 'CROWN', req: 5000, rotates: true, color: '#ffcc00',
      draw(ctx, s) {
        const g = ctx.createLinearGradient(0, -s / 2, 0, s / 2);
        g.addColorStop(0, '#fff1a1'); g.addColorStop(0.5, '#ffcc00'); g.addColorStop(1, '#c47a00');
        ctx.fillStyle = g; ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.lineWidth = Math.max(1.5, s * 0.07); ctx.strokeStyle = '#6b3d00';
        ctx.strokeRect(-s / 2 + ctx.lineWidth / 2, -s / 2 + ctx.lineWidth / 2, s - ctx.lineWidth, s - ctx.lineWidth);
        ctx.fillStyle = '#6b3d00';
        ctx.beginPath();
        ctx.moveTo(-s * 0.3, s * 0.18); ctx.lineTo(-s * 0.3, -s * 0.16); ctx.lineTo(-s * 0.15, 0);
        ctx.lineTo(0, -s * 0.26); ctx.lineTo(s * 0.15, 0); ctx.lineTo(s * 0.3, -s * 0.16); ctx.lineTo(s * 0.3, s * 0.18);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ff2e4d';
        ctx.beginPath(); ctx.arc(0, s * 0.06, s * 0.06, 0, Math.PI * 2); ctx.fill();
      }
    }
  ];

  /** Draw a skin into a standalone preview canvas. */
  function drawPreview(canvas, skin, t, locked) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 64, h = canvas.clientHeight || 64;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    const s = Math.min(w, h) * 0.62;
    const bob = Math.sin((t || 0) * 3 + skin.id) * s * 0.05;
    ctx.translate(0, bob);
    if (skin.rotates && !locked) ctx.rotate(Math.sin((t || 0) * 1.6 + skin.id) * 0.25);
    if (locked) ctx.globalAlpha = 0.28;
    skin.draw(ctx, s, t || 0);
    ctx.restore();
  }

  window.DCSkins = { SKINS, drawPreview, roundRect: rr };
})();
