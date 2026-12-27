import * as THREE from 'three';
import { pack } from './data.js';
import { dressHero, dress } from './detail.js';
import { BAR, handle, strap, outline } from './grip.js';
let META = null, BIN = null, AT = 0; export const horseReady = () => pack('horse').then(p => { META = p.meta.meshes; BIN = p.bin; AT = p.at; });
const S2L = c => { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
const LUT = new Float32Array(256).map((_, i) => S2L(i));
export function matFor(tag, look) {
  const P = (o) => new THREE.MeshPhysicalMaterial(Object.assign({ vertexColors: true, color: 0xffffff }, o));
  const gloss = look === 'bayonetta' ? 1 : 0;   // Bayonetta = glossier, sleeker; Frazetta = matte, earthy
  switch (tag) {
    case 'hide': return P({ roughness: gloss ? .42 : .58, sheen: gloss ? .45 : .5, sheenRoughness: .4, sheenColor: new THREE.Color(gloss ? '#8d857c' : '#b06a40'), clearcoat: gloss ? .25 : .08, clearcoatRoughness: .5 });
    case 'horn': return P({ roughness: .32, clearcoat: .5, clearcoatRoughness: .3 });
    case 'hoof': return P({ roughness: .35, clearcoat: .3 });
    case 'ear': return P({ roughness: .7 });
    case 'hair': return P({ roughness: .5, sheen: .6, sheenRoughness: .4, sheenColor: new THREE.Color('#4c4642') });
    case 'mane': return P({ roughness: .55, sheen: .55, sheenRoughness: .4, sheenColor: new THREE.Color('#4a4644') });
    case 'skin': return P({ roughness: .48, sheen: .4, sheenRoughness: .4, sheenColor: new THREE.Color('#ff9a70') });
    case 'jacket': return P({ roughness: .45, clearcoat: .35, clearcoatRoughness: .35 });
    case 'denim': return P({ roughness: .92 });
    case 'top': return P({ roughness: .5, sheen: .5, sheenColor: new THREE.Color('#ff4060') });
    case 'belt': return P({ roughness: .45, clearcoat: .3 });
    case 'gold': return P({ roughness: .22, metalness: 1 });
    case 'boot': return P({ roughness: .28, clearcoat: .6, clearcoatRoughness: .2 });
    case 'lips': return P({ roughness: .2, clearcoat: .8 });
    case 'bandana': return P({ roughness: .85 });
    default: return P({ roughness: .6 });
  }
}
const geos = {};
export function meshFor(name, look) {
  const e = META[name]; if (!geos[name]) { const g = new THREE.BufferGeometry(), s = new THREE.BufferGeometry(), all = new Uint16Array(BIN, AT + e.ix, e.ni), c8 = new Uint8Array(BIN, AT + e.c, e.n * 3), col = new Float32Array(c8.length); for (let i = 0; i < c8.length; i++) col[i] = LUT[c8[i]];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BIN, AT + e.v, e.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int16Array(BIN, AT + e.nr, e.n * 3), x => x / 32767), 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(BIN, AT + e.ao, e.n), 1, true));
    g.setIndex(new THREE.BufferAttribute(all.subarray(0, e.sh[0]), 1)); e.groups.forEach(([, start, count], i) => g.addGroup(start, count, i)); s.setAttribute('position', g.attributes.position); s.setIndex(new THREE.BufferAttribute(all.subarray(e.sh[0], e.sh[0] + e.sh[1]), 1)); geos[name] = [g, s]; }
  const [g, s] = geos[name], m = new THREE.Mesh(g, e.groups.map(([tag]) => dressHero(matFor(tag, look), tag, name))), c = new THREE.Mesh(s, new THREE.MeshBasicMaterial()); m.receiveShadow = true; c.castShadow = true; c.visible = false; c.userData.shadowOnly = true;
  const grp = new THREE.Group(); grp.add(m, c); grp.position.set(...e.pivot); return grp;
}
const sub = (a, b) => a.map((x, i) => x - b[i]);
export function buildBull(look) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  body.add(meshFor('body', look));
  const head = meshFor('head', look); body.add(head);
  const dark = new THREE.MeshPhysicalMaterial({ color: 0x050405, roughness: .08, clearcoat: 1 });
  for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(.024, 20, 14), dark); eye.position.set(.104 * s, .116, .163); head.add(eye); }
  const legs = {};
  for (const k of ['f', 'h']) for (const s of ['L', 'R']) {
    const up = meshFor(k + 'u' + s, look); body.add(up); const lo = meshFor(k + 'l' + s, look); lo.position.set(...sub(META[k + 'l' + s].pivot, META[k + 'u' + s].pivot)); up.add(lo);
    legs[k + s] = { up, lo, hind: k === 'h' };
  }
  const tail = meshFor('tail', look); body.add(tail);
  const seat = new THREE.Object3D(); seat.position.set(0, 1.53, .05); body.add(seat);
  body.add(rigging(look, seat.position));
  return { root, body, head, legs, tail, seat };
}

