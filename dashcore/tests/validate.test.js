/* Run with: node dashcore/tests/validate.test.js
 * 1. Every obstacle pattern must be clearable at every speed it can appear at.
 * 2. Long generated runs must be fully clearable end-to-end by a search bot
 *    (proves the generator never creates an impossible sequence).
 * 3. Sanity checks on physics (landing on blocks, spike/side collisions).
 */
'use strict';
const L = require('../js/logic.js');
const { C } = L;
let failures = 0;
const fail = (msg) => { failures++; console.log('  FAIL: ' + msg); };

console.log(`Jump height ${C.JUMP_HEIGHT.toFixed(2)} blocks, airtime ${C.AIR_TIME.toFixed(3)} s`);

// --- 1. patterns ---
console.log('\n[1] Pattern clearability');
for (const pat of L.PATTERNS) {
  const bad = [];
  for (let d = Math.max(pat.min, 0); d <= 6000; d += 100) {
    const air = L.speedAt(d) * C.AIR_TIME;
    const obs = pat.make(air).map((o) => ({ ...o, x: o.x + d + 12 })).sort((a, b) => a.x - b.x);
    let end = 0; for (const o of obs) end = Math.max(end, o.x + o.w);
    if (L.validate(obs, d, end) < 0) bad.push(d);
  }
  console.log(`  ${pat.id.padEnd(13)} ${bad.length ? 'impossible at ' + bad.join(',') : 'ok'}`);
  if (bad.length) fail(`pattern ${pat.id} impossible at d=${bad.join(',')}`);
}

// --- 2. full runs ---
console.log('\n[2] Full generated runs (to 6000 m) solved by exhaustive bot');
const t0 = Date.now();
for (let seed = 1; seed <= 8; seed++) {
  const gen = new L.Generator(L.mulberry32(seed));
  const obs = [];
  while (gen.cursor < 6000) gen.next(obs);
  const res = L.validate(obs, 0, gen.cursor);
  console.log(`  seed ${String(seed).padStart(2)}: ${obs.length} obstacles, chunks ${gen.stats.chunks}, rejected ${gen.stats.rejected}, fallback ${gen.stats.fallback} -> ${res >= 0 ? 'CLEARABLE' : 'IMPOSSIBLE'}`);
  if (res < 0) fail('seed ' + seed + ' run not clearable');
  // obstacles must be sorted and non-overlapping on the floor
  for (let i = 1; i < obs.length; i++) if (obs[i].x < obs[i - 1].x) fail('unsorted obstacles');
}
console.log(`  (${Date.now() - t0} ms)`);

// --- generation cost per chunk (runs during gameplay) ---
{
  const gen = new L.Generator(L.mulberry32(99));
  const obs = []; let worst = 0;
  while (gen.cursor < 6000) { const a = process.hrtime.bigint(); gen.next(obs); worst = Math.max(worst, Number(process.hrtime.bigint() - a) / 1e6); }
  console.log(`  worst chunk generation time: ${worst.toFixed(2)} ms`);
  if (worst > 40) fail('chunk generation too slow');
}

// --- 2b. High Jump perk (code AUSTIN): patterns + full run with +70% jump height ---
console.log('\n[2b] High Jump (+70%) mode');
{
  const mul = C.HIGH_JUMP_MUL;
  const peakOf = (m) => {
    const p = L.createPlayer(m); let peak = 0;
    L.step(p, [], true, 0);
    while (p.y > 0) { L.step(p, [], false, 0); peak = Math.max(peak, p.y); }
    return peak;
  };
  const peak = peakOf(mul), normal = peakOf(1);
  const ratio = peak / normal;
  console.log(`  jump height ${peak.toFixed(2)} blocks = ${(ratio * 100 - 100).toFixed(0)}% higher`);
  if (Math.abs(ratio - 1.7) > 0.05) fail('high jump should be ~70% higher, got ' + ratio.toFixed(2));
  for (const pat of L.PATTERNS) {
    for (let d = pat.min; d <= 6000; d += 200) {
      const air = L.speedAt(d) * C.AIR_TIME * mul;
      const obs = pat.make(air).map((o) => ({ ...o, x: o.x + d + 14 })).sort((a, b) => a.x - b.x);
      let end = 0; for (const o of obs) end = Math.max(end, o.x + o.w);
      if (L.validate(obs, d, end, mul) < 0) { console.log(`  note: ${pat.id} rejected at ${d} (generator falls back)`); break; }
    }
  }
  for (let seed = 1; seed <= 3; seed++) {
    const gen = new L.Generator(L.mulberry32(seed)); gen.jumpMul = mul;
    const obs = [];
    while (gen.cursor < 4000) gen.next(obs);
    const res = L.validate(obs, 0, gen.cursor, mul);
    console.log(`  seed ${seed}: rejected ${gen.stats.rejected}, fallback ${gen.stats.fallback} -> ${res >= 0 ? 'CLEARABLE' : 'IMPOSSIBLE'}`);
    if (res < 0) fail('high-jump run not clearable, seed ' + seed);
  }
}

// --- 3. physics sanity ---
console.log('\n[3] Physics sanity');
function run(obs, jumpAtX, until) {
  const p = L.createPlayer(); let jumped = false;
  while (p.x < until) {
    const want = !jumped && p.x >= jumpAtX;
    const r = L.step(p, obs, want, 0);
    if (r.jumped) jumped = true;
    if (r.hit) return { hit: true, p };
  }
  return { hit: false, p };
}
{
  const spike = [{ t: 's', x: 20, y: 0, w: 1, h: 1 }];
  if (!run(spike, 1e9, 30).hit) fail('running into a spike should hit');
  if (run(spike, 17.5, 30).hit) fail('jumping over a spike should clear it');
  const block = [{ t: 'b', x: 20, y: 0, w: 6, h: 1 }];
  if (!run(block, 1e9, 30).hit) fail('running into a block side should hit');
  const r = run(block, 17.5, 23);
  if (r.hit || r.p.y !== 1) fail('jumping onto a block should land on top (y=' + r.p.y + ')');
  const off = run(block, 17.5, 30);
  if (off.hit || off.p.y !== 0) fail('walking off a block should drop back to the floor');
  console.log('  done');
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
