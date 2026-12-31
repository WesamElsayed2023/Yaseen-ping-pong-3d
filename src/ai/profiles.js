/** AI personalities and difficulty tuning. All values are plain data so they are easy to balance. */
export const STYLES = {
  beginner: { name: 'Beginner', desc: 'Slow and simple, makes frequent mistakes.', base: 2.15, move: 0.85, attack: 0.35, defend: 0.5, spin: 0.05, power: 0.6, err: 1.35, mistake: 1.8, fhBias: 0, serves: [['natural', 3], ['top', 1]], techniques: [['standard', 1]] },
  allround: { name: 'All-round', desc: 'Balanced game with no obvious weakness.', base: 2.1, move: 1, attack: 1, defend: 0.7, spin: 0.25, power: 0.9, err: 1, mistake: 1, fhBias: 0.12, serves: [['top', 2], ['back', 2], ['left', 1], ['right', 1]], techniques: [['standard', 3], ['short', 1], ['fastLong', 1]] },
  defensive: { name: 'Defensive', desc: 'Blocks, chops and long rallies away from the table.', base: 2.6, move: 1.12, attack: 0.3, defend: 2.4, spin: 0.2, power: 0.6, err: 0.82, mistake: 0.8, fhBias: 0, serves: [['back', 3], ['heavyBack', 1], ['backLeft', 1]], techniques: [['standard', 2], ['short', 2]] },
  attacker: { name: 'Attacker', desc: 'Powerful topspin, loops and smashes.', base: 2.05, move: 1.05, attack: 2.4, defend: 0.25, spin: 0.2, power: 1.2, err: 1.1, mistake: 1.05, fhBias: 0.3, serves: [['top', 3], ['heavyTop', 2], ['topRight', 1]], techniques: [['fastLong', 3], ['power', 2], ['standard', 1]] },
  spin: { name: 'Spin specialist', desc: 'Deceptive serves and combined spins.', base: 2.15, move: 1, attack: 1.4, defend: 0.7, spin: 0.75, power: 0.85, err: 1, mistake: 1, fhBias: 0.2, serves: [['topLeft', 2], ['topRight', 2], ['backLeft', 2], ['backRight', 2], ['heavyBack', 1], ['heavyTop', 1]], techniques: [['deceptive', 3], ['short', 2], ['twoBounce', 2], ['lowNet', 1]] },
  pro: { name: 'Professional', desc: 'Adapts to your weaknesses and picks smart placements.', base: 2.1, move: 1.1, attack: 1.7, defend: 0.7, spin: 0.45, power: 1.05, err: 0.88, mistake: 0.7, fhBias: 0.25, adapt: true, serves: [['backLeft', 2], ['backRight', 2], ['topLeft', 1], ['heavyBack', 2], ['heavyTop', 1]], techniques: [['short', 2], ['twoBounce', 2], ['deceptive', 2], ['fastLong', 2], ['lowNet', 1]] },
};
export const STYLE_ORDER = Object.keys(STYLES);

/** react s, move m/s, predict m of noise, err placement-noise multiplier, misread spin-reading noise, mistake whiff chance. */
export const DIFFICULTY = {
  easy:   { name: 'Easy',   react: 0.34, move: 2.5, predict: 0.13, err: 1.7, misread: 0.3,  assist: 0.5, mistake: 0.07,  place: 0.1,  power: 0.45, qMin: 0.3,  skill: 0.15, serveQ: 0.6,  pace: 0.72, reward: 0.7 },
  medium: { name: 'Medium', react: 0.26, move: 3.1, predict: 0.08, err: 0.82, misread: 0.16, assist: 0.65, mistake: 0.025, place: 0.35, power: 0.7,  qMin: 0.5,  skill: 0.45, serveQ: 0.75, pace: 0.8, reward: 1 },
  hard:   { name: 'Hard',   react: 0.19, move: 3.7, predict: 0.05, err: 0.74, misread: 0.08, assist: 0.8, mistake: 0.01, place: 0.6,  power: 0.88, qMin: 0.7,  skill: 0.75, serveQ: 0.88, pace: 0.88, reward: 1.6 },
  expert: { name: 'Expert', react: 0.14, move: 4.3, predict: 0.03, err: 0.56, misread: 0.045, assist: 0.9, mistake: 0.004, place: 0.8,  power: 1,    qMin: 0.82, skill: 1,    serveQ: 0.95, pace: 0.96, reward: 2.4 },
};
export const DIFFICULTY_ORDER = Object.keys(DIFFICULTY);
