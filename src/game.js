import * as THREE from 'three';
import { buildBull, horseReady } from './actors.js';
import { buildRider, loadRider, RIDERS } from './rider.js';
import { solid as outside, hide } from './solid.js';
import { buildDust } from './dust.js';
import { LITE, WEAK, pack, idle, expect, pictureAgain } from './data.js';
import { clubReady, buildClub, buildMech, mirror, smile } from './stages.js';
import { SMILE_ASPECT } from './smile.js';
import { makeFall, makeHat } from './fall.js';
import { makePost } from './post.js';
import { mulberry, crowdStep, hatShape, peopleReady } from './crowd.js';
import { LEVEL, newRoom, room } from './event.js';
import { buildToss } from './toss.js';
import { LOOKS } from './looks.js';
import { setRim } from './detail.js';
import { rodeo, rangeReady, WIND } from './rodeo.js';
import { CSS, HTML, fitted, nameTag } from './screens.js';
import { still } from './still.js';
import { makePace, makeEven, METER, APP } from './pace.js';
import { makeOver, CUE } from './over.js';
import { PTS, gearAt, pay, total, num, tally } from './score.js';
import { BAR } from './grip.js';
import { MOVES, moveBody, draw, deal, does } from './moves.js';
import { RULE, newBeast, runBeast, judge, settle, dig, sway } from './beast.js';
import { LOGO } from './brand.js';

const q = new URLSearchParams(location.search);
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { return ''; } };
let look = q.get('look') || 'frazetta', stageName = q.get('stage') || 'club', mode = q.get('mode') || 'ride', who = RIDERS.includes(q.get('who')) ? q.get('who') : 'laya';
let ui = 'menu';
const CAMQ = q.get('camq') ? JSON.parse(q.get('camq')) : null;
const MANUAL = q.get('manual') === '1';
let W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: MANUAL, powerPreference: 'high-performance' });
// The page's one sheet is sharp enough for lettering. The ride itself may be drawn with fewer pixels and is stretched onto it in the last step, so changing its quality never rebuilds the sheet.
const SHEET = Math.min(devicePixelRatio || 1, LITE ? 2 : 1.5); const BASE = +q.get('fine') || (LITE ? APP || WEAK || store('yeeha.fine') ? 1 : Math.min(SHEET, 1.35) : SHEET); let fine = BASE;   // how sharp the 3D is drawn. A phone's own browser starts a step sharper, and goes back for good the first time it can't keep up
renderer.setPixelRatio(SHEET); renderer.setSize(W, H); document.body.appendChild(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.debug.checkShaderErrors = MANUAL;   // reading back shader logs stalls the graphics chip, so only the tests do it
renderer.domElement.addEventListener('webglcontextrestored', async () => { await pictureAgain(); for (const w of worlds.values()) if (w.env) { const old = w.env; w.env = null; lightWorld(w); old.dispose(); } });   // the light from the sky was lost with it: photograph it again
const pm = new THREE.PMREMGenerator(renderer);
// Shadow bodies: light stand-ins that are switched on only while the shadow is drawn.
const CALM = LITE && APP ? 2 : 1; let shadowEvery = CALM, shadowN = 0;   // inside another app the shadows are drawn on every second picture from the start
{ const draw = renderer.shadowMap.render, on = []; renderer.shadowMap.render = function (lights, sc, c) { if (!this.autoUpdate && !this.needsUpdate) return; if (world && sc === world.scene && shadowEvery > 1 && shadowN++ % shadowEvery) return; on.length = 0; sc.traverse(o => { if (o.userData.shadowOnly) { o.visible = true; on.push(o); } }); draw.call(this, lights, sc, c); for (const o of on) o.visible = false; }; }

// ---------- HUD ----------
const css = document.createElement('style'); css.textContent = CSS;
document.head.appendChild(css);
const hud = document.createElement('div'); hud.id = 'hud'; hud.innerHTML = HTML;
document.body.appendChild(hud);
const $ = id => id === 'cue' || id === 'cueT' ? CUE : document.getElementById(id);
const put = (id, v) => { const e = $(id); if (e.said !== v) { e.said = v; e.textContent = v; } };   // the page is only touched when the words really change
addEventListener('resize', () => { if (STEPS[menuStep - 1] === 'who') nameTag(who); });

// ---------- world ----------
let scene, cam, post, bull, mech, rider, mount, rng, L, stageObj;
let S; // sim state
function newState() { return { t: 0, ride: 0, grip: 1, herGrip: 1, B: newBeast(), view: 0, over: false, fell: false, best: S ? S.best : +store('yeeha.score') || 0, pts: 0, score: 0, shown: 0, hudAt: -1, bestThrow: S ? S.bestThrow : 0, I: 0, pitch: 0, roll: 0, yaw: 0, pv: 0, rv: 0, heading: 0, turn: 0, side: 0, px: 0, pz: 0, fallV: null, shake: 0, puffT: -1, puffs: [], move: null, nextMove: .35, bx: 0, bf: 0, bvx: 0, bvf: 0, spinV: 0, gear: 1, chainNext: false, coil: 0, earned: 0, style: 0, sig: false, trickTier: 0, sp: 0, sr: 0, sh: 0, vlx: 0, vlz: 0, streak: 0, bstreak: 0, calls: 0, was: [], praise: 0, missed: 0, landed: 0, trickReady: false, trick: null, tricks: 0, shaky: false, lastTrick: '' }; }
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
  let mech = null, bull = null, mount, hard, dust = null;
  if (st === 'club') { mech = buildMech(lk); mech.root.position.y = .34; scene.add(mech.root); mount = mech.seat; hard = outside(mech.pivot, mount); still(scene, mech.pivot, [mech.seat]); still(scene, mech.turn, [mech.seat]); still(scene, mech.lift, [mech.seat]); still(scene, mech.root, [mech.pivot, mech.turn, mech.lift, ...mech.links.map(l => l.g)]); }
  else { bull = buildBull(lk); scene.add(bull.root); mount = bull.seat; { const at = outside(bull.body, mount), q = bull.body.scale, t = new THREE.Vector3(), skin = hide(bull.body, mount, at, q); hard = (p, n) => { let d = at(t.set(p.x / q.x, p.y / q.y, p.z / q.z), n); if (skin) d -= skin.out(t); if (n) n.set(n.x / q.x, n.y / q.y, n.z / q.z).normalize(); return d; }; hard.look = skin && skin.look; }   /* the hide gives with the body */ dust = buildDust(scene, lk === 'bayonetta' ? 0xe2c59d : 0xc99a68, stageObj.sunDir); }
  const toss = buildToss(scene, stageObj.crowds, hatShape(), stageObj.toss);
  const puffs = []; for (let i = 0; i < 8; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, color: st === 'club' ? 0x4a4046 : lk === 'bayonetta' ? 0x8f7048 : 0x5c3a20, transparent: true, opacity: 0, depthWrite: false })); sp.visible = false; scene.add(sp); puffs.push({ sp, vx: 0, vy: 0, vz: 0 }); }
  const Lp = Object.assign({}, L); if (st === 'rodeo' && lk === 'bayonetta') { Lp.bloom = [.06, .4, 1.0]; Lp.grade = Object.assign({}, L.grade, { sat: 1.3, contrast: 1.34, vig: .2, lift: [0, 0, 0], gain: [1, 1, 1] }); }
  if (st === 'rodeo' && lk === 'frazetta') Lp.grade = Object.assign({}, L.grade, { gain: [1.06, .98, .89] });
  return { st, lk, scene, L, Lp, stageObj, env: null, mech, bull, mount, hard, dust, toss, puffs, home: snap((mech || bull).root), used: 0, did: 0 };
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
function trim(cur) { while (worlds.size > KEEP) { let o = null; const age = w => w.used - (w.st !== stageName ? 1e12 : 0); for (const [k, w] of worlds) if (w !== cur && w !== world && (!o || age(w) < age(o[1]))) o = [k, w]; if (!o) return; worlds.delete(o[0]); WS.delete(o[0]); DONE.delete(o[0]); for (const nm of RIDERS) { const k = nm + '|' + o[0]; RS.delete(k); DONE.delete(k); } freeWorld(o[1]); } }
function getRider(nm) { if (!riders[nm]) { const r = riders[nm] = buildRider(look, LITE, nm); r.lk = look; r.home = snap(r.root); } return riders[nm]; }
const targeted = fn => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(post.comp.readBuffer); try { return fn(); } finally { renderer.setRenderTarget(was); } };   // same target as the real frame, or the shaders would be built twice
// ---- Getting things ready, in small steps, while something else is on the screen.
// Whatever the player is waiting for goes first and at full speed (rush). Everything else steps aside until it is done, and stops for good the moment a ride starts.
let rush = null, rested = 0, overAt = 0; const LATER = new Error('later'), DONE = new Set(), rkey = (nm, w) => nm + '|' + wkey(w.st, w.lk);
const free = () => !window.__ok || ui === 'menu' || (ui === 'over' && !WEAK && performance.now() - overAt > 700);   // on a weak computer the screen after a fall stays smooth: what the player picks next is made ready when he picks it
let creep = null;   // moves the rope along with every step that gets done
const mine = k => !!rush && rush.includes(k);
let hush = 0; addEventListener('pointerdown', () => { hush = performance.now() + 450; }, true);   // a finger on the screen: whatever is being done on the quiet stops and lets the answer through
async function breathe(k) { while (!mine(k) && (rush || (window.__ok && performance.now() < hush))) await idle(30); if (performance.now() - rested > (rush ? 32 : 7)) { await idle(rush ? 0 : 7); rested = performance.now(); while (rush && !mine(k)) await idle(30); } if (!mine(k) && !free()) throw LATER; if (creep && mine(k)) { creep.p += (.95 - creep.p) * .05; if (creep.on()) window.__rope(creep.p); } }
async function hurry(keys, go) { rush = keys; try { return await go(); } finally { if (rush === keys) rush = null; } }
// A program the graphics chip has built once is never thrown away: building it again is the slowest thing there is.
const keepPrograms = () => { for (const p of renderer.info.programs) if (!p.kept) { p.kept = true; p.usedTimes++; } };
const drawn = o => o.isMesh || o.isSprite || o.isPoints || o.isLine, straight = fn => fn();
const mapsOf = root => { const s = new Set(); root.traverse(o => { for (const m of [].concat(o.material || [])) { for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.isRenderTargetTexture) s.add(t); } } }); return [...s]; };
const tiny = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType });
async function programs(root, w, k, hold = straight) {   // ask for them a few at a time, then wait until the chip says they are built. Nothing on the screen stops for it
  const seen = new Set(), list = [], wait = []; hold(() => root.traverse(o => { if (!drawn(o) || !o.material || o.userData.shadowOnly) return; const g = o.geometry, id = [].concat(o.material).map(m => m.uuid).join() + !!o.isSkinnedMesh + !!o.isInstancedMesh + !!o.instanceColor + Object.keys(g.morphAttributes || {}).length + !!(g.attributes && g.attributes.color); if (!seen.has(id)) { seen.add(id); list.push(o); } }));
  for (let i = 0; i < list.length; i += 3) { await breathe(k); const part = list.slice(i, i + 3); hold(() => { wait.push(targeted(() => renderer.compileAsync({ traverse: f => part.forEach(f), traverseVisible() {} }, cam, w.scene))); }); if (!mine(k)) await wait[wait.length - 1]; }   // in the quiet, never more than a handful waiting in line, or the picture on the screen has to stand behind them
  await Promise.all(wait); keepPrograms(); }
async function pictures(root, k, hold = straight) { for (const t of hold(() => mapsOf(root))) if (t.image && t.version > 0) { await breathe(k); if (t.image) renderer.initTexture(t); } }
// The first draw with each program costs extra, a lot extra on a phone. So one piece for every program is drawn into a tiny hidden picture, one at a time. The rest only has to be handed over.
const drewWith = new Set(), sort = (o, m, w) => { const p = renderer.properties.get(m).currentProgram; return (p ? p.id : m.uuid) + '|' + m.transparent + m.side + m.blending; }, shade = (o, w) => o.castShadow && 'shadow' + w.st + (w.st === 'rodeo' ? w.lk : '') + !!o.isSkinnedMesh + !!o.isInstancedMesh + Object.keys(o.geometry.morphAttributes || {}).length + (o.customDepthMaterial ? o.customDepthMaterial.uuid : '') + [].concat(o.material).map(m => m.alphaTest > 0 ? 'a' + m.side : m.side);
const idsOf = (o, w) => { const ids = o.userData.shadowOnly ? [] : [].concat(o.material).map(m => sort(o, m, w)), sh = shade(o, w); if (sh) ids.push(sh); return ids; };
const wasDrawn = w => { const had = w.drawn || (w.drawn = new WeakSet()); w.scene.traverseVisible(o => { if (drawn(o) && o.material) { had.add(o); for (const id of idsOf(o, w)) drewWith.add(id); } }); keepPrograms(); };   // a whole picture of this stage has just been on the screen
async function firstDraws(w, root, k, hold = straight) { if (!window.__ok) return;   // the very first screen is drawn once, whole, behind the rope: small steps would only make it longer
  const had = w.drawn || (w.drawn = new WeakSet()), first = [], rest = []; hold(() => root.traverse(o => { if (!drawn(o) || !o.material || had.has(o)) return; let fresh = false; for (const id of idsOf(o, w)) if (!drewWith.has(id)) { drewWith.add(id); fresh = true; } (fresh ? first : rest).push(o); }));
  const draw = part => hold(() => { const was = []; w.scene.traverse(o => { if (!drawn(o)) return; was.push([o, o.layers.mask, o.frustumCulled, o.visible]); if (part.includes(o)) { o.frustumCulled = false; if (!o.userData.shadowOnly) o.visible = true; } else o.layers.mask = 0; });
      setRim(w.lk, w.st, w.stageObj.sunDir); renderer.setRenderTarget(tiny); renderer.render(w.scene, cam); renderer.setRenderTarget(null); if (world) setRim(world.lk, world.st, world.stageObj.sunDir); for (const [o, m, f, v] of was) { o.layers.mask = m; o.frustumCulled = f; o.visible = v; } for (const o of part) had.add(o); if (w === world) shadowN = 0; });
  try { for (let i = 0; i < first.length;) { await breathe(k); const n = mine(k) ? 3 : 1; draw(first.slice(i, i + n)); i += n; } } catch (x) { for (const o of first) if (!had.has(o)) { for (const m of [].concat(o.material)) drewWith.delete(sort(o, m, w)); drewWith.delete(shade(o, w)); } throw x; }
  keepPrograms(); for (let i = 0; i < rest.length; i += 8) { if (mine(k)) return; await breathe(k); draw(rest.slice(i, i + 8)); } }   // somebody is waiting: the real picture does the rest
const RS = new Map(), WS = new Map();   // rider + stage + look, and stage + look -> promise that it is ready to show with no wait
function readyRider(nm, w) { const k = rkey(nm, w); if (RS.has(k)) return RS.get(k); const p = (async () => { await loadRider(nm); await breathe(k); const r = getRider(nm); await breathe(k); r.hull(); if (r === rider && w === world) { DONE.add(k); return; } await breathe(k);
    // The rider may be on the screen in another stage right now. So for each small step he is lent to this one and handed back before the next picture is drawn.
    const spot = new THREE.Group(); spot.name = 'waiting'; spot.position.y = -500; w.scene.add(spot); const hold = fn => { const home = r.root.parent, vis = r.root.visible, back = r.lk; if (back !== w.lk) r.wear(w.lk); r.root.visible = true; spot.add(r.root); try { return fn(); } finally { if (home) home.add(r.root); else spot.remove(r.root); r.root.visible = vis; if (back !== w.lk) r.wear(back); if (home) r.root.updateWorldMatrix(true, true); } };
    try { await programs(r.root, w, k, hold); await pictures(r.root, k, hold); await firstDraws(w, r.root, k, hold); } finally { w.scene.remove(spot); } DONE.add(k); })(); RS.set(k, p); p.catch(() => RS.delete(k)); return p; }
