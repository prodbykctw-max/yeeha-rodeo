# The club's neon. Every sign is traced or drawn here as glass tubes: a line, a color slot, and which switch lights it.
#   python3 tools/scene/neon.py marker.ttf   ->  src/neon_art.json   (and /tmp/neon/art.png to look at)
# neon/low, mid and up.png are flat color side views of LAYA riding in the game itself, so the sign has her real shape and a real horse's legs.
import sys, os, json, base64, re, io, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter1d
from skimage.morphology import skeletonize
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, '..', '..', 'src')
STEP = .045     # metres between points along a tube
tubes, signs, sw = [], {}, {}

def switch(name): return sw.setdefault(name, len(sw))
def length(p, closed): q = np.vstack([p, p[:1]]) if closed else p; return np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))], q
def even(p, step, closed):
    s, q = length(np.asarray(p, float), closed); n = max(3, int(round(s[-1] / step))); t = np.linspace(0, s[-1], n + (0 if closed else 1), endpoint=not closed); return np.c_[np.interp(t, s, q[:, 0]), np.interp(t, s, q[:, 1])]
def soft(p, sig, closed): return gaussian_filter1d(p, sig, axis=0, mode='wrap' if closed else 'nearest') if closed else np.vstack([p[:1], gaussian_filter1d(p, sig, axis=0, mode='nearest')[1:-1], p[-1:]])
def curve(pts, closed=False, n=14):   # a smooth line through a few points
    P = np.asarray(pts, float); out = []; m = len(P)
    for i in range(m if closed else m - 1):
        a, b, c, d = (P[(i - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]) if closed else (P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, m - 1)])
        for t in np.arange(n) / n: out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(P[-1])
    return np.array(out)
def tube(sign, name, pts, col, closed=False, r=.034, sm=1.0, start=None):
    p = even(pts, STEP, closed)
    if sm: p = soft(p, sm, closed)
    p = even(p, STEP, closed)
    if start is not None and closed: p = np.roll(p, -int(np.argmin(np.hypot(p[:, 0] - start[0], p[:, 1] - start[1]))), axis=0)
    signs.setdefault(sign, len(signs)); tubes.append(dict(g=signs[sign], s=switch(name), c=col, r=r, z=int(closed), p=[int(round(v * 1000)) for v in p.reshape(-1)]))
def outline(mask, scale, cx, cy, grow=0, least=.02):   # tubes around the edge of a shape, a little outside it when grow > 0
    k = 4; m = cv2.copyMakeBorder(mask.astype(np.uint8) * 255, 60, 60, 60, 60, cv2.BORDER_CONSTANT); m = cv2.resize(m, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC); m = cv2.GaussianBlur(m, (0, 0), 3)
    if grow: d = cv2.distanceTransform((m < 128).astype(np.uint8), cv2.DIST_L2, 5); m = (d < grow / scale * k).astype(np.uint8) * 255; m = cv2.GaussianBlur(m, (0, 0), 5)
    cs, _ = cv2.findContours((m > 127).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); out = []
    for c in cs:
        c = c[:, 0].astype(float) / k - 60
        if cv2.contourArea(c.astype(np.float32)) * scale * scale > least: out.append(np.c_[(c[:, 0] - cx) * scale, (cy - c[:, 1]) * scale])
    return sorted(out, key=lambda c: -cv2.contourArea(c.astype(np.float32)))
def picture(js, name):
    t = open(os.path.join(SRC, js)).read(); b = re.search(name + r"\s*=\s*[\"'`]data:image/\w+;base64,([^\"'`]+)", t).group(1); return np.array(Image.open(io.BytesIO(base64.b64decode(b))).convert('RGBA'))

