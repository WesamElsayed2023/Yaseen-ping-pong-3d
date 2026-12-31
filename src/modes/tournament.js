/** Knock-out tournaments for 4, 8 or 16 players. State is plain JSON so it is saved with the profile. */
import { RNG } from '../core/math.js';
import { NAMES } from './opponents.js';

const STYLES = ['allround', 'defensive', 'attacker', 'spin', 'pro'], UP = { easy: 'medium', medium: 'hard', hard: 'expert', expert: 'expert' };
export const roundName = (n) => ({ 2: 'Final', 4: 'Semi-finals', 8: 'Quarter-finals', 16: 'Round of 16' })[n];
export const PRIZE = { easy: 1, medium: 1.6, hard: 2.6, expert: 4 };
export const prizeFor = (t) => Math.round(({ 4: 200, 8: 380, 16: 650 })[t.size] * PRIZE[t.difficulty]);

export function createTournament({ size = 8, difficulty = 'medium', bestOf = 3, playerName, seed = Date.now() % 1e6 }) {
  const r = new RNG(seed), names = [...NAMES].sort(() => r.next() - 0.5).slice(0, size - 1);
  const entrants = [{ name: playerName, you: true }, ...names.map((name, i) => ({ name, style: r.pick(STYLES), seed: seed + i * 31, power: r.range(0.3, 1) }))];
  const order = entrants.map((_, i) => i).sort(() => r.next() - 0.5);
  return { size, difficulty, bestOf, entrants, rounds: [order], results: [], status: 'active', venue: size === 4 ? 'club' : size === 8 ? 'stadium' : 'arena' };
}
export const currentRound = (t) => t.rounds[t.rounds.length - 1];
export function nextOpponent(t) {
  const r = currentRound(t), i = r.indexOf(0), e = t.entrants[r[i ^ 1]], final = r.length === 2;
  // The final is one notch tougher for mid-size and large events.
  return { ...e, difficulty: final && t.size > 4 ? UP[t.difficulty] : t.difficulty };
}
/** Records the player's result and simulates the other ties. Returns {champion, out, round}. */
export function advance(t, won, rng = new RNG()) {
  const r = currentRound(t), next = [], res = [];
  for (let i = 0; i < r.length; i += 2) {
    const [a, b] = [r[i], r[i + 1]]; let w;
    if (a === 0 || b === 0) w = won ? 0 : a || b;
    else { const pa = t.entrants[a].power, pb = t.entrants[b].power; w = rng.next() < pa / (pa + pb) ? a : b; }
    next.push(w); res.push(w);
  }
  t.results.push(res); const round = roundName(r.length);
  if (!won) { t.status = 'out'; return { out: true, round }; }
  if (next.length === 1) { t.status = 'won'; t.rounds.push(next); return { champion: true, round }; }
  t.rounds.push(next); return { round, next: roundName(next.length) };
}