function readyWorld(st, lk) { const k = wkey(st, lk); if (WS.has(k)) return WS.get(k); const p = (async () => { await Promise.all([st === 'rodeo' ? Promise.all([horseReady(), rangeReady(lk)]) : clubReady(), peopleReady]); await breathe(k); const w = getWorld(st, lk); trim(w); await breathe(k); await programs(w.scene, w, k); await breathe(k); lightWorld(w); await pictures(w.scene, k); if (w !== world) await firstDraws(w, w.scene, k); DONE.add(k); return w; })(); WS.set(k, p); p.catch(() => WS.delete(k)); return p; }
// A stage and the rider on it, now: both at once, because the graphics chip can build several programs side by side.
const mounted = (st, lk) => hurry([wkey(st, lk), rkey(who, { st, lk })], async () => { await Promise.all([st === 'rodeo' ? Promise.all([horseReady(), rangeReady(lk)]) : clubReady(), peopleReady, loadRider(who)]); const w = getWorld(st, lk); await Promise.all([readyWorld(st, lk), readyRider(who, w)]); return w; });
// Everything a player could tap next, nearest first.
function nextUp() { const st2 = stageName === 'club' ? 'rodeo' : 'club', lk2 = look === 'bayonetta' ? 'frazetta' : 'bayonetta', i = RIDERS.indexOf(want || who), out = [], pick = STEPS[menuStep - 1], riders3 = () => { for (const d of [1, 2, 0]) { const nm = RIDERS[(i + d) % RIDERS.length]; out.push([rkey(nm, world), () => readyRider(nm, world)]); } }, stage = (st, lk) => { const nm = want || who, w = worlds.get(wkey(st, lk)); out.push([wkey(st, lk), () => readyWorld(st, lk)]); if (w) out.push([rkey(nm, w), () => readyRider(nm, w)]); };
  if (ui === 'over') { stage(st2, look); riders3(); } else if (pick === 'look') { stage(stageName, look); stage(stageName, lk2); } else if (pick === 'stage') { stage(st2, look); stage(stageName, look); stage(stageName, lk2); stage(st2, lk2); } else { riders3(); stage(st2, look); stage(stageName, lk2); }
  return out.find(([k]) => !DONE.has(k) && !BUSY.has(k)); }
let warming = 0; const BUSY = new Set();
async function warm() { if (warming || MANUAL || !world || q.get('nowarm')) return; warming = 1;
  try { if (!DONE.has('tones')) { DONE.add('tones'); post.tones(tiny); keepPrograms(); }
    // two at a time: while the graphics chip is building programs for one, the other gets its turn
    const hand = async second => { for (let job; free() && (job = nextUp());) { if (second && !RIDERS.includes(job[0].split('|')[0])) { if (!BUSY.size) return; await idle(60); continue; }   // stages one at a time, so the likeliest one is never held up by the next
      BUSY.add(job[0]); try { await job[1](); } finally { BUSY.delete(job[0]); } if (RIDERS.every(nm => DONE.has(rkey(nm, world)))) window.__ready = window.__ready || 'riders'; } }; const two = await Promise.allSettled([hand(false), hand(true)]), bad = two.find(r => r.status === 'rejected'); if (bad) throw bad.reason; if (free() && !nextUp()) window.__ready = 'all'; } catch (x) { if (x !== LATER) console.warn(x); } warming = 0; }
let world = null;
function buildWorld() {
  const w = getWorld(stageName, look), fresh = w !== world; world = w; trim(w);
  ({ scene, L, stageObj, mech, bull, mount } = w); window.__puffs = w.puffs;
  const r = getRider(who); if (rider && rider !== r) { rider.root.visible = true; if (rider.root.parent) rider.root.parent.remove(rider.root); } rider = r; if (r.lk !== look) { r.wear(look); r.lk = look; }
  { const k = rkey(who, w); if (!RS.has(k)) RS.set(k, Promise.resolve()); DONE.add(k); } r.root.visible = true; putBack(w.home); putBack(r.home); if (r.root.parent !== mount) mount.add(r.root); r.faceShade(w.st !== 'club' || who === 'chad');   /* one hard club spot under the chin reads as a smudge on the neck. His hat brim still shades his face */ r.solid = w.hard; r.limbs = w.bull ? [...[w.bull.legs.fL, w.bull.legs.fR].map(l => [l.up, l.lo]), ...w.bull.neck, ...[w.bull.legs.hL, w.bull.legs.hR].map(l => [l.up, l.lo])] : null;
  document.body.classList.remove('thrown'); { const r0 = rider; setTimeout(() => r0.hull(), 500); }   // worked out ahead, so the throw itself never waits
  rider.reset(); for (const u of w.puffs) u.sp.visible = false; if (w.dust) w.dust.clear(); w.toss.clear(); for (const h of HF) h.y = 9;
  renderer.toneMapping = stageName === 'club' ? THREE.ACESFilmicToneMapping : THREE.AgXToneMapping; renderer.toneMappingExposure = stageObj.exposure ?? 1;   // the club burns neon on purpose; daylight is softer on skin
  setRim(look, stageName, stageObj.sunDir);
  setCam(); if (w.mech) w.mech.update(); if (!w.env) lightWorld(w);
  if (fresh) { post.use(scene, w.Lp); post.focus(!LITE && stageName !== 'rodeo'); if (post.bokeh.uniforms) post.bokeh.uniforms.focus.value = stageName === 'rodeo' ? (L.focus || 6) : 5.4; }
  S = newState(); room.rest(E);
  syncSegs();
  $('barLbl').style.display = $('dizLbl').style.display = mode === 'bull' && ui === 'play' ? 'block' : 'none';
  $('buckBtn').style.display = mode === 'bull' && ui === 'play' ? 'flex' : 'none'; $('cue').className = '';
  $('barLbl').textContent = say('HIS GRIP', 'HER GRIP'); $('tip').textContent = mode === 'bull' ? 'flick to jerk. hold to spin. tap to buck.' : 'swipe where the arrow points'; document.body.classList.toggle('beast', mode === 'bull'); over.raise = mode === 'bull';
  banner('', ''); updHud();
}
function setCam() { if (!cam) cam = new THREE.PerspectiveCamera(50, 1, .1, 3000); cam.aspect = W / H; cam.fov = H > W ? 54 : 38; cam.updateProjectionMatrix(); if (!post) post = makePost(renderer, new THREE.Scene(), cam, Math.round(W * fine), Math.round(H * fine), LITE); }
let lifted = ''; function lift(on, z = 0) { const land = W > H, wall = on && !land && stageName === 'club' ? 1 - z : 0, f = (land ? 38 : 54) + 9 * wall; if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); lifted = ''; }   // on the club's front screen the lens opens up, so the whole neon wall is in the picture
  const x = 0, y = on ? (land ? .10 * z : .17 * (1 - z) - .08 * wall + .13 * z) : 0, k = x.toFixed(3) + y.toFixed(3) + W + H; if (k === lifted) return; lifted = k; if (x || y) cam.setViewOffset(W, H, x * W, y * H, W, H); else cam.clearViewOffset(); }
// the big words for a big moment: down where the thumb is, as wide as the screen, so they never cover the rider
function shout(big, small) { const words = big.split(' '); let lines = [big]; if (W < H && words.length > 1) { let best = null; for (let i = 1; i < words.length; i++) { const p = [words.slice(0, i).join(' '), words.slice(i).join(' ')], m = Math.max(p[0].length, p[1].length); if (!best || m < best[0]) best = [m, p]; } lines = best[1]; }
  const size = big ? Math.min(...lines.map(l => fitted(l, W * (W > H ? .5 : .88), W > H ? H * .2 : Math.min(W * .24, H * .12)))) : 0; banner(big, small); document.body.classList.add('shout'); if (big) { const b = $('banner'); b.style.fontSize = size + 'px'; b.textContent = ''; for (const l of lines) { const s = document.createElement('div'); s.textContent = l; b.append(s); } } }
let wordsT = 0;
function wordsFor(ms) { clearTimeout(wordsT); wordsT = setTimeout(() => { if (!S.over && !paused) banner('', ''); }, ms); }   // one clock for every word on the picture: the last one to speak owns it, so nothing can be left standing
function banner(big, small) { clearTimeout(wordsT); document.body.classList.remove('shout', 'up'); if (big) $('banner').style.fontSize = fitted(big, W * (document.body.classList.contains('thrown') && W > H ? .5 : .88), Math.min(W * .13, document.body.classList.contains('thrown') && H < 560 ? 54 : 84)) + 'px'; $('banner').textContent = big; $('banner').classList.toggle('show', !!big); $('sub').textContent = small; $('sub').classList.toggle('show', !!small); }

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
  loadCalls(); loadRoom();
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
    o.connect(gn); gn.connect(master); o.start(t0 + dt2); o.stop(t0 + dt2 + .7); } }
function sSig() { if (!AC) return; const t0 = AC.currentTime; [587, 740, 880, 1175].forEach((f, i) => { const o = AC.createOscillator(), g = AC.createGain(), t = t0 + i * .085; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.13, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + (i > 2 ? .9 : .35)); o.connect(g); g.connect(master); o.start(t); o.stop(t + 1); }); room.nod(E, .30); sRoom('cheer', .20, { len: 2.4, over: 1 }); }   // four notes going up: only ever heard for a signature move
function sCheer(amt) { if (!AC || !crowdG) return; const t0 = AC.currentTime;   // the hum of the place, louder for a moment
  crowdG.gain.cancelScheduledValues(t0); crowdG.gain.setValueAtTime(crowdG.gain.value, t0);
  crowdG.gain.linearRampToValueAtTime(.028 + .16 * (amt || .6), t0 + .25); crowdG.gain.linearRampToValueAtTime(.028, t0 + 1.6); }
// ---- the crowd's voice: real people (tools/crowd/mix.py). ohh, clap, cheer, roar
let voices = null, loud = []; const SAID = window.__said = []; const VO = {};
function hushRoom() { if (!AC) return; const t = AC.currentTime; const cut = (p, to, tc) => { if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { const v = p.value; p.cancelScheduledValues(0); p.setValueAtTime(v, t); } p.setTargetAtTime(to, t, tc); }; for (const [g, b] of loud) { cut(g.gain, 0, .035); try { b.stop(t + .3); } catch (x) {} } loud = []; if (crowdG) { cut(crowdG.gain, .012, .05); crowdG.gain.setTargetAtTime(.028, t + 4, 1); } }   // every cheer and every clap stops dead
function loadRoom() { if (voices || !AC) return; voices = pack('crowd', false).then(async p => { for (const k in p.meta) { const [at, n] = p.meta[k]; VO[k] = await AC.decodeAudioData(p.bin.slice(p.at + at, p.at + at + n)); } }).catch(() => { voices = null; }); }
function sRoom(k, vol, { rate = 1, to = rate, wait = 0, from = 0, len = 0, over = .4, build = 0 } = {}) { SAID.push([k, S ? +S.t.toFixed(2) : 0, !!(S && S.over)]); if (SAID.length > 60) SAID.shift(); if (!AC) return null; if (!VO[k]) { if (k !== 'ohh') sCheer(vol * 1.6); return null; }
  vol *= .5;   // over the song when it lands, by about as much as a real house is over the speakers, and never on top of it for long
  const t = AC.currentTime + wait, b = AC.createBufferSource(), g = AC.createGain(), n = len || (VO[k].duration - from) / Math.min(rate, to); b.buffer = VO[k]; b.playbackRate.setValueAtTime(rate, t); if (to !== rate) b.playbackRate.linearRampToValueAtTime(to, t + n); g.gain.setValueAtTime(from ? 0 : build ? vol * .3 : vol, t); if (from) g.gain.linearRampToValueAtTime(vol, t + .09); if (build) g.gain.linearRampToValueAtTime(vol, t + build); if (len) { g.gain.setValueAtTime(vol, t + Math.max(.1, n - over)); g.gain.linearRampToValueAtTime(0, t + n); } b.connect(g); g.connect(master); b.start(t, from); b.stop(t + n + .05); const own = [g, b]; loud.push(own); b.onended = () => { loud = loud.filter(x => x !== own); }; return g; }
// ---- what a trick does to the crowd. While the rider is in the air they cheer a little, more and more; when it lands they let go. How much is set by the trick's level (event.js)
const E = newRoom(), PEAK = { kiss: .50, kick: .46, say: .84, handstand: .84, flair: .86, spin: .90, scissor: .80, nohands: .55, hatfan: .55, layback: .55, rear: .45 };
const peakOf = n => MOVES[n] ? MOVES[n].land ? MOVES[n].land[MOVES[n].land.length - 1] : MOVES[n].tier < 2 ? .55 : .84 : PEAK[n] || .8;   // the moment everybody has been waiting for: the landing, or the best of the pose
function crowdUp(lvl, at) { room.up(E, lvl, at); const v = [0, .083, .10, .17, .20][lvl], k = lvl < 2 ? 'clap' : 'cheer', first = Math.min(at + .16, 2.5); sRoom(k, v, { rate: .97, len: first, over: first > at ? .14 : .7, build: Math.min(at, 1.7) }); if (at > 2.34) sRoom(k, v, { rate: 1.03, wait: 1.8, from: .12, len: at - 1.64, over: .14 }); }   // a second lot comes in under a long one, so it never runs dry
function crowdGo(lvl) { room.land(E, lvl); if (lvl < 2) sRoom('clap', .30); else if (lvl < 3) sRoom('cheer', .36); else { sRoom('roar', lvl > 3 ? .62 : .54); sRoom('cheer', .24, { rate: .95, wait: 1.9 }); if (lvl > 3) sRoom('roar', .46, { rate: .95, wait: 2.6 }); camStep(); world.toss.go(lvl, cam); haptic(); }
  glow(lvl > 2 ? 'ride' : 'trick'); }
const crowdFell = () => { room.fell(E); hushRoom(); sRoom('ohh', .66); };   // like in a movie: they are cheering somebody on, it goes wrong, and it all drops into "ohhhh". Nothing else, then or after
// Barely hanging on: they cheer the rider on. So when somebody does come off, there is a "yeah" for the "ohhhh" to cut off
function cheerOn(dt) { S.urge = Math.max(0, (S.urge || 0) - dt); S.brink = Math.max(0, (S.brink || 0) - dt); if (S.trick || S.over) return; const ride = mode === 'ride', r = ride ? Math.hypot(S.bx, S.bf) : 1 - (S.herGrip ?? 1);
  if (r > (ride ? .28 : .55) && !S.urge) { S.urge = ride ? 3.2 : 4.5; room.nod(E, .26); sRoom('cheer', .18, { len: 2.3, build: .3, over: .7, rate: 1.02 }); sRoom('cheer', .18, { len: 2.2, wait: 1.6, from: .15, over: 1.1, rate: .97 }); }   // in trouble: "come on!"
  if (r > (ride ? .60 : .85) && !S.brink) { S.brink = 1.6; room.nod(E, .12); sRoom('cheer', .24, { len: 1.6, from: .1, over: .9, rate: 1.07 }); } }   // on the very edge: louder
