import * as THREE from 'three';
import { buildBull, horseReady } from './actors.js';
import { buildRider, loadRider, RIDERS } from './rider.js';
import { LITE, pack, idle, expect } from './data.js';
import { clubReady, buildClub, buildMech, mirror } from './stages.js';
import { makeFall, makeHat } from './fall.js';
import { makePost } from './post.js';
import { mulberry, crowdStep, peopleReady } from './crowd.js';
import { LOOKS } from './looks.js';
import { setRim } from './detail.js';
import { rodeo, rangeReady, WIND } from './rodeo.js';
import { CSS, HTML, RIBBON, fitted, trim as trimPaper, nameTag } from './screens.js';
import { still } from './still.js';
import { makePace } from './pace.js';
import { BAR } from './grip.js';
import { LOGO } from './brand.js';

const q = new URLSearchParams(location.search);
let look = q.get('look') || 'frazetta', stageName = q.get('stage') || 'club', mode = q.get('mode') || 'ride', who = RIDERS.includes(q.get('who')) ? q.get('who') : 'laya';
let ui = 'menu';
const CAMQ = q.get('camq') ? JSON.parse(q.get('camq')) : null;
const MANUAL = q.get('manual') === '1';
let W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: MANUAL, powerPreference: 'high-performance' });
renderer.setPixelRatio(LITE ? 1 : Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(W, H); document.body.appendChild(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.AgXToneMapping;   // film-like: bright colors soften instead of turning neon, so skin stays skin
renderer.debug.checkShaderErrors = MANUAL;   // reading back shader logs stalls the graphics chip, so only the tests do it
const pm = new THREE.PMREMGenerator(renderer);
// Shadow bodies: light stand-ins that are switched on only while the shadow is drawn.
let shadowEvery = 1, shadowN = 0;
{ const draw = renderer.shadowMap.render, on = []; renderer.shadowMap.render = function (lights, sc, c) { if (!this.autoUpdate && !this.needsUpdate) return; if (world && sc === world.scene && shadowEvery > 1 && shadowN++ % shadowEvery) return; on.length = 0; sc.traverse(o => { if (o.userData.shadowOnly) { o.visible = true; on.push(o); } }); draw.call(this, lights, sc, c); for (const o of on) o.visible = false; }; }

// ---------- HUD ----------
const css = document.createElement('style'); css.textContent = CSS;
document.head.appendChild(css);
const hud = document.createElement('div'); hud.id = 'hud'; hud.innerHTML = HTML;
document.body.appendChild(hud);
const $ = id => document.getElementById(id);
trimPaper(hud); addEventListener('resize', () => requestAnimationFrame(() => trimPaper(hud))); document.fonts.ready.then(() => trimPaper(hud));

// ---------- world ----------
let scene, cam, post, bull, mech, rider, mount, rng, L, stageObj;
let S; // sim state
function newState() { return { t: 0, ride: 0, grip: 1, herGrip: 1, stam: 1, cool: 0, over: false, fell: false, best: S ? S.best : 0, bestThrow: S ? S.bestThrow : 0, I: 0, pitch: 0, roll: 0, yaw: 0, pv: 0, rv: 0, heading: 0, px: 0, pz: 0, fallV: null, shake: 0, puffT: -1, puffs: [], move: null, nextMove: 1.1, bx: 0, bf: 0, bvx: 0, bvf: 0, spinV: 0, gear: 1, chainNext: false, hype: 0, spinM: 0, coil: 0, cueHot: false, earned: 0, trickTier: 0, sp: 0, sr: 0, sh: 0, vlx: 0, vlz: 0, streak: 0, bstreak: 0, trickReady: false, trick: null, tricks: 0, bonus: 0, shaky: false, lastTrick: '' }; }
// ---------- worlds ----------
// Each stage and look is built once and kept, and so is each rider. Picking one only moves things that are already there.
const worlds = new Map(), KEEP = 4, riders = {};
const wkey = (st, lk) => st + '|' + lk;
let noEnv = null;   // black surroundings, same size as the real ones, so a material is only ever built one way
const snap = root => { const h = []; root.traverse(o => h.push([o, o.parent, o.position.clone(), o.quaternion.clone(), o.scale.clone()])); return h; };
const putBack = h => { for (const [o, p, x, r, s] of h) { if (o.parent !== p && p) p.add(o); o.position.copy(x); o.quaternion.copy(r); o.scale.copy(s); } };
const PUFF = (() => { const pc = document.createElement('canvas'); pc.width = pc.height = 128; const px = pc.getContext('2d'), pg2 = px.createRadialGradient(64, 64, 0, 64, 64, 64); pg2.addColorStop(0, 'rgba(236,216,186,.85)'); pg2.addColorStop(1, 'rgba(236,216,186,0)'); px.fillStyle = pg2; px.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(pc); })();
function makeWorld(st, lk) {
  const scene = new THREE.Scene(), L = LOOKS[lk], rng = mulberry(7), stageObj = st === 'club' ? buildClub(scene, L, rng, LITE) : rodeo(scene, L, rng, LITE); still(scene, stageObj.g);
  if (!noEnv) noEnv = pm.fromScene(new THREE.Scene(), .02, .1, 200); scene.environment = noEnv.texture; scene.environmentIntensity = 0;
  let mech = null, bull = null, mount;
  if (st === 'club') { mech = buildMech(lk); mech.root.position.y = .34; scene.add(mech.root); mount = mech.seat; still(scene, mech.pivot, [mech.seat]); still(scene, mech.turn, [mech.seat]); still(scene, mech.lift, [mech.seat]); still(scene, mech.root, [mech.pivot, mech.turn, mech.lift, ...mech.links.map(l => l.g)]); }
  else { bull = buildBull(lk); scene.add(bull.root); mount = bull.seat; }
  const puffs = []; for (let i = 0; i < 8; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, color: st === 'club' ? 0x4a4046 : lk === 'bayonetta' ? 0x8f7048 : 0x5c3a20, transparent: true, opacity: 0, depthWrite: false })); sp.visible = false; scene.add(sp); puffs.push({ sp, vx: 0, vy: 0, vz: 0 }); }
  const Lp = Object.assign({}, L); if (st === 'rodeo' && lk === 'bayonetta') { Lp.bloom = [.06, .4, 1.0]; Lp.grade = Object.assign({}, L.grade, { sat: 1.3, contrast: 1.34, vig: .2, lift: [0, 0, 0], gain: [1, 1, 1] }); }
  return { st, lk, scene, L, Lp, stageObj, env: null, mech, bull, mount, puffs, home: snap((mech || bull).root), used: 0, did: 0 };
}
function lightWorld(w) {   // photograph the empty stage once, for reflections
  if (w.env) return; const beast = (w.mech || w.bull).root; beast.visible = false;
  setRim(w.lk, w.st, w.stageObj.sunDir); w.env = pm.fromScene(w.stageObj.envScene || w.scene, .02, .1, 200); w.scene.environment = w.env.texture; w.scene.environmentIntensity = w.stageObj.envI ?? .35;
  beast.visible = true; if (world) setRim(world.lk, world.st, world.stageObj.sunDir); }
function freeWorld(w) {
  for (const k in riders) { const r = riders[k].root; if (r.parent && r.parent !== (world && world.mount)) { let p = r; while (p.parent) p = p.parent; if (p === w.scene) r.parent.remove(r); } }
  const mats = new Set(); for (const sc of [w.scene, w.stageObj && w.stageObj.envScene]) if (sc) sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(m)); if (o.isInstancedMesh || (o.isLight && o.dispose)) o.dispose(); });
  for (const m of mats) { for (const k in m) { const v = m[k]; if (v && v.isTexture && v !== PUFF && !v.userData.keep) v.dispose(); } m.dispose(); } if (w.scene.background && w.scene.background.isTexture) w.scene.background.dispose(); if (w.env) w.env.dispose();
}
function getWorld(st, lk) { let w = worlds.get(wkey(st, lk)); if (!w) { w = makeWorld(st, lk); worlds.set(wkey(st, lk), w); } w.used = performance.now(); return w; }
function trim(cur) { while (worlds.size > KEEP) { let o = null; const age = w => w.used - (w.st !== stageName ? 1e12 : 0); for (const [k, w] of worlds) if (w !== cur && w !== world && (!o || age(w) < age(o[1]))) o = [k, w]; if (!o) return; worlds.delete(o[0]); WS.delete(o[0]); freeWorld(o[1]); } }
function getRider(nm) { if (!riders[nm]) { const r = riders[nm] = buildRider(look, LITE, nm); r.home = snap(r.root); } return riders[nm]; }
const targeted = fn => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(post.comp.readBuffer); try { return fn(); } finally { renderer.setRenderTarget(was); } };   // same target as the real frame, or the shaders would be built twice
// ---- getting things ready in small steps while something else is on the screen
const mapsOf = root => { const s = new Set(); root.traverse(o => { for (const m of [].concat(o.material || [])) { for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.isRenderTargetTexture) s.add(t); } } }); return [...s]; };
const tiny = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType });
async function firstDraws(w, root, ok) {   // the first draw of anything costs extra: spend it on a tiny hidden picture, a few pieces at a time
  for (const t of mapsOf(root)) { if (t.image && t.version > 0) renderer.initTexture(t); await idle(6); if (!ok()) return false; }
  const all = [], ms = []; w.scene.traverse(o => { if (o.isMesh || o.isSprite || o.isLine || o.isPoints) all.push(o); }); root.traverse(o => { if ((o.isMesh || o.isSprite) && !o.userData.shadowOnly) ms.push(o); });
  for (let i = 0; i < ms.length; i += 10) { const part = new Set(ms.slice(i, i + 10)), was = all.map(o => [o.layers.mask, o.frustumCulled, o.visible]); all.forEach(o => { if (part.has(o)) { o.frustumCulled = false; o.visible = true; } else o.layers.mask = 0; });
    setRim(w.lk, w.st, w.stageObj.sunDir); renderer.setRenderTarget(tiny); renderer.render(w.scene, cam); renderer.setRenderTarget(null); setRim(world.lk, world.st, world.stageObj.sunDir); all.forEach((o, k) => { [o.layers.mask, o.frustumCulled, o.visible] = was[k]; }); await idle(6); if (!ok()) return false; }
  return true; }
const RS = new Map();   // rider + stage + look -> promise that it is ready to show with no wait
function readyRider(nm, w) { const k = nm + '|' + w.st + '|' + w.lk; if (!RS.has(k)) RS.set(k, (async () => { await loadRider(nm); const r = getRider(nm), seated = r.root.parent; r.hull(); if (seated && seated !== w.mount && r === rider) return;   // the one on screen stays put
    r.wear(w.lk); const built = targeted(() => renderer.compileAsync(r.root, cam, w.scene)); r.wear(look); await built; if (r === rider) return; r.wear(w.lk);
    const spot = new THREE.Group(); spot.position.y = -500; w.scene.add(spot); if (r.root.parent) r.root.parent.remove(r.root); spot.add(r.root); r.root.updateMatrixWorld(true); await firstDraws(w, r.root, () => r !== rider); if (r.root.parent === spot) spot.remove(r.root); w.scene.remove(spot); r.wear(look); })().catch(x => { RS.delete(k); throw x; })); return RS.get(k); }
