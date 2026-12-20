// Plate-appearance level simulation for games the user does not play live
// (other league games, and the optional quick-sim of the user's own game).
import { clamp, weighted } from '../util.js';
import { emptyBatting, emptyPitching } from '../data.js';

export function newBox() {
  return { bat: {}, pit: {} };
}
export function boxBat(box, id) {
  return (box.bat[id] ||= emptyBatting());
}
export function boxPit(box, id) {
  return (box.pit[id] ||= emptyPitching());
}

// Merge a finished game's box score into season totals.
export function applyBox(teams, box) {
  const find = (id) => {
    for (const t of teams) {
      const p = t.roster.find((q) => q.id === Number(id));
      if (p) return p;
    }
    return null;
  };
  for (const [id, s] of Object.entries(box.bat)) {
    const p = find(id);
    if (!p) continue;
    p.bat ||= emptyBatting();
    for (const k in s) p.bat[k] = (p.bat[k] || 0) + s[k];
  }
  for (const [id, s] of Object.entries(box.pit)) {
    const p = find(id);
    if (!p) continue;
    p.pit ||= emptyPitching();
    for (const k in s) p.pit[k] = (p.pit[k] || 0) + s[k];
  }
}

function lineupPlayers(team) {
  const byId = (id) => team.roster.find((p) => p.id === id);
  return { order: team.lineup.order.map(byId), sp: byId(team.lineup.positions.SP), def: Object.values(team.lineup.positions).map(byId), pen: bestReliever(team) };
}

// The best available bullpen arm takes over late in simulated games.
function bestReliever(team) {
  const pen = (team.bullpen || []).map((id) => team.roster.find((p) => p.id === id)).filter(Boolean);
  return pen.sort((a, b) => b.attrs.pitching + b.attrs.arm - (a.attrs.pitching + a.attrs.arm))[0] || null;
}
const late = (L, inn) => (inn >= 7 && L.pen ? { ...L, sp: L.pen } : L);

function defenseRating(def) {
  return def.reduce((s, p) => s + p.attrs.fielding * 0.6 + p.attrs.arm * 0.4, 0) / def.length;
}

function paOutcome(b, pitcher, defense) {
  const c = b.attrs.contact, pw = b.attrs.power;
  const pHit = clamp(0.285 + (c - 60) * 0.0032 - (pitcher.attrs.pitching - 62) * 0.0026 - (defense - 62) * 0.0012, 0.1, 0.38);
  const pBB = clamp(0.085 + (c - 60) * 0.0007 - (pitcher.attrs.pitching - 62) * 0.0008, 0.04, 0.13);
  const pK = clamp(0.2 - (c - 60) * 0.0025 + (pitcher.attrs.pitching - 62) * 0.003, 0.08, 0.36);
  const r = Math.random();
  if (r < pBB) return 'BB';
  if (r < pBB + pHit) {
    return weighted({
      '1B': 64 - pw * 0.15,
      '2B': 18 + pw * 0.08,
      '3B': 2 + b.attrs.speed * 0.03,
      HR: Math.max(2, (pw - 28) * 0.32),
    });
  }
  if (r < pBB + pHit + pK) return 'K';
  return Math.random() < 0.12 ? 'GDP' : 'OUT';
}

// opts.outs / opts.bases resume a half-inning in progress; opts.stopAt ends it early (walk-off).
function simHalf(bat, fld, state, box, inning, opts = {}) {
  const { order } = bat;
  const pitcher = fld.sp;
  const defense = defenseRating(fld.def);
  const startOuts = opts.outs || 0;
  let outs = startOuts, runs = 0, hits = 0;
  let bases = opts.bases ? opts.bases.slice() : [null, null, null];
  const stopAt = opts.stopAt ?? Infinity;
  const pit = boxPit(box, pitcher.id);
  let guard = 0;
  while (outs < 3 && runs < stopAt && guard++ < 30) {
    const b = order[state.idx % 9];
    state.idx++;
    const bs = boxBat(box, b.id);
    bs.pa++;
    const res = paOutcome(b, pitcher, defense);
    const score = (p) => { if (p) { runs++; boxBat(box, p.id).r++; bs.rbi++; pit.r++; } };
    if (res === 'BB') {
      bs.bb++; pit.bb++;
      if (bases[0]) { if (bases[1]) { if (bases[2]) score(bases[2]); bases[2] = bases[1]; } bases[1] = bases[0]; }
      bases[0] = b;
    } else if (res === 'K' || res === 'OUT' || res === 'GDP') {
      bs.ab++;
      if (res === 'K') { bs.k++; pit.k++; }
      outs++;
      if (res === 'GDP' && bases[0] && outs < 3) { outs++; bases[0] = null; }
      else if (res === 'OUT' && outs < 3) {
        // Productive outs: sac flies and runners moving up.
        if (bases[2] && Math.random() < 0.42) { score(bases[2]); bases[2] = null; }
        if (bases[1] && !bases[2] && Math.random() < 0.35) { bases[2] = bases[1]; bases[1] = null; }
      }
    } else {
      bs.ab++; bs.h++; pit.h++; hits++;
      const adv = { '1B': 1, '2B': 2, '3B': 3, HR: 4 }[res];
      if (res === '2B') bs.d++;
      if (res === '3B') bs.t++;
      if (res === 'HR') { bs.hr++; pit.hr++; }
      const nb = [null, null, null];
      for (let i = 2; i >= 0; i--) {
        if (!bases[i]) continue;
        const extra = (adv === 1 && i >= 1 && Math.random() < 0.6) || (adv === 1 && i === 0 && Math.random() < 0.28) || (adv === 2 && i === 0 && Math.random() < 0.45) ? 1 : 0;
        const to = i + adv + extra;
        if (to >= 3) score(bases[i]);
        else if (!nb[to]) nb[to] = bases[i];
        else score(bases[i]);
      }
      if (adv === 4) score(b);
      else nb[adv - 1] = b;
      bases = nb;
    }
  }
  pit.outs += Math.min(outs, 3) - startOuts;
  return { runs, hits };
}

