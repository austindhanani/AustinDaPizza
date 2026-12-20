'use strict';
// Canvas drawing for characters, weapons (with skins), effects and scenes.
CL.Render = (function () {
  const U = CL.U, D = CL.DATA, M = CL.Map;
  const OUT = '#14181d';

  function skinData(kind, id) {
    const list = kind === 'sheriffGun' ? D.SKINS.sheriff : kind === 'medicGun' ? D.SKINS.doctor : D.SKINS.murderer;
    return list.find(s => s.id === id) || list[0];
  }

  // ---------- weapons (drawn pointing right, origin at the grip) ----------
  function drawWeapon(ctx, kind, skinId, t, o = {}) {
    const s = skinData(kind, skinId);
    const glow = o.glow !== false && s.glow;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (s.aura && o.aura !== false) {
      // Aura God skins: pulsing energy halo with orbiting sparks.
      const p = (Math.sin(t * 6) + 1) / 2;
      const g = ctx.createRadialGradient(10, -2, 2, 10, -2, 28 + p * 6);
      g.addColorStop(0, U.rgba(s.aura, 0.55)); g.addColorStop(1, U.rgba(s.aura, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(10, -2, 34, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 4; i++) {
        const a = t * 4 + i * Math.PI / 2;
        ctx.fillStyle = i % 2 ? s.accent : s.aura;
        ctx.beginPath(); ctx.arc(10 + Math.cos(a) * 20, -2 + Math.sin(a) * 11, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (glow) { ctx.shadowColor = s.glow; ctx.shadowBlur = o.lowFx ? 0 : 12; }
    ctx.lineJoin = 'round';
    if (kind === 'bomb') {
      drawBombShape(ctx, 8, 0, 7, t);
    } else if (kind === 'knife') {
      // handle
      U.roundRect(ctx, -4, -4, 14, 8, 3); ctx.fillStyle = s.body; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.8; ctx.stroke();
      if (s.pattern !== 'santa') { ctx.fillStyle = s.accent; ctx.fillRect(9, -6, 3, 12); }
      // blade
      ctx.beginPath(); ctx.moveTo(12, -4); ctx.lineTo(34, -2); ctx.lineTo(38, 1); ctx.lineTo(12, 4); ctx.closePath();
      ctx.fillStyle = s.blade; ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(14, -2); ctx.lineTo(32, -1); ctx.stroke();
      if (s.pattern === 'lava') { ctx.fillStyle = '#ffde59'; ctx.fillRect(18, -1, 6, 1.5); ctx.fillRect(26, 0, 4, 1.5); }
      if (s.pattern === 'santa') {
        fur(ctx, 10.5, -5, 10.5, 5, 2.6);
        ctx.fillStyle = '#1a1a1a'; ctx.fillRect(2, -4, 2, 8);
        ctx.fillStyle = s.accent; ctx.beginPath(); ctx.arc(-4, 0, 1.6, 0, Math.PI * 2); ctx.fill();
      }
      if (s.pattern === 'drip') { ctx.fillStyle = s.accent; ctx.beginPath(); ctx.arc(22, 4.5, 1.6, 0, Math.PI * 2); ctx.arc(29, 3.8, 1.3, 0, Math.PI * 2); ctx.fill(); }
    } else if (kind === 'gun') {
      // compact pistol
      ctx.beginPath(); ctx.moveTo(-2, -1); ctx.lineTo(6, -1); ctx.lineTo(9, 12); ctx.lineTo(1, 12); ctx.closePath();
      ctx.fillStyle = s.body; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.8; ctx.stroke();
      U.roundRect(ctx, -3, -8, 30, 9, 2); ctx.fillStyle = s.body; ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      if (s.pattern !== 'santa') { ctx.fillStyle = s.accent; ctx.fillRect(0, -6, 24, 2.5); }
      ctx.fillStyle = OUT; ctx.fillRect(25, -6, 3, 4);
      if (s.pattern === 'lava') { ctx.fillStyle = '#ffde59'; ctx.fillRect(4, -3, 5, 1.5); ctx.fillRect(14, -2.5, 7, 1.5); ctx.fillRect(3, 4, 3, 4); }
      if (s.pattern === 'gold') { ctx.fillStyle = s.accent; ctx.fillRect(2, 3, 4, 7); }
      if (s.pattern === 'santa') {
        ctx.fillStyle = '#1a1a1a'; ctx.fillRect(1.2, 4.5, 7.4, 2.6);
        ctx.strokeStyle = s.accent; ctx.lineWidth = 0.9; ctx.strokeRect(3.6, 4.6, 2.6, 2.4);
        fur(ctx, 20, -8, 20, 1, 2.4);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-4, -6, 2.4, 0, Math.PI * 2); ctx.fill();
      }
      if (s.pattern === 'drip') { ctx.fillStyle = s.accent; for (const [x, h] of [[6, 5], [13, 3], [20, 6]]) { ctx.fillRect(x, 0, 2.2, h); ctx.beginPath(); ctx.arc(x + 1.1, h, 1.7, 0, Math.PI * 2); ctx.fill(); } }
      if (s.pattern === 'neon') { ctx.strokeStyle = s.accent; ctx.lineWidth = 1.2; ctx.strokeRect(-2, -7, 28, 7); }
    } else if (kind === 'medicGun') {
      // Doctor's white medic blaster: chunky body, red cross, wide nozzle.
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(8, 0); ctx.lineTo(10, 12); ctx.lineTo(1, 12); ctx.closePath();
      ctx.fillStyle = s.pattern === 'neon' ? s.body : U.shade(s.body, -0.15); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.8; ctx.stroke();
      U.roundRect(ctx, -3, -10, 26, 12, 5); ctx.fillStyle = s.body; ctx.fill(); ctx.stroke();
      U.roundRect(ctx, 21, -8, 9, 8, 2); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      if (s.pattern !== 'bone' && s.pattern !== 'snowman') { ctx.fillStyle = s.accent; ctx.fillRect(8, -7.5, 3, 8); ctx.fillRect(5.5, -5, 8, 3); } // red cross (not on the Bone or Snowman Blaster)
      ctx.fillStyle = OUT; ctx.fillRect(29, -6, 2, 4);
      if (s.pattern === 'neon') { ctx.strokeStyle = s.accent; ctx.lineWidth = 1.2; ctx.strokeRect(-2, -9, 31, 10); }
      if (s.pattern === 'crystal') {
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        for (const [x, y, w] of [[0, -10, 4], [14, -10, 5], [22, -8, 3]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w / 2, y - 5); ctx.lineTo(x + w, y); ctx.fill(); }
        ctx.strokeStyle = 'rgba(120,200,255,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(6, -9); ctx.moveTo(15, 0); ctx.lineTo(20, -9); ctx.stroke();
      }
      if (s.pattern === 'gold') { ctx.fillStyle = s.accent; ctx.fillRect(-3, -1, 26, 2); ctx.fillRect(2, 4, 4, 6); }
      if (s.pattern === 'snowman') {
        // carrot nose as the nozzle
        ctx.beginPath(); ctx.moveTo(21, -7.5); ctx.lineTo(36, -4); ctx.lineTo(21, -0.5); ctx.closePath();
        ctx.fillStyle = s.accent; ctx.fill(); ctx.strokeStyle = '#a24a00'; ctx.lineWidth = 1; ctx.stroke();
        ctx.strokeStyle = '#c65f00'; ctx.beginPath(); ctx.moveTo(26, -6); ctx.lineTo(27, -2.5); ctx.moveTo(30, -5); ctx.lineTo(31, -3); ctx.stroke();
        ctx.fillStyle = '#1a1a1a';
        for (const [x, y] of [[15, -6.5], [19, -6.5], [4.5, 3.5], [5.5, 7], [6.5, 10.5]]) { ctx.beginPath(); ctx.arc(x, y, 1.2, 0, Math.PI * 2); ctx.fill(); }
        // top hat
        ctx.fillRect(1, -11.5, 12, 2); ctx.fillRect(3.5, -19, 7, 7.5);
        ctx.fillStyle = '#d61f26'; ctx.fillRect(3.5, -13.5, 7, 1.6);
        // red scarf around the grip
        ctx.fillStyle = '#d61f26'; ctx.fillRect(-0.5, 0, 10, 2.6); ctx.fillRect(-2.5, 1.5, 3, 6);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-2.5, 4, 3, 1); ctx.fillRect(2, 0.8, 1.5, 1.2); ctx.fillRect(6, 0.8, 1.5, 1.2);
      }
      if (s.pattern === 'bone') { ctx.strokeStyle = '#b8ab8a'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(15, -9); ctx.lineTo(19, -2); ctx.moveTo(1, 3); ctx.lineTo(4, 10); ctx.stroke(); ctx.fillStyle = '#d8cfb6'; ctx.beginPath(); ctx.arc(-3, -4, 2.4, 0, Math.PI * 2); ctx.arc(-3, 0, 2.4, 0, Math.PI * 2); ctx.fill(); }
    } else {
      // sheriff revolver: always blue-themed
      ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(5, 0); ctx.lineTo(8, 13); ctx.lineTo(-1, 13); ctx.closePath();
      ctx.fillStyle = s.pattern === 'bone' ? '#d8cfb6' : U.shade(s.body, -0.25); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.8; ctx.stroke();
      U.roundRect(ctx, 4, -8, 14, 11, 4); ctx.fillStyle = s.body; ctx.fill(); ctx.stroke();
      U.roundRect(ctx, 16, -7, 18, 6, 2); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = s.accent; ctx.fillRect(7, -5, 8, 2); ctx.fillRect(18, -6, 14, 1.8);
      ctx.fillStyle = OUT; ctx.fillRect(32, -10, 2, 3);
      if (s.pattern === 'star') { ctx.fillStyle = s.accent; ctx.font = '9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('★', 11, -2.5); }
      if (s.pattern === 'ice') { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.moveTo(20, -7); ctx.lineTo(24, -12); ctx.lineTo(26, -7); ctx.fill(); ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(10, -13); ctx.lineTo(13, -8); ctx.fill(); }
      if (s.pattern === 'bone') { ctx.strokeStyle = s.accent; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(1, 4); ctx.lineTo(4, 10); ctx.stroke(); ctx.fillStyle = s.accent; ctx.beginPath(); ctx.arc(11, -2.5, 2, 0, Math.PI * 2); ctx.fill(); }
      if (s.pattern === 'neon') { ctx.strokeStyle = s.accent; ctx.lineWidth = 1.2; ctx.strokeRect(16, -7, 18, 6); }
      if (s.pattern === 'snow') {
        snowflake(ctx, 11, -2.5, 3.6, s.accent);
        snowflake(ctx, 25, -4, 2.2, s.accent);
        snowflake(ctx, 3.5, 7, 2.2, s.accent);
        ctx.fillStyle = '#ffffff';
        for (const [x, w] of [[5, 4], [17, 5], [26, 4]]) { ctx.beginPath(); ctx.ellipse(x + w / 2, -8 + (x === 5 ? 0 : 1), w / 2, 1.4, 0, 0, Math.PI * 2); ctx.fill(); }
        for (let i = 0; i < 5; i++) {
          const ph = (t * 0.6 + i * 0.2) % 1;
          ctx.globalAlpha = 0.9 * (1 - ph);
          ctx.beginPath(); ctx.arc(-2 + i * 8 + Math.sin(t * 2 + i) * 2, -14 + ph * 26, 1.1, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (s.pattern === 'gold') { ctx.fillStyle = s.accent; ctx.fillRect(0, 4, 5, 6); }
      if (s.pattern === 'ghost') {
        // Ghostvolver: a light-blue sheet draped over the revolver, with a wavy hem and eyes.
        const bob = Math.sin(t * 3) * 0.8;
        ctx.save();
        ctx.globalAlpha *= 0.92;
        ctx.beginPath();
        ctx.moveTo(-3, 9 + bob);
        ctx.quadraticCurveTo(-5, -14 + bob, 14, -14 + bob);
        ctx.quadraticCurveTo(33, -14 + bob, 33, -2 + bob);
        ctx.lineTo(33, 5 + bob);
        for (let i = 0; i < 6; i++) ctx.quadraticCurveTo(30 - i * 6, (i % 2 ? 2 : 8) + bob, 27 - i * 6, 5 + bob);
        ctx.lineTo(-3, 9 + bob);
        ctx.closePath();
        const gr = ctx.createLinearGradient(0, -14, 0, 9);
        gr.addColorStop(0, '#e6f6ff'); gr.addColorStop(1, '#9ccff2');
        ctx.fillStyle = gr; ctx.fill();
        ctx.strokeStyle = '#4d86b8'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#16304a';
        ctx.beginPath(); ctx.ellipse(16, -6 + bob, 1.6, 2.4, 0, 0, Math.PI * 2); ctx.ellipse(22, -6 + bob, 1.6, 2.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(19, -1 + bob, 1.8, 1.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = OUT; ctx.fillRect(32, -4, 3, 2.5); // barrel tip pokes out
      }
    }
    ctx.restore();
  }

  function drawBombShape(ctx, x, y, r, t) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#22252b'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b6f78'; ctx.fillRect(x - 2.5, y - r - 3, 5, 4);
    ctx.strokeStyle = '#c9a26a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y - r - 3); ctx.quadraticCurveTo(x + 4, y - r - 8, x + 2, y - r - 11); ctx.stroke();
    ctx.fillStyle = Math.sin(t * 30) > 0 ? '#fff3a0' : '#ff8a2a';
    ctx.beginPath(); ctx.arc(x + 2, y - r - 11, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Christmas skin details.
  function snowflake(ctx, x, y, r, color) {
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.8, r * 0.28); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
      for (const sgn of [-1, 1]) { const bx = sgn * r * 0.55; ctx.moveTo(bx, 0); ctx.lineTo(bx + sgn * r * 0.3, -r * 0.3); ctx.moveTo(bx, 0); ctx.lineTo(bx + sgn * r * 0.3, r * 0.3); }
      ctx.stroke();
    }
    ctx.restore();
  }
  function fur(ctx, x1, y1, x2, y2, r) {
    // a fluffy white trim made of overlapping puffs
    ctx.fillStyle = '#ffffff';
    const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / (r * 1.1)));
    for (let i = 0; i <= n; i++) { ctx.beginPath(); ctx.arc(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, r, 0, Math.PI * 2); ctx.fill(); }
  }

  // ---------- characters ----------
  function drawCharacter(ctx, c, g, t, o = {}) {
    const x = c.x, y = c.y, f = c.facing;
    const col = c.color;
    const dark = U.shade(col, -0.3), helm = U.shade(col, -0.12);
    const bob = c.moving ? -Math.abs(Math.sin(c.walkPhase)) * 2.5 : Math.sin(t * 2.2 + c.id) * 0.7;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // revive glow
    const rt = t - c.reviveT;
    if (rt >= 0 && rt < 1.5) {
      const a = 1 - rt / 1.5;
      const gr = ctx.createRadialGradient(x, y - 34, 4, x, y - 34, 60);
      gr.addColorStop(0, `rgba(120,255,180,${0.6 * a})`); gr.addColorStop(1, 'rgba(120,255,180,0)');
      ctx.fillStyle = gr; ctx.fillRect(x - 60, y - 94, 120, 120);
    }
    ctx.fillStyle = 'rgba(0,0,0,.33)';
    ctx.beginPath(); ctx.ellipse(x, y + 1, 17, 4.5, 0, 0, Math.PI * 2); ctx.fill();

    const climbing = !!c.climbing;
    const sw = c.moving && !climbing ? Math.sin(c.walkPhase) * 7 : 0;
    // legs
    for (const side of [-1, 1]) {
      const lx = x + side * 5 + sw * side * 0.9;
      const lift = climbing ? (Math.sin(c.walkPhase + (side > 0 ? Math.PI : 0)) * 4) : 0;
      U.roundRect(ctx, lx - 4.5, y - 19 + lift, 9, 15, 3); ctx.fillStyle = dark; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
      U.roundRect(ctx, lx - 5 + (climbing ? 0 : f * 1.5), y - 6 + lift, 11, 6, 2.5); ctx.fillStyle = '#2a2622'; ctx.fill(); ctx.stroke();
    }
    const by = y - 42 + bob;
    // back arm
    if (!climbing) armSegment(ctx, x - f * 9, by + 8, x - f * 11 - sw * 0.5 * f, by + 22, dark, c.skinTone);
    // bomb pack backpack
    if (c.weapon === 'bomb' && c.role === 'murderer' && !climbing) {
      const bx = x - f * 17;
      U.roundRect(ctx, bx - 8, by + 1, 16, 21, 5); ctx.fillStyle = '#4e5a32'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#3c4626'; ctx.fillRect(bx - 6, by + 10, 12, 4);
      ctx.fillStyle = '#b8a060'; ctx.fillRect(bx - 1.5, by + 4, 3, 5);
    }
    // body
    U.roundRect(ctx, x - 14, by, 28, 28, 9); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; U.roundRect(ctx, x - 11 + (f > 0 ? 0 : 12), by + 3, 10, 12, 4); ctx.fill();
    ctx.fillStyle = dark; ctx.fillRect(x - 13, by + 19, 26, 4);
    ctx.fillStyle = '#d9b44a'; ctx.fillRect(x - 3, by + 19, 6, 4);
    if (!climbing) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x + f * 3, by + 6, 7 * f, 7); }
    // head
    const hx = x + (climbing ? 0 : f * 1.5), hy = by - 9;
    ctx.beginPath(); ctx.arc(hx, hy, 12.5, 0, Math.PI * 2); ctx.fillStyle = c.skinTone; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.stroke();
    // helmet
    ctx.beginPath(); ctx.arc(hx, hy - 1, 14, Math.PI * 1.03, Math.PI * 1.97); ctx.closePath();
    ctx.fillStyle = helm; ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.ellipse(hx - 4, hy - 9, 5, 2.5, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hx - 15, hy - 1); ctx.lineTo(hx + 15, hy - 1); ctx.stroke();
    if (climbing) {
      ctx.fillStyle = helm; ctx.beginPath(); ctx.arc(hx, hy + 2, 11, 0, Math.PI); ctx.fill();
    } else {
      // face
      const ex = hx + f * 4.5;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(ex - 3.5, hy + 3, 2.8, 3.4, 0, 0, Math.PI * 2); ctx.ellipse(ex + 3.5, hy + 3, 2.8, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(ex - 3.5 + f, hy + 3.5, 1.6, 0, Math.PI * 2); ctx.arc(ex + 3.5 + f, hy + 3.5, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(hx + f * 5, hy + 8, 3, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    // front arm + weapon
    // A disguised Murderer shows no weapon at all, even in the player's own view.
    const wkind = c.alive ? c.visibleWeapon(t) : null;
    const sx = x + f * 6, sy = by + 9;
    if (climbing) {
      const a = Math.sin(c.walkPhase) * 5;
      armSegment(ctx, x - 9, by + 8, x - 11, by - 14 + a, dark, c.skinTone);
      armSegment(ctx, x + 9, by + 8, x + 11, by - 14 - a, dark, c.skinTone);
    } else if (wkind) {
      let ang = c.aim;
      if (Math.cos(ang) * f < 0) ang = f > 0 ? 0 : Math.PI;
      const reloading = c.reloadUntil > 0 && wkind === 'gun';
      if (reloading) ang += f * 0.9;
      const st = t - c.swingT;
      if (wkind === 'knife' && st >= 0 && st < 0.22) ang += f * (-1.3 + (st / 0.22) * 2.4);
      const recoil = t - c.attackT < 0.1 ? (1 - (t - c.attackT) / 0.1) * 5 : 0;
      const len = 15 - recoil;
      const hx2 = sx + Math.cos(ang) * len, hy2 = sy + Math.sin(ang) * len;
      ctx.save();
      armSegment(ctx, sx, sy, hx2, hy2, dark, c.skinTone);
      ctx.translate(hx2, hy2);
      ctx.rotate(ang - (recoil ? f * 0.15 : 0));
      if (Math.cos(ang) < 0) ctx.scale(1, -1);
      if (wkind === 'knife') ctx.scale(1.45, 1.45); // make the blade easy to spot
      drawWeapon(ctx, wkind, c.skinFor(), t, { lowFx: !o.glow });
      ctx.restore();
      if (reloading && (o.ownView || !c.disguised)) {
        const p = U.clamp((g.time - c.reloadStart) / D.GUN.reload, 0, 1);
        ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, by - 34, 7, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, by - 34, 7, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); ctx.stroke();
      }
    } else {
      armSegment(ctx, sx, sy, sx + f * 3 + sw * 0.5 * f, sy + 14, dark, c.skinTone);
    }
    ctx.restore();
  }
  function armSegment(ctx, x1, y1, x2, y2, col, skin) {
    ctx.strokeStyle = OUT; ctx.lineWidth = 8.5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.fillStyle = skin; ctx.strokeStyle = OUT; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(x2, y2, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Bust portrait for UI cards (meetings, results, shop).
  function portrait(canvas, color, o = {}) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (o.bg !== false) {
      const g = ctx.createRadialGradient(w / 2, h * 0.45, 4, w / 2, h / 2, w * 0.7);
      g.addColorStop(0, '#33404d'); g.addColorStop(1, '#141b22');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    ctx.save();
    const s = Math.min(w, h) / 80;
    ctx.translate(w / 2, h * 0.98);
    ctx.scale(s * 1.25, s * 1.25);
    const fake = { x: 0, y: 0, facing: 1, color, skinTone: o.skinTone || '#f2c79b', moving: false, walkPhase: 0, id: 3, climbing: null, alive: true, aim: 0, reloadUntil: 0, swingT: -9, attackT: -9, reviveT: -99, role: o.role || 'innocent', disguised: true, weapon: o.weapon || 'none', visibleWeapon: () => o.weapon || null, skinFor: () => o.skin || 'default' };
    drawCharacter(ctx, fake, { time: 0 }, o.t || 0, { glow: true });
    ctx.restore();
    if (o.dead) { ctx.fillStyle = 'rgba(10,12,16,.6)'; ctx.fillRect(0, 0, w, h); }
  }

  // ---------- effects ----------
  function drawFx(ctx, g, q, t) {
    for (const p of g.particles) {
      const a = 1 - p.age / p.life;
      if (p.cloud) {
        ctx.globalAlpha = Math.max(0, a) * 0.95;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.6 + (p.age / p.life) * 0.9), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = Math.max(0, a);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
      }
    }
    ctx.globalAlpha = 1;
    for (const f of g.fx) {
      const k = f.age / f.dur;
      if (f.type === 'flash') {
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang);
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = '#fff6c8';
        ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(22, 0); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(2, 0, 7 * (1 - k), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (f.type === 'spark') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.color; ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05 + f.x;
          ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * 3, f.y + Math.sin(a) * 3); ctx.lineTo(f.x + Math.cos(a) * (6 + k * 14), f.y + Math.sin(a) * (6 + k * 14)); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (f.type === 'swipe') {
        ctx.save(); ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = f.color; ctx.lineWidth = 5 * (1 - k) + 1;
        const a0 = f.dir > 0 ? -1.2 : Math.PI + 1.2, a1 = f.dir > 0 ? 1.0 : Math.PI - 1.0;
        ctx.beginPath(); ctx.arc(f.x - f.dir * 18, f.y, 34, Math.min(a0, a1) + (f.dir > 0 ? 0 : 0), Math.max(a0, a1)); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(f.x - f.dir * 18, f.y, 30, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
        ctx.restore();
      } else if (f.type === 'revive') {
        ctx.save();
        const a = Math.sin(k * Math.PI);
        const gr = ctx.createLinearGradient(f.x - 30, 0, f.x + 30, 0);
        gr.addColorStop(0, 'rgba(120,255,180,0)'); gr.addColorStop(0.5, `rgba(180,255,210,${0.65 * a})`); gr.addColorStop(1, 'rgba(120,255,180,0)');
        ctx.fillStyle = gr; ctx.fillRect(f.x - 30, f.y - 200, 60, 200);
        ctx.strokeStyle = `rgba(160,255,200,${a})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, 26 + k * 20, 6 + k * 4, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('✚', f.x, f.y - 90 - k * 30);
        ctx.restore();
      } else if (f.type === 'poof') {
        ctx.save(); ctx.globalAlpha = (1 - k) * 0.9;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * (1 - k);
        ctx.beginPath(); ctx.arc(f.x, f.y, 10 + k * 50, 0, Math.PI * 2); ctx.stroke();
        if (k < 0.6) {
          ctx.fillStyle = '#fff59a'; ctx.font = 'bold 26px "Black Ops One", Impact, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('POOF!', f.x, f.y - 30 - k * 40);
        }
        ctx.restore();
      } else if (f.type === 'boom') {
        ctx.save();
        const gr = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, f.r * (0.4 + k * 0.8));
        gr.addColorStop(0, `rgba(255,250,200,${1 - k})`); gr.addColorStop(0.4, `rgba(255,140,40,${0.85 * (1 - k)})`); gr.addColorStop(1, 'rgba(120,40,0,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.4 + k * 0.8), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; ctx.lineWidth = 5 * (1 - k);
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.2 + k), 0, Math.PI * 2); ctx.stroke();
        if (k < 0.55) { ctx.fillStyle = '#ffde4a'; ctx.font = 'bold 34px "Black Ops One", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = '#3a1500'; ctx.lineWidth = 5; ctx.strokeText('BOOM!', f.x, f.y - 40 - k * 40); ctx.fillText('BOOM!', f.x, f.y - 40 - k * 40); }
        ctx.restore();
      } else if (f.type === 'puff') {
        ctx.save(); ctx.globalAlpha = (1 - k) * 0.7; ctx.fillStyle = '#c9bfe6';
        for (let i = 0; i < 5; i++) { const a = i * 1.26; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * 14 * (0.5 + k), f.y + Math.sin(a) * 18 * (0.5 + k), 10 * (1 - k * 0.5), 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
    }
    for (const b of g.bombs || []) {
      const k = U.clamp((g.time - b.t0) / (b.at - b.t0), 0, 1);
      drawBombShape(ctx, b.x, b.y - 9, 9, t);
      const blink = Math.sin(t * (6 + k * 30)) > 0;
      ctx.fillStyle = blink ? '#ff2a2a' : '#5a0a0a';
      ctx.beginPath(); ctx.arc(b.x, b.y - 9, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,60,60,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y - 9, 15, -Math.PI / 2, -Math.PI / 2 + (1 - k) * Math.PI * 2); ctx.stroke();
    }
    for (const b of g.bullets) {
      ctx.save();
      if (q.glow) { ctx.shadowColor = b.color; ctx.shadowBlur = 10; }
      const tx = b.x - b.vx * 0.022, ty = b.y - b.vy * 0.022;
      ctx.strokeStyle = b.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo((tx + b.x) / 2, (ty + b.y) / 2); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.restore();
    }
  }

  function drawDogtags(ctx, g, t, highlight) {
    for (const d of g.dogtags) {
      ctx.save();
      ctx.translate(d.x, d.y - 4);
      if (highlight) {
        const p = (Math.sin(t * 4) + 1) / 2;
        const gr = ctx.createRadialGradient(0, -6, 2, 0, -6, 30);
        gr.addColorStop(0, `rgba(80,255,180,${0.35 + p * 0.3})`); gr.addColorStop(1, 'rgba(80,255,180,0)');
        ctx.fillStyle = gr; ctx.fillRect(-30, -36, 60, 60);
        ctx.fillStyle = '#7dffb0'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('✚', 0, -26 - p * 4);
      }
      ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-8, -2); ctx.quadraticCurveTo(0, -14, 8, -2); ctx.stroke();
      U.roundRect(ctx, -9, -4, 18, 8, 3); ctx.fillStyle = '#c3cad1'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = d.color; ctx.fillRect(-6, -2, 4, 4);
      ctx.restore();
    }
  }

  // ---------- full scene ----------
  // cam: {x, y, z} world center + zoom; vw/vh: viewport size in canvas px.
  function drawScene(ctx, g, cam, vw, vh, t, q, o = {}) {
    const z = cam.z;
    const wvw = vw / z, wvh = vh / z;
    const vx = cam.x - wvw / 2, vy = cam.y - wvh / 2;
    ctx.save();
    ctx.scale(z, z);
    ctx.translate(-vx, -vy);
    M.drawStatic(ctx, vx, vy, wvw, wvh);
    M.drawDynamic(ctx, t, vx, wvw, q);
    drawDogtags(ctx, g, t, o.highlightTags);
    const human = g.human;
    for (const c of g.players) {
      if (!c.alive || c === human) continue;
      if (c.x < vx - 60 || c.x > vx + wvw + 60) continue;
      drawCharacter(ctx, c, g, t, { glow: q.glow });
    }
    if (human.alive) {
      drawCharacter(ctx, human, g, t, { glow: q.glow, ownView: o.ownView });
      if (o.ownView) {
        const col = D.ROLES[human.role] ? D.ROLES[human.role].color : '#fff';
        const yy = human.y - 92 + Math.sin(t * 4) * 2;
        ctx.fillStyle = col; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(human.x - 7, yy - 8); ctx.lineTo(human.x + 7, yy - 8); ctx.lineTo(human.x, yy); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.font = '11px "Black Ops One", Impact, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('YOU', human.x, yy - 13);
      }
    }
    drawFx(ctx, g, q, t);
    if (o.labels) {
      // Spectator identification only.
      ctx.font = 'bold 13px Rajdhani, sans-serif'; ctx.textAlign = 'center';
      for (const c of g.players) {
        if (!c.alive) continue;
        const w = ctx.measureText(c.name).width + 10;
        ctx.fillStyle = 'rgba(0,20,10,.7)'; ctx.fillRect(c.x - w / 2, c.y - 94, w, 16);
        ctx.fillStyle = '#7dffb0'; ctx.fillText(c.name.toUpperCase(), c.x, c.y - 82);
      }
    }
    if (o.lights !== false) M.drawLights(ctx, t, vx, wvw, q, g.alarmT > 0 || !!g.pendingMeeting ? 1 : 0);
    ctx.restore();
    if (g.alarmT > 0 || g.pendingMeeting) {
      ctx.fillStyle = `rgba(255,0,0,${0.12 + Math.sin(t * 10) * 0.08})`;
      ctx.fillRect(0, 0, vw, vh);
    }
  }

  // ---------- main menu backdrop ----------
  function menuScene(ctx, w, h, t, q) {
    const xmas = CL.DATA.isChristmas();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#050a1c'); g.addColorStop(0.6, '#1d2350'); g.addColorStop(1, '#4b2f55');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    let seed = 3;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 160; i++) {
      const tw = q.glow ? 0.5 + Math.sin(t * 2 + i) * 0.4 : 0.7;
      ctx.fillStyle = `rgba(255,255,255,${tw})`;
      ctx.fillRect(rnd() * w, rnd() * h * 0.6, 2, 2);
    }
    ctx.fillStyle = '#fff3d0'; ctx.beginPath(); ctx.arc(w * 0.82, h * 0.18, h * 0.06, 0, Math.PI * 2); ctx.fill();
    // mountains
    ctx.fillStyle = '#161c3d';
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 40) ctx.lineTo(x, h * 0.55 + Math.sin(x * 0.006) * h * 0.07 + Math.sin(x * 0.019) * h * 0.03);
    ctx.lineTo(w, h); ctx.fill();
    // searchlights
    if (q.lights) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [bx, ph] of [[w * 0.12, 0], [w * 0.9, 1.7], [w * 0.5, 3.1]]) {
        const a = -Math.PI / 2 + Math.sin(t * 0.5 + ph) * 0.7;
        const len = h * 1.1, by = h * 0.62;
        const gr = ctx.createLinearGradient(bx, by, bx + Math.cos(a) * len, by + Math.sin(a) * len);
        gr.addColorStop(0, 'rgba(255,250,210,.3)'); gr.addColorStop(1, 'rgba(255,250,210,0)');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a - 0.08) * len, by + Math.sin(a - 0.08) * len); ctx.lineTo(bx + Math.cos(a + 0.08) * len, by + Math.sin(a + 0.08) * len); ctx.fill();
      }
      ctx.restore();
    }
    // facility silhouette
    const base = h * 0.78;
    ctx.fillStyle = '#0d1018';
    ctx.fillRect(0, base, w, h - base);
    const blocks = [[0.02, 0.16, 0.12], [0.16, 0.28, 0.2], [0.3, 0.46, 0.28], [0.47, 0.6, 0.17], [0.62, 0.8, 0.24], [0.82, 0.98, 0.14]];
    for (const [a, b, hh] of blocks) {
      ctx.fillStyle = '#121725';
      ctx.fillRect(w * a, base - h * hh, w * (b - a), h * hh);
      for (let yy = base - h * hh + 16; yy < base - 10; yy += 26) {
        for (let xx = w * a + 12; xx < w * b - 16; xx += 30) {
          const on = Math.sin(xx * 0.37 + yy * 0.11) > 0.1;
          ctx.fillStyle = on ? (xmas ? (Math.sin(xx * 0.7 + yy) > 0 ? '#ff4a4a' : '#4aff7a') : Math.sin(xx + yy) > 0.6 ? '#ffd58a' : '#f2c230') : '#1d2433';
          ctx.fillRect(xx, yy, 14, 9);
        }
      }
    }
    // radar dish + antenna
    ctx.strokeStyle = '#121725'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(w * 0.38, base - h * 0.28); ctx.lineTo(w * 0.38, base - h * 0.42); ctx.stroke();
    ctx.fillStyle = Math.sin(t * 4) > 0 ? '#ff3030' : '#4a1010';
    ctx.beginPath(); ctx.arc(w * 0.38, base - h * 0.425, 5, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(w * 0.7, base - h * 0.24);
    ctx.rotate(Math.sin(t * 0.6) * 0.3);
    ctx.fillStyle = '#121725'; ctx.beginPath(); ctx.ellipse(0, -30, 40, 18, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // helicopter
    const hx = ((t * 60) % (w + 400)) - 200, hy = h * 0.3 + Math.sin(t) * 10;
    ctx.fillStyle = '#0a0d14';
    U.roundRect(ctx, hx - 40, hy - 12, 70, 24, 12); ctx.fill();
    ctx.fillRect(hx + 20, hy - 5, 60, 7); ctx.fillRect(hx + 76, hy - 16, 6, 18);
    ctx.fillRect(hx - 90 + Math.sin(t * 40) * 30, hy - 18, 150 - Math.sin(t * 40) * 60, 3);
    ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff4040' : '#40ff60'; ctx.fillRect(hx + 78, hy + 2, 4, 4);
    // fence
    ctx.strokeStyle = 'rgba(140,150,160,.4)'; ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 24) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x, h * 0.9); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, h * 0.905); ctx.lineTo(w, h * 0.905); ctx.stroke();
    if (xmas) {
      // snowy ground and gentle snowfall
      ctx.fillStyle = '#eef4ff'; ctx.fillRect(0, h * 0.775, w, h * 0.012);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      const n = q.particles > 0.5 ? 120 : 50;
      for (let k = 0; k < n; k++) {
        const y = ((k * 97.3 + t * (20 + (k % 6) * 7)) % h);
        const x = ((k * 211.7) % w) + Math.sin(t * 0.7 + k) * 12;
        ctx.beginPath(); ctx.arc(x, y, 1.3 + (k % 3) * 0.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (q.vignette) {
      const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.95);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
    }
  }

  return { drawWeapon, drawCharacter, portrait, drawScene, menuScene, skinData };
})();