function crowdStepOn(dt) { cheerOn(dt);  room.step(E, dt, S.over ? 0 : Math.min(.24, .045 * (S.tricks || 0))); if (world) { world.toss.step(dt); if (rider) { world.toss.face.setFromMatrixPosition(rider.bones.head.matrixWorld); world.toss.face.y += .07; } } S.fan = (S.fan || 0) + (((S.trick ? S.trick.went && S.trick.lvl > 2 && mode === 'ride' && !S.over : S.t < (S.bask || 0) && !S.over) ? 1 : 0) - (S.fan || 0)) * (1 - Math.exp(-dt * 1.9)); }
// ---------- input ----------
const lean = { x: 0, z: 0 }, tgt = { x: 0, z: 0 }, keys = {};
addEventListener('keydown', e => { initAudio(); const held = keys[e.key]; keys[e.key] = 1; if (mode === 'bull' && !held && !e.repeat) { if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') doBuck(); if (e.key === 'ArrowLeft' || e.key === 'a') doJerk(-1); if (e.key === 'ArrowRight' || e.key === 'd') doJerk(1); } if ((e.key === ' ' || e.key === 't') && ui === 'play' && mode === 'ride') doTrick(); });
addEventListener('keyup', e => { keys[e.key] = 0; });
let touchO = null, touchT = 0, touchId = null, latchUntil = 0, lastM = null, latchMove = null;
const DRAG_FULL = 46, DEAD = 6;            // px for full lean; small wobble at touch-down is ignored
const HAS_TOUCH = 'ontouchstart' in window, DBG = q.get('debug') === '1';
const axis = d => { const a = Math.abs(d) - DEAD; return a <= 0 ? 0 : Math.sign(d) * Math.min(1, a / (DRAG_FULL - DEAD)); };
const IN = { start: 0, move: 0, end: 0, cancel: 0, taken: 0, lost: 0, ui: 0, held: 0 };   // what the game actually received
// ---- swipe trail: draws every finger movement the game receives ----
let trail = [], flashes = [];
function drawTop(now, dt) {   // the lean words, the marks and the finger trail, straight into the picture
  over.begin(); over.cue(now, dt, ui === 'menu'); drawAim(now); if (mode === 'bull' && ui === 'play' && !S.over) { over.bar(S.herGrip, 0); over.bar(S.B.dizzy, 1); } over.button(now);
  if (trail.length) trail = trail.filter(p => now - p.t < 520); if (flashes.length) flashes = flashes.filter(f => now - f.t < 560);
  for (let i = 1; i < trail.length; i++) { const p = trail[i], o = trail[i - 1]; if (p.s !== o.s) continue; const k = 1 - (now - p.t) / 520; over.line(o.x, o.y, p.x, p.y, 3 + 11 * k, [1, (150 + 60 * k) / 255, 70 / 255], .85 * k, 14 * k); }
  for (const f of flashes) { const k = 1 - (now - f.t) / 560, c = Math.cos(f.a), s = Math.sin(f.a), e = 20 + 10 * (1 - k), tip = [f.x + 6 * c, f.y + 6 * s]; for (const g of [-1, 1]) over.line(f.x - 14 * c - g * e * s, f.y - 14 * s + g * e * c, ...tip, 6, over.GREEN, k, 16); }
  over.draw(); }
// ---- the warning: three marks light up one after the other, pointing the way to swipe. Knock, knock, now.
const AIM = { d: [1, 0], k: 0, res: null, last: 0 };
const MARK = [[[-13, -23], [1, -13], [15, 1], [4, 10], [-15, 27], 5], [[-16, -26], [-1, -11], [13, -2], [1, 12], [-11, 24], 23], [[-12, -28], [5, -15], [17, 2], [2, 9], [-17, 25], 71]].map(([a, b, c, d, e, s]) => {   // three strokes of a fat marker, each one pulled by hand: heavy where the hand turns, thin and dry where it lifts
    const q = new Path2D(), rr = (z => () => (z = (z * 16807) % 2147483647) / 2147483647)(s * 7919), L = [], R = [], n = 15; for (const [x0, x1, x2, w0, w1] of [[a, b, c, 4.6, 6.6], [c, d, e, 6.4, 2.2]]) for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, x = u * u * x0[0] + 2 * u * t * x1[0] + t * t * x2[0], y = u * u * x0[1] + 2 * u * t * x1[1] + t * t * x2[1], tx = 2 * u * (x1[0] - x0[0]) + 2 * t * (x2[0] - x1[0]), ty = 2 * u * (x1[1] - x0[1]) + 2 * t * (x2[1] - x1[1]), l = Math.hypot(tx, ty) || 1, w = w0 + (w1 - w0) * t; L.push([x - ty / l * (w + rr() * 1.1), y + tx / l * (w + rr() * 1.1)]); R.push([x + ty / l * (w + rr() * 1.1), y - tx / l * (w + rr() * 1.1)]); }
    const P = [...L, ...R.reverse()]; P.forEach((v, i) => { const o = P[(i + 1) % P.length], m = [(v[0] + o[0]) / 2, (v[1] + o[1]) / 2]; i ? q.quadraticCurveTo(v[0], v[1], m[0], m[1]) : q.moveTo(m[0], m[1]); }); q.closePath(); return q; });
const over = makeOver(renderer, MARK); over.size(W, H, SHEET); document.fonts.load("40px Marker").then(() => over.ready(['LEAN LEFT', 'LEAN RIGHT', 'LEAN BACK', 'LEAN FORWARD', 'HOLD ON', ...PRAISE]), () => {});
function drawAim(now) { const dt = Math.min(.05, (now - AIM.last) / 1000); AIM.last = now; const bc = S.B.call, m = ui !== 'play' || S.over || S.trick ? null : mode === 'bull' ? bc && { phase: bc.p < bc.wT ? 'windup' : 'active', p: bc.p, wT: bc.wT } : S.move && !S.move.free ? S.move : null, r = AIM.res && now - AIM.res.t < 420 ? AIM.res : null; AIM.k += ((m || r ? 1 : 0) - AIM.k) * Math.min(1, dt * 14); if (AIM.k < .02) return;
  const land = W > H; AIM.sx = (AIM.sx || 0) + ((!land && S.trickReady ? 1 : 0) - (AIM.sx || 0)) * Math.min(1, dt * 9);   // the trick button is up on the right: the marks make room for it
  const s = land ? Math.min(1.25, H / 380) : Math.min(1.7, W / 300) * (1 - .14 * AIM.sx), cx = land ? W * .23 : W * (.5 - .14 * AIM.sx), cy = Math.min(land ? H * .66 : H - over.low - 178 * Math.min(1.15, H / 760), over.top - 12 - 68 * s), u = m ? (m.phase === 'windup' ? m.p / m.wT : 1.2) : 1.2, [dx, dy] = AIM.d, an = Math.atan2(dy, dx), k = AIM.k, ca = Math.cos(an), sa = Math.sin(an), on2 = (x, y) => [cx + x * ca - y * sa, cy + x * sa + y * ca];
  over.patch(cx, cy, 104 * s, 104 * s, .72, .46, .6, k);
  if (m && (mode === 'bull' ? S.B.n <= 5 : S.calls <= 4) && rides < 4) { const ph = (now / 950) % 1, x0 = (-86 + 172 * Math.max(0, ph - .38)) * s, x1 = (-86 + 172 * ph) * s; over.line(...on2(x0, 0), ...on2(x1, 0), 30 * s, [1, .80, .47], Math.sin(Math.PI * ph) * .55 * k, 0, 3); }   // the first few calls also show the swipe itself
  const nudge = m && m.phase === 'active' ? 9 * s : 0, col = r ? (r.good ? over.GREEN : over.RED) : m && CUE.has('good') ? over.GREEN : over.GOLD;
  for (let i = 0; i < 3; i++) { const on = Math.min(1, Math.max(0, (u - .06 - i * .31) / .10)), z = s * (1 + .22 * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - .06 - i * .31) / .24)))), [x, y] = on2((i - 1) * 42 * s + nudge, 0); over.mark(i, x + 2.2 * z, y + 3.4 * z, z, an, over.INK, k * .75); over.mark(i, x, y, z, an, on > .02 || r ? col : over.PALE, k * (.26 + .74 * on)); } }
let strokeN = 0, steerT = 0;   // when the steering finger last really moved
function beginInput(id, x, y, target) { if (target && target.closest && target.closest('#menu,#sheet,#overCard,#gearBtn,#buckBtn,#trickBtn')) return false; if (ui !== 'play' || S.over || paused) return false;
  touchId = id; touchO = [x, y]; lastM = [x, y]; touchT = performance.now(); steerT = 0; latchUntil = 0; latchMove = null; yank.length = 0; yanked = null; strokeN++; trail.push({ x, y, t: touchT, s: strokeN }); return true; }
function moveInput(x, y) { if (!touchO) return; const now = performance.now(); if (Math.hypot(x - lastM[0], y - lastM[1]) >= 2) steerT = now; lastM = [x, y]; tgt.z = axis(x - touchO[0]); tgt.x = axis(y - touchO[1]); trail.push({ x, y, t: now, s: strokeN }); if (mode === 'bull') { if (now - touchT < 130) tgt.z = 0; flick(x, y, now); } }
// As the beast a finger does two things. Moving it fast is a yank (or a buck, when it goes up or down), counted the moment it is fast enough, never when it lifts. Resting it out to one side is a spin.
const yank = []; let yanked = null;
function flick(x, y, now) { yank.push([x, y, now]); while (yank.length > 2 && now - yank[0][2] > 95) yank.shift(); const [x0, y0, t0] = yank[0], dx = x - x0, dy = y - y0, side = Math.abs(dx) > Math.abs(dy) * .9, d = Math.max(Math.abs(dx), Math.abs(dy)), v = d / Math.max(16, now - t0), k = side ? dx > 0 ? 'right' : 'left' : 'buck';
  if (yanked) { if (v < .14 || (yanked !== k && d > 26)) yanked = null; else return; }
  if (d < 28 || v < .42) return; yanked = k; yank.length = 0; flashes.push({ x, y, t: now, a: side ? (dx > 0 ? 0 : Math.PI) : (dy > 0 ? Math.PI / 2 : -Math.PI / 2) }); IN.taken++; side ? doJerk(Math.sign(dx)) : doBuck(); }
function endInput(x, y, up) {
  if (touchO) { if (x == null) [x, y] = lastM || touchO;
    const dx = x - touchO[0], dy = y - touchO[1], dist = Math.hypot(dx, dy), dtT = performance.now() - touchT;
    if (mode === 'bull' && !S.over && up && dtT < 220 && dist < 14) doBuck();
    else if (mode === 'ride' && S.trickReady && up && dtT < 300 && dist < 16) doTrick();
    else if (mode === 'bull') { if (!yanked && up && !S.over && dist > 26 && dtT < 260) Math.abs(dx) > Math.abs(dy) ? doJerk(Math.sign(dx)) : doBuck(); }   // a short lazy swipe still counts
    else if (dist > 16 && dtT < 900) {     // swipe: hold that lean until the move it answered resolves
      if (mode === 'ride') { if (Math.abs(dx) > Math.abs(dy)) { tgt.z = Math.sign(dx); tgt.x = 0; } else { tgt.x = Math.sign(dy); tgt.z = 0; } }
      latchUntil = performance.now() + 520; latchMove = S.move || null; IN.taken++;
      flashes.push({ x, y, t: performance.now(), a: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : Math.PI) : (dy > 0 ? Math.PI / 2 : -Math.PI / 2) });
    } else if (dist <= 16) IN.lost++; else if (dist > 16) IN.held++; }
  touchO = null; touchId = null; lastM = null;
  if (performance.now() >= latchUntil) { tgt.x = tgt.z = 0; } }
