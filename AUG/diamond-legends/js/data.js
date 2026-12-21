// Players, ratings, and team definitions.
import { rand, randInt, pick, clamp, shuffle } from './util.js';

export const POSITIONS = ['SP', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
export const POS_NAMES = {
  SP: 'Starting Pitcher', C: 'Catcher', '1B': 'First Base', '2B': 'Second Base', '3B': 'Third Base',
  SS: 'Shortstop', LF: 'Left Field', CF: 'Center Field', RF: 'Right Field',
};
export const ATTRS = ['contact', 'power', 'speed', 'fielding', 'arm', 'pitching'];
export const ATTR_LABELS = { contact: 'HIT', power: 'POW', speed: 'SPD', fielding: 'FLD', arm: 'ARM', pitching: 'PIT' };

const FIRST = ['Jake', 'Marcus', 'Diego', 'Tyler', 'Hiro', 'Andre', 'Luis', 'Cole', 'Mason', 'Javier', 'Kenji', 'Darius', 'Owen', 'Mateo', 'Ryan', 'Elijah',
  'Carlos', 'Brady', 'Noah', 'Isaiah', 'Rafael', 'Trent', 'Malik', 'Sho', 'Gavin', 'Pablo', 'Wes', 'Dominic', 'Felix', 'Jalen', 'Theo', 'Victor',
  'Grant', 'Yusei', 'Miguel', 'Austin', 'Caleb', 'Ronan', 'Xavier', 'Bo', 'Emilio', 'Hunter', 'Kai', 'Jonah', 'Rico', 'Silas', 'Tomas', 'Zane',
  'Desmond', 'Angel', 'Reggie', 'Colt', 'Nico', 'Ezra', 'Manny', 'Aaron', 'Joey', 'Kofi', 'Liam', 'Santiago'];
const LAST = ['Ramirez', 'Thompson', 'Nakamura', 'Okafor', 'Delgado', 'Brooks', 'Castillo', 'Whitaker', 'Morales', 'Sullivan', 'Tanaka', 'Hayes',
  'Vargas', 'Bennett', 'Ortiz', 'Kowalski', 'Reyes', 'Fletcher', 'Mendoza', 'Grayson', 'Santos', 'Lindqvist', 'Abernathy', 'Cruz', 'Holloway',
  'Park', 'Dubois', 'Ivanov', 'McAllister', 'Fuentes', 'Banks', 'Harper', 'Quintana', 'Sato', 'Jefferson', 'Ruiz', 'Marsh', 'Valdez', 'Crowley',
  'Nguyen', 'Petrov', 'Alvarez', 'Stone', 'Kim', 'Osei', 'Navarro', 'Booker', 'Hart', 'Molina', 'Calloway', 'Rivers', 'Torres', 'Wilder', 'Lowe',
  'Espinoza', 'Archer', 'Mbeki', 'Romero', 'Steele', 'Yamamoto', 'Carver', 'Duarte'];
const SKINS = ['#f1c9a5', '#e0ac7e', '#c68b5e', '#a8693f', '#8d5524', '#6b3e1f', '#f5d6bd', '#d29a6c'];
const HAIR = ['#1b1209', '#3a2414', '#6b4423', '#a0703c', '#d8b26e', '#121212', '#5a3a1a'];

let nextId = 1;
export function setNextId(n) { nextId = n; }
export function getNextId() { return nextId; }

// Attribute emphasis per position (added to the base quality).
const PROFILE = {
  SP: { contact: -28, power: -28, speed: -15, fielding: -6, arm: 10, pitching: 14 },
  RP: { contact: -30, power: -30, speed: -15, fielding: -8, arm: 12, pitching: 12 },
  C: { contact: -4, power: 2, speed: -16, fielding: 8, arm: 10, pitching: -45 },
  '1B': { contact: 2, power: 10, speed: -10, fielding: -2, arm: -6, pitching: -45 },
  '2B': { contact: 4, power: -6, speed: 6, fielding: 6, arm: -2, pitching: -45 },
  '3B': { contact: 0, power: 6, speed: -4, fielding: 4, arm: 8, pitching: -45 },
  SS: { contact: 0, power: -4, speed: 6, fielding: 10, arm: 8, pitching: -45 },
  LF: { contact: 4, power: 6, speed: 0, fielding: -4, arm: -2, pitching: -45 },
  CF: { contact: 2, power: -2, speed: 12, fielding: 6, arm: 2, pitching: -45 },
  RF: { contact: 0, power: 8, speed: 0, fielding: -2, arm: 10, pitching: -45 },
};

export const isPitcher = (p) => p.pos === 'SP' || p.pos === 'RP';

// Overall (out of 100): hitters average speed, contact, power and arm; pitchers average pitching and arm.
export const OVR_ATTRS = { hitter: ['speed', 'contact', 'power', 'arm'], pitcher: ['pitching', 'arm'] };
export function overall(p) {
  const keys = isPitcher(p) ? OVR_ATTRS.pitcher : OVR_ATTRS.hitter;
  return Math.round(keys.reduce((s, a) => s + (p.attrs[a] || 0), 0) / keys.length);
}

export function starsFor(ovr) {
  if (ovr >= 82) return 5;
  if (ovr >= 71) return 4;
  if (ovr >= 60) return 3;
  if (ovr >= 48) return 2;
  return 1;
}

export function refreshRating(p) {
  p.ovr = overall(p);
  p.stars = starsFor(p.ovr);
  return p;
}

export function emptyBatting() {
  return { g: 0, pa: 0, ab: 0, h: 0, d: 0, t: 0, hr: 0, rbi: 0, r: 0, bb: 0, k: 0 };
}
export function emptyPitching() {
  return { g: 0, outs: 0, h: 0, r: 0, bb: 0, k: 0, hr: 0, w: 0, l: 0 };
}

// quality ~ target overall (35..92). style nudges attributes for team identity.
export function makePlayer(pos, quality, style = null) {
  const profile = PROFILE[pos];
  const attrs = {};
  for (const a of ATTRS) {
    let v = quality + profile[a] + rand(-9, 9);
    if (style && style[a]) v += style[a];
    attrs[a] = clamp(Math.round(v), 12, 99);
  }
  const p = {
    id: nextId++,
    first: pick(FIRST),
    last: pick(LAST),
    num: 0,
    pos,
    age: randInt(20, 36),
    bats: Math.random() < 0.3 ? 'L' : 'R',
    throws: Math.random() < (pos === 'SP' || pos === 'RP' ? 0.3 : 0.12) ? 'L' : 'R',
    skin: pick(SKINS),
    hair: pick(HAIR),
    beard: Math.random() < 0.3,
    build: rand(0.92, 1.1),
    attrs,
    bat: emptyBatting(),
    pit: emptyPitching(),
  };
  return refreshRating(p);
}

export function assignNumbers(roster) {
  const used = new Set(roster.filter((p) => p.num).map((p) => p.num));
  for (const p of roster) {
    if (p.num && !roster.some((q) => q !== p && q.num === p.num)) continue;
    let n;
    do n = isPitcher(p) ? randInt(11, 68) : randInt(1, 59);
    while (used.has(n));
    used.add(n);
    p.num = n;
  }
}

// Roster: 9 starters, 4 more starting pitchers (5-man rotation), 4 relievers, 3 bench players.
export function makeRoster(baseQuality, style) {
  const q = () => baseQuality + rand(-10, 10);
  const roster = POSITIONS.map((pos) => makePlayer(pos, q(), style));
  for (let i = 0; i < 4; i++) roster.push(makePlayer('SP', q() - 3 - i, style));
  for (let i = 0; i < 4; i++) roster.push(makePlayer('RP', q() - 4, style));
  roster.push(makePlayer(pick(['C', '1B']), q() - 7, style), makePlayer(pick(['2B', 'SS', '3B']), q() - 7, style), makePlayer(pick(['LF', 'CF', 'RF']), q() - 7, style));
  assignNumbers(roster);
  return roster;
}

// Default lineup: best player at each position, sensible batting order.
export function autoLineup(team) {
  const roster = team.roster;
  const positions = {};
  const used = new Set();
  // Today's starter comes from the rotation when there is one.
  const rotSP = team.rotation?.length ? roster.find((p) => p.id === team.rotation[(team.rotIdx || 0) % team.rotation.length]) : null;
  if (rotSP) { positions.SP = rotSP.id; used.add(rotSP.id); }
  for (const pos of POSITIONS) {
    if (positions[pos]) continue;
    const cands = roster.filter((p) => p.pos === pos && !used.has(p.id)).sort((a, b) => b.ovr - a.ovr);
    let c = cands[0];
    if (!c) c = roster.filter((p) => !used.has(p.id) && (pos === 'SP') === isPitcher(p)).sort((a, b) => fieldScore(b, pos) - fieldScore(a, pos))[0];
    if (!c) c = roster.filter((p) => !used.has(p.id))[0];
    positions[pos] = c.id;
    used.add(c.id);
  }
  // Designated hitter: the best bat left over hits instead of the pitcher.
  const dh = roster.filter((p) => !used.has(p.id) && !isPitcher(p)).sort((a, b) => hitScore(b) - hitScore(a))[0];
  team.lineup = { positions, dh: dh?.id ?? null, order: battingOrder(team, positions, dh?.id) };
  return team.lineup;
}

// Give an older lineup (pitcher batting) a DH, who takes the pitcher's batting spot.
export function ensureDH(team) {
  const lu = team.lineup;
  if (!lu || (lu.dh != null && team.roster.some((p) => p.id === lu.dh))) return;
  const used = new Set(Object.values(lu.positions));
  const dh = team.roster.filter((p) => !used.has(p.id) && !isPitcher(p)).sort((a, b) => hitScore(b) - hitScore(a))[0];
  if (!dh) return;
  const slot = lu.order.findIndex((id) => id === lu.positions.SP || !team.roster.some((p) => p.id === id));
  if (slot < 0) return;
  lu.order[slot] = dh.id;
  lu.dh = dh.id;
}

export function fieldScore(p, pos) {
  if (pos === 'SP') return p.attrs.pitching;
  return p.attrs.fielding * 0.6 + p.attrs.arm * 0.4 + (p.pos === pos ? 20 : 0);
}

export function hitScore(p) {
  return p.attrs.contact * 0.6 + p.attrs.power * 0.4;
}

export function battingOrder(team, positions, dhId = null) {
  const ids = Object.values(positions);
  const ps = ids.map((id) => team.roster.find((p) => p.id === id));
  let sp = ps.find((p) => p.id === positions.SP);
  const hitters = ps.filter((p) => p !== sp);
  // With a DH, he bats instead of the pitcher.
  const dh = dhId != null ? team.roster.find((p) => p.id === dhId) : null;
  if (dh) { hitters.push(dh); sp = null; }
  hitters.sort((a, b) => hitScore(b) - hitScore(a));
  // Speed + contact at leadoff, best hitters 2-4, pitcher bats ninth.
  const lead = hitters.slice().sort((a, b) => (b.attrs.speed + b.attrs.contact) - (a.attrs.speed + a.attrs.contact))[0];
  const rest = hitters.filter((p) => p !== lead);
  return [lead, ...rest, sp].filter(Boolean).map((p) => p.id);
}

export const playerName = (p) => `${p.first} ${p.last}`;
export const shortName = (p) => `${p.first[0]}. ${p.last}`;

// ----- League teams -----
export const OPPONENTS = [
  {
    key: 'TIG', name: 'Tigers', city: 'Bengal Bay', abbr: 'TIG', primary: '#f47a1f', secondary: '#141414',
    logo: { shape: 'circle', icon: 'tiger' }, stadium: 'Ember Yard', motto: 'Hunt the long ball.',
    identity: 'Power hitters who swing for the fences.', style: { power: 9, contact: -3 }, quality: 64,
    uniform: { pattern: 'stripes', home: { jersey: '#ffffff', pants: '#ffffff', cap: '#141414', socks: '#f47a1f', helmet: '#141414', trim: '#f47a1f' }, away: { jersey: '#f47a1f', pants: '#d9d9d9', cap: '#141414', socks: '#141414', helmet: '#141414', trim: '#141414' } },
  },
  {
    key: 'LIO', name: 'Lions', city: 'Sunvale', abbr: 'LIO', primary: '#f5c518', secondary: '#5b2a86',
    logo: { shape: 'shield', icon: 'lion' }, stadium: 'Pride Park', motto: 'Line drives, every day.',
    identity: 'Contact hitters who rarely strike out.', style: { contact: 9, power: -4 }, quality: 63,
    uniform: { pattern: 'raglan', home: { jersey: '#fffbe8', pants: '#fffbe8', cap: '#5b2a86', socks: '#5b2a86', helmet: '#5b2a86', trim: '#f5c518' }, away: { jersey: '#5b2a86', pants: '#cfcfcf', cap: '#f5c518', socks: '#f5c518', helmet: '#f5c518', trim: '#f5c518' } },
  },
  {
    key: 'CHG', name: 'Chargers', city: 'Volt City', abbr: 'CHG', primary: '#1f6fe5', secondary: '#ffd400',
    logo: { shape: 'hexagon', icon: 'bolt' }, stadium: 'Thunderdome Field', motto: 'Run them ragged.',
    identity: 'Lightning-fast runners and rangy fielders.', style: { speed: 12, power: -5 }, quality: 62,
    uniform: { pattern: 'sash', home: { jersey: '#ffffff', pants: '#1f6fe5', cap: '#1f6fe5', socks: '#ffd400', helmet: '#1f6fe5', trim: '#ffd400' }, away: { jersey: '#1f6fe5', pants: '#ffffff', cap: '#ffd400', socks: '#1f6fe5', helmet: '#ffd400', trim: '#ffd400' } },
  },
  {
    key: 'KNI', name: 'Knights', city: 'Castle Rock', abbr: 'KNI', primary: '#1b1b1f', secondary: '#c0c4cc',
    logo: { shape: 'shield', icon: 'knight' }, stadium: 'The Citadel', motto: 'Hold the line.',
    identity: 'Elite pitching and iron defense.', style: { pitching: 9, fielding: 7, contact: -4 }, quality: 66,
    uniform: { pattern: 'pinstripe', home: { jersey: '#e9e9ec', pants: '#e9e9ec', cap: '#1b1b1f', socks: '#1b1b1f', helmet: '#1b1b1f', trim: '#1b1b1f' }, away: { jersey: '#1b1b1f', pants: '#55575e', cap: '#1b1b1f', socks: '#c0c4cc', helmet: '#1b1b1f', trim: '#c0c4cc' } },
  },
  {
    key: 'PBR', name: 'Polar Bears', city: 'Frostport', abbr: 'PBR', primary: '#f4f8ff', secondary: '#2b5d8a',
    logo: { shape: 'roundel', icon: 'bear' }, stadium: 'Glacier Grounds', motto: 'Strong arms, cold blood.',
    identity: 'Cannon arms and big sluggers.', style: { arm: 10, power: 5, speed: -6 }, quality: 61,
    uniform: { pattern: 'plain', home: { jersey: '#f4f8ff', pants: '#f4f8ff', cap: '#2b5d8a', socks: '#2b5d8a', helmet: '#2b5d8a', trim: '#2b5d8a' }, away: { jersey: '#9cc3e6', pants: '#f4f8ff', cap: '#f4f8ff', socks: '#2b5d8a', helmet: '#f4f8ff', trim: '#2b5d8a' } },
  },
  {
    key: 'RNG', name: 'Rangers', city: 'Red Mesa', abbr: 'RNG', primary: '#d2232a', secondary: '#f2e6c9',
    logo: { shape: 'star', icon: 'ranger', text: false }, stadium: 'Canyon Field', motto: 'Veterans of the frontier.',
    identity: 'Battle-tested veterans with balanced skills.', style: { contact: 3, fielding: 3, arm: 3 }, quality: 65,
    uniform: { pattern: 'stripes', home: { jersey: '#f2e6c9', pants: '#f2e6c9', cap: '#d2232a', socks: '#d2232a', helmet: '#d2232a', trim: '#d2232a' }, away: { jersey: '#d2232a', pants: '#8f8f8f', cap: '#f2e6c9', socks: '#f2e6c9', helmet: '#d2232a', trim: '#f2e6c9' } },
  },
  {
    key: 'SEA', name: 'Sea Lions', city: 'Harbor Point', abbr: 'SEA', primary: '#7a4a26', secondary: '#38c3c9',
    logo: { shape: 'circle', icon: 'wave' }, stadium: 'Tidewater Park', motto: 'Smooth as the tide.',
    identity: 'Slick gloves turn hits into outs.', style: { fielding: 11, power: -3 }, quality: 60,
    uniform: { pattern: 'raglan', home: { jersey: '#f6efe6', pants: '#f6efe6', cap: '#7a4a26', socks: '#38c3c9', helmet: '#7a4a26', trim: '#38c3c9' }, away: { jersey: '#7a4a26', pants: '#e3d7c6', cap: '#38c3c9', socks: '#7a4a26', helmet: '#38c3c9', trim: '#38c3c9' } },
  },
  {
    key: 'FOR', name: 'Foresters', city: 'Timberline', abbr: 'FOR', primary: '#1f7a3e', secondary: '#e8c66a',
    logo: { shape: 'pennant', icon: 'trees', text: false }, stadium: 'Evergreen Stadium', motto: 'Young and hungry.',
    identity: 'Young, quick, and improving every week.', style: { speed: 6, contact: 5, pitching: -3 }, quality: 59,
    uniform: { pattern: 'sash', home: { jersey: '#f3f1e6', pants: '#f3f1e6', cap: '#1f7a3e', socks: '#1f7a3e', helmet: '#1f7a3e', trim: '#e8c66a' }, away: { jersey: '#1f7a3e', pants: '#f3f1e6', cap: '#e8c66a', socks: '#e8c66a', helmet: '#1f7a3e', trim: '#e8c66a' } },
  },
];

export function makeOpponent(def) {
  const team = JSON.parse(JSON.stringify({ ...def, id: def.key }));
  team.roster = makeRoster(def.quality, def.style);
  ensurePitching(team, def.quality);
  autoLineup(team);
  return team;
}

export function makeUserTeam(cfg) {
  const team = {
    id: 'USER',
    user: true,
    name: cfg.name,
    city: cfg.city || '',
    abbr: cfg.abbr,
    primary: cfg.primary,
    secondary: cfg.secondary,
    logo: cfg.logo,
    stadium: cfg.stadium,
    identity: 'Your franchise. Your legacy.',
    uniform: cfg.uniform,
    roster: makeRoster(62, null),
    diamonds: 0,
  };
  ensurePitching(team, 62);
  autoLineup(team);
  return team;
}

export function playerValue(p) {
  // Exponential so one star player is worth more than several role players.
  return Math.pow(1.075, p.ovr - 50) * (p.age > 33 ? 0.85 : p.age < 25 ? 1.1 : 1);
}

// Code AUSTIN: +12 to every attribute (capped at 99); reversible.
export function applyBoost(team, on) {
  for (const p of team.roster) {
    if (on && !p.boost) {
      p.boost = {};
      for (const a of ATTRS) { const d = Math.min(12, 99 - p.attrs[a]); p.boost[a] = d; p.attrs[a] += d; }
    } else if (!on && p.boost) {
      for (const a of ATTRS) p.attrs[a] -= p.boost[a] || 0;
      delete p.boost;
    }
    refreshRating(p);
  }
}

// Make sure a team has a 5-man rotation and a bullpen (also migrates older saves).
export function ensurePitching(team, quality = 60) {
  const has = (id) => team.roster.some((p) => p.id === id);
  let sps = team.roster.filter((p) => p.pos === 'SP');
  while (sps.length < 5) { const p = makePlayer('SP', quality - 4); team.roster.push(p); sps.push(p); }
  let rps = team.roster.filter((p) => p.pos === 'RP');
  while (rps.length < 4) { const p = makePlayer('RP', quality - 5); team.roster.push(p); rps.push(p); }
  assignNumbers(team.roster);
  const pitchers = team.roster.filter(isPitcher);
  let rot = (team.rotation || []).filter(has);
  if (!team.rotation) rot = sps.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 5).map((p) => p.id);
  for (const p of pitchers.slice().sort((a, b) => (b.pos === 'SP') - (a.pos === 'SP') || b.ovr - a.ovr)) {
    if (rot.length >= 5) break;
    if (!rot.includes(p.id)) rot.push(p.id);
  }
  team.rotation = rot.slice(0, 5);
  team.bullpen = pitchers.filter((p) => !team.rotation.includes(p.id)).map((p) => p.id);
  team.rotIdx = (team.rotIdx || 0) % team.rotation.length;
}