# --- her name: the real artwork stays as it is, this is the tube bent around it
lg = picture('brand.js', 'LOGO')[..., 3] > 110; ys, xs = np.where(lg); LW = 3.3; k = LW / lg.shape[1]; cx, cy = lg.shape[1] / 2, lg.shape[0] / 2
tube('laya', 'layaRing', outline(lg, k, cx, cy, .21)[0], 3, True, .024, 2.6, (-1.6, -.4))
# --- her lips: three hearts around the real ones, thrown outward like a kiss. The first is a lasso, so it has a tail.
def heart(w, dy=0, bend=0): t = np.linspace(0, 2 * np.pi, 120, endpoint=False) + np.pi; x = 16 * np.sin(t) ** 3; y = 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t); return np.c_[x * w / 32 * (1 + bend * np.sin(t)), y * w / 32 * .94 + dy]
h = heart(2.55, .1, .03); tube('lips', 'lasso', np.vstack([curve([(3.1, -1.52), (2.5, -1.28), (1.9, -1.42), (1.25, -1.62), (.6, -1.5), (.1, -1.24)])[:-2], h[2:], h[:3]]), 2, False, .036, 1.6)
tube('lips', 'kiss1', heart(3.15, .12, -.02), 0, True, .03, 1.2); tube('lips', 'kiss2', heart(3.75, .14, .02), 3, True, .026, 1.2)
# --- YEEHA: the same lettering as the title. A tube down the middle of every stroke, and another around the outside.
F = ImageFont.truetype(sys.argv[1], 420); W = 5.2; full = F.getlength('YEEHA'); k = W / full; x0 = 0
def strokes(m):   # the middle line of a letter, cut where lines meet, short whiskers dropped
    sk = skeletonize(m); pts = set(map(tuple, np.argwhere(sk))); nb = lambda p: [(p[0] + a, p[1] + b) for a in (-1, 0, 1) for b in (-1, 0, 1) if (a or b) and (p[0] + a, p[1] + b) in pts]
    hub = {p for p in pts if len(nb(p)) > 2}; left = pts - hub; out = []
    while left:
        s = next((p for p in left if sum(q in left for q in nb(p)) <= 1), next(iter(left))); line = [s]; left.discard(s)
        while True:
            q = [q for q in nb(line[-1]) if q in left]
            if not q: break
            line.append(q[0]); left.discard(q[0])
        ends = [min(hub, key=lambda h: math.dist(h, e)) if hub and min(math.dist(h, e) for h in hub) < 4 else None for e in (line[0], line[-1])]
        if ends[0]: line.insert(0, ends[0])
        if ends[1]: line.append(ends[1])
        out.append((np.array(line, float), ends))
    return out
for i, ch in enumerate('YEEHA'):
    im = Image.new('L', (560, 620)); ImageDraw.Draw(im).text((70, 60), ch, 255, font=F); m = np.array(im) > 127; ox = x0 - 70 - full / 2; x0 += F.getlength(ch)
    for c in outline(m, k, -ox, 60 + 230, .055, .004)[:1]: tube('yeeha', 'yo%d' % i, c, 1, True, .026, 1.2, (c[:, 0].min(), c[:, 1].max()))
    for ln, ends in strokes(m):
        if len(ln) * k < (.30 if (ends[0] is None) != (ends[1] is None) else .12): continue
        p = np.c_[(ln[:, 1] + ox) * k, (290 - ln[:, 0]) * k]; p = p if (p[0, 1], -p[0, 0]) >= (p[-1, 1], -p[-1, 0]) else p[::-1]; tube('yeeha', 'yi%d' % i, p, 0, False, .04, 2.2)