// Finishes a live game from its saved state (used by "Sim rest of game").
// stop = { inning, half } pauses before that half (used to start games in a later inning).
export function simRemaining(gs, home, away, stop = null) {
  const teams = { home, away };
  const lu = (side) => {
    const t = teams[side], L = gs.lineups[side];
    const byId = (id) => t.roster.find((p) => p.id === id);
    return { order: L.order.map(byId), sp: byId(L.positions.SP), def: Object.values(L.positions).map(byId), pen: L.reliever ? null : bestReliever(t) };
  };
  const L = { home: lu('home'), away: lu('away') };
  const box = gs.box;
  for (let guard = 0; guard < 60; guard++) {
    if (stop && gs.inning === stop.inning && gs.half === stop.half) return gs;
    const bat = gs.half === 'top' ? 'away' : 'home';
    const fld = bat === 'home' ? 'away' : 'home';
    const i = gs.inning - 1;
    const stopAt = bat === 'home' && gs.inning >= 9 ? gs.score.away - gs.score.home + 1 : Infinity;
    const bases = gs.bases.map((id) => (id ? teams[bat].roster.find((p) => p.id === id) || null : null));
    const st = { idx: gs.batIdx[bat] };
    const r = stopAt <= 0 ? { runs: 0, hits: 0 } : simHalf(L[bat], late(L[fld], gs.inning), st, box, gs.inning, { outs: gs.outs, bases, stopAt });
    gs.batIdx[bat] = st.idx;
    gs.score[bat] += r.runs;
    gs.hits[bat] += r.hits;
    gs.line[bat][i] = (Number(gs.line[bat][i]) || 0) + r.runs;
    gs.outs = 0; gs.balls = 0; gs.strikes = 0;
    gs.bases = [null, null, null];
    if (bat === 'away') {
      if (gs.inning >= 9 && gs.score.home > gs.score.away) { gs.line.home[i] = 'X'; break; }
      gs.half = 'bottom';
    } else {
      if (gs.inning >= 9 && gs.score.home !== gs.score.away) { if (gs.score.home > gs.score.away) gs.walkoff = true; break; }
      gs.half = 'top';
      gs.inning++;
    }
  }
  if (gs.score.home === gs.score.away) { gs.score.home++; } // safety valve
  gs.final = true;
  return gs;
}

// Simulates a full game; returns final score, linescore and box score.
export function simulateGame(home, away) {
  const H = lineupPlayers(home), A = lineupPlayers(away);
  const box = newBox();
  const line = { home: [], away: [] };
  const st = { home: { idx: 0 }, away: { idx: 0 } };
  let hs = 0, as = 0, hh = 0, ah = 0;
  for (const p of H.order) boxBat(box, p.id).g = 1;
  for (const p of A.order) boxBat(box, p.id).g = 1;
  boxPit(box, H.sp.id).g = 1;
  boxPit(box, A.sp.id).g = 1;
  for (let inn = 1; inn <= 30; inn++) {
    const top = simHalf(A, late(H, inn), st.away, box, inn);
    as += top.runs; ah += top.hits; line.away.push(top.runs);
    if (inn >= 9 && hs > as) { line.home.push('X'); break; }
    const bot = simHalf(H, late(A, inn), st.home, box, inn);
    hs += bot.runs; hh += bot.hits; line.home.push(bot.runs);
    if (inn >= 9 && hs !== as) break;
  }
  if (hs === as) { hs++; line.home[line.home.length - 1]++; } // safety valve, practically unreachable
  const winSP = hs > as ? H.sp : A.sp, loseSP = hs > as ? A.sp : H.sp;
  boxPit(box, winSP.id).w = 1;
  boxPit(box, loseSP.id).l = 1;
  return { homeScore: hs, awayScore: as, homeHits: hh, awayHits: ah, line, box };
}

// Re-runs a sim until the user's team wins with probability pWin (codes can raise it).
export function simulateGameFor(home, away, userIsHome, pWin) {
  const wantUserWin = Math.random() < pWin;
  let r;
  for (let i = 0; i < 40; i++) {
    r = simulateGame(home, away);
    const userWon = userIsHome ? r.homeScore > r.awayScore : r.awayScore > r.homeScore;
    if (userWon === wantUserWin) break;
  }
  return r;
}

export function simRemainingFor(gs, home, away, userSide, pWin) {
  const wantUserWin = Math.random() < pWin;
  let out = null;
  for (let i = 0; i < 60; i++) {
    const g = JSON.parse(JSON.stringify(gs));
    simRemaining(g, home, away);
    out = g;
    const userWon = userSide === 'home' ? g.score.home > g.score.away : g.score.away > g.score.home;
    if (userWon === wantUserWin) break;
  }
  Object.assign(gs, out);
  return gs;
}
