// What a ride is worth. Staying on and doing tricks make one score: every second pays, every trick pays, and each gear multiplies both.
export const GEAR = 9;   // seconds in a gear
export const PTS = { second: 100, trick: [0, 250, 500, 1000, 2500], buck: 50, eight: 500 };   // a trick, a big one, a crazy one, the signature. buck: each one ridden out during a trick. eight: a qualified ride
export const gearAt = t => 1 + Math.floor(t / GEAR + 1e-9);
export const pay = (points, gear) => points * Math.max(1, gear || 1);
export const timePoints = t => { const k = Math.floor(t * 10 + 1e-6), G = GEAR * 10, full = Math.floor(k / G); return PTS.second / 10 * (G * full * (full + 1) / 2 + (k - G * full) * (full + 1)); };   // counted in tenths of a second, each in its own gear
export const total = S => timePoints(S.t) + (S.pts || 0) + (S.q8 ? PTS.eight : 0);
export const num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');   // 12,340
// the lines on the card at the end. They always add up to the score above them
export const tally = S => [[S.t.toFixed(1) + ' SECONDS', timePoints(S.t)], ...(S.tricks ? [[S.tricks + (S.tricks > 1 ? ' TRICKS' : ' TRICK'), S.pts || 0]] : []), ...(S.q8 ? [['8 SECOND BONUS', PTS.eight]] : [])];
