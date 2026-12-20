// Persistent save data (localStorage) + a trustworthy clock.
import { SKINS, ABILITIES, STAGES, CHECKPOINTS_PER_STAGE, CHECKPOINT_REWARD, LIMITED_DEADLINES, CODES, UNLIMITED_CODE, CHRISTMAS_EVENT_END } from './config.js';

const KEY = 'funparkour.save.v1';

function defaults() {
  return {
    v: 1,
    coins: 0,
    unlocked: 1,              // highest stage the player may select
    completed: [],            // stage ids completed at least once
    stageProgress: {},        // stageId -> last checkpoint index reached (0..10) for the run in progress
    skinsOwned: ['classic'],
    skin: 'classic',
    abilitiesOwned: [],
    equipped: { jump: null, speed: null, flight: false },
    cpRewards: {},            // "stage-cp" -> true  (one-time checkpoint coins)
    stageBonuses: {},         // stageId -> true      (one-time completion bonus)
    bestTimes: {},            // stageId -> seconds
    redeemedCodes: {},        // CODE -> true
    unlimitedCodes: false,    // set by the MULTIPLE code: codes can be reused
    muted: false,
    music: true,
    lastTrustedTime: 0,       // latest time confirmed by a server clock
  };
}

function storageAvailable() {
  try {
    const k = '__fp_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch (e) {
    return false;
  }
}

export const Save = {
  data: defaults(),
  persistent: storageAvailable(),

  load() {
    if (!this.persistent) return;
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      this.data = sanitize(Object.assign(defaults(), d));
    } catch (e) {
      console.warn('Save data unreadable, starting fresh', e);
      this.data = defaults();
    }
  },

  write() {
    if (!this.persistent) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (e) {
      console.warn('Could not save', e);
    }
  },

  reset() {
    const keep = { muted: this.data.muted, music: this.data.music, lastTrustedTime: this.data.lastTrustedTime };
    this.data = Object.assign(defaults(), keep);
    this.write();
  },

  // ── Economy ──────────────────────────────────────────────
  /** Award checkpoint coins once. Returns coins awarded (0 if already claimed). */
  claimCheckpoint(stage, cp) {
    const k = `${stage}-${cp}`;
    if (this.data.cpRewards[k]) return 0;
    this.data.cpRewards[k] = true;
    this.data.coins += CHECKPOINT_REWARD;
    this.write();
    return CHECKPOINT_REWARD;
  },

  /** Award the stage completion bonus once. Returns coins awarded. */
  claimStageBonus(stage) {
    if (this.data.stageBonuses[stage]) return 0;
    const s = STAGES.find((x) => x.id === stage);
    this.data.stageBonuses[stage] = true;
    this.data.coins += s.bonus;
    this.write();
    return s.bonus;
  },

  spend(amount) {
    if (!Number.isFinite(amount) || amount < 0) return false;
    if (this.data.coins < amount) return false;
    this.data.coins -= amount;
    return true;
  },

  /** Redeem a code once. Returns { ok, coins, reason }. */
  redeemCode(raw) {
    const code = String(raw || '').trim().toUpperCase();
    if (!code) return { ok: false, reason: 'empty' };
    if (code === UNLIMITED_CODE) {
      if (this.data.unlimitedCodes) return { ok: false, reason: 'multiple-active' };
      this.data.unlimitedCodes = true;
      this.write();
      return { ok: true, coins: 0, code, unlimited: true };
    }
    if (!Object.prototype.hasOwnProperty.call(CODES, code)) return { ok: false, reason: 'invalid' };
    if (this.data.redeemedCodes[code] && !this.data.unlimitedCodes) return { ok: false, reason: 'used' };
    this.data.redeemedCodes[code] = true;
    this.data.coins += CODES[code];
    this.write();
    return { ok: true, coins: CODES[code], code };
  },

  // ── Progress ─────────────────────────────────────────────
  setCheckpoint(stage, cp) {
    const cur = this.data.stageProgress[stage] || 0;
    if (cp > cur) {
      this.data.stageProgress[stage] = cp;
      this.write();
    }
  },
  clearStageProgress(stage) {
    delete this.data.stageProgress[stage];
    this.write();
  },
  completeStage(stage, time) {
    if (!this.data.completed.includes(stage)) this.data.completed.push(stage);
    this.data.unlocked = Math.max(this.data.unlocked, Math.min(STAGES.length, stage + 1));
    const best = this.data.bestTimes[stage];
    if (!best || time < best) this.data.bestTimes[stage] = time;
    delete this.data.stageProgress[stage];
    this.write();
  },
};

