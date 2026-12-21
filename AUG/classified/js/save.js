'use strict';
// Persistent progress in localStorage. Every field is validated on load so
// missing, outdated, or corrupted data falls back to sensible defaults.
CL.Save = (function () {
  const D = CL.DATA;
  const KEY = 'classified.save.v1';
  const ROLES = ['murderer', 'sheriff', 'doctor'];
  // Each limited offer has its own duration.
  const offerMs = id => { const [role, sid] = id.split(':'); const s = D.SKINS[role].find(x => x.id === sid); return (s.offerMinutes || D.OFFER_MINUTES) * 60 * 1000; };
  const GRAPHICS = ['low', 'medium', 'high', 'ultra'];
  let data = null;
  let storageOK = true;
  let lastOfferPersist = 0;

  const avatarIds = D.AVATARS.map(a => a.id);
  const skinIds = {};
  for (const role of ROLES) skinIds[role] = D.SKINS[role].map(s => s.id);
  const limitedIds = [];
  // Countdown offers start when first seen; offers with a fixed `expiresAt` date don't need tracking.
  for (const role of ROLES) for (const s of D.SKINS[role]) if (s.limited && !s.expiresAt) limitedIds.push(role + ':' + s.id);

  function defaults() {
    return {
      v: 1,
      money: 0,
      avatars: ['white', 'red', 'blue'],
      avatar: 'white',
      skins: { murderer: ['default'], sheriff: ['default'], doctor: ['default'] },
      equipped: { murderer: 'default', sheriff: 'default', doctor: 'default' },
      speed: D.BASE_SPEED,
      chooseRole: false,
      extraMeetings: 0,
      bombPack: false,
      revealMurderer: false,
      revealAll: false,
      offers: {},
      settings: { graphics: 'high', music: 0.55, sfx: 0.8, musicMuted: false, sfxMuted: false, allMuted: false, touch: 'auto' },
      lastRewardedRound: '',
      rounds: 0,
      redeemed: [],
    };
  }

  const num = (v, def, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def);
  const bool = (v, def) => (typeof v === 'boolean' ? v : def);

  function sanitize(raw) {
    const d = defaults();
    if (!raw || typeof raw !== 'object') return d;
    d.money = Math.floor(num(raw.money, 0, 0, 1e9));
    if (Array.isArray(raw.avatars)) {
      for (const id of raw.avatars) if (avatarIds.includes(id) && !d.avatars.includes(id)) d.avatars.push(id);
    }
    if (d.avatars.includes(raw.avatar)) d.avatar = raw.avatar;
    for (const role of ROLES) {
      const owned = raw.skins && Array.isArray(raw.skins[role]) ? raw.skins[role] : [];
      for (const id of owned) if (skinIds[role].includes(id) && !d.skins[role].includes(id)) d.skins[role].push(id);
      const eq = raw.equipped && raw.equipped[role];
      if (d.skins[role].includes(eq)) d.equipped[role] = eq;
    }
    let sp = Math.round(num(raw.speed, D.BASE_SPEED, D.BASE_SPEED, D.MAX_SPEED));
    sp = D.BASE_SPEED + Math.round((sp - D.BASE_SPEED) / 5) * 5;
    d.speed = Math.min(D.MAX_SPEED, sp);
    d.chooseRole = bool(raw.chooseRole, false);
    d.extraMeetings = Math.floor(num(raw.extraMeetings, 0, 0, D.EXTRA_MEETING.max));
    d.bombPack = bool(raw.bombPack, false);
    d.revealMurderer = bool(raw.revealMurderer, false);
    d.revealAll = bool(raw.revealAll, false);
    if (raw.offers && typeof raw.offers === 'object') {
      for (const id of limitedIds) {
        const o = raw.offers[id];
        if (o && typeof o === 'object' && Number.isFinite(o.start)) {
          d.offers[id] = { start: o.start, elapsed: num(o.elapsed, 0, 0, offerMs(id)) };
        }
      }
    }
    const s = raw.settings || {};
    d.settings.graphics = GRAPHICS.includes(s.graphics) ? s.graphics : 'high';
    d.settings.music = num(s.music, 0.55, 0, 1);
    d.settings.sfx = num(s.sfx, 0.8, 0, 1);
    d.settings.musicMuted = bool(s.musicMuted, false);
    d.settings.sfxMuted = bool(s.sfxMuted, false);
    d.settings.allMuted = bool(s.allMuted, false);
    d.settings.touch = ['auto', 'on', 'off'].includes(s.touch) ? s.touch : 'auto';
    d.lastRewardedRound = typeof raw.lastRewardedRound === 'string' ? raw.lastRewardedRound : '';
    d.rounds = Math.floor(num(raw.rounds, 0, 0, 1e9));
    if (Array.isArray(raw.redeemed)) d.redeemed = raw.redeemed.filter(c => typeof c === 'string' && D.CODES[c]);
    return d;
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      storageOK = true;
    } catch (e) {
      storageOK = false;
    }
  }

  function load() {
    let raw = null;
    try {
      const s = localStorage.getItem(KEY);
      if (s) raw = JSON.parse(s);
    } catch (e) {
      raw = null; // corrupted JSON or storage blocked -> defaults
    }
    data = sanitize(raw);
    // Limited offers start counting the first time the game is ever initialized.
    const now = Date.now();
    for (const id of limitedIds) if (!data.offers[id]) data.offers[id] = { start: now, elapsed: 0 };
    tickOffers(true);
    return data;
  }

  // Elapsed time never decreases, so moving the system clock back cannot extend or reset an offer.
  function offerElapsed(id) {
    const o = data.offers[id];
    if (!o) return offerMs(id);
    return Math.min(offerMs(id), Math.max(o.elapsed, Date.now() - o.start));
  }
  function offerRemainingMs(role, skinId) {
    const s = D.SKINS[role].find(x => x.id === skinId);
    if (s && s.expiresAt) return Math.max(0, new Date(s.expiresAt).getTime() - Date.now());
    return Math.max(0, offerMs(role + ':' + skinId) - offerElapsed(role + ':' + skinId));
  }
  function tickOffers(forcePersist) {
    for (const id of limitedIds) data.offers[id].elapsed = offerElapsed(id);
    const now = Date.now();
    if (forcePersist || now - lastOfferPersist > 15000) {
      lastOfferPersist = now;
      persist();
    }
  }

  const ok = msg => ({ ok: true, msg });
  const fail = msg => ({ ok: false, msg });

  function spend(price) {
    if (data.money < price) return false;
    data.money -= price;
    return true;
  }

  function buyAvatar(id) {
    const a = D.AVATARS.find(x => x.id === id);
    if (!a) return fail('Unknown avatar');
    if (data.avatars.includes(id)) return fail('Already owned');
    if (!spend(a.price)) return fail('Not enough money');
    data.avatars.push(id);
    data.avatar = id;
    persist();
    return ok(a.name + ' avatar unlocked');
  }
  function equipAvatar(id) {
    if (!data.avatars.includes(id)) return fail('Not owned');
    data.avatar = id;
    persist();
    return ok('Equipped');
  }
  function skinAvailable(role, s) {
    if (s.retired) return false;
    return !s.limited || offerRemainingMs(role, s.id) > 0;
  }
  function buySkin(role, id) {
    const s = (D.SKINS[role] || []).find(x => x.id === id);
    if (!s) return fail('Unknown skin');
    if (data.skins[role].includes(id)) return fail('Already owned');
    if (!skinAvailable(role, s)) return fail(s.retired ? 'This item is no longer for sale' : 'This offer has expired');
    if (!spend(s.price)) return fail('Not enough money');
    data.skins[role].push(id);
    data.equipped[role] = id;
    persist();
    return ok(s.name + ' unlocked');
  }
  function equipSkin(role, id) {
    if (!data.skins[role] || !data.skins[role].includes(id)) return fail('Not owned');
    data.equipped[role] = id;
    persist();
    return ok('Equipped');
  }
  function canBuySpeed(upId) {
    const u = D.SPEED_UPGRADES.find(x => x.id === upId);
    return !!u && data.speed + u.inc <= D.MAX_SPEED;
  }
  function buySpeed(upId) {
    const u = D.SPEED_UPGRADES.find(x => x.id === upId);
    if (!u) return fail('Unknown upgrade');
    if (data.speed >= D.MAX_SPEED) return fail('Maximum speed reached');
    if (data.speed + u.inc > D.MAX_SPEED) return fail('Would exceed the 250 speed cap');
    if (!spend(u.price)) return fail('Not enough money');
    data.speed += u.inc;
    persist();
    return ok('Speed is now ' + data.speed);
  }
  function buyChooseRole() {
    if (data.chooseRole) return fail('Already owned');
    if (!spend(D.CHOOSE_ROLE_PRICE)) return fail('Not enough money');
    data.chooseRole = true;
    persist();
    return ok('Choose Your Role unlocked');
  }
  function buyFlag(key, price, name) {
    if (data[key]) return fail('Already owned');
    if (!spend(price)) return fail('Not enough money');
    data[key] = true;
    persist();
    return ok(name + ' unlocked');
  }
  const buyRevealMurderer = () => buyFlag('revealMurderer', D.REVEAL_MURDERER_PRICE, 'Reveal Murderer');
  const buyRevealAll = () => buyFlag('revealAll', D.REVEAL_ALL_PRICE, 'Reveal All Roles');
  function buyBombPack() {
    if (data.bombPack) return fail('Already owned');
    if (!spend(D.BOMB.price)) return fail('Not enough money');
    data.bombPack = true;
    persist();
    return ok('Bomb Pack unlocked: press 4 as the Murderer');
  }
  function buyExtraMeeting() {
    if (data.extraMeetings >= D.EXTRA_MEETING.max) return fail('Maximum extra meetings owned');
    if (!spend(D.EXTRA_MEETING.price)) return fail('Not enough money');
    data.extraMeetings += 1;
    persist();
    return ok('You now get ' + (D.MEETINGS_PER_ROUND + data.extraMeetings) + ' emergency meetings per round');
  }
  // Rewards are keyed by a unique round id so a completed round can only pay out once.
  function awardRound(roundId, amount) {
    if (!roundId || data.lastRewardedRound === roundId) return false;
    data.lastRewardedRound = roundId;
    data.money += Math.max(0, Math.floor(amount));
    data.rounds += 1;
    persist();
    return true;
  }
  function redeemCode(input) {
    const code = String(input || '').trim().toUpperCase();
    if (!code) return fail('Enter a code first');
    const c = D.CODES[code];
    if (!c) return fail('That code is not valid');
    if (data.redeemed.includes(code)) return fail('You have already redeemed this code');
    data.redeemed.push(code);
    if (c.coins) data.money = Math.min(1e9, data.money + c.coins);
    for (const role in c.skins || {}) for (const id of c.skins[role]) if (!data.skins[role].includes(id)) data.skins[role].push(id);
    for (const id of c.avatars || []) if (!data.avatars.includes(id)) data.avatars.push(id);
    if (c.speed) data.speed = Math.min(D.MAX_SPEED, data.speed + c.speed);
    persist();
    return ok('Code redeemed: ' + describeCode(code));
  }
  // Human-readable list of what a code gives.
  function describeCode(code) {
    const c = D.CODES[code], parts = [];
    if (c.coins) parts.push('+' + c.coins.toLocaleString('en-US') + ' coins');
    for (const role in c.skins || {}) for (const id of c.skins[role]) parts.push(D.SKINS[role].find(s => s.id === id).name + ' skin');
    if (c.avatars && c.avatars.length) parts.push(c.avatars.map(id => D.AVATARS.find(a => a.id === id).name).join(', ') + ' avatars');
    if (c.speed) parts.push('+' + c.speed + ' speed');
    return parts.join(', ');
  }
  function setSetting(key, value) {
    data.settings[key] = value;
    persist();
  }

  return {
    get data() { return data; },
    get storageOK() { return storageOK; },
    KEY, load, persist, redeemCode, describeCode, offerRemainingMs, tickOffers, skinAvailable,
    buyAvatar, equipAvatar, buySkin, equipSkin, buySpeed, canBuySpeed, buyChooseRole, buyExtraMeeting, buyBombPack, buyRevealMurderer, buyRevealAll, awardRound, setSetting,
  };
})();
