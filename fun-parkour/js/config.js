// ─────────────────────────────────────────────────────────────
// FUN PARKOUR — game configuration
// Prices, rewards, stage metadata and limited-time availability
// all live here so they are easy to tweak in one place.
// ─────────────────────────────────────────────────────────────

export const CHECKPOINTS_PER_STAGE = 10;
export const CHECKPOINT_REWARD = 7;

// Redeemable codes (case-insensitive). Each code works once per save.
export const CODES = {
  AUSTIN: 850,
  ANGELINA: 1000,
  EMMA: 500,
  NOAH: 500,
};

// Redeeming this code once lets every code above be redeemed again and again.
export const UNLIMITED_CODE = 'MULTIPLE';

export const STAGES = [
  { id: 1, name: 'Beginner Park', bonus: 30, difficulty: 1, theme: 'Sunny grass & colorful blocks', icon: '🌳' },
  { id: 2, name: 'Moving Madness', bonus: 35, difficulty: 2, theme: 'Sliding & moving platforms', icon: '🎢' },
  { id: 3, name: 'Lava Leap', bonus: 40, difficulty: 3, theme: 'Lava, stepping stones, vanishing tiles', icon: '🌋' },
  { id: 4, name: 'Speed Run', bonus: 40, difficulty: 3, theme: 'Straightaways, hurdles & jump pads', icon: '⚡' },
  { id: 5, name: 'Sky High', bonus: 45, difficulty: 4, theme: 'Floating islands above the clouds', icon: '☁️' },
  { id: 6, name: 'Laser Lab', bonus: 50, difficulty: 4, theme: 'Laser gates & rotating beams', icon: '🔬' },
  { id: 7, name: 'The Factory', bonus: 50, difficulty: 5, theme: 'Conveyors, gears & pushers', icon: '⚙️' },
  { id: 8, name: 'Jungle Escape', bonus: 55, difficulty: 5, theme: 'Swinging logs, mushrooms & bridges', icon: '🌴' },
  { id: 9, name: 'Neon Nightmare', bonus: 55, difficulty: 6, theme: 'Neon beams & vanishing tiles', icon: '🌃' },
  { id: 10, name: 'The Ultimate Escape', bonus: 70, difficulty: 7, theme: 'The grand finale', icon: '🏆' },
];

// Limited-time availability.
// Each value is the moment the skin is REMOVED from the shop. A string ending
// in "Z" is an exact moment in UTC (the same instant for every player); a
// string without "Z" would be read in each player's local time zone.
// Change these strings to move the deadlines.
//   The whole Halloween event ends 2026-11-03 17:04 UTC
//   (Nov 3, 12:04 PM Eastern / 9:04 AM Pacific).
const HALLOWEEN_EVENT_END = '2026-11-03T17:04:00Z';
//   The Christmas event (skins + home-screen decorations) ends at midnight
//   starting January 1, 2027, in each player's own time zone.
export const CHRISTMAS_EVENT_END = '2027-01-01T00:00:00';
export const LIMITED_DEADLINES = {
  vampire: HALLOWEEN_EVENT_END,
  skeleton: HALLOWEEN_EVENT_END,
  witch: HALLOWEEN_EVENT_END,
  pumpkin: HALLOWEEN_EVENT_END,
  santa: CHRISTMAS_EVENT_END,
  gingerbread: CHRISTMAS_EVENT_END,
  elf: CHRISTMAS_EVENT_END,
  snowman: CHRISTMAS_EVENT_END,
};

export const SKINS = [
  { id: 'classic', name: 'Classic Runner', price: 0, free: true },
  { id: 'banana', name: 'Banana', price: 100 },
  { id: 'princess', name: 'Princess', price: 80 },
  { id: 'laserboy', name: 'Laser Boy', price: 90 },
  { id: 'king', name: 'King', price: 80 },
  { id: 'knight', name: 'Knight', price: 70 },
  { id: 'alien', name: 'Alien', price: 100 },
  { id: 'superboy', name: 'Super Boy', price: 400 },
  { id: 'supergirl', name: 'Super Girl', price: 400 },
  { id: 'santa', name: 'Santa', price: 450, limited: true, event: 'christmas' },
  { id: 'gingerbread', name: 'Gingerbread Man', price: 380, limited: true, event: 'christmas' },
  { id: 'elf', name: 'Elf', price: 210, limited: true, event: 'christmas' },
  { id: 'snowman', name: 'Snowman', price: 290, limited: true, event: 'christmas' },
  { id: 'vampire', name: 'Limited Halloween Vampire', price: 120, limited: true, event: 'halloween' },
  { id: 'skeleton', name: 'Limited Halloween Skeleton', price: 130, limited: true, event: 'halloween' },
  { id: 'witch', name: 'Limited Halloween Witch', price: 140, limited: true, event: 'halloween' },
  { id: 'pumpkin', name: 'Limited Pumpkin Man', price: 250, limited: true, event: 'halloween' },
];

// slot: abilities in the same slot are mutually exclusive when equipped.
export const ABILITIES = [
  { id: 'doublejump', name: 'Double Jump', price: 100, slot: 'jump', icon: '⏫', jumps: 2, desc: 'Jump once more while in the air.' },
  { id: 'triplejump', name: 'Triple Jump', price: 200, slot: 'jump', icon: '🚀', jumps: 3, desc: 'Jump up to three times before landing.' },
  { id: 'flight', name: 'Flight', price: 500, slot: 'flight', icon: '🕊️', desc: 'Toggle free flight. Fly up and down at will.' },
  { id: 'speed2', name: 'x2 Speed', price: 100, slot: 'speed', icon: '💨', mult: 2, desc: 'Run twice as fast.' },
  { id: 'speed5', name: 'x5 Speed', price: 250, slot: 'speed', icon: '⚡', mult: 5, desc: 'Run five times as fast.' },
  { id: 'speed10', name: 'x10 Speed', price: 500, slot: 'speed', icon: '☄️', mult: 10, desc: 'Run ten times as fast!' },
];

// Movement tuning (skins never touch these).
export const PHYS = {
  runSpeed: 8.5,
  gravity: 34,
  jumpVel: 12.8,
  airJumpVel: 11.5,
  maxFall: 40,
  radius: 0.38,
  height: 1.7,
  coyote: 0.12,
  jumpBuffer: 0.14,
  flySpeed: 11,
  flyVert: 9,
  maxSpeed: 90, // hard safety cap for horizontal speed
};
