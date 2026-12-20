// Persistent player progress (coins, unlocks, equipment, stats, settings) in localStorage.

const KEY = 'racketLegends.save.v1';

function defaults() {
  return {
    coins: 250,
    name: 'Player',
    ownedRackets: ['classic'],
    ownedSkins: ['rookie'],
    redeemedCodes: [],
    perks: { powerBoost: false },
    racket: 'classic',
    skin: 'rookie',
    stats: {
      matches: 0, wins: 0, losses: 0,
      pointsWon: 0, pointsLost: 0, aces: 0, winners: 0, smashes: 0,
      powerMoves: 0, longestRally: 0, coinsEarned: 0,
      modeWins: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    },
    settings: {
      sound: true, sfxVol: 0.8, musicVol: 0.45,
      quality: 'high', shadows: true,
      camera: 'broadcast', shake: true,
      aids: true, autoSwing: false, touchControls: 'auto',
      mode: 1, difficulty: 'normal', matchLength: 'quick',
    },
  };
}

function merge(base, extra) {
  if (!extra || typeof extra !== 'object') return base;
  for (const k of Object.keys(base)) {
    if (!(k in extra)) continue;
    const b = base[k], e = extra[k];
    if (b && typeof b === 'object' && !Array.isArray(b)) base[k] = merge(b, e);
    else if (Array.isArray(b)) base[k] = Array.isArray(e) ? e : b;
    else if (typeof e === typeof b) base[k] = e;
  }
  return base;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return merge(defaults(), JSON.parse(raw));
  } catch (e) { /* storage unavailable or corrupt: start fresh */ }
  return defaults();
}

export const save = load();

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
}

export function resetSave() {
  const fresh = defaults();
  for (const k of Object.keys(save)) delete save[k];
  Object.assign(save, fresh);
  persist();
}