# --- her on the horse, three poses that take turns
def pose(f): x = cv2.imread(os.path.join(HERE, 'neon', f + '.png'))[..., ::-1].astype(int); near = lambda c: np.abs(x - np.array(c)).sum(-1) < 90; return {n: near(c) for n, c in dict(horse=(255, 0, 0), mane=(255, 0, 128), hair=(255, 128, 0), skin=(0, 0, 255), jeans=(0, 255, 0), jacket=(0, 255, 255), tank=(128, 0, 255), boots=(255, 255, 0), extra=(255, 0, 255)).items()}
def biggest(m, n=1): c, l, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8)); o = np.argsort(-st[1:, 4])[:n] + 1; return np.isin(l, o)
k = 4.5 / 560
B = lambda pts: [(x / 100, y / 100) for x, y in pts]
# the rider, drawn once facing left with the seat at 0,0, then tipped to suit each pose
def rider(f, seat, tip, size, arm, wind):
    c, s = math.cos(math.radians(tip)), math.sin(math.radians(tip)); put = lambda pts: [(seat[0] + size * (x * c - y * s), seat[1] + size * (x * s + y * c)) for x, y in B(pts)]; n = 'her_' + f
    tube('ride', n, curve(put([(-16, 96), (-17, 92), (-22, 87), (-17, 84), (-17, 79), (-11, 75), (-6, 73), (-8, 66), (-17, 60), (-26, 52), (-20, 43), (-11, 37), (-8, 28), (-12, 18), (-26, 9), (-44, -1), (-55, -10), (-55, -20), (-48, -36), (-42, -54), (-40, -64)])), 0, False, .032, .5)
    tube('ride', n, curve(put([(12, 68), (13, 56), (8, 44), (3, 33), (9, 21), (21, 10), (24, -2), (15, -12), (-6, -15), (-27, -20), (-33, -28), (-25, -44), (-22, -56), (-24, -64)])), 0, False, .032, .5)
    tube('ride', n, curve(put([(-44, -30), (-37, -27), (-28, -31)])), 1, False, .024, .3)
    tube('ride', n, curve(put([(-40, -64), (-46, -72), (-60, -80), (-66, -85), (-52, -87), (-38, -82), (-29, -77), (-27, -90), (-23, -90), (-21, -72), (-24, -64)])), 1, False, .03, .4)
    tube('ride', n, curve(put([(-42, 101), (-30, 96), (-14, 97), (4, 101), (18, 108), (27, 118)])), 1, False, .032, .5); tube('ride', n, curve(put([(-17, 98), (-15, 112), (-8, 119), (0, 116), (9, 121), (15, 116), (15, 106)])), 1, False, .03, .4)
    tube('ride', n, curve(put([(13, 104), (22 + wind * .3, 94), (22 + wind * .6, 80), (32 + wind, 68 + wind * .4), (36 + wind * 1.4, 52 + wind * .9), (46 + wind * 1.7, 46 + wind * 1.1)])), 3, False, .028, .5)
    tube('ride', n, curve(put([(4, 100), (10, 88), (11, 74), (22 + wind * .7, 60 + wind * .4), (24 + wind, 44 + wind * .7), (33 + wind * 1.3, 38 + wind * .9)])), 3, False, .028, .5)
    if arm: tube('ride', n, curve(put(arm)), 0, False, .03, .5)
    tube('ride', n, curve(put([(-13, 40), (-26, 32), (-42, 30), (-49, 34)])), 0, False, .03, .4)
    body = np.array(put([(-8, 30), (-12, 18), (-26, 9), (-44, -1), (-57, -10), (-50, -36), (-44, -60), (-20, -60), (-24, -44), (-31, -28), (-6, -17), (17, -13), (26, -2), (22, 11), (9, 22), (3, 33)])); return (body * 1000).astype(np.int32)
def broken(c, shape):   # the horse's line stops where she sits in front of it
    p = even(c, STEP / 3, True); out = np.array([cv2.pointPolygonTest(shape.reshape(-1, 1, 2), (float(x * 1000), float(y * 1000)), True) < 55 for x, y in p])
    if out.all(): return [(c, True)]
    p, out = np.roll(p, -int(np.argmin(out)), axis=0), np.roll(out, -int(np.argmin(out))); e = np.flatnonzero(np.diff(np.r_[0, out.astype(int), 0])); return [(p[a:b], False) for a, b in zip(e[::2], e[1::2]) if (b - a) * STEP / 3 > .25]
for f, tip, arm, wind in (('low', 6, None, 2), ('mid', -6, [(13, 66), (28, 78), (44, 88), (52, 104), (50, 122), (54, 131)], 8), ('up', -20, [(13, 66), (28, 80), (40, 94), (42, 112), (36, 128), (39, 138)], 16)):
    a = pose(f); cx, cy = 300, 330; yy, xx = np.where(biggest(a['jeans'])); m = np.argmax(xx); seat = ((xx[m] - cx) * k - .20, (cy - yy[m]) * k + .06); shape = rider(f, seat, tip, 1.22, arm, wind)
    body = biggest(cv2.morphologyEx((a['horse'] | a['mane'] | a['boots'] | (a['jeans'] & (np.arange(a['jeans'].shape[0])[:, None] > yy[m] - 4))).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))) > 0); body = biggest(cv2.morphologyEx(body.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))) > 0)
    for c in outline(body, k, cx, cy, 0, .03)[:3]:
        for part, whole in broken(c, shape): tube('ride', 'horse_' + f, part, 1, whole, .03, 1.4)
    ma = biggest(cv2.morphologyEx(a['mane'].astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5))) > 0)
    for c in outline(ma, k, cx, cy, 0, .03)[:1]:
        for part, whole in broken(c, shape): tube('ride', 'horse_' + f, part, 2, whole, .022, 2)
