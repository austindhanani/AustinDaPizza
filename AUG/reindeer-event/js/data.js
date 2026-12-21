// ============================================================================
// AUG Reindeer Event — static game data.
// Everything purchasable or configurable lives here so the game can be
// expanded by adding entries (new reindeer, sleighs, avatars, quests...).
// ============================================================================

export const GAME_NAME = 'AUG Reindeer Event';
export const SAVE_KEY = 'augReindeerEvent.save.v1';
export const STARTING_SNOWFLAKES = 25;       // welcome gift for new players
export const CONFIRM_THRESHOLD = 300;        // purchases at/above this price ask for confirmation
export const MAX_TEAM = 8;

export const RARITIES = {
  Default:   { order: 0, color: '#a9b4c2', glow: '#dfe6ee', label: 'Default' },
  Common:    { order: 1, color: '#5fcf6a', glow: '#b7f5bd', label: 'Common' },
  Uncommon:  { order: 2, color: '#3fa9ff', glow: '#a9d8ff', label: 'Uncommon' },
  Rare:      { order: 3, color: '#b06bff', glow: '#dcbcff', label: 'Rare' },
  Legendary: { order: 4, color: '#ffbf2e', glow: '#ffe6a3', label: 'Legendary' },
  Mythic:    { order: 5, color: '#ff4d6d', glow: '#ffb3c1', label: 'Mythic' },
};

