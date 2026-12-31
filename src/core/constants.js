/**
 * COORDINATE CONVENTION (SI units: metres, seconds, radians)
 *   x : across the table, + is right as seen by the human player
 *   y : up
 *   z : along the table. Human end is +z, opponent end is -z, net is z = 0
 *   "side" is +1 for the human end and -1 for the opponent end.
 */
export const TABLE = { halfW: 0.7625, halfL: 1.37, y: 0.76, thick: 0.03, netH: 0.1525, netHalfW: 0.915 };
export const BALL = { r: 0.02, m: 0.0027 };
export const AIR = { rho: 1.2, cd: 0.4, spinDecay: 0.12 };
export const G = 9.81;
/** Fixed physics rate, independent of the rendering frame rate. */
export const STEP = 1 / 240;
export const TABLE_SURFACE = { e: 0.89, mu: 0.25 };
export const FLOOR_SURFACE = { e: 0.72, mu: 0.4 };
/** Bounce-angle protection: max azimuth away from the table's long (z) axis. */
export const MAX_AZIMUTH = Math.PI / 3;
/** Rally speed progression: +perHit per successful shot, capped at max. */
export const RALLY = { perHit: 0.012, max: 1.3 };
export const RACKET_R = 0.085;
