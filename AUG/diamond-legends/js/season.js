// Season: schedule, standings, league simulation, rotation, diamonds, draft.
import { shuffle, dateKey, parseKey, pick } from './util.js';
import { OPPONENTS, makeOpponent, autoLineup, getNextId, ensurePitching, refreshRating, isPitcher, makeProspect, ATTRS, ensureDH, tradeValue, makePlayer, assignNumbers } from './data.js';
import { simulateGame, applyBox } from './game/sim.js';

export const SEASON_GAMES = 24;
export const GOAL_WINS = 14;

export function newSeason(userTeam, year = 2027) {
  const teams = { USER: userTeam };
  for (const def of OPPONENTS) teams[def.key] = makeOpponent(def);
  const season = {
    year,
    teams,
    records: {},
    schedule: [],
    leagueResults: {},
    index: 0,
    phase: 'regular',
    inProgress: null,
  };
  for (const id in teams) season.records[id] = emptyRecord();
  buildSchedule(season);
  return season;
}

function emptyRecord() {
  return { w: 0, l: 0, rs: 0, ra: 0, hw: 0, hl: 0, aw: 0, al: 0, streak: '' };
}

function buildSchedule(season) {
  const opps = [];
  for (const def of OPPONENTS) for (let i = 0; i < SEASON_GAMES / OPPONENTS.length; i++) opps.push(def.key);
  // Shuffle while avoiding the same opponent in back-to-back games where possible.
  let order;
  for (let tries = 0; tries < 50; tries++) {
    order = shuffle(opps);
    if (order.every((o, i) => i === 0 || o !== order[i - 1])) break;
  }
  const d = new Date(season.year, 3, 2); // April 2
  let homeToggle = Math.random() < 0.5;
  order.forEach((opp, i) => {
    if (d.getDay() === 1) d.setDate(d.getDate() + 1); // Mondays are off days
    homeToggle = i % 3 === 0 ? !homeToggle : homeToggle;
    const home = homeToggle ? 'USER' : opp;
    season.schedule.push({ date: dateKey(d), type: 'game', home, away: home === 'USER' ? opp : 'USER', result: null });
    d.setDate(d.getDate() + 1);
  });
}

export const userTeam = (season) => season.teams.USER;
export const currentEvent = (season) => season.schedule[season.index] || null;
export const opponentOf = (ev) => (ev.home === 'USER' ? ev.away : ev.home);

export function recordGame(season, homeId, awayId, hs, as) {
  const H = season.records[homeId], A = season.records[awayId];
  const homeWin = hs > as;
  H.rs += hs; H.ra += as; A.rs += as; A.ra += hs;
  if (homeWin) { H.w++; H.hw++; A.l++; A.al++; } else { A.w++; A.aw++; H.l++; H.hl++; }
  H.streak = nextStreak(H.streak, homeWin);
  A.streak = nextStreak(A.streak, !homeWin);
}

function nextStreak(s, win) {
  const c = win ? 'W' : 'L';
  if (s && s[0] === c) return c + (parseInt(s.slice(1), 10) + 1);
  return c + '1';
}

// Other league games played on the same date as the user's event.
export function simLeagueDay(season, date, busy) {
  const ids = shuffle(Object.keys(season.teams).filter((id) => !busy.includes(id)));
  const results = [];
  for (let i = 0; i + 1 < ids.length; i += 2) {
    const home = season.teams[ids[i]], away = season.teams[ids[i + 1]];
    const r = simulateGame(home, away);
    applyBox([home, away], r.box);
    recordGame(season, home.id, away.id, r.homeScore, r.awayScore);
    rotateStarter(home);
    rotateStarter(away);
    results.push({ home: home.id, away: away.id, hs: r.homeScore, as: r.awayScore });
  }
  season.leagueResults[date] = (season.leagueResults[date] || []).concat(results);
}

// Advance a team's starting pitcher to the next arm in the rotation.
export function rotateStarter(team) {
  ensurePitching(team);
  team.rotIdx = ((team.rotIdx || 0) + 1) % team.rotation.length;
  setStarter(team);
}

