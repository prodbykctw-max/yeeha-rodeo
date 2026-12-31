#!/usr/bin/env python3
"""The crowd's voice: real people, recorded. Mixes the four sounds the crowd makes and packs them into assets/crowd.<hash>.bin.

    python3 tools/crowd/mix.py FOLDER      FOLDER holds the recordings below as <number>.mp3

Every recording is by Joseph Sardin, BigSoundBank.com, given away as CC0 (public domain): https://bigsoundbank.com/UPLOAD/mp3/<number>.mp3
  0019 0020 0021   150, 300 and 600 people clapping
  0236 0237        a group shouting and clapping
  2479 to 2484     a bar after a band has played: cheers and claps
  2487             the same bar: fingers in the mouth, whistling

aah    somebody falls: the whole place goes "aaaahhhh", mouths wide open, and it sinks as they go down
clap   a trick: some claps, a voice or two
cheer  a big one: most of the room. Played low, it is also what they do while the rider is still in the air
roar   a crazy one: everybody, on their feet, with whistles. The signature plays it in waves"""
import sys, os, subprocess, json, gzip, struct, hashlib, re, glob
import numpy as np
from scipy.signal import butter, sosfilt
SR = 48000; SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../assets'); PACKS = os.path.join(HERE, '../../src/packs.js')
_c = {}
def rec(n, speed=1.0):   # one recording, played faster or slower: the same people sound like others
    k = (n, speed)
    if k not in _c:
        a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{n}.mp3', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
        if speed != 1: x = np.arange(0, len(a) - 1, speed); a = np.stack([np.interp(x, np.arange(len(a)), a[:, c]) for c in (0, 1)], 1)
        _c[k] = a
    return _c[k]