const WS = new Map();
function readyWorld(st, lk) { const k = wkey(st, lk), have = worlds.get(k); if (have && WS.has(k)) return WS.get(k); const p = (async () => { await (st === 'rodeo' ? Promise.all([horseReady(), rangeReady(lk)]) : clubReady()); await peopleReady; const w = getWorld(st, lk); trim(w); await idle(6); await targeted(() => renderer.compileAsync(w.scene, cam)); lightWorld(w); await idle(6); return w; })(); WS.set(k, p); p.catch(() => WS.delete(k)); return p; }
let warming = 0;
async function warm() {   // while the menu is up: first the other two riders, then the other stage, then the other look for the stage that was picked
  if (warming || MANUAL || q.get('nowarm')) return; warming = 1; const menu = () => ui === 'menu', key = () => stageName + look + who;
  try { for (const nm of RIDERS) if (nm !== who && menu()) await readyRider(nm, world);
    window.__ready = 'riders'; pack('sound', false).catch(() => {});
    const st2 = stageName === 'club' ? 'rodeo' : 'club', lk2 = look === 'bayonetta' ? 'frazetta' : 'bayonetta', order = menuStep < 4 ? [[st2, look], [stageName, lk2]] : [[stageName, look], [stageName, lk2]];
    for (const [st, lk] of order) { const k0 = key(); if (!menu()) break; const w = await readyWorld(st, lk); if (!w.done && menu() && world !== w) { w.done = await firstDraws(w, w.scene, () => menu() && world !== w); } if (menu() && w !== world) await readyRider(who, w); if (key() !== k0) break; }
    window.__ready = 'all'; } catch (x) { console.warn(x); } warming = 0; }
let world = null;
function buildWorld() {
  const w = getWorld(stageName, look), fresh = w !== world; world = w; trim(w);
  ({ scene, L, stageObj, mech, bull, mount } = w); window.__puffs = w.puffs;
  const r = getRider(who); if (rider && rider !== r && rider.root.parent) rider.root.parent.remove(rider.root); rider = r; if (r.lk !== look) { r.wear(look); r.lk = look; }
  RS.set(who + '|' + w.st + '|' + w.lk, Promise.resolve()); putBack(w.home); putBack(r.home); if (r.root.parent !== mount) mount.add(r.root);
  document.body.classList.remove('thrown'); { const r0 = rider; setTimeout(() => r0.hull(), 500); }   // worked out ahead, so the throw itself never waits
  rider.reset(); for (const u of w.puffs) u.sp.visible = false;
  renderer.toneMappingExposure = stageObj.exposure ?? 1;
  setRim(look, stageName, stageObj.sunDir);
  setCam(); if (w.mech) w.mech.update(); if (!w.env) lightWorld(w);
  if (fresh) { post.use(scene, w.Lp); post.focus(!LITE && stageName !== 'rodeo'); if (post.bokeh.uniforms) post.bokeh.uniforms.focus.value = stageName === 'rodeo' ? (L.focus || 6) : 5.4; }
  S = newState();
  syncSegs();
  $('stamWrap').style.display = mode === 'bull' && ui === 'play' ? 'block' : 'none';
  $('gripWrap').style.display = mode === 'bull' && ui === 'play' ? 'block' : 'none';
  $('barLbl').style.display = mode === 'bull' && ui === 'play' ? 'block' : 'none';
  $('puck').style.display = mode === 'ride' && ui === 'play' ? 'block' : 'none'; $('buckBtn').style.display = mode === 'bull' && ui === 'play' ? 'flex' : 'none'; $('cue').className = '';
  $('barLbl').textContent = say('His grip', 'Her grip'); $('tip').textContent = mode === 'bull' ? say('Drag to spin him. Buck when he dips.', 'Drag to spin her. Buck when she dips.') : 'Lean where the arrow points';
  banner('', ''); updHud();
}
function setCam() { if (!cam) cam = new THREE.PerspectiveCamera(50, 1, .1, 3000); cam.aspect = W / H; cam.fov = H > W ? 54 : 38; cam.updateProjectionMatrix(); const px = renderer.getPixelRatio(); if (!post) post = makePost(renderer, new THREE.Scene(), cam, Math.round(W * px), Math.round(H * px), LITE); }
let lifted = ''; function lift(on, z = 0) { const land = W > H, x = on && land ? -.17 * (1 - z) : 0, y = on ? (land ? .10 * z : .17 * (1 - z) + .13 * z) : 0, k = x.toFixed(3) + y.toFixed(3) + W + H; if (k === lifted) return; lifted = k; if (x || y) cam.setViewOffset(W, H, x * W, y * H, W, H); else cam.clearViewOffset(); }
function banner(big, small) { if (big) $('banner').style.fontSize = fitted(big, W * (document.body.classList.contains('thrown') && W > H ? .5 : .88), Math.min(W * .13, 84)) + 'px'; $('banner').textContent = big; $('banner').classList.toggle('show', !!big); $('sub').textContent = small; $('sub').classList.toggle('show', !!small); }

// ---------- sound ----------
let AC = null, master = null, crowdG = null, sndOn = true, musicG = null, musicT0 = 0;
const BPM = 125, MUSIC_VOL = .42;   // Yeeha: 4 bars = 15.36s = 32 beats at 125
let biteBuf = null;
function sBite() { if (!AC || !biteBuf) return; window.__bitePlays = (window.__bitePlays || 0) + 1; const t = AC.currentTime + .03, s = AC.createBufferSource(), g = AC.createGain(); s.buffer = biteBuf; g.gain.value = 1; s.connect(g); g.connect(master); s.start(t);
  if (musicG) { musicG.gain.cancelScheduledValues(AC.currentTime); musicG.gain.setTargetAtTime(.12, AC.currentTime, .05); musicG.gain.setTargetAtTime(MUSIC_VOL, t + biteBuf.duration, .35); } }
function musicBeat() { return AC ? (AC.currentTime - musicT0) * (BPM / 60) : performance.now() / 1000 * (BPM / 60); }
// original yeehaw-trap loop, synthesized from scratch (no samples, no copyrighted audio)
function renderMusic(ctx) {
  const sr = ctx.sampleRate, spb = 60 / BPM, stepT = spb / 4, bars = 4;
  const len = Math.round(bars * 4 * spb * sr), buf = ctx.createBuffer(2, len, sr);
  const Lc = buf.getChannelData(0), Rc = buf.getChannelData(1);
  const mix = (t, s, pan, g) => { const o = Math.round(t * sr); for (let j = 0; j < s.length; j++) { const k = o + j; if (k < len) { const v = s[j] * g; Lc[k] += v * (1 - pan); Rc[k] += v * pan; } } };
  const kick = () => { const n = Math.round(.3 * sr), s = new Float32Array(n); let p = 0; for (let j = 0; j < n; j++) { const t = j / sr, f = 150 * Math.exp(-t * 16) + 42; p += 6.283 * f / sr; s[j] = Math.tanh(Math.sin(p) * 2.4) * Math.exp(-t * 7); } return s; };
  const hat = (open) => { const n = Math.round((open ? .16 : .05) * sr), s = new Float32Array(n); let pr = 0; for (let j = 0; j < n; j++) { const w = Math.random() * 2 - 1; s[j] = (w - pr) * Math.exp(-j / sr * (open ? 26 : 95)); pr = w; } return s; };
  const clap = () => { const n = Math.round(.22 * sr), s = new Float32Array(n); let lp = 0; for (let j = 0; j < n; j++) { const t = j / sr; const rt = (t < .01 || (t > .014 && t < .024) || t > .028) ? 1 : .25; lp = lp * .72 + (Math.random() * 2 - 1) * .28; s[j] = lp * rt * Math.exp(-t * 17); } return s; };
  const bass = (f, dur) => { const n = Math.round(dur * sr), s = new Float32Array(n); let p = 0; for (let j = 0; j < n; j++) { const t = j / sr; p += 6.283 * (f * (1 + .25 * Math.exp(-t * 30))) / sr; s[j] = Math.tanh(Math.sin(p) * 1.8) * Math.exp(-t * 3.2); } return s; };
  const pluck = (f, dur) => { const n = Math.round(dur * sr), N = Math.max(2, Math.round(sr / f)), d = new Float32Array(N), s = new Float32Array(n); for (let j = 0; j < N; j++) d[j] = Math.random() * 2 - 1; let ix = 0; for (let j = 0; j < n; j++) { const c = d[ix], nx = d[(ix + 1) % N]; d[ix] = .5 * (c + nx) * .995; s[j] = c * Math.exp(-j / sr * 2.0); ix = (ix + 1) % N; } return s; };
  const A3 = 220, C4 = 261.63, D4 = 293.66, E4 = 329.63, G4 = 392, A4 = 440, G3 = 196, B3 = 246.94, C5 = 523.25;
  const lead = [
    [[0, A3], [2, C4], [4, E4], [6, A4], [8, G4], [10, E4], [12, C4], [14, E4]],
    [[0, A3], [2, E4], [3, G4], [4, A4], [6, G4], [8, E4], [10, C4], [12, A3], [14, G3]],
    [[0, C4], [2, E4], [4, G4], [6, C5], [8, A4], [10, G4], [12, E4], [14, D4]],
    [[0, G3], [2, B3], [4, D4], [6, G4], [8, A4], [10, G4], [12, E4], [13, D4], [14, B3]]];
  const roots = [[55, [0, 10]], [55, [0, 6, 10]], [65.41, [0, 10]], [49, [0, 8, 11]]];
  for (let bar = 0; bar < bars; bar++) {
    const b0 = bar * 4 * spb;
    for (const st of (bar === 3 ? [0, 6, 10, 13] : [0, 6, 10])) mix(b0 + st * stepT, kick(), .5, .8);
    mix(b0 + 8 * stepT, clap(), .44, .4);
    for (let st = 0; st < 16; st++) { if (st === 14) mix(b0 + st * stepT, hat(true), .62, .2); else mix(b0 + st * stepT, hat(false), .62, st % 2 ? .14 : .22); }
    if (bar === 1 || bar === 3) { mix(b0 + 12.5 * stepT, hat(false), .66, .14); mix(b0 + 13.5 * stepT, hat(false), .58, .14); }
    for (const [f, sts] of [roots[bar]]) for (const st of sts) mix(b0 + st * stepT, bass(f, .42), .5, .55);
    for (const [st, f] of lead[bar]) mix(b0 + st * stepT, pluck(f, .5), .58, .5);
  }
  let pk = 0; for (let j = 0; j < len; j++) { const a = Math.max(Math.abs(Lc[j]), Math.abs(Rc[j])); if (a > pk) pk = a; }
  if (pk > 1) { const g = .98 / pk; for (let j = 0; j < len; j++) { Lc[j] *= g; Rc[j] *= g; } }
  return buf;
}
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = sndOn ? .8 : 0; master.connect(AC.destination);
  const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  let v = 0; for (let i = 0; i < len; i++) { v = v * .985 + (Math.random() - .5) * .12; d[i] = v; }
  const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
  const bp = AC.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 420; bp.Q.value = .3;
  crowdG = AC.createGain(); crowdG.gain.value = .028;
  src.connect(bp); bp.connect(crowdG); crowdG.connect(master); src.start();
  musicG = AC.createGain(); musicG.gain.value = MUSIC_VOL; musicG.connect(master);
  const part = (p, [at, n]) => p.bin.slice(p.at + at, p.at + at + n);
  const synthFallback = () => { try { const mb = renderMusic(AC); const ms = AC.createBufferSource(); ms.buffer = mb; ms.loop = true; ms.connect(musicG); ms.start(); musicT0 = AC.currentTime; window.__music = { src: 'synth' }; } catch (e) { window.__music = { err: String(e) }; } };
  const snd = pack('sound', false);
  snd.then(p => AC.decodeAudioData(part(p, p.meta.loop))).then(async buf => { const { pre: LOOP_PRE, len: LOOP_LEN, delta: HIT_DELTA } = (await snd).meta;
    // anchor on the downbeat hit right after "biscuit" (decoders differ on AAC lead-in), then loop exactly 4 bars
    const d = buf.getChannelData(0), sr = buf.sampleRate; let pk = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v; }
    let hit = -1; for (let i = Math.round(.25 * sr), e = Math.min(d.length, Math.round(.75 * sr)); i < e; i++) if (Math.abs(d[i]) > pk * .5) { hit = i; break; }
    const ls = hit >= 0 ? hit / sr - HIT_DELTA : LOOP_PRE, le = ls + LOOP_LEN;
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = ls; src.loopEnd = le; src.connect(musicG);
    const t0 = AC.currentTime + .05; src.start(t0, ls); musicT0 = t0;
    window.__music = { src: 'yeeha', loopStart: +ls.toFixed(4), loopEnd: +le.toFixed(4), dur: +buf.duration.toFixed(3), sr };
  }).catch(synthFallback);
  loadCalls();
  snd.then(p => AC.decodeAudioData(part(p, p.meta.bite))).then(b => { biteBuf = b; window.__biteDur = +b.duration.toFixed(3); }).catch(() => {});
}
function sBurst(dur, freq, gain, type) {
  if (!AC) return; const t0 = AC.currentTime;
  const n = Math.floor(AC.sampleRate * dur), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AC.createBufferSource(); s.buffer = b;
  const f = AC.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(freq, t0);
  const gn = AC.createGain(); gn.gain.setValueAtTime(gain, t0); gn.gain.exponentialRampToValueAtTime(.001, t0 + dur);
  s.connect(f); f.connect(gn); gn.connect(master); s.start();
}
function sClick(heavy) { if (!AC) return; const t0 = AC.currentTime;
  const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(heavy ? 118 : 165, t0); o.frequency.exponentialRampToValueAtTime(heavy ? 52 : 78, t0 + .09);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(heavy ? .32 : .2, t0 + .004); g.gain.exponentialRampToValueAtTime(.0008, t0 + .15);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + .17);
  const n = AC.createBufferSource(), len = Math.round(AC.sampleRate * .012), b = AC.createBuffer(1, len, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  n.buffer = b; const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600; const g2 = AC.createGain(); g2.gain.value = heavy ? .07 : .05;
  n.connect(hp); hp.connect(g2); g2.connect(master); n.start(t0); }
