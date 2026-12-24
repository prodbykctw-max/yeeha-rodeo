import * as THREE from 'three';
import { MESH_META, MESH_B64 } from './meshes.js';
import { AO_B64 } from './ao.js';
import { dressHero } from './detail.js';
const raw = Uint8Array.from(atob(MESH_B64), c => c.charCodeAt(0));
const S2L = c => { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
const LUT = new Float32Array(256).map((_, i) => S2L(i));
const META = Object.fromEntries(MESH_META.map(m => [m.name, m]));
const AO = {}; { const b = Uint8Array.from(atob(AO_B64), c => c.charCodeAt(0)); let o = 0; for (const m of MESH_META) { const n = m.v[1] / 12; AO[m.name] = b.subarray(o, o += n); } }
export function matFor(tag, look) {
  const P = (o) => new THREE.MeshPhysicalMaterial(Object.assign({ vertexColors: true, color: 0xffffff }, o));
  const gloss = look === 'bayonetta' ? 1 : 0;   // Bayonetta = glossier, sleeker; Frazetta = matte, earthy
  switch (tag) {
    case 'hide': return P({ roughness: gloss ? .42 : .58, sheen: gloss ? .45 : .5, sheenRoughness: .4, sheenColor: new THREE.Color(gloss ? '#6a5a9a' : '#b06a40'), clearcoat: gloss ? .25 : .08, clearcoatRoughness: .5 });
    case 'horn': return P({ roughness: .32, clearcoat: .5, clearcoatRoughness: .3 });
    case 'hoof': return P({ roughness: .35, clearcoat: .3 });
    case 'ear': return P({ roughness: .7 });
    case 'hair': return P({ roughness: .5, sheen: .6, sheenRoughness: .4, sheenColor: new THREE.Color('#554466') });
    case 'mane': return P({ roughness: .55, sheen: .55, sheenRoughness: .4, sheenColor: new THREE.Color('#4a4a66') });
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
export function meshFor(name, look) {
  const e = META[name], g = new THREE.BufferGeometry();
  const f32 = (o) => new Float32Array(raw.slice(o[0], o[0] + o[1]).buffer);
  g.setAttribute('position', new THREE.BufferAttribute(f32(e.v), 3)); g.setAttribute('normal', new THREE.BufferAttribute(f32(e.n), 3));
  const c8 = raw.subarray(e.c[0], e.c[0] + e.c[1]), col = new Float32Array(c8.length); for (let i = 0; i < c8.length; i++) col[i] = LUT[c8[i]];
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('ao', new THREE.BufferAttribute(AO[name], 1, true));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(raw.slice(e.f[0], e.f[0] + e.f[1]).buffer), 1));
  const mats = [], idx = {}; e.groups.forEach(([tag, start, count]) => { if (!(tag in idx)) { idx[tag] = mats.length; mats.push(dressHero(matFor(tag, look), tag, name)); } g.addGroup(start, count, idx[tag]); });
  const m = new THREE.Mesh(g, mats); m.castShadow = true; m.receiveShadow = true;
  const grp = new THREE.Group(); grp.add(m); grp.position.set(...e.pivot); return grp;
}
const sub = (a, b) => a.map((x, i) => x - b[i]);
export function buildBull(look) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  body.add(meshFor('body', look));
  const head = meshFor('head', look); body.add(head);
  const dark = new THREE.MeshPhysicalMaterial({ color: 0x050405, roughness: .08, clearcoat: 1 });
  for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(.024, 20, 14), dark); eye.position.set(.102 * s, .135, .185); head.add(eye); }
  const legs = {};
  for (const k of ['f', 'h']) for (const s of ['L', 'R']) {
    const up = meshFor(k + 'u' + s, look); body.add(up); const lo = meshFor(k + 'l' + s, look); lo.position.set(...sub(META[k + 'l' + s].pivot, META[k + 'u' + s].pivot)); up.add(lo);
    legs[k + s] = { up, lo, hind: k === 'h' };
  }
  const tail = meshFor('tail', look); body.add(tail);
  const seat = new THREE.Object3D(); seat.position.set(0, 1.53, .05); body.add(seat);
  return { root, body, head, legs, tail, seat };
}
