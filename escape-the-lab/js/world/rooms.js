import {
  Platform, FallingPlatform, KillZone, Laser, SecurityCamera, UpdraftZone,
  Switch, Door, LockdownWall, Coin, CheckpointBeacon, ExitDoor, oscillate, crusherWave,
} from '../entities/hazards.js';

export const GROUND_Y = 600;
export const GROUND_H = 140;
const FLOOR_TOP = GROUND_Y;

function emptyRoom() {
  return {
    platforms: [], fallingPlatforms: [], killZones: [], lasers: [], cameras: [],
    updrafts: [], switches: [], doors: [], coins: [], decor: [], gravityGates: [],
  };
}

function beacon(o, index, y = FLOOR_TOP - 66, gravityDir = 1) {
  return new CheckpointBeacon({ x: o + 40, y, index, gravityDir });
}

function floor(o, x, w, y = FLOOR_TOP, h = GROUND_H, style = 'metal') {
  return new Platform({ x: o + x, y, w, h, style });
}

function coin(o, x, y, roomIndex) {
  return new Coin({ x: o + x, y, roomIndex });
}

function pipe(o, x1, y1, x2, y2) { return { kind: 'pipe', x1: o + x1, y1, x2: o + x2, y2 }; }
function light(o, x, y, color) { return { kind: 'light', x: o + x, y, color }; }
function screen(o, x, y, w, h, seed) { return { kind: 'screen', x: o + x, y, w, h, seed }; }
function stripe(o, x, y, w, h) { return { kind: 'stripe', x: o + x, y, w, h }; }
function sign(o, x, y, text) { return { kind: 'sign', x: o + x, y, text }; }
function duck(o, x, y) { return { kind: 'duck', x: o + x, y }; }
function scientist(o, x, y, line) { return { kind: 'scientist', x: o + x, y, line }; }
function window_(o, x, y, w, h) { return { kind: 'window', x: o + x, y, w, h }; }

// ============================= INTRO / HOLDING CELL =============================
export function buildIntro(o, w) {
  const r = emptyRoom();
  r.name = 'Holding Cell';
  r.accent = '#34e2ff';
  r.platforms.push(floor(o, 0, w));
  r.decor.push(window_(o, 40, FLOOR_TOP - 260, 160, 200));
  r.decor.push(screen(o, 260, FLOOR_TOP - 160, 70, 60, 1));
  r.decor.push(light(o, w - 60, FLOOR_TOP - 220, '#ff3860'));
  r.decor.push(sign(o, 150, FLOOR_TOP - 96, 'CONTAINMENT UNIT 07'));
  // a harmless "DO NOT PRESS" button for comic relief — gates nothing.
  const funnyBtn = new Switch({ x: o + w - 140, y: FLOOR_TOP - 26, group: 'funny' });
  funnyBtn.isFunny = true;
  r.switches.push(funnyBtn);
  r.decor.push(sign(o, w - 158, FLOOR_TOP - 60, 'DO NOT PRESS'));
  r.exitAt = o + w - 20;
  return r;
}

// ============================= ROOM 1: LASER HALL =============================
export function buildLaserHall(o, w, index) {
  const r = emptyRoom();
  r.name = 'Laser Hall';
  r.accent = '#ff3860';
  r.checkpoint = beacon(o, index);
  r.platforms.push(floor(o, 0, 900));
  r.platforms.push(floor(o, 1050, w - 1050));
  const gateXs = [260, 470, 680, 1230, 1430];
  gateXs.forEach((x, i) => {
    r.lasers.push(new Laser({
      x1: o + x, y1: FLOOR_TOP - 190, x2: o + x, y2: FLOOR_TOP,
      mode: 'pulse', period: 2.2 + (i % 3) * 0.35, onFraction: 0.32, phase: i * 0.6,
    }));
    r.decor.push(light(o, x, FLOOR_TOP - 200, '#ff3860'));
  });
  r.lasers.push(new Laser({
    mode: 'sweep', pivot: { x: o + 1160, y: FLOOR_TOP - 540 }, length: 560,
    angleMin: 1.05, angleMax: 2.09, rotSpeed: 0.75,
  }));
  r.coins.push(coin(o, 150, FLOOR_TOP - 40, index));
  r.coins.push(coin(o, 975, FLOOR_TOP - 90, index));
  r.coins.push(coin(o, 1350, FLOOR_TOP - 40, index));
  for (let i = 0; i < 6; i++) r.decor.push(pipe(o, i * 280, 20, i * 280 + 200, 20));
  r.decor.push(sign(o, 500, FLOOR_TOP - 250, 'LASER CALIBRATION IN PROGRESS'));
  r.decor.push(window_(o, 1500, FLOOR_TOP - 300, 90, 220));
  return r;
}

