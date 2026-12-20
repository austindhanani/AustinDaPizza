/* Distinct procedural art for each of the 14 bosses.
   Each function draws the boss with its feet at (b.x, b.y). */
PF.BossArt = (function () {
  const A = PF.Art;
  const { shade, rgba, rr, glow, noGlow, ellipse, star, drawRig, poseFor, drawPillow } = A;
  const pil = (id) => PF.pillowById(id);

  function eyesGlow(ctx, x1, x2, y, col, r) {
    glow(ctx, col, 12);
    ellipse(ctx, x1, y, r, r * 0.7, col); ellipse(ctx, x2, y, r * 0.9, r * 0.65, col);
    noGlow(ctx);
  }
  function crown(ctx, x, y, w, h, col, gem) {
    const g = ctx.createLinearGradient(0, y - h, 0, y);
    g.addColorStop(0, shade(col, 0.4)); g.addColorStop(1, shade(col, -0.25));
    ctx.fillStyle = g; ctx.strokeStyle = '#3a2600'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2, y - h * 0.6); ctx.lineTo(x - w / 4, y - h * 0.25); ctx.lineTo(x, y - h);
    ctx.lineTo(x + w / 4, y - h * 0.25); ctx.lineTo(x + w / 2, y - h * 0.6); ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (gem) { ellipse(ctx, x, y - h * 0.3, w * 0.08, w * 0.08, gem); ellipse(ctx, x - w * 0.3, y - h * 0.2, w * 0.05, w * 0.05, gem); ellipse(ctx, x + w * 0.3, y - h * 0.2, w * 0.05, w * 0.05, gem); }
  }
  function cape(col, len) {
    return (ctx, d) => {
      const g = ctx.createLinearGradient(-30, 0, 10, 0); g.addColorStop(0, shade(col, -0.45)); g.addColorStop(1, col);
      ctx.fillStyle = g; ctx.strokeStyle = '#140a14'; ctx.lineWidth = 2;
      const top = d.hipY - 34, sway = Math.sin(d.t * 2.5) * 4;
      ctx.beginPath(); ctx.moveTo(-10, top); ctx.lineTo(6, top);
      ctx.quadraticCurveTo(-4, top + len * 0.5, -18 + sway, top + len); ctx.lineTo(-38 + sway * 1.5, top + len - 4);
      ctx.quadraticCurveTo(-26, top + len * 0.5, -10, top); ctx.closePath(); ctx.fill(); ctx.stroke();
    };
  }
  function scepterHeld(ballCol, len) {
    return (ctx, t) => {
      ctx.strokeStyle = '#3a2600'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-len * 0.35, 0); ctx.lineTo(len, 0); ctx.stroke();
      ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 4; ctx.stroke();
      glow(ctx, ballCol, 14); ellipse(ctx, len + 7, 0, 9, 9, ballCol); noGlow(ctx);
      ellipse(ctx, len + 4, -3, 3, 3, 'rgba(255,255,255,0.8)');
    };
  }

  const ART = {};

  // 1. SLEEP GUARDIAN — hulking night-robed guardian with a giant bed pillow
  ART.sleep_guardian = function (ctx, b, t) {
    const P = poseFor(b, t);
    const awake = b.pose === 'windup' || b.pose === 'attack' || b.pose === 'slam' || b.pose === 'jump';
    drawRig(ctx, b.x, b.y, P, {
      s: 1.85, f: b.facing, skin: '#bfb2ff', top: '#4a3c99', sleeve: '#44378e', bottom: '#2c2466', shoe: '#7d6fd6', robe: '#3b2f80', outline: '#120c2a',
      torsoW: 34, hipW: 30, belly: 6, armW: 10, legW: 12,
      torsoDecor: (c) => { c.fillStyle = 'rgba(255,240,180,0.7)'; for (const [x, y] of [[-6, -26], [7, -14], [-4, -6]]) { star(c, x, y, 3.4, 1.3, 5, t * 0.5); c.fill(); } },
      face: (c) => {
        if (awake) eyesGlow(c, 5, 12, -2, '#ffe066', 3.6);
        else { c.strokeStyle = '#120c2a'; c.lineWidth = 2; c.beginPath(); c.arc(5, -2, 3.5, 0.1, Math.PI - 0.1); c.moveTo(15.5, -2); c.arc(12, -2, 3.5, 0.1, Math.PI - 0.1); c.stroke(); }
        c.strokeStyle = '#120c2a'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(10, 7, 3, awake ? 3 : 1.5, 0, 0, 7); c.stroke();
        if (!awake) { const bub = 2 + (Math.sin(t * 2) + 1) * 2.5; c.fillStyle = 'rgba(190,220,255,0.6)'; c.beginPath(); c.arc(16, 6, bub, 0, 7); c.fill(); }
      },
      head: (c) => {
        // floppy nightcap with pompom
        const sw = Math.sin(t * 2) * 3;
        c.save(); c.translate(0, -7);
        c.fillStyle = '#6b5ad6'; c.strokeStyle = '#120c2a'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-16, -6); c.quadraticCurveTo(-6, -32, 12, -14); c.quadraticCurveTo(-4, -20, -26 + sw, -2); c.lineTo(-16, -6); c.closePath();
        c.moveTo(-16, -4); c.quadraticCurveTo(0, -30, 16, -6); c.lineTo(-16, -4); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(-14, -18); c.quadraticCurveTo(-30, -26, -34 + sw, -8); c.lineTo(-24 + sw, -10); c.quadraticCurveTo(-22, -16, -12, -12); c.fill(); c.stroke();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(-34 + sw, -6, 5, 0, 7); c.fill(); c.stroke();
        c.fillStyle = '#efeaff'; c.fillRect(-17, -7, 34, 5);
        c.restore();
      },
      held: (c, tt) => { c.save(); c.translate(22, 0); drawPillow(c, pil('bed'), 44, 30, tt); c.restore(); },
    }, t);
    // floating Zzz
    if (!awake) {
      ctx.save(); ctx.font = 'bold 22px "Trebuchet MS",sans-serif'; ctx.fillStyle = 'rgba(220,210,255,0.85)';
      for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; ctx.globalAlpha = 1 - k; ctx.fillText('Z', b.x + b.facing * 20 + k * 40 + i * 6, b.y - 200 - k * 60); }
      ctx.restore();
    }
  };

  // 2. COMFORT KING — round, fluffy, pink king; turns into a rolling cushion ball
  ART.comfort_king = function (ctx, b, t) {
    if (b.rolling) {
      ctx.save(); ctx.translate(b.x, b.y - 70); ctx.rotate(b.rollAngle || 0);
      const g = ctx.createRadialGradient(-20, -20, 10, 0, 0, 75); g.addColorStop(0, '#ffe3ef'); g.addColorStop(0.6, '#ff8fc4'); g.addColorStop(1, '#b34a7f');
      ctx.fillStyle = g; ctx.strokeStyle = '#4a1430'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 70, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 5; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.arc(0, 0, 55, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      crown(ctx, 0, -62, 40, 26, '#f2c230', '#ff4a7a');
      ctx.restore();
      return;
    }
    const P = poseFor(b, t);
    drawRig(ctx, b.x, b.y, P, {
      s: 1.7, f: b.facing, skin: '#ffd2bf', top: '#ff8fc4', sleeve: '#ff9fcd', bottom: '#d45f97', shoe: '#ffffff', robe: '#ff7eb6', outline: '#4a1430',
      torsoW: 40, hipW: 34, belly: 16, armW: 11, legW: 12,
      back: cape('#c23d7c', 90),
      torsoDecor: (c, d) => {
        c.fillStyle = '#fff'; for (let y = -d.T + 6; y < 0; y += 8) { c.beginPath(); c.arc(-d.tw / 2 + 2, y, 5, 0, 7); c.fill(); c.beginPath(); c.arc(d.tw / 2 - 2, y, 5, 0, 7); c.fill(); }
        c.fillStyle = 'rgba(255,255,255,0.8)'; A.heart(c, 2, -18, 4);
      },
      face: (c) => {
        ellipse(c, 5, -3, 2.5, 3, '#2a0a18'); ellipse(c, 12, -3, 2.3, 3, '#2a0a18');
        ellipse(c, 2, 4, 4, 2.5, 'rgba(255,90,140,0.45)'); ellipse(c, 15, 4, 3.5, 2.3, 'rgba(255,90,140,0.45)');
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(4, 5); c.quadraticCurveTo(9, 2, 9, 6); c.quadraticCurveTo(10, 2, 16, 5); c.quadraticCurveTo(10, 10, 9, 7); c.quadraticCurveTo(7, 10, 4, 5); c.fill();
      },
      head: (c) => crown(c, 0, -12, 28, 18, '#f2c230', '#ff4a7a'),
      held: scepterHeld('#ffe3ef', 34),
    }, t);
  };

  // 3. IRON GOLEM — riveted iron hulk; chest opens to reveal its core after slams
  ART.iron_golem = function (ctx, b, t) {
    const P = poseFor(b, t);
    P.legF[1] = P.legF[0]; P.legB[1] = P.legB[0];
    drawRig(ctx, b.x, b.y, P, {
      s: 1.95, f: b.facing, skin: '#7d838c', top: '#6b7079', sleeve: '#5d626b', bottom: '#4b5058', shoe: '#3a3e45', glove: '#7d838c', outline: '#14161a',
      torsoW: 46, hipW: 34, armW: 17, legW: 16, noNeck: true,
      headShape: (c) => {
        const g = c.createLinearGradient(-16, 0, 16, 0); g.addColorStop(0, '#9aa1aa'); g.addColorStop(1, '#4b5058');
        c.fillStyle = g; c.strokeStyle = '#14161a'; c.lineWidth = 2.5; rr(c, -15, -15, 32, 28, 5); c.fill(); c.stroke();
      },
      face: (c) => {
        c.fillStyle = '#14161a'; c.fillRect(-2, -5, 18, 7);
        glow(c, '#ff7b2a', 14); c.fillStyle = b.exposed ? '#ffdd55' : '#ff7b2a'; c.fillRect(1, -3.5, 5, 4); c.fillRect(9, -3.5, 5, 4); noGlow(c);
        c.fillStyle = '#c7ccd3'; for (const [x, y] of [[-12, -12], [13, -12], [-12, 9], [13, 9]]) { c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill(); }
      },
      torsoDecor: (c, d) => {
        c.strokeStyle = '#2f3338'; c.lineWidth = 2; c.beginPath(); c.moveTo(-d.tw / 2 + 3, -d.T * 0.55); c.lineTo(d.tw / 2 - 3, -d.T * 0.55); c.stroke();
        c.fillStyle = '#c7ccd3'; for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * 8, -d.T + 6, 1.8, 0, 7); c.fill(); c.beginPath(); c.arc(i * 8, -4, 1.8, 0, 7); c.fill(); }
        if (b.exposed) {
          c.fillStyle = '#14161a'; rr(c, -11, -d.T * 0.5 - 10, 22, 20, 4); c.fill();
          glow(c, '#ffb03a', 24); const pulse = 6 + Math.sin(t * 14) * 1.5; ellipse(c, 0, -d.T * 0.5, pulse, pulse, '#ffcf5a'); noGlow(c);
        } else {
          c.fillStyle = '#8a9099'; c.strokeStyle = '#2f3338'; rr(c, -11, -d.T * 0.5 - 10, 22, 20, 4); c.fill(); c.stroke();
          glow(c, '#ff7b2a', 8); ellipse(c, 0, -d.T * 0.5, 3, 3, '#ff7b2a'); noGlow(c);
        }
      },
      held: (c) => { c.fillStyle = '#6b7079'; c.strokeStyle = '#14161a'; c.lineWidth = 2; rr(c, -2, -11, 20, 22, 5); c.fill(); c.stroke(); },
    }, t);
  };

  // 4. BRONZE GLADIATOR — crested helmet, round shield, spear
  ART.bronze_gladiator = function (ctx, b, t) {
    const P = poseFor(b, t);
    drawRig(ctx, b.x, b.y, P, {
      s: 1.7, f: b.facing, skin: '#d9a57a', top: '#c98a4b', sleeve: '#d9a57a', bottom: '#6b4226', shoe: '#5c3a17', outline: '#2a1606',
      torsoW: 32, hipW: 26, armW: 9.5, legW: 10.5,
      back: cape('#9a1f1f', 70),
      torsoDecor: (c, d) => {
        c.strokeStyle = 'rgba(80,40,10,0.6)'; c.lineWidth = 1.8;
        c.beginPath(); c.arc(-6, -d.T * 0.62, 6, 0.2, Math.PI - 0.2); c.moveTo(12, -d.T * 0.62); c.arc(6, -d.T * 0.62, 6, 0.2, Math.PI - 0.2); c.stroke();
        c.beginPath(); c.moveTo(0, -d.T * 0.45); c.lineTo(0, -6); c.stroke();
        c.fillStyle = '#7c4f22'; for (let i = -2; i <= 2; i++) { rr(c, i * 6 - 2.5, -2, 5, 14, 1.5); c.fill(); }
      },
      face: (c) => {
        c.fillStyle = '#2a1606'; ellipse(c, 6, -2, 2.2, 2.5, '#2a1606'); ellipse(c, 12, -2, 2, 2.4, '#2a1606');
        c.strokeStyle = '#2a1606'; c.lineWidth = 2; c.beginPath(); c.moveTo(2, -6); c.lineTo(9, -4); c.moveTo(10, -4.5); c.lineTo(15, -6.5); c.stroke();
        c.beginPath(); c.moveTo(6, 8); c.lineTo(13, 7); c.stroke();
      },
      head: (c) => {
        const g = c.createLinearGradient(-16, 0, 16, 0); g.addColorStop(0, '#f0c08a'); g.addColorStop(1, '#7c4f22');
        c.fillStyle = g; c.strokeStyle = '#2a1606'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-16, 6); c.lineTo(-16, -6); c.quadraticCurveTo(0, -24, 16, -6); c.lineTo(16, -9); c.lineTo(3, -9); c.lineTo(3, 2); c.lineTo(-4, 10); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#c42020'; c.beginPath(); c.moveTo(-14, -12); c.quadraticCurveTo(0, -36, 14, -14); c.quadraticCurveTo(0, -24, -14, -12); c.fill();
        for (let i = 0; i < 6; i++) { c.strokeStyle = '#8a1010'; c.lineWidth = 1; c.beginPath(); c.moveTo(-12 + i * 4.5, -14 - Math.sin(i / 5 * Math.PI) * 12); c.lineTo(-10 + i * 4.5, -20 - Math.sin(i / 5 * Math.PI) * 12); c.stroke(); }
      },
      held: (c) => {
        c.strokeStyle = '#5c3a17'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-40, 0); c.lineTo(52, 0); c.stroke();
        c.fillStyle = '#f0c08a'; c.strokeStyle = '#2a1606'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(50, -6); c.lineTo(70, 0); c.lineTo(50, 6); c.closePath(); c.fill(); c.stroke();
      },
      heldBack: (c) => {
        const g = c.createRadialGradient(-4, -4, 2, 0, 0, 22); g.addColorStop(0, '#f0c08a'); g.addColorStop(1, '#7c4f22');
        c.fillStyle = g; c.strokeStyle = '#2a1606'; c.lineWidth = 2; c.beginPath(); c.arc(4, 0, 20, 0, 7); c.fill(); c.stroke();
        c.strokeStyle = '#5c3a17'; c.beginPath(); c.arc(4, 0, 13, 0, 7); c.stroke(); ellipse(c, 4, 0, 4, 4, '#ffd59a');
      },
    }, t);
  };

  // 5. SILVER KNIGHT — plate armor, tower shield, glowing visor
  ART.silver_knight = function (ctx, b, t) {
    const P = poseFor(b, t);
    const blocking = b.pose === 'block';
    const shield = (c) => {
      const g = c.createLinearGradient(-14, 0, 14, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#c4ccd8'); g.addColorStop(1, '#6f7a8a');
      c.fillStyle = g; c.strokeStyle = '#2a3140'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-14, -28); c.lineTo(14, -28); c.lineTo(14, 10); c.quadraticCurveTo(0, 30, -14, 10); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#2b4aa0'; c.fillRect(-3, -24, 6, 38); c.fillRect(-11, -12, 22, 6);
      if (blocking) { glow(c, '#7fc8ff', 20); c.strokeStyle = 'rgba(127,200,255,0.9)'; c.lineWidth = 3; c.stroke(); noGlow(c); }
    };
    drawRig(ctx, b.x, b.y, P, {
      s: 1.75, f: b.facing, skin: '#c4ccd8', top: '#bcc5d3', sleeve: '#a9b3c3', bottom: '#8d97a6', shoe: '#6f7a8a', glove: '#8d97a6', outline: '#1d2330',
      torsoW: 32, hipW: 26, armW: 10, legW: 11, noNeck: true,
      back: cape('#2b4aa0', 80),
      headShape: (c) => {
        const g = c.createLinearGradient(-15, 0, 15, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#c4ccd8'); g.addColorStop(1, '#6f7a8a');
        c.fillStyle = g; c.strokeStyle = '#1d2330'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-15, 12); c.lineTo(-15, -6); c.quadraticCurveTo(0, -22, 15, -6); c.lineTo(17, 8); c.lineTo(10, 14); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#4fa8ff'; c.beginPath(); c.moveTo(-4, -17); c.quadraticCurveTo(-24, -34, -30, -10); c.quadraticCurveTo(-16, -22, -6, -12); c.fill();
      },
      face: (c) => { c.fillStyle = '#10141e'; c.fillRect(0, -4, 17, 5); glow(c, '#7fc8ff', 12); c.fillStyle = '#9fdcff'; c.fillRect(4, -3, 10, 2.5); noGlow(c); c.strokeStyle = '#1d2330'; c.lineWidth = 1; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(4 + i * 3, 4); c.lineTo(4 + i * 3, 9); c.stroke(); } },
      torsoDecor: (c, d) => { c.strokeStyle = 'rgba(30,35,50,0.5)'; c.lineWidth = 1.5; for (let y = -d.T + 12; y < 0; y += 9) { c.beginPath(); c.moveTo(-d.tw / 2 + 4, y); c.quadraticCurveTo(0, y + 4, d.tw / 2 - 4, y); c.stroke(); } c.fillStyle = '#2b4aa0'; c.fillRect(-2, -d.T + 6, 4, 18); c.fillRect(-7, -d.T + 11, 14, 4); },
      held: (c) => {
        c.fillStyle = '#5c4020'; c.fillRect(-10, -3, 14, 6); c.fillStyle = '#f2c230'; c.fillRect(4, -9, 4, 18);
        const g = c.createLinearGradient(0, -4, 0, 4); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8d97a6');
        c.fillStyle = g; c.strokeStyle = '#1d2330'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(8, -4); c.lineTo(70, -3); c.lineTo(78, 0); c.lineTo(70, 3); c.lineTo(8, 4); c.closePath(); c.fill(); c.stroke();
      },
      heldBack: blocking ? null : shield,
    }, t);
    if (blocking) {
      ctx.save(); ctx.translate(b.x + b.facing * 50, b.y - 110); ctx.scale(1.8 * b.facing, 1.8); shield(ctx); ctx.restore();
    }
  };

  // 6. PILLOW KING — regal cape, huge crown, golden pillow scepter
  ART.pillow_king = function (ctx, b, t) {
    const P = poseFor(b, t);
    drawRig(ctx, b.x, b.y, P, {
      s: 1.8, f: b.facing, skin: '#f2c49b', top: '#d43a3a', sleeve: '#c23232', bottom: '#8a1f1f', shoe: '#f2c230', robe: '#b0202a', outline: '#2a0606',
      torsoW: 34, hipW: 30, belly: 5, armW: 10, legW: 11,
      back: cape('#7a0f1a', 100),
      torsoDecor: (c, d) => {
        c.fillStyle = '#fff'; c.fillRect(-d.tw / 2 + 2, -d.T + 2, d.tw - 4, 7);
        c.fillStyle = '#111'; for (let x = -d.tw / 2 + 6; x < d.tw / 2 - 4; x += 7) c.fillRect(x, -d.T + 4, 2, 3);
        c.strokeStyle = '#f2c230'; c.lineWidth = 2; c.beginPath(); c.moveTo(-9, -d.T + 10); c.quadraticCurveTo(0, -d.T * 0.4, 9, -d.T + 10); c.stroke();
        ellipse(c, 0, -d.T * 0.42, 4, 4, '#f2c230');
      },
      face: (c) => {
        ellipse(c, 6, -3, 2.3, 2.8, '#2a0606'); ellipse(c, 12.5, -3, 2.1, 2.6, '#2a0606');
        c.fillStyle = '#f4f1ea'; c.beginPath(); c.moveTo(-6, 2); c.quadraticCurveTo(-4, 26, 8, 22); c.quadraticCurveTo(18, 22, 16, 2); c.quadraticCurveTo(8, 8, -6, 2); c.fill();
        c.strokeStyle = '#b9b2a4'; c.lineWidth = 1; c.stroke();
      },
      head: (c) => crown(c, 0, -10, 34, 28, '#f2c230', '#e0303a'),
      held: (c, tt) => {
        c.strokeStyle = '#7a5600'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-20, 0); c.lineTo(40, 0); c.stroke();
        c.strokeStyle = '#f2c230'; c.lineWidth = 3.5; c.stroke();
        c.save(); c.translate(54, 0); c.rotate(Math.PI / 2); drawPillow(c, pil('gold'), 34, 24, tt); c.restore();
      },
    }, t);
  };

  // 7. MONEY LORD — top hat, monocle, gold chain, money bag
  ART.money_lord = function (ctx, b, t) {
    const P = poseFor(b, t);
    drawRig(ctx, b.x, b.y, P, {
      s: 1.75, f: b.facing, skin: '#f0c8a0', top: '#2f8f4f', sleeve: '#2a8046', bottom: '#1f5a34', shoe: '#14140f', outline: '#08180f',
      torsoW: 36, hipW: 30, belly: 18, armW: 10, legW: 11,
      torsoDecor: (c, d) => {
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-5, -d.T + 2); c.lineTo(5, -d.T + 2); c.lineTo(0, -d.T * 0.5); c.closePath(); c.fill();
        c.fillStyle = '#c41f3a'; c.beginPath(); c.moveTo(-5, -d.T + 3); c.lineTo(5, -d.T + 3); c.lineTo(0, -d.T + 8); c.closePath(); c.fill();
        c.strokeStyle = '#f2c230'; c.lineWidth = 2; c.beginPath(); c.moveTo(-14, -d.T * 0.45); c.quadraticCurveTo(0, -d.T * 0.2, 16, -d.T * 0.4); c.stroke();
        ellipse(c, 16, -d.T * 0.4, 3.5, 3.5, '#f2c230');
        c.fillStyle = '#f2c230'; for (let y = -d.T * 0.4; y < 0; y += 8) { c.beginPath(); c.arc(0, y, 1.5, 0, 7); c.fill(); }
      },
      face: (c) => {
        ellipse(c, 5, -3, 2.2, 2.6, '#08180f');
        c.strokeStyle = '#f2c230'; c.lineWidth = 1.8; c.beginPath(); c.arc(12.5, -3, 4.5, 0, 7); c.stroke(); c.beginPath(); c.moveTo(16, 0); c.lineTo(17, 14); c.stroke();
        ellipse(c, 12.5, -3, 2, 2.4, '#08180f'); ellipse(c, 11.5, -4.5, 1.5, 1, 'rgba(255,255,255,0.8)');
        c.fillStyle = '#3a2410'; c.beginPath(); c.moveTo(2, 5); c.quadraticCurveTo(9, 1, 9, 5); c.quadraticCurveTo(10, 1, 18, 4); c.quadraticCurveTo(14, 9, 9, 7); c.quadraticCurveTo(5, 9, 2, 5); c.fill();
      },
      head: (c) => {
        c.fillStyle = '#14140f'; c.strokeStyle = '#000'; c.lineWidth = 2;
        rr(c, -20, -14, 40, 5, 2); c.fill(); rr(c, -13, -42, 26, 30, 3); c.fill(); c.stroke();
        c.fillStyle = '#f2c230'; c.fillRect(-13, -20, 26, 5);
        c.font = 'bold 10px sans-serif'; c.fillStyle = '#4fd17a'; c.fillText('$', -3, -26);
      },
      held: (c) => {
        const g = c.createRadialGradient(18, -2, 3, 18, 6, 24); g.addColorStop(0, '#e8d6a8'); g.addColorStop(1, '#8a7346');
        c.fillStyle = g; c.strokeStyle = '#3a2a10'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(4, -4); c.quadraticCurveTo(-2, 22, 18, 26); c.quadraticCurveTo(40, 22, 30, -4); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#2f8f4f'; c.font = 'bold 18px sans-serif'; c.fillText('$', 12, 18);
      },
    }, t);
  };

  // 8. EMERALD GUARDIAN — living crystal sentinel
  ART.emerald_guardian = function (ctx, b, t) {
    const P = poseFor(b, t);
    const shard = (c, x, y, s, rot) => { c.save(); c.translate(x, y); c.rotate(rot); const g = c.createLinearGradient(-s, 0, s, 0); g.addColorStop(0, '#0f8a55'); g.addColorStop(0.5, '#7af0b5'); g.addColorStop(1, '#0b5c36'); c.fillStyle = g; c.strokeStyle = '#03301c'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-s * 0.5, 0); c.lineTo(0, -s * 1.8); c.lineTo(s * 0.5, 0); c.closePath(); c.fill(); c.stroke(); c.restore(); };
    drawRig(ctx, b.x, b.y, P, {
      s: 1.9, f: b.facing, skin: '#2bd98a', top: '#127a4a', sleeve: '#0f6b42', bottom: '#0b4a2e', shoe: '#2bd98a', glove: '#3dffa0', outline: '#02200f',
      torsoW: 36, hipW: 26, armW: 10, legW: 11, noNeck: true,
      back: (c, d) => { glow(c, '#2bd98a', 20); shard(c, -14, d.hipY - 30, 10, -0.5); shard(c, -4, d.hipY - 34, 12, -0.15); shard(c, 6, d.hipY - 32, 9, 0.3); noGlow(c); },
      headShape: (c) => {
        const g = c.createLinearGradient(-15, -15, 15, 15); g.addColorStop(0, '#9affd0'); g.addColorStop(0.5, '#1fae6b'); g.addColorStop(1, '#0b5c36');
        c.fillStyle = g; c.strokeStyle = '#02200f'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(0, -22); c.lineTo(15, -4); c.lineTo(10, 14); c.lineTo(-10, 14); c.lineTo(-15, -4); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -22); c.lineTo(0, 14); c.moveTo(-15, -4); c.lineTo(15, -4); c.stroke();
      },
      face: (c) => eyesGlow(c, 4, 11, 1, '#d9fff0', 2.8),
      torsoDecor: (c, d) => { glow(c, '#3dffa0', 16); c.fillStyle = '#3dffa0'; c.beginPath(); c.moveTo(0, -d.T * 0.75); c.lineTo(7, -d.T * 0.5); c.lineTo(0, -d.T * 0.25); c.lineTo(-7, -d.T * 0.5); c.closePath(); c.fill(); noGlow(c); shard(c, -d.tw / 2, -d.T + 6, 7, -0.9); shard(c, d.tw / 2, -d.T + 6, 7, 0.9); },
      held: (c) => { glow(c, '#3dffa0', 12); shard(c, 10, 0, 7, Math.PI / 2); noGlow(c); },
    }, t);
  };

  // 9. DIAMOND DRAGON — faceted crystal dragon (flying)
  ART.diamond_dragon = function (ctx, b, t) {
    const f = b.facing;
    ctx.save(); ctx.translate(b.x, b.y - 60); ctx.scale(f, 1);
    const flap = Math.sin(t * (b.pose === 'dive' ? 20 : 7)) * 0.5;
    const body = (c) => { const g = c.createLinearGradient(-80, -40, 80, 40); g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#9ff0ff'); g.addColorStop(1, '#3d8fbf'); return g; };
    if (A.Q.glow) { ctx.shadowColor = '#9ff0ff'; ctx.shadowBlur = 20; }
    // back wing
    const wing = (sx, rot, alpha) => {
      ctx.save(); ctx.translate(-10, -20); ctx.rotate(rot); ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(190,240,255,0.75)'; ctx.strokeStyle = '#2a6f99'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-40 * sx, -110); ctx.lineTo(-10 * sx, -80); ctx.lineTo(10 * sx, -120); ctx.lineTo(25 * sx, -75); ctx.lineTo(60 * sx, -95); ctx.lineTo(45 * sx, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30 * sx, -100); ctx.moveTo(0, 0); ctx.lineTo(10 * sx, -110); ctx.moveTo(0, 0); ctx.lineTo(52 * sx, -88); ctx.stroke();
      ctx.restore();
    };
    wing(1, -0.3 + flap, 0.7);
    // tail
    ctx.fillStyle = body(ctx); ctx.strokeStyle = '#1d4f70'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-60, -10); ctx.quadraticCurveTo(-130, 10 + Math.sin(t * 3) * 15, -170, -30 + Math.sin(t * 3 + 1) * 20); ctx.lineTo(-150, -8); ctx.quadraticCurveTo(-120, 25, -55, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e9fdff'; ctx.beginPath(); const tx = -170, ty = -30 + Math.sin(t * 3 + 1) * 20; ctx.moveTo(tx, ty); ctx.lineTo(tx - 22, ty - 14); ctx.lineTo(tx - 8, ty + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    // legs
    ctx.fillStyle = '#5fb8d8'; for (const lx of [-30, 25]) { ctx.beginPath(); ctx.moveTo(lx - 10, 15); ctx.lineTo(lx - 6, 50); ctx.lineTo(lx + 8, 52); ctx.lineTo(lx + 10, 15); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    // body (faceted)
    ctx.fillStyle = body(ctx);
    ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(-40, -38); ctx.lineTo(30, -42); ctx.lineTo(70, -10); ctx.lineTo(50, 28); ctx.lineTo(-40, 30); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-40, -38); ctx.lineTo(-10, 30); ctx.moveTo(30, -42); ctx.lineTo(-10, 30); ctx.moveTo(30, -42); ctx.lineTo(50, 28); ctx.moveTo(-70, 0); ctx.lineTo(70, -10); ctx.stroke();
    // neck + head
    ctx.fillStyle = body(ctx); ctx.strokeStyle = '#1d4f70'; ctx.lineWidth = 2.5;
    const hx = 105, hy = -60 + Math.sin(t * 2) * 5;
    ctx.beginPath(); ctx.moveTo(45, -30); ctx.quadraticCurveTo(80, -60, hx - 10, hy - 6); ctx.lineTo(hx - 4, hy + 16); ctx.quadraticCurveTo(80, -20, 60, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - 14, hy - 14); ctx.lineTo(hx + 20, hy - 10); ctx.lineTo(hx + 44, hy + 2); ctx.lineTo(hx + 22, hy + 14); ctx.lineTo(hx - 8, hy + 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e9fdff'; ctx.beginPath(); ctx.moveTo(hx - 8, hy - 12); ctx.lineTo(hx - 26, hy - 34); ctx.lineTo(hx + 2, hy - 13); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + 4, hy - 11); ctx.lineTo(hx - 6, hy - 36); ctx.lineTo(hx + 14, hy - 11); ctx.fill(); ctx.stroke();
    noGlow(ctx);
    const charging = b.pose === 'windup' || b.pose === 'cast';
    glow(ctx, charging ? '#ffffff' : '#00e1ff', 16); ellipse(ctx, hx + 14, hy - 2, 5, 3, charging ? '#ffffff' : '#00e1ff'); noGlow(ctx);
    if (charging) { glow(ctx, '#bff3ff', 30); ellipse(ctx, hx + 46, hy + 4, 8 + Math.sin(t * 30) * 3, 8 + Math.sin(t * 30) * 3, 'rgba(230,252,255,0.95)'); noGlow(ctx); }
    // front wing
    wing(1, 0.1 - flap, 1);
    ctx.restore();
  };

  // 10. LAVA BEAST — hunched magma monster with glowing cracks
  ART.lava_beast = function (ctx, b, t) {
    const f = b.facing;
    ctx.save(); ctx.translate(b.x, b.y); ctx.scale(f * 1.05, 1.05);
    const walk = b.pose === 'walk' || b.pose === 'charge' ? t * (b.pose === 'charge' ? 16 : 8) : 0;
    const crouch = b.pose === 'windup' ? 10 : b.pose === 'slam' ? 16 : 0;
    ctx.globalAlpha = 0.3; ellipse(ctx, 0, 0, 100, 8, '#000'); ctx.globalAlpha = 1;
    const OL = '#120403';
    const legC = '#2b1c18';
    const leg = (lx, ph) => { const s = Math.sin(walk + ph) * 10; ctx.fillStyle = legC; ctx.strokeStyle = OL; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx - 16, -50 + crouch); ctx.lineTo(lx - 20 + s, 0); ctx.lineTo(lx + 14 + s, 0); ctx.lineTo(lx + 16, -50 + crouch); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#ff6a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx - 4, -40 + crouch); ctx.lineTo(lx + s * 0.5, -12); ctx.stroke(); };
    leg(-55, 0); leg(45, Math.PI);
    const bg = ctx.createRadialGradient(-10, -100 + crouch, 10, 0, -80 + crouch, 120);
    bg.addColorStop(0, '#4a3530'); bg.addColorStop(1, '#170d0b');
    ctx.fillStyle = bg; ctx.strokeStyle = OL; ctx.lineWidth = 3;
    const breathe = Math.sin(t * 3) * 3;
    ctx.beginPath(); ctx.moveTo(-95, -40 + crouch); ctx.quadraticCurveTo(-110, -150 - breathe + crouch, -10, -150 - breathe + crouch); ctx.quadraticCurveTo(70, -150 + crouch, 95, -90 + crouch); ctx.quadraticCurveTo(100, -40 + crouch, 70, -38 + crouch); ctx.closePath(); ctx.fill(); ctx.stroke();
    // magma cracks
    glow(ctx, '#ff5a1f', 14);
    ctx.strokeStyle = `rgba(255,${120 + Math.sin(t * 4) * 40 | 0},30,0.95)`; ctx.lineWidth = 3.5;
    const r = A.rng(42);
    for (let i = 0; i < 7; i++) { let x = -70 + r() * 140, y = -130 + r() * 70 + crouch; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (r() - 0.5) * 40; y += 10 + r() * 12; ctx.lineTo(x, y); } ctx.stroke(); }
    noGlow(ctx);
    // spikes on back
    ctx.fillStyle = '#1d1210';
    for (let i = 0; i < 5; i++) { const sx = -70 + i * 26, sy = -142 + Math.abs(i - 2) * 6 + crouch; ctx.beginPath(); ctx.moveTo(sx - 9, sy + 6); ctx.lineTo(sx + 2, sy - 26); ctx.lineTo(sx + 11, sy + 6); ctx.fill(); ctx.stroke(); }
    // head
    const hy = -95 + crouch + (b.pose === 'attack' ? 6 : 0);
    ctx.fillStyle = '#2b1c18'; ctx.beginPath(); ctx.moveTo(60, hy - 30); ctx.lineTo(128, hy - 18); ctx.lineTo(134, hy + 8); ctx.lineTo(118, hy + 30); ctx.lineTo(62, hy + 26); ctx.closePath(); ctx.fill(); ctx.stroke();
    // jaw / mouth glow
    const open = b.pose === 'attack' || b.pose === 'cast' ? 14 : b.pose === 'windup' ? 8 : 3;
    glow(ctx, '#ffb03a', 18); ctx.fillStyle = '#ffb03a'; ctx.beginPath(); ctx.moveTo(84, hy + 12); ctx.lineTo(132, hy + 10); ctx.lineTo(124, hy + 12 + open); ctx.lineTo(86, hy + 14 + open * 0.5); ctx.closePath(); ctx.fill(); noGlow(ctx);
    ctx.fillStyle = '#fff3d0'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(92 + i * 8, hy + 10); ctx.lineTo(95 + i * 8, hy + 17); ctx.lineTo(98 + i * 8, hy + 10); ctx.fill(); }
    // horns + eye
    ctx.fillStyle = '#d9c9b0'; ctx.strokeStyle = OL; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(70, hy - 24); ctx.quadraticCurveTo(50, hy - 70, 20, hy - 66); ctx.quadraticCurveTo(50, hy - 52, 84, hy - 24); ctx.fill(); ctx.stroke();
    glow(ctx, '#ffdd55', 14); ellipse(ctx, 106, hy - 6, 6, 4, '#ffdd55'); noGlow(ctx);
    ctx.restore();
  };

  // 11. FROST EMPEROR — tall ice monarch with icy beard and crystal staff
  ART.frost_emperor = function (ctx, b, t) {
    const P = poseFor(b, t);
    drawRig(ctx, b.x, b.y, P, {
      s: 1.95, f: b.facing, skin: '#cfe9ff', top: '#3d8fbf', sleeve: '#357fab', bottom: '#2f6fa8', shoe: '#e8fbff', robe: '#2a5f95', outline: '#071a2e',
      torsoW: 30, hipW: 30, armW: 9, legW: 10,
      back: cape('#cfefff', 95),
      torsoDecor: (c, d) => { c.fillStyle = '#ffffff'; c.fillRect(-3, -d.T + 2, 6, d.T - 2); c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.4; A.snowflake(c, 0, -d.T * 0.55, 6); },
      face: (c) => {
        eyesGlow(c, 5, 12, -3, '#9ff0ff', 2.6);
        // icy beard
        c.fillStyle = '#f4fbff'; c.strokeStyle = '#7ab8d8'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(-4, 3); c.lineTo(17, 3); c.lineTo(14, 18); c.lineTo(10, 12); c.lineTo(7, 26); c.lineTo(4, 12); c.lineTo(0, 18); c.closePath(); c.fill(); c.stroke();
      },
      head: (c) => {
        glow(c, '#bff3ff', 14);
        const g = c.createLinearGradient(0, -40, 0, -10); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#7fd0ff');
        c.fillStyle = g; c.strokeStyle = '#2a6f99'; c.lineWidth = 1.5;
        for (let i = -2; i <= 2; i++) { const h = 22 - Math.abs(i) * 5; c.beginPath(); c.moveTo(i * 6 - 4, -11); c.lineTo(i * 6, -11 - h); c.lineTo(i * 6 + 4, -11); c.closePath(); c.fill(); c.stroke(); }
        c.fillStyle = '#bfe9ff'; c.fillRect(-16, -13, 32, 5);
        noGlow(c);
      },
      held: (c) => {
        c.strokeStyle = '#cfefff'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-50, 0); c.lineTo(40, 0); c.stroke();
        glow(c, '#9ff0ff', 18); c.fillStyle = 'rgba(200,245,255,0.95)';
        c.beginPath(); c.moveTo(40, 0); c.lineTo(52, -10); c.lineTo(68, 0); c.lineTo(52, 10); c.closePath(); c.fill(); noGlow(c);
      },
    }, t);
  };

  // 12. THUNDER GOD — storm-haired deity with a lightning hammer
  ART.thunder_god = function (ctx, b, t) {
    const P = poseFor(b, t);
    if (b.fade != null && b.fade < 1) ctx.globalAlpha = Math.max(0, b.fade);
    drawRig(ctx, b.x, b.y, P, {
      s: 1.85, f: b.facing, skin: '#e8cba0', top: '#2a2f8f', sleeve: '#e8cba0', bottom: '#1d2160', shoe: '#ffe23d', outline: '#0a0c24',
      torsoW: 36, hipW: 26, armW: 10.5, legW: 11,
      back: cape('#1a1f5c', 95),
      torsoDecor: (c, d) => {
        c.fillStyle = '#ffe23d'; c.beginPath(); c.moveTo(3, -d.T + 6); c.lineTo(-5, -d.T * 0.5); c.lineTo(1, -d.T * 0.5); c.lineTo(-3, -6); c.lineTo(7, -d.T * 0.58); c.lineTo(1, -d.T * 0.58); c.closePath(); c.fill();
        c.fillStyle = '#c79a00'; c.fillRect(-d.hw / 2, -6, d.hw, 6);
      },
      face: (c) => { eyesGlow(c, 5, 12, -3, '#fff7a0', 3); c.strokeStyle = '#0a0c24'; c.lineWidth = 2; c.beginPath(); c.moveTo(1, -9); c.lineTo(9, -6); c.moveTo(10, -6); c.lineTo(16, -9); c.stroke(); c.fillStyle = '#c9ccd8'; c.beginPath(); c.moveTo(-2, 4); c.quadraticCurveTo(8, 24, 18, 4); c.quadraticCurveTo(8, 10, -2, 4); c.fill(); },
      head: (c, tt) => {
        // storm-cloud hair
        c.fillStyle = '#9aa3c0';
        for (const [x, y, r] of [[-14, -8, 9], [-6, -16, 10], [6, -17, 10], [15, -9, 8], [-20, 2, 7]]) { c.beginPath(); c.arc(x, y + Math.sin(tt * 3 + x) * 1.2, r, 0, 7); c.fill(); }
        if (Math.random() < 0.25) { c.strokeStyle = '#fff7a0'; c.lineWidth = 1.5; glow(c, '#ffe23d', 10); A.bolt(c, -10 + Math.random() * 20, -24, -14 + Math.random() * 28, -6, 8, 4); c.stroke(); noGlow(c); }
      },
      held: (c) => {
        c.strokeStyle = '#6b4a2a'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-10, 0); c.lineTo(44, 0); c.stroke();
        const g = c.createLinearGradient(0, -16, 0, 16); g.addColorStop(0, '#d5dbe4'); g.addColorStop(1, '#5f6a7a');
        c.fillStyle = g; c.strokeStyle = '#0a0c24'; c.lineWidth = 2; rr(c, 40, -15, 22, 30, 3); c.fill(); c.stroke();
        glow(c, '#ffe23d', 14); c.fillStyle = '#ffe23d'; c.fillRect(48, -10, 6, 20); noGlow(c);
      },
    }, t);
    ctx.globalAlpha = 1;
  };

  // 13. SUPREME PILLOW KING — cosmic emperor, galaxy robes, halo, God Pillow
  ART.supreme_pillow_king = function (ctx, b, t) {
    const P = poseFor(b, t);
    const floatY = b.y - 10 - Math.sin(t * 1.8) * 6;
    // halo behind
    ctx.save(); glow(ctx, '#ffd84a', 24); ctx.strokeStyle = 'rgba(255,216,74,0.85)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(b.x - b.facing * 6, floatY - 210, 46, 46, 0, 0, 7); ctx.stroke(); noGlow(ctx); ctx.restore();
    drawRig(ctx, b.x, floatY, P, {
      s: 2.05, f: b.facing, skin: '#f6e2c8', top: '#3a1f8f', sleeve: '#341b80', bottom: '#2a1060', shoe: '#ffd84a', robe: '#24104f', outline: '#0a0420', noShadow: true,
      torsoW: 34, hipW: 32, armW: 10, legW: 11,
      back: (c, d) => {
        const g = c.createLinearGradient(-60, 0, 10, 0); g.addColorStop(0, '#0d0530'); g.addColorStop(1, '#5a2fb0');
        c.fillStyle = g; const top = d.hipY - 34, sway = Math.sin(d.t * 2) * 6;
        c.beginPath(); c.moveTo(-12, top); c.lineTo(8, top); c.quadraticCurveTo(0, top + 60, -24 + sway, top + 112); c.lineTo(-62 + sway, top + 100); c.quadraticCurveTo(-36, top + 50, -12, top); c.fill();
        c.fillStyle = '#fff'; const r = A.rng(5); for (let i = 0; i < 18; i++) { const s = r() * 1.4 + 0.4; ellipse(c, -50 + r() * 50 + sway * r(), top + 10 + r() * 90, s, s, `rgba(255,255,255,${0.4 + 0.6 * Math.abs(Math.sin(d.t * 2 + i))})`); }
      },
      torsoDecor: (c, d) => { c.fillStyle = '#ffd84a'; star(c, 0, -d.T * 0.55, 7, 3, 5, -Math.PI / 2); c.fill(); c.fillStyle = '#ffd84a'; c.fillRect(-d.hw / 2, -5, d.hw, 5); },
      face: (c) => { eyesGlow(c, 5, 12, -3, '#e9dcff', 2.6); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-4, 3); c.quadraticCurveTo(6, 30, 17, 3); c.quadraticCurveTo(7, 9, -4, 3); c.fill(); },
      head: (c) => { glow(c, '#ffd84a', 16); crown(c, 0, -11, 36, 32, '#ffd84a', '#c9b4ff'); noGlow(c); },
      held: (c, tt) => { c.save(); c.translate(24, 0); drawPillow(c, pil('god'), 46, 32, tt); c.restore(); },
    }, t);
    // orbiting stars
    for (let i = 0; i < 3; i++) { const a = t * 1.5 + (i * Math.PI * 2) / 3; ctx.fillStyle = '#ffd84a'; star(ctx, b.x + Math.cos(a) * 80, floatY - 120 + Math.sin(a) * 30, 6, 2.5, 5, t); ctx.fill(); }
  };

  // 14. SHADOW CHAMPION — a dark mirror of the player
  const SHADOW_LOOK = { skin: '#2a2440', top: '#15122a', sleeve: '#1a1633', bottom: '#0d0b1c', shoe: '#2f2a4a', outline: '#000000', hair: '#0a0814', band: '#7b5cff', starCol: '#7b5cff' };
  const SHADOW_PILLOW = { colors: { main: '#120f22', light: '#3a2f6b', dark: '#000000', trim: '#7b5cff', accent: '#2f8bff' }, pattern: 'austin', glow: '#7b5cff' };
  ART.shadow_champion = function (ctx, b, t, alpha) {
    // smoky aura
    ctx.save();
    if (alpha != null) ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(b.x, b.y - 60, 5, b.x, b.y - 60, 90);
    g.addColorStop(0, 'rgba(123,92,255,0.35)'); g.addColorStop(1, 'rgba(123,92,255,0)');
    ctx.fillStyle = g; ctx.fillRect(b.x - 90, b.y - 150, 180, 160);
    const fake = { x: b.x, y: b.y, vx: b.vx || 0, vy: b.vy || 0, facing: b.facing, onGround: b.onGround !== false, walkPhase: b.walkPhase || t * 10, swing: b.swing || null, windupT: b.pose === 'windup' ? 1 : 0, hurtT: 0, frozenT: 0 };
    if (b.pose === 'run' || b.pose === 'charge' || b.pose === 'walk') fake.vx = 100 * b.facing; else fake.vx = 0;
    if (b.pose === 'jump') { fake.onGround = false; fake.vy = -1; }
    PF.Art.drawFighter(ctx, fake, t, SHADOW_LOOK, SHADOW_PILLOW, 1.2, {
      face: (c) => { eyesGlow(c, 6, 12.5, -2, '#9f8bff', 3); c.strokeStyle = '#7b5cff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(6, 8); c.quadraticCurveTo(10, 6, 14, 8); c.stroke(); },
    });
    ctx.restore();
  };
  ART.SHADOW_LOOK = SHADOW_LOOK; ART.SHADOW_PILLOW = SHADOW_PILLOW;

  // ===================== THE UNKNOWN REALM =====================
  // 15. SHADOW KING — a crowned lord of darkness with a living shadow cape
  const shadowKingOpts = (b, t) => ({
    s: 1.9, f: b.facing, skin: '#2a2040', top: '#1a0d33', sleeve: '#140a2a', bottom: '#0d0620', shoe: '#9f6bff', robe: '#0a0418', outline: '#000000',
    torsoW: 34, hipW: 30, armW: 10, legW: 11,
    back: (c, d) => {
      const top = d.hipY - 34;
      for (let i = 0; i < 5; i++) { const sw = Math.sin(d.t * 3 + i) * 8; c.fillStyle = `rgba(${40 + i * 12},${10 + i * 6},${90 + i * 20},0.85)`; c.beginPath(); c.moveTo(-6, top); c.quadraticCurveTo(-30 - i * 6, top + 60, -40 - i * 8 + sw, top + 120 - i * 8); c.lineTo(-20 - i * 4 + sw, top + 110 - i * 6); c.quadraticCurveTo(-14, top + 50, 6, top); c.fill(); }
    },
    torsoDecor: (c, d) => { glow(c, '#9f6bff', 14); c.strokeStyle = '#9f6bff'; c.lineWidth = 2; c.beginPath(); c.moveTo(-8, -d.T + 8); c.lineTo(0, -d.T * 0.4); c.lineTo(8, -d.T + 8); c.stroke(); noGlow(c); },
    face: (c) => { eyesGlow(c, 5, 12, -2, '#c9a8ff', 3.2); c.strokeStyle = '#9f6bff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(4, 8); c.lineTo(14, 7); c.stroke(); },
    head: (c) => { glow(c, '#9f6bff', 18); crown(c, 0, -10, 36, 30, '#3a1f6b', '#c9a8ff'); noGlow(c); },
    held: (c, tt) => { c.save(); c.translate(24, 0); drawPillow(c, pil('shadow'), 46, 32, tt); c.restore(); },
  });
  ART.shadow_king = function (ctx, b, t) {
    const g = ctx.createRadialGradient(b.x, b.y - 100, 10, b.x, b.y - 100, 170);
    g.addColorStop(0, 'rgba(90,40,180,0.35)'); g.addColorStop(1, 'rgba(90,40,180,0)'); ctx.fillStyle = g; ctx.fillRect(b.x - 170, b.y - 270, 340, 280);
    drawRig(ctx, b.x, b.y, poseFor(b, t), shadowKingOpts(b, t), t);
  };
  ART.shadowKingMini = function (ctx, b, t, alpha) {
    ctx.save(); if (alpha != null) ctx.globalAlpha = alpha;
    drawRig(ctx, b.x, b.y, poseFor(b, t), Object.assign(shadowKingOpts(b, t), { s: 1.0 }), t);
    ctx.restore();
  };

  // 16. SUPER KING — a caped hero-king in red and blue with a golden star emblem
  ART.super_king = function (ctx, b, t) {
    const P = poseFor(b, t);
    if (b.pose === 'fly' || b.pose === 'dive') { P.legF = [0.3, 0.2]; P.legB = [0.1, 0.1]; P.armF = [b.pose === 'dive' ? 0.6 : 2.9, b.pose === 'dive' ? 0.6 : 2.95]; P.lean = b.pose === 'dive' ? 0.9 : 0.15; }
    drawRig(ctx, b.x, b.y, P, {
      s: 1.85, f: b.facing, skin: '#f2c49b', top: '#2a4ad8', sleeve: '#2a4ad8', bottom: '#2a4ad8', shoe: '#d42a3a', glove: '#d42a3a', outline: '#0a1030',
      torsoW: 36, hipW: 26, armW: 10.5, legW: 11,
      back: cape('#d42a3a', 110),
      torsoDecor: (c, d) => {
        c.fillStyle = '#ffd84a'; c.strokeStyle = '#7a0a14'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(0, -d.T + 6); c.lineTo(11, -d.T * 0.62); c.lineTo(0, -d.T * 0.35); c.lineTo(-11, -d.T * 0.62); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#d42a3a'; star(c, 0, -d.T * 0.62, 5, 2.2, 5, -Math.PI / 2); c.fill();
        c.fillStyle = '#ffd84a'; c.fillRect(-d.hw / 2, -6, d.hw, 5);
      },
      face: (c) => {
        const laser = b.pose === 'cast';
        if (laser) eyesGlow(c, 5, 12, -3, '#ff3a3a', 3.4); else { ellipse(c, 6, -3, 2.2, 2.6, '#0a1030'); ellipse(c, 12.5, -3, 2, 2.4, '#0a1030'); }
        c.strokeStyle = '#0a1030'; c.lineWidth = 2; c.beginPath(); c.moveTo(5, 7); c.quadraticCurveTo(9, 10, 14, 7); c.stroke();
      },
      head: (c) => { c.fillStyle = '#1a1208'; c.beginPath(); c.arc(0, -4, 15.5, Math.PI * 1.05, Math.PI * 1.95); c.fill(); crown(c, 0, -12, 28, 18, '#ffd84a', '#d42a3a'); },
      held: (c, tt) => { c.save(); c.translate(22, 0); drawPillow(c, pil('super'), 42, 30, tt); c.restore(); },
    }, t);
    if (b.pose === 'fly' || b.pose === 'dive') { ctx.save(); ctx.globalAlpha = 0.5; for (let i = 0; i < 4; i++) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); const yy = b.y - 60 - i * 30; ctx.moveTo(b.x - b.facing * 60, yy); ctx.lineTo(b.x - b.facing * (120 + i * 10), yy); ctx.stroke(); } ctx.restore(); }
  };

  // 17. TITAN OVERLORD — a colossal stone-and-bronze titan with glowing seams
  ART.titan_overlord = function (ctx, b, t) {
    const P = poseFor(b, t);
    P.legF[1] = P.legF[0] * 0.5; P.legB[1] = P.legB[0] * 0.5;
    drawRig(ctx, b.x, b.y, P, {
      s: 2.45, f: b.facing, skin: '#8a7458', top: '#6b5a48', sleeve: '#7a6650', bottom: '#4a3a2a', shoe: '#3a2a1a', glove: '#9a8060', outline: '#140c06',
      torsoW: 50, hipW: 36, armW: 17, legW: 17, noNeck: true,
      headShape: (c) => {
        const g = c.createLinearGradient(-16, 0, 16, 0); g.addColorStop(0, '#b8a080'); g.addColorStop(1, '#4a3a2a');
        c.fillStyle = g; c.strokeStyle = '#140c06'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-15, 12); c.lineTo(-16, -8); c.lineTo(-6, -16); c.lineTo(8, -16); c.lineTo(17, -6); c.lineTo(16, 12); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#d9c9b0'; c.beginPath(); c.moveTo(-12, -12); c.quadraticCurveTo(-30, -24, -26, -40); c.quadraticCurveTo(-18, -24, -4, -16); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(10, -14); c.quadraticCurveTo(26, -26, 22, -42); c.quadraticCurveTo(16, -26, 2, -16); c.fill(); c.stroke();
      },
      face: (c) => { eyesGlow(c, 4, 12, -2, '#ffb03a', 3.2); c.fillStyle = '#140c06'; c.fillRect(2, 6, 12, 3); },
      torsoDecor: (c, d) => {
        glow(c, '#ffb03a', 14); c.strokeStyle = '#ffb03a'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-d.tw / 2 + 6, -d.T + 10); c.lineTo(-4, -d.T * 0.5); c.lineTo(4, -d.T * 0.62); c.lineTo(d.tw / 2 - 8, -10); c.stroke(); noGlow(c);
        c.fillStyle = '#c98a4b'; c.fillRect(-d.tw / 2 + 2, -d.T + 2, d.tw - 4, 6); c.fillRect(-d.hw / 2, -6, d.hw, 6);
      },
      held: (c) => { c.fillStyle = '#9a8060'; c.strokeStyle = '#140c06'; c.lineWidth = 2; rr(c, -2, -13, 24, 26, 6); c.fill(); c.stroke(); },
    }, t);
  };

  // 18. SUPREME COMMANDER GALAXY — armored star admiral with a nebula cape, floating
  ART.supreme_commander_galaxy = function (ctx, b, t) {
    const P = poseFor(b, t);
    const fy = b.y - 14 - Math.sin(t * 2) * 6;
    drawRig(ctx, b.x, fy, P, {
      s: 2.0, f: b.facing, skin: '#cfd8ee', top: '#26304e', sleeve: '#1e2840', bottom: '#141c30', shoe: '#7fd4ff', glove: '#9fb0d8', outline: '#02040e', noShadow: true,
      torsoW: 36, hipW: 28, armW: 10, legW: 11,
      back: (c, d) => {
        const g = c.createLinearGradient(-60, 0, 10, 0); g.addColorStop(0, '#2a0a4a'); g.addColorStop(0.5, '#4a1d8f'); g.addColorStop(1, '#0a2a5a');
        c.fillStyle = g; const top = d.hipY - 34, sw = Math.sin(d.t * 2) * 6;
        c.beginPath(); c.moveTo(-12, top); c.lineTo(8, top); c.quadraticCurveTo(0, top + 60, -24 + sw, top + 115); c.lineTo(-64 + sw, top + 100); c.quadraticCurveTo(-36, top + 50, -12, top); c.fill();
        const r = A.rng(9); for (let i = 0; i < 16; i++) ellipse(c, -50 + r() * 50 + sw * r(), top + 10 + r() * 95, 1, 1, `rgba(255,255,255,${0.4 + 0.6 * Math.abs(Math.sin(d.t * 2 + i))})`);
      },
      headShape: (c) => {
        const g = c.createLinearGradient(-15, 0, 15, 0); g.addColorStop(0, '#5a6a8e'); g.addColorStop(1, '#1a2238');
        c.fillStyle = g; c.strokeStyle = '#02040e'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 16, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#7fd4ff'; c.fillRect(-2, -24, 4, 10);
      },
      face: (c) => {
        const g = c.createLinearGradient(0, -6, 18, 6); g.addColorStop(0, '#4a1d8f'); g.addColorStop(0.5, '#ff8ae0'); g.addColorStop(1, '#7fd4ff');
        glow(c, '#7fd4ff', 14); c.fillStyle = g; rr(c, -2, -7, 19, 11, 5); c.fill(); noGlow(c);
        ellipse(c, 6, -3, 1.2, 1.2, '#fff'); ellipse(c, 12, 0, 0.8, 0.8, '#fff');
      },
      torsoDecor: (c, d) => {
        c.fillStyle = '#7fd4ff'; for (let i = 0; i < 3; i++) c.fillRect(-12, -d.T + 8 + i * 5, 8, 2);
        c.fillStyle = '#ffd84a'; star(c, 8, -d.T * 0.7, 4, 1.8, 5, -Math.PI / 2); c.fill();
        c.fillStyle = '#9fb0d8'; c.fillRect(-d.tw / 2 - 2, -d.T + 1, 10, 6); c.fillRect(d.tw / 2 - 8, -d.T + 1, 10, 6);
      },
      held: (c, tt) => {
        c.strokeStyle = '#9fb0d8'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-40, 0); c.lineTo(40, 0); c.stroke();
        glow(c, '#ff8ae0', 18); const g = c.createRadialGradient(48, 0, 2, 48, 0, 12); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#ff8ae0'); g.addColorStop(1, '#4a1d8f');
        c.fillStyle = g; c.beginPath(); c.arc(48, 0, 12, 0, 7); c.fill(); noGlow(c);
      },
    }, t);
  };

  // 19. FINALBOSS_001 — a corrupted, glitching entity
  ART.finalboss_001 = function (ctx, b, t) {
    const P = poseFor(b, t);
    const opts = (col, skin) => ({
      s: 1.9, f: b.facing, skin, top: col, sleeve: col, bottom: col, shoe: col, outline: '#000000', torsoW: 32, hipW: 26, armW: 10, legW: 11, noShadow: true,
      face: (c) => { c.fillStyle = '#ffffff'; c.fillRect(2, -5, 6, 4); c.fillRect(10, -5, 6, 4); c.fillStyle = '#ff2a6a'; c.fillRect(4, 5, 10, 2); },
      head: (c) => { c.fillStyle = '#ffffff'; c.font = 'bold 9px monospace'; c.fillText('001', -9, -18); },
      held: (c, tt) => { c.save(); c.translate(22, 0); drawPillow(c, pil('unknown'), 40, 28, tt); c.restore(); },
    });
    const jit = Math.sin(t * 37) > 0.7 ? 6 : 0;
    ctx.save(); ctx.globalAlpha = (b.fade != null ? b.fade : 1) * 0.55;
    drawRig(ctx, b.x - 5 - jit, b.y, P, opts('#ff2a6a', '#ff2a6a'), t);
    drawRig(ctx, b.x + 5 + jit, b.y, P, opts('#2affd5', '#2affd5'), t);
    ctx.globalAlpha = b.fade != null ? b.fade : 1;
    drawRig(ctx, b.x, b.y, P, opts('#0a0a0a', '#1a1a1a'), t);
    // slice glitches
    const r = A.rng(Math.floor(t * 12));
    for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#ff2a6a', '#2affd5', '#ffffff', '#000000'][i]; ctx.globalAlpha = 0.6; ctx.fillRect(b.x - 70 + r() * 80, b.y - 200 + r() * 190, 20 + r() * 60, 3 + r() * 5); }
    ctx.restore();
  };

  // Boss preview for menus (static pose, fitted into a canvas)
  function drawPreview(canvas, bossId, t, locked) {
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = canvas.clientWidth || canvas.width, ch = canvas.clientHeight || canvas.height;
    if (canvas.width !== Math.round(cw * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    const boss = PF.bossById(bossId);
    const th = A.THEMES[boss.theme];
    const g = ctx.createLinearGradient(0, 0, 0, canvas.height); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const fake = { x: 0, y: 0, facing: 1, pose: 'idle', poseT: 0, seed: 1, walkPhase: 0 };
    const sizes = { diamond_dragon: [330, 200, 40], lava_beast: [300, 210, 0], comfort_king: [230, 240, 0], supreme_pillow_king: [240, 300, 0], shadow_champion: [170, 160, 0], titan_overlord: [260, 300, 0], supreme_commander_galaxy: [230, 300, 0], finalboss_001: [220, 260, 0] };
    const [bw, bh, yoff] = sizes[bossId] || [200, 240, 0];
    const sc = Math.min(canvas.width / bw, canvas.height / bh) * 0.92;
    ctx.save();
    ctx.translate(canvas.width / 2 - (bossId === 'diamond_dragon' ? 0 : 0), canvas.height - 8 * dpr);
    ctx.scale(sc, sc);
    fake.y = -yoff;
    if (locked) { ctx.globalAlpha = 1; }
    ART[bossId](ctx, fake, t || 0);
    ctx.restore();
    if (locked) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(8,6,18,0.92)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = `bold ${30 * dpr}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('?', canvas.width / 2, canvas.height / 2 + 10 * dpr);
    }
  }
  function drawPillowPreview(canvas, pillowId, t, locked) {
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = canvas.clientWidth || canvas.width, ch = canvas.clientHeight || canvas.height;
    if (canvas.width !== Math.round(cw * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    const p = PF.pillowById(pillowId);
    ctx.save(); ctx.translate(canvas.width / 2, canvas.height / 2 + Math.sin((t || 0) * 2) * 2 * dpr);
    ctx.rotate(-0.08);
    const w = canvas.width * 0.72, h = Math.min(canvas.height * 0.7, w * 0.66);
    if (locked) ctx.filter = 'grayscale(1) brightness(0.35)';
    drawPillow(ctx, p, w, h, t || 0);
    ctx.filter = 'none';
    ctx.restore();
    if (locked) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = `bold ${20 * dpr}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('🔒', canvas.width / 2, canvas.height / 2 + 8 * dpr); }
  }

  ART.drawPreview = drawPreview;
  ART.drawPillowPreview = drawPillowPreview;
  return ART;
})();
