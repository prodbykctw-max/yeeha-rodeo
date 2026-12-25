# Builds smooth, true-scale bull + rider meshes from signed-distance fields (marching cubes), with baked AO and vertex colors.
import numpy as np, json, base64, sys, time
from skimage import measure
rng = np.random.default_rng(11)
F = np.float32
def A(v): return np.array(v, F)
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25
def ell(P, c, r):
    q = (P - A(c)) / A(r); return (np.sqrt((q * q).sum(-1)) - 1) * min(r)
def cap(P, a, b, r1, r2=None):
    a = A(a); b = A(b); r2 = r1 if r2 is None else r2; ba = b - a; l2 = float(ba @ ba); pa = P - a
    t = np.clip((pa @ ba) / l2, 0, 1); d = np.sqrt(((pa - t[:, None] * ba) ** 2).sum(-1)); return d - (r1 + (r2 - r1) * t)
def sph(P, c, r): return np.sqrt(((P - A(c)) ** 2).sum(-1)) - r
# smooth random field for muscle/fold detail
NK = 18
K = rng.normal(0, 1, (NK, 3)).astype(F); K = K / np.linalg.norm(K, axis=1, keepdims=True) * rng.uniform(5, 31, (NK, 1)).astype(F); PH = rng.uniform(0, 6.28, NK).astype(F)
def noise(P): return (np.sin(P @ K.T + PH)).sum(-1) / np.sqrt(NK / 2)

class Part:
    """comps: list of (tag, fn(P,Q)->dist, group). Distances are smooth-unioned within the part with k."""
    def __init__(s, name, comps, k, bmin, bmax, h, pivot, mirror=False, cut=None, bump=0.0, color=None, subtract=None):
        import os as _os
        s.name, s.comps, s.k, s.bmin, s.bmax, s.h, s.pivot, s.cut, s.bump, s.color, s.sub = name, comps, k, A(bmin), A(bmax), h * float(_os.environ.get('VOX','1')), A(pivot), cut, bump, color, subtract
    def field(s, P, tags=False):
        Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); ds = [fn(P, Q) for (_, fn) in s.comps]
        d = ds[0]
        for x in ds[1:]: d = smin(d, x, s.k)
        if s.sub:
            for fn in s.sub: d = np.maximum(d, -fn(P, Q))
        if s.cut is not None: d = np.maximum(d, s.cut(P))
        if s.bump: d = d + s.bump * noise(P * 1.0)
        if tags: return d, np.argmin(np.stack(ds), 0)
        return d
    def build(s):
        t0 = time.time(); xs, ys, zs = [np.arange(s.bmin[i], s.bmax[i] + s.h, s.h, dtype=F) for i in range(3)]
        G = np.stack(np.meshgrid(xs, ys, zs, indexing='ij'), -1).reshape(-1, 3)
        V = np.empty(len(G), F); CH = 600000
        for i in range(0, len(G), CH): V[i:i + CH] = s.field(G[i:i + CH])
        V = V.reshape(len(xs), len(ys), len(zs))
        v, f, n, _ = measure.marching_cubes(V, 0, spacing=(s.h, s.h, s.h), gradient_direction='ascent', allow_degenerate=False)
        v = (v + s.bmin).astype(F)
        # normals from field gradient (outward), winding fixed to match
        e = s.h * .5; nn = np.stack([s.field(v + A(o) * e) - s.field(v - A(o) * e) for o in ((1, 0, 0), (0, 1, 0), (0, 0, 1))], -1)
        nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-8)
        fn_ = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); fa = nn[f].mean(1)
        flip = (fn_ * fa).sum(1) < 0; f[flip] = f[flip][:, ::-1]
        # AO from the field itself
        ao = np.ones(len(v), F)
        for hh, w in ((.02, .35), (.05, .3), (.11, .22), (.22, .13)):
            ao -= w * np.clip(1 - s.field(v + nn * hh) / hh, 0, 1)
        ao = np.clip(ao, .25, 1)
        d, tag = s.field(v, True)
        col = s.color(v, nn, tag, ao)
        # group faces by the tag of their first vertex
        ft = tag[f[:, 0]]; order = np.argsort(ft, kind='stable'); f = f[order]; ft = ft[order]
        groups = []; 
        for t in np.unique(ft):
            idx = np.where(ft == t)[0]; groups.append([s.comps[t][0], int(idx[0]) * 3, int(len(idx)) * 3])
        print(f'{s.name}: {len(v)} verts {len(f)} tris {time.time() - t0:.1f}s', flush=True)
        return dict(name=s.name, pivot=s.pivot.tolist(), v=(v - s.pivot).astype(F), n=nn.astype(F), c=col.astype(np.uint8), f=f.astype(np.uint32), groups=groups)

