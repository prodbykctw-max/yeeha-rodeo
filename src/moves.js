// The big and the crazy tricks: where the body goes, what the legs do, what the arms do, where the camera stands.
// Everything is measured from the seat, in the animal's own space: x to its left, y up, z toward its nose. rider.js bends the bones and keeps skin out of skin.
import * as THREE from 'three';
import { BAR } from './grip.js';
const PI = Math.PI, C = x => Math.min(1, Math.max(0, x)), E = x => { x = C(x); return x * x * (3 - 2 * x); }, seg = (u, a, b) => E((u - a) / (b - a)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), EU = new THREE.Euler(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);

// how high the animal's back is under a point, measured once from its real shape
const backs = new WeakMap();
export function back(solid, z) { if (!solid) return 0; let t = backs.get(solid); if (!t) { t = []; for (let i = 0; i <= 28; i++) { let y = .35; while (y > -.4 && solid({ x: .0001, y, z: -1 + i * .05 }) > 0) y -= .005; t.push(y); } backs.set(solid, t); } const f = C((z + 1) / 1.4) * 27.999, i = f | 0; return t[i] + (t[i + 1] - t[i]) * (f - i); }

// ---- off the seat and back down. a and b: when the feet leave and when they land. The turn happens round the middle of the body, and in the air the body forgets which way the animal is tilted.
const MID = V(0, .30, .05);
function fly(c, a, b, high, turn, drift = 0) { const s = C((c.u - a) / (b - a)), w = E(s / .22) * E((1 - s) / .22), y = 4 * high * s * (1 - s); c.stay = 1 - w; Q1.copy(c.keep).slerp(c.level, w); turn(Q2.identity(), s); v1.copy(MID).multiplyScalar(c.sc); c.pos.copy(v1).applyQuaternion(Q1); c.R.quaternion.copy(Q1).multiply(Q2); c.pos.sub(v1.applyQuaternion(c.R.quaternion)).addScaledVector(v2.set(0, 1, 0).applyQuaternion(c.level), y + c.sink * w); c.pos.addScaledVector(v2.set(0, 0, 1).applyQuaternion(c.level), drift * 4 * s * (1 - s)); }
const air = (u, a, b, i = .16, o = .2) => { const s = (u - a) / (b - a); return s <= 0 || s >= 1 ? 0 : E(s / i) * E((1 - s) / o); };
// ---- holding on: the shoulder goes to a spot and everything else hangs from it
function hang(c, q, to, e, lift, set) { const s = v1.copy(c.sh); s.x *= 1 - c.mid; if (!set) c.R.quaternion.copy(c.keep).slerp(q, e); s.multiplyScalar(c.sc).applyQuaternion(c.R.quaternion); c.pos.copy(to).sub(s).multiplyScalar(e); c.pos.y += lift * Math.sin(PI * C(c.k)) * (1 - .6 * e); }
// upside down on the hands, feet in the air
function invert(c, th, yaw, up, lift) { const e = E(c.k); Q1.setFromEuler(EU.set(th * e, yaw, 0, 'YXZ')); c.R.quaternion.copy(Q1).multiply(Q2.identity().slerp(c.keep, 1 - e));   /* always over the front: straight from leaning back to upside down, the short way round would be backwards */ hang(c, Q1, v4.set((1 - c.mid) * .045 * Math.max(0, Math.cos(yaw)), BAR.y + c.arm * c.sc * .975 + up, BAR.z), e, lift, true); }
// ---- a leg that has to stand on something: hip and ankle are known, the knee is worked out
function stand(c, g, foot, knee) { const h = v1.copy(c.hip[g > 0 ? 0 : 1]).multiplyScalar(c.sc).applyQuaternion(c.R.quaternion).add(c.pos), d = v2.copy(foot).sub(h), a = c.l1 * c.sc, b = c.l2 * c.sc, D = Math.min(d.length(), (a + b) * .995); d.normalize(); const p = v3.copy(knee).addScaledVector(d, -knee.dot(d)).normalize(), x = (a * a - b * b + D * D) / (2 * D), y = Math.sqrt(Math.max(0, a * a - x * x)), t = d.clone().multiplyScalar(x).addScaledVector(p, y); return [t.clone().normalize(), d.clone().multiplyScalar(D).sub(t).normalize()]; }

