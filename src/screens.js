// Everything flat on top of the game: the words, the boxes, the buttons. All of it is one hand: Permanent Marker, the closest face to LAYA's own brush logo.
import { LOGO } from './brand.js';
export const CSS = `
  :root{--gold:#ffd24a;--pink:#ff2a6a;--ink:rgba(13,9,17,.9)}
  canvas,#hud,#hud *{touch-action:none;-webkit-touch-callout:none}
  .ov:not(.show),.ov:not(.show) *,#overCard:not(.show),#overCard:not(.show) *,#sheet:not(.show),#sheet:not(.show) *{pointer-events:none !important}
  html,body{margin:0;overflow:hidden;background:#000;overscroll-behavior:none;font-family:'Marker','Segoe UI',system-ui,sans-serif;-webkit-user-select:none;user-select:none;touch-action:none}
  #hud{position:fixed;inset:0;pointer-events:none;color:#fff}
  .disp{font-family:'Marker','Arial Black',sans-serif;font-weight:400;letter-spacing:.03em}
  .pill{position:absolute;padding:7px 14px;border-radius:11px;background:var(--ink);font-weight:700;letter-spacing:.02em;font-size:14px}
  #topbar{contain:layout style;will-change:transform;position:absolute;top:calc(8px + env(safe-area-inset-top));left:0;right:0;text-align:center;pointer-events:none}
  #time{font-size:30px;line-height:1;text-shadow:0 2px 10px rgba(0,0,0,.7)}
  #under{margin-top:3px;line-height:1.2} #clock{font-size:15px;text-shadow:0 1px 5px rgba(0,0,0,.85)}
  #gearChip{display:none;margin-left:9px;font-size:13px;letter-spacing:.02em;color:var(--gold);opacity:0;transition:opacity .3s;text-shadow:0 0 6px #0b0610,0 0 3px #0b0610,0 1px 2px #0b0610}
  #gearChip.show{display:inline;opacity:.95}
  #best{position:absolute;top:calc(12px + env(safe-area-inset-top));left:calc(12px + env(safe-area-inset-left));font-size:12px;color:var(--gold)}
  #gearBtn{position:absolute;top:calc(10px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));width:44px;height:44px;border-radius:52% 48% 47% 53%/50% 54% 46% 50%;transform:rotate(2deg);
    background:var(--ink);border:1px solid rgba(255,255,255,.25);pointer-events:auto;cursor:pointer;
    display:flex;align-items:center;justify-content:center;font-size:20px;transition:transform .15s}
  #gearBtn:active{transform:scale(.92)}
  @media (orientation:landscape) and (max-height:560px){.thrown #sub{top:calc(env(safe-area-inset-top) + 128px)!important}}
  #trickCue{position:absolute;top:calc(11% + env(safe-area-inset-top));left:0;right:0;text-align:center;font-size:min(6vw,26px);color:#2a0714;pointer-events:none;opacity:0;transition:opacity .2s}
  #trickCue span{display:inline-block;padding:6px 16px 7px;background:#ffb937;border:3px solid #2a0714;border-radius:18px 7px 16px 6px/7px 15px 6px 17px;box-shadow:4px 4px 0 rgba(0,0,0,.5);transform:rotate(-2deg)}
  #trickCue.show{opacity:1}#trickCue.show span{animation:trickP 1s ease-in-out infinite alternate}
  @keyframes trickP{from{transform:rotate(-2deg) scale(1)}to{transform:rotate(-1deg) scale(1.08)}}
  #banner{position:absolute;top:33%;left:0;right:0;text-align:center;font-family:'Marker','Arial Black',sans-serif;font-size:min(13vw,88px);
    color:var(--gold);text-shadow:0 0 22px rgba(255,80,160,.9),0 5px 0 #7a1030;opacity:0;transform:scale(.7) rotate(-1.4deg);transition:all .22s cubic-bezier(.2,1.6,.4,1)}
  #banner.show{opacity:1;transform:scale(1) rotate(-1.4deg)}
  #sub{position:absolute;top:56%;left:0;right:0;text-align:center;font-size:17px;font-weight:700;opacity:0;transition:opacity .3s;text-shadow:0 1px 6px rgba(0,0,0,.8)}
  #sub.show{opacity:.95}
  .shout #banner{top:auto;bottom:calc(74px + env(safe-area-inset-bottom));line-height:.98}
  .shout #banner.show{animation:shout .42s cubic-bezier(.2,1.5,.4,1)}
  @keyframes shout{from{opacity:0;transform:scale(1.5) rotate(3deg)}to{opacity:1;transform:scale(1) rotate(-1.4deg)}}
  .shout #sub{top:auto;bottom:calc(30px + env(safe-area-inset-bottom));font-size:min(7vw,30px);color:#fff}
  .shout #tip{visibility:hidden!important}
  .bLbl{position:absolute;left:calc(18px + env(safe-area-inset-left));font-size:11px;letter-spacing:.02em;color:#ffb7cd;display:none}   /* the bars themselves are drawn in the picture (over.js) */
  .shout.up #banner{bottom:auto;top:12%} .shout.up #sub{bottom:auto;top:calc(12% + min(24vw,12vh) + 6px)} .shout.up #tip{visibility:inherit!important}
  @media (orientation:landscape){.shout.up #sub{top:calc(12% + 20vh + 4px)} .shout.up #banner,.shout.up #sub{left:env(safe-area-inset-left);right:52%}}
  /* as the beast the marks and the bars are at the bottom, so what you just did is said in one line under the clock, over the rider's head and never across the face. Sideways it goes to the left */
  .beast:not(.thrown) #banner{top:calc(env(safe-area-inset-top) + 56px)}
  @media (orientation:landscape){.beast:not(.thrown) #banner{top:calc(env(safe-area-inset-top) + 40px);left:env(safe-area-inset-left);right:54%;font-size:min(6vw,54px)!important}}
  /* thrown: the words go up top and the card to the side, so nothing covers the rider */
  .thrown #banner{top:calc(env(safe-area-inset-top) + 58px);font-size:min(12vw,64px)} .thrown #sub{top:calc(env(safe-area-inset-top) + 66px + min(14vw,76px))}
  @media (orientation:landscape){.thrown #banner,.thrown #sub{right:min(400px,46vw)} .thrown #overCard{left:auto;right:calc(22px + env(safe-area-inset-right));width:min(38vw,360px);transform:translate(0,130%)} .thrown #overCard.show{transform:translate(0,0) rotate(-.6deg)}}
  #say{position:absolute;left:0;right:0;bottom:calc(86px + env(safe-area-inset-bottom));padding:0 5vw;text-align:center;font-family:'Marker','Arial Black',sans-serif;font-size:min(6.9vw,40px);line-height:1.18;color:#fff;text-shadow:0 0 16px #0b0610,0 0 6px #0b0610,0 3px 0 #58102a;opacity:0;transform:translateY(14px);transition:opacity .18s,transform .3s cubic-bezier(.2,1.3,.4,1);text-wrap:balance}
  #say.show{opacity:1;transform:none}
  #say b{display:table;margin:0 auto 8px;padding:3px 13px 4px;font-weight:400;font-size:.62em;background:#d61f2c;color:#fff;border-radius:7px 5px 8px 4px;transform:rotate(-1.6deg);text-shadow:none}
  #say.show~#tip{visibility:hidden!important}
  #tip{position:absolute;bottom:calc(30px + env(safe-area-inset-bottom));left:0;right:0;text-align:center;font-size:12.5px;opacity:.6;transition:opacity .5s}
  @media (orientation:landscape) and (max-height:560px){#tip{left:46%}}
  .thrown #buckBtn,.thrown .bLbl{visibility:hidden}
  .beast #tip{left:calc(18px + env(safe-area-inset-left));right:128px;bottom:calc(24px + env(safe-area-inset-bottom));text-align:left}   /* the lean words have the left side */
  @media (max-width:360px) and (orientation:portrait){.beast #tip{font-size:10px;line-height:1.25;bottom:calc(10px + env(safe-area-inset-bottom))}}   /* the smallest phones: two short lines under the bars, not across them */
  /* ----- overlays ----- */
  .ov{position:absolute;inset:0;pointer-events:auto;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;
    background:linear-gradient(180deg,rgba(8,4,14,0) 30%,rgba(8,4,14,.5) 74%,rgba(8,4,14,.88) 100%);opacity:0;pointer-events:none;transition:opacity .3s}
  .ov.show{opacity:1;pointer-events:auto}
  #logo{font-size:min(19vw,118px);color:var(--gold);line-height:.95;text-align:center;transform:rotate(-2deg);
    text-shadow:0 0 14px rgba(255,210,74,.5),0 0 44px rgba(255,42,106,.75),0 6px 0 #6a0e2c}
  #logoSub{display:block;font-size:.42em;line-height:1.05;letter-spacing:.06em;margin-top:.04em;transform:rotate(1.2deg)}
  #pickZone{position:relative;display:flex;align-items:center;justify-content:center;width:100%;min-height:118px;margin:22px 0 calc(26px + env(safe-area-inset-bottom))}
  #pickZone #playBtn{margin:0}
  #menu .segRow.pick{display:none;gap:min(14px,3vw);margin:0;max-width:96vw}
  #menu .segRow.pick.cur{display:flex;animation:pickIn .26s cubic-bezier(.3,1.6,.5,1)}
  #whoRow{align-items:center}
  /* the rider's name, in the same marker as YEEHA, where the title was */
  #whoName{position:absolute;left:0;right:0;bottom:100%;text-align:center;color:var(--gold);line-height:.95;opacity:0;pointer-events:none;transform:rotate(-2deg);transition:opacity .25s;text-shadow:0 0 14px rgba(255,210,74,.5),0 0 44px rgba(255,42,106,.75),0 .07em 0 #6a0e2c}
  #whoName i{display:block;font-style:normal;margin-top:.06em;transform:rotate(1.2deg)}
  #menu.whoStep #whoName{opacity:1}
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
  .counting #sub{top:calc(50% + min(24vw,96px))}
  #count.pop{animation:cpop .62s ease-out}
  @keyframes cpop{0%{opacity:0;transform:scale(1.7)}18%{opacity:1;transform:scale(1)}80%{opacity:1}100%{opacity:0;transform:scale(.9)}}
  #overCard{position:absolute;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translate(-50%,130%);width:min(86vw,360px);
    background:var(--ink);border:2px solid rgba(245,233,208,.3);border-radius:17px 8px 15px 9px/9px 16px 8px 18px;padding:18px 18px 16px;text-align:center;
    pointer-events:auto;transition:transform .35s cubic-bezier(.2,1.4,.4,1)}
  #overCard.show{transform:translate(-50%,0) rotate(-.6deg)}
  #ovTime{font-size:42px;color:var(--gold);line-height:1}
  #ovLbl{font-size:12px;letter-spacing:.02em;opacity:.75;margin:3px 0 12px}
  #tally{display:none;margin:-3px auto 13px;max-width:250px;font-size:15px;line-height:1.5} #tally.on{display:block} #tally div{display:flex;justify-content:space-between} #tally span+span{color:var(--gold)}
  @media (orientation:landscape) and (max-height:400px){#overCard{padding:10px 16px 11px;bottom:calc(8px + env(safe-area-inset-bottom))} #ovTime{font-size:34px} #ovLbl{margin:1px 0 6px} #tally{font-size:13.5px;line-height:1.35;margin:0 auto 8px} #againBtn{padding:10px 0}}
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
  #buckBtn.hot{border-color:#7dff9a}
  #trickBtn{position:absolute;bottom:calc(158px + env(safe-area-inset-bottom));right:calc(16px + env(safe-area-inset-right));min-width:98px;height:98px;padding:0 10px;display:none;align-items:center;justify-content:center;text-align:center;line-height:1;
    font-size:19px;color:transparent;pointer-events:auto;cursor:pointer;border:3.5px solid transparent;border-radius:50%;touch-action:none}   /* only the place to tap: its face is drawn in the picture (over.js) */
  #trickBtn.show{display:flex}
  #trickBtn.t4{box-sizing:border-box;width:164px;height:126px;border-radius:18px;bottom:calc(214px + env(safe-area-inset-bottom));right:calc(12px + env(safe-area-inset-right))}   /* the signature move is a lit sign, nothing like the round trick buttons */
  @media (orientation:landscape){#trickBtn.t4{bottom:calc(120px + env(safe-area-inset-bottom))}}
  @media (orientation:portrait) and (max-height:639px){#trickBtn.t4{width:138px;height:108px;bottom:calc(150px + env(safe-area-inset-bottom));right:calc(9px + env(safe-area-inset-right))}}
  #buckBtn::after{content:'';position:absolute;inset:-3px;border-radius:inherit;opacity:0;will-change:opacity;pointer-events:none;box-shadow:0 0 34px rgba(125,255,154,.95)}#buckBtn.hot::after{opacity:1}
  #buckBtn.whip{border-color:#ff2a6a;box-shadow:0 5px 0 #9a5a10,0 0 26px rgba(255,42,106,.75)}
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
  }`;
