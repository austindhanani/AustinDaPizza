// Run with: node racket-legends/tests/scoring.test.mjs
import assert from 'node:assert/strict';
import { TennisScore } from '../js/scoring.js';

const s = new TennisScore({ gamesPerSet: 6, setsToWin: 1, teamSize: 2, firstServingTeam: 0, winByTwo: true });
assert.equal(s.pointText(0), '0');
s.awardPoint(0); assert.equal(s.pointText(0), '15');
s.awardPoint(0); assert.equal(s.pointText(0), '30');
s.awardPoint(1); s.awardPoint(1); s.awardPoint(0); s.awardPoint(1);
assert.equal(s.status(), 'DEUCE');
s.awardPoint(0); assert.equal(s.pointText(0), 'AD'); assert.equal(s.status(), 'ADVANTAGE');
s.awardPoint(1); assert.equal(s.status(), 'DEUCE');
s.awardPoint(0); const ev = s.awardPoint(0);
assert.equal(ev.type, 'game'); assert.deepEqual(s.games, [1, 0]);
assert.equal(s.servingTeam, 1, 'serve passes to the other team');
assert.equal(s.serverIdx[0], 1, 'team 0 rotates to its next server');

// Win games to reach 6-6 and test tiebreak.
const winGame = (t) => { let e; for (let i = 0; i < 4; i++) e = s.awardPoint(t); return e; };
for (let i = 0; i < 5; i++) winGame(1);
for (let i = 0; i < 5; i++) winGame(0);
assert.deepEqual(s.games, [6, 5]);
const g = winGame(1);
assert.deepEqual(s.games, [6, 6]); assert.equal(g.tiebreakStarts, true); assert.equal(s.tiebreak, true);
for (let i = 0; i < 6; i++) { s.awardPoint(0); s.awardPoint(1); }
assert.equal(s.pointText(0), '6');
s.awardPoint(0); const m = s.awardPoint(0);
assert.equal(m.type, 'match'); assert.equal(s.winner, 0); assert.deepEqual(s.setHistory, [[7, 6]]);

// Best of 3 sets, 3-game sets.
const b = new TennisScore({ gamesPerSet: 3, setsToWin: 2, winByTwo: true });
const wg = (t) => { let e; for (let i = 0; i < 4; i++) e = b.awardPoint(t); return e; };
wg(0); wg(0); assert.equal(wg(0).type, 'set');
assert.deepEqual(b.sets, [1, 0]); assert.deepEqual(b.games, [0, 0]);
wg(1); wg(1); wg(0); wg(0); assert.equal(b.pressure(), null);
wg(1); wg(0); // 3-3 -> tiebreak? (games 3-3)
assert.equal(b.tiebreak, true);
for (let i = 0; i < 6; i++) b.awardPoint(0);
assert.equal(b.pressure().kind, 'MATCH POINT');
assert.equal(b.awardPoint(0).type, 'match');
// First-to-N sets (the game's match lengths): no win-by-2, no tiebreak.
const one = new TennisScore({ gamesPerSet: 1 });
for (let i = 0; i < 3; i++) one.awardPoint(1);
assert.equal(one.pressure().kind, 'MATCH POINT');
assert.equal(one.awardPoint(1).type, 'match');
const three = new TennisScore({ gamesPerSet: 3 });
const w3 = (t) => { let e; for (let i = 0; i < 4; i++) e = three.awardPoint(t); return e; };
w3(0); w3(1); w3(0); w3(1);
assert.deepEqual(three.games, [2, 2]);
assert.equal(w3(1).type, 'match'); assert.deepEqual(three.setHistory, [[2, 3]]);
console.log('scoring tests passed');