// ============================= ROOM 2: FALLING FLOOR =============================
export function buildFallingFloor(o, w, index) {
  const r = emptyRoom();
  r.name = 'Falling Floor';
  r.accent = '#ffb703';
  r.checkpoint = beacon(o, index);
  r.platforms.push(floor(o, 0, 160));
  let x = 200;
  const tileW = 110, gap = 16;
  let i = 0;
  while (x < w - 260) {
    if (i === 4 || i === 9) {
      r.platforms.push(floor(o, x, tileW, FLOOR_TOP, GROUND_H, 'metal'));
    } else {
      r.fallingPlatforms.push(new FallingPlatform({ x: o + x, y: FLOOR_TOP, w: tileW, h: GROUND_H }));
    }
    if (i % 3 === 1) r.coins.push(coin(o, x + tileW / 2, FLOOR_TOP - 60, index));
    x += tileW + gap;
    i++;
  }
  r.platforms.push(floor(o, w - 220, 220));
  r.decor.push(sign(o, 40, FLOOR_TOP - 210, 'FLOOR INTEGRITY: UNSTABLE'));
  r.decor.push(duck(o, w - 120, FLOOR_TOP - 46));
  r.decor.push(light(o, w / 2, FLOOR_TOP - 260, '#ffb703'));
  for (let k = 0; k < 5; k++) r.decor.push(pipe(o, k * 340, 16, k * 340 + 220, 16));
  return r;
}

// ============================= ROOM 3: CRUSHER ROOM =============================
export function buildCrusherRoom(o, w, index) {
  const r = emptyRoom();
  r.name = 'Crusher Room';
  r.accent = '#ff8a3d';
  r.checkpoint = beacon(o, index);
  r.platforms.push(floor(o, 0, w));
  const crusherXs = [280, 620, 960, 1320];
  crusherXs.forEach((x, i) => {
    r.killZones.push(new KillZone({
      x: o + x, y: 40, w: 90, h: 160, kind: 'crusher',
      motion: crusherWave(400, 2.6 + (i % 2) * 0.4, i * 0.75),
    }));
    r.decor.push(pipe(o, x + 45, 0, x + 45, 40));
  });
  r.coins.push(coin(o, 450, FLOOR_TOP - 40, index));
  r.coins.push(coin(o, 790, FLOOR_TOP - 40, index));
  r.coins.push(coin(o, 1140, FLOOR_TOP - 40, index));
  r.decor.push(sign(o, 60, FLOOR_TOP - 210, 'HYDRAULIC PRESS ACTIVE'));
  r.decor.push(window_(o, 1450, FLOOR_TOP - 300, 100, 240));
  return r;
}

// ============================= ROOM 4: TOXIC WASTE =============================
export function buildToxicWaste(o, w, index) {
  const r = emptyRoom();
  r.name = 'Toxic Waste';
  r.accent = '#7cff3a';
  r.checkpoint = beacon(o, index);
  r.platforms.push(floor(o, 0, 160));
  const widths = [95, 85, 105, 90, 85, 115, 90, 85, 105, 130];
  const ys = [0, -30, 0, -50, 0, 0, -40, 0, -20, 0];
  let x = 210;
  widths.forEach((wd, i) => {
    r.platforms.push(floor(o, x, wd, FLOOR_TOP + ys[i]));
    if (i % 2 === 0) r.coins.push(coin(o, x + wd / 2, FLOOR_TOP + ys[i] - 50, index));
    r.killZones.push(new KillZone({ x: o + x - 60, y: FLOOR_TOP + 90, w: wd + 70, h: 60, kind: 'toxic' }));
    x += wd + 95;
  });
  // defensive clamp — never emit a negative-width platform even if the layout above changes
  r.platforms.push(floor(o, x, Math.max(120, w - x)));
  r.decor.push(sign(o, 30, FLOOR_TOP - 210, 'BIOHAZARD - DO NOT TOUCH FLOOR'));
  r.decor.push(scientist(o, 320, FLOOR_TOP - 46, '"That spill is definitely not my fault."'));
  return r;
}