// --- Reindeer ---------------------------------------------------------------
// look: coat / belly / antler colours, antler size & style, nose, accessories,
// markings and aura effects. See models.js buildReindeer().
export const REINDEER = [
  { id: 'rein', name: 'Rein', rarity: 'Default', price: 0, speed: 10,
    blurb: 'A loyal, cheerful reindeer who never misses a delivery.',
    look: { coat: 0x8a5a36, belly: 0xd9b98f, antler: 0xcfb48a, antlerSize: 0.85, antlerStyle: 'classic', nose: 0x2a1a14 } },
  { id: 'zoey', name: 'Zoey', rarity: 'Common', price: 80, speed: 12,
    blurb: 'Light on her hooves and always wearing her favourite pink scarf.',
    look: { coat: 0xc89a6a, belly: 0xf3dfc0, antler: 0xe0c9a0, antlerSize: 0.8, antlerStyle: 'classic', nose: 0x3a2018,
      acc: [{ type: 'scarf', color: 0xff7fb0, stripe: 0xffffff }] } },
  { id: 'arrow', name: 'Arrow', rarity: 'Common', price: 80, speed: 13,
    blurb: 'Flies straight and true. Look for the white arrow on his face.',
    look: { coat: 0x7b6a5c, belly: 0xd8cfc4, antler: 0xd6c4a5, antlerSize: 0.95, antlerStyle: 'tall', nose: 0x222222,
      markings: { type: 'blaze', color: 0xffffff }, acc: [{ type: 'collar', color: 0x2f7dff }] } },
  { id: 'clarice', name: 'Clarice', rarity: 'Common', price: 100, speed: 13.5,
    blurb: 'Sweet and kind, with a big red bow she never takes off.',
    look: { coat: 0xa8754c, belly: 0xf0d6b2, antler: 0xe6d2b0, antlerSize: 0.7, antlerStyle: 'classic', nose: 0x5a2a20,
      acc: [{ type: 'bow', color: 0xe8203a }], lashes: true } },
  { id: 'rustie', name: 'Rustie', rarity: 'Common', price: 110, speed: 14,
    blurb: 'A rusty-red coat and a cosy green scarf. Loves cold mornings.',
    look: { coat: 0xa8492a, belly: 0xe8b98c, antler: 0xd9bf94, antlerSize: 0.9, antlerStyle: 'wide', nose: 0x2a1410,
      acc: [{ type: 'scarf', color: 0x1f9e4a, stripe: 0xd9f7e0 }] } },
  { id: 'robbie', name: 'Robbie', rarity: 'Common', price: 120, speed: 14.5,
    blurb: 'Dark chocolate coat and a classic candy-stripe scarf.',
    look: { coat: 0x4e3020, belly: 0xb98c66, antler: 0xcdb08a, antlerSize: 1.0, antlerStyle: 'classic', nose: 0x111111,
      acc: [{ type: 'scarf', color: 0xe41f2f, stripe: 0xffffff }] } },
  { id: 'dancer', name: 'Dancer', rarity: 'Uncommon', price: 200, speed: 17,
    blurb: 'Graceful and elegant, with a golden bell collar that rings as she flies.',
    look: { coat: 0xe3cfb0, belly: 0xfff5e6, antler: 0xf2e0c0, antlerSize: 1.0, antlerStyle: 'tall', nose: 0x6b3b2a,
      acc: [{ type: 'collar', color: 0xd4a017, bells: true }, { type: 'ribbon', color: 0xc22a6a }], lashes: true } },
  { id: 'prancer', name: 'Prancer', rarity: 'Uncommon', price: 200, speed: 17.5,
    blurb: 'A spotted chestnut who loves to show off his royal-blue blanket.',
    look: { coat: 0x8f4f2a, belly: 0xe7c19a, antler: 0xe0c49a, antlerSize: 1.05, antlerStyle: 'wide', nose: 0x221111,
      markings: { type: 'spots', color: 0xfff3e0 }, acc: [{ type: 'blanket', color: 0x1f4fbf, trim: 0xf2c94c }, { type: 'collar', color: 0xd4a017, bells: true }] } },
  { id: 'vixen', name: 'Vixen', rarity: 'Uncommon', price: 250, speed: 18,
    blurb: 'Clever and quick, with a deep auburn coat and a velvet purple scarf.',
    look: { coat: 0x9c2f1c, belly: 0xf0b48a, antler: 0xead2b5, antlerSize: 1.0, antlerStyle: 'tall', nose: 0x1a0d0a, socks: 0x2b1a14,
      acc: [{ type: 'scarf', color: 0x7a2fbf, stripe: 0xe2c6ff }] } },
  { id: 'cupid', name: 'Cupid', rarity: 'Uncommon', price: 300, speed: 19,
    blurb: 'Spreads holiday love everywhere. Covered in tiny pink hearts.',
    look: { coat: 0xd19a8a, belly: 0xffe6e9, antler: 0xffd6e0, antlerSize: 0.95, antlerStyle: 'classic', nose: 0xff5c8a,
      markings: { type: 'hearts', color: 0xff3f7f }, acc: [{ type: 'collar', color: 0xe8203a, heart: true }], lashes: true } },
  { id: 'blitzen', name: 'Blitzen', rarity: 'Rare', price: 400, speed: 22,
    blurb: 'Fast as lightning. Electric stripes crackle along his silver coat.',
    look: { coat: 0x8d97a6, belly: 0xe6ecf2, antler: 0xfff07a, antlerSize: 1.15, antlerStyle: 'wide', nose: 0x1a1a2a, antlerGlow: 0xffe14a,
      markings: { type: 'bolts', color: 0xffe14a }, acc: [{ type: 'blanket', color: 0x22264a, trim: 0xffe14a }],
      aura: { color: 0xfff07a, count: 18 } } },
  { id: 'comet', name: 'Comet', rarity: 'Rare', price: 450, speed: 23,
    blurb: 'A midnight-blue reindeer sprinkled with stars, leaving stardust behind.',
    look: { coat: 0x25336b, belly: 0x8fa3e6, antler: 0xcfe0ff, antlerSize: 1.1, antlerStyle: 'tall', nose: 0x0c0f1f, antlerGlow: 0x9fc2ff,
      markings: { type: 'stars', color: 0xfff6c2 }, acc: [{ type: 'collar', color: 0xc0c8ff, bells: true }],
      aura: { color: 0xbfd4ff, count: 22 } } },
  { id: 'dasher', name: 'Dasher', rarity: 'Rare', price: 500, speed: 24,
    blurb: 'Built for speed: silver-white coat, racing stripes and flight goggles.',
    look: { coat: 0xe9edf2, belly: 0xffffff, antler: 0xd9c3a0, antlerSize: 1.1, antlerStyle: 'swept', nose: 0x222222,
      markings: { type: 'racing', color: 0xe41f2f }, acc: [{ type: 'goggles', color: 0xffb02e }, { type: 'scarf', color: 0xe41f2f, stripe: 0x111111 }],
      aura: { color: 0xffffff, count: 14 } } },
  { id: 'donner', name: 'Donner', rarity: 'Rare', price: 525, speed: 24.5,
    blurb: 'Strong and steady, wearing an emerald-and-gold ceremonial blanket.',
    look: { coat: 0x5a3820, belly: 0xc89c70, antler: 0xe8d2a8, antlerSize: 1.3, antlerStyle: 'wide', nose: 0x150c08,
      acc: [{ type: 'blanket', color: 0x0f6b3a, trim: 0xf2c94c }, { type: 'collar', color: 0xf2c94c, bells: true }],
      aura: { color: 0x7dffb0, count: 14 } } },
  { id: 'blixen', name: 'Blixen', rarity: 'Legendary', price: 650, speed: 28,
    blurb: 'Born in the aurora. Crystal antlers glow with frozen starlight.',
    look: { coat: 0xcfe9ff, belly: 0xffffff, antler: 0x9fe8ff, antlerSize: 1.3, antlerStyle: 'crystal', nose: 0x3a6a9a, antlerGlow: 0x6fe3ff,
      markings: { type: 'frost', color: 0x7fd8ff }, acc: [{ type: 'blanket', color: 0x7fd0ff, trim: 0xffffff }],
      aura: { color: 0x8ff0ff, count: 40 }, eyeGlow: 0x6fe3ff } },
  { id: 'dunder', name: 'Dunder', rarity: 'Legendary', price: 700, speed: 29,
    blurb: 'Rumbles like thunder. Storm-grey coat with blazing golden antlers.',
    look: { coat: 0x3d4250, belly: 0x9aa1b3, antler: 0xffc93a, antlerSize: 1.35, antlerStyle: 'wide', nose: 0x0d0d12, antlerGlow: 0xffb300,
      markings: { type: 'bolts', color: 0xffc93a }, acc: [{ type: 'armor', color: 0xd4a017 }, { type: 'collar', color: 0xd4a017, bells: true }],
      aura: { color: 0xffc93a, count: 40 }, eyeGlow: 0xffd24a } },
  { id: 'rudolph', name: 'Rudolph', rarity: 'Legendary', price: 800, speed: 31,
    blurb: 'The most famous reindeer of all, with a nose so bright it lights the way.',
    look: { coat: 0x8a5230, belly: 0xe3c09a, antler: 0xdcc39a, antlerSize: 1.1, antlerStyle: 'classic', nose: 0xff1a1a, noseGlow: true,
      acc: [{ type: 'collar', color: 0xe41f2f, bells: true }, { type: 'harness', color: 0xb5121b }],
      aura: { color: 0xff6b6b, count: 30 } } },
  { id: 'santa', name: 'Santa', rarity: 'Mythic', price: 1000, speed: 35,
    blurb: 'The Mythic Santa reindeer: Santa hat, festive coat and shining golden antlers.',
    look: { coat: 0xb0703f, belly: 0xffffff, antler: 0xffd35a, antlerSize: 1.4, antlerStyle: 'royal', nose: 0x1a0d0a, antlerGlow: 0xffcc33,
      acc: [{ type: 'santacoat', color: 0xd4141f, trim: 0xffffff }, { type: 'hat' }, { type: 'collar', color: 0xffd35a, bells: true }],
      aura: { color: 0xffe066, count: 60, rainbow: true }, eyeGlow: 0xfff2a8 } },
];

