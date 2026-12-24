import * as THREE from 'three';
import { buildBull } from './actors.js';
import { buildRider, riderReady } from './rider.js';
import { buildClub, buildRodeo, buildMech } from './stages.js';
import { makePost } from './post.js';
import { mulberry, crowdStep, peopleReady } from './crowd.js';
import { LOOKS } from './looks.js';
import { setRim } from './detail.js';
import { LOGO } from './brand.js';

const q = new URLSearchParams(location.search);
let look = q.get('look') || 'frazetta', stageName = q.get('stage') || 'club', mode = q.get('mode') || 'ride';
let ui = 'menu';
const CAMQ = q.get('camq') ? JSON.parse(q.get('camq')) : null;
const MANUAL = q.get('manual') === '1';
const LITE = q.get('lite') ? q.get('lite') === '1' : (matchMedia('(pointer:coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent));
let W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: MANUAL, powerPreference: 'high-performance' });
renderer.setPixelRatio(LITE ? 1 : Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(W, H); document.body.appendChild(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const pm = new THREE.PMREMGenerator(renderer);

// ---------- HUD ----------
const css = document.createElement('style'); css.textContent = `
  @font-face{font-family:'Bungee';src:url(data:font/woff2;base64,BUNGEE_B64) format('woff2');font-display:swap}
  :root{--gold:#ffd24a;--pink:#ff2a6a;--ink:rgba(12,8,18,.72)}
  html,body{margin:0;overflow:hidden;background:#000;font-family:'Segoe UI',system-ui,sans-serif;-webkit-user-select:none;user-select:none;touch-action:none}
  #hud{position:fixed;inset:0;pointer-events:none;color:#fff}
  .disp{font-family:'Bungee','Arial Black',sans-serif;font-weight:400;letter-spacing:.04em}
  .pill{position:absolute;padding:7px 14px;border-radius:20px;background:var(--ink);font-weight:700;letter-spacing:.06em;font-size:14px}
  #topbar{position:absolute;top:calc(8px + env(safe-area-inset-top));left:0;right:0;text-align:center;pointer-events:none}
  #time{font-size:30px;line-height:1;text-shadow:0 2px 10px rgba(0,0,0,.7)}
  #gearChip{display:inline-block;margin-top:3px;font-size:11px;letter-spacing:.3em;color:var(--gold);opacity:0;transition:opacity .3s}
  #gearChip.show{opacity:.95}
  #best{position:absolute;top:calc(12px + env(safe-area-inset-top));left:calc(12px + env(safe-area-inset-left));font-size:12px;color:var(--gold)}
  #gearBtn{position:absolute;top:calc(10px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));width:44px;height:44px;border-radius:50%;
    background:var(--ink);border:1px solid rgba(255,255,255,.25);pointer-events:auto;cursor:pointer;
    display:flex;align-items:center;justify-content:center;font-size:20px;transition:transform .15s}
  #gearBtn:active{transform:scale(.92)}
  #puck{position:absolute;bottom:calc(20px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:108px;height:108px;border-radius:50%;
    background:radial-gradient(circle,rgba(14,9,20,.5) 52%,rgba(255,42,106,.22));border:2px solid rgba(255,255,255,.35);box-shadow:0 4px 24px rgba(0,0,0,.45) inset,0 0 18px rgba(255,42,106,.14)}
  #puck::after{content:'';position:absolute;inset:31px;border-radius:50%;border:1.5px dashed rgba(255,255,255,.22)}
  #puck::before{content:'';position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:rgba(255,255,255,.4)}
  #dot{position:absolute;left:50%;top:50%;width:24px;height:24px;margin:-12px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe9a0,#ffb02a 60%,#c8571a);box-shadow:0 0 12px rgba(255,170,60,.9)}
  #cue{position:absolute;top:19%;left:0;right:0;text-align:center;font-family:'Bungee','Arial Black',sans-serif;font-size:min(8vw,50px);color:var(--gold);
    text-shadow:0 0 18px rgba(255,90,160,.95),0 3px 0 #58102a;opacity:0;transform:scale(.7);transition:opacity .12s}
  #cue.show{opacity:1;transform:scale(1)}
  #cue.show.dU{animation:nU .4s infinite alternate}#cue.show.dD{animation:nD .4s infinite alternate}
  #cue.show.dL{animation:nL .4s infinite alternate}#cue.show.dR{animation:nR .4s infinite alternate}
  #cue.good{color:#7dff9a}#cue.bad{color:#ff5a5a}
  @keyframes nU{to{transform:scale(1.07) translateY(-9px)}}@keyframes nD{to{transform:scale(1.07) translateY(9px)}}
  @keyframes nL{to{transform:scale(1.07) translateX(-11px)}}@keyframes nR{to{transform:scale(1.07) translateX(11px)}}
  #banner{position:absolute;top:33%;left:0;right:0;text-align:center;font-family:'Bungee','Arial Black',sans-serif;font-size:min(13vw,88px);
    color:var(--gold);text-shadow:0 0 22px rgba(255,80,160,.9),0 5px 0 #7a1030;opacity:0;transform:scale(.7);transition:all .22s cubic-bezier(.2,1.6,.4,1)}
  #banner.show{opacity:1;transform:scale(1)}
  #sub{position:absolute;top:56%;left:0;right:0;text-align:center;font-size:17px;font-weight:700;opacity:0;transition:opacity .3s;text-shadow:0 1px 6px rgba(0,0,0,.8)}
  #sub.show{opacity:.95}
  #tip{position:absolute;bottom:calc(150px + env(safe-area-inset-bottom));left:0;right:0;text-align:center;font-size:12.5px;opacity:.6}
  /* ----- overlays ----- */
  .ov{position:absolute;inset:0;pointer-events:auto;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;
    background:linear-gradient(180deg,rgba(8,4,14,.25) 0%,rgba(8,4,14,.62) 70%,rgba(8,4,14,.88) 100%);opacity:0;pointer-events:none;transition:opacity .3s}
  .ov.show{opacity:1;pointer-events:auto}
  #logo{font-size:min(19vw,118px);color:var(--gold);line-height:.95;text-align:center;
    text-shadow:0 0 14px rgba(255,210,74,.5),0 0 44px rgba(255,42,106,.75),0 6px 0 #6a0e2c}
  #tag{font-size:10.5px;letter-spacing:.26em;color:#ffb7cd;margin:10px 14px 20px;text-align:center}
  .segRow{display:flex;gap:8px;margin:5px 0;pointer-events:auto}
  .seg{padding:11px 17px;border-radius:14px;background:rgba(255,255,255,.08);border:1.5px solid rgba(255,255,255,.18);
    font-size:13px;font-weight:800;letter-spacing:.09em;color:#e8dff0;cursor:pointer;transition:all .15s}
  .seg:active{transform:scale(.95)}
  .seg.on{background:linear-gradient(135deg,#ff2a6a,#b0186a);border-color:#ff6a9a;color:#fff;box-shadow:0 2px 14px rgba(255,42,106,.45)}
  #playBtn{margin:22px 0 calc(26px + env(safe-area-inset-bottom));padding:19px 64px;border-radius:999px;font-size:24px;color:#2a0714;
    background:linear-gradient(180deg,#ffe28a,#ffb02a);box-shadow:0 6px 0 #9a5a10,0 10px 28px rgba(255,176,42,.4);cursor:pointer;transition:transform .12s}
  #playBtn:active{transform:translateY(3px) scale(.98)}
  #count{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;
    font-size:min(34vw,210px);color:var(--gold);text-shadow:0 0 30px rgba(255,80,160,.95),0 8px 0 #7a1030;opacity:0}
  #count.pop{animation:cpop .62s ease-out}
  @keyframes cpop{0%{opacity:0;transform:scale(1.7)}18%{opacity:1;transform:scale(1)}80%{opacity:1}100%{opacity:0;transform:scale(.9)}}
  #overCard{position:absolute;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translate(-50%,130%);width:min(86vw,360px);
    background:var(--ink);border:1px solid rgba(255,255,255,.2);border-radius:22px;padding:18px 18px 16px;text-align:center;
    pointer-events:auto;transition:transform .35s cubic-bezier(.2,1.4,.4,1)}
  #overCard.show{transform:translate(-50%,0)}
  #ovTime{font-size:42px;color:var(--gold);line-height:1}
  #ovLbl{font-size:11px;letter-spacing:.3em;opacity:.7;margin:3px 0 12px}
  #againBtn{display:block;width:100%;padding:15px 0;border-radius:14px;font-size:19px;color:#2a0714;
    background:linear-gradient(180deg,#ffe28a,#ffb02a);box-shadow:0 4px 0 #9a5a10;cursor:pointer;transition:transform .12s}
  #againBtn:active{transform:translateY(2px)}
  #sheet{position:absolute;left:50%;bottom:0;transform:translate(-50%,105%);width:min(92vw,400px);
    background:var(--ink);border:1px solid rgba(255,255,255,.2);border-radius:24px 24px 0 0;
    padding:18px 18px calc(20px + env(safe-area-inset-bottom));pointer-events:auto;transition:transform .32s cubic-bezier(.2,1.2,.4,1)}
  #sheet.show{transform:translate(-50%,0)}
  .shLbl{font-size:10.5px;letter-spacing:.3em;opacity:.65;margin:10px 0 6px}
  #sheetClose{position:absolute;top:10px;right:14px;font-size:22px;opacity:.7;cursor:pointer;padding:4px 8px}
  #buckBtn{position:absolute;bottom:calc(30px + env(safe-area-inset-bottom));right:calc(18px + env(safe-area-inset-right));width:96px;height:96px;border-radius:50%;
    display:none;align-items:center;justify-content:center;font-size:19px;color:#2a0714;pointer-events:auto;cursor:pointer;
    background:radial-gradient(circle at 35% 30%,#ffe28a,#ffb02a 70%,#d98a18);border:3px solid rgba(255,255,255,.4);
    box-shadow:0 5px 0 #9a5a10,0 8px 22px rgba(255,176,42,.35);transition:transform .1s,border-color .2s}
  #buckBtn:active{transform:scale(.92) translateY(3px)}
  #buckBtn.hot{animation:bpulse .5s infinite alternate;border-color:#7dff9a}
  #buckBtn.whip{border-color:#ff2a6a;box-shadow:0 5px 0 #9a5a10,0 0 26px rgba(255,42,106,.75)}
  @keyframes bpulse{from{box-shadow:0 5px 0 #9a5a10,0 0 14px rgba(125,255,154,.5)}to{box-shadow:0 5px 0 #9a5a10,0 0 34px rgba(125,255,154,.95)}}
  @media (max-height:520px){
    #logo{font-size:44px}
    #tag{font-size:9px;margin:4px 14px 8px}
    #brandMark{height:40px !important}
    .seg{padding:7px 12px;font-size:11.5px}
    .segRow{margin:3px 0}
    #playBtn{margin:10px 0 calc(12px + env(safe-area-inset-bottom));padding:12px 44px;font-size:18px}
  }`
  .replace('BUNGEE_B64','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');
document.head.appendChild(css);
const hud = document.createElement('div'); hud.id = 'hud'; hud.innerHTML = `
  <div id="topbar"><div id="time" class="disp">0.0s</div><div id="gearChip" class="disp">GEAR 1</div></div>
  <div id="best" class="disp"></div>
  <div id="gearBtn">\u2630</div>
  <div id="cue" class="disp"></div><div id="banner" class="disp">YEEHA!</div><div id="sub"></div>
  <div id="tip"></div>
  <div id="gripLbl" style="display:none"></div>
  <div id="gripWrap" style="position:absolute;bottom:calc(66px + env(safe-area-inset-bottom));left:calc(18px + env(safe-area-inset-left));width:min(200px,44vw);height:14px;border-radius:8px;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.3);overflow:hidden;display:none"><div id="grip" style="height:100%;width:100%;border-radius:8px;background:linear-gradient(90deg,#ff2a6a,#ffd24a)"></div></div>
  <div id="stamWrap" style="position:absolute;bottom:calc(44px + env(safe-area-inset-bottom));left:calc(18px + env(safe-area-inset-left));width:min(200px,44vw);height:7px;border-radius:4px;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.25);overflow:hidden;display:none"><div id="stam" style="height:100%;width:100%;background:linear-gradient(90deg,#49d0ff,#a0ffd0)"></div></div>
  <div id="barLbl" class="disp" style="position:absolute;bottom:calc(86px + env(safe-area-inset-bottom));left:calc(18px + env(safe-area-inset-left));font-size:10px;letter-spacing:.24em;color:#ffb7cd;display:none">HER GRIP</div>
  <div id="puck"><div id="dot"></div></div>
  <div id="buckBtn" class="disp">BUCK</div>
  <div id="count" class="disp"></div>
  <div id="menu" class="ov show">
    <div style="flex:1"></div>
    <img id="brandMark" style="height:min(11vh,88px);filter:drop-shadow(0 0 18px rgba(255,30,50,.75))">
    <div id="logo" class="disp">YEEHA<br>RIDE</div>
    <div id="tag">HOLD ON \u00B7 OR BUCK \u00B7 8 SECONDS TO GLORY</div>
    <div class="segRow" data-k="mode"><div class="seg disp on" data-v="ride">RIDE HER</div><div class="seg disp" data-v="bull">BE THE BEAST</div></div>
    <div class="segRow" data-k="stage"><div class="seg disp on" data-v="club">CLUB</div><div class="seg disp" data-v="rodeo">RODEO</div></div>
    <div class="segRow" data-k="look"><div class="seg disp on" data-v="frazetta">OUTLAW</div><div class="seg disp" data-v="bayonetta">NEON</div></div>
    <div id="playBtn" class="disp">TAP TO RIDE</div>
  </div>
  <div id="overCard">
    <div id="ovTime" class="disp">0.0s</div><div id="ovLbl">THIS RIDE</div>
    <div id="againBtn" class="disp">RIDE AGAIN</div>
    <div style="display:flex;gap:8px;margin-top:9px">
      <div class="seg disp" id="ovMenu" style="flex:1">MENU</div>
      <div class="seg disp" id="ovSwap" style="flex:1">SWITCH STAGE</div>
    </div>
  </div>
  <div id="sheet">
    <div id="sheetClose">\u2715</div>
    <div class="shLbl">MODE</div><div class="segRow" data-k="mode"><div class="seg disp" data-v="ride">RIDE HER</div><div class="seg disp" data-v="bull">BE THE BEAST</div></div>
    <div class="shLbl">STAGE</div><div class="segRow" data-k="stage"><div class="seg disp" data-v="club">CLUB</div><div class="seg disp" data-v="rodeo">RODEO</div></div>
    <div class="shLbl">LOOK</div><div class="segRow" data-k="look"><div class="seg disp" data-v="frazetta">OUTLAW</div><div class="seg disp" data-v="bayonetta">NEON</div></div>
    <div class="shLbl">SOUND</div><div class="segRow" data-k="snd"><div class="seg disp on" data-v="on">ON</div><div class="seg disp" data-v="off">OFF</div></div>
  </div>`;
document.body.appendChild(hud);
const $ = id => document.getElementById(id);
$('brandMark').src = LOGO;

// ---------- world ----------
let scene, cam, post, bull, mech, rider, mount, rng, L, stageObj;
let S; // sim state
function newState() { return { t: 0, ride: 0, grip: 1, herGrip: 1, stam: 1, cool: 0, over: false, fell: false, best: S ? S.best : 0, bestThrow: S ? S.bestThrow : 0, I: 0, pitch: 0, roll: 0, yaw: 0, pv: 0, rv: 0, heading: 0, px: 0, pz: 0, fallV: null, shake: 0, puffT: -1, puffs: [], move: null, nextMove: 1.1, bx: 0, bf: 0, bvx: 0, bvf: 0, spinV: 0, gear: 1, chainNext: false, hype: 0, spinM: 0, coil: 0, cueHot: false }; }
// ---------- worlds ----------
// Each stage and look is built once and kept. A new ride puts everything back where it started; it never rebuilds.
const worlds = new Map(), KEEP = 2;
const wkey = (st, lk) => st + '|' + lk;
function makeWorld(st, lk) {
  const scene = new THREE.Scene(), L = LOOKS[lk], rng = mulberry(7), stageObj = st === 'club' ? buildClub(scene, L, rng, LITE) : buildRodeo(scene, L, rng, LITE);
  const env = pm.fromScene((stageObj && stageObj.envScene) || scene, .02, .1, 200); scene.environment = env.texture;
  scene.environmentIntensity = st === 'club' ? .35 : (lk === 'bayonetta' ? .45 : .5);
  let mech = null, bull = null, mount;
  if (st === 'club') { mech = buildMech(lk); mech.root.position.y = .34; scene.add(mech.root); mount = mech.seat; }
  else { bull = buildBull(lk); scene.add(bull.root); mount = bull.seat; }
  const rider = buildRider(lk, LITE); mount.add(rider.root); let puffs;
  const pc = document.createElement('canvas'); pc.width = pc.height = 128; const px = pc.getContext('2d');
  const pg2 = px.createRadialGradient(64, 64, 0, 64, 64, 64); pg2.addColorStop(0, 'rgba(236,216,186,.85)'); pg2.addColorStop(1, 'rgba(236,216,186,0)'); px.fillStyle = pg2; px.fillRect(0, 0, 128, 128);
  const pt = new THREE.CanvasTexture(pc); puffs = [];
  for (let i = 0; i < 8; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pt, transparent: true, opacity: 0, depthWrite: false })); sp.visible = false; scene.add(sp); puffs.push({ sp, vx: 0, vy: 0, vz: 0 }); }
  const Lp = Object.assign({}, L); if (st === 'rodeo' && lk === 'bayonetta') { Lp.bloom = [.09, .45, 1.0]; Lp.grade = Object.assign({}, L.grade, { sat: 1.32, contrast: 1.16, vig: .3 }); }
  const home = []; (mech || bull).root.traverse(o => home.push([o, o.parent, o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
  return { st, lk, scene, L, Lp, stageObj, env, mech, bull, mount, rider, puffs, home, used: 0 };
}
function freeWorld(w) {
  const mats = new Set(); for (const sc of [w.scene, w.stageObj && w.stageObj.envScene]) if (sc) sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(m)); if (o.skeleton) o.skeleton.dispose(); if (o.isInstancedMesh || (o.isLight && o.dispose)) o.dispose(); });
  for (const m of mats) { for (const k in m) { const v = m[k]; if (v && v.isTexture) v.dispose(); } m.dispose(); } if (w.scene.background && w.scene.background.isTexture) w.scene.background.dispose(); w.env.dispose();
}
function getWorld(st, lk) {
  let w = worlds.get(wkey(st, lk)); if (!w) { w = makeWorld(st, lk); worlds.set(wkey(st, lk), w); } w.used = performance.now(); return w;
}
function trim(cur) { while (worlds.size > KEEP) { let o = null; for (const [k, w] of worlds) if (w !== cur && (!o || w.used < o[1].used)) o = [k, w]; worlds.delete(o[0]); freeWorld(o[1]); } }
function compileWorld(w, wait) { // same target and tone settings as the real frame, or the shaders would be built twice
  renderer.setRenderTarget(post.comp.readBuffer); try { return wait ? renderer.compileAsync(w.scene, cam) : renderer.compile(w.scene, cam); } finally { renderer.setRenderTarget(null); }
}
let warming = false;
async function warmOther() { // while the menu is up, get the other stage ready so switching to it does not stall
  const st = stageName === 'club' ? 'rodeo' : 'club', lk = look, idle = () => new Promise(r => setTimeout(r, 30)), have = worlds.get(wkey(st, lk)); if (warming || MANUAL || ui !== 'menu' || (have && (have.done || have.ready))) return; warming = true;
  try { const w = getWorld(st, lk); trim(world); setRim(look, stageName, world.stageObj && world.stageObj.sunDir); await idle(); if (!w.built) { await compileWorld(w, true); w.built = true; }
    const seen = new Set(); const list = []; w.scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.isRenderTargetTexture && !seen.has(t)) { seen.add(t); list.push(t); } } });
    for (w.tx = w.tx || 0; w.tx < list.length && ui === 'menu'; w.tx++) { renderer.initTexture(list[w.tx]); await idle(); }
    // first draw of each piece also costs, so draw them a few at a time into a tiny hidden picture
    const rt = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType }), ms = []; w.scene.traverse(o => { if (o.isMesh || o.isSprite || o.isLine || o.isPoints) ms.push(o); });
    for (w.mi = w.mi || 0; w.mi < ms.length && ui === 'menu' && world !== w; w.mi += 6) { const part = new Set(ms.slice(w.mi, w.mi + 6)), was = ms.map(o => [o.layers.mask, o.frustumCulled, o.visible]); ms.forEach(o => { if (part.has(o)) { o.frustumCulled = false; o.visible = true; } else o.layers.mask = 0; });
      setRim(w.lk, w.st, w.stageObj && w.stageObj.sunDir); renderer.setRenderTarget(rt); renderer.render(w.scene, cam); renderer.setRenderTarget(null); setRim(look, stageName, world.stageObj && world.stageObj.sunDir); ms.forEach((o, k) => { [o.layers.mask, o.frustumCulled, o.visible] = was[k]; }); await idle(); }
    rt.dispose(); if (w.mi >= ms.length) { w.done = true; window.__ready = st; } } catch (e) { console.warn(e); } warming = false;
}
let world = null;
function buildWorld() {
  const w = getWorld(stageName, look), fresh = w !== world; world = w; trim(w);
  ({ scene, L, stageObj, mech, bull, mount, rider } = w); window.__puffs = w.puffs;
  for (const [o, p, x, r, s] of w.home) { if (o.parent !== p && p) p.add(o); o.position.copy(x); o.quaternion.copy(r); o.scale.copy(s); }
  rider.reset(); for (const u of w.puffs) u.sp.visible = false;
  renderer.toneMappingExposure = stageName === 'rodeo' ? (look === 'bayonetta' ? .85 : .88) : 1.0;
  setRim(look, stageName, stageObj && stageObj.sunDir);
  if (!cam) cam = new THREE.PerspectiveCamera(50, 1, .1, 3000); cam.aspect = W / H; cam.fov = H > W ? 54 : 38; cam.updateProjectionMatrix();
  const px = renderer.getPixelRatio(); if (!post) post = makePost(renderer, scene, cam, Math.round(W * px), Math.round(H * px), LITE);
  if (fresh) { post.use(scene, w.Lp); post.bokeh.enabled = !LITE && stageName !== 'rodeo'; if (post.bokeh.uniforms) post.bokeh.uniforms.focus.value = stageName === 'rodeo' ? (L.focus || 6) : 5.4; if (!w.ready) { w.ready = true; compileWorld(w, false); } }
  S = newState();
  syncSegs();
  $('stamWrap').style.display = mode === 'bull' && ui === 'play' ? 'block' : 'none';
  $('gripWrap').style.display = mode === 'bull' && ui === 'play' ? 'block' : 'none';
  $('barLbl').style.display = mode === 'bull' && ui === 'play' ? 'block' : 'none';
  $('puck').style.display = mode === 'ride' && ui === 'play' ? 'block' : 'none'; $('buckBtn').style.display = mode === 'bull' && ui === 'play' ? 'flex' : 'none'; $('cue').className = '';
  $('tip').textContent = mode === 'bull' ? 'drag to spin her \u00B7 hit BUCK when she dips' : 'lean the way the arrow says';
  banner('', ''); updHud();
}
function banner(big, small) { $('banner').textContent = big; $('banner').classList.toggle('show', !!big); $('sub').textContent = small; $('sub').classList.toggle('show', !!small); }

