// ============================================================================
// Player state, persistence, economy and a tiny event bus.
// All purchases and equipment changes go through this module so validation
// (no duplicates, no negative balances, team limits) lives in one place.
// ============================================================================
import {
  SAVE_KEY, STARTING_SNOWFLAKES, MAX_TEAM, DEFAULT_SETTINGS, DAILY_REWARDS, CODES,
  REINDEER_BY_ID, SLEIGH_BY_ID, AVATAR_BY_ID, TRAIL_BY_ID, computeSleighSpeed,
} from './data.js';

// ---- Event bus --------------------------------------------------------------
const listeners = {};
export const bus = {
  on(ev, fn) { (listeners[ev] ||= []).push(fn); return () => this.off(ev, fn); },
  off(ev, fn) { listeners[ev] = (listeners[ev] || []).filter(f => f !== fn); },
  emit(ev, data) { (listeners[ev] || []).slice().forEach(fn => { try { fn(data); } catch (e) { console.error(ev, e); } }); },
};

// ---- Default save -------------------------------------------------------------
function freshState() {
  return {
    version: 1,
    created: Date.now(),
    snowflakes: STARTING_SNOWFLAKES,
    totalEarned: 0,
    reindeer: ['rein'],
    team: ['rein', null, null, null, null, null, null, null],
    sleighs: ['classic'],
    sleigh: 'classic',
    avatars: ['default'],
    avatar: 'default',
    trails: ['snowdust'],
    trail: 'snowdust',
    daily: { lastDay: -1, next: 0 },
    minigames: { shooter: { plays: 0, best: 0 }, maze: { plays: 0, best: null }, dropper: { plays: 0, best: 0 }, race: { plays: 0, best: null, wins: 0 }, reaction: { plays: 0, best: null }, pong: { plays: 0, best: 0, wins: 0 } },
    stats: { gamesPlayed: 0 },
    settings: { ...DEFAULT_SETTINGS },
    tutorialSeen: false,
    redeemedCodes: [],
    lastPos: null,
  };
}

export let state = freshState();

// ---- Persistence ----------------------------------------------------------------
let storageOk = true;
function storageGet() {
  try { return localStorage.getItem(SAVE_KEY); } catch { storageOk = false; return null; }
}
function storageSet(v) {
  try { localStorage.setItem(SAVE_KEY, v); return true; } catch { storageOk = false; return false; }
}
export function storageAvailable() { return storageOk; }

function sanitize(s) {
  const d = freshState();
  const out = { ...d, ...s };
  out.snowflakes = Math.max(0, Math.floor(Number(out.snowflakes) || 0));
  out.totalEarned = Math.max(0, Math.floor(Number(out.totalEarned) || 0));
  const uniq = (arr, valid, base) => {
    const set = new Set(base);
    (Array.isArray(arr) ? arr : []).forEach(id => { if (valid[id]) set.add(id); });
    return [...set];
  };
  out.reindeer = uniq(s.reindeer, REINDEER_BY_ID, ['rein']);
  out.sleighs = uniq(s.sleighs, SLEIGH_BY_ID, ['classic']);
  out.avatars = uniq(s.avatars, AVATAR_BY_ID, ['default']);
  out.trails = uniq(s.trails, TRAIL_BY_ID, ['snowdust']);
  if (!out.sleighs.includes(out.sleigh)) out.sleigh = 'classic';
  if (!out.avatars.includes(out.avatar)) out.avatar = 'default';
  if (!out.trails.includes(out.trail)) out.trail = 'snowdust';
  // team: 8 slots, only owned reindeer, no duplicates
  const team = Array.isArray(s.team) ? s.team.slice(0, MAX_TEAM) : d.team;
  const seen = new Set();
  out.team = Array.from({ length: MAX_TEAM }, (_, i) => {
    const id = team[i];
    if (id && out.reindeer.includes(id) && !seen.has(id)) { seen.add(id); return id; }
    return null;
  });
  out.settings = { ...DEFAULT_SETTINGS, ...(s.settings || {}) };
  out.daily = { ...d.daily, ...(s.daily || {}) };
  // older saves counted a streak instead: the next reward is the one after the streak
  if (!Number.isInteger(s.daily?.next)) out.daily.next = Number.isInteger(out.daily.streak) && out.daily.streak > 0 ? out.daily.streak % DAILY_REWARDS.length : 0;
  delete out.daily.streak;
  out.minigames = { ...d.minigames };
  for (const k of Object.keys(d.minigames)) out.minigames[k] = { ...d.minigames[k], ...((s.minigames || {})[k] || {}) };
  // races used to record a time; now the record is the hardest level won (1–3)
  if (!(Number.isInteger(out.minigames.race.best) && out.minigames.race.best >= 1 && out.minigames.race.best <= 3)) out.minigames.race.best = null;
  out.stats = { ...d.stats, ...(s.stats || {}) };
  delete out.quests; delete out.hidden; delete out.lastPos; delete out.flownBefore;
  out.redeemedCodes = Array.isArray(s.redeemedCodes) ? s.redeemedCodes.filter(c => typeof c === 'string') : [];
  return out;
}

