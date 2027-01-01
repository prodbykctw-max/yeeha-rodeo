#!/usr/bin/env python3
"""The crowd's voice: real people, recorded. Mixes the four sounds the crowd makes and packs them into assets/crowd.<hash>.bin.

    python3 tools/crowd/mix.py FOLDER      FOLDER holds the recordings below as <number>.mp3

Every recording is by Joseph Sardin, BigSoundBank.com, given away as CC0 (public domain): https://bigsoundbank.com/UPLOAD/mp3/<number>.mp3
  0019 0020 0021   150, 300 and 600 people clapping
  0236 0237        a group shouting and clapping
  2479 to 2484     a bar after a band has played: cheers and claps
  2487             the same bar: fingers in the mouth, whistling

ohh    somebody falls, the way it goes in a movie: they were cheering, and all at once the same voices drop into "ohhhh". No cheering and no clapping in it, or after it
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
# somebody falls. The cheering before it is the game's (it stops dead); this is the drop: the same open voices fall into "ohhhh" within a fifth of a second.
# A vowel is where the two strongest tones of the voice sit: "yeah" ends open, near 750 and 1250, "oh" is near 540 and 900. Letting each voice drop about five notes carries it from one to the other,
# and the lips closing takes the brightness off. Nobody turns at the same moment, or by the same amount, or it would sound like a tape slowing down.
def held(n, frm, dur, sec):   # one voice, or one group, holding on: laid over itself so it never breathes
    m, at, i = Mix(sec), 0, 0
    while at < sec - .1: m.put(n, at, frm, dur, 0, 1.0, 0, fin=.02 if not i else .20, fout=.24, hp=200, swap=i % 2 == 1); at += dur - .22; i += 1
    return m.b
def bell(a, f, db, q):   # lift or cut one part of the voice
    A = 10 ** (db / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); c = np.cos(w); return sosfilt(np.array([[1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A]]) / (1 + al / A), a, axis=0)
def bend(b, pts, sec): v = np.interp(np.arange(int(sec * SR)) / SR, [p[0] for p in pts], [p[1] for p in pts]); x = np.cumsum(v); x = x[x < len(b) - 1]; return np.stack([np.interp(x, np.arange(len(b)), b[:, c]) for c in (0, 1)], 1)
LEN = 2.7; tot = np.zeros((int(LEN * SR), 2))
for n, frm, dur, hi, lo, turn, db, pan in [('2482', .28, .85, 1.0, .75, 0, 4, -.35), ('2479', .75, 1.9, 1.0, .72, .03, 3, .45), ('2483', .72, 1.2, 1.0, .71, .01, 2, -.7), ('0236', .10, 1.5, .92, .62, .05, 1, .15), ('0237', .05, 1.1, .90, .63, .08, -1, .8), ('2486', .70, .9, 1.0, .74, .04, -1, -.1), ('2482', .34, .75, .93, .68, .09, 1, .65), ('2479', 1.0, 1.6, .94, .67, .06, 1, -.55)]:
    v = bend(held(n, frm, dur, 3.4), [(0, hi * .94), (turn, hi * .94), (turn + .18, lo * 1.05), (turn + .8, lo), (LEN, lo * .82)], LEN); d = np.zeros_like(tot); d[:len(v)] = v[:len(d)]
    t = np.arange(len(d)) / SR; k = np.clip((t - turn) / .16, 0, 1)[:, None]; k = k * k * (3 - 2 * k); o = filt(bell(bell(bell(d, 540, 5, 1.3), 880, 8, 2.0), 1500, -13, .9), 'lowpass', 2300, 2); d = d * (1 - k) + o * k
    d *= (np.interp(t, [0, .04, .30, .85, 1.55, 2.1, LEN], [0, .55, 1.25, 1.1, .55, .22, 0]) * 10 ** (db / 20))[:, None]; tot += d * [np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414]
m = Mix(LEN); m.b += tot; S['ohh'] = m.done(-10.5)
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