// bareback rigging: a wide strap round the horse behind the front legs, a stiff leather plate over the withers, and the handle on top
let CUT = null; function rigging(look, seat) { const g = new THREE.Group(), z = seat.z + BAR.z, e = META.body; if (!CUT) { const P = new Float32Array(BIN, AT + e.v, e.n * 3), I = new Uint16Array(BIN, AT + e.ix, e.sh[0]), t = []; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, za = P[a + 2] + e.pivot[2]; if (Math.abs(za - z) > .35) continue; for (const k of [a, b, c]) t.push(P[k] + e.pivot[0], P[k + 1] + e.pivot[1], P[k + 2] + e.pivot[2]); } CUT = new Float32Array(t); }
  const O = {}, ring = (q, N) => O[q.toFixed(4)] || (O[q.toFixed(4)] = outline(CUT, q, N)), neon = look === 'bayonetta', S = THREE.DoubleSide;
  const hide = dress(new THREE.MeshPhysicalMaterial({ color: neon ? 0x2b1a14 : 0x5a3420, roughness: .5, specularIntensity: .5, clearcoat: .15, clearcoatRoughness: .4, side: S }), { kind: 'worn', tile: 3, bump: .25, rough: .35, tint: .3, rim: .7 }), web = dress(new THREE.MeshPhysicalMaterial({ color: neon ? 0x6e1626 : 0x8a7350, roughness: .92, specularIntensity: .2, side: S }), { kind: 'garment', tile: 9, bump: .5, rough: .1, tint: .2, rim: .6 }), steel = new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: .3, metalness: 1 });
  g.add(strap(ring, z, .085, .007, web)); const top = z => { const o = ring(z, 64), k = []; for (const [a, b] of o) if (b > 1.36) k.push([a, b]); k.sort((a, b) => a[0] - b[0]); return x => { let s = 0, w = 0; for (const [a, b] of k) { const q = Math.exp(-(((a - x) / .030) ** 2)); s += b * q; w += q; } return s / (w || 1); }; };
  // the plate: a patch that follows the withers
  { const P = [], I = [], U = [], nx = 20, nz = 12, w = .155, d = .078, ty = []; for (let j = 0; j <= nz; j++) ty.push(top(z - d + 2 * d * j / nz)); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, v = j / nz * 2 - 1, x = u * w * (1 - .16 * v * v), y = ty[j](x), ed = Math.max(Math.abs(u) ** 6, Math.abs(v) ** 6); P.push(x, y + .019 - .012 * ed, z + v * d * (1 - .10 * u * u)); U.push(i / nx * 3, j / nz * 1.5); if (i < nx && j < nz) { const a = j * (nx + 1) + i; I.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); b.setIndex(I); b.computeVertexNormals(); const m = new THREE.Mesh(b, hide); m.castShadow = m.receiveShadow = true; g.add(m); }
  const t0 = top(z), h = handle((x, zz) => t0(x) - seat.y + .012, hide, steel); h.position.copy(seat); g.add(h); return g; }