// ============================= ROOM 5: SECURITY ROOM =============================
export function buildSecurityRoom(o, w, index) {
  const r = emptyRoom();
  r.name = 'Security Room';
  r.accent = '#c34dff';
  r.checkpoint = beacon(o, index);
  r.platforms.push(floor(o, 0, w));
  r.platforms.push(floor(o, 520, 140, FLOOR_TOP - 90, 24));
  r.platforms.push(floor(o, 980, 140, FLOOR_TOP - 90, 24));
  const camXs = [260, 620, 980, 1340, 1580];
  camXs.forEach((x, i) => {
    r.cameras.push(new SecurityCamera({
      // range must comfortably reach the floor from a ceiling-mounted camera —
      // floor level is ~530px below y:70, so anything much shorter than this
      // makes the cone unable to ever actually detect a grounded player.
      x: o + x, y: 70, range: 560, halfAngle: 0.26,
      angleMin: 0.95, angleMax: 2.19, speed: 0.6 + (i % 3) * 0.1, phase: i * 1.1,
    }));
  });
  r.coins.push(coin(o, 590, FLOOR_TOP - 130, index));
  r.coins.push(coin(o, 1050, FLOOR_TOP - 130, index));
  r.coins.push(coin(o, 1500, FLOOR_TOP - 40, index));
  r.decor.push(sign(o, 40, FLOOR_TOP - 210, 'SMILE! YOU ARE BEING SCANNED'));
  r.decor.push(scientist(o, 1400, FLOOR_TOP - 46, '"Camera 4 has been \'watching birds\' for 3 years."'));
  return r;
}

// ============================= ROOM 6: MOVING PLATFORMS =============================
export function buildMovingPlatforms(o, w, index) {
  const r = emptyRoom();
  r.name = 'Moving Platforms';
  r.accent = '#34e2ff';
  r.checkpoint = beacon(o, index);
  r.platforms.push(floor(o, 0, 170));
  r.platforms.push(floor(o, w - 200, 200));
  const specs = [
    { x: 280, y: FLOOR_TOP - 20, ax: 130, ay: 0, speed: 0.85, phase: 0 },
    { x: 560, y: FLOOR_TOP - 60, ax: 0, ay: 90, speed: 1.05, phase: 1.2 },
    { x: 830, y: FLOOR_TOP - 20, ax: 120, ay: 40, speed: 0.8, phase: 2.4 },
    { x: 1120, y: FLOOR_TOP - 80, ax: 110, ay: -70, speed: 0.9, phase: 0.6 },
    { x: 1420, y: FLOOR_TOP - 20, ax: 140, ay: 0, speed: 0.75, phase: 3.0 },
  ];
  specs.forEach((s) => {
    r.platforms.push(new Platform({
      x: o + s.x, y: s.y, w: 140, h: 24, style: 'glass',
      motion: oscillate(s.ax, s.ay, s.speed, s.phase),
    }));
  });
  r.coins.push(coin(o, 690, FLOOR_TOP - 140, index));
  r.coins.push(coin(o, 1270, FLOOR_TOP - 160, index));
  r.decor.push(sign(o, 40, FLOOR_TOP - 210, 'MAG-LEV PLATFORM TEST ZONE'));
  r.decor.push(window_(o, w - 260, FLOOR_TOP - 320, 120, 260));
  return r;
}