let hapEl = null;
function haptic() {
  try { if (navigator.vibrate) { navigator.vibrate(12); return; } } catch (e) {}
  try { if (!hapEl) { hapEl = document.createElement('label'); hapEl.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
      const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); hapEl.appendChild(i); document.body.appendChild(hapEl); }
    hapEl.click(); } catch (e) {} }
const PRESS_SEL = '#playBtn,#againBtn,#buckBtn,#trickBtn,.seg,#gearBtn,#sheetClose';
document.addEventListener('pointerdown', e => { const el = e.target.closest && e.target.closest(PRESS_SEL); if (!el) return;
  initAudio(); el.classList.remove('springback'); el.classList.add('pressed');
  sClick(el.id === 'buckBtn' || el.id === 'trickBtn' || el.id === 'playBtn' || el.id === 'againBtn'); haptic(); }, true);
const pressRelease = () => { document.querySelectorAll('.pressed').forEach(el => { el.classList.remove('pressed'); el.classList.add('springback'); setTimeout(() => el.classList.remove('springback'), 440); }); };
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, pressRelease, true));
function sThud(big) { if (!AC) return; sBurst(.1, 140, big ? .28 : .12); const t0 = AC.currentTime, o = AC.createOscillator(), gn = AC.createGain();
  o.frequency.setValueAtTime(big ? 85 : 70, t0); o.frequency.exponentialRampToValueAtTime(40, t0 + .12);
  gn.gain.setValueAtTime(big ? .26 : .13, t0); gn.gain.exponentialRampToValueAtTime(.001, t0 + .14);
  o.connect(gn); gn.connect(master); o.start(); o.stop(t0 + .2); }
function sWhoosh() { if (!AC) return; const t0 = AC.currentTime;
  const n = Math.floor(AC.sampleRate * .32), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const s = AC.createBufferSource(); s.buffer = b;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(350, t0); f.frequency.exponentialRampToValueAtTime(1500, t0 + .3);
  const gn = AC.createGain(); gn.gain.value = .1; s.connect(f); f.connect(gn); gn.connect(master); s.start(); }
function sSting() { if (!AC) return; const t0 = AC.currentTime;
  for (const [fr, dt2] of [[440, 0], [554, .06], [659, .12]]) { const o = AC.createOscillator(), gn = AC.createGain();
    o.type = 'triangle'; o.frequency.value = fr;
    gn.gain.setValueAtTime(.0001, t0 + dt2); gn.gain.exponentialRampToValueAtTime(.11, t0 + dt2 + .03); gn.gain.exponentialRampToValueAtTime(.001, t0 + dt2 + .55);
    o.connect(gn); gn.connect(master); o.start(t0 + dt2); o.stop(t0 + dt2 + .7); }
  sCheer(.9); }
function sCheer(amt) { if (!AC || !crowdG) return; const t0 = AC.currentTime;
  crowdG.gain.cancelScheduledValues(t0); crowdG.gain.setValueAtTime(crowdG.gain.value, t0);
  crowdG.gain.linearRampToValueAtTime(.028 + .16 * (amt || .6), t0 + .25); crowdG.gain.linearRampToValueAtTime(.028, t0 + 1.6); }
// ---------- input ----------
const lean = { x: 0, z: 0 }, tgt = { x: 0, z: 0 }, keys = {};
addEventListener('keydown', e => { initAudio(); keys[e.key] = 1; if (e.key === ' ' && ui === 'play' && !S.over && mode === 'bull') doBuck(); if ((e.key === ' ' || e.key === 't') && ui === 'play' && mode === 'ride') doTrick(); });
addEventListener('keyup', e => { keys[e.key] = 0; });
let touchO = null, touchT = 0, touchId = null, latchUntil = 0, lastM = null, latchMove = null;
const DRAG_FULL = 46, DEAD = 6;            // px for full lean; small wobble at touch-down is ignored
const HAS_TOUCH = 'ontouchstart' in window, DBG = q.get('debug') === '1';
const axis = d => { const a = Math.abs(d) - DEAD; return a <= 0 ? 0 : Math.sign(d) * Math.min(1, a / (DRAG_FULL - DEAD)); };
const IN = { start: 0, move: 0, end: 0, cancel: 0, taken: 0, lost: 0, ui: 0, held: 0 };   // what the game actually received
// ---- swipe trail: draws every finger movement the game receives ----
const trailC = document.createElement('canvas'); trailC.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
document.body.insertBefore(trailC, hud); const tctx = trailC.getContext('2d'); let trail = [], flashes = [];
function sizeTrail() { const r = Math.min(2, devicePixelRatio || 1); trailC.width = innerWidth * r; trailC.height = innerHeight * r; tctx.setTransform(r, 0, 0, r, 0, 0); }
sizeTrail(); addEventListener('resize', sizeTrail);
function drawTrail() { const now = performance.now(); tctx.clearRect(0, 0, innerWidth, innerHeight);
  trail = trail.filter(p => now - p.t < 520); tctx.lineCap = 'round'; tctx.lineJoin = 'round';
  for (let i = 1; i < trail.length; i++) { const p = trail[i], o = trail[i - 1]; if (p.s !== o.s) continue; const k = 1 - (now - p.t) / 520;
    tctx.strokeStyle = `rgba(226,198,154,${.38 * k})`; tctx.lineWidth = 8 + 20 * (1 - k * .6);
    tctx.beginPath(); tctx.moveTo(o.x, o.y); tctx.lineTo(p.x, p.y); tctx.stroke(); }
  flashes = flashes.filter(f => now - f.t < 560);
  for (const f of flashes) { const k = 1 - (now - f.t) / 560; tctx.save(); tctx.translate(f.x, f.y); tctx.rotate(f.a); tctx.globalAlpha = k;
    tctx.fillStyle = 'rgba(232,208,168,.55)'; for (let i = 0; i < 7; i++) { const a = (i - 3) * .32, d = 14 + 34 * (1 - k); tctx.beginPath(); tctx.arc(Math.cos(a) * d, Math.sin(a) * d, 3 + 9 * (1 - k) * (.6 + .4 * Math.sin(i * 9)), 0, 7); tctx.fill(); } tctx.restore(); }
  tctx.shadowBlur = 0;
  if (DBG && ui !== 'menu') { tctx.fillStyle = 'rgba(0,0,0,.6)'; tctx.fillRect(8, innerHeight * .62, 190, 136); tctx.fillStyle = '#fff'; tctx.font = '13px monospace';
    ['down ' + IN.start, 'moves ' + IN.move, 'lifts ' + IN.end, 'cancels ' + IN.cancel, 'swipes taken ' + IN.taken, 'swipes lost ' + IN.lost, 'held drags ' + IN.held, 'button taps ' + IN.ui].forEach((s, i) => tctx.fillText(s, 16, innerHeight * .62 + 18 + i * 16)); } }
let strokeN = 0;
function beginInput(id, x, y, target) { if (target && target.closest && target.closest('#menu,#sheet,#overCard,#gearBtn,#buckBtn,#trickBtn')) return false; if (ui !== 'play' || S.over || paused) return false;
  touchId = id; touchO = [x, y]; lastM = [x, y]; touchT = performance.now(); latchUntil = 0; latchMove = null; strokeN++; trail.push({ x, y, t: touchT, s: strokeN }); return true; }
function moveInput(x, y) { if (!touchO) return; lastM = [x, y]; tgt.z = axis(x - touchO[0]); tgt.x = axis(y - touchO[1]); trail.push({ x, y, t: performance.now(), s: strokeN }); }
function endInput(x, y, up) {
  if (touchO) { if (x == null) [x, y] = lastM || touchO;
    const dx = x - touchO[0], dy = y - touchO[1], dist = Math.hypot(dx, dy), dtT = performance.now() - touchT;
    if (mode === 'bull' && !S.over && up && dtT < 220 && dist < 14) doBuck();
    else if (mode === 'ride' && S.trickReady && up && dtT < 300 && dist < 16) doTrick();
    else if (dist > 16 && dtT < 900) {     // swipe: hold that lean until the move it answered resolves
      if (mode === 'ride') { if (Math.abs(dx) > Math.abs(dy)) { tgt.z = Math.sign(dx); tgt.x = 0; } else { tgt.x = Math.sign(dy); tgt.z = 0; } }
      latchUntil = performance.now() + 520; latchMove = S.move || null; IN.taken++;
      flashes.push({ x, y, t: performance.now(), a: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : Math.PI) : (dy > 0 ? Math.PI / 2 : -Math.PI / 2) });
    } else if (dist <= 16 && !(mode === 'bull' && up)) IN.lost++; else if (dist > 16) IN.held++; }
  touchO = null; touchId = null; lastM = null;
  if (performance.now() >= latchUntil) { tgt.x = tgt.z = 0; } }