def lerp(a, b, t): return A(a) * (1 - t[:, None]) + A(b) * t[:, None]
def mottle(v, scale=1.0): return (noise(v * scale * 3.1) * .5 + .5)

# ---------------- STALLION (metres, +z forward, +y up, ground y=0) ----------------
def hide(v, n, tag, ao, comps_tags):
    base = lerp((20, 18, 22), (58, 52, 58), np.clip(mottle(v, 1.0) * .9 + .05, 0, 1))                    # black stallion, subtle sheen mottle
    belly = np.clip((1.0 - v[:, 1]) / .6, 0, 1)[:, None]; base = base * (1 - belly * .12) + A((70, 62, 64)) * belly * .12
    return base
def bull_color(v, n, tag, ao, names, head=False, pivot=(0, 0, 0)):
    w = v
    col = hide(w, n, tag, ao, names)
    nm = np.array([names[t] for t in tag])
    if head:
        blaze = (np.abs(w[:, 0]) < .030 + .012 * np.sin(w[:, 2] * 16)) & (w[:, 2] > 1.40) & (w[:, 1] > 1.50) & (w[:, 1] - 1.78 > -(w[:, 2] - 1.40) * 1.05 - .05) & (nm == 'hide')
        col[blaze] = A((228, 224, 220)) * .96
        col[(nm == 'hide') & (w[:, 1] - 1.45 < (w[:, 2] - 1.70) * 1.6) & (w[:, 2] > 1.66)] = A((40, 34, 38))                             # soft dark muzzle
    col[nm == 'hoof'] = A((26, 22, 24)); col[nm == 'hair'] = A((13, 11, 15)); col[nm == 'mane'] = A((13, 11, 15)); col[nm == 'ear'] = A((34, 30, 34))
    return np.clip(col * ao[:, None], 0, 255)
def Hm(name, pivot): return lambda v, n, tag, ao: bull_color(v, n, tag, ao, NAMES[name], head=(name == 'head'))
NAMES = {}
def mk(name, comps, **kw):
    NAMES[name] = [c[0] for c in comps]; return comps
body_c = mk('body', [
    ('hide', lambda P, Q: ell(Q, (0, 1.18, 0), (.30, .33, .72))),                               # barrel
    ('hide', lambda P, Q: ell(Q, (0, 1.20, .55), (.28, .36, .42))),                             # chest/shoulder
    ('hide', lambda P, Q: ell(Q, (0, 1.20, -.62), (.29, .34, .44))),                            # croup
    ('hide', lambda P, Q: ell(Q, (0, 1.46, .42), (.14, .15, .28))),                             # withers
    ('hide', lambda P, Q: cap(Q, (0, 1.26, .68), (0, 1.60, 1.22), .20, .135)),                  # raised neck
    ('hide', lambda P, Q: ell(Q, (.24, 1.02, .55), (.12, .24, .18))),                           # shoulder muscle
    ('hide', lambda P, Q: ell(Q, (.24, 1.02, -.66), (.13, .27, .24))),                          # haunch
    ('hide', lambda P, Q: ell(Q, (0, .92, -.02), (.24, .14, .62))),                             # underline
    ('hide', lambda P, Q: ell(Q, (0, 1.30, -.95), (.17, .2, .18))),                             # tail base mound
    ('mane', lambda P, Q: cap(Q, (0, 1.54, .55), (0, 1.84, 1.20), .075, .055)),                  # mane crest
    ('mane', lambda P, Q: cap(Q, (0, 1.46, .62), (0, 1.74, 1.12), .065, .05)),
    ('mane', lambda P, Q: ell(Q, (0, 1.58, .78), (.05, .14, .22)))])
