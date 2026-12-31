// Every trick is an event for the crowd, and how big an event is set by how hard the trick is.
//   1 a trick: some of them clap.   2 a big one: most of the room is on it, some with an arm in the air.
//   3 a crazy one: they hold their breath, phones up, and when it lands everybody goes off at once: arms up, jumping, hats and paper in the air.
//   4 the signature: the same, bigger, longer, and it comes back a second time.
// Nothing here draws or makes a sound. It only says how the crowd feels, from one moment to the next: crowd.js moves the bodies, toss.js throws, game.js plays the sound.
const ez = t => t * t * (3 - 2 * t), clamp = t => Math.min(1, Math.max(0, t));
export const LEVEL = [null,   // join: how many of them join in (1.2 is everybody). jump: how high. hold: seconds at the top. ease: seconds to come down. phones: how many are filming while it is in the air
  { join: .50, jump: .08, hold: .6, ease: 1.7, phones: .10 },
  { join: .82, jump: .42, hold: 1.1, ease: 2.1, phones: .22 },
  { join: 1.30, jump: .95, hold: 2.7, ease: 2.9, phones: .46 },
  { join: 1.40, jump: 1, hold: 4.6, ease: 3.4, phones: .60 }];
export function newRoom() { return { join: .12, jump: 0, phones: 0, glow: 0, t: 0, air: 0, at: 1, on: 0, nudge: 0, gasp: 0, after: 0 }; }
export const room = {
  up(E, lvl, at) { E.air = lvl; E.at = at; E.a = 0; },   // the rider goes for it. at: seconds until it lands
  land(E, lvl) { E.air = 0; if (!E.on || lvl >= E.on || E.t > LEVEL[E.on].hold) { E.on = lvl; E.t = 0; } },
  nod(E, k) { E.nudge = Math.min(.34, E.nudge + k); },   // a clean swipe: a few more hands
  fell(E, lvl) { E.air = E.on = 0; E.gasp = 1.15; E.after = lvl; },   // nobody cheers a fall. They gasp, and then they clap for the ride it was
  step(E, dt, floor = 0) { let j, u = 0, p = .03, rise = 9, sink = 2.4; E.nudge = Math.max(0, E.nudge - dt * .11); const calm = Math.min(.40, .10 + floor + E.nudge);
    if (E.gasp > 0) { E.gasp -= dt; j = 0; p = .16; sink = 9; if (E.gasp <= 0) { E.on = E.after; E.t = 0; } }
    else if (E.on) { const L = LEVEL[E.on]; E.t += dt; j = L.join; u = L.jump; p = L.phones * .28; if (E.t > L.hold) { const k = clamp((E.t - L.hold) / L.ease); j += (calm - j) * ez(k); u *= (1 - k) ** 2; if (k >= 1) E.on = 0; } }
    else j = calm;
    if (E.air) { const L = LEVEL[E.air], k = clamp((E.a += dt) / E.at), long = clamp((E.at - 2) / 1.4); p = L.phones; if (!E.on || E.on < E.air) { j = E.air > 2 ? .05 + .62 * long * k * k : calm + (L.join * .6 - calm) * k * k; u = 0; rise = 4; sink = 5; } }   // short ones: dead still, then the roof comes off. Long ones: it builds
    const go = (a, b, r, s) => a + (b - a) * (1 - Math.exp(-dt * (b > a ? r : s))); E.join = go(E.join, j, rise, sink); E.jump = go(E.jump, u, 8, 2.6); E.phones = go(E.phones, p, 3.2, 2.2); E.glow = go(E.glow, E.on ? [0, .22, .5, 1, 1.12][E.on] * (E.t > LEVEL[E.on].hold ? .25 : 1) : 0, 3.4, .9); return E; }   // the light on them swells in half a second and takes its time going down: never a flash
};
