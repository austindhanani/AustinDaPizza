// Static game data: weapons, prices, difficulties, cosmetics.

export const MATCH_TIME = 180;
export const KILL_TARGET = 20;
export const COMBATANTS = 20;
export const COINS_PER_KILL = 5;
export const RESPAWN_TIME = 2;
export const SPAWN_PROTECTION = 1;

// type: hitscan | melee | projectile
// interval: seconds between shots/swings, mag: rounds per magazine (0 = infinite),
// reload: seconds, spread: radians, recoil: view kick (radians), range: metres.
export const WEAPONS = [
  { id: 'ar', name: 'Assault Rifle', dmg: 40, type: 'hitscan', auto: true, interval: 0.11, mag: 30, reload: 1.8, spread: 0.014, recoil: 0.012, range: 120, sound: 'rifle', tracer: 0xffe9a0 },
  { id: 'bat', name: 'Bat', dmg: 60, type: 'melee', interval: 0.6, range: 2.7, arc: 0.55, sound: 'swingHeavy' },
  { id: 'revolver', name: 'Revolver', dmg: 100, type: 'hitscan', interval: 0.65, mag: 6, reload: 2.2, spread: 0.005, recoil: 0.06, range: 120, sound: 'revolver', tracer: 0xfff0c0 },
  { id: 'sniper', name: 'Sniper', dmg: 120, type: 'hitscan', interval: 1.5, mag: 5, reload: 2.6, spread: 0.035, scopedSpread: 0.0, recoil: 0.09, range: 250, zoom: 20, sound: 'sniper', tracer: 0xbfe8ff },
  { id: 'rpg', name: 'RPG', dmg: 150, type: 'projectile', proj: 'rocket', interval: 0.4, mag: 1, reload: 2.5, speed: 34, gravity: 0, splash: 4.2, spread: 0.004, recoil: 0.08, range: 150, sound: 'rocket' },
  { id: 'handgun', name: 'Handgun', dmg: 20, type: 'hitscan', interval: 0.2, mag: 12, reload: 1.3, spread: 0.01, recoil: 0.025, range: 90, sound: 'pistol', tracer: 0xffe9a0 },
  { id: 'axe', name: 'War Axe', dmg: 90, type: 'melee', interval: 0.85, range: 2.9, arc: 0.5, sound: 'swingHeavy' },
  { id: 'sling', name: 'Slingshot', dmg: 35, type: 'projectile', proj: 'pebble', interval: 0.45, mag: 8, reload: 1.6, speed: 48, gravity: 9, splash: 0, spread: 0.008, recoil: 0.015, range: 80, sound: 'sling' },
  { id: 'laserRifle', name: 'Laser Rifle', dmg: 60, type: 'projectile', proj: 'laser', interval: 0.3, mag: 20, reload: 1.8, speed: 95, gravity: 0, splash: 0, spread: 0.006, recoil: 0.018, range: 140, sound: 'laser', color: 0x39f3ff },
  { id: 'laserPistols', name: 'Laser Pistols', dmg: 20, type: 'hitscan', auto: true, interval: 0.065, mag: 40, reload: 1.6, spread: 0.02, recoil: 0.008, range: 90, sound: 'laserSmall', tracer: 0xff3ee0, beam: true },
  { id: 'karambit', name: 'Karambit', dmg: 200, type: 'melee', interval: 0.48, range: 2.3, arc: 0.6, sound: 'swingLight' },
  { id: 'gl', name: 'Grenade Launcher', dmg: 100, type: 'projectile', proj: 'grenade', interval: 0.8, mag: 6, reload: 2.6, speed: 26, gravity: 16, splash: 4.5, spread: 0.01, recoil: 0.05, range: 90, sound: 'thump' },
  { id: 'butterfly', name: 'Butterfly Knife', dmg: 280, type: 'melee', interval: 0.52, range: 2.3, arc: 0.6, sound: 'swingLight' },
  { id: 'disc', name: 'Disc Launcher', dmg: 40, type: 'projectile', proj: 'disc', interval: 0.42, mag: 8, reload: 2.0, speed: 42, gravity: 0, splash: 0, bounces: 1, spread: 0.006, recoil: 0.02, range: 120, sound: 'disc', color: 0x7cff5a },
  { id: 'burst', name: 'Burst Rifle', dmg: 50, type: 'hitscan', burst: 3, burstGap: 0.07, interval: 0.48, mag: 24, reload: 1.9, spread: 0.01, recoil: 0.018, range: 120, sound: 'burst', tracer: 0xffe9a0 },
  { id: 'ak', name: 'AK-47', dmg: 45, type: 'hitscan', auto: true, interval: 0.115, mag: 30, reload: 2.1, spread: 0.022, recoil: 0.03, range: 120, sound: 'ak', tracer: 0xffd27a },
  { id: 'bow', name: 'Bow', dmg: 20, type: 'projectile', proj: 'arrow', charge: 0.8, interval: 0.35, mag: 0, speed: 70, gravity: 7, splash: 0, spread: 0.004, recoil: 0.01, range: 120, sound: 'bow' },
  { id: 'crossbow', name: 'Crossbow', dmg: 100, type: 'projectile', proj: 'bolt', interval: 0.3, mag: 1, reload: 2.0, speed: 85, gravity: 3, splash: 0, spread: 0.002, recoil: 0.03, range: 150, sound: 'crossbow' },
  { id: 'm5', name: 'M5', dmg: 70, type: 'hitscan', auto: true, interval: 0.2, mag: 25, reload: 2.0, spread: 0.012, recoil: 0.028, range: 130, sound: 'heavy', tracer: 0xfff0a0 },
  { id: 'god', name: 'God Staff', dmg: 500, type: 'hitscan', interval: 0.9, mag: 0, spread: 0.0, recoil: 0.05, range: 180, sound: 'god', tracer: 0xffe066, beam: true, god: true },
];