def filt(a, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), a, axis=0)
class Mix:
    def __init__(s, sec): s.b = np.zeros((int(sec * SR), 2))
    def put(s, n, at=0, frm=0, dur=9, db=0, speed=1.0, pan=0, fin=.02, fout=.4, hp=None, lp=None, swap=False):
        a = rec(n, speed)[int(frm * SR):int((frm + dur) * SR)].copy()
        if hp: a = filt(a, 'highpass', hp)
        if lp: a = filt(a, 'lowpass', lp, 4)
        if swap: a = a[:, ::-1]
        a *= 10 ** (db / 20) / (np.sqrt((a ** 2).mean()) / .1); f = min(len(a), int(fin * SR)); a[:f] *= np.linspace(0, 1, f)[:, None] ** 1.5; f = min(len(a), int(fout * SR)); a[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
        a *= [np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414]; i = int(at * SR); m = min(len(a), len(s.b) - i); s.b[i:i + m] += a[:m]; return s
    def env(s, *pts): x = np.arange(len(s.b)) / SR; s.b *= np.interp(x, [p[0] for p in pts], [p[1] for p in pts])[:, None]; return s
    def done(s, lufsish):   # even loudness, no clipping
        b = filt(s.b, 'highpass', 110); w = int(.4 * SR); e = np.sqrt(np.convolve((b ** 2).mean(1), np.ones(w) / w, 'same')).max(); b *= 10 ** (lufsish / 20) / e; b = np.tanh(b * 1.05) / 1.05; p = np.abs(b).max(); return b * min(1, .92 / p)
S = {}
# somebody falls. Only the stretches where they are really holding an open "ah" (the two loudest tones of the voice near 750 and 1200), laid over each other so nobody seems to breathe, then slowed down as it goes so it sinks
m = Mix(3.4)
for n, frm, dur, sp, db, pans in [('2482', .28, .85, 1.0, 3, (-.3, .3)), ('2479', .75, 1.9, .95, 2, (.5, -.2)), ('2483', .72, 1.2, .93, 0, (-.7, .6)), ('0236', .10, 1.5, .86, 1, (.2, -.5)), ('0237', .05, 1.1, .84, -1, (.8, -.8)), ('2486', .70, .9, .97, -3, (-.1, .4))]:
    at, i = {'2482': 0, '2479': .02, '2483': .05, '0236': .03, '0237': .09, '2486': .12}[n], 0
    while at < 3.0: m.put(n, at, frm, dur, db, sp, pans[i % 2], fin=.05 if not i else .22, fout=.26, hp=260, lp=5200, swap=i % 2 == 1); at += dur / sp - .24; i += 1
def sink(b, v0, v1, sec): n = int(sec * SR); v = np.interp(np.arange(n) / n, [0, .25, 1], [v0, v0, v1]); x = np.cumsum(v); x = x[x < len(b) - 1]; return np.stack([np.interp(x, np.arange(len(b)), b[:, c]) for c in (0, 1)], 1)
m.b = sink(m.b, 1.04, .80, 2.9); S['aah'] = m.env((0, .75), (.12, 1), (1.05, 1), (1.9, .55), (2.9, 0)).done(-11)
# a trick
m = Mix(2.9).put('0019', 0, 3.0, 2.9, 0, 1, 0, fin=.14).put('2481', .03, .10, 2.4, 0, .94, -.5).put('2482', .16, .08, 2.0, -5, 1.04, .6)
S['clap'] = m.env((0, 1), (1.0, 1), (1.9, .45), (2.9, 0)).done(-14)
# a big one
m = Mix(4.0).put('0020', 0, 4.0, 4.0, 0, 1, 0, fin=.12).put('2483', 0, .22, 3.2, 2, .96, -.35).put('2479', .04, .12, 3.8, 1, 1, .4).put('0237', .10, 0, 3.0, -3, .84, 0).put('2482', .5, .08, 2, -3, 1.05, -.7)
S['cheer'] = m.env((0, 1), (2.0, 1), (3.0, .5), (4.0, 0)).done(-12)
# a crazy one
m = Mix(6.4).put('0021', 0, 4.0, 6.4, 1, 1, 0, fin=.10).put('0020', 0, 9.0, 6.4, -2, 1.03, 0, fin=.3, swap=True)
for n, at, frm, dur, db, sp, pan in [('2483', 0, .24, 3.2, 3, .92, -.5), ('2479', 0, .10, 5.6, 3, .96, .4), ('0236', .04, 0, 4, -1, .82, -.2), ('0237', .12, 0, 5, -1, .86, .3), ('2482', .20, .05, 2.2, 0, 1.06, .8), ('2481', .32, .05, 2.4, 0, .90, -.8), ('2484', .10, 0, 7, 0, .95, .1),
    ('2483', 1.55, .24, 3.2, 1, 1.05, .6), ('2479', 1.9, .10, 4.4, 1, .88, -.5), ('0236', 2.2, 0, 4, -3, .90, .5), ('2486', 1.2, .5, 5, -1, 1, -.4)]: m.put(n, at, frm, dur, db, sp, pan)
for at, frm, dur, db, sp, pan in [(.75, 2.10, 1.15, 2, 1, -.6), (2.35, .75, .95, 0, 1.04, .7), (3.3, 3.55, 1.5, -1, .97, .2)]: m.put('2487', at, frm, dur, db, sp, pan, hp=1900, fin=.02, fout=.1)
S['roar'] = m.env((0, 1), (3.6, 1), (5.0, .55), (6.4, 0)).done(-10.5)
meta, blob = {}, b''
for k, b in S.items():
    b.astype(np.float32).tofile(f'/tmp/{k}.f32'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', f'/tmp/{k}.f32', '-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart', f'/tmp/{k}.m4a'], check=True)
    d = open(f'/tmp/{k}.m4a', 'rb').read(); meta[k] = [len(blob), len(d)]; blob += d + b'\0' * (-len(d) % 4); print(f'{k:6s} {len(b) / SR:.1f} s {len(d) / 1024:.0f} KB  loudest {20 * np.log10(np.abs(b).max()):.1f} dB')
j = json.dumps(meta).encode(); j += b' ' * (-len(j) % 4); z = gzip.compress(struct.pack('<I', len(j)) + j + blob, 9, mtime=0); f = 'crowd.' + hashlib.md5(z).hexdigest()[:8] + '.bin'
for o in glob.glob(OUT + '/crowd.*.bin'): os.remove(o)
open(f'{OUT}/{f}', 'wb').write(z); t = open(PACKS).read()
for name, v in (('PACKS', f), ('SIZES', len(z))): m = re.search(name + r' = (\{.*?\});', t); d = json.loads(m.group(1)); d['crowd'] = v; t = t.replace(m.group(1), json.dumps(d, separators=(',', ':')))
open(PACKS, 'w').write(t); print(f, len(z), 'bytes')
