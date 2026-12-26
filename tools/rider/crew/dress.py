# Clothes for the crew. Every garment starts as a whole closed shell, is draped over the riding pose, and is cut to its real edges later (finish.py).
import sys,time,os,pickle; sys.path.insert(0,'.')
from pose import *
WHO=os.environ['WHO']; HERE=os.path.dirname(os.path.abspath(__file__)); OUT=f'{HERE}/{WHO}'; os.makedirs(OUT,exist_ok=True); MAN=WHO=='chad'
from scipy.spatial import cKDTree
clear(); V,VT,F,sk,J,W=load(); arm=rig(sk,J); body=mesh('body',V,VT,F['body'],W,arm); sc=bpy.context.scene; jh=lambda b:np.array(J[sk['bones'][b]['head']])
ride(arm); dg=bpy.context.evaluated_depsgraph_get(); P=np.array([v.co for v in body.evaluated_get(dg).data.vertices]); hx=arm.pose.bones['root'].head
near=P[(abs(P[:,0])<.03)&(abs(P[:,1]-hx.y)<.12)]; SEAT=(0,float(hx.y),float(near[:,2].min())); print('seat',SEAT)
N1,N2=46,84
def ease(t): return t*t*(3-2*t)
for f in list(range(1,N1+1,3))+[N1,N2]:
    k=ease(min(1,(f-1)/(N1-1))); ride(arm,k); arms(arm,SEAT,k)
    for p in arm.pose.bones: p.rotation_mode='QUATERNION'; p.keyframe_insert('rotation_quaternion',frame=f); p.keyframe_insert('location',frame=f)
sc.frame_start=1; sc.frame_end=N2
dom={}; best={}
for b,l in W.items():
    for i,w in l:
        if w>best.get(int(i),0): best[int(i)]=w; dom[int(i)]=b
T=F['helper-tights']; z=lambda i:V[i,2]
def pick(faces,fn): return [f for f in faces if all(fn(i) for i,_ in f)]
armb=lambda i: dom.get(i,'').startswith(('upperarm','lowerarm','wrist'))
def apply_mod(o,m): bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_move_to_index(modifier=m.name,index=0); bpy.ops.object.modifier_apply(modifier=m.name)
def subdiv(o,l): m=o.modifiers.new('sub','SUBSURF'); m.levels=l; apply_mod(o,m)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
BR=np.array([v.co for v in body.data.vertices]); BN=np.array([v.normal for v in body.data.vertices]); BK=cKDTree(BR)
def shape(o,gap,it=8,fac=.5,lock=None,widen=None):   # smooth the shell, then stand it off the body by gap(x,y,z)
    me=o.data; p=np.array([v.co for v in me.vertices]); E=np.array([e.vertices[:] for e in me.edges]); n=len(p); deg=np.bincount(E.ravel(),minlength=n)[:,None].astype(float); m=np.ones((n,1)) if lock is None else lock(p)[:,None]
    for _ in range(it):
        q=np.zeros_like(p); np.add.at(q,E[:,0],p[E[:,1]]); np.add.at(q,E[:,1],p[E[:,0]]); p=p+(q/deg-p)*fac*m
    if widen: p=widen(p)
    for _ in range(6):
        for v,c in zip(me.vertices,p): v.co=c
        me.update(); g=gap(p); d,i=BK.query(p,k=4); h=((p[:,None]-BR[i])*BN[i]).sum(2).max(1); nn=(BN[i]*(1/(d+1e-4))[...,None]).sum(1); nn/=np.linalg.norm(nn,axis=1)[:,None]; p=p+nn*np.clip(g-h,0,.03)[:,None]
    for v,c in zip(me.vertices,p): v.co=c
    me.update()
def cloth(o,pin,mass,bend,tension,shrink=0):
    g=o.vertex_groups.new(name='pin')
    for v in o.data.vertices:
        w=float(pin(*v.co))
        if w>0: g.add([v.index],min(1,w),'REPLACE')
    c=o.modifiers.new('cloth','CLOTH'); s=c.settings; s.quality=9; s.mass=mass; s.bending_stiffness=bend; s.tension_stiffness=s.compression_stiffness=tension; s.shear_stiffness=tension*.5; s.vertex_group_mass='pin'; s.pin_stiffness=1; s.shrink_min=shrink; s.air_damping=2
    c.collision_settings.distance_min=.003; c.collision_settings.collision_quality=3; c.collision_settings.use_self_collision=False; c.point_cache.frame_start=1; c.point_cache.frame_end=N2
