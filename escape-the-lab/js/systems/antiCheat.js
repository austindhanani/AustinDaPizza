// Lightweight, client-side sanity checks. These cannot stop a determined cheater with
// devtools, but they block the easy stuff (edited localStorage, absurd times, replayed
// coin pickups) from polluting rewards and the leaderboard.

import { ROOM_WIDTHS, INTRO_WIDTH } from '../world/rooms.js';
import { SHOP_ITEMS } from './cosmetics.js';

const APPROX_WORLD_WIDTH = INTRO_WIDTH + ROOM_WIDTHS.reduce((a, b) => a + b, 0);
const BASE_MOVE_SPEED = 340;
// Purchasable speed boosts (e.g. Owner Speed) legitimately let a run finish far
// faster than base speed, so the floor has to track the fastest one on sale —
// otherwise a real boosted run gets flagged as "impossible" and loses its reward.
const MAX_BOOST_MUL = Math.max(1, ...SHOP_ITEMS.filter((i) => i.category === 'boost' && i.mul).map((i) => i.mul));
const MAX_POSSIBLE_SPEED = BASE_MOVE_SPEED * MAX_BOOST_MUL;
// Real speedrunners will still need to dodge hazards, so this floor is comfortably
// below a "perfect" run — it exists only to reject impossible times, not to be tight.
export const MIN_PLAUSIBLE_MS = Math.floor((APPROX_WORLD_WIDTH / MAX_POSSIBLE_SPEED) * 1000 * 0.5);

export function validateRun({ elapsedMs, checkpointsReached, totalCheckpoints, coinsCollected, totalCoinsAvailable }) {
  const reasons = [];
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) reasons.push('invalid-time');
  if (elapsedMs < MIN_PLAUSIBLE_MS) reasons.push('time-too-fast');
  if (checkpointsReached.size !== totalCheckpoints) reasons.push('checkpoints-incomplete');
  for (let i = 1; i <= totalCheckpoints; i++) if (!checkpointsReached.has(i)) reasons.push(`missing-checkpoint-${i}`);
  if (coinsCollected > totalCoinsAvailable) reasons.push('coin-overflow');
  if (coinsCollected < 0) reasons.push('negative-coins');
  return { valid: reasons.length === 0, reasons };
}

export function sanitizeName(name) {
  return String(name || '')
    .replace(/[^a-zA-Z0-9 _\-!?.]/g, '')
    .trim()
    .slice(0, 14) || 'Agent';
}

export function clampDt(dt) {
  // Guards the simulation against tab-throttling / time-warp shenanigans producing
  // huge dt spikes that could tunnel the player through walls or hazards.
  if (!Number.isFinite(dt) || dt <= 0) return 1 / 60;
  return Math.min(dt, 1 / 30);
}