export const UPGRADE_PRICES = [250, 500, 900, 1400, 2000];
export const UPGRADE_LEVELS = 5;

// Upgrade categories per weapon. Values are per-level multipliers on the base stat.
// Damage is capped at +20% and the God Staff damage is fixed at 500.
export function upgradeCategories(w) {
  if (w.god) {
    return [
      { key: 'rate', label: 'Fire Rate', desc: 'Time between strikes', per: -0.03, stat: 'interval' },
      { key: 'accuracy', label: 'Beam Range', desc: 'Effective beam range', per: 0.04, stat: 'range' },
    ];
  }
  if (w.type === 'melee') {
    return [
      { key: 'damage', label: 'Damage', desc: 'Damage per hit', per: 0.04, stat: 'dmg' },
      { key: 'rate', label: 'Swing Speed', desc: 'Swing cooldown', per: -0.04, stat: 'interval' },
      { key: 'range', label: 'Reach', desc: 'Effective range', per: 0.05, stat: 'range' },
    ];
  }
  const cats = [
    { key: 'damage', label: 'Damage', desc: 'Damage per hit', per: 0.04, stat: 'dmg' },
    { key: 'rate', label: 'Fire Rate', desc: 'Time between shots', per: -0.04, stat: 'interval' },
  ];
  if (w.mag > 0) cats.push({ key: 'reload', label: 'Reload Speed', desc: 'Reload duration', per: -0.07, stat: 'reload' });
  else if (w.charge) cats.push({ key: 'reload', label: 'Draw Speed', desc: 'Time to full draw', per: -0.07, stat: 'charge' });
  cats.push({ key: 'accuracy', label: 'Accuracy', desc: 'Spread & recoil', per: -0.1, stat: 'spread' });
  return cats;
}

