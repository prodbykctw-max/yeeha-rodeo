import * as THREE from 'three';
const SK = ['#8a5a3c', '#c58c63', '#e0b08c', '#5c3a28', '#a8714c', '#d9a07a'];
export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hatGeo = (() => { const p = [[0, .13], [.05, .135], [.075, .11], [.08, .06], [.082, .02], [.13, .0], [.2, .015], [.2, .024], [.13, .012], [.085, .026], [0, .026]].map(v => new THREE.Vector2(v[0] * .9, v[1] * .9)); return new THREE.LatheGeometry(p, 14); })();
export function crowd(scene, spots, seed, pal, lit = true) {
  const r = mulberry(seed), n = spots.length, mk = (g, m) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; scene.add(i); return i; };
  const M = (rough = .8) => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough });
  const torso = mk(new THREE.CapsuleGeometry(.17, .42, 4, 10), M()), head = mk(new THREE.SphereGeometry(.105, 14, 10), M(.6)), legs = mk(new THREE.CapsuleGeometry(.13, .62, 4, 8), M()), hat = mk(hatGeo, M(.9));
  const armG = new THREE.CapsuleGeometry(.05, .5, 3, 6), armA = mk(armG, M()), armB = mk(armG, M());
  const d = new THREE.Object3D(), c = new THREE.Color();
  spots.forEach((s, i) => {
    const sc = .93 + r() * .14, face = s.face ?? 0; const ph = () => { d.position.set(s.x, s.y, s.z); d.rotation.set(0, face, 0); d.scale.setScalar(sc); };
    const loc = (o, x, y, z) => { const v = new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), face).multiplyScalar(sc); return [s.x + v.x, s.y + v.y, s.z + v.z]; };
    const place = (mesh, x, y, z, rx, rz, col, scale = 1) => { const p = loc(0, x, y, z); d.position.set(...p); d.rotation.set(rx || 0, face, rz || 0); d.scale.setScalar(sc * scale); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, col); };
    const cl = c.clone().set(pal[(r() * pal.length) | 0]).multiplyScalar(.6 + r() * .5); const sk = new THREE.Color(SK[(r() * SK.length) | 0]); const jn = new THREE.Color(['#202840', '#2a2a30', '#403028', '#183048'][(r() * 4) | 0]);
    place(torso, 0, 1.18, 0, 0, 0, cl); place(head, 0, 1.68, 0, 0, 0, sk); place(legs, 0, .52, 0, 0, 0, jn);
    const up = r() < .45; place(armA, -.24, up ? 1.55 : 1.15, 0, 0, up ? -.5 : .08, sk); place(armB, .24, r() < .3 ? 1.6 : 1.15, 0, 0, -.1, sk);
    const hasHat = r() < .55; place(hat, 0, hasHat ? 1.74 : -9, 0, 0, 0, new THREE.Color(['#d8c8a0', '#1a1410', '#6a4a30', '#3a3a40'][(r() * 4) | 0]));
  });
  const parts = [torso, head, hat, armA, armB];
  const ph = new Float32Array(n), amp = new Float32Array(n);
  const r2 = mulberry(seed + 7);
  for (let i = 0; i < n; i++) { ph[i] = r2(); amp[i] = r2() < .22 ? 1.9 + r2() : .6 + r2() * .7; }
  const base = parts.map(m => { const b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = m.instanceMatrix.array[i * 16 + 13]; return b; });
  return { parts, base, n, ph, amp };
}
export function crowdStep(h, beat, hype) {
  if (!h || !h.parts) return;
  const A = .05 + .17 * hype;
  for (let p = 0; p < h.parts.length; p++) {
    const m = h.parts[p], arr = m.instanceMatrix.array, b = h.base[p];
    for (let i = 0; i < h.n; i++) {
      const f = (beat + h.ph[i] * .3) % 1;
      arr[i * 16 + 13] = b[i] + A * h.amp[i] * Math.abs(Math.sin(Math.PI * f));
    }
    m.instanceMatrix.needsUpdate = true;
  }
}
