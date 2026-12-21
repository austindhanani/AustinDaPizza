/* =====================================================================
   PILLOW FIGHTERS — central configuration
   Every number the design has not finalized is marked PROVISIONAL and
   lives here so it can be tuned without touching game logic.
   ===================================================================== */
window.PF = window.PF || {};

PF.CONFIG = {
  SAVE_KEY: 'pillowfight_save_v1',

  // ---- Player health (confirmed) ----
  PLAYER_START_HP: 250,
  PLAYER_MAX_HP_CAP: 1000,

  // ---- Shop (confirmed prices) ----
  TRIPLE_EQUIPS_COST: 2000,
  // Quick Abilities: requires Triple Equips. Q/R cast the other slots' abilities
  // using the pillow you are holding (its damage & knockback).
  QUICK_ABILITIES_COST: 70,
  HEALTH_UPGRADES: [
    { id: 'hp50',  label: 'Health +50',  amount: 50,  cost: 50 },
    { id: 'hp100', label: 'Health +100', amount: 100, cost: 95 },
    { id: 'hp500', label: 'Health +500', amount: 500, cost: 470 },
  ],
  // PROVISIONAL: an upgrade that would push max HP above the cap is DISABLED
  // (never partially applied). 'disable' is the only implemented rule.
  HEALTH_CAP_RULE: 'disable',

  // ---- Damage boosts (confirmed). Each can be bought once; the LARGEST owned
  // multiplier applies — they never stack (2x + 10x = 10x, not 12x).
  DAMAGE_BOOSTS: [
    { id: 'dmg2',  mult: 2,  cost: 220 },
    { id: 'dmg3',  mult: 3,  cost: 300 },
    { id: 'dmg5',  mult: 5,  cost: 600 },
    { id: 'dmg10', mult: 10, cost: 1000 },
  ],

  // ---- Codes (confirmed). Keys are upper-case; input is upper-cased. ----
  CODES: {
    'AUSTIN': 60000,
    '0308': 10000,
  },

  // ---- Rewards ----
  // PROVISIONAL: replay reward = 50% of first-win reward, rounded.
  REPLAY_REWARD_FRACTION: 0.5,

  // ---- Boss health scaling (PROVISIONAL) ----
  // hp(order) = round50(BASE * GROWTH^(order-1)); override per boss below.
  BOSS_HP_BASE: 1500,
  BOSS_HP_GROWTH: 1.39,
  BOSS_HP_OVERRIDES: {},            // e.g. { 'iron_golem': 4500 }
  // Boss attack damage multiplier grows with progression (PROVISIONAL).
  BOSS_DAMAGE_PER_ORDER: 0.2,       // dmgMult = 1 + 0.2 * (order-1)
  BOSS_ENRAGE_AT: 0.5,              // below 50% HP bosses attack faster

  // ---- Player physics / combat feel ----
  GRAVITY: 2300,
  MOVE_SPEED: 370,
  JUMP_VELOCITY: 930,
  SWING_DURATION: 0.30,
  SWING_COOLDOWN: 0.36,
  SWING_REACH: 112,
  KNOCKBACK_SCALE: 7,               // pillow knockback stat -> px/s impulse
  PLAYER_IFRAMES: 0.9,

  // ---- Graphics presets: these change real rendering work ----
  GRAPHICS: {
    low:    { label: 'Low',    renderScale: 0.6,  particles: 0.25, glow: false, shadows: false, ambient: 0,   bgDetail: 0 },
    medium: { label: 'Medium', renderScale: 0.85, particles: 0.6,  glow: false, shadows: true,  ambient: 0.5, bgDetail: 1 },
    high:   { label: 'High',   renderScale: 1.0,  particles: 1.0,  glow: true,  shadows: true,  ambient: 1,   bgDetail: 2 },
    ultra:  { label: 'Ultra',  renderScale: 2.0,  particles: 1.6,  glow: true,  shadows: true,  ambient: 1.6, bgDetail: 3 },
  },

  DEFAULT_BINDINGS: {
    jump: 'KeyW', left: 'KeyA', right: 'KeyD', swing: 'KeyS', ability: 'KeyE', quick2: 'KeyQ', quick3: 'KeyR',
  },
  BINDABLE_ACTIONS: [
    { id: 'jump', label: 'Jump' },
    { id: 'left', label: 'Move Left' },
    { id: 'right', label: 'Move Right' },
    { id: 'swing', label: 'Swing Pillow' },
    { id: 'ability', label: 'Special Ability' },
    { id: 'quick2', label: 'Quick Ability: next slot' },
    { id: 'quick3', label: 'Quick Ability: slot after next' },
  ],
  // Keys that cannot be rebound (pillow switching + pause).
  RESERVED_KEYS: ['Digit1', 'Digit2', 'Digit3', 'Escape', 'KeyP'],
};