// Returns a weapon stat object with the player's upgrade levels applied.
export function applyUpgrades(w, levels) {
  const out = { ...w };
  if (!levels) return out;
  for (const c of upgradeCategories(w)) {
    const lv = Math.min(UPGRADE_LEVELS, levels[c.key] || 0);
    if (!lv) continue;
    const mult = 1 + c.per * lv;
    if (c.stat === 'dmg') out.dmg = Math.min(500, Math.round(w.dmg * mult));
    else if (c.stat === 'spread') { out.spread = w.spread * mult; out.recoil = w.recoil * mult; }
    else out[c.stat] = w[c.stat] * mult;
  }
  if (w.god) out.dmg = 500;
  return out;
}

export const HEALTH_TIERS = [
  { hp: 100, price: 0 },
  { hp: 150, price: 1000 },
  { hp: 200, price: 1100 },
  { hp: 250, price: 1300 },
  { hp: 300, price: 1700 },
  { hp: 400, price: 2500 },
  { hp: 500, price: 3000 },
];

// Bot behaviour per difficulty. aimError: radians of wobble, reaction: seconds to
// first shot after acquiring a target, turn: max turn speed (rad/s).
export const DIFFICULTIES = [
  { id: 'easy', name: 'Easy', bonus: 50, botHp: 100, color: '#4dff88', reaction: 2.0, aimError: 0.34, turn: 1.4, strafe: 0.08, cover: 0, dodge: 0, lead: 0, aggression: 0.3, sight: 24, hesitation: 3.0, fireMul: 2.2, playerDmg: 0.35, playerAvoid: 14, desc: 'Bots fire slowly, miss a lot, hit you for about a third of normal damage and mostly fight each other. Great for new players.' },
  { id: 'normal', name: 'Normal', bonus: 100, botHp: 150, color: '#4dc3ff', reaction: 1.5, aimError: 0.26, turn: 1.8, strafe: 0.12, cover: 0, dodge: 0, lead: 0, aggression: 0.4, sight: 30, hesitation: 2.4, fireMul: 1.9, playerDmg: 0.45, playerAvoid: 11, desc: 'Bots are slow to react, miss a lot and hit you for under half damage. A step up from Easy, still very forgiving.' },
  { id: 'standard', name: 'Standard', bonus: 200, botHp: 200, color: '#ffd84d', reaction: 0.9, aimError: 0.14, turn: 2.8, strafe: 0.3, cover: 0.1, dodge: 0.03, lead: 0.25, aggression: 0.52, sight: 42, hesitation: 1.3, fireMul: 1.45, playerDmg: 0.65, playerAvoid: 6, desc: 'Better aim, occasional cover and smarter pursuit.' },
  { id: 'hard', name: 'Hard', bonus: 300, botHp: 300, color: '#ff8a3d', reaction: 0.42, aimError: 0.05, turn: 4.4, strafe: 0.6, cover: 0.45, dodge: 0.15, lead: 0.65, aggression: 0.72, sight: 56, hesitation: 0.5, fireMul: 1.2, playerDmg: 0.8, playerAvoid: 2, desc: 'Aggressive, quick and accurate. Bots use cover effectively.' },
  { id: 'legend', name: 'Legend', bonus: 500, botHp: 400, color: '#ff3d6e', reaction: 0.26, aimError: 0.03, turn: 5.6, strafe: 0.8, cover: 0.7, dodge: 0.3, lead: 0.85, aggression: 0.85, sight: 68, hesitation: 0.25, fireMul: 1.12, playerDmg: 0.9, playerAvoid: 1, desc: 'Fast reactions, strategic movement and dodging. Winning is rare.' },
];