HP = (0, 1.62, 1.30)
head_c = mk('head', [
    # Real horse head: long wedge held ~45 deg down, deep flat cheeks at the back, big soft muzzle at the end.
    ('hide', lambda P, Q: cap(Q, (0, 1.69, 1.24), (0, 1.75, 1.39), .122, .095)),                # throat/poll fill: flows out of the neck, no seam
    ('hide', lambda P, Q: cap(Q, (0, 1.78, 1.40), (0, 1.47, 1.74), .072, .058)),                # face: straight line from forehead to nose
    ('hide', lambda P, Q: ell(Q, (0, 1.79, 1.41), (.092, .055, .085))),                         # broad flat forehead between the eyes
    ('hide', lambda P, Q: ell(Q, (.068, 1.64, 1.42), (.042, .112, .118))),                      # flat round cheek R
    ('hide', lambda P, Q: ell(Q, (-.068, 1.64, 1.42), (.042, .112, .118))),                     # flat round cheek L
    ('hide', lambda P, Q: cap(Q, (0, 1.58, 1.40), (0, 1.43, 1.64), .070, .048)),                # lower jaw line
    ('hide', lambda P, Q: ell(Q, (0, 1.45, 1.765), (.072, .068, .078))),                        # big soft muzzle
    ('hide', lambda P, Q: ell(Q, (0, 1.395, 1.745), (.056, .036, .060))),                       # upper lip
    ('hide', lambda P, Q: ell(Q, (0, 1.36, 1.70), (.042, .030, .048))),                         # chin / lower lip
    ('hide', lambda P, Q: ell(Q, (.082, 1.735, 1.46), (.026, .030, .040))),                     # eye socket ridge R
    ('hide', lambda P, Q: ell(Q, (-.082, 1.735, 1.46), (.026, .030, .040))),                    # eye socket ridge L
    ('ear', lambda P, Q: cap(Q, (.052, 1.835, 1.355), (.068, 1.975, 1.375), .030, .007)),       # pricked ear R
    ('ear', lambda P, Q: cap(Q, (-.052, 1.835, 1.355), (-.068, 1.975, 1.375), .030, .007)),     # pricked ear L
    ('mane', lambda P, Q: ell(Q, (0, 1.83, 1.43), (.045, .04, .075)))])                         # forelock over the forehead
nostrils = [lambda P, Q: sph(Q, (.040, 1.462, 1.836), .019), lambda P, Q: sph(Q, (-.040, 1.462, 1.836), .019),
            lambda P, Q: cap(Q, (-.05, 1.378, 1.79), (.05, 1.378, 1.79), .006)]                    # nostrils + mouth line
def leg_c(front, upper):
    if front:
        if upper: return [('hide', lambda P, Q: smin(cap(Q, (.25, .94, .58), (.245, .52, .62), .092, .06), sph(Q, (.245, .51, .625), .055), .025))]
        return [('hide', lambda P, Q: smin(smin(cap(Q, (.245, .51, .625), (.245, .13, .65), .048, .037), sph(Q, (.245, .12, .655), .046), .025), cap(Q, (.245, .12, .655), (.245, .05, .70), .04, .038), .018)),
                ('hoof', lambda P, Q: ell(Q, (.245, .045, .705), (.055, .048, .075)))]
    if upper: return [('hide', lambda P, Q: smin(cap(Q, (.26, .98, -.70), (.25, .55, -.88), .11, .062), sph(Q, (.25, .53, -.88), .058), .025))]
    return [('hide', lambda P, Q: smin(smin(cap(Q, (.25, .53, -.88), (.25, .14, -.84), .05, .04), sph(Q, (.25, .12, -.835), .047), .025), cap(Q, (.25, .12, -.835), (.25, .05, -.78), .042, .038), .018)),
            ('hoof', lambda P, Q: ell(Q, (.25, .045, -.775), (.055, .048, .075)))]
tail_c = mk('tail', [('hair', lambda P, Q: cap(Q, (0, 1.32, -1.08), (0, .95, -1.26), .065, .085)),
    ('hair', lambda P, Q: cap(Q, (0, .95, -1.26), (0, .50, -1.30), .085, .045)),
    ('hair', lambda P, Q: ell(Q, (0, .48, -1.30), (.055, .14, .055)))])

def leftcut(P): return -P[:, 0] - .0
def rightcut(P): return P[:, 0] - .0
def sidesel(sgn):
    return (lambda P: -P[:, 0]) if sgn > 0 else (lambda P: P[:, 0])
def mirror_fn(fn, sgn):
    return lambda P, Q: fn(P, Q)
