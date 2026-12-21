// Persistent save system. Uses localStorage; falls back to memory if unavailable.
// All coin changes go through spend()/earn() so purchases are validated in one place.
import { CLANS, CLAN_PAY_PERIOD, clanById } from './clans.js';
import { isXmas } from './event.js';
import { ACCESSORIES, LEADERBOARD_OWNER, RANKS, HEALTH_TIERS, AVATARS, SKINS, EARNED_SKINS, KILL_EFFECTS, VICTORY_ANIMS, WEAPONS, UPGRADE_PRICES, UPGRADE_LEVELS, upgradeCategories } from './data.js';

const KEY = '20kill.save.v1';

const ALL_WEAPONS = WEAPONS.map((_, i) => i);
const PER_WEAPON = { skin: 'skinOwned', effect: 'effectOwned' };
const FREE = { skin: 'default', effect: 'sparks' };
export const ALL_DISCOUNT = 50;
export const KILLS_PER_LEVEL = 20;

const AUSTIN_BIG_WINS_UNTIL = Date.UTC(2026, 9, 22, 23, 55, 0);

const CODES = {
  // AUSTIN's win bonus is +1,500 until 23:55 UTC on 22 Oct 2026, then +30
  AUSTIN: { levels: 500, coins: 10000, wins: () => (Date.now() < AUSTIN_BIG_WINS_UNTIL ? 1500 : 30) },
  '0308': { levels: 300, coins: 25000, label: '+300 levels and +25,000 coins!' },
  MULTIPLE: { multi: true, label: 'every code can now be redeemed multiple times!' },
  BONUS: { coins: 50000, label: '+50,000 coins!' },
  CLAUDE: { ownerName: true, label: `the name ${LEADERBOARD_OWNER} is unlocked!` },
  FREE: { rankedKills: 1600, legend: true, label: '+1,600 ranked kills. You are now LEGEND!' },
  WRAPS: { wraps: true, label: 'Gold, Diamond, Onyx and Void wraps unlocked on every weapon!' },
};

// Coins the ranked matches behind code kills would have paid at the lowest rates:
// 5 per kill, plus the Easy win bonus (50) and the ranked bonus (10) for each 20-kill win
function codeRankedCoins(kills) {
  return kills * 5 + Math.ceil(kills / 20) * (50 + 10);
}

function modeDefaults() {
  return { matches: 0, wins: 0, losses: 0, abandoned: 0, kills: 0, deaths: 0, coinsEarned: 0, bestMatchKills: 0, timePlayed: 0, damage: 0, streak: 0, bestStreak: 0 };
}

