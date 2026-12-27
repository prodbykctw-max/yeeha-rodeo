// Every screen is made of something you'd find at a rodeo: printed show posters, admission tickets, contestant numbers, a painted scoreboard, saddle leather, a prize ribbon, the bull man's push button and a judge's sheet.
import { PAPER, LEATHER, BOARD, STRIP, INK } from './stuff.js';
import { LOGO, LOGO_ASPECT } from './brand.js';
let sd = 7; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
// scissors, not a ruler: every edge wanders a little. notch: the half circles bitten out of a ticket
export function cut(seed, w, h, wob = 1.1, notch = 0, perf = 0) { sd = seed * 977 + 11; const P = [], add = (x, y) => P.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`), side = (x0, y0, x1, y1, nx, ny) => { const L = Math.hypot(x1 - x0, y1 - y0), n = perf && nx ? Math.round(L / perf) * 2 : Math.max(3, Math.round(L / 26)); for (let i = 0; i < n; i++) { const t = i / n; let o = perf && nx ? (i % 2 ? 2.4 : 0) + rr() * .5 : rr() * wob * 1.6; const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; if (notch && nx && Math.abs(y - h / 2) < notch) continue; add(x + nx * o, y + ny * o); if (notch && nx) { const yn = y0 + (y1 - y0) * (i + 1) / n, a = Math.min(y, yn), b = Math.max(y, yn); if (y1 > y0 ? (y <= h / 2 - notch && yn > h / 2 - notch) : (y >= h / 2 + notch && yn < h / 2 + notch)) for (let k = 0; k <= 9; k++) { const g = -Math.PI / 2 + Math.PI * k / 9; add(x0 + nx * Math.cos(g) * notch, h / 2 + (y1 > y0 ? 1 : -1) * Math.sin(g) * notch); } } } };
  side(0, 0, w, 0, 0, 1); side(w, 0, w, h, -1, 0); side(w, h, 0, h, 0, -1); side(0, h, 0, 0, 1, 0); return `polygon(${P.join(',')})`; }
const PIN = '<svg class="pin" viewBox="0 0 40 16"><path d="M4 9.5C4 5 8.300 3.600 11 5.800L34 5.100C38 5.200 38.500 11.300 34.600 11.600L10.800 11.900C7.500 13.900 4.200 12.600 4 9.500Z" fill="none" stroke="#2b2824" stroke-width="3.400"/><path d="M4 9C4 4.600 8.300 3.200 11 5.300L34 4.600C38 4.800 38.500 10.900 34.600 11.100L10.800 11.400" fill="none" stroke="#c9c6bd" stroke-width="1.700"/></svg>';
// the printer's pointing hand, from the days when posters told you where to look
const HAND = c => `<svg class="hand ${c}" viewBox="0 0 100 58"><path d="M2 15.500L19 12.200L20.800 47.400L3.400 44.600Z" fill="#1d1815"/><path d="M6 18.500L17.200 16.400M6.300 22.600L17.500 21M6.600 26.800L17.700 25.700M6.800 31L17.900 30.600M7 35.400L18.200 35.700M7.200 39.700L18.400 40.700" stroke="#efe5cd" stroke-width="1.300"/><path d="M20.200 14.800C29 10.300 38 8.600 47.500 12.100C60 12.900 75 12.700 88.300 13.300C95.200 13.900 95.900 21.700 89.200 22.700C79 23.600 69 23.500 59.200 24.300C63.200 26.200 63.300 31 59.600 32.400C62.600 34.400 62.200 38.900 58.300 39.900C60 42.800 58 46.600 53.900 46.800C43 48.700 31 48.300 21.300 44.900Z" fill="#efe5cd" stroke="#1d1815" stroke-width="2.300" stroke-linejoin="round"/><path d="M59.200 24.300C53 24.900 47.500 24.700 43.400 23.600M59.600 32.400C54 33 49 32.900 45 32.100M58.300 39.900C53.500 40.400 49.500 40.300 46.200 39.600M36.500 11.200C39.500 16.300 46.500 18.800 54.500 18.600M88.600 15.300C86.300 15.900 85.900 19.300 87.900 20.600M25 19.500L31 17.600M25.200 23.300L33.500 21.400M25.500 27.200L34.500 26M25.700 31.200L34.500 30.700M26 35.200L33.500 35.500M26.300 39.200L31.500 39.900" fill="none" stroke="#1d1815" stroke-width="1.500" stroke-linecap="round"/></svg>`;
const BRUSH = '<svg id="cueA" viewBox="0 0 48 48"><path d="M18.900 2.800L21 4.100L23.800 2.500L27.200 3.900L29.400 3.200L29 14.600L29.800 24.200L40.900 22.100L38.800 26.300L36.200 28.200L34.700 32.300L30.900 35.200L28.800 40L24.900 45.300L21.700 41.400L18.300 38.900L16.500 34.500L12.400 31.700L10.800 27.900L6.900 24.700L8.600 22.600L18.800 24.500L18.200 13.800Z"/><path class="dry" d="M21.700 8L21.900 21M25.600 6L25.400 26M23.600 28L23.900 37" fill="none" stroke-width="1.100"/></svg>';
export const RIBBON = (() => { let p = '', n = 26; for (let ring = 0; ring < 2; ring++) for (let i = 0; i < n; i++) { const a = (i + ring * .5) / n * 6.2832, b = a + 6.2832 / n * 1.02, m = (a + b) / 2, r1 = ring ? 37 : 50, r0 = 20, P = (t, r) => `${(60 + Math.cos(t) * r).toFixed(1)} ${(56 + Math.sin(t) * r).toFixed(1)}`; p += `<path d="M${P(a, r0)}L${P(a, r1)}Q${P(m, r1 + 3.2)} ${P(b, r1)}L${P(b, r0)}Z" class="${i % 2 ? 'lo' : 'hi'}"/>`; }
  return `<svg viewBox="0 0 120 150"><path class="tail" d="M42 88L30 146L43 137.500L52 148L58 92Z"/><path class="tail t2" d="M62 92L70 147L78.500 137L91 144L78 87Z"/>${p}<circle cx="60" cy="56" r="27" class="rim"/><circle cx="60" cy="56" r="24.500" class="face"/></svg>`; })();
const BUTTON = '<svg viewBox="0 0 120 120"><defs><radialGradient id="rb" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="#e2563f"/><stop offset=".45" stop-color="#b3261b"/><stop offset="1" stop-color="#5e0f0b"/></radialGradient></defs><path d="M7 5.500L112.500 7L114.500 113L5.500 114.500Z" fill="#c79a2e" stroke="#2a2116" stroke-width="2.500"/><path d="M12 10.500L107.800 12L109.500 108.500L10.800 109.500Z" fill="none" stroke="#7d5e16" stroke-width="1.200"/><g fill="#8f8a80" stroke="#2a2116" stroke-width="1.200"><circle cx="17" cy="16" r="4.200"/><circle cx="103" cy="17" r="4.200"/><circle cx="104" cy="103.500" r="4.200"/><circle cx="16" cy="104" r="4.200"/></g><g stroke="#2a2116" stroke-width="1.300"><path d="M14.500 13.800L19.500 18.300M100.300 18.900L105.800 15.200M101.200 102L106.900 105M13.500 105.800L18.600 102.300"/></g><circle cx="60" cy="61" r="42" fill="#3a3732"/><circle cx="60" cy="60" r="39" fill="#8b877d"/><circle cx="60" cy="60" r="35.500" fill="#2a2723"/><g class="cap"><circle cx="60" cy="59" r="33.500" fill="url(#rb)"/><path d="M38 45C44 35 58 31 70 35" fill="none" stroke="#f3a48f" stroke-width="3.400" stroke-linecap="round" opacity=".55"/></g></svg>';
const CONCHO = (() => { let e = ''; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; e += `<circle cx="${(24 + Math.cos(a) * 19.5).toFixed(1)}" cy="${(24 + Math.sin(a) * 19.5).toFixed(1)}" r="4.300"/>`; } let q = ''; for (let i = 0; i < 8; i++) q += `<path d="M24 24C21 18 21.500 13 24 9.500C26.500 13 27 18 24 24" transform="rotate(${i * 45 + 3} 24 24)"/>`;
  return `<svg viewBox="0 0 48 48"><defs><linearGradient id="sv" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#efece3"/><stop offset=".48" stop-color="#a9a59a"/><stop offset=".62" stop-color="#7a766c"/><stop offset="1" stop-color="#cfcbbf"/></linearGradient></defs><g fill="url(#sv)" stroke="#35312b" stroke-width="1.200">${e}<circle cx="24" cy="24" r="19"/></g><g fill="none" stroke="#4a463e" stroke-width="1.100">${q}<circle cx="24" cy="24" r="16"/></g><circle cx="24" cy="24" r="3.200" fill="#5b564c" stroke="#2f2b25"/></svg>`; })();
const RING = (() => { let s = ''; const n = 46; for (let i = 0; i < n; i++) for (const r of [40.5, 53.5]) { const a = i / n * 6.2832, b = a + .085; s += `<path d="M${(60 + Math.cos(a) * r).toFixed(1)} ${(60 + Math.sin(a) * r).toFixed(1)}L${(60 + Math.cos(b) * r).toFixed(1)} ${(60 + Math.sin(b) * r).toFixed(1)}"/>`; } return `<svg viewBox="0 0 120 120"><g fill="none" stroke="#e6d3a8" stroke-width="1.500" stroke-linecap="round">${s}</g></svg>`; })();
// a red pencil, going round the word a little more than once
const pencil = "url(\"data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 50" preserveAspectRatio="none"><path d="M22 9C50 1.500 98 2.500 112 16C122 31 92 46 56 46.500C24 47 3 39 5 24C7 11 34 4.500 66 5.500C84 6 101 9 109 14" fill="none" stroke="#a5281d" stroke-width="2.600" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".9"/></svg>') + "\")";
export const CSS = `
  :root{--ink:#1d1815;--red:#9c2018;--cream:#efe5cd}
  canvas,#hud,#hud *{touch-action:none;-webkit-touch-callout:none}
  .ov:not(.show),.ov:not(.show) *,#overCard:not(.show),#overCard:not(.show) *,#sheet:not(.show),#sheet:not(.show) *{pointer-events:none !important}
  html,body{margin:0;overflow:hidden;background:#17110c;overscroll-behavior:none;font-family:Gothic,'Arial Narrow',Impact,sans-serif;-webkit-user-select:none;user-select:none;touch-action:none;-webkit-tap-highlight-color:transparent}
  #hud{position:fixed;inset:0;pointer-events:none;color:var(--cream)}
  .disp{font-family:Gothic,'Arial Narrow',Impact,sans-serif;font-weight:400}
  .slab{font-family:Ultra,'Rockwell Extra Bold',Georgia,serif;font-weight:400}
  /* paper: anything printed */
  .pp{position:relative;color:var(--ink);filter:drop-shadow(0 1px 0 rgba(60,40,20,.55)) drop-shadow(1px 3px 2px rgba(0,0,0,.42)) drop-shadow(3px 9px 9px rgba(0,0,0,.30))}
  .pp::before{content:'';position:absolute;inset:0;background:url(${PAPER}) 0 0/384px,var(--cream);background-blend-mode:multiply;clip-path:var(--cut);z-index:0}
  .pp.r::before{background-color:#a5281d;background-blend-mode:multiply}
  .pp>*{position:relative;z-index:1}
  .pr{-webkit-mask:url(${INK}) 0 0/230px;mask:url(${INK}) 0 0/230px}
  /* words over the picture: poster letters with a cut-paper edge, readable on dirt, grass or sky */
  .loud,#cue{font-family:Ultra,Georgia,serif;color:var(--cream);-webkit-text-stroke:.17em var(--ink);paint-order:stroke fill;filter:drop-shadow(.05em .08em 0 rgba(20,12,8,.55))}
  .say{color:var(--cream);-webkit-text-stroke:3.5px var(--ink);paint-order:stroke fill}
  #topbar{position:absolute;top:calc(7px + env(safe-area-inset-top));left:0;right:0;display:flex;justify-content:center;pointer-events:none}
  #clock{position:relative;min-width:104px;padding:5px 20px 5px;text-align:center;background:linear-gradient(rgba(16,24,18,.72),rgba(16,24,18,.72)),url(${BOARD}) 0 0/190px;clip-path:polygon(0 2px,34% 0,71% 1.5px,100% 0,99.2% 52%,100% 100%,62% 98.5%,27% 100%,.6% 98.5%)}
  #clock::before,#clock::after{content:'';position:absolute;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:#a7a296;box-shadow:0 1px 1px #000,inset 0 -1px 1px #444}
  #clock::before{left:7px}#clock::after{right:7px}
  #time{font-size:35px;line-height:1.02;color:#f3ead4;font-variant-numeric:tabular-nums}
  #gearChip{display:none;font-size:16px;line-height:1.05;color:#d9b98a}
  #gearChip.show{display:block}
  #best{position:absolute;top:calc(13px + env(safe-area-inset-top));left:calc(13px + env(safe-area-inset-left));font-size:18px;line-height:1.05;max-width:27vw}
  #gearBtn{position:absolute;top:calc(8px + env(safe-area-inset-top));right:calc(9px + env(safe-area-inset-right));min-width:66px;height:46px;transform:rotate(1.4deg);pointer-events:auto;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:20px;color:#f0dfb6;filter:drop-shadow(1px 3px 2px rgba(0,0,0,.45));transition:transform .15s}
  #gearBtn::before,#sheetClose::before{content:'';position:absolute;inset:0;background:url(${LEATHER}) 0 0/170px;border-radius:7px 9px 8px 6px/8px 6px 9px 7px;z-index:-1}
  #gearBtn::after,#sheetClose::after{content:'';position:absolute;inset:4.5px;border:1.5px dashed #d9bd84;border-radius:5px 6px 5px 4px;z-index:-1}
  #gearBtn:active{transform:scale(.94) rotate(1.4deg)}
  #puck{position:absolute;bottom:calc(18px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:120px;height:120px;filter:drop-shadow(1px 4px 3px rgba(0,0,0,.45))}
  #puck::before{content:'';position:absolute;inset:0;border-radius:50%;background:url(${LEATHER}) 0 0/170px;-webkit-mask:radial-gradient(circle,transparent 36px,#000 37px);mask:radial-gradient(circle,transparent 36px,#000 37px)}
  #puck::after{content:'';position:absolute;inset:24px;border-radius:50%;background:rgba(18,12,8,.34);z-index:-1}
  #puck>svg{position:absolute;inset:0}
  #dot{position:absolute;left:50%;top:50%;width:42px;height:42px;margin:-21px;filter:drop-shadow(1px 3px 2px rgba(0,0,0,.6))}
  #cue{position:absolute;top:19%;left:0;right:0;text-align:center;font-size:min(8.200vw,50px);line-height:1;opacity:0;transform:scale(.86);transition:opacity .12s,transform .12s}
  #cue.show{opacity:1;transform:scale(1)}
  #cue.show.dU{animation:nU .55s ease-in-out infinite alternate}#cue.show.dD{animation:nD .55s ease-in-out infinite alternate}
  #cue.show.dL{animation:nL .55s ease-in-out infinite alternate}#cue.show.dR{animation:nR .55s ease-in-out infinite alternate}
  #cue.good{color:#d3e3a4}#cue.bad{color:#eea58d}
  @keyframes nU{to{transform:translateY(-9px)}}@keyframes nD{to{transform:translateY(9px)}}
  @keyframes nL{to{transform:translateX(-11px)}}@keyframes nR{to{transform:translateX(11px)}}
  #cueA{display:none;width:1.05em;height:1.05em;margin-right:.12em;vertical-align:-.16em;overflow:visible}
  #cueA path{fill:currentColor;stroke:var(--ink);stroke-width:7;stroke-linejoin:round;paint-order:stroke}#cueA .dry{stroke:rgba(29,24,21,.35);stroke-width:1.100;fill:none}
  #cue.dU #cueA,#cue.dD #cueA,#cue.dL #cueA,#cue.dR #cueA{display:inline-block}
  #cue.dU #cueA{transform:rotate(178deg)}#cue.dD #cueA{transform:rotate(-2deg)}#cue.dL #cueA{transform:rotate(88deg)}#cue.dR #cueA{transform:rotate(-92deg)}
  #trickCue{position:absolute;top:calc(12% + env(safe-area-inset-top));left:0;right:0;text-align:center;opacity:0;transition:opacity .2s;pointer-events:none}
  #trickCue span{display:inline-block;padding:7px 18px 6px;font-size:min(6.500vw,27px);transform:rotate(-1.300deg)}
  #trickCue.show{opacity:1}
  #banner{position:absolute;top:33%;left:0;right:0;text-align:center;font-size:min(13vw,88px);line-height:1;opacity:0;transform:scale(.86) rotate(-1.200deg);transition:opacity .2s,transform .25s cubic-bezier(.2,1.500,.4,1)}
  #banner.show{opacity:1;transform:scale(1) rotate(-1.200deg)}
  #dot.hot{filter:drop-shadow(1px 3px 2px rgba(0,0,0,.6)) sepia(1) saturate(5) hue-rotate(-32deg) brightness(.82)}
  #sub{position:absolute;top:66%;left:0;right:0;text-align:center;font-size:24px;line-height:1.1;opacity:0;transition:opacity .3s,transform .16s}
  #sub.show{opacity:1}#sub.pop{transform:scale(1.14)}
  /* thrown: the words go up top and the card to the side, so nothing covers the rider */
  .thrown #banner{top:calc(env(safe-area-inset-top) + 70px);font-size:min(12vw,64px)} .thrown #sub{top:calc(env(safe-area-inset-top) + 80px + min(14vw,76px))}
  @media (max-width:374px) and (orientation:portrait){#menu .segRow#whoRow{gap:12px 0}#menu #whoRow .whoArr{width:66px}#menu #whoRow .hand{width:62px}#menu #whoRow #whoName{width:164px}}
  @media (orientation:landscape){.thrown #banner,.thrown #sub{right:min(400px,46vw)} .thrown #overCard{left:auto;right:calc(22px + env(safe-area-inset-right));transform:translate(0,130%)} .thrown #overCard.show{transform:translate(0,0) rotate(-.6deg)}}
  #tip{position:absolute;bottom:calc(148px + env(safe-area-inset-bottom));left:0;right:0;text-align:center;font-size:19px;opacity:.92}
  .ov{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;opacity:0;pointer-events:none;transition:opacity .3s}
  .ov.show{opacity:1;pointer-events:auto}
  /* the show poster */
  #poster{width:min(84vw,344px);padding:15px 17px 25px;box-sizing:border-box;text-align:center;transform:rotate(-.7deg);transition:opacity .25s,transform .3s}
  #poster .top{display:flex;align-items:center;justify-content:center;gap:12px}
  #brandMark{height:min(8.200vh,64px);display:block}
  .rule{height:7px;margin:7px 0 6px;border-top:3.500px solid var(--ink);border-bottom:1.200px solid var(--ink);box-sizing:border-box}
  #logo,#logoSub{display:block;white-space:nowrap;line-height:.80;transform-origin:50% 0}
  #logo{color:var(--red)}
  #logoSub{margin-top:.11em}
  .staple{position:absolute !important;width:17px;height:3.500px;border-radius:2px;background:linear-gradient(#e4e1d8,#7f7a70);box-shadow:0 1.500px 1px rgba(0,0,0,.5)}
  #pickZone{position:relative;display:flex;align-items:center;justify-content:center;width:100%;min-height:104px;margin:-13px 0 calc(20px + env(safe-area-inset-bottom))}
  /* admission tickets */
  .tk{display:flex;align-items:center;justify-content:center;box-sizing:border-box;cursor:pointer;pointer-events:auto;text-align:center;line-height:1;touch-action:manipulation;transition:transform .12s}
  .tk::after{content:'';position:absolute;inset:6px 13px;border:1.500px solid currentColor;opacity:.75;z-index:1}
  .tk.r{color:#f4e8cd}
  #playBtn{width:min(74vw,300px);height:82px;font-size:min(8vw,32px);transform:rotate(1deg)}
  #menu .segRow.pick{display:none;gap:min(12px,3vw);margin:0;max-width:96vw;align-items:center}
  #menu .segRow.pick.cur{display:flex;animation:pickIn .26s cubic-bezier(.3,1.400,.5,1)}
  #menu .segRow.pick .tk{width:min(45vw,178px);height:92px;font-size:min(6.200vw,24px);padding:0 20px}
  #menu .segRow.pick .tk:first-child{transform:rotate(-1.200deg)}
  #menu .segRow.pick .tk:last-child{transform:rotate(.9deg)}
  .tk.on::before{filter:brightness(.90)}
  .tk .hole{display:none;position:absolute;right:17px;top:11px;width:12px;height:12px;border-radius:50%;background:#1a120c;box-shadow:inset 1px 2px 2px #000,0 1px 0 rgba(255,255,255,.4)}
  .tk.on .hole{display:block}
  @keyframes pickIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
  /* the rider's number, pinned on */
  #menu .segRow#whoRow{flex-wrap:wrap;justify-content:center;gap:12px 4px;max-width:min(96vw,420px)}
  .whoArr{width:76px;height:76px;display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;touch-action:manipulation}
  .hand{width:74px;overflow:visible;filter:drop-shadow(1px 3px 2px rgba(0,0,0,.5));transition:transform .12s}.hand.l{transform:scaleX(-1)}
  .whoArr:active .hand{transform:translateX(5px)}.whoArr:active .hand.l{transform:scaleX(-1) translateX(5px)}
  #whoName{width:min(50vw,206px);height:112px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:.92;transform:rotate(-.8deg)}
  #whoName b{font-weight:400;white-space:nowrap}
  .pin{position:absolute !important;width:27px;overflow:visible}
  #menu .segRow.pick #whoPick{width:min(52vw,210px);height:66px;transform:rotate(.7deg)}
  #whoDots{position:absolute;left:0;right:0;top:-24px;display:none;justify-content:center;gap:13px}
  #whoDots i{width:11px;height:11px;border-radius:50%;background:#8d887c;box-shadow:inset 0 -2px 2px #3d3931,0 2px 1px rgba(0,0,0,.6)}
  #whoDots i.on{background:#c23a2b;box-shadow:inset 0 -2px 2px #5b100b,0 2px 1px rgba(0,0,0,.6)}
  #whoDots.wait i{animation:dotW 1.100s ease-in-out infinite alternate}#whoDots.wait i:nth-child(2){animation-delay:.18s}#whoDots.wait i:nth-child(3){animation-delay:.36s}
  @keyframes dotW{to{transform:translateY(-6px)}}
  #menu.whoStep #whoDots{display:flex}
  #menu.whoStep #poster{position:absolute;opacity:0}
  #menu.whoStep #pickZone{margin-top:0}
  #count{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;font-size:min(38vw,230px);opacity:0;-webkit-text-stroke:.10em var(--ink)}
  #count.pop{animation:cpop .62s ease-out}
  @keyframes cpop{0%{opacity:0;transform:scale(1.350)}18%{opacity:1;transform:scale(1)}80%{opacity:1}100%{opacity:0;transform:scale(.95)}}
  /* the judge's sheet */
  #overCard{position:absolute;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translate(-50%,130%);width:min(88vw,348px);box-sizing:border-box;padding:17px 19px 17px;pointer-events:auto;transition:transform .35s cubic-bezier(.2,1.300,.4,1)}
  #overCard.show{transform:translate(-50%,0) rotate(-.6deg)}
  #overCard .ln{display:flex;align-items:flex-end;justify-content:space-between;border-bottom:1.500px solid var(--ink);padding:0 1px 5px}
  #ovLbl{font-size:23px;line-height:1.05;max-width:55%}
  #ovTime{font-size:52px;line-height:.84}
  #ovStamp{position:absolute;left:50%;top:-17px;margin-left:-58px;padding:5px 11px 4px;border:3px solid #a5281d;background:#e5d9b8;color:#a5281d;font-size:19px;line-height:1;transform:rotate(-5deg);display:none}
  #ovStamp.show{display:block}
  #againBtn{width:100%;height:74px;font-size:27px;margin:14px 0 6px;transform:rotate(.4deg);filter:none}
  .segRow{display:flex;gap:4px;pointer-events:auto}
  .seg:not(.tk){position:relative;min-height:46px;box-sizing:border-box;padding:11px 15px 9px;font-size:25px;line-height:1;color:#5d5146;cursor:pointer;transition:transform .15s;text-align:center;white-space:nowrap}
  .seg.on:not(.tk){color:var(--ink)}
  .seg.on:not(.tk)::before{content:'';position:absolute;inset:-1px 0 1px;background:${pencil} center/100% 100% no-repeat}
  #overCard .seg:not(.tk){color:var(--ink);text-decoration:underline;text-decoration-thickness:1.500px;text-underline-offset:4px}
  .seg:active{transform:scale(.96)}
  /* settings: an entry form, the choice ringed in red pencil */
  #sheet{position:absolute;left:50%;bottom:-6px;transform:translate(-50%,108%);width:min(95vw,400px);box-sizing:border-box;padding:19px 19px calc(24px + env(safe-area-inset-bottom));pointer-events:auto;transition:transform .32s cubic-bezier(.2,1.100,.4,1)}
  #sheet.show{transform:translate(-50%,0)}
  #sheet .fr{display:flex;align-items:center;border-bottom:1.200px solid rgba(29,24,21,.55);min-height:56px}
  .shLbl{width:64px;font-size:19px;color:#6f3a2c}
  #sheet h3{margin:0 0 3px;font:400 27px/1 Ultra,Georgia,serif}
  #sheetClose{position:absolute !important;z-index:2 !important;top:11px;right:13px;min-width:70px;height:46px;display:flex;align-items:center;justify-content:center;font-size:20px;color:#f0dfb6;cursor:pointer;transform:rotate(-1deg)}
  /* the bull man's push button */
  #buckBtn{position:absolute;bottom:calc(24px + env(safe-area-inset-bottom));right:calc(14px + env(safe-area-inset-right));width:116px;height:116px;display:none;align-items:center;justify-content:center;font-size:27px;color:#fbeedd;pointer-events:auto;cursor:pointer;filter:drop-shadow(2px 5px 4px rgba(0,0,0,.5));transform:rotate(-1.200deg);touch-action:none}
  #buckBtn svg{position:absolute;inset:0}#buckBtn span{position:relative;-webkit-text-stroke:3px #4a0d09;paint-order:stroke fill}
  #buckBtn .cap,#buckBtn span{transition:transform .07s}
  #buckBtn .cap{transform-origin:60px 60px}
  #buckBtn.pressed .cap,#buckBtn:active .cap{transform:translateY(2px) scale(.93)}
  #buckBtn.hot{animation:ready .6s ease-in-out infinite alternate}
  /* a trick earns a ribbon: white for third, red for second, blue for first */
  #trickBtn{position:absolute;bottom:calc(150px + env(safe-area-inset-bottom));right:calc(6px + env(safe-area-inset-right));width:122px;height:152px;display:none;pointer-events:auto;cursor:pointer;touch-action:none;filter:drop-shadow(2px 6px 5px rgba(0,0,0,.45));font-size:21px;color:var(--ink)}
  #trickBtn>svg{position:absolute;inset:0;width:100%;overflow:visible}
  #trickBtn>span{position:absolute;left:0;right:0;top:57px;transform:translateY(-50%);text-align:center;line-height:.9}
  #trickBtn .hi{fill:#f1ebdd}#trickBtn .lo{fill:#cfc6b2}#trickBtn .tail{fill:#e3dbc8}#trickBtn .t2{fill:#d3cab6}#trickBtn .rim{fill:#8a6a2a}#trickBtn .face{fill:#f0e6cf}
  #trickBtn.t2 .hi{fill:#b32a20}#trickBtn.t2 .lo{fill:#7f170f}#trickBtn.t2 .tail{fill:#9a2018}#trickBtn.t2 .tail.t2{fill:#7f170f}
  #trickBtn.t3 .hi{fill:#2a4f8a}#trickBtn.t3 .lo{fill:#16305a}#trickBtn.t3 .tail{fill:#1f3f73}#trickBtn.t3 .tail.t2{fill:#16305a}
  #trickBtn.show{display:block;animation:ready .6s ease-in-out infinite alternate}
  #trickBtn.pressed{animation:none;transform:scale(.9)}
  @keyframes ready{from{transform:rotate(-1.200deg) scale(1)}to{transform:rotate(1deg) scale(1.070)}}
  .barLbl{font-size:20px;line-height:1}
  #meters{position:absolute;bottom:calc(30px + env(safe-area-inset-bottom));left:calc(15px + env(safe-area-inset-left));width:min(200px,46vw)}
  #gripWrap{height:21px;margin-top:4px;display:none}#grip{height:100%;background:url(${STRIP}) 0 50%/auto 100% repeat-x;filter:drop-shadow(1px 3px 1px rgba(0,0,0,.5))}
  #stamWrap{height:9px;margin-top:8px;display:none;background:rgba(20,12,8,.45);border-radius:3px}#stam{height:100%;border-radius:3px;background:url(${LEATHER}) 0 0/90px;background-color:#c06a3a;background-blend-mode:screen}
  .pressed{transition:transform .06s ease-out !important}
  #playBtn.pressed{transform:translateY(3px) scale(.97) rotate(1deg)}
  #againBtn.pressed{transform:translateY(3px) scale(.98) rotate(.4deg)}
  .seg.pressed{transform:scale(.95) translateY(2px) !important}
  #gearBtn.pressed,#sheetClose.pressed{transform:scale(.92) rotate(1deg)}
  .springback{transition:transform .4s cubic-bezier(.3,1.700,.45,1) !important}
  /* sideways: the poster stands at the left and the ride has the rest */
  @media (orientation:landscape){
    .ov{align-items:flex-start;padding-left:calc(26px + env(safe-area-inset-left))}
    #pickZone{width:auto;min-width:min(84vw,344px)}
    #menu.whoStep{align-items:center;padding-left:0}
  }
  @media (max-height:520px){
    #poster{width:270px;padding:9px 14px 20px}#brandMark{height:36px}.rule{margin:4px 0;height:6px}
    #pickZone{min-height:66px;margin:-12px 0 calc(9px + env(safe-area-inset-bottom));min-width:270px}
    #playBtn{height:62px;width:236px;font-size:25px}
    #menu .segRow.pick .tk{height:66px;width:158px;font-size:20px}
    #whoName{height:78px;width:176px}#menu .segRow.pick #whoPick{height:54px;width:150px}
    #menu .segRow#whoRow{max-width:none;flex-wrap:nowrap}
    #puck{transform:translateX(-50%) scale(.84);transform-origin:50% 100%;bottom:calc(8px + env(safe-area-inset-bottom))}
    #tip{bottom:calc(112px + env(safe-area-inset-bottom))}
    #trickBtn{bottom:calc(96px + env(safe-area-inset-bottom));transform-origin:100% 100%;width:104px;height:130px}
    #sheet{width:min(96vw,560px);padding:12px 18px 14px}#sheet .fr{min-height:48px}#sheet h3{font-size:21px}
    #sheet .two{display:grid;grid-template-columns:1fr 1fr;column-gap:20px}
    .shLbl{width:52px}.seg:not(.tk){font-size:21px;padding:10px 9px 8px}
  }`;
const tk = (id, txt, cls = '', d = '') => `<div ${id ? `id="${id}"` : ''} class="tk pp seg slab ${cls}" ${d}><span>${txt}</span><i class="hole"></i></div>`;
const row = (k, lbl, ...o) => `<div class="fr"><div class="shLbl">${lbl}</div><div class="segRow" data-k="${k}">${o.map(([v, t, on]) => `<div class="seg disp${on ? ' on' : ''}" data-v="${v}">${t}</div>`).join('')}</div></div>`;
export const HTML = `
  <div id="topbar"><div id="clock"><div id="time" class="disp">0.0s</div><div id="gearChip" class="disp">Gear 1</div></div></div>
  <div id="best" class="disp say"></div>
  <div id="gearBtn" class="disp" role="button">Pause</div>
  <div id="cue">${BRUSH}<span id="cueT"></span></div><div id="banner" class="loud">YEEHA!</div><div id="sub" class="say"></div>
  <div id="tip" class="say"></div>
  <div id="trickCue"><span class="pp slab" data-cut="3"><b class="pr" style="font-weight:400"></b></span></div>
  <div id="gripLbl" style="display:none"></div>
  <div id="meters"><div id="barLbl" class="disp say barLbl" style="display:none">Her grip</div><div id="gripWrap"><div id="grip"></div></div><div id="stamWrap"><div id="stam"></div></div></div>
  <div id="puck">${RING}<div id="dot">${CONCHO}</div></div>
  <div id="buckBtn" class="slab" role="button">${BUTTON}<span id="buckT">Buck</span></div>
  <div id="trickBtn" class="slab" role="button"></div>
  <div id="count" class="loud"></div>
  <div id="menu" class="ov show">
    <div style="flex:1"></div>
    <div id="poster" class="pp" data-cut="1"><i class="staple" style="left:20px;top:9px;transform:rotate(-7deg)"></i><i class="staple" style="right:23px;top:10px;transform:rotate(4deg)"></i><div class="top"><img id="brandMark" alt="LAYA" src="${LOGO}"></div><div class="rule"></div><div id="logo" class="slab pr">YEEHA</div><div id="logoSub" class="slab pr">RODEO</div></div>
    <div id="pickZone">
      ${tk('playBtn', 'Tap to ride', 'r').replace(' seg', '')}
      <div class="segRow pick" data-k="mode">${tk('', 'Ride', '', 'data-v="ride"')}${tk('', 'Be the beast', 'r', 'data-v="bull"')}</div>
      <div class="segRow pick" data-k="who" id="whoRow"><div id="whoPrev" class="whoArr" role="button" aria-label="Last rider">${HAND('l')}</div><div id="whoName" class="pp slab" data-cut="6">${[['left:9px;top:7px', -8], ['right:9px;top:8px', 6], ['left:10px;bottom:8px', 5], ['right:10px;bottom:7px', -6]].map(([s, a]) => PIN.replace('class="pin"', `class="pin" style="${s};transform:rotate(${a}deg)"`)).join('')}</div><div id="whoNext" class="whoArr" role="button" aria-label="Next rider">${HAND('rt')}</div>${tk('whoPick', 'Pick', 'r', 'data-v="pick"')}</div>
      <div id="whoDots"><i></i><i></i><i></i></div>
      <div class="segRow pick" data-k="stage">${tk('', 'Club', 'r', 'data-v="club"')}${tk('', 'Rodeo', '', 'data-v="rodeo"')}</div>
      <div class="segRow pick" data-k="look">${tk('', 'Outlaw', '', 'data-v="frazetta"')}${tk('', 'Neon', 'r', 'data-v="bayonetta"')}</div>
    </div>
  </div>
  <div id="overCard" class="pp" data-cut="4">
    <div class="ln"><div id="ovLbl" class="disp">This ride</div><div id="ovTime" class="slab pr">0.0s</div></div><div id="ovStamp" class="slab pr">Qualified</div>
    ${tk('againBtn', 'Ride again', 'r').replace(' seg', '')}
    <div style="display:flex"><div class="seg disp" id="ovMenu" style="flex:1">Menu</div><div class="seg disp" id="ovSwap" style="flex:1">Switch stage</div></div>
  </div>
  <div id="sheet" class="pp" data-cut="5">
    <div id="sheetClose" class="disp" role="button">Close</div><h3 class="pr">Entry form</h3>
    <div class="two">${row('mode', 'Mode', ['ride', 'Ride'], ['bull', 'Be the beast'])}${row('stage', 'Stage', ['club', 'Club'], ['rodeo', 'Rodeo'])}${row('look', 'Look', ['frazetta', 'Outlaw'], ['bayonetta', 'Neon'])}${row('snd', 'Sound', ['on', 'On', 1], ['off', 'Off'])}</div>
  </div>`;
export const NAMES = { laya: ['LAYA'], chad: ['CHAD'], theda: ['LATHEDA', 'NANA-BOOBOO'] };
// set type to the width of the paper, the way a printer would
const mc = document.createElement('canvas').getContext('2d'); export const fitted = (t, w, max = 999) => { mc.font = '100px Ultra'; return Math.min(max, w / mc.measureText(t).width * 100); };
export function trim(root = document) { root.querySelectorAll('.pp').forEach((e, i) => { const w = e.offsetWidth, h = e.offsetHeight; if (!w || !h || e.dataset.sz === w + 'x' + h) return; e.dataset.sz = w + 'x' + h; const t = e.classList.contains('tk'); e.style.setProperty('--cut', cut(+(e.dataset.cut || i + 11), w, h, t ? .5 : 1.2, t ? 8 : 0, t ? 6 : 0)); });
  const p = document.getElementById('poster'); if (p && p.offsetWidth) { const cs = getComputedStyle(p), w = p.clientWidth - parseFloat(cs.paddingLeft) * 2; for (const [id, t] of [['logo', 'YEEHA'], ['logoSub', 'RODEO']]) document.getElementById(id).style.fontSize = fitted(t, w) + 'px'; } }
export function nameTag(who) { const el = document.getElementById('whoName'); el.querySelectorAll('b').forEach(b => b.remove()); const w = Math.max(120, el.offsetWidth || 200) - 34, L = NAMES[who]; for (const t of L) { const b = document.createElement('b'); b.className = t === L[0] ? 'pr' : ''; b.textContent = t; b.style.fontSize = fitted(t, w, L.length > 1 ? 34 : 50) + 'px'; el.appendChild(b); } }
