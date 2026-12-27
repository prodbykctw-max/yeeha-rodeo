# The stallion, step 3: mane, forelock and tail as long locks that grow from the crest and the dock, plus the picture of the locks (strand by strand),
# then everything goes into one file for tools/speed/pack.mjs.   python hair.py workdir normal.png out.json
import sys, json, base64, io, numpy as np, cv2
w, nrm, dst = sys.argv[1:]; d = np.load(w + '/shape.npz'); J = json.load(open(w + '/shape.json')); P, N, uv, W, F = d['P'], d['N'], d['uv'], d['W'], d['F']; B = J['bones']; r = np.random.default_rng(21)
W = W / W.sum(1, keepdims=True)
# ---- four locks, drawn strand by strand: G = cover, B = light and dark, R = nothing
S = 512; A = np.zeros((S * 2, S * 2), np.float32); C = np.full((S * 2, S * 2), .5, np.float32); q = S * 2 // 4
for c in range(4):
    for i in range(210):
        x0 = q * (c + .5 + (r.random() - .5) * .80); x1 = q * (c + .5) + (x0 - q * (c + .5)) * (.55 + .5 * r.random()) + r.normal() * 8; L = S * 2 * (.55 + .44 * r.random() ** .6) * (1 - .25 * (abs(x0 / q - c - .5) * 2) ** 2); a = r.normal() * 9; f = 1.2 + r.random() * 2; ph = r.random() * 6.3; t = np.linspace(0, 1, 26); x = x0 + (x1 - x0) * t ** 1.3 + a * np.sin(f * 3.1 * t + ph) * t; y = L * t; x = np.clip(x, q * c + 3, q * (c + 1) - 3); lum = float(np.clip(.5 + r.normal() * .22, .05, 1)); pt = np.stack([x, y], 1)
        for k in range(25): th = max(1, int(round(2.6 * (1 - .75 * t[k])))); a_, b_ = (tuple(int(v * 16) for v in pt[k + e]) for e in (0, 1)); cv2.line(A, a_, b_, 1., th, cv2.LINE_AA, 4); cv2.line(C, a_, b_, lum, th, cv2.LINE_AA, 4)
tx = np.stack([C, A, np.zeros_like(A)], -1); tx = cv2.resize(tx, (S, S), interpolation=cv2.INTER_AREA)
# ---- the crest: highest points along the neck
def crest(z0, z1, n):
    o = []
    for z in np.linspace(z0, z1, n): m = (abs(P[:, 2] - z) < .03) & (abs(P[:, 0]) < .03); i = np.nonzero(m)[0]; j = i[np.argmax(P[i, 1])]; o.append(P[j])
    return np.array(o)
def skin(p, m=None):   # each point moves with the skin nearest to its root
    k = np.argsort(((P - p) ** 2).sum(1))[:6]; return W[k].mean(0)
V, NN, U, SW, SK, I, SH = [], [], [], [], [], [], []; bt = len(B)
def lock(root, side, L, wd, cell, sk, path, seg=7, shade=1.):
    b = len(V); T = [path(k / seg) for k in range(seg + 1)]; T = np.array(T)
    for k in range(seg + 1):
        t = k / seg; tan = T[min(k + 1, seg)] - T[max(k - 1, 0)]; tan /= np.linalg.norm(tan); s = side(t); s = s - tan * (s @ tan); s /= np.linalg.norm(s); n = np.cross(tan, s); wt = wd * (.75 + .5 * np.sin(np.pi * min(t * 1.15, 1)))
        for e in (-1, 1): V.append(T[k] + s * wt * e); NN.append(n); U.append([(cell + .5 + .49 * e) / 4, t]); SW.append(t * L); SK.append(sk(t)); SH.append(shade)
        if k < seg: a = b + k * 2; I.extend([a, a + 1, a + 2, a + 1, a + 3, a + 2])
K = crest(.62, J['J']['head'][2] + .012, 40); ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]
def on(s): return np.array([np.interp(s * ln[-1], ln, K[:, i]) for i in range(3)])
def out(p, dd, lift):   # keep a lock on top of the skin
    k = np.argsort(((P - p) ** 2).sum(1))[:4]; g = ((p - P[k]) * N[k]).sum(1).mean(); return p + N[k].mean(0) * max(0, lift - g)
for i in range(118):
    s = (i + r.random()) / 118; q_ = 1 if r.random() < .80 else -1; root = on(s) + [q_ * .008, -.006, 0]; L = (.34 + .10 * r.random()) * (.62 + .38 * np.sin(np.pi * min(1, s * 1.1 + .12))); back = -.10 - .22 * r.random(); w_ = skin(root); cl = r.integers(4); lf = .010 + .016 * r.random(); puff = .03 + .03 * r.random()
    pts = [root]; v = np.array([q_ * .75, .55, back]); 
    for k in range(7): v = v * .52 + np.array([q_ * .06, -1., back * .8]) * .48; v = v / np.linalg.norm(v); p = pts[-1] + v * L / 7; pts.append(out(p, None, lf + puff * .3))
    pts = np.array(pts); lock(root, lambda t: np.array([0, .35, 1.]), L, .026 + .012 * r.random(), cl, lambda t, w_=w_: w_, lambda t, pts=pts: np.array([np.interp(t * 7, range(8), pts[:, j]) for j in range(3)]), shade=.75 + .5 * r.random())