// Put the rotation's next starter into the SP slot (and the pitcher's batting spot).
export function setStarter(team) {
  ensurePitching(team);
  const next = team.rotation[(team.rotIdx || 0) % team.rotation.length];
  const cur = team.lineup.positions.SP;
  if (next == null || next === cur) return;
  const elsewhere = Object.entries(team.lineup.positions).find(([k, id]) => id === next && k !== 'SP');
  if (elsewhere) return;
  team.lineup.positions.SP = next;
  team.lineup.order = team.lineup.order.map((id) => (id === cur ? next : id));
}

export const CHAMPION_BONUS = 1000;

// Diamonds for a win: 100 for 1-5 runs, 175 for 6+.
export function diamondReward(userScore, oppScore) {
  if (userScore <= oppScore) return 0;
  return userScore - oppScore >= 6 ? 175 : 100;
}

// Called once a user game (live or simmed) is final.
export function finishUserGame(season, result) {
  const ev = currentEvent(season);
  ev.result = result;
  const home = season.teams[ev.home], away = season.teams[ev.away];
  applyBox([home, away], result.box);
  delete ev.result.box;
  delete ev.result.lineups;
  // Diamonds and prospect development for your team.
  const user = season.teams.USER;
  const us = ev.home === 'USER' ? result.homeScore : result.awayScore;
  const them = ev.home === 'USER' ? result.awayScore : result.homeScore;
  const reward = diamondReward(us, them);
  user.diamonds = (user.diamonds || 0) + reward;
  if (ev.result.summary) ev.result.summary.diamonds = reward;
  ev.result.diamonds = reward;
  developProspects(user);
  if (ev.type === 'final') {
    season.phase = 'complete';
    season.champion = result.homeScore > result.awayScore ? ev.home : ev.away;
  } else {
    recordGame(season, ev.home, ev.away, result.homeScore, result.awayScore);
    simLeagueDay(season, ev.date, [ev.home, ev.away]);
  }
  rotateStarter(home);
  rotateStarter(away);
  season.inProgress = null;
  advance(season);
}

function advance(season) {
  season.index++;
  if (season.index >= season.schedule.length && season.phase === 'regular') setupFinal(season);
}

export function standings(season) {
  const rows = Object.keys(season.teams).map((id) => ({ id, team: season.teams[id], ...season.records[id] }));
  rows.forEach((r) => (r.pct = r.w + r.l ? r.w / (r.w + r.l) : 0));
  rows.sort((a, b) => b.pct - a.pct || (b.rs - b.ra) - (a.rs - a.ra) || b.w - a.w);
  const top = rows[0];
  rows.forEach((r) => (r.gb = ((top.w - r.w) + (r.l - top.l)) / 2));
  return rows;
}

// Top two finishers meet in a one-game Diamond Championship.
function setupFinal(season) {
  const rows = standings(season);
  const [a, b] = rows;
  season.finalists = [a.id, b.id];
  if (a.id !== 'USER' && b.id !== 'USER') {
    const r = simulateGame(season.teams[a.id], season.teams[b.id]);
    season.champion = r.homeScore > r.awayScore ? a.id : b.id;
    season.finalResult = { home: a.id, away: b.id, hs: r.homeScore, as: r.awayScore };
    season.phase = 'complete';
    return;
  }
  const last = parseKey(season.schedule[season.schedule.length - 1].date);
  last.setDate(last.getDate() + 2);
  season.schedule.push({ date: dateKey(last), type: 'final', home: a.id, away: b.id, result: null });
  season.phase = 'championship';
}


// Start a fresh season with the same franchise (roster kept, stats reset).
// Drafted players grow toward their potential as they play.
export function developProspects(team) {
  for (const p of team.roster) {
    if (!p.pot || p.ovr >= p.pot || Math.random() > 0.35) continue;
    const keys = isPitcher(p) ? ['pitching', 'arm'] : ['speed', 'contact', 'power', 'arm'];
    const a = keys[Math.floor(Math.random() * keys.length)];
    p.attrs[a] = Math.min(99, p.attrs[a] + 1);
    refreshRating(p);
  }
}