parts = []
parts.append(Part('body', body_c, .10, (-.56, .55, -1.2), (.56, 1.92, 1.42), .013, (0, 0, 0), color=Hm('body', (0, 0, 0)), bump=.003))
parts.append(Part('head', head_c, .045, (-.42, 1.3, 1.14), (.42, 2.08, 2.04), .008, HP, color=Hm('head', HP), subtract=nostrils, bump=.0012))
for front in (True, False):
    for upper in (True, False):
        for sgn in (1, -1):
            nm = ('f' if front else 'h') + ('u' if upper else 'l') + ('L' if sgn > 0 else 'R')
            pv = {(True, True): (.25, .94, .58), (True, False): (.245, .51, .625), (False, True): (.26, .98, -.70), (False, False): (.25, .53, -.88)}[(front, upper)]
            pv = (pv[0] * sgn, pv[1], pv[2]); comps = mk(nm, leg_c(front, upper))
            bmin = (0.04 if sgn > 0 else -.42, (-.01 if not upper else .42), (.42 if front else -1.06))
            bmax = ((.42 if sgn > 0 else -.04), (1.06 if upper else .60), (.82 if front else -.56))
            parts.append(Part(nm, comps, .028, bmin, bmax, .008, pv, cut=sidesel(sgn), color=Hm(nm, pv)))
parts.append(Part('tail', tail_c, .03, (-.14, .3, -1.45), (.14, 1.46, -.95), .008, (0, 1.32, -1.06), color=Hm('tail', (0, 1.32, -1.06))))

# ---------------- RIDER (170 cm; local frame: hip joint at origin, y up, z forward) ----------------
RS = {'skin': (158, 98, 68), 'jacket': (26, 22, 31), 'denim': (62, 92, 134), 'top': (150, 26, 40), 'belt': (26, 18, 16), 'gold': (216, 172, 72), 'boot': (20, 16, 22), 'lips': (146, 24, 50), 'hair': (20, 15, 15), 'bandana': (30, 28, 34)}
def rcolor(names):
    def f(v, n, tag, ao):
        nm = np.array([names[t] for t in tag]); col = np.zeros((len(v), 3), F)
        for k_, c in RS.items(): col[nm == k_] = A(c)
        sk = nm == 'skin'; col[sk] *= (1 + .06 * noise(v * 40))[sk][:, None]
        dn = nm == 'denim'; col[dn] *= (1 + .18 * noise(v * 90))[dn][:, None]
        return np.clip(col * ao[:, None], 0, 255)
    return f
hair_pts = []
r2 = np.random.default_rng(5)
for i in range(70):
    a = r2.uniform(0, 6.28); el = r2.uniform(-.15, 1.2); R = r2.uniform(.075, .125)
    hair_pts.append(((np.sin(a) * np.cos(el)) * R * 1.1, .72 + np.sin(el) * R * 1.2, .0 - abs(np.cos(a)) * np.cos(el) * R * .85 - .015 + (.03 if el > .9 else 0), r2.uniform(.032, .055)))
def hair_fn(P, Q):
    d = sph(P, hair_pts[0][:3], hair_pts[0][3])
    for hx, hy, hz, hr in hair_pts[1:]: d = smin(d, sph(P, (hx, hy, hz), hr), .03)
    return d
torso_c = mk('torso', [('denim', lambda P, Q: ell(Q, (0, .02, 0), (.18, .11, .128))), ('skin', lambda P, Q: ell(Q, (0, .20, 0), (.112, .13, .08))),
    ('skin', lambda P, Q: ell(Q, (0, .37, .005), (.15, .15, .095))), ('top', lambda P, Q: ell(Q, (.068, .335, .074), (.06, .052, .05))), ('jacket', lambda P, Q: ell(Q, (.155, .34, .035), (.05, .15, .075))),
    ('jacket', lambda P, Q: smin(sph(Q, (.185, .485, 0), .056), cap(Q, (.185, .485, 0), (.06, .52, -.01), .05, .05), .03)), ('jacket', lambda P, Q: ell(P, (0, .405, -.04), (.172, .15, .09))),
    ('skin', lambda P, Q: cap(P, (0, .50, 0), (0, .60, .01), .046, .04)), ('skin', lambda P, Q: ell(P, (0, .715, .012), (.086, .108, .096))),
    ('skin', lambda P, Q: ell(P, (0, .665, .03), (.064, .06, .07))), ('skin', lambda P, Q: ell(P, (0, .698, .1), (.013, .02, .022))),
    ('lips', lambda P, Q: ell(P, (0, .660, .094), (.024, .0095, .011))), ('belt', lambda P, Q: ell(P, (0, .105, 0), (.172, .02, .128))),
    ('gold', lambda P, Q: ell(P, (0, .105, .122), (.032, .022, .012))), ('hair', hair_fn),
    ('bandana', lambda P, Q: ell(P, (0, .775, .004), (.098, .02, .104))), ('bandana', lambda P, Q: sph(P, (.085, .775, -.085), .03))])