# --- a boot with a heel, tapping: two toes, one shaft. Drawn, in centimetres.
tube('boot', 'boot', curve(B([(36, 97), (36, 60), (30, 16), (32, -12), (38, -32), (35, -54), (31, -72), (29, -104), (22, -104), (19, -76), (12, -62)])), 0, False, .036, .5)
tube('boot', 'boot', curve(B([(-42, 94), (-40, 56), (-32, 14), (-32, -8), (-38, -28)])), 0, False, .036, .5); tube('boot', 'boot', curve(B([(-42, 94), (-28, 84), (-14, 72), (-3, 66), (8, 73), (22, 87), (36, 97)])), 0, False, .036, .5)
tube('boot', 'boot', [(-.03 + (.17 if j % 2 == 0 else .075) * math.cos(1.62 + j * math.pi / 5), .32 + (.17 if j % 2 == 0 else .075) * math.sin(1.62 + j * math.pi / 5)) for j in range(10)], 2, True, .026, .4)
for n, pts in (('toeDown', [(-38, -28), (-56, -44), (-86, -66), (-118, -90), (-122, -99), (-104, -103), (-74, -100), (-44, -87), (-16, -68), (12, -62)]), ('toeUp', [(-38, -28), (-60, -34), (-94, -38), (-128, -44), (-135, -52), (-118, -61), (-86, -69), (-52, -71), (-18, -64), (12, -62)])): tube('boot', n, curve(B(pts)), 0, False, .036, .6)
# --- a lipstick that winds up out of its case
T = lambda pts: [(x * .966 + y * .259, -x * .259 + y * .966) for x, y in pts]
tube('stick', 'case', T(B([(-24, -100), (24, -99), (25, -28), (-25, -27)])), 1, True, .034, .8); tube('stick', 'case', T(B([(-17, -27), (-17, 6), (18, 6), (17, -27)])), 2, False, .028, .7)
for n, t in (('tip0', 8), ('tip1', 34), ('tip2', 62)): tube('stick', n, curve(T(B([(-13, 6), (-13, 6 + t * .5), (-13, 6 + t), (-9, 20 + t), (3, 36 + t), (12, 39 + t), (14, 28 + t), (14, 6 + t * .5), (14, 6)]))), 0, False, .036, .5)
# --- a string of stars, each a little different
rng = np.random.default_rng(4)
for i in range(9):
    a0 = rng.uniform(-.16, .16) + np.pi / 2; R = [.30, .24, .34, .26, .31, .23, .33, .27, .29][i]; y = [.0, .16, -.06, .12, -.1, .1, -.04, .14, .02][i]; p = []
    for j in range(10): r = (R if j % 2 == 0 else R * .44) * rng.uniform(.94, 1.06); p.append(((i - 4) * 1.32 + r * math.cos(a0 + j * math.pi / 5), y + r * math.sin(a0 + j * math.pi / 5)))
    tube('stars', 'star%d' % i, p, [2, 0, 1][i % 3], True, .026, .55)
