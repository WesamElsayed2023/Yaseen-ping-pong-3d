/** Official scoring: 11 points, win by 2, serve changes every 2 points (every point from 10-10), best of N. */
export class Score {
  constructor({ bestOf = 3, firstServer = 0, state = null } = {}) {
    this.bestOf = bestOf; this.need = Math.ceil(bestOf / 2);
    this.points = [0, 0]; this.games = [0, 0]; this.history = [];
    this.firstServer = firstServer; // server of the first point of the first game
    this.winner = null;
    if (state) Object.assign(this, structuredClone(state));
  }
  get gameNumber() { return this.games[0] + this.games[1] + (this.winner === null ? 1 : 0); }
  get deuce() { return this.points[0] >= 10 && this.points[1] >= 10; }
  get server() {
    const start = (this.firstServer + this.games[0] + this.games[1]) % 2;
    const n = this.points[0] + this.points[1];
    return (start + (this.deuce ? n : Math.floor(n / 2))) % 2;
  }
  /** Player index at game or match point, else null. */
  get gamePoint() {
    for (const i of [0, 1]) if (this.points[i] >= 10 && this.points[i] - this.points[1 - i] >= 1) return i;
    return null;
  }
  award(i) {
    if (this.winner !== null) return { point: null };
    this.points[i]++;
    const res = { point: i, game: null, match: null, points: [...this.points] };
    if (this.points[i] >= 11 && this.points[i] - this.points[1 - i] >= 2) {
      this.history.push([...this.points]);
      this.games[i]++; res.game = i;
      if (this.games[i] >= this.need) { this.winner = i; res.match = i; }
      else this.points = [0, 0];
    }
    return res;
  }
  serialize() {
    const { bestOf, need, points, games, history, firstServer, winner } = this;
    return structuredClone({ bestOf, need, points, games, history, firstServer, winner });
  }
}
