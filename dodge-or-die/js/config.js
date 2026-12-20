/* DODGE OR DIE — static configuration (difficulties, avatars, arena constants). */
window.DOD = window.DOD || {};

(function (DOD) {
  'use strict';

  // ---------------------------------------------------------------------------
  // Arena geometry (world units ≈ studs / 4)
  // ---------------------------------------------------------------------------
  DOD.ARENA = {
    halfWidth: 9,          // player can move between -halfWidth .. +halfWidth
    roomHalfWidth: 12.5,   // side walls
    wallZ: -24,            // the shooting wall
    playerZ: 0,
    backZ: 12,             // back of the room
    ceilingY: 10,
    // 13 lanes, 1.5 apart: balls fly straight out of their port, so lanes must be
    // close enough that there are no permanent safe spots between them.
    portCols: [-9, -7.5, -6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6, 7.5, 9],
    // row 0 = low (jump over it), row 1 = body (sidestep), row 2 = high (only hits if you jump)
    portRows: [0.75, 1.75, 3.5],
    despawnZ: 9,
  };

  DOD.PLAYER = {
    maxSpeed: 9.5,
    accel: 85,
    decel: 95,
    jumpVelocity: 11.6,
    gravity: 30,
    fallGravity: 40,
    // Hitbox (slightly forgiving vs the visual model — arms excluded)
    hitHalfWidth: 0.52,
    hitHeight: 2.5,
    hitHalfDepth: 0.3,
  };

  DOD.BALL_RADIUS = 0.45;

  // ---------------------------------------------------------------------------
  // Difficulties. Values interpolate from *Start to *End along a smooth ramp
  // r(t) = 1 - e^(-t / rampTime), so pressure builds gradually and never jumps.
  // ---------------------------------------------------------------------------
  DOD.DIFFICULTIES = {
    easy: {
      id: 'easy', name: 'Easy', multiplier: 1, color: '#4ade80',
      blurb: 'Slow balls, one at a time. Learn to dodge.',
      speedStart: 12, speedEnd: 23,
      intervalStart: 1.45, intervalEnd: 0.62,
      maxBallsStart: 2, maxBallsEnd: 6,
      telegraphStart: 0.55, telegraphEnd: 0.38,
      rampTime: 75,
      leadChance: 0.0, aimJitter: 0.35,
      patterns: { aimed: 10, low: 4, high: 0.5, random: 3, double: 1, chase: 0.6, lowWall: 0.5, sweepLow: 0, gapWall: 0.4, pincer: 0 },
      patternRampBoost: { double: 2, chase: 1.5, lowWall: 1.5, gapWall: 1.2, high: 2 },
    },
    medium: {
      id: 'medium', name: 'Medium', multiplier: 3, color: '#38bdf8',
      blurb: 'Faster shots, doubles and floor sweeps.',
      speedStart: 15.5, speedEnd: 29,
      intervalStart: 1.1, intervalEnd: 0.46,
      maxBallsStart: 3, maxBallsEnd: 9,
      telegraphStart: 0.45, telegraphEnd: 0.3,
      rampTime: 65,
      leadChance: 0.15, aimJitter: 0.3,
      patterns: { aimed: 9, low: 4, high: 1.2, random: 3, double: 2.5, chase: 1.5, lowWall: 1.2, sweepLow: 1, gapWall: 1.2, pincer: 0.8 },
      patternRampBoost: { chase: 1.5, sweepLow: 1.5, gapWall: 1.5, pincer: 1.5 },
    },
    hard: {
      id: 'hard', name: 'Hard', multiplier: 5, color: '#fb923c',
      blurb: 'Predictive aim, walls of steel, no mercy.',
      speedStart: 19.5, speedEnd: 37,
      intervalStart: 0.82, intervalEnd: 0.33,
      maxBallsStart: 4, maxBallsEnd: 12,
      telegraphStart: 0.36, telegraphEnd: 0.25,
      rampTime: 55,
      leadChance: 0.35, aimJitter: 0.25,
      patterns: { aimed: 8, low: 4, high: 1.8, random: 3, double: 3, chase: 2.5, lowWall: 1.8, sweepLow: 1.8, gapWall: 2.2, pincer: 2 },
      patternRampBoost: { chase: 2, gapWall: 2, pincer: 2, sweepLow: 1.5 },
    },
    impossible: {
      id: 'impossible', name: 'Impossible', multiplier: 10, color: '#f43f5e',
      blurb: 'Pure chaos. Every millisecond is a miracle.',
      speedStart: 26, speedEnd: 46,
      intervalStart: 0.55, intervalEnd: 0.22,
      maxBallsStart: 7, maxBallsEnd: 18,
      telegraphStart: 0.26, telegraphEnd: 0.17,
      rampTime: 40,
      leadChance: 0.6, aimJitter: 0.2,
      patterns: { aimed: 7, low: 4, high: 2.2, random: 3, double: 3.5, chase: 3, lowWall: 2.4, sweepLow: 2.4, gapWall: 3, pincer: 3 },
      patternRampBoost: { chase: 2, gapWall: 2, pincer: 2, sweepLow: 2 },
    },
  };
  DOD.DIFFICULTY_ORDER = ['easy', 'medium', 'hard', 'impossible'];

  // ---------------------------------------------------------------------------
  // Avatars. Cosmetic, except God which grants one extra jump in mid-air (airJumps).
  // ---------------------------------------------------------------------------
  DOD.AVATARS = [
    { id: 'default',   name: 'Default',    price: 0,       tier: 'Starter',   desc: 'The original dodger. Backwards cap, big grin.' },
    { id: 'red',       name: 'Red',        price: 80000,   tier: 'Classic',   desc: 'Bold, bright and all red.' },
    { id: 'blue',      name: 'Blue',       price: 80000,   tier: 'Classic',   desc: 'Cool as a cucumber. A blue one.' },
    { id: 'yellow',    name: 'Yellow',     price: 80000,   tier: 'Classic',   desc: 'Sunshine on legs.' },
    { id: 'green',     name: 'Green',      price: 80000,   tier: 'Classic',   desc: 'Fresh, leafy, unhittable.' },
    { id: 'pink',      name: 'Pink',       price: 80000,   tier: 'Classic',   desc: 'Bubblegum energy.' },
    { id: 'neonRed',   name: 'Neon Red',   price: 200000,  tier: 'Neon',      desc: 'Glows hot red. Leaves a light trail.' },
    { id: 'neonBlue',  name: 'Neon Blue',  price: 200000,  tier: 'Neon',      desc: 'Electric blue glow with a light trail.' },
    { id: 'chef',      name: 'Chef',       price: 280000,  tier: 'Epic',      desc: 'Tall toque, fancy mustache. Dodges like a pro.' },
    { id: 'astronaut', name: 'Astronaut',  price: 400000,  tier: 'Epic',      desc: 'Space suit, gold visor, jetpack (decorative).' },
    { id: 'ninja',     name: 'Ninja',      price: 500000,  tier: 'Legendary', desc: 'Silent, masked, katana on the back.' },
    { id: 'king',      name: 'King',       price: 640000,  tier: 'Legendary', desc: 'Golden crown, royal cape, regal beard.' },
    { id: 'god',       name: 'God',        price: 1000000, tier: 'Mythic',    desc: 'Black and gold neon, glowing eyes, a crown and wings. PERK: double jump!', airJumps: 1 },
  ];
  // Redeemable codes (case-insensitive). Each code can be redeemed once per save.
  DOD.CODES = {
    AUSTIN: { points: 6000000 },
  };

  DOD.avatarById = function (id) {
    for (var i = 0; i < DOD.AVATARS.length; i++) if (DOD.AVATARS[i].id === id) return DOD.AVATARS[i];
    return DOD.AVATARS[0];
  };

  // ---------------------------------------------------------------------------
  // Graphics presets
  // ---------------------------------------------------------------------------
  DOD.GRAPHICS = {
    low:    { name: 'Low',    pixelRatio: 0.6, shadows: false, shadowSize: 512,  softShadows: false, trails: false, portLights: false, particles: 0.35, toneMapping: false, detail: 0 },
    medium: { name: 'Medium', pixelRatio: 1.0, shadows: true,  shadowSize: 1024, softShadows: false, trails: false, portLights: false, particles: 0.7,  toneMapping: true,  detail: 1 },
    high:   { name: 'High',   pixelRatio: 1.5, shadows: true,  shadowSize: 2048, softShadows: true,  trails: true,  portLights: false, particles: 1.0,  toneMapping: true,  detail: 2 },
    ultra:  { name: 'Ultra',  pixelRatio: 2.0, shadows: true,  shadowSize: 4096, softShadows: true,  trails: true,  portLights: true,  particles: 1.5,  toneMapping: true,  detail: 3 },
  };
  DOD.GRAPHICS_ORDER = ['low', 'medium', 'high', 'ultra'];

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  DOD.lerp = function (a, b, t) { return a + (b - a) * t; };
  DOD.clamp = function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
  DOD.rand = function (a, b) { return a + Math.random() * (b - a); };
  DOD.randInt = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };

  /** Format whole milliseconds as "S.mmm s" or "M:SS.mmm". */
  DOD.formatTime = function (ms) {
    ms = Math.max(0, Math.floor(ms));
    var totalSec = Math.floor(ms / 1000);
    var milli = ms % 1000;
    var m = Math.floor(totalSec / 60);
    var s = totalSec % 60;
    var mmm = ('00' + milli).slice(-3);
    if (m > 0) return m + ':' + ('0' + s).slice(-2) + '.' + mmm;
    return s + '.' + mmm + 's';
  };
  DOD.formatPoints = function (n) {
    return Math.floor(n).toLocaleString('en-US');
  };
  /** Score = survival time (s) × 1000 × multiplier  ==  whole milliseconds × multiplier. */
  DOD.pointsFor = function (ms, multiplier) {
    return Math.floor(ms) * multiplier;
  };
})(window.DOD);