export function load() {
  const raw = storageGet();
  if (raw) {
    try { state = sanitize(JSON.parse(raw)); return true; }
    catch (e) { console.warn('Save corrupted, starting fresh', e); }
  }
  state = freshState();
  return false;
}

let saveTimer = null;
export function save() {
  clearTimeout(saveTimer); saveTimer = null;
  state.savedAt = Date.now();
  storageSet(JSON.stringify(state));
  bus.emit('saved');
}
// Debounced save for frequent changes (quest progress etc.)
export function saveSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(save, 1200);
}

export function resetProgress() {
  const settings = state.settings;
  state = freshState();
  state.settings = settings;
  save();
}

// ---- Currency -----------------------------------------------------------------------
export function addSnowflakes(amount, source = '') {
  amount = Math.floor(amount);
  if (!(amount > 0)) return 0;
  state.snowflakes += amount;
  state.totalEarned += amount;
  bus.emit('snowflakes', { delta: amount, source, balance: state.snowflakes });
  save();
  return amount;
}

function spend(amount) {
  amount = Math.floor(amount);
  if (amount < 0 || state.snowflakes < amount) return false;
  state.snowflakes -= amount;
  bus.emit('snowflakes', { delta: -amount, balance: state.snowflakes });
  return true;
}

// ---- Purchases --------------------------------------------------------------------
const CATALOG = {
  reindeer: { db: REINDEER_BY_ID, owned: () => state.reindeer },
  sleigh: { db: SLEIGH_BY_ID, owned: () => state.sleighs },
  avatar: { db: AVATAR_BY_ID, owned: () => state.avatars },
  trail: { db: TRAIL_BY_ID, owned: () => state.trails },
};

export function isOwned(kind, id) { return CATALOG[kind].owned().includes(id); }

/** Validate a purchase without performing it. Returns {ok, reason}. */
export function canPurchase(kind, id) {
  const cat = CATALOG[kind];
  const item = cat?.db[id];
  if (!item) return { ok: false, reason: 'Unknown item.' };
  if (cat.owned().includes(id)) return { ok: false, reason: 'You already own this.' };
  if (state.snowflakes < item.price) return { ok: false, reason: `You need ${item.price - state.snowflakes} more Snowflakes.` };
  return { ok: true, item };
}

export function purchase(kind, id) {
  const check = canPurchase(kind, id);
  if (!check.ok) { bus.emit('purchaseFailed', { kind, id, reason: check.reason }); return check; }
  if (!spend(check.item.price)) return { ok: false, reason: 'Not enough Snowflakes.' };
  CATALOG[kind].owned().push(id);
  save();
  bus.emit('purchased', { kind, id, item: check.item });
  return { ok: true, item: check.item };
}

// ---- Equipment ------------------------------------------------------------------------
export function teamIds() { return state.team.filter(Boolean); }
export function teamCount() { return teamIds().length; }
export function sleighSpeed() { return computeSleighSpeed(teamIds()); }
export function isEquipped(id) { return state.team.includes(id); }

/** Equip reindeer into a specific slot (or the first free one). */
export function equipReindeer(id, slot = -1) {
  if (!state.reindeer.includes(id)) return { ok: false, reason: 'You don\'t own this reindeer yet.' };
  const current = state.team.indexOf(id);
  if (slot < 0) {
    if (current >= 0) return { ok: false, reason: 'Already on your team.' };
    slot = state.team.indexOf(null);
    if (slot < 0) return { ok: false, reason: `Your team is full (${MAX_TEAM}/${MAX_TEAM}). Unequip a reindeer first.` };
  }
  if (slot >= MAX_TEAM) return { ok: false, reason: 'Invalid slot.' };
  if (current >= 0) state.team[current] = state.team[slot]; // swap positions
  state.team[slot] = id;
  save();
  bus.emit('teamChanged');
  return { ok: true };
}

export function unequipReindeer(id) {
  const i = state.team.indexOf(id);
  if (i < 0) return { ok: false, reason: 'Not equipped.' };
  state.team[i] = null;
  save();
  bus.emit('teamChanged');
  return { ok: true };
}

