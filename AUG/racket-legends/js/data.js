// Catalog data: rackets, avatar skins, difficulty and match-length presets.

export const RARITY_COLORS = {
  Common: '#b0bec5',
  Rare: '#40c4ff',
  Epic: '#d500f9',
  Legendary: '#ffab00',
  Mythic: '#ff1744',
};

export const RACKETS = [
  {
    id: 'classic', name: 'Classic Wood', rarity: 'Common', price: 0,
    frame: 0x9c6b3c, accent: 0xf5deb3, grip: 0x3b2a1a, glow: 0x000000,
    stats: { power: 5, control: 7, spin: 5, speed: 5 },
    move: { id: 'acedrive', name: 'Ace Drive', desc: 'A blistering flat drive that skims the net.', color: 0xffffff },
  },
  {
    id: 'thunder', name: 'Thunder Bolt', rarity: 'Rare', price: 300,
    frame: 0xffd400, accent: 0x1a1a2e, grip: 0x222222, glow: 0xfff176,
    stats: { power: 6, control: 6, spin: 5, speed: 8 },
    move: { id: 'lightning', name: 'Lightning Strike', desc: 'A zig-zagging electric shot at blinding speed.', color: 0x9fe8ff },
  },
  {
    id: 'frost', name: 'Frost Bite', rarity: 'Rare', price: 600,
    frame: 0x7fdcff, accent: 0xffffff, grip: 0x0d47a1, glow: 0x7fdcff,
    stats: { power: 5, control: 8, spin: 6, speed: 6 },
    move: { id: 'ice', name: 'Deep Freeze', desc: 'An icy shot that freezes your rivals for a moment.', color: 0x9ff3ff },
  },
  {
    id: 'viper', name: 'Neon Viper', rarity: 'Epic', price: 900,
    frame: 0x39ff14, accent: 0x111111, grip: 0x111111, glow: 0x39ff14,
    stats: { power: 6, control: 7, spin: 9, speed: 6 },
    move: { id: 'curve', name: 'Viper Curve', desc: 'A wicked banana-curve that bends into the corner.', color: 0x39ff14 },
  },
  {
    id: 'inferno', name: 'Inferno', rarity: 'Epic', price: 1200,
    frame: 0xff4500, accent: 0xffae00, grip: 0x3e0000, glow: 0xff5a00,
    stats: { power: 9, control: 5, spin: 6, speed: 7 },
    move: { id: 'fireball', name: 'Fireball', desc: 'A blazing rocket wrapped in flames.', color: 0xff6a00 },
  },
  {
    id: 'galaxy', name: 'Galaxy', rarity: 'Legendary', price: 1800,
    frame: 0x5b2bd6, accent: 0xff6ef7, grip: 0x1a0033, glow: 0xb06bff,
    stats: { power: 8, control: 7, spin: 8, speed: 7 },
    move: { id: 'meteor', name: 'Meteor Strike', desc: 'Rockets into the sky and crashes down like a meteor.', color: 0xc77dff },
  },
  {
    id: 'golden', name: 'Golden Ace', rarity: 'Legendary', price: 2600,
    frame: 0xffc400, accent: 0xfff3b0, grip: 0x5d4037, glow: 0xffd54a,
    stats: { power: 8, control: 9, spin: 7, speed: 8 },
    move: { id: 'midas', name: 'Midas Touch', desc: 'A golden rocket. Points won with it pay bonus coins.', color: 0xffd700 },
  },
  {
    id: 'dragon', name: 'Dragon Fang', rarity: 'Mythic', price: 4000,
    frame: 0x8b0000, accent: 0x00ffcc, grip: 0x111111, glow: 0xff0040,
    stats: { power: 10, control: 8, spin: 9, speed: 9 },
    move: { id: 'dragon', name: 'Dragon Roar', desc: 'An earth-shaking blast whose shockwave scatters rivals.', color: 0xff1744 },
  },
];