export const REINDEER_BY_ID = Object.fromEntries(REINDEER.map(r => [r.id, r]));

// --- Sleigh speed -------------------------------------------------------------
// Every equipped reindeer contributes. Team speeds are sorted fastest-first and
// weighted with diminishing returns, so adding any reindeer always helps, but a
// team of fast reindeer is always better than a team of slow ones.
export const TEAM_WEIGHTS = [1.0, 0.5, 0.36, 0.28, 0.22, 0.18, 0.15, 0.12];
export function computeSleighSpeed(ids) {
  const speeds = ids.map(id => REINDEER_BY_ID[id]?.speed || 0).filter(s => s > 0).sort((a, b) => b - a);
  let total = 0;
  speeds.slice(0, MAX_TEAM).forEach((s, i) => { total += s * TEAM_WEIGHTS[i]; });
  return Math.round(total * 10) / 10;
}
// Maximum possible (8 fastest reindeer) — used to draw speed bars.
export const MAX_SLEIGH_SPEED = computeSleighSpeed(REINDEER.map(r => r.id));
export const MAX_REINDEER_SPEED = Math.max(...REINDEER.map(r => r.speed));

// --- Sleighs --------------------------------------------------------------------
export const SLEIGHS = [
  { id: 'classic', name: 'Classic Sleigh', price: 0, tier: 'Basic',
    blurb: 'Santa\'s original: red lacquer, gold trim and a velvet seat.',
    style: { body: 0xc8102e, trim: 0xf2c94c, seat: 0x8b0a1e, runner: 0xd9c27a, pattern: 'lacquer' } },
  { id: 'candy', name: 'Candy Cane Cruiser', price: 200, tier: 'Festive',
    blurb: 'Peppermint stripes, minty cushions and candy canes on the back.',
    style: { body: 0xffffff, trim: 0xe41f2f, seat: 0x7fe0c0, runner: 0xe41f2f, pattern: 'candy', extras: ['canes'] } },
  { id: 'evergreen', name: 'Evergreen Glider', price: 350, tier: 'Festive',
    blurb: 'Hand-carved pine with holly, a wreath and warm lanterns.',
    style: { body: 0x1d5e3a, trim: 0xb8862d, seat: 0xa31d2a, runner: 0x6b4423, pattern: 'wood', extras: ['wreath', 'holly', 'lanterns'] } },
  { id: 'gingerbread', name: 'Gingerbread Express', price: 500, tier: 'Deluxe',
    blurb: 'Baked fresh! Gingerbread panels, icing swirls and gumdrops.',
    style: { body: 0xa8642a, trim: 0xffffff, seat: 0xff8fb8, runner: 0xffffff, pattern: 'ginger', extras: ['gumdrops'] } },
  { id: 'frost', name: 'Frost Crystal Sleigh', price: 750, tier: 'Premium',
    blurb: 'Carved from enchanted ice, with glowing crystal spires.',
    style: { body: 0x9ad8ff, trim: 0xe8fbff, seat: 0x3d7bd9, runner: 0x6fe3ff, pattern: 'ice', glow: 0x6fe3ff, extras: ['crystals'] } },
  { id: 'royal', name: 'Golden Royal Sleigh', price: 1000, tier: 'Premium',
    blurb: 'The grandest sleigh in the North Pole: gold, gems and royal velvet.',
    style: { body: 0xd4a017, trim: 0xfff1b0, seat: 0x5b1f8a, runner: 0xffe27a, pattern: 'gold', glow: 0xffd35a, extras: ['gems', 'crown', 'lanterns'] } },
];
export const SLEIGH_BY_ID = Object.fromEntries(SLEIGHS.map(s => [s.id, s]));