hd = np.array(J['J']['head']); top = P[(P[:, 1] > 1.80) & (abs(P[:, 0]) < .02) & (P[:, 2] > hd[2])]; fr = np.zeros(len(B)); fr[B.index('head')] = 1
for i in range(20):   # the forelock, between the ears
    x = (r.random() - .5) * .034; root = on(1.) + [x, .0, .01]; L = .17 + .10 * r.random(); pts = [root]; v = np.array([x * 6, .3, .9])
    for k in range(7): v = v * .5 + np.array([x * 5, -.85, .55]) * .5; v /= np.linalg.norm(v); pts.append(out(pts[-1] + v * L / 7, None, .010 + .012 * r.random()))
    pts = np.array(pts); lock(root, lambda t: np.array([1., 0, 0]), L, .017 + .008 * r.random(), r.integers(4), lambda t: fr, lambda t, pts=pts: np.array([np.interp(t * 7, range(8), pts[:, j]) for j in range(3)]), shade=.75 + .5 * r.random())
# ---- the tail: hair all along the dock, falling to the hocks; three joints of its own (tail, tail2, tail3)
dock = np.array(J['J']['tail']); m = (P[:, 2] < -.92) & (abs(P[:, 0]) < .03) & (P[:, 1] > 1.2); dock = np.array([0, 1.405, P[m][:, 2].min() + .055]); J['J']['tail'] = dock.tolist(); LT = .86; J['J']['tail2'] = (dock + [0, -.20, -.12]).tolist(); J['J']['tail3'] = (dock + [0, -.47, -.15]).tolist()
mid = lambda t: dock + np.array([0, .035 * np.sin(np.pi * min(1, t * 3.2)) - LT * max(0, t - .06) ** 1.02, -.145 * np.sin(np.pi * .5 * min(1, t * 2.6)) + .05 * max(0, t - .35) ** 1.4])
tw = lambda t: (lambda a, b: [(1 - a), a * (1 - b), a * b])(*[float(np.clip(x, 0, 1)) for x in ((t - .10) / .28, (t - .42) / .30)]); TB = []
nb = len(B) + 3; pad = lambda q_: np.r_[q_, 0, 0, 0]
SK = [pad(x) for x in SK]
for i in range(96):
    s = .30 * r.random() ** 1.1; an = r.random() * 6.283; R_ = .018 + .055 * r.random() ** .5; end = min(1.02, .80 + .24 * r.random()); fl = r.normal() * .025
    def path(t, s=s, an=an, R_=R_, end=end, fl=fl): u = s + (end - s) * t; g = R_ * (np.sin(np.pi * min(1, .12 + t * .62)) ** .8) * (1 - .45 * t); return mid(u) + np.array([np.cos(an) * g * 1.05 + fl * t * np.sin(3 * t), 0, np.sin(an) * g])
    side = lambda t, an=an: np.array([-np.sin(an), 0, np.cos(an)]) + 1e-3
    def sk(t, s=s, end=end): a = np.zeros(nb); a[-3:] = tw(s + (end - s) * t); return a
    lock(None, side, LT * (end - s), .026 + .012 * r.random(), r.integers(4), sk, path, 8, .75 + .5 * r.random())
V, NN, U, SK = (np.array(x, np.float32) for x in (V, NN, U, SK)); I = np.array(I); 
# hair is lit like one soft body: normals point away from the neck or the middle of the tail
root = V[:, 2] < -.8; c = np.where(root[:, None], np.stack([0 * V[:, 0], V[:, 1], np.array([mid(np.clip((dock[1] - y) / LT, 0, 1))[2] for y in V[:, 1]])], 1), np.stack([0 * V[:, 0], V[:, 1] - .05, V[:, 2] - .02], 1)); own = NN.copy(); n = V - c; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-5); n[:, 1] += .25; own *= np.sign((own * n).sum(1, keepdims=True) + 1e-6); n = n * .62 + own * .38; n /= np.linalg.norm(n, axis=1, keepdims=True)
Wb = np.concatenate([W, np.zeros((len(W), 3))], 1)
# the little stump of a tail on the body follows the first tail joint
z = P[:, 2]; k = np.clip((dock[2] + .045 - z) / .05, 0, 1) * (P[:, 1] > 1.2) * (abs(P[:, 0]) < .06); Wb = Wb * (1 - k[:, None]); Wb[:, -3] += k
def four(w): i = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, i, 1); v = v / v.sum(1, keepdims=True); return i.astype(np.uint8), np.round(v * 255).astype(np.uint8)
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode(); jpg = lambda im, q_: base64.b64encode(cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q_])[1].tobytes()).decode()
bi, bw = four(Wb); hi, hw = four(SK); parent = {'body': None, 'neckA': 'body', 'neckB': 'neckA', 'head': 'neckB', 'tail': 'body', 'tail2': 'tail', 'tail3': 'tail2'}
for s in 'LR':
    for k_ in 'fh': parent.update({k_ + 'u' + s: 'body', k_ + 'l' + s: k_ + 'u' + s, k_ + 'f' + s: k_ + 'l' + s})
