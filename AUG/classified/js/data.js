'use strict';
// Static game data: catalog, prices, rewards, balance constants, bot tuning.
CL.DATA = {
  PLAYERS: 10,
  BASE_SPEED: 100,
  MAX_SPEED: 250,
  SPEED_TO_PX: 1.8, // speed stat -> world px/second
  STILL_LIMIT: 5, // seconds an Innocent may stay perfectly still

  GUN: { mag: 6, reload: 1.8, cooldown: 1.6, bulletSpeed: 1500, range: 1500 },
  KNIFE: { range: 54, cooldown: 1.1 },
  SHERIFF_GUN: { cooldown: 0.7, bulletSpeed: 1700, range: 1600 },
  MEDIC_GUN: { cooldown: 5, bulletSpeed: 1500, range: 1400 }, // the Doctor's white blaster: very slow
  MATCH_TIME: 300, // seconds; when it runs out with any non-Murderer alive, the surviving team wins
  KILL_BONUS: { murderer: 1, doctor: 7 }, // coins: per Murderer kill / Doctor who shoots the Murderer; paid win or lose
  // Murderer Bomb Pack (shop special ability).
  REVEAL_MURDERER_PRICE: 2205, // shop: press M to show the Murderer's name and colour
  REVEAL_ALL_PRICE: 3050, // shop: press V to show everyone's role, name and colour
  BOMB: { price: 390, charges: 3, fuse: 3, radius: 135, cooldown: 6 },
  QUICK_SHOW: 0.15, // seconds a weapon is visible during a disguised quick attack
  MEETINGS_PER_ROUND: 2, // per player, per round
  EXTRA_MEETING: { price: 750, max: 3 }, // shop: permanent +1 meeting per round each
  MEETING_VOTE_TIME: 20,
  HEALS_PER_DOCTOR: 2,
  TWO_DOCTOR_CHANCE: 0.2,

  ROLES: {
    murderer: { name: 'MURDERER', color: '#ff3b3b', goal: 'Eliminate every other operative within 5 minutes. Avoid the Sheriff. +$1 per kill.' },
    sheriff: { name: 'SHERIFF', color: '#3d8bff', goal: 'Find and eliminate the Murderer. Shooting an innocent costs you your life too.' },
    innocent: { name: 'INNOCENT', color: '#5ce07a', goal: 'Survive until the Murderer is caught or the 5-minute clock runs out. Never stand still for more than 5 seconds.' },
    doctor: { name: 'DOCTOR', color: '#4fe0c8', goal: 'Revive fallen operatives (2 heals) and hunt the Murderer with your slow white blaster (+$7 if you get them). Shooting an innocent eliminates you too.' },
  },

  AVATARS: [
    { id: 'white', name: 'White', color: '#eef0f2', price: 0 },
    { id: 'red', name: 'Red', color: '#e5403f', price: 0 },
    { id: 'blue', name: 'Blue', color: '#3a78e6', price: 0 },
    { id: 'yellow', name: 'Yellow', color: '#f4cf35', price: 25 },
    { id: 'green', name: 'Green', color: '#3fbf55', price: 25 },
    { id: 'orange', name: 'Orange', color: '#f5892b', price: 25 },
    { id: 'pink', name: 'Pink', color: '#f37dbf', price: 25 },
    { id: 'brown', name: 'Brown', color: '#8a5a34', price: 25 },
    { id: 'black', name: 'Black', color: '#2e2f36', price: 25 },
    { id: 'purple', name: 'Purple', color: '#9a58d6', price: 25 },
    { id: 'teal', name: 'Teal', color: '#1fb3a8', price: 25 },
  ],

  // Skins are purely cosmetic. `limited` offers expire after offerMinutes (default OFFER_MINUTES).
  // `retired` skins (the Halloween offers) are no longer sold: only players who already own them see and use them.
  // `expiresAt` (local time) ends an offer on a fixed date, e.g. the Christmas skins on 1 January 2027 at 6:00 AM.
  // Any skin that can no longer be bought is hidden from players who don't own it.
  SKINS: {
    murderer: [
      { id: 'default', name: 'Default', price: 0, body: '#3b3d45', accent: '#c0392b', blade: '#d9dee4', tracer: '#ff5a4a' },
      { id: 'neonRed', name: 'Neon Red', price: 60, body: '#26050b', accent: '#ff1f4b', blade: '#ff6b85', glow: '#ff1f4b', tracer: '#ff1f4b', pattern: 'neon' },
      { id: 'lava', name: 'Lava', price: 170, body: '#3a1404', accent: '#ff7a00', blade: '#ffb347', glow: '#ff5a00', tracer: '#ff8c1a', pattern: 'lava' },
      { id: 'redAura', name: 'Red God', price: 310, body: '#7d0b17', accent: '#ffd23f', blade: '#ffe9a8', glow: '#ff2a2a', aura: '#ff3a2a', tracer: '#ffd23f', pattern: 'gold' },
      { id: 'bloodGun', name: 'Blood Combo', price: 200, limited: true, retired: true, body: '#4d0410', accent: '#b0001c', blade: '#e0435a', glow: '#9e0019', tracer: '#d1102c', pattern: 'drip' },
      { id: 'santaCombo', name: 'Santa Combo', price: 220, limited: true, expiresAt: '2027-01-01T06:00:00', body: '#d61f26', accent: '#ffd23f', blade: '#eef3f7', glow: '#ff3b3b', tracer: '#ffffff', pattern: 'santa' },
    ],
    sheriff: [
      { id: 'default', name: 'Default', price: 0, body: '#2f6fe0', accent: '#bcd6ff', tracer: '#6fb0ff' },
      { id: 'neonBlue', name: 'Neon Blue', price: 60, body: '#04193d', accent: '#00b8ff', glow: '#00c8ff', tracer: '#00d0ff', pattern: 'neon' },
      { id: 'superSheriff', name: 'Blue Super Sheriff', price: 90, body: '#1d4fd4', accent: '#ffd24a', glow: '#5fa0ff', tracer: '#8fc2ff', pattern: 'star' },
      { id: 'ice', name: 'Ice', price: 180, body: '#8fdcff', accent: '#effcff', glow: '#aef0ff', tracer: '#c9f6ff', pattern: 'ice' },
      { id: 'blueAura', name: 'Blue God', price: 300, body: '#12379f', accent: '#a7dcff', glow: '#3f8cff', aura: '#4aa0ff', tracer: '#a7dcff', pattern: 'gold' },
      // Ghostvolver: a revolver wearing a light-blue ghost sheet (keeps the old id so owners keep it).
      { id: 'boneRevolver', name: 'Ghostvolver', price: 200, limited: true, retired: true, body: '#2f5f9a', accent: '#bfe6ff', glow: '#9fd8ff', tracer: '#bfe6ff', pattern: 'ghost' },
      { id: 'snowvolver', name: 'Snowvolver', price: 210, limited: true, expiresAt: '2027-01-01T06:00:00', body: '#dff1ff', accent: '#4fa8ff', glow: '#bfe6ff', tracer: '#e8f6ff', pattern: 'snow' },
    ],
    // The Doctor's white medic blaster.
    doctor: [
      { id: 'default', name: 'Default', price: 0, body: '#f2f4f7', accent: '#e23b3b', tracer: '#ffffff' },
      { id: 'neonWhite', name: 'Neon White', price: 55, body: '#1a1d22', accent: '#ffffff', glow: '#ffffff', tracer: '#ffffff', pattern: 'neon' },
      { id: 'crystal', name: 'Crystal Blaster', price: 165, body: '#dff6ff', accent: '#9fe8ff', glow: '#c8f4ff', tracer: '#d8f8ff', pattern: 'crystal' },
      { id: 'whiteGod', name: 'White God', price: 290, body: '#fbfbf7', accent: '#ffd23f', glow: '#ffffff', aura: '#fff6d0', tracer: '#fff3b0', pattern: 'gold' },
      { id: 'boneBlaster', name: 'Bone Blaster', price: 200, limited: true, retired: true, offerMinutes: 9839, body: '#efe6cf', accent: '#e23b3b', glow: '#fff1d6', tracer: '#fff1d6', pattern: 'bone' },
      { id: 'snowmanBlaster', name: 'Snowman Blaster', price: 205, limited: true, expiresAt: '2027-01-01T06:00:00', body: '#fbfdff', accent: '#ff8a1f', glow: '#e8f6ff', tracer: '#ffffff', pattern: 'snowman' },
    ],
  },
  OFFER_MINUTES: 11138,

  SPEED_UPGRADES: [
    { id: 'spd5', inc: 5, price: 5 },
    { id: 'spd10', inc: 10, price: 9 },
    { id: 'spd20', inc: 20, price: 18 },
    { id: 'spd50', inc: 50, price: 45 },
  ],
  CHOOSE_ROLE_PRICE: 3000,

  // Redeemable codes (case-insensitive, one use per save). Add new codes here.
  // Each code can give: coins, skins { role: [ids] }, avatars [ids], speed (+points, capped at MAX_SPEED).
  CODES: {
    AUSTIN: { coins: 100000 },
    STARTER: {
      coins: 1000,
      skins: { murderer: ['neonRed'], sheriff: ['neonBlue'], doctor: ['neonWhite'] },
      avatars: ['green', 'pink', 'yellow'],
      speed: 30,
    },
  },

  REWARDS: {
    easy: { murderer: 30, sheriff: 27, survive: 25, die: 15 },
    medium: { murderer: 60, sheriff: 55, survive: 45, die: 30 },
    hard: { murderer: 100, sheriff: 90, survive: 80, die: 35 },
  },

  NAMES: [
    'Falcon', 'Ghost', 'Viper', 'Raven', 'Cobra', 'Titan', 'Echo', 'Shadow', 'Wolf', 'Hawk', 'Phantom', 'Reaper',
    'Blaze', 'Frost', 'Storm', 'Hunter', 'Maverick', 'Jaguar', 'Panther', 'Spectre', 'Nomad', 'Rogue', 'Saber',
    'Talon', 'Bishop', 'Kodiak', 'Bravo', 'Tango', 'Sierra', 'Zulu', 'Onyx', 'Granite', 'Thunder', 'Vortex',
    'Striker', 'Ranger', 'Outlaw', 'Havoc', 'Lynx', 'Mustang', 'Python', 'Scorpion', 'Hammer', 'Anvil', 'Arrow',
    'Bolt', 'Comet', 'Drifter', 'Ember', 'Flint', 'Gunner', 'Iceman', 'Jester', 'Kestrel', 'Longbow', 'Mamba',
    'Nova', 'Orbit', 'Pilgrim', 'Rook', 'Sentinel', 'Trident', 'Umbra', 'Valkyrie', 'Warden', 'Yeti', 'Zephyr',
    'Apex', 'Badger', 'Condor', 'Dagger', 'Fury', 'Harrier', 'Javelin', 'Mantis', 'Osprey', 'Raptor', 'Sparrow',
  ],
  PERSONALITIES: ['cautious', 'brave', 'curious'],
  SKIN_TONES: ['#f2c79b', '#e0ac7a', '#c68a5a', '#9c6440', '#74482b', '#f6d7b8'],

  // Bot tuning per difficulty. Everything bots "know" comes from what they perceive.
  DIFF: {
    easy: {
      label: 'Easy', perceive: 0.6, notice: 0.45, sight: 480, react: [1.2, 2.0], aimErr: 80,
      sheriffThresh: 80, voteThresh: 40, mistake: 0.2, doctorDelay: [9, 16], doctorForget: 0.25,
      reserve: false, meetingChance: 0.1, meetingDelay: [35, 60], memory: 40, fleeAll: true,
      botSpeed: 0.85, witnessTol: 0, patience: 60, caution: 700,
      firstKill: [30, 45], killCooldown: [28, 42], redisguise: [1.5, 2.5], gunPref: 0.25,
      bystanderCheck: 0, gullible: 0.7, suspDecay: 1.0,
    },
    medium: {
      label: 'Medium', perceive: 0.3, notice: 0.85, sight: 760, react: [0.4, 0.75], aimErr: 24,
      sheriffThresh: 72, voteThresh: 22, mistake: 0.1, doctorDelay: [4, 8], doctorForget: 0.08,
      reserve: false, meetingChance: 0.4, meetingDelay: [10, 20], botSpeed: 1.0, witnessTol: 0, patience: 40, caution: 800,
      firstKill: [9, 15], killCooldown: [7, 11], redisguise: [0.6, 1.1], gunPref: 0.35,
      bystanderCheck: 0.6, gullible: 1.0, suspDecay: 0.6,
    },
    hard: {
      label: 'Hard', perceive: 0.16, notice: 1.0, sight: 980, react: [0.15, 0.35], aimErr: 9,
      sheriffThresh: 85, voteThresh: 30, mistake: 0.02, doctorDelay: [2, 4.5], doctorForget: 0,
      reserve: true, meetingChance: 0.55, meetingDelay: [3, 8], botSpeed: 1.1, witnessTol: 0, patience: 55, caution: 1050,
      firstKill: [6, 10], killCooldown: [5, 8], redisguise: [0.3, 0.7], gunPref: 0.2,
      bystanderCheck: 1, gullible: 0.85, suspDecay: 0.35,
    },
  },
};

// Christmas event: festive map + limited skins until 1 January 2027, 6:00 AM (player's local time).
CL.DATA.CHRISTMAS_END = '2027-01-01T06:00:00';
CL.DATA.isChristmas = () => Date.now() < new Date(CL.DATA.CHRISTMAS_END).getTime();
