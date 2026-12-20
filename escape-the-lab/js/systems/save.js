const PREFIX = 'escapeLab.';

export function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw == null) return fallback;
    const parsed = JSON.parse(raw);
    return parsed == null ? fallback : parsed;
  } catch (e) {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

export function removeKey(key) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch (e) { /* ignore */ }
}

// One-time economy reset, applied at most once per bumped `version`. Wipes coins,
// cosmetics ownership, and redeemed-code history so the next CoinBank/CosmeticsStore
// construction starts from a clean 0 balance and defaults — everything must be
// bought (or re-redeemed) again. Bump `version` to trigger another reset later;
// best time and the leaderboard are untouched.
export function runEconomyResetOnce(version) {
  const applied = loadJSON('economyResetVersion', 0);
  if (applied >= version) return false;
  removeKey('coins');
  removeKey('cosmetics');
  removeKey('starterGrantGiven');
  removeKey('redeemedCodes');
  saveJSON('economyResetVersion', version);
  return true;
}