# --- the light the signs throw on the bricks: the same tubes, blurred, one small square per lamp. A lamp can be several switches that hang together.
CELL, COLS = 64, 5; group = [['yi%d' % i, 'yo%d' % i] for i in range(5)] + [['her_' + f, 'horse_' + f] for f in ('low', 'mid', 'up')] + [['lasso'], ['kiss1', 'kiss2'], ['layaRing'], ['boot', 'toeDown', 'toeUp'], ['case', 'tip0', 'tip1', 'tip2']] + [['star%d' % i] for i in range(9)]
sheet = np.zeros((CELL * math.ceil(len(group) / COLS), CELL * COLS), np.uint8); lamps = []
for i, ns in enumerate(group):
    mine = [t for t in tubes if t['s'] in [sw[n] for n in ns]]; P = [np.array(t['p']).reshape(-1, 2) / 1000 for t in mine]; q = np.vstack(P); reach = .95 if ns[0][0] in 'ys' and ns[0] != 'stick' else 1.25; lo, hi = q.min(0) - reach, q.max(0) + reach; px = 256; im = np.zeros((px, px), np.float32); sx = (px - 1) / (hi - lo); mix = {n: np.zeros(4) for n in ns}; name = {sw[n]: n for n in ns}
    for t, pt in zip(mine, P):
        L = length(pt, t['z'])[0][-1]; mix[name[t['s']]][t['c']] += L * t['r'] * (.5 if 'toe' in name[t['s']] else 1); c = np.zeros((px, px), np.uint8); u = np.c_[(pt[:, 0] - lo[0]) * sx[0], (hi[1] - pt[:, 1]) * sx[1]]; cv2.polylines(c, [np.round(u * 16).astype(np.int32)], bool(t['z']), 255, 2, cv2.LINE_AA, 4); im = np.maximum(im, c / 255) if len(ns) > 2 else im + c / 255
    b = sum(w * cv2.GaussianBlur(im / (2 / sx.mean()), (0, 0), sigmaX=s * sx[0], sigmaY=s * sx[1]) for s, w in ((.16, .45), (.42, .8))); e = np.linspace(0, 1, px); edge = np.minimum(1, np.minimum(e, e[::-1]) / .12); edge = edge * edge * (3 - 2 * edge); b *= edge[None] * edge[:, None]; r, c = divmod(i, COLS); tot = sum(m.sum() for m in mix.values())
    sheet[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL] = np.clip(np.sqrt(cv2.resize(b, (CELL, CELL), interpolation=cv2.INTER_AREA) / 2.2) * 255, 0, 255); lamps.append([mine[0]['g'], [round(float(v), 3) for v in (*lo, *hi)], [[sw[n]] + [round(float(v), 3) for v in mix[n] / tot] for n in ns]])
f = io.BytesIO(); Image.fromarray(sheet).save(f, 'WEBP', quality=70, method=6); glow = 'data:image/webp;base64,' + base64.b64encode(f.getvalue()).decode(); cv2.imwrite('/tmp/neon/glow.png', sheet)
json.dump(dict(tubes=tubes, signs=signs, sw=sw, lamps=lamps, cols=COLS, rows=sheet.shape[0] // CELL, glow=glow), open(os.path.join(SRC, 'neon_art.json'), 'w'), separators=(',', ':'))
print(len(tubes), 'tubes', len(sw), 'switches', sum(len(t['p']) // 2 for t in tubes), 'points', os.path.getsize(os.path.join(SRC, 'neon_art.json')) // 1024, 'KB', signs)

# --- a flat picture of all of it
COL = [(255, 58, 168), (255, 194, 74), (255, 60, 40), (160, 90, 255)]; S = 110; rows = [['ride:low', 'ride:mid', 'ride:up'], ['yeeha', 'laya', 'lips'], ['stars', 'boot:toeDown', 'boot:toeUp', 'stick:tip0', 'stick:tip2']]; can = np.zeros((3 * 480, 1980, 3), np.uint8)
inv = {v: n for n, v in sw.items()}; gn = {v: n for n, v in signs.items()}
for r, row in enumerate(rows):
    x = 300
    for item in row:
        g, _, only = item.partition(':')
        for t in tubes:
            n = inv[t['s']]
            if gn[t['g']] != g or (only and only not in n and (n.startswith(('her', 'horse', 'toe', 'tip')))): continue
            p = np.array(t['p']).reshape(-1, 2) / 1000; q = np.c_[x + p[:, 0] * S, r * 480 + (290 if r == 0 else 240) - p[:, 1] * S]; cv2.polylines(can, [np.round(q * 16).astype(np.int32)], bool(t['z']), COL[t['c']][::-1], max(1, int(t['r'] * 2 * S)), cv2.LINE_AA, 4)
        x += {'stars': 900, 'boot': 300, 'stick': 200, 'ride': 620}.get(g, 600)
gl = cv2.GaussianBlur(can, (0, 0), 9); cv2.imwrite('/tmp/neon/art.png', cv2.addWeighted(can, 1, gl, 1.2, 0))