if (HAS_TOUCH) {   // iPhone: raw touch events still carry the finger's position even when the browser cancels the touch
  // Whichever finger is moving steers. A thumb left on the trick button or the side of a hand on the glass must never swallow the next swipe.
  const hands = new Map(), busy = () => touchId !== null && performance.now() - steerT < 140, far = (t, h) => Math.hypot(t.clientX - h.x, t.clientY - h.y);
  const steer = (id, x, y, target) => { const old = hands.get(touchId), o = touchO, T = touchT; if (!beginInput(id, x, y, target)) return false; if (old) { old.o = o; old.T = T; } return true; };
  const lifted = (e, up) => { for (const t of e.changedTouches) { hands.delete(t.identifier); if (t.identifier === touchId) endInput(t.clientX, t.clientY, up); }
    if (mode === 'bull' && touchId === null && ui === 'play' && !S.over) for (const [id, h] of hands) if (h.o) { touchId = id; touchO = h.o; touchT = h.T; lastM = [h.cx, h.cy]; tgt.z = axis(h.cx - h.o[0]); tgt.x = axis(h.cy - h.o[1]); h.o = null; break; } };   // the finger that was holding a spin gets it back
  addEventListener('touchstart', e => { initAudio(); IN.start++; const on = new Set([...e.touches].map(t => t.identifier)), now = performance.now(); for (const id of [...hands.keys()]) if (!on.has(id)) hands.delete(id);
    if (touchId !== null && !on.has(touchId)) { touchO = null; touchId = null; }   // stale finger: let the new one drive
    for (const t of e.changedTouches) { const x = t.clientX, y = t.clientY, at = q => !!(e.target && e.target.closest && e.target.closest(q)); hands.set(t.identifier, { x, y, cx: x, cy: y, t: now, no: at('#menu,#sheet,#overCard,#gearBtn'), btn: at('#buckBtn,#trickBtn') }); if (!busy() && !steer(t.identifier, x, y, e.target)) IN.ui++; } }, { passive: true });
  addEventListener('touchmove', e => { const now = performance.now(); for (const t of e.changedTouches) { const h = hands.get(t.identifier), x = t.clientX, y = t.clientY; if (h && now - h.t > 160) { h.x = h.cx; h.y = h.cy; h.t = now; } if (h) { h.cx = x; h.cy = y; }
      if (t.identifier !== touchId && h && !h.no && !(h.btn && mode === 'bull') && !busy() && far(t, h) > 16 && steer(t.identifier, h.x, h.y, null)) yank.push([h.x, h.y, h.t]);
      if (t.identifier === touchId) { IN.move++; moveInput(x, y); } }
    if (!e.target.closest || !e.target.closest('#sheet')) e.preventDefault(); }, { passive: false });
  addEventListener('touchend', e => { IN.end++; lifted(e, true); });
  addEventListener('touchcancel', e => { IN.cancel++; lifted(e, false); });
} else {           // mouse / pen
  addEventListener('pointerdown', e => { initAudio(); if (touchId !== null) return; beginInput(e.pointerId, e.clientX, e.clientY, e.target); });
  addEventListener('pointermove', e => { if (e.pointerId === touchId) moveInput(e.clientX, e.clientY); });
  addEventListener('pointerup', e => { if (e.pointerId === touchId) endInput(e.clientX, e.clientY, true); });
  addEventListener('pointercancel', e => { if (e.pointerId === touchId) endInput(null, null, false); });
}
function restart() { buildWorld(); }
let paused = false;
function setUi(u) {
  ui = u; if (u === 'over') overAt = performance.now(); if (u !== 'menu') lift(0); if (u !== 'play') $('say').classList.remove('show');
  $('menu').classList.toggle('show', u === 'menu'); document.body.classList.toggle('inmenu', u === 'menu');
  $('overCard').classList.toggle('show', u === 'over');
  const inGame = (u === 'play' || u === 'count' || u === 'over');
  $('topbar').style.visibility = u === 'play' || u === 'count' ? 'visible' : 'hidden';   // at the end the card says it all
  $('tip').style.visibility = u === 'play' ? 'visible' : 'hidden';
  put('best', u !== 'menu' ? bestWords() : '');
  if (u === 'menu') showStep(0);
  $('barLbl').style.display = $('dizLbl').style.display = mode === 'bull' && u === 'play' ? 'block' : 'none';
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
const SAY = { laya: .50, chad: .43, theda: .59 }, UNDER = .24;   // the announcer sits just over the beat, every name equally loud, and the beat keeps playing under him
async function callName(nm) { if (!AC) return; const o = await loadCalls(); if (!o || !o[nm] || (want || who) !== nm || ui !== 'menu' || STEPS[menuStep - 1] !== 'who') return; const t = AC.currentTime + .05; if (calling) { try { calling.g.gain.setTargetAtTime(0, t, .03); calling.s.stop(t + .2); } catch (x) {} }
  const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = o[nm]; g.gain.value = SAY[nm] || .5; s.connect(g); g.connect(master); s.start(t); calling = { s, g }; window.__called.push(nm); if (musicG) { musicG.gain.cancelScheduledValues(t); musicG.gain.setTargetAtTime(UNDER, t, .08); musicG.gain.setTargetAtTime(MUSIC_VOL, t + Math.max(.6, o[nm].duration - .45), .3); } }
const say = (his, hers) => who === 'chad' ? his : hers;
const STEPS = ['mode', 'who', 'stage', 'look']; let menuStep = 0, picking = false, want = null, pumping = null, nudge = null;
function whoDots() { document.querySelectorAll('#whoDots i').forEach((d, i) => d.classList.toggle('on', RIDERS[i] === (want || who))); }
// A tap answers at once: the name, the dot and the announcer change right away, and no tap is ever dropped. If that rider is still being saddled the seat is empty for a moment, then they are on.
function setWho(step) { if (ui !== 'menu') return; hush = performance.now() + 450; want = RIDERS[(RIDERS.indexOf(want || who) + step + RIDERS.length) % RIDERS.length]; whoDots(); nameTag(want); callName(want); if (nudge) nudge(); if (!pumping) pumping = mountUp().finally(() => { pumping = null; }); }
async function mountUp() { while (want && want !== who) { const nm = want, k = rkey(nm, world);
    if (!DONE.has(k)) { const slow = setTimeout(() => { if (rider) rider.root.visible = false; $('whoDots').classList.add('wait'); }, 90); let bad = false; await Promise.race([hurry([k], () => readyRider(nm, world)).catch(x => { if (x !== LATER) console.warn(x); bad = true; }), new Promise(r => { nudge = r; })]); nudge = null; clearTimeout(slow); if (want !== nm) continue; if (bad) { want = null; nameTag(who); break; } if (!DONE.has(k)) continue; }   // tapped all the way round to the same rider: he is still not in, so keep waiting
    who = nm; buildWorld(); }
  want = null; if (rider) rider.root.visible = true; $('whoDots').classList.remove('wait'); whoDots(); }
function showStep(n) { menuStep = n; picking = false; $('playBtn').style.display = n === 0 ? '' : 'none'; $('menu').classList.toggle('whoStep', STEPS[n - 1] === 'who'); whoDots();
  document.querySelectorAll('#menu .segRow.pick').forEach(r => { r.classList.toggle('cur', n > 0 && r.dataset.k === STEPS[n - 1]); r.querySelectorAll('.seg').forEach(x => x.classList.remove('on')); }); if (STEPS[n - 1] === 'who') { nameTag(want || who); callName(want || who); } }
document.querySelectorAll('.segRow .seg').forEach(s => s.addEventListener('click', () => {
  initAudio(); const k = s.parentElement.dataset.k, v = s.dataset.v; if (!k || !v) return;
  if (s.closest('#menu')) { if (picking || ui !== 'menu' || k !== STEPS[menuStep - 1]) return; picking = true; s.classList.add('on');
    if (k === 'mode') mode = v; else if (k === 'stage') stageName = v; else if (k === 'look') look = v;
    setTimeout(() => { if (menuStep < STEPS.length) showStep(menuStep + 1); else startRide(); }, 130); return; }
  if (k === 'mode' && v !== mode) { mode = v; buildWorld(); }
  else if ((k === 'stage' && v !== stageName) || (k === 'look' && v !== look)) { const st = k === 'stage' ? v : stageName, lk = k === 'look' ? v : look; if (starting) return; starting = true;
    mounted(st, lk).catch(x => console.warn(x)).then(() => { starting = false; stageName = st; look = lk; buildWorld(); syncSegs(); if (ui !== 'menu' && ui !== 'count') setUi(ui); }); return; }
  else if (k === 'snd') { sndOn = v === 'on'; if (master) master.gain.value = sndOn ? .8 : 0; }
  syncSegs(); if (ui !== 'menu' && ui !== 'count') setUi(ui);
}));
let starting = false, covered = false;   // covered: the rope is in front of everything, so nothing behind it needs drawing
function saddle() { const b = $('boot'); if (!b) return; b.style.display = ''; window.__rope(0); requestAnimationFrame(() => b.classList.remove('gone')); }
async function saddled(under) { const b = $('boot'); if (!b) { if (under) under(); return; } await window.__roped(); if (under) under(); b.classList.add('gone'); setTimeout(() => { if (b.classList.contains('gone')) b.style.display = 'none'; }, 420); }
async function startRide() {
  initAudio(); if (starting) return; starting = true; let up = false; const slow = setTimeout(() => { up = true; saddle(); setTimeout(() => { if (starting) covered = true; }, 380); }, 220);
  try { expect([...(stageName === 'rodeo' ? ['horse', 'range'] : ['club']), 'people', who], p => up && window.__rope(p * .7)); if (pumping) await pumping; creep = { p: .7, on: () => up && window.__rope }; await mounted(stageName, look); } catch (x) { console.warn(x); } clearTimeout(slow); creep = null;
  if (up) await saddled(() => { covered = false; buildWorld(); post.comp.render(); wasDrawn(world); }); else buildWorld(); starting = false;   // the first picture of a new stage is drawn while the rope still covers it
  if (mode === 'bull') over.words(BEAST_WORDS); else over.sign(sigSign()); keepPrograms(); trickCue(false); setUi('count'); $('sheet').classList.remove('show'); paused = false;
  document.body.classList.add('counting'); banner('', mode === 'bull' ? say('FEEL HIM SLIP. FLICK THAT WAY ON THE BEAT.', 'FEEL HER SLIP. FLICK THAT WAY ON THE BEAT.') : 'SWIPE WHERE THE ARROW POINTS');
  const seq = rides++ ? ['1', 'RIDE!'] : ['3', '2', '1', 'RIDE!'], go = seq.length - 1; let k = 0;   // the long count is only for the first ride. After that you are back on in a second
  const tick = () => {
    if (ui !== 'count') return;
    if (k >= seq.length) { $('count').textContent = ''; document.body.classList.remove('counting'); banner('', ''); setUi('play'); return; }
    const c = $('count'); c.textContent = seq[k]; c.style.fontSize = k < go ? '' : fitted(seq[k], W * .86, Math.min(H * .34, 200)) + 'px'; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
    if (k < go) sThud(false); else { room.nod(E, .34); sRoom('cheer', .20, { len: 2.6, over: 1.2 }); sWhoosh(); }
    k++; setTimeout(tick, k > go ? 450 : 620);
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
$('ovSwap').addEventListener('click', () => { if (starting) return; stageName = stageName === 'club' ? 'rodeo' : 'club'; startRide(); });
$('gearBtn').addEventListener('click', () => { initAudio(); const open = !$('sheet').classList.contains('show'); $('sheet').classList.toggle('show', open); paused = open && ui === 'play'; if (open) banner('PAUSED', ''); else if (!S.over) banner('', ''); syncSegs(); });
$('sheetClose').addEventListener('click', () => { $('sheet').classList.remove('show'); paused = false; if (!S.over) banner('', ''); });
$('buckBtn').addEventListener('pointerdown', e => { e.stopPropagation(); initAudio(); if (ui === 'play' && mode === 'bull' && !paused) doBuck(); });
$('trickBtn').addEventListener('pointerdown', e => { e.stopPropagation(); initAudio(); if (ui === 'play' && mode === 'ride' && !paused) doTrick(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && ui === 'play' && !S.over) { $('sheet').classList.add('show'); paused = true; banner('PAUSED', ''); syncSegs(); } });

// ---------- sim ----------
const RIDE_TRICKS = [null, [['nohands', 'NO HANDS!', 2.1], ['hatfan', 'HAT FAN!', 2.3], ['layback', 'LAYBACK!', 2.1]],
  [['spin', 'AROUND THE WORLD!', 2.4], ['scissor', 'SCISSOR KICK!', 2.3]], [['handstand', 'HANDSTAND!', 3.1], ['flair', 'FLAIR!', 3.1]]];
for (const n in MOVES) RIDE_TRICKS[MOVES[n].tier].push([n, MOVES[n].name, MOVES[n].dur]);   // the rest of the big and the crazy ones: moves.js
// Everybody has one signature move, once a ride, and it has to be earned: a few tricks first, then a clean run. A trick is worth 1, a big one 2, a crazy one 3.
const SIG = { tricks: 2, style: 5, run: 3, name: { laya: ['BLOW', 'A KISS'], chad: ['KICK', 'BACK'], theda: ['ON AIR'] } };
const SPECIAL = { laya: ['kiss', 'BLOW A KISS!', 3.7], chad: ['kick', 'KICKED BACK!', 3.8], theda: ['say', 'ON AIR!', 3.4] };
// LaTheda's: she goes on air. Her words, from her LTNB News feed in the LUber app
const LINES = [["I'm here for LAYA.|Are YOU here for LAYA?", 2.05], ["Hello! I am|LaTheda Nana-Booboo,|and I am here LIVE!", 3.85]]; let lineN = 0, airs = 0;   // she says one the first time, then only every third time: it stays special
const TALK = { from: .34 };   // her words are on the screen, never spoken
function goLive() { const [words, len] = LINES[lineN % LINES.length]; lineN++; const box = $('say'); box.textContent = ''; const tag = document.createElement('b'); tag.textContent = 'On air'; box.append(tag); for (const l of words.split('|')) { const d = document.createElement('div'); d.textContent = l.toUpperCase(); box.append(d); } box.classList.add('show'); S.trick.line = words; S.trick.len = len; }
function talking() { const tr = S.trick; if (!tr || !tr.line) return 0; const t = tr.t - TALK.from; if (t < 0 || t > (tr.len || 2)) return 0; return .28 + .28 * Math.sin(t * 21) * Math.sin(t * 6.3 + 1); }   // how wide her mouth is
// LAYA's: the kiss. Her real lips, thrown past the camera
const KISS = { list: [], tex: null };
function kisses(dt) { const tr = S.trick; if (tr && tr.n === 'kiss') { const u = tr.t / tr.dur; tr.sent = tr.sent || 0; if (tr.sent < 5 && u > .44 + tr.sent * .05) { const i = tr.sent++; if (!KISS.tex) { KISS.tex = new THREE.Texture(smile); KISS.tex.colorSpace = THREE.SRGBColorSpace; KISS.tex.needsUpdate = true; KISS.tex.userData.keep = true; }
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: KISS.tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0, rotation: (i % 2 ? -1 : 1) * (.1 + .05 * i) })); rider.bones.handL.getWorldPosition(sp.position); sB.copy(cam.position).sub(sp.position).normalize(); const side = sC.set(sB.z, 0, -sB.x).normalize(), g = i % 2 ? -1 : 1; sp.position.addScaledVector(sB, .16); sp.position.y += .05; sp.userData = { v: sB.clone().multiplyScalar(.34).addScaledVector(side, .34 + .12 * (i % 3)).add(new THREE.Vector3(0, .06 + .14 * ((i * 2) % 5) / 2, 0)), t: 0, g, s: .082 + .012 * (i % 3) }; if (bull) { const v = 2.2 + 1.6 * (S.I || 0); sp.userData.v.x += Math.sin(S.heading) * v; sp.userData.v.z += Math.cos(S.heading) * v; }   /* off her hand and away to one side, never across her face */ scene.add(sp); KISS.list.push(sp); if (i === 0) sWhoosh(); } }
  KISS.list = KISS.list.filter(sp => { const d = sp.userData; d.t += dt; if (d.t > 1.7 || !sp.parent) { if (sp.parent) sp.parent.remove(sp); sp.material.dispose(); return false; } sp.position.addScaledVector(d.v, dt); const s = d.s * (.6 + .8 * d.t); { sA.setFromMatrixPosition(rider.bones.head.matrixWorld); sA.y += .07; sA.applyMatrix4(cam.matrixWorldInverse); sB.copy(sp.position).applyMatrix4(cam.matrixWorldInverse); const hx = sA.x / -sA.z, hy = sA.y / -sA.z, z = Math.max(.3, -sB.z); let dx = sB.x / z - hx, dy = sB.y / z - hy; const q = Math.hypot(dx, dy * 1.2) || 1e-6, need = .19 / -sA.z + s * 1.25 / z; if (q < need) { if (q < .01) dx = d.g * .01; const f = (need / q - 1) * Math.min(1, dt * 16) * z; sp.position.addScaledVector(sC.setFromMatrixColumn(cam.matrixWorld, 0), dx * f).addScaledVector(sC.setFromMatrixColumn(cam.matrixWorld, 1), dy * f); } }   /* and if one is about to cross her face on the screen, it slides round it */ sp.scale.set(s * SMILE_ASPECT, s, 1); sp.material.opacity = Math.min(1, d.t * 7) * Math.min(1, (1.7 - d.t) * 2.2); return true; }); }
const TIER_AT = [0, 3, 6, 10], TIER_BTN = ['', 'TRICK', 'BIG<br>TRICK', 'CRAZY<br>TRICK'];
const sigSign = () => ({ sig: say('HIS SIGNATURE', 'HER SIGNATURE'), lines: SIG.name[who], ...(H < 640 && W < H ? { w: 138, h: 108 } : { w: 164, h: 126 }) });   // the same two sizes as #trickBtn.t4 in screens.js
function trickCue(on) { const tb = $('trickBtn'), tier = S.earned || 0; tb.innerHTML = tier > 3 ? 'SIGNATURE' : TIER_BTN[tier] || 'TRICK'; tb.className = on && mode === 'ride' ? 'disp show t' + tier : 'disp'; placeTrick(); $('buckBtn').classList.toggle('whip', !!(on && mode === 'bull')); put('buckBtn', on && mode === 'bull' ? 'TRICK' : 'BUCK'); }
function placeTrick() { const tb = $('trickBtn'); if (!tb.classList.contains('show')) return over.offer(null); if (tb.classList.contains('t4')) return over.offer({ ...sigSign(), x: tb.offsetLeft + tb.offsetWidth / 2, y: tb.offsetTop + tb.offsetHeight / 2 }); const w = tb.offsetWidth, h = tb.offsetHeight, [bg, fg] = { t2: ['#ff9a3d', '#2a0714'], t3: ['#ff5f7e', '#fff6e8'] }[tb.className.match(/t\d/)[0]] || ['#ffb937', '#2a0714']; over.offer({ lines: tb.innerHTML.split('<br>'), w, h, x: tb.offsetLeft + w / 2, y: tb.offsetTop + h / 2, bg, fg }); }   // the button's face is drawn in the picture, right where the real one sits
function trickUnlock(tier) { tier = tier || 1; if (S.over || (S.trickReady && (S.earned || 0) >= tier)) return; S.trickReady = true; S.earned = Math.max(S.earned || 0, tier); trickCue(true); sThud(false); haptic(); if (tier > 3) { shout('SIGNATURE!', ''); document.body.classList.add('up'); wordsFor(1700); sSig(); glow('ride'); } }   // a signature move gets the whole room's attention
// How hard it is. The first call comes at once and the calls keep coming: a clear warning, hardly any wait between moves, a small shove if you miss. What is easy at the start is the shove, not the speed.
// Then the warning shortens and the shove grows. rookie: every fall before eight seconds gives a bit more of the easy part next time.
let rookie = 0, rides = 0; const WIND_SLOW = .62;   // the animal gathers itself a little slower than it throws. Lower than this it reads as slow motion
function ramp(a, b, t0, t1) { const x = Math.min(1, Math.max(0, (S.t - rookie * 2 - t0) / (t1 - t0))); return a + (b - a) * x * x * (3 - 2 * x); }
const THROW = .42, SNAP = 2;   // seconds one buck takes, and how much quicker the warning runs out once you have swiped the right way: the quicker you are, the quicker the next one comes
const EASE = { warn: () => ramp(.92, .58, 2, 20), gap: () => ramp(.18, .13, 2, 20), kick: () => ramp(.56, 2.3, 8, 32) * (S.missed ? S.missed > 1 ? S.landed || S.missed < 3 ? 2.2 : 4 : S.landed ? 1.55 : 2.05 : 1) };   // seconds, seconds, how hard it throws. One miss is a stumble. Miss again right after and it gets serious. Nobody stays on by doing nothing
function sTick(i) { sBurst(.05, [1000, 1350, 1900][i], [.34, .40, .52][i], 'bandpass'); }   // knock, knock, now
const PRAISE = ['NICE', 'CLEAN', 'SMOOTH', 'YES', 'EASY', 'THAT WAY']; let praised = -1;
function leanResult(good) {   // a good lean grows the streak; the streak earns bigger tricks; a miss only resets the streak
  AIM.res = { good, t: performance.now() }; if (good) { let i; do i = (Math.random() * PRAISE.length) | 0; while (i === praised); praised = i; $('cueT').textContent = PRAISE[i] + (S.streak ? ' x' + (S.streak + 1) : ''); haptic(); room.nod(E, .13); sRoom('clap', .07 + .012 * Math.min(8, S.streak), { from: .05 + Math.random() * .5, len: 1.1, over: .7, rate: .95 + Math.random() * .1 }); glow('trick'); } else $('cueT').textContent = 'HOLD ON'; $('cue').className = 'show ride word ' + (good ? 'good' : 'bad'); S.praise = .45;
  if (!good) { S.streak = 0; S.missed++; return; } S.missed = 0; S.landed++; S.streak++; if (!S.sig && S.tricks >= SIG.tricks && S.style >= SIG.style && S.streak >= SIG.run) { S.sig = true; return trickUnlock(4); } for (let t = 3; t >= 1; t--) if (S.streak >= (t === 1 && !S.tricks ? 2 : TIER_AT[t])) { if (t > (S.earned || 0)) trickUnlock(t); break; } }