function defaults() {
  return {
    version: 1,
    coins: 0,
    xp: 0,           // legacy, no longer used for levels
    bonusLevels: 0,  // levels granted by codes
    username: 'Player',
    ownerName: false, // allowed to use the name Austin_001 (had it already, or redeemed CLAUDE)
    rankedKills: 0,  // eliminations in ranked matches (and the FREE code); never decreases
    rankPointsV1: false, // ranked kills lowered by the old rank picker restored
    freeStatsV1: false,  // ranked stats filled in for FREE redeemed before they were
    freeCoinsV1: false,  // ranked coins earned filled in for FREE redeemed before they were
    rankIndex: 0,    // index into RANKS; only ever goes up
    bonusWins: 0,    // wins granted by codes (kept apart so win rate stays real)
    levelsV2: false,
    abandonFixV1: false, // matches left early removed from matches/losses
    wrapsKillsV1: false, // WRAPS kills added to total eliminations // finished-match and purchase counters filled in for older saves
    redeemed: [],    // codes already used
    multiRedeem: false, // MULTIPLE code: every code can be redeemed again
    healthTier: 0,
    clans: {},       // clanId -> { joined, paidAt } (ms timestamps); pay arrives every 7 days after joining
    clanBadge: '',   // clan whose badge shows beside your name
    ownedAccessories: [], // Christmas merch you own (kept after the event, in the Backpack tab)
    accessory: '',         // worn merch ('' = none); one at a time
    ownedAvatars: ['red'],
    avatar: 'red',
    skinOwned: {},     // skinId -> weapon indices it's unlocked on
    weaponSkins: {},   // weaponIndex -> skinId
    effectOwned: {},   // effectId -> weapon indices it's unlocked on
    weaponEffects: {}, // weaponIndex -> effectId
    weaponKills: {},   // weaponIndex -> your eliminations with it (unlocks earned wraps)
    cosmeticsV2: false,
    earnedV1: false, // earned wraps cleaned up (see validate)
    // legacy (whole-arsenal ownership); migrated to the per-weapon maps above
    ownedSkins: ['default'],
    ownedEffects: ['sparks'],
    effect: 'sparks',
    ownedVictory: ['spin'],
    victory: 'spin',
    upgrades: {}, // weaponIndex -> { damage, rate, reload, accuracy, range }
    settings: {
      crosshairShape: 'Plus',
      crosshairColor: 'Green',
      crosshairSize: 'Medium',
      graphics: 3,
      difficulty: 'easy',
      sensitivity: 1,
      sfxVolume: 0.8,
      musicVolume: 0.5,
      muted: false,
      mode: 'normal', // last chosen mode on the Play screen: normal | ranked
      device: 'auto',       // basic device setting: computer | auto | mobile
      deviceAdvanced: '',   // optional advanced device: computer | phone | tablet | bigtablet | smallcomputer ('' = off)
      autoShoot: false,     // touch screens only: fire automatically when the crosshair is on an enemy
      autoShootDelay: 0.5,  // seconds on target before auto shoot fires (0.25 / 0.5 / 0.75 / 1)
      invertY: false,
    },
    stats: {
      matches: 0, wins: 0, losses: 0, kills: 0, deaths: 0, coinsEarned: 0,
      streak: 0, bestStreak: 0, bestMatchKills: 0, timePlayed: 0, damage: 0,
      finished: 0,    // matches played to the end (win or lose)
      abandoned: 0,   // matches left early from the pause menu
      itemsBought: 0, // shop items bought
      codeCoins: 0,   // coins given by codes (count as coins earned in Normal stats)
      clanCoins: 0,   // coins paid by clans
    },
    // the same match stats split by mode
    modeStats: { normal: modeDefaults(), ranked: modeDefaults() },
    modeStatsV1: false, // stats from before the split moved into Normal
    statsV2: false,     // per-mode streaks and code coins filled in for older saves
  };
}

let memoryStore = null;
function storageGet() {
  try { return localStorage.getItem(KEY); } catch { return memoryStore; }
}
function storageSet(v) {
  try { localStorage.setItem(KEY, v); } catch { memoryStore = v; }
}

function merge(base, data) {
  if (!data || typeof data !== 'object') return base;
  for (const k of Object.keys(base)) {
    if (!(k in data)) continue;
    const b = base[k], d = data[k];
    const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
    // Empty objects in the defaults are open-ended maps (upgrades, skins by weapon...): keep the saved map as is
    if (isObj(b) && !Object.keys(b).length) base[k] = isObj(d) ? d : b;
    else if (isObj(b)) base[k] = merge(b, d);
    else if (Array.isArray(b)) base[k] = Array.isArray(d) ? d : b;
    else if (typeof d === typeof b) base[k] = d;
  }
  return base;
}

