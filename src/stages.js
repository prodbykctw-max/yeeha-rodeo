import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { crowd, mulberry } from './crowd.js';
import { dress } from './detail.js';
import { SMILE, SMILE_ASPECT } from './smile.js';
import { LOGO, LOGO_ASPECT, CAR } from './brand.js';
const logoIm = new Image(); logoIm.src = LOGO; const logoReady = logoIm.decode().catch(() => {});
function onLogo(t, draw) { logoReady.then(() => { if (!logoIm.naturalWidth) return; draw(t.image.getContext('2d'), t.image.width, t.image.height); t.needsUpdate = true; }); return t; }
function brandTex(uri) { const t = new THREE.TextureLoader().load(uri); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const std = (o) => new THREE.MeshStandardMaterial(o);
function tex(w, h, fn, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; }
const box = (p, s, pos, m, cast = false) => { const o = new THREE.Mesh(new THREE.BoxGeometry(...s), m); o.position.set(...pos); o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; };
const glow = (c, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), toneMapped: false });
function neonText(txt, col, w = 1024, h = 300, size = 190) {
  return tex(w, h, (x) => { x.clearRect(0, 0, w, h); x.font = `italic bold ${size}px "DejaVu Serif", serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const [b, a, lw] of [[60, .5, 14], [28, .8, 10], [10, 1, 6]]) { x.shadowColor = col; x.shadowBlur = b; x.strokeStyle = col; x.globalAlpha = a; x.lineWidth = lw; x.strokeText(txt, w / 2, h / 2); }
    x.shadowBlur = 6; x.shadowColor = '#fff'; x.globalAlpha = 1; x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeText(txt, w / 2, h / 2); });
}
// LAYA's real lips. The picture decodes a moment after load, so textures that use it redraw themselves then.
const smile = new Image(); smile.src = SMILE; const smileReady = smile.decode().catch(() => {});
function onSmile(t, draw) { smileReady.then(() => { if (!smile.naturalWidth) return; draw(t.image.getContext('2d'), t.image.width, t.image.height); t.needsUpdate = true; }); return t; }
// lit club sign: her artwork as it is, with a red glow behind it
function lipsTex(w = 768, h = 576) {
  return onSmile(tex(w, h, x => x.clearRect(0, 0, w, h)), x => { const iw = w * .78, ih = iw / SMILE_ASPECT, a = (w - iw) / 2, b = (h - ih) / 2;
    x.clearRect(0, 0, w, h); x.shadowColor = '#ff1030'; for (const [r, o] of [[70, .6], [34, .8], [12, 1]]) { x.shadowBlur = r; x.globalAlpha = o; x.drawImage(smile, a, b, iw, ih); }
    x.shadowBlur = 0; x.globalAlpha = 1; x.drawImage(smile, a, b, iw, ih); });
}
function stitched(w, h, base, line) { return tex(w, h, (x) => { x.fillStyle = base; x.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .12})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } x.strokeStyle = line; x.setLineDash([10, 8]); x.lineWidth = 3; for (const y of [h * .12, h * .88]) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); } }, true); }

// ---------------- mechanical bull (true scale: body 1.45 m long, seat about 1.1 m above floor) ----------------
export function buildMech(look) {
  const root = new THREE.Group(), steel = std({ color: 0x15151a, roughness: .35, metalness: .9 }), chrome = std({ color: 0xc8c8d0, roughness: .15, metalness: 1 });
  const leather = dress(new THREE.MeshPhysicalMaterial({ map: stitched(512, 512, look === 'frazetta' ? '#5a3320' : '#4a2a46', look === 'frazetta' ? '#d8b070' : '#e6c27a'), roughness: .5, clearcoat: .5, clearcoatRoughness: .4 }), { kind: 'worn', tile: 1.1, bump: .3, rough: .45, tint: .45, along: 'y', rim: 1 });
  const pivot = new THREE.Group(); pivot.position.y = .58; root.add(pivot);                                  // the part that bucks
  // padded crash-mattress ring on the floor, like a real bull pit (hides the mechanism, kills the float)
  const padMat = dress(std({ color: look === 'frazetta' ? 0x7a1322 : 0x4a1230, roughness: .62, clearcoat: .35, clearcoatRoughness: .5 }), { kind: 'worn', tile: 2.2, bump: .25, rough: .4, tint: .3, rim: .8 });
  const floorPad = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.28, .12, 40), padMat); floorPad.position.y = -.28; floorPad.receiveShadow = true; root.add(floorPad);
  const segN = 12;
  for (let i = 0; i < segN; i++) { const a = i / segN * Math.PI * 2; const cush = new THREE.Mesh(new THREE.CapsuleGeometry(.2, .42, 8, 16), padMat);
    cush.position.set(Math.cos(a) * .82, -.08, Math.sin(a) * .82); cush.rotation.set(Math.PI / 2, 0, -a); cush.scale.set(1, 1, .82); cush.castShadow = true; cush.receiveShadow = true; root.add(cush); }
  const padTop = new THREE.Mesh(new THREE.TorusGeometry(.82, .22, 14, 40), padMat); padTop.position.y = .12; padTop.rotation.x = Math.PI / 2; padTop.castShadow = true; root.add(padTop);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(.16, .26, .5, 24), steel); ped.position.y = .25 + .05; ped.castShadow = true; root.add(ped);
  for (const [x, z] of [[.42, .42], [-.42, .42], [.42, -.42], [-.42, -.42]]) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .42, 12), chrome); sp.position.set(x, .3, z); sp.rotation.set(z * .5, 0, -x * .5); sp.castShadow = true; root.add(sp);
    for (let k = 0; k < 7; k++) { const c = new THREE.Mesh(new THREE.TorusGeometry(.05, .01, 6, 16), chrome); c.position.set(x * (1 - k * .02), .15 + k * .05, z * (1 - k * .02)); c.rotation.x = Math.PI / 2; root.add(c); } }
  const bodyG = new THREE.CapsuleGeometry(.27, .95, 12, 28); const body = new THREE.Mesh(bodyG, leather); body.rotation.x = Math.PI / 2; body.position.set(0, .52, 0); body.scale.set(1, 1, 1); body.castShadow = true; body.receiveShadow = true; pivot.add(body);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(.21, 20, 14), leather); hump.scale.set(1, .85, 1.3); hump.position.set(0, .73, .4); hump.castShadow = true; pivot.add(hump);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.2, .27, .42, 20), leather); neck.position.set(0, .56, .86); neck.rotation.x = -1.15; pivot.add(neck);
  const head = new THREE.Group(); head.position.set(0, .54, 1.08); pivot.add(head);
  const sk = new THREE.Mesh(new THREE.SphereGeometry(.17, 20, 14), leather); sk.scale.set(.9, 1, 1.25); sk.castShadow = true; head.add(sk);
  const mz = new THREE.Mesh(new THREE.CapsuleGeometry(.1, .14, 6, 14), leather); mz.rotation.x = Math.PI / 2 - .35; mz.position.set(0, -.1, .26); head.add(mz);
  const ivory = new THREE.MeshPhysicalMaterial({ color: 0xe8dcc0, roughness: .35, clearcoat: .4 });
  for (const s of [-1, 1]) { const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(.12 * s, .1, .04), new THREE.Vector3(.26 * s, .14, .04), new THREE.Vector3(.34 * s, .28, .08), new THREE.Vector3(.32 * s, .42, .15)]);
    const h = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, .035, 10), ivory); h.castShadow = true; head.add(h);
    const e = new THREE.Mesh(new THREE.SphereGeometry(.028, 12, 10), glow('#ff3030', 1.2)); e.position.set(.12 * s, .06, .2); head.add(e);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), leather); ear.scale.set(1.2, .35, .7); ear.position.set(.2 * s, .1, -.03); head.add(ear); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.05, .009, 8, 20), chrome); ring.position.set(0, -.17, .4); ring.rotation.y = Math.PI / 2; head.add(ring);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(.02, .012, .5, 8), steel); tail.position.set(0, .52, -.88); tail.rotation.x = .5; pivot.add(tail);
  const horn = new THREE.Mesh(new THREE.TorusGeometry(.27, .012, 8, 36), chrome); horn.position.set(0, .52, .0); horn.rotation.y = Math.PI / 2; pivot.add(horn);  // grab handle band around the barrel
  const seat = new THREE.Object3D(); seat.position.set(0, .52 + .27 + .07, .0); pivot.add(seat);
  return { root, pivot, seat, head };
}

// ---------------- CLUB ----------------
export const mirror = { every: 1, n: 0 };   // the floor's reflection can be redrawn every other frame; it stays in the right place either way
export function buildClub(scene, L, rng, lite) {
  const g = new THREE.Group(); scene.add(g); const C = L.club;
  if (lite) { const fl0 = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: new THREE.Color(C.floorTint), roughness: .12, metalness: .75 })); fl0.rotation.x = -Math.PI / 2; fl0.receiveShadow = true; g.add(fl0); }
  else { const refl = new Reflector(new THREE.PlaneGeometry(40, 40), { color: new THREE.Color(C.floorTint), textureWidth: 1024, textureHeight: 1024, clipBias: .003, multisample: 0 }); refl.rotation.x = -Math.PI / 2; g.add(refl); const draw = refl.onBeforeRender; refl.onBeforeRender = function (...a) { if (mirror.n++ % mirror.every === 0) draw.apply(this, a); }; }
  const tiles = tex(1024, 1024, (x, w, h) => { x.fillStyle = '#06050a'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(90,80,120,.35)'; x.lineWidth = 2; for (let i = 0; i <= 16; i++) { x.beginPath(); x.moveTo(i * w / 16, 0); x.lineTo(i * w / 16, h); x.stroke(); x.beginPath(); x.moveTo(0, i * h / 16); x.lineTo(w, i * h / 16); x.stroke(); } for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * .05})`; x.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }, true); tiles.repeat.set(5, 5);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: tiles, transparent: true, opacity: .88, roughness: .25, metalness: .2 })); fl.rotation.x = -Math.PI / 2; fl.position.y = .004; fl.receiveShadow = true; g.add(fl);
  const wall = std({ color: 0x15111c, roughness: .85 });
  box(g, [30, 9, .4], [0, 4.5, -11], wall); box(g, [.4, 9, 24], [-15, 4.5, 0], wall); box(g, [.4, 9, 24], [15, 4.5, 0], wall); box(g, [30, .4, 24], [0, 9, 0], std({ color: 0x0b0910, roughness: .9 }));
  // safety mat
  const mat = new THREE.Mesh(new RoundedBoxGeometry(5.4, .34, 5.4, 6, .14), new THREE.MeshPhysicalMaterial({ color: C.mat, roughness: .35, clearcoat: .7, clearcoatRoughness: .3 })); mat.position.y = .17; mat.castShadow = mat.receiveShadow = true; g.add(mat);
  const mt = new THREE.Mesh(new THREE.BoxGeometry(2.2, .3, .01), new THREE.MeshBasicMaterial({ map: neonText('YEEHA', '#ffffff', 512, 150, 100), transparent: true, opacity: .9 })); mt.position.set(0, .2, 2.72); g.add(mt);
  // bar, shelves, bottles
  const wood = std({ color: 0x1c1410, roughness: .35, metalness: .1 });
  box(g, [9, 1.1, .8], [-4.5, .55, -8], wood, true); box(g, [9.3, .08, 1.0], [-4.5, 1.12, -8], std({ color: 0x080606, roughness: .15, metalness: .3 }));
  box(g, [9, .06, .05], [-4.5, .18, -7.58], glow(C.neon[0], 2.2));
  for (const y of [1.7, 2.35, 3.0]) box(g, [9, .05, .35], [-4.5, y, -10.6], wood);
  box(g, [9.2, 2.2, .05], [-4.5, 2.4, -10.82], new THREE.MeshBasicMaterial({ color: new THREE.Color(C.shelf), toneMapped: false }));
  const bg = new THREE.CylinderGeometry(.045, .05, .3, 10), bm = new THREE.InstancedMesh(bg, std({ color: 0xffffff, roughness: .1, metalness: .1, transparent: true, opacity: .85 }), 90), d = new THREE.Object3D(); let bi = 0;
  for (const y of [1.725, 2.375, 3.025]) for (let k = 0; k < 30; k++) { d.position.set(-8.7 + k * .29 + rng() * .05, y + .16, -10.6); d.updateMatrix(); bm.setMatrixAt(bi, d.matrix); bm.setColorAt(bi, new THREE.Color(C.bottles[(rng() * C.bottles.length) | 0])); bi++; }
  g.add(bm);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.9), new THREE.MeshBasicMaterial({ map: neonText('YEEHA', C.signCol), transparent: true, toneMapped: false, depthWrite: false })); sign.position.set(3.4, 4.9, -10.75); g.add(sign);
  const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.3 / LOGO_ASPECT), new THREE.MeshBasicMaterial({ map: brandTex(LOGO), transparent: true, toneMapped: false, depthWrite: false, color: new THREE.Color(1.9, 1.9, 1.9) })); sign2.position.set(-3.0, 4.95, -10.75); g.add(sign2);
  const lipsN = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.58), new THREE.MeshBasicMaterial({ map: lipsTex(), transparent: true, toneMapped: false, depthWrite: false })); lipsN.position.set(-8.3, 4.9, -10.75); g.add(lipsN);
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
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.45, 2), std({ color: 0xdddddd, roughness: .05, metalness: 1, flatShading: true })); ball.position.set(-2.5, 5.6, -2.5); g.add(ball); box(g, [.02, 1, .02], [-2.5, 6.2, -2.5], truss);
  // furniture
  for (const [x, z] of [[-9, -4], [-10.5, 1], [9.5, -3], [10, 2], [8, 6.5], [-8, 6]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .06, 24), std({ color: 0x120e12, roughness: .2, metalness: .5 })); t.position.set(x, 1.05, z); g.add(t); const l = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.05, 8), truss); l.position.set(x, .52, z); g.add(l);
    const cd = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 8), glow(C.neon[(x | 0) % 3 < 0 ? 0 : 1], 3)); cd.position.set(x, 1.12, z); g.add(cd); }
  // crowd ring (dark, rim-lit)
  const spots = []; for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2 + rng() * .1, r = 4.6 + rng() * 3.2; const x = Math.sin(a) * r, z = Math.cos(a) * r; if (z > 2.2 && Math.abs(x) < 4.2) continue; spots.push({ x, y: 0, z, face: Math.atan2(-x, -z) + (rng() - .5) * .4 }); }
  const ch = crowd(g, spots, 33, C.crowdPal, true);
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
  const beam = (pos, tgt, col, op) => { const dir = new THREE.Vector3(...tgt).sub(new THREE.Vector3(...pos)); const len = dir.length(); const m = new THREE.Mesh(new THREE.ConeGeometry(len * .22, len, 28, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(...pos).addScaledVector(dir.clone().normalize(), len / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize()); g.add(m); };
  beam([1.5, 6.4, 4.2], [0, .2, 0], C.key, .016); beam([-3.5, 5.4, -5.2], [0, .4, 0], C.rim, .02); beam([5.5, 4.4, -2.5], [0, .4, 0], C.neon[2], .016);
  scene.fog = new THREE.FogExp2(C.fog, C.fogD); scene.background = new THREE.Color(0x05040a);
  return { g, crowds: [ch] };
}

// ---------------- RODEO ----------------
export function buildRodeo(scene, L, rng, lite) {
  const g = new THREE.Group(); scene.add(g); const R = L.rodeo;
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - R.sky.elev * Math.PI / 180, R.sky.az * Math.PI / 180);
  let envScene = null;
  if (R.gradSky) {
    const gt = tex(64, 512, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, R.gradSky[0]); gr.addColorStop(.45, R.gradSky[1]); gr.addColorStop(.8, R.gradSky[2]); gr.addColorStop(1, R.gradSky[3]); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2200, 32, 24), new THREE.MeshBasicMaterial({ map: gt, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false })); dome.position.y = -40; g.add(dome);
    envScene = new THREE.Scene();
    const esky = new Sky(); esky.scale.setScalar(4500); const eu = esky.material.uniforms;
    eu.turbidity.value = R.sky.turb; eu.rayleigh.value = R.sky.ray; eu.mieCoefficient.value = R.sky.mie; eu.mieDirectionalG.value = R.sky.g; eu.sunPosition.value.copy(sunDir);
    envScene.add(esky);
    const egnd = new THREE.Mesh(new THREE.CircleGeometry(2000, 24), new THREE.MeshBasicMaterial({ color: R.dirt })); egnd.rotation.x = -Math.PI / 2; envScene.add(egnd);
  } else {
    const sky = new Sky(); sky.scale.setScalar(4500); const su = sky.material.uniforms; su.turbidity.value = R.sky.turb; su.rayleigh.value = R.sky.ray; su.mieCoefficient.value = R.sky.mie; su.mieDirectionalG.value = R.sky.g; su.sunPosition.value.copy(sunDir); g.add(sky);
  }
  // clouds
  const puff = tex(256, 256, (x, w, h) => { for (let i = 0; i < 26; i++) { const px = 60 + rng() * 136, py = 100 + rng() * 60, r = 30 + rng() * 40; const gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); } });
  for (let i = 0; i < 12; i++) { const a = rng() * Math.PI * 2, el = (8 + rng() * 22) * Math.PI / 180, r = 1800; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: new THREE.Color(R.cloud).lerp(new THREE.Color(R.cloudLit), Math.max(0, Math.cos(a - R.sky.az * Math.PI / 180)) * .7), transparent: true, opacity: .34 + rng() * .26, fog: false, depthWrite: false })); s.position.set(Math.sin(a) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(a) * Math.cos(el) * r); const sc = 240 + rng() * 300; s.scale.set(sc * 1.8, sc * .55, 1); g.add(s); }
  // far land
  const ring = (rad, hgt, seed, col, tint) => { const t = tex(2048, 256, (x, w, h) => { x.clearRect(0, 0, w, h); const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, col); gr.addColorStop(1, tint); x.fillStyle = gr; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 4) { const a = i / w * 6.283; const y = h * .62 - (Math.sin(a * 3 + seed) * .5 + Math.sin(a * 7 + seed * 2) * .3 + Math.sin(a * 17 + seed * 3) * .12 + .6) * h * .26; x.lineTo(i, y); } x.lineTo(w, h); x.fill(); }, true);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, hgt, 64, 1, true), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false })); m.position.y = hgt * .35 - 2; g.add(m); };
  ring(1500, 220, 1.7, R.hill[0], R.haze); ring(900, 110, 4.1, R.hill[1], R.haze); ring(520, 50, 7.3, R.hill[2], R.haze);
  const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 9, 7), std({ color: 0xffffff, roughness: 1 }), 420), d = new THREE.Object3D();
  for (let i = 0; i < 420; i++) { const a = rng() * 6.283, r = 150 + rng() * 120; d.position.set(Math.sin(a) * r, 4.2, Math.cos(a) * r); d.scale.setScalar(.7 + rng() * 1.1); d.updateMatrix(); trees.setMatrixAt(i, d.matrix); trees.setColorAt(i, new THREE.Color(R.tree).multiplyScalar(.6 + rng() * .8)); } g.add(trees);
  // ground
  const dirt = tex(1024, 1024, (x, w, h) => { x.fillStyle = R.dirt; x.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const v = rng(); x.fillStyle = v < .5 ? `rgba(40,24,14,${rng() * .22})` : `rgba(255,220,170,${rng() * .12})`; x.fillRect(rng() * w, rng() * h, 2 + rng() * 4, 2 + rng() * 3); } x.strokeStyle = 'rgba(30,18,10,.28)'; x.lineWidth = 6; for (let i = 0; i < 30; i++) { x.beginPath(); const sx = rng() * w, sy = rng() * h; x.moveTo(sx, sy); x.bezierCurveTo(sx + 100, sy + rng() * 120 - 60, sx + 200, sy + rng() * 120 - 60, sx + 340, sy + rng() * 160 - 80); x.stroke(); } }, true); dirt.repeat.set(9, 9);
  const arena = new THREE.Mesh(new THREE.CircleGeometry(30, 96), dress(new THREE.MeshStandardMaterial({ map: dirt, roughness: 1 }), { kind: 'dirt', tile: .4, bump: L.rodeo.sky.elev < 15 ? .22 : .8, rough: 0, tint: .4, flat: 1, lite: lite ? 1 : 0 })); arena.rotation.x = -Math.PI / 2; arena.receiveShadow = true; g.add(arena);
  const field = new THREE.Mesh(new THREE.CircleGeometry(1400, 64), std({ color: R.grass, roughness: 1 })); field.rotation.x = -Math.PI / 2; field.position.y = -.05; g.add(field);
  // pipe fence (steel panels, 3 rails)
  const fenceR = 25, steel = new THREE.MeshStandardMaterial({ color: R.steel, roughness: .45, metalness: .85 });
  for (const y of [.5, .95, 1.4]) { const t = new THREE.Mesh(new THREE.TorusGeometry(fenceR, .045, 10, 160), steel); t.rotation.x = Math.PI / 2; t.position.y = y; t.castShadow = true; g.add(t); }
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .07, 1.6, 10), steel, 72); posts.castShadow = true; for (let i = 0; i < 72; i++) { const a = i / 72 * 6.283; d.position.set(Math.sin(a) * fenceR, .8, Math.cos(a) * fenceR); d.scale.setScalar(1); d.rotation.set(0, 0, 0); d.updateMatrix(); posts.setMatrixAt(i, d.matrix); } g.add(posts);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283 + .1; const b = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .9), new THREE.MeshStandardMaterial({ map: (() => { const bt = tex(512, 128, (x, w, h) => { x.fillStyle = R.banners[i % R.banners.length]; x.fillRect(0, 0, w, h); if (i % 3 !== 1) { x.fillStyle = '#fff'; x.font = 'bold 76px "DejaVu Sans"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(['YEEHA', '', 'RODEO'][i % 3], w / 2, h / 2 + 4); } }); if (i % 3 === 1) onLogo(bt, (x2, w2, h2) => { const lh2 = 120, lw2 = lh2 * LOGO_ASPECT; x2.drawImage(logoIm, w2 / 2 - lw2 / 2, 4, lw2, lh2); }); return bt; })(), roughness: .95 })); b.position.set(Math.sin(a) * (fenceR + .06), .93, Math.cos(a) * (fenceR + .06)); b.rotation.y = a + Math.PI; g.add(b); }
  // grandstand arc behind the action (z negative side)
  const tierM = std({ color: R.stand, roughness: .8 }), spots = [];
  for (let t = 0; t < 6; t++) for (let i = 0; i < 46; i++) { const a = (-.95 + i / 45 * 1.9) + Math.PI; const r = 31 + t * 2.1; const y = .4 + t * .62; const p = new THREE.Mesh(new THREE.BoxGeometry(2.6, .22, 1.9), tierM); p.position.set(Math.sin(a) * r, y - .12, Math.cos(a) * r); p.rotation.y = a + Math.PI; p.receiveShadow = true; g.add(p);
    if (i % 1 === 0) spots.push({ x: Math.sin(a) * r, y: y, z: Math.cos(a) * r - 0, face: a + Math.PI, }); }
  const sp2 = spots.filter(() => rng() < .8).map(s => ({ ...s, x: s.x * .995 })); const ch = crowd(g, sp2.map(s => ({ x: s.x, y: s.y - .01, z: s.z, face: Math.atan2(-s.x, -s.z) })), 91, R.crowdPal, false);
  const backT = tex(2048, 512, (x, w, h) => { x.translate(w, 0); x.scale(-1, 1); x.fillStyle = R.standBack; x.fillRect(0, 0, w, h); for (let i = 0; i < 64; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.14)'; x.fillRect(i * w / 64, 0, w / 128, h); }
    for (let i = 0; i < 2600; i++) { x.fillStyle = `hsla(${(Math.random() * 360) | 0},60%,${45 + Math.random() * 30}%,${.25 + Math.random() * .4})`; const px = Math.random() * w, py = h * .55 + Math.random() * h * .4; x.beginPath(); x.arc(px, py, 2.5 + Math.random() * 2.5, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, h * .1, w, h * .3); x.font = 'bold 150px "DejaVu Sans"'; x.textAlign = 'center'; x.fillStyle = R.backSign; x.shadowColor = R.backSign; x.shadowBlur = 30; for (const [tx, px] of [['YEEHA', .3], ['RODEO', .86]]) x.fillText(tx, w * px, h * .34); });
  onLogo(backT, (x2, w2, h2) => { x2.save(); x2.setTransform(-1, 0, 0, 1, w2, 0); const lw = h2 * .32 * LOGO_ASPECT; x2.drawImage(logoIm, w2 * .62 - lw / 2, h2 * .1, lw, h2 * .32); x2.restore(); });
  const back = new THREE.Mesh(new THREE.CylinderGeometry(46, 46, 10, 48, 1, true, Math.PI - 1.05, 2.1), new THREE.MeshStandardMaterial({ map: backT, roughness: .95, side: THREE.BackSide })); back.position.y = 4.9; g.add(back);
  // sunflowers with lips faces, outside the fence (video motif)
  const sunfT = tex(256, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.translate(w / 2, h / 2);
    for (let p = 0; p < 14; p++) { x.save(); x.rotate(p / 14 * Math.PI * 2); x.fillStyle = p % 2 ? '#f0b818' : '#ffd040'; x.beginPath(); x.ellipse(0, -72, 17, 44, 0, 0, 7); x.fill(); x.restore(); }
    x.fillStyle = '#4a2e14'; x.beginPath(); x.arc(0, 0, 46, 0, 7); x.fill();
  });
  onSmile(sunfT, (x, w, h) => { const iw = w * .36, ih = iw / SMILE_ASPECT; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(smile, w / 2 - iw / 2, h / 2 - ih / 2, iw, ih); });
  const stemM = std({ color: 0x3a6a28, roughness: .9 });
  for (let i = 0; i < 110; i++) { const a2 = rng() * 6.283; if (Math.abs(((a2 - Math.PI + 9.42) % 6.283) - 3.14) < .95) continue; const r2 = 26.5 + rng() * 9; const hgt = 1.2 + rng() * 1.1;
    const st = new THREE.Mesh(new THREE.CylinderGeometry(.025, .035, hgt, 6), stemM); st.position.set(Math.sin(a2) * r2, hgt / 2, Math.cos(a2) * r2); g.add(st);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunfT, transparent: true, alphaTest: .12, depthWrite: false, color: R.sunflower })); fl.position.set(Math.sin(a2) * r2, hgt + .3, Math.cos(a2) * r2); fl.scale.set(.75, .75, 1); g.add(fl); }
  // chutes + light towers + booth
  for (let i = 0; i < 5; i++) { const gate = new THREE.Group(); const gm = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.9, .12), steel); gm.position.y = 1; gate.add(gm); const a = Math.PI * .5 + i * .105; gate.position.set(Math.sin(a) * 28.6, 0, Math.cos(a) * 28.6); gate.rotation.y = a; g.add(gate); }
  for (let i = 0; i < 4; i++) { const a = -2.4 + i * 1.6 + Math.PI * .1, r = 40; const tw = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, 24, 10), std({ color: 0x3a4048, roughness: .6, metalness: .6 })); pole.position.y = 12; tw.add(pole); const pan = new THREE.Mesh(new THREE.BoxGeometry(5, 2.4, .3), R.floodOn ? glow(R.flood, 3) : std({ color: 0x5a6068, roughness: .5, metalness: .7 })); pan.position.y = 24.5; tw.add(pan); tw.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); pan.lookAt(0, 8, 0); g.add(tw);
    if (R.floodOn) { const sl = new THREE.SpotLight(R.flood, 260, 70, .5, .7, 1.4); sl.position.copy(tw.position).setY(24); sl.target.position.set(0, 0, 0); scene.add(sl, sl.target); } }
  // lights
  scene.add(new THREE.HemisphereLight(R.hemi[0], R.hemi[1], R.hemi[2]));
  const sun = new THREE.DirectionalLight(R.sun, R.sunI); sun.position.copy(sunDir).multiplyScalar(60); sun.castShadow = true; sun.shadow.mapSize.set(lite ? 1536 : 4096, lite ? 1536 : 4096); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 140 }); sun.shadow.bias = -.0003; scene.add(sun);
  const rimL = new THREE.DirectionalLight(R.rim, R.rimI); rimL.position.set(-30, 12, 30); scene.add(rimL);
  scene.fog = new THREE.FogExp2(R.fog, R.fogD);
  // dust
  const dust = tex(128, 128, (x) => { const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,225,190,.5)'); gr.addColorStop(1, 'rgba(255,225,190,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); });
  for (let i = 0; i < 12; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dust, color: R.dustCol, transparent: true, opacity: .04 + rng() * .07, depthWrite: false })); s.position.set((rng() - .5) * 9, .4 + rng() * 1.1, (rng() - .5) * 7 - 1.2); const sc = 1.4 + rng() * 2.4; s.scale.set(sc, sc * .6, 1); g.add(s); }
  return { g, sunDir, envScene, crowds: [ch] };
}