if (HAS_TOUCH) {   // iPhone: raw touch events still carry the finger's position even when the browser cancels the touch
  addEventListener('touchstart', e => { initAudio(); IN.start++;
    if (touchId !== null && ![...e.touches].some(t => t.identifier === touchId)) { touchO = null; touchId = null; }   // stale finger: let the new one drive
    if (touchId !== null) return; const t = e.changedTouches[0]; if (t && !beginInput(t.identifier, t.clientX, t.clientY, e.target)) IN.ui++; }, { passive: true });
  addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === touchId) { IN.move++; moveInput(t.clientX, t.clientY); }
    if (!e.target.closest || !e.target.closest('#sheet')) e.preventDefault(); }, { passive: false });
  addEventListener('touchend', e => { IN.end++; for (const t of e.changedTouches) if (t.identifier === touchId) endInput(t.clientX, t.clientY, true); });
  addEventListener('touchcancel', e => { IN.cancel++; for (const t of e.changedTouches) if (t.identifier === touchId) endInput(t.clientX, t.clientY, false); });
} else {           // mouse / pen
  addEventListener('pointerdown', e => { initAudio(); if (touchId !== null) return; beginInput(e.pointerId, e.clientX, e.clientY, e.target); });
  addEventListener('pointermove', e => { if (e.pointerId === touchId) moveInput(e.clientX, e.clientY); });
  addEventListener('pointerup', e => { if (e.pointerId === touchId) endInput(e.clientX, e.clientY, true); });
  addEventListener('pointercancel', e => { if (e.pointerId === touchId) endInput(null, null, false); });
}
function restart() { buildWorld(); }
let paused = false;
function setUi(u) {
  ui = u; if (u !== 'menu') lift(0); requestAnimationFrame(() => trimPaper(hud));
  $('menu').classList.toggle('show', u === 'menu');
  $('overCard').classList.toggle('show', u === 'over');
  const inGame = (u === 'play' || u === 'count' || u === 'over');
  $('topbar').style.visibility = inGame ? 'visible' : 'hidden';
  $('tip').style.visibility = u === 'play' ? 'visible' : 'hidden';
  $('best').textContent = S.best > 0 && u !== 'menu' ? 'Best ' + S.best.toFixed(1) + 's' : '';
  if (u === 'menu') showStep(0);
  $('puck').style.display = mode === 'ride' && u === 'play' ? 'block' : 'none';
  $('stamWrap').style.display = mode === 'bull' && u === 'play' ? 'block' : 'none';
  $('gripWrap').style.display = mode === 'bull' && u === 'play' ? 'block' : 'none';
  $('barLbl').style.display = mode === 'bull' && u === 'play' ? 'block' : 'none';
  $('gearBtn').style.display = inGame ? 'flex' : 'none';
  $('buckBtn').style.display = mode === 'bull' && u === 'play' ? 'flex' : 'none';
}
function syncSegs() {
  document.querySelectorAll('.segRow').forEach(row => {
    const k = row.dataset.k; const cur = k === 'mode' ? mode : k === 'stage' ? stageName : k === 'look' ? look : (sndOn ? 'on' : 'off');
    row.querySelectorAll('.seg').forEach(s => { if (s.dataset.v) s.classList.toggle('on', s.dataset.v === cur); });
  });
}
// the arena announcer calls whoever is up. The band drops under him, and a new name cuts off the last one.
let calls = null, calling = null; window.__called = [];
function loadCalls() { if (calls || !AC) return calls; return calls = pack('voice', false).then(async p => { const o = {}; for (const k in p.meta.say) { const [at, n] = p.meta.say[k]; o[k] = await AC.decodeAudioData(p.bin.slice(p.at + at, p.at + at + n)); } return o; }).catch(() => null); }
async function callName(nm) { if (!AC) return; const o = await loadCalls(); if (!o || !o[nm] || who !== nm || ui !== 'menu' || STEPS[menuStep - 1] !== 'who') return; const t = AC.currentTime + .05; if (calling) { try { calling.g.gain.setTargetAtTime(0, t, .03); calling.s.stop(t + .2); } catch (x) {} }
  const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = o[nm]; g.gain.value = 1.15; s.connect(g); g.connect(master); s.start(t); calling = { s, g }; window.__called.push(nm); if (musicG) { musicG.gain.cancelScheduledValues(t); musicG.gain.setTargetAtTime(.10, t, .05); musicG.gain.setTargetAtTime(MUSIC_VOL, t + Math.min(o[nm].duration, 1.4) + .3, .4); } }
const say = (his, hers) => who === 'chad' ? his : hers;
const STEPS = ['mode', 'who', 'stage', 'look']; let menuStep = 0, picking = false, swapping = false;
function whoDots() { document.querySelectorAll('#whoDots i').forEach((d, i) => d.classList.toggle('on', RIDERS[i] === who)); }
async function setWho(step) { if (swapping || ui !== 'menu') return; swapping = true; const nw = RIDERS[(RIDERS.indexOf(who) + step + RIDERS.length) % RIDERS.length], slow = setTimeout(() => $('whoDots').classList.add('wait'), 200);
  try { await readyRider(nw, world); who = nw; buildWorld(); whoDots(); nameTag(who); callName(who); } catch (x) { console.warn(x); } clearTimeout(slow); $('whoDots').classList.remove('wait'); swapping = false; }
function showStep(n) { menuStep = n; picking = false; $('playBtn').style.display = n === 0 ? '' : 'none'; $('menu').classList.toggle('whoStep', STEPS[n - 1] === 'who'); whoDots();
  document.querySelectorAll('#menu .segRow.pick').forEach(r => { r.classList.toggle('cur', n > 0 && r.dataset.k === STEPS[n - 1]); r.querySelectorAll('.seg').forEach(x => x.classList.remove('on')); }); if (STEPS[n - 1] === 'who') { nameTag(who); callName(who); } trimPaper(hud); }