function startTrick(n, name, dur) {
  S.trickReady = false; S.trick = { n, t: 0, dur }; S.lastTrick = n; S.tricks++; trickCue(false); S.trick.lvl = mode === 'ride' ? S.trickTier || 1 : 2; S.trick.peak = dur * peakOf(n); if (stageName !== 'club' && mode === 'ride' && !(S.air > .05)) { const sh = SHOTS[n], a = Math.atan2(-S.px, -33 - S.pz), off = k => Math.abs(Math.atan2(Math.sin(S.heading + k * sh.side - a), Math.cos(S.heading + k * sh.side - a))); S.flip = sh && !sh.turn && off(-1) < off(1) ? -1 : 1; }   /* the camera stands on whichever side has the stands behind the rider */ crowdUp(S.trick.lvl, S.trick.peak);
  const quiet = n === 'say' && !name; if (!quiet) sWhoosh(); haptic(); S.trickGear = S.gear || 1; S.got = pay(PTS.trick[S.trickTier || 1], S.trickGear); if (mode === 'ride') { S.pts += S.got; shout(name, '+' + num(S.got)); } else banner(name, ''); wordsFor(mode === 'ride' ? dur * 1000 + 120 : 1300); }
function trickBuck() { const p = pay(PTS.buck, S.trickGear); S.pts += p; S.got = (S.got || 0) + p;   // every buck ridden out while a trick is on pays too
  const c = document.body.classList; haptic(); if (!c.contains('shout') || c.contains('up')) return;   /* the trick's words are gone already: count it, say nothing */ if (!S.trick) wordsFor(700); const e = $('sub'); e.textContent = '+' + num(S.got); e.classList.add('show', 'pop'); setTimeout(() => e.classList.remove('pop'), 180); }
const glow = k => { if (stageObj && stageObj.neon) stageObj.neon.hit(k); };   // the club's neon answers what happens on the bull
function doTrick() {   // rider: she can't fall while she's doing a trick she earned
  if (mode !== 'ride' || !S.trickReady || S.trick || S.over) return;
  const tier = S.earned || 1, best = tier > 3, pool = RIDE_TRICKS[tier] && RIDE_TRICKS[tier].filter(t => does(who, t[0])), pick = !best && draw(who, tier, pool.map(t => t[0])), [n, nm, len] = best ? SPECIAL[who] : pool.find(t => t[0] === pick), speak = n === 'say' && airs++ % 3 === 0, name = speak ? '' : n === 'hatfan' && who === 'theda' ? 'MIC UP!' : nm, dur = speak ? LINES[lineN % LINES.length][1] + 1.25 : len;   // she has a microphone, not a hat
  if (S.move) S.move.free = true; $('cue').className = 'ride gone'; S.praise = 0; S.nextMove = Math.min(S.nextMove, .10);   // the animal does not stop for a trick: it goes right on bucking
  S.streak = 0; S.earned = 0; if (!best) S.style += tier; S.trickTier = tier; startTrick(n, name, dur); S.trick.v = Math.random() < .5 ? -1 : 1;   /* which way round it goes */ if (speak) goLive(); glow(best ? 'ride' : 'trick'); }
const ez = t => t * t * (3 - 2 * t), TPv = new THREE.Vector3(), TPq = new THREE.Quaternion(), TPe = new THREE.Euler(), TPw = new THREE.Quaternion(), TPu = new THREE.Quaternion(), TPt = new THREE.Vector3();
const TL = [0, 0];   // how far the ride itself has the rider leaning, before the trick turns the body
function trickBody(n, k, u) {   // runs after the lean is set on the rider's root
  const R = rider.root; TL[0] = R.rotation.x; TL[1] = R.rotation.z; const B = R.userData.base || (R.userData.base = R.position.clone()); R.position.copy(B); R.rotation.y = 0;
  if (!MOVES[n]) R.position.z -= S.seat * (/^(handstand|flair|kick)$/.test(n) ? 1 - ez(k) : 1);   // folded right forward, the seat slides back so the belly never lands on the handle
  if (!n || mode !== 'ride') return;
  const M = MOVES[n]; if (M) { const tr = S.trick; mount.getWorldPosition(TPt); moveBody(n, rider, k, u, { who, mount, seat: S.seat, v: window.__trickPose ? window.__trickPose.v : tr && tr.v, sink: SEAT - TPt.y }); if (tr && tr.n === n) { tr.did = tr.did || 0; const at = [...(M.land || []).map(x => [x, 1]), ...(M.click || []).map(x => [x, 0])].sort((a, b) => a[0] - b[0]); while (tr.did < at.length && u >= at[tr.did][0]) { if (at[tr.did++][1]) { sThud(false); S.shake = Math.max(S.shake, .25); dustBurst(bull ? bull.root.position : new THREE.Vector3()); haptic(); } else sBurst(.05, 1500, .4, 'bandpass'); } } return; }   // lands with a thud, clicks with a click
  if (n === 'spin') { R.rotation.y = Math.PI * 2 * ez(Math.min(1, Math.max(0, (u - .08) / .84))); R.position.y += .07 * Math.sin(Math.PI * u); }
  else if (n === 'layback') { R.rotation.x -= .34 * ez(k); }
  else if (n === 'kick') { const e = ez(k); R.rotation.x -= (mech ? 1.08 : .92) * e; R.position.y += (mech ? -.13 : -.075) * e + .07 * Math.sin(Math.PI * e); R.position.z -= .04 * e; }   // Chad lies back
  else if (n === 'say' || n === 'kiss') { const e = ez(k); R.rotation.y = -1.5 * e; R.position.y += .045 * e + .13 * Math.sin(Math.PI * e); R.position.z -= .12 * e; }   // sidesaddle, facing the camera
  else if (n === 'scissor') { R.position.y += .10 * k; R.rotation.x -= .35 * k; }
  else if (n === 'handstand' || n === 'flair') {   // up on the hands: shoulders straight over the handle, arms locked, feet in the air
    const e = ez(k), sc = R.scale.x, one = who !== 'chad', sh = rider.shoulder, th = (n === 'handstand' ? Math.PI * .985 : Math.PI * .54) * e, yaw = n === 'flair' ? Math.PI * 4 * ez(Math.min(1, Math.max(0, (u - .16) / .66))) : 0;
    TPq.setFromEuler(TPe.set(th, yaw, 0, 'YXZ')); const keep = TPw.copy(R.quaternion); R.quaternion.copy(TPq); const lean = 1 - .75 * e; R.quaternion.multiply(TPu.identity().slerp(keep, lean));
    const P = TPv.set(one ? sh.x : 0, sh.y, sh.z).multiplyScalar(sc).applyQuaternion(R.quaternion), T = TPt.set(one ? (n === 'handstand' ? .045 : 0) : 0, BAR.y + rider.arm * sc * .975 + (n === 'flair' ? .06 : .125), BAR.z).sub(P); R.position.lerp(T, e); R.position.y += (n === 'flair' ? .30 : .21) * Math.sin(Math.PI * Math.min(1, k)) * (1 - .6 * e); }
}
// where the camera goes for each big moment: how close, how high, what it looks at, how far around the horse, and a slow pan
const SHOTS = { kiss: { r: 2.75, y: 1.9, at: 1.66, side: 1.42, face: Math.PI / 2, turn: true }, kick: { r: 3.7, y: 2.1, at: 1.34, side: 1.25, face: 1.2, pan: .1, back: .001, turn: true }, say: { r: 2.95, y: 1.95, at: 1.62, side: 1.42, face: Math.PI / 2, turn: true }, nohands: { r: 3.9, y: 1.55, at: 1.82, side: 1.15, face: .85, pan: .22 }, hatfan: { r: 3.8, y: 1.6, at: 1.85, side: 1.15, face: .8, pan: -.2 }, layback: { r: 3.9, y: 2.25, at: 1.55, side: 1.3, face: 1.25, pan: .3 }, spin: { r: 4.0, y: 1.5, at: 1.75, side: 1.0, face: .8, pan: -.5 }, scissor: { r: 4.0, y: 1.25, at: 1.6, side: 1.2, face: 1.05, pan: .3 }, handstand: { r: 4.7, y: 1.05, at: 2.05, side: 1.2, face: 1.0, pan: .35 }, flair: { r: 4.6, y: 1.3, at: 1.95, side: 1.2, face: 1.1, pan: -.4 }, q8: { r: 4.2, y: 1.6, at: 1.72, side: .5, pan: .15 } }; for (const n in MOVES) SHOTS[n] = MOVES[n].shot;
const SEAT = 1.22, camP = new THREE.Vector3(), camYaw = () => .5 + .25 * Math.sin(S.t * .25);
function trickEnv(tr) { const d = Math.min(tr.dur, 3.4); return Math.max(0, Math.min(1, tr.t / (d * .22), (tr.dur - tr.t) / (d * .3))); }   // a longer one is held longer: she stays put until she has finished her line
// ---- be the beast: the rules are in beast.js
const BEAST_WORDS = ['JERK LEFT', 'JERK RIGHT', 'BUCK!', 'GOOD', 'PERFECT', 'BIG HIT', 'TOO SOON', 'TOO LATE', 'WRONG MOVE', 'NOT YET', 'HANGING ON', 'HUGE'];
const CALL = { left: ['JERK LEFT', 'dL', [-1, 0]], right: ['JERK RIGHT', 'dR', [1, 0]], buck: ['BUCK!', 'dU', [0, -1]] };
function beastSay(word, good, long) { $('cueT').textContent = word; $('cue').className = 'show ride word ' + (good ? 'good' : 'bad'); S.praise = long || .55; }
function beastTrick() {   // the beast's trick: big spin on the club bull, rear up on the stallion
  startTrick(stageName === 'club' ? 'spin' : 'rear', stageName === 'club' ? 'BIG SPIN!' : 'REAR UP!', 1.3); S.bstreak = 0; S.B.call = null; S.B.wait = .7; S.B.vf -= 3; S.shake = Math.max(S.shake, .8); $('buckBtn').classList.remove('hot');
  S.herGrip -= RULE.trick * (1 + .5 * S.B.dizzy); S.B.dizzy *= .4; const o = dig(S); if (o.gone) return throwRider(); beastSay(o.dug ? 'HANGING ON' : 'HUGE', !o.dug, 1.1); }
function beastMove(kind) {
  if (mode !== 'bull' || ui !== 'play' || paused || S.over || S.trick) return;
  if (kind === 'buck' && S.trickReady) return beastTrick();
  const B = S.B, res = judge(S, kind), hit = res === 'perfect' ? 1 : res === 'good' ? .74 : .42, dir = kind === 'left' ? -1 : kind === 'right' ? 1 : 0;
  if (!B.act || B.act.p > .45 || hit > .5) { B.act = { kind, dir, p: 0, hit }; sWhoosh(); }
  if (res === 'free') { if (kind === 'buck' && !B.call && S.praise <= 0) beastSay('NOT YET', false, .4); return; }
  answer(res, dir, hit); }
const doBuck = () => beastMove('buck'), doJerk = d => beastMove(d < 0 ? 'left' : 'right');
function answer(res, dir, hit) {
  const good = res === 'perfect' || res === 'good', B = S.B, o = settle(S, res); AIM.res = { good, t: performance.now() }; $('buckBtn').classList.remove('hot');
  if (good) { if (dir) B.vs += dir * (res === 'perfect' ? 4.4 : 2.8); else B.vf -= res === 'perfect' ? 5.6 : 3.8; S.shake = Math.max(S.shake, res === 'perfect' ? .6 : .3); S.landed++; haptic(); sThud(res === 'perfect'); if (res === 'perfect') { room.land(E, 1); sRoom('clap', .24); } else { room.nod(E, .16); sRoom('clap', .10 + .015 * Math.min(6, S.bstreak), { from: .05 + Math.random() * .5, len: 1.2, over: .7 }); } glow('trick'); }
  if (o.gone) return throwRider();
  beastSay(o.dug ? 'HANGING ON' : good ? (o.big ? 'BIG HIT' : res === 'perfect' ? 'PERFECT' : 'GOOD') + (S.bstreak > 1 ? ' x' + S.bstreak : '') : { soon: 'TOO SOON', late: 'TOO LATE', wrong: 'WRONG MOVE' }[res], good && !o.dug, o.dug ? 1.1 : 0);
  if (good && S.bstreak >= 4) trickUnlock(1); }
