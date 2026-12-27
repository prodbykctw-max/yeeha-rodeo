import * as THREE from 'three';
import { buildBull, horseReady } from './actors.js';
import { buildRider, loadRider, RIDERS } from './rider.js';
import { LITE, pack, idle } from './data.js';
import { buildClub, buildMech, mirror } from './stages.js';
import { makeFall, makeHat } from './fall.js';
import { makePost } from './post.js';
import { mulberry, crowdStep, peopleReady } from './crowd.js';
import { LOOKS } from './looks.js';
import { setRim } from './detail.js';
import { rodeo, rangeReady, WIND } from './rodeo.js';
import { ULTRA, GOTHIC } from './type.js';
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
const css = document.createElement('style'); css.textContent = `
  @font-face{font-family:'Ultra';src:url(data:font/woff2;base64,${ULTRA}) format('woff2')}@font-face{font-family:'Gothic';src:url(data:font/woff2;base64,${GOTHIC}) format('woff2')}
  @font-face{font-family:'Marker';src:url(data:font/woff2;base64,MARKER_B64) format('woff2');font-display:swap}
  :root{--gold:#ffd24a;--pink:#ff2a6a;--ink:rgba(13,9,17,.9)}
  canvas,#hud,#hud *{touch-action:none;-webkit-touch-callout:none}
  .ov:not(.show),.ov:not(.show) *,#overCard:not(.show),#overCard:not(.show) *,#sheet:not(.show),#sheet:not(.show) *{pointer-events:none !important}
  html,body{margin:0;overflow:hidden;background:#000;overscroll-behavior:none;font-family:'Marker','Segoe UI',system-ui,sans-serif;-webkit-user-select:none;user-select:none;touch-action:none}
  #hud{position:fixed;inset:0;pointer-events:none;color:#fff}
  .disp{font-family:'Marker','Arial Black',sans-serif;font-weight:400;letter-spacing:.03em}
  .pill{position:absolute;padding:7px 14px;border-radius:11px;background:var(--ink);font-weight:700;letter-spacing:.02em;font-size:14px}
  #topbar{position:absolute;top:calc(8px + env(safe-area-inset-top));left:0;right:0;text-align:center;pointer-events:none}
  #time{font-size:30px;line-height:1;text-shadow:0 2px 10px rgba(0,0,0,.7)}
  #gearChip{display:inline-block;margin-top:3px;font-size:11.5px;letter-spacing:.02em;color:var(--gold);opacity:0;transition:opacity .3s}
  #gearChip.show{opacity:.95}
  #best{position:absolute;top:calc(12px + env(safe-area-inset-top));left:calc(12px + env(safe-area-inset-left));font-size:12px;color:var(--gold)}
  #gearBtn{position:absolute;top:calc(10px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));width:44px;height:44px;border-radius:52% 48% 47% 53%/50% 54% 46% 50%;transform:rotate(2deg);
    background:var(--ink);border:1px solid rgba(255,255,255,.25);pointer-events:auto;cursor:pointer;
    display:flex;align-items:center;justify-content:center;font-size:20px;transition:transform .15s}
  #gearBtn:active{transform:scale(.92)}
  #puck{position:absolute;bottom:calc(20px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:108px;height:108px;border-radius:50%;
    background:radial-gradient(circle,rgba(14,9,20,.5) 52%,rgba(255,42,106,.22));border:2px solid rgba(255,255,255,.35);box-shadow:0 4px 24px rgba(0,0,0,.45) inset,0 0 18px rgba(255,42,106,.14)}
  #puck::after{content:'';position:absolute;inset:31px;border-radius:50%;border:1.5px dashed rgba(255,255,255,.22)}
  #puck::before{content:'';position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:rgba(255,255,255,.4)}
  #dot{position:absolute;left:50%;top:50%;width:24px;height:24px;margin:-12px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe9a0,#ffb02a 60%,#c8571a);box-shadow:0 0 12px rgba(255,170,60,.9)}
  #cue{position:absolute;top:19%;left:0;right:0;text-align:center;font-family:'Marker','Arial Black',sans-serif;font-size:min(8vw,50px);color:var(--gold);
    text-shadow:0 0 18px rgba(255,90,160,.95),0 3px 0 #58102a;opacity:0;transform:scale(.7);transition:opacity .12s}
  #cue.show{opacity:1;transform:scale(1)}
  #cue.show.dU{animation:nU .4s infinite alternate}#cue.show.dD{animation:nD .4s infinite alternate}
  #cue.show.dL{animation:nL .4s infinite alternate}#cue.show.dR{animation:nR .4s infinite alternate}
  #cue.good{color:#7dff9a}#cue.bad{color:#ff5a5a}
  #trickCue{position:absolute;top:calc(11% + env(safe-area-inset-top));left:0;right:0;text-align:center;font-size:min(6vw,26px);color:#2a0714;pointer-events:none;opacity:0;transition:opacity .2s}
  #trickCue span{display:inline-block;padding:6px 16px 7px;background:#ffb937;border:3px solid #2a0714;border-radius:18px 7px 16px 6px/7px 15px 6px 17px;box-shadow:4px 4px 0 rgba(0,0,0,.5);transform:rotate(-2deg)}
  #trickCue.show{opacity:1}#trickCue.show span{animation:trickP 1s ease-in-out infinite alternate}
  @keyframes trickP{from{transform:rotate(-2deg) scale(1)}to{transform:rotate(-1deg) scale(1.08)}}
  @keyframes nU{to{transform:scale(1.07) translateY(-9px)}}@keyframes nD{to{transform:scale(1.07) translateY(9px)}}
  @keyframes nL{to{transform:scale(1.07) translateX(-11px)}}@keyframes nR{to{transform:scale(1.07) translateX(11px)}}
  #banner{position:absolute;top:33%;left:0;right:0;text-align:center;font-family:'Marker','Arial Black',sans-serif;font-size:min(13vw,88px);
    color:var(--gold);text-shadow:0 0 22px rgba(255,80,160,.9),0 5px 0 #7a1030;opacity:0;transform:scale(.7) rotate(-1.4deg);transition:all .22s cubic-bezier(.2,1.6,.4,1)}
  #banner.show{opacity:1;transform:scale(1) rotate(-1.4deg)}
  #sub{transition:opacity .3s,transform .16s;position:absolute;top:56%;left:0;right:0;text-align:center;font-size:17px;font-weight:700;opacity:0;transition:opacity .3s;text-shadow:0 1px 6px rgba(0,0,0,.8)}
  #sub.show{opacity:.95}#sub.pop{transform:scale(1.16)}
  /* thrown: the words go up top and the card to the side, so nothing covers the rider */
  .thrown #banner{top:calc(env(safe-area-inset-top) + 58px);font-size:min(12vw,64px)} .thrown #sub{top:calc(env(safe-area-inset-top) + 66px + min(14vw,76px))}
  @media (orientation:landscape){.thrown #banner,.thrown #sub{right:min(400px,46vw)} .thrown #overCard{left:auto;right:calc(22px + env(safe-area-inset-right));transform:translate(0,130%)} .thrown #overCard.show{transform:translate(0,0) rotate(-.6deg)}}
  #tip{position:absolute;bottom:calc(150px + env(safe-area-inset-bottom));left:0;right:0;text-align:center;font-size:12.5px;opacity:.6}
  /* ----- overlays ----- */
  .ov{position:absolute;inset:0;pointer-events:auto;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;
    background:linear-gradient(180deg,rgba(8,4,14,.25) 0%,rgba(8,4,14,.62) 70%,rgba(8,4,14,.88) 100%);opacity:0;pointer-events:none;transition:opacity .3s}
  .ov.show{opacity:1;pointer-events:auto}
  #logo{font-size:min(19vw,118px);color:var(--gold);line-height:.95;text-align:center;transform:rotate(-2deg);
    text-shadow:0 0 14px rgba(255,210,74,.5),0 0 44px rgba(255,42,106,.75),0 6px 0 #6a0e2c}
  #logoSub{display:block;font-size:.42em;line-height:1.05;letter-spacing:.06em;margin-top:.04em;transform:rotate(1.2deg)}
  #pickZone{position:relative;display:flex;align-items:center;justify-content:center;width:100%;min-height:118px;margin:22px 0 calc(26px + env(safe-area-inset-bottom))}
  #pickZone #playBtn{margin:0}
  #menu .segRow.pick{display:none;gap:min(14px,3vw);margin:0;max-width:96vw}
  #menu .segRow.pick.cur{display:flex;animation:pickIn .26s cubic-bezier(.3,1.6,.5,1)}
  #whoRow{align-items:center}
  .whoArr{width:64px;height:72px;display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;touch-action:manipulation}
  .whoArr svg{width:56px;height:56px;overflow:visible;filter:drop-shadow(3px 3px 0 rgba(0,0,0,.6))}
  .whoArr path{fill:none;stroke:#ffb937;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round}
  .whoArr:active svg{transform:scale(.86)}
  #whoDots{position:absolute;left:0;right:0;bottom:-26px;display:none;justify-content:center;gap:12px}
  #whoDots i{width:11px;height:11px;border:2.5px solid #f5e9d0;border-radius:52% 48% 55% 45%;background:transparent}
  #whoDots i.on{background:#ffb937}
  #whoDots.wait i{animation:dotW 1.1s ease-in-out infinite alternate}#whoDots.wait i:nth-child(2){animation-delay:.18s}#whoDots.wait i:nth-child(3){animation-delay:.36s}
  @keyframes dotW{to{transform:translateY(-6px)}}
  #menu.whoStep #whoDots{display:flex}
  #menu.whoStep #brandMark,#menu.whoStep #logo{opacity:0;transition:opacity .25s}
  #brandMark,#logo{transition:opacity .25s}
  #menu .segRow.pick .seg{padding:20px min(22px,3.6vw);font-size:min(19px,4.4vw);min-width:min(128px,38vw);white-space:nowrap;text-align:center;background:#1e1219;border:3px solid #f5e9d0;box-shadow:5px 6px 0 rgba(0,0,0,.55)}
  #menu .segRow.pick .seg.on{background:#d91e36}
  #menu .segRow.pick .seg:first-child{transform:rotate(-1.4deg)}
  #menu .segRow.pick .seg:last-child{transform:rotate(1.1deg)}
  @keyframes pickIn{from{opacity:0;transform:translateY(14px) scale(.94)}to{opacity:1;transform:none}}
  .segRow{display:flex;gap:8px;margin:5px 0;pointer-events:auto}
  .seg{padding:11px 17px;background:rgba(22,14,24,.85);border:2.5px solid rgba(245,233,208,.45);border-radius:14px 5px 12px 6px/6px 13px 5px 15px;
    font-size:13px;letter-spacing:.02em;color:#f0e6d8;cursor:pointer;transition:all .15s;box-shadow:3px 3px 0 rgba(0,0,0,.4)}
  .segRow .seg:first-child{transform:rotate(-.8deg)}
  .segRow .seg:last-child{transform:rotate(.7deg);border-radius:6px 13px 5px 14px/15px 6px 12px 5px}
  .seg:active{transform:scale(.95)}
  .seg.on{background:#d91e36;border-color:#f5e9d0;color:#fff;box-shadow:3px 3px 0 rgba(0,0,0,.5)}
  #playBtn{margin:22px 0 calc(26px + env(safe-area-inset-bottom));padding:18px 58px;font-size:24px;color:#2a0714;
    background:#ffb937;border:3px solid #2a0714;border-radius:235px 22px 215px 24px/24px 215px 20px 235px;box-shadow:5px 6px 0 rgba(0,0,0,.55);cursor:pointer;transition:transform .12s;transform:rotate(-1.3deg)}
  #playBtn:active{transform:translateY(4px) translateX(2px) scale(.98) rotate(-1.3deg);box-shadow:1px 2px 0 rgba(0,0,0,.55)}
  #count{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;
    font-size:min(34vw,210px);color:var(--gold);text-shadow:0 0 30px rgba(255,80,160,.95),0 8px 0 #7a1030;opacity:0}
  #count.pop{animation:cpop .62s ease-out}
  @keyframes cpop{0%{opacity:0;transform:scale(1.7)}18%{opacity:1;transform:scale(1)}80%{opacity:1}100%{opacity:0;transform:scale(.9)}}
  #overCard{position:absolute;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translate(-50%,130%);width:min(86vw,360px);
    background:var(--ink);border:2px solid rgba(245,233,208,.3);border-radius:17px 8px 15px 9px/9px 16px 8px 18px;padding:18px 18px 16px;text-align:center;
    pointer-events:auto;transition:transform .35s cubic-bezier(.2,1.4,.4,1)}
  #overCard.show{transform:translate(-50%,0) rotate(-.6deg)}
  #ovTime{font-size:42px;color:var(--gold);line-height:1}
  #ovLbl{font-size:12px;letter-spacing:.02em;opacity:.75;margin:3px 0 12px}
  #againBtn{display:block;width:100%;padding:14px 0;font-size:19px;color:#2a0714;
    background:#ffb937;border:3px solid #2a0714;border-radius:160px 14px 180px 16px/16px 170px 13px 185px;box-shadow:4px 5px 0 rgba(0,0,0,.5);cursor:pointer;transition:transform .12s;transform:rotate(.5deg)}
  #againBtn:active{transform:translateY(3px) translateX(2px) rotate(.5deg);box-shadow:1px 2px 0 rgba(0,0,0,.5)}
  #sheet{position:absolute;left:50%;bottom:0;transform:translate(-50%,105%);width:min(92vw,400px);
    background:var(--ink);border:2px solid rgba(245,233,208,.3);border-radius:18px 9px 0 0/12px 16px 0 0;
    padding:18px 18px calc(20px + env(safe-area-inset-bottom));pointer-events:auto;transition:transform .32s cubic-bezier(.2,1.2,.4,1)}
  #sheet.show{transform:translate(-50%,0)}
  .shLbl{font-size:11.5px;letter-spacing:.02em;opacity:.7;margin:10px 0 6px}
  #sheetClose{position:absolute;z-index:2;top:6px;right:8px;min-width:46px;min-height:46px;display:flex;align-items:center;justify-content:center;opacity:.7;cursor:pointer}
  #buckBtn{position:absolute;bottom:calc(30px + env(safe-area-inset-bottom));right:calc(18px + env(safe-area-inset-right));width:96px;height:96px;border-radius:50%;
    display:none;align-items:center;justify-content:center;font-size:19px;color:#2a0714;pointer-events:auto;cursor:pointer;
    background:#ffb937;border:3.5px solid #2a0714;border-radius:52% 48% 50% 50%/49% 53% 47% 51%;
    box-shadow:4px 5px 0 rgba(0,0,0,.5);transition:transform .1s,border-color .2s;transform:rotate(-2deg)}
  #buckBtn:active{transform:scale(.92) translateY(3px) rotate(-2deg)}
  #buckBtn.hot{animation:bpulse .5s infinite alternate;border-color:#7dff9a}
  #trickBtn{position:absolute;bottom:calc(158px + env(safe-area-inset-bottom));right:calc(16px + env(safe-area-inset-right));min-width:98px;height:98px;padding:0 10px;display:none;align-items:center;justify-content:center;text-align:center;line-height:1;
    font-size:19px;color:#2a0714;pointer-events:auto;cursor:pointer;background:#ffb937;border:3.5px solid #2a0714;border-radius:53% 47% 51% 49%/48% 54% 46% 52%;box-shadow:4px 5px 0 rgba(0,0,0,.5);transform:rotate(2deg);touch-action:none}
  #trickBtn.show{display:flex;animation:tpulse .5s ease-in-out infinite alternate}
  #trickBtn.t2{background:#ff9a3d}#trickBtn.t3{background:#ff5f7e;color:#fff6e8}
  #trickBtn.pressed{animation:none;transform:scale(.88) translateY(3px) rotate(2deg);box-shadow:1px 2px 0 rgba(0,0,0,.5)}
  @keyframes tpulse{from{transform:rotate(2deg) scale(1);box-shadow:4px 5px 0 rgba(0,0,0,.5),0 0 0 rgba(255,185,55,0)}to{transform:rotate(1deg) scale(1.1);box-shadow:4px 5px 0 rgba(0,0,0,.5),0 0 28px rgba(255,185,55,.8)}}
  #buckBtn.whip{border-color:#ff2a6a;box-shadow:0 5px 0 #9a5a10,0 0 26px rgba(255,42,106,.75)}
  @keyframes bpulse{from{box-shadow:0 5px 0 #9a5a10,0 0 14px rgba(125,255,154,.5)}to{box-shadow:0 5px 0 #9a5a10,0 0 34px rgba(125,255,154,.95)}}
  #cueA{display:none;width:.82em;height:.82em;margin-right:.16em;vertical-align:-.08em;filter:drop-shadow(0 0 10px rgba(255,90,160,.8))}
  #cue.dU #cueA,#cue.dD #cueA,#cue.dL #cueA,#cue.dR #cueA{display:inline-block}
  #cue.dU #cueA{transform:rotate(180deg)}#cue.dL #cueA{transform:rotate(90deg)}#cue.dR #cueA{transform:rotate(-90deg)}
  .pressed{transition:transform .06s ease-out,box-shadow .06s ease-out !important}
  #playBtn.pressed{transform:translateY(4px) translateX(2px) scale(.96) rotate(-1.3deg);box-shadow:1px 2px 0 rgba(0,0,0,.55),0 0 28px rgba(255,185,55,.6)}
  #againBtn.pressed{transform:translateY(3px) translateX(2px) scale(.97) rotate(.5deg);box-shadow:1px 2px 0 rgba(0,0,0,.5),0 0 22px rgba(255,185,55,.5)}
  #buckBtn.pressed{transform:scale(.88) translateY(3px) rotate(-2deg);box-shadow:1px 2px 0 rgba(0,0,0,.5),0 0 32px rgba(255,185,55,.65)}
  .seg.pressed{transform:scale(.93) translateY(2px);box-shadow:1px 1px 0 rgba(0,0,0,.4)}
  #gearBtn.pressed,#sheetClose.pressed{transform:scale(.86) rotate(2deg)}
  .springback{transition:transform .4s cubic-bezier(.3,1.9,.45,1),box-shadow .32s ease-out !important}
  @media (max-height:520px){
    #logo{font-size:44px}
    #pickZone{min-height:70px;margin:10px 0 calc(12px + env(safe-area-inset-bottom))}
    #menu .segRow.pick .seg{padding:12px 16px;font-size:15px;min-width:100px}
    #brandMark{height:40px !important}
    .seg{padding:7px 12px;font-size:11.5px}
    .segRow{margin:3px 0}
    #playBtn{margin:10px 0 calc(12px + env(safe-area-inset-bottom));padding:12px 44px;font-size:18px}
  }`
  .replace('MARKER_B64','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');