document.querySelectorAll('.segRow .seg').forEach(s => s.addEventListener('click', () => {
  initAudio(); const k = s.parentElement.dataset.k, v = s.dataset.v; if (!k || !v) return;
  if (s.closest('#menu')) { if (picking || ui !== 'menu' || k !== STEPS[menuStep - 1]) return; picking = true; s.classList.add('on');
    if (k === 'mode') mode = v; else if (k === 'stage') stageName = v; else if (k === 'look') look = v;
    setTimeout(() => { if (menuStep < STEPS.length) showStep(menuStep + 1); else startRide(); }, 220); return; }
  if (k === 'mode' && v !== mode) { mode = v; buildWorld(); }
  else if ((k === 'stage' && v !== stageName) || (k === 'look' && v !== look)) { const st = k === 'stage' ? v : stageName, lk = k === 'look' ? v : look; if (starting) return; starting = true;
    readyWorld(st, lk).then(w => readyRider(who, w)).catch(x => console.warn(x)).then(() => { starting = false; stageName = st; look = lk; buildWorld(); syncSegs(); if (ui !== 'menu' && ui !== 'count') setUi(ui); }); return; }
  else if (k === 'snd') { sndOn = v === 'on'; if (master) master.gain.value = sndOn ? .8 : 0; }
  syncSegs(); if (ui !== 'menu' && ui !== 'count') setUi(ui);
}));
let starting = false;
function saddle() { const b = $('boot'); if (!b) return; b.style.display = ''; window.__rope(0); requestAnimationFrame(() => b.classList.remove('gone')); }
async function saddled() { const b = $('boot'); if (!b) return; await window.__roped(); b.classList.add('gone'); setTimeout(() => { if (b.classList.contains('gone')) b.style.display = 'none'; }, 420); }
async function startRide() {
  initAudio(); if (starting) return; starting = true; let up = false; const slow = setTimeout(() => { up = true; saddle(); }, 220);
  try { expect([...(stageName === 'rodeo' ? ['horse', 'range'] : ['club']), 'people', who], p => up && window.__rope(p * .7)); const w = await readyWorld(stageName, look); if (up) window.__rope(.85); await readyRider(who, w); } catch (x) { console.warn(x); } clearTimeout(slow); if (up) await saddled(); starting = false;
  buildWorld(); trickCue(false); setUi('count'); $('sheet').classList.remove('show'); paused = false;
  banner('', mode === 'bull' ? say('Spin him dizzy. Buck when he dips.', 'Spin her dizzy. Buck when she dips.') : 'Lean where the arrow points');
  const seq = ['3', '2', '1', 'Ride!']; let k = 0;
  const tick = () => {
    if (ui !== 'count') return;
    if (k >= seq.length) { $('count').textContent = ''; banner('', ''); setUi('play'); return; }
    const c = $('count'); c.textContent = seq[k]; c.style.fontSize = k < 3 ? '' : fitted(seq[k], W * .86, Math.min(H * .34, 200)) + 'px'; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
    if (k < 3) sThud(false); else { sCheer(.7); sWhoosh(); }
    k++; setTimeout(tick, k === 4 ? 450 : 620);
  };
  tick();
}
$('playBtn').addEventListener('click', () => { initAudio(); showStep(1); });
$('whoPrev').addEventListener('click', e => { e.stopPropagation(); initAudio(); sClick(false); haptic(); setWho(-1); });
$('whoNext').addEventListener('click', e => { e.stopPropagation(); initAudio(); sClick(false); haptic(); setWho(1); });
{ let sx = null, sy = 0; const M_ = $('menu');   // swipe left or right anywhere on the screen to change riders
  M_.addEventListener('touchstart', e => { if (STEPS[menuStep - 1] !== 'who') return; const t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
  M_.addEventListener('touchend', e => { if (sx === null) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { haptic(); setWho(dx < 0 ? 1 : -1); } }, { passive: true }); }
$('againBtn').addEventListener('click', startRide);
$('ovMenu').addEventListener('click', () => { buildWorld(); setUi('menu'); });
$('ovSwap').addEventListener('click', () => { stageName = stageName === 'club' ? 'rodeo' : 'club'; startRide(); });
$('gearBtn').addEventListener('click', () => { initAudio(); const open = !$('sheet').classList.contains('show'); $('sheet').classList.toggle('show', open); paused = open && ui === 'play'; if (open) banner('Paused', ''); else if (!S.over) banner('', ''); syncSegs(); });
$('sheetClose').addEventListener('click', () => { $('sheet').classList.remove('show'); paused = false; if (!S.over) banner('', ''); });
$('buckBtn').addEventListener('pointerdown', e => { e.stopPropagation(); initAudio(); if (ui === 'play' && mode === 'bull' && !paused) doBuck(); });
$('trickBtn').addEventListener('pointerdown', e => { e.stopPropagation(); initAudio(); if (ui === 'play' && mode === 'ride' && !paused) doTrick(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && ui === 'play' && !S.over) { $('sheet').classList.add('show'); paused = true; banner('Paused', ''); syncSegs(); } });

// ---------- sim ----------
const RIDE_TRICKS = [null, [['nohands', 'No hands!', 2.1], ['hatfan', 'Hat fan!', 2.3], ['layback', 'Layback!', 2.1]],
  [['spin', 'Around the world!', 2.4], ['scissor', 'Scissor kick!', 2.3]], [['handstand', 'Handstand!', 3.1], ['flair', 'Flair!', 3.1]]];
const TIER_AT = [0, 3, 6, 10], TIER_BTN = ['', 'Trick', 'Big<br>trick', 'Crazy<br>trick'];
function trickCue(on) { const tb = $('trickBtn'), tier = S.earned || 0; tb.innerHTML = RIBBON + '<span>' + (TIER_BTN[tier] || 'Trick') + '</span>'; tb.className = on && mode === 'ride' ? 'slab show t' + tier : 'slab'; $('buckBtn').classList.toggle('hot', !!(on && mode === 'bull')); $('buckT').textContent = on && mode === 'bull' ? 'Trick' : 'Buck'; }
function trickUnlock(tier) { tier = tier || 1; if (S.over || (S.trickReady && (S.earned || 0) >= tier)) return; S.trickReady = true; S.earned = Math.max(S.earned || 0, tier); trickCue(true); sThud(false); haptic(); }
function leanResult(good) {   // a good lean grows the streak; the streak earns bigger tricks; a miss only resets the streak
  if (!good) { S.streak = 0; return; } S.streak++; for (let t = 3; t >= 1; t--) if (S.streak >= TIER_AT[t]) { if (t > (S.earned || 0)) trickUnlock(t); break; } }
function startTrick(n, name, dur) {
  S.trickReady = false; S.trick = { n, t: 0, dur }; S.lastTrick = n; S.tricks++; S.hype = 1.25; trickCue(false);
  sCheer(1); sWhoosh(); haptic(); S.got = S.trickTier || 1; const me = S.trick; banner(name, mode === 'ride' ? '+' + S.got.toFixed(1) + 's' : ''); setTimeout(() => { if (!S.over && (!S.trick || S.trick === me)) banner('', ''); }, mode === 'ride' ? dur * 1000 + 350 : 1300); }
const BUCK_PTS = .5;   // every buck ridden out while a trick is on
function trickBuck() { S.bonus += BUCK_PTS; S.got = (S.got || 0) + BUCK_PTS; const e = $('sub'); e.textContent = '+' + S.got.toFixed(1) + 's'; e.classList.add('show', 'pop'); setTimeout(() => e.classList.remove('pop'), 180); haptic(); }
function doTrick() {   // rider: she can't fall while she's doing a trick she earned
  if (mode !== 'ride' || !S.trickReady || S.trick || S.over) return;
  const tier = S.earned || 1, pool = RIDE_TRICKS[tier].filter(t => t[0] !== S.lastTrick), [n, nm, dur] = pool[(Math.random() * pool.length) | 0], name = n === 'hatfan' && who === 'theda' ? 'On air!' : nm;   // she has a microphone, not a hat
  if (S.move) { S.move.free = true; $('cue').className = ''; } S.nextMove = Math.min(S.nextMove, .10);   // the animal does not stop for a trick: it goes right on bucking
  S.streak = 0; S.earned = 0; S.bonus += tier; S.trickTier = tier; S.trickPool = RIDE_TRICKS[tier]; startTrick(n, name, dur); }
const ez = t => t * t * (3 - 2 * t), TPv = new THREE.Vector3(), TPq = new THREE.Quaternion(), TPe = new THREE.Euler(), TPw = new THREE.Quaternion(), TPu = new THREE.Quaternion(), TPt = new THREE.Vector3();
function trickBody(n, k, u) {   // runs after the lean is set on the rider's root
  const R = rider.root, B = R.userData.base || (R.userData.base = R.position.clone()); R.position.copy(B); R.rotation.y = 0;
  if (!n || mode !== 'ride') return;
  if (n === 'spin') { R.rotation.y = Math.PI * 2 * ez(Math.min(1, Math.max(0, (u - .08) / .84))); R.position.y += .07 * Math.sin(Math.PI * u); }
  else if (n === 'layback') { R.rotation.x -= .34 * ez(k); }
  else if (n === 'scissor') { R.position.y += .10 * k; R.rotation.x -= .35 * k; }
  else if (n === 'handstand' || n === 'flair') {   // up on the hands: shoulders straight over the handle, arms locked, feet in the air
    const e = ez(k), sc = R.scale.x, one = who !== 'chad', sh = rider.shoulder, th = (n === 'handstand' ? Math.PI * .985 : Math.PI * .54) * e, yaw = n === 'flair' ? Math.PI * 4 * ez(Math.min(1, Math.max(0, (u - .16) / .66))) : 0;
    TPq.setFromEuler(TPe.set(th, yaw, 0, 'YXZ')); const keep = TPw.copy(R.quaternion); R.quaternion.copy(TPq); const lean = 1 - .75 * e; R.quaternion.multiply(TPu.identity().slerp(keep, lean));
    const P = TPv.set(one ? sh.x : 0, sh.y, sh.z).multiplyScalar(sc).applyQuaternion(R.quaternion), T = TPt.set(one ? (n === 'handstand' ? .045 : 0) : 0, BAR.y + rider.arm * sc * .975 + (n === 'flair' ? .035 : .055), BAR.z).sub(P); R.position.lerp(T, e); R.position.y += .10 * Math.sin(Math.PI * Math.min(1, k)) * (1 - e); }
}
function trickEnv(tr) { const u = tr.t / tr.dur; return Math.max(0, Math.min(1, u / .22, (1 - u) / .3)); }
function doBuck() {
  if (S.cool > 0 || S.stam < .25 || S.over) return;
  if (S.trickReady) {   // the beast's trick: big spin on the club bull, rear up on the stallion; tears her grip
    S.cool = .9; S.stam = Math.max(0, S.stam - .3); S.bstreak = 0; S.spinM = 0;
    startTrick(stageName === 'club' ? 'spin' : 'rear', stageName === 'club' ? 'Big spin!' : 'Rear up!', 1.2);
    S.pv -= 9; S.shake = Math.max(S.shake, .8);
    S.herGrip = S.herGrip - .3 <= .05 ? 0 : S.herGrip - .3;
    const c = $('cue'); $('cueT').textContent = 'Huge!'; c.className = 'show good'; setTimeout(() => { if (mode === 'bull' && !S.over && !S.cueHot) $('cue').className = ''; }, 600);
    if (S.herGrip <= 0) throwRider(); return; }
  S.cool = .45; S.stam = Math.max(0, S.stam - .24); sWhoosh();
  S.pv += 7.5 + 2 * Math.random();
  const apex = Math.min(1, Math.max(0, -S.pitch) * 3.2);   // buck while she's pitched forward = big hit
  const drain = (.09 + .16 * apex) * (1 + .6 * (S.spinM || 0));
  const whipped = (S.spinM || 0) > .6; S.spinM *= .25;
  S.herGrip = S.herGrip - drain <= .05 ? 0 : S.herGrip - drain;
  S.cueHot = false;
  const c = $('cue'); $('cueT').textContent = whipped && apex > .3 ? 'Big hit!' : apex > .4 ? 'Good hit!' : 'Weak buck';
  c.className = 'show ' + (drain > .13 ? 'good' : 'bad');
  if (drain > .13) { if (++S.bstreak >= 3) trickUnlock(1); } else S.bstreak = 0;
  setTimeout(() => { if (mode === 'bull' && !S.over && !S.cueHot) $('cue').className = ''; }, 430);
  if (S.herGrip <= 0) throwRider();
}
function step(dt) {
  if (S.over) return; S.t += dt;
  if (S.trick) { S.trick.t += dt; if (S.trick.t >= S.trick.dur) { S.trick = null; if (mode === 'ride' && !S.move) S.nextMove = Math.max(S.nextMove, .95); } }   // a moment to find the seat again
  const tE = window.__trickPose ? window.__trickPose.k : S.trick ? trickEnv(S.trick) : 0, tN = window.__trickPose ? window.__trickPose.n : S.trick ? S.trick.n : '';
  const latched = (latchMove && S.move === latchMove) || performance.now() < latchUntil;
  if (latchMove && S.move !== latchMove) latchMove = null;
  if (!touchO && !latched) { tgt.x = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0); tgt.z = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0); }
  if (window.__auto) { if (mode === 'ride' && S.move) { tgt.x = S.move.mf; tgt.z = -S.move.mx; } else if (mode === 'ride') { tgt.x = tgt.z = 0; } else { tgt.x = Math.max(-1, Math.min(1, S.pitch / .5)); tgt.z = Math.max(-1, Math.min(1, S.roll / .4)); } }
  lean.x += (tgt.x - lean.x) * Math.min(1, dt * 17); lean.z += (tgt.z - lean.z) * Math.min(1, dt * 17);
  const T = S.t; let pitch, roll, I;
  if (mode === 'bull') {
    S.cool = Math.max(0, S.cool - dt); S.stam = Math.min(1, S.stam + dt * .16); I = .55;
    S.pv += (-S.pitch * 20 - S.pv * 1.6) * dt; S.pitch += S.pv * dt;
    pitch = S.pitch + (tN === 'rear' ? -.78 * tE : 0); roll = .12 * Math.sin(2.6 * T) + S.pitch * .22 * Math.sin(1.7 * T);
    if (tN === 'spin') S.yaw += dt * 9.5 * tE;
    S.rv = 0; S.roll = roll;
    S.yaw += dt * lean.z * (stageName === 'club' ? 2.6 : 0);
    S.spinM = Math.max(0, Math.min(1, S.spinM + (Math.abs(lean.z) > .5 ? dt * .7 : -dt * .9)));
    const hot = S.cool <= 0 && S.stam >= .25 && -S.pitch > .1;
    if (hot !== S.cueHot) { S.cueHot = hot; const c = $('cue'); if (hot) { $('cueT').textContent = 'Buck now!'; c.className = 'show good dD'; } else { c.className = ''; } }
    const bb = $('buckBtn'); bb.classList.toggle('hot', hot); bb.classList.toggle('whip', S.spinM > .6);
    const dim = (S.cool > 0 || S.stam < .25) ? '.45' : '1'; if (bb.style.opacity !== dim) bb.style.opacity = dim;
    // she recovers slowly while the bull rests
    S.herGrip = Math.min(1, S.herGrip + dt * .025);
    if (S.herGrip <= 0) throwRider();
  } else {
    I = S.I = Math.min(1, .3 + S.t * .045);
    const M = S.move, slow = M && M.phase === 'windup' && !M.free ? .45 : 1, dte = dt * slow;
    // pick the next move
    S.nextMove -= dt;
    if (!M && S.nextMove <= 0 && !(S.trick && S.trick.dur - S.trick.t < .30)) {
      const dirs = [{ n: 'fwd', mx: 0, mf: 1, cue: 'Lean back' }, { n: 'back', mx: 0, mf: -1, cue: 'Lean forward' }, { n: 'left', mx: -1, mf: 0, cue: 'Lean right' }, { n: 'right', mx: 1, mf: 0, cue: 'Lean left' }];
      const d = dirs[(Math.random() * 4) | 0];
      const chain = S.chainNext; S.chainNext = false;
      S.move = { ...d, phase: 'windup', p: 0, wT: Math.max(.32, (.72 - S.t * .02)) * (chain ? .6 : 1), aT: .6, imp: 1.2 + Math.min(1.0, S.t * .055) };
      if (S.trick) Object.assign(S.move, { free: true, wT: .24 }); else { $('cueT').textContent = d.cue; $('cue').className = 'show ' + (d.mf === 1 ? 'dD' : d.mf === -1 ? 'dU' : d.mx === -1 ? 'dR' : 'dL'); }
    }
    // run the move
    let mp = 0, mx = 0, mf = 0, coil = 0;
    if (S.move) {
      const m = S.move; m.p += dte;
      if (m.phase === 'windup') { coil = Math.min(1, m.p / m.wT); if (m.p >= m.wT) { m.phase = 'active'; m.p = 0; sWhoosh(); } }
      else if (m.phase === 'active') {
        mp = Math.min(1, m.p / m.aT); mx = m.mx; mf = m.mf;
        // throw shoves the dot; bracing the called way cancels it
        const alignF = mf !== 0 ? Math.max(0, lean.x * mf) : 0;
        const alignX = mx !== 0 ? Math.max(0, -lean.z * mx) : 0;
        const brace = Math.min(1, alignF + alignX); m.best = Math.max(m.best || 0, brace);
        const wrong = (mf !== 0 ? Math.max(0, -lean.x * mf) : 0) + (mx !== 0 ? Math.max(0, lean.z * mx) : 0);
        const k = m.free ? 0 : m.imp * (4.7 * (1 - brace * .93) + 2.3 * wrong);
        S.bvf += mf * k * dt; S.bvx += mx * k * dt;
        const good = brace > .35;
        if (!m.free) { $('cue').classList.toggle('good', good); $('cue').classList.toggle('bad', !good && Math.abs(lean.x) + Math.abs(lean.z) > .4); }
        if (m.p >= m.aT) { m.phase = 'done'; S.move = null; $('cue').className = '';
          if (m.free) trickBuck(); else leanResult((m.best || 0) > .35); S.shake = Math.max(S.shake, .3); dustBurst(bull ? bull.root.position : new THREE.Vector3()); sThud(false);
          const comboP = Math.min(.4, Math.max(0, (S.t - 9) * .045));
          if (S.trick) S.nextMove = .08; else if (m.free) S.nextMove = 1.0; else if (Math.random() < comboP) { S.chainNext = true; S.nextMove = .14; } else { S.nextMove = Math.max(.55, 1.9 - S.t * .06); } }
      }
    }
    // balance dot physics (lean only matters while the move hits)
    S.bvf += (-S.bf * 1.2 - S.bvf * 2.1) * dt;
    S.bvx += (-S.bx * 1.2 - S.bvx * 2.1) * dt;
    S.bf += S.bvf * dt; S.bx += S.bvx * dt;
    if (!S.move) { S.bf *= 1 - dt * .45; S.bx *= 1 - dt * .45; }
    const inTrick = !!S.trick; if (inTrick) { const h = 1 - Math.min(1, dt * 3); S.bf *= h; S.bx *= h; S.bvf *= h; S.bvx *= h; }
    // dramatic bull motion
    const AMP = Math.max(S.trick ? .74 : 0, .42 + .58 * Math.min(1, S.t / 26));   // gentle at first, full fury by the third gear, and never gentle under a trick
    if (S.move && S.move.phase === 'active') coil = Math.max(0, 1 - mp * 2.6) ** 2;
    const swing = Math.sin(Math.PI * mp), cm = S.move ? S.move : null;
    let tp = -coil * .3 * (cm && cm.mf ? cm.mf : 1) + (mf ? -mf * 1.12 * swing : 0), tr = (mx ? -mx * .52 * swing : 0) + coil * .16 * (cm && cm.mx ? cm.mx : 0);
    tp = tp * AMP + .06 * Math.sin(2.1 * T); tr = tr * AMP + .05 * Math.sin(2.7 * T);
    const sk = 1 - Math.exp(-dt * 9); S.sp += (tp - S.sp) * sk; S.sr += (tr - S.sr) * sk; pitch = S.sp; roll = S.sr;
    S.spinV += ((mx ? mx * 4.4 * swing * AMP : 0) - S.spinV) * (1 - Math.exp(-dt * 7));
    S.yaw += S.spinV * dte;
    S.sh += ((mf ? .64 : mx ? .3 : 0) * swing * AMP - S.sh) * sk; S.hop = S.sh; S.coil = coil * AMP;
    S.pv = (pitch - S.pitch) / dt; S.rv = (roll - S.roll) / dt; S.pitch = pitch; S.roll = roll;
    if (!S.trick && Math.hypot(S.bx, S.bf) > 1) fall();
  }
  if (S.over) return;   // thrown: from this moment the fall moves the body, not the ride
  if (mech) { mech.pivot.rotation.set(-.1 + pitch * .7, S.yaw, roll * .6); mech.pivot.position.y = .58 + (S.hop || 0) * .4; mech.update(); }
  if (bull) {
    if (mode === 'bull') S.heading += dt * lean.z * 1.9; else S.heading += dt * (.5 * Math.sin(.5 * T) + .25) + (S.spinV || 0) * dt;
    const sp = (mode === 'bull' ? 2.6 - lean.x * 1.8 : 2.2 + 1.6 * I), r = Math.hypot(S.px, S.pz);
    S.px += Math.sin(S.heading) * sp * dt; S.pz += Math.cos(S.heading) * sp * dt;
    if (r > 17) { S.heading = Math.atan2(-S.px, -S.pz); } // turn back toward center
    bull.root.position.set(S.px, 0, S.pz); bull.root.rotation.y = S.heading;
    bull.body.rotation.x = pitch * (mode === 'ride' ? 1.1 : .55); bull.body.rotation.z = roll * (mode === 'ride' ? .9 : .35);
    bull.body.position.y = Math.max(0, -pitch) * .22 + (S.hop || 0) - (mode === 'ride' ? (S.coil || 0) * .13 : 0);
    const sq = Math.min(1, (S.hop || 0) * 1.5); bull.body.scale.set(1 + .05 * sq, 1 - .09 * sq + .06 * (S.coil || 0), 1 + .05 * sq);
    const trot = T * (6 + 4 * I); gallop(trot, 1, T);
    const tp = Math.floor(trot / Math.PI); if (tp !== S.lastTrot) { S.lastTrot = tp; if (!MANUAL) sBurst(.06, 120, .04); }
  }
  // rider counters the bull
  const vk = 1 - Math.exp(-dt * 8); S.vlx += (lean.x - S.vlx) * vk; S.vlz += (lean.z - S.vlz) * vk;
  const rlx = mode === 'bull' ? Math.max(-1, Math.min(1, pitch * 1.15)) * .5 : (S.vlx * .42 + (S.bf || 0) * .35) * (1 - tE);
  const rlz = mode === 'bull' ? Math.max(-1, Math.min(1, roll * 1.1)) * .45 : (S.vlz * .4 + (S.bx || 0) * .3) * (1 - tE);
  rider.root.rotation.x = -pitch * .5 + rlx;
  rider.root.rotation.z = -roll * .5 + rlz;
  trickBody(tN, tE, window.__trickPose ? (window.__trickPose.u || .5) : S.trick ? S.trick.t / S.trick.dur : 0);
  rider.torso.rotation.y = .22 * Math.sin(2.6 * T) + roll * .45;
  { const hit = Math.min(1, Math.abs(pitch) * 1.3 + Math.abs(roll) * 1.4), risk = mode === 'ride' ? Math.hypot(S.bx || 0, S.bf || 0) : 1 - (S.herGrip ?? 1), grit = Math.min(1, Math.max(0, hit - .3) * 1.5 + Math.max(0, risk - .5) * 1.4); const mv = S.move; rider.update(dt, scene, { show: window.__show, heat: Math.min(1, Math.max(mode === 'bull' ? Math.abs(S.pv) * .22 : mv ? (mv.phase === 'active' ? 1 : .55) : 0, Math.abs(pitch) * 1.5 + Math.abs(roll) * 1.6 - .12, risk * .9)), trick: tN && mode === 'ride' ? { n: tN, k: tE, u: window.__trickPose ? (window.__trickPose.u || .5) : S.trick ? S.trick.t / S.trick.dur : 0 } : null, mood: { smile: Math.max((1 - grit) * (.55 + .4 * (S.hype || 0)), tE * .9), grit: grit * .85 * (1 - tE), yell: tE * .6, brow: .3 * (1 - grit) } }); }
  if (mode === 'ride' && S.t >= 8 && !S.q8) { S.q8 = true; S.hype = 1.2; banner('YEEHA!', 'Qualified ride'); setTimeout(() => { if (!S.over) banner('', ''); }, 1600); }
  if (mode === 'ride') { const gear = 1 + Math.floor(S.t / 9); if (gear > (S.gear || 1)) { S.gear = gear; S.hype = .9; const tb = $('time'); tb.style.transition = 'transform .16s'; tb.style.transform = 'scale(1.32)'; setTimeout(() => { tb.style.transform = ''; }, 180); banner('', 'GEAR ' + gear); setTimeout(() => { if (!S.over && !S.move) banner('', ''); }, 1200); } }
  S.ride = S.t + (mode === 'ride' ? S.bonus : 0);
  puffStep(dt); updHud();
}
// legs, tail and head of the horse; amp 0 = standing
function gallop(trot, amp, T) { const pitch = S.pitch, roll = S.roll, tuck = (S.hop || 0) * 1.6;
  for (const [k, ph] of [['fL', 0], ['hR', 0], ['fR', Math.PI], ['hL', Math.PI]]) {
    const lg = bull.legs[k]; lg.up.rotation.x = amp * Math.sin(trot + ph) * (lg.hind ? -.42 : .50) - pitch * .3 - tuck * (lg.hind ? -.5 : .8);
    lg.lo.rotation.x = Math.max(0, .9 * Math.sin(trot + ph + .9)) * amp * (lg.hind ? -.8 : .8);
  }
  bull.tail.rotation.x = .35 + .42 * Math.sin(4.3 * T) * (.3 + .7 * amp) + (S.hop || 0) * .5; bull.tail.rotation.z = .3 * Math.sin(5.1 * T) + (S.spinV || 0) * .1;
  bull.head.rotation.x = -pitch * .62 + .18 * Math.sin(2 * T) * (.3 + .7 * amp) - (S.coil || 0) * .5; bull.head.rotation.z = .13 * Math.sin(3.1 * T) * (.3 + .7 * amp) + roll * .4; bull.flex(T); }
