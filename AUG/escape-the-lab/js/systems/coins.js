import { loadJSON, saveJSON } from './save.js';

export class CoinBank {
  constructor() {
    let stored = loadJSON('coins', 0);
    if (!Number.isFinite(stored) || stored < 0) stored = 0;
    this.total = stored;
    this.runCoins = 0;
  }
  resetRun() { this.runCoins = 0; }
  collect(value = 1) {
    this.runCoins += value;
  }
  commitRun() {
    this.total += this.runCoins;
    saveJSON('coins', this.total);
    return this.total;
  }
  spend(amount) {
    if (amount > this.total) return false;
    this.total -= amount;
    saveJSON('coins', this.total);
    return true;
  }
  // Direct, unconditional credit — used by things like redeem codes rather
  // than the normal in-run coin flow.
  grant(amount) {
    this.total += amount;
    saveJSON('coins', this.total);
    return this.total;
  }
}

// Escape reward: a flat completion bonus, a new-best-time bonus, and stacking
// speed-tier bonuses — a run under 5s also clears the 10s/20s/30s tiers, so all
// of their bonuses add together.
export function computeEscapeReward(elapsedMs, isNewBest) {
  const seconds = elapsedMs / 1000;
  let reward = 250;
  if (isNewBest) reward += 1000;
  if (seconds < 30) reward += 3000;
  if (seconds < 20) reward += 4000;
  if (seconds < 10) reward += 10_000_000;
  if (seconds < 5) reward += 50_000_000;
  return reward;
}
