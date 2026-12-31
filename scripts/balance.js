/** Headless AI-vs-AI balance report: npm run balance [difficultyA difficultyB styleA styleB matches] */
import { MatchSim } from '../src/gameplay/MatchSim.js';
import { AIController } from '../src/ai/AIController.js';
import { racketStats } from '../src/gameplay/equipmentStats.js';
import { STEP } from '../src/core/constants.js';

export function playMatch({ dA = 'medium', dB = 'medium', sA = 'allround', sB = 'allround', seed = 1, bestOf = 3, maxT = 1500 }) {
  const physics = racketStats().physics;
  const sim = new MatchSim({ players: [{ physics }, { physics }], bestOf, seed });
  sim.controllers = [new AIController({ style: sA, difficulty: dA, rng: sim.rng }), new AIController({ style: sB, difficulty: dB, rng: sim.rng })];
  sim.controllers.forEach((c, i) => c.attach(sim, i));
  const reasons = {}, rallies = []; let done = null, lets = 0;
  sim.on('point', (e) => { const k = `${e.reason}${e.last?.shot && e.reason !== 'Winner!' ? ' ' + e.last.shot : ''}`; reasons[k] = (reasons[k] || 0) + 1; rallies.push(e.rally); });
  sim.on('let', () => lets++);
  sim.on('match', (e) => { done = e; });
  sim.start();
  while (!done && sim.time < maxT) sim.step(STEP);
  return { done, reasons, rallies, time: sim.time, sim, lets };
}
if (process.argv[1]?.endsWith('balance.js')) {
  const [dA = 'medium', dB = 'medium', sA = 'allround', sB = 'allround', n = 6] = process.argv.slice(2);
  const R = {}, rl = []; let wins = 0, pts = [0, 0], lets = 0, t0 = Date.now(), fin = 0;
  for (let i = 0; i < n; i++) {
    const m = playMatch({ dA, dB, sA, sB, seed: i + 1 });
    fin += !!m.done; wins += m.done?.winner === 0; lets += m.lets; rl.push(...m.rallies);
    m.sim.stats.forEach((s, k) => { pts[k] += s.points; });
    for (const k in m.reasons) R[k] = (R[k] || 0) + m.reasons[k];
  }
  rl.sort((a, b) => a - b);
  console.log(`${dA}/${sA} vs ${dB}/${sB}: finished ${fin}/${n}, A wins ${wins}, points ${pts}, rally mean ${(rl.reduce((a, b) => a + b, 0) / rl.length).toFixed(1)} median ${rl[rl.length >> 1]} max ${rl.at(-1)}, lets ${lets}, ${Date.now() - t0} ms`);
  console.log(Object.entries(R).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => `${k}:${v}`).join(' | '));
}
