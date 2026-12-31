import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { crowd, mulberry } from './crowd.js';
import { dress } from './detail.js';
import { buildMech as mechanical } from './mech.js';
import { SMILE, SMILE_ASPECT } from './smile.js';
import { LOGO, LOGO_ASPECT, CAR } from './brand.js';
import { neon, neonReady } from './neon.js';
export const logoIm = new Image(); logoIm.src = LOGO; const logoReady = logoIm.decode().catch(() => {});
export function onLogo(t, draw) { logoReady.then(() => { if (!logoIm.naturalWidth) return; draw(t.image.getContext('2d'), t.image.width, t.image.height); t.needsUpdate = true; }); return t; }
function brandTex(uri) { const t = new THREE.TextureLoader().load(uri); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
import { pack, picture, LITE } from './data.js';
const CT = {}; let clubOnce = null; export const clubReady = () => clubOnce || (clubOnce = Promise.all([pack('club'), document.fonts.load('40px Marker'), neonReady()]).then(([p]) => Promise.all(Object.entries(p.meta.tex).map(async ([k, [at, n]]) => { const t = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = LITE ? 2 : 4; if (k.endsWith('_d')) t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true; CT[k] = await picture(t, p.bin, p.at + at, n); }))).catch(e => { clubOnce = null; throw e; }));
// boxes get their picture in metres, so bricks and boards are the same size everywhere
const real = (k, m, o) => { const x = std({ map: CT[k + '_d'], normalMap: LITE && k === 'brick' ? null : CT[k + '_n'], ...o }); x.userData.m = m; return x; }, metres = o => { const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, m = o.material.userData.m; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); u.setXY(i, (ax > .5 ? Z : X) / m, (ay > .5 ? Z : Y) / m); } return o; };
const std = (o) => new THREE.MeshStandardMaterial(o);
export function tex(w, h, fn, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; }
const box = (p, s, pos, m, cast = false) => { const o = new THREE.Mesh(new THREE.BoxGeometry(...s), m); o.position.set(...pos); o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; };
const glow = (c, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), toneMapped: false });
// LAYA's real lips. The picture decodes a moment after load, so textures that use it redraw themselves then.
export const smile = new Image(); smile.src = SMILE; const smileReady = smile.decode().catch(() => {});
export function onSmile(t, draw) { smileReady.then(() => { if (!smile.naturalWidth) return; draw(t.image.getContext('2d'), t.image.width, t.image.height); t.needsUpdate = true; }); return t; }
// lit club sign: her artwork as it is, with a red glow behind it
function lipsTex(w = 768, h = 576) {
  return onSmile(tex(w, h, x => x.clearRect(0, 0, w, h)), x => { const iw = w * .78, ih = iw / SMILE_ASPECT, a = (w - iw) / 2, b = (h - ih) / 2;
    x.clearRect(0, 0, w, h); x.shadowColor = '#ff1030'; for (const [r, o] of [[70, .6], [34, .8], [12, 1]]) { x.shadowBlur = r; x.globalAlpha = o; x.drawImage(smile, a, b, iw, ih); }
    x.shadowBlur = 0; x.globalAlpha = 1; x.drawImage(smile, a, b, iw, ih); });
}
function stitched(w, h, base, line) { return tex(w, h, (x) => { x.fillStyle = base; x.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .12})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } x.strokeStyle = line; x.setLineDash([10, 8]); x.lineWidth = 3; for (const y of [h * .12, h * .88]) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); } }, true); }

export const buildMech = look => mechanical(look, stitched(512, 512, look === 'frazetta' ? '#5a3320' : '#4a2a46', look === 'frazetta' ? '#d8b070' : '#e6c27a'));