def arm_comps(sgn, hat):
    s = sgn
    if hat: sh, el, wr = (.175 * s, .485, 0), (.34 * s, .69, .05), (.30 * s, .92, .10)
    else: sh, el, wr = (.175 * s, .485, 0), (.25 * s, .27, .13), (.12 * s, .13, .30)
    return sh, [('jacket', lambda P, Q: smin(cap(P, sh, el, .052, .043), sph(P, sh, .052), .02)), ('skin', lambda P, Q: cap(P, el, wr, .04, .031)),
                ('skin', lambda P, Q: sph(P, (wr[0] - .005 * s, wr[1] + (.045 if hat else .0), wr[2] + (.02 if hat else .04)), .047)), ('jacket', lambda P, Q: sph(P, el, .047))]
sh_hat, arm_hat = arm_comps(1, True); sh_rope, arm_rope = arm_comps(-1, False)
hipL, kneeL, ankL, toeL = (.13, 0, 0), (.39, -.27, .18), (.42, -.68, .30), (.43, -.72, .52)
def leg_comps(sgn):
    s = sgn; hp = A((hipL[0] * s, 0, 0)); kn = A((kneeL[0] * s, kneeL[1], kneeL[2])); an = A((ankL[0] * s, ankL[1], ankL[2])); to = A((toeL[0] * s, toeL[1], toeL[2]))
    top = hp + (kn - hp) * .36; mid = hp + (kn - hp) * .52
    return [('denim', lambda P, Q: cap(P, hp, top, .098, .083)), ('skin', lambda P, Q: smin(cap(P, top, kn, .085, .066), sph(P, kn, .066), .02)),
            ('boot', lambda P, Q: smin(smin(cap(P, mid, kn, .082, .078), cap(P, kn, an, .075, .052), .03), smin(sph(P, an, .056), cap(P, an, to, .052, .044), .03), .03))]
for s_ in (1, -1):
    parts.append(Part('legR' if s_ < 0 else 'legL', mk('legR' if s_ < 0 else 'legL', leg_comps(s_)), .02, (-.1 if s_ > 0 else -.62, -.82, -.12), (.62 if s_ > 0 else .1, .1, .66), .007, (hipL[0] * s_, 0, 0), color=rcolor(NAMES['legR' if s_ < 0 else 'legL'])))
parts.append(Part('torso', torso_c, .02, (-.24, -.16, -.2), (.24, .9, .24), .006, (0, 0, 0), color=rcolor(NAMES['torso'])))
parts.append(Part('armHat', mk('armHat', arm_hat), .02, (-.1, -.05, -.12), (.5, 1.0, .25), .006, sh_hat, color=rcolor(NAMES['armHat'])))
parts.append(Part('armRope', mk('armRope', arm_rope), .02, (-.5, -.2, -.12), (.1, .6, .5), .006, sh_rope, color=rcolor(NAMES['armRope'])))

only = sys.argv[1:] 
out = {}; blobs = []; off = 0; meta = []
for p in parts:
    if only and p.name not in only: continue
    m = p.build(); entry = dict(name=m['name'], pivot=m['pivot'], groups=m['groups'], nv=len(m['v']), nf=len(m['f']))
    for key in ('v', 'n', 'c', 'f'):
        b = m[key].tobytes(); entry[key] = [off, len(b)]; blobs.append(b); off += len(b)
    meta.append(entry)
blob = b''.join(blobs)
open('meshes.js', 'w').write('export const MESH_META=' + json.dumps(meta) + ';\nexport const MESH_B64="' + base64.b64encode(blob).decode() + '";\n')
print('wrote meshes.js', len(blob) // 1024, 'KB binary')