const BASK = .85, breather = () => S.trickTier > 2 ? BASK + .20 : .30, basking = () => { const l = (S.bask || 0) - S.t; return S.trick || S.over || l <= 0 ? 0 : Math.min(1, l / .34, (BASK - l) / .26); };   // after a crazy one there is a second to soak it up: an arm in the air, and no call until it is over
function step(dt) {
  settleShake(dt); crowdStepOn(dt); if (S.over) return; S.t += dt;
  if (S.trick) { S.trick.t += dt; if (!S.trick.went && S.trick.t >= S.trick.peak) { S.trick.went = true; crowdGo(S.trick.lvl); } if (S.trick.t >= S.trick.dur) { if (mode === 'ride' && S.trick.lvl > 2) S.bask = S.t + BASK; S.trick = null; S.fresh = true; if (mode === 'ride' && !S.move) S.nextMove = Math.max(S.nextMove, breather()); } }   // straight back to it
  const bE = basking(), tE = window.__trickPose ? window.__trickPose.k : S.trick ? trickEnv(S.trick) : bE, tN = window.__trickPose ? window.__trickPose.n : S.trick ? S.trick.n : bE ? 'bask' : '';
  const latched = (latchMove && S.move === latchMove) || performance.now() < latchUntil;
  if (latchMove && S.move !== latchMove) latchMove = null;
  if (!touchO && !latched) { tgt.x = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0); tgt.z = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0); }
  if (window.__auto) { if (mode === 'ride' && S.move) { tgt.x = S.move.mf; tgt.z = -S.move.mx; } else if (mode === 'ride') { tgt.x = tgt.z = 0; } else { tgt.x = Math.max(-1, Math.min(1, S.pitch / .5)); tgt.z = Math.max(-1, Math.min(1, S.roll / .4)); } }
  if (window.__bot && mode === 'ride') { const m = S.move, B = window.__bot; tgt.x = tgt.z = 0; if (m && !m.free) { if (m.bot === undefined) m.bot = Math.random() < B.p ? 1 : Math.random() < .5 ? 0 : -1; const el = m.phase === 'windup' ? m.p / .45 : m.wT / .45 + m.p; if (el > B.d) { tgt.x = m.mf * m.bot; tgt.z = -m.mx * m.bot; } } }   // a pretend player, for tools/test/ease.mjs
  lean.x += (tgt.x - lean.x) * Math.min(1, dt * 17); lean.z += (tgt.z - lean.z) * Math.min(1, dt * 17);
  const T = S.t; let pitch, roll, I;
  if (mode === 'bull') {
    I = .55; const B = S.B, club = stageName === 'club', spinning = Math.abs(lean.z) > .5 && !S.trick, now = runBeast(S, dt, spinning), c = B.call;
    if (S.praise > 0 && (S.praise -= dt) <= 0 && !c) $('cue').className = 'ride';
    if (now === 'call') { const [w, d, v] = CALL[c.kind]; $('cueT').textContent = w; $('cue').className = 'show ride ' + d; S.praise = 0; AIM.d = v; AIM.res = null; S.calls++; }
    if (now === 'gone') return throwRider(); if (now === 'late') answer('late', 0, 0); else if (c) { while (c.ticks < 3 && c.p > c.wT * (.06 + c.ticks * .31)) sTick(c.ticks++); if (c.ticks === 3 && c.p >= c.wT - .06) { c.ticks++; sBurst(.09, 620, .5, 'bandpass'); $('cue').classList.add('good'); if (c.kind === 'buck') $('buckBtn').classList.add('hot'); } }   // knock, knock, knock, now
    if (S.over) return; const a = B.act; let sw = 0, dir = 0, kick = 0; if (a) { a.p += dt / .58; if (a.p >= 1) B.act = null; else { sw = Math.sin(Math.PI * a.p) * a.hit; dir = a.dir; kick = dir ? 0 : 1; } }
    sway(S, dt);   // which way is the right of the screen, seen from the saddle
    if (!club) { let d = (S.heading - S.view) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; S.view += d * (1 - Math.exp(-dt * (spinning ? .25 : 1.5))); }   // the camera lets the horse spin, then swings in behind it again
    const A = club ? camYaw() : S.view + Math.PI, y = club ? S.yaw : S.heading, rx = Math.cos(A), rz = -Math.sin(A); B.lx = rx * Math.cos(y) - rz * Math.sin(y); B.lz = rx * Math.sin(y) + rz * Math.cos(y);
    S.coil = c && c.p < c.wT ? .55 * Math.min(1, c.p / c.wT) ** 2 : (S.coil || 0) * (1 - Math.min(1, dt * 12));
    const sk = 1 - Math.exp(-dt * 10), rear = tN === 'rear' ? tE : 0; S.sp += (kick * (1.05 * sw - .32 * (a ? Math.sin(Math.PI * Math.min(1, a.p * 2.4)) * (a.p < .417 ? a.hit : 0) : 0)) + dir * B.lz * .46 * sw - S.coil * .16 + .05 * Math.sin(2.1 * T) - S.sp) * sk; S.sr += (-dir * B.lx * .50 * sw + .05 * Math.sin(2.7 * T) + .10 * B.spin / 4 - S.sr) * sk;
    S.sh += ((kick ? .60 : dir ? .27 : 0) * sw - S.sh) * sk; S.hop = S.sh; pitch = S.sp - .78 * rear; roll = S.sr; S.pv = (pitch - S.pitch) / dt; S.rv = (roll - S.roll) / dt; S.pitch = pitch; S.roll = roll;
    B.spin += ((S.trick ? 0 : lean.z * (club ? 4.3 : 3.6)) + dir * 5.2 * sw + (tN === 'spin' ? 9.5 * tE : 0) - B.spin) * (1 - Math.exp(-dt * (dir ? 12 : 3.4))); S.spinV = club ? B.spin : -B.spin; if (club) S.yaw += B.spin * dt;
  } else {
    I = S.I = Math.min(1, .3 + S.t * .045);
    const M = S.move, slow = M && M.phase === 'windup' && !M.free ? WIND_SLOW : 1, dte = dt * slow;
    // pick the next move
    S.nextMove -= dt; if (S.praise > 0 && (S.praise -= dt) <= 0) $('cue').className = mode === 'ride' ? 'ride' : '';
    if (!M && S.nextMove <= 0 && !(S.trick && S.trick.dur - S.trick.t < .30)) {
      const dirs = [{ n: 'fwd', mx: 0, mf: 1, cue: 'LEAN BACK' }, { n: 'back', mx: 0, mf: -1, cue: 'LEAN FORWARD' }, { n: 'left', mx: -1, mf: 0, cue: 'LEAN RIGHT' }, { n: 'right', mx: 1, mf: 0, cue: 'LEAN LEFT' }];
      const pool = S.calls < 2 && !S.trick ? dirs.filter(x => x.mx && x.n !== S.was[0]) : S.was[0] && S.was[0] === S.was[1] ? dirs.filter(x => x.n !== S.was[0]) : dirs, d = pool[(Math.random() * pool.length) | 0];   // the first two are always one side, then the other. Never the same way three times
      const chain = S.chainNext; S.chainNext = false; if (!S.trick) { S.calls++; S.was = [d.n, S.was[0]]; S.praise = 0; }
      S.move = { ...d, phase: 'windup', p: 0, ticks: 0, wT: EASE.warn() * WIND_SLOW * (S.trick ? 1 : S.fresh ? 1.35 : chain ? .7 : 1), aT: THROW, imp: EASE.kick() };
      if (S.trick) Object.assign(S.move, { free: true, wT: .24, aT: .6 }); else { S.fresh = false;   /* the first call after a trick comes soon, and warns you longer */ { const c = document.body.classList; if (c.contains('shout') && !c.contains('up')) banner('', ''); }   /* a trick's name is gone before the next call is said */ $('cueT').textContent = d.cue; $('cue').className = 'show ride ' + (d.mf === 1 ? 'dD' : d.mf === -1 ? 'dU' : d.mx === -1 ? 'dR' : 'dL'); AIM.d = d.mf ? [0, d.mf] : [-d.mx, 0]; AIM.res = null; }
    }
    // run the move
    let mp = 0, mx = 0, mf = 0, coil = 0;
    if (S.move) {
      const m = S.move; m.p += dte;
      if (m.phase === 'windup') { const set = !m.free && lean.x * m.mf - lean.z * m.mx > .35; if (!m.free) $('cue').classList.toggle('good', set); if (set && m.p > m.wT * .22) m.p += dte * SNAP;   // swiped the right way already: the marks say so at once, and the buck does not keep you waiting
        coil = Math.min(1, m.p / m.wT); if (!m.free) while (m.ticks < 3 && coil > .06 + m.ticks * .31) sTick(m.ticks++); if (m.p >= m.wT) { m.phase = 'active'; m.p = 0; sWhoosh(); } }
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
        if (!m.free && !m.told && mp > .22 && good) { m.told = true; leanResult(true); }   // the payoff comes with the swipe, not when the whole throw is over
        if (!m.free && !m.told) { $('cue').classList.toggle('good', good); $('cue').classList.toggle('bad', !good && Math.abs(lean.x) + Math.abs(lean.z) > .4); }
        if (m.p >= m.aT) { m.phase = 'done'; S.move = null; if (!m.free && !m.told) $('cue').className = mode === 'ride' ? 'ride' : '';
          if (m.free) trickBuck(); else if (!m.told) leanResult((m.best || 0) > .35); S.shake = Math.max(S.shake, .3); dustBurst(bull ? bull.root.position : new THREE.Vector3()); sThud(false);
          const comboP = Math.min(.4, Math.max(0, (S.t - rookie * 2 - 10) * .04));
          if (S.trick) S.nextMove = .08; else if (m.free) S.nextMove = breather(); else if (Math.random() < comboP) { S.chainNext = true; S.nextMove = .14; } else { S.nextMove = EASE.gap(); } }
      }
    }
    // balance dot physics (lean only matters while the move hits)
    S.bvf += (-S.bf * 1.2 - S.bvf * 2.1) * dt;
    S.bvx += (-S.bx * 1.2 - S.bvx * 2.1) * dt;
    S.bf += S.bvf * dt; S.bx += S.bvx * dt;
    if (!S.move) { S.bf *= 1 - dt * .45; S.bx *= 1 - dt * .45; }
    const inTrick = !!S.trick; if (inTrick) { const h = 1 - Math.min(1, dt * 3); S.bf *= h; S.bx *= h; S.bvf *= h; S.bvx *= h; }
    // dramatic bull motion
    const AMP = Math.max(S.trick ? .74 : 0, .56 + .44 * Math.min(1, S.t / 16)) * (S.trick && MOVES[S.trick.n] ? 1 - (1 - (MOVES[S.trick.n].calm || 1)) * ez(tE) : 1);   // gentle at first, full fury by the third gear, and never gentle under a trick
    if (S.move && S.move.phase === 'active') coil = Math.max(0, 1 - mp * 2.6) ** 2;
    const swing = Math.sin(Math.PI * mp), cm = S.move ? S.move : null;
    const tell = cm && !cm.free ? ramp(1.75, 1, 4, 24) : 1;   // early on the bull shows its hand: it leans the other way first, big and clear
    let tp = -coil * .3 * tell * (cm && cm.mf ? cm.mf : cm && cm.mx ? .35 : 1) + (mf ? -mf * 1.12 * swing : 0), tr = (mx ? -mx * .52 * swing : 0) + coil * .16 * tell * 1.5 * (cm && cm.mx ? cm.mx : 0);
    tp = tp * AMP + .06 * Math.sin(2.1 * T); tr = tr * AMP + .05 * Math.sin(2.7 * T);
    const sk = 1 - Math.exp(-dt * 9); S.sp += (tp - S.sp) * sk; S.sr += (tr - S.sr) * sk; pitch = S.sp; roll = S.sr;
    const sit = S.trick && stageName === 'club' && SHOTS[S.trick.n]; S.spinV += ((mx && !sit ? mx * 4.4 * swing * AMP : 0) - S.spinV) * (1 - Math.exp(-dt * 7));
    if (sit) { let d = (camYaw() + (sit.pan || 0) * ez(S.air || 0) + sit.face + (sit.turn ? .10 : .30) * Math.sin(T * 2.3) - S.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; S.yaw += d * (1 - Math.exp(-dt * 4.2)); }   // the bull swings around so we see the rider's face, and it never stops moving
    S.yaw += S.spinV * dte;
    S.sh += ((mf ? .64 : mx ? .3 : 0) * swing * AMP - S.sh) * sk; S.hop = S.sh; S.coil = coil * AMP;
    S.pv = (pitch - S.pitch) / dt; S.rv = (roll - S.roll) / dt; S.pitch = pitch; S.roll = roll;
    if (!S.trick && Math.hypot(S.bx, S.bf) > 1) fall();
  }
  if (S.over) return;   // thrown: from this moment the fall moves the body, not the ride
  if (mech) { mech.pivot.rotation.set(-.1 + pitch * .7, S.yaw, roll * .6); mech.pivot.position.y = .58 + (S.hop || 0) * .4; mech.update(); }
  if (bull) {
    S.easy = (S.easy || 0) + ((mode === 'ride' && (S.trick ? S.trick.lvl > 2 : bE > 0) ? 1 : 0) - (S.easy || 0)) * (1 - Math.exp(-dt * 4));   // under a crazy trick it runs straighter and turns later, so the camera is not dragged off the crowd halfway through
    const edge = Math.min(1, Math.max(0, (Math.hypot(S.px, S.pz) - 6.5 - 4.5 * S.easy) / 4)); S.heading += dt * (.5 * Math.sin(.5 * T) + .25) * (1 - .8 * S.easy) * (mode === 'bull' ? .6 : 1) * (1 - edge) + (S.spinV || 0) * dt;   // it wanders, less and less the nearer it is to the rail
    const sp = (mode === 'bull' ? 2.6 - .45 * Math.min(4, Math.abs(S.spinV)) : 2.2 + 1.6 * I), r = Math.hypot(S.px, S.pz);
    const go = sp * (1 - .7 * Math.min(1, Math.max(0, (r - 11) / 4)) * Math.max(0, Math.cos(Math.atan2(S.px, S.pz) - S.heading)));   // heading for the rail it slows down to turn
    S.px += Math.sin(S.heading) * go * dt; S.pz += Math.cos(S.heading) * go * dt;
    // Well before the rail the horse curves back toward the middle. It used to snap round in one picture when it got there, and the camera with it.
    let w = (Math.atan2(-S.px, -S.pz) - S.heading) % (Math.PI * 2); if (w > Math.PI) w -= Math.PI * 2; if (w < -Math.PI) w += Math.PI * 2; if (Math.abs(w) < 2.5 || !S.side) S.side = Math.sign(w) || 1;   // facing straight out it keeps to the side it chose
    S.turn += (edge * Math.min(1, Math.abs(w)) * (Math.abs(w) < 2.5 ? Math.sign(w) : S.side) * 1.25 - S.turn) * (1 - Math.exp(-dt * 3)); S.heading += S.turn * dt; if (r > 16.5) { S.px *= 16.5 / r; S.pz *= 16.5 / r; }
    bull.root.position.set(S.px, 0, S.pz); bull.root.rotation.y = S.heading;
    bull.body.rotation.x = pitch * 1.1; bull.body.rotation.z = roll * .9;
    bull.body.position.y = Math.max(0, -pitch) * .22 + (S.hop || 0) - (S.coil || 0) * .13;
    const sq = Math.min(1, (S.hop || 0) * 1.5); bull.squash(1 + .05 * sq, 1 - .09 * sq + .06 * (S.coil || 0), 1 + .05 * sq);
    const trot = T * (6 + 4 * I); gallop(trot, 1, T);
    const tp = Math.floor(trot / Math.PI); if (tp !== S.lastTrot) { S.lastTrot = tp; if (!MANUAL) sBurst(.06, 120, .04); }
  }
  // rider counters the bull
  const vk = 1 - Math.exp(-dt * 8); S.vlx += (lean.x - S.vlx) * vk; S.vlz += (lean.z - S.vlz) * vk;
  const rlx = mode === 'bull' ? S.B.side * S.B.lz + S.B.fore : (S.vlx * .42 + (S.bf || 0) * .35) * (1 - tE);
  const rlz = mode === 'bull' ? -S.B.side * S.B.lx : (S.vlz * .4 + (S.bx || 0) * .3) * (1 - tE);
  rider.root.rotation.x = -pitch * .5 + rlx;
  rider.root.rotation.z = -roll * .5 + rlz;
  { const want = Math.min(.20, Math.max(0, rider.root.rotation.x - .32) * .36); S.seat = (S.seat || 0) + (want - (S.seat || 0)) * (1 - Math.exp(-dt * (want > (S.seat || 0) ? 26 : 4.5))); }   // slides back at once, comes home no faster than the back straightens
  trickBody(tN, tE, window.__trickPose ? (window.__trickPose.u || .5) : S.trick ? S.trick.t / S.trick.dur : 0);
  rider.torso.rotation.y = .22 * Math.sin(2.6 * T) + roll * .45;
  { const tr = S.trick, bask = !tr && S.t < (S.bask || 0), live = mode === 'ride' && (tr ? tr.t < tr.dur - (tr.lvl > 2 ? 0 : .45) : bask || S.q8 && S.t - S.qAt < 1.5); if (live && !bask) S.shot = SHOTS[tr ? tr.n : 'q8']; mount.getWorldPosition(camP); if (live) camP.lerp(sA.setFromMatrixPosition(rider.bones.chest.matrixWorld).setY(sA.y - .34), .85);   /* on a big moment the camera stays on the rider, even when the horse goes straight up */ if (live && S.shot.back) { const y = bull ? S.heading : S.yaw; camP.x -= Math.sin(y) * S.shot.back; camP.z -= Math.cos(y) * S.shot.back; } if (bull) { camP.x -= S.px; camP.z -= S.pz; } if (S.cc) S.cc.lerp(camP, 1 - Math.exp(-dt * (live ? 9 : 5))); else S.cc = camP.clone(); const on = !!(tr && tr.line && tr.t < (tr.len || 2) + TALK.from + .5); if (on !== !!S.sayOn) { S.sayOn = on; $('say').classList.toggle('show', on); } kisses(dt); S.air = Math.max(0, Math.min(1, (S.air || 0) + (live ? dt / .6 : -dt / .8))); }
  { const hit = Math.min(1, Math.abs(pitch) * 1.3 + Math.abs(roll) * 1.4), risk = mode === 'ride' ? Math.hypot(S.bx || 0, S.bf || 0) : 1 - (S.herGrip ?? 1), grit = Math.min(1, Math.max(0, hit - .3) * 1.5 + Math.max(0, risk - .5) * 1.4); const mv = S.move; rider.update(dt, scene, { show: window.__show, heat: Math.min(1, Math.max(mode === 'bull' ? S.B.act ? 1 : S.B.call ? .5 : 0 : mv ? (mv.phase === 'active' ? 1 : .55) : 0, Math.abs(pitch) * 1.5 + Math.abs(roll) * 1.6 - .12, risk * .9)), trick: tN && mode === 'ride' ? { soak: !!(S.trick && S.trick.went && S.trick.lvl > 2 && S.trick.peak < S.trick.dur * .82), n: tN, k: tE, move: MOVES[tN], c: moveBody.c, lean: TL, stay: MOVES[tN] ? moveBody.c.stay : 1 - ez(tE), eye: cam.position, u: window.__trickPose ? (window.__trickPose.u || .5) : S.trick ? S.trick.t / S.trick.dur : 0 } : null, mood: tN === 'kiss' || tN === 'kick' ? { smile: 1, grit: 0, yell: 0, brow: .4 } : tN === 'say' ? { smile: .45, grit: 0, yell: .78 * Math.max(0, Math.min(1, window.__talk ?? talking())), brow: .5 } : { smile: Math.max((1 - grit) * (.55 + .4 * Math.min(1, E.join)), tE * .9), grit: grit * .85 * (1 - tE), yell: tE * .6, brow: .3 * (1 - grit) } }); }
  if (mode === 'ride' && S.t >= 8 && !S.q8) { S.q8 = true; S.qAt = S.t; if (S.trick) room.nod(E, .2); else { room.land(E, 2); sRoom('cheer', .36); } glow('ride');   /* in the middle of a trick they are holding their breath: that one comes first */ if (!S.trick) { shout('YEEHA!', 'QUALIFIED RIDE +' + num(PTS.eight)); document.body.classList.add('up'); } /* up top, so it never lands on the next call */ if (!S.trick) wordsFor(1600); }
  if (mode === 'ride') { const gear = gearAt(S.t); if (gear > (S.gear || 1)) { S.gear = gear; room.nod(E, .22); const tb = $('time'); tb.style.transition = 'transform .16s'; tb.style.transform = 'scale(1.32)'; setTimeout(() => { tb.style.transform = ''; }, 180); if (!S.trick && !document.body.classList.contains('shout')) { banner('', 'GEAR ' + gear + '. POINTS x' + gear); wordsFor(1100); } } }   // a trick's name is never wiped for it: the gear is up top as well
  S.ride = S.t; if (mode === 'ride') S.score = total(S);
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
  S.over = true; $('cue').className = 'ride gone'; $('buckBtn').classList.remove('hot', 'whip'); crowdFell(); glow('fall'); sSting(); sBite(); S.bestThrow = S.bestThrow ? Math.min(S.bestThrow, S.ride) : S.ride;
  detachRider(14.5);   // the words land when the body does
  S.say = ['YEEHA!', say('THREW HIM IN ', 'THREW HER IN ') + S.ride.toFixed(1) + 's']; showOver(S.ride);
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
  document.body.classList.add('thrown'); S.ft = 0; S.fh = mode === 'bull' ? S.view : S.heading; S.fca = ca; S.fside = side; S.shake = .7; S.hits = 0; S.fvel = vel; S.legs = 0; S.gait = S.t * 8;
  S.lid = null; S.body = makeFall(rider, { vel, dir, spin: 1.35 + Math.random() * .75, solid, near, top: club ? .68 : 0, edge: club ? MAT[0] : 0, base: club ? MAT[1] : 0, grip: 10, bounce: club ? .20 : .15, hit: (v, at) => { S.hits++; if (S.hits === 1) { if (S.say) banner(...S.say); S.say = null; sThud(true); dustBurst(at, true); S.shake = Math.max(S.shake, .5); haptic(); } else if (v > 1.6 && S.hits < 5) { sThud(false); } } });
  const hatN = rider.bones.hat || (rider.hat.visible ? rider.hat : null); S.lid = hatN ? makeHat(hatN, rider.root.scale.x, vel.clone().multiplyScalar(.7).add(sB.set((Math.random() - .5) * 1.2, 1.4, (Math.random() - .5) * 1.2)), { solid, brim: rider.bones.hat ? .15 : .21, crown: .12 }) : null; if (S.lid) S.lid.start(rider.root);
  S.fc = null; camStep(); S.fc = { p: cam.position.clone(), l: null };
}
function showOver(t) {
  const ride = mode === 'ride', box = $('tally'); $('ovTime').textContent = ride ? num(S.score) : t.toFixed(1) + 's';
  $('ovLbl').textContent = !ride ? say('THREW HIM IN', 'THREW HER IN') + (S.tricks ? '. ' + S.tricks + (S.tricks > 1 ? ' TRICKS' : ' TRICK') : '') : S.was0 && S.score > S.was0 ? 'NEW BEST' : S.was0 && S.score < S.was0 ? num(S.was0 - S.score) + ' OFF YOUR BEST' : S.q8 ? 'QUALIFIED RIDE' : 'YOUR SCORE';
  if (ride) { S.shown = S.score; put('time', num(S.score)); }
  box.textContent = ''; box.classList.toggle('on', ride); if (ride) for (const [what, points] of tally(S)) { const row = document.createElement('div'), a = document.createElement('span'), b = document.createElement('span'); a.textContent = what; b.textContent = num(points); row.append(a, b); box.append(row); }
  trickCue(false);
  setTimeout(() => { if (S.over && (ui === 'play' || ui === 'over')) setUi('over'); }, 1700);
}
function fall() {
  S.over = true; S.fell = true; glow(S.t >= 8 ? 'ride' : 'fall'); sBite(); S.score = total(S); S.was0 = S.best; crowdFell(); if (S.score > S.best) { S.best = S.score; store('yeeha.score', String(S.best)); } rookie = S.t < 8 ? Math.min(3, rookie + 1) : 0; $('cue').className = mode === 'ride' ? 'ride' : '';
  detachRider(0);
  S.say = [S.t >= 8 ? 'YEEHA!' : 'BUCKED OFF', S.t >= 8 ? 'QUALIFIED. ' + S.t.toFixed(1) + 's' : '']; showOver(S.ride);
}
// every hoof that comes down throws dust: how hard it lands decides how much
const HF = ['fL', 'fR', 'hL', 'hR'].map(k => ({ k, p: new THREE.Vector3(), x: 0, z: 0, y: 9, top: 0 })), HT = new THREE.Vector3();
function hoofDust(dt) { const d = world && world.dust; if (!d || !bull) return; for (const h of HF) { const b = bull.legs[h.k].foot; b.updateWorldMatrix(true, false); h.p.copy(HT.set(0, -.19, .05)).applyMatrix4(b.matrixWorld); const y = h.p.y; if (h.y < 8) { const vx = (h.p.x - h.x) / dt, vz = (h.p.z - h.z) / dt; h.top = Math.max(h.top, y); const vy = (h.y - y) / dt; if (y < .06 && h.top > .10 && vy < .6 && Math.abs(vx) + Math.abs(vz) < 40) { const hard = Math.min(1, Math.max(0, (h.top - .10) * 1.5)); d.kick(h.p.x, h.p.z, hard, Math.max(-2, Math.min(2, vx)), Math.max(-2, Math.min(2, vz))); h.top = 0; } } h.y = y; h.x = h.p.x; h.z = h.p.z; } d.step(dt); }
function dustBurst(p, land) {
  if (world && world.dust && land) { const c = Math.atan2(cam.position.x - p.x, cam.position.z - p.z); for (let i = 0; i < 5; i++) { const a = c + .9 + i * (Math.PI * 2 - 1.8) / 4, x = Math.sin(a), z = Math.cos(a); world.dust.kick(p.x + x * .55, p.z + z * .55, .4, x * 2.4, z * 2.4); } return; }   // someone landing: it goes out around them, not up over them
  if (world && world.dust) { for (let i = 0; i < 3; i++) world.dust.kick(p.x + (Math.random() - .5) * .5, p.z + (Math.random() - .5) * .5, .9); return; }
  S.puffT = 0;
  for (const u of window.__puffs) { u.sp.visible = true; u.sp.position.copy(p); u.sp.position.y = .25;
    const a = Math.random() * 6.283; const sp2 = .8 + Math.random() * 1.6;
    u.vx = Math.sin(a) * sp2; u.vz = Math.cos(a) * sp2; u.vy = .5 + Math.random() * .9;
    u.sp.scale.set(.5, .35, 1); u.sp.material.opacity = .5; }
}
function puffStep(dt) { hoofDust(dt);
  if (S.puffT < 0) return; S.puffT += dt; const k = S.puffT / 1.1;
  if (k >= 1) { S.puffT = -1; for (const u of window.__puffs) u.sp.visible = false; return; }
  for (const u of window.__puffs) { u.sp.position.x += u.vx * dt; u.sp.position.z += u.vz * dt; u.sp.position.y += u.vy * dt; u.vy -= 1.1 * dt;
    const sc = .5 + 2.1 * k; u.sp.scale.set(sc, sc * .7, 1); u.sp.material.opacity = .5 * (1 - k); }
}
function fallStep(dt) {
  crowdStepOn(dt); puffStep(dt); settleShake(dt); if (!S.body) return; if (world && world.dust) world.dust.clearOf(rider.bones.chest.getWorldPosition(TPt), Math.min(1, S.ft * 2.5)); S.ft += dt; const f = S.ft, d = Math.exp(-f * 1.1), ease = 1 - Math.exp(-dt * 6);
  // the animal carries on without its rider: a couple more bucks, then it settles
  S.pitch += (.55 * Math.sin(f * 7.4) * d - S.pitch) * ease; S.roll += (.18 * Math.sin(f * 5.1) * d - S.roll) * ease; S.coil = 0; S.spinV = (S.spinV || 0) * Math.exp(-dt * 1.6);
  if (mech) { S.hop = (S.hop || 0) * Math.exp(-dt * 4); S.yaw += S.spinV * dt; mech.pivot.rotation.set(-.1 * d + S.pitch * .7, S.yaw, S.roll * .6); mech.pivot.position.y = .58 + S.hop * .4; mech.update(); }
  if (bull) { S.hop = (S.hop || 0) + (Math.max(0, Math.sin(f * 7.4 - .9)) * .30 * d - (S.hop || 0)) * ease; const run = Math.min(1, .55 + f * .8) * (1 - Math.min(1, Math.max(0, (f - 2.6) / 2.2))), sp = 4.2 * run, r = Math.hypot(S.px, S.pz);
    let turn = S.fside * .35; if (r > 12) { const want = Math.atan2(-S.px, -S.pz) - S.heading; turn = Math.sin(want) * 1.6 + (Math.cos(want) < -.9 ? 1 : 0); } S.heading += turn * run * dt;
    S.px += Math.sin(S.heading) * sp * dt; S.pz += Math.cos(S.heading) * sp * dt; bull.root.position.set(S.px, 0, S.pz); bull.root.rotation.y = S.heading; bull.body.rotation.x = S.pitch; bull.body.rotation.z = S.roll * .9; bull.body.position.y = Math.max(0, -S.pitch) * .22 + S.hop; bull.squash(1, 1, 1);
    S.gait += dt * (4 + 7 * run); gallop(S.gait, run, S.t + f); }
  (mech || bull).root.updateMatrixWorld(true);
  S.body.update(dt); if (S.lid) S.lid.update(dt); const g = S.body.landed;
  rider.limp(dt, g < 0 ? { yell: 1, brow: .5 } : g < 1.1 ? { grit: 1 } : { smile: .55, grit: .12 }, ground, g < 0 ? 0 : Math.min(1, g * 1.6));
  // the camera turns to the rider and keeps the whole body above the score card
  const c = S.body.center(sA), port = W < H, D = port ? 4.7 : 4.3; c.y = Math.max(.25, Math.min(c.y, 2)); if (!S.fc.l) S.fc.l = new THREE.Vector3(stageName === 'club' ? 0 : S.px, 1.4, stageName === 'club' ? 0 : S.pz);
  const an = stageName === 'club' ? S.fca - S.fside * .25 : S.fh + Math.PI, goal = sB.set(c.x + Math.sin(an) * D, port ? 2.35 : 2.0, c.z + Math.cos(an) * D), k = Math.min(1, dt * (1.2 + 2.6 * Math.min(1, f * 1.6)));
  if (stageName === 'club') { const q = Math.hypot(goal.x, goal.z); if (q > 5.5) { goal.x *= 5.5 / q; goal.z *= 5.5 / q; } }
  S.fc.p.lerp(goal, k); sC.set(c.x, g < 0 ? c.y : c.y * .55 - (port ? .42 : .05), c.z);   /* in the air it looks straight at the body, so the head stays in the picture. It drops to make room for the card once they are down */ if (!port) { const s = D * Math.tan(cam.fov * Math.PI / 360) * cam.aspect * .30; sC.x += Math.cos(an) * s; sC.z -= Math.sin(an) * s; }   // sideways, the card sits on the right, so the rider goes left
  S.fc.l.lerp(sC, Math.min(1, dt * 5));
}
function updHud() {
  if (mode !== 'ride') { put('time', S.ride.toFixed(1) + 's'); put('clock', ''); }
  else if (S.over || S.t < S.hudAt || S.t - S.hudAt >= .099) { S.hudAt = S.t; const d = S.score - S.shown; S.shown += S.over || d <= 20 * (S.gear || 1) ? d : Math.ceil(d * .034) * 10; put('time', num(S.shown)); put('clock', Math.floor(S.t) + 's'); }   // ten times a second and no more. What a trick pays rolls up, it doesn't jump
  { const o = S.trick || (S.landed || 0) > 2 ? '0' : ''; if ($('tip').style.opacity !== o) $('tip').style.opacity = o; }   // once they have it, stop telling them
  const gc = $('gearChip'); put('gearChip', 'POINTS x' + (S.gear || 1)); gc.classList.toggle('show', mode === 'ride' && (S.gear || 1) > 1);
  put('best', bestWords());
}
function bestWords() { return mode === 'bull' ? (S.bestThrow ? 'BEST THROW ' + S.bestThrow.toFixed(1) + 's' : '') : S.best > 0 ? 'BEST ' + num(S.best) : ''; }
// ---------- camera ----------
// A hit is one soft thump of the camera that dies away in about a third of a second. It runs down by itself in every state of the game: riding, being the beast, falling.
function settleShake(dt) { if (S.shake > (S.shook || 0) + .02) S.thump = 0; S.thump = (S.thump || 0) + dt; S.shake = Math.max(0, S.shake - dt * 2.4); S.shook = S.shake; }
const thump = () => { const a = Math.min(1, S.shake), k = a * a, t = S.thump || 0; if (k < 1e-4) return; cam.position.y -= .075 * k * Math.sin(t * 27); cam.position.x += .035 * k * Math.sin(t * 19 + .6) * (S.t % 2 < 1 ? 1 : -1); };
const open = (r, far) => Math.max(r, Math.min(far, r + 1.1 * ez(Math.min(1, S.fan || 0))));   // a crazy one has landed: the camera glides back so you can see the whole place losing it
function camStep() {
  if (S.over && S.fc && S.fc.l) { cam.position.copy(S.fc.p); cam.lookAt(S.fc.l); thump(); return; }
  const near = ez(S.air || 0), sh = S.shot || SHOTS.q8, mixTo = (a, b) => a + (b - a) * near;   // a big moment: the camera leaves its spot and comes to the rider
  if (stageName === 'club') { const a = camYaw() + (sh.pan || 0) * near, r = mixTo(5.4, open(W > H ? sh.r * 1.12 : sh.r, 5.6)); const cc = S.cc || camP, cx = cc.x * near, cz = cc.z * near; cam.position.set(Math.sin(a) * r + cx, mixTo(2.1, sh.y + (cc.y - SEAT) * .3), Math.cos(a) * r + cz); cam.lookAt(cx, mixTo(1.5, sh.at + (cc.y - SEAT) * .8), cz); }
  else { const h0 = mode === 'bull' ? S.view : S.heading, hs = h0 + near * sh.side * (S.flip || 1), h = mode === 'bull' ? hs : hs + near * (sh.turn ? .35 : .85) * Math.sin(Math.atan2(-S.px, -33 - S.pz) - hs),   /* and it leans toward the stands, so there are people behind the trick */ r = mixTo(5.6, open(sh.r + .5, 6.2)), f = 1.2 * (1 - near), up = .38, cc = S.cc || camP, cx = S.px + cc.x * near, cz = S.pz + cc.z * near; cam.position.set(cx - Math.sin(h) * r, mixTo(2.3, sh.y + up + (cc.y - SEAT - up) * .3), cz - Math.cos(h) * r); cam.lookAt(cx + Math.sin(h0) * f, mixTo(1.4, sh.at + up + (cc.y - SEAT - up) * .8), cz + Math.cos(h0) * f); }
  thump();
}
// ---------- pace ----------
const scale = k => { fine = (LITE ? 1 : BASE) * k; if (post) post.size(Math.round(W * fine), Math.round(H * fine)); };
const turns = n => { shadowEvery = mirror.every = n; shadowN = 0; mirror.n = 1; };   // 2 = shadows one frame, floor reflection the next
const pace = makePace(LITE ? [...(BASE > 1 ? [[() => { scale(1); store('yeeha.fine', '1'); }, () => { scale(BASE); store('yeeha.fine', ''); }]] : []), [() => { shadowEvery = 2; }, () => { shadowEvery = CALM; }], [() => scale(.85), () => scale(1)], [() => post.lean(1), () => post.lean(0)], [() => scale(.7), () => scale(.85)]]
  : [[() => turns(2), () => turns(1)], [() => post.lean(1), () => post.lean(0)], [() => scale(.75), () => scale(1)], [() => post.lean(2), () => post.lean(1)], [() => scale(.55), () => scale(.75)]]);
