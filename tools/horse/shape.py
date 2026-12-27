# The stallion, step 1: takes the public-domain rigged horse (Lyndon Daniels, rigged by ChadM, CC0, opengameart.org/content/rigged-horse),
# turns it to the game's axes and size, makes it leaner, lifts the neck, gives it nine moving joints, and smooths it once.
#   python -I shape.py riggedHorse.blend workdir          (needs bpy, numpy)
import bpy, sys, json, numpy as np
src, out = sys.argv[-2:]; bpy.ops.wm.open_mainfile(filepath=src, load_ui=False)
o = bpy.data.objects['Plane']; me = o.data; M = np.array(o.matrix_world); n = len(me.vertices)
V = np.empty(n * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
G = {g.name: g.index for g in o.vertex_groups}; W = np.zeros((n, len(G)))
for v in me.vertices:
    for g in v.groups: W[v.index, g.group] = g.weight
W /= np.maximum(W.sum(1, keepdims=True), 1e-6); g = lambda *k: sum(W[:, G[x]] for x in k)
S = .2; lo = V[:, 2].min(); T = lambda p: np.c_[p[:, 0] * S * .855, (p[:, 2] - lo) * S, -p[:, 1] * S]   # x right, y up, z forward, metres; the back line already matches the saddle
P = T(V); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
E = np.array([e.vertices[:] for e in me.edges])
def soft(w, k=4):
    for _ in range(k):
        s = np.zeros_like(w); c = np.zeros(n); np.add.at(s, E[:, 0], w[E[:, 1]]); np.add.at(s, E[:, 1], w[E[:, 0]]); np.add.at(c, E[:, 0], 1); np.add.at(c, E[:, 1], 1); w = .5 * w + .5 * s / np.maximum(c, 1)
    return w
# ---- joints (rest place). In the source file "L" is on the -x side
J = {'neckA': [0, 1.36, .70], 'neckB': [0, 1.56, 1.02], 'head': [0, 1.74, 1.34], 'tail': [0, 1.46, -.93]}; X = .235
for s, q in (('L', 1), ('R', -1)): J.update({f'fu{s}': [q * X, 1.02, .50], f'fl{s}': [q * X, .50, .425], f'ff{s}': [q * X, .215, .375], f'hu{s}': [q * X, 1.10, -.60], f'hl{s}': [q * X, .555, -.625], f'hf{s}': [q * X, .225, -.53]})
B = ['body'] + list(J); D = {b: np.zeros(n) for b in B}; y, z = P[:, 1], P[:, 2]
for s, r in (('L', 'R'), ('R', 'L')):
    leg = soft(g(f'Bone_{r}.001', f'Bone_{r}.002') + g(f'Bone_{r}') * st(1.38, .98, y)); D['F' + s] = leg
    leg = soft(g(f'Bone_{s}.004', f'Bone_{s}.005') + g(f'Bone_{s}.003') * st(1.42, 1.0, y)); D['H' + s] = leg   # the hind bones are named the other way round
for s in 'LR':
    sx = (P[:, 0] > 0) == (s == 'L')
    for k, K in (('F', 'f'), ('H', 'h')):
        w = np.where(sx, D.pop(k + s), 0.); knee, fet = J[K + 'l' + s], J[K + 'f' + s]; a, b = st(knee[1] + .055, knee[1] - .055, y), st(fet[1] + .045, fet[1] - .045, y); D[K + 'u' + s] = w * (1 - a); D[K + 'l' + s] = w * a * (1 - b); D[K + 'f' + s] = w * a * b
legs = sum(D[k + q + s] for k in 'fh' for q in 'ulf' for s in 'LR'); hd = soft(g('Bone.002', 'Bone.005', 'Bone.001_L', 'Bone.001_R'), 6)
ax = np.array([.45, .893]); t = (y - 1.36) * ax[0] + (z - .70) * ax[1]; free = np.clip(1 - legs, 0, 1); a, b = st(-.16, .20, t), st(.18, .56, t)
D['head'] = hd * free; r = free * (1 - hd); D['neckA'] = r * a * (1 - b); D['neckB'] = r * a * b; D['body'] = free * (1 - hd) * (1 - a)
# ---- leaner legs and feet: this was a cart horse
for s in 'LR':
    for K in 'fh':
        c = [np.array(J[K + q + s]) for q in 'ulf'] + [np.array(J[K + 'f' + s]) + [0, -.21, .05 if K == 'f' else .04]]; w = D[K + 'l' + s] + D[K + 'f' + s] + D[K + 'u' + s] * st(1.0, .60, y); ys = [p[1] for p in c][::-1]; m = w > .02
        side = (P[:, 0] > 0) == (s == 'L'); cx = np.zeros(n); cz = np.zeros(n)
        for yy in np.arange(-.02, 1.2, .02):
            q = m & side & (abs(y - yy) < .03); 
            if q.sum() < 4: continue
            u = m & side & (abs(y - yy) <= .0101); cx[u] = (P[q, 0].min() + P[q, 0].max()) / 2; cz[u] = (z[q].min() + z[q].max()) / 2
        k = w * (.13 + .05 * st(.22, .05, y)); f = m & side & (cx != 0); P[f, 0] += (cx - P[:, 0])[f] * k[f]; P[f, 2] += (cz - P[:, 2])[f] * k[f]
# ---- carriage: lift the neck, tuck the chin
def rx(p, c, a): q = p - c; ca, sa = np.cos(a), np.sin(a); return np.c_[q[:, 0], q[:, 1] * ca - q[:, 2] * sa, q[:, 1] * sa + q[:, 2] * ca] + c   # + tips the nose down
R = lambda a: np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
def chain(rot): # rest -> posed for the neck
    A, Bn, H = (np.array(J[k]) for k in ('neckA', 'neckB', 'head')); ra, rb, rh = rot; Ra = R(ra); fa = lambda p: (p - A) @ Ra.T + A; Rb = Ra @ R(rb); b0 = fa(Bn); fb = lambda p: (p - Bn) @ Rb.T + b0; Rh = Rb @ R(rh); h0 = fb(H); fh = lambda p: (p - H) @ Rh.T + h0; return fa, fb, fh, b0, h0
fa, fb, fh, b0, h0 = chain((-.20, -.10, .26)); tot = sum(D[b] for b in D)
for b in D: D[b] = D[b] / np.maximum(tot, 1e-6)
P = P + D['neckA'][:, None] * (fa(P) - P) + D['neckB'][:, None] * (fb(P) - P) + D['head'][:, None] * (fh(P) - P); J['neckB'] = b0.tolist(); J['head'] = h0.tolist()
eyes = [fh(T(np.array([list(bpy.data.objects[k].matrix_world.translation)])))[0].tolist() for k in ('Sphere', 'Sphere.002')]
# ---- write back, smooth once with everything carried along
o.modifiers.clear(); o.vertex_groups.clear(); o.parent = None; o.matrix_world = np.eye(4).tolist(); me.vertices.foreach_set('co', P.ravel()); names = [b for b in B if b != 'tail']
import bmesh   # the model is open under the tail: close it
bm = bmesh.new(); bm.from_mesh(me); ed = [e for e in bm.edges if e.is_boundary and max(v.co[2] for v in e.verts) < -.5]; print('open edges', len(ed), 'of', sum(e.is_boundary for e in bm.edges)); lay = bm.loops.layers.uv.active; near = {v: v.link_loops[0][lay].uv.copy() for e in ed for v in e.verts}
fs = bmesh.ops.holes_fill(bm, edges=ed, sides=0)['faces']; print('closed with', len(fs))
for f in fs:
    u0 = near[f.verts[0]]
    for l in f.loops: l[lay].uv = u0
    f.smooth = True
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
for b in names:
    vg = o.vertex_groups.new(name=b)
    for i in np.nonzero(D[b] > .004)[0]: vg.add([int(i)], float(D[b][i]), 'REPLACE')
for k in list(bpy.data.objects):
    if k is not o: bpy.data.objects.remove(k)
bpy.context.view_layer.objects.active = o; o.hide_set(False); mo = o.modifiers.new('s', 'SUBSURF'); mo.levels = 1; mo.render_levels = 1; dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); m2 = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
o.modifiers.clear(); o.data = m2; m2.calc_loop_triangles(); nv = len(m2.vertices); v = np.empty(nv * 3); m2.vertices.foreach_get('co', v); nr = np.empty(nv * 3); m2.vertices.foreach_get('normal', nr); nl = len(m2.loops); uv = np.empty(nl * 2); m2.uv_layers[0].data.foreach_get('uv', uv); lv = np.empty(nl, int); m2.loops.foreach_get('vertex_index', lv); tl = np.empty(len(m2.loop_triangles) * 3, int); m2.loop_triangles.foreach_get('loops', tl)
w = np.zeros((nv, len(names)))
for q in m2.vertices:
    for e in q.groups: w[q.index, e.group] = e.weight
key = np.c_[lv, np.round(uv.reshape(-1, 2) * 8192).astype(int)]; u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); vi = lv[first]
np.savez(out + '/shape.npz', P=v.reshape(-1, 3)[vi], N=nr.reshape(-1, 3)[vi], uv=uv.reshape(-1, 2)[first], W=w[vi], F=inv[tl].reshape(-1, 3)); json.dump({'bones': names, 'J': J, 'eyes': eyes}, open(out + '/shape.json', 'w')); print('points', len(vi), 'tris', len(tl) // 3, 'neck', b0, h0, eyes)
