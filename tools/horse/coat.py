# The stallion, step 2: a dapple-gray coat painted over the photographed skin that comes with the horse (every hair, vein and fold stays),
# and shade in the folds.   python coat.py workdir texdir ras.so
import sys, json, ctypes, numpy as np, cv2
w, tx, so = sys.argv[1:]; S = 2048; d = np.load(w + '/shape.npz'); J = json.load(open(w + '/shape.json')); LIB = ctypes.CDLL(so); pt = lambda a: a.ctypes.data_as(ctypes.c_void_p)
P, N, uv, F = d['P'].astype(np.float32), d['N'].astype(np.float32), d['uv'].astype(np.float32), d['F'].astype(np.int32); px = (np.stack([uv[:, 0], 1 - uv[:, 1]], 1) * S).astype(np.float32); at = np.concatenate([P, N], 1).astype(np.float32).copy(order='C'); O = np.zeros((S * S, 6), np.float32); M = np.zeros(S * S, np.uint8)
LIB.ras(S, len(F), pt(F.copy(order='C')), pt(px.copy(order='C')), 6, pt(at), pt(O), pt(M)); O = O.reshape(S, S, 6); M = M.reshape(S, S) > 0; X, Y, Z = O[..., 0], O[..., 1], O[..., 2]; NY = O[..., 4]
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, None) ** (1 / 2.4) - .055); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
im = cv2.imread(tx + '/tex_HorseMain4k00.png')[..., ::-1].astype(np.float32) / 255; bg = cv2.imread(tx + '/tex_HorseMain4k00.png')[2, 700].astype(int); t_ = (np.abs(cv2.imread(tx + '/tex_HorseMain4k00.png').astype(int) - bg).max(2) < 12).astype(np.uint8); t_ = cv2.dilate(cv2.morphologyEx(t_, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)), np.ones((11, 11), np.uint8)); _, lab = cv2.distanceTransformWithLabels(t_, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); y_, x_ = np.nonzero(t_ == 0); q_ = np.zeros(lab.max() + 1, int); q_[lab[y_, x_]] = np.arange(len(y_)); im = im[y_[q_[lab]], x_[q_[lab]]]   # where the photo ran out, carry its edge on
L = (lin(im) @ np.array([.2126, .7152, .0722], np.float32)).astype(np.float32); m = M.astype(np.float32)
def blur(a, s):   # a wide soft blur that only sees the horse
    k = max(1, int(s / 6)); z = lambda q: cv2.resize(q, (S // k, S // k), interpolation=cv2.INTER_AREA); g = lambda q: cv2.GaussianBlur(z(q), (0, 0), s / k); mm = m if a.ndim == 2 else m[..., None]; r = g(a * mm); q = g(m); r = r / np.maximum(q if a.ndim == 2 else q[..., None], 1e-3); return cv2.resize(r, (S, S), interpolation=cv2.INTER_CUBIC)
mx, mn = im.max(2), im.min(2); sat = (mx - mn) / np.maximum(mx, .02)
white = st(.34, .20, cv2.GaussianBlur(sat, (0, 0), 1.6)) * st(.50, .68, cv2.GaussianBlur(mx, (0, 0), 1.6)) * np.maximum(st(.40, .34, Y), st(.075, .055, abs(X)) * st(1.12, 1.2, Z) * st(1.5, 1.56, Y))
fine, mid = L / np.maximum(blur(L, 14), .01), blur(L, 14) / np.maximum(blur(L, 90), .01); fine = np.clip(fine, .45, 1.9); mid = np.clip(mid, .6, 1.5)
rng = np.random.default_rng(5)
def value(p, s, seed):   # soft 3-D noise
    G = np.random.default_rng(seed).random((48, 48, 48)).astype(np.float32); q = p / s + 100; i = np.floor(q).astype(int); f = (q - i).astype(np.float32); f = f * f * (3 - 2 * f); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + G[(i[:, 0] + a) % 48, (i[:, 1] + b) % 48, (i[:, 2] + c) % 48] * (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
    return r
ii = np.nonzero(M.ravel())[0]; p = np.stack([X, Y, Z], -1).reshape(-1, 3)[ii]; wp = p + .016 * np.stack([value(p, .05, k) - .5 for k in (1, 2, 3)], 1); C = .058; H = np.random.default_rng(9).random((32, 32, 32, 4)).astype(np.float32); q = wp / C + 40; c0 = np.floor(q).astype(int); F1 = np.full(len(p), 9., np.float32); R1 = np.zeros(len(p), np.float32)
for a in (-1, 0, 1):
    for b in (-1, 0, 1):
        for c in (-1, 0, 1): k = c0 + [a, b, c]; h = H[k[:, 0] % 32, k[:, 1] % 32, k[:, 2] % 32]; e = np.sqrt((((k + .15 + .7 * h[:, :3]) - q) ** 2).sum(1)); t = e < F1; F1[t] = e[t]; R1[t] = h[t, 3]
dap = np.zeros(S * S, np.float32); dap[ii] = st(.62, .18, F1) * (.45 + .55 * R1); dap = dap.reshape(S, S); big = np.zeros(S * S, np.float32); big[ii] = value(p, .17, 7); big = big.reshape(S, S)
side = st(.72, .95, Y) * st(1.60, 1.40, Y + .3 * (Z > .55) * (Z - .55)) ; body = st(-1.1, -.8, Z) * st(1.05, .55, Z) * st(.74, 1.0, Y); face = st(1.12, 1.28, Z) * st(1.35, 1.5, Y); leg = st(.92, .60, Y); neck = st(.6, .95, Z) * (1 - face)
g = .150 + .090 * (big - .5) * 2 * body + .085 * st(-.2, -.75, Z) * body - .035 * neck + .045 * face; g = g + dap * body * (.11 + .10 * st(-.1, -.7, Z)); g = g * (1 - .80 * leg); g = g * (1 - .45 * st(.95, .74, Y) * (1 - leg)) ; muz = st(1.42, 1.50, Z) * st(1.78, 1.60, Y); g = g * (1 - .55 * muz); under = st(.085, .04, abs(X)) * st(-.68, -.77, Z) * st(.80, .92, Y) * st(1.38, 1.28, Y); g = g * (1 - .85 * under); g = np.clip(g, .018, 1); mid = mid * (1 - under) + under; fine = fine * (1 - .6 * under) + .6 * under   # dark skin under the tail
v = g * fine ** 1.15 * mid ** .8; warm = np.array([1.035, 1.0, .955]); cool = np.array([.985, 1.0, 1.03]); k = st(.04, .30, v)[..., None]; col = v[..., None] * (cool * (1 - k) + warm * k)
wl = lin(im); wl = wl * (.30 + .70 * 1) ; wl = (wl @ np.array([.2126, .7152, .0722]))[..., None] * np.array([1.03, 1., .93]) * .86; hoof = st(.135, .105, Y); col = col * (1 - white[..., None]) + wl * white[..., None]; hf = lin(im) * .55; hf = hf * .5 + (hf @ np.array([.2126, .7152, .0722]))[..., None] * .5; col = col * (1 - hoof[..., None]) + hf * hoof[..., None]
np.save(w + '/pos.npy', O.astype(np.float16)); pad = np.zeros_like(col)
for s_ in (2, 6, 20, 60): b_ = blur(col.astype(np.float32), s_); q = cv2.GaussianBlur(m, (0, 0), s_) > .02; pad = np.where((pad.sum(2) == 0)[..., None] & q[..., None], b_, pad)
col = np.where(M[..., None], col, np.where(pad.sum(2, keepdims=True) > 0, pad, .1)); out = (np.clip(srgb(col), 0, 1) * 255 + .5).astype(np.uint8); cv2.imwrite(w + '/coat.png', out[..., ::-1]); print('coat', out[M].mean(0))