// ---------- loop ----------
let lastT = performance.now(); const even = makeEven();
const STEP = 1 / 60;
function frame(t) {
  if (covered) { requestAnimationFrame(frame); return; }
  const now = performance.now(); if (!(t > 0) || Math.abs(now - t) > 200) t = now; const gap = (t - lastT) / 1000; lastT = t; const dt = even(gap);
  if (!MANUAL && !paused && (ui === 'play' || ui === 'over')) {
    // The ride moves by the time that really went by, split into steps of about a sixtieth. A fixed step would move once, then twice, then once whenever pictures arrive unevenly, and that is what choppy looks like.
    const n = Math.max(1, Math.round(dt / STEP)); for (let i = 0; i < n; i++) S.over ? fallStep(dt / n) : step(dt / n);
    camStep(); if (CAMQ) { cam.position.set(CAMQ[0], CAMQ[1], CAMQ[2]); cam.lookAt(CAMQ[3], CAMQ[4], CAMQ[5]); } post.comp.render();
  } else if (!MANUAL) {
    if (ui === 'menu' || ui === 'count') {
      S.menuA = (S.menuA || 0) + dt * (ui === 'count' ? .04 : .1);
      const pickWho = ui === 'menu' && STEPS[menuStep - 1] === 'who'; S.camZ = (S.camZ || 0) + ((pickWho ? 1 : 0) - (S.camZ || 0)) * Math.min(1, dt * 3);
      const z = S.camZ, r = (stageName === 'club' ? 6.4 : 8.0) * (1 - z) + 3.0 * z, ca = (stageName === 'club' ? .46 + .34 * Math.sin(S.menuA * 1.6) : S.menuA) * (1 - z) + (Math.PI * .1 + Math.sin(S.menuA * 2) * .25) * z, mp = new THREE.Vector3(); mount.getWorldPosition(mp);
      cam.position.set(Math.sin(ca) * r, 2.4 * (1 - z) + (mp.y + .55) * z, Math.cos(ca) * r); cam.lookAt(0, 1.4 * (1 - z) + (mp.y + .32) * z, 0); lift(ui === 'menu' ? 1 : 0, z); rider.update(dt, scene, { show: true, mood: { smile: .8, brow: .3 } });
    }
    post.comp.render();
  }
  if (!MANUAL && !q.get('nocrowd') && stageObj && stageObj.crowds) {
    if (ui === 'menu' || ui === 'count') room.step(E, dt, .04);
    if (stageObj.neon) { stageObj.neon.lay(W > H); stageObj.neon.tick(musicBeat(), dt, ui === 'play' ? S.gear : 0); }
    WIND.value += dt; for (const h of stageObj.crowds) crowdStep(h, musicBeat(), E);
  }
  if (!MANUAL) drawTop(now, dt);
  if (!MANUAL && !document.hidden) { if (warming || starting || pumping || paused) pace.calm(20); else pace.tick(t); }
  METER.frame(gap * 1000, performance.now() - now, ui === 'play' && !paused && !MANUAL, () => ({ level: pace.level, w: Math.round(W * fine), h: Math.round(H * fine), sheet: SHEET, warming }));
  requestAnimationFrame(frame);
}
// Inside another app the browser's own bar slides in and out and reports a new size on every step of the way. Wait until it has settled, then fit once. Turning the phone counts at once.
let fitting = 0; const fit = () => { clearTimeout(fitting); if (W === innerWidth && H === innerHeight) return; W = innerWidth; H = innerHeight; METER.fits++; if (!cam || !renderer) return; renderer.setSize(W, H); over.size(W, H, SHEET); placeTrick(); cam.aspect = W / H; cam.fov = H > W ? 54 : 38; cam.updateProjectionMatrix(); if (post) post.size(Math.round(W * fine), Math.round(H * fine)); pace.calm(30); };
addEventListener('resize', () => { if (innerWidth !== W) fit(); else { clearTimeout(fitting); fitting = setTimeout(fit, 180); } });
const rope = p => window.__rope && window.__rope(p);
// The moment the menu's own files are in, everything else starts coming down too, the riders first. Nobody should wait for a download they could have had already.
async function ahead() { const get = l => Promise.all(l.map(n => pack(n[0], n[1]).catch(() => {}))); await get(RIDERS.map(n => [n])); await get(stageName === 'club' ? [['range'], ['horse']] : [['club']]); await get([['voice', false], ['sound', false]]); }
(async () => {   // the menu opens as soon as one stage and one rider are ready; the rest arrives behind it
  const all = MANUAL || q.get('play') === '1'; setCam();
  expect(['people', who, 'laya', ...(stageName === 'rodeo' || all ? ['horse', 'range'] : []), ...(stageName === 'club' || all ? ['club'] : []), ...(all ? RIDERS : [])], p => rope(.04 + .66 * p));   // the rope grows with the bytes that have really arrived
  await Promise.all([peopleReady, loadRider(who), stageName === 'rodeo' || all ? horseReady() : 0, stageName === 'rodeo' || all ? rangeReady(look) : 0, stageName === 'club' || all ? clubReady() : 0, ...(all ? RIDERS.map(loadRider) : [])]); rope(.72); if (!all) ahead(); await idle(16);
  if (MANUAL) buildWorld(); else { creep = { p: .72, on: () => window.__rope }; await mounted(stageName, look); creep = null; rope(.95); await idle(30); buildWorld(); post.comp.render(); wasDrawn(world); }
  if (all) { ui = 'play'; setUi('play'); } else setUi('menu'); frame(); await saddled();
  window.__ok = true; warm(); setInterval(warm, 250);
})();
window.__tick = (n, dt) => { for (let i = 0; i < n; i++) { S.over ? fallStep(dt) : step(dt); } camStep(); if (CAMQ) { cam.position.set(CAMQ[0], CAMQ[1], CAMQ[2]); cam.lookAt(CAMQ[3], CAMQ[4], CAMQ[5]); } post.comp.render(); drawTop(performance.now(), 1 / 60); };
window.__sim = (n, dt) => { for (let i = 0; i < n; i++) { S.over ? fallStep(dt) : step(dt); } };
window.__info = () => renderer.info.render; window.__gl = renderer; Object.defineProperty(window, '__post', { get: () => post }); window.__up = () => rider && rider.root.visible && rider.root.parent && !pumping ? who : null; window.__pace = () => [pace.level, +pace.ms.toFixed(1), renderer.getPixelRatio()]; window.__scn = () => scene; window.__warm = () => [window.__ready, [...worlds.values()].map(w => w.st + '|' + w.lk + (w.done ? ' ready' : '')).join(), [...RS.keys()].join()];
window.__lean = () => ({ x: +lean.x.toFixed(3), z: +lean.z.toFixed(3), tx: tgt.x, tz: tgt.z, held: !!touchO });
window.__neon = (b, dt, gear, n = 1) => { stageObj.neon.lay(W > H); for (let i = 0; i < n; i++) stageObj.neon.tick(b + i * dt / .48, dt, gear); }; window.__neonHit = k => stageObj.neon.hit(k); window.__neonLevels = () => Array.from(stageObj.neon.levels);
window.__doTrick = doTrick; window.__earned = () => S.earned; window.__tricks = all => RIDE_TRICKS.map(t => t && t.map(x => x[0]).filter(n => all || does(who, n))); window.__trick = (n, v) => { const t = [...RIDE_TRICKS.slice(1).flat(), SPECIAL[who]].find(x => x[0] === n); S.trick = null; S.trickTier = 1; if (S.move) S.move.free = true; AIM.res = null; startTrick(n, t[1], t[2]); S.trick.v = v || 1; }; window.__fresh = () => { rookie = 0; }; window.__unlockTrick = t => trickUnlock(t);
window.__rb = () => { const o = {}, v = new THREE.Vector3(); rider.root.updateWorldMatrix(true, true); for (const n of ['hips', 'head', 'handL', 'handR', 'footL', 'footR', 'shinL']) { rider.bones[n].getWorldPosition(v); o[n] = [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; } rider.root.parent.getWorldPosition(v); o.mount = [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; return o; };
window.__state = () => ({ t: +S.t.toFixed(2), gear: S.gear, grip: +S.grip.toFixed(3), herGrip: +S.herGrip.toFixed(3), ride: +S.ride.toFixed(2), bal: +Math.hypot(S.bx, S.bf).toFixed(3), over: S.over, stage: stageName, look, mode, streak: S.streak, bstreak: S.bstreak, call: S.B.call && { kind: S.B.call.kind, n: S.B.n, left: S.B.call.wT - S.B.call.p }, dizzy: +S.B.dizzy.toFixed(2), act: S.B.act ? S.B.act.kind : '', spin: +S.B.spin.toFixed(2), phase: S.move ? S.move.phase : '', ready: S.trickReady, trick: S.trick ? S.trick.n : '', trickU: S.trick ? S.trick.t / S.trick.dur : 0, tricks: S.tricks, score: S.score, pts: S.pts, best: S.best, q8: !!S.q8 });
window.__restart = restart; window.__buck = doBuck; window.__jerk = doJerk; window.__rule = RULE; window.__setUi = setUi; window.__cue = CUE; window.__throw = () => { if (!S.over) throwRider(); };
window.__pts = () => S.body.points; window.__fall = () => S.body && { t: +S.ft.toFixed(2), landed: +S.body.landed.toFixed(2), done: S.body.done, kind: S.body.kind, hits: S.hits, low: S.body.points.map(p => +(p.y - ground(p.x, p.z)).toFixed(2)), c: S.body.center(new THREE.Vector3()).toArray().map(v => +v.toFixed(2)), root: rider.root.parent === scene, vis: rider.root.visible };   // for tools/test/fall.mjs
// how deep the real skin and cloth go into the floor (metres, + = above), and how far the body moves in the next moment
const sA2 = new THREE.Vector3(), pr0 = new THREE.Vector3(); window.__skin = () => { rider.root.updateMatrixWorld(true); const v = new THREE.Vector3(), o = { min: 9, part: '', deep: 0, n: 0, sum: [0, 0, 0] }; rider.root.traverse(m => { if (!m.isSkinnedMesh || m.userData.shadowOnly || m.name === 'beard' || m.name === 'hat' || m.name === 'hatband') return; m.skeleton.update(); const st = m.name === 'face' || m.name === 'jacket' ? 5 : 3; for (let i = 0; i < m.geometry.attributes.position.count; i += st) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); let h = v.y - ground(v.x, v.z); if (h < 0) { pr0.copy(v); solid(pr0, 0, sA2); h = -pr0.distanceTo(v); } o.n++; o.sum[0] += v.x; o.sum[1] += v.y; o.sum[2] += v.z; if (h < -.02) o.deep++; if (h < o.min) { o.min = h; o.part = m.name; } } }); o.min = +o.min.toFixed(3); o.sum = o.sum.map(x => +(x / o.n).toFixed(4)); return o; };
window.__leftovers = () => { const o = []; const seen = (o, f) => { if (o.name === 'waiting') return; f(o); for (const c of o.children) seen(c, f); }; for (const k in riders) if (k !== who && !(riders[k].root.parent && riders[k].root.parent.name === 'waiting')) riders[k].root.traverse(x => { let p = x; while (p.parent) p = p.parent; if (x.isMesh && p === scene && p !== riders[k].root) o.push(k + ':' + x.name); }); scene.traverse(x => { if (x.isMesh && x.name === 'locks') { let p = x; while (p && p !== rider.root) p = p.parent; if (!p) o.push('loose hair'); } }); let n = 0; seen(scene, x => { if (x.isMesh) n++; }); return { who, stage: stageName, look, arm: ui === 'menu' ? +(Math.abs(rider.armHat.rotation.x) + Math.abs(rider.armHat.rotation.z) + Math.abs(rider.torso.rotation.y) + Math.abs(rider.root.rotation.x) + Math.abs(rider.root.rotation.z)).toFixed(3) : 0, left: o, meshes: n, hair: !!scene.getObjectByName('locks') }; };   // for tools/test/swap.mjs
window.__pitch = () => S.pitch;
window.__fx = { renderer, get scene() { return scene; }, get post() { return post; }, get world() { return world; }, get rider() { return rider; }, get cam() { return cam; }, THREE };
window.__mode = (m) => { mode = m; buildWorld(); setUi('play'); };
window.__switch = (st) => { stageName = st; buildWorld(); setUi('play'); };
window.__ui = () => ui;
window.__cam = (a, b, f) => { cam.fov = f; cam.updateProjectionMatrix(); cam.position.set(...a); cam.lookAt(...b); post.comp.render(); };
window.__crowd = (b, h) => stageObj.crowds.forEach(c => crowdStep(c, b, h && h.join !== undefined ? h : E)); window.__room = () => ({ ...E, fan: S.fan, paper: world.toss.mesh.map(m => m.visible) }); window.__toss = () => world.toss; window.__peak = n => { const t = [...RIDE_TRICKS.slice(1).flat(), SPECIAL[who]].find(x => x[0] === n); return (S.trick && S.trick.n === n ? S.trick.dur : t[2]) * peakOf(n); }; window.__look = () => { camStep(); cam.updateMatrixWorld(); }; window.__force = (tier, n) => { if (tier < 4) deal(who, tier, n); S.earned = tier; S.trickReady = true; S.trick = null; doTrick(); }; window.__crowdGo = l => crowdGo(l); window.__crowdUp = (l, t) => crowdUp(l, t);
window.__pose = (st, n = 40) => { for (let i = 0; i < n; i++) rider.update(1 / 60, scene, st); };   // test shots: hold a trick or a fall
window.__view = (v, m) => { // test shots: put the camera on the rider
  if (m) { for (let i = 0; i < 40; i++) rider.update(1 / 60, scene, { mood: m }); }
  scene.updateMatrixWorld(true); const h = new THREE.Vector3(), q0 = new THREE.Quaternion(); const [k, a, d, up, fov, y] = { face: ['head', .35, .85, .04, 30, .06], front: ['chest', .45, 2.6, .1, 40, -.02], side: ['chest', 1.6, 2.6, .1, 40, -.02], back: ['chest', 2.8, 2.6, .5, 40, -.02], full: ['hips', .7, 4.2, .4, 40, -.1] }[v];
  rider.bones[k].getWorldPosition(h); mount.getWorldQuaternion(q0); const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q0), an = Math.atan2(f.x, f.z) + a; h.y += y; cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(h.x + Math.sin(an) * d, h.y + up, h.z + Math.cos(an) * d); cam.lookAt(h); post.comp.render(); };