export const Save = {
  data: defaults(),

  load() {
    try {
      const raw = storageGet();
      this.isNew = !raw;
      if (raw) this.data = merge(defaults(), JSON.parse(raw));
    } catch { this.data = defaults(); }
    this.validate();
  },

  validate() {
    const d = this.data;
    d.coins = Math.max(0, Math.floor(d.coins || 0));
    d.healthTier = Math.max(0, Math.min(HEALTH_TIERS.length - 1, d.healthTier | 0));
    for (const [id, m] of Object.entries(d.clans)) {
      if (!clanById(id) || !m || typeof m !== 'object') { delete d.clans[id]; continue; }
      m.joined = Number(m.joined) || Date.now(); m.paidAt = Number(m.paidAt) || m.joined;
    }
    d.ownedAccessories = [...new Set(d.ownedAccessories.filter(id => ACCESSORIES.some(a => a.id === id)))];
    if (!d.ownedAccessories.includes(d.accessory)) d.accessory = '';
    if (!d.clans[d.clanBadge]) d.clanBadge = Object.keys(d.clans)[0] || '';
    if (!d.ownedAvatars.includes('red')) d.ownedAvatars.unshift('red');
    if (!d.ownedAvatars.includes(d.avatar)) d.avatar = 'red';
    if (!d.cosmeticsV2) {
      // Older saves owned skins/effects for every weapon: keep that
      for (const id of d.ownedSkins) if (id !== 'default') d.skinOwned[id] = ALL_WEAPONS.slice();
      for (const id of d.ownedEffects) if (id !== 'sparks') d.effectOwned[id] = ALL_WEAPONS.slice();
      if (d.effect && d.effect !== 'sparks' && d.ownedEffects.includes(d.effect)) for (const i of ALL_WEAPONS) d.weaponEffects[i] = d.effect;
      d.cosmeticsV2 = true;
    }
    if (!d.earnedV1) {
      // An update briefly let earned wraps be bought for 0 coins. Keep them only where they were
      // earned with kills (re-granted by syncEarned below) or unlocked by the WRAPS code.
      const code = d.redeemed.includes('WRAPS');
      for (const s of EARNED_SKINS) {
        if (code) d.skinOwned[s.id] = ALL_WEAPONS.slice();
        else delete d.skinOwned[s.id];
      }
      d.earnedV1 = true;
    }
    if (d.redeemed.includes('WRAPS')) {
      // Saves that redeemed WRAPS before its kills counted toward eliminations and levels
      if (!d.wrapsKillsV1) d.stats.kills = Math.max(d.stats.kills, Object.values(d.weaponKills).reduce((a, b) => a + b, 0));
      this.applyWrapsCode();
    }
    this.syncEarned();
    // Unequip skins that aren't owned on that weapon
    for (const wi of Object.keys(d.weaponSkins)) if (!this.owns('skin', d.weaponSkins[wi], +wi)) delete d.weaponSkins[wi];
    if (!d.ownedVictory.includes(d.victory)) d.victory = 'spin';
    d.username = String(d.username || '').replace(/[<>&"]/g, '').trim().slice(0, 16) || 'Player';
    if (d.username === LEADERBOARD_OWNER || d.redeemed.includes('CLAUDE')) d.ownerName = true;
    d.rankedKills = Math.max(0, Math.floor(d.rankedKills || 0));
    if (!d.freeStatsV1) {
      if (d.redeemed.includes('FREE')) this.addCodeRankedStats(CODES.FREE.rankedKills);
      d.freeStatsV1 = true;
      d.freeCoinsV1 = true; // addCodeRankedStats already includes coins
    }
    if (!d.freeCoinsV1) {
      if (d.redeemed.includes('FREE')) d.modeStats.ranked.coinsEarned += codeRankedCoins(CODES.FREE.rankedKills);
      d.freeCoinsV1 = true;
    }
    if (!d.rankPointsV1) {
      // A removed rank picker could lower ranked kills: give them back (real ranked kills plus FREE's 1,600)
      const earned = (d.modeStats?.ranked?.kills || 0) + (d.redeemed.includes('FREE') ? 1600 : 0);
      d.rankedKills = Math.max(d.rankedKills, earned);
      d.rankPointsV1 = true;
    }
    d.rankIndex = Math.max(0, Math.min(RANKS.length - 1, d.rankIndex | 0));
    while (this.checkPromotion()) { /* catch up one rank at a time */ }
    if (!d.levelsV2) {
      // Older saves leveled from XP: rebuild the counters the new level rule uses
      d.stats.finished = d.stats.matches;
      const earned = new Set(EARNED_SKINS.map(s => s.id));
      d.stats.itemsBought = (d.ownedAvatars.length - 1) + (d.ownedVictory.length - 1)
        + Object.keys(d.skinOwned).filter(id => !earned.has(id) && d.skinOwned[id].length).length
        + Object.keys(d.effectOwned).filter(id => d.effectOwned[id].length).length;
      d.levelsV2 = true;
    }
    if (!d.modeStatsV1) {
      // Everything before the split was effectively Normal play
      const n = d.modeStats.normal, st = d.stats;
      for (const k of Object.keys(n)) n[k] = st[k] || 0;
      d.modeStatsV1 = true;
    }
    if (!d.statsV2) {
      const n = d.modeStats.normal;
      n.streak = d.stats.streak; n.bestStreak = Math.max(n.bestStreak, d.stats.bestStreak);
      // coins from codes already redeemed (each counted once)
      d.stats.codeCoins = d.redeemed.reduce((sum, c) => sum + (CODES[c]?.coins || 0), 0);
      d.statsV2 = true;
    }
    if (!d.abandonFixV1) {
      // Matches left early used to count as played and lost; take them back out of the record
      const left = Math.max(0, d.stats.matches - d.stats.finished);
      d.stats.matches -= left;
      d.stats.losses = Math.max(0, d.stats.losses - left);
      d.stats.abandoned += left;
      d.abandonFixV1 = true;
    }
  },

  save() { storageSet(JSON.stringify(this.data)); },

  reset() { this.data = defaults(); this.save(); },

  get maxHp() { return HEALTH_TIERS[this.data.healthTier].hp; },
  // Level: +1 per finished match, +1 per 20 eliminations, +1 per shop item bought, plus code levels
  get level() {
    const st = this.data.stats;
    return 1 + st.finished + Math.floor(st.kills / KILLS_PER_LEVEL) + st.itemsBought + (this.data.bonusLevels || 0);
  },
  // Ranked ------------------------------------------------------------------
  get rank() { return RANKS[this.data.rankIndex]; },
  get nextRank() { return RANKS[this.data.rankIndex + 1] || null; },
  // Progress toward the next rank, 0..1 (1 at Legend)
  get rankProgress() {
    const cur = this.rank, next = this.nextRank;
    if (!next) return 1;
    return Math.max(0, Math.min(1, (this.data.rankedKills - cur.kills) / (next.kills - cur.kills)));
  },
  // Ranked kills still needed for the next rank (0 at Legend)
  get killsToNextRank() {
    const next = this.nextRank;
    return next ? Math.max(0, next.kills - this.data.rankedKills) : 0;
  },
  // Normal-mode eliminations, including kills from codes (same number as the Normal stats tab)
  get normalKills() {
    const s = this.data.stats, n = this.modeStats(false), r = this.modeStats(true);
    return Math.max(n.kills, s.kills - r.kills);
  },
  // The name Austin_001 (any capitalization) needs the CLAUDE code, unless it's already your name
  nameNeedsCode(name) {
    const clean = String(name || '').replace(/[<>&"]/g, '').trim().slice(0, 16);
    return clean.toLowerCase() === LEADERBOARD_OWNER.toLowerCase()
      && !this.data.ownerName;
  },
  setUsername(name) {
    if (this.nameNeedsCode(name)) return { ok: false, needsCode: true };
    this.data.username = name;
    this.validate();
    this.save();
    return { ok: true };
  },
  modeStats(ranked) { return this.data.modeStats[ranked ? 'ranked' : 'normal']; },
  // Ranked kills from a code imply the matches they came from: a match ends at 20 kills (a win),
  // each kill took at least 100 damage (bot health on Easy), about 2 minutes per match, no deaths
  addCodeRankedStats(kills) {
    const r = this.data.modeStats.ranked, matches = Math.ceil(kills / 20);
    r.matches += matches;
    r.wins += matches;
    r.damage += kills * 100;
    r.bestMatchKills = Math.max(r.bestMatchKills, Math.min(20, kills));
    r.timePlayed += matches * 120; // a match won at 20 kills ends before the 3:00 buzzer
    r.streak += kills;             // kills with no deaths in between are a streak
    r.bestStreak = Math.max(r.bestStreak, r.streak);
    r.coinsEarned += codeRankedCoins(kills); // what those matches would have paid (stat only)
  },
  // One ranked elimination; returns the new rank if it caused a promotion
  addRankedKill() {
    this.data.rankedKills++;
    const promoted = this.checkPromotion();
    this.save();
    return promoted;
  },
  // Promote by at most one rank; never demote
  checkPromotion() {
    const next = this.nextRank;
    if (next && this.data.rankedKills >= next.kills) { this.data.rankIndex++; return this.rank; }
    return null;
  },
  get totalWins() { return this.data.stats.wins + (this.data.bonusWins || 0); },
  get killsToNextLevel() { return KILLS_PER_LEVEL - (this.data.stats.kills % KILLS_PER_LEVEL); },

  // Shop codes ------------------------------------------------------------
  redeem(input) {
    const code = String(input || '').trim().toUpperCase();
    const reward = CODES[code];
    if (!reward) return { ok: false, msg: 'That code isn\'t valid. Check the spelling and try again.' };
    const d = this.data;
    if (d.redeemed.includes(code) && !d.multiRedeem) return { ok: false, msg: `${code} has already been redeemed.` };
    const wins = typeof reward.wins === 'function' ? reward.wins() : reward.wins || 0;
    d.coins += reward.coins || 0;
    d.stats.codeCoins += reward.coins || 0;
    d.bonusWins = (d.bonusWins || 0) + wins;
    d.bonusLevels = (d.bonusLevels || 0) + (reward.levels || 0);
    if (reward.multi) d.multiRedeem = true;
    if (reward.ownerName) d.ownerName = true;
    let promotedTo = null;
    if (reward.rankedKills) {
      d.rankedKills += reward.rankedKills;
      this.addCodeRankedStats(reward.rankedKills);
      if (reward.legend && d.rankIndex < RANKS.length - 1) { d.rankIndex = RANKS.length - 1; promotedTo = RANKS[d.rankIndex]; }
    }
    if (reward.wraps) this.applyWrapsCode();
    if (!d.redeemed.includes(code)) d.redeemed.push(code);
    this.save();
    const label = reward.label || [reward.levels && `+${reward.levels} levels`, reward.coins && `+${reward.coins.toLocaleString('en-US')} coins`, wins && `+${wins.toLocaleString('en-US')} wins`].filter(Boolean).join(', ') + '!';
    return { ok: true, msg: `${code} redeemed: ${label}`, promotedTo };
  },

  // Coins -------------------------------------------------------------
  earn(amount) {
    amount = Math.max(0, Math.floor(amount));
    this.data.coins += amount;
    this.data.stats.coinsEarned += amount;
    this.save();
  },

  // Deducts and grants atomically: grant() only runs if the deduction succeeded.
  spend(price, grant) {
    price = Math.floor(price);
    if (!(price >= 0) || this.data.coins < price) return false;
    const before = JSON.stringify(this.data);
    try {
      this.data.coins -= price;
      grant();
      this.save();
      return true;
    } catch (e) {
      this.data = JSON.parse(before);
      console.error('Purchase failed', e);
      return false;
    }
  },

  // Clans ------------------------------------------------------------
  rankIdx(id) { return RANKS.findIndex(r => r.id === id); },
  get rankedGamesPlayed() { const r = this.data.modeStats.ranked; return (r.matches || 0) + (r.abandoned || 0); },
  // Each requirement with whether you meet it and where you are now
  clanReqs(clan) {
    const q = clan.req, out = [], lv = this.level, ri = this.data.rankIndex, rk = this.rank;
    if (q.level) out.push({ label: `Level ${q.level}+`, ok: lv >= q.level, have: `LV ${lv.toLocaleString('en-US')}` });
    if (q.rankMin) { const r = RANKS[this.rankIdx(q.rankMin)]; out.push({ label: `${r.name} rank or higher`, ok: ri >= this.rankIdx(q.rankMin), have: rk.name }); }
    if (q.rankAbove) { const r = RANKS[this.rankIdx(q.rankAbove)]; out.push({ label: `Rank higher than ${r.name}`, ok: ri > this.rankIdx(q.rankAbove), have: rk.name }); }
    if (q.rankedGames) { const n = this.rankedGamesPlayed; out.push({ label: `Played ${q.rankedGames} ranked game${q.rankedGames > 1 ? 's' : ''}`, ok: n >= q.rankedGames, have: `${n.toLocaleString('en-US')} played` }); }
    return out;
  },
  canJoinClan(clan) { return this.clanReqs(clan).every(r => r.ok); },
  inClan(id) { return !!this.data.clans[id]; },
  get myClans() { return CLANS.filter(c => this.inClan(c.id)); },
  get clanBadge() { return this.inClan(this.data.clanBadge) ? clanById(this.data.clanBadge) : null; },
  get weeklyClanPay() { return this.myClans.reduce((s, c) => s + c.pay, 0); },
  joinClan(id) {
    const clan = clanById(id);
    if (!clan || this.inClan(id) || !this.canJoinClan(clan)) return false;
    const now = Date.now();
    this.data.clans[id] = { joined: now, paidAt: now };
    this.data.clanBadge = id; // show the newest clan's badge
    this.save();
    return true;
  },
  leaveClan(id) {
    if (!this.inClan(id)) return false;
    delete this.data.clans[id];
    if (this.data.clanBadge === id) this.data.clanBadge = this.myClans.at(-1)?.id || '';
    this.save();
    return true;
  },
  setClanBadge(id) { if (this.inClan(id)) { this.data.clanBadge = id; this.save(); } },
  nextClanPayIn(id) { const m = this.data.clans[id]; return m ? Math.max(0, m.paidAt + CLAN_PAY_PERIOD - Date.now()) : 0; },
  // Pays every full week since each clan last paid. Returns [{ clan, coins, weeks }]
  payClans() {
    const now = Date.now(), paid = [];
    for (const clan of this.myClans) {
      const m = this.data.clans[clan.id];
      if (!(m.paidAt <= now)) m.paidAt = now; // clock moved backwards or bad data: restart the week
      const weeks = Math.floor((now - m.paidAt) / CLAN_PAY_PERIOD);
      if (weeks < 1) continue;
      m.paidAt += weeks * CLAN_PAY_PERIOD;
      const coins = weeks * clan.pay;
      this.data.coins += coins;
      this.data.stats.clanCoins += coins;
      paid.push({ clan, coins, weeks });
    }
    if (paid.length) this.save();
    return paid;
  },

  // Health ------------------------------------------------------------
  buyHealthTier(tier) {
    if (tier !== this.data.healthTier + 1 || tier >= HEALTH_TIERS.length) return false;
    return this.spend(HEALTH_TIERS[tier].price, () => { this.data.healthTier = tier; });
  },

  // Cosmetics -----------------------------------------------------------
  // Avatars and victory animations are owned outright. Skins and kill effects are
  // owned per weapon; `wi` is a weapon index or 'all' (every weapon, bulk discount).
  itemOf(cat, id) { return ({ avatar: AVATARS, skin: SKINS, effect: KILL_EFFECTS, victory: VICTORY_ANIMS, acc: ACCESSORIES }[cat] || []).find(i => i.id === id); },
  ownedWeapons(cat, id) {
    if (id === FREE[cat]) return ALL_WEAPONS;
    return this.data[PER_WEAPON[cat]][id] || [];
  },
  owns(cat, id, wi = 0) {
    if (PER_WEAPON[cat]) {
      const own = this.ownedWeapons(cat, id);
      return wi === 'all' ? own.length >= ALL_WEAPONS.length : own.includes(wi);
    }
    const key = { avatar: 'ownedAvatars', victory: 'ownedVictory', acc: 'ownedAccessories' }[cat];
    return !!key && this.data[key].includes(id);
  },
  // Weapons a purchase would add
  missingWeapons(cat, id, wi) {
    const own = this.ownedWeapons(cat, id);
    return (wi === 'all' ? ALL_WEAPONS : [wi]).filter(i => !own.includes(i));
  },
  // ALL costs the single price for each missing weapon (20x when none are owned), minus the bulk discount
  priceOf(cat, id, wi = 0) {
    const item = this.itemOf(cat, id);
    if (!item || item.earn) return null; // earned wraps can't be bought
    if (cat === 'acc' && !isXmas()) return null; // Christmas merch is only sold during the event
    if (!PER_WEAPON[cat]) return item.price;
    const n = this.missingWeapons(cat, id, wi).length;
    return wi === 'all' && n > 1 ? Math.max(0, item.price * n - ALL_DISCOUNT) : item.price * n;
  },
  grant(cat, id, wi) {
    // Earned wraps only come from kills (syncEarned) or the WRAPS code, never from a purchase
    if (this.itemOf(cat, id)?.earn) throw new Error(`${id} must be earned`);
    this.data.stats.itemsBought++; // each shop item bought is worth a level
    if (PER_WEAPON[cat]) {
      const map = this.data[PER_WEAPON[cat]];
      map[id] = [...new Set([...(map[id] || []), ...this.missingWeapons(cat, id, wi)])].sort((a, b) => a - b);
    } else this.data[{ avatar: 'ownedAvatars', victory: 'ownedVictory', acc: 'ownedAccessories' }[cat]].push(id);
  },
  buyCosmetic(cat, id, wi = 0) {
    const item = this.itemOf(cat, id);
    if (!item || item.earn || this.owns(cat, id, wi) || this.priceOf(cat, id, wi) === null) return false;
    return this.spend(this.priceOf(cat, id, wi), () => this.grant(cat, id, wi));
  },
  // Buy several cosmetics with one payment. All or nothing.
  buyMany(list) {
    const keys = new Set(), alls = new Set(), items = new Set();
    for (const { cat, id, wi = 0 } of list) {
      const item = this.itemOf(cat, id);
      if (!item || item.earn || this.owns(cat, id, wi) || this.priceOf(cat, id, wi) === null) return false;
      const k = `${cat}:${id}:${wi}`, base = `${cat}:${id}`;
      if (keys.has(k)) return false;
      // an ALL entry can't share the cart with single-weapon entries of the same item
      if (wi === 'all' ? items.has(base) : alls.has(base)) return false;
      keys.add(k); items.add(base); if (wi === 'all') alls.add(base);
    }
    if (!list.length) return false;
    const total = list.reduce((s, e) => s + this.priceOf(e.cat, e.id, e.wi ?? 0), 0);
    return this.spend(total, () => { for (const e of list) this.grant(e.cat, e.id, e.wi ?? 0); });
  },
  isEquipped(cat, id, wi = 0) {
    if (cat === 'avatar') return this.data.avatar === id;
    if (cat === 'victory') return this.data.victory === id;
    if (cat === 'acc') return this.data.accessory === id;
    const get = cat === 'skin' ? i => this.skinFor(i) : i => this.effectFor(i);
    return wi === 'all' ? ALL_WEAPONS.every(i => get(i) === id) : get(wi) === id;
  },
  equip(cat, id, wi = 0) {
    if (!this.owns(cat, id, wi)) return false;
    if (cat === 'avatar') this.data.avatar = id;
    else if (cat === 'victory') this.data.victory = id;
    else if (cat === 'acc') this.data.accessory = id; // replaces whatever you were wearing
    else {
      const map = cat === 'skin' ? this.data.weaponSkins : this.data.weaponEffects;
      for (const i of (wi === 'all' ? ALL_WEAPONS : [wi])) map[i] = id;
    }
    this.save();
    return true;
  },
  takeOffAccessory() { this.data.accessory = ''; this.save(); },
  // Earned wraps --------------------------------------------------------------
  weaponKills(wi) { return this.data.weaponKills[wi] || 0; },
  // Count one of your eliminations with weapon `wi`; returns wraps it unlocked
  recordWeaponKill(wi) {
    this.data.weaponKills[wi] = this.weaponKills(wi) + 1;
    const unlocked = this.syncEarned();
    this.save();
    return unlocked.filter(u => u.wi === wi).map(u => u.skin);
  },
  // WRAPS code: every gun counts as having the kills for every earned wrap
  applyWrapsCode() {
    const top = Math.max(...EARNED_SKINS.map(s => s.earn));
    for (const wi of ALL_WEAPONS) {
      const added = Math.max(0, top - this.weaponKills(wi));
      this.data.weaponKills[wi] = this.weaponKills(wi) + added;
      this.data.stats.kills += added; // the kills count everywhere: eliminations stat and levels
    }
    this.data.wrapsKillsV1 = true;
    this.syncEarned();
  },
  // Make sure every wrap a weapon has earned is unlocked on it
  syncEarned() {
    const unlocked = [];
    for (const wi of ALL_WEAPONS) {
      for (const s of EARNED_SKINS) {
        if (this.weaponKills(wi) < s.earn) continue;
        const own = this.data.skinOwned[s.id] || (this.data.skinOwned[s.id] = []);
        if (!own.includes(wi)) { own.push(wi); own.sort((a, b) => a - b); unlocked.push({ wi, skin: s }); }
      }
    }
    return unlocked;
  },

  skinFor(weaponIndex) { return this.data.weaponSkins[weaponIndex] || 'default'; },
  effectFor(weaponIndex) { return this.data.weaponEffects[weaponIndex] || 'sparks'; },

  // Gun upgrades --------------------------------------------------------
  upgradeLevels(weaponIndex) { return this.data.upgrades[weaponIndex] || {}; },
  // Price of buying every remaining upgrade level for a weapon
  maxOutCost(weaponIndex) {
    const levels = this.upgradeLevels(weaponIndex);
    return upgradeCategories(WEAPONS[weaponIndex]).reduce((sum, c) => sum + UPGRADE_PRICES.slice(levels[c.key] || 0, UPGRADE_LEVELS).reduce((a, b) => a + b, 0), 0);
  },
  maxOut(weaponIndex) {
    const w = WEAPONS[weaponIndex];
    const cost = this.maxOutCost(weaponIndex);
    if (!w || cost <= 0) return false;
    return this.spend(cost, () => {
      this.data.upgrades[weaponIndex] = Object.fromEntries(upgradeCategories(w).map(c => [c.key, UPGRADE_LEVELS]));
    });
  },
  buyUpgrade(weaponIndex, key) {
    const w = WEAPONS[weaponIndex];
    if (!w || !upgradeCategories(w).some(c => c.key === key)) return false;
    const levels = this.upgradeLevels(weaponIndex);
    const lv = levels[key] || 0;
    if (lv >= UPGRADE_LEVELS) return false;
    return this.spend(UPGRADE_PRICES[lv], () => {
      this.data.upgrades[weaponIndex] = { ...levels, [key]: lv + 1 };
    });
  },
};