export const SKINS = [
  { id: 'rookie', name: 'Rookie', rarity: 'Common', price: 0, desc: 'Fresh out of tennis camp.',
    shirt: 0x2979ff, shorts: 0xffffff, skin: 0xf1c27d, hair: 0x3e2723, shoes: 0xffffff, acc: 'headband', accColor: 0xff1744 },
  { id: 'ninja', name: 'Shadow Ninja', rarity: 'Rare', price: 250, desc: 'Silent footwork, deadly drop shots.',
    shirt: 0x212121, shorts: 0x212121, skin: 0xe0ac69, hair: 0x111111, shoes: 0x111111, acc: 'ninja', accColor: 0xd50000 },
  { id: 'pirate', name: 'Captain Topspin', rarity: 'Rare', price: 400, desc: 'Sails the seven courts.',
    shirt: 0xfafafa, shorts: 0x5d4037, skin: 0xc68642, hair: 0x111111, shoes: 0x3e2723, acc: 'pirate', accColor: 0x212121 },
  { id: 'robot', name: 'Robo-Ace 3000', rarity: 'Epic', price: 600, desc: 'Calculated to 0.001 mm precision.',
    shirt: 0x90a4ae, shorts: 0x546e7a, skin: 0xb0bec5, hair: 0x78909c, shoes: 0x37474f, acc: 'robot', accColor: 0x00e5ff },
  { id: 'astronaut', name: 'Astro Server', rarity: 'Epic', price: 800, desc: 'Serves from orbit.',
    shirt: 0xeeeeee, shorts: 0xe0e0e0, skin: 0xf1c27d, hair: 0x6d4c41, shoes: 0x9e9e9e, acc: 'astronaut', accColor: 0xff6d00 },
  { id: 'knight', name: 'Sir Volley', rarity: 'Legendary', price: 1200, desc: 'Defender of the baseline.',
    shirt: 0x9e9e9e, shorts: 0x616161, skin: 0xf1c27d, hair: 0x5d4037, shoes: 0x424242, acc: 'knight', accColor: 0xd50000 },
  { id: 'superstar', name: 'Superstar', rarity: 'Legendary', price: 2000, desc: 'The crowd goes wild.',
    shirt: 0xff4081, shorts: 0x212121, skin: 0x8d5524, hair: 0xffd600, shoes: 0xffd600, acc: 'superstar', accColor: 0xffd700 },
  { id: 'lava', name: 'Lava Golem', rarity: 'Mythic', price: 3500, desc: 'Molten rock. Molten forehand.',
    shirt: 0x3e2723, shorts: 0x2b1b17, skin: 0x4e342e, hair: 0x2b1b17, shoes: 0x1b0f0c, acc: 'lava', accColor: 0xff6d00, emissive: 0xff3d00 },
];

// Rival bot tuning. speed: run speed (m/s), reaction: delay before chasing (s), quality: shot
// accuracy, error: unforced-error chance, playOut: chance to play a ball that is going out,
// power: power-move eagerness, shot: shot-speed multiplier, aim: how often they aim for open court.
export const DIFFICULTY = {
  easy:   { label: 'Rookie',  speed: 3.4, reaction: 0.7,  quality: 0.3,  error: 0.32, playOut: 0.7,  power: 0,    shot: 0.68, aim: 0.1, coinMul: 0.8 },
  normal: { label: 'Pro',     speed: 4.4, reaction: 0.5,  quality: 0.4,  error: 0.2,  playOut: 0.5,  power: 0.12, shot: 0.8,  aim: 0.4, coinMul: 1.0 },
  hard:   { label: 'Legend',  speed: 5.4, reaction: 0.34, quality: 0.5,  error: 0.12, playOut: 0.35, power: 0.25, shot: 1.0,  aim: 1.0, coinMul: 1.5 },
};

// Your AI teammates play at a fixed, capable level whatever the rival difficulty.
export const TEAMMATE = { speed: 6.4, reaction: 0.22, quality: 0.78, error: 0.04, playOut: 0.08, power: 0.5, shot: 1.0, aim: 1.0 };

export const MATCH_LENGTHS = {
  quick:    { label: 'Quick',    desc: 'First to 1 game',  gamesPerSet: 1, setsToWin: 1 },
  standard: { label: 'Standard', desc: 'First to 3 games', gamesPerSet: 3, setsToWin: 1 },
  long:     { label: 'Long',     desc: 'First to 6 games', gamesPerSet: 6, setsToWin: 1 },
};

export const RIVAL_TEAMS = [
  'Thunder Hawks', 'Net Ninjas', 'Ace Avengers', 'Volley Vipers', 'Spin Doctors',
  'Baseline Bandits', 'Court Crushers', 'Deuce Demons', 'Smash Brothers', 'Love Breakers',
];

export const RIVAL_NAMES = [
  'Rex', 'Nova', 'Blaze', 'Kai', 'Luna', 'Zed', 'Iris', 'Max', 'Juno', 'Orion', 'Vega', 'Rio', 'Sky', 'Ash', 'Ivy',
];

export function racketById(id) { return RACKETS.find((r) => r.id === id) || RACKETS[0]; }
export function skinById(id) { return SKINS.find((s) => s.id === id) || SKINS[0]; }
