# Loads the CC0 MakeHuman body, shapes it, rigs it with the full skeleton.
import os,bpy, json, numpy as np, math
from mathutils import Matrix, Vector, Quaternion
MH='/home/claude/mh/core/makehuman/data/'
# ---- three bodies out of the same MakeHuman CC0 base. t(target, weight)
MA='macrodetails/'
def body_laya(t):
    M=MA
    t(M+'african-female-young',.55); t(M+'caucasian-female-young',.30); t(M+'asian-female-young',.15)
    t(M+'universal-female-young-averagemuscle-averageweight',.75); t(M+'universal-female-young-maxmuscle-minweight',.25)
    t(M+'proportions/female-young-averagemuscle-averageweight-idealproportions',.6)
    for f,w in {'head/head-oval':.5,'head/head-fat-decr':.35,'chin/chin-triangle':.35,'mouth/mouth-upperlip-volume-incr':.7,'mouth/mouth-lowerlip-volume-incr':.6,'mouth/mouth-angles-up':.35,'mouth/mouth-cupidsbow-incr':.45,'mouth/mouth-laugh-lines-out':.6,'head/head-age-decr':.35,'chin/chin-width-decr':.30,'chin/chin-height-decr':.15,'mouth/mouth-philtrum-volume-incr':.25,'nose/nose-hump-decr':.3,'nose/nose-base-up':.15,'neck/neck-double-decr':.3,
      'nose/nose-scale-horiz-decr':.35,'nose/nose-width3-decr':.25,'neck/neck-scale-vert-incr':.35,'neck/neck-scale-horiz-decr':.2}.items(): t(f,w)
    for s in 'lr':
        for f,w in {'cheek-bones-incr':.55,'cheek-volume-incr':.18,'cheek-inner-incr':.25}.items(): t(f'cheek/{s}-{f}',w)
        for f,w in {'eye-corner2-up':.45,'eye-scale-incr':.45,'eye-bag-decr':.6}.items(): t(f'eyes/{s}-{f}',w)
def body_chad(t):      # broad, solid man: thick neck, square jaw, straight waist
    for f,w in {'african-male-young':.42,'caucasian-male-young':.43,'asian-male-young':.15}.items(): t(MA+f,w)
    t(MA+'universal-male-young-maxmuscle-averageweight',.18); t(MA+'universal-male-young-averagemuscle-maxweight',.20); t(MA+'universal-male-young-averagemuscle-averageweight',.62)
    t(MA+'proportions/male-young-averagemuscle-averageweight-idealproportions',.7)
    for f,w in {'head/head-square':.40,'head/head-fat-incr':.16,'chin/chin-width-incr':.30,'chin/chin-prominent-incr':.15,'neck/neck-scale-horiz-incr':.30,'neck/neck-scale-depth-incr':.2,'nose/nose-scale-horiz-incr':.18,'nose/nose-hump-decr':.2,'mouth/mouth-lowerlip-volume-incr':.2,'mouth/mouth-angles-up':.2}.items(): t(f,w)
    for s in 'lr':
        for f,w in {'cheek-volume-incr':.15,'cheek-bones-incr':.2}.items(): t(f'cheek/{s}-{f}',w)
        t(f'eyes/{s}-eye-bag-decr',.5)
def body_theda(t):     # a grown woman with a full round face and high cheeks
    t(MA+'african-female-young',.92); t(MA+'caucasian-female-young',.08)
    t(MA+'universal-female-young-averagemuscle-averageweight',.45); t(MA+'universal-female-young-minmuscle-averageweight',.35); t(MA+'universal-female-young-averagemuscle-maxweight',.20)
    t(MA+'proportions/female-young-averagemuscle-averageweight-idealproportions',.7)
    for f,w in {'head/head-oval':.35,'head/head-round':.20,'mouth/mouth-upperlip-volume-incr':.45,'mouth/mouth-lowerlip-volume-incr':.40,'mouth/mouth-angles-up':.40,'mouth/mouth-cupidsbow-incr':.35,'nose/nose-hump-decr':.3,'nose/nose-scale-horiz-decr':.15,'neck/neck-double-decr':.3,'neck/neck-scale-vert-incr':.25,'head/head-age-decr':.2,'chin/chin-width-decr':.2}.items(): t(f,w)
    for s in 'lr':
        for f,w in {'cheek-bones-incr':.55,'cheek-volume-incr':.28}.items(): t(f'cheek/{s}-{f}',w)
        for f,w in {'eye-corner2-up':.40,'eye-scale-incr':.45,'eye-bag-decr':.6}.items(): t(f'eyes/{s}-{f}',w)
