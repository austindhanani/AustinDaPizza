/*
 * 007 — shop and redeem-code logic (pure; operates on a
 * Save store). The UI calls these and then re-renders.
 */
(function (D) {
  'use strict';

  function product(id) {
    for (var i = 0; i < D.PRODUCTS.length; i++) if (D.PRODUCTS[i].id === id) return D.PRODUCTS[i];
    return null;
  }

  function ownsAll(profile, p) { return p.items.every(function (id) { return profile.owned[id]; }); }

  // List price minus the value of parts already owned, so no item is paid for twice.
  function effectivePrice(profile, productId) {
    var p = product(productId);
    if (!p) return null;
    if (ownsAll(profile, p)) return 0;
    var credit = p.items.reduce(function (s, id) { return s + (profile.owned[id] ? D.ITEM_VALUE[id] : 0); }, 0);
    return Math.max(0, p.price - credit);
  }

  function buy(store, productId) {
    var profile = store.profile;
    var p = product(productId);
    if (!p) return { ok: false, msg: 'Unknown item.' };
    if (ownsAll(profile, p)) return { ok: false, msg: 'You already own ' + p.name + '.' };
    var cost = effectivePrice(profile, productId);
    if (profile.coins < cost) return { ok: false, msg: 'Not enough coins — you need ' + (cost - profile.coins).toLocaleString() + ' more.' };
    profile.coins -= cost;
    var granted = p.items.filter(function (id) { return !profile.owned[id]; });
    granted.forEach(function (id) { profile.owned[id] = true; });
    store.saveProfile();
    return { ok: true, charged: cost, granted: granted,
      msg: 'Purchased ' + p.name + ' for ' + cost.toLocaleString() + ' coins! Unlocked: ' +
        granted.map(function (id) { return D.ITEMS[id].name; }).join(', ') + '.' };
  }

  // Everything the player owns is brought into every match.
  function arsenal(profile) {
    return D.EQUIPPABLE.filter(function (id) { return profile.owned[id]; });
  }

  // Code 0308 also makes every win count as 10 wins. Derived from the
  // redemption flag so it applies to anyone who has redeemed the code.
  function winValue(store) { return store.codes[D.CODES.GOD] ? 10 : 1; }

  function normalizeCode(code) { return String(code == null ? '' : code).trim().toUpperCase(); }

  // Milliseconds left in a code's repeat window (0 if none or expired).
  function repeatTimeLeft(store, code, now) {
    var win = D.CODE_REPEAT_MS[code];
    if (!win || !store.codes[code]) return 0;
    now = now || Date.now();
    var first = store.codeTimes[code];
    // Redeemed before first-redemption times were saved: the window starts now.
    if (!first) { store.codeTimes[code] = first = now; store.saveCodes(); }
    return Math.max(0, first + win - now);
  }

  function fmtLeft(ms) {
    var s = Math.ceil(ms / 1000);
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  function redeem(store, rawCode, now) {
    now = now || Date.now();
    var code = normalizeCode(rawCode);
    var profile = store.profile;
    if (!code) return { ok: false, msg: 'Enter a code first.' };
    if (code !== D.CODES.AUSTIN && code !== D.CODES.GOD) return { ok: false, msg: '"' + code + '" is not a valid code.' };
    var repeat = false;
    if (store.codes[code]) {
      if (!repeatTimeLeft(store, code, now)) {
        return { ok: false, already: true, msg: 'Code ' + code + ' has already been redeemed on this profile' +
          (D.CODE_REPEAT_MS[code] ? ', and its 10-minute repeat window has ended.' : '.') };
      }
      repeat = true;
    }
    var res;
    if (code === D.CODES.AUSTIN) {
      profile.coins += 250000;
      res = { ok: true, coins: 250000, msg: 'Code AUSTIN redeemed: +250,000 coins!' };
    } else if (profile.owned.godStaff) {
      profile.coins += 15000;
      res = { ok: true, coins: 15000, msg: repeat
        ? 'Code 0308 redeemed again: +15,000 coins!'
        : 'Code 0308 redeemed: you already own the God Staff, so you get +15,000 coins instead! Every win now counts as 10 wins, and Level 20 no longer uses the God Staff.' };
    } else {
      profile.owned.godStaff = true;
      profile.coins += 1000;
      res = { ok: true, coins: 1000, unlocked: 'godStaff', msg: 'Code 0308 redeemed: God Staff unlocked permanently + 1,000 coins! Every win now counts as 10 wins, and Level 20 no longer uses the God Staff.' };
    }
    // Flag first in its own record, then the inventory/coins.
    store.codes[code] = true;
    if (!store.codeTimes[code]) store.codeTimes[code] = now;
    store.saveCodes();
    store.saveProfile();
    var left = repeatTimeLeft(store, code, now);
    if (left) res.msg += ' You can redeem it again for the next ' + fmtLeft(left) + '.';
    return res;
  }

  // The AI's items for a level. Once 0308 is redeemed, the hardest level
  // (Level 20) never has the God Staff.
  function aiLoadoutFor(store, n) {
    var l = D.LEVELS[n - 1].aiLoadout;
    if (n === D.LEVELS.length && store.codes[D.CODES.GOD]) l = l.filter(function (id) { return id !== 'godStaff'; });
    return l.slice();
  }

  D.Shop = {
    product: product,
    ownsAll: ownsAll,
    effectivePrice: effectivePrice,
    buy: buy,
    arsenal: arsenal,
    winValue: winValue,
    redeem: redeem,
    repeatTimeLeft: repeatTimeLeft,
    fmtLeft: fmtLeft,
    aiLoadoutFor: aiLoadoutFor,
    normalizeCode: normalizeCode
  };
})(globalThis.D07 = globalThis.D07 || {});