export const HTML = `
  <div id="topbar"><div id="time" class="disp">0</div><div id="under"><span id="clock" class="disp"></span><span id="gearChip" class="disp">POINTS x1</span></div></div>
  <div id="best" class="disp"></div>
  <div id="gearBtn"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.4 7.3c5-.6 10 .3 15.200-.2M4.100 12.400c5.300.3 10.400-.6 15.700 0M4.800 17.300c4.800-.5 9.600.3 14.500-.4"/></svg></div>
  <div id="banner" class="disp">YEEHA!</div><div id="sub"></div>
  <div id="say" role="status"></div>
  <div id="tip"></div>
  <div id="trickCue" class="disp"><span></span></div>
  <div id="gripLbl" style="display:none"></div>
  <div id="barLbl" class="disp bLbl" style="bottom:calc(105px + env(safe-area-inset-bottom))">HER GRIP</div>
  <div id="dizLbl" class="disp bLbl" style="bottom:calc(63px + env(safe-area-inset-bottom));color:#a9e9ff">DIZZY</div>
  <div id="buckBtn" class="disp">BUCK</div>
  <div id="trickBtn" class="disp">TRICK</div>
  <div id="count" class="disp"></div>
  <div id="menu" class="ov show">
    <div style="flex:1"></div>
    <img id="brandMark" alt="LAYA" src="${LOGO}" style="height:min(11vh,88px);filter:drop-shadow(0 0 18px rgba(255,30,50,.75))">
    <div id="logo" class="disp">YEEHA<span id="logoSub">RODEO</span></div>
    <div id="pickZone">
      <div id="whoName" class="disp"></div>
      <div id="playBtn" class="disp">TAP TO RIDE</div>
      <div class="segRow pick" data-k="mode"><div class="seg disp" data-v="ride">RIDE</div><div class="seg disp" data-v="bull">BE THE BEAST</div></div>
      <div class="segRow pick" data-k="who" id="whoRow"><div id="whoPrev" class="whoArr"><svg viewBox="0 0 24 24"><path d="M15.6 4.2 C13.1 6.9 10.4 9.5 7.7 12.4 C10.3 14.9 12.9 17.3 16.1 19.9"/></svg></div><div class="seg disp" data-v="pick" id="whoPick">PICK</div><div id="whoNext" class="whoArr"><svg viewBox="0 0 24 24"><path d="M8.6 4.1 C11.4 6.8 13.9 9.8 16.5 12.2 C14.1 14.7 11.2 17.5 8.1 20.0"/></svg></div></div>
      <div id="whoDots"><i></i><i></i><i></i></div>
      <div class="segRow pick" data-k="stage"><div class="seg disp" data-v="club">CLUB</div><div class="seg disp" data-v="rodeo">RODEO</div></div>
      <div class="segRow pick" data-k="look"><div class="seg disp" data-v="frazetta">OUTLAW</div><div class="seg disp" data-v="bayonetta">NEON</div></div>
    </div>
  </div>
  <div id="overCard">
    <div id="ovTime" class="disp">0</div><div id="ovLbl">YOUR SCORE</div>
    <div id="tally" class="disp"></div>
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
export const NAMES = { laya: ['LAYA'], chad: ['CHAD'], theda: ['LATHEDA', 'NANA-BOOBOO'] };
// the biggest size at which a word still fits the width it has
const mc = document.createElement('canvas').getContext('2d'); export const fitted = (t, w, max = 999) => { mc.font = '100px Marker'; return Math.min(max, w / (mc.measureText(t).width * 1.03) * 100); };
export function nameTag(who) { const el = document.getElementById('whoName'), [a, b] = NAMES[who], w = Math.min(innerWidth * .84, 560), s = fitted(a, w, innerHeight < 521 ? 46 : Math.min(innerWidth * .19, 92)); el.textContent = ''; const x = document.createElement('div'); x.textContent = a; x.style.fontSize = s + 'px'; el.appendChild(x); if (b) { const y = document.createElement('i'); y.textContent = b; y.style.fontSize = fitted(b, w, s * .62) + 'px'; el.appendChild(y); } }
