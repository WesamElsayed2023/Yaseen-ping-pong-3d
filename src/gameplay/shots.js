/**
 * Shot catalogue. speed m/s, top/side rad/s, clear = wanted net clearance (m), depth 0..1 = default landing depth.
 * comp = how well the stroke copes with incoming topspin / backspin / sidespin (1 = fully compensated).
 * arc: fixed flight time for lobs. diff: difficulty multiplier on placement error.
 */
export const SHOTS = {
  drive:   { name: 'Drive',     speed: 9.2,  top: 110,  side: 0,   clear: 0.09, depth: 0.78, comp: { top: 0.96, back: 0.72, side: 0.85 }, diff: 0.85, windup: 0.34, lift: 0.05 },
  loop:    { name: 'Loop',      speed: 8.8,  top: 310,  side: 0,   clear: 0.16, depth: 0.8,  comp: { top: 0.86, back: 1.0,  side: 0.9 },  diff: 1.05, windup: 0.45, lift: 0.32 },
  smash:   { name: 'Smash',     speed: 15,   top: 40,   side: 0,   clear: 0.035,depth: 0.75, comp: { top: 0.95, back: 0.85, side: 0.9 },  diff: 1.35, windup: 0.5,  lift: -0.2, minY: 1.08 },
  push:    { name: 'Push',      speed: 4.6,  top: -150, side: 0,   clear: 0.06, depth: 0.55, comp: { top: 0.6,  back: 1.0,  side: 0.9 },  diff: 0.8,  windup: 0.2,  lift: -0.05 },
  block:   { name: 'Block',     speed: 6.8,  top: 25,   side: 0,   clear: 0.07, depth: 0.65, comp: { top: 0.97, back: 0.65, side: 0.85 }, diff: 0.75, windup: 0.12, lift: 0 },
  chop:    { name: 'Chop',      speed: 5.8,  top: -330, side: 0,   clear: 0.07, depth: 0.75, comp: { top: 1.0,  back: 0.8,  side: 0.88 }, diff: 1.0,  windup: 0.4,  lift: -0.35 },
  counter: { name: 'Counter',   speed: 11.5, top: 150,  side: 0,   clear: 0.06, depth: 0.82, comp: { top: 1.0,  back: 0.6,  side: 0.85 }, diff: 1.15, windup: 0.28, lift: 0.08 },
  lob:     { name: 'Lob',       speed: 5,    top: 150,  side: 0,   clear: 0.5,  depth: 0.88, comp: { top: 1.0,  back: 0.95, side: 0.95 }, diff: 0.9,  windup: 0.3,  lift: 0.3, arc: 1.05 },
  defend:  { name: 'Defensive', speed: 6,    top: -50,  side: 0,   clear: 0.13, depth: 0.7,  comp: { top: 0.98, back: 0.95, side: 0.95 }, diff: 0.6,  windup: 0.18, lift: 0 },
  special: { name: 'Special',   speed: 11.5, top: 270,  side: 230, clear: 0.07, depth: 0.85, comp: { top: 1.0,  back: 1.0,  side: 1.0 },  diff: 0.8,  windup: 0.5,  lift: 0.3 },
};
/** Order cycled with Q. "auto" picks a sensible stroke for the incoming ball. */
export const SHOT_ORDER = ['auto', 'drive', 'loop', 'counter', 'smash', 'push', 'chop', 'block', 'defend', 'lob', 'special'];

/** Spin modifiers cycled with E. top/side are added to / override the stroke's own spin. */
export const SPINS = {
  natural:   { name: 'Natural',      color: '#dfe9ff' },
  top:       { name: 'Topspin',      color: '#ff8a2b', top: 220, side: 0 },
  back:      { name: 'Backspin',     color: '#35b6ff', top: -210, side: 0 },
  left:      { name: 'Left side',    color: '#b06bff', top: 20, side: 230 },
  right:     { name: 'Right side',   color: '#41e08a', top: 20, side: -230 },
  topLeft:   { name: 'Top + left',   color: '#ff5fa8', top: 190, side: 170 },
  topRight:  { name: 'Top + right',  color: '#ffd23f', top: 190, side: -170 },
  backLeft:  { name: 'Back + left',  color: '#6f7bff', top: -180, side: 170 },
  backRight: { name: 'Back + right', color: '#2fe0d0', top: -180, side: -170 },
  heavyTop:  { name: 'Heavy topspin',  color: '#ff4a1c', top: 370, side: 0 },
  heavyBack: { name: 'Heavy backspin', color: '#1f7bff', top: -350, side: 0 },
};
export const SPIN_ORDER = Object.keys(SPINS);
export const SERVE_SPINS = ['natural', 'top', 'back', 'left', 'right', 'topLeft', 'topRight', 'backLeft', 'backRight', 'heavyTop', 'heavyBack'];

/** Serve techniques: speed, landing depth range on the receiver's side, net clearance. */
export const TECHNIQUES = {
  standard:  { name: 'Standard',      speed: 5.8, depth: 0.62, clear: 0.07, desc: 'Balanced trajectory and bounce.' },
  short:     { name: 'Short',         speed: 4.2, depth: 0.24, clear: 0.05, desc: 'Drops just over the net.' },
  twoBounce: { name: 'Two-bounce',    speed: 3.8, depth: 0.2,  clear: 0.045, second: true, desc: 'Would bounce twice on the far side.' },
  fastLong:  { name: 'Fast long',     speed: 8.4, depth: 0.92, clear: 0.05, desc: 'Deep and quick to the end line.' },
  deceptive: { name: 'Deceptive',     speed: 5.6, depth: 0.5,  clear: 0.06, hide: true, desc: 'Hides the spin from the receiver.' },
  lowNet:    { name: 'Low clearance', speed: 5.6, depth: 0.55, clear: 0.018, risk: 1.2, desc: 'Skims the tape. Risky.' },
  power:     { name: 'Power',         speed: 10,  depth: 0.88, clear: 0.045, risk: 1.4, desc: 'Fastest serve, less precise.' },
};
export const TECHNIQUE_ORDER = Object.keys(TECHNIQUES);

export const defaultServe = () => ({ spin: 'natural', technique: 'standard', intensity: 0.7, power: 0.5, aimX: 0, depth: 0, angle: 0, toss: 0.3 });
