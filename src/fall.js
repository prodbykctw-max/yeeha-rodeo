// The fall: once a rider is thrown, the body is a set of heavy points held together by bones. It flies, fights the air, reaches for the ground,
// hits it, rolls and comes to rest on top of whatever it landed on. Nothing here is a recording, so no two falls are the same.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const G = 9.8, ITER = 12;
// name: [the joint it sits on, extra offset, how thick the body is there, how light it is]
const P = {
  hL: ['thighL', [0, 0, -.012], .108, 1], hR: ['thighR', [0, 0, -.012], .108, 1], c: ['chest', [0, -.05, -.03], .105, 1], sL: ['uarmL', [-.015, 0, -.01], .088, 1], sR: ['uarmR', [.015, 0, -.01], .088, 1], h: ['head', [0, .055, .012], .108, 1.5],
  eL: ['larmL', [0, 0, 0], .056, 3], wL: ['handL', [0, 0, 0], .044, 4], tL: ['handL', 'tip', .026, 8], eR: ['larmR', [0, 0, 0], .056, 3], wR: ['handR', [0, 0, 0], .044, 4], tR: ['handR', 'tip', .026, 8],
  kL: ['shinL', [0, 0, 0], .074, 2], aL: ['footL', [0, 0, 0], .064, 3], oL: ['footL', [.012, -.085, .150], .036, 6], kR: ['shinR', [0, 0, 0], .074, 2], aR: ['footR', [0, 0, 0], .064, 3], oR: ['footR', [-.012, -.085, .150], .036, 6] };
const N = Object.keys(P), I = Object.fromEntries(N.map((n, i) => [n, i]));
// bones never stretch; the braces let the back bend and twist only so far
const RIGID = ['hL hR', 'sL sR', 'hL c', 'hR c', 'sL c', 'sR c', 'sL eL', 'eL wL', 'wL tL', 'sR eR', 'eR wR', 'wR tR', 'hL kL', 'kL aL', 'aL oL', 'hR kR', 'kR aR', 'aR oR'].map(s => s.split(' '));
const BRACE = [['hL', 'sL', .86, 1.05], ['hR', 'sR', .86, 1.05], ['hL', 'sR', .86, 1.05], ['hR', 'sL', .86, 1.05], ['h', 'sL', .93, 1.05], ['h', 'sR', .93, 1.05], ['h', 'c', .90, 1.02]];
const APART = [['kL', 'kR', .19], ['aL', 'aR', .15], ['kL', 'aR', .15], ['kR', 'aL', .15], ['wL', 'h', .17], ['wR', 'h', .17], ['eL', 'c', .20], ['eR', 'c', .20], ['wL', 'c', .20], ['wR', 'c', .20], ['wL', 'hL', .16], ['wR', 'hR', .16], ['kL', 'c', .30], ['kR', 'c', .30], ['kL', 'h', .34], ['kR', 'h', .34]];