document.head.appendChild(css);
const hud = document.createElement('div'); hud.id = 'hud'; hud.innerHTML = `
  <div id="topbar"><div id="time" class="disp">0.0s</div><div id="gearChip" class="disp">GEAR 1</div></div>
  <div id="best" class="disp"></div>
  <div id="gearBtn"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.4 7.3c5-.6 10 .3 15.200-.2M4.100 12.400c5.300.3 10.400-.6 15.700 0M4.800 17.300c4.800-.5 9.600.3 14.500-.4"/></svg></div>
  <div id="cue" class="disp"><svg id="cueA" viewBox="0 0 24 24"><path d="M5 8 L12 16 L19 8" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span id="cueT"></span></div><div id="banner" class="disp">YEEHA!</div><div id="sub"></div>
  <div id="tip"></div>
  <div id="trickCue" class="disp"><span></span></div>
  <div id="gripLbl" style="display:none"></div>
  <div id="gripWrap" style="position:absolute;bottom:calc(66px + env(safe-area-inset-bottom));left:calc(18px + env(safe-area-inset-left));width:min(200px,44vw);height:14px;border-radius:8px;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.3);overflow:hidden;display:none"><div id="grip" style="height:100%;width:100%;border-radius:8px;background:linear-gradient(90deg,#ff2a6a,#ffd24a)"></div></div>
  <div id="stamWrap" style="position:absolute;bottom:calc(44px + env(safe-area-inset-bottom));left:calc(18px + env(safe-area-inset-left));width:min(200px,44vw);height:7px;border-radius:4px;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.25);overflow:hidden;display:none"><div id="stam" style="height:100%;width:100%;background:linear-gradient(90deg,#49d0ff,#a0ffd0)"></div></div>
  <div id="barLbl" class="disp" style="position:absolute;bottom:calc(86px + env(safe-area-inset-bottom));left:calc(18px + env(safe-area-inset-left));font-size:11px;letter-spacing:.02em;color:#ffb7cd;display:none">HER GRIP</div>
  <div id="puck"><div id="dot"></div></div>
  <div id="buckBtn" class="disp">BUCK</div>
  <div id="trickBtn" class="disp">TRICK</div>
  <div id="count" class="disp"></div>
  <div id="menu" class="ov show">
    <div style="flex:1"></div>
    <img id="brandMark" style="height:min(11vh,88px);filter:drop-shadow(0 0 18px rgba(255,30,50,.75))">
    <div id="logo" class="disp">YEEHA<span id="logoSub">RODEO</span></div>
    <div id="pickZone">
      <div id="playBtn" class="disp">TAP TO RIDE</div>
      <div class="segRow pick" data-k="mode"><div class="seg disp" data-v="ride">RIDE</div><div class="seg disp" data-v="bull">BE THE BEAST</div></div>
      <div class="segRow pick" data-k="who" id="whoRow"><div id="whoPrev" class="whoArr"><svg viewBox="0 0 24 24"><path d="M15.6 4.2 C13.1 6.9 10.4 9.5 7.7 12.4 C10.3 14.9 12.9 17.3 16.1 19.9"/></svg></div><div class="seg disp" data-v="pick" id="whoPick">PICK</div><div id="whoNext" class="whoArr"><svg viewBox="0 0 24 24"><path d="M8.6 4.1 C11.4 6.8 13.9 9.8 16.5 12.2 C14.1 14.7 11.2 17.5 8.1 20.0"/></svg></div></div>
      <div id="whoDots"><i></i><i></i><i></i></div>
      <div class="segRow pick" data-k="stage"><div class="seg disp" data-v="club">CLUB</div><div class="seg disp" data-v="rodeo">RODEO</div></div>
      <div class="segRow pick" data-k="look"><div class="seg disp" data-v="frazetta">OUTLAW</div><div class="seg disp" data-v="bayonetta">NEON</div></div>
    </div>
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
    <div id="sheetClose"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.700 6.200c3.900 3.700 8 7.800 12.600 11.900M18.400 5.700c-4 4-8.100 8.200-12.300 12.700"/></svg></div>
    <div class="shLbl">MODE</div><div class="segRow" data-k="mode"><div class="seg disp" data-v="ride">RIDE</div><div class="seg disp" data-v="bull">BE THE BEAST</div></div>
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
  const puffs = []; for (let i = 0; i < 8; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, transparent: true, opacity: 0, depthWrite: false })); sp.visible = false; scene.add(sp); puffs.push({ sp, vx: 0, vy: 0, vz: 0 }); }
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
function readyWorld(st, lk) { const k = wkey(st, lk), have = worlds.get(k); if (have && WS.has(k)) return WS.get(k); const p = (async () => { if (st === 'rodeo') await Promise.all([horseReady(), rangeReady(lk)]); await peopleReady; const w = getWorld(st, lk); trim(w); await idle(6); await targeted(() => renderer.compileAsync(w.scene, cam)); lightWorld(w); await idle(6); return w; })(); WS.set(k, p); p.catch(() => WS.delete(k)); return p; }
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
  $('barLbl').textContent = say('HIS GRIP', 'HER GRIP'); $('tip').textContent = mode === 'bull' ? say('drag spins him. buck on the dip.', 'drag spins her. buck on the dip.') : 'lean where the arrow points';
  banner('', ''); updHud();
}
function setCam() { if (!cam) cam = new THREE.PerspectiveCamera(50, 1, .1, 3000); cam.aspect = W / H; cam.fov = H > W ? 54 : 38; cam.updateProjectionMatrix(); const px = renderer.getPixelRatio(); if (!post) post = makePost(renderer, new THREE.Scene(), cam, Math.round(W * px), Math.round(H * px), LITE); }
function banner(big, small) { $('banner').textContent = big; $('banner').classList.toggle('show', !!big); $('sub').textContent = small; $('sub').classList.toggle('show', !!small); }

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
    tctx.strokeStyle = `rgba(255,${Math.round(150 + 60 * k)},70,${.85 * k})`; tctx.lineWidth = 3 + 11 * k; tctx.shadowColor = 'rgba(255,60,140,.9)'; tctx.shadowBlur = 14 * k;
    tctx.beginPath(); tctx.moveTo(o.x, o.y); tctx.lineTo(p.x, p.y); tctx.stroke(); }
  flashes = flashes.filter(f => now - f.t < 560);
  for (const f of flashes) { const k = 1 - (now - f.t) / 560; tctx.save(); tctx.translate(f.x, f.y); tctx.rotate(f.a); tctx.globalAlpha = k; tctx.shadowBlur = 16; tctx.shadowColor = '#7dff9a';
    tctx.strokeStyle = '#7dff9a'; tctx.lineWidth = 6; tctx.beginPath(); tctx.moveTo(-14, -20 - 10 * (1 - k)); tctx.lineTo(6, 0); tctx.lineTo(-14, 20 + 10 * (1 - k)); tctx.stroke(); tctx.restore(); }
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
  ui = u;
  $('menu').classList.toggle('show', u === 'menu');
  $('overCard').classList.toggle('show', u === 'over');
  const inGame = (u === 'play' || u === 'count' || u === 'over');
  $('topbar').style.visibility = inGame ? 'visible' : 'hidden';
  $('tip').style.visibility = u === 'play' ? 'visible' : 'hidden';
  $('best').textContent = S.best > 0 && u !== 'menu' ? 'BEST ' + S.best.toFixed(1) + 's' : '';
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
const say = (his, hers) => who === 'chad' ? his : hers;
const STEPS = ['mode', 'who', 'stage', 'look']; let menuStep = 0, picking = false, swapping = false;
function whoDots() { document.querySelectorAll('#whoDots i').forEach((d, i) => d.classList.toggle('on', RIDERS[i] === who)); }
async function setWho(step) { if (swapping || ui !== 'menu') return; swapping = true; const nw = RIDERS[(RIDERS.indexOf(who) + step + RIDERS.length) % RIDERS.length], slow = setTimeout(() => $('whoDots').classList.add('wait'), 200);
  try { await readyRider(nw, world); who = nw; buildWorld(); whoDots(); } catch (x) { console.warn(x); } clearTimeout(slow); $('whoDots').classList.remove('wait'); swapping = false; }
function showStep(n) { menuStep = n; picking = false; $('playBtn').style.display = n === 0 ? '' : 'none'; $('menu').classList.toggle('whoStep', STEPS[n - 1] === 'who'); whoDots();
  document.querySelectorAll('#menu .segRow.pick').forEach(r => { r.classList.toggle('cur', n > 0 && r.dataset.k === STEPS[n - 1]); r.querySelectorAll('.seg').forEach(x => x.classList.remove('on')); }); }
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
async function startRide() {
  initAudio(); if (starting) return; starting = true; const slow = setTimeout(() => { $('sub').textContent = 'SADDLING UP'; $('sub').classList.add('show'); }, 250);
  try { const w = await readyWorld(stageName, look); await readyRider(who, w); } catch (x) { console.warn(x); } clearTimeout(slow); starting = false;
  buildWorld(); trickCue(false); setUi('count'); $('sheet').classList.remove('show'); paused = false;
  banner('', mode === 'bull' ? say('SPIN HIM DIZZY. BUCK WHEN HE DIPS.', 'SPIN HER DIZZY. BUCK WHEN SHE DIPS.') : 'LEAN WHERE THE ARROW POINTS');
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
$('playBtn').addEventListener('click', () => { initAudio(); showStep(1); });
$('whoPrev').addEventListener('click', e => { e.stopPropagation(); initAudio(); sClick(false); haptic(); setWho(-1); });
$('whoNext').addEventListener('click', e => { e.stopPropagation(); initAudio(); sClick(false); haptic(); setWho(1); });
{ let sx = null, sy = 0; const M_ = $('menu');   // swipe left or right anywhere on the screen to change riders
  M_.addEventListener('touchstart', e => { if (STEPS[menuStep - 1] !== 'who') return; const t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
  M_.addEventListener('touchend', e => { if (sx === null) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { haptic(); setWho(dx < 0 ? 1 : -1); } }, { passive: true }); }
$('againBtn').addEventListener('click', startRide);
$('ovMenu').addEventListener('click', () => { buildWorld(); setUi('menu'); });
$('ovSwap').addEventListener('click', () => { stageName = stageName === 'club' ? 'rodeo' : 'club'; startRide(); });
$('gearBtn').addEventListener('click', () => { initAudio(); const open = !$('sheet').classList.contains('show'); $('sheet').classList.toggle('show', open); paused = open && ui === 'play'; if (open) banner('PAUSED', ''); else if (!S.over) banner('', ''); syncSegs(); });
$('sheetClose').addEventListener('click', () => { $('sheet').classList.remove('show'); paused = false; if (!S.over) banner('', ''); });
$('buckBtn').addEventListener('pointerdown', e => { e.stopPropagation(); initAudio(); if (ui === 'play' && mode === 'bull' && !paused) doBuck(); });
$('trickBtn').addEventListener('pointerdown', e => { e.stopPropagation(); initAudio(); if (ui === 'play' && mode === 'ride' && !paused) doTrick(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && ui === 'play' && !S.over) { $('sheet').classList.add('show'); paused = true; banner('PAUSED', ''); syncSegs(); } });

// ---------- sim ----------
const RIDE_TRICKS = [null, [['nohands', 'NO HANDS!', 2.1], ['hatfan', 'HAT FAN!', 2.3], ['layback', 'LAYBACK!', 2.1]],
  [['spin', 'AROUND THE WORLD!', 2.4], ['scissor', 'SCISSOR KICK!', 2.3]], [['handstand', 'HANDSTAND!', 3.1], ['flair', 'FLAIR!', 3.1]]];
const TIER_AT = [0, 3, 6, 10], TIER_BTN = ['', 'TRICK', 'BIG<br>TRICK', 'CRAZY<br>TRICK'];
function trickCue(on) { const tb = $('trickBtn'), tier = S.earned || 0; tb.innerHTML = TIER_BTN[tier] || 'TRICK'; tb.className = on && mode === 'ride' ? 'disp show t' + tier : 'disp'; $('buckBtn').classList.toggle('hot', !!(on && mode === 'bull')); $('buckBtn').textContent = on && mode === 'bull' ? 'TRICK' : 'BUCK'; }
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
  const tier = S.earned || 1, pool = RIDE_TRICKS[tier].filter(t => t[0] !== S.lastTrick), [n, nm, dur] = pool[(Math.random() * pool.length) | 0], name = n === 'hatfan' && who === 'theda' ? 'ON AIR!' : nm;   // she has a microphone, not a hat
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
    startTrick(stageName === 'club' ? 'spin' : 'rear', stageName === 'club' ? 'BIG SPIN!' : 'REAR UP!', 1.2);
    S.pv -= 9; S.shake = Math.max(S.shake, .8);
    S.herGrip = S.herGrip - .3 <= .05 ? 0 : S.herGrip - .3;
    const c = $('cue'); $('cueT').textContent = 'HUGE!'; c.className = 'show good'; setTimeout(() => { if (mode === 'bull' && !S.over && !S.cueHot) $('cue').className = ''; }, 600);
    if (S.herGrip <= 0) throwRider(); return; }
  S.cool = .45; S.stam = Math.max(0, S.stam - .24); sWhoosh();
  S.pv += 7.5 + 2 * Math.random();
  const apex = Math.min(1, Math.max(0, -S.pitch) * 3.2);   // buck while she's pitched forward = big hit
  const drain = (.09 + .16 * apex) * (1 + .6 * (S.spinM || 0));
  const whipped = (S.spinM || 0) > .6; S.spinM *= .25;
  S.herGrip = S.herGrip - drain <= .05 ? 0 : S.herGrip - drain;
  S.cueHot = false;
  const c = $('cue'); $('cueT').textContent = whipped && apex > .3 ? 'BIG HIT!' : apex > .4 ? 'GOOD HIT!' : 'WEAK BUCK';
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
    if (hot !== S.cueHot) { S.cueHot = hot; const c = $('cue'); if (hot) { $('cueT').textContent = 'BUCK NOW!'; c.className = 'show good dD'; } else { c.className = ''; } }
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
      const dirs = [{ n: 'fwd', mx: 0, mf: 1, cue: 'LEAN BACK' }, { n: 'back', mx: 0, mf: -1, cue: 'LEAN FORWARD' }, { n: 'left', mx: -1, mf: 0, cue: 'LEAN RIGHT' }, { n: 'right', mx: 1, mf: 0, cue: 'LEAN LEFT' }];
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
  if (mode === 'ride' && S.t >= 8 && !S.q8) { S.q8 = true; S.hype = 1.2; banner('YEEHA!', 'QUALIFIED RIDE'); setTimeout(() => { if (!S.over) banner('', ''); }, 1600); }
  if (mode === 'ride') { const gear = 1 + Math.floor(S.t / 9); if (gear > (S.gear || 1)) { S.gear = gear; S.hype = .9; const tb = $('time'); tb.style.transition = 'transform .16s'; tb.style.transform = 'scale(1.32)'; setTimeout(() => { tb.style.transform = ''; }, 180); banner('', 'GEAR ' + gear); setTimeout(() => { if (!S.over && !S.move) banner('', ''); }, 1200); } }
  S.ride = S.t + (mode === 'ride' ? S.bonus : 0);
  puffStep(dt); updHud();
}
// legs, tail and head of the horse; amp 0 = standing
function gallop(trot, amp, T) { const pitch = S.pitch, roll = S.roll, tuck = (S.hop || 0) * 1.6;
  for (const [k, ph] of [['fL', 0], ['hR', 0], ['fR', Math.PI], ['hL', Math.PI]]) {
    const lg = bull.legs[k]; lg.up.rotation.x = .55 * amp * Math.sin(trot + ph) * (lg.hind ? -1 : 1) - pitch * .3 - tuck * (lg.hind ? -.5 : .8);
    lg.lo.rotation.x = Math.max(0, .9 * Math.sin(trot + ph + .9)) * amp * (lg.hind ? -.8 : .8);
  }
  bull.tail.rotation.x = .35 + .42 * Math.sin(4.3 * T) * (.3 + .7 * amp) + (S.hop || 0) * .5; bull.tail.rotation.z = .3 * Math.sin(5.1 * T) + (S.spinV || 0) * .1;
  bull.head.rotation.x = -pitch * .62 + .18 * Math.sin(2 * T) * (.3 + .7 * amp) - (S.coil || 0) * .5; bull.head.rotation.z = .13 * Math.sin(3.1 * T) * (.3 + .7 * amp) + roll * .4; }
function throwRider() {
  S.over = true; S.hype = 1.3; sSting(); sBite(); S.bestThrow = S.bestThrow ? Math.min(S.bestThrow, S.ride) : S.ride;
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
  document.body.classList.add('thrown'); S.ft = 0; S.fh = S.heading; S.fca = ca; S.fside = side; S.shake = .7; S.hits = 0; S.fvel = vel; S.legs = 0; S.gait = S.t * 8;
  S.lid = null; S.body = makeFall(rider, { vel, dir, spin: 1.9 + Math.random() * 1.1, solid, near, top: club ? .68 : 0, grip: 10, bounce: club ? .20 : .15, hit: (v, at) => { S.hits++; if (S.hits === 1) { if (S.say) banner(...S.say); S.say = null; sThud(true); dustBurst(at); S.shake = Math.max(S.shake, .5); haptic(); } else if (v > 1.6 && S.hits < 5) { sThud(false); } } });
  const hatN = rider.bones.hat || (rider.hat.visible ? rider.hat : null); S.lid = hatN ? makeHat(hatN, rider.root.scale.x, vel.clone().multiplyScalar(.7).add(sB.set((Math.random() - .5) * 1.2, 1.4, (Math.random() - .5) * 1.2)), { solid, brim: rider.bones.hat ? .15 : .21, crown: .12 }) : null; if (S.lid) S.lid.start(rider.root);
  S.fc = null; camStep(); S.fc = { p: cam.position.clone(), l: null };
}
function showOver(t) {
  $('ovTime').textContent = t.toFixed(1) + 's';
  $('ovLbl').textContent = (mode === 'bull' ? say('THREW HIM IN', 'THREW HER IN') : (S.t >= 8 ? 'QUALIFIED RIDE' : 'THIS RIDE')) + (S.tricks ? '. ' + S.tricks + (S.tricks > 1 ? ' TRICKS' : ' TRICK') : '');
  trickCue(false);
  setTimeout(() => { if (S.over && (ui === 'play' || ui === 'over')) setUi('over'); }, 1700);
}
function fall() {
  S.over = true; S.fell = true; S.hype = 1.3; sCheer(.5); sBite(); S.best = Math.max(S.best, S.ride); $('cue').className = '';
  detachRider(0);
  S.say = [S.ride >= 8 ? 'YEEHA!' : 'BUCKED OFF', S.ride >= 8 ? 'QUALIFIED. ' + S.ride.toFixed(1) + 's' : '']; showOver(S.ride);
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
  rider.limp(dt, g < 0 ? { yell: 1, brow: .5 } : g < 1.1 ? { grit: 1 } : { smile: .55, grit: .12 }, ground);
  // the camera turns to the rider and keeps the whole body above the score card
  const c = S.body.center(sA), port = W < H, D = port ? 4.7 : 4.3; c.y = Math.max(.25, Math.min(c.y, 2)); if (!S.fc.l) S.fc.l = new THREE.Vector3(stageName === 'club' ? 0 : S.px, 1.4, stageName === 'club' ? 0 : S.pz);
  const an = stageName === 'club' ? S.fca - S.fside * .25 : S.fh + Math.PI, goal = sB.set(c.x + Math.sin(an) * D, port ? 2.35 : 2.0, c.z + Math.cos(an) * D), k = Math.min(1, dt * (1.2 + 2.6 * Math.min(1, f * 1.6)));
  if (stageName === 'club') { const q = Math.hypot(goal.x, goal.z); if (q > 5.5) { goal.x *= 5.5 / q; goal.z *= 5.5 / q; } }
  S.fc.p.lerp(goal, k); sC.set(c.x, c.y * .55 - (port ? .42 : .05), c.z); if (!port) { const s = D * Math.tan(cam.fov * Math.PI / 360) * cam.aspect * .30; sC.x += Math.cos(an) * s; sC.z -= Math.sin(an) * s; }   // sideways, the card sits on the right, so the rider goes left
  S.fc.l.lerp(sC, Math.min(1, dt * 5));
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
      cam.position.set(Math.sin(ca) * r, 2.4 * (1 - z) + (mp.y + .55) * z, Math.cos(ca) * r); cam.lookAt(0, 1.4 * (1 - z) + (mp.y + .32) * z, 0); rider.update(dt, scene, { mood: { smile: .8, brow: .3 } });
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
const rope = p => { const r = document.getElementById('rope'); if (r) r.style.strokeDashoffset = 100 - p; };
(async () => {   // the menu opens as soon as one stage and one rider are ready; the rest arrives behind it
  rope(30); const all = MANUAL || q.get('play') === '1'; setCam();
  await Promise.all([peopleReady, loadRider(who), stageName === 'rodeo' || all ? horseReady() : 0, stageName === 'rodeo' || all ? rangeReady(look) : 0, ...(all ? RIDERS.map(loadRider) : [])]); rope(60); await idle(16);
  if (MANUAL) buildWorld(); else { const w = await readyWorld(stageName, look); rope(85); const r = getRider(who); r.wear(look); await targeted(() => renderer.compileAsync(r.root, cam, w.scene)); rope(95); buildWorld(); post.comp.render(); }
  if (all) { ui = 'play'; setUi('play'); } else setUi('menu'); const b = document.getElementById('boot'); if (b) { b.classList.add('gone'); setTimeout(() => b.remove(), 400); }
  frame(); window.__ok = true; setInterval(() => { if (ui === 'menu') warm(); }, 700);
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
