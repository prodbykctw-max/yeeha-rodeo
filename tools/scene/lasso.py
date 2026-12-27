# The loading rope: a real three-strand lariat, modelled strand by strand and lit like it is lying in the arena. python lasso.py out.png [samples] [width]
import bpy,numpy as np,sys,json,os
from mathutils import Vector
out,spp,W=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); PH=os.environ.get('RAW','/home/claude/ph/')
def spline(P,n):     # smooth curve through the points
    P=np.array(P,float); k=len(P); T=np.linspace(0,k-1,n); out_=[]
    for t in T:
        i=min(int(t),k-2); f=t-i; p0,p1,p2,p3=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,k-1)]; out_.append(.5*((2*p1)+(-p0+p2)*f+(2*p0-5*p1+4*p2-p3)*f*f+(-p0+3*p1-3*p2+p3)*f**3))
    return np.array(out_)
def even(C,step): d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; s=np.arange(0,d[-1],step); return np.stack([np.interp(s,d,C[:,k]) for k in range(3)],1)
R=.040   # rope thickness (radius) in picture units; the picture is about 4 wide
# the lay: in from the lower right, through the eye, round the big loop, back to the eye, which is tied round the rope
tail=[(2.05,-1.32,R),(1.55,-1.30,R),(1.05,-1.10,R),(.72,-.86,R*1.4),(.50,-.64,R*2.6),(.30,-.44,R*3.0)]
th=np.radians(np.linspace(-62,-62+338,26)); loop=[(-.12+1.42*np.cos(a)+.06*np.sin(3*a),.42+.92*np.sin(a)+.05*np.cos(2*a+.5),R+.010*(1+np.sin(5*a))) for a in th][1:]
loop=[(x,y,z) for x,y,z in loop]
eye=[(.18,-.55,R),(.34,-.70,R),(.52,-.78,R),(.66,-.70,R*1.1),(.66,-.54,R*2.2),(.52,-.44,R*4.2),(.36,-.46,R*4.6),(.22,-.56,R*3.6)]
C=even(spline(tail+loop+eye,6000),.004); L=len(C)*.004; print('rope length',round(L,2))
def tube(C,r,sides,phase=None,off=0.,pitch=1.,ang0=0.):      # sweeps a round along the line; with off>0 it winds round the line as a strand
    T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; N=np.zeros_like(T); n=np.cross(T[0],[0,0,1.]); n/=np.linalg.norm(n); N[0]=n
    for i in range(1,len(C)): n=N[i-1]-T[i]*(N[i-1]@T[i]); N[i]=n/np.linalg.norm(n)
    B=np.cross(T,N); s=np.arange(len(C))*np.linalg.norm(C[1]-C[0])
    if off: a=ang0+2*np.pi*s/pitch; C=C+off*(np.cos(a)[:,None]*N+np.sin(a)[:,None]*B); return tube(C,r,sides)
    a=np.linspace(0,2*np.pi,sides,endpoint=False); V=(C[:,None]+r*(np.cos(a)[None,:,None]*N[:,None]+np.sin(a)[None,:,None]*B[:,None])).reshape(-1,3); n,m=len(C),sides; i,j=np.meshgrid(np.arange(n-1),np.arange(m),indexing='ij'); q=np.stack([i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j],-1).reshape(-1,4); uv=np.stack([np.repeat(s,m),np.tile(a/(2*np.pi),n)],1); return V,q,uv
