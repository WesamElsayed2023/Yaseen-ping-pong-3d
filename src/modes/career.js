/** 20-step career ladder across five leagues. */
const L = (league, color, venue, bestOf, list) => list.map(([name, style, difficulty, reward]) => ({ league, color, venue, bestOf, name, style, difficulty, reward }));
export const CAREER = [
  ...L('Local League', '#41e08a', 'hall', 3, [['Timmy Brooks', 'beginner', 'easy', 0.7], ['Leo Marin', 'beginner', 'easy', 0.8], ['Sofia Rossi', 'allround', 'easy', 0.9], ['Hugo Blanc', 'defensive', 'easy', 1]]),
  ...L('City Circuit', '#3aa0ff', 'club', 3, [['Raj Patel', 'allround', 'medium', 1], ['Ella Lind', 'defensive', 'medium', 1.1], ['Mateo Cruz', 'attacker', 'medium', 1.2], ['Amira Nour', 'spin', 'medium', 1.3]]),
  ...L('National Tour', '#b06bff', 'outdoor', 3, [['Emil Novak', 'attacker', 'medium', 1.4], ['Omar Hadid', 'pro', 'medium', 1.5], ['Nils Berg', 'defensive', 'hard', 1.6], ['Yuna Park', 'spin', 'hard', 1.7]]),
  ...L('Pro Series', '#ff8a2b', 'stadium', 5, [['Lucas Alves', 'attacker', 'hard', 1.8], ['Karim Saleh', 'allround', 'hard', 1.9], ['Mina Tanaka', 'pro', 'hard', 2], ['Ivan Petrov', 'defensive', 'expert', 2.2]]),
  ...L('World Championship', '#ffcf3f', 'arena', 5, [['Zoe Hart', 'spin', 'expert', 2.4], ['Viktor Hale', 'attacker', 'expert', 2.6], ['Kenji Sato', 'allround', 'expert', 2.8], ['Chen Hao', 'pro', 'expert', 3.5]]),
].map((o, i) => ({ ...o, stage: i, seed: 1000 + i * 17 }));
/** Items gifted for finishing each league. */
export const LEAGUE_GIFTS = { 3: 'h_red', 7: 'c_club', 11: 's_chevron', 15: 'u_tour', 19: 'w_pro' };
export const rankFor = (points) => Math.max(1, 500 - Math.floor(points * 1.42));
export function applyCareerResult(progress, opp, won) {
  const c = progress.p.career; c.played++; let gift = null, first = false;
  if (won) {
    c.points += Math.round(8 + opp.reward * 7);
    if (opp.stage === c.stage) { c.stage++; first = true; const g = LEAGUE_GIFTS[opp.stage]; if (g && !progress.p.owned[g]) { progress.p.owned[g] = true; gift = g; } }
  } else c.points = Math.max(0, c.points - 3);
  progress.save(); return { gift, first, rank: rankFor(c.points) };
}