BODY=dict(laya=body_laya,chad=body_chad,theda=body_theda)
def load():
    V=[];VT=[];F={};g=''
    for l in open(MH+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': VT.append([float(x) for x in p[1:3]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f': F.setdefault(g,[]).append([tuple(int(q or 0)-1 for q in (c.split('/')+['0'])[:2]) for c in p[1:]])
    V=np.array(V); VT=np.array(VT)
    def t(f,w):
        for l in open(MH+'targets/'+f+'.target'):
            p=l.split()
            if len(p)==4 and p[0].isdigit(): V[int(p[0])]+=np.array([float(x) for x in p[1:]])*w
    M='macrodetails/'
    BODY[os.environ.get('WHO','laya')](t)
    sk=json.load(open(MH+'rigs/default.mhskel')); J={k:V[v].mean(0) for k,v in sk['joints'].items()}; W=json.load(open(MH+'rigs/default_weights.mhw'))['weights']
    b=np.unique([i for f in F['body'] for i,_ in f]); lo=V[b,1].min(); S=1.68/(V[b,1].max()-lo)
    fix=lambda v:np.stack([v[...,0],-v[...,2],v[...,1]-lo],-1)*S     # to Blender: z up, she faces -y
    return fix(V),VT,F,sk,{k:fix(v) for k,v in J.items()},W
def mesh(name,V,VT,faces,W,arm=None):
    ids=sorted({i for f in faces for i,_ in f}); m={i:k for k,i in enumerate(ids)}
    me=bpy.data.meshes.new(name); me.from_pydata(V[ids].tolist(),[],[[m[i] for i,_ in f] for f in faces]); uv=me.uv_layers.new(name='uv'); k=0
    uvs=[VT[t] for f in faces for _,t in f]; uv.data.foreach_set('uv',np.array(uvs).ravel()); me.polygons.foreach_set('use_smooth',[True]*len(faces)); me.update()
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    for b,l in W.items():
        vg=None
        for i,w in l:
            if int(i) in m and w>1e-4:
                vg=vg or o.vertex_groups.new(name=b); vg.add([m[int(i)]],w,'REPLACE')
    if arm: a=o.modifiers.new('arm','ARMATURE'); a.object=arm; a.use_deform_preserve_volume=True
    return o
def rig(sk,J):
    a=bpy.data.armatures.new('rig'); o=bpy.data.objects.new('rig',a); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active=o; bpy.ops.object.mode_set(mode='EDIT')
    for n,b in sk['bones'].items():
        e=a.edit_bones.new(n); e.head=J[b['head']]; e.tail=J[b['tail']]
        if (e.tail-e.head).length<1e-4: e.tail=e.head+Vector((0,0,.01))
    for n,b in sk['bones'].items():
        if b['parent']: a.edit_bones[n].parent=a.edit_bones[b['parent']]
    bpy.ops.object.mode_set(mode='OBJECT'); return o
def rot(arm,bone,axis,deg):   # turn a bone about a world axis through its own joint, on top of what it already has
    p=arm.pose.bones[bone]; bpy.context.view_layer.update(); h=p.matrix.translation.copy(); R=Matrix.Rotation(math.radians(deg),4,Vector(axis)); p.matrix=Matrix.Translation(h)@R@Matrix.Translation(-h)@p.matrix; bpy.context.view_layer.update()
def aim(arm,bone,d,frm=None):  # point a bone (joint to next joint) along a world direction
    p=arm.pose.bones[bone]; bpy.context.view_layer.update(); a=(frm or (p.tail-p.head)).normalized(); q=a.rotation_difference(Vector(d).normalized()); h=p.head.copy(); p.matrix=Matrix.Translation(h)@q.to_matrix().to_4x4()@Matrix.Translation(-h)@p.matrix; bpy.context.view_layer.update()
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