function sanitize(d) {
  const skinIds = new Set(SKINS.map((s) => s.id));
  const abIds = new Set(ABILITIES.map((a) => a.id));
  d.coins = Math.max(0, Math.floor(Number(d.coins) || 0));
  d.redeemedCodes = d.redeemedCodes && typeof d.redeemedCodes === 'object' ? d.redeemedCodes : {};
  d.unlimitedCodes = d.unlimitedCodes === true;
  d.unlocked = Math.min(STAGES.length, Math.max(1, Math.floor(Number(d.unlocked) || 1)));
  d.completed = Array.isArray(d.completed) ? d.completed.filter((n) => n >= 1 && n <= STAGES.length) : [];
  d.skinsOwned = Array.from(new Set(['classic', ...(d.skinsOwned || []).filter((s) => skinIds.has(s))]));
  if (!d.skinsOwned.includes(d.skin)) d.skin = 'classic';
  d.abilitiesOwned = Array.from(new Set((d.abilitiesOwned || []).filter((a) => abIds.has(a))));
  const eq = Object.assign({ jump: null, speed: null, flight: false }, d.equipped || {});
  if (eq.jump && !d.abilitiesOwned.includes(eq.jump)) eq.jump = null;
  if (eq.speed && !d.abilitiesOwned.includes(eq.speed)) eq.speed = null;
  eq.flight = !!eq.flight && d.abilitiesOwned.includes('flight');
  d.equipped = eq;
  for (const k of Object.keys(d.stageProgress || {})) {
    const v = d.stageProgress[k];
    if (!(v >= 1 && v < CHECKPOINTS_PER_STAGE)) delete d.stageProgress[k];
  }
  return d;
}

// ── Clock ─────────────────────────────────────────────────────
// Prefers the web server's clock (HTTP Date header) over the device clock,
// and never lets time run backwards past the last server-confirmed time,
// so setting the device clock back cannot bring limited skins back.
export const GameClock = {
  offset: 0,
  source: 'device',

  async sync() {
    const urls = [location.href.split('#')[0]];
    for (const url of urls) {
      try {
        if (!/^https?:/.test(url)) break;
        const t0 = Date.now();
        const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
        const t1 = Date.now();
        const hdr = res.headers.get('date');
        if (!hdr) continue;
        const server = Date.parse(hdr);
        if (!Number.isFinite(server)) continue;
        this.offset = server + (t1 - t0) / 2 - t1;
        this.source = 'server';
        Save.data.lastTrustedTime = Math.max(Save.data.lastTrustedTime || 0, server);
        Save.write();
        return true;
      } catch (e) {
        /* offline / file:// — fall back to device clock */
      }
    }
    return false;
  },

  now() {
    return Math.max(Date.now() + this.offset, Save.data.lastTrustedTime || 0);
  },
};

/** True while the Christmas event (home-screen decorations) is running. */
export function isChristmas() {
  return GameClock.now() < new Date(CHRISTMAS_EVENT_END).getTime();
}

/** Status of a skin for the shop: 'free' | 'available' | 'expired' */
export function skinAvailability(skin) {
  if (skin.free) return { state: 'free' };
  if (!skin.limited) return { state: 'available' };
  const deadline = new Date(LIMITED_DEADLINES[skin.id]).getTime();
  const now = GameClock.now();
  if (now >= deadline) return { state: 'expired', deadline };
  return { state: 'available', deadline, msLeft: deadline - now };
}
