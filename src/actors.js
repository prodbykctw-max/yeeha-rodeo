import * as THREE from 'three';
import { pack } from './data.js';
import { dressHero } from './detail.js';
let META = null, BIN = null, AT = 0; export const horseReady = () => pack('horse').then(p => { META = p.meta.meshes; BIN = p.bin; AT = p.at; });
const S2L = c => { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
const LUT = new Float32Array(256).map((_, i) => S2L(i));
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
  return { root, body, head, legs, tail, seat };
}