coat = cv2.imread(w + '/coat.png'); nm = cv2.imread(nrm); on_ = (np.abs(np.load(w + '/pos.npy').astype(np.float32)[..., 3:]).sum(2) > 0).astype(np.uint8); core = cv2.erode(on_, np.ones((3, 3), np.uint8))
def grow(im, ok):   # carry the edge of every patch outward, so no line shows where two patches meet
    _, lab = cv2.distanceTransformWithLabels((1 - ok).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); y_, x_ = np.nonzero(ok); at = np.zeros(lab.max() + 1, int); at[lab[y_, x_]] = np.arange(len(y_)); k_ = at[lab]; return im[y_[k_], x_[k_]]
bad = ((nm[..., 0] < 165) | (np.abs(nm.astype(int) - cv2.medianBlur(nm, 31).astype(int)).max(2) > 70)).astype(np.uint8); ok = core & (nm[..., 0] > 60); bad = cv2.dilate(bad, np.ones((7, 7), np.uint8)) & cv2.erode(on_, np.ones((13, 13), np.uint8)); nm = grow(nm, ok & (1 - bad)); q3 = nm[..., ::-1].astype(np.float32) / 127.5 - 1; ln_ = np.hypot(q3[..., 0], q3[..., 1]); k3 = np.minimum(1, .5 / np.maximum(ln_, 1e-3)); pp = np.load(w + '/pos.npy').astype(np.float32); un = np.clip((.11 - abs(pp[..., 0])) / .04, 0, 1) * np.clip((-.66 - pp[..., 2]) / .06, 0, 1) * (pp[..., 1] < 1.36) * (pp[..., 1] > .8); k3 = k3 * (1 - .9 * un); q3[..., 0] *= k3; q3[..., 1] *= k3; q3[..., 2] = np.sqrt(np.maximum(.05, 1 - q3[..., 0] ** 2 - q3[..., 1] ** 2)); nm = np.clip((q3[..., ::-1] + 1) * 127.5, 0, 255).astype(np.uint8); print('torn spots', int(bad.sum()))
ao = cv2.imread(w + '/ao.png', 0) if __import__('os').path.exists(w + '/ao.png') else np.full((1024, 1024), 255, np.uint8)
ao = grow(cv2.resize(ao, (2048, 2048)), cv2.erode(on_, np.ones((5, 5), np.uint8))); coat = grow(coat, core); cv2.imwrite('/tmp/nm.png', nm)
hairp = np.ascontiguousarray((tx * 255).astype(np.uint8)); big = lambda im, s: cv2.resize(im, (s, s), interpolation=cv2.INTER_AREA)
tex = {q_: {'coat': jpg(big(coat, a), 86), 'nor': jpg(big(nm, b), 88), 'ao': jpg(cv2.cvtColor(big(ao, c_), cv2.COLOR_GRAY2BGR), 82), 'lock': jpg(hairp if q_ == 'hi' else big(hairp, 256), 90)} for q_, a, b, c_ in (('hi', 2048, 1024, 512), ('lo', 1024, 512, 256))}
json.dump({'bones': B + ['tail', 'tail2', 'tail3'], 'parent': parent, 'J': {**J['J'], 'body': [0, 0, 0]}, 'eyes': J['eyes'], 'hide': {'p': b64(P.astype('<f4')), 'n': b64(N.astype('<f4')), 'uv': b64(uv.astype('<f4')), 'si': b64(bi), 'sw': b64(bw), 'ix': b64(F.astype('<u4'))}, 'hair': {'p': b64(V.astype('<f4')), 'n': b64(n.astype('<f4')), 'uv': b64(U.astype('<f4')), 'si': b64(hi), 'sw': b64(hw), 'ix': b64(I.astype('<u4')), 'sway': b64(np.array(SW, '<f4')), 'shade': b64(np.array(SH, '<f4'))}, 'tex': tex}, open(dst, 'w'))
print('hair tris', len(I) // 3, 'dock', dock, 'crest', K[0], K[-1], 'KB', {q_: sum(len(x) for x in t.values()) * 3 // 4096 for q_, t in tex.items()}); cv2.imwrite('/tmp/lock.png', hairp)
