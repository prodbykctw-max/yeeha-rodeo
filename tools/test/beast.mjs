// PLAYWRIGHT=<folder> node tools/test/beast.mjs [rounds] : pretend players of different skill play as the bull and as the horse. Prints how long it takes each of them to throw the rider.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = await import(path.join(process.env.PLAYWRIGHT || '.', 'node_modules/playwright/index.mjs'));
const root = process.env.DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] }), N = +(process.argv[2] || 24);
// late: seconds after the beat they usually act. wob: how much that varies. wrong: how often they do the wrong move. asleep: how often they do nothing. spin: how much of the time between calls they hold a spin
const WHO = [['taps like mad', { mash: .16, wrong: 0 }], ['swipes like mad', { mash: .22, any: 1 }], ['first timer', { late: .26, wob: .22, wrong: .16, asleep: .12, spin: 0 }], ['getting it', { late: .14, wob: .15, wrong: .08, asleep: .04, spin: .4 }], ['good', { late: .06, wob: .10, wrong: .04, asleep: .01, spin: .7 }], ['very good', { late: .02, wob: .055, wrong: .01, asleep: 0, spin: .9 }]];
for (const stage of (process.env.STAGE || 'club,rodeo').split(',')) { const p = await b.newPage({ viewport: { width: 320, height: 560 } }); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(`http://localhost:${srv.address().port}/index.html?manual=1&lite=1&who=laya&stage=${stage}&look=bayonetta`); await p.waitForFunction('window.__ok', null, { timeout: 120000 });
  for (const [name, P] of WHO) { const r = await p.evaluate(([P, N]) => { const T = [], dt = 1 / 60, key = (k, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { key: k })), g = () => { let s = 0; for (let i = 0; i < 6; i++) s += Math.random(); return (s - 3) / .707; }, ALL = ['left', 'right', 'buck'], act = k => k === 'buck' ? __buck() : __jerk(k === 'left' ? -1 : 1); let hits = 0, calls = 0;
      for (let k = 0; k < N; k++) { __mode('bull'); __restart(); __setUi('play'); let t = 0, due = .5, plan = null, seen = 0, held = false; const spin = on => { if (on !== held) { held = on; key('ArrowRight', on); } };
        while (!__state().over && t < 150) { t += dt; const s = __state();
          if (P.mash) { due -= dt; if (due <= 0) { act(P.any ? ALL[(Math.random() * 3) | 0] : 'buck'); due = P.mash; } }
          else { if (s.call && s.call.n !== seen) { seen = s.call.n; calls++; const say = Math.random() < P.wrong ? ALL[(Math.random() * 3) | 0] : s.call.kind; plan = Math.random() < P.asleep ? null : { t: s.call.left + P.late + g() * P.wob, k: say }; }
            if (!s.call && !s.trick && P.spin && !held && Math.random() < P.spin * .12) spin(true); if (s.call && s.call.left < .45) spin(false);
            if (plan && (plan.t -= dt) <= 0) { act(plan.k); plan = null; }
            if (s.ready && !s.call && Math.random() < .06) __buck(); }
          __sim(1, dt); }
        spin(false); T.push(t); }
      T.sort((a, b) => a - b); const q = x => T[Math.floor(x * (T.length - 1))]; return { mid: q(.5), low: q(.1), high: q(.9), never: T.filter(t => t >= 149.9).length }; }, [P, P.mash ? Math.min(N, 2) : N]);
    console.log(stage.padEnd(6), name.padEnd(16), `throws the rider in ${r.mid.toFixed(1)}s (${r.low.toFixed(1)} to ${r.high.toFixed(1)})${r.never ? '   never: ' + r.never + ' of ' + N : ''}`); } await p.close(); }
await b.close(); srv.close(); process.exit(0);