/* ---------------------------------------------------------------------
   PILLOWS — knockback/damage for the first 11 are CONFIRMED.
   Ice / Lightning / God / Austin damage are PROVISIONAL (marked).
   Ability numbers (cooldown, multipliers, durations) are PROVISIONAL.
   --------------------------------------------------------------------- */
PF.PILLOWS = [
  { id: 'basic',    name: 'Basic Pillow',     rarity: 'common', knockback: 20,  damage: 30,  boss: null,
    colors: { main: '#f4f1ea', light: '#ffffff', dark: '#b9b2a4', trim: '#d8d0c0', accent: '#9fb8d8' }, pattern: 'plain',
    ability: { id: 'double_bonk', name: 'Double Bonk', desc: 'Quickly swings twice.', cooldown: 4, mult: 1.0 } },
  { id: 'bed',      name: 'Bed Pillow',       rarity: 'common', knockback: 25,  damage: 40,  boss: 'sleep_guardian',
    colors: { main: '#c9d6ff', light: '#eef2ff', dark: '#7d8fcc', trim: '#ffffff', accent: '#5a6bb0' }, pattern: 'stripes',
    ability: { id: 'sleepy_slam', name: 'Sleepy Slam', desc: 'A heavy slam that briefly slows the target.', cooldown: 7, mult: 1.6, slowDuration: 3, slowFactor: 0.5 } },
  { id: 'comfy',    name: 'Comfy Pillow',     rarity: 'common', knockback: 30,  damage: 50,  boss: 'comfort_king',
    colors: { main: '#ffb6d5', light: '#ffe3ef', dark: '#d46d9b', trim: '#fff0f6', accent: '#ff7eb6' }, pattern: 'hearts',
    ability: { id: 'cloud_bounce', name: 'Cloud Bounce', desc: 'Bounces you up and away from danger (brief invulnerability).', cooldown: 5, invuln: 0.6 } },
  { id: 'iron',     name: 'Iron Pillow',      rarity: 'uncommon', knockback: 35,  damage: 75,  boss: 'iron_golem',
    colors: { main: '#8a9099', light: '#c7ccd3', dark: '#4b5058', trim: '#2f3338', accent: '#e07b39' }, pattern: 'rivets',
    ability: { id: 'iron_defense', name: 'Iron Defense', desc: 'Reduces incoming damage by 60% for 4 seconds.', cooldown: 12, duration: 4, reduction: 0.6 } },
  { id: 'bronze',   name: 'Bronze Pillow',    rarity: 'uncommon', knockback: 40,  damage: 100, boss: 'bronze_gladiator',
    colors: { main: '#c98a4b', light: '#f0c08a', dark: '#7c4f22', trim: '#5c3a17', accent: '#ffd59a' }, pattern: 'laurel',
    ability: { id: 'power_swing', name: 'Power Swing', desc: 'Wind up a slower swing that hits for 3x damage and 2x knockback.', cooldown: 6, mult: 3.0, windup: 0.35 } },
  { id: 'silver',   name: 'Silver Pillow',    rarity: 'uncommon', knockback: 45,  damage: 150, boss: 'silver_knight',
    colors: { main: '#d5dbe4', light: '#ffffff', dark: '#8d97a6', trim: '#5f6a7a', accent: '#7fc8ff' }, pattern: 'cross',
    ability: { id: 'quick_combo', name: 'Quick Combo', desc: 'Performs three lightning-fast swings.', cooldown: 7, mult: 1.0 } },
  { id: 'gold',     name: 'Gold Pillow',      rarity: 'rare', knockback: 50,  damage: 200, boss: 'pillow_king',
    colors: { main: '#f2c230', light: '#fff1a8', dark: '#a87a0c', trim: '#7a5600', accent: '#ffffff' }, pattern: 'crown', tassels: '#ffe066',
    ability: { id: 'golden_shockwave', name: 'Golden Shockwave', desc: 'Sends a golden shockwave racing along the ground (2x damage).', cooldown: 7, mult: 2.0 } },
  { id: 'luxury',   name: 'Luxury Pillow',    rarity: 'rare', knockback: 60,  damage: 300, boss: 'money_lord',
    colors: { main: '#6b1f8f', light: '#b06ad6', dark: '#3a0d52', trim: '#f2c230', accent: '#f2c230' }, pattern: 'damask', tassels: '#f2c230',
    ability: { id: 'money_rain', name: 'Money Rain', desc: 'Rains coins that distract nearby enemies for 2.2s and chip damage.', cooldown: 14, mult: 0.25, distract: 2.2 } },
  { id: 'emerald',  name: 'Emerald Pillow',   rarity: 'epic', knockback: 70,  damage: 500, boss: 'emerald_guardian',
    colors: { main: '#1fae6b', light: '#7af0b5', dark: '#0b5c36', trim: '#d9fff0', accent: '#b8ffe0' }, pattern: 'gems', gem: '#3dffa0',
    ability: { id: 'emerald_shield', name: 'Emerald Shield', desc: 'A crystal shield blocks all damage for 3.5 seconds.', cooldown: 15, duration: 3.5 } },
  { id: 'diamond',  name: 'Diamond Pillow',   rarity: 'epic', knockback: 80,  damage: 700, boss: 'diamond_dragon',
    colors: { main: '#bff3ff', light: '#ffffff', dark: '#5fb8d8', trim: '#e8fbff', accent: '#ffffff' }, pattern: 'facets', gem: '#e9fdff',
    ability: { id: 'diamond_burst', name: 'Diamond Burst', desc: 'A crystal explosion around you (2.5x damage) that launches enemies away.', cooldown: 9, mult: 2.5, radius: 210 } },
  { id: 'onyx',     name: 'Onyx Pillow',      rarity: 'epic', knockback: 85,  damage: 1000, boss: 'lava_beast',
    colors: { main: '#1d1b22', light: '#4a4553', dark: '#050407', trim: '#ff6a1a', accent: '#ff9a3c' }, pattern: 'magma',
    ability: { id: 'lava_trail', name: 'Lava Trail', desc: 'For 4s you leave burning lava that damages enemies standing in it.', cooldown: 12, duration: 4, mult: 0.45 } },
  { id: 'ice',      name: 'Ice Pillow',       rarity: 'epic', knockback: 85,  damage: 1300, damageProvisional: true, boss: 'frost_emperor',
    colors: { main: '#9fe3ff', light: '#effbff', dark: '#3d8fbf', trim: '#ffffff', accent: '#dff7ff' }, pattern: 'snow',
    ability: { id: 'freeze_strike', name: 'Freeze Strike', desc: 'A strike (1.3x damage) that freezes the target solid for 2 seconds.', cooldown: 12, mult: 1.3, freeze: 2.0 } },
  { id: 'lightning', name: 'Lightning Pillow', rarity: 'legendary', knockback: 90, damage: 1700, damageProvisional: true, boss: 'thunder_god',
    colors: { main: '#ffe23d', light: '#fff9c4', dark: '#c79a00', trim: '#3a3fbf', accent: '#7fd4ff' }, pattern: 'bolt',
    ability: { id: 'thunder_dash', name: 'Thunder Dash', desc: 'Dash forward wrapped in lightning, striking everything you pass (2x damage).', cooldown: 6, mult: 2.0, distance: 400 } },
  { id: 'god',      name: 'God Pillow',       rarity: 'legendary', knockback: 95,  damage: 2200, damageProvisional: true, boss: 'supreme_pillow_king',
    colors: { main: '#fff6dc', light: '#ffffff', dark: '#d9b860', trim: '#ffd84a', accent: '#a98bff' }, pattern: 'celestial', tassels: '#ffd84a', gem: '#c9b4ff',
    ability: { id: 'divine_slam', name: 'Divine Slam', desc: 'Leap and crash down with a massive holy area attack (3x damage).', cooldown: 12, mult: 3.0, radius: 300 } },
  { id: 'austin',   name: 'Austin Pillow',    rarity: 'mythic', knockback: 100, damage: 3000, damageProvisional: true, boss: 'shadow_champion',
    colors: { main: '#0b0f1c', light: '#1f3a8a', dark: '#000000', trim: '#2f8bff', accent: '#5fd0ff' }, pattern: 'austin', glow: '#2f8bff',
    ability: { id: 'austins_fury', name: "Austin's Fury", desc: 'A blue-and-black energy combo: five rapid strikes and a final blast (invulnerable while active).', cooldown: 15, mult: 1.0, finisher: 2.5 } },
  // ---- Unknown Realm pillows (unlocked after the Austin Pillow) ----
  { id: 'shadow', name: 'Shadow Pillow', rarity: 'mythic', knockback: 105, damage: 5000, boss: 'shadow_king', realm: 'unknown',
    colors: { main: '#140a24', light: '#4a2a80', dark: '#000000', trim: '#9f6bff', accent: '#c9a8ff' }, pattern: 'shadow', glow: '#7b5cff',
    ability: { id: 'shadow_strike', name: 'Shadow Strike', desc: 'Vanish into the shadows, reappear behind the enemy and slash (2.5x damage).', cooldown: 8, mult: 2.5 } },
  { id: 'super', name: 'Super Pillow', rarity: 'secret', knockback: 115, damage: 6000, boss: 'super_king', realm: 'unknown',
    colors: { main: '#d42a3a', light: '#ff8a8a', dark: '#7a0a14', trim: '#ffd84a', accent: '#ffd84a' }, pattern: 'super', glow: '#ffd84a',
    ability: { id: 'super_charge', name: 'Super Charge', desc: 'Power up, then rocket forward through everything in your path (4x damage, huge knockback).', cooldown: 10, mult: 4.0, windup: 0.45 } },
  { id: 'titan', name: 'Titan Pillow', rarity: 'secret', knockback: 120, damage: 7500, boss: 'titan_overlord', realm: 'unknown',
    colors: { main: '#6b5a48', light: '#b8a080', dark: '#2a2018', trim: '#ffb03a', accent: '#ffcf5a' }, pattern: 'titan',
    ability: { id: 'titans_fist', name: "Titan's Fist", desc: 'A giant stone fist crashes down on the enemy (5x damage) and sends out shockwaves.', cooldown: 12, mult: 5.0 } },
  { id: 'galaxy', name: 'Galaxy Pillow', rarity: 'celestial', knockback: 130, damage: 9000, boss: 'supreme_commander_galaxy', realm: 'unknown',
    colors: { main: '#1a0d4a', light: '#7b5cff', dark: '#05021a', trim: '#7fd4ff', accent: '#ff8ae0' }, pattern: 'galaxy', glow: '#a98bff',
    ability: { id: 'supernova', name: 'Supernova', desc: 'Detonate a star around you: a huge cosmic explosion (4x damage).', cooldown: 14, mult: 4.0, radius: 380 } },
  { id: 'unknown', name: 'pillow-project001', rarity: 'celestial', knockback: 150, damage: 15000, boss: 'finalboss_001', realm: 'unknown',
    colors: { main: '#0a0a0a', light: '#ffffff', dark: '#000000', trim: '#ff2a6a', accent: '#2affd5' }, pattern: 'glitch', glow: '#ff2a6a',
    ability: { id: 'void_collapse', name: 'Void Collapse', desc: 'Open a black hole on the enemy that drags it in and tears at it, then collapses (4x damage blast).', cooldown: 16, mult: 0.4, finisher: 4.0 } },
  // ---- Limited-time shop pillows ----
  { id: 'pumpkin', name: 'Pumpkin Pillow', rarity: 'limited', knockback: 35, damage: 75, boss: null, limited: true,
    colors: { main: '#ff7a1a', light: '#ffc27a', dark: '#a8400a', trim: '#2a6a1a', accent: '#ffd84a' }, pattern: 'pumpkin', glow: '#ff9a3c',
    ability: { id: 'pumpkin_bomb', name: 'Pumpkin Bomb', desc: 'Lob an exploding jack-o\'-lantern (3x damage in a wide blast).', cooldown: 8, mult: 3.0, radius: 170 } },
  { id: 'ghost', name: 'Ghost Pillow', rarity: 'limited', knockback: 40, damage: 100, boss: null, limited: true,
    colors: { main: '#e8f0ff', light: '#ffffff', dark: '#8a9ac8', trim: '#b8c8ff', accent: '#9fb8ff' }, pattern: 'ghost', glow: '#cfe0ff',
    ability: { id: 'ghost_fade', name: 'Ghost Fade', desc: 'Fade out of reality for 2.5s: nothing can hit you, and your first swing after deals 2x damage.', cooldown: 13, duration: 2.5, mult: 2.0 } },
];

