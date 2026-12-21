/* Procedural art: color utils, pillows, character rig, player, arenas. */
PF.Art = (function () {
  const W = 1280, H = 720, GROUND = 640;
  const PLATFORMS = [
    { x: 120, y: 480, w: 240 },
    { x: 920, y: 480, w: 240 },
    { x: 520, y: 340, w: 240 },
  ];
  let Q = PF.CONFIG.GRAPHICS.high; // current quality preset
  function setQuality(q) { Q = q; }

  // ---------- color helpers ----------
  function parse(hex) {
    let c = hex.replace('#', '');
    if (c.length === 3) c = c.split('').map((x) => x + x).join('');
    return [parseInt(c.substr(0, 2), 16), parseInt(c.substr(2, 2), 16), parseInt(c.substr(4, 2), 16)];
  }
  function shade(hex, amt) {
    if (!hex || hex[0] !== '#') return hex;
    let [r, g, b] = parse(hex);
    if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }
  function rgba(hex, a) { const [r, g, b] = parse(hex); return `rgba(${r},${g},${b},${a})`; }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function glow(ctx, color, blur) {
    if (Q.glow) { ctx.shadowColor = color; ctx.shadowBlur = blur; }
  }
  function noGlow(ctx) { ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; }
  function ellipse(ctx, x, y, rx, ry, fill) { ctx.beginPath(); ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); } }
  function star(ctx, x, y, r1, r2, n, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? r2 : r1, a = rot + (i * Math.PI) / n;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  }
  function bolt(ctx, x1, y1, x2, y2, jag, segs) {
    ctx.beginPath(); ctx.moveTo(x1, y1);
    for (let i = 1; i < segs; i++) {
      const f = i / segs;
      ctx.lineTo(x1 + (x2 - x1) * f + (Math.random() - 0.5) * jag, y1 + (y2 - y1) * f + (Math.random() - 0.5) * jag * 0.3);
    }
    ctx.lineTo(x2, y2);
  }
  // Seeded RNG so pre-rendered backgrounds are stable
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  // =====================================================================
  //  PILLOWS
  // =====================================================================
  function pillowPath(ctx, w, h) {
    const hw = w / 2, hh = h / 2, ix = w * 0.06, iy = h * 0.09;
    ctx.beginPath();
    ctx.moveTo(-hw, -hh);
    ctx.quadraticCurveTo(0, -hh + iy, hw, -hh);
    ctx.quadraticCurveTo(hw - ix, 0, hw, hh);
    ctx.quadraticCurveTo(0, hh - iy, -hw, hh);
    ctx.quadraticCurveTo(-hw + ix, 0, -hw, -hh);
    ctx.closePath();
  }
  // Draw pillow centered at origin. p = pillow def.
  function drawPillow(ctx, p, w, h, t, opts) {
    opts = opts || {};
    const c = p.colors;
    t = t || 0;
    ctx.save();
    if (p.glow && Q.glow) { ctx.shadowColor = p.glow; ctx.shadowBlur = 18 + Math.sin(t * 5) * 6; }
    else if (opts.shadow !== false && Q.shadows) { ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3; }
    pillowPath(ctx, w, h);
    ctx.fillStyle = c.main; ctx.fill();
    noGlow(ctx); ctx.shadowOffsetY = 0;
    ctx.save();
    pillowPath(ctx, w, h); ctx.clip();
    patternLayer(ctx, p, w, h, t);
    // puffy shading
    let g = ctx.createRadialGradient(-w * 0.18, -h * 0.25, 2, 0, 0, Math.max(w, h) * 0.65);
    g.addColorStop(0, rgba(toHex(c.light), 0.75)); g.addColorStop(0.45, rgba(toHex(c.light), 0.0));
    g.addColorStop(0.8, rgba(toHex(c.dark), 0.35)); g.addColorStop(1, rgba(toHex(c.dark), 0.85));
    ctx.fillStyle = g; ctx.fillRect(-w, -h, w * 2, h * 2);
    // center crease
    ctx.strokeStyle = rgba(toHex(c.dark), 0.25); ctx.lineWidth = Math.max(1, w * 0.02);
    ctx.beginPath(); ctx.moveTo(-w * 0.25, h * 0.05); ctx.quadraticCurveTo(0, h * 0.18, w * 0.28, h * 0.02); ctx.stroke();
    ctx.restore();
    // seam stitching
    ctx.save(); ctx.scale(0.86, 0.8); pillowPath(ctx, w, h); ctx.restore();
    ctx.setLineDash([Math.max(2, w * 0.05), Math.max(2, w * 0.04)]);
    ctx.strokeStyle = rgba(toHex(c.trim), 0.75); ctx.lineWidth = Math.max(1, w * 0.018); ctx.stroke();
    ctx.setLineDash([]);
    // outline
    pillowPath(ctx, w, h);
    ctx.strokeStyle = p.pattern === 'austin' ? c.trim : shade(toHex(c.dark), -0.35); ctx.lineWidth = Math.max(1.2, w * 0.03);
    if (p.pattern === 'austin') glow(ctx, '#2f8bff', 14);
    ctx.stroke(); noGlow(ctx);
    emblemLayer(ctx, p, w, h, t);
    if (p.tassels) {
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
        const x = sx * w / 2, y = sy * h / 2;
        ctx.fillStyle = p.tassels;
        ctx.beginPath(); ctx.arc(x, y, w * 0.035, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = p.tassels; ctx.lineWidth = w * 0.015;
        for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sx * w * 0.06 + k * w * 0.015, y + sy * h * 0.12); ctx.stroke(); }
      });
    }
    // gloss
    ctx.globalAlpha = 0.5;
    ellipse(ctx, -w * 0.2, -h * 0.28, w * 0.16, h * 0.07, 'rgba(255,255,255,0.55)');
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  const hexCache = {};
  function toHex(c) { return c; }

  function patternLayer(ctx, p, w, h, t) {
    const c = p.colors;
    switch (p.pattern) {
      case 'plain':
        ctx.strokeStyle = 'rgba(0,0,0,0.04)'; ctx.lineWidth = 1;
        for (let x = -w; x < w; x += w * 0.05) { ctx.beginPath(); ctx.moveTo(x, -h); ctx.lineTo(x + h, h); ctx.stroke(); }
        break;
      case 'stripes':
        ctx.fillStyle = rgba(c.trim, 0.55);
        for (let x = -w; x < w; x += w * 0.18) { ctx.beginPath(); ctx.moveTo(x, -h); ctx.lineTo(x + w * 0.08, -h); ctx.lineTo(x + w * 0.08 + h, h); ctx.lineTo(x + h, h); ctx.fill(); }
        break;
      case 'hearts':
        ctx.fillStyle = rgba(c.accent, 0.7);
        for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) heart(ctx, i * w * 0.2 + (j % 2) * w * 0.1, j * h * 0.3, w * 0.045);
        break;
      case 'rivets': {
        ctx.strokeStyle = rgba(c.trim, 0.6); ctx.lineWidth = w * 0.02;
        ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(w, 0); ctx.moveTo(0, -h); ctx.lineTo(0, h); ctx.stroke();
        ctx.fillStyle = c.light;
        for (const [x, y] of [[-0.3, -0.25], [0.3, -0.25], [-0.3, 0.25], [0.3, 0.25], [-0.1, -0.25], [0.1, 0.25]]) { ctx.beginPath(); ctx.arc(x * w, y * h, w * 0.025, 0, 7); ctx.fill(); }
        break; }
      case 'laurel':
        ctx.strokeStyle = rgba(c.accent, 0.8); ctx.lineWidth = w * 0.02;
        for (let s = -1; s <= 1; s += 2) {
          ctx.beginPath(); ctx.arc(0, h * 0.05, w * 0.2, s < 0 ? Math.PI * 0.55 : Math.PI * 0.05, s < 0 ? Math.PI * 0.95 : Math.PI * 0.45); ctx.stroke();
          for (let k = 0; k < 4; k++) { const a = (s < 0 ? Math.PI * 0.6 : Math.PI * 0.1) + k * 0.1 * Math.PI; ellipse(ctx, Math.cos(a) * w * 0.2, h * 0.05 + Math.sin(a) * w * 0.2 - w * 0.03, w * 0.03, w * 0.015, rgba(c.accent, 0.8)); }
        }
        break;
      case 'cross':
        ctx.fillStyle = rgba(c.accent, 0.55);
        ctx.fillRect(-w * 0.04, -h * 0.32, w * 0.08, h * 0.64); ctx.fillRect(-w * 0.17, -h * 0.12, w * 0.34, h * 0.13);
        break;
      case 'damask':
        ctx.fillStyle = rgba(c.accent, 0.35);
        for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) { const x = i * w * 0.16 + (j % 2) * w * 0.08, y = j * h * 0.24; ctx.beginPath(); ctx.moveTo(x, y - h * 0.08); ctx.lineTo(x + w * 0.04, y); ctx.lineTo(x, y + h * 0.08); ctx.lineTo(x - w * 0.04, y); ctx.fill(); }
        break;
      case 'facets':
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
        for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * w * 0.15, -h); ctx.lineTo(i * w * 0.15 + w * 0.2, h); ctx.moveTo(i * w * 0.15, -h); ctx.lineTo(i * w * 0.15 - w * 0.2, h); ctx.stroke(); }
        ctx.fillStyle = 'rgba(180,240,255,0.35)';
        ctx.beginPath(); ctx.moveTo(-w * 0.3, -h * 0.3); ctx.lineTo(0, -h * 0.1); ctx.lineTo(-w * 0.15, h * 0.3); ctx.fill();
        break;
      case 'magma': {
        ctx.strokeStyle = c.trim; ctx.lineWidth = w * 0.025; glow(ctx, '#ff6a1a', 10);
        const r = rng(7);
        for (let i = 0; i < 6; i++) { let x = (r() - 0.5) * w, y = (r() - 0.5) * h; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * w * 0.25; y += (r() - 0.5) * h * 0.3; ctx.lineTo(x, y); } ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3 + i); ctx.stroke(); }
        ctx.globalAlpha = 1; noGlow(ctx);
        break; }
      case 'snow':
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(1, w * 0.012);
        for (const [x, y, s] of [[-0.28, -0.2, 0.07], [0.25, 0.15, 0.08], [0.05, -0.1, 0.05], [-0.15, 0.25, 0.05], [0.33, -0.25, 0.04]]) snowflake(ctx, x * w, y * h, s * w);
        break;
      case 'celestial':
        ctx.fillStyle = rgba(c.trim, 0.8);
        for (const [x, y, s] of [[-0.3, -0.2, 0.04], [0.28, 0.2, 0.05], [0.3, -0.25, 0.03], [-0.25, 0.25, 0.03]]) { star(ctx, x * w, y * h, s * w, s * w * 0.4, 5, t); ctx.fill(); }
        break;
      case 'shadow': {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, w * 0.6);
        g.addColorStop(0, '#4a2a80'); g.addColorStop(1, '#05020c'); ctx.fillStyle = g; ctx.fillRect(-w, -h, w * 2, h * 2);
        ctx.strokeStyle = 'rgba(159,107,255,0.55)'; ctx.lineWidth = w * 0.025;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let a = 0; a < 6.3; a += 0.2) { const r = w * (0.05 + a * 0.05); ctx.lineTo(Math.cos(a + t * 1.5 + i * 2.1) * r, Math.sin(a + t * 1.5 + i * 2.1) * r * 0.65); } ctx.stroke(); }
        break; }
      case 'super':
        ctx.fillStyle = rgba('#2a4ad8', 0.85); ctx.fillRect(-w, h * 0.12, w * 2, h);
        ctx.fillStyle = rgba(c.trim, 0.9); ctx.fillRect(-w, h * 0.08, w * 2, h * 0.06);
        break;
      case 'titan': {
        ctx.strokeStyle = 'rgba(30,20,10,0.55)'; ctx.lineWidth = w * 0.02;
        const r = rng(11); for (let i = 0; i < 5; i++) { let x = (r() - 0.5) * w, y = (r() - 0.5) * h; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (r() - 0.5) * w * 0.3; y += (r() - 0.5) * h * 0.3; ctx.lineTo(x, y); } ctx.stroke(); }
        ctx.strokeStyle = c.trim; glow(ctx, '#ffb03a', 10); ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3);
        ctx.beginPath(); ctx.moveTo(-w * 0.35, -h * 0.1); ctx.lineTo(-w * 0.1, h * 0.05); ctx.lineTo(w * 0.05, -h * 0.15); ctx.lineTo(w * 0.32, h * 0.12); ctx.stroke();
        ctx.globalAlpha = 1; noGlow(ctx);
        break; }
      case 'galaxy': {
        const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
        g.addColorStop(0, '#0d0530'); g.addColorStop(0.4, '#4a1d8f'); g.addColorStop(0.7, '#b0408f'); g.addColorStop(1, '#0a2a5a');
        ctx.fillStyle = g; ctx.fillRect(-w, -h, w * 2, h * 2);
        const r = rng(23); for (let i = 0; i < 26; i++) { const s = r() * w * 0.012 + 0.6; ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i)); ellipse(ctx, (r() - 0.5) * w, (r() - 0.5) * h, s, s, '#ffffff'); }
        ctx.globalAlpha = 1;
        break; }
      case 'glitch': {
        ctx.fillStyle = '#050505'; ctx.fillRect(-w, -h, w * 2, h * 2);
        const r = rng(Math.floor(t * 8) + 3);
        for (let i = 0; i < 9; i++) { ctx.fillStyle = ['#ff2a6a', '#2affd5', '#ffffff'][i % 3]; ctx.globalAlpha = 0.3 + r() * 0.5; ctx.fillRect((r() - 0.5) * w, (r() - 0.5) * h, r() * w * 0.4, h * 0.04 + r() * h * 0.05); }
        ctx.globalAlpha = 1;
        break; }
      case 'pumpkin':
        ctx.strokeStyle = rgba(c.dark, 0.5); ctx.lineWidth = w * 0.02;
        for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * w * 0.12, -h); ctx.quadraticCurveTo(i * w * 0.2, 0, i * w * 0.12, h); ctx.stroke(); }
        break;
      case 'ghost':
        for (let i = 0; i < 4; i++) ellipse(ctx, (i - 1.5) * w * 0.25, h * 0.3 + Math.sin(t * 3 + i) * 2, w * 0.1, h * 0.12, 'rgba(180,200,255,0.25)');
        break;
      case 'austin': {
        // black base with electric blue diagonal energy stripes
        const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
        g.addColorStop(0, '#05070d'); g.addColorStop(0.5, '#0e1530'); g.addColorStop(1, '#020309');
        ctx.fillStyle = g; ctx.fillRect(-w, -h, w * 2, h * 2);
        ctx.strokeStyle = '#2f8bff'; ctx.lineWidth = w * 0.035; glow(ctx, '#2f8bff', 12);
        for (let i = -2; i <= 2; i++) {
          ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 3 + i));
          ctx.beginPath(); const x0 = i * w * 0.32 - w * 0.2;
          ctx.moveTo(x0, -h); ctx.lineTo(x0 + w * 0.12, -h * 0.1); ctx.lineTo(x0 + w * 0.04, -h * 0.05); ctx.lineTo(x0 + w * 0.2, h); ctx.stroke();
        }
        ctx.globalAlpha = 1; noGlow(ctx);
        break; }
      default: break;
    }
  }
  function emblemLayer(ctx, p, w, h, t) {
    const c = p.colors;
    switch (p.pattern) {
      case 'crown':
        ctx.fillStyle = c.trim; ctx.beginPath();
        ctx.moveTo(-w * 0.14, h * 0.1); ctx.lineTo(-w * 0.14, -h * 0.1); ctx.lineTo(-w * 0.07, 0); ctx.lineTo(0, -h * 0.16); ctx.lineTo(w * 0.07, 0); ctx.lineTo(w * 0.14, -h * 0.1); ctx.lineTo(w * 0.14, h * 0.1); ctx.closePath(); ctx.fill();
        break;
      case 'gems': case 'facets': case 'celestial': {
        const gc = p.gem || '#fff';
        glow(ctx, gc, 14);
        ctx.fillStyle = gc; ctx.beginPath(); ctx.moveTo(0, -h * 0.15); ctx.lineTo(w * 0.08, 0); ctx.lineTo(0, h * 0.15); ctx.lineTo(-w * 0.08, 0); ctx.closePath(); ctx.fill();
        noGlow(ctx);
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.moveTo(0, -h * 0.15); ctx.lineTo(w * 0.03, -h * 0.02); ctx.lineTo(-w * 0.03, -h * 0.02); ctx.fill();
        if (p.pattern === 'celestial') { ctx.strokeStyle = rgba('#ffd84a', 0.9); ctx.lineWidth = w * 0.015; ctx.beginPath(); ctx.ellipse(0, 0, w * 0.18, h * 0.12, 0, 0, 7); ctx.stroke(); }
        break; }
      case 'bolt':
        ctx.fillStyle = c.trim; glow(ctx, '#7fd4ff', 10);
        ctx.beginPath(); ctx.moveTo(w * 0.05, -h * 0.32); ctx.lineTo(-w * 0.1, h * 0.04); ctx.lineTo(0, h * 0.04); ctx.lineTo(-w * 0.05, h * 0.32); ctx.lineTo(w * 0.12, -h * 0.06); ctx.lineTo(w * 0.01, -h * 0.06); ctx.closePath(); ctx.fill();
        noGlow(ctx);
        break;
      case 'super':
        glow(ctx, '#ffd84a', 12); ctx.fillStyle = c.trim; star(ctx, 0, -h * 0.05, w * 0.13, w * 0.055, 5, -Math.PI / 2); ctx.fill(); noGlow(ctx);
        break;
      case 'galaxy':
        glow(ctx, '#ff8ae0', 16); ctx.strokeStyle = 'rgba(255,200,255,0.8)'; ctx.lineWidth = w * 0.015;
        for (let i = 0; i < 2; i++) { ctx.beginPath(); for (let a = 0; a < 9; a += 0.25) { const r = w * 0.015 * a * 1.3; ctx.lineTo(Math.cos(a + t + i * Math.PI) * r, Math.sin(a + t + i * Math.PI) * r * 0.6); } ctx.stroke(); }
        ellipse(ctx, 0, 0, w * 0.04, w * 0.04, '#ffffff'); noGlow(ctx);
        break;
      case 'glitch':
        ctx.font = `bold ${Math.round(w * 0.3)}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ff2a6a'; ctx.fillText('?', -w * 0.02, 0); ctx.fillStyle = '#2affd5'; ctx.fillText('?', w * 0.02, 0); ctx.fillStyle = '#ffffff'; ctx.fillText('?', 0, 0);
        ctx.textBaseline = 'alphabetic';
        break;
      case 'shadow':
        glow(ctx, '#9f6bff', 14); ellipse(ctx, -w * 0.08, -h * 0.02, w * 0.04, h * 0.05, '#c9a8ff'); ellipse(ctx, w * 0.08, -h * 0.02, w * 0.04, h * 0.05, '#c9a8ff'); noGlow(ctx);
        break;
      case 'pumpkin':
        ctx.fillStyle = '#3a1a00';
        ctx.beginPath(); ctx.moveTo(-w * 0.16, -h * 0.05); ctx.lineTo(-w * 0.08, -h * 0.2); ctx.lineTo(-w * 0.02, -h * 0.05); ctx.fill();
        ctx.beginPath(); ctx.moveTo(w * 0.16, -h * 0.05); ctx.lineTo(w * 0.08, -h * 0.2); ctx.lineTo(w * 0.02, -h * 0.05); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-w * 0.2, h * 0.08); ctx.lineTo(-w * 0.1, h * 0.22); ctx.lineTo(0, h * 0.12); ctx.lineTo(w * 0.1, h * 0.22); ctx.lineTo(w * 0.2, h * 0.08); ctx.lineTo(0, h * 0.15); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2a6a1a'; ctx.fillRect(-w * 0.02, -h * 0.5, w * 0.04, h * 0.12);
        break;
      case 'ghost':
        ellipse(ctx, -w * 0.09, -h * 0.05, w * 0.04, h * 0.08, '#2a3150'); ellipse(ctx, w * 0.09, -h * 0.05, w * 0.04, h * 0.08, '#2a3150');
        ellipse(ctx, 0, h * 0.15, w * 0.04, h * 0.06, '#2a3150');
        break;
      case 'austin': {
        // glowing "A" emblem
        glow(ctx, '#5fd0ff', 16);
        ctx.strokeStyle = '#5fd0ff'; ctx.lineWidth = w * 0.05; ctx.lineJoin = 'miter';
        ctx.beginPath(); ctx.moveTo(-w * 0.12, h * 0.22); ctx.lineTo(0, -h * 0.25); ctx.lineTo(w * 0.12, h * 0.22);
        ctx.moveTo(-w * 0.07, h * 0.05); ctx.lineTo(w * 0.07, h * 0.05); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w * 0.015; ctx.stroke();
        noGlow(ctx);
        break; }
      default: break;
    }
  }
  function heart(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.6, y - s * 1.3, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.6, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s * 0.9); ctx.fill();
  }
  function snowflake(ctx, x, y, s) {
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s); ctx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); ctx.stroke(); }
  }

  // =====================================================================
  //  CHARACTER RIG (local units: feet at 0,0; up is -y; facing +x)
  // =====================================================================
  const LEG1 = 18, LEG2 = 17, TORSO = 36, ARM1 = 16, ARM2 = 15, HEAD = 15;

  function limb(ctx, x, y, a1, l1, a2, l2, w, col, outline) {
    const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
    const ex = kx + Math.sin(a2) * l2, ey = ky + Math.cos(a2) * l2;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(kx, ky); ctx.lineTo(ex, ey);
    ctx.strokeStyle = outline; ctx.lineWidth = w + 3.5; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - w * 0.18, y); ctx.lineTo(kx - w * 0.18, ky); ctx.lineTo(ex - w * 0.18, ey);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = w * 0.35; ctx.stroke();
    return { kx, ky, ex, ey };
  }

  // Build a pose from an entity's animation state.
  function poseFor(e, t) {
    const P = { legF: [0.05, -0.05], legB: [-0.05, -0.1], armF: [0.25, 0.5], armB: [-0.2, 0.3], lean: 0, bob: 0, crouch: 0, headTilt: 0 };
    const pt = e.poseT || 0;
    switch (e.pose) {
      case 'walk': case 'run': {
        const ph = e.walkPhase || t * 10; const amp = e.pose === 'run' ? 0.75 : 0.55;
        const s = Math.sin(ph);
        P.legF = [s * amp, s * amp - 0.5 * Math.max(0, -Math.cos(ph))];
        P.legB = [-s * amp, -s * amp - 0.5 * Math.max(0, Math.cos(ph))];
        P.armF = [-s * 0.6 + 0.1, -s * 0.6 + 0.6]; P.armB = [s * 0.6, s * 0.6 + 0.5];
        P.bob = Math.abs(Math.cos(ph)) * 2.5; P.lean = e.pose === 'run' ? 0.12 : 0.05;
        break; }
      case 'jump': case 'fall':
        P.legF = [0.7, -0.5]; P.legB = [-0.2, -0.9]; P.armF = [2.4, 2.6]; P.armB = [-2.2, -2.4];
        if (e.pose === 'fall') { P.armF = [1.8, 2.0]; P.armB = [-1.8, -2.0]; P.legF = [0.3, 0.1]; }
        break;
      case 'windup':
        P.armF = [3.4, 3.7]; P.armB = [2.6, 2.9]; P.lean = -0.12; P.crouch = 4 + Math.sin(pt * 40) * 0.8;
        P.legF = [0.35, 0.15]; P.legB = [-0.35, -0.15];
        break;
      case 'attack':
        P.armF = [1.15, 1.1]; P.armB = [-0.5, -0.2]; P.lean = 0.25; P.legF = [0.5, 0.2]; P.legB = [-0.5, -0.3]; P.crouch = 3;
        break;
      case 'cast':
        P.armF = [2.7, 3.0]; P.armB = [-2.7, -3.0]; P.bob = Math.sin(pt * 12) * 1.5; P.lean = -0.08;
        break;
      case 'point':
        P.armF = [1.6, 1.6]; P.armB = [-0.3, 0]; P.lean = 0.05;
        break;
      case 'slam':
        P.armF = [0.5, 0.2]; P.armB = [-0.5, -0.2]; P.crouch = 14; P.lean = 0.3; P.legF = [0.8, -0.2]; P.legB = [-0.8, 0.2];
        break;
      case 'charge':
        P.lean = 0.5; P.armF = [1.0, 1.0]; P.armB = [-0.8, -0.6];
        { const ph = t * 18, s = Math.sin(ph); P.legF = [s * 0.8, s * 0.8 - 0.6]; P.legB = [-s * 0.8, -s * 0.8 - 0.6]; }
        break;
      case 'block':
        P.armF = [1.45, 2.6]; P.armB = [0.6, 1.2]; P.crouch = 5; P.legF = [0.45, 0.1]; P.legB = [-0.45, -0.1]; P.lean = 0.08;
        break;
      case 'stun': case 'distracted':
        P.armF = [0.1, 0.0]; P.armB = [-0.1, 0]; P.headTilt = Math.sin(t * 6) * 0.25; P.crouch = 3; P.lean = -0.05;
        break;
      case 'hurt':
        P.lean = -0.25; P.armF = [0.8, 1.5]; P.armB = [-0.9, -1.5]; P.headTilt = -0.2;
        break;
      case 'taunt':
        P.armF = [2.9, 3.0]; P.armB = [-0.5, -1.5]; P.bob = Math.abs(Math.sin(pt * 10)) * 3;
        break;
      default: { // idle
        const b = Math.sin(t * 2.6 + (e.seed || 0));
        P.bob = b * 1.2; P.armF = [0.25 + b * 0.05, 0.55]; P.armB = [-0.25 - b * 0.05, -0.1];
      }
    }
    return P;
  }

  /* opts: s (scale), f (facing), skin, top, bottom, shoe, outline, torsoW, hipW, belly,
     robe(color), hooks: back, torsoDecor, face, head, held, heldBack, legW, armW */
  function drawRig(ctx, x, y, P, o, t) {
    const s = o.s || 1, f = o.f || 1;
    const OL = o.outline || '#1a1424';
    const legW = o.legW || 10, armW = o.armW || 8.5, tw = o.torsoW || 26, hw = o.hipW || 22;
    ctx.save();
    ctx.translate(x, y); ctx.scale(s * f, s);
    // shadow
    if (!o.noShadow) { ctx.save(); ctx.globalAlpha = 0.28; ellipse(ctx, 0, 0, tw * 0.9, 4, '#000'); ctx.restore(); }
    const hipY = -(LEG1 + LEG2) + P.crouch * 0.6 - P.bob;
    if (o.back) o.back(ctx, { hipY, t });
    // back leg / arm
    const hipX = 0;
    const shoulderY = hipY - TORSO;
    ctx.save();
    ctx.translate(hipX, hipY); ctx.rotate(P.lean); ctx.translate(-hipX, -hipY);
    const sx = Math.sin(P.lean);
    ctx.restore();
    const shX = sx * TORSO, shY = hipY - Math.cos(P.lean) * TORSO;
    // back arm
    const backShoulder = { x: shX - tw * 0.25, y: shY + 4 };
    const ba = limb(ctx, backShoulder.x, backShoulder.y, P.armB[0], ARM1, P.armB[1], ARM2, armW, shade(o.sleeve || o.top, -0.25), OL);
    hand(ctx, ba.ex, ba.ey, armW * 0.62, shade(o.glove || o.skin, -0.2), OL);
    if (o.heldBack) { ctx.save(); ctx.translate(ba.ex, ba.ey); ctx.rotate(Math.PI / 2 - (P.armB[1])); o.heldBack(ctx, t); ctx.restore(); }
    // back leg
    const bl = limb(ctx, -hw * 0.22, hipY, P.legB[0], LEG1, P.legB[1], LEG2, legW, shade(o.bottom, -0.25), OL);
    foot(ctx, bl.ex, bl.ey, shade(o.shoe, -0.2), OL, P.legB[1]);
    // torso
    ctx.save();
    ctx.translate(0, hipY); ctx.rotate(P.lean);
    if (o.robe) {
      const rg = ctx.createLinearGradient(-hw, 0, hw, 0);
      rg.addColorStop(0, shade(o.robe, 0.15)); rg.addColorStop(1, shade(o.robe, -0.3));
      ctx.fillStyle = rg; ctx.strokeStyle = OL; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-tw * 0.45, -TORSO * 0.6); ctx.lineTo(tw * 0.45, -TORSO * 0.6);
      ctx.lineTo(hw * 0.95 + 6, -hipY - 2); ctx.quadraticCurveTo(0, -hipY + 4, -hw * 0.95 - 6, -hipY - 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    const tg = ctx.createLinearGradient(-tw / 2, 0, tw / 2, 0);
    tg.addColorStop(0, shade(o.top, 0.18)); tg.addColorStop(0.55, o.top); tg.addColorStop(1, shade(o.top, -0.32));
    ctx.fillStyle = tg; ctx.strokeStyle = OL; ctx.lineWidth = 2.5;
    ctx.beginPath();
    const bel = o.belly || 0;
    ctx.moveTo(-hw / 2, 2);
    ctx.quadraticCurveTo(-tw / 2 - bel, -TORSO * 0.5, -tw / 2, -TORSO + 4);
    ctx.quadraticCurveTo(0, -TORSO - 4, tw / 2, -TORSO + 4);
    ctx.quadraticCurveTo(tw / 2 + bel * 1.3, -TORSO * 0.45, hw / 2, 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (o.torsoDecor) o.torsoDecor(ctx, { tw, hw, T: TORSO, t });
    // head
    ctx.save();
    ctx.translate(0, -TORSO - HEAD + 3); ctx.rotate(P.headTilt || 0);
    if (!o.noNeck) { ctx.fillStyle = shade(o.skin, -0.2); ctx.fillRect(-4, HEAD - 6, 8, 8); }
    if (o.headShape) o.headShape(ctx, t);
    else {
      const hg = ctx.createRadialGradient(-4, -5, 2, 0, 0, HEAD * 1.1);
      hg.addColorStop(0, shade(o.skin, 0.2)); hg.addColorStop(1, shade(o.skin, -0.25));
      ctx.fillStyle = hg; ctx.strokeStyle = OL; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, HEAD, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    if (o.face) o.face(ctx, t); else defaultFace(ctx, o);
    if (o.head) o.head(ctx, t);
    ctx.restore();
    ctx.restore();
    // front leg
    const fl = limb(ctx, hw * 0.22, hipY, P.legF[0], LEG1, P.legF[1], LEG2, legW, o.bottom, OL);
    foot(ctx, fl.ex, fl.ey, o.shoe, OL, P.legF[1]);
    // front arm
    const frontShoulder = { x: shX + tw * 0.22, y: shY + 4 };
    const fa = limb(ctx, frontShoulder.x, frontShoulder.y, P.armF[0], ARM1, P.armF[1], ARM2, armW, o.sleeve || o.top, OL);
    if (o.held) { ctx.save(); ctx.translate(fa.ex, fa.ey); ctx.rotate(Math.PI / 2 - P.armF[1]); o.held(ctx, t); ctx.restore(); }
    hand(ctx, fa.ex, fa.ey, armW * 0.62, o.glove || o.skin, OL);
    ctx.restore();
    return { shoulder: frontShoulder, hand: fa, s, f };
  }
  function hand(ctx, x, y, r, col, OL) {
    ctx.fillStyle = col; ctx.strokeStyle = OL; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  function foot(ctx, x, y, col, OL, a) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = col; ctx.strokeStyle = OL; ctx.lineWidth = 2;
    rr(ctx, -5, -4, 15, 7, 3.5); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function defaultFace(ctx, o) {
    const ec = o.eye || '#1a1424';
    ctx.fillStyle = '#fff';
    ellipse(ctx, 5, -2, 3.6, 4.2, '#fff'); ellipse(ctx, 12, -2, 3, 4, '#fff');
    ellipse(ctx, 6.3, -1.5, 1.9, 2.4, ec); ellipse(ctx, 12.8, -1.5, 1.6, 2.2, ec);
    ctx.strokeStyle = o.outline || '#1a1424'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(8, -7); ctx.moveTo(10, -7.2); ctx.lineTo(15, -8.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, 7); ctx.quadraticCurveTo(10, 9, 13, 6.5); ctx.stroke();
  }

  // =====================================================================
  //  PLAYER
  // =====================================================================
  const PLAYER_LOOK = { skin: '#f2c49b', top: '#3a6fe0', sleeve: '#3566d0', bottom: '#2a4aa8', shoe: '#eef2fa', outline: '#151022', hair: '#4a2d1a', band: '#ff4a5a' };

  function playerPose(p, t) {
    const e = { pose: 'idle', poseT: 0, walkPhase: p.walkPhase };
    if (p.frozenT > 0) e.pose = 'stun';
    else if (p.hurtT > 0.5) e.pose = 'hurt';
    else if (!p.onGround) e.pose = p.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(p.vx) > 30) e.pose = 'run';
    const P = poseFor(e, t);
    // swing override on the front (pillow) arm
    if (p.windupT > 0) { P.armF = [3.6, 3.9]; P.lean = -0.15; P.crouch = 5; }
    else if (p.swing) {
      const k = Math.min(1, p.swing.t / p.swing.dur);
      const e2 = k < 0.25 ? k / 0.25 : 1;
      let a;
      if (k < 0.25) a = 3.5 + 0.3 * e2;                 // wind back
      else { const q = (k - 0.25) / 0.75; a = 3.8 - 3.4 * (1 - Math.pow(1 - Math.min(1, q * 1.6), 3)); }
      P.armF = [a, a - 0.15]; P.lean = k < 0.25 ? -0.1 : 0.18; P.armB = [-0.8, -0.4];
    }
    return P;
  }

  function drawFighter(ctx, p, t, look, pillow, scale, extra) {
    look = look || PLAYER_LOOK;
    const P = playerPose(p, t);
    const o = Object.assign({}, look, {
      s: scale || 0.96, f: p.facing,
      held: (c, tt) => { c.save(); c.translate(26, 0); drawPillow(c, pillow, 54, 38, tt); c.restore(); },
      head: (c) => {
        // hair
        c.fillStyle = look.hair; c.strokeStyle = look.outline; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-15, -2); c.quadraticCurveTo(-17, -17, -2, -17); c.quadraticCurveTo(13, -19, 16, -6);
        c.lineTo(9, -10); c.lineTo(4, -6); c.lineTo(-1, -11); c.lineTo(-6, -6); c.lineTo(-10, -9); c.lineTo(-11, 2); c.closePath(); c.fill(); c.stroke();
        // headband
        c.fillStyle = look.band; c.fillRect(-15, -10, 30, 4.5);
        c.beginPath(); c.moveTo(-14, -9); c.lineTo(-24, -4 + Math.sin(t * 9) * 3); c.lineTo(-22, -10 + Math.sin(t * 9 + 1) * 3); c.closePath(); c.fill();
      },
      torsoDecor: (c, d) => {
        // pajama stars
        c.fillStyle = rgba(look.starCol || '#ffffff', 0.55);
        star(c, -4, -24, 3.4, 1.4, 5, 0.3); c.fill(); star(c, 6, -12, 2.6, 1.1, 5, 0.1); c.fill(); star(c, -7, -8, 2, 0.9, 5, 0.5); c.fill();
        c.strokeStyle = rgba('#ffffff', 0.4); c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -d.T + 2); c.lineTo(0, 0); c.stroke();
      },
    }, extra || {});
    return drawRig(ctx, p.x, p.y, P, o, t);
  }

  // =====================================================================
  //  ARENAS
  // =====================================================================
  const THEMES = {
    bedroom:       { sky: ['#1b1740', '#3a2f6b'], wall: '#2c2650', floor: ['#6b4a2e', '#3e2a19'], plat: '#7a5634', platTop: '#b98a5a', accent: '#ffe9a8', ambient: 'motes', fog: '#5f4fb0' },
    royal_bedroom: { sky: ['#4a1d45', '#8c3e78'], wall: '#5d2652', floor: ['#c2557f', '#6e2346'], plat: '#ff9cc8', platTop: '#ffd1e6', accent: '#ffd7ec', ambient: 'feathers', fog: '#ff8fc4' },
    forge:         { sky: ['#140f10', '#3b1d12'], wall: '#2a2422', floor: ['#4b4644', '#1e1b1a'], plat: '#5a5f66', platTop: '#9aa1aa', accent: '#ff7b2a', ambient: 'embers', fog: '#ff6a1a' },
    colosseum:     { sky: ['#f2a65a', '#ffd9a0'], wall: '#c99a6a', floor: ['#e2c08a', '#a8834f'], plat: '#a98762', platTop: '#d9bb8f', accent: '#fff2d0', ambient: 'dust', fog: '#ffcf8a' },
    castle:        { sky: ['#0f1a33', '#273b66'], wall: '#3b4258', floor: ['#5b6275', '#2c3040'], plat: '#6c7489', platTop: '#a3abc0', accent: '#bcd3ff', ambient: 'motes', fog: '#7fa0ff' },
    throne:        { sky: ['#3d0f12', '#7a2a1a'], wall: '#6b2a1a', floor: ['#b8862a', '#5e3f0c'], plat: '#d4a52e', platTop: '#ffe27a', accent: '#ffd95a', ambient: 'sparkle', fog: '#f2c230' },
    vault:         { sky: ['#0b2a1c', '#145238'], wall: '#123d2b', floor: ['#3d6b4f', '#16301f'], plat: '#e2b23a', platTop: '#ffe28a', accent: '#ffd95a', ambient: 'sparkle', fog: '#4fd17a' },
    cave:          { sky: ['#03140e', '#0b3324'], wall: '#0c2a1f', floor: ['#1f4a38', '#08190f'], plat: '#1fae6b', platTop: '#8affc8', accent: '#3dffa0', ambient: 'motes', fog: '#2bd98a' },
    sky:           { sky: ['#5ec8ff', '#d8f5ff'], wall: '#bfe8ff', floor: ['#cfefff', '#7cc0e0'], plat: '#ffffff', platTop: '#ffffff', accent: '#ffffff', ambient: 'sparkle', fog: '#ffffff', cloudPlat: true },
    volcano:       { sky: ['#2a0705', '#8a2108'], wall: '#3a120b', floor: ['#3a2a26', '#120a08'], plat: '#2b2224', platTop: '#ff6a1a', accent: '#ff5a1f', ambient: 'embers', fog: '#ff3d00' },
    ice:           { sky: ['#0a2a4a', '#3d8fbf'], wall: '#7fc4e8', floor: ['#cdeeff', '#7ab8d8'], plat: '#a9e2ff', platTop: '#ffffff', accent: '#dff7ff', ambient: 'snow', fog: '#bfe9ff' },
    storm:         { sky: ['#0b0f1f', '#2a3352'], wall: '#1f2538', floor: ['#3b4157', '#151827'], plat: '#4a5068', platTop: '#8f97b5', accent: '#ffe23d', ambient: 'rain', fog: '#7f8cc2' },
    cosmos:        { sky: ['#07031a', '#2a1060'], wall: '#1a0d40', floor: ['#3b2a7a', '#120a30'], plat: '#5a3fb0', platTop: '#d9c8ff', accent: '#ffd84a', ambient: 'stars', fog: '#a98bff' },
    shadow_throne: { sky: ['#05020c', '#1d0b3a'], wall: '#120824', floor: ['#241640', '#07030f'], plat: '#2a1650', platTop: '#9f6bff', accent: '#9f6bff', ambient: 'shadow', fog: '#5a2fb0' },
    sky_city:      { sky: ['#ff7a5a', '#ffd08a'], wall: '#3a3a5a', floor: ['#4a4a5c', '#1c1c28'], plat: '#5a6070', platTop: '#ffd84a', accent: '#ffd84a', ambient: 'dust', fog: '#ff9a7a' },
    titan_ruins:   { sky: ['#2a1a10', '#8a5a2a'], wall: '#3a2a1a', floor: ['#6a5440', '#2a1e14'], plat: '#7a6448', platTop: '#d9b88a', accent: '#ffb03a', ambient: 'dust', fog: '#ffb03a' },
    galaxy_fleet:  { sky: ['#02010a', '#0d1a3a'], wall: '#0a1022', floor: ['#1a2a4a', '#060a18'], plat: '#2a3a5a', platTop: '#7fd4ff', accent: '#7fd4ff', ambient: 'stars', fog: '#7fd4ff' },
    glitch:        { sky: ['#000000', '#0a0a12'], wall: '#050505', floor: ['#111111', '#000000'], plat: '#1a1a1a', platTop: '#ff2a6a', accent: '#2affd5', ambient: 'glitch', fog: '#ff2a6a' },
    void:          { sky: ['#030208', '#160b2e'], wall: '#0e0820', floor: ['#1a1230', '#050309'], plat: '#22163f', platTop: '#7b5cff', accent: '#2f8bff', ambient: 'shadow', fog: '#7b5cff' },
  };

  function buildArena(themeId, quality) {
    const th = THEMES[themeId] || THEMES.bedroom;
    const scale = Math.min(quality.renderScale, 1.5);
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * scale); cv.height = Math.round(H * scale);
    const ctx = cv.getContext('2d');
    ctx.scale(scale, scale);
    const r = rng(themeId.length * 977 + 13);
    // sky
    let g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const detail = quality.bgDetail;
    drawBackdrop(ctx, themeId, th, r, detail);
    // fog band
    g = ctx.createLinearGradient(0, GROUND - 220, 0, GROUND);
    g.addColorStop(0, rgba(th.fog, 0)); g.addColorStop(1, rgba(th.fog, 0.22));
    ctx.fillStyle = g; ctx.fillRect(0, GROUND - 220, W, 220);
    // floor
    g = ctx.createLinearGradient(0, GROUND, 0, H);
    g.addColorStop(0, th.floor[0]); g.addColorStop(1, th.floor[1]);
    ctx.fillStyle = g; ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = rgba('#ffffff', 0.18); ctx.fillRect(0, GROUND, W, 3);
    ctx.fillStyle = rgba('#000000', 0.3); ctx.fillRect(0, GROUND + 3, W, 3);
    floorDetail(ctx, themeId, th, r, detail);
    // platforms
    PLATFORMS.forEach((p) => drawPlatform(ctx, p, th, themeId));
    // vignette
    if (detail >= 1) {
      g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    return cv;
  }

  function drawPlatform(ctx, p, th, themeId) {
    if (th.cloudPlat) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 6; i++) ellipse(ctx, p.x + 20 + i * (p.w - 40) / 5, p.y + 10 + (i % 2) * 4, 30, 18, i % 2 ? '#f2fbff' : '#ffffff');
      ctx.fillStyle = 'rgba(150,200,230,0.5)'; ctx.fillRect(p.x + 10, p.y + 18, p.w - 20, 8);
      return;
    }
    const g = ctx.createLinearGradient(0, p.y, 0, p.y + 26);
    g.addColorStop(0, th.platTop); g.addColorStop(0.25, th.plat); g.addColorStop(1, shade(th.plat, -0.5));
    ctx.fillStyle = g; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2;
    rr(ctx, p.x, p.y, p.w, 24, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.25); ctx.fillRect(p.x + 6, p.y + 2, p.w - 12, 2);
    if (themeId === 'volcano' || themeId === 'forge') { ctx.fillStyle = rgba('#ff6a1a', 0.5); ctx.fillRect(p.x + 8, p.y + 20, p.w - 16, 2); }
    // supports
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(p.x + 20, p.y + 24, 8, 10); ctx.fillRect(p.x + p.w - 28, p.y + 24, 8, 10);
  }

  function drawBackdrop(ctx, id, th, r, detail) {
    const fog = th.fog;
    switch (id) {
      case 'bedroom': {
        // wallpaper stripes
        ctx.fillStyle = rgba('#ffffff', 0.03);
        for (let x = 0; x < W; x += 60) ctx.fillRect(x, 0, 28, GROUND);
        // window with moon
        ctx.fillStyle = '#0d0b26'; rr(ctx, 860, 90, 260, 220, 10); ctx.fill();
        const mg = ctx.createRadialGradient(1010, 170, 5, 1010, 170, 120); mg.addColorStop(0, 'rgba(255,240,190,0.9)'); mg.addColorStop(0.3, 'rgba(255,240,190,0.25)'); mg.addColorStop(1, 'rgba(255,240,190,0)');
        ctx.fillStyle = mg; ctx.fillRect(860, 90, 260, 220);
        ellipse(ctx, 1010, 170, 34, 34, '#fff4c8'); ellipse(ctx, 1024, 160, 30, 30, '#0d0b26');
        for (let i = 0; i < 25; i++) ellipse(ctx, 870 + r() * 240, 100 + r() * 200, 1.2, 1.2, '#fff');
        ctx.strokeStyle = '#5a4a8a'; ctx.lineWidth = 10; rr(ctx, 860, 90, 260, 220, 10); ctx.stroke();
        ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(990, 90); ctx.lineTo(990, 310); ctx.moveTo(860, 200); ctx.lineTo(1120, 200); ctx.stroke();
        // curtains
        ctx.fillStyle = '#6b3fa0'; ctx.beginPath(); ctx.moveTo(840, 70); ctx.quadraticCurveTo(870, 200, 850, 340); ctx.lineTo(820, 340); ctx.lineTo(820, 70); ctx.fill();
        ctx.beginPath(); ctx.moveTo(1140, 70); ctx.quadraticCurveTo(1110, 200, 1130, 340); ctx.lineTo(1160, 340); ctx.lineTo(1160, 70); ctx.fill();
        // giant bed silhouette & shelves
        ctx.fillStyle = 'rgba(10,6,30,0.55)';
        rr(ctx, 60, 400, 520, 240, 20); ctx.fill(); rr(ctx, 40, 300, 40, 340, 10); ctx.fill();
        ellipse(ctx, 170, 410, 90, 36, 'rgba(10,6,30,0.55)');
        if (detail >= 2) { ctx.fillStyle = 'rgba(255,233,168,0.07)'; for (let i = 0; i < 8; i++) { star(ctx, 120 + r() * 600, 60 + r() * 200, 10, 4, 5, r()); ctx.fill(); } }
        break; }
      case 'royal_bedroom': {
        for (let i = 0; i < 7; i++) { const x = i * 200 - 20; const g = ctx.createLinearGradient(x, 0, x + 120, 0); g.addColorStop(0, '#7d2a6a'); g.addColorStop(0.5, '#b84a92'); g.addColorStop(1, '#6a2058'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + 60, 300, x + 20, GROUND); ctx.lineTo(x + 120, GROUND); ctx.quadraticCurveTo(x + 90, 300, x + 140, 0); ctx.fill(); }
        ctx.fillStyle = 'rgba(255,215,236,0.15)'; for (let i = 0; i < 40; i++) ellipse(ctx, r() * W, r() * 500, 20 + r() * 50, 12 + r() * 20, 'rgba(255,215,236,0.08)');
        // giant cushions in back
        ctx.globalAlpha = 0.4; for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate(150 + i * 330, 560); ctx.rotate((r() - 0.5) * 0.4); drawPillow(ctx, PF.PILLOWS[2], 200, 120, 0, { shadow: false }); ctx.restore(); } ctx.globalAlpha = 1;
        break; }
      case 'forge': {
        ctx.fillStyle = '#211b19';
        for (let y = 0; y < GROUND; y += 40) for (let x = (y / 40) % 2 ? -40 : 0; x < W; x += 80) { ctx.fillStyle = r() > 0.5 ? '#2a2321' : '#241e1c'; ctx.fillRect(x + 2, y + 2, 76, 36); }
        for (const fx of [200, 640, 1080]) {
          const g = ctx.createRadialGradient(fx, 470, 10, fx, 470, 200); g.addColorStop(0, 'rgba(255,140,40,0.75)'); g.addColorStop(1, 'rgba(255,90,20,0)');
          ctx.fillStyle = g; ctx.fillRect(fx - 200, 270, 400, 370);
          ctx.fillStyle = '#120d0c'; ctx.beginPath(); ctx.moveTo(fx - 90, GROUND); ctx.lineTo(fx - 90, 430); ctx.quadraticCurveTo(fx, 360, fx + 90, 430); ctx.lineTo(fx + 90, GROUND); ctx.fill();
          ctx.fillStyle = '#ff8c2a'; ctx.beginPath(); ctx.moveTo(fx - 60, GROUND); ctx.lineTo(fx - 60, 460); ctx.quadraticCurveTo(fx, 410, fx + 60, 460); ctx.lineTo(fx + 60, GROUND); ctx.fill();
          ctx.fillStyle = '#ffd27a'; ctx.fillRect(fx - 40, 520, 80, 120);
        }
        // chains
        ctx.strokeStyle = '#3c3533'; ctx.lineWidth = 5; for (const cx of [420, 860]) { for (let y = 0; y < 260; y += 18) { ctx.beginPath(); ctx.ellipse(cx, y, 6, 10, 0, 0, 7); ctx.stroke(); } }
        break; }
      case 'colosseum': {
        ellipse(ctx, 980, 170, 70, 70, 'rgba(255,240,200,0.9)');
        for (let tier = 0; tier < 3; tier++) {
          const y = 230 + tier * 110;
          ctx.fillStyle = shade('#c99a6a', -0.1 * tier); ctx.fillRect(0, y, W, 110);
          ctx.fillStyle = shade('#6b4a2a', -0.1 * tier);
          for (let x = 20 + tier * 30; x < W; x += 110) { ctx.beginPath(); ctx.moveTo(x, y + 105); ctx.lineTo(x, y + 40); ctx.arc(x + 35, y + 40, 35, Math.PI, 0); ctx.lineTo(x + 70, y + 105); ctx.fill(); }
          if (detail >= 1) { ctx.fillStyle = 'rgba(60,30,20,0.5)'; for (let x = 0; x < W; x += 14) ellipse(ctx, x + r() * 8, y + 8, 5, 6, 'rgba(70,40,25,0.5)'); }
        }
        // banners
        for (const bx of [140, 1140]) { ctx.fillStyle = '#8a1f1f'; ctx.beginPath(); ctx.moveTo(bx, 80); ctx.lineTo(bx + 70, 80); ctx.lineTo(bx + 70, 260); ctx.lineTo(bx + 35, 230); ctx.lineTo(bx, 260); ctx.fill(); ctx.fillStyle = '#e2b23a'; star(ctx, bx + 35, 150, 18, 8, 5, -1.57); ctx.fill(); }
        break; }
      case 'castle': {
        for (let y = 0; y < GROUND; y += 36) for (let x = (y / 36) % 2 ? -45 : 0; x < W; x += 90) { ctx.fillStyle = r() > 0.5 ? '#353b50' : '#30364a'; ctx.fillRect(x + 2, y + 2, 86, 32); }
        for (const wx of [250, 640, 1030]) {
          ctx.fillStyle = '#0a1226'; ctx.beginPath(); ctx.moveTo(wx - 50, 380); ctx.lineTo(wx - 50, 160); ctx.arc(wx, 160, 50, Math.PI, 0); ctx.lineTo(wx + 50, 380); ctx.fill();
          const g = ctx.createLinearGradient(wx, 120, wx + 80, 640); g.addColorStop(0, 'rgba(160,190,255,0.28)'); g.addColorStop(1, 'rgba(160,190,255,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(wx - 50, 160); ctx.lineTo(wx + 50, 160); ctx.lineTo(wx + 180, GROUND); ctx.lineTo(wx + 20, GROUND); ctx.fill();
          ctx.fillStyle = '#4a5068'; ctx.fillRect(wx - 3, 120, 6, 260); ctx.fillRect(wx - 50, 250, 100, 6);
        }
        for (const bx of [440, 840]) { ctx.fillStyle = '#2b4aa0'; ctx.beginPath(); ctx.moveTo(bx - 35, 60); ctx.lineTo(bx + 35, 60); ctx.lineTo(bx + 35, 300); ctx.lineTo(bx, 270); ctx.lineTo(bx - 35, 300); ctx.fill(); ctx.fillStyle = '#d5dbe4'; ctx.fillRect(bx - 4, 110, 8, 90); ctx.fillRect(bx - 22, 135, 44, 8); }
        break; }
      case 'throne': {
        for (let x = 60; x < W; x += 230) {
          const g = ctx.createLinearGradient(x, 0, x + 60, 0); g.addColorStop(0, '#8a6a1a'); g.addColorStop(0.5, '#ffd95a'); g.addColorStop(1, '#7a5600');
          ctx.fillStyle = g; ctx.fillRect(x, 40, 60, GROUND - 40); ctx.fillRect(x - 12, 40, 84, 24); ctx.fillRect(x - 12, GROUND - 30, 84, 30);
        }
        // throne
        ctx.fillStyle = 'rgba(80,20,10,0.6)'; rr(ctx, 560, 230, 160, 410, 20); ctx.fill();
        ctx.fillStyle = 'rgba(242,194,48,0.55)'; ctx.beginPath(); ctx.moveTo(560, 250); ctx.lineTo(600, 180); ctx.lineTo(640, 230); ctx.lineTo(680, 180); ctx.lineTo(720, 250); ctx.fill();
        // red carpet
        ctx.fillStyle = 'rgba(160,20,30,0.6)'; ctx.beginPath(); ctx.moveTo(600, 500); ctx.lineTo(680, 500); ctx.lineTo(760, GROUND); ctx.lineTo(520, GROUND); ctx.fill();
        break; }
      case 'vault': {
        // giant vault door
        ctx.fillStyle = '#0f2f22'; ellipse(ctx, 640, 300, 230, 230, '#1a4a35');
        ctx.strokeStyle = '#d4a52e'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(640, 300, 200, 0, 7); ctx.stroke();
        ctx.lineWidth = 8; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; ctx.beginPath(); ctx.moveTo(640 + Math.cos(a) * 40, 300 + Math.sin(a) * 40); ctx.lineTo(640 + Math.cos(a) * 150, 300 + Math.sin(a) * 150); ctx.stroke(); }
        ellipse(ctx, 640, 300, 45, 45, '#e2b23a');
        // coin piles
        for (let i = 0; i < 7; i++) { const px = 60 + i * 190 + r() * 40, ph = 60 + r() * 90; const g = ctx.createRadialGradient(px, GROUND - ph * 0.3, 5, px, GROUND, ph * 1.4); g.addColorStop(0, '#ffe680'); g.addColorStop(1, '#a87a0c'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, GROUND, ph * 1.3, ph, 0, Math.PI, 0); ctx.fill();
          if (detail >= 1) for (let k = 0; k < 10; k++) ellipse(ctx, px + (r() - 0.5) * ph * 2, GROUND - r() * ph * 0.8, 6, 3, '#fff2a8'); }
        break; }
      case 'cave': {
        for (let i = 0; i < 14; i++) { const x = r() * W, h = 80 + r() * 220; ctx.fillStyle = '#071a12'; ctx.beginPath(); ctx.moveTo(x - 40, 0); ctx.lineTo(x, h); ctx.lineTo(x + 40, 0); ctx.fill(); }
        for (let i = 0; i < 12; i++) {
          const x = r() * W, h = 60 + r() * 160, w = 20 + r() * 30, y = GROUND;
          ctx.save(); if (detail >= 2) glow(ctx, '#2bd98a', 20);
          const g = ctx.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, '#0f6b42'); g.addColorStop(0.5, '#3dffa0'); g.addColorStop(1, '#0b4a2e');
          ctx.fillStyle = g; ctx.globalAlpha = 0.65; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w * 0.3, y - h); ctx.lineTo(x + w * 0.3, y - h * 0.85); ctx.lineTo(x + w, y); ctx.fill(); ctx.restore();
        }
        break; }
      case 'sky': {
        const sg = ctx.createRadialGradient(1050, 120, 10, 1050, 120, 260); sg.addColorStop(0, 'rgba(255,255,230,1)'); sg.addColorStop(1, 'rgba(255,255,230,0)'); ctx.fillStyle = sg; ctx.fillRect(700, 0, 580, 450);
        for (let i = 0; i < 9; i++) { const cx = r() * W, cy = 380 + r() * 200; for (let k = 0; k < 5; k++) ellipse(ctx, cx + k * 40 - 80, cy + Math.sin(k) * 10, 70, 40, 'rgba(255,255,255,0.75)'); }
        ctx.fillStyle = 'rgba(200,245,255,0.6)'; for (let i = 0; i < 10; i++) { const x = r() * W, y = 60 + r() * 250, s = 8 + r() * 14; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.7, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.7, y); ctx.fill(); }
        break; }
      case 'volcano': {
        for (const [vx, vh, vw] of [[200, 330, 300], [700, 400, 380], [1150, 300, 280]]) {
          ctx.fillStyle = '#1a0806'; ctx.beginPath(); ctx.moveTo(vx - vw, GROUND); ctx.lineTo(vx - 40, GROUND - vh); ctx.lineTo(vx + 40, GROUND - vh); ctx.lineTo(vx + vw, GROUND); ctx.fill();
          const g = ctx.createRadialGradient(vx, GROUND - vh, 5, vx, GROUND - vh, 160); g.addColorStop(0, 'rgba(255,120,30,0.9)'); g.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = g; ctx.fillRect(vx - 160, GROUND - vh - 160, 320, 320);
          ctx.strokeStyle = 'rgba(255,90,20,0.7)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(vx - 10, GROUND - vh); ctx.quadraticCurveTo(vx - 50, GROUND - vh * 0.5, vx - 90, GROUND); ctx.stroke();
        }
        break; }
      case 'ice': {
        // aurora
        for (let i = 0; i < 3; i++) { ctx.strokeStyle = rgba(i === 1 ? '#7affc8' : '#9fe3ff', 0.18); ctx.lineWidth = 40 - i * 10; ctx.beginPath(); ctx.moveTo(0, 120 + i * 30); for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 120 + i * 30 + Math.sin(x * 0.008 + i) * 40); ctx.stroke(); }
        // ice palace spires
        for (let i = 0; i < 9; i++) { const x = 70 + i * 145, h = 220 + r() * 200; const g = ctx.createLinearGradient(x - 40, 0, x + 40, 0); g.addColorStop(0, '#5fa8d0'); g.addColorStop(0.5, '#cdeeff'); g.addColorStop(1, '#3d7fa8'); ctx.fillStyle = g; ctx.globalAlpha = 0.55; ctx.fillRect(x - 35, GROUND - h, 70, h); ctx.beginPath(); ctx.moveTo(x - 45, GROUND - h); ctx.lineTo(x, GROUND - h - 90); ctx.lineTo(x + 45, GROUND - h); ctx.fill(); ctx.globalAlpha = 1; }
        break; }
      case 'storm': {
        for (const [mx, mh] of [[100, 300], [400, 420], [760, 360], [1100, 450]]) { ctx.fillStyle = '#141828'; ctx.beginPath(); ctx.moveTo(mx - 300, GROUND); ctx.lineTo(mx, GROUND - mh); ctx.lineTo(mx + 300, GROUND); ctx.fill(); ctx.fillStyle = 'rgba(200,210,255,0.2)'; ctx.beginPath(); ctx.moveTo(mx - 40, GROUND - mh + 60); ctx.lineTo(mx, GROUND - mh); ctx.lineTo(mx + 40, GROUND - mh + 60); ctx.fill(); }
        for (let i = 0; i < 14; i++) ellipse(ctx, r() * W, 40 + r() * 140, 120 + r() * 120, 40 + r() * 30, 'rgba(30,36,60,0.85)');
        break; }
      case 'cosmos': {
        for (let i = 0; i < 260; i++) { const s = r() * 1.8; ellipse(ctx, r() * W, r() * GROUND, s, s, `rgba(255,255,255,${0.3 + r() * 0.7})`); }
        const ng = ctx.createRadialGradient(400, 220, 10, 400, 220, 340); ng.addColorStop(0, 'rgba(200,120,255,0.35)'); ng.addColorStop(1, 'rgba(120,60,255,0)'); ctx.fillStyle = ng; ctx.fillRect(0, 0, W, GROUND);
        const pg = ctx.createRadialGradient(1000, 160, 10, 1030, 190, 90); pg.addColorStop(0, '#ffd8a8'); pg.addColorStop(1, '#a8582a'); ellipse(ctx, 1030, 190, 80, 80, null); ctx.fillStyle = pg; ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,180,0.6)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(1030, 190, 140, 26, -0.3, 0, 7); ctx.stroke();
        break; }
      case 'shadow_throne': {
        for (let x = 80; x < W; x += 220) { const g = ctx.createLinearGradient(x, 0, x + 50, 0); g.addColorStop(0, '#0a0418'); g.addColorStop(0.5, '#2a1650'); g.addColorStop(1, '#0a0418'); ctx.fillStyle = g; ctx.fillRect(x, 30, 50, GROUND - 30); }
        ctx.fillStyle = 'rgba(10,4,24,0.85)'; rr(ctx, 570, 200, 140, 440, 18); ctx.fill();
        glow(ctx, '#9f6bff', 30); ctx.fillStyle = 'rgba(159,107,255,0.6)'; ctx.beginPath(); ctx.moveTo(560, 220); ctx.lineTo(600, 150); ctx.lineTo(640, 200); ctx.lineTo(680, 150); ctx.lineTo(720, 220); ctx.fill(); noGlow(ctx);
        const mg = ctx.createRadialGradient(640, 120, 5, 640, 120, 90); mg.addColorStop(0, 'rgba(200,170,255,0.9)'); mg.addColorStop(1, 'rgba(120,60,255,0)'); ctx.fillStyle = mg; ctx.fillRect(540, 30, 200, 180);
        ellipse(ctx, 640, 120, 40, 40, '#05020c');
        break; }
      case 'sky_city': {
        const sg = ctx.createRadialGradient(980, 380, 10, 980, 380, 220); sg.addColorStop(0, 'rgba(255,240,180,0.95)'); sg.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = sg; ctx.fillRect(700, 150, 560, 460);
        for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 16; i++) {
          const bw = 50 + r() * 60, bh = 140 + r() * 260 - layer * 60, bx = i * 85 - 20 + layer * 30;
          ctx.fillStyle = layer ? '#2a2a44' : '#4a3a5a'; ctx.fillRect(bx, GROUND - bh, bw, bh);
          if (detail >= 1) { ctx.fillStyle = 'rgba(255,220,140,0.55)'; for (let wy = GROUND - bh + 12; wy < GROUND - 10; wy += 22) for (let wx = bx + 8; wx < bx + bw - 8; wx += 16) if (r() < 0.45) ctx.fillRect(wx, wy, 7, 10); }
        }
        break; }
      case 'titan_ruins': {
        for (const [mx, mh] of [[200, 380], [650, 470], [1100, 400]]) { ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.moveTo(mx - 350, GROUND); ctx.lineTo(mx, GROUND - mh); ctx.lineTo(mx + 350, GROUND); ctx.fill(); }
        for (let i = 0; i < 7; i++) { const x = 80 + i * 180, h = 120 + r() * 200; const broken = r() < 0.5; ctx.fillStyle = '#7a6448'; ctx.fillRect(x, GROUND - h, 44, h); ctx.fillStyle = '#9a8060'; if (broken) { ctx.beginPath(); ctx.moveTo(x, GROUND - h); ctx.lineTo(x + 20, GROUND - h - 18); ctx.lineTo(x + 44, GROUND - h); ctx.fill(); } else ctx.fillRect(x - 8, GROUND - h - 16, 60, 16); }
        ctx.fillStyle = 'rgba(30,20,12,0.7)'; rr(ctx, 560, 140, 160, 190, 40); ctx.fill(); ctx.fillStyle = 'rgba(255,176,58,0.6)'; ctx.fillRect(590, 220, 30, 8); ctx.fillRect(660, 220, 30, 8);
        break; }
      case 'galaxy_fleet': {
        for (let i = 0; i < 260; i++) { const s = r() * 1.6; ellipse(ctx, r() * W, r() * GROUND, s, s, `rgba(255,255,255,${0.3 + r() * 0.7})`); }
        const ng = ctx.createRadialGradient(900, 200, 10, 900, 200, 380); ng.addColorStop(0, 'rgba(127,212,255,0.35)'); ng.addColorStop(0.5, 'rgba(255,138,224,0.15)'); ng.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = ng; ctx.fillRect(0, 0, W, GROUND);
        for (const [sx, sy, ss] of [[260, 160, 1], [880, 120, 0.7], [1080, 300, 0.5]]) {
          ctx.save(); ctx.translate(sx, sy); ctx.scale(ss, ss);
          ctx.fillStyle = '#2a3a5a'; ctx.beginPath(); ctx.moveTo(-160, 0); ctx.lineTo(120, -30); ctx.lineTo(180, 0); ctx.lineTo(120, 30); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#7fd4ff'; for (let k = -120; k < 120; k += 24) ctx.fillRect(k, -3, 10, 3);
          glow(ctx, '#7fd4ff', 20); ellipse(ctx, -165, 0, 10, 14, '#bff3ff'); noGlow(ctx);
          ctx.restore();
        }
        break; }
      case 'glitch': {
        ctx.strokeStyle = 'rgba(42,255,213,0.12)'; ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, GROUND); ctx.stroke(); }
        for (let y = 0; y < GROUND; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        for (let i = 0; i < 40; i++) { ctx.fillStyle = ['rgba(255,42,106,0.35)', 'rgba(42,255,213,0.35)', 'rgba(255,255,255,0.2)'][i % 3]; ctx.fillRect(r() * W, r() * GROUND, r() * 160, 3 + r() * 10); }
        ctx.font = 'bold 16px monospace'; ctx.fillStyle = 'rgba(255,255,255,0.18)';
        for (let i = 0; i < 18; i++) ctx.fillText(['ERR_0x' + (r() * 65535 | 0).toString(16), 'NULL', 'undefined', '██▓▒░', 'FINALBOSS_001', 'SEGFAULT'][i % 6], r() * W, r() * GROUND);
        break; }
      case 'void': {
        for (let i = 0; i < 30; i++) { const x = r() * W, y = r() * 560, s = 10 + r() * 40; ctx.fillStyle = `rgba(${60 + r() * 60},${30 + r() * 40},${140 + r() * 100},0.25)`; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.8, y + s * 0.3); ctx.lineTo(x - s * 0.5, y + s); ctx.fill(); }
        const vg = ctx.createRadialGradient(640, 300, 10, 640, 300, 420); vg.addColorStop(0, 'rgba(47,139,255,0.18)'); vg.addColorStop(1, 'rgba(10,5,30,0)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, GROUND);
        break; }
    }
  }
  function floorDetail(ctx, id, th, r, detail) {
    if (id === 'bedroom' || id === 'forge') { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; for (let x = 0; x < W; x += 120) { ctx.beginPath(); ctx.moveTo(x + (r() * 40), GROUND + 6); ctx.lineTo(x + (r() * 40), H); ctx.stroke(); } }
    if (id === 'volcano') { ctx.strokeStyle = '#ff5a1f'; ctx.lineWidth = 3; for (let i = 0; i < 10; i++) { let x = r() * W, y = GROUND + 10; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 60; y += 16; ctx.lineTo(x, y); } ctx.stroke(); } }
    if (id === 'cosmos' || id === 'void') { ctx.strokeStyle = rgba(th.accent, 0.3); ctx.lineWidth = 1.5; for (let x = -200; x < W + 200; x += 80) { ctx.beginPath(); ctx.moveTo(640 + (x - 640) * 0.4, GROUND); ctx.lineTo(x, H); ctx.stroke(); } }
    if (id === 'colosseum') { for (let i = 0; i < 200; i++) ellipse(ctx, r() * W, GROUND + 8 + r() * 70, 1.5, 1, 'rgba(120,80,40,0.4)'); }
    if (detail >= 2) { const g = ctx.createLinearGradient(0, GROUND, 0, GROUND + 40); g.addColorStop(0, rgba(th.fog, 0.2)); g.addColorStop(1, rgba(th.fog, 0)); ctx.fillStyle = g; ctx.fillRect(0, GROUND, W, 40); }
  }

  return {
    W, H, GROUND, PLATFORMS, THEMES,
    setQuality, get Q() { return Q; },
    shade, rgba, rr, glow, noGlow, ellipse, star, bolt, rng, heart, snowflake,
    drawPillow, pillowPath, poseFor, drawRig, drawFighter, PLAYER_LOOK, buildArena, limb,
  };
})();
