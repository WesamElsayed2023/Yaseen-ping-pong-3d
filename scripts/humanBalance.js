/**
 * Difficulty report: a simulated person plays through the real HumanController (default assists) against the AI.
 *   npm run balance:human [matchesPerCell]
 * The "person" only presses hit with imperfect timing and aims roughly, so this measures what players feel -
 * AI-vs-AI results cannot show that because the AI does not get the player's assists.
 */
import { MatchSim } from '../src/gameplay/MatchSim.js';
import { AIController } from '../src/ai/AIController.js';
import { HumanController } from '../src/input/HumanController.js';
import { defaultSettings } from '../src/data/settings.js';
import { racketStats } from '../src/gameplay/equipmentStats.js';
import { racketParts, STARTER } from '../src/data/items.js';
import { makeOpponent } from '../src/modes/opponents.js';
import { STEP } from '../src/core/constants.js';

/** timing: s.d. of the press in seconds, miss: chance of not reacting, aim: how often a corner is chosen, power: shot power range */
export const PEOPLE = {
  novice: { timing: 0.12, miss: 0.05, aim: 0.1, power: [0.45, 0.45], serve: 0.5, gear: {} },
  average: { timing: 0.08, miss: 0.02, aim: 0.35, power: [0.45, 0.6], serve: 0.7, gear: { wood: 'w_control', fh: 'r_allround', bh: 'r_allround' } },
  skilled: { timing: 0.045, miss: 0.008, aim: 0.65, power: [0.45, 0.8], serve: 0.9, gear: { wood: 'w_offensive', fh: 'r_offensive', bh: 'r_allround' } },
};
export function humanMatch({ person = 'average', difficulty = 'medium', style = 'allround', seed = 1, bestOf = 3, maxT = 2500 }) {
  const H = PEOPLE[person], gear = racketParts({ ...STARTER, ...H.gear }), op = makeOpponent({ style, difficulty, seed });
  const sim = new MatchSim({ players: [{ physics: racketStats(gear.wood, gear.fh, gear.bh).physics, speed: 3.5 }, { ...op, serveErr: 1.1 }], bestOf, seed, firstServer: seed % 2 }), r = sim.rng;
  const human = new HumanController({ move: { x: 0, z: 0 } }, defaultSettings()), ai = new AIController({ style, difficulty, rng: r }); ai.attach(sim, 1);
  const reasons = {}, rallies = []; let done = null, path = null, lead = 0, skip = false, last = null;
  const bot = { update: (dt, s, a) => {
    if (s.canServe(0)) s.toss(0, { spin: r.pick(['natural', 'top', 'back']), technique: 'standard', intensity: 0.6, power: 0.5, aimX: r.range(-0.6, 0.6), depth: 0, angle: 0, toss: 0.3 });
    if (s.path && s.path !== path) { if (s.ref.hits !== last) { last = s.ref.hits; lead = 0.2 + r.gauss() * H.timing; skip = r.next() < H.miss; human.aim = r.next() < H.aim ? { x: (s.athletes[1].pos.x > 0 ? -1 : 1) * r.range(0.4, 0.9), z: 0.75 } : { x: r.range(-0.3, 0.3), z: 0.7 }; } path = s.path; }
    if (s.phase === 'rally' && s.path?.side === 1 && !a.swing && !skip) { const i = s.intercept(0); if (i && i.t - s.world.time < lead) human.hit({ power: r.range(...H.power) }); }
    human.update(dt, s, a);
  }, serveQuality: H.serve };
  sim.controllers = [bot, ai];
  sim.on('point', (e) => { const k = `${e.winner ? 'AI' : 'YOU'}: ${e.reason} ${e.last?.shot || ''}`; reasons[k] = (reasons[k] || 0) + 1; rallies.push(e.rally); }); sim.on('match', (e) => { done = e; });
  sim.start(); while (!done && sim.time < maxT) sim.step(STEP);
  return { won: done?.winner === 0, done: !!done, points: sim.stats.map((s) => s.points), rallies, reasons };
}
export function cell(person, difficulty, n = 8, style = 'allround', offset = 0) {
  let wins = 0, p = [0, 0], rl = [], fin = 0; const R = {};
  for (let i = 0; i < n; i++) { const m = humanMatch({ person, difficulty, style, seed: offset + i + 1 }); wins += m.won; fin += m.done; p = p.map((v, k) => v + m.points[k]); rl.push(...m.rallies); for (const k in m.reasons) R[k] = (R[k] || 0) + m.reasons[k]; }
  return { wins, n, fin, share: p[0] / (p[0] + p[1]), rally: rl.reduce((a, b) => a + b, 0) / rl.length, R };
}
if (process.argv[1]?.endsWith('humanBalance.js')) {
  // One process per difficulty keeps this quick: npm run balance:human -- 8 hard
  const n = Number(process.argv[2]) || 8, only = process.argv[3];
  if (!only) { const { spawn } = await import('node:child_process'); for (const d of ['easy', 'medium', 'hard', 'expert']) spawn(process.execPath, [process.argv[1], String(n), d], { stdio: 'inherit' }); }
  else { const R = {}; console.log(only.padEnd(7) + Object.keys(PEOPLE).map((p) => { const c = cell(p, only, n); for (const k in c.R) R[k] = (R[k] || 0) + c.R[k]; return `${p} ${c.wins}/${c.n}${c.fin < n ? ' (' + (n - c.fin) + ' unfinished)' : ''} pts ${(c.share * 100).toFixed(0)}% rally ${c.rally.toFixed(1)}`; }).join('  |  ') + '\n        ' + Object.entries(R).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k}:${v}`).join(' | ')); }
}
