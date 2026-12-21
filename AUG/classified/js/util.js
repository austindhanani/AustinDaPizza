'use strict';
// Shared namespace + small helpers used by every module.
window.CL = {};

CL.U = (function () {
  const shadeCache = new Map();

  function hexToRgb(hex) {
    let c = hex.replace('#', '');
    if (c.length === 3) c = c.split('').map(x => x + x).join('');
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
  }

  return {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    rand: (a, b) => a + Math.random() * (b - a),
    randInt: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    pick: arr => arr[Math.floor(Math.random() * arr.length)],
    chance: p => Math.random() < p,
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
    dist: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1),

    // Liang-Barsky segment vs axis-aligned rect. Returns entry t in [0,1], or -1 if no hit.
    segRect(x1, y1, x2, y2, rx, ry, rw, rh) {
      let t0 = 0, t1 = 1;
      const dx = x2 - x1, dy = y2 - y1;
      const p = [-dx, dx, -dy, dy];
      const q = [x1 - rx, rx + rw - x1, y1 - ry, ry + rh - y1];
      for (let i = 0; i < 4; i++) {
        if (p[i] === 0) {
          if (q[i] < 0) return -1;
        } else {
          const r = q[i] / p[i];
          if (p[i] < 0) {
            if (r > t1) return -1;
            if (r > t0) t0 = r;
          } else {
            if (r < t0) return -1;
            if (r < t1) t1 = r;
          }
        }
      }
      return t0;
    },

    fmtTime(s) {
      s = Math.max(0, Math.floor(s));
      const m = Math.floor(s / 60), r = s % 60;
      return m + ':' + String(r).padStart(2, '0');
    },
    fmtMoney: n => '$' + Math.floor(n).toLocaleString('en-US'),
    esc: s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])),

    // amt in [-1,1]: negative darkens, positive lightens.
    shade(hex, amt) {
      const key = hex + amt;
      let v = shadeCache.get(key);
      if (v) return v;
      let [r, g, b] = hexToRgb(hex);
      if (amt < 0) { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
      else { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
      v = `rgb(${r | 0},${g | 0},${b | 0})`;
      shadeCache.set(key, v);
      return v;
    },
    rgba(hex, a) {
      const [r, g, b] = hexToRgb(hex);
      return `rgba(${r},${g},${b},${a})`;
    },

    roundRect(ctx, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    },
  };
})();
