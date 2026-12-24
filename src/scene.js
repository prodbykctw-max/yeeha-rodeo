import * as THREE from 'three';
import { buildBull, buildRider } from './actors.js';
import { buildClub, buildRodeo, buildMech } from './stages.js';
import { makePost } from './post.js';
import { mulberry } from './crowd.js';
import { LOOKS } from './looks.js';
const q = new URLSearchParams(location.search), look = q.get('look') || 'bayonetta', stage = q.get('stage') || 'club';
const W = +(q.get('w') || 1280), H = +(q.get('h') || 720);
const L = LOOKS[look];
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(1); renderer.setSize(W, H); document.body.appendChild(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = +(q.get('exp') || (stage === 'rodeo' ? (look === 'bayonetta' ? .85 : .88) : 1.0));
const scene = new THREE.Scene(); const rng = mulberry(7);
let mech = null;
const stageObj = stage === 'club' ? buildClub(scene, L, rng) : buildRodeo(scene, L, rng);
const pm = new THREE.PMREMGenerator(renderer);
const envScene = (stageObj && stageObj.envScene) || scene; scene.environment = pm.fromScene(envScene, .02, .1, 200).texture; scene.environmentIntensity = stage === 'club' ? .35 : (look === 'bayonetta' ? .45 : .5);
let mount;
if (stage === 'club') { mech = buildMech(look); scene.add(mech.root); mech.root.position.y = .34; mount = mech.seat; }
else { const bull = buildBull(look); scene.add(bull.root); mount = bull.seat; }
const rider = buildRider(look); mount.add(rider.root);
const ang = +(q.get('ang') || 0); const lean = +(q.get('lean') || 0); if (stage === 'club') mech.pivot.rotation.set(-.12 + lean, 0, 0); 
const cam = new THREE.PerspectiveCamera(+(q.get('fov') || 34), W / H, .1, 3000);
const cp = JSON.parse(q.get('cam') || (stage === 'club' ? '[3.9,1.9,4.2,0,1.45,0]' : '[3.9,1.6,4.6,0,1.45,0]')); cam.position.set(cp[0], cp[1], cp[2]); cam.lookAt(cp[3], cp[4], cp[5]);
const Lp = Object.assign({}, L); if (stage === 'rodeo' && look === 'bayonetta') { Lp.bloom = [.09, .45, 1.0]; Lp.grade = Object.assign({}, L.grade, { sat: 1.32, contrast: 1.16, vig: .3 }); }
const post = makePost(renderer, scene, cam, Lp, W, H);
post.bokeh.uniforms.focus.value = new THREE.Vector3(...cp.slice(0, 3)).distanceTo(new THREE.Vector3(0, 1.5, 0));
if (stage === 'rodeo') post.bokeh.enabled = false;
post.comp.render(); let rrn = 0; const rr = setInterval(() => { post.comp.render(); if (++rrn > 5) clearInterval(rr); }, 1500); window.__ok = true; window.__scene = scene; window.__cam = cam; window.__stats = renderer.info.render;