// --- Santa Avatars --------------------------------------------------------------
export const AVATARS = [
  { id: 'default', name: 'Default', price: 0, blurb: 'The classic red suit. Ho ho ho!',
    style: { suit: 0xd4141f, trim: 0xffffff, belt: 0x1a1a1a, buckle: 0xf2c94c, boots: 0x1a1a1a, hat: 'santa', skin: 0xf2c4a0, beard: 0xffffff } },
  { id: 'green', name: 'Green', price: 150, blurb: 'An evergreen Santa with golden trim.',
    style: { suit: 0x138a3e, trim: 0xf6e7b0, belt: 0x5a3a12, buckle: 0xf2c94c, boots: 0x3b2410, hat: 'santa', skin: 0xf2c4a0, beard: 0xffffff, mittens: 0xf2c94c } },
  { id: 'snow', name: 'Snow', price: 250, blurb: 'Dressed in fresh snow-white with silver snowflakes.',
    style: { suit: 0xf4f8ff, trim: 0xa8c8ff, belt: 0x6a86c0, buckle: 0xe0e8ff, boots: 0x6a86c0, hat: 'santa', skin: 0xf2c4a0, beard: 0xffffff, pattern: 'snowflakes' } },
  { id: 'ice', name: 'Ice', price: 350, blurb: 'A frosty Santa carved from glittering ice.',
    style: { suit: 0x7fd8ff, trim: 0xe8fbff, belt: 0x2f6fb0, buckle: 0xbff4ff, boots: 0x2f6fb0, hat: 'icecrown', skin: 0xbfe6ff, beard: 0xe0f7ff, icy: true } },
  { id: 'snowman', name: 'Snowman', price: 450, blurb: 'Santa... but a snowman! Carrot nose included.',
    style: { suit: 0xffffff, trim: 0xe41f2f, belt: 0x1a1a1a, buckle: 0xf2c94c, boots: 0xffffff, hat: 'tophat', skin: 0xffffff, beard: 0xffffff, snowman: true } },
  { id: 'summer', name: 'Summer', price: 550, blurb: 'Off-season Santa: floral shirt, shorts and shades.',
    style: { suit: 0xff7a2e, trim: 0xffffff, belt: 0x8a5a2a, buckle: 0xf2c94c, boots: 0xf2c4a0, hat: 'sunhat', skin: 0xe8a67a, beard: 0xffffff, summer: true, glasses: 'sun' } },
  { id: 'spy', name: 'Spy', price: 700, blurb: 'Agent Claus. Black suit, dark glasses, top secret deliveries.',
    style: { suit: 0x1a1c22, trim: 0x2b2e38, belt: 0x0a0a0a, buckle: 0xc0c0c0, boots: 0x0a0a0a, hat: 'fedora', skin: 0xf2c4a0, beard: 0xe8e8e8, spy: true, glasses: 'spy' } },
  { id: 'king', name: 'King', price: 1200, blurb: 'His Royal Jolliness: crown, cape and golden sceptre.',
    style: { suit: 0x5b1f8a, trim: 0xfff6e0, belt: 0xd4a017, buckle: 0xff3355, boots: 0x3a145a, hat: 'crown', skin: 0xf2c4a0, beard: 0xffffff, king: true, mittens: 0xd4a017 } },
];
export const AVATAR_BY_ID = Object.fromEntries(AVATARS.map(a => [a.id, a]));