/* ---------------------------------------------------------------------
   BOSSES — exact order and names (confirmed).
   reward = first-win coins (confirmed). Attack concepts per the brief.
   --------------------------------------------------------------------- */
PF.BOSSES = [
  { id: 'sleep_guardian', name: 'Sleep Guardian', title: 'Keeper of the Endless Nap', pillow: 'bed', reward: 100,
    theme: 'bedroom', color: '#9a8cff', intro: 'drop',
    attacks: ['Sleepy Clouds — drifting clouds that make you drowsy', 'Bouncing Pillows — pillows that ricochet across the floor', 'Yawn Slam — a sleepy belly-flop'] },
  { id: 'comfort_king', name: 'Comfort King', title: 'Monarch of Marshmallow', pillow: 'comfy', reward: 200,
    theme: 'royal_bedroom', color: '#ff8fc4', intro: 'walk',
    attacks: ['Fluff Barrage — fans of fluffy projectiles', 'Soft Zones — marshmallow puddles that slow you', 'Cushion Roll — rolls across the arena'] },
  { id: 'iron_golem', name: 'Iron Golem', title: 'The Unbending Forge', pillow: 'iron', reward: 300,
    theme: 'forge', color: '#e07b39', intro: 'rise',
    attacks: ['Ground Slam — shockwaves you must jump over (cracks its armor)', 'Rockfall — boulders drop at marked spots', 'Iron Punch — a long-reaching haymaker'] },
  { id: 'bronze_gladiator', name: 'Bronze Gladiator', title: 'Champion of the Arena', pillow: 'bronze', reward: 400,
    theme: 'colosseum', color: '#d9954f', intro: 'walk',
    attacks: ['Bull Charge — crosses the arena (dizzy if it hits a wall)', 'Sweeping Strike — a wide spear arc', 'Spear Throw & Leap Strike'] },
  { id: 'silver_knight', name: 'Silver Knight', title: 'The Shield That Never Breaks', pillow: 'silver', reward: 500,
    theme: 'castle', color: '#bcd3ff', intro: 'drop',
    attacks: ['Shield Block — frontal hits are blocked and countered (strike from behind!)', 'Lunge Thrust', 'Sword Wave', 'Shield Bash'] },
  { id: 'pillow_king', name: 'Pillow King', title: 'Ruler of the Royal Feathers', pillow: 'gold', reward: 600,
    theme: 'throne', color: '#f2c230', intro: 'walk',
    attacks: ['Royal Summons — pillow soldier minions', 'Golden Shockwaves — rolling waves of gold', 'Crown Boomerang'] },
  { id: 'money_lord', name: 'Money Lord', title: 'Baron of the Bottomless Vault', pillow: 'luxury', reward: 700,
    theme: 'vault', color: '#4fd17a', intro: 'drop',
    attacks: ['Coin Spray — bouncing gold coins', 'Cash Flurry — fluttering money bills', 'Make It Rain — falling gold bars', 'Treasure Trap — an exploding chest'] },
  { id: 'emerald_guardian', name: 'Emerald Guardian', title: 'Heart of the Crystal Cavern', pillow: 'emerald', reward: 800,
    theme: 'cave', color: '#2bd98a', intro: 'rise',
    attacks: ['Crystal Spikes — erupting rows of spikes', 'Emerald Barrier — a shield you must break', 'Shard Volley'] },
  { id: 'diamond_dragon', name: 'Diamond Dragon', title: 'Wings of Shattered Light', pillow: 'diamond', reward: 900,
    theme: 'sky', color: '#9ff0ff', intro: 'fly',
    attacks: ['Crystal Beam — an aimed laser', 'Diving Strike', 'Diamond Rain — falling diamonds', 'Low Swoop'] },
  { id: 'lava_beast', name: 'Lava Beast', title: 'Molten Terror of the Deep', pillow: 'onyx', reward: 1000,
    theme: 'volcano', color: '#ff5a1f', intro: 'rise',
    attacks: ['Lava Pools — molten floor zones', 'Eruption — the whole floor floods with lava (get on a platform!)', 'Geysers', 'Magma Lunge'] },
  { id: 'frost_emperor', name: 'Frost Emperor', title: 'Sovereign of Eternal Winter', pillow: 'ice', reward: 1100,
    theme: 'ice', color: '#8fd8ff', intro: 'fade',
    attacks: ['Snowball Volley', 'Frozen Floor — everything turns slippery', 'Freeze Nova — freezes you solid', 'Icicle Rain'] },
  { id: 'thunder_god', name: 'Thunder God', title: 'Lord of the Storm Peaks', pillow: 'lightning', reward: 1200,
    theme: 'storm', color: '#ffe23d', intro: 'teleport',
    attacks: ['Teleport', 'Marked Lightning — bolts strike glowing marks', 'Ball Lightning', 'Thunder Clap'] },
  { id: 'supreme_pillow_king', name: 'Supreme Pillow King', title: 'Emperor of the Cosmos', pillow: 'god', reward: 1300,
    theme: 'cosmos', color: '#c9a8ff', intro: 'descend',
    attacks: ['Celestial Shockwave', 'Gravity Well — pulls you in', 'Anti-Gravity Starfall', 'Heavenly Pillow Smash'] },
  { id: 'shadow_champion', name: 'Shadow Champion', title: 'Your Darkest Reflection', pillow: 'austin', reward: 1500,
    theme: 'void', color: '#7b5cff', intro: 'shadow',
    attacks: ['Mirror Combo — your own moves, turned against you', 'Shadow Clones', 'Dark Energy Orbs', 'Echo — your recent path, haunted', 'Shadow copy of YOUR equipped ability'] },
  // ---- The Unknown Realm (unlocked by defeating the Shadow Champion / getting the Austin Pillow) ----
  // Rewards are PROVISIONAL (not specified).
  { id: 'shadow_king', realm: 'unknown', name: 'Shadow King', title: 'Ruler of the Unlit Throne', pillow: 'shadow', reward: 2000,
    theme: 'shadow_throne', color: '#9f6bff', intro: 'shadow',
    attacks: ['Eclipse — shadow hands rise from marked spots', 'Royal Shadow Clones', 'Night Waves', 'Dark Crown Orbit'] },
  { id: 'super_king', realm: 'unknown', name: 'Super King', title: 'Faster Than Thunder, Stronger Than Steel', pillow: 'super', reward: 2500,
    theme: 'sky_city', color: '#ff4a5a', intro: 'fly',
    attacks: ['Laser Eyes — an aimed beam', 'Super Dash', 'Sky Dive Punch', 'Hero Landing shockwaves'] },
  { id: 'titan_overlord', realm: 'unknown', name: 'Titan Overlord', title: 'The Mountain That Walks', pillow: 'titan', reward: 3000,
    theme: 'titan_ruins', color: '#ffb03a', intro: 'rise',
    attacks: ['Fists From the Sky', 'Earthquake Stomp', 'Boulder Hurl', 'Titan Sweep'] },
  { id: 'supreme_commander_galaxy', realm: 'unknown', name: 'Supreme Commander Galaxy', title: 'Admiral of a Billion Stars', pillow: 'galaxy', reward: 3500,
    theme: 'galaxy_fleet', color: '#7fd4ff', intro: 'descend',
    attacks: ['Orbital Strike — lasers from space', 'Meteor Shower', 'Black Hole', 'Star Fighter drones'] },
  { id: 'finalboss_001', realm: 'unknown', name: 'FINALBOSS_001', title: '█ ERR: ENTITY NOT FOUND █', pillow: 'unknown', reward: 5000,
    theme: 'glitch', color: '#ff2a6a', intro: 'glitch',
    attacks: ['Corrupted copies of EVERY boss\'s attacks', 'Glitch Teleport', 'Error Blocks falling from the sky', 'Corrupted Zones'] },
];