// Avatars. kind drives the model builder in models.js.
export const AVATARS = [
  { id: 'red', name: 'Red', price: 0, kind: 'basic', color: 0xe8333a },
  { id: 'blue', name: 'Blue', price: 100, kind: 'basic', color: 0x2f6cf0 },
  { id: 'yellow', name: 'Yellow', price: 100, kind: 'basic', color: 0xf5c518 },
  { id: 'green', name: 'Green', price: 100, kind: 'basic', color: 0x34c759 },
  { id: 'pink', name: 'Pink', price: 150, kind: 'basic', color: 0xff6fb5 },
  { id: 'orange', name: 'Orange', price: 150, kind: 'basic', color: 0xff8a1f },
  { id: 'black', name: 'Black', price: 200, kind: 'basic', color: 0x22232a },
  { id: 'white', name: 'White', price: 200, kind: 'basic', color: 0xf2f2f5 },
  { id: 'neonRed', name: 'Neon Red Suit', price: 450, kind: 'neon', color: 0x1a1a22, glow: 0xff2540 },
  { id: 'neonBlue', name: 'Neon Blue Suit', price: 450, kind: 'neon', color: 0x1a1a22, glow: 0x24b6ff },
  { id: 'neonYellow', name: 'Neon Yellow Suit', price: 450, kind: 'neon', color: 0x1a1a22, glow: 0xffe324 },
  { id: 'neonPink', name: 'Neon Pink Suit', price: 450, kind: 'neon', color: 0x1a1a22, glow: 0xff3edc },
  { id: 'banana', name: 'Banana', price: 600, kind: 'banana', color: 0xffe14d },
  { id: 'chef', name: 'Chef', price: 650, kind: 'chef', color: 0xf7f7f7 },
  { id: 'spy', name: 'Spy', price: 700, kind: 'spy', color: 0x1d1f27 },
  { id: 'ninja', name: 'Ninja', price: 750, kind: 'ninja', color: 0x15161b },
  { id: 'warrior', name: 'Warrior', price: 800, kind: 'warrior', color: 0x8a4b2a },
  { id: 'pirate', name: 'Pirate', price: 850, kind: 'pirate', color: 0x7a1f1f },
  { id: 'knight', name: 'Knight', price: 900, kind: 'knight', color: 0xb9c0cc },
  { id: 'robot', name: 'Robot', price: 1000, kind: 'robot', color: 0x8d99a8 },
  { id: 'skeleton', name: 'Skeleton', price: 1100, kind: 'skeleton', color: 0x101014 },
  { id: 'king', name: 'King', price: 1200, kind: 'king', color: 0x6a2bb8 },
  { id: 'queen', name: 'Queen', price: 1200, kind: 'queen', color: 0xd6336c },
  { id: 'astronaut', name: 'Astronaut', price: 1300, kind: 'astronaut', color: 0xf0f0f0 },
  { id: 'superhero', name: 'Superhero', price: 1500, kind: 'superhero', color: 0x1f4fd8 },
];

// Weapon skins recolour the weapon's primary material. Purely cosmetic.
export const SKINS = [
  { id: 'default', name: 'Factory', price: 0, color: null },
  { id: 'crimson', name: 'Crimson', price: 150, color: 0xc0182c },
  { id: 'arctic', name: 'Arctic', price: 150, color: 0xe6f2ff },
  { id: 'jungle', name: 'Jungle Camo', price: 300, pattern: 'camo', colors: ['#3f5b2a', '#6b7f3a', '#2a3a1d', '#9a8c5a'] },
  { id: 'tiger', name: 'Tiger', price: 350, pattern: 'stripes', colors: ['#ff8a00', '#141414'] },
  { id: 'checker', name: 'Race Checker', price: 350, pattern: 'checker', colors: ['#f4f4f4', '#151515'] },
  { id: 'galaxy', name: 'Galaxy', price: 600, pattern: 'galaxy', colors: ['#1a0638', '#5c1bb8', '#ff4fd8', '#ffffff'] },
  { id: 'neon', name: 'Neon Glow', price: 700, color: 0x10ffd0, emissive: true },
  // Earned wraps: unlocked on a gun by getting `earn` eliminations with it. Can't be bought.
  { id: 'gold', name: 'Gold', price: 0, earn: 100, color: 0xffc83d, metal: true },
  { id: 'diamond', name: 'Diamond', price: 0, earn: 250, color: 0x9ff2ff, metal: true, emissive: true },
  { id: 'onyx', name: 'Onyx', price: 0, earn: 500, pattern: 'lava', colors: ['#0b0a0c', '#ff4d00', '#ffd23a'] },
  { id: 'void', name: 'Void', price: 0, earn: 1000, pattern: 'void', colors: ['#06020e', '#2a0a55', '#8a2be2', '#e6c2ff'] },
];

