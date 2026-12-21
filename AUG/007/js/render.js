/*
 * 007 — 2D cartoon arena renderer (canvas). Purely visual: it
 * reads a small "view" description and plays short effects; it never changes
 * game state.
 */
(function (D) {
  'use strict';

  var canvas, g, getGfx, raf = 0, running = false;
  var W = 0, H = 0, dpr = 1;
  var view = { player: {}, ai: {} };
  var effects = [];
  var particles = [];
  var shake = { mag: 0, until: 0 };

  var COLORS = {
    player: { suit: '#2b6cff', dark: '#1a46b8', accent: '#ffd23f' },
    ai: { suit: '#e5484d', dark: '#a32c31', accent: '#2ee6a8' }
  };
  var WEAPON_COLOR = { gun: '#ffd23f', laser: '#ff3355', potion: '#3ee66b', freeze: '#7fe3ff', godStaff: '#ffc400' };

  function now() { return performance.now(); }

  function resize() {
    if (!canvas) return;
    var r = canvas.getBoundingClientRect();
    var q = getGfx();
    dpr = Math.min(globalThis.devicePixelRatio || 1, q.dpr);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }

  function layout() {
    var s = Math.min(H / 300, W / 520);
    s = Math.max(0.45, Math.min(1.6, s));
    var ground = H * 0.86;
    return { s: s, ground: ground, px: W * 0.24, ax: W * 0.76 };
  }

  // ------------------------------------------------------------------ drawing
  function rr(x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  function drawBackground(t, q) {
    var sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1b2140'); sky.addColorStop(0.6, '#2c3566'); sky.addColorStop(1, '#3b2f5c');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // spotlights
    if (q.extraAnims) {
      g.save(); g.globalAlpha = 0.08;
      for (var i = 0; i < 2; i++) {
        var cx = W * (0.3 + i * 0.4) + Math.sin(t / 1600 + i * 2) * W * 0.08;
        g.fillStyle = '#ffffff';
        g.beginPath(); g.moveTo(cx - 20, 0); g.lineTo(cx + 20, 0); g.lineTo(cx + 140, H); g.lineTo(cx - 140, H); g.fill();
      }
      g.restore();
    }
    // big faint logo
    g.save(); g.globalAlpha = 0.07; g.fillStyle = '#fff';
    g.font = '900 ' + Math.round(H * 0.42) + 'px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('007', W / 2, H * 0.42);
    g.restore();
    // floor
    var L = layout();
    var fl = g.createLinearGradient(0, L.ground - 10, 0, H);
    fl.addColorStop(0, '#4a3d70'); fl.addColorStop(1, '#221a3a');
    g.fillStyle = fl; g.fillRect(0, L.ground - 6, W, H - L.ground + 6);
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, L.ground - 6); g.lineTo(W, L.ground - 6); g.stroke();
    g.strokeStyle = 'rgba(255,210,63,0.35)'; g.setLineDash([10, 10]);
    g.beginPath(); g.moveTo(W / 2, L.ground - 4); g.lineTo(W / 2, H); g.stroke(); g.setLineDash([]);
  }

  function drawFighter(side, t, q) {
    var L = layout();
    var v = view[side] || {};
    var c = COLORS[side];
    var face = side === 'player' ? 1 : -1;
    var x = side === 'player' ? L.px : L.ax;
    var s = L.s;
    var bob = q.extraAnims && v.alive !== false && !v.frozen ? Math.sin(t / 380 + (side === 'ai' ? 1.5 : 0)) * 2.5 * s : 0;
    var recoil = 0;
    effects.forEach(function (e) {
      if (e.kind === 'shot' && e.from === side) { var k = (t - e.start) / e.dur; if (k < 0.3) recoil = (0.3 - k) * 14 * s; }
    });

    g.save();
    g.translate(x - face * recoil, L.ground);
    // shadow
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath(); g.ellipse(0, 0, 38 * s, 8 * s, 0, 0, Math.PI * 2); g.fill();

    if (v.alive === false) {
      var fk = Math.min(1, (t - (v.diedAt || t)) / 450);
      g.rotate(-face * fk * Math.PI * 0.42);
      g.globalAlpha = 1 - fk * 0.25;
    }
    g.translate(0, bob);

    // legs
    g.fillStyle = '#1d1f2e';
    rr(-18 * s, -44 * s, 13 * s, 44 * s, 5 * s); g.fill();
    rr(5 * s, -44 * s, 13 * s, 44 * s, 5 * s); g.fill();
    // shoes
    g.fillStyle = '#0c0d14';
    rr((face > 0 ? -18 : -24) * s, -8 * s, 19 * s, 8 * s, 4 * s); g.fill();
    rr((face > 0 ? 5 : -1) * s, -8 * s, 19 * s, 8 * s, 4 * s); g.fill();
    // body
    g.fillStyle = c.suit; rr(-26 * s, -112 * s, 52 * s, 74 * s, 16 * s); g.fill();
    g.fillStyle = c.dark; rr(-26 * s, -60 * s, 52 * s, 20 * s, 8 * s); g.fill();
    if (side === 'player') {
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-9 * s, -112 * s); g.lineTo(9 * s, -112 * s); g.lineTo(0, -90 * s); g.fill();
      g.fillStyle = c.accent; g.beginPath(); g.moveTo(-3 * s, -108 * s); g.lineTo(3 * s, -108 * s); g.lineTo(4 * s, -78 * s); g.lineTo(0, -72 * s); g.lineTo(-4 * s, -78 * s); g.fill();
    } else {
      var pulse = q.extraAnims ? 0.6 + 0.4 * Math.sin(t / 250) : 1;
      g.fillStyle = 'rgba(46,230,168,' + pulse + ')'; g.beginPath(); g.arc(0, -92 * s, 7 * s, 0, Math.PI * 2); g.fill();
    }

    // arm + weapon
    var weapon = v.weapon || 'gun';
    g.save();
    g.translate(face * 14 * s, -98 * s);
    g.fillStyle = c.dark; rr(face > 0 ? 0 : -40 * s, -6 * s, 40 * s, 12 * s, 6 * s); g.fill();
    g.fillStyle = '#f2c79b'; g.beginPath(); g.arc(face * 42 * s, 0, 7 * s, 0, Math.PI * 2); g.fill();
    g.translate(face * 52 * s, -2 * s);
    g.scale(-face, 1); // emoji weapons point left; flip so they aim at the opponent
    g.font = Math.round(30 * s) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(D.ITEMS[weapon] ? D.ITEMS[weapon].icon : '🔫', 0, 0);
    g.restore();

    // head
    g.save();
    g.translate(0, -136 * s);
    if (side === 'player') {
      g.fillStyle = '#f2c79b'; g.beginPath(); g.arc(0, 0, 24 * s, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3a2416'; g.beginPath(); g.arc(0, -6 * s, 24 * s, Math.PI * 1.05, Math.PI * 1.95); g.fill();
      if (v.alive === false) drawXEyes(face, s);
      else {
        g.fillStyle = '#111'; rr(-4 * s + face * 4 * s, -6 * s, 22 * s, 9 * s, 4 * s); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(face * 8 * s, -5 * s, 4 * s, 2 * s);
      }
      g.strokeStyle = '#6b3d22'; g.lineWidth = 2 * s;
      g.beginPath(); g.arc(face * 6 * s, 8 * s, 6 * s, 0.2, Math.PI - 0.2); g.stroke();
    } else {
      g.fillStyle = '#b9c2d6'; rr(-23 * s, -24 * s, 46 * s, 46 * s, 12 * s); g.fill();
      g.strokeStyle = '#7e8aa6'; g.lineWidth = 3 * s;
      g.beginPath(); g.moveTo(0, -24 * s); g.lineTo(0, -38 * s); g.stroke();
      g.fillStyle = c.accent; g.beginPath(); g.arc(0, -40 * s, 4 * s, 0, Math.PI * 2); g.fill();
      if (v.alive === false) drawXEyes(face, s);
      else {
        g.fillStyle = '#202436'; rr(-18 * s, -8 * s, 36 * s, 12 * s, 6 * s); g.fill();
        g.fillStyle = '#ff4d5a'; g.beginPath(); g.arc(face * 8 * s, -2 * s, 3.5 * s, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#7e8aa6'; g.fillRect(-10 * s, 10 * s, 20 * s, 3 * s);
    }
    g.restore();

    // defenses raised this turn
    if (v.guard && v.alive !== false) drawGuard(v.guard, face, s, t, q);

    // frozen block
    if (v.frozen) {
      g.fillStyle = 'rgba(140,220,255,0.38)'; rr(-42 * s, -170 * s, 84 * s, 172 * s, 12 * s); g.fill();
      g.strokeStyle = 'rgba(220,250,255,0.9)'; g.lineWidth = 2.5 * s; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2 * s;
      g.beginPath(); g.moveTo(-30 * s, -150 * s); g.lineTo(-18 * s, -120 * s); g.moveTo(22 * s, -60 * s); g.lineTo(32 * s, -30 * s); g.stroke();
      g.font = Math.round(22 * s) + 'px sans-serif'; g.textAlign = 'center'; g.fillText('❄️', 0, -180 * s);
    }
    g.restore();
  }

  function drawXEyes(face, s) {
    g.strokeStyle = '#111'; g.lineWidth = 3 * s;
    [-7, 9].forEach(function (ox) {
      var cx = (ox + face * 3) * s;
      g.beginPath(); g.moveTo(cx - 4 * s, -6 * s); g.lineTo(cx + 4 * s, 2 * s); g.moveTo(cx + 4 * s, -6 * s); g.lineTo(cx - 4 * s, 2 * s); g.stroke();
    });
  }

  function drawGuard(item, face, s, t, q) {
    var gx = face * 58 * s;
    if (item === 'shield') {
      g.save(); g.translate(gx, -95 * s);
      var grd = g.createRadialGradient(0, 0, 10 * s, 0, 0, 70 * s);
      grd.addColorStop(0, 'rgba(90,170,255,0.05)'); grd.addColorStop(1, 'rgba(90,170,255,0.55)');
      g.fillStyle = grd; g.strokeStyle = 'rgba(160,210,255,0.95)'; g.lineWidth = 4 * s;
      g.beginPath(); g.ellipse(0, 0, 18 * s, 78 * s, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
    } else if (item === 'mirror') {
      g.save(); g.translate(gx, -100 * s);
      var mg = g.createLinearGradient(-10 * s, -70 * s, 10 * s, 70 * s);
      mg.addColorStop(0, '#f7fbff'); mg.addColorStop(0.5, '#9fb3c8'); mg.addColorStop(1, '#e6eef7');
      g.fillStyle = mg; rr(-9 * s, -72 * s, 18 * s, 144 * s, 6 * s); g.fill();
      g.strokeStyle = '#6d4c1f'; g.lineWidth = 4 * s; g.stroke();
      if (q.extraAnims) {
        var k = (t / 700) % 1;
        g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(-7 * s, (-70 + 140 * k) * s, 14 * s, 5 * s);
      }
      g.restore();
    } else if (item === 'mask') {
      g.save(); g.translate(face * 4 * s, -128 * s);
      g.fillStyle = '#3ee66b'; rr(-16 * s, -2 * s, 32 * s, 16 * s, 7 * s); g.fill();
      g.strokeStyle = '#1f9e44'; g.lineWidth = 2 * s; g.stroke();
      g.fillStyle = '#1f9e44'; g.beginPath(); g.arc(face * 12 * s, 6 * s, 5 * s, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }

  function handPos(side) {
    var L = layout(); var face = side === 'player' ? 1 : -1;
    return { x: (side === 'player' ? L.px : L.ax) + face * 66 * L.s, y: L.ground - 100 * L.s };
  }
  function guardX(side) {
    var L = layout(); var face = side === 'player' ? 1 : -1;
    return (side === 'player' ? L.px : L.ax) + face * 58 * L.s;
  }
  function bodyPos(side) {
    var L = layout();
    return { x: side === 'player' ? L.px : L.ax, y: L.ground - 100 * L.s };
  }

  function drawShot(e, t, q) {
    var k = Math.min(1, (t - e.start) / e.dur);
    var a = handPos(e.from), target = Rules().other(e.from);
    var endX = e.stop ? guardX(target) : bodyPos(target).x;
    // A reflected shot reaches the Mirror at the halfway mark, then flies back.
    var travel = Math.min(1, k / (e.reflect ? 0.5 : 0.6));
    var x = a.x + (endX - a.x) * travel;
    var y = a.y;
    var col = WEAPON_COLOR[e.weapon] || '#fff';
    var L = layout();
    if (q.glow) { g.shadowBlur = 18; g.shadowColor = col; }
    if (e.weapon === 'laser' || e.weapon === 'freeze') {
      g.strokeStyle = col; g.lineWidth = (e.weapon === 'laser' ? 7 : 9) * L.s * (1 - Math.max(0, k - 0.7) / 0.3);
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(x, y); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2 * L.s;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(x, y); g.stroke();
      if (e.weapon === 'freeze') {
        g.font = Math.round(14 * L.s) + 'px sans-serif'; g.fillStyle = '#fff';
        for (var i = 0; i < 5; i++) g.fillText('❄', a.x + (x - a.x) * (i / 5), y - 10 * L.s + Math.sin(t / 80 + i) * 8 * L.s);
      }
    } else if (e.weapon === 'potion') {
      var arc = Math.sin(travel * Math.PI) * 60 * L.s;
      g.font = Math.round(26 * L.s) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (travel < 1) g.fillText('🧪', x, y - arc);
      else { g.fillStyle = 'rgba(62,230,107,' + (1 - k) + ')'; g.beginPath(); g.arc(x, y, 34 * L.s * k, 0, Math.PI * 2); g.fill(); }
    } else if (e.weapon === 'godStaff') {
      g.strokeStyle = col; g.lineWidth = 6 * L.s; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(a.x, a.y);
      var segs = 8;
      for (var j = 1; j <= segs; j++) {
        var px = a.x + (x - a.x) * (j / segs);
        g.lineTo(px, y + (j % 2 ? -1 : 1) * 18 * L.s * Math.random());
      }
      g.stroke();
      g.fillStyle = 'rgba(255,220,80,' + (0.25 * (1 - k)) + ')'; g.fillRect(0, 0, W, H);
    } else {
      if (travel < 1) {
        g.strokeStyle = 'rgba(255,240,180,0.7)'; g.lineWidth = 3 * L.s;
        g.beginPath(); g.moveTo(x - (e.from === 'player' ? 40 : -40) * L.s, y); g.lineTo(x, y); g.stroke();
        g.fillStyle = col; g.beginPath(); g.arc(x, y, 5 * L.s, 0, Math.PI * 2); g.fill();
      }
      if (k < 0.15) { g.fillStyle = '#fff3a0'; g.beginPath(); g.arc(a.x, a.y, 12 * L.s, 0, Math.PI * 2); g.fill(); }
    }
    if (e.reflect && k > 0.5) {
      var rk = (k - 0.5) / 0.5;
      var start = handPos(e.from), home = bodyPos(e.from);
      var rx = endX + (home.x - endX) * rk;
      g.strokeStyle = col; g.lineWidth = 4 * L.s;
      g.beginPath(); g.moveTo(endX, y); g.lineTo(rx, start.y); g.stroke();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(rx, start.y, 7 * L.s, 0, Math.PI * 2); g.fill();
      if (!e.returned && rk >= 1) { e.returned = true; burst(home.x, home.y, col, 22); }
    }
    // deflection without reflection: shot spins off upward
    if (e.stop && e.deflect && !e.reflect && k > 0.6) {
      var dk = (k - 0.6) / 0.4;
      var dx = endX + (e.from === 'player' ? -1 : 1) * 80 * L.s * dk;
      g.fillStyle = col; g.beginPath(); g.arc(dx, y - 140 * L.s * dk, 6 * L.s * (1 - dk) + 1, 0, Math.PI * 2); g.fill();
    }
    g.shadowBlur = 0;
    if (!e.spawned && travel >= 1) {
      e.spawned = true;
      burst(endX, y, e.stop ? (e.deflect ? '#ffffff' : '#9fd0ff') : col, e.stop ? 10 : 22);
    }
  }

  function drawFloat(e, t) {
    var k = Math.min(1, (t - e.start) / e.dur);
    var L = layout();
    var p = bodyPos(e.who);
    g.save();
    g.globalAlpha = 1 - k;
    g.fillStyle = e.color || '#fff';
    g.font = '800 ' + Math.round(18 * L.s + 6) + 'px system-ui, sans-serif';
    g.textAlign = 'center';
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 4;
    var y = p.y - 110 * L.s - k * 40 * L.s;
    g.strokeText(e.text, p.x, y); g.fillText(e.text, p.x, y);
    g.restore();
  }

  function burst(x, y, color, n) {
    var q = getGfx();
    if (!q.particles) return;
    n = Math.round(n * q.particleMul);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 5;
      particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.5, life: 1, decay: 0.015 + Math.random() * 0.03,
        size: 2 + Math.random() * 4, color: color });
    }
  }

  function confetti() {
    var q = getGfx();
    if (!q.particles) return;
    var cols = ['#ffd23f', '#2b6cff', '#3ee66b', '#ff3e8a', '#ffffff'];
    var n = Math.round(80 * q.particleMul);
    for (var i = 0; i < n; i++) {
      particles.push({ x: Math.random() * W, y: -10 - Math.random() * H * 0.3, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 3,
        life: 1, decay: 0.004 + Math.random() * 0.006, size: 3 + Math.random() * 4, color: cols[i % cols.length], flutter: true });
    }
  }

  function Rules() { return D.Rules; }

  function frame() {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    var t = now();
    var q = getGfx();
    var r = canvas.getBoundingClientRect();
    if (Math.abs(r.width - W) > 1 || Math.abs(r.height - H) > 1) resize();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (q.shake && t < shake.until) {
      var m = shake.mag * ((shake.until - t) / 300);
      g.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    drawBackground(t, q);
    drawFighter('player', t, q);
    drawFighter('ai', t, q);
    effects = effects.filter(function (e) { return t < e.start + e.dur; });
    effects.forEach(function (e) {
      if (t < e.start) return;
      if (e.kind === 'shot') drawShot(e, t, q);
      else if (e.kind === 'float') drawFloat(e, t);
      else if (e.kind === 'flash') {
        var k = (t - e.start) / e.dur;
        g.fillStyle = e.color.replace('A', String(0.5 * (1 - k))); g.fillRect(0, 0, W, H);
      }
    });
    particles = particles.filter(function (p) { return p.life > 0; });
    particles.forEach(function (p) {
      p.x += p.vx; p.y += p.vy; p.vy += p.flutter ? 0.02 : 0.15; p.life -= p.decay;
      if (p.flutter) p.vx += Math.sin(t / 200 + p.y) * 0.05;
      g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.color;
      g.fillRect(p.x, p.y, p.size, p.size);
    });
    g.globalAlpha = 1;
  }

  D.Render = {
    init: function (c, gfx) {
      canvas = c; g = c.getContext('2d'); getGfx = gfx;
      resize();
      globalThis.addEventListener('resize', resize);
    },
    start: function () { if (!running) { running = true; resize(); frame(); } },
    stop: function () { running = false; cancelAnimationFrame(raf); },
    resize: resize,
    setView: function (v) {
      ['player', 'ai'].forEach(function (side) {
        var prev = view[side] || {};
        var next = Object.assign({}, prev, v[side] || {});
        if (prev.alive !== false && next.alive === false) next.diedAt = now();
        view[side] = next;
      });
    },
    clear: function () { effects = []; particles = []; view = { player: { alive: true }, ai: { alive: true } }; },
    // Effects. `delay` in ms lets the game sequence them in one turn.
    shot: function (from, weapon, opts) {
      opts = opts || {};
      effects.push({ kind: 'shot', from: from, weapon: weapon, stop: !!opts.stop, deflect: !!opts.deflect, reflect: !!opts.reflect,
        start: now() + (opts.delay || 0), dur: (getGfx().extraAnims ? 520 : 360) * (opts.reflect ? 1.3 : 1) });
    },
    float: function (who, text, color, delay) {
      effects.push({ kind: 'float', who: who, text: text, color: color, start: now() + (delay || 0), dur: 900 });
    },
    flash: function (rgbaTemplate, delay) {
      effects.push({ kind: 'flash', color: rgbaTemplate, start: now() + (delay || 0), dur: 300 });
    },
    burstAt: function (side, color, n) { var p = bodyPos(side); burst(p.x, p.y, color, n); },
    shake: function (mag) { shake.mag = mag; shake.until = now() + 300; },
    confetti: confetti
  };
})(globalThis.D07 = globalThis.D07 || {});