// ---------- sound ----------
let AC = null, master = null, crowdG = null, sndOn = true, musicG = null, musicT0 = 0;
const BPM = 140;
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
  try { const mb = renderMusic(AC); musicG = AC.createGain(); musicG.gain.value = .15; const ms = AC.createBufferSource(); ms.buffer = mb; ms.loop = true; ms.connect(musicG); musicG.connect(master); ms.start(); musicT0 = AC.currentTime; const md = mb.getChannelData(0); let sq = 0, np = 0; for (let i = 0; i < md.length; i += 97) { sq += md[i] * md[i]; np++; } window.__music = { dur: +mb.duration.toFixed(2), rms: +Math.sqrt(sq / np).toFixed(4) }; } catch (e) { window.__music = { err: String(e) }; }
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
addEventListener('keydown', e => { initAudio(); keys[e.key] = 1; if (e.key === ' ' && ui === 'play' && !S.over && mode === 'bull') doBuck(); });
addEventListener('keyup', e => { keys[e.key] = 0; });
let touchO = null, touchT = 0;
addEventListener('pointerdown', e => { initAudio(); if (e.target.closest('#menu,#sheet,#overCard,#gearBtn,#buckBtn')) return; if (ui !== 'play' || S.over || paused) return; touchO = [e.clientX, e.clientY]; touchT = performance.now(); });
addEventListener('pointermove', e => { if (touchO) { tgt.z = Math.max(-1, Math.min(1, (e.clientX - touchO[0]) / 70)); tgt.x = Math.max(-1, Math.min(1, (e.clientY - touchO[1]) / 70)); } });
addEventListener('pointerup', e => { if (touchO && mode === 'bull' && !S.over && performance.now() - touchT < 220 && Math.hypot(e.clientX - touchO[0], e.clientY - touchO[1]) < 14) doBuck(); touchO = null; tgt.x = tgt.z = 0; });
function restart() { buildWorld(); }
let paused = false;
function setUi(u) {
  ui = u;
  $('menu').classList.toggle('show', u === 'menu');
  $('overCard').classList.toggle('show', u === 'over');
  const inGame = (u === 'play' || u === 'count' || u === 'over');
  $('topbar').style.visibility = inGame ? 'visible' : 'hidden';
  $('tip').style.visibility = u === 'play' ? 'visible' : 'hidden';
  $('best').textContent = S.best > 0 ? 'BEST ' + S.best.toFixed(1) + 's' : '';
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
document.querySelectorAll('.segRow .seg').forEach(s => s.addEventListener('click', () => {
  initAudio(); const k = s.parentElement.dataset.k, v = s.dataset.v; if (!k || !v) return;
  if (k === 'mode' && v !== mode) { mode = v; buildWorld(); }
  else if (k === 'stage' && v !== stageName) { stageName = v; buildWorld(); }
  else if (k === 'look' && v !== look) { look = v; buildWorld(); }
  else if (k === 'snd') { sndOn = v === 'on'; if (master) master.gain.value = sndOn ? .8 : 0; }
  syncSegs(); if (ui !== 'menu' && ui !== 'count') setUi(ui);
}));
function startRide() {
  initAudio(); buildWorld(); setUi('count'); $('sheet').classList.remove('show'); paused = false;
  banner('', mode === 'bull' ? 'SPIN HER WILD \u00B7 HIT BUCK WHEN SHE DIPS \u2B07' : 'LEAN THE WAY THE ARROW SAYS \u00B7 LAST 8s');
  const seq = ['3', '2', '1', 'RIDE!']; let k = 0;
  const tick = () => {
    if (ui !== 'count') return;
    if (k >= seq.length) { $('count').textContent = ''; banner('', ''); setUi('play'); return; }
    const c = $('count'); c.textContent = seq[k]; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
    if (k < 3) sThud(false); else { sCheer(.7); sWhoosh(); }
    k++; setTimeout(tick, k === 4 ? 450 : 620);
  };
  tick();
}
$('playBtn').addEventListener('click', startRide);
$('againBtn').addEventListener('click', startRide);
$('ovMenu').addEventListener('click', () => { buildWorld(); setUi('menu'); });
$('ovSwap').addEventListener('click', () => { stageName = stageName === 'club' ? 'rodeo' : 'club'; startRide(); });
$('gearBtn').addEventListener('click', () => { initAudio(); const open = !$('sheet').classList.contains('show'); $('sheet').classList.toggle('show', open); paused = open && ui === 'play'; if (open) banner('PAUSED', ''); else if (!S.over) banner('', ''); syncSegs(); });
$('sheetClose').addEventListener('click', () => { $('sheet').classList.remove('show'); paused = false; if (!S.over) banner('', ''); });
$('buckBtn').addEventListener('pointerdown', e => { e.stopPropagation(); initAudio(); if (ui === 'play' && mode === 'bull' && !paused) doBuck(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && ui === 'play' && !S.over) { $('sheet').classList.add('show'); paused = true; banner('PAUSED', ''); syncSegs(); } });

// ---------- sim ----------
function doBuck() {
  if (S.cool > 0 || S.stam < .25 || S.over) return;
  S.cool = .45; S.stam = Math.max(0, S.stam - .24); sWhoosh();
  S.pv += 7.5 + 2 * Math.random();
  const apex = Math.min(1, Math.max(0, -S.pitch) * 3.2);   // buck while she's pitched forward = big hit
  const drain = (.09 + .16 * apex) * (1 + .6 * (S.spinM || 0));
  const whipped = (S.spinM || 0) > .6; S.spinM *= .25;
  S.herGrip = S.herGrip - drain <= .05 ? 0 : S.herGrip - drain;
  S.cueHot = false;
  const c = $('cue'); c.textContent = whipped && apex > .3 ? 'WHIPPED \u2014 BIG HIT!' : apex > .4 ? 'GOOD HIT!' : 'WEAK BUCK';
  c.className = 'show ' + (drain > .13 ? 'good' : 'bad');
  setTimeout(() => { if (mode === 'bull' && !S.over && !S.cueHot) $('cue').className = ''; }, 430);
  if (S.herGrip <= 0) throwRider();
}
function step(dt) {
  if (S.over) return; S.t += dt;
  if (!touchO) { tgt.x = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0); tgt.z = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0); }
  if (window.__auto) { if (mode === 'ride' && S.move) { tgt.x = S.move.mf; tgt.z = -S.move.mx; } else if (mode === 'ride') { tgt.x = tgt.z = 0; } else { tgt.x = Math.max(-1, Math.min(1, S.pitch / .5)); tgt.z = Math.max(-1, Math.min(1, S.roll / .4)); } }
  lean.x += (tgt.x - lean.x) * Math.min(1, dt * 10); lean.z += (tgt.z - lean.z) * Math.min(1, dt * 10);
  const T = S.t; let pitch, roll, I;
  if (mode === 'bull') {
    S.cool = Math.max(0, S.cool - dt); S.stam = Math.min(1, S.stam + dt * .16); I = .55;
    S.pv += (-S.pitch * 20 - S.pv * 1.6) * dt; S.pitch += S.pv * dt;
    pitch = S.pitch; roll = .12 * Math.sin(2.6 * T) + S.pitch * .22 * Math.sin(1.7 * T);
    S.rv = 0; S.roll = roll;
    S.yaw += dt * lean.z * (stageName === 'club' ? 2.6 : 0);
    S.spinM = Math.max(0, Math.min(1, S.spinM + (Math.abs(lean.z) > .5 ? dt * .7 : -dt * .9)));
    const hot = S.cool <= 0 && S.stam >= .25 && -S.pitch > .1;
    if (hot !== S.cueHot) { S.cueHot = hot; const c = $('cue'); if (hot) { c.textContent = '\u2B07 NOW \u2014 BUCK!'; c.className = 'show good dD'; } else { c.className = ''; } }
    const bb = $('buckBtn'); bb.classList.toggle('hot', hot); bb.classList.toggle('whip', S.spinM > .6);
    const dim = (S.cool > 0 || S.stam < .25) ? '.45' : '1'; if (bb.style.opacity !== dim) bb.style.opacity = dim;
    // she recovers slowly while the bull rests
    S.herGrip = Math.min(1, S.herGrip + dt * .025);
    if (S.herGrip <= 0) throwRider();
  } else {
    I = S.I = Math.min(1, .3 + S.t * .045);
    const M = S.move, slow = M && M.phase === 'windup' ? .45 : 1, dte = dt * slow;
    // pick the next move
    S.nextMove -= dt;
    if (!M && S.nextMove <= 0) {
      const dirs = [{ n: 'fwd', mx: 0, mf: 1, cue: '\u2B07 LEAN BACK' }, { n: 'back', mx: 0, mf: -1, cue: '\u2B06 LEAN FORWARD' }, { n: 'left', mx: -1, mf: 0, cue: '\u27A1 LEAN RIGHT' }, { n: 'right', mx: 1, mf: 0, cue: '\u2B05 LEAN LEFT' }];
      const d = dirs[(Math.random() * 4) | 0];
      const chain = S.chainNext; S.chainNext = false;
      S.move = { ...d, phase: 'windup', p: 0, wT: Math.max(.32, (.72 - S.t * .02)) * (chain ? .6 : 1), aT: .6, imp: 1.2 + Math.min(1.0, S.t * .055) };
      $('cue').textContent = d.cue; $('cue').className = 'show ' + (d.mf === 1 ? 'dD' : d.mf === -1 ? 'dU' : d.mx === -1 ? 'dR' : 'dL');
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
        const brace = Math.min(1, alignF + alignX);
        const wrong = (mf !== 0 ? Math.max(0, -lean.x * mf) : 0) + (mx !== 0 ? Math.max(0, lean.z * mx) : 0);
        const k = m.imp * (4.7 * (1 - brace * .93) + 2.3 * wrong);
        S.bvf += mf * k * dt; S.bvx += mx * k * dt;
        const good = brace > .35;
        $('cue').classList.toggle('good', good); $('cue').classList.toggle('bad', !good && Math.abs(lean.x) + Math.abs(lean.z) > .4);
        if (m.p >= m.aT) { m.phase = 'done'; S.move = null; $('cue').className = ''; S.shake = Math.max(S.shake, .3); dustBurst(bull ? bull.root.position : new THREE.Vector3()); sThud(false);
          const comboP = Math.min(.4, Math.max(0, (S.t - 9) * .045));
          if (Math.random() < comboP) { S.chainNext = true; S.nextMove = .14; } else { S.nextMove = Math.max(.55, 1.9 - S.t * .06); } }
      }
    }
    // balance dot physics (lean only matters while the move hits)
    S.bvf += (-S.bf * 1.2 - S.bvf * 2.1) * dt;
    S.bvx += (-S.bx * 1.2 - S.bvx * 2.1) * dt;
    S.bf += S.bvf * dt; S.bx += S.bvx * dt;
    if (!S.move) { S.bf *= 1 - dt * .45; S.bx *= 1 - dt * .45; }
    // dramatic bull motion
    const swing = Math.sin(Math.PI * mp);
    pitch = -coil * .3 * (S.move && S.move.mf ? S.move.mf : 1) + (mf ? -mf * 1.12 * swing : 0) + .07 * Math.sin(2.1 * T);
    roll = (mx ? -mx * .52 * swing : 0) + coil * .16 * (S.move && S.move.mx ? S.move.mx : 0) + .06 * Math.sin(2.7 * T);
    S.spinV = mx ? mx * 4.4 * swing : S.spinV * (1 - dt * 6);
    S.yaw += S.spinV * dte;
    S.hop = (mf ? .64 : mx ? .3 : 0) * swing; S.coil = coil;
    S.pv = (pitch - S.pitch) / dt; S.rv = (roll - S.roll) / dt; S.pitch = pitch; S.roll = roll;
    if (Math.hypot(S.bx, S.bf) > 1) fall();
  }
  if (mech) { mech.pivot.rotation.set(-.1 + pitch * .7, S.yaw, roll * .6); mech.pivot.position.y = .58 + (S.hop || 0) * .4; }
  if (bull) {
    if (mode === 'bull') S.heading += dt * lean.z * 1.9; else S.heading += dt * (.5 * Math.sin(.5 * T) + .25) + (S.spinV || 0) * dt;
    const sp = (mode === 'bull' ? 2.6 - lean.x * 1.8 : 2.2 + 1.6 * I), r = Math.hypot(S.px, S.pz);
    S.px += Math.sin(S.heading) * sp * dt; S.pz += Math.cos(S.heading) * sp * dt;
    if (r > 17) { S.heading = Math.atan2(-S.px, -S.pz); } // turn back toward center
    bull.root.position.set(S.px, 0, S.pz); bull.root.rotation.y = S.heading;
    bull.body.rotation.x = pitch * (mode === 'ride' ? 1.1 : .55); bull.body.rotation.z = roll * (mode === 'ride' ? .9 : .35);
    bull.body.position.y = Math.max(0, -pitch) * .22 + (S.hop || 0) - (mode === 'ride' ? (S.coil || 0) * .13 : 0);
    const sq = Math.min(1, (S.hop || 0) * 1.5); bull.body.scale.set(1 + .05 * sq, 1 - .09 * sq + .06 * (S.coil || 0), 1 + .05 * sq);
    const tuck = (S.hop || 0) * 1.6; const trot = T * (6 + 4 * I);
    for (const [k, ph] of [['fL', 0], ['hR', 0], ['fR', Math.PI], ['hL', Math.PI]]) {
      const lg = bull.legs[k]; lg.up.rotation.x = .55 * Math.sin(trot + ph) * (lg.hind ? -1 : 1) - pitch * .3 - tuck * (lg.hind ? -.5 : .8);
      lg.lo.rotation.x = Math.max(0, .9 * Math.sin(trot + ph + .9)) * (lg.hind ? -.8 : .8);
    }
    bull.tail.rotation.x = .35 + .42 * Math.sin(4.3 * T) + (S.hop || 0) * .5; bull.tail.rotation.z = .3 * Math.sin(5.1 * T) + (S.spinV || 0) * .1;
    bull.head.rotation.x = -pitch * .62 + .18 * Math.sin(2 * T) - (S.coil || 0) * .5; bull.head.rotation.z = .13 * Math.sin(3.1 * T) + roll * .4;
    const tp = Math.floor(trot / Math.PI); if (tp !== S.lastTrot) { S.lastTrot = tp; if (!MANUAL) sBurst(.06, 120, .04); }
  }
  // rider counters the bull
  const rlx = mode === 'bull' ? Math.max(-1, Math.min(1, pitch * 1.15)) * .5 : lean.x * .42 + (S.bf || 0) * .35;
  const rlz = mode === 'bull' ? Math.max(-1, Math.min(1, roll * 1.1)) * .45 : lean.z * .4 + (S.bx || 0) * .3;
  rider.root.rotation.x = -pitch * .5 + rlx;
  rider.root.rotation.z = -roll * .5 + rlz;
  rider.armHat.rotation.z = .5 * Math.sin(5.5 * T) * (.4 + I);
  rider.armHat.rotation.x = .35 * Math.cos(5.5 * T) * (.4 + I);
  rider.torso.rotation.y = .22 * Math.sin(2.6 * T) + roll * .45;
  { const hit = Math.min(1, Math.abs(pitch) * 1.3 + Math.abs(roll) * 1.4), risk = mode === 'ride' ? Math.hypot(S.bx || 0, S.bf || 0) : 1 - (S.herGrip ?? 1), grit = Math.min(1, Math.max(0, hit - .3) * 1.5 + Math.max(0, risk - .5) * 1.4); rider.update(dt, scene, { mood: { smile: (1 - grit) * (.55 + .4 * (S.hype || 0)), grit: grit * .85, yell: 0, brow: .3 * (1 - grit) } }); }
  if (mode === 'ride' && S.ride >= 8 && !S.q8) { S.q8 = true; S.hype = 1.2; banner('YEEHA!', 'QUALIFIED RIDE'); setTimeout(() => { if (!S.over) banner('', ''); }, 1600); }
  if (mode === 'ride') { const gear = 1 + Math.floor(S.t / 9); if (gear > (S.gear || 1)) { S.gear = gear; S.hype = .9; const tb = $('time'); tb.style.transition = 'transform .16s'; tb.style.transform = 'scale(1.32)'; setTimeout(() => { tb.style.transform = ''; }, 180); banner('', 'GEAR ' + gear + ' \u2014 FASTER'); setTimeout(() => { if (!S.over && !S.move) banner('', ''); }, 1200); } }
  S.ride = S.t;
  puffStep(dt); updHud();
}
function throwRider() {
  S.over = true; S.hype = 1.3; sSting(); S.bestThrow = S.bestThrow ? Math.min(S.bestThrow, S.ride) : S.ride;
  detachRider(14.5);
  banner('YEEHA!', 'THREW HER IN ' + S.ride.toFixed(1) + 's'); showOver(S.ride);
}
function detachRider(kick) {
  const wp = new THREE.Vector3(); rider.root.getWorldPosition(wp); const wq = new THREE.Quaternion(); rider.root.getWorldQuaternion(wq);
  mount.remove(rider.root); rider.root.position.copy(wp); rider.root.quaternion.copy(wq); scene.add(rider.root);
  S.fallV = new THREE.Vector3((S.bx || 0) * 3 + (Math.random() - .5) * 1.2, 3.4 + (kick ? 1.4 : 0), -((S.bf || 0) * 2.6 + 1.6 + (kick ? 1.2 : 0)));
  S.spinX = -(2.6 + Math.random() * 1.6); S.spinZ = (Math.random() - .5) * 3.4; S.bounces = 0; S.shake = .9;
}
function showOver(t) {
  $('ovTime').textContent = t.toFixed(1) + 's';
  $('ovLbl').textContent = mode === 'bull' ? 'THREW HER IN' : (t >= 8 ? 'QUALIFIED RIDE' : 'THIS RIDE');
  setTimeout(() => { if (S.over && (ui === 'play' || ui === 'over')) setUi('over'); }, 1300);
}
function fall() {
  S.over = true; S.fell = true; S.hype = 1.3; sCheer(.5); S.best = Math.max(S.best, S.ride); $('cue').className = '';
  detachRider(0);
  banner(S.ride >= 8 ? 'YEEHA!' : 'BUCKED OFF', S.ride >= 8 ? 'QUALIFIED \u00B7 ' + S.ride.toFixed(1) + 's' : ''); showOver(S.ride);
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
  puffStep(dt); S.shake = Math.max(0, S.shake - dt * 1.4); rider.update(dt, scene, { loose: S.fallV ? 1 : .25, mood: S.fallV ? { yell: 1 } : { grit: .4 } });
  if (!S.fallV) return; S.fallV.y -= 9.8 * dt;
  rider.root.position.addScaledVector(S.fallV, dt);
  rider.root.rotation.x += (S.spinX || -3.2) * dt; rider.root.rotation.z += (S.spinZ || 0) * dt;
  if (rider.root.position.y <= .25) {
    if (S.bounces < 1 && Math.abs(S.fallV.y) > 2.2) { S.bounces++; sThud(true); rider.root.position.y = .25; S.fallV.y = Math.abs(S.fallV.y) * .34; S.fallV.x *= .55; S.fallV.z *= .55; S.spinX *= .4; S.spinZ *= .4; dustBurst(rider.root.position); S.shake = Math.max(S.shake, .45); }
    else { rider.root.position.y = .25; if (S.puffT < 0 && S.bounces === 0) { dustBurst(rider.root.position); sThud(true); } S.fallV = null; rider.root.rotation.x = -1.35; rider.root.rotation.z *= .3; }
  }
}
function updHud() {
  $('time').textContent = S.ride.toFixed(1) + 's';
  const gc = $('gearChip'); gc.textContent = 'GEAR ' + (S.gear || 1); gc.classList.toggle('show', mode === 'ride' && (S.gear || 1) > 1);
  $('best').textContent = mode === 'bull' ? (S.bestThrow ? 'BEST THROW ' + S.bestThrow.toFixed(1) + 's' : '') : (S.best > 0 ? 'BEST ' + S.best.toFixed(1) + 's' : '');
  $('grip').style.width = ((mode === 'bull' ? S.herGrip : S.grip) * 100).toFixed(0) + '%';
  if (mode === 'bull') $('stam').style.width = (S.stam * 100).toFixed(0) + '%';
  else { const r = Math.min(1, Math.hypot(S.bx, S.bf)); $('dot').style.transform = 'translate(' + (S.bx * 40).toFixed(1) + 'px,' + (S.bf * 40).toFixed(1) + 'px)'; $('dot').style.background = r > .72 ? 'radial-gradient(circle at 35% 30%,#ffb0a0,#ff4a3a 60%,#901010)' : ''; }
}
// ---------- camera ----------
function camStep() {
  if (stageName === 'club') { const a = .5 + .25 * Math.sin(S.t * .25); cam.position.set(Math.sin(a) * 5.4, 2.1, Math.cos(a) * 5.4); cam.lookAt(0, 1.5, 0); }
  else { const d = new THREE.Vector3(Math.sin(S.heading), 0, Math.cos(S.heading)); cam.position.set(S.px - d.x * 5.6, 2.3, S.pz - d.z * 5.6); cam.lookAt(S.px + d.x * 1.2, 1.4, S.pz + d.z * 1.2); }
  if (S.shake > 0) { cam.position.x += (Math.random() - .5) * .14 * S.shake; cam.position.y += (Math.random() - .5) * .11 * S.shake; }
}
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
      const r = stageName === 'club' ? 6.4 : 8.0;
      cam.position.set(Math.sin(S.menuA) * r, 2.4, Math.cos(S.menuA) * r); cam.lookAt(0, 1.4, 0); rider.update(dt, scene, { mood: { smile: .8, brow: .3 } });
    }
    post.comp.render();
  }
  if (!MANUAL && !q.get('nocrowd') && stageObj && stageObj.crowds) {
    if (ui !== 'menu' && ui !== 'count') S.hype = Math.max(0, (S.hype || 0) - dt * .35);
    const hv = Math.min(1, S.hype || 0);
    for (const h of stageObj.crowds) crowdStep(h, musicBeat(), hv);
  }
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { W = innerWidth; H = innerHeight; renderer.setSize(W, H); cam.aspect = W / H; cam.fov = H > W ? 54 : 38; cam.updateProjectionMatrix(); const px = renderer.getPixelRatio(); if (post) post.size(Math.round(W * px), Math.round(H * px)); });
Promise.all([riderReady, peopleReady]).then(() => { buildWorld(); if (MANUAL || q.get('play') === '1') { ui = 'play'; setUi('play'); } else { setUi('menu'); } frame(); window.__ok = true; setInterval(() => { if (ui === 'menu') warmOther(); }, 1500); });
window.__tick = (n, dt) => { for (let i = 0; i < n; i++) { S.over ? fallStep(dt) : step(dt); } camStep(); post.comp.render(); };
window.__sim = (n, dt) => { for (let i = 0; i < n; i++) { S.over ? fallStep(dt) : step(dt); } };
window.__info = () => renderer.info.render;
window.__state = () => ({ t: +S.t.toFixed(2), gear: S.gear, grip: +S.grip.toFixed(3), herGrip: +S.herGrip.toFixed(3), stam: +S.stam.toFixed(2), ride: +S.ride.toFixed(2), bal: +Math.hypot(S.bx, S.bf).toFixed(3), over: S.over, stage: stageName, look, mode });
window.__buck = doBuck;
window.__pitch = () => S.pitch;
window.__mode = (m) => { mode = m; buildWorld(); setUi('play'); };
window.__switch = (st) => { stageName = st; buildWorld(); setUi('play'); };
window.__ui = () => ui;
window.__cam = (a, b, f) => { cam.fov = f; cam.updateProjectionMatrix(); cam.position.set(...a); cam.lookAt(...b); post.comp.render(); };
window.__crowd = (b, h) => stageObj.crowds.forEach(c => crowdStep(c, b, h));
window.__view = (v, m) => { // test shots: put the camera on the rider
  if (m) { for (let i = 0; i < 40; i++) rider.update(1 / 60, scene, { mood: m }); }
  scene.updateMatrixWorld(true); const h = new THREE.Vector3(), q0 = new THREE.Quaternion(); const [k, a, d, up, fov, y] = { face: ['head', .35, .85, .04, 30, .06], front: ['chest', .45, 2.6, .1, 40, -.02], side: ['chest', 1.6, 2.6, .1, 40, -.02], back: ['chest', 2.8, 2.6, .5, 40, -.02], full: ['hips', .7, 4.2, .4, 40, -.1] }[v];
  rider.bones[k].getWorldPosition(h); mount.getWorldQuaternion(q0); const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q0), an = Math.atan2(f.x, f.z) + a; h.y += y; cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(h.x + Math.sin(an) * d, h.y + up, h.z + Math.cos(an) * d); cam.lookAt(h); post.comp.render(); };