function throwRider() {
  S.over = true; S.hype = 1.3; sSting(); sBite(); S.bestThrow = S.bestThrow ? Math.min(S.bestThrow, S.ride) : S.ride;
  detachRider(14.5);   // the words land when the body does
  S.say = ['YEEHA!', say('Threw him in ', 'Threw her in ') + S.ride.toFixed(1) + 's']; showOver(S.ride);
}
// what a falling body can land on: the dirt, or the club floor with the padded ring around the bull. r is how thick the body is at that point.
const RING = [.82, .46, .225], MAT = [2.7, .34];   // the padded ring: how far out, how high, how fat. The square mat under it: half its width, its height
function ground(x, z) { if (stageName !== 'club') return 0; const d = Math.hypot(x, z); const fl = Math.max(Math.abs(x), Math.abs(z)) < MAT[0] ? MAT[1] : .004; if (d > 1.05) return fl; const q = Math.abs(d - RING[0]); return q < RING[2] ? RING[1] + Math.sqrt(RING[2] * RING[2] - q * q) : fl; }
const sA = new THREE.Vector3(), sB = new THREE.Vector3(), sQ = new THREE.Quaternion();
function solid(p, r, n) { let hit = false;
  if (S.ft < 1.2) { mount.getWorldPosition(sA); mount.getWorldQuaternion(sQ); const R = stageName === 'club' ? .25 : .27, L = stageName === 'club' ? .5 : .6, dn = stageName === 'club' ? .34 : .36; sB.set(0, 0, 1).applyQuaternion(sQ); sA.addScaledVector(sC.set(0, 1, 0).applyQuaternion(sQ), -dn); sC.copy(p).sub(sA); const t = Math.max(-L, Math.min(L, sC.dot(sB))); sC.addScaledVector(sB, -t); const d = sC.length(); if (d < R + r * .7 && d > 1e-4) { n.copy(sC).divideScalar(d); p.addScaledVector(n, R + r * .7 - d); hit = true; } }   // the animal's back
  if (stageName === 'club') { const d = Math.hypot(p.x, p.z) || 1e-4; if (d < 1.9) { const y = Math.min(p.y, RING[1]), a = d - RING[0], b = p.y - Math.max(0, y), q = Math.hypot(a, b) || 1e-4, w = RING[2] + r; if (q < w) { const k = (w - q) / q; n.set(a * p.x / d, b, a * p.z / d).normalize(); p.x += p.x / d * a * k; p.z += p.z / d * a * k; p.y += b * k; hit = true; } }
    const m = MAT[0], cx = Math.max(-m, Math.min(m, p.x)), cz = Math.max(-m, Math.min(m, p.z)), dx = p.x - cx, dz = p.z - cz; if (dx || dz) { const b = p.y - Math.min(p.y, MAT[1]), q = Math.hypot(dx, b, dz); if (q < r) { const k = (r - q) / (q || 1e-4); n.set(dx, b, dz).normalize(); p.x += dx * k; p.y += b * k; p.z += dz * k; hit = true; } } else if (p.y < MAT[1] + r) { const ax = m - Math.abs(p.x), az = m - Math.abs(p.z), out = Math.min(ax, az); if (out + r < MAT[1] + r - p.y) { if (ax < az) { n.set(Math.sign(p.x), 0, 0); p.x = n.x * (m + r); } else { n.set(0, 0, Math.sign(p.z)); p.z = n.z * (m + r); } } else { p.y = MAT[1] + r; n.set(0, 1, 0); } hit = true; } }   // just inside the edge, the side is the nearer way out
  const y = (stageName === 'club' ? .004 : 0) + r; if (p.y < y) { p.y = y; n.set(0, 1, 0); hit = true; } return hit; }
