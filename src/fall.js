// The fall: once a rider is thrown, the body is a set of heavy points held together by bones. It flies, fights the air, reaches for the ground,
// hits it, rolls and comes to rest on top of whatever it landed on. Nothing here is a recording, so no two falls are the same.
// It is a person, not a doll: the muscles hold the body together the whole way down, so limbs never flop on their own, the hips never fly up over the head, and one roll is the most it does.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const G = 9.8, ITER = 12;
// name: [the joint it sits on, extra offset, how thick the body is there, how light it is]
const P = {
  hL: ['thighL', [0, 0, -.012], .108, 1], hR: ['thighR', [0, 0, -.012], .108, 1], c: ['chest', [0, -.05, -.03], .105, 1], sL: ['uarmL', [-.015, 0, -.01], .088, 1], sR: ['uarmR', [.015, 0, -.01], .088, 1], h: ['head', [0, .055, .012], .108, 1.5],
  eL: ['larmL', [0, 0, 0], .056, 3], wL: ['handL', [0, 0, 0], .052, 4], tL: ['handL', 'tip', .026, 8], eR: ['larmR', [0, 0, 0], .056, 3], wR: ['handR', [0, 0, 0], .052, 4], tR: ['handR', 'tip', .026, 8],
  kL: ['shinL', [0, 0, 0], .074, 2], aL: ['footL', [0, 0, 0], .064, 3], oL: ['footL', [.012, -.085, .150], .036, 6], kR: ['shinR', [0, 0, 0], .074, 2], aR: ['footR', [0, 0, 0], .064, 3], oR: ['footR', [-.012, -.085, .150], .036, 6] };
const N = Object.keys(P), I = Object.fromEntries(N.map((n, i) => [n, i]));
// bones never stretch; the braces let the back bend and twist only so far
const RIGID = ['hL hR', 'sL sR', 'hL c', 'hR c', 'sL c', 'sR c', 'sL eL', 'eL wL', 'wL tL', 'sR eR', 'eR wR', 'wR tR', 'hL kL', 'kL aL', 'aL oL', 'hR kR', 'kR aR', 'aR oR'].map(s => s.split(' '));
const BRACE = [['hL', 'sL', .86, 1.05], ['hR', 'sR', .86, 1.05], ['hL', 'sR', .86, 1.05], ['hR', 'sL', .86, 1.05], ['h', 'sL', .93, 1.05], ['h', 'sR', .93, 1.05], ['h', 'c', .90, 1.02]];
const APART = [['kL', 'kR', .19], ['aL', 'aR', .15], ['kL', 'aR', .15], ['kR', 'aL', .15], ['wL', 'h', .17], ['wR', 'h', .17], ['eL', 'c', .20], ['eR', 'c', .20], ['wL', 'c', .20], ['wR', 'c', .20], ['wL', 'hL', .16], ['wR', 'hR', .16], ['kL', 'c', .30], ['kR', 'c', .30], ['kL', 'h', .34], ['kR', 'h', .34]];

