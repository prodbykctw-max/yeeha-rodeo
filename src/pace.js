// Keeps the game smooth on any device. If frames come too slowly, it gives up the costliest extras one step at a time,
// and takes a step back if it did not help (then the limit was somewhere else, like a phone in low power mode).
export function makePace(steps) {
  let at = 0, T = [], sum = 0, last = 0, hold = 0, wait = 0, before = 0, stop = false;
  return { get level() { return at; }, get ms() { return before; }, calm(n = 30) { hold = n; wait = 1500; T = []; sum = 0; last = 0; },
    tick(now) { if (stop) return; if (last) { const d = now - last; if (d < 5000) { if (hold > 0 && wait > 0) { hold--; wait -= d; } else { T.push(d); sum += d; } } } last = now; if (T.length < 50 && !(sum > 2500 && T.length >= 5)) return;
      const m = T.slice().sort((a, b) => a - b), mid = m[m.length >> 1], slow = m[(m.length * .8) | 0]; T = []; sum = 0; const bad = mid > 19.5 || slow > 27;
      if (at && this.trial) { this.trial = false; if (mid > before * .93 && before > 19.5) { if (++this.miss >= 2) { while (at) steps[--at][1](); stop = true; return; } } else this.miss = 0; }
      if (bad && at < steps.length) { before = mid; steps[at++][0](); this.trial = true; hold = 12; wait = 1500; } }, trial: false, miss: 0 };
}

// Frames never arrive perfectly on time, least of all inside another app. This hands out the time that went by in even slices: it follows the usual gap, and slowly makes up the difference.
export function makeEven() { let avg = 1 / 60, owed = 0; return gap => { if (!(gap > 0)) return 0; if (gap > .12) { owed = 0; return .05; } avg += (gap - avg) * .1; owed += gap; const use = Math.abs(gap - avg) < avg * .8 ? Math.max(.002, avg + (owed - avg) * .15) : Math.min(owed, .06); owed = Math.max(-.02, Math.min(.05, owed - use)); return use; }; }

// Which app opened the page. Their built-in browsers all put their own name in the browser's name.
export const APP = (() => { const u = navigator.userAgent, m = u.match(/(Instagram|Barcelona) ([\d]+)/); if (m) return (m[1] === 'Barcelona' ? 'Threads' : m[1]) + ' ' + m[2]; if (/FBAN|FBAV|FB_IAB/.test(u)) return 'Facebook'; if (/musical_ly|BytedanceWebview/.test(u)) return 'TikTok'; if (/Snapchat/.test(u)) return 'Snapchat'; return ''; })();

// ?meter=1 shows how the ride really runs on this phone, in this app. One line of numbers, written once a second so it does not disturb what it measures.
export const METER = { fits: 0, on: new URLSearchParams(location.search).get('meter') === '1', gaps: [], work: [], last: 0, box: null,
  frame(gap, work, riding, more) { if (!this.on) return; if (riding && gap < 1000) { this.gaps.push(gap); this.work.push(work); if (this.gaps.length > 3000) { this.gaps.shift(); this.work.shift(); } } const now = performance.now(); if (now - this.last < 1000) return; this.last = now;
    if (!this.box) { this.box = document.createElement('div'); this.box.style.cssText = 'position:fixed;left:8px;top:calc(64px + env(safe-area-inset-top));z-index:8;padding:8px 11px;background:#0b0610;color:#ffd24a;font:600 13px/1.45 ui-monospace,Menlo,monospace;white-space:pre;border-radius:6px;pointer-events:none'; document.body.append(this.box); }
    const q = (a, k) => a.length ? a.slice().sort((x, y) => x - y)[Math.floor(k * (a.length - 1))] : 0, g = this.gaps, m = more(), sum = g.reduce((a, b) => a + b, 0), v = navigator.userAgent.match(/OS (\d+[_.]\d+)|Android (\d+)/) || [];
    this.box.textContent = g.length < 30 ? 'Speed check: go for a ride' : `${APP || 'Own browser'}  ${v[1] ? 'iOS ' + v[1].replace('_', '.') : v[2] ? 'Android ' + v[2] : ''}\n${(g.length / sum * 1000).toFixed(0)} pictures a second\nusual gap ${q(g, .5).toFixed(0)} ms, slow ones ${q(g, .95).toFixed(0)}, worst ${q(g, 1).toFixed(0)}\nstops over 50 ms: ${g.filter(x => x > 50).length} of ${g.length}\ngame's own work ${q(this.work, .5).toFixed(1)} ms, slow ${q(this.work, .95).toFixed(1)}\npicture ${m.w}x${m.h}, screen x${devicePixelRatio}, step ${m.level}\nbar moved ${this.fits}${m.warming ? ', still loading' : ''}`; } };
