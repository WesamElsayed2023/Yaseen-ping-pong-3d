/**
 * Rally rules state machine. Sides are +1 / -1. Feed it contacts; it returns null or a verdict:
 * {winner: side, reason} | {let: true}
 */
export class Referee {
  constructor() { this.idle(); }
  idle() { this.stage = 'idle'; this.hitter = 0; this.hits = 0; this.netTouched = false; }

  hit(side) {
    if (this.stage === 'idle') { this.stage = 'serveOwn'; this.server = side; }
    else this.stage = 'toFar';
    this.hitter = side; this.hits++;
    this.netTouched = false;
    return null;
  }
  net() { if (this.stage !== 'idle') this.netTouched = true; return null; }

  table(side) {
    const h = this.hitter;
    switch (this.stage) {
      case 'serveOwn':
        if (side !== h) return this.end(-h, 'Service fault: missed own side');
        this.stage = 'serveFar'; return null;
      case 'serveFar':
        if (side === h) return this.end(-h, 'Service fault: double bounce');
        if (this.netTouched) { this.stage = 'idle'; return { let: true }; }
        this.stage = 'live'; return null;
      case 'toFar':
        if (side === h) return this.end(-h, this.netTouched ? 'Into the net' : 'Hit own side');
        this.stage = 'live'; return null;
      case 'live':
        return this.end(h, side === h ? 'Return missed' : 'Double bounce');
      default: return null;
    }
  }
  /** Floor, table side, or anything else that ends play. */
  out() {
    const h = this.hitter;
    switch (this.stage) {
      case 'idle': return null;
      case 'serveOwn': case 'serveFar': return this.end(-h, this.netTouched ? 'Service fault: net' : 'Service fault: out');
      case 'toFar': return this.end(-h, this.netTouched ? 'Into the net' : 'Out');
      default: return this.end(h, this.hits === 1 ? 'Ace!' : 'Winner!');
    }
  }
  /** The receiver may strike only after the ball bounced on their side. */
  canHit(side) { return this.stage === 'live' && side !== this.hitter; }
  end(winner, reason) { this.stage = 'idle'; return { winner, reason }; }
}