def mesh(name,V,q,uv,mat):
    me=bpy.data.meshes.new(name); me.from_pydata(V.tolist(),[],q.tolist()); l=me.uv_layers.new(); vi=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',vi); u=uv[vi].copy(); f=u.reshape(-1,4,2); wrap=(f[...,1].max(1)-f[...,1].min(1))>.5; f[wrap,:,1]=np.where(f[wrap,:,1]<.5,f[wrap,:,1]+1,f[wrap,:,1]); l.data.foreach_set('uv',f.reshape(-1)); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat); return o
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def rope_mat():
    m=bpy.data.materials.new('rope'); m.use_nodes=True; n=m.node_tree.nodes; k=m.node_tree.links; b=n['Principled BSDF']; uv=n.new('ShaderNodeUVMap'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(7,26,1); mp.inputs['Rotation'].default_value=(0,0,.10); k.new(uv.outputs[0],mp.inputs[0]); nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.; nz.inputs['Detail'].default_value=6; k.new(mp.outputs[0],nz.inputs['Vector'])
    m2=n.new('ShaderNodeMapping'); m2.inputs['Scale'].default_value=(1.3,1.5,1); k.new(uv.outputs[0],m2.inputs[0]); n2=n.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=1.4; n2.inputs['Detail'].default_value=3; k.new(m2.outputs[0],n2.inputs['Vector']); r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[0].color=(.16,.075,.018,1); r.color_ramp.elements[1].position=.68; r.color_ramp.elements[1].color=(.88,.55,.13,1); e=r.color_ramp.elements.new(.5); e.color=(.62,.34,.065,1); k.new(nz.outputs[0],r.inputs[0]); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.45; k.new(r.outputs[0],mx.inputs[6]); r2=n.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].color=(.42,.33,.22,1); k.new(n2.outputs[0],r2.inputs[0]); k.new(r2.outputs[0],mx.inputs[7]); k.new(mx.outputs[2],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.62; b.inputs['Sheen Weight'].default_value=.25; bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.75; bp.inputs['Distance'].default_value=.006; k.new(nz.outputs[0],bp.inputs['Height']); k.new(bp.outputs[0],b.inputs['Normal']); return m
rm=rope_mat(); Cc=C.copy()
for i in range(3): V,q,uv=tube(Cc,R*.545,20,off=R*.50,pitch=R*6.4,ang0=i*2*np.pi/3); uv[:,0]+=i*3.7; mesh(f's{i}',V,q,uv,rm)
# loose fibres standing off the rope
rg=np.random.default_rng(3); FV,FQ=[],[]; hm=bpy.data.materials.new('fibre'); hm.use_nodes=True; hb=hm.node_tree.nodes['Principled BSDF']; hb.inputs['Base Color'].default_value=(.80,.56,.24,1); hb.inputs['Roughness'].default_value=.7
for _ in range(1100):
    i=rg.integers(20,len(C)-20); t=C[i+1]-C[i]; t/=np.linalg.norm(t); a=rg.random()*6.283; s=np.cross(t,[0,0,1.]); s/=np.linalg.norm(s); u=np.cross(s,t); d=np.cos(a)*s+np.sin(a)*u; p=C[i]+d*R*.98; ln=.02+rg.random()**2*.045; dr=d*.55+t*(rg.random()*2-1)*1.3+rg.normal(size=3)*.25; dr/=np.linalg.norm(dr); pts=np.array([p,p+dr*ln*.5+d*ln*.05,p+dr*ln+rg.normal(size=3)*ln*.15]); pts[:,2]=np.maximum(pts[:,2],.002); V,q,_=tube(even(spline(pts,24),ln/6),.0011,4); FQ.append(q+sum(map(len,FV))); FV.append(V)
V=np.concatenate(FV); q=np.concatenate(FQ); mesh('fibres',V,q,np.zeros((len(V),2)),hm)
# the eye is lashed shut with waxed cord, and the end of the rope is tied off the same way
cm=bpy.data.materials.new('cord'); cm.use_nodes=True; cb=cm.node_tree.nodes['Principled BSDF']; cb.inputs['Base Color'].default_value=(.13,.030,.018,1); cb.inputs['Roughness'].default_value=.42
def lash(i,turns,r0,flat=1.): 
    t=C[i+1]-C[i]; t/=np.linalg.norm(t); s=np.cross(t,[0,0,1.]); s/=np.linalg.norm(s); u=np.cross(s,t); a=np.linspace(0,2*np.pi*turns,turns*40); c=C[i]+np.outer((a/(2*np.pi)-turns/2)*.0215,t)+r0*(np.outer(np.cos(a)*flat,s)+np.outer(np.sin(a),u)); V,q,uv=tube(even(c,.004),.0118,10); mesh('lash',V,q,uv,cm)
lash(len(C)-34,8,R*1.16); lash(22,7,R*1.10)
# ground: only there to catch the shadow
bpy.ops.mesh.primitive_plane_add(size=20); g=bpy.context.object; g.is_shadow_catcher=True
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.72,.95,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
l=bpy.data.lights.new('sun','SUN'); l.energy=5.2; l.angle=.03; l.color=(1,.90,.74); lo=bpy.data.objects.new('sun',l); sc.collection.objects.link(lo); lo.rotation_euler=(0.62,-.72,.0)
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=4.2; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); co.location=(.22,-.02,8); sc.camera=co
sc.render.engine='CYCLES'; sc.cycles.samples=spp; sc.cycles.use_denoising=True; sc.render.film_transparent=True; sc.render.resolution_x=W; sc.render.resolution_y=round(W*.74); sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.15; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=os.path.abspath(out); sc.render.threads_mode='AUTO'; bpy.ops.render.render(write_still=True)
# where the line runs in the picture, for the mask that uncovers it
H=round(W*.74); xy=np.stack([(C[:,0]-.22)/4.2*W+W/2,H/2-(C[:,1]+.02)/4.2*W],1)[::12]; json.dump(dict(w=W,h=H,xy=xy.round(1).tolist()),open(out.replace('.png','.json'),'w'))
