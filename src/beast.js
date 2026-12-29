// Be the beast. The rider slips to one side or dips, three knocks count it in, and you answer on the beat after them:
// yank the way they are slipping, or buck when they dip. Hold to spin them dizzy between calls; a dizzy rider loses more.
// These are only the rules: who asks for what, when, and what an answer does. game.js draws it and moves the animal.
const lerp = (a, b, k) => a + (b - a) * k, soft = (t, t0, t1) => { const x = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))); return x * x * (3 - 2 * x); };
export const RULE = {
  warn: t => lerp(1.30, .74, soft(t, 4, 30)),   // seconds from the first sign to the beat
  gap: t => lerp(.80, .46, soft(t, 4, 30)),     // seconds of rest after an answer
  perfect: [-.11, .14], ok: [-.26, t => lerp(.48, .34, soft(t, 8, 36))],        // seconds either side of the beat. A little more room on the late side: thumbs and screens are late, never early
  hit: { perfect: .092, good: .066 },           // how much grip an answer takes
  dizzy: .8,                                    // a fully dizzy rider loses this much more
  back: .022, rest: .008,                       // grip won back when you get it wrong, and every second in between
  trick: .17, dig: .24,                         // what your own trick takes, and the one time the rider digs in
};
const KINDS = ['left', 'right', 'buck'];
export const newBeast = () => ({ call: null, wait: 1.1, n: 0, was: [], chain: false, dizzy: 0, act: null, dug: false, hold: 0, side: 0, fore: 0, vs: 0, vf: 0, spin: 0 });

// time goes by. Returns what just happened: 'call' (a new one starts), 'late' (nobody answered), 'gone' (the rider is worn out), or ''
export function runBeast(S, dt, spinning, rnd = Math.random) {
  const B = S.B, t = S.t, tired = t < 35 ? 1 - t / 35 : (35 - t) / 12;   // nobody holds on forever: grip comes back slower and slower, and from 35 seconds on it goes by itself
  B.dizzy = Math.min(1, Math.max(0, B.dizzy + dt * (spinning ? .60 : -.10))); B.hold = Math.max(0, B.hold - dt);
  S.herGrip = Math.min(1, S.herGrip + dt * RULE.rest * tired);
  if (S.herGrip < .02) return 'gone'; if (S.trick) return '';
  if (B.call) { B.call.p += dt; return B.call.p > B.call.wT + RULE.ok[1](t) ? 'late' : ''; }
  if ((B.wait -= dt) > 0) return '';
  const pool = B.n < 2 ? KINDS.filter(k => k !== 'buck' && k !== B.was[0]) : B.n === 2 ? ['buck'] : B.was[0] === B.was[1] ? KINDS.filter(k => k !== B.was[0]) : KINDS;   // first one side, then the other, then a buck: every move is shown once. Never the same three times in a row
  const kind = pool[(rnd() * pool.length) | 0], chain = B.chain; B.chain = false;
  B.call = { kind, p: 0, wT: RULE.warn(t) * (chain ? .62 : 1), ticks: 0 }; B.was = [kind, B.was[0]]; B.n++; return 'call';
}

// the player did something. Returns 'perfect', 'good', 'soon', 'wrong', or 'free' when nothing was asked
export function judge(S, kind) {
  const c = S.B.call; if (!c) return 'free'; const off = c.p - c.wT, first = Math.max(RULE.ok[0], -.30 * c.wT);
  if (off < first) return c.p < .20 ? 'free' : 'soon';   // the tail of the last move is not an answer to this one
  if (kind !== c.kind) return 'wrong';
  return off >= RULE.perfect[0] && off <= RULE.perfect[1] ? 'perfect' : 'good';
}

// what it does to the rider. Returns { big, dug, gone }
export function settle(S, res, rnd = Math.random) {
  const B = S.B, o = { big: false, dug: false, gone: false }; B.call = null; B.wait = RULE.gap(S.t);
  if (res === 'perfect' || res === 'good') { o.big = B.dizzy > .55; S.herGrip -= RULE.hit[res] * (1 + RULE.dizzy * B.dizzy); B.dizzy *= .2; S.bstreak++;
    if (S.t > 14 && rnd() < Math.min(.35, (S.t - 14) * .03)) { B.chain = true; B.wait = .20; } }   // later on two calls can come back to back
  else { S.herGrip = Math.min(1, S.herGrip + RULE.back * Math.max(0, 1 - S.t / 60)); B.dizzy *= .5; B.hold = .8; S.bstreak = 0; }
  return dig(S, o);
}
export function dig(S, o = {}) { const B = S.B; if (S.herGrip < .26 && !B.dug) { B.dug = o.dug = true; S.herGrip = Math.max(.06, S.herGrip) + RULE.dig; B.hold = 1.3; B.chain = false; B.wait = 1.2; } else if (S.herGrip <= .03) { S.herGrip = 0; o.gone = true; } return o; }

// how the rider's body goes with it: a weight on a spring, so a hit whips them over and they swing back. side is toward the right of the screen, fore is toward the animal's nose
export function sway(S, dt) {
  const B = S.B, c = B.call, k = c ? Math.min(1, c.p / (c.wT * .8)) : 0, e = k * k * (3 - 2 * k), dir = c ? c.kind === 'left' ? -1 : c.kind === 'right' ? 1 : 0 : 0, d = B.dizzy, h = Math.min(1, B.hold * 2.5), loose = 1 - S.herGrip;
  const ts = dir * .50 * e + d * .13 * Math.sin(S.t * 4.1) + loose * .07 * Math.sin(S.t * 1.7), tf = (c && !dir ? .42 * e : 0) + h * .22 + d * .09 * Math.cos(S.t * 4.1);
  B.vs += ((ts - B.side) * 58 - B.vs * 6.4) * dt; B.vf += ((tf - B.fore) * 58 - B.vf * 6.4) * dt; B.side += B.vs * dt; B.fore += B.vf * dt;
  B.side = Math.max(-.56, Math.min(.56, B.side)); B.fore = Math.max(-.42, Math.min(.46, B.fore)); }
