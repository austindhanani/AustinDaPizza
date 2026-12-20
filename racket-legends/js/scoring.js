// Tennis scoring: points (love/15/30/40, deuce, advantage), games, tiebreaks, sets, match,
// plus serve rotation for teams of any size.

const NAMES = ['0', '15', '30', '40'];

export class TennisScore {
  // winByTwo: classic sets (win by 2, tiebreak at G-G). Otherwise a set is simply first to G games.
  constructor({ gamesPerSet = 6, setsToWin = 1, teamSize = 1, firstServingTeam = 0, winByTwo = false } = {}) {
    this.gamesPerSet = gamesPerSet;
    this.winByTwo = winByTwo;
    this.setsToWin = setsToWin;
    this.teamSize = teamSize;
    this.points = [0, 0];
    this.games = [0, 0];
    this.sets = [0, 0];
    this.setHistory = [];
    this.tiebreak = false;
    this.servingTeam = firstServingTeam;
    this.serverIdx = [0, 0];
    this.winner = -1;
  }

  get currentSet() { return this.sets[0] + this.sets[1] + 1; }
  get pointsInGame() { return this.points[0] + this.points[1]; }
  // Serve from the deuce (right) court on even point counts, ad (left) court on odd.
  get deuceSide() { return this.pointsInGame % 2 === 0; }

  serverOf(team) { return this.serverIdx[team] % this.teamSize; }

  // Receiver within the receiving team rotates every point so every teammate gets returns.
  receiverIndex() { return this.pointsInGame % this.teamSize; }

  _rotateServe() {
    this.serverIdx[this.servingTeam] = (this.serverIdx[this.servingTeam] + 1) % this.teamSize;
    this.servingTeam = 1 - this.servingTeam;
  }

  // Returns an event describing what the point completed: point | game | set | match.
  awardPoint(team) {
    if (this.winner >= 0) return { type: 'match', team: this.winner };
    const o = 1 - team;
    this.points[team]++;

    if (this.tiebreak) {
      const total = this.pointsInGame;
      if (this.points[team] >= 7 && this.points[team] - this.points[o] >= 2) {
        return this._winGame(team, true);
      }
      // Tiebreak serve: first server serves 1 point, then alternate every 2 points.
      if (total % 2 === 1) this._rotateServe();
      return { type: 'point', team };
    }

    if (this.points[team] >= 4 && this.points[team] - this.points[o] >= 2) {
      return this._winGame(team, false);
    }
    return { type: 'point', team };
  }

  _winGame(team, wasTiebreak) {
    const o = 1 - team;
    this.games[team]++;
    this.points = [0, 0];
    if (!wasTiebreak) this._rotateServe();
    else this.servingTeam = 1 - this.servingTeam;

    const G = this.gamesPerSet;
    const setWon = wasTiebreak || (this.games[team] >= G && (!this.winByTwo || this.games[team] - this.games[o] >= 2));
    if (setWon) {
      this.sets[team]++;
      this.setHistory.push([this.games[0], this.games[1]]);
      this.games = [0, 0];
      this.tiebreak = false;
      if (this.sets[team] >= this.setsToWin) {
        this.winner = team;
        return { type: 'match', team };
      }
      return { type: 'set', team };
    }
    if (this.games[0] === G && this.games[1] === G) this.tiebreak = true;
    return { type: 'game', team, tiebreakStarts: this.tiebreak };
  }

  // Display strings for the current game's points.
  pointText(team) {
    const p = this.points[team], q = this.points[1 - team];
    if (this.tiebreak) return String(p);
    if (p >= 3 && q >= 3) {
      if (p === q) return '40';
      return p > q ? 'AD' : '40';
    }
    return NAMES[Math.min(p, 3)];
  }

  status() {
    const [a, b] = this.points;
    if (this.tiebreak) return 'TIEBREAK';
    if (a >= 3 && b >= 3) {
      if (a === b) return 'DEUCE';
      return 'ADVANTAGE';
    }
    return '';
  }

  // Break/set/match point info for the leading team, if any.
  pressure() {
    for (const t of [0, 1]) {
      const o = 1 - t;
      const p = this.points[t], q = this.points[o];
      const wouldWinGame = this.tiebreak ? (p + 1 >= 7 && p + 1 - q >= 2) : (p + 1 >= 4 && p + 1 - q >= 2);
      if (!wouldWinGame) continue;
      const g = this.games[t] + 1, h = this.games[o];
      const wouldWinSet = this.tiebreak || (g >= this.gamesPerSet && (!this.winByTwo || g - h >= 2));
      if (wouldWinSet && this.sets[t] + 1 >= this.setsToWin) return { team: t, kind: 'MATCH POINT' };
      if (wouldWinSet) return { team: t, kind: 'SET POINT' };
      if (t !== this.servingTeam) return { team: t, kind: 'BREAK POINT' };
      return { team: t, kind: 'GAME POINT' };
    }
    return null;
  }
}
