// Surface realism for the hero models and the arena: grain (normal + roughness + colour) with no UVs, baked ambient occlusion,
// edge light and low arena dust. ?fx=0 turns it all off; ?fx=maps,ao,rim,dust picks parts (used for before/after shots).
import * as THREE from 'three';
import { LOOKS } from './looks.js';
const p = new URLSearchParams(location.search).get('fx'), want = k => p === null ? true : p.split(',').includes(k);
export const FX = { maps: want('maps'), ao: want('ao'), rim: want('rim'), dust: want('dust') };
// No surface may shine brighter than this. A hard spot on polished gold can go past what the picture can hold; the glow pass then spreads that one broken pixel and most of the screen goes black for a moment.
const CAP = 'vec3 capped(vec3 c) { return vec3(c.r < 64. ? max(c.r, 0.) : 64., c.g < 64. ? max(c.g, 0.) : 64., c.b < 64. ? max(c.b, 0.) : 64.); }';
export const capped = CAP;
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'gl_FragColor = vec4( outgoingLight.r < 64. ? max( outgoingLight.r, 0. ) : 64., outgoingLight.g < 64. ? max( outgoingLight.g, 0. ) : 64., outgoingLight.b < 64. ? max( outgoingLight.b, 0. ) : 64., diffuseColor.a );');
// A lamp that is switched off costs nothing: the check is made once for the whole picture, not worked out for every pixel.
{ const C = THREE.ShaderChunk, a = C.lights_fragment_begin, i = a.indexOf('getSpotLightInfo('), j = a.indexOf('RE_Direct(', i), e = a.indexOf(';', j) + 1; if (i > 0 && j > i) C.lights_fragment_begin = a.slice(0, i) + 'if ( spotLight.color.r + spotLight.color.g + spotLight.color.b > 0. ) { ' + a.slice(i, e) + ' }' + a.slice(e); else console.warn('spot lamps are not skipped'); }
export const RIM = { col: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) } };

