import sys,time; sys.path.insert(0,'.')
from pose import *
clear(); V,VT,F,sk,J,W=load(); arm=rig(sk,J); body=mesh('body',V,VT,F['body'],W,arm); sc=bpy.context.scene
ride(arm); dg=bpy.context.evaluated_depsgraph_get(); P=np.array([v.co for v in body.evaluated_get(dg).data.vertices]); hx=arm.pose.bones['root'].head
near=P[(abs(P[:,0])<.03)&(abs(P[:,1]-hx.y)<.12)]; SEAT=(0,float(hx.y),float(near[:,2].min())); print('seat',SEAT)
N1,N2=46,80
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
armb=lambda i: dom.get(i,'').startswith(('upperarm','lowerarm','shoulder','wrist'))
def tune(o,fn,iters=0):   # push along normals by fn(x,y,z)
    me=o.data; n=np.array([v.normal for v in me.vertices]); p=np.array([v.co for v in me.vertices]); d=np.array([fn(*q) for q in p]); 
    for v,q in zip(me.vertices,p+n*d[:,None]): v.co=q
    me.update()
def subdiv(o,l):
    m=o.modifiers.new('sub','SUBSURF'); m.levels=l; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_move_to_index(modifier='sub',index=0); bpy.ops.object.modifier_apply(modifier='sub')
def relax(o,it,fac=.5):
    m=o.modifiers.new('sm','SMOOTH'); m.factor=fac; m.iterations=it; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_move_to_index(modifier='sm',index=0); bpy.ops.object.modifier_apply(modifier='sm')
def cloth(o,pin,mass,bend,tension,shrink=0,press=0):
    g=o.vertex_groups.new(name='pin')
    for v in o.data.vertices:
        w=pin(*v.co)
        if w>0: g.add([v.index],w,'REPLACE')
    c=o.modifiers.new('cloth','CLOTH'); s=c.settings; s.quality=9; s.mass=mass; s.bending_stiffness=bend; s.tension_stiffness=s.compression_stiffness=tension; s.shear_stiffness=tension*.5; s.vertex_group_mass='pin'; s.pin_stiffness=1; s.shrink_min=shrink; s.air_damping=2
    c.collision_settings.distance_min=.003; c.collision_settings.collision_quality=3; c.collision_settings.use_self_collision=False; c.point_cache.frame_start=1; c.point_cache.frame_end=N2; return c
lerp=lambda a,b,t:a+(b-a)*max(0,min(1,t))
# jeans: snug on hip and thigh, straight below the knee, tucked into boots
jeans=mesh('jeans',V,VT,pick(T,lambda i: .17<z(i)<1.015 and not armb(i)),W,arm); subdiv(jeans,1); tune(jeans,lambda x,y,q: .005+.012*max(0,1-abs(q-.50)/.22)+(.006 if q<.5 else 0)); cloth(jeans,lambda x,y,q: 1 if q>.965 else (.35 if q>.86 else (.6 if q<.27 else 0)),.35,3.2,26,-.035)
# cropped biker jacket, worn open
def jk(i):
    x,y,q=V[i]; front=y<J[sk['bones']['spine01']['head']][1]
    if dom.get(i,'').startswith('wrist') : return False
    if armb(i): return True
    if q<1.03 or q>1.405: return False
    return not (front and abs(x)<lerp(.030,.062,(q-1.03)/.3))
jacket=mesh('jacket',V,VT,pick(T,jk),W,arm); subdiv(jacket,1); relax(jacket,3); tune(jacket,lambda x,y,q: .013+.006*(abs(x)>.17)); cloth(jacket,lambda x,y,q: .85 if q>1.36 and abs(x)<.15 else (.25 if q>1.28 and abs(x)<.15 else (.5 if abs(x)>.40 else .04)),.55,6,30,-.05)
c=body.modifiers.new('col','COLLISION'); body.collision.thickness_outer=.004; body.collision.cloth_friction=12
t0=time.time()
for f in range(1,N2+1): sc.frame_set(f)
print('sim',time.time()-t0)
# freeze everything in the riding pose
dg=bpy.context.evaluated_depsgraph_get(); out={}
def bake(o): m=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); n=bpy.data.objects.new(o.name+'_r',m); [n.vertex_groups.new(name=g.name) for g in o.vertex_groups]; bpy.context.collection.objects.link(n); return n
R=[bake(o) for o in (body,jeans,jacket)]
eyes=[bake(mesh(n,V,VT,F[n],W,arm)) for n in ('helper-l-eye','helper-r-eye')]
tank=mesh('tank',V,VT,pick(T,lambda i: .925<z(i)<1.36 and not dom.get(i,'').startswith(('upperarm','lowerarm')) and not (V[i,1]<J[sk['bones']['spine01']['head']][1] and z(i)>1.265+.9*max(0,abs(V[i,0])-.05)) and abs(V[i,0])<.135),W,arm); subdiv(tank,1); relax(tank,2); tune(tank,lambda x,y,q:.0045 if q>1.0 else .002); tank=bake(tank)
for o in (body,jeans,jacket,bpy.data.objects['tank'],bpy.data.objects['helper-l-eye'],bpy.data.objects['helper-r-eye']): o.hide_render=o.hide_viewport=True
import pickle; pickle.dump(dict(SEAT=SEAT,mats={p.name:[list(r) for r in (p.matrix@arm.data.bones[p.name].matrix_local.inverted())] for p in arm.pose.bones},heads={p.name:list(p.head) for p in arm.pose.bones},tails={p.name:list(p.tail) for p in arm.pose.bones}),open('pose.pkl','wb'))
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/rider/dressed.blend')