// ============================= ROOM 7: GRAVITY ROOM =============================
export function buildGravityRoom(o, w, index) {
  const r = emptyRoom();
  r.name = 'Gravity Room';
  r.accent = '#a24dff';
  const CEIL_TRACK_Y = 120, CEIL_TRACK_H = 40;
  r.checkpoint = beacon(o, index);
  r.fallBounds = { minY: -140, maxY: FLOOR_TOP + GROUND_H + 120 };

  r.platforms.push(floor(o, 0, 400));
  r.platforms.push(new Platform({ x: o + 360, y: CEIL_TRACK_Y, w: 440, h: CEIL_TRACK_H }));
  r.platforms.push(floor(o, 760, 440));
  r.platforms.push(new Platform({ x: o + 1160, y: CEIL_TRACK_Y, w: 440, h: CEIL_TRACK_H }));
  r.platforms.push(floor(o, 1560, w - 1560));

  r.gravityGates = [
    { x: o + 400, w: 16 },
    { x: o + 800, w: 16 },
    { x: o + 1200, w: 16 },
    { x: o + 1600, w: 16 },
  ];
  r.decor.push(sign(o, 40, FLOOR_TOP - 210, 'GRAVITY INVERTERS ONLINE'));
  r.coins.push(coin(o, 560, CEIL_TRACK_Y + 70, index));
  r.coins.push(coin(o, 950, FLOOR_TOP - 60, index));
  r.coins.push(coin(o, 1360, CEIL_TRACK_Y + 70, index));
  r.decor.push(scientist(o, 900, FLOOR_TOP - 46, '"Up is down, down is up, my coffee is on the ceiling."'));
  return r;
}

// ============================= ROOM 8: ALARM ROOM =============================
export function buildAlarmRoom(o, w, index) {
  const r = emptyRoom();
  r.name = 'Alarm Room';
  r.accent = '#ffd54a';
  r.checkpoint = beacon(o, index);
  r.platforms.push(floor(o, 0, w));

  const sw1 = new Switch({ x: o + 220, y: FLOOR_TOP - 26 });
  const sw2 = new Switch({ x: o + 780, y: FLOOR_TOP - 26 });
  const sw3 = new Switch({ x: o + 1280, y: FLOOR_TOP - 26 });
  r.switches.push(sw1, sw2, sw3);

  r.killZones.push(new KillZone({
    x: o + 480, y: 40, w: 80, h: 150, kind: 'crusher', motion: crusherWave(410, 2.4, 0.2),
  }));
  r.killZones.push(new KillZone({
    x: o + 1020, y: 40, w: 80, h: 150, kind: 'crusher', motion: crusherWave(410, 2.8, 1.4),
  }));

  const gate = new Door({ x: o + 1560, y: FLOOR_TOP - GROUND_H, w: 40, h: GROUND_H, requires: [sw1, sw2, sw3] });
  r.doors.push(gate);

  r.coins.push(coin(o, 350, FLOOR_TOP - 40, index));
  r.coins.push(coin(o, 900, FLOOR_TOP - 40, index));
  r.decor.push(sign(o, 40, FLOOR_TOP - 210, 'ACTIVATE ALL RELAYS TO UNLOCK'));
  r.decor.push(light(o, 220, FLOOR_TOP - 60, '#ffd54a'));
  r.decor.push(light(o, 780, FLOOR_TOP - 60, '#ffd54a'));
  r.decor.push(light(o, 1280, FLOOR_TOP - 60, '#ffd54a'));
  return r;
}

