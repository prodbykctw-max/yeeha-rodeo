import * as THREE from 'three';
import { buildBull, buildRider } from './actors.js';
import { buildClub, buildRodeo, buildMech } from './stages.js';
import { makePost } from './post.js';
import { mulberry } from './crowd.js';
import { LOOKS } from './looks.js';

const q = new URLSearchParams(location.search);
let look = q.get('look') || 'frazetta', stageName = q.get('stage') || 'club', mode = q.get('mode') || 'ride';
const MANUAL = q.get('manual') === '1';
const LITE = q.get('lite') ? q.get('lite') === '1' : (matchMedia('(pointer:coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent));
let W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(LITE ? 1 : Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(W, H); document.body.appendChild(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const pm = new THREE.PMREMGenerator(renderer);

// ---------- HUD ----------
const css = document.createElement('style'); css.textContent = `
  html,body{margin:0;overflow:hidden;background:#000;font-family:'Segoe UI',system-ui,sans-serif;-webkit-user-select:none;user-select:none;touch-action:none}
  #hud{position:fixed;inset:0;pointer-events:none;color:#fff}
  .pill{position:absolute;padding:7px 14px;border-radius:20px;background:rgba(10,6,16,.55);backdrop-filter:blur(6px);font-weight:700;letter-spacing:.06em;font-size:14px}
  #time{top:12px;left:12px;font-size:18px}
  #pauseBtn{top:12px;left:90px;pointer-events:auto;cursor:pointer;border:1px solid rgba(255,255,255,.25)}
  #sndBtn{top:12px;left:140px;pointer-events:auto;cursor:pointer;border:1px solid rgba(255,255,255,.25)}
  #best{top:12px;left:50%;transform:translateX(-50%);color:#ffd27a}
  #stageBtn,#lookBtn,#modeBtn{pointer-events:auto;cursor:pointer;border:1px solid rgba(255,255,255,.25)}
  #stageBtn{top:12px;right:12px} #lookBtn{top:56px;right:12px} #modeBtn{top:100px;right:12px;background:rgba(64,10,40,.6)}
  #stamWrap{position:absolute;bottom:48px;left:50%;transform:translateX(-50%);width:min(240px,50vw);height:7px;border-radius:4px;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.25);overflow:hidden;display:none}
  #stam{height:100%;width:100%;background:linear-gradient(90deg,#49d0ff,#a0ffd0)}
  #gripWrap{position:absolute;bottom:26px;left:50%;transform:translateX(-50%);width:min(340px,70vw);height:16px;border-radius:9px;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.3);overflow:hidden}
  #grip{height:100%;width:100%;border-radius:9px;background:linear-gradient(90deg,#ff2a6a,#ffd24a);transition:width .08s linear}
  #gripLbl{position:absolute;bottom:62px;left:50%;transform:translateX(-50%);font-size:12px;letter-spacing:.25em;opacity:.8}
  #banner{position:absolute;top:34%;left:0;right:0;text-align:center;font-size:min(13vw,88px);font-weight:900;font-style:italic;letter-spacing:.04em;
    color:#ffd24a;text-shadow:0 0 22px rgba(255,80,160,.9),0 4px 0 #7a1030;opacity:0;transform:scale(.8);transition:all .25s}
  #banner.show{opacity:1;transform:scale(1)}
  #puck{position:absolute;bottom:22px;left:50%;transform:translateX(-50%);width:104px;height:104px;border-radius:50%;background:radial-gradient(circle,rgba(20,12,24,.55) 55%,rgba(255,60,90,.28));border:2px solid rgba(255,255,255,.4)}
  #puck::after{content:'';position:absolute;inset:30px;border-radius:50%;border:1.5px dashed rgba(255,255,255,.25)}
  #dot{position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe9a0,#ffb02a 60%,#c8571a);box-shadow:0 0 10px rgba(255,170,60,.8)}
  #cue{position:absolute;top:20%;left:0;right:0;text-align:center;font-size:min(9vw,54px);font-weight:900;letter-spacing:.05em;color:#ffd24a;text-shadow:0 0 18px rgba(255,90,160,.95),0 3px 0 #58102a;opacity:0;transform:scale(.7);transition:all .12s}
  #cue.show{opacity:1;transform:scale(1);animation:pulse .4s infinite alternate}
  #cue.good{color:#7dff9a}#cue.bad{color:#ff5a5a}
  @keyframes pulse{from{transform:scale(1)}to{transform:scale(1.12)}}
  #sub{position:absolute;top:58%;left:0;right:0;text-align:center;font-size:18px;font-weight:700;opacity:0;transition:opacity .3s}
  #sub.show{opacity:.95}
  #tip{position:absolute;bottom:72px;left:50%;transform:translateX(-50%);font-size:13px;opacity:.65;text-align:center}`;
document.head.appendChild(css);
const hud = document.createElement('div'); hud.id = 'hud'; hud.innerHTML = `
  <div id="time" class="pill">0.0s</div><div id="pauseBtn" class="pill">II</div><div id="sndBtn" class="pill">\u266A</div><div id="best" class="pill">BEST 0.0s</div>
  <div id="stageBtn" class="pill">STAGE: CLUB</div><div id="lookBtn" class="pill">LOOK: FRAZETTA</div><div id="modeBtn" class="pill">MODE: RIDE</div>
  <div id="gripLbl">GRIP</div><div id="stamWrap"><div id="stam"></div></div><div id="gripWrap"><div id="grip"></div></div>
  <div id="banner">YEEHA!</div><div id="sub"></div><div id="cue"></div><div id="puck"><div id="dot"></div></div>
  <div id="tip">drag or arrows to lean with the bull</div>`;
document.body.appendChild(hud);
const $ = id => document.getElementById(id);

// ---------- world ----------
let scene, cam, post, bull, mech, rider, mount, rng, L, stageObj;
let S; // sim state
function newState() { return { t: 0, ride: 0, grip: 1, herGrip: 1, stam: 1, cool: 0, over: false, fell: false, best: S ? S.best : 0, bestThrow: S ? S.bestThrow : 0, I: 0, pitch: 0, roll: 0, yaw: 0, pv: 0, rv: 0, heading: 0, px: 0, pz: 0, fallV: null, shake: 0, puffT: -1, puffs: [], move: null, nextMove: 1.1, bx: 0, bf: 0, bvx: 0, bvf: 0, spinV: 0, gear: 1, chainNext: false }; }
function buildWorld() {
  scene = new THREE.Scene(); rng = mulberry(7); L = LOOKS[look];
  if (stageName === 'club') stageObj = buildClub(scene, L, rng, LITE); else stageObj = buildRodeo(scene, L, rng, LITE);
  const old = scene.environment; scene.environment = pm.fromScene((stageObj && stageObj.envScene) || scene, .02, .1, 200).texture; if (old) old.dispose();
  scene.environmentIntensity = stageName === 'club' ? .35 : (look === 'bayonetta' ? .45 : .5);
  renderer.toneMappingExposure = stageName === 'rodeo' ? (look === 'bayonetta' ? .85 : .88) : 1.0;
  mech = null; bull = null;
  if (stageName === 'club') { mech = buildMech(look); mech.root.position.y = .34; scene.add(mech.root); mount = mech.seat; }
  else { bull = buildBull(look); scene.add(bull.root); mount = bull.seat; }
  rider = buildRider(look); mount.add(rider.root);
  const pc = document.createElement('canvas'); pc.width = pc.height = 128; const px = pc.getContext('2d');
  const pg2 = px.createRadialGradient(64, 64, 0, 64, 64, 64); pg2.addColorStop(0, 'rgba(236,216,186,.85)'); pg2.addColorStop(1, 'rgba(236,216,186,0)'); px.fillStyle = pg2; px.fillRect(0, 0, 128, 128);
  const pt = new THREE.CanvasTexture(pc); window.__puffs = [];
  for (let i = 0; i < 8; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pt, transparent: true, opacity: 0, depthWrite: false })); sp.visible = false; scene.add(sp); window.__puffs.push({ sp, vx: 0, vy: 0, vz: 0 }); }
  cam = new THREE.PerspectiveCamera(38, W / H, .1, 3000);
  const Lp = Object.assign({}, L); if (stageName === 'rodeo' && look === 'bayonetta') { Lp.bloom = [.09, .45, 1.0]; Lp.grade = Object.assign({}, L.grade, { sat: 1.32, contrast: 1.16, vig: .3 }); }
  post = makePost(renderer, scene, cam, Lp, Math.round(W * renderer.getPixelRatio()), Math.round(H * renderer.getPixelRatio()), LITE);
  if (stageName === 'rodeo') post.bokeh.enabled = false; else if (post.bokeh.uniforms) post.bokeh.uniforms.focus.value = 5.4;
  S = newState();
  $('stageBtn').textContent = 'STAGE: ' + stageName.toUpperCase(); $('lookBtn').textContent = 'LOOK: ' + look.toUpperCase(); $('modeBtn').textContent = mode === 'ride' ? 'MODE: RIDE' : 'MODE: BUCK';
  $('stamWrap').style.display = mode === 'bull' ? 'block' : 'none'; $('gripLbl').textContent = mode === 'bull' ? 'HER GRIP' : '';
  $('gripWrap').style.display = mode === 'bull' ? 'block' : 'none'; $('puck').style.display = mode === 'ride' ? 'block' : 'none'; $('cue').className = '';
  $('tip').textContent = mode === 'bull' ? 'steer with drag or arrows - tap or space to BUCK' : (stageName === 'club' ? 'watch the bull - lean the way the arrow says' : 'watch the horse - lean the way the arrow says');
  banner('', ''); updHud();
}
function banner(big, small) { $('banner').textContent = big; $('banner').classList.toggle('show', !!big); $('sub').textContent = small; $('sub').classList.toggle('show', !!small); }

// ---------- sound ----------
let AC = null, master = null, crowdG = null, sndOn = true;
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
addEventListener('keydown', e => { initAudio(); keys[e.key] = 1; if (e.key === ' ') { if (S.over) restart(); else if (mode === 'bull') doBuck(); } });
addEventListener('keyup', e => { keys[e.key] = 0; });
let touchO = null, touchT = 0;
addEventListener('pointerdown', e => { initAudio(); if (e.target.closest('#stageBtn,#lookBtn,#modeBtn,#pauseBtn,#sndBtn')) return; if (S.over) { restart(); return; } if (paused) return; touchO = [e.clientX, e.clientY]; touchT = performance.now(); });
addEventListener('pointermove', e => { if (touchO) { tgt.z = Math.max(-1, Math.min(1, (e.clientX - touchO[0]) / 70)); tgt.x = Math.max(-1, Math.min(1, (e.clientY - touchO[1]) / 70)); } });
addEventListener('pointerup', e => { if (touchO && mode === 'bull' && !S.over && performance.now() - touchT < 220 && Math.hypot(e.clientX - touchO[0], e.clientY - touchO[1]) < 14) doBuck(); touchO = null; tgt.x = tgt.z = 0; });
$('stageBtn').addEventListener('click', () => { stageName = stageName === 'club' ? 'rodeo' : 'club'; buildWorld(); });
$('lookBtn').addEventListener('click', () => { look = look === 'frazetta' ? 'bayonetta' : 'frazetta'; buildWorld(); });
$('modeBtn').addEventListener('click', () => { mode = mode === 'ride' ? 'bull' : 'ride'; buildWorld(); });
function restart() { buildWorld(); }
let paused = false;
function setPaused(p) { if (S.over) p = false; paused = p; $('pauseBtn').textContent = paused ? '\u25B6' : 'II'; if (paused) banner('PAUSED', 'tap the \u25B6 to keep riding'); else if (!S.over) banner('', ''); }
$('pauseBtn').addEventListener('click', () => setPaused(!paused));
$('sndBtn').addEventListener('click', () => { initAudio(); sndOn = !sndOn; if (master) master.gain.value = sndOn ? .8 : 0; $('sndBtn').style.opacity = sndOn ? 1 : .45; });
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });

// ---------- sim ----------
function doBuck() {
  if (S.cool > 0 || S.stam < .25 || S.over) return;
  S.cool = .45; S.stam = Math.max(0, S.stam - .24); sWhoosh();
  S.pv += 7.5 + 2 * Math.random();
  const apex = Math.min(1, Math.max(0, -S.pitch) * 3.2);   // buck while she's pitched forward = big hit
  const drain = .09 + .16 * apex;
  S.herGrip = S.herGrip - drain <= .05 ? 0 : S.herGrip - drain;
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
      $('cue').textContent = d.cue; $('cue').className = 'show';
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
        $('cue').className = 'show ' + (good ? 'good' : (Math.abs(lean.x) + Math.abs(lean.z) > .4 ? 'bad' : ''));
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
    pitch = -coil * .22 * (S.move && S.move.mf ? S.move.mf : 1) + (mf ? -mf * .95 * swing : 0) + .06 * Math.sin(2.1 * T);
    roll = (mx ? -mx * .4 * swing : 0) + coil * .12 * (S.move && S.move.mx ? S.move.mx : 0) + .05 * Math.sin(2.7 * T);
    S.spinV = mx ? mx * 4.4 * swing : S.spinV * (1 - dt * 6);
    S.yaw += S.spinV * dte;
    S.hop = (mf ? .5 : mx ? .22 : 0) * swing;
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
    bull.body.rotation.x = pitch * (mode === 'ride' ? .95 : .5); bull.body.rotation.z = roll * (mode === 'ride' ? .75 : .3);
    bull.body.position.y = Math.max(0, -pitch) * .22 + (S.hop || 0);
    const tuck = (S.hop || 0) * 1.6; const trot = T * (6 + 4 * I);
    for (const [k, ph] of [['fL', 0], ['hR', 0], ['fR', Math.PI], ['hL', Math.PI]]) {
      const lg = bull.legs[k]; lg.up.rotation.x = .55 * Math.sin(trot + ph) * (lg.hind ? -1 : 1) - pitch * .3 - tuck * (lg.hind ? -.5 : .8);
      lg.lo.rotation.x = Math.max(0, .9 * Math.sin(trot + ph + .9)) * (lg.hind ? -.8 : .8);
    }
    bull.tail.rotation.x = .4 + .35 * Math.sin(3 * T); bull.head.rotation.x = -pitch * .5 + .15 * Math.sin(2 * T);
    const tp = Math.floor(trot / Math.PI); if (tp !== S.lastTrot) { S.lastTrot = tp; if (!MANUAL) sBurst(.06, 120, .04); }
  }
  // rider counters the bull
  const rlx = mode === 'bull' ? Math.max(-1, Math.min(1, pitch * 1.15)) * .5 : lean.x * .42 + (S.bf || 0) * .35;
  const rlz = mode === 'bull' ? Math.max(-1, Math.min(1, roll * 1.1)) * .45 : lean.z * .4 + (S.bx || 0) * .3;
  rider.root.rotation.x = -pitch * .5 + rlx;
  rider.root.rotation.z = -roll * .5 + rlz;
  rider.armHat.rotation.z = .25 * Math.sin(5.5 * T) * I;
  rider.torso.rotation.y = .12 * Math.sin(2.6 * T);
  if (mode === 'ride' && S.ride >= 8 && !S.q8) { S.q8 = true; banner('YEEHA!', 'QUALIFIED RIDE'); setTimeout(() => { if (!S.over) banner('', ''); }, 1600); }
  if (mode === 'ride') { const gear = 1 + Math.floor(S.t / 9); if (gear > (S.gear || 1)) { S.gear = gear; banner('', 'GEAR ' + gear + ' \u2014 FASTER'); setTimeout(() => { if (!S.over && !S.move) banner('', ''); }, 1200); } }
  S.ride = S.t;
  puffStep(dt); updHud();
}
function throwRider() {
  S.over = true; sSting(); S.bestThrow = S.bestThrow ? Math.min(S.bestThrow, S.ride) : S.ride;
  detachRider(14.5);
  banner('YEEHA!', 'THREW HER IN ' + S.ride.toFixed(1) + 's — tap to go again');
}
function detachRider(kick) {
  const wp = new THREE.Vector3(); rider.root.getWorldPosition(wp); const wq = new THREE.Quaternion(); rider.root.getWorldQuaternion(wq);
  mount.remove(rider.root); rider.root.position.copy(wp); rider.root.quaternion.copy(wq); scene.add(rider.root);
  S.fallV = new THREE.Vector3((S.bx || 0) * 3 + (Math.random() - .5) * 1.2, 3.4 + (kick ? 1.4 : 0), -((S.bf || 0) * 2.6 + 1.6 + (kick ? 1.2 : 0)));
  S.spinX = -(2.6 + Math.random() * 1.6); S.spinZ = (Math.random() - .5) * 3.4; S.bounces = 0; S.shake = .9;
}
function fall() {
  S.over = true; S.fell = true; sCheer(.5); S.best = Math.max(S.best, S.ride); $('cue').className = '';
  detachRider(0);
  banner(S.ride >= 8 ? 'YEEHA!' : 'BUCKED OFF', S.ride.toFixed(1) + 's — tap to ride again');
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
  puffStep(dt); S.shake = Math.max(0, S.shake - dt * 1.4);
  if (!S.fallV) return; S.fallV.y -= 9.8 * dt;
  rider.root.position.addScaledVector(S.fallV, dt);
  rider.root.rotation.x += (S.spinX || -3.2) * dt; rider.root.rotation.z += (S.spinZ || 0) * dt;
  if (rider.root.position.y <= .25) {
    if (S.bounces < 1 && Math.abs(S.fallV.y) > 2.2) { S.bounces++; sThud(true); rider.root.position.y = .25; S.fallV.y = Math.abs(S.fallV.y) * .34; S.fallV.x *= .55; S.fallV.z *= .55; S.spinX *= .4; S.spinZ *= .4; dustBurst(rider.root.position); S.shake = Math.max(S.shake, .45); }
    else { rider.root.position.y = .25; if (S.puffT < 0 && S.bounces === 0) { dustBurst(rider.root.position); sThud(true); } S.fallV = null; rider.root.rotation.x = -1.35; rider.root.rotation.z *= .3; }
  }
}
function updHud() {
  $('time').textContent = S.ride.toFixed(1) + 's' + (mode === 'ride' && S.gear > 1 ? ' \u00B7 G' + S.gear : '');
  $('best').textContent = mode === 'bull' ? (S.bestThrow ? 'BEST THROW ' + S.bestThrow.toFixed(1) + 's' : 'THROW HER') : 'BEST ' + S.best.toFixed(1) + 's';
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
  if (!MANUAL && !paused) {
    acc += dt; let n = 0;
    while (acc >= STEP && n < 8) { S.over ? fallStep(STEP) : step(STEP); acc -= STEP; n++; }
    if (n === 8) acc = 0;
    camStep(); post.comp.render();
  } else { acc = 0; }
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { W = innerWidth; H = innerHeight; renderer.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); });
buildWorld(); frame(); window.__ok = true;
window.__tick = (n, dt) => { for (let i = 0; i < n; i++) { S.over ? fallStep(dt) : step(dt); } camStep(); post.comp.render(); };
window.__sim = (n, dt) => { for (let i = 0; i < n; i++) { S.over ? fallStep(dt) : step(dt); } };
window.__info = () => renderer.info.render;
window.__state = () => ({ t: +S.t.toFixed(2), gear: S.gear, grip: +S.grip.toFixed(3), herGrip: +S.herGrip.toFixed(3), stam: +S.stam.toFixed(2), ride: +S.ride.toFixed(2), bal: +Math.hypot(S.bx, S.bf).toFixed(3), over: S.over, stage: stageName, look, mode });
window.__buck = doBuck;
window.__pitch = () => S.pitch;
window.__mode = (m) => { mode = m; buildWorld(); };
window.__switch = (st) => { stageName = st; buildWorld(); };