export function makeFall(rider, o) {   // o: vel, dir (flat, the way the body goes over), spin, solid(p, r, out) pushes a point out of the stage, hit(strength, place)
  const { root, bones, joint } = rider, sc = root.scale.x, J = n => V(...joint[n]); root.updateWorldMatrix(true, true);
  // where each point sits in the body as it was built
  const B = N.map(n => { const [j, off] = P[n], p = J(j); if (off === 'tip') { const L = j === 'handL', e = J(L ? 'larmL' : 'larmR'); return p.add(p.clone().sub(e).normalize().multiplyScalar(rider.who === 'theda' && !L ? .165 : L ? .085 : .135)); } return p.add(V(...off)); });
  const R = N.map(n => P[n][2] * sc * .55), W = N.map(n => 1 / (1 / P[n][3])), X = N.map((n, i) => B[i].clone().sub(J(P[n][0])).applyMatrix4(bones[P[n][0]].matrixWorld)), Q = X.map(x => x.clone()), U = X.map(() => V()), touch = new Float32Array(N.length);
  const rest = (a, b) => B[I[a]].distanceTo(B[I[b]]) * sc, rigid = RIGID.map(([a, b]) => [I[a], I[b], rest(a, b)]), brace = BRACE.map(([a, b, lo, hi]) => [I[a], I[b], rest(a, b) * lo, rest(a, b) * hi]), apart = APART.map(([a, b, d]) => [I[a], I[b], d * sc]);
  // the real surface: each outer point rides on the few points of its own bone
  const ON = { hips: 'hL hR c', spine: 'hL hR c', chest: 'sL sR c', neck: 'sL sR h', head: 'h', clavL: 'sL c', clavR: 'sR c', uarmL: 'sL eL', uarmR: 'sR eR', larmL: 'eL wL', larmR: 'eR wR', handL: 'wL tL', handR: 'wR tR', thighL: 'hL kL', thighR: 'hR kR', shinL: 'kL aL', shinR: 'kR aR', footL: 'aL oL', footR: 'aR oR' }, SK = [];
  for (const [n, pts] of Object.entries(rider.hull())) { const on = ON[n].split(' ').map(k => I[k]); for (const q of pts) { const v = V(...q), w = on.map(i => 1 / (B[i].distanceTo(v) ** 2 + .0004)), s = w.reduce((a, x) => a + x, 0), ww = w.map(x => x / s), l = ww.reduce((a, x) => a + x * x, 0); SK.push({ n, at: v.sub(J(n)).multiplyScalar(sc), on, w: ww, l, o: V(), live: false }); } }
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
  const NR = X.map(() => V()); let T = 0, hitT = -1, still = 0, done = false, kind = 'air', acc = 0; const seed = Math.random() * 6.28, sideL = Math.random() < .5 ? 1 : -1;
  // ---- muscles: pull a limb toward a direction given in the body's own axes
  const aim = (q, from, to, dx, dy, dz, k) => { const a = X[I[from]], b = X[I[to]], L = rest0[from + to]; t1.set(dx, dy, dz).normalize().applyQuaternion(q).multiplyScalar(L).add(a).sub(b).multiplyScalar(k); b.add(t1); a.addScaledVector(t1, -.12); };
  const rest0 = {}; for (const [a, b] of RIGID) rest0[a + b] = rest(a, b);
  const pose = (p, k) => { if (k <= 0) return; for (const [g, u, l, t, f] of [[1, p.uL, p.fL, p.tL, p.sL], [-1, p.uR, p.fR, p.tR, p.sR]]) { const s = g > 0 ? 'L' : 'R'; if (u) aim(che.q, 's' + s, 'e' + s, ...u, k); if (l) aim(che.q, 'e' + s, 'w' + s, ...l, k); if (t) aim(pel.q, 'h' + s, 'k' + s, ...t, k); if (f) aim(pel.q, 'k' + s, 'a' + s, ...f, k); } };
  const flail = () => { const a = T * 10.5 + seed, l = T * 7.5 + seed; return { uL: [.80, .35 + .45 * Math.sin(a), .25 + .55 * Math.cos(a)], fL: [.45, .65 + .3 * Math.sin(a + .8), .4], uR: [-.80, .35 + .45 * Math.sin(a + 2.4), .25 + .55 * Math.cos(a + 2.4)], fR: [-.45, .65 + .3 * Math.sin(a + 3.2), .4],
    tL: [.42, -.62, .55 + .45 * Math.sin(l)], sL: [.08, -.85, -.42 + .35 * Math.sin(l + 1)], tR: [-.42, -.62, .55 + .45 * Math.sin(l + 3.1)], sR: [-.08, -.85, -.42 + .35 * Math.sin(l + 4.1)] }; };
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
  function step(h) {
    T += h; const airborne = hitT < 0; frames(); fwd.set(0, 0, 1).applyQuaternion(che.q); const low = Math.min(xp('hL').y, xp('c').y, xp('h').y), falling = U[I.c].y < 0;
    // what the muscles do right now
    if (airborne) { kind = falling && low < 1.15 ? 'reach' : 'air'; pose(kind === 'reach' ? reach() : flail(), kind === 'reach' ? .16 : .13); }
    else { const g = T - hitT, lie = fwd.y > .42 ? 'back' : fwd.y < -.42 ? 'front' : 'side'; kind = lie; pose(REST[lie], .10 * smooth(.28, 1.0, g) * (1 - .9 * smooth(1.3, 2.3, g)));
      if (lie === 'side' && g > .25 && g < 2.2) { const s = (fwd.y >= -.05 ? 1 : -1) * .010 * smooth(.25, .7, g); t1.copy(fwd).cross(t2.set(0, 1, 0)); t3.copy(che.y).multiplyScalar(Math.sign(t1.dot(che.y)) || 1); for (const n of ['sL', 'sR', 'hL', 'hR']) { t4.copy(xp(n)).sub(xp('c')); t5.copy(t3).cross(t4).multiplyScalar(s * 2.2); xp(n).add(t5); } } }   // nobody stays balanced on one shoulder: tip over the way the body leans
    for (let i = 0; i < X.length; i++) { U[i].y -= G * h; Q[i].copy(X[i]); X[i].addScaledVector(U[i], h); touch[i] = 0; }
    const low0 = Math.min(...X.map(x => x.y)) < o.top + .45; if (low0) solve(); for (const s of SK) { s.live = false; if (!low0) continue; const hi = X[s.on[0]].y; if (hi > o.top + .6 && X[s.on[s.on.length - 1]].y > o.top + .6) continue; t1.copy(s.at).applyQuaternion(qw[s.n]).add(pw[s.n]); s.o.copy(t1); for (let k = 0; k < s.on.length; k++) s.o.addScaledVector(X[s.on[k]], -s.w[k]); s.live = o.near(t1); }
    for (let it = 0; it < ITER; it++) {
      for (const [a, b, L] of rigid) { t1.copy(X[b]).sub(X[a]); const D = t1.length() || 1e-6, f = (D - L) / D / (W[a] + W[b]); X[a].addScaledVector(t1, f * W[a]); X[b].addScaledVector(t1, -f * W[b]); }
      for (const [a, b, lo, hi] of brace) { t1.copy(X[b]).sub(X[a]); const D = t1.length() || 1e-6, L = clamp(D, lo, hi); if (L === D) continue; const f = (D - L) / D / (W[a] + W[b]) * .6; X[a].addScaledVector(t1, f * W[a]); X[b].addScaledVector(t1, -f * W[b]); }
      for (const [a, b, L] of apart) { t1.copy(X[b]).sub(X[a]); const D = t1.length() || 1e-6; if (D >= L) continue; const f = (D - L) / D / (W[a] + W[b]) * .5; X[a].addScaledVector(t1, f * W[a]); X[b].addScaledVector(t1, -f * W[b]); }
      if (it % 3 === 0) { frames(); for (const [s, g] of [['L', 1], ['R', -1]]) { const h0 = I['h' + s], k = I['k' + s], a = I['a' + s], s0 = I['s' + s], e = I['e' + s], w = I['w' + s];
        hinge(h0, k, a, LEN['h' + s + 'k' + s], LEN['k' + s + 'a' + s], pel.q, g * .35, .15, 1, .46, .985); hinge(s0, e, w, LEN['s' + s + 'e' + s], LEN['e' + s + 'w' + s], che.q, g * .55, -.35, -.75, .42, .975);
        cone(h0, k, pel.q, g * .34, -.66, .67, 1.05, LEN['h' + s + 'k' + s]); cone(s0, e, che.q, g * .85, .12, .30, 1.45, LEN['s' + s + 'e' + s]); cone(a, I['o' + s], pel.q, 0, -.5, .7, 1.25, LEN['a' + s + 'o' + s]); } }
      for (let i = 0; i < X.length; i++) if (o.solid(X[i], R[i], nrm)) { touch[i] = 1; NR[i].copy(nrm); }
      if (it % 4 === 3) for (const s of SK) { if (!s.live) continue; t1.copy(s.o); for (let k = 0; k < s.on.length; k++) t1.addScaledVector(X[s.on[k]], s.w[k]); t2.copy(t1); if (!o.solid(t1, .004, nrm)) continue; t1.sub(t2); for (let k = 0; k < s.on.length; k++) { const i = s.on[k]; X[i].addScaledVector(t1, s.w[k] / s.l * .8); if (s.w[k] > .2) { touch[i] = 1; NR[i].copy(nrm); } } }
    }
    let hard = 0, where = null, sp = 0; const g = airborne ? 0 : T - hitT, calm = airborne ? 0 : smooth(.5, 1.9, g);
    for (let i = 0; i < X.length; i++) { was.copy(U[i]); U[i].copy(X[i]).sub(Q[i]).divideScalar(h);
      if (touch[i]) { nrm.copy(NR[i]); const vn = was.dot(nrm), n1 = U[i].dot(nrm); if (vn < -.6 && -vn > hard && (i <= I.h)) { hard = -vn; where = X[i]; } t1.copy(U[i]).addScaledVector(nrm, -n1); t1.multiplyScalar(Math.max(0, 1 - (o.grip || 9) * h)); const up = Math.max(n1, vn < -1.2 ? -vn * (o.bounce || .16) : 0); U[i].copy(t1).addScaledVector(nrm, Math.min(up, 2.2)); }
      U[i].multiplyScalar(1 - (airborne ? .10 : .9 + 14 * calm) * h); const v = U[i].length(); if (v > 14) U[i].multiplyScalar(14 / v); sp = Math.max(sp, v); }
    if (hard) { if (hitT < 0) hitT = T; o.hit && o.hit(hard, where); }
    if (hitT < 0 && T > 2.2) hitT = T; if (hitT >= 0 && T - hitT > 1.0 && sp < .10) still += h; else still = 0; if (still > .25 || (hitT >= 0 && T - hitT > 3)) done = true;
  }
  // ---- put the skeleton where the points are
  const qw = {}, pw = {}, qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  for (const n in bones) { qw[n] = new THREE.Quaternion(); pw[n] = V(); }
  const par = rider.parent, place = n => { const p = par[n]; pw[n].copy(J(n)).sub(J(p)).multiplyScalar(sc).applyQuaternion(qw[p]).add(pw[p]); };
  const swing = (n, c, target, base) => { t1.copy(J(c)).sub(J(n)).normalize().applyQuaternion(base); t2.copy(target).sub(pw[n]).normalize(); qw[n].copy(qa.setFromUnitVectors(t1, t2)).multiply(base); };
  const twist = (n, c, e, target, end) => { t1.copy(target).sub(pw[n]).normalize(); t2.copy(J(e)).sub(J(c)).applyQuaternion(qw[n]); t2.addScaledVector(t1, -t2.dot(t1)); t3.copy(end).sub(target); const L = t3.length() || 1; t3.addScaledVector(t1, -t3.dot(t1)); const bend = t3.length() / L; if (bend < .02 || t2.lengthSq() < 1e-8) return; t2.normalize(); t3.normalize(); let an = Math.acos(clamp(t2.dot(t3), -1, 1)); if (t4.crossVectors(t2, t3).dot(t1) < 0) an = -an; an = clamp(an, -1.3, 1.3) * smooth(.05, .5, bend); qw[n].premultiply(qa.setFromAxisAngle(t1, an)); };
  function solve(br = 0) {
    frames(); frame(hed, xp('sL'), xp('sR'), xp('h'), mid(X, 'sL', 'sR', t1), hInv);
    const m = mid(X, 'hL', 'hR', V()); qw.hips.copy(pel.q); pw.hips.copy(J('hips')).sub(mid(B, 'hL', 'hR', t1)).multiplyScalar(sc).applyQuaternion(pel.q).add(m);
    place('spine'); qw.spine.slerpQuaternions(pel.q, che.q, .45); place('chest'); qw.chest.copy(che.q).multiply(qb.setFromAxisAngle(t1.set(1, 0, 0), -br)); place('neck'); qw.neck.slerpQuaternions(che.q, hed.q, .5); place('head'); qw.head.copy(hed.q);
    for (const s of ['L', 'R']) { place('clav' + s); qw['clav' + s].copy(che.q); place('uarm' + s); swing('uarm' + s, 'larm' + s, xp('e' + s), qw['clav' + s]); twist('uarm' + s, 'larm' + s, 'hand' + s, xp('e' + s), xp('w' + s)); place('larm' + s); swing('larm' + s, 'hand' + s, xp('w' + s), qw['uarm' + s]); place('hand' + s);
      t5.copy(B[I['t' + s]]).sub(J('hand' + s)).normalize().applyQuaternion(qw['larm' + s]); t2.copy(xp('t' + s)).sub(xp('w' + s)).normalize(); qw['hand' + s].copy(qa.setFromUnitVectors(t5, t2)).multiply(qw['larm' + s]);
      place('thigh' + s); swing('thigh' + s, 'shin' + s, xp('k' + s), pel.q); twist('thigh' + s, 'shin' + s, 'foot' + s, xp('k' + s), xp('a' + s)); place('shin' + s); swing('shin' + s, 'foot' + s, xp('a' + s), qw['thigh' + s]); place('foot' + s);
      t5.copy(B[I['o' + s]]).sub(J('foot' + s)).normalize().applyQuaternion(qw['shin' + s]); t2.copy(xp('o' + s)).sub(xp('a' + s)).normalize(); qw['foot' + s].copy(qa.setFromUnitVectors(t5, t2)).multiply(qw['shin' + s]); }
  }
  function skeleton(br) { solve(br);
    for (const n in bones) { if (/^(hat|mic|f\d|elb|kne)/.test(n)) continue; const p = par[n]; if (!p) { bones[n].position.copy(pw[n]).divideScalar(sc); bones[n].quaternion.copy(qw[n]); } else bones[n].quaternion.copy(qa.copy(qw[p]).invert()).multiply(qw[n]); }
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