export const EARNED_SKINS = SKINS.filter(s => s.earn);

export const KILL_EFFECTS = [
  { id: 'sparks', name: 'Sparks', price: 0, desc: 'Classic orange sparks.' },
  { id: 'confetti', name: 'Confetti', price: 200, desc: 'A rainbow confetti pop.' },
  { id: 'fire', name: 'Inferno', price: 350, desc: 'A burst of flame.' },
  { id: 'pixels', name: 'Pixelate', price: 400, desc: 'Breaks apart into voxels.' },
  { id: 'lightning', name: 'Lightning', price: 600, desc: 'An electric shock burst.' },
  { id: 'coins', name: 'Gold Rush', price: 800, desc: 'A shower of gold coins.' },
];

export const VICTORY_ANIMS = [
  { id: 'spin', name: 'Victory Spin', price: 0, desc: 'A confident spin.' },
  { id: 'jump', name: 'Jump for Joy', price: 250, desc: 'Bounces with excitement.' },
  { id: 'flex', name: 'Flex', price: 400, desc: 'Shows off those muscles.' },
  { id: 'dance', name: 'Dance', price: 600, desc: 'Busts out some moves.' },
  { id: 'fireworks', name: 'Fireworks', price: 900, desc: 'Launches a fireworks show.' },
];

export const CROSSHAIR_SHAPES = ['Triangle', 'Square', 'Plus', 'X', 'Circle', 'Diamond', 'U', 'A'];
export const CROSSHAIR_COLORS = {
  Red: '#ff2a2a', White: '#ffffff', Black: '#000000', Blue: '#2a7bff', Yellow: '#ffe11a',
  Green: '#2aff5c', Pink: '#ff5fc8', Orange: '#ff8c1a', Grey: '#8a8a8a', Brown: '#8b5a2b',
  Silver: '#c8ccd2', Gold: '#ffc83d', Bronze: '#cd7f32',
};
export const CROSSHAIR_SIZES = { Small: 14, Medium: 22, Big: 30, Large: 42, 'Super Large': 60 };

export const GRAPHICS_LEVELS = [
  { name: 'Lowest', desc: 'Minimal effects, no shadows, reduced resolution. Best performance.', pixelRatio: 0.6, shadows: false, shadowSize: 0, particles: 0.3, far: 90, decor: false, lights: false },
  { name: 'Low', desc: 'Simplified effects, no shadows.', pixelRatio: 0.8, shadows: false, shadowSize: 0, particles: 0.5, far: 120, decor: false, lights: false },
  { name: 'Medium', desc: 'Balanced visuals with basic shadows.', pixelRatio: 1, shadows: true, shadowSize: 1024, particles: 0.75, far: 160, decor: true, lights: false },
  { name: 'High', desc: 'Soft shadows, extra lights and detail.', pixelRatio: 1.5, shadows: true, shadowSize: 2048, particles: 1, far: 220, decor: true, lights: true },
  { name: 'Ultra', desc: 'Maximum resolution, shadows, lighting and effects.', pixelRatio: 2, shadows: true, shadowSize: 4096, particles: 1.25, far: 300, decor: true, lights: true },
];

