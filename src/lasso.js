// Chad's lasso: a loop that swings round over his head. The loop runs through his fist, its far side rides a little higher so it clears his hat, and a short tail hangs from his hand.
import * as THREE from 'three';
import { MOVES, LOOP } from './moves.js';
const PTS = 74, TAIL = 14, SIDES = 7, R = .0105;
function twist() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#b98f52'; g.fillRect(0, 0, 64, 64);
  for (let i = -2; i < 5; i++) { const x = i * 32; for (const [d, w, col] of [[0, 9, '#4e3516'], [8, 5, '#8d6731'], [17, 7, '#e2bd7f'], [24, 3, '#d1a865']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x + d - 6, 70); g.lineTo(x + d + 38, -6); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
export function makeRope(root, hand, grip) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(PTS * SIDES * 3), N = new Float32Array(PTS * SIDES * 3), U = new Float32Array(PTS * SIDES * 2), I = [];
  for (let i = 0; i < PTS; i++) for (let k = 0; k < SIDES; k++) { U[(i * SIDES + k) * 2] = k / (SIDES - 1) * 2; if (i < PTS - 1 && k < SIDES - 1) { const a = i * SIDES + k, b = a + SIDES; I.push(a, b, a + 1, a + 1, b, b + 1); } }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: twist(), roughness: .85, side: THREE.DoubleSide })); m.name = 'lasso'; m.frustumCulled = false; m.castShadow = true; root.add(m); g.setDrawRange(0, 0);
  const C = Array.from({ length: PTS }, () => new THREE.Vector3()), h = new THREE.Vector3(), inv = new THREE.Matrix4(), t = new THREE.Vector3(), n = new THREE.Vector3(1, 0, 0), b = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Quaternion(), out = new THREE.Vector3(), side = new THREE.Vector3(), ss = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  // u: how far through the trick he is, or below zero when there is no rope
  const spin = (u, sc) => { const grow = u < 0 ? 0 : ss((u - .10) / .20) * (1 - ss((u - .80) / .11)); if (grow < .03) { g.setDrawRange(0, 0); return; } g.setDrawRange(0, I.length);
    root.updateWorldMatrix(true, false); inv.copy(root.matrixWorld).invert(); h.copy(grip).applyMatrix4(hand.matrixWorld).applyMatrix4(inv); up.set(0, 1, 0).applyQuaternion(root.getWorldQuaternion(q).invert());   // the loop stays level while the bull tips him
    const a = u * MOVES.lasso.dur * LOOP + .5, r = .47 * grow; out.set(Math.cos(a), 0, Math.sin(a)); out.addScaledVector(up, -out.dot(up)).normalize(); side.crossVectors(up, out).normalize(); out.addScaledVector(up, .26).normalize();
    for (let i = 0; i < PTS; i++) { const p = C[i]; if (i < TAIL) { const s = 1 - i / TAIL, l = .34 * Math.min(1, grow * 1.6); p.copy(h).addScaledVector(up, -l * s).addScaledVector(out, -.05 * s * s - .10 * Math.sin(s * 2.4) * s).addScaledVector(side, -.05 * s * s); }
      else { const f = (i - TAIL) / (PTS - 1 - TAIL) * Math.PI * 2; p.copy(h).addScaledVector(out, r * (1 - Math.cos(f)) * (1.06 + .05 * Math.cos(f * 2 + a))).addScaledVector(side, r * Math.sin(f) * .94).addScaledVector(up, r * .055 * Math.sin(f * 2 - a * 1.6) + r * .10 * (1 - Math.cos(f)) * .5); } }
    let len = 0; for (let i = 0; i < PTS; i++) { t.copy(C[Math.min(PTS - 1, i + 1)]).sub(C[Math.max(0, i - 1)]).normalize(); if (!i) n.set(1, 0, 0); n.addScaledVector(t, -n.dot(t)); if (n.lengthSq() < 1e-4) n.crossVectors(t, up); n.normalize(); b.crossVectors(t, n); if (i) len += C[i].distanceTo(C[i - 1]);
      for (let k = 0; k < SIDES; k++) { const w = k / (SIDES - 1) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), j = (i * SIDES + k) * 3; N[j] = n.x * c + b.x * s; N[j + 1] = n.y * c + b.y * s; N[j + 2] = n.z * c + b.z * s; P[j] = C[i].x + N[j] * R; P[j + 1] = C[i].y + N[j + 1] * R; P[j + 2] = C[i].z + N[j + 2] * R; U[(i * SIDES + k) * 2 + 1] = len / .030; } }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.uv.needsUpdate = true; };
  return { mesh: m, spin }; }