const sC = new THREE.Vector3(), near = p => p.y < ground(p.x, p.z) + .10 || (stageName === 'club' && Math.max(Math.abs(p.x), Math.abs(p.z)) > MAT[0] - .1 && p.y < MAT[1] + .1);
function detachRider(kick) {
  const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), club = stageName === 'club'; rider.root.getWorldPosition(wp); rider.root.getWorldQuaternion(wq);
  mount.remove(rider.root); rider.root.position.copy(wp); rider.root.quaternion.copy(wq); scene.add(rider.root);
  // off to one side and back, never straight at the camera or under the hooves; in the club toward the side you can see
  const side = Math.sign(S.bx || 0) || (Math.random() < .5 ? -1 : 1), ca = .5 + .25 * Math.sin(S.t * .25), h = club ? .785 + side * (.08 + Math.random() * .20) : S.heading - side * (1.75 + Math.random() * .5), dir = new THREE.Vector3(Math.sin(h), 0, Math.cos(h));
  const vel = dir.clone().multiplyScalar((club ? 1.25 : 2.0) + Math.random() * .3 + (kick ? .15 : 0)); vel.y = 2.5 + Math.random() * .4 + (kick ? .5 : 0); if (!club) vel.addScaledVector(sB.set(Math.sin(S.heading), 0, Math.cos(S.heading)), .9);
  document.body.classList.add('thrown'); S.ft = 0; S.fh = S.heading; S.fca = ca; S.fside = side; S.shake = .7; S.hits = 0; S.fvel = vel; S.legs = 0; S.gait = S.t * 8;
  S.lid = null; S.body = makeFall(rider, { vel, dir, spin: 1.9 + Math.random() * 1.1, solid, near, top: club ? .68 : 0, grip: 10, bounce: club ? .20 : .15, hit: (v, at) => { S.hits++; if (S.hits === 1) { if (S.say) banner(...S.say); S.say = null; sThud(true); dustBurst(at); S.shake = Math.max(S.shake, .5); haptic(); } else if (v > 1.6 && S.hits < 5) { sThud(false); } } });
  const hatN = rider.bones.hat || (rider.hat.visible ? rider.hat : null); S.lid = hatN ? makeHat(hatN, rider.root.scale.x, vel.clone().multiplyScalar(.7).add(sB.set((Math.random() - .5) * 1.2, 1.4, (Math.random() - .5) * 1.2)), { solid, brim: rider.bones.hat ? .15 : .21, crown: .12 }) : null; if (S.lid) S.lid.start(rider.root);
  S.fc = null; camStep(); S.fc = { p: cam.position.clone(), l: null };
}
function showOver(t) {
  $('ovTime').textContent = t.toFixed(1) + 's';
  $('ovLbl').textContent = (mode === 'bull' ? say('Threw him in', 'Threw her in') : 'This ride') + (S.tricks ? '. ' + S.tricks + (S.tricks > 1 ? ' tricks' : ' trick') : ''); $('ovStamp').classList.toggle('show', mode !== 'bull' && S.t >= 8);
  trickCue(false);
  setTimeout(() => { if (S.over && (ui === 'play' || ui === 'over')) setUi('over'); }, 1700);
}
function fall() {
  S.over = true; S.fell = true; S.hype = 1.3; sCheer(.5); sBite(); S.best = Math.max(S.best, S.ride); $('cue').className = '';
  detachRider(0);
  S.say = [S.ride >= 8 ? 'YEEHA!' : 'Bucked off', S.ride >= 8 ? 'Qualified. ' + S.ride.toFixed(1) + 's' : '']; showOver(S.ride);
}
function dustBurst(p) {
  S.puffT = 0;
  for (const u of window.__puffs) { u.sp.visible = true; u.sp.position.copy(p); u.sp.position.y = .25;
    const a = Math.random() * 6.283; const sp2 = .8 + Math.random() * 1.6;
    u.vx = Math.sin(a) * sp2; u.vz = Math.cos(a) * sp2; u.vy = .5 + Math.random() * .9;
    u.sp.scale.set(.5, .35, 1); u.sp.material.opacity = .5; }
}
function puffStep(dt) {
  if (S.puffT < 0) return; S.puffT += dt; const k = S.puffT / 1.1;
  if (k >= 1) { S.puffT = -1; for (const u of window.__puffs) u.sp.visible = false; return; }
  for (const u of window.__puffs) { u.sp.position.x += u.vx * dt; u.sp.position.z += u.vz * dt; u.sp.position.y += u.vy * dt; u.vy -= 1.1 * dt;
    const sc = .5 + 2.1 * k; u.sp.scale.set(sc, sc * .7, 1); u.sp.material.opacity = .5 * (1 - k); }
}
function fallStep(dt) {
  puffStep(dt); S.shake = Math.max(0, S.shake - dt * 1.4); if (!S.body) return; S.ft += dt; const f = S.ft, d = Math.exp(-f * 1.1), ease = 1 - Math.exp(-dt * 6);
  // the animal carries on without its rider: a couple more bucks, then it settles
  S.pitch += (.55 * Math.sin(f * 7.4) * d - S.pitch) * ease; S.roll += (.18 * Math.sin(f * 5.1) * d - S.roll) * ease; S.coil = 0; S.spinV = (S.spinV || 0) * Math.exp(-dt * 1.6);
  if (mech) { S.hop = (S.hop || 0) * Math.exp(-dt * 4); S.yaw += S.spinV * dt; mech.pivot.rotation.set(-.1 * d + S.pitch * .7, S.yaw, S.roll * .6); mech.pivot.position.y = .58 + S.hop * .4; mech.update(); }
  if (bull) { S.hop = (S.hop || 0) + (Math.max(0, Math.sin(f * 7.4 - .9)) * .30 * d - (S.hop || 0)) * ease; const run = Math.min(1, .55 + f * .8) * (1 - Math.min(1, Math.max(0, (f - 2.6) / 2.2))), sp = 4.2 * run, r = Math.hypot(S.px, S.pz);
    let turn = S.fside * .35; if (r > 12) { const want = Math.atan2(-S.px, -S.pz) - S.heading; turn = Math.sin(want) * 1.6 + (Math.cos(want) < -.9 ? 1 : 0); } S.heading += turn * run * dt;
    S.px += Math.sin(S.heading) * sp * dt; S.pz += Math.cos(S.heading) * sp * dt; bull.root.position.set(S.px, 0, S.pz); bull.root.rotation.y = S.heading; bull.body.rotation.x = S.pitch; bull.body.rotation.z = S.roll * .9; bull.body.position.y = Math.max(0, -S.pitch) * .22 + S.hop; bull.body.scale.set(1, 1, 1);
    S.gait += dt * (4 + 7 * run); gallop(S.gait, run, S.t + f); }
  (mech || bull).root.updateMatrixWorld(true);
  S.body.update(dt); if (S.lid) S.lid.update(dt); const g = S.body.landed;
  rider.limp(dt, g < 0 ? { yell: 1, brow: .5 } : g < 1.1 ? { grit: 1 } : { smile: .55, grit: .12 }, ground, g < 0 ? 0 : Math.min(1, g * 1.6));
  // the camera turns to the rider and keeps the whole body above the score card
  const c = S.body.center(sA), port = W < H, D = port ? 4.7 : 4.3; c.y = Math.max(.25, Math.min(c.y, 2)); if (!S.fc.l) S.fc.l = new THREE.Vector3(stageName === 'club' ? 0 : S.px, 1.4, stageName === 'club' ? 0 : S.pz);
  const an = stageName === 'club' ? S.fca - S.fside * .25 : S.fh + Math.PI, goal = sB.set(c.x + Math.sin(an) * D, port ? 2.35 : 2.0, c.z + Math.cos(an) * D), k = Math.min(1, dt * (1.2 + 2.6 * Math.min(1, f * 1.6)));
  if (stageName === 'club') { const q = Math.hypot(goal.x, goal.z); if (q > 5.5) { goal.x *= 5.5 / q; goal.z *= 5.5 / q; } }
  S.fc.p.lerp(goal, k); sC.set(c.x, c.y * .55 - (port ? .42 : .05), c.z); if (!port) { const s = D * Math.tan(cam.fov * Math.PI / 360) * cam.aspect * .30; sC.x += Math.cos(an) * s; sC.z -= Math.sin(an) * s; }   // sideways, the card sits on the right, so the rider goes left
  S.fc.l.lerp(sC, Math.min(1, dt * 5));
}
function updHud() {
  $('time').textContent = S.ride.toFixed(1) + 's';
  const gc = $('gearChip'); gc.textContent = 'Gear ' + (S.gear || 1); gc.classList.toggle('show', mode === 'ride' && (S.gear || 1) > 1);
  $('best').textContent = mode === 'bull' ? (S.bestThrow ? 'Best throw ' + S.bestThrow.toFixed(1) + 's' : '') : (S.best > 0 ? 'Best ' + S.best.toFixed(1) + 's' : '');
  $('grip').style.width = ((mode === 'bull' ? S.herGrip : S.grip) * 100).toFixed(0) + '%';
  if (mode === 'bull') $('stam').style.width = (S.stam * 100).toFixed(0) + '%';
  else { const r = Math.min(1, Math.hypot(S.bx, S.bf)); $('dot').style.transform = 'translate(' + (S.bx * 40).toFixed(1) + 'px,' + (S.bf * 40).toFixed(1) + 'px)'; $('dot').classList.toggle('hot', r > .72); }
}
// ---------- camera ----------
function camStep() {
  if (S.over && S.fc && S.fc.l) { cam.position.copy(S.fc.p); cam.lookAt(S.fc.l); if (S.shake > 0) { cam.position.x += (Math.random() - .5) * .10 * S.shake; cam.position.y += (Math.random() - .5) * .08 * S.shake; } return; }
  if (stageName === 'club') { const a = .5 + .25 * Math.sin(S.t * .25); cam.position.set(Math.sin(a) * 5.4, 2.1, Math.cos(a) * 5.4); cam.lookAt(0, 1.5, 0); }
  else { const d = new THREE.Vector3(Math.sin(S.heading), 0, Math.cos(S.heading)); cam.position.set(S.px - d.x * 5.6, 2.3, S.pz - d.z * 5.6); cam.lookAt(S.px + d.x * 1.2, 1.4, S.pz + d.z * 1.2); }
  if (S.shake > 0) { cam.position.x += (Math.random() - .5) * .14 * S.shake; cam.position.y += (Math.random() - .5) * .11 * S.shake; }
}
// ---------- pace ----------
const scale = k => { const px = (LITE ? 1 : Math.min(devicePixelRatio || 1, 1.5)) * k; renderer.setPixelRatio(px); renderer.setSize(W, H); if (post) post.size(Math.round(W * px), Math.round(H * px)); };
const turns = n => { shadowEvery = mirror.every = n; shadowN = 0; mirror.n = 1; };   // 2 = shadows one frame, floor reflection the next
const pace = makePace(LITE ? [[() => { shadowEvery = 2; }, () => { shadowEvery = 1; }], [() => scale(.85), () => scale(1)], [() => post.lean(1), () => post.lean(0)], [() => scale(.7), () => scale(.85)]]
  : [[() => turns(2), () => turns(1)], [() => post.lean(1), () => post.lean(0)], [() => scale(.75), () => scale(1)], [() => post.lean(2), () => post.lean(1)], [() => scale(.55), () => scale(.75)]]);