const TUCK = (g, o = .16) => [[g * o, .46, .88], [g * .06, -.92, -.30]];
/* body(c): puts the root in place. legs(g, c): g is 1 for the left leg, -1 for the right; [thigh direction, shin direction] and how: 'root' = as the body sees it, 'seat' = as the animal sees it. w: how much of that counts.
   arms: [right, left], or a function. grip: a hand stays on the handle. spine, head: extra bend. land: when they come back down. calm: how much of the bucking is left. */
const spurBeat = u => { const t = C((u - .17) / .63) * 4, f = t % 1; return t >= 4 || t <= 0 ? 0 : f < .42 ? E(f / .42) : 1 - E((f - .42) / .58); };   // quick up to the shoulders, a long rake back
const punch = u => { const t = (u - .15) / .105, i = Math.floor(t), f = t - i; if (t < 0 || i > 5) return ['n', 0]; const s = i % 2 ? -1 : 1; return [f < .62 ? (s > 0 ? 'r' : 'l') : 'n', s * Math.sin(PI * C(f / .95)) * .34]; };
const pump = u => { const t = C((u - .235) / .45) * 3; return t >= 3 ? 0 : .5 - .5 * Math.cos(2 * PI * (t % 1)); };
export const LOOP = 2 * PI * 1.35;   // the lasso goes round a bit more than once a second
// what does not suit him
const NOT = { chad: ['layback', 'scissor', 'toetouch', 'heelclick', 'flag', 'splits', 'flair', 'corkscrew'] };
export const does = (who, n) => !(NOT[who] || []).includes(n) && (!MOVES[n] || !MOVES[n].only || MOVES[n].only === who);
export const MOVES = {
  // ---------------- big
  backward: { tier: 2, name: 'BACKWARDS!', dur: 3.0, calm: .8, shot: { r: 3.9, y: 1.5, at: 1.76, side: .55, face: 2.4, pan: .25 }, land: [.24, .97],
    body(c) { const on = seg(c.u, .05, .25), off = seg(c.u, .77, .97), h = on < 1 ? on : off; c.stay = 1 - Math.min(1, c.k * 2); Q1.copy(c.keep).slerp(Q2.identity(), Math.min(1, c.k * 2)); c.R.quaternion.copy(Q1).multiply(Q3.setFromAxisAngle(Y, c.v * PI * (on + off))); c.pos.set(0, .54 * (Math.sin(PI * on) + Math.sin(PI * off)), -.10 * on * (1 - off)); c.turn = on > .5 && off < .5 ? -1 : 1; c.hug = on >= 1 && off <= 0 ? 1 : Math.max(E(1 - h * 4), E(h * 4 - 3)); },
    legs: (g, c) => { const s = Math.max(Math.sin(PI * seg(c.u, .05, .25)), Math.sin(PI * seg(c.u, .77, .97))); return [[g * 1.0, .42, .45], [g * .62, -.02, .30], 'root', s]; }, arms: c => c.u > .30 && c.u < .72 ? ['up', 'wide'] : ['side', 'side'], head: -.06 },
  superman: { tier: 2, name: 'SUPERMAN!', dur: 2.9, grip: true, shot: { r: 4.3, y: 1.35, at: 1.72, side: 1.35, face: 1.35, pan: .22 }, spine: -.16, head: -.52,
    body(c) { const e = E(c.k), up = .02 * Math.sin(c.u * 26); Q1.setFromAxisAngle(X, PI * .415 + up); const a = c.arm * c.sc * .95; hang(c, Q1, v4.set(c.two ? 0 : .085, BAR.y + a * .62, BAR.z - a * .76), e, .20); },
    legs: (g, c) => { const n = 1 - E((c.k - .50) / .50), o = .05 + .20 * Math.max(0, Math.sin((c.u - .3) * PI * 5)) * C(c.k * 2 - 1) + 1.25 * n; return [[g * o, -1 + .75 * n, -.10 + .30 * n], [g * o * .8, -1 + .55 * n, -.16], 'root', E(c.k * 1.9)]; }   /* the feet swing out round the hips, then come together behind */, arms: ['fly', 'hold'] },
  toetouch: { tier: 2, name: 'TOE TOUCH!', dur: 2.6, land: [.44, .90], calm: .5, shot: { r: 4.6, y: 1.35, at: 1.86, side: 1.42, face: PI / 2, turn: true, pan: .08 }, spine: .10,
    body(c) { const two = c.u > .48; face = (q, s) => q.setFromAxisAngle(Y, -1.42 * seg(s, .06, .36) * (1 - seg(s, .62, .90))); two ? fly(c, .54, .90, 1.02, face) : fly(c, .10, .44, .84, face);   /* turned to whoever is watching at the top of the jump */ },
    legs: (g, c) => { const w = Math.max(air(c.u, .10, .44, .34, .34), air(c.u, .54, .90, .32, .32)); return [[g * 1, .20, .34], [g * 1, .24, .26], 'root', w]; }, arms: c => { const s = c.u > .48 ? (c.u - .54) / .36 : (c.u - .10) / .34; return s > .24 && s < .62 ? ['toes', 'toes'] : c.u < .96 ? ['wide', 'wide'] : null; } },
  heelclick: { tier: 2, name: 'HEEL CLICKS!', dur: 2.7, shot: { r: 3.9, y: 1.7, at: 1.62, side: 1.2, face: .95, pan: .25 }, click: [.40, .53, .66], spine: .05, head: .12,
    body(c) { const e = E(c.k); Q1.setFromAxisAngle(X, -.52); c.R.quaternion.copy(c.keep).slerp(Q1, e); c.pos.set(0, .03 * e + .10 * Math.sin(PI * e), -.10 * e); },
    legs: (g, c) => { const n = Math.cos((c.u - .40) / .13 * PI * 2), o = .125 + .36 * (1 - Math.max(0, n) ** .7) * C(c.k * 3 - 2) + .30 * (1 - C(c.k * 1.4)); return [[g * o * .85 - g * .02, .74, .62], [g * (o - .17), .96, .26], 'seat', E(c.k * 1.15)]; }, arms: ['wide', 'back'] },
  flag: { tier: 2, name: 'THE FLAG!', dur: 3.0, grip: true, snug: true, calm: .72, shot: { r: 4.1, y: 1.45, at: 1.70, side: 1.35, face: 1.25, pan: -.2 }, spine: -.10, head: -.46,
    body(c) { const e = E(c.k), z = -.25, y = c.low(z) + .095 * c.sc + c.l1 * c.sc * .985; Q1.setFromEuler(EU.set(1.10, -.10, 0, 'YXZ')); c.R.quaternion.copy(c.keep).slerp(Q1, e); v1.copy(c.hip[1]).multiplyScalar(c.sc).applyQuaternion(c.R.quaternion); c.pos.set(-.035, y, z).sub(v1.setX(0)).multiplyScalar(e); c.pos.y += .20 * Math.sin(PI * e); },
    legs: (g, c) => g > 0 ? [[.10, .16 + .05 * Math.sin(c.u * 20), -1], [.04, .30, -1], 'seat', E(c.k * 1.1)] : [[-.05, -1, .06], [.02, -.02, -1], 'seat', E(c.k * 1.1)], arms: ['fly', 'hold'] },
  // ---------------- Chad's own: a cowboy's tricks and a strong man's. Nobody else does these, and he does none of the ones in NOT below
  folded: { tier: 1, only: 'chad', name: 'ARMS CROSSED!', dur: 2.5, calm: 1, shot: { r: 3.2, y: 1.66, at: 1.76, side: 2.05, face: .55, pan: .14 },
    body(c) { const e = E(c.k); c.stay = 1; c.hug = 1; c.R.quaternion.copy(c.keep).multiply(Q1.setFromAxisAngle(X, -.10 * e)); },
    legs: () => [[0, -1, 0], [0, -1, 0], 'root', 0], arms: c => c.u > .05 && c.u < .84 ? ['fold', 'fold'] : null, head: .04, shake: 1 },   /* the bull does all it can and he shakes his head at it */
  flex: { tier: 1, only: 'chad', name: 'FLEX!', dur: 2.5, calm: 1, shot: { r: 3.3, y: 1.55, at: 1.80, side: 2.05, face: .50, pan: -.14 },
    body(c) { const e = E(c.k); c.stay = 1; c.hug = 1; c.R.quaternion.copy(c.keep).multiply(Q1.setFromAxisAngle(X, -.08 * e)); },
    legs: () => [[0, -1, 0], [0, -1, 0], 'root', 0], arms: c => c.u > .05 && c.u < .84 ? ['flex', 'flex'] : null, spine: -.10, head: .05 },
  boxing: { tier: 2, only: 'chad', name: 'THROWING HANDS!', dur: 3.1, calm: .9, shot: { r: 3.6, y: 1.5, at: 1.78, side: 1.75, face: .85, pan: .2 }, click: [.20, .305, .41, .515, .62, .725],
    body(c) { const e = E(c.k); c.stay = 1; c.hug = 1; c.yaw = punch(c.u)[1]; c.R.quaternion.copy(c.keep).multiply(Q1.setFromAxisAngle(X, .10 * e)); },
    legs: () => [[0, -1, 0], [0, -1, 0], 'root', 0], arms: c => c.u > .05 && c.u < .86 ? { r: ['jab', 'guard'], l: ['guard', 'jab'], n: ['guard', 'guard'] }[punch(c.u)[0]] : null, spine: .10 },   /* no hands on the bull: right, left, right, left, right, left */
  spurs: { tier: 2, only: 'chad', name: 'SPUR IT!', dur: 2.9, grip: true, snug: true, calm: .9, shot: { r: 3.9, y: 1.35, at: 1.60, side: 1.30, face: 1.25, pan: .22 }, click: [.24, .38, .52, .66], spine: -.10, head: .30,
    body(c) { const e = E(c.k), s = spurBeat(c.u); c.stay = 1 - e * .6; Q1.setFromAxisAngle(X, -.40 - .14 * s); c.R.quaternion.copy(c.keep).slerp(Q1, e * .85); c.pos.set(0, .035 * e * s, -.05 * e); },
    legs: (g, c) => { const s = spurBeat(c.u), m = (a, b) => a + (b - a) * s; return [[g * m(.46, .66), m(-.74, .16), m(.50, .92)], [g * m(-.10, .20), m(-.76, -.46), m(-.70, .74)], 'seat', E(c.k * 1.15)]; }, arms: ['spur', 'hold'] },   /* boots up on the shoulders, then raked back, like a bronc rider */
  lasso: { tier: 2, only: 'chad', name: 'LASSO!', dur: 3.2, grip: true, calm: .85, shot: { r: 4.7, y: 1.35, at: 2.02, side: 1.15, face: 1.0, pan: .28 }, rope: true,
    body(c) { const e = E(c.k), a = c.u * 3.2 * LOOP; c.stay = 1; c.hug = 1; c.R.quaternion.copy(c.keep).multiply(Q1.setFromEuler(EU.set(-.05 * e + .035 * e * Math.cos(a), 0, .035 * e * Math.sin(a)))); },
    legs: () => [[0, -1, 0], [0, -1, 0], 'root', 0], arms: c => c.u > .04 && c.u < .90 ? ['whirl', 'hold'] : null, head: -.10 },
  pushups: { tier: 2, only: 'chad', name: 'PUSH UPS!', dur: 3.5, grip: true, calm: .5, shot: { r: 4.2, y: 1.45, at: 1.72, side: 1.42, face: 1.35, pan: .14 }, click: [.31, .46, .61], spine: -.06, head: -.42,
    body(c) { const e = E(c.k), dip = pump(c.u), a = c.arm * c.sc, h = .93 - .36 * dip; Q1.setFromAxisAngle(X, PI * (.475 - .03 * dip)); hang(c, Q1, v4.set(0, BAR.y + a * h, BAR.z + a * (.10 + .10 * dip)), e, .22); },
    legs: (g, c) => { const n = 1 - E((c.k - .45) / .55), o = .055 + 1.2 * n; return [[g * o, -1 + .72 * n, -.03 + .30 * n], [g * o * .85, -1 + .55 * n, -.07], 'root', E(c.k * 1.9)]; }, arms: ['hold', 'hold'] },   /* flat out on two hands, down and up three times */
  // ---------------- crazy
  onearm: { tier: 3, only: 'chad', name: 'ONE ARM HANDSTAND!', dur: 3.7, plant: true, grip: true, tall: true, one: true, shot: { r: 4.8, y: 1.05, at: 2.06, side: 1.0, face: 1.0, pan: .3 },
    body(c) { c.mid = 1 - seg(c.u, .24, .38) * (1 - seg(c.u, .66, .78)); invert(c, PI * .985, 0, .125, .21); },
    legs: (g, c) => { const o = .07 + .12 * (1 - c.mid) * (.5 + .5 * Math.sin(c.u * 16)) + .30 * (1 - E(c.k)); return [[g * o, -1, .06 * g * (1 - c.mid)], [g * o * .9, -1, -.05], 'root', E(c.k)]; } },
  double: { tier: 3, only: 'chad', name: 'DOUBLE BACKFLIP!', dur: 2.9, land: [.80], calm: .5, shot: { r: 6.2, y: 1.5, at: 2.25, side: 1.42, face: 1.3, pan: .18 },
    body(c) { fly(c, .20, .80, 2.05, (q, s) => q.setFromAxisAngle(X, -4 * PI * seg(s, .05, .95)), -.30); },
    legs: (g, c) => [...TUCK(g), 'root', air(c.u, .20, .80, .20, .22)], arms: c => c.u > .12 && c.u < .84 ? ['hat', c.u > .30 && c.u < .66 ? 'tuck' : 'wide'] : null },
  surf: { tier: 3, name: 'STANDING UP!', dur: 3.6, snug: true, calm: .46, flat: true, land: [.97], shot: { r: 4.5, y: 1.55, at: 1.92, side: 1.42, face: PI / 2, turn: true, pan: .12 }, head: .02,
    body(c) { const e = seg(c.u, .04, .26) * (1 - seg(c.u, .80, .97)), sway = Math.sin(c.u * 3.6 * 5.2), g = .02 * Math.sin(c.u * 3.6 * 10.4); Q1.copy(c.keep).slerp(c.level, e * .72); Q1.multiply(Q2.setFromEuler(EU.set(.07 * e, -1.38 * e, .17 * sway * e, 'YXZ'))); c.R.quaternion.copy(Q1); const y = c.low(-.08) + (c.two ? .110 : .088) * c.sc + (c.l1 + c.l2) * c.sc * (.925 + g); v1.copy(c.hip[0]).add(c.hip[1]).multiplyScalar(.5 * c.sc).applyQuaternion(Q1); v2.set(.02, y, -.07).sub(v1); c.pos.copy(v2).multiplyScalar(e); c.pos.y += .10 * Math.sin(PI * e); c.pos.addScaledVector(v3.set(0, 0, 1), .075 * sway * e); c.e = e; },
    legs: (g, c) => { const z = g > 0 ? .072 : -.222, f = v4.set(.012, c.low(z) + (c.two ? .112 : .090) * c.sc, z), [t, s] = stand(c, g, f, V(-1, .1, g * .20)); return [t.toArray(), s.toArray(), 'seat', E(c.e * 1.05)]; }, arms: c => c.u < .05 || c.u > .92 ? null : c.u < (c.two ? .40 : .52) ? ['wide', 'wide'] : c.two ? ['flex', 'flex'] : ['up', 'side'] },
  backflip: { tier: 3, name: 'BACKFLIP!', dur: 2.3, land: [.74], calm: .52, shot: { r: 5.2, y: 1.5, at: 1.95, side: 1.42, face: 1.3, pan: .2 },
    body(c) { fly(c, .24, .74, 1.42, (q, s) => q.setFromAxisAngle(X, -2 * PI * seg(s, .06, .92)), -.26); },
    legs: (g, c) => [...TUCK(g), 'root', air(c.u, .24, .74, .24, .30)], arms: c => c.u > .14 && c.u < .79 ? [c.who === 'chad' ? 'hat' : 'up', c.u > .35 && c.u < .56 ? 'tuck' : 'wide'] : null },
  frontflip: { tier: 3, name: 'FRONT FLIP!', dur: 2.3, land: [.74], calm: .52, shot: { r: 5.2, y: 1.5, at: 1.95, side: 1.5, face: .9, pan: -.25 },
    body(c) { fly(c, .24, .74, 1.42, (q, s) => q.setFromAxisAngle(X, 2 * PI * seg(s, .08, .94)), -.22); },
    legs: (g, c) => { const s = (c.u - .24) / .50, open = seg(s, .55, .85); return [[g * (.16 + .7 * open), .46 - .5 * open, .88 - .3 * open], [g * (.06 + .4 * open), -.92 + .3 * open, -.30 + .4 * open], 'root', air(c.u, .24, .74, .22, .26)]; }, arms: c => c.u > .14 && c.u < .79 ? [c.who === 'chad' ? 'hat' : 'up', c.u > .35 && c.u < .48 ? 'tuck' : 'wide'] : null },
  corkscrew: { tier: 3, name: 'CORKSCREW!', dur: 2.4, land: [.76], calm: .52, shot: { r: 5.3, y: 1.45, at: 1.98, side: 1.4, face: .9, pan: .3 },
    body(c) { fly(c, .22, .76, 1.50, (q, s) => { const t = seg(s, .04, .96); q.setFromAxisAngle(Y, c.v * 4 * PI * t).multiply(Q3.setFromAxisAngle(Z, c.v * 1.30 * Math.sin(PI * seg(s, .10, .90)))); }, -.20); },
    legs: (g, c) => { const s = (c.u - .22) / .54, o = 1 - seg(s, .06, .30) * (1 - seg(s, .54, .74)); return [[g * (.05 + .85 * o), -1 + .95 * o, .05 + .55 * o], [g * (.04 + .35 * o), -1 + .25 * o, -.10 - .15 * o], 'root', air(c.u, .22, .76, .20, .22)]; },   /* long and straight in the air, knees up and apart to leave the saddle and to land in it */ arms: c => c.u > .15 && c.u < .79 ? [c.who === 'chad' ? 'hat' : 'cross', 'cross'] : null },
  splits: { tier: 3, name: 'UPSIDE DOWN SPLITS!', dur: 3.5, plant: true, grip: true, tall: true, shot: { r: 4.7, y: 1.05, at: 2.05, side: 1.42, face: 1.35, pan: .25 },
    body(c) { invert(c, PI * .985, c.v * .42 * Math.sin(2 * PI * seg(c.u, .24, .70)), .125, .21); },
    legs: (g, c) => { const o = seg(c.u, .22, .36) * (1 - seg(c.u, .60, .71)), t = seg(c.u, .42, .56), a = g * c.v * 1.5 * o * Math.cos(PI * t), d = [g * (.10 + .10 * o * Math.sin(PI * t) + .30 * (1 - E(c.k))), -Math.cos(a), Math.sin(a)];   /* open, switch, open again */ return [d, [d[0], d[1] - .05, d[2] - .08 * o - .40 * (1 - o)], 'root', E(c.k)]; } },
  tornado: { tier: 3, name: 'TORNADO!', dur: 3.2, plant: true, grip: true, tall: true, shot: { r: 4.8, y: 1.15, at: 2.05, side: 1.3, face: 1.0, pan: -.35 },
    body(c) { invert(c, PI * .955, c.v * 6 * PI * E((c.u - .13) / .57), .125, .21); },
    legs: (g, c) => { const n = seg(c.u, .16, .28) * (1 - seg(c.u, .62, .72)) * (c.two ? .12 : 1), o = .10 + .30 * (1 - E(c.k)) + n * (.52 + .30 * Math.sin(c.u * PI * 4 + 1)); return [[g * o, -.62 - .38 * (1 - n), .10 * n], [g * (o - .35 * n), -.55 - .45 * (1 - n), -.42], 'root', E(c.k)]; } },
};
// what every move is told: where the shoulder and hips are, how long the legs are, how the back runs, which way is up
export function moveBody(n, rider, k, u, o) {
  const m = MOVES[n], R = rider.root, J = rider.joint, w = o.who === 'chad', c = moveBody.c || (moveBody.c = { keep: new THREE.Quaternion(), level: new THREE.Quaternion(), pos: V(), hip: [V(), V()], sh: V() });
  c.R = R; c.k = k; c.u = u; c.v = o.v || 1; c.sc = R.scale.x; c.who = o.who; c.two = w; c.mid = w ? 1 : 0;   /* 1: both hands, the weight between them. 0: all on the left */ c.arm = rider.arm; c.low = z => back(rider.solid, z); c.keep.copy(R.quaternion); c.sink = o.sink || 0;
  c.hip[0].fromArray(J.thighL); c.hip[1].fromArray(J.thighR); c.sh.copy(rider.shoulder); c.l1 = v1.fromArray(J.shinL).distanceTo(c.hip[0]); c.l2 = v1.fromArray(J.footL).distanceTo(v2.fromArray(J.shinL));
  o.mount.updateWorldMatrix(true, false); o.mount.getWorldQuaternion(Q1); v1.set(0, 0, 1).applyQuaternion(Q1); c.level.setFromAxisAngle(Y, Math.atan2(v1.x, v1.z)).premultiply(Q1.invert());
  c.pos.set(0, 0, 0); c.yaw = 0; c.turn = 1; c.hug = undefined; c.stay = 1 - E(k); m.body(c); R.position.add(c.pos); R.position.z -= (o.seat || 0) * c.stay;   /* while they are still sitting, a hard nod slides the seat back so the belly never lands on the handle */ return c; }
// a bag of tricks: everybody goes through all of theirs before any comes back, in a new order every time, and it is remembered between rides
const BAG = (() => { try { return JSON.parse(localStorage.getItem('yeeha.bag')) || {}; } catch { return {}; } })();
export function draw(who, tier, all, rnd = Math.random) { const key = who + tier, b = BAG[key] || (BAG[key] = { left: [], last: '' }); b.left = b.left.filter(n => all.includes(n)); if (!b.left.length) { b.left = [...all]; for (let i = b.left.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [b.left[i], b.left[j]] = [b.left[j], b.left[i]]; } if (b.left[0] === b.last && b.left.length > 1) b.left.push(b.left.shift()); } b.last = b.left.shift(); try { localStorage.setItem('yeeha.bag', JSON.stringify(BAG)); } catch { } return b.last; }