// ---- tiling grain textures: R,G = normal, B = height (0..1), A = roughness offset (.5 = none). Made once, on first use. ----
const cache = {};
function noise(seed) { const T = new Float32Array(4096); let s = seed * 7919 + 13; for (let i = 0; i < 4096; i++) { s = (s * 16807) % 2147483647; T[i] = s / 2147483647; }
  return (x, y, px, py) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = (a, n) => ((a % n) + n) % n, h = (a, b) => T[(w(a, px) * 57 + w(b, py) * 131) & 4095];
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }; }
const KIND = {
  // short hair lying along v
  fur: [256, 2.2, () => { const a = noise(1), b = noise(2), c = noise(3); return (u, v) => { const k = u + .012 * Math.sin(v * 12.566) + .02 * (c(u * 6, v * 6, 6, 6) - .5); return .55 * a(k * 90, v * 9, 90, 9) + .3 * b(k * 44, v * 5, 44, 5) + .15 * c(u * 5, v * 5, 5, 5); }; }],
  strand: [256, 3, () => { const a = noise(4), b = noise(5); return (u, v) => { const k = u + .02 * Math.sin(v * 6.283); return .5 * a(k * 70, v * 3, 70, 3) + .5 * b(k * 24, v * 2, 24, 2); }; }],
  // Real leather grain is 1-2 mm: far too fine to see at play distance, so it is never drawn as bumps. What reads is how it folds and wears.
  // jacket: soft creases running across the body and sleeves
  garment: [256, 7, () => { const a = noise(6), b = noise(17), c = noise(18); return (u, v) => { const w = v + .09 * (b(u * 3, v * 3, 3, 3) - .5), k = 1 - Math.abs(2 * a(u * 3, w * 9, 3, 9) - 1); return .7 * k * k * (3 - 2 * k) * (.35 + .65 * c(u * 2, v * 2, 2, 2)) + .3 * b(u * 4, v * 5, 4, 5); }; }],
  // boots and the bull: smooth, with broad worn and polished patches
  worn: [256, 5, () => { const a = noise(6), b = noise(19); return (u, v) => .6 * a(u * 4, v * 4, 4, 4) + .4 * b(u * 9, v * 9, 9, 9); }],
  denim: [256, 2, () => { const a = noise(7), b = noise(8); return (u, v) => { const t = ((u + v) * 32) % 1, w = (v * 64) % 1; return .55 * Math.sin(t * Math.PI) * (.6 + .4 * Math.sin(w * Math.PI)) + .2 * a(u * 64, v * 64, 64, 64) + .25 * b(u * 7, v * 7, 7, 7); }; }],
  felt: [256, 1.6, () => { const a = noise(9), b = noise(10); return (u, v) => .6 * a(u * 80, v * 80, 80, 80) + .4 * b(u * 22, v * 22, 22, 22); }],
  // loose arena dirt: soft lumps, small clods and grit
  dirt: [512, 5, () => { const a = noise(12), b = noise(14), c = noise(15), d = noise(16); return (u, v) => { const l = a(u * 5, v * 5, 5, 5), m = b(u * 17, v * 17, 17, 17), k = c(u * 46, v * 46, 46, 46), g = d(u * 128, v * 128, 128, 128); return .45 * l + .36 * m + .16 * Math.pow(k, 1.6) + .03 * g; }; }],
};
export function grain(kind) {
  if (cache[kind]) return cache[kind]; const [n, amp, mk] = KIND[kind], f = mk(), H = new Float32Array(n * n), D = new Uint8Array(n * n * 4);
  let lo = 9, hi = -9; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const h = f(x / n, y / n); H[y * n + x] = h; if (h < lo) lo = h; if (h > hi) hi = h; }
  for (let i = 0; i < H.length; i++) H[i] = (H[i] - lo) / (hi - lo);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = y * n + x, h = H[o], gx = (H[y * n + (x + n - 1) % n] - H[y * n + (x + 1) % n]) * amp, gy = (H[((y + n - 1) % n) * n + x] - H[((y + 1) % n) * n + x]) * amp, l = Math.hypot(gx, gy, 1);
    D[o * 4] = (gx / l * .5 + .5) * 255; D[o * 4 + 1] = (gy / l * .5 + .5) * 255; D[o * 4 + 2] = h * 255; D[o * 4 + 3] = 255 * (1 - h); }
  const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = kind === 'dirt' ? 4 : 2; t.needsUpdate = true; return cache[kind] = t;
}
// ---- material patch. o: kind, tile (repeats per metre), bump, rough, tint, along ('y'|'z' = way the hair lies), flat (ground: one projection), ao, rim ----
export function dress(mat, o) {
  o = { tile: 4, bump: 0, rough: 0, tint: 0, ...o };   // anything left out means none (a missing number used to break the shader)
  const maps = FX.maps && o.kind, ao = FX.ao && o.ao, rim = FX.rim && o.rim; if (!maps && !ao && !rim) return mat;
  if (maps && o.set) mat.setValues(o.set);
  const num = { uTile: { value: o.tile }, uBump: { value: o.bump }, uRough: { value: o.rough }, uTint: { value: o.tint }, uEdge: { value: +o.rim || 0 } };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, num, { uRimC: RIM.col, uRimD: RIM.dir }); if (maps) s.uniforms.uGrain = { value: grain(o.kind) };
    s.vertexShader = 'varying vec3 vOP, vON;\n' + (ao ? 'attribute float ao; varying float vAO;\n' : '') + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;' + (ao ? ' vAO = ao;' : ''));
    let f = 'varying vec3 vOP, vON; uniform vec3 uRimC, uRimD; uniform float uTile, uBump, uRough, uTint, uEdge;\n' + (maps ? 'uniform sampler2D uGrain; uniform mat3 normalMatrix;\n' : '') + (ao ? 'varying float vAO;\n' : '') + s.fragmentShader;
    if (maps) {
      const uvx = o.along === 'z' ? 'vOP.yz' : 'vOP.zy';
      f = f.replace('#include <color_fragment>', `#include <color_fragment>
vec3 gN; float gH, gR; { ${o.flat ? `vec4 a = texture2D(uGrain, vOP.xy * uTile);${o.lite ? ' gN = vec3((a.xy - .5) * 2., 0.); gH = a.z; gR = a.w;' : ` vec4 b = texture2D(uGrain, vOP.yx * (uTile * .23) + .37);
gN = vec3((a.xy - .5) * 1.2 + (b.xy - .5) * 1.4, 0.); gH = a.z * .5 + b.z * .5; gR = a.w * .5 + b.w * .5;`}`
  : `vec3 w = pow(abs(normalize(vON)), vec3(4.)); w /= w.x + w.y + w.z; vec3 q = vOP * uTile;
vec4 a = texture2D(uGrain, ${uvx.replace('vOP', 'q')}), b = texture2D(uGrain, q.xz), c = texture2D(uGrain, q.xy);
gN = vec3(0.${o.along === 'z' ? ', a.xy - .5' : ', a.y - .5, a.x - .5'}) * w.x + vec3(b.x - .5, 0., b.y - .5) * w.y + vec3(c.xy - .5, 0.) * w.z;
gH = a.z * w.x + b.z * w.y + c.z * w.z; gR = a.w * w.x + b.w * w.y + c.w * w.z;`} }
diffuseColor.rgb *= 1. + (gH - .5) * uTint;`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (gR - .5) * uRough, .06, 1.);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = normalize(normal + normalize(normalMatrix * vec3(1., 0., 0.)) * gN.x * uBump + normalize(normalMatrix * vec3(0., 1., 0.)) * gN.y * uBump + normalize(normalMatrix * vec3(0., 0., 1.)) * gN.z * uBump);`)
        .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal = normalize(mix(clearcoatNormal, normal, .6));\n#endif');
    }
    if (ao) f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vAO; reflectedLight.indirectSpecular *= vAO; reflectedLight.directDiffuse *= mix(1., vAO, .6); reflectedLight.directSpecular *= vAO;`);
    if (rim) f = f.replace('#include <opaque_fragment>', `{ vec3 V = normalize(vViewPosition), Nw = inverseTransformDirection(normalize(vNormal), viewMatrix), Vw = inverseTransformDirection(V, viewMatrix);
float r = pow(1. - saturate(dot(Nw, Vw)), 3.5) * saturate(dot(Nw, uRimD) * .6 + .4) * (.35 + .65 * saturate(.5 - .5 * dot(Vw, uRimD)));
outgoingLight += uRimC * r * uEdge${ao ? ' * vAO' : ''} * (.35 + diffuseColor.rgb); }\n#include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  const key = [maps ? 1 : 0, o.along === 'z' ? 'z' : 'y', o.flat ? 1 : 0, o.lite ? 1 : 0, ao ? 1 : 0, rim ? 1 : 0].join('') + 'd'; mat.customProgramCacheKey = () => key; return mat;
}
// ---- hero surfaces by tag. The face and body skin get shading and edge light only, never grain. ----
const G = {
  hide: { kind: 'fur', tile: 8.5, bump: .15, rough: .22, tint: .20, set: { sheen: .10, clearcoat: .03, roughness: .56 } }, ear: { kind: 'fur', tile: 9, bump: .2, rough: .2, tint: .2 },   // horse hair is under a millimetre wide: a soft grain, never stripes
  hair: { kind: 'strand', tile: 5, bump: 1.1, rough: .4, tint: .8 }, mane: { kind: 'strand', tile: 4.6, bump: 1.1, rough: .4, tint: .8 },
  jacket: { kind: 'garment', tile: 2.2, bump: 1.5, rough: .3, tint: .3 }, boot: { kind: 'garment', tile: 1.8, bump: .8, rough: .25, tint: .2 }, belt: { kind: 'worn', tile: 3, bump: .2, rough: .3, tint: .3 },
  denim: { kind: 'denim', tile: 5, bump: .9, rough: .15, tint: .7 }, bandana: { kind: 'denim', tile: 12, bump: .5, rough: .1, tint: .25 }, top: { kind: 'denim', tile: 16, bump: .3, rough: .1, tint: .15 },
  horn: { kind: 'strand', tile: 3, bump: .4, rough: .3, tint: .25 }, hoof: { kind: 'strand', tile: 4, bump: .5, rough: .4, tint: .3 }, felt: { kind: 'felt', tile: 6, bump: .5, rough: .2, tint: .4 },
};
const EDGE = { skin: .45, lips: 0, gold: .4 };
export function dressHero(mat, tag, part) { const g = G[tag] || {}; return dress(mat, { ...g, along: tag === 'hide' && (part === 'body' || part === 'head') ? 'z' : 'y', ao: part !== undefined, rim: EDGE[tag] ?? 1 }); }
export const SKIN = { value: new THREE.Vector3(1, 1, 1) };   // skin was matched for the outdoor film curve; the club's older, darker one needs it brought back up
export function setRim(look, stage, sunDir) {
  if (stage === 'club') SKIN.value.set(1.5, 1.28, 1.2); else SKIN.value.set(1, 1, 1);
  const L = LOOKS[look]; if (stage === 'club') { RIM.col.value.set(L.club.rim).multiplyScalar(look === 'bayonetta' ? 2.6 : 2.2); RIM.dir.value.set(.2, .75, -.6).normalize(); }
  else { RIM.col.value.set(L.rodeo.sun).multiplyScalar(look === 'bayonetta' ? .10 : .8); RIM.dir.value.copy(sunDir).normalize(); }
}
// ---- low dust over the arena: thicker near the ground, brighter toward the sun. Rodeo only (its fog is thin, the club's is thick). ----
if (FX.dust) {
  const C = THREE.ShaderChunk, v3 = c => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; };
  const sd = l => { const s = LOOKS[l].rodeo.sky, v = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - s.elev * Math.PI / 180, s.az * Math.PI / 180); return `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`; };
  C.fog_pars_vertex += '\n#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif\n';
  C.fog_vertex += '\n#ifdef USE_FOG\nvFogW = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif\n';   // from the camera, in world axes
  C.fog_pars_fragment += '\n#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif\n';
  C.fog_fragment += `
#if defined(USE_FOG) && defined(FOG_EXP2)
if (fogDensity < .01) { bool day = fogDensity < .0018; float D = length(vFogW), k = .55 * vFogW.y; vec3 d = vFogW / max(D, 1e-3);
  float I = (day ? .013 : .028) * exp(-.55 * max(cameraPosition.y, 0.)) * min(D, 70.) * (abs(k) > 1e-3 ? (1. - exp(-k)) / k : 1.);
  float s = pow(clamp(dot(d, day ? ${sd('bayonetta')} : ${sd('frazetta')}), 0., 1.), 6.);
  vec3 dust = (day ? ${v3(LOOKS.bayonetta.rodeo.dustCol)} * .8 : ${v3(LOOKS.frazetta.rodeo.dustCol)} * .55) * (1. + s * .8);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, dust, clamp(1. - exp(-I), 0., .55)); }
#endif
`;
}