hip=jh('upperleg01.L')[2]; knee=jh('lowerleg01.L')[2]; nk=jh('neck01'); sh=jh('upperarm01.L'); wr=jh('wrist.L'); el=jh('lowerarm01.L')
# trousers: easy through the thigh, straight from the knee to the boot
jeans=mesh('jeans',V,VT,pick(T,lambda i: .045<z(i)<hip+.115 and not armb(i)),W,arm); subdiv(jeans,1)
if MAN: jg=lambda p:.007+.012*sm(hip,hip-.25,p[:,2])+.016*sm(knee+.02,.12,p[:,2])
else:   jg=lambda p:.006+.010*sm(hip,hip-.25,p[:,2])+.018*sm(knee+.02,.12,p[:,2])
shape(jeans,jg,6); cloth(jeans,lambda x,y,q: 1 if q>hip+.075 else (.35 if q>hip-.03 else (.55 if q<.16 else 0)),.40,5,28,-.02)
# jacket: one closed shell, collar to hip, shoulder to wrist
jacket=mesh('jacket',V,VT,pick(T,lambda i: (z(i)<nk[2]-.004 or armb(i)) and (armb(i) or z(i)>hip-.045)),W,arm); subdiv(jacket,1)
tor=lambda p:1-sm(sh[0]-.02,sh[0]+.05,abs(p[:,0]))
def straight(p):   # a jacket hangs from the chest and shoulder blades, it does not follow the waist
    q=p.copy(); t=tor(p)>.5; zc=nk[2]-.17; ring=p[t&(abs(p[:,2]-zc)<.02)]; yc=ring[:,1].mean(); a0=np.arctan2(ring[:,0],-(ring[:,1]-yc)); r0=np.hypot(ring[:,0],ring[:,1]-yc); a=np.arctan2(p[:,0],-(p[:,1]-yc)); r=np.hypot(p[:,0],p[:,1]-yc)
    w=np.exp(-(np.angle(np.exp(1j*(a[:,None]-a0[None])))/.22)**2); R0=(w*r0).sum(1)/w.sum(1); k=(.93 if MAN else .80); want=R0*(k+(.03 if MAN else .10)*sm(hip+.18,hip+.05,p[:,2])); s=np.where(t&(p[:,2]<zc),sm(zc,zc-.10,p[:,2]),0); g=np.maximum(0,want-r)*s; u=np.stack([np.sin(a),-np.cos(a),0*a],1); return q+u*g[:,None]
shape(jacket,lambda p:(.016 if MAN else .012)-(.005 if MAN else .003)*sm(sh[0]-.01,sh[0]+.05,abs(p[:,0])),14,lock=lambda p:.35+.65*tor(p),widen=straight)
cloth(jacket,lambda x,y,q: (.95 if q>nk[2]-.055 and abs(x)<sh[0]*.75 else .35 if q>nk[2]-.16 and abs(x)<sh[0] else .5 if abs(x)>wr[0]-.05 else .30 if q<hip+.06 and abs(x)<.25 else .05),.6,(16 if MAN else 22),36,-.02)
body.modifiers.new('col','COLLISION'); body.collision.thickness_outer=.0095; body.collision.cloth_friction=12
t0=time.time()
for f in range(1,N2+1): sc.frame_set(f)
print('sim',time.time()-t0)
dg=bpy.context.evaluated_depsgraph_get()
def bake(o): m=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); n=bpy.data.objects.new(o.name+'_r',m); [n.vertex_groups.new(name=g.name) for g in o.vertex_groups]; bpy.context.collection.objects.link(n); return n
for o in (body,jeans,jacket): bake(o)
# shirt: close to the body, from the belt to (on her) the top of the neck
top=nk[2]+(.012 if MAN else .075)
tank=mesh('tank',V,VT,pick(T if MAN else F['body'],lambda i: hip+.03<z(i)<top and not dom.get(i,'').startswith(('lowerarm','wrist','finger','metacarpal')) and abs(V[i,0])<sh[0]+.04),W,arm); subdiv(tank,1)
shape(tank,lambda p:.0055+.002*sm(nk[2]-.05,nk[2]-.2,p[:,2]),10,lock=lambda p:.25+.75*sm(nk[2]+.02,nk[2]-.06,p[:,2])); dg=bpy.context.evaluated_depsgraph_get(); bake(tank)
pickle.dump(dict(SEAT=SEAT,mats={p.name:[list(r) for r in (p.matrix@arm.data.bones[p.name].matrix_local.inverted())] for p in arm.pose.bones},heads={p.name:list(p.head) for p in arm.pose.bones},tails={p.name:list(p.tail) for p in arm.pose.bones}),open(f'{OUT}/pose.pkl','wb'))
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/dressed.blend')
