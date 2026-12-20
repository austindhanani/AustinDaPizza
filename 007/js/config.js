/*
 * 007 — static game configuration.
 *
 * Everything that defines "what exists" in the game lives here: items, shop
 * products, actions, default keybinds, combat-rule switches and the 20 levels.
 * Gameplay code reads these tables instead of hard-coding values.
 */
(function (D) {
  'use strict';

  // ---------------------------------------------------------------------------
  // Items. `reload` links a weapon to its reload ability. God Staff has none.
  // ---------------------------------------------------------------------------
  D.ITEMS = {
    gun:          { name: 'Gun',               kind: 'weapon',  icon: '🔫', reload: 'gunReload' },
    gunReload:    { name: 'Gun Reload',        kind: 'reload',  icon: '🔄', weapon: 'gun' },
    shield:       { name: 'Shield',            kind: 'defense', icon: '🛡️' },
    laser:        { name: 'Laser Gun',         kind: 'weapon',  icon: '⚡', reload: 'laserReload' },
    laserReload:  { name: 'Laser Gun Reload',  kind: 'reload',  icon: '🔋', weapon: 'laser' },
    mirror:       { name: 'Mirror',            kind: 'defense', icon: '🪞' },
    potion:       { name: 'Potion',            kind: 'weapon',  icon: '🧪', reload: 'potionReload' },
    potionReload: { name: 'Potion Reload',     kind: 'reload',  icon: '⚗️', weapon: 'potion' },
    mask:         { name: 'Potion Mask',       kind: 'defense', icon: '😷' },
    freeze:       { name: 'Freeze Ray',        kind: 'weapon',  icon: '❄️', reload: 'freezeReload' },
    freezeReload: { name: 'Freeze Ray Reload', kind: 'reload',  icon: '🧊', weapon: 'freeze' },
    godStaff:     { name: 'God Staff',         kind: 'weapon',  icon: '🔱', reload: null }
  };

  D.WEAPONS = ['gun', 'laser', 'potion', 'freeze', 'godStaff'];
  D.DEFENSES = ['shield', 'mirror', 'mask'];
  D.AMMO_WEAPONS = ['gun', 'laser', 'potion', 'freeze'];
  // Items a fighter brings into a match: every one of these the player owns is
  // usable each match (reload abilities ride along with their weapon).
  D.EQUIPPABLE = ['gun', 'shield', 'laser', 'mirror', 'potion', 'mask', 'freeze', 'godStaff'];
  D.FREE_ITEMS = ['gun', 'gunReload', 'shield'];

  // ---------------------------------------------------------------------------
  // Shop products. `value` per item is only used to credit already-owned parts
  // of a bundle so nobody pays twice (see Shop.effectivePrice).
  // ---------------------------------------------------------------------------
  D.ITEM_VALUE = {
    gun: 0, gunReload: 0, shield: 0,
    laser: 200, laserReload: 200, mirror: 80,
    potion: 40, potionReload: 30, mask: 30,
    freeze: 195, freezeReload: 195,
    godStaff: 25000
  };

  D.PRODUCTS = [
    { id: 'gunKit',       name: 'Normal Gun',                      price: 0,     items: ['gun', 'gunReload'],
      desc: 'Free starter weapon. Reload, then shoot. Blocked by Shield and Mirror.' },
    { id: 'shieldKit',    name: 'Shield',                          price: 0,     items: ['shield'],
      desc: 'Free defense. Blocks the Gun and the Freeze Ray. Does NOT stop the Laser Gun or Potion.' },
    { id: 'potionBundle', name: 'Potion + Potion Reload + Potion Mask', price: 100, items: ['potion', 'potionReload', 'mask'],
      desc: 'The Potion passes straight through a Shield. Mirror or Potion Mask stops it. Mask is included.' },
    { id: 'mirror',       name: 'Mirror',                          price: 80,    items: ['mirror'],
      desc: 'Reflects the Gun, Laser Gun, Freeze Ray and Potion back at the shooter — they get hit instead. The only counter to the Laser Gun.' },
    { id: 'freezeBundle', name: 'Freeze Ray + Freeze Ray Reload',  price: 390,   items: ['freeze', 'freezeReload'],
      desc: 'A hit freezes the opponent for one turn: they can defend but cannot attack. Shield blocks, Mirror deflects.' },
    { id: 'laserBundle',  name: 'Laser Gun + Laser Reload',        price: 400,   items: ['laser', 'laserReload'],
      desc: 'Burns straight through a Shield. Only a Mirror can counter it.' },
    { id: 'laserMirrorBundle', name: 'Laser Gun + Laser Reload + Mirror', price: 460, items: ['laser', 'laserReload', 'mirror'],
      desc: 'The full laser kit plus the Mirror. Parts you already own are credited.' },
    { id: 'godStaff',     name: 'God Staff',                       price: 25000, items: ['godStaff'],
      desc: 'Never needs reloading. A hit wins the match instantly. Nothing can block it, not even the Mirror.' }
  ];

  // ---------------------------------------------------------------------------
  // Actions. type: attack | reload | defend | wait | hospital
  // ---------------------------------------------------------------------------
  D.ACTIONS = {
    hospital:   { label: 'Hospital',        type: 'hospital', icon: '🏥' },
    gunShot:    { label: 'Gun Shot',        type: 'attack', weapon: 'gun',      icon: '🔫' },
    gunLoad:    { label: 'Gun Load',        type: 'reload', weapon: 'gun',      icon: '🔄' },
    shield:     { label: 'Shield',          type: 'defend', item: 'shield',     icon: '🛡️' },
    potion:     { label: 'Potion',          type: 'attack', weapon: 'potion',   icon: '🧪' },
    potionLoad: { label: 'Potion Load',     type: 'reload', weapon: 'potion',   icon: '⚗️' },
    mask:       { label: 'Potion Mask',     type: 'defend', item: 'mask',       icon: '😷' },
    laserShot:  { label: 'Laser Gun',       type: 'attack', weapon: 'laser',    icon: '⚡' },
    laserLoad:  { label: 'Laser Load',      type: 'reload', weapon: 'laser',    icon: '🔋' },
    mirror:     { label: 'Mirror',          type: 'defend', item: 'mirror',     icon: '🪞' },
    freezeShot: { label: 'Freeze Ray',      type: 'attack', weapon: 'freeze',   icon: '❄️' },
    freezeLoad: { label: 'Freeze Ray Load', type: 'reload', weapon: 'freeze',   icon: '🧊' },
    godStaff:   { label: 'God Staff',       type: 'attack', weapon: 'godStaff', icon: '🔱' },
    wait:       { label: 'Wait',            type: 'wait',                       icon: '⏸️' }
  };

  D.ACTION_ORDER = ['hospital', 'gunShot', 'gunLoad', 'shield', 'potion', 'potionLoad', 'mask',
    'laserShot', 'laserLoad', 'mirror', 'freezeShot', 'freezeLoad', 'godStaff', 'wait'];

  // The 12 required defaults are preserved exactly. God Staff (G) and Wait (V)
  // are extra actions the spec needs (an equippable weapon / a pass) and use
  // otherwise-unused keys.
  D.DEFAULT_KEYS = {
    hospital: 'H', gunShot: 'W', gunLoad: 'D', shield: 'S', potion: 'Q', potionLoad: 'A',
    mask: 'X', laserShot: 'E', laserLoad: 'R', mirror: 'F', freezeShot: 'Z', freezeLoad: 'C',
    godStaff: 'G', wait: 'V'
  };

  D.MOUSE_BUTTONS = {
    Mouse0: 'Left Click', Mouse1: 'Middle Click', Mouse2: 'Right Click', Mouse3: 'Mouse Back', Mouse4: 'Mouse Forward'
  };

  // ---------------------------------------------------------------------------
  // Combat rules. These are the ONLY place weapon/defense interactions are set.
  // COUNTERS[weapon][defense] = 'block' | 'deflect'; missing = no protection.
  // ---------------------------------------------------------------------------
  D.RULES = {
    // Each weapon holds one charge: load, then fire. Reloading a full weapon is
    // rejected (no penalty, no turn spent).
    MAX_AMMO: 1,
    // Freeze Ray: the target cannot attack on its next turn.
    FREEZE_TURNS: 1,
    // Design decision: a frozen fighter may defend or wait, but not reload or attack.
    FROZEN_CAN_RELOAD: false,
    // A Mirror deflection bounces the shot back at the attacker, who takes its
    // full effect (eliminated, or frozen by a reflected Freeze Ray).
    MIRROR_REFLECTS_DAMAGE: true,
    COUNTERS: {
      gun:      { shield: 'block', mirror: 'deflect' },
      laser:    { mirror: 'deflect' },
      potion:   { mirror: 'deflect', mask: 'block' },
      freeze:   { shield: 'block', mirror: 'deflect' },
      // The God Staff can never be blocked — not by Shield, Mirror or Potion Mask.
      // Only a simultaneous attack (Hospital shoot-off) can save you.
      godStaff: {}
    },
    EFFECT: { gun: 'eliminate', laser: 'eliminate', potion: 'eliminate', freeze: 'freeze', godStaff: 'eliminate' },
    // Hospital shoot-off timing.
    HOSPITAL_WINDOW_MS: 5000,
    HOSPITAL_READY_MIN_MS: 700,
    HOSPITAL_READY_MAX_MS: 1500
  };

  // ---------------------------------------------------------------------------
  // Levels. Every level is always unlocked; difficulty is only AI strength.
  // reward = 10 + 5 × (level − 1)
  // ---------------------------------------------------------------------------
  D.GROUPS = [
    { name: 'Beginners',   levels: [1, 5],   hospitalSpeed: 'Very, very slow' },
    { name: 'Strategists', levels: [6, 10],  hospitalSpeed: 'Slow' },
    { name: 'Experts',     levels: [11, 15], hospitalSpeed: 'Quicker' },
    { name: 'Legend Age',  levels: [16, 20], hospitalSpeed: 'Generally pretty fast' }
  ];

  D.levelReward = function (n) { return 10 + 5 * (n - 1); };

  var BASIC = ['gun', 'shield'];
  var POTION = ['gun', 'shield', 'potion', 'mask'];
  var LASER = ['gun', 'shield', 'potion', 'mask', 'laser', 'mirror'];
  var ALL = ['gun', 'shield', 'potion', 'mask', 'laser', 'mirror', 'freeze', 'godStaff'];

  // Each row is its own opponent.
  //  react: base Hospital reaction (ms), jitter: ± fraction, miss: chance AI never presses
  //  policy 'script' (beginners): fixed habits; 'ev': predicts player & weighs outcomes
  //  temp: randomness of choice (lower = sharper), predict: weight of learned player habits
  //  mistake: chance of a random move, pattern: also learns "after X player does Y"
  //  decay: how quickly old observations fade (lower = adapts faster)
  //  mirrorUse: chance the Mirror is even considered per turn (it reflects shots, so it's lethal)
  //  defenseBias / style: personality, godUse: chance God Staff is even considered per turn
  var L = [
    { name: 'Rookie Recruit',  react: 3300, miss: 0.15, policy: 'script', script: { randomness: 0.02, shieldRate: 0.00, threatShield: 0.03 } },
    { name: 'Desk Agent',      react: 3100, miss: 0.14, policy: 'script', script: { randomness: 0.10, shieldRate: 0.02, threatShield: 0.06 } },
    { name: 'Field Trainee',   react: 2900, miss: 0.12, policy: 'script', script: { randomness: 0.10, shieldRate: 0.04, threatShield: 0.10, smartReload: true } },
    { name: 'Junior Spy',      react: 2700, miss: 0.10, policy: 'script', script: { randomness: 0.12, shieldRate: 0.06, threatShield: 0.22, smartReload: true } },
    { name: 'Cadet Shadow',    react: 2500, miss: 0.08, policy: 'script', script: { randomness: 0.25, shieldRate: 0.10, threatShield: 0.30, smartReload: true } },
    { name: 'The Baiter',      react: 1750, miss: 0.06, policy: 'ev', temp: 0.80, predict: 0.20, mistake: 0.15, decay: 0.98, defenseBias: 0.00, bait: 0.20 },
    { name: 'Iron Guard',      react: 1600, miss: 0.05, policy: 'ev', temp: 0.70, predict: 0.30, mistake: 0.12, decay: 0.97, defenseBias: 0.08 },
    { name: 'Shapeshifter',    react: 1450, miss: 0.04, policy: 'ev', temp: 0.62, predict: 0.35, mistake: 0.10, decay: 0.96, styleShift: 0.15 },
    { name: 'Pattern Hunter',  react: 1300, miss: 0.03, policy: 'ev', temp: 0.55, predict: 0.50, mistake: 0.08, decay: 0.95, pattern: true },
    { name: 'Grand Tactician', react: 1150, miss: 0.02, policy: 'ev', temp: 0.48, predict: 0.55, mistake: 0.06, decay: 0.94, pattern: true, styleShift: 0.10 },
    { name: 'Cipher',          react: 920,  miss: 0.02, policy: 'ev', temp: 0.42, predict: 0.60, mistake: 0.05, decay: 0.93, pattern: true },
    { name: 'Night Hawk',      react: 840,  miss: 0.01, policy: 'ev', temp: 0.38, predict: 0.65, mistake: 0.04, decay: 0.92, pattern: true, styleShift: 0.08 },
    { name: 'Glass Viper',     react: 770,  miss: 0.01, policy: 'ev', temp: 0.34, predict: 0.70, mistake: 0.03, decay: 0.91, pattern: true, mirrorUse: 0.2 },
    { name: 'Silent Mirror',   react: 700,  miss: 0.00, policy: 'ev', temp: 0.30, predict: 0.74, mistake: 0.03, decay: 0.90, pattern: true, defenseBias: 0.04, mirrorUse: 0.3 },
    { name: 'The Professor',   react: 640,  miss: 0.00, policy: 'ev', temp: 0.26, predict: 0.78, mistake: 0.02, decay: 0.89, pattern: true, styleShift: 0.06, mirrorUse: 0.4 },
    { name: 'Frostbite',       react: 530,  miss: 0.00, policy: 'ev', temp: 0.21, predict: 0.82, mistake: 0.02, decay: 0.87, pattern: true, godUse: 0.04, mirrorUse: 0.45 },
    { name: 'Oracle',          react: 480,  miss: 0.00, policy: 'ev', temp: 0.18, predict: 0.85, mistake: 0.015, decay: 0.85, pattern: true, godUse: 0.06, mirrorUse: 0.55 },
    { name: 'Phantom Ace',     react: 440,  miss: 0.00, policy: 'ev', temp: 0.15, predict: 0.88, mistake: 0.01, decay: 0.83, pattern: true, godUse: 0.08, styleShift: 0.05, mirrorUse: 0.65 },
    { name: 'Double Zero',     react: 400,  miss: 0.00, policy: 'ev', temp: 0.12, predict: 0.91, mistake: 0.005, decay: 0.81, pattern: true, godUse: 0.10, mirrorUse: 0.75 },
    { name: 'Agent 007',       react: 360,  miss: 0.00, policy: 'ev', temp: 0.09, predict: 0.94, mistake: 0.0, decay: 0.79, pattern: true, godUse: 0.12, mirrorUse: 0.85 }
  ];

  D.LEVELS = L.map(function (row, i) {
    var n = i + 1;
    var groupIndex = Math.floor(i / 5);
    var loadout = n <= 5 ? BASIC : n <= 10 ? POTION : n <= 12 ? POTION : n <= 15 ? LASER : ALL;
    var ai = Object.assign({ jitter: 0.12, temp: 1, predict: 0, mistake: 0, decay: 1, defenseBias: 0,
      styleShift: 0, godUse: 0, mirrorUse: 1, pattern: false, bait: 0 }, row);
    // Estimated chance of winning a shoot-off, used by the AI to weigh trades.
    ai.hospitalConfidence = Math.min(0.75, 0.2 + (n - 1) * 0.028);
    return {
      n: n,
      name: row.name,
      group: D.GROUPS[groupIndex].name,
      groupIndex: groupIndex,
      hospitalSpeed: D.GROUPS[groupIndex].hospitalSpeed,
      reward: D.levelReward(n),
      aiLoadout: loadout.slice(),
      ai: ai
    };
  });

  D.CODES = { AUSTIN: 'AUSTIN', GOD: '0308' };
  // After its first redemption, 0308 can be redeemed again for this long.
  D.CODE_REPEAT_MS = { '0308': 10 * 60 * 1000 };
})(globalThis.D07 = globalThis.D07 || {});