// ---------------- CLUB ----------------
export const mirror = { every: 1, n: 0 };   // the floor's reflection can be redrawn every other frame; it stays in the right place either way
export function buildClub(scene, L, rng, lite) {
  const g = new THREE.Group(); scene.add(g); const C = L.club;
  if (!lite) { const refl = new Reflector(new THREE.PlaneGeometry(40, 40), { color: new THREE.Color(C.floorTint), textureWidth: 1024, textureHeight: 1024, clipBias: .003, multisample: 0 }); refl.rotation.x = -Math.PI / 2; g.add(refl); const draw = refl.onBeforeRender; refl.onBeforeRender = function (...a) { if (mirror.n++ % mirror.every === 0) draw.apply(this, a); }; }
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), real('wood', 2.2, { color: 0xb09a88, transparent: !lite, opacity: lite ? 1 : .90, roughness: lite ? .42 : .5 })); metres(fl); fl.rotation.x = -Math.PI / 2; fl.position.y = .004; fl.receiveShadow = true; g.add(fl);
  const wall = real('brick', 2.4, { color: 0xffffff, roughness: .9 });
  metres(box(g, [30, 9, .4], [0, 4.5, -11], wall)); metres(box(g, [.4, 9, 24], [-15, 4.5, 0], wall)); metres(box(g, [.4, 9, 24], [15, 4.5, 0], wall)); box(g, [30, .4, 24], [0, 9, 0], std({ color: 0x0b0910, roughness: .9 }));
  // safety mat
  const mat = new THREE.Mesh(new RoundedBoxGeometry(5.4, .34, 5.4, 6, .14), new THREE.MeshPhysicalMaterial({ color: C.mat, roughness: .35, clearcoat: .7, clearcoatRoughness: .3 })); mat.position.y = .17; mat.castShadow = mat.receiveShadow = true; g.add(mat);
  const mt = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .27), new THREE.MeshStandardMaterial({ map: tex(1024, 164, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#e6dabb'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '128px Marker'; x.fillText('YEEHA RODEO', w / 2, h * .54, w * .98); }), transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 })); mt.position.set(0, .165, 2.703); g.add(mt);
  // bar, shelves, bottles
  const wood = real('wood', 1.6, { color: 0x9a7458, roughness: .5 });
  metres(box(g, [9, 1.1, .8], [-4.5, .55, -8], wood, true)); box(g, [9.3, .08, 1.0], [-4.5, 1.12, -8], std({ color: 0x080606, roughness: .15, metalness: .3 }));
  box(g, [9, .06, .05], [-4.5, .18, -7.58], glow(C.neon[0], 2.2));
  for (const y of [1.7, 2.35, 3.0]) box(g, [9, .05, .35], [-4.5, y, -10.6], wood);
  box(g, [9.2, 2.2, .05], [-4.5, 2.4, -10.82], new THREE.MeshBasicMaterial({ color: new THREE.Color(C.shelf), toneMapped: false }));
  const bg = new THREE.CylinderGeometry(.045, .05, .3, 10), bm = new THREE.InstancedMesh(bg, std({ color: 0xffffff, roughness: .1, metalness: .1, transparent: true, opacity: .85 }), 90), d = new THREE.Object3D(); let bi = 0;
  for (const y of [1.725, 2.375, 3.025]) for (let k = 0; k < 30; k++) { d.position.set(-8.7 + k * .29 + rng() * .05, y + .16, -10.6); d.updateMatrix(); bm.setMatrixAt(bi, d.matrix); bm.setColorAt(bi, new THREE.Color(C.bottles[(rng() * C.bottles.length) | 0])); bi++; }
  g.add(bm);
  // the neon. Her logo and her lips are the real artwork; the tubes are bent around them
  const NE = neon(g, C, { d: CT.brick_d, n: CT.brick_n, m: 2.4 }, lite);
  const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.3 / LOGO_ASPECT), new THREE.MeshBasicMaterial({ map: brandTex(LOGO), transparent: true, toneMapped: false, depthWrite: false })); sign2.userData.full = 2.3; g.add(sign2); NE.art.laya = sign2;
  const lipsN = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.58), new THREE.MeshBasicMaterial({ map: lipsTex(), transparent: true, toneMapped: false, depthWrite: false })); lipsN.userData.full = 1.05; g.add(lipsN); NE.art.lips = lipsN; NE.lay(typeof innerWidth !== 'undefined' && innerWidth > innerHeight); NE.tick(12, .016);
  // graffiti subway car along the right wall
  const carBody = tex(1024, 320, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8e949c'); gr.addColorStop(.55, '#6e747c'); gr.addColorStop(1, '#4a4e56'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.fillStyle = '#2a4668'; x.fillRect(0, h * .52, w, h * .1); for (let i = 0; i < 60; i++) { x.strokeStyle = `hsl(${(Math.random() * 360) | 0},85%,60%)`; x.lineWidth = 2 + Math.random() * 5; x.globalAlpha = .5 + Math.random() * .4; x.beginPath(); const sx = Math.random() * w, sy = h * .45 + Math.random() * h * .5; x.moveTo(sx, sy); x.bezierCurveTo(sx + 40, sy - 30, sx + 90, sy + 30, sx + 140, sy + (Math.random() - .5) * 40); x.stroke(); }
    x.globalAlpha = 1; x.font = 'italic bold 120px "DejaVu Sans"'; x.lineJoin = 'round'; x.strokeStyle = '#120a18'; x.lineWidth = 22; x.strokeText('YEEHA', w * .3, h * .82); x.fillStyle = '#ff3aa8'; x.fillText('YEEHA', w * .3, h * .82); x.strokeStyle = '#ffd040'; x.lineWidth = 3; x.strokeText('YEEHA', w * .3, h * .82);
    x.fillStyle = '#181a20'; for (let k = 0; k < 7; k++) x.fillRect(30 + k * 142, h * .12, 100, h * .3); });
  const carGlow = tex(1024, 320, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#9adf7a'; for (let k = 0; k < 7; k++) x.fillRect(34 + k * 142, h * .14, 92, h * .26); });
  const car = new THREE.Mesh(new RoundedBoxGeometry(10.5, 3.1, 1.1, 4, .3), new THREE.MeshStandardMaterial({ map: carBody, emissive: 0xffffff, emissiveMap: carGlow, emissiveIntensity: .9, roughness: .5, metalness: .4 }));
  car.position.set(9.2, 1.75, -4.2); car.rotation.y = -Math.PI / 2 + .06; car.castShadow = car.receiveShadow = true; g.add(car);
  for (const z of [-7.2, -1.2]) { const wl = new THREE.PointLight(0x9adf7a, 8, 6, 2); wl.position.set(8.2, 2.2, z); scene.add(wl); }
  box(g, [.9, .22, 10.7], [9.2, .11, -4.2], std({ color: 0x14141a, roughness: .8 }));
  // LED strips + truss
  for (const [pos, s, c] of [[[0, 8.6, -10.7], [30, .08, .08], C.neon[1]], [[0, .08, -10.7], [30, .08, .08], C.neon[2]], [[-14.7, 4.5, 0], [.08, .08, 22], C.neon[0]], [[14.7, 4.5, 0], [.08, .08, 22], C.neon[2]]]) box(g, s, pos, glow(c, 2.4));
  const truss = std({ color: 0x101014, roughness: .5, metalness: .8 }); for (const x of [-5, 0, 5]) box(g, [.18, .18, 14], [x, 6.6, 0], truss); box(g, [12, .18, .18], [0, 6.6, 3], truss); box(g, [12, .18, .18], [0, 6.6, -3], truss);
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.45, 2), std({ color: 0x9a9aa0, roughness: .42, metalness: 1, flatShading: true })); ball.position.set(-2.5, 5.6, -2.5); g.add(ball); box(g, [.02, 1, .02], [-2.5, 6.2, -2.5], truss);
  // furniture
  for (const [x, z] of [[-9, -4], [-10.5, 1], [9.5, -3], [10, 2], [8, 6.5], [-8, 6]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .06, 24), std({ color: 0x120e12, roughness: .2, metalness: .5 })); t.position.set(x, 1.05, z); g.add(t); const l = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.05, 8), truss); l.position.set(x, .52, z); g.add(l);
    const cd = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 8), glow(C.neon[(x | 0) % 3 < 0 ? 0 : 1], 3)); cd.position.set(x, 1.12, z); g.add(cd); }
  // crowd ring (dark, rim-lit)
  const spots = []; for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2 + rng() * .1, r = 4.6 + rng() * 3.2; const x = Math.sin(a) * r, z = Math.cos(a) * r; if (z > 2.2 && Math.abs(x) < 4.2) continue; spots.push({ x, y: 0, z, face: Math.atan2(-x, -z) + (rng() - .5) * .4 }); }
  const ch = crowd(g, spots, 33, C.crowdPal, true, { lift: C.lift });
  // and a second row standing behind them, so the place is full
  const back = [], taken = [...spots], q = mulberry(29), room = (x, z) => !(x < .6 && z < -6.9) && !(x > 7.4 && z < 1.6) && ![[-9, -4], [-10.5, 1], [9.5, -3], [10, 2], [8, 6.5], [-8, 6]].some(t => Math.hypot(x - t[0], z - t[1]) < .85) && Math.abs(x) < 13; for (let i = 0; i < 900 && back.length < (lite ? 30 : 38); i++) { const a = 1.35 + q() * 3.6, r = 5.6 + q() * 4.0, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z > 2.0 || !room(x, z) || taken.some(s => Math.hypot(s.x - x, s.z - z) < .62)) continue; const s = { x, y: 0, z, face: Math.atan2(-x, -z) + (q() - .5) * .4 }; back.push(s); taken.push(s); }
  const ch2 = crowd(g, back, 71, C.crowdPal, true, { only: ['0', '2', '3h', '5', '6', '7'], lod: 1, lift: C.lift });
  // lights
  scene.add(new THREE.HemisphereLight(C.amb, 0x080510, .3));
  const key = new THREE.SpotLight(C.key, 170, 22, .5, .55, 1.6); key.position.set(1.5, 6.4, 4.2); key.target.position.set(0, 1.2, 0); key.castShadow = true; key.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048); key.shadow.bias = -.0004; scene.add(key, key.target);
  const rimL = new THREE.SpotLight(C.rim, 120, 24, .6, .6, 1.5); rimL.position.set(-3.5, 5.4, -5.2); rimL.target.position.set(0, 1.4, 0); scene.add(rimL, rimL.target);
  const carP = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6 / 2.98), new THREE.MeshBasicMaterial({ map: brandTex(CAR), transparent: true, toneMapped: false, depthWrite: false }));
  carP.position.set(14.55, .85, 3.2); carP.rotation.y = -Math.PI / 2; g.add(carP);
  const cw = new THREE.PointLight(0x40c8ff, 7, 7, 2); cw.position.set(13.8, .5, 3.2); g.add(cw);
  const acc = new THREE.SpotLight(C.neon[2], 70, 24, .6, .7, 1.5); acc.position.set(5.5, 4.4, -2.5); acc.target.position.set(0, 1.2, 0); scene.add(acc, acc.target);
  const pl = lite ? [[C.neon[2], 0, 3.2, -8.5, 14]] : [[C.neon[0], -6, 2.2, 4, 9], [C.neon[1], 7, 2.6, -4, 9], [C.neon[2], 0, 3.2, -8.5, 14]]; for (const [c, x, y, z, i] of pl) { const p = new THREE.PointLight(c, i, 14, 1.8); p.position.set(x, y, z); scene.add(p); }
  // light beams (visible haze cones)
  const beam = (pos, tgt, col, op) => { const dir = new THREE.Vector3(...tgt).sub(new THREE.Vector3(...pos)); const len = dir.length(); const m = new THREE.Mesh(new THREE.ConeGeometry(len * .22, len, 28, 1, true), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(col).multiplyScalar(op) } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 vN, vV; varying float vL; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -p.xyz; vL = uv.y; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 c; varying vec3 vN, vV; varying float vL; void main() { float a = pow(abs(dot(normalize(vN), normalize(vV))), 2.2) * smoothstep(0., .55, vL) * smoothstep(1., .93, vL); gl_FragColor = vec4(c * a, 1.); }' }));
    m.position.set(...pos).addScaledVector(dir.clone().normalize(), len / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize()); g.add(m); };
  beam([1.5, 6.4, 4.2], [0, .2, 0], C.key, .026); beam([-3.5, 5.4, -5.2], [0, .4, 0], C.rim, .045); beam([5.5, 4.4, -2.5], [0, .4, 0], C.neon[2], .035);
  scene.fog = new THREE.FogExp2(C.fog, C.fogD); scene.background = new THREE.Color(0x05040a);
  return { g, crowds: [ch, ch2], toss: { paper: [C.neon[0], '#ffd24a', '#fff0e0', C.neon[2]], hats: ['#d8c49a', '#5e3f26', '#e8e0cc', '#4a4038'], key: C.key, keyI: .8, dir: new THREE.Vector3(.2, .8, .55), amb: C.tossAmb, up: 9, inn: 3.2, fall: .85, size: .062, wide: .95 }, exposure: 1, envI: .35, neon: NE };
}