// ----- Draft -----
const DRAFT_POS = ['SP', 'SP', 'RP', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
export function makeProspect(round) {
  const elite = Math.random() < [0.45, 0.32, 0.22, 0.14, 0.08][round - 1];
  const pot = Math.round(elite ? rand(80, 87.5) : rand(66 - round, 79));
  const p = makePlayer(pick(DRAFT_POS), pot - rand(5, 10));
  p.age = randInt(19, 22);
  p.pot = Math.max(pot, p.ovr + 1);
  return p;
}

// Diamonds you get for trading a player away, by overall.
export function tradeValue(p) {
  return p.ovr >= 90 ? 400 : p.ovr >= 80 ? 200 : p.ovr >= 70 ? 110 : 80;
}

// ----- Upgrade shop (prices in diamonds) -----
export const UPGRADES = {
  hitter: {
    speed: { label: 'Speed', blurb: 'Quicker baserunning', prices: { 1: 7, 2: 13, 5: 30 } },
    contact: { label: 'Contact', blurb: 'Better chance of hitting the ball', prices: { 1: 5, 2: 9, 5: 18 } },
    power: { label: 'Power', blurb: 'Hits go farther and faster', prices: { 1: 10, 2: 18, 5: 42 } },
    arm: { label: 'Arm Strength', blurb: 'Faster throws to bases', prices: { 1: 6, 2: 11, 5: 27 } },
  },
  pitcher: {
    arm: { label: 'Arm Strength', blurb: 'Throws slightly faster pitches', prices: { 1: 4, 2: 7, 5: 16, 10: 31 } },
  },
};
