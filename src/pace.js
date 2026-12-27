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