// --- Christmas items: sleigh trails -------------------------------------------
export const TRAILS = [
  { id: 'snowdust', name: 'Snow Dust', price: 0, colors: [0xffffff, 0xdbe9ff], blurb: 'A soft trail of powdery snow.' },
  { id: 'candy', name: 'Candy Sparkle', price: 120, colors: [0xff3355, 0xffffff, 0x7fe0c0], blurb: 'Peppermint sparkles swirl behind you.' },
  { id: 'stars', name: 'Golden Stars', price: 260, colors: [0xffd35a, 0xfff1b0, 0xffa500], blurb: 'A shower of shimmering golden stars.' },
  { id: 'aurora', name: 'Aurora Ribbon', price: 450, colors: [0x5cffb0, 0x55c8ff, 0xb06bff, 0xff6bd5], rainbow: true, blurb: 'Paint the sky with the northern lights.' },
];
export const TRAIL_BY_ID = Object.fromEntries(TRAILS.map(t => [t.id, t]));

// --- Daily login rewards (7-day cycle) --------------------------------------------
export const DAILY_REWARDS = [25, 35, 45, 60, 75, 90, 150];

// --- Minigames (2D arcade) -------------------------------------------------------------
// reward: the most Snowflakes one round can pay. Codes like 0308 pay this top reward.
export const MINIGAMES = [
  { id: 'shooter', name: 'Present Shooter', icon: '🎁', color: '#e8203a', reward: 60, desc: 'Houses are falling from the sky! Shoot presents from your sleigh to hit them before they reach the ground.', rewards: 'Up to 60 Snowflakes', how: 'Move: ←/→ or A/D (or drag) · Shoot: Space (or hold your finger down)' },
  { id: 'maze', name: 'Snowy Maze', icon: '🧭', color: '#3fa9ff', reward: 15, desc: 'Guide Santa through an easy snowy maze to the present.', rewards: 'Up to 15 Snowflakes', how: 'Move: arrow keys / WASD, swipe, or the on-screen arrows' },
  { id: 'dropper', name: 'Present Dropper', icon: '🛍️', color: '#18a04a', reward: 50, desc: 'Catch the falling presents in Santa\'s sack. Gold is worth 3, avoid the coal!', rewards: 'Up to 50 Snowflakes', how: 'Move: ←/→ or A/D (or drag)' },
  { id: 'race', name: 'Reindeer Racing', icon: '🦌', color: '#ff9a3c', reward: 50, desc: 'Drive your own sleigh and reindeer team down a straight snowy track against 3 elves. Bump them aside or cut in front to block them!', rewards: 'Easy 1st 20 · Medium 1st 35 · Hard 1st 50', how: 'W/↑ go · S/↓ brake · A/D or ←/→ move side to side' },
  { id: 'reaction', name: 'Reaction Test', icon: '❄️', color: '#9fe3ff', reward: 30, desc: 'Wait for the snowflake, then hit Space or tap as fast as you can. 5 rounds.', rewards: 'Up to 30 Snowflakes', how: 'When the snowflake appears: Space, click or tap' },
  { id: 'pong', name: 'Ping Pong', icon: '🏓', color: '#b06bff', reward: 50, desc: 'First to 5 points against an elf bot. Easy fumbles a lot, Medium plays like a regular player, Hard reacts instantly. The ball speeds up every hit!', rewards: 'Win: Easy 15 · Medium 30 · Hard 50', how: 'Move: ←/→ or A/D, the mouse, or drag' },
];
export const MINIGAME_BY_ID = Object.fromEntries(MINIGAMES.map(m => [m.id, m]));

// --- Redeemable codes (case-insensitive) ---
// reward codes can be redeemed once per player; action codes run every time they're used.
export const CODES = {
  AUSTIN: { reward: 1500000000, message: 'Austin\'s mega gift!' },
  '0308': { action: 'completeEverything' }, // top reward of every minigame + daily reward
};

export const DEFAULT_SETTINGS = {
  musicVolume: 0.55, sfxVolume: 0.8, musicMuted: false, sfxMuted: false,
  graphics: 'auto',
};