// Bot usernames, exactly as written; each match picks 19 different ones at random
export const BOT_NAMES = [
  'Pizza_Overlord', 'Boxten', 'supernerd333', '20killLover12', 'Iron-Man', 'fergusfungus89', 'sixsevenisdeadboys',
  'SimpleBanana123', 'sesamecocopop', 'potpiemonster123', 'BOBBYXVMAX', 'BigPizza12340', 'Drake',
  'Carguy911', 'Hello', 'RankDemon', 'Jeff', 'TripleZ', 'Swift', 'Sling', 'Ava', 'Poopqueen', 'SlayQueen76',
  'BaseballGuys', 'David', 'MaX', 'cudles', 'bomber', 'JaysFan27', 'Ohtani_17', 'Lebron', 'Garbage_can',
  'imanormalAUGplayer45', 'AUGchampion5', 'HoCkEyBoY15', 'burgerbob', 'TaroMcSpeedster', 'iLoveDASHCORE',
  'dueldaysplaya', 'StrikePointPro_Aim', 'Forest', 'heyladiesimarizzler', 'SIGMAGYATTT', 'MickeyMouse60',
  'LamboLover20', '12345kid', 'Tablechair', 'Mini', 'KAYE', '5678dancequeen', 'blueberry', 'kai',
  'MidnightVoid', 'Voi', 'Raptor', 'T_REXxxx', '1041ABCD', 'ComputerSweat54', 'MobileKiddd', 'Qwery',
  'randomusername', 'BOT', 'larp', 'elegant_swan', 'Luffy', 'Zoro', 'Sanji', 'Nami', 'Ussop', 'QuantuMmMTaco',
  'MidnightSparks', 'AstroCactus', 'GalaxyGlow', 'NovaBlossom', 'BreadPitt', 'Error504', 'Fire_Bender',
  'MoonBunny777', 'cheese', 'Mushy_pants', 'EMO_88', 'XyLoK_Fan', 'Grappler03', 'Sniper123456',
  'mate310', 'racoonAndy99', 'WooodyWP', 'BrokeRP', 'BuFfJames23', 'CarKaden81', 'KindCasey2Heart',
  'generousjacob', 'Jolly1122Greg', 'imjustarealFUNNYguy', 'YuTubr65', 'Pepperpiterpicked', 'Apex_Lord',
  '00_LightningSpeed', 'Ethan', 'TigerLuvr_031', 'Dancingbananana', 'chair12693', 'JusTDo_it',
  'Bro34', 'BasketVolleyBALL', 'Bakanamoofec', 'Burb', 'rip_clockman90', 'Hellogirl883', 'Stinkyblanked96',
  'wman_fr7', 'CR7_SUISUISUI', 'euizhzk', 'spedirsemySAB', 'whineWenwolf91007', 'rblcks', 'dggggq20',
];