// ---- Rarities (lowest to highest) ----
PF.RARITIES = {
  common:    { label: 'Common',    color: '#c3c9d4' },
  uncommon:  { label: 'Uncommon',  color: '#4cd964' },
  rare:      { label: 'Rare',      color: '#3d9bff' },
  epic:      { label: 'Epic',      color: '#b05cff' },
  legendary: { label: 'Legendary', color: '#ffb020' },
  mythic:    { label: 'Mythic',    color: '#ff3d6e' },
  secret:    { label: 'Secret',    color: '#ffffff' },
  celestial: { label: 'Celestial', color: '#7fd4ff' },
  limited:   { label: 'Limited',   color: '#ff9a3c' },   // time-limited shop pillows
};

// ---- Limited-time shop pillows ----
// The sale lasts 8,267 minutes from launch and then disappears from the shop.
// Pillows bought before it ends are kept. Prices are PROVISIONAL (not specified).
PF.LIMITED_OFFER = {
  endsAt: Date.parse('2026-11-03T17:03:00Z'), // launched 2026-10-28 23:16 UTC + 8,267 minutes
  items: [{ pillow: 'pumpkin', cost: 750 }, { pillow: 'ghost', cost: 1000 }],
};

PF.MAIN_BOSSES = () => PF.BOSSES.filter((b) => !b.realm);
PF.REALM_BOSSES = () => PF.BOSSES.filter((b) => b.realm === 'unknown');

