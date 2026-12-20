'use strict';
// The military facility: a 3-floor side-view cross-section. Floors are joined
// by ladders; rooms on a floor are separated by walls with automatic doors.
CL.Map = (function () {
  const U = CL.U;
  const W = 3840, H = 1020, LEFT = 220, RIGHT = 3620, WALL = 28, ROOF_Y = 150, SLAB = 26;
  const FLOOR_H = 222, DOOR_H = 126, NF = 3, PART_W = 24, HALF_W = 15;
  const ceilY = f => ROOF_Y + SLAB + f * (FLOOR_H + SLAB);
  const floorY = f => ceilY(f) + FLOOR_H;
  const GROUND_Y = floorY(NF - 1) + SLAB;
  const MINX = LEFT + WALL + 16, MAXX = RIGHT - WALL - 16;

  // [name, theme, x0, x1] relative to the building's left edge.
  const ROOM_DEFS = [
    [['Radar Room', 'radar', 0, 560], ['Command Center', 'command', 560, 1230], ['North Corridor', 'corridor', 1230, 1780], ['Briefing Room', 'briefing', 1780, 2380], ["Officers' Quarters", 'quarters', 2380, 2880], ['Comms Room', 'comms', 2880, 3400]],
    [['Armory', 'armory', 0, 530], ['West Corridor', 'corridor', 530, 980], ['Mess Hall', 'mess', 980, 1680], ['Medical Bay', 'medical', 1680, 2180], ['East Corridor', 'corridor', 2180, 2680], ['Research Lab', 'lab', 2680, 3400]],
    [['Vehicle Hangar', 'hangar', 0, 880], ['Supply Depot', 'supply', 880, 1430], ['South Corridor', 'corridor', 1430, 1930], ['Barracks', 'barracks', 1930, 2580], ['Generator Room', 'generator', 2580, 3030], ['Detention Block', 'detention', 3030, 3400]],
  ];
  const THEME_COLORS = {
    radar: '#2c4a5c', command: '#37485e', corridor: '#4b5242', briefing: '#4a4860', quarters: '#5c4d3c', comms: '#2e3e50',
    armory: '#4d4634', mess: '#5d5644', medical: '#9fc4c8', lab: '#355a5a', hangar: '#4a4f55', supply: '#5a523e',
    barracks: '#4e5b43', generator: '#3a3f48', detention: '#4b4b50',
  };

  const FESTIVE_COLORS = ['#7a2630', '#2c5a3a'];
  let festive = false; // Christmas look, decided each time the static art is built

  const rooms = [];
  const doors = [];
  const doorsByFloor = [[], [], []];
  ROOM_DEFS.forEach((defs, f) => {
    defs.forEach(([name, theme, a, b], i) => {
      rooms.push({ name, theme, f, x0: LEFT + a, x1: LEFT + b });
      if (i > 0) {
        const d = { x: LEFT + a, f, open: 0, want: 0 };
        doors.push(d);
        doorsByFloor[f].push(d);
      }
    });
  });

  // Each ladder joins an upper floor to the floor directly below it.
  const ladders = [
    { x: LEFT + 300, upper: 0, lower: 1 }, { x: LEFT + 1480, upper: 0, lower: 1 }, { x: LEFT + 2530, upper: 0, lower: 1 }, { x: LEFT + 3130, upper: 0, lower: 1 },
    { x: LEFT + 730, upper: 1, lower: 2 }, { x: LEFT + 1800, upper: 1, lower: 2 }, { x: LEFT + 2880, upper: 1, lower: 2 },
  ];

  // Static solids that block bullets and sight.
  const solids = [];
  solids.push({ x: LEFT, y: ROOF_Y, w: RIGHT - LEFT, h: SLAB });
  for (let f = 0; f < NF; f++) solids.push({ x: LEFT, y: floorY(f), w: RIGHT - LEFT, h: SLAB });
  solids.push({ x: LEFT, y: ROOF_Y, w: WALL, h: GROUND_Y - ROOF_Y });
  solids.push({ x: RIGHT - WALL, y: ROOF_Y, w: WALL, h: GROUND_Y - ROOF_Y });
  for (const d of doors) solids.push({ x: d.x - PART_W / 2, y: ceilY(d.f), w: PART_W, h: FLOOR_H - DOOR_H });

  const lamps = [];
  for (const r of rooms) {
    const n = Math.max(1, Math.round((r.x1 - r.x0) / 270));
    for (let i = 0; i < n; i++) lamps.push({ x: r.x0 + (r.x1 - r.x0) * (i + 0.5) / n, f: r.f, warm: r.theme !== 'medical' && r.theme !== 'lab' });
  }

  // ---------- queries ----------
  function segmentBlocked(x1, y1, x2, y2) {
    let best = -1;
    for (const s of solids) {
      const t = U.segRect(x1, y1, x2, y2, s.x, s.y, s.w, s.h);
      if (t >= 0 && (best < 0 || t < best)) best = t;
    }
    for (const d of doors) {
      if (d.open >= 0.5) continue;
      const t = U.segRect(x1, y1, x2, y2, d.x - 10, floorY(d.f) - DOOR_H, 20, DOOR_H);
      if (t >= 0 && (best < 0 || t < best)) best = t;
    }
    return best;
  }

  // Horizontal movement with door collision. Returns the allowed x.
  function moveX(f, x, nx) {
    nx = U.clamp(nx, MINX, MAXX);
    for (const d of doorsByFloor[f]) {
      if (d.open >= 0.75) continue;
      const l = d.x - 12 - HALF_W, r = d.x + 12 + HALF_W;
      if (x <= l && nx > l) nx = l;
      else if (x >= r && nx < r) nx = r;
    }
    return nx;
  }

  function updateDoors(dt, chars) {
    let opened = null;
    for (const d of doors) {
      let want = 0;
      for (const c of chars) {
        if (c.alive && !c.climbing && c.f === d.f && Math.abs(c.x - d.x) < 125) { want = 1; break; }
      }
      if (want && d.open === 0) opened = d;
      d.open = U.clamp(d.open + (want ? 9 : -3) * dt, 0, 1);
    }
    return opened;
  }

  // dir -1 = climb up from floor f, +1 = climb down from floor f.
  function ladderAt(x, f, dir) {
    for (const L of ladders) {
      if (Math.abs(L.x - x) > 22) continue;
      if (dir < 0 && L.lower === f) return L;
      if (dir > 0 && L.upper === f) return L;
    }
    return null;
  }
  // Best ladder to take from floor f toward floor g.
  function ladderToward(f, g, x, gx) {
    const up = g < f;
    let best = null, bd = Infinity;
    for (const L of ladders) {
      if (up ? L.lower !== f : L.upper !== f) continue;
      const d = Math.abs(L.x - x) + Math.abs(L.x - gx) * 0.5;
      if (d < bd) { bd = d; best = L; }
    }
    return best;
  }
  function roomAt(x, f) {
    for (const r of rooms) if (r.f === f && x >= r.x0 && x < r.x1) return r;
    return rooms[0];
  }
  function floorAtY(y) {
    let best = 0, bd = Infinity;
    for (let f = 0; f < NF; f++) {
      const d = Math.abs(floorY(f) - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  function randomPoint(f) {
    const pool = f == null ? rooms : rooms.filter(r => r.f === f);
    let total = 0;
    for (const r of pool) total += r.x1 - r.x0;
    let k = Math.random() * total;
    let room = pool[0];
    for (const r of pool) { k -= r.x1 - r.x0; if (k <= 0) { room = r; break; } }
    const x = U.clamp(U.rand(room.x0 + 50, room.x1 - 50), MINX + 10, MAXX - 10);
    return { f: room.f, x };
  }

  // ---------- static art (pre-rendered once per graphics setting) ----------
  let staticCanvas = null, staticScale = 0, coneSprite = null;

  function box(ctx, x, y, w, h, fill, stroke, r = 0, lw = 2) {
    if (r) U.roundRect(ctx, x, y, w, h, r); else { ctx.beginPath(); ctx.rect(x, y, w, h); }
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }
  function circle(ctx, x, y, r, fill, stroke, lw = 2) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }
  function stencil(ctx, text, x, y, size, color, align = 'center') {
    ctx.font = `${size}px "Black Ops One", Impact, "Arial Black", sans-serif`;
    ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  }
  function hazard(ctx, x, y, w, h, a = '#f2c230', b = '#1d1d1d') {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = a; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = b;
    for (let i = -h; i < w + h; i += 20) {
      ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + 10, y + h); ctx.lineTo(x + i + 10 + h, y); ctx.lineTo(x + i + h, y); ctx.fill();
    }
    ctx.restore();
  }

  const OUT = '#161a1f';
  function drawSky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    g.addColorStop(0, '#0a1430'); g.addColorStop(0.55, '#26305a'); g.addColorStop(1, '#5a3d62');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, GROUND_Y);
    // stars
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`;
      ctx.fillRect(rnd() * W, rnd() * GROUND_Y * 0.8, 1.5 + rnd() * 1.5, 1.5 + rnd() * 1.5);
    }
    // moon
    circle(ctx, 3300, 70, 34, '#fff4d6');
    circle(ctx, 3288, 62, 7, 'rgba(200,190,160,.5)');
    circle(ctx, 3310, 80, 5, 'rgba(200,190,160,.5)');
    // mountains
    ctx.fillStyle = '#1b2244';
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= W; x += 120) ctx.lineTo(x, 230 + Math.sin(x * 0.004) * 70 + Math.sin(x * 0.013) * 30);
    ctx.lineTo(W, GROUND_Y); ctx.fill();
    ctx.fillStyle = '#141a33';
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 420 + Math.sin(x * 0.007 + 2) * 60);
    ctx.lineTo(W, GROUND_Y); ctx.fill();
    // ground
    const gg = ctx.createLinearGradient(0, GROUND_Y - 30, 0, H);
    gg.addColorStop(0, '#3b4a2a'); gg.addColorStop(0.2, '#3a3122'); gg.addColorStop(1, '#221c14');
    ctx.fillStyle = gg; ctx.fillRect(0, GROUND_Y - 30, W, H - GROUND_Y + 30);
    ctx.fillStyle = '#4f6333'; ctx.fillRect(0, GROUND_Y - 30, W, 6);
    // watchtowers + fence outside the building
    for (const tx of [110, 3730]) {
      ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(tx - 40, GROUND_Y - 30); ctx.lineTo(tx - 22, 470); ctx.moveTo(tx + 40, GROUND_Y - 30); ctx.lineTo(tx + 22, 470);
      ctx.moveTo(tx - 34, 760); ctx.lineTo(tx + 34, 640); ctx.moveTo(tx + 34, 760); ctx.lineTo(tx - 34, 640); ctx.stroke();
      box(ctx, tx - 48, 410, 96, 62, '#3d4450', OUT, 3, 3);
      box(ctx, tx - 38, 420, 76, 26, '#ffd58a', OUT, 2, 2);
      ctx.fillStyle = '#2a2f37'; ctx.beginPath(); ctx.moveTo(tx - 60, 412); ctx.lineTo(tx, 380); ctx.lineTo(tx + 60, 412); ctx.fill();
      box(ctx, tx - 12, 362, 24, 18, '#9aa3ad', OUT, 3, 2);
      if (festive) { snowCap(ctx, tx - 58, 410, 116, 5); snowCap(ctx, tx - 12, 361, 24, 3); }
    }
    if (festive) snowCap(ctx, 0, GROUND_Y - 31, W, 9);
    ctx.strokeStyle = 'rgba(160,170,180,.55)'; ctx.lineWidth = 2;
    for (const [a, b] of [[0, LEFT], [RIGHT, W]]) {
      for (let x = a; x < b; x += 30) { ctx.beginPath(); ctx.moveTo(x, GROUND_Y - 30); ctx.lineTo(x, GROUND_Y - 90); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(a, GROUND_Y - 88); ctx.lineTo(b, GROUND_Y - 88); ctx.moveTo(a, GROUND_Y - 60); ctx.lineTo(b, GROUND_Y - 60); ctx.stroke();
    }
  }

  function drawRoof(ctx) {
    // parapet
    box(ctx, LEFT - 6, ROOF_Y - 16, RIGHT - LEFT + 12, 18, '#59606b', OUT, 0, 3);
    // radar dish
    ctx.save(); ctx.translate(LEFT + 420, ROOF_Y - 16);
    box(ctx, -8, -60, 16, 60, '#6b737e', OUT, 0, 3);
    ctx.beginPath(); ctx.ellipse(0, -78, 48, 22, -0.4, 0, Math.PI * 2); ctx.fillStyle = '#c8ced6'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    // antenna mast
    ctx.strokeStyle = '#7d8590'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(LEFT + 1500, ROOF_Y - 16); ctx.lineTo(LEFT + 1500, 18); ctx.stroke();
    ctx.lineWidth = 2;
    for (let y = 40; y < ROOF_Y - 20; y += 22) { ctx.beginPath(); ctx.moveTo(LEFT + 1488, y); ctx.lineTo(LEFT + 1512, y + 11); ctx.moveTo(LEFT + 1512, y); ctx.lineTo(LEFT + 1488, y + 11); ctx.stroke(); }
    // helipad + helicopter
    box(ctx, LEFT + 2200, ROOF_Y - 24, 300, 10, '#2e333a', OUT, 2, 2);
    stencil(ctx, 'H', LEFT + 2350, ROOF_Y - 19, 12, '#f2c230');
    ctx.save(); ctx.translate(LEFT + 2350, ROOF_Y - 52);
    ctx.fillStyle = '#4b5a3a'; U.roundRect(ctx, -70, -20, 120, 40, 18); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
    box(ctx, 30, -10, 110, 12, '#4b5a3a', OUT, 4, 3);
    box(ctx, 132, -26, 10, 30, '#3d4a30', OUT, 2, 2);
    box(ctx, -52, -12, 34, 18, '#9ad3ff', OUT, 6, 2);
    ctx.strokeStyle = OUT; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-60, 26); ctx.lineTo(40, 26); ctx.moveTo(-40, 20); ctx.lineTo(-40, 26); ctx.moveTo(20, 20); ctx.lineTo(20, 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-130, -26); ctx.lineTo(110, -26); ctx.stroke();
    ctx.restore();
    // water tank
    box(ctx, LEFT + 3000, ROOF_Y - 110, 120, 70, '#6c7a5a', OUT, 10, 3);
    stencil(ctx, 'H2O', LEFT + 3060, ROOF_Y - 75, 20, '#e8e2c8');
    ctx.strokeStyle = OUT; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(LEFT + 3010, ROOF_Y - 40); ctx.lineTo(LEFT + 3000, ROOF_Y - 16); ctx.moveTo(LEFT + 3110, ROOF_Y - 40); ctx.lineTo(LEFT + 3120, ROOF_Y - 16); ctx.stroke();
    // sign
    box(ctx, LEFT + 800, ROOF_Y - 70, 420, 50, '#20262d', OUT, 6, 3);
    stencil(ctx, 'IRONCLAD BASE', LEFT + 1010, ROOF_Y - 45, 30, '#f2c230');
    // flag pole
    ctx.strokeStyle = '#c9ced4'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(LEFT + 3300, ROOF_Y - 16); ctx.lineTo(LEFT + 3300, 30); ctx.stroke();
    if (festive) {
      snowCap(ctx, LEFT - 6, ROOF_Y - 17, RIGHT - LEFT + 12, 6);
      snowCap(ctx, LEFT + 800, ROOF_Y - 71, 420, 5);
      snowCap(ctx, LEFT + 3000, ROOF_Y - 111, 120, 6);
      snowCap(ctx, LEFT + 2200, ROOF_Y - 25, 300, 3);
      // a wreath on the base sign
      wreath(ctx, LEFT + 780, ROOF_Y - 45, 20);
      wreath(ctx, LEFT + 1240, ROOF_Y - 45, 20);
    }
  }

  // ---------- Christmas decorations ----------
  function snowCap(ctx, x, y, w, h) {
    ctx.fillStyle = '#f4f8ff';
    ctx.beginPath(); ctx.moveTo(x, y + h);
    for (let i = 0; i <= w; i += 14) ctx.lineTo(x + i, y + h * (0.15 + 0.35 * Math.abs(Math.sin(i * 0.37 + x))));
    ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
    ctx.fillRect(x, y + h * 0.5, w, h * 0.5);
  }
  function wreath(ctx, x, y, r) {
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      circle(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.42, i % 2 ? '#1f7a3a' : '#2f9a4a');
    }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.4; circle(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.15, '#e0242c'); }
    // red bow at the bottom
    ctx.fillStyle = '#d61f26';
    ctx.beginPath(); ctx.moveTo(x, y + r); ctx.lineTo(x - r * 0.6, y + r * 0.7); ctx.lineTo(x - r * 0.6, y + r * 1.3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y + r); ctx.lineTo(x + r * 0.6, y + r * 0.7); ctx.lineTo(x + r * 0.6, y + r * 1.3); ctx.closePath(); ctx.fill();
    ctx.fillRect(x - r * 0.15, y + r * 1.0, r * 0.12, r * 0.6); ctx.fillRect(x + r * 0.05, y + r * 1.0, r * 0.12, r * 0.55);
    circle(ctx, x, y + r, r * 0.16, '#a3121a');
  }
  function candyCane(ctx, x, bot, h) {
    const path = () => { ctx.beginPath(); ctx.moveTo(x, bot); ctx.lineTo(x, bot - h + 12); ctx.arc(x + 10, bot - h + 12, 10, Math.PI, 0); };
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUT; ctx.lineWidth = 9; path(); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; path(); ctx.stroke();
    ctx.strokeStyle = '#e0242c'; ctx.setLineDash([5, 6]); path(); ctx.stroke(); ctx.setLineDash([]);
  }
  function xmasRoom(ctx, r, top, bot) {
    const w = r.x1 - r.x0;
    // pine garland along the ceiling
    ctx.strokeStyle = '#1f6e35'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = r.x0 + 20; x < r.x1 - 20; x += 60) { ctx.moveTo(x, top + 10); ctx.quadraticCurveTo(x + 30, top + 30, x + 60, top + 10); }
    ctx.stroke();
    ctx.strokeStyle = '#2f9a4a'; ctx.lineWidth = 3; ctx.stroke();
    wreath(ctx, r.x1 - 60, top + 78, 17);
    candyCane(ctx, r.x0 + 36, bot - 2, 52);
    if (w > 500) candyCane(ctx, r.x1 - 110, bot - 2, 44);
  }
  // Twinkling red and green bulbs on the garlands, plus light snowfall outside.
  function drawFestive(ctx, t, vx, vw, q) {
    for (const r of rooms) {
      if (r.x1 < vx - 20 || r.x0 > vx + vw + 20) continue;
      const top = ceilY(r.f);
      let i = 0;
      for (let x = r.x0 + 50; x < r.x1 - 20; x += 60, i++) {
        const on = Math.sin(t * 3 + i * 1.7 + r.f) > -0.3;
        circle(ctx, x, top + 26, 4, on ? (i % 2 ? '#ff3b3b' : '#3dff7a') : (i % 2 ? '#5a1414' : '#145a2a'));
      }
    }
    // a tiny bit of snow, only outside the building
    const n = q.particles > 0.5 ? 140 : 60;
    ctx.save();
    ctx.beginPath(); ctx.rect(vx - 10, 0, vw + 20, GROUND_Y); ctx.rect(LEFT, ROOF_Y, RIGHT - LEFT, GROUND_Y - ROOF_Y);
    ctx.clip('evenodd');
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let k = 0; k < n; k++) {
      const sx = (k * 977.3) % W, sp = 22 + (k % 7) * 6;
      const y = ((k * 131.7 + t * sp) % GROUND_Y);
      const x = sx + Math.sin(t * 0.8 + k) * 14;
      if (x < vx - 10 || x > vx + vw + 10) continue;
      ctx.beginPath(); ctx.arc(x, y, 1.4 + (k % 3) * 0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawRoomBack(ctx, r) {
    const top = ceilY(r.f), bot = floorY(r.f), w = r.x1 - r.x0;
    const base = festive ? FESTIVE_COLORS[(rooms.indexOf(r) + r.f) % 2] : THEME_COLORS[r.theme];
    const g = ctx.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0, U.shade(base, -0.35)); g.addColorStop(0.3, base); g.addColorStop(1, U.shade(base, -0.15));
    ctx.fillStyle = g; ctx.fillRect(r.x0, top, w, FLOOR_H);
    // panel seams
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 2;
    const step = r.theme === 'corridor' ? 60 : 90;
    for (let x = r.x0 + step; x < r.x1; x += step) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot - 40); ctx.stroke(); }
    // wainscot + baseboard
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(r.x0, bot - 70, w, 70);
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(r.x0, bot - 72, w, 3);
    ctx.fillStyle = U.shade(base, -0.5); ctx.fillRect(r.x0, bot - 10, w, 10);
    // ceiling trim + lamps housings
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(r.x0, top, w, 8);
    DECOR[r.theme](ctx, r, top, bot);
    if (festive) xmasRoom(ctx, r, top, bot);
    // sign
    const sx = r.x0 + w / 2;
    ctx.font = '15px "Black Ops One", Impact, sans-serif';
    const tw = ctx.measureText(r.name.toUpperCase()).width + 26;
    box(ctx, sx - tw / 2, top + 16, tw, 24, '#1b1f24', '#f2c230', 3, 2);
    stencil(ctx, r.name.toUpperCase(), sx, top + 29, 15, '#f2c230');
  }

  function crate(ctx, x, y, w, h, label) {
    box(ctx, x, y, w, h, '#8a6b3f', OUT, 3, 2.5);
    ctx.strokeStyle = '#6b512d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 4, y + 4); ctx.lineTo(x + w - 4, y + h - 4); ctx.moveTo(x + w - 4, y + 4); ctx.lineTo(x + 4, y + h - 4); ctx.stroke();
    if (label) { box(ctx, x + w / 2 - 24, y + h / 2 - 9, 48, 18, '#2a2a22'); stencil(ctx, label, x + w / 2, y + h / 2, 11, '#e6dca8'); }
  }
  function console_(ctx, x, bot, w, screen = '#38e88a') {
    box(ctx, x, bot - 52, w, 52, '#3a414b', OUT, 4, 2.5);
    box(ctx, x + 6, bot - 92, w - 12, 38, '#20262e', OUT, 4, 2.5);
    box(ctx, x + 11, bot - 87, w - 22, 28, screen, null, 2);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    for (let i = 0; i < 3; i++) ctx.fillRect(x + 15, bot - 82 + i * 8, (w - 34) * (0.4 + ((x * (i + 3)) % 7) / 12), 3);
    for (let i = 0; i < 4; i++) circle(ctx, x + 12 + i * ((w - 24) / 3), bot - 38, 3.5, ['#ff5050', '#ffd040', '#50ff80', '#50b0ff'][i]);
  }
  function bunk(ctx, x, bot) {
    ctx.strokeStyle = '#59606a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, bot); ctx.lineTo(x, bot - 120); ctx.moveTo(x + 110, bot); ctx.lineTo(x + 110, bot - 120); ctx.stroke();
    for (const y of [bot - 30, bot - 95]) { box(ctx, x - 2, y, 114, 14, '#6d7a52', OUT, 4, 2); box(ctx, x + 4, y - 9, 26, 10, '#e9e4d2', OUT, 4, 2); }
  }
  const DECOR = {
    radar(ctx, r, top, bot) {
      const cx = r.x0 + 170;
      circle(ctx, cx, bot - 130, 62, '#0f2a1c', OUT, 4);
      ctx.strokeStyle = 'rgba(80,255,140,.45)'; ctx.lineWidth = 1.5;
      for (const rr of [20, 40, 58]) { ctx.beginPath(); ctx.arc(cx, bot - 130, rr, 0, Math.PI * 2); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(cx - 60, bot - 130); ctx.lineTo(cx + 60, bot - 130); ctx.moveTo(cx, bot - 190); ctx.lineTo(cx, bot - 70); ctx.stroke();
      console_(ctx, r.x0 + 300, bot, 90); console_(ctx, r.x0 + 410, bot, 90, '#2bd3ff');
    },
    command(ctx, r, top, bot) {
      const x = r.x0 + 120, w = r.x1 - r.x0 - 240;
      box(ctx, x, top + 52, w, 96, '#0e2340', OUT, 5, 4);
      ctx.fillStyle = '#2a6aa8';
      [[0.1, 0.3, 0.18, 0.4], [0.35, 0.25, 0.12, 0.5], [0.55, 0.2, 0.25, 0.35], [0.82, 0.55, 0.1, 0.3]].forEach(([a, b, c, d]) => {
        ctx.beginPath(); ctx.ellipse(x + w * (a + c / 2), top + 52 + 96 * (b + d / 2), w * c / 2, 96 * d / 2, 0, 0, Math.PI * 2); ctx.fill();
      });
      ctx.strokeStyle = 'rgba(120,200,255,.25)'; ctx.lineWidth = 1;
      for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(x + w * i / 8, top + 52); ctx.lineTo(x + w * i / 8, top + 148); ctx.stroke(); }
      for (let i = 0; i < 3; i++) console_(ctx, r.x0 + 110 + i * 170, bot, 110, i === 1 ? '#ffb43a' : '#38e88a');
    },
    corridor(ctx, r, top, bot) {
      ctx.fillStyle = '#6b737d'; ctx.fillRect(r.x0, top + 44, r.x1 - r.x0, 9);
      ctx.fillStyle = '#8a4b2a'; ctx.fillRect(r.x0, top + 58, r.x1 - r.x0, 6);
      ctx.fillStyle = '#495058';
      for (let x = r.x0 + 40; x < r.x1; x += 120) ctx.fillRect(x, top + 40, 10, 28);
      hazard(ctx, r.x0, bot - 22, r.x1 - r.x0, 10);
      const mid = (r.x0 + r.x1) / 2;
      box(ctx, mid - 160, bot - 150, 70, 34, '#1e5a2a', OUT, 4, 2);
      stencil(ctx, '→ EXIT', mid - 125, bot - 133, 12, '#e8ffe8');
      box(ctx, mid + 110, bot - 72, 22, 46, '#d0332b', OUT, 8, 2);
      box(ctx, mid + 60, top + 90, 60, 36, '#3a4048', OUT, 3, 2);
      ctx.strokeStyle = '#22272d'; ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(mid + 66, top + 96 + i * 6); ctx.lineTo(mid + 114, top + 96 + i * 6); ctx.stroke(); }
    },
    briefing(ctx, r, top, bot) {
      const cx = (r.x0 + r.x1) / 2;
      box(ctx, cx - 140, top + 50, 280, 110, '#eeeae0', OUT, 3, 4);
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 3;
      for (const rr of [14, 30, 46]) { ctx.beginPath(); ctx.arc(cx - 50, top + 105, rr, 0, Math.PI * 2); ctx.stroke(); }
      ctx.strokeStyle = '#2d5aa0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + 20, top + 140); ctx.lineTo(cx + 60, top + 90); ctx.lineTo(cx + 100, top + 120); ctx.lineTo(cx + 120, top + 70); ctx.stroke();
      box(ctx, r.x0 + 70, bot - 64, 40, 64, '#5c3d24', OUT, 3, 2.5);
      for (let i = 0; i < 5; i++) {
        const x = r.x0 + 170 + i * 75;
        box(ctx, x, bot - 34, 40, 8, '#3b4250', OUT, 2, 2);
        box(ctx, x + 30, bot - 62, 8, 30, '#3b4250', OUT, 2, 2);
        ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 6, bot - 26); ctx.lineTo(x + 6, bot); ctx.moveTo(x + 34, bot - 26); ctx.lineTo(x + 34, bot); ctx.stroke();
      }
    },
    quarters(ctx, r, top, bot) {
      box(ctx, r.x0 + 60, bot - 54, 130, 12, '#6b4a2a', OUT, 2, 2.5);
      ctx.strokeStyle = OUT; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(r.x0 + 70, bot - 42); ctx.lineTo(r.x0 + 70, bot); ctx.moveTo(r.x0 + 180, bot - 42); ctx.lineTo(r.x0 + 180, bot); ctx.stroke();
      box(ctx, r.x0 + 150, bot - 80, 12, 26, '#c8a040', OUT, 2, 2);
      box(ctx, r.x0 + 140, bot - 92, 32, 14, '#f3e2a0', OUT, 4, 2);
      box(ctx, r.x0 + 85, top + 60, 80, 60, '#a07a40', OUT, 2, 4);
      box(ctx, r.x0 + 93, top + 68, 64, 44, '#6a8fb0', null);
      for (let i = 0; i < 3; i++) box(ctx, r.x0 + 300 + i * 52, bot - 130, 46, 130, '#5d6b78', OUT, 3, 2.5);
      ctx.fillStyle = '#c62f2f'; ctx.fillRect(r.x1 - 120, top + 56, 70, 44);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(r.x1 - 120, top + 70, 70, 14);
      ctx.fillStyle = '#1f3d8a'; ctx.fillRect(r.x1 - 120, top + 56, 28, 22);
    },
    comms(ctx, r, top, bot) {
      for (let i = 0; i < 4; i++) {
        const x = r.x0 + 70 + i * 100;
        box(ctx, x, bot - 168, 70, 168, '#1f262f', OUT, 3, 3);
        for (let j = 0; j < 9; j++) box(ctx, x + 8, bot - 160 + j * 17, 54, 12, '#2c3541', null, 2);
      }
    },
    armory(ctx, r, top, bot) {
      for (let k = 0; k < 2; k++) {
        const x = r.x0 + 60 + k * 180;
        box(ctx, x, top + 60, 150, 110, '#3a3326', OUT, 3, 3);
        for (let i = 0; i < 4; i++) {
          const gx = x + 22 + i * 34;
          box(ctx, gx, top + 70, 10, 90, '#24282d', OUT, 2, 1.5);
          box(ctx, gx - 4, top + 120, 18, 14, '#6b4a2a', OUT, 2, 1.5);
        }
      }
      crate(ctx, r.x0 + 420, bot - 60, 70, 60, 'AMMO');
      box(ctx, r.x0 + 395, top + 60, 70, 70, '#e9e4d2', OUT, 3, 3);
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 3;
      for (const rr of [8, 18, 28]) { ctx.beginPath(); ctx.arc(r.x0 + 430, top + 95, rr, 0, Math.PI * 2); ctx.stroke(); }
    },
    mess(ctx, r, top, bot) {
      box(ctx, r.x0 + 40, bot - 70, 160, 70, '#8f99a3', OUT, 3, 3);
      box(ctx, r.x0 + 40, bot - 78, 160, 10, '#b8c0c8', OUT, 2, 2);
      box(ctx, r.x0 + 60, top + 56, 120, 70, '#1d2a1d', '#8a6b3f', 3, 5);
      stencil(ctx, 'CHOW', r.x0 + 120, top + 76, 18, '#f2f2d0');
      ctx.fillStyle = 'rgba(240,240,210,.6)'; for (let i = 0; i < 3; i++) ctx.fillRect(r.x0 + 80, top + 92 + i * 9, 80 - i * 14, 3);
      for (let i = 0; i < 3; i++) {
        const x = r.x0 + 260 + i * 140;
        box(ctx, x, bot - 44, 110, 10, '#7a5a36', OUT, 2, 2.5);
        ctx.strokeStyle = OUT; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 12, bot - 34); ctx.lineTo(x + 12, bot); ctx.moveTo(x + 98, bot - 34); ctx.lineTo(x + 98, bot); ctx.stroke();
        box(ctx, x + 20, bot - 50, 30, 6, '#c8ced4', OUT, 2, 1.5);
        box(ctx, x + 64, bot - 50, 30, 6, '#c8ced4', OUT, 2, 1.5);
        circle(ctx, x + 35, bot - 53, 5, '#e09040');
      }
    },
    medical(ctx, r, top, bot) {
      const cx = r.x0 + 110;
      box(ctx, cx - 40, top + 50, 80, 80, '#ffffff', OUT, 6, 3);
      ctx.fillStyle = '#e23b3b'; ctx.fillRect(cx - 10, top + 62, 20, 56); ctx.fillRect(cx - 28, top + 80, 56, 20);
      for (let i = 0; i < 2; i++) {
        const x = r.x0 + 200 + i * 150;
        box(ctx, x, bot - 46, 120, 16, '#e8eef0', OUT, 6, 2.5);
        box(ctx, x + 4, bot - 56, 34, 12, '#ffffff', OUT, 5, 2);
        ctx.strokeStyle = OUT; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 10, bot - 30); ctx.lineTo(x + 10, bot); ctx.moveTo(x + 110, bot - 30); ctx.lineTo(x + 110, bot); ctx.stroke();
        ctx.strokeStyle = '#8b939b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 135, bot); ctx.lineTo(x + 135, bot - 130); ctx.lineTo(x + 120, bot - 130); ctx.stroke();
        box(ctx, x + 118, bot - 128, 14, 22, 'rgba(160,220,255,.8)', OUT, 4, 1.5);
      }
    },
    lab(ctx, r, top, bot) {
      for (let i = 0; i < 3; i++) {
        const x = r.x0 + 80 + i * 110;
        box(ctx, x, bot - 175, 60, 175, 'rgba(120,255,200,.18)', '#9fb3b8', 26, 4);
        box(ctx, x + 6, bot - 120, 48, 112, 'rgba(70,240,150,.55)', null, 20);
        box(ctx, x - 6, bot - 186, 72, 16, '#59636b', OUT, 4, 2.5);
        box(ctx, x - 6, bot - 14, 72, 14, '#59636b', OUT, 4, 2.5);
      }
      box(ctx, r.x0 + 440, bot - 50, 220, 50, '#d9dde0', OUT, 3, 3);
      for (let i = 0; i < 4; i++) {
        const bx = r.x0 + 465 + i * 50;
        ctx.beginPath(); ctx.moveTo(bx - 6, bot - 80); ctx.lineTo(bx + 6, bot - 80); ctx.lineTo(bx + 14, bot - 52); ctx.lineTo(bx - 14, bot - 52); ctx.closePath();
        ctx.fillStyle = ['#ff5aa8', '#5af0ff', '#ffe25a', '#8cff5a'][i]; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
      }
      console_(ctx, r.x1 - 140, bot, 100, '#7af0ff');
    },
    hangar(ctx, r, top, bot) {
      hazard(ctx, r.x0 + 30, top + 40, 300, 14);
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 3;
      for (let y = top + 70; y < bot - 20; y += 26) { ctx.beginPath(); ctx.moveTo(r.x0 + 30, y); ctx.lineTo(r.x0 + 330, y); ctx.stroke(); }
      // cartoon jeep
      const jx = r.x0 + 430, jy = bot;
      box(ctx, jx, jy - 74, 230, 48, '#5b6b3a', OUT, 10, 3);
      box(ctx, jx + 40, jy - 112, 110, 42, '#5b6b3a', OUT, 8, 3);
      box(ctx, jx + 52, jy - 104, 40, 26, '#9ad3ff', OUT, 4, 2);
      box(ctx, jx + 100, jy - 104, 40, 26, '#9ad3ff', OUT, 4, 2);
      ctx.fillStyle = '#f2f2e0'; ctx.beginPath(); ctx.arc(jx + 180, jy - 52, 9, 0, Math.PI * 2); ctx.fill();
      stencil(ctx, '★', jx + 110, jy - 50, 22, '#e6e0c0');
      for (const wx of [jx + 45, jx + 185]) { circle(ctx, wx, jy - 22, 22, '#22252a', OUT, 3); circle(ctx, wx, jy - 22, 9, '#8b939b'); }
      crate(ctx, r.x1 - 120, bot - 56, 64, 56, 'FUEL');
    },
    supply(ctx, r, top, bot) {
      crate(ctx, r.x0 + 50, bot - 70, 80, 70, 'AMMO');
      crate(ctx, r.x0 + 135, bot - 60, 70, 60, 'MRE');
      crate(ctx, r.x0 + 80, bot - 130, 70, 60, 'GEAR');
      for (let i = 0; i < 3; i++) {
        const x = r.x0 + 280 + i * 50;
        box(ctx, x, bot - 76, 42, 76, i === 1 ? '#3b6ea8' : '#a83b3b', OUT, 8, 3);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + 2, bot - 56, 38, 5); ctx.fillRect(x + 2, bot - 28, 38, 5);
      }
      ctx.strokeStyle = '#59606a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(r.x0 + 440, bot); ctx.lineTo(r.x0 + 440, top + 50); ctx.moveTo(r.x0 + 520, bot); ctx.lineTo(r.x0 + 520, top + 50); ctx.stroke();
      for (const y of [top + 70, top + 130]) { box(ctx, r.x0 + 436, y, 88, 8, '#6b737d', OUT, 2, 2); box(ctx, r.x0 + 446, y - 26, 30, 26, '#7a6a4a', OUT, 2, 2); box(ctx, r.x0 + 482, y - 20, 30, 20, '#4a6a4a', OUT, 2, 2); }
    },
    barracks(ctx, r, top, bot) {
      for (let i = 0; i < 4; i++) bunk(ctx, r.x0 + 50 + i * 150, bot);
      for (let i = 0; i < 4; i++) box(ctx, r.x0 + 70 + i * 150, bot - 22, 70, 22, '#4a5a34', OUT, 3, 2);
    },
    generator(ctx, r, top, bot) {
      const x = r.x0 + 80;
      box(ctx, x, bot - 150, 220, 150, '#4b525c', OUT, 10, 4);
      hazard(ctx, x + 10, bot - 30, 200, 16);
      box(ctx, x + 30, bot - 130, 160, 70, '#2a2f36', OUT, 6, 3);
      for (let i = 0; i < 5; i++) box(ctx, x + 40 + i * 30, bot - 122, 20, 54, '#3b424b', null, 3);
      ctx.strokeStyle = '#1b1e22'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x + 220, bot - 100); ctx.bezierCurveTo(x + 280, bot - 100, x + 280, top + 30, x + 330, top + 30); ctx.stroke();
      box(ctx, r.x1 - 120, top + 70, 80, 60, '#f2c230', OUT, 4, 3);
      stencil(ctx, '⚡', r.x1 - 80, top + 92, 26, '#1d1d1d');
      stencil(ctx, 'DANGER', r.x1 - 80, top + 118, 11, '#1d1d1d');
    },
    detention(ctx, r, top, bot) {
      box(ctx, r.x0 + 60, bot - 46, 120, 12, '#6b737d', OUT, 2, 2);
      ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 5;
      for (let x = r.x0 + 40; x < r.x1 - 40; x += 22) { ctx.beginPath(); ctx.moveTo(x, top + 50); ctx.lineTo(x, bot - 6); ctx.stroke(); }
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(r.x0 + 34, top + 54); ctx.lineTo(r.x1 - 34, top + 54); ctx.moveTo(r.x0 + 34, bot - 90); ctx.lineTo(r.x1 - 34, bot - 90); ctx.stroke();
    },
  };

  function drawStructure(ctx) {
    // floor slabs
    for (let f = -1; f < NF; f++) {
      const y = f < 0 ? ROOF_Y : floorY(f);
      const g = ctx.createLinearGradient(0, y, 0, y + SLAB);
      g.addColorStop(0, '#8a919a'); g.addColorStop(0.25, '#6b727b'); g.addColorStop(1, '#4b5159');
      ctx.fillStyle = g; ctx.fillRect(LEFT, y, RIGHT - LEFT, SLAB);
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      for (let x = LEFT + 20; x < RIGHT; x += 60) { ctx.beginPath(); ctx.arc(x, y + SLAB / 2 + 2, 2.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(LEFT, y, RIGHT - LEFT, 2);
    }
    // outer walls
    for (const x of [LEFT, RIGHT - WALL]) {
      const g = ctx.createLinearGradient(x, 0, x + WALL, 0);
      g.addColorStop(0, '#5a616a'); g.addColorStop(0.5, '#7b838c'); g.addColorStop(1, '#4b5159');
      ctx.fillStyle = g; ctx.fillRect(x, ROOF_Y, WALL, GROUND_Y - ROOF_Y);
      ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.strokeRect(x, ROOF_Y, WALL, GROUND_Y - ROOF_Y);
    }
    // partitions above each door + door frames
    for (const d of doors) {
      const top = ceilY(d.f), dt = floorY(d.f) - DOOR_H;
      const g = ctx.createLinearGradient(d.x - PART_W / 2, 0, d.x + PART_W / 2, 0);
      g.addColorStop(0, '#5b626b'); g.addColorStop(0.5, '#868e97'); g.addColorStop(1, '#4b5159');
      ctx.fillStyle = g; ctx.fillRect(d.x - PART_W / 2, top, PART_W, dt - top);
      ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.strokeRect(d.x - PART_W / 2, top, PART_W, dt - top);
      box(ctx, d.x - 17, dt - 6, 34, 8, '#3a4048', OUT, 2, 2);
      ctx.fillStyle = '#2b3036'; ctx.fillRect(d.x - 16, dt, 4, DOOR_H); ctx.fillRect(d.x + 12, dt, 4, DOOR_H);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(d.x - 12, dt, 24, DOOR_H);
    }
    // ladders + hatches
    for (const L of ladders) {
      const yTop = floorY(L.upper) - 46, yBot = floorY(L.lower);
      ctx.fillStyle = '#15181c'; ctx.fillRect(L.x - 22, floorY(L.upper), 44, SLAB);
      hazard(ctx, L.x - 26, floorY(L.upper) - 3, 52, 4);
      ctx.strokeStyle = '#c9a23a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(L.x - 14, yTop); ctx.lineTo(L.x - 14, yBot); ctx.moveTo(L.x + 14, yTop); ctx.lineTo(L.x + 14, yBot); ctx.stroke();
      ctx.lineWidth = 3;
      for (let y = yTop + 10; y < yBot; y += 18) { ctx.beginPath(); ctx.moveTo(L.x - 14, y); ctx.lineTo(L.x + 14, y); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(L.x - 16, yTop); ctx.lineTo(L.x - 16, yBot); ctx.moveTo(L.x + 16, yTop); ctx.lineTo(L.x + 16, yBot); ctx.stroke();
    }
    // foundation
    ctx.fillStyle = '#3d424a'; ctx.fillRect(LEFT - 10, GROUND_Y, RIGHT - LEFT + 20, 16);
  }

  function buildStatic(scale) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(W * scale); c.height = Math.ceil(H * scale);
    const ctx = c.getContext('2d');
    festive = !!(CL.DATA.isChristmas && CL.DATA.isChristmas());
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    drawSky(ctx);
    drawRoof(ctx);
    for (const r of rooms) drawRoomBack(ctx, r);
    drawStructure(ctx);
    // lamp housings
    for (const l of lamps) {
      const y = ceilY(l.f);
      box(ctx, l.x - 22, y + 4, 44, 10, '#2a2f36', OUT, 3, 2);
      box(ctx, l.x - 16, y + 12, 32, 5, l.warm ? '#fff1c4' : '#e4fbff', null, 2);
    }
    staticCanvas = c; staticScale = scale;

    const cs = document.createElement('canvas');
    cs.width = 240; cs.height = FLOOR_H;
    const cc = cs.getContext('2d');
    const g = cc.createLinearGradient(0, 0, 0, FLOOR_H);
    g.addColorStop(0, 'rgba(255,240,200,0.30)'); g.addColorStop(0.7, 'rgba(255,240,200,0.07)'); g.addColorStop(1, 'rgba(255,240,200,0.0)');
    cc.fillStyle = g;
    cc.beginPath(); cc.moveTo(104, 0); cc.lineTo(136, 0); cc.lineTo(240, FLOOR_H); cc.lineTo(0, FLOOR_H); cc.closePath(); cc.fill();
    const pool = cc.createRadialGradient(120, FLOOR_H, 4, 120, FLOOR_H, 110);
    pool.addColorStop(0, 'rgba(255,240,200,.22)'); pool.addColorStop(1, 'rgba(255,240,200,0)');
    cc.fillStyle = pool; cc.fillRect(0, FLOOR_H - 40, 240, 40);
    coneSprite = cs;
  }
  function ensureStatic(scale) {
    if (!staticCanvas || staticScale !== scale || festive !== CL.DATA.isChristmas()) buildStatic(scale);
  }
  function invalidate() { staticCanvas = null; }

  function drawStatic(ctx, vx, vy, vw, vh) {
    const s = staticScale;
    const sx = U.clamp(vx, 0, W), sy = U.clamp(vy, 0, H);
    const ex = U.clamp(vx + vw, 0, W), ey = U.clamp(vy + vh, 0, H);
    if (ex <= sx || ey <= sy) return;
    ctx.drawImage(staticCanvas, sx * s, sy * s, (ex - sx) * s, (ey - sy) * s, sx, sy, ex - sx, ey - sy);
  }

  // Animated parts of the map (doors, blinking lights, radar sweep...).
  function drawDynamic(ctx, t, vx, vw, q) {
    const inView = (a, b) => b > vx - 50 && a < vx + vw + 50;
    for (const d of doors) {
      if (!inView(d.x, d.x)) continue;
      const top = floorY(d.f) - DOOR_H;
      const off = d.open * (DOOR_H - 12);
      ctx.save();
      ctx.beginPath(); ctx.rect(d.x - 12, top, 24, DOOR_H); ctx.clip();
      const py = top - off;
      box(ctx, d.x - 11, py, 22, DOOR_H, '#7c8894', OUT, 0, 2);
      ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(d.x - 9, py + 4, 4, DOOR_H - 30);
      hazard(ctx, d.x - 11, py + DOOR_H - 20, 22, 14);
      ctx.restore();
      circle(ctx, d.x, top - 14, 4, d.open > 0.5 ? '#3dff7a' : '#ff4040');
    }
    for (const r of rooms) {
      if (!inView(r.x0, r.x1)) continue;
      const bot = floorY(r.f), top = ceilY(r.f);
      if (r.theme === 'radar') {
        const cx = r.x0 + 170, cy = bot - 130, a = t * 2;
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, 58, 0, Math.PI * 2); ctx.clip();
        ctx.fillStyle = 'rgba(80,255,140,.25)';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 58, a - 0.6, a); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#7dffaa'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58); ctx.stroke();
        const blip = (Math.sin(t * 0.7) + 1) / 2;
        circle(ctx, cx + 25, cy - 18, 3, `rgba(150,255,180,${blip})`);
        circle(ctx, cx - 30, cy + 22, 3, `rgba(150,255,180,${1 - blip})`);
        ctx.restore();
      } else if (r.theme === 'comms') {
        for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) {
          const on = Math.sin(t * (3 + ((i * 7 + j * 3) % 5)) + i * 1.7 + j) > 0.2;
          ctx.fillStyle = on ? (j % 3 === 0 ? '#ffb43a' : '#3dff9a') : '#1a3a28';
          ctx.fillRect(r.x0 + 82 + i * 100, bot - 156 + j * 17, 6, 4);
          ctx.fillRect(r.x0 + 94 + i * 100, bot - 156 + j * 17, 6, 4);
        }
      } else if (r.theme === 'lab' && q.particles > 0.5) {
        for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) {
          const ph = (t * 0.5 + k * 0.25 + i * 0.13) % 1;
          circle(ctx, r.x0 + 98 + i * 110 + Math.sin(ph * 12 + k) * 8, bot - 14 - ph * 100, 3 + k % 2, 'rgba(220,255,230,.7)');
        }
      } else if (r.theme === 'generator') {
        const p = (Math.sin(t * 6) + 1) / 2;
        box(ctx, r.x0 + 120, bot - 122, 140, 12, `rgba(120,220,255,${0.3 + p * 0.5})`, null, 3);
      } else if (r.theme === 'command') {
        const x = r.x0 + 120, w = r.x1 - r.x0 - 240;
        const px = x + ((t * 60) % w);
        ctx.fillStyle = 'rgba(255,80,80,.9)';
        circle(ctx, x + w * 0.3, top + 90, 4 + Math.sin(t * 5) * 1.5, '#ff4a4a');
        circle(ctx, x + w * 0.7, top + 110, 4 + Math.cos(t * 4) * 1.5, '#ffd24a');
        ctx.fillStyle = 'rgba(120,220,255,.18)'; ctx.fillRect(px, top + 52, 6, 96);
      }
    }
    if (festive) drawFestive(ctx, t, vx, vw, q);
    // roof beacon + flag
    if (inView(LEFT + 1500, LEFT + 1500)) circle(ctx, LEFT + 1500, 16, 6, Math.sin(t * 4) > 0 ? '#ff3030' : '#5a1010');
    if (inView(LEFT + 3300, LEFT + 3420)) {
      const fx = LEFT + 3302, fy = 32;
      ctx.beginPath(); ctx.moveTo(fx, fy);
      for (let i = 0; i <= 10; i++) ctx.lineTo(fx + i * 9, fy + Math.sin(t * 4 + i * 0.6) * 4 * (i / 10));
      for (let i = 10; i >= 0; i--) ctx.lineTo(fx + i * 9, fy + 50 + Math.sin(t * 4 + i * 0.6) * 4 * (i / 10));
      ctx.closePath(); ctx.fillStyle = '#3b5a2a'; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
      stencil(ctx, '★', fx + 45, fy + 26 + Math.sin(t * 4 + 3) * 2, 22, '#f2c230');
    }
  }

  function drawLights(ctx, t, vx, vw, q, alarm) {
    if (!q.lights) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lamps) {
      if (l.x < vx - 140 || l.x > vx + vw + 140) continue;
      const flick = q.glow ? 0.93 + Math.sin(t * 13 + l.x) * 0.04 + (Math.sin(t * 37 + l.x * 3) > 0.985 ? -0.3 : 0) : 1;
      ctx.globalAlpha = flick * (l.warm ? 1 : 0.85);
      ctx.drawImage(coneSprite, l.x - 120, ceilY(l.f) + 14);
    }
    ctx.globalAlpha = 1;
    if (alarm > 0) {
      const a = (Math.sin(t * 10) + 1) / 2;
      for (const l of lamps) {
        if (l.x < vx - 200 || l.x > vx + vw + 200) continue;
        const y = ceilY(l.f) + 18;
        const g = ctx.createRadialGradient(l.x, y, 2, l.x, y, 160);
        g.addColorStop(0, `rgba(255,40,40,${0.45 * a})`); g.addColorStop(1, 'rgba(255,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(l.x - 160, y - 20, 320, 200);
      }
    }
    // searchlights sweeping the night sky from the watchtowers
    for (const [tx, ph] of [[110, 0], [3730, 2]]) {
      if (tx < vx - 900 || tx > vx + vw + 900) continue;
      const a = -Math.PI / 2 + Math.sin(t * 0.4 + ph) * 0.9;
      const len = 1100;
      const g = ctx.createLinearGradient(tx, 370, tx + Math.cos(a) * len, 370 + Math.sin(a) * len);
      g.addColorStop(0, 'rgba(255,250,210,.28)'); g.addColorStop(1, 'rgba(255,250,210,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(tx, 370);
      ctx.lineTo(tx + Math.cos(a - 0.09) * len, 370 + Math.sin(a - 0.09) * len);
      ctx.lineTo(tx + Math.cos(a + 0.09) * len, 370 + Math.sin(a + 0.09) * len);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  return {
    W, H, LEFT, RIGHT, WALL, ROOF_Y, SLAB, FLOOR_H, DOOR_H, NF, GROUND_Y, MINX, MAXX, HALF_W,
    ceilY, floorY, rooms, doors, ladders, lamps, solids,
    segmentBlocked, moveX, updateDoors, ladderAt, ladderToward, roomAt, floorAtY, randomPoint,
    ensureStatic, invalidate, drawStatic, drawDynamic, drawLights,
    resetDoors() { for (const d of doors) d.open = 0; },
  };
})();