// Older saves: add rotations/bullpens, new overalls, and delete every trade day (past or future).
export function migrateSeason(season) {
  for (const t of Object.values(season.teams)) {
    for (const p of t.roster) refreshRating(p);
    ensurePitching(t);
    autoLineupIfBroken(t);
  }
  const before = season.schedule.slice(0, season.index).filter((e) => e.type === 'trade').length;
  season.schedule = season.schedule.filter((e) => e.type !== 'trade');
  season.index = Math.max(0, season.index - before);
  delete season.tradePools;
  delete season.tradeLog;
  if (season.index >= season.schedule.length && season.phase === 'regular') setupFinal(season);
  if (season.teams.USER.diamonds == null) season.teams.USER.diamonds = 0;
}

// Draft: 5 rounds, 10 prospects per round.
// Before it starts you release 1 player; he joins the draft as a free agent
// and other teams may sign him each round.
export const RELEASE_COUNT = 1;
export function newDraft() {
  return { stage: 'release', round: 1, pool: Array.from({ length: 10 }, () => makeProspect(1)), picks: [], log: [], fa: [], released: [] };
}

export function releasePlayers(team, ids) {
  const out = team.roster.filter((p) => ids.includes(p.id));
  team.roster = team.roster.filter((p) => !ids.includes(p.id));
  team.rotation = (team.rotation || []).filter((id) => !ids.includes(id));
  team.bullpen = (team.bullpen || []).filter((id) => !ids.includes(id));
  if (team.rotation.length) team.rotIdx = (team.rotIdx || 0) % team.rotation.length;
  autoLineupIfBroken(team);
  return out;
}

export function rollover(oldSeason) {
  const user = oldSeason.teams.USER;
  for (const p of user.roster) {
    p.bat = { g: 0, pa: 0, ab: 0, h: 0, d: 0, t: 0, hr: 0, rbi: 0, r: 0, bb: 0, k: 0 };
    p.pit = { g: 0, outs: 0, h: 0, r: 0, bb: 0, k: 0, hr: 0, w: 0, l: 0 };
    p.age++;
  }
  ensurePitching(user);
  autoLineupIfBroken(user);
  // Diamonds reset every season (upgrades and overalls are kept); champions start with a bonus.
  user.diamonds = oldSeason.champion === 'USER' ? CHAMPION_BONUS : 0;
  user.redeemed = {}; // diamond codes (BONUS, FREE) can be used again each season
  const s = newSeason(user, oldSeason.year + 1);
  s.titles = (oldSeason.titles || 0) + (oldSeason.champion === 'USER' ? 1 : 0);
  return s;
}

// Trade one of your players away for diamonds. If that leaves a hole in the roster
// (5 SP, 4 RP, 9 hitters), a low-rated minor leaguer is called up to fill it.
export const MIN_HITTERS = 9;
export function tradePlayer(season, id) {
  const team = season.teams.USER;
  const p = team.roster.find((q) => q.id === id);
  if (!p || season.inProgress) return null;
  const value = tradeValue(p);
  releasePlayers(team, [id]);
  // Undo the AUSTIN code boost before he leaves (it only applies to your team).
  if (p.boost) { for (const a of ATTRS) p.attrs[a] -= p.boost[a] || 0; delete p.boost; refreshRating(p); }
  const others = Object.values(season.teams).filter((t) => !t.user);
  const dest = others[Math.floor(Math.random() * others.length)];
  dest.roster.push(p);
  assignNumbers(dest.roster);
  const before = team.roster.length;
  const hitters = team.roster.filter((q) => !isPitcher(q));
  for (let n = hitters.length; n < MIN_HITTERS; n++) team.roster.push(makePlayer(isPitcher(p) ? 'LF' : p.pos, 44));
  ensurePitching(team, 44);
  assignNumbers(team.roster);
  const callups = team.roster.slice(before);
  autoLineupIfBroken(team);
  team.diamonds = (team.diamonds || 0) + value;
  return { value, to: dest, callups };
}

export function autoLineupIfBroken(team) {
  const ids = new Set(team.roster.map((p) => p.id));
  const lu = team.lineup;
  const ok = lu && Object.values(lu.positions).every((id) => ids.has(id)) && lu.order.length === 9 && lu.order.every((id) => ids.has(id))
    && (lu.dh == null || (ids.has(lu.dh) && lu.order.includes(lu.dh)));
  if (!ok) autoLineup(team);
  else ensureDH(team);
}

export { getNextId, pick };
