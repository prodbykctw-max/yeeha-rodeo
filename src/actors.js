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
export function buildRider(look) {
  const root = new THREE.Group(), legL = meshFor('legL', look), legR = meshFor('legR', look); root.add(legL, legR);
  const torso = new THREE.Group(); root.add(torso); const t = meshFor('torso', look); t.position.set(0, 0, 0); torso.add(t);
  const aH = meshFor('armHat', look), aR = meshFor('armRope', look); torso.add(aH, aR);
  // shades
  const blk = new THREE.MeshPhysicalMaterial({ color: 0x08060a, roughness: .06, metalness: .2, clearcoat: 1 });
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), blk); l.scale.set(.036, .026, .01); l.position.set(.04 * s, .728, .104); torso.add(l);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.004, .006, .1), blk); arm.position.set(.082 * s, .735, .055); torso.add(arm); }
  const br = new THREE.Mesh(new THREE.BoxGeometry(.03, .008, .008), blk); br.position.set(0, .74, .108); torso.add(br);
  const goldM = new THREE.MeshPhysicalMaterial({ color: 0xd8b050, roughness: .22, metalness: 1 });
  for (const [r, y, tx] of [[.052, .628, 1.25], [.066, .600, 1.32]]) { const ch = new THREE.Mesh(new THREE.TorusGeometry(r, .005, 8, 36), goldM); ch.position.set(0, y, .035); ch.rotation.x = tx; torso.add(ch); }
  // cowboy hat in the raised hand
  const pr = [[0, .13], [.05, .135], [.078, .115], [.083, .07], [.085, .03], [.1, .012], [.17, .004], [.215, .018], [.216, .026], [.17, .014], [.1, .02], [0, .02]].map(p => new THREE.Vector2(p[0], p[1]));
  const hg = new THREE.LatheGeometry(pr, 40); const hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), z = hp.getZ(i), r = Math.hypot(x, z); if (r > .09) hp.setY(i, hp.getY(i) + 1.1 * (x * x) * (r - .09) * 1.6 - .5 * z * z * (r - .09)); }
  hg.computeVertexNormals(); const hat = new THREE.Mesh(hg, dressHero(new THREE.MeshPhysicalMaterial({ color: 0x0c0a0e, roughness: .85, sheen: .6, sheenColor: new THREE.Color('#444') }), 'felt')); hat.castShadow = true;
  const hatG = new THREE.Group(); hatG.add(hat); const band = new THREE.Mesh(new THREE.CylinderGeometry(.086, .088, .02, 30, 1, true), new THREE.MeshStandardMaterial({ color: 0x8a1a22, roughness: .6, side: THREE.DoubleSide })); band.position.y = .045; hatG.add(band);
  hatG.position.set(.14, .435 + .05, .11); hatG.rotation.set(-.3, 0, -.55); aH.add(hatG);
  root.position.set(0, 0, 0);
  return { root, torso, legL, legR, armHat: aH, armRope: aR, hat: hatG };
}