PF.pillowById = (id) => PF.PILLOWS.find((p) => p.id === id);
PF.bossById = (id) => PF.BOSSES.find((b) => b.id === id);
PF.bossIndex = (id) => PF.BOSSES.findIndex((b) => b.id === id);
PF.bossForPillow = (pid) => PF.BOSSES.find((b) => b.pillow === pid);

PF.bossMaxHp = function (bossId) {
  const C = PF.CONFIG;
  if (C.BOSS_HP_OVERRIDES[bossId]) return C.BOSS_HP_OVERRIDES[bossId];
  const order = PF.bossIndex(bossId) + 1;
  const raw = C.BOSS_HP_BASE * Math.pow(C.BOSS_HP_GROWTH, order - 1);
  return Math.round(raw / 50) * 50;
};
PF.bossDamageMult = function (bossId) {
  return 1 + PF.CONFIG.BOSS_DAMAGE_PER_ORDER * PF.bossIndex(bossId);
};
PF.replayReward = function (bossId) {
  return Math.round(PF.bossById(bossId).reward * PF.CONFIG.REPLAY_REWARD_FRACTION);
};
PF.keyLabel = function (code) {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  const map = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space',
    ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl',
    AltLeft: 'L-Alt', AltRight: 'R-Alt', Enter: 'Enter', Tab: 'Tab', Backspace: 'Bksp' };
  return map[code] || code;
};