// ============================= ROOM 9: VENTILATION SHAFT =============================
export function buildVentilationShaft(o, w, index) {
  const r = emptyRoom();
  r.name = 'Ventilation Shaft';
  r.accent = '#4dfff0';
  r.checkpoint = beacon(o, index);
  r.platforms.push(floor(o, 0, 180));
  r.platforms.push(floor(o, 260, 130, FLOOR_TOP - 70));
  // The updraft column must not sit under the platform it lifts you onto — a
  // player rising straight up would slam into its underside and get pinned there
  // forever (updraft force endlessly re-pushing them into the solid ceiling).
  // Leaving a gap here means the player is still rising (and drifting right)
  // when they clear it, landing on top instead.
  r.updrafts.push(new UpdraftZone({ x: o + 470, y: FLOOR_TOP - 420, w: 90, h: 420, force: 1150 }));
  r.platforms.push(floor(o, 590, 160, FLOOR_TOP - 380));
  r.killZones.push(new KillZone({
    x: o + 670, y: FLOOR_TOP - 380, w: 60, h: 60, kind: 'fan', motion: oscillate(140, 0, 1.4, 0),
  }));
  r.platforms.push(floor(o, 900, 140, FLOOR_TOP - 260));
  r.killZones.push(new KillZone({
    x: o + 1120, y: FLOOR_TOP - 260, w: 60, h: 60, kind: 'fan', motion: oscillate(0, 120, 1.1, 0.4),
  }));
  r.platforms.push(floor(o, 1280, 140, FLOOR_TOP - 120));
  r.updrafts.push(new UpdraftZone({ x: o + 1480, y: FLOOR_TOP - 300, w: 90, h: 300, force: 1100 }));
  r.killZones.push(new KillZone({
    x: o + 1620, y: FLOOR_TOP - 300, w: 60, h: 50, kind: 'fan', motion: oscillate(100, 0, 1.7, 1.0),
  }));
  r.platforms.push(floor(o, w - 260, 260));
  r.coins.push(coin(o, 505, FLOOR_TOP - 260, index));
  r.coins.push(coin(o, 970, FLOOR_TOP - 300, index));
  r.coins.push(coin(o, 1520, FLOOR_TOP - 160, index));
  r.decor.push(sign(o, 40, FLOOR_TOP - 210, 'HIGH VELOCITY AIRFLOW'));
  return r;
}

// ============================= ROOM 10: FINAL ESCAPE =============================
export function buildFinalEscape(o, w, index) {
  const r = emptyRoom();
  r.name = 'Final Escape';
  r.accent = '#ff3860';
  r.checkpoint = beacon(o, index);
  r.platforms.push(floor(o, 0, 560));
  r.platforms.push(floor(o, 700, 420));
  r.platforms.push(floor(o, 1220, 480));
  r.platforms.push(floor(o, 1780, w - 1780));

  r.lasers.push(new Laser({ x1: o + 850, y1: FLOOR_TOP - 190, x2: o + 850, y2: FLOOR_TOP, mode: 'pulse', period: 1.9, onFraction: 0.3, phase: 0 }));
  r.lasers.push(new Laser({ x1: o + 1050, y1: FLOOR_TOP - 190, x2: o + 1050, y2: FLOOR_TOP, mode: 'pulse', period: 1.9, onFraction: 0.3, phase: 0.8 }));
  r.killZones.push(new KillZone({ x: o + 1420, y: 40, w: 90, h: 150, kind: 'crusher', motion: crusherWave(400, 2.2, 0) }));

  r.lockdownWall = new LockdownWall({ startX: o - 40, y: 0, h: 900, speed: 120 });

  r.coins.push(coin(o, 300, FLOOR_TOP - 40, index));
  r.coins.push(coin(o, 900, FLOOR_TOP - 40, index));
  r.coins.push(coin(o, 1500, FLOOR_TOP - 40, index));

  r.exitDoor = new ExitDoor({ x: o + w - 130, y: FLOOR_TOP - 110 });
  r.decor.push(sign(o, 40, FLOOR_TOP - 210, 'LOCKDOWN IMMINENT — MOVE!'));
  r.decor.push(scientist(o, 1850, FLOOR_TOP - 46, '"Go, go, GO! I\'ll... catch up. Probably."'));
  return r;
}

export const ROOM_BUILDERS = [
  buildLaserHall, buildFallingFloor, buildCrusherRoom, buildToxicWaste, buildSecurityRoom,
  buildMovingPlatforms, buildGravityRoom, buildAlarmRoom, buildVentilationShaft, buildFinalEscape,
];

export const ROOM_WIDTHS = [1600, 1500, 1600, 2760, 1700, 1900, 1800, 1700, 1900, 2000];
export const INTRO_WIDTH = 480;