// Ranked: promotions only, one rank at a time, from ranked-match eliminations
export const RANKS = [
  { id: 'unranked', name: 'Unranked', kills: 0, color: '#9aa3b5' },
  { id: 'bronze', name: 'Bronze', kills: 20, color: '#f0954f' },
  { id: 'silver', name: 'Silver', kills: 50, color: '#d9e0ee' },
  { id: 'gold', name: 'Gold', kills: 75, color: '#ffcc33' },
  { id: 'diamond', name: 'Diamond', kills: 150, color: '#3fd6ff' },
  { id: 'amethyst', name: 'Amethyst', kills: 200, color: '#b45cff' },
  { id: 'ruby', name: 'Ruby', kills: 350, color: '#ff3347' },
  { id: 'emerald', name: 'Emerald', kills: 500, color: '#3dff5a' },
  { id: 'ice', name: 'Ice', kills: 700, color: '#8fe8ff' },
  { id: 'lava', name: 'Lava', kills: 900, color: '#ff5a1f' },
  { id: 'champion', name: 'Champion', kills: 1050, color: '#ffe066' },
  { id: 'legend', name: 'Legend', kills: 1600, color: '#ffd84d' },
];
// Christmas merch: worn over any avatar, one at a time. Sold only during the Christmas event
// (see event.js); after it ends, owned pieces live in the shop's Backpack tab.
export const ACCESSORIES = [
  { id: 'hat_red', name: 'Classic Santa Hat', price: 50, desc: 'A classic red Santa hat with a fluffy white pompom.' },
  { id: 'hat_pink', name: 'Pink Santa Hat', price: 50, desc: 'A bubblegum-pink Santa hat with a fluffy white pompom.' },
  { id: 'hat_green', name: 'Elf Hat', price: 50, desc: 'An elf-green Santa hat with a fluffy white pompom.' },
  { id: 'caneshades', name: 'Candy Cane Shades', price: 60, desc: 'Red and white striped sunglasses.' },
  { id: 'reindeer', name: 'Reindeer Headband', price: 80, desc: 'Antlers, jingle bells and a sprig of holly.' },
  { id: 'cookie', name: 'The Cookie', price: 120, desc: 'A large chocolate chip cookie costume. Looks only: your hitbox stays the same.' },
  { id: 'canepack', name: 'Candy Cane Pack', price: 200, desc: 'Two candy canes crossed in an X on your back.' },
  { id: 'santasuit', name: 'Santa Suit', price: 560, desc: 'Bright red with white fur trim, a wide black belt, black boots and a matching red stocking cap.' },
];
export const AUTO_SHOOT_DELAYS = [0.25, 0.5, 0.75, 1];
export const RANKED_BONUS = 10; // extra coins for every completed ranked match
export const rankBadge = id => `images/ranks/${id}.webp`;
export const rankLabel = id => `images/ranks/${id}-name.webp`; // name art from the ranks chart (not for Unranked)
// Ranked matches only: each bot independently rolls a rank with its difficulty's odds
// (percent, same order as RANKS: Unranked, Bronze, Silver, Gold, Diamond, Amethyst, Ruby, Emerald, Ice, Lava, Champion, Legend)
export const BOT_RANK_ODDS = {
  easy:     [25, 25, 25, 12,  7,  3,  2,  1,  0,  0,  0,  0],
  normal:   [ 5, 10, 10, 20, 20, 18,  8,  5,  2,  1,  1,  0],
  standard: [ 2,  3,  5, 10, 12, 12, 20, 20,  8,  5,  2,  1],
  hard:     [ 0,  0,  2,  3,  5,  5, 10, 15, 20, 20, 15,  5],
  legend:   [ 0,  0,  0,  0,  1,  2,  3,  4, 10, 15, 30, 35],
};

// Leaderboard standings (Stats → Leaderboard). value: null shows as Classified.
export const LEADERBOARD_OWNER = 'Austin_001';
export const LEADERBOARDS = {
  ranked: [
    { name: 'Austin_001', rank: 'legend', value: null },
    { name: 'Ultra20KL_pro', rank: 'legend', value: 1701 },
    { name: 'Garry', rank: 'legend', value: 1693 },
    { name: 'Pro_Tommygun53', rank: 'legend', value: 1687 },
    { name: 'theReal_Sling', rank: 'legend', value: 1684 },
    { name: 'king', rank: 'legend', value: 1678 },
    { name: 'Underskore09dom', rank: 'legend', value: 1672 },
    { name: 'GGyouNub', rank: 'legend', value: 1669 },
    { name: 'Xgen030', rank: 'legend', value: 1656 },
    { name: 'Soh', rank: 'legend', value: 1653 },
  ],
  level: [
    { name: 'Austin_001', value: null },
    { name: 'Pro_Tommygun53', value: 3320 },
    { name: 'Xgen030', value: 3293 },
    { name: 'Ultra20KL_pro', value: 3246 },
    { name: 'Garry', value: 3211 },
    { name: 'Azton_Martin', value: 3197 },
    { name: 'theReal_Sling', value: 3170 },
    { name: 'Soh', value: 3084 },
    { name: 'Underskore09dom', value: 3067 },
    { name: 'king', value: 3029 },
  ],
  kills: [
    { name: 'Austin_001', value: null },
    { name: 'Pro_Tommygun53', value: 20047 },
    { name: 'Xgen030', value: 19875 },
    { name: 'Ultra20KL_pro', value: 19862 },
    { name: 'Garry', value: 19799 },
    { name: 'Azton_Martin', value: 19616 },
    { name: 'theReal_Sling', value: 19578 },
    { name: 'Soh', value: 19423 },
    { name: 'Underskore09dom', value: 19400 },
    { name: 'king', value: 19365 },
  ],
};

