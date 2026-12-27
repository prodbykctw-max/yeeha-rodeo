// The club's neon: glass tubes that write themselves, chase, swap and answer each other on the song's beat.
// Every tube is one long strip in a single mesh, so the whole wall is three draws. Nothing snaps: each tube eases on and off like real gas, and none of them blinks faster than about once a second.
import * as THREE from 'three';
import ART from './neon_art.json';
const SW = { ...ART.sw }, ROOM = ['ring', 'sky', 'base', 'left', 'right', 'bar', 'run0', 'run1', 'run2']; for (const n of ROOM) SW[n] = Object.keys(SW).length;
const HUNG = Object.keys(ART.signs), COPY = [['ride', 'left'], ['stars', 'left'], ['yeeha', 'right'], ['lips', 'right'], ['boot', 'left']];   // some signs hang again on the side walls, on the same switch
const N = Object.keys(SW).length, G = HUNG.length + COPY.length + 1, NL = ART.lamps.length, HALO = .20;
const clamp = x => Math.min(1, Math.max(0, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const glowIm = new Image(); glowIm.src = ART.glow; export const neonReady = () => glowIm.decode();

// where the signs hang. Upright phones see a tall slice of wall, so there the signs stack. On a wide screen they sit in a row.
const SIDE = { left: { ride: [-14.68, 6.6, -2.2, .95], stars: [-14.7, 7.9, 4.6, .8], boot: [-14.68, 6.0, 3.6, 1.1] }, right: { yeeha: [14.68, 5.9, -1.5, 1.25], lips: [14.68, 6.45, 4.6, .92] } };
const PLACE = {
  tall: { ride: [-9.85, 6.35, .92], laya: [-5.7, 5.3, 1.0], lips: [-2.0, 5.25, .74], yeeha: [-5.2, 7.74, .9], boot: [-13.2, 5.2, .95], stick: [1.5, 5.3, .95], stars: [4.4, 7.5, .86] },
  wide: { ride: [-12.4, 4.6, .60], laya: [-5.0, 4.5, .74], lips: [-8.75, 4.5, .60], yeeha: [-1.2, 4.55, .78], boot: [2.2, 4.4, .68], stick: [3.8, 4.4, .78], stars: [2.2, 6.6, .9] } };

function strips(list) {   // list: { p: [Vector3], n: which way is flat, g, s, c, r, z, k }
  const pos = [], nor = [], a = [], b = [], idx = [];
  for (const q of list) {
    const P = q.z ? [...q.p, q.p[0]] : q.p, m = P.length, L = [0]; for (let i = 1; i < m; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1])); const T = L[m - 1];
    const at = (i) => { const u = q.z ? P[(i - 1 + m - 1) % (m - 1)] : P[Math.max(0, i - 1)], v = q.z ? P[(i + 1) % (m - 1)] : P[Math.min(m - 1, i + 1)]; return new THREE.Vector3().subVectors(v, u).normalize(); };
    const put = (p, d, t, over) => { const n = new THREE.Vector3().crossVectors(q.n, d).normalize(); for (const s of [-1, 1]) { pos.push(p.x, p.y, p.z); nor.push(n.x * s, n.y * s, n.z * s); a.push(q.g, q.s, t, over); b.push(q.c, q.r, s, q.k || 1); } };
    const start = pos.length / 3; let rows = 0;
    if (!q.z) { const d = at(0); put(P[0].clone().addScaledVector(d, -HALO), d, 0, 1); rows++; }
    for (let i = 0; i < m; i++) { put(P[i], at(q.z ? i % (m - 1) : i), L[i] / T, 0); rows++; }
    if (!q.z) { const d = at(m - 1); put(P[m - 1].clone().addScaledVector(d, HALO), d, 1, 1); rows++; }
    for (let i = 0; i < rows - 1; i++) { const o = start + i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('nn', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aa', new THREE.Float32BufferAttribute(a, 4)); g.setAttribute('bb', new THREE.Float32BufferAttribute(b, 4)); g.setIndex(idx); return g;
}

export function neon(g, C, brick, lite) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), FRONT = V(0, 0, 1), UP = V(0, 1, 0), list = [], col = C.tubes.map(c => new THREE.Color(c));
  for (const t of ART.tubes) { const p = []; for (let i = 0; i < t.p.length; i += 2) p.push(V(t.p[i] / 1000, t.p[i + 1] / 1000, 0)); list.push({ p, n: FRONT, g: t.g, s: t.s, c: t.c, r: t.r, z: t.z, k: 1 }); }
  COPY.forEach(([n], k) => { for (const q of list.filter(q => q.g === ART.signs[n])) list.push({ ...q, g: HUNG.length + k }); });
  // the room: a light that runs around the edge of the mat, runs along the walls, the bar and the rig overhead
  const run = (name, a, b, n, c, k, r = .03) => { const m = Math.max(2, Math.round(a.distanceTo(b) / 1.2)), p = []; for (let i = 0; i <= m; i++) p.push(a.clone().lerp(b, i / m)); list.push({ p, n, g: G - 1, s: SW[name], c, r, z: 0, k }); };
  { const p = [], h = 2.665, R = .12; for (const [cx, cz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 4; i++) { const a = (a0 + i / 4) * Math.PI / 2; p.push(V(cx * (h - R) + Math.cos(a) * R, .347, cz * (h - R) + Math.sin(a) * R)); } const q = []; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length], m = Math.max(1, Math.round(u.distanceTo(v) / .5)); for (let j = 0; j < m; j++) q.push(u.clone().lerp(v, j / m)); } list.push({ p: q, n: UP, g: G - 1, s: SW.ring, c: 0, r: .032, z: 1, k: 4 }); }
  run('sky', V(-14.6, 8.6, -10.62), V(14.6, 8.6, -10.62), FRONT, 1, 3); run('base', V(14.6, .1, -10.62), V(-14.6, .1, -10.62), FRONT, 2, 3); run('left', V(-14.62, 4.5, 11), V(-14.62, 4.5, -10.6), V(1, 0, 0), 0, 3); run('right', V(14.62, 4.5, 11), V(14.62, 4.5, -10.6), V(-1, 0, 0), 2, 3); run('bar', V(0, .18, -7.54), V(-9, .18, -7.54), FRONT, 0, 2);
  [-5, 0, 5].forEach((x, i) => run('run' + i, V(x, 6.49, 6.9), V(x, 6.49, -6.9), V(0, -1, 0), i === 1 ? 1 : 0, 1, .035));

  const uS = Array.from({ length: N }, () => new THREE.Vector4(0, 1, 0, 0)), uC = new Float32Array(N), uE = new Float32Array(N), uL = Array.from({ length: NL }, () => new THREE.Vector3()), uW = new Float32Array(G), uG = Array.from({ length: G }, () => new THREE.Vector4(0, 0, 0, 1));
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide };
  const tubes = new THREE.Mesh(strips(list), new THREE.ShaderMaterial({ ...add, uniforms: { uS: { value: uS }, uC: { value: uC }, uG: { value: uG }, uW: { value: uW }, col: { value: col } },
    vertexShader: `uniform vec4 uS[${N}], uG[${G}]; uniform float uC[${N}], uW[${G}]; uniform vec3 col[4]; attribute vec3 nn; attribute vec4 aa, bb; varying vec4 vS; varying vec4 vT; varying vec3 vC; varying float vR;
      void main() { vec4 q = uG[int(aa.x + .5)]; int s = int(aa.y + .5); vS = uS[s]; vC = col[int(bb.x + .5)]; vR = bb.y; vT = vec4(aa.z, bb.z, aa.w, uC[s]); vS.w = bb.w * aa.z - vS.w; vec3 p = q.w * (position + nn * ${HALO.toFixed(3)}); float w = uW[int(aa.x + .5)]; if (w != 0.) p = vec3(p.z * w, p.y, -p.x * w); p += q.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);${lite ? ' if (vS.x + vT.w < .01) gl_Position = vec4(2., 2., 2., 1.);' : ''} }`,   // phones skip dark glass
    fragmentShader: `varying vec4 vS; varying vec4 vT; varying vec3 vC; varying float vR;
      void main() { float d = length(vT.yz) * ${HALO.toFixed(3)}, e = fwidth(d) + .003;
        float on = vS.x * smoothstep(vS.y + .004, vS.y - .03, vT.x) * smoothstep(vS.z - .004, vS.z + .03, vT.x);   // written from one end, wiped from the same end
        float f = fract(vS.w), run = vT.w * smoothstep(1., .94, f) * f * f * f * f; float l = on + run;                // a light running along the glass
        float core = smoothstep(vR + e, vR - e, d), mid = smoothstep(vR, 0., d), far = smoothstep(${HALO.toFixed(3)}, 0., d);
        vec3 lit = mix(vC, vec3(1.), .46 * mid * mid * mid) * core * 1.55 + vC * (exp(-d * 36.) * .55 + far * far * far * .10) * (1. - core);
        vec3 glass = (vec3(.011, .010, .012) + vC * .006) * core * (.35 + .65 * mid) * (1. - min(1., l));
        gl_FragColor = vec4(lit * l + glass, 1.); }` }));
  tubes.position.z = 0; tubes.frustumCulled = false; tubes.renderOrder = 3; g.add(tubes);

  // what the signs do to the bricks behind them. It reads the brick picture, so the mortar and the edges catch the light.
  const pos = [], uv = [], qq = [], idx = [], lamp = (s, i) => { const [x0, y0, x1, y1] = ART.lamps[i][1], cx = i % ART.cols, cy = Math.floor(i / ART.cols), o = pos.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, 0); uv.push((cx + .012 + u * .976) / ART.cols, 1 - (cy + 1 - .012 - v * .976) / ART.rows); qq.push(s, i); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  ART.lamps.forEach(([s], i) => { lamp(s, i); COPY.forEach(([n], k) => { if (ART.signs[n] === s) lamp(HUNG.length + k, i); }); });
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.setAttribute('qq', new THREE.Float32BufferAttribute(qq, 2)); wg.setIndex(idx);
  const gt = new THREE.Texture(glowIm); gt.needsUpdate = true; gt.generateMipmaps = false; gt.minFilter = THREE.LinearFilter; gt.colorSpace = THREE.NoColorSpace;
  const bumps = !lite && brick.n, wall = new THREE.Mesh(wg, new THREE.ShaderMaterial({ ...add, uniforms: { uG: { value: uG }, uW: { value: uW }, uL: { value: uL }, t: { value: gt }, d: { value: brick.d }, n: { value: brick.n || null } },
    vertexShader: `uniform vec4 uG[${G}]; uniform float uW[${G}]; uniform vec3 uL[${NL}]; attribute vec2 qq; varying vec2 vU, vB; varying vec3 vC;
      void main() { vec4 q = uG[int(qq.x + .5)]; float w = uW[int(qq.x + .5)]; vec2 l = q.w * position.xy; vec3 p = w != 0. ? vec3(-14.788 * w, q.y + l.y, q.z - l.x * w) : vec3(q.x + l.x, q.y + l.y, -10.788); vU = uv; vB = vec2(w != 0. ? p.z : p.x, p.y) / ${brick.m.toFixed(2)}; vC = uL[int(qq.y + .5)]; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); if (vC.r + vC.g + vC.b < .004) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `uniform sampler2D t, d${bumps ? ', n' : ''}; varying vec2 vU, vB; varying vec3 vC;
      void main() { float a = texture2D(t, vU).r; a *= a; vec3 b = texture2D(d, vB).rgb; float k = 1.;
        ${bumps ? 'vec2 g = vec2(texture2D(t, vU + vec2(.006, 0.)).r - texture2D(t, vU - vec2(.006, 0.)).r, texture2D(t, vU + vec2(0., .006)).r - texture2D(t, vU - vec2(0., .006)).r) * 9.; vec3 m = texture2D(n, vB).xyz * 2. - 1.; k = max(0., dot(normalize(m * vec3(1.6, 1.6, 1.)), normalize(vec3(g, .8)))) * 1.25;' : ''}
        gl_FragColor = vec4(vC * a * (b * k * 1.15 + .008), 1.); }` }));
  wall.frustumCulled = false; wall.renderOrder = 2; g.add(wall);

  // ---- the show
  const L = new Float32Array(N), T = new Float32Array(N), H = new Float32Array(N).fill(1), K = new Float32Array(N), CT = new Float32Array(N), CC = new Float32Array(N), run2 = new Float32Array(N), art = { laya: null, lips: null }, lv = { laya: .8, lips: .8 };
  const X = {}; let place = null, wave = 9, dark = 0, party = 0, last = null, calm = false; try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { }
  COPY.forEach(([n, w], k) => { const [x, y, z, s] = SIDE[w][n]; uG[HUNG.length + k].set(x, y, z, s); uW[HUNG.length + k] = w === 'left' ? 1 : -1; });
  const lay = land => { const P = PLACE[land ? 'wide' : 'tall']; if (place === P) return; place = P; for (const n in ART.signs) { const [x, y, s] = P[n]; uG[ART.signs[n]].set(x, y, n === 'stars' ? -10.71 : -10.70, s); X[n] = x; } for (const n of ['laya', 'lips']) if (art[n]) { const [x, y, s] = P[n], o = art[n]; o.position.set(x, y + (n === 'lips' ? .16 * s : 0), -10.73); o.scale.setScalar(s); o.updateMatrix(); o.updateMatrixWorld(true); }
    if (art.lips && !art.more) { const [x, y, z, s] = SIDE.right.lips, o = art.more = art.lips.clone(); o.position.set(x + .01, y + .16 * s, z); o.rotation.y = -Math.PI / 2; o.scale.setScalar(s); g.add(o); o.updateMatrix(); o.updateMatrixWorld(true); } };
  const set = (n, v, head = 1, tail = 0) => { const i = SW[n]; T[i] = v; H[i] = head; K[i] = tail; }, chase = (n, v, speed) => { const i = SW[n]; CT[i] = v; run2[i] = speed; };
  const swell = (b, len, at, up, hold, down) => { const x = ((b - at) % len + len) % len; return x < up ? ease(x / up) : x < up + hold ? 1 : 1 - ease((x - up - hold) / down); };
  function show(b) {   // b counts beats. Six scenes of eight beats each, then around again.
    const S = 8, c = ((b % (S * 6)) + S * 6) % (S * 6), scene = Math.floor(c / S), s = c - scene * S;
    // YEEHA writes itself letter by letter, gets its outline, and is wiped just before it writes again
    for (let i = 0; i < 5; i++) { const wrote = scene ? 1 : ease((s - i * .9) / 1.25), ring = scene ? 1 : ease((s - 4.6 - i * .35) / 1.5), gone = scene === 5 ? ease((s - 5.4 - i * .25) / 1.3) : 0, w = scene === 3 ? .55 + .45 * swell(b, 8, i * 1.1, 1, .6, 2) : scene === 4 ? .35 + .65 * swell(b, 4, 2, .7, 1.3, .7) : 1; set('yi' + i, w, wrote, gone); set('yo' + i, w * .9, ring, gone); }
    // she rides: down, up, right up, back
    { const p = ['low', 'mid', 'up', 'mid'][Math.floor(b / 2 % 4 + 4) % 4], v = scene === 1 || scene === 5 ? 1 : .8; for (const q of ['low', 'mid', 'up']) { set('her_' + q, q === p ? v : 0); set('horse_' + q, q === p ? v * .85 : 0); } }
    // the rope closes into a heart around her lips, then the kiss goes out
    { const rope = scene === 2 ? ease(s / 3.6) : 1, gone = scene === 1 ? ease((s - 6) / 1.8) : 0; set('lasso', 1, rope, gone); const k = scene === 2 && s < 3.4 ? 0 : 1; set('kiss1', k * swell(b, 4, 0, .8, .5, 1.6)); set('kiss2', k * swell(b, 4, .9, .8, .5, 1.6) * .9); lv.lips = scene === 2 && s < 3.4 ? .45 : .7 + .3 * swell(b, 4, 3.2, .8, .6, 1.4); }
    // her name: the tube runs around the real logo and the logo comes up as it closes
    { const r = scene === 3 ? ease(s / 4) : 1, gone = scene === 2 ? ease((s - 6) / 1.8) : 0, v = scene === 4 ? .4 + .6 * swell(b, 4, 0, .7, 1.3, .7) : 1; set('layaRing', v, r, gone); lv.laya = scene === 3 ? .6 + .4 * ease((s - 2) / 2.4) : scene === 4 ? .62 + .38 * swell(b, 4, 0, .7, 1.3, .7) : .9; chase('layaRing', scene === 3 && s < 4 ? 0 : .8, .22); }
    { const up = Math.floor(b / 2) % 2 !== 0; set('boot', .9); set('toeDown', up ? 0 : .9); set('toeUp', up ? .9 : 0); }
    { const p = [0, 1, 2, 2, 2, 2, 1, 0][Math.floor(b / 2 % 8 + 8) % 8]; set('case', .8); for (let i = 0; i < 3; i++) set('tip' + i, i === p ? 1 : 0); }
    for (let i = 0; i < 9; i++) set('star' + i, scene === 5 ? 1 : .12 + .88 * swell(b, 9, i, .8, .7, 2.6));
    for (const n of ROOM) set(n, n === 'ring' ? .30 : 0);
    const go = .16 + .10 * Math.min(3, X.gear || 0); chase('ring', 1.1, go * 2); chase('sky', .9, go * 1.4); chase('base', .7, go * 1.4); chase('left', .7, go * 1.4); chase('right', .7, go * 1.4); chase('bar', .9, go * 1.2); for (let i = 0; i < 3; i++) chase('run' + i, .9, go);
  }
  const signOf = {}; for (const n in SW) signOf[SW[n]] = 'room'; for (const t of ART.tubes) signOf[t.s] = Object.keys(ART.signs).find(n => ART.signs[n] === t.g);
  function tick(b, dt, gear = 0) {
    X.gear = gear; X.room = -6; dt = Math.min(dt, .1); if (calm) { b = 47 - 5; dt = .1; } show(b); wave += dt; dark = Math.max(0, dark - dt); party = Math.max(0, party - dt);
    const first = last === null; last = b;
    for (let i = 0; i < N; i++) {
      const sg = signOf[i], x = X[sg] ?? 0; let t = T[i], c = CT[i];
      if (wave < 3.2 && t > .05) { const d = (x + 14) / 9 - wave * 1.05; t *= 1 + .55 * Math.exp(-d * d * 5); }        // a trick sends a swell of light down the wall
      if (party > 0) { if (t > .05) t = Math.max(t, 1.15); c *= 1.25; }
      if (dark > 0 && sg !== 'lips' && sg !== 'laya') { t *= .36; c *= .3; }                                          // she's off: only her name and her lips stay up
      const e = 1 - Math.exp(-dt / (t >= L[i] ? .12 : t === 0 && sg === 'ride' ? .08 : .17)), most = dt * 8.5; L[i] = first ? t : L[i] + Math.max(-most, Math.min(most, (t - L[i]) * e));   // never faster than about an eighth of a second from dark to full CC[i] = first ? c : CC[i] + (c - CC[i]) * Math.min(1, dt * 3);
      uS[i].set(L[i], H[i], K[i], calm ? 0 : (uS[i].w + run2[i] * dt) % 1); uC[i] = calm ? 0 : CC[i]; uE[i] = L[i] * clamp(H[i] - K[i]) + CC[i] * .12;
    }
    ART.lamps.forEach((l, i) => { const v = uL[i].set(0, 0, 0); for (const [s, ...m] of l[2]) for (let c = 0; c < 4; c++) if (m[c]) { const k = m[c] * uE[s]; v.x += col[c].r * k; v.y += col[c].g * k; v.z += col[c].b * k; } });
    for (const n of ['laya', 'lips']) if (art[n]) { const w = lv[n] * (dark > 0 && n === 'laya' ? .8 : 1) * (party > 0 ? 1.1 : 1), o = art[n], v = o.userData.v ?? w; o.userData.v = v + (w - v) * (first ? 1 : 1 - Math.exp(-dt / .15)); o.material.color.setScalar(o.userData.full * o.userData.v); }
  }
  return { tick, lay, art, hit: k => { if (k === 'trick') wave = 0; else if (k === 'fall') { dark = 1.7; party = 0; } else if (k === 'ride') { party = 4; wave = 0; } }, levels: L };
}