// ---------- loop ----------
let lastT = performance.now(), acc = 0;
const STEP = 1 / 60;
function frame() {
  const now = performance.now(); let dt = (now - lastT) / 1000; lastT = now;
  if (dt > .12) dt = .12; if (dt < 0) dt = 0;
  if (!MANUAL && !paused && (ui === 'play' || ui === 'over')) {
    acc += dt; let n = 0;
    while (acc >= STEP && n < 8) { S.over ? fallStep(STEP) : step(STEP); acc -= STEP; n++; }
    if (n === 8) acc = 0;
    camStep(); if (CAMQ) { cam.position.set(CAMQ[0], CAMQ[1], CAMQ[2]); cam.lookAt(CAMQ[3], CAMQ[4], CAMQ[5]); } post.comp.render();
  } else if (!MANUAL) {
    acc = 0;
    if (ui === 'menu' || ui === 'count') {
      S.menuA = (S.menuA || 0) + dt * (ui === 'count' ? .04 : .1);
      const pickWho = ui === 'menu' && STEPS[menuStep - 1] === 'who'; S.camZ = (S.camZ || 0) + ((pickWho ? 1 : 0) - (S.camZ || 0)) * Math.min(1, dt * 3);
      const z = S.camZ, r = (stageName === 'club' ? 6.4 : 8.0) * (1 - z) + 3.0 * z, ca = S.menuA * (1 - z) + (Math.PI * .1 + Math.sin(S.menuA * 2) * .25) * z, mp = new THREE.Vector3(); mount.getWorldPosition(mp);
      cam.position.set(Math.sin(ca) * r, 2.4 * (1 - z) + (mp.y + .55) * z, Math.cos(ca) * r); cam.lookAt(0, 1.4 * (1 - z) + (mp.y + .32) * z, 0); lift(ui === 'menu' ? 1 : 0, z); rider.update(dt, scene, { show: true, mood: { smile: .8, brow: .3 } });
    }
    post.comp.render();
  }
  if (!MANUAL && !q.get('nocrowd') && stageObj && stageObj.crowds) {
    if (ui !== 'menu' && ui !== 'count') S.hype = Math.max(0, (S.hype || 0) - dt * .35);
    const hv = Math.min(1, S.hype || 0);
    WIND.value += dt; for (const h of stageObj.crowds) crowdStep(h, musicBeat(), hv);
  }
  drawTrail();
  if (!MANUAL && !document.hidden) { if (warming || starting || swapping || paused) pace.calm(20); else pace.tick(now); }
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { W = innerWidth; H = innerHeight; if (!cam || !renderer) return; renderer.setSize(W, H); cam.aspect = W / H; cam.fov = H > W ? 54 : 38; cam.updateProjectionMatrix(); const px = renderer.getPixelRatio(); if (post) post.size(Math.round(W * px), Math.round(H * px)); pace.calm(30); });
const rope = p => window.__rope && window.__rope(p);
(async () => {   // the menu opens as soon as one stage and one rider are ready; the rest arrives behind it
  const all = MANUAL || q.get('play') === '1'; setCam();
  expect(['people', who, 'laya', ...(stageName === 'rodeo' || all ? ['horse', 'range'] : []), ...(stageName === 'club' || all ? ['club'] : []), ...(all ? RIDERS : [])], p => rope(.04 + .66 * p));   // the rope grows with the bytes that have really arrived
  await Promise.all([peopleReady, loadRider(who), stageName === 'rodeo' || all ? horseReady() : 0, stageName === 'rodeo' || all ? rangeReady(look) : 0, stageName === 'club' || all ? clubReady() : 0, ...(all ? RIDERS.map(loadRider) : [])]); rope(.72); await idle(16);
  if (MANUAL) buildWorld(); else { const w = await readyWorld(stageName, look); rope(.86); await idle(30); const r = getRider(who); r.wear(look); await targeted(() => renderer.compileAsync(r.root, cam, w.scene)); rope(.95); await idle(30); buildWorld(); post.comp.render(); }
  if (all) { ui = 'play'; setUi('play'); } else setUi('menu'); frame(); await saddled();
  window.__ok = true; setInterval(() => { if (ui === 'menu') warm(); }, 700);
})();
window.__tick = (n, dt) => { for (let i = 0; i < n; i++) { S.over ? fallStep(dt) : step(dt); } camStep(); if (CAMQ) { cam.position.set(CAMQ[0], CAMQ[1], CAMQ[2]); cam.lookAt(CAMQ[3], CAMQ[4], CAMQ[5]); } post.comp.render(); };
window.__sim = (n, dt) => { for (let i = 0; i < n; i++) { S.over ? fallStep(dt) : step(dt); } };
window.__info = () => renderer.info.render; window.__gl = renderer; Object.defineProperty(window, '__post', { get: () => post }); window.__pace = () => [pace.level, +pace.ms.toFixed(1), renderer.getPixelRatio()]; window.__scn = () => scene; window.__warm = () => [window.__ready, [...worlds.values()].map(w => w.st + '|' + w.lk + (w.done ? ' ready' : '')).join(), [...RS.keys()].join()];
window.__lean = () => ({ x: +lean.x.toFixed(3), z: +lean.z.toFixed(3), tx: tgt.x, tz: tgt.z, held: !!touchO });
window.__unlockTrick = t => trickUnlock(t);
window.__rb = () => { const o = {}, v = new THREE.Vector3(); rider.root.updateWorldMatrix(true, true); for (const n of ['hips', 'head', 'handL', 'handR', 'footL', 'footR', 'shinL']) { rider.bones[n].getWorldPosition(v); o[n] = [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; } rider.root.parent.getWorldPosition(v); o.mount = [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; return o; };
window.__state = () => ({ t: +S.t.toFixed(2), gear: S.gear, grip: +S.grip.toFixed(3), herGrip: +S.herGrip.toFixed(3), stam: +S.stam.toFixed(2), ride: +S.ride.toFixed(2), bal: +Math.hypot(S.bx, S.bf).toFixed(3), over: S.over, stage: stageName, look, mode, streak: S.streak, bstreak: S.bstreak, ready: S.trickReady, trick: S.trick ? S.trick.n : '', tricks: S.tricks, bonus: S.bonus });
window.__buck = doBuck; window.__setUi = setUi; window.__throw = () => { if (!S.over) throwRider(); };
window.__fall = () => S.body && { t: +S.ft.toFixed(2), landed: +S.body.landed.toFixed(2), done: S.body.done, kind: S.body.kind, hits: S.hits, low: S.body.points.map(p => +(p.y - ground(p.x, p.z)).toFixed(2)), c: S.body.center(new THREE.Vector3()).toArray().map(v => +v.toFixed(2)), root: rider.root.parent === scene, vis: rider.root.visible };   // for tools/test/fall.mjs
// how deep the real skin and cloth go into the floor (metres, + = above), and how far the body moves in the next moment
const sA2 = new THREE.Vector3(), pr0 = new THREE.Vector3(); window.__skin = () => { rider.root.updateMatrixWorld(true); const v = new THREE.Vector3(), o = { min: 9, part: '', deep: 0, n: 0, sum: [0, 0, 0] }; rider.root.traverse(m => { if (!m.isSkinnedMesh || m.userData.shadowOnly || m.name === 'beard' || m.name === 'hat' || m.name === 'hatband') return; m.skeleton.update(); const st = m.name === 'face' || m.name === 'jacket' ? 5 : 3; for (let i = 0; i < m.geometry.attributes.position.count; i += st) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); let h = v.y - ground(v.x, v.z); if (h < 0) { pr0.copy(v); solid(pr0, 0, sA2); h = -pr0.distanceTo(v); } o.n++; o.sum[0] += v.x; o.sum[1] += v.y; o.sum[2] += v.z; if (h < -.02) o.deep++; if (h < o.min) { o.min = h; o.part = m.name; } } }); o.min = +o.min.toFixed(3); o.sum = o.sum.map(x => +(x / o.n).toFixed(4)); return o; };
window.__leftovers = () => { const o = []; for (const k in riders) if (k !== who) riders[k].root.traverse(x => { let p = x; while (p.parent) p = p.parent; if (x.isMesh && p === scene && p !== riders[k].root) o.push(k + ':' + x.name); }); scene.traverse(x => { if (x.isMesh && x.name === 'locks') { let p = x; while (p && p !== rider.root) p = p.parent; if (!p) o.push('loose hair'); } }); let n = 0; scene.traverse(x => { if (x.isMesh) n++; }); return { who, stage: stageName, look, arm: ui === 'menu' ? +(Math.abs(rider.armHat.rotation.x) + Math.abs(rider.armHat.rotation.z) + Math.abs(rider.torso.rotation.y) + Math.abs(rider.root.rotation.x) + Math.abs(rider.root.rotation.z)).toFixed(3) : 0, left: o, meshes: n, hair: !!scene.getObjectByName('locks') }; };   // for tools/test/swap.mjs
window.__pitch = () => S.pitch;
window.__fx = { renderer, get scene() { return scene; }, get post() { return post; }, get world() { return world; }, get rider() { return rider; }, THREE };
window.__mode = (m) => { mode = m; buildWorld(); setUi('play'); };
window.__switch = (st) => { stageName = st; buildWorld(); setUi('play'); };
window.__ui = () => ui;
window.__cam = (a, b, f) => { cam.fov = f; cam.updateProjectionMatrix(); cam.position.set(...a); cam.lookAt(...b); post.comp.render(); };
window.__crowd = (b, h) => stageObj.crowds.forEach(c => crowdStep(c, b, h));
window.__pose = (st, n = 40) => { for (let i = 0; i < n; i++) rider.update(1 / 60, scene, st); };   // test shots: hold a trick or a fall
window.__view = (v, m) => { // test shots: put the camera on the rider
  if (m) { for (let i = 0; i < 40; i++) rider.update(1 / 60, scene, { mood: m }); }
  scene.updateMatrixWorld(true); const h = new THREE.Vector3(), q0 = new THREE.Quaternion(); const [k, a, d, up, fov, y] = { face: ['head', .35, .85, .04, 30, .06], front: ['chest', .45, 2.6, .1, 40, -.02], side: ['chest', 1.6, 2.6, .1, 40, -.02], back: ['chest', 2.8, 2.6, .5, 40, -.02], full: ['hips', .7, 4.2, .4, 40, -.1] }[v];
  rider.bones[k].getWorldPosition(h); mount.getWorldQuaternion(q0); const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q0), an = Math.atan2(f.x, f.z) + a; h.y += y; cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(h.x + Math.sin(an) * d, h.y + up, h.z + Math.cos(an) * d); cam.lookAt(h); post.comp.render(); };
