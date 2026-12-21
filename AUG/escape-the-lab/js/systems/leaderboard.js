import { loadJSON, saveJSON } from './save.js';

export function getLeaderboard() {
  const list = loadJSON('leaderboard', []);
  const sorted = Array.isArray(list) ? [...list] : [];
  sorted.sort((a, b) => a.ms - b.ms);
  return sorted;
}

// Every completed, valid run is recorded — no top-N cutoff.
export function submitScore(elapsedMs) {
  const list = loadJSON('leaderboard', []);
  const raw = Array.isArray(list) ? list : [];
  raw.push({ ms: Math.round(elapsedMs), date: new Date().toISOString().slice(0, 10) });
  saveJSON('leaderboard', raw);
  return getLeaderboard();
}