export function unequipSlot(slot) {
  if (!state.team[slot]) return { ok: false };
  state.team[slot] = null;
  save();
  bus.emit('teamChanged');
  return { ok: true };
}

export function clearTeam() { state.team = state.team.map(() => null); save(); bus.emit('teamChanged'); }

/** Fill empty slots with the fastest owned reindeer not on the team. */
export function autoFillTeam() {
  const owned = state.reindeer.filter(id => !state.team.includes(id))
    .sort((a, b) => REINDEER_BY_ID[b].speed - REINDEER_BY_ID[a].speed);
  for (let i = 0; i < MAX_TEAM && owned.length; i++) if (!state.team[i]) state.team[i] = owned.shift();
  save(); bus.emit('teamChanged');
}

export function equipItem(kind, id) {
  if (!isOwned(kind, id)) return { ok: false, reason: 'Not owned.' };
  if (kind === 'sleigh') state.sleigh = id;
  else if (kind === 'avatar') state.avatar = id;
  else if (kind === 'trail') state.trail = id;
  else return { ok: false };
  save();
  bus.emit('equipped', { kind, id });
  return { ok: true };
}

// ---- Days & daily rewards --------------------------------------------------------
export function dayNumber(t = Date.now()) {
  const d = new Date(t);
  return Math.floor((t - d.getTimezoneOffset() * 60000) / 86400000);
}

// Days you have to claim each reward after claiming the one before it
// (index = reward: Day 2 within 5 days of Day 1, Day 3 within 4 days of Day 2, ...).
// Missing a window starts the rewards over at Day 1. One claim per calendar day.
export const DAILY_WINDOWS = [0, 5, 4, 4, 4, 5, 5];

export function dailyStatus() {
  const today = dayNumber();
  const { lastDay } = state.daily;
  let next = Number.isInteger(state.daily.next) ? state.daily.next : 0;
  const claimedToday = lastDay === today;
  let expired = false;
  if (!claimedToday && next > 0 && today - lastDay > DAILY_WINDOWS[next]) { next = 0; expired = true; }
  const window = next > 0 ? DAILY_WINDOWS[next] : 0;
  const daysLeft = next > 0 ? lastDay + window - today : null;    // 0 = today is the last day
  const collected = claimedToday && next === 0 ? DAILY_REWARDS.length : next; // rewards already taken this round
  return { claimable: !claimedToday, dayIndex: next, reward: DAILY_REWARDS[next], collected, expired, window, daysLeft,
    nextWindow: DAILY_WINDOWS[next] || DAILY_WINDOWS[1] };
}

export function claimDaily() {
  const s = dailyStatus();
  if (!s.claimable) return { ok: false, reason: 'Already claimed today. Come back tomorrow!' };
  state.daily.lastDay = dayNumber();
  state.daily.next = (s.dayIndex + 1) % DAILY_REWARDS.length;
  delete state.daily.streak;
  addSnowflakes(s.reward, 'daily');
  bus.emit('dailyClaimed', s);
  return { ok: true, reward: s.reward, dayIndex: s.dayIndex };
}

// ---- Christmas Day grand prize ------------------------------------------------
export const CHRISTMAS_PRIZE = 5000;
/** Claimable all day on December 25th (player's local time), once per year. */
export function christmasStatus(now = new Date()) {
  const isChristmas = now.getMonth() === 11 && now.getDate() === 25;
  const year = now.getFullYear();
  const claimed = state.christmasYear === year;
  return { isChristmas, claimed, claimable: isChristmas && !claimed, year };
}
export function claimChristmas() {
  const c = christmasStatus();
  if (!c.isChristmas) return { ok: false, reason: 'The grand prize can only be claimed on December 25th.' };
  if (c.claimed) return { ok: false, reason: 'You already claimed this year\'s Christmas prize. Merry Christmas!' };
  state.christmasYear = c.year;
  addSnowflakes(CHRISTMAS_PRIZE, 'christmas'); // also saves
  return { ok: true, reward: CHRISTMAS_PRIZE };
}

/** Redeem a code. Codes are case-insensitive and work once per player. */
export function redeemCode(raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (!code) return { ok: false, reason: 'Type a code first.' };
  const c = CODES[code];
  if (!c) return { ok: false, reason: `“${code}” isn't a valid code.` };
  if (c.action) return { ok: true, code, action: c.action };
  if (state.redeemedCodes.includes(code)) return { ok: false, reason: `You've already redeemed ${code}.` };
  state.redeemedCodes.push(code);
  addSnowflakes(c.reward, 'code'); // also saves
  return { ok: true, code, reward: c.reward, message: c.message };
}