export function makeFall(rider, o) {   // o: vel, dir (flat, the way the body goes over), spin, solid(p, r, out) pushes a point out of the stage, hit(strength, place)
  const { root, bones, joint } = rider, sc = root.scale.x, J = n => V(...joint[n]); root.updateWorldMatrix(true, true);
  // both collarbones hang level. The right one was built with the arm up in the air, so that whole side turns down first.
  const CR = M => { const v = V(...M), a = v.length(); return a > 1e-4 ? new THREE.Quaternion().setFromAxisAngle(v.divideScalar(a), a) : new THREE.Quaternion(); }, CQ = { L: new THREE.Quaternion(), R: CR(rider.collar.R) }, C0 = { L: bones.clavL.quaternion.clone(), R: bones.clavR.quaternion.clone() }, RIGHT = /^(uarm|larm|hand)R/, level = (n, p) => RIGHT.test(n) ? p.sub(J('clavR')).applyQuaternion(CQ.R).add(J('clavR')) : p;
  // where each point sits in the body as it was built
  const B0 = N.map(n => { const [j, off] = P[n], p = J(j); if (off === 'tip') { const L = j === 'handL', f = J(L ? 'f31L' : 'f31R'); return p.add(f.sub(p).normalize().multiplyScalar(rider.who === 'theda' && !L ? .165 : L ? .085 : .135)); } return p.add(V(...off)); }), B = B0.map((p, i) => level(P[N[i]][0], p.clone()));
  const R = N.map(n => P[n][2] * sc * .55), W = N.map(n => 1 / (1 / P[n][3])), X = N.map((n, i) => B0[i].clone().sub(J(P[n][0])).applyMatrix4(bones[P[n][0]].matrixWorld)), Q = X.map(x => x.clone()), U = X.map(() => V()), touch = new Float32Array(N.length);
  const rest = (a, b) => B[I[a]].distanceTo(B[I[b]]) * sc, rigid = RIGID.map(([a, b]) => [I[a], I[b], rest(a, b), X[I[a]].distanceTo(X[I[b]])]), brace = BRACE.map(([a, b, lo, hi]) => [I[a], I[b], rest(a, b) * lo, rest(a, b) * hi]), apart = APART.map(([a, b, d]) => [I[a], I[b], d * sc]);
  // the real surface: each outer point rides on the few points of its own bone
  const ON = { hips: 'hL hR c', spine: 'hL hR c', chest: 'sL sR c', neck: 'sL sR h', head: 'h', clavL: 'sL c', clavR: 'sR c', uarmL: 'sL eL', uarmR: 'sR eR', larmL: 'eL wL', larmR: 'eR wR', handL: 'wL tL', handR: 'wR tR', thighL: 'hL kL', thighR: 'hR kR', shinL: 'kL aL', shinR: 'kR aR', footL: 'aL oL', footR: 'aR oR' }, SK = [];
  for (const [n, pts] of Object.entries(rider.hull())) { const on = ON[n].split(' ').map(k => I[k]); for (const q of pts) { const v = V(q[0], q[1], q[2]), v1 = level(n, v.clone()), w = on.map(i => 1 / (B[i].distanceTo(v1) ** 2 + .0004)), s = w.reduce((a, x) => a + x, 0), ww = w.map(x => x / s), l = ww.reduce((a, x) => a + x * x, 0); SK.push({ n, at: v.sub(J(n)).multiplyScalar(sc), low: q[3] || q[4] || q[5] ? V(q[3], q[4], q[5]).multiplyScalar(sc) : null, on, w: ww, l, o: V(), live: false }); } }
  // ---- frames of the pelvis, the chest and the head, read from the points
  const mk = () => ({ x: V(), y: V(), z: V(), q: new THREE.Quaternion() }), m4 = new THREE.Matrix4(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V();
  const frame = (f, xl, xr, yt, yb, inv) => { f.x.copy(xl).sub(xr).normalize(); f.y.copy(yt).sub(yb); f.y.addScaledVector(f.x, -f.y.dot(f.x)).normalize(); f.z.crossVectors(f.x, f.y); f.q.setFromRotationMatrix(m4.makeBasis(f.x, f.y, f.z)); if (inv) f.q.multiply(inv); return f; };
  const mid = (A, a, b, out) => out.copy(A[I[a]]).add(A[I[b]]).multiplyScalar(.5), get = A => (n => A[I[n]]);
  const pel = mk(), che = mk(), hed = mk(), bp = get(B), xp = get(X);
  const pInv = frame(mk(), bp('hL'), bp('hR'), bp('c'), mid(B, 'hL', 'hR', t1)).q.clone().invert(), cInv = frame(mk(), bp('sL'), bp('sR'), mid(B, 'sL', 'sR', t1), bp('c')).q.clone().invert(), hInv = frame(mk(), bp('sL'), bp('sR'), bp('h'), mid(B, 'sL', 'sR', t1)).q.clone().invert();
  const frames = () => { frame(pel, xp('hL'), xp('hR'), xp('c'), mid(X, 'hL', 'hR', t1), pInv); frame(che, xp('sL'), xp('sR'), mid(X, 'sL', 'sR', t1), xp('c'), cInv); };
  const fwd = V(), upv = V();   // which way the chest faces
  // ---- let go: the whole body leaves the saddle together, turning over in the direction it was thrown
  { const com = V(); for (const x of X) com.addScaledVector(x, 1 / X.length); const ax = V(0, 1, 0).cross(o.dir).normalize().multiplyScalar(o.spin); ax.y += (Math.random() - .5) * 1.6; for (let i = 0; i < X.length; i++) U[i].copy(o.vel).add(t1.copy(ax).cross(t2.copy(X[i]).sub(com))); }
  const low1 = o.base || 0;   // what they come to rest on: the dirt, or the top of the mat
  const NR = X.map(() => V()); let T = 0, hitT = -1, still = 0, done = false, kind = 'air', acc = 0; const seed = Math.random() * 6.28, sideL = Math.random() < .5 ? 1 : -1;
  // ---- muscles: pull a limb toward a direction given in the body's own axes
  const aim = (q, from, to, dx, dy, dz, k) => { const a = X[I[from]], b = X[I[to]], L = rest0[from + to]; t1.set(dx, dy, dz).normalize().applyQuaternion(q).multiplyScalar(L).add(a).sub(b).multiplyScalar(k); b.add(t1); a.addScaledVector(t1, -.12); };
  const rest0 = {}; for (const [a, b] of RIGID) rest0[a + b] = rest(a, b);
  const pose = (p, k0, arms = 1, settle = 0) => { if (k0 <= 0) return; let k = k0; for (const [g, u, l, t, f] of [[1, p.uL, p.fL, p.tL, p.sL], [-1, p.uR, p.fR, p.tR, p.sR]]) { const s = g > 0 ? 'L' : 'R', leg = k0 * (1 - .9 * settle * smooth(.26, .46, xp('a' + s).y - low1)); k = k0 * arms; if (u) aim(che.q, 's' + s, 'e' + s, ...u, k); if (l) aim(che.q, 'e' + s, 'w' + s, ...l, k); k = leg; if (t) aim(pel.q, 'h' + s, 'k' + s, ...t, k); if (f) aim(pel.q, 'k' + s, 'a' + s, ...f, k); } };
  const flail = () => { const a = T * 6 + seed, l = T * 4.5 + seed; return { uL: [.80, .10 + .22 * Math.sin(a), .42 + .22 * Math.cos(a)], fL: [.25, .40 + .15 * Math.sin(a + .8), .80], uR: [-.80, .10 + .22 * Math.sin(a + 2.4), .42 + .22 * Math.cos(a + 2.4)], fR: [-.25, .40 + .15 * Math.sin(a + 3.2), .80],   // arms out for balance, knees up: the way a rider comes off
    tL: [.26, -.66, .66 + .16 * Math.sin(l)], sL: [.04, -.80, -.58 + .12 * Math.sin(l + 1)], tR: [-.26, -.66, .66 + .16 * Math.sin(l + 3.1)], sR: [-.04, -.80, -.58 + .12 * Math.sin(l + 4.1)] }; };
  const TUCK = { uL: [.60, -.66, .40], fL: [-.80, .44, .30], uR: [-.60, -.66, .40], fR: [.80, .16, .36], tL: [.20, -.62, .76], sL: [.02, -.66, -.75], tR: [-.20, -.50, .84], sR: [-.02, -.72, -.70] };   // the hit: forearms across the chest, knees drawn in, everything tight
  const HIT = { back: TUCK, side: TUCK, front: { uL: [.70, .10, .72], fL: [-.30, .62, .72], uR: [-.70, .10, .72], fR: [.30, .62, .72], tL: [.20, -.94, .26], sL: [.04, -.95, -.30], tR: [-.20, -.94, .26], sR: [-.04, -.95, -.30] } }, LY = { back: 0, front: 0, side: 0 };   // face down: hands under the shoulders and the legs long, so nobody ends up kneeling on their face
  const blend = k => { const o = {}; let s = 0; for (const n in LY) s += LY[n]; for (const n in LY) { const w = LY[n] / (s || 1); if (w < .001) continue; const m = mix(HIT[n], REST[n], k); for (const j in m) { o[j] = o[j] || [0, 0, 0]; for (let i = 0; i < 3; i++) o[j][i] += m[j][i] * w; } } return o; };
  const mix = (a, b, k) => { const o = {}; for (const n in a) o[n] = a[n].map((v, i) => v + (b[n][i] - v) * k); return o; };
  const reach = () => { const d = q => t4.set(0, -1, 0).applyQuaternion(t5q.copy(q).invert()).clone(), c = d(che.q), p = d(pel.q); return { uL: [.55 + c.x, c.y * .9 + .1, c.z + .2], fL: [.2 + c.x, c.y, c.z + .1], uR: [-.55 + c.x, c.y * .9 + .1, c.z + .2], fR: [-.2 + c.x, c.y, c.z + .1], tL: [.35 + p.x * .3, -.6, .75], sL: [.05, -.7, -.5], tR: [-.35 + p.x * .3, -.6, .75], sR: [-.05, -.7, -.5] }; };
  const t5q = new THREE.Quaternion(), A = sideL;   // A picks which leg bends, so both sides turn up
  const REST = {
    back: { uL: [.86, A > 0 ? -.42 : .40, -.16], fL: [.50, A > 0 ? -.35 : .80, .02], uR: [-.86, A > 0 ? .40 : -.42, -.16], fR: [-.50, A > 0 ? .80 : -.35, .02], ...(A > 0 ? { tL: [.34, -.66, .67], sL: [.02, -.62, -.78], tR: [-.26, -.95, .10], sR: [-.16, -.98, -.06] } : { tR: [-.34, -.66, .67], sR: [-.02, -.62, -.78], tL: [.26, -.95, .10], sL: [.16, -.98, -.06] }) },
    front: { uL: [.80, .55, .16], fL: [A > 0 ? -.1 : .35, .95, .05], uR: [-.80, .55, .16], fR: [A > 0 ? -.35 : .1, .95, .05], ...(A > 0 ? { tL: [.62, -.70, .20], sL: [-.12, -.97, .02], tR: [-.20, -.97, .06], sR: [-.08, -.99, -.03] } : { tR: [-.62, -.70, .20], sR: [.12, -.97, .02], tL: [.20, -.97, .06], sL: [.08, -.99, -.03] }) },
    side: { uL: [.35, -.25, .85], fL: [-.1, .35, .90], uR: [-.35, -.25, .85], fR: [.1, .35, .90], tL: [.12, -.62, .74], sL: [0, -.80, -.55], tR: [-.12, -.80, .50], sR: [0, -.85, -.45] } };
  // ---- joints that only bend one way
  function hinge(a, k, c, L1, L2, q, px, py, pz, lo, hi) { const A0 = X[a], K = X[k], C = X[c]; t1.copy(C).sub(A0); let D = t1.length() || 1e-6; const mn = (L1 + L2) * lo, mx = (L1 + L2) * hi, want = clamp(D, mn, mx); if (want !== D) { t2.copy(t1).multiplyScalar((want - D) / D); C.addScaledVector(t2, .7); A0.addScaledVector(t2, -.3 / W[a] * .6); }
    t1.copy(C).sub(A0).normalize(); t2.copy(K).sub(A0); t2.addScaledVector(t1, -t2.dot(t1)); t3.set(px, py, pz).normalize().applyQuaternion(q); t3.addScaledVector(t1, -t3.dot(t1)).normalize(); const along = t2.dot(t3), min = .30 * t2.length() + .004; if (along < min) { const g = Math.min(.05, min - along); K.addScaledVector(t3, g * .7); C.addScaledVector(t3, -g * .3); A0.addScaledVector(t3, -g * .1); } }
  function cone(a, b, q, x, y, z, max, L) { t1.set(x, y, z).normalize().applyQuaternion(q); t2.copy(X[b]).sub(X[a]).normalize(); const d = clamp(t1.dot(t2), -1, 1), an = Math.acos(d); if (an <= max) return; t3.copy(t2).addScaledVector(t1, -d).normalize(); t4.copy(t1).multiplyScalar(Math.cos(max)).addScaledVector(t3, Math.sin(max)).multiplyScalar(L).add(X[a]).sub(X[b]); X[b].addScaledVector(t4, .6); X[a].addScaledVector(t4, -.12); }
  const LEN = Object.fromEntries(Object.entries(rest0)), nrm = V(), was = V();
  // Wrists and ankles are joints too. A hand stays in line with its forearm and a boot with its shin, held firmly: a braced wrist gives about 15 degrees, one that meets the ground 45, an ankle 30 either way from where a loose foot points.
  const ENDS = ['L', 'R'].flatMap(c => [{ c, up: I['e' + c], at: I['w' + c], tip: I['t' + c], L: LEN['w' + c + 't' + c], hand: true }, { c, up: I['k' + c], at: I['a' + c], tip: I['o' + c], L: LEN['a' + c + 'o' + c], bone: 'shin' + c, own: B[I['o' + c]].clone().sub(B[I['a' + c]]).normalize().lerp(B[I['a' + c]].clone().sub(B[I['k' + c]]).normalize(), .30).normalize() }]), e1 = V(), e2 = V(), e3 = V();
  const palm = (d, y) => { if (hitT >= 0 || d.y > -.25) return d; const k = smooth(1.2, .30, y); if (k > 0) { d.y += k * .52 * clamp((-d.y - .25) / .5, 0, 1); d.normalize(); } return d; };   // a hand on its way to the ground tips back and meets it with the palm, never with the fingertips
  const mean = (j, out) => j.hand ? palm(out.copy(X[j.at]).sub(X[j.up]).normalize(), X[j.at].y - low1) : out.copy(j.own).applyQuaternion(qw[j.bone]), give = j => j.hand ? j.g || .27 : .52;   // where a hand or a boot points by itself, and how far it may be pushed from there
  const within = (dir, from, max) => { const d = clamp(from.dot(dir), -1, 1), an = Math.acos(d); if (an <= max) return false; e3.copy(dir).addScaledVector(from, -d); if (e3.lengthSq() < 1e-8) e3.set(1, 0, 0).addScaledVector(from, -from.x); e3.normalize(); dir.copy(from).multiplyScalar(Math.cos(max)).addScaledVector(e3, Math.sin(max)); return true; };
  const hold = (j, k) => { mean(j, e1).multiplyScalar(j.L).add(X[j.at]).sub(X[j.tip]); X[j.tip].addScaledVector(e1, k); };   // the muscle
  const stop = j => { mean(j, e1); e2.copy(X[j.tip]).sub(X[j.at]).normalize(); if (!within(e2, e1, give(j))) return; e2.multiplyScalar(j.L).add(X[j.at]).sub(X[j.tip]); X[j.tip].addScaledVector(e2, .9); X[j.at].addScaledVector(e2, -.10); };   // the bone
  const e4 = V(), pace = (j, most, last) => { mean(j, e1); e2.copy(X[j.tip]).sub(X[j.at]).normalize(); if (!j.d) { j.d = e2.clone(); j.f = e1.clone(); return; } e4.copy(j.d).applyQuaternion(qa.setFromUnitVectors(j.f, e1)); if (within(e2, e4, most)) X[j.tip].copy(X[j.at]).addScaledVector(e2, j.L); if (last) { j.d.copy(e2); j.f.copy(e1); } };   // no hand or foot turns on its joint faster than a real one, not even when it hits
  const carry = (j, h) => { e1.copy(X[j.at]).sub(X[j.up]); const l = e1.lengthSq() || 1; e2.copy(U[j.at]).sub(U[j.up]); e3.crossVectors(e1, e2).divideScalar(l); e2.copy(X[j.tip]).sub(X[j.at]); e3.cross(e2).add(U[j.at]); U[j.tip].lerp(e3, 1 - Math.exp(-45 * h)); };   // it moves with the arm or the leg it is on, it does not swing about on its own
  // Muscle tone. The speed of every point is split in two: how the whole body travels and turns, and what a limb does on its own. The first carries on, the second dies away fast, because the muscles hold it.
  const MS = W.map(w => 1 / w), MT = MS.reduce((a, x) => a + x, 0), cm = V(), vm = V(), om = V(), Lm = V(), ine = new THREE.Matrix3(); let turned = 0, LAST = ''; const ST = X.map(() => V());
  function tone(h, airborne, g) {
    cm.set(0, 0, 0); vm.set(0, 0, 0); for (let i = 0; i < X.length; i++) { cm.addScaledVector(X[i], MS[i] / MT); vm.addScaledVector(U[i], MS[i] / MT); }
    let xx = 1e-4, yy = 1e-4, zz = 1e-4, xy = 0, xz = 0, yz = 0; Lm.set(0, 0, 0); for (let i = 0; i < X.length; i++) { t1.copy(X[i]).sub(cm); t2.copy(U[i]).sub(vm); Lm.addScaledVector(t3.crossVectors(t1, t2), MS[i]); const { x, y, z } = t1, m = MS[i]; xx += m * (y * y + z * z); yy += m * (x * x + z * z); zz += m * (x * x + y * y); xy -= m * x * y; xz -= m * x * z; yz -= m * y * z; }
    om.copy(Lm).applyMatrix3(ine.set(xx, xy, xz, xy, yy, yz, xz, yz, zz).invert()); const w = om.length();
    // the turn itself: free in the air, and on the ground it only gets so far. What is left of one roll shrinks as it is used up.
    let slow = 0; if (!airborne) { turned += w * h; const cap = 6.5 * (1 - smooth(1.6, 4.2, turned)) * (1 - smooth(.35, 1.2, g)) + .5; slow = w > cap ? (1 - cap / w) * Math.min(1, 16 * h) : 0; }
    const keep = Math.exp(-(airborne ? 5 : 13) * h); for (let i = 0; i < X.length; i++) { t1.copy(X[i]).sub(cm); t2.crossVectors(om, t1); t3.copy(U[i]).sub(vm).sub(t2); U[i].copy(vm).addScaledVector(t2, 1 - slow).addScaledVector(t3, keep); }
    if (!airborne && g > .1) for (const c of ['L', 'R']) { const k = smooth(.38, .75, xp('a' + c).y - low1); if (k > 0) for (const n of ['a' + c, 'o' + c, 'k' + c]) { const u = U[I[n]]; u.y -= 42 * k * h; if (u.y > 0) u.y *= 1 - Math.min(1, 30 * k * h); } }   // and the boots do not fly up over everything
    // a mat grips: whoever rolls toward its edge slows down before going over it
    if (!airborne && o.edge) for (const a of ['x', 'z']) { const c = cm[a], v = vm[a]; if (c * v <= 0) continue; const k = smooth(o.edge - 1.25, o.edge - .70, Math.abs(c)) * Math.min(1, 16 * h); for (const u of U) u[a] -= v * k; }
    // the seat is the heavy end: once the shoulders are down the hips come down too, they do not go up and over
    if (!airborne) { const up = (xp('hL').y + xp('hR').y) / 2 - (xp('c').y + xp('h').y) / 2, k = smooth(.06, .34, up); if (k > 0) for (const [n, f] of [['hL', 1], ['hR', 1], ['kL', .8], ['kR', .8], ['aL', .6], ['aR', .6], ['oL', .6], ['oR', .6]]) { const u = U[I[n]]; u.y -= 40 * k * f * h; if (u.y > 0) u.y *= 1 - Math.min(1, 34 * k * h); } }
  }
  const skin = () => { for (const s of SK) { if (!s.live) continue; t1.copy(s.o); for (let k = 0; k < s.on.length; k++) t1.addScaledVector(X[s.on[k]], s.w[k]); t2.copy(t1); if (!o.solid(t1, .004, nrm)) continue; t1.sub(t2); for (let k = 0; k < s.on.length; k++) { const i = s.on[k]; X[i].addScaledVector(t1, s.w[k] / s.l * .8); if (s.w[k] > .2) { touch[i] = 1; NR[i].copy(nrm); } } } };
  function step(h) {
    T += h; const airborne = hitT < 0, ease = smooth(0, .25, T); frames(); fwd.set(0, 0, 1).applyQuaternion(che.q); const low = Math.min(xp('hL').y, xp('c').y, xp('h').y), falling = U[I.c].y < 0;
    for (let i = 0; i < X.length; i++) ST[i].copy(X[i]);
    // what the muscles do right now
    if (airborne) { kind = falling && low < 1.15 ? 'reach' : 'air'; pose(kind === 'reach' ? reach() : flail(), .16 * smooth(0, .22, T)); }
    else { const g = T - hitT, up = LAST === 'back' ? .22 : .42, dn = LAST === 'front' ? -.22 : -.42, lie = LAST = fwd.y > up ? 'back' : fwd.y < dn ? 'front' : 'side'; kind = lie;   /* once someone lies on their back they do not keep changing their mind */  for (const n in LY) LY[n] += ((n === lie ? 1 : 0) - LY[n]) * (g < h * 1.5 ? 1 : Math.min(1, 7 * h)); pose(blend(smooth(.30, .85, g)), (.17 - .10 * smooth(.35, .9, g)) * (1 - .55 * smooth(1.0, 1.8, g)), (1 + .9 * (1 - smooth(.55, .95, g))) * (1 - .85 * smooth(1.0, 1.6, g)), smooth(.5, .9, g));   /* a leg left in the air comes down, arms go slack last */
      if (lie === 'side' && g > .25 && g < 2.2) { const s = (fwd.y >= -.05 ? 1 : -1) * .010 * smooth(.25, .7, g); t1.copy(fwd).cross(t2.set(0, 1, 0)); t3.copy(che.y).multiplyScalar(Math.sign(t1.dot(che.y)) || 1); for (const n of ['sL', 'sR', 'hL', 'hR']) { t4.copy(xp(n)).sub(xp('c')); t5.copy(t3).cross(t4).multiplyScalar(s * 2.2); xp(n).add(t5); } } }   // nobody stays balanced on one shoulder: tip over the way the body leans
    for (const j of ENDS) { j.soft = touch[j.tip] || touch[j.at] ? .12 : (j.soft || 0) - h; j.g = (j.g || .27) + ((!airborne && j.soft > 0 ? .62 : .27) - (j.g || .27)) * Math.min(1, 9 * h); hold(j, airborne ? .30 : j.soft > 0 ? .08 : .22); }
    for (let i = 0; i < X.length; i++) { U[i].y -= G * h; Q[i].copy(X[i]); X[i].addScaledVector(U[i], h); touch[i] = 0; }
    const low0 = Math.min(...X.map(x => x.y)) < o.top + .45; if (low0) solve(); for (const s of SK) { s.live = false; if (!low0) continue; const hi = X[s.on[0]].y; if (hi > o.top + .6 && X[s.on[s.on.length - 1]].y > o.top + .6) continue; t1.copy(s.at); if (s.low) t1.addScaledVector(s.low, rider.hanging()); t1.applyQuaternion(qw[s.n]).add(pw[s.n]); s.o.copy(t1); for (let k = 0; k < s.on.length; k++) s.o.addScaledVector(X[s.on[k]], -s.w[k]); s.live = o.near(t1); }
    for (let it = 0; it < ITER; it++) {
      for (const [a, b, L1, L0] of rigid) { const L = L0 + (L1 - L0) * ease; t1.copy(X[b]).sub(X[a]); const D = t1.length() || 1e-6, f = (D - L) / D / (W[a] + W[b]); X[a].addScaledVector(t1, f * W[a]); X[b].addScaledVector(t1, -f * W[b]); }
      for (const [a, b, lo, hi] of brace) { t1.copy(X[b]).sub(X[a]); const D = t1.length() || 1e-6, L = clamp(D, lo, hi); if (L === D) continue; const f = (D - L) / D / (W[a] + W[b]) * .6; X[a].addScaledVector(t1, f * W[a]); X[b].addScaledVector(t1, -f * W[b]); }
      for (const [a, b, L] of apart) { t1.copy(X[b]).sub(X[a]); const D = t1.length() || 1e-6; if (D >= L) continue; const f = (D - L) / D / (W[a] + W[b]) * .5; X[a].addScaledVector(t1, f * W[a]); X[b].addScaledVector(t1, -f * W[b]); }
      if (it % 3 === 0) { frames(); for (const [s, g] of [['L', 1], ['R', -1]]) { const h0 = I['h' + s], k = I['k' + s], a = I['a' + s], s0 = I['s' + s], e = I['e' + s], w = I['w' + s];
        hinge(h0, k, a, LEN['h' + s + 'k' + s], LEN['k' + s + 'a' + s], pel.q, g * .35, .15, 1, .46, .985); hinge(s0, e, w, LEN['s' + s + 'e' + s], LEN['e' + s + 'w' + s], che.q, g * .55, -.35, -.75, .54, .975);
        cone(h0, k, pel.q, g * .34, -.66, .67, 1.05, LEN['h' + s + 'k' + s]); cone(s0, e, che.q, g * .85, .12, .30, 1.45, LEN['s' + s + 'e' + s]); } }
      if (it % 2) for (const j of ENDS) stop(j);
      for (let i = 0; i < X.length; i++) if (o.solid(X[i], R[i], nrm)) { touch[i] = 1; NR[i].copy(nrm); }
      if (it % 4 === 3) skin();
    }
    for (const j of ENDS) pace(j, (j.hand ? 9 : 7) * h);
    if (low0) for (let k = 0; k < 4; k++) skin();   // the skin has the last word
    for (const j of ENDS) pace(j, 18 * h, true);
    if (low0) { skin(); skin(); }
    if (!airborne) { const g = T - hitT, a = smooth(1.2, 1.7, g), b = smooth(1.8, 2.3, g); if (a > 0) for (let i = 0; i < X.length; i++) X[i].lerp(ST[i], Math.max(b, touch[i] ? a : 0)); if (a > 0) { for (let i = 0; i < X.length; i++) o.solid(X[i], R[i], nrm); for (let k = 0; k < 8; k++) skin(); } }   // what has come to rest stays put: no twitching hands
    let hard = 0, where = null, sp = 0; const g = airborne ? 0 : T - hitT, calm = airborne ? 0 : smooth(.4, 1.5, g);
    for (let i = 0; i < X.length; i++) { was.copy(U[i]); U[i].copy(X[i]).sub(Q[i]).divideScalar(h);
      if (touch[i]) { nrm.copy(NR[i]); const vn = was.dot(nrm), n1 = U[i].dot(nrm); if (vn < -.6 && -vn > hard && (i <= I.h)) { hard = -vn; where = X[i]; } t1.copy(U[i]).addScaledVector(nrm, -n1); t1.multiplyScalar(Math.max(0, 1 - (o.grip || 9) * h)); const up = Math.max(n1, vn < -1.2 ? -vn * (o.bounce || .16) : 0); U[i].copy(t1).addScaledVector(nrm, Math.min(up, 2.2)); }
      U[i].multiplyScalar(1 - (airborne ? .10 : .9 + 14 * calm * (touch[i] || X[i].y - low1 < R[i] + .05 ? 1 : .12)) * h);   /* what lies on the ground stops, what is still up in the air falls at the speed things fall */ const v = U[i].length(); if (v > 14) U[i].multiplyScalar(14 / v); sp = Math.max(sp, v); }
    tone(h, airborne, g); for (const j of ENDS) carry(j, h);
    if (hard) { if (hitT < 0) hitT = T; o.hit && o.hit(hard, where); }
    if (hitT < 0 && T > 2.2) hitT = T; if (hitT >= 0 && T - hitT > 1.0 && sp < .16) still += h; else still = 0; if (still > .2 || (hitT >= 0 && T - hitT > 3)) done = true;
  }
  // ---- put the skeleton where the points are
  const qw = {}, pw = {}, qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  for (const n in bones) { qw[n] = new THREE.Quaternion(); pw[n] = V(); }
  const par = rider.parent, place = n => { const p = par[n]; pw[n].copy(J(n)).sub(J(p)).multiplyScalar(sc).applyQuaternion(qw[p]).add(pw[p]); };
  const swing = (n, c, target, base) => { t1.copy(J(c)).sub(J(n)).normalize().applyQuaternion(base); t2.copy(target).sub(pw[n]).normalize(); qw[n].copy(qa.setFromUnitVectors(t1, t2)).multiply(base); };
  const ROLLS = {}, twist = (n, c, e, target, end) => { t1.copy(target).sub(pw[n]).normalize(); t2.copy(J(e)).sub(J(c)).applyQuaternion(qw[n]); t2.addScaledVector(t1, -t2.dot(t1)); t3.copy(end).sub(target); const L = t3.length() || 1; t3.addScaledVector(t1, -t3.dot(t1)); const bend = t3.length() / L; let an = 0; if (bend >= .02 && t2.lengthSq() >= 1e-8) { t2.normalize(); t3.normalize(); an = Math.acos(clamp(t2.dot(t3), -1, 1)); if (t4.crossVectors(t2, t3).dot(t1) < 0) an = -an; an = clamp(an, -1.3, 1.3) * smooth(.05, .5, bend); } const was = ROLLS[n]; if (was) { const m = 9 * (T - was.t); an = was.a + clamp(an - was.a, -m, m); was.a = an; was.t = T; } else ROLLS[n] = { a: an, t: T };   /* an arm or a leg does not roll over in a blink either */ qw[n].premultiply(qa.setFromAxisAngle(t1, an)); };
  function solve(br = 0) {
    frames(); frame(hed, xp('sL'), xp('sR'), xp('h'), mid(X, 'sL', 'sR', t1), hInv);
    const m = mid(X, 'hL', 'hR', V()); qw.hips.copy(pel.q); pw.hips.copy(J('hips')).sub(mid(B, 'hL', 'hR', t1)).multiplyScalar(sc).applyQuaternion(pel.q).add(m);
    place('spine'); qw.spine.slerpQuaternions(pel.q, che.q, .45); place('chest'); qw.chest.copy(che.q).multiply(qb.setFromAxisAngle(t1.set(1, 0, 0), -br)); place('neck'); qw.neck.slerpQuaternions(che.q, hed.q, .5); place('head'); qw.head.copy(hed.q);
    for (const s of ['L', 'R']) { place('clav' + s); qw['clav' + s].copy(C0[s]).slerp(CQ[s], smooth(0, .25, T)).premultiply(che.q); place('uarm' + s); swing('uarm' + s, 'larm' + s, xp('e' + s), qw['clav' + s]); twist('uarm' + s, 'larm' + s, 'hand' + s, xp('e' + s), xp('w' + s)); place('larm' + s); swing('larm' + s, 'hand' + s, xp('w' + s), qw['uarm' + s]); place('hand' + s);
      t5.copy(B0[I['t' + s]]).sub(J('hand' + s)).normalize().applyQuaternion(qw['larm' + s]); t2.copy(xp('t' + s)).sub(xp('w' + s)).normalize(); { const j = ENDS[s === 'L' ? 0 : 2]; within(t2, mean(j, e1), give(j) + .05); } qw['hand' + s].copy(qa.setFromUnitVectors(t5, t2)).multiply(qw['larm' + s]);
      place('thigh' + s); swing('thigh' + s, 'shin' + s, xp('k' + s), pel.q); twist('thigh' + s, 'shin' + s, 'foot' + s, xp('k' + s), xp('a' + s)); place('shin' + s); swing('shin' + s, 'foot' + s, xp('a' + s), qw['thigh' + s]); place('foot' + s);
      t5.copy(B[I['o' + s]]).sub(J('foot' + s)).normalize().applyQuaternion(qw['shin' + s]); t2.copy(xp('o' + s)).sub(xp('a' + s)).normalize(); { const j = ENDS[s === 'L' ? 1 : 3]; within(t2, mean(j, e1), give(j) + .05); } qw['foot' + s].copy(qa.setFromUnitVectors(t5, t2)).multiply(qw['shin' + s]); }
  }
  const HL = { t: 0 }, LET = {}; for (const n in bones) if (/^(uarm|larm|hand|thigh|shin|foot|neck|head|spine|chest)/.test(n)) LET[n] = bones[n].quaternion.clone();   // how everything was turned the moment they let go: from there it eases into the fall, no hand snaps round
  function skeleton(br) { solve(br); const go = smooth(0, .20, T);
    for (const n in bones) { if (/^(hat|mic|f\d|elb|kne|sho)/.test(n)) continue; const p = par[n]; if (!p) { bones[n].position.copy(pw[n]).divideScalar(sc); bones[n].quaternion.copy(qw[n]); } else { bones[n].quaternion.copy(qa.copy(qw[p]).invert()).multiply(qw[n]); if (go < 1 && LET[n]) bones[n].quaternion.copy(qb.copy(LET[n]).slerp(qa.copy(bones[n].quaternion), go)); if (n[0] === 'h' && n[1] === 'a' && n !== 'hat') { const w = HL[n], m = 27 * (T - HL.t); if (w) { if (w.angleTo(bones[n].quaternion) > m) bones[n].quaternion.copy(w.rotateTowards(bones[n].quaternion, m)); w.copy(bones[n].quaternion); } else HL[n] = bones[n].quaternion.clone(); } } } HL.t = T;
  }
  root.position.set(0, 0, 0); root.quaternion.identity(); skeleton(0);   // from here on the bones carry the place themselves
  return {
    get t() { return T; }, get landed() { return hitT < 0 ? -1 : T - hitT; }, get done() { return done; }, get kind() { return kind; }, points: X, radii: R, names: N, center: out => mid(X, 'hL', 'sR', out).add(t1.copy(xp('hR')).add(xp('sL')).multiplyScalar(.5)).multiplyScalar(.5),
    update(dt) { if (!done) { acc += dt; let n = 0; const h = 1 / 120; while (acc >= h - 1e-9 && n < 6) { step(h); acc -= h; n++; } if (n === 6) acc = 0; } else T += dt; skeleton(hitT < 0 ? 0 : .030 * Math.sin((T - hitT) * 2.6) * smooth(.6, 1.6, T - hitT)); } };
}

// a hat on its own: spins away, floats down, rocks and lies flat
export function makeHat(node, sc, vel, o) { const p = V(), q = new THREE.Quaternion(), v = vel.clone(), w = V((Math.random() - .5) * 7, 7 + Math.random() * 4, (Math.random() - .5) * 7), up = V(), ax = V(), n = V(), dq = new THREE.Quaternion(); let down = 0;
  return { start(root) { node.updateWorldMatrix(true, false); node.getWorldPosition(p); node.getWorldQuaternion(q); root.add(node); this.put(); }, put() { node.position.copy(p).divideScalar(sc); node.quaternion.copy(q); },
    update(dt) { if (down > 1.6) return; v.y -= G * dt; v.multiplyScalar(1 - 1.5 * dt); p.addScaledVector(v, dt); up.set(0, 1, 0).applyQuaternion(q); const flat = o.brim * Math.sqrt(Math.max(0, 1 - up.y * up.y)), r = flat + (up.y < 0 ? o.crown * -up.y : 0) + .008;
      if (o.solid(p, r, n, false)) { if (!down) down = 1e-6; const vn = v.dot(n); if (vn < 0) v.addScaledVector(n, -vn * (vn < -1 ? 1.25 : 1)); v.multiplyScalar(1 - 5 * dt); w.multiplyScalar(1 - 5 * dt); ax.crossVectors(up, t0.copy(n).multiplyScalar(up.dot(n) < 0 ? -1 : 1)); w.addScaledVector(ax, 60 * dt); } if (down) down += dt;
      const a = w.length() * dt; if (a > 1e-6) q.premultiply(dq.setFromAxisAngle(ax.copy(w).normalize(), a)); this.put(); } }; }
const t0 = V();
