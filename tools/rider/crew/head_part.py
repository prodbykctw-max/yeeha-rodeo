import sys,pickle,os; sys.path.insert(0,'.')
WHO=os.environ['WHO']; OUT='/home/claude/rp/crew/'+WHO; MAN=WHO=='chad'
import bpy,numpy as np,math,json,trimesh
from scipy.spatial import cKDTree
import base
bpy.ops.wm.open_mainfile(filepath=OUT+'/dressed.blend'); S=pickle.load(open(OUT+'/pose.pkl','rb')); SEAT=np.array(S['SEAT']); M={k:np.array(v) for k,v in S['mats'].items()}
os.environ['WHO']='laya'; VL=base.load()[0]; os.environ['WHO']=WHO
V0,VT,F,sk,J,WT=base.load(); jh=lambda b:np.array(J[sk['bones'][b]['head']])
B=['hips','spine','chest','neck','head']+[f'{b}{s}' for s in 'LR' for b in('clav','uarm','larm','hand','thigh','shin','foot')]; BI={b:i for i,b in enumerate(B)}
def red(b):
    s=b[-1] if b[-2:] in('.L','.R') else ''; n=b[:-2] if s else b
    for a,t in (('clavicle','clav'),('shoulder01','clav'),('upperarm','uarm'),('lowerarm','larm'),('wrist','hand'),('metacarpal','hand'),('finger','hand'),('upperleg','thigh'),('lowerleg','shin'),('foot','foot'),('toe','foot')):
        if n.startswith(a): return t+s
    if n.startswith('neck'): return 'neck'
    if n in('root','spine05','pelvis'): return 'hips'
    if n in('spine04','spine03'): return 'spine'
    if n in('spine02','spine01','breast'): return 'chest'
    return 'head'
rng=np.random.default_rng(3); unit=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-9); sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
class Part:
    def __init__(s,P,R,W,faces,uv=None): s.P=np.asarray(P,float); s.R=np.asarray(R,float); s.W=np.asarray(W,float); s.f=[tuple(x) for x in faces]; s.uv=uv
    def tris(s): return np.array([(f[0],f[k],f[k+1]) for f in s.f for k in range(1,len(f)-1)])
    def normals(s):
        t=s.tris(); n=np.zeros_like(s.P); c=np.cross(s.P[t[:,1]]-s.P[t[:,0]],s.P[t[:,2]]-s.P[t[:,0]])
        for k in range(3): np.add.at(n,t[:,k],c)
        return unit(n)
    def keep(s,fn):
        s.f=[f for f in s.f if fn(s.R[list(f)])]; u=np.unique([i for f in s.f for i in f]); m={i:k for k,i in enumerate(u)}; s.P,s.R,s.W=s.P[u],s.R[u],s.W[u]; s.f=[tuple(m[i] for i in f) for f in s.f]; return s
    def adj(s):
        A=[set() for _ in s.P]
        for f in s.f:
            for a,b in zip(f,f[1:]+f[:1]): A[a].add(b); A[b].add(a)
        return [list(a) for a in A]
    def loops(s):
        E={}
        for f in s.f:
            for a,b in zip(f,f[1:]+f[:1]): E[(a,b)]=1
        nx={b:a for a,b in E if (b,a) not in E}; out=[]
        while nx:
            a=next(iter(nx)); L=[a]; b=nx.pop(a)
            while b!=a and b in nx: L.append(b); b=nx.pop(b)
            out.append(L)
        return sorted(out,key=len,reverse=True)
    def relax(s,it,k=.5,mask=None):
        A=s.adj(); n=max(map(len,A)); I=np.array([a+[i]*(n-len(a)) for i,a in enumerate(A)]); c=np.array([len(a) for a in A])[:,None]; bd=set(i for l in s.loops() for i in l); mv=np.ones(len(s.P)); mv[list(bd)]=0
        if mask is not None: mv*=mask
        for _ in range(it):
            q=s.P[I].sum(1)-s.P*(n-c); s.P+= (q/c-s.P)*(k*mv)[:,None]
        for l in s.loops():
            for _ in range(it*2): p=s.P[l]; s.P[l]=p*.5+(np.roll(p,1,0)+np.roll(p,-1,0))*.25
def from_obj(rest,posed):
    a=bpy.data.objects[rest]; b=bpy.data.objects[posed]; W=np.zeros((len(a.data.vertices),len(B))); names={g.index:g.name for g in a.vertex_groups}
    for v in a.data.vertices:
        for g in v.groups:
            n=names[g.group]
            if n!='pin' and n in sk['bones']: W[v.index,BI[red(n)]]+=g.weight
    W/=np.maximum(W.sum(1,keepdims=True),1e-9); return Part([v.co for v in b.data.vertices],[v.co for v in a.data.vertices],W,[tuple(p.vertices) for p in a.data.polygons])
def pose_pts(R,W,by):   # rest -> riding pose with a reduced set of bones
    out=np.zeros_like(R); h=np.c_[R,np.ones(len(R))]
    for b,m in by.items(): out+=W[:,BI[b]][:,None]*(h@M[m].T)[:,:3]
    return out
MAIN={'hips':'root','spine':'spine04','chest':'spine02','neck':'neck01','head':'head'}
for s in 'LR': MAIN.update({f'clav{s}':f'clavicle.{s}',f'uarm{s}':f'upperarm01.{s}',f'larm{s}':f'lowerarm01.{s}',f'hand{s}':f'wrist.{s}',f'thigh{s}':f'upperleg01.{s}',f'shin{s}':f'lowerleg01.{s}',f'foot{s}':f'foot.{s}'})
rigid=lambda n,b:np.eye(len(B))[[BI[b]]*n]
parts={}
body=from_obj('body','body_r'); jeans=from_obj('jeans','jeans_r'); jacket=from_obj('jacket','jacket_r'); tank=from_obj('tank','tank_r')
def subdivide(p,n=1):
    for _ in range(n):
        me=bpy.data.meshes.new('t'); R=np.c_[p.P]; me.from_pydata(p.P.tolist(),[],p.f); o=bpy.data.objects.new('t',me); bpy.context.collection.objects.link(o); E={}
        P=list(p.P);R=list(p.R);W=list(p.W);nf=[]; md=o.modifiers.new('s','SUBSURF'); md.levels=1; dg=bpy.context.evaluated_depsgraph_get(); ev=o.evaluated_get(dg).data; Q=np.array([v.co for v in ev.vertices]); ne=len(me.edges)
        ed=np.array([e.vertices[:] for e in me.edges]); nv=len(p.P); R=np.r_[p.R,(p.R[ed[:,0]]+p.R[ed[:,1]])/2,[p.R[list(f)].mean(0) for f in p.f]]; W=np.r_[p.W,(p.W[ed[:,0]]+p.W[ed[:,1]])/2,[p.W[list(f)].mean(0) for f in p.f]]
        assert len(R)==len(Q),(len(R),len(Q)); p=Part(Q,R,W,[tuple(f.vertices) for f in ev.polygons]); bpy.data.objects.remove(o)
    return p
# ---- skin that shows: head, neck, upper chest, hands
dom=lambda W:W.argmax(1); hb={BI[x] for x in('handL','handR')}
full=body; d=dom(full.W); hx=[abs(jh('wrist.'+s)[0]) for s in 'LR'][0]
# ---- face controls: MakeHuman's expression units, mixed into the few looks the ride needs
S0=(V0[[i for f in F['body'] for i,_ in f],2].max())/1.0
def unit_delta(n,race='african'):
    d=np.zeros_like(V0)
    for l in open(base.MH+f'targets/expression/units/{race}/{n}.target'):
        p=l.split()
        if len(p)==4 and p[0].isdigit(): x,y,z=map(float,p[1:]); d[int(p[0])]=(x,-z,y)
    return d*SC
raw=[float(l.split()[2]) for l in open(base.MH+'3dobjs/base.obj') if l.startswith('v ')]; bi=sorted({i for f in F['body'] for i,_ in f}); SC=1.68/(max(raw[i] for i in bi)-min(raw[i] for i in bi))
LOOK=dict(smile={'mouth-corner-puller':1.0,'mouth-parling':.55,'mouth-retraction':.35,'mouth-open':.10,'eye-left-slit':.4,'eye-right-slit':.4},
 yell={'mouth-open':.95,'mouth-corner-puller':.25,'mouth-elevation':.4,'eyebrows-left-up':.8,'eyebrows-right-up':.8,'nose-left-dilatation':.5,'nose-right-dilatation':.5},
 grit={'mouth-parling':.9,'mouth-retraction':.8,'mouth-depression-retraction':.45,'eyebrows-left-down':.8,'eyebrows-right-down':.8,'nose-compression':.6,'neck-platysma':.6},
 brow={'eyebrows-left-up':.9,'eyebrows-right-extern-up':.4})
LK=list(LOOK); DL=np.concatenate([sum(unit_delta(n)*w for n,w in LOOK[k].items()) for k in LK],1); print('unit scale',SC,'smile max',abs(DL[:,:3]).max(),'yell max',abs(DL[:,3:6]).max())
XR=np.c_[full.R,DL[bi],VL[bi]]; NM=3+DL.shape[1]; assert np.allclose(full.R,V0[bi],atol=1e-3)
head=Part(full.P,XR,full.W,full.f).keep(lambda r:(r[:,NM+2]>1.24).all() and (abs(r[:,NM])<.17).all())
hands=Part(full.P,full.R,full.W,[f for f in full.f if all(d[i] in hb or (full.W[i][[BI['larmL'],BI['larmR']]].sum()>.2 and abs(full.R[i][0])>hx-.06) for i in f)]); hands.keep(lambda r:True)
# close the mouth and drop the inside of it
tmr=trimesh.Trimesh(full.R[:,NM:] if full.R.shape[1]>3 else VL[bi],full.tris(),process=False); rsr=trimesh.ray.ray_pyembree.RayMeshIntersector(tmr,scale_to_box=False)._scene
rn0=Part(head.R[:,NM:],head.R[:,NM:],head.W,head.f).normals(); opn_=np.zeros(len(head.R)); rgb_=np.random.default_rng(1)
for _ in range(160): dr_=unit(rgb_.normal(size=rn0.shape)); dr_=unit(rn0+dr_*.97); opn_+=rsr.run((head.R[:,NM:]+rn0*.0004).astype(np.float32),dr_.astype(np.float32),dists=np.full(len(head.R),.3,np.float32),query='DISTANCE')>=.299
blk=opn_<=1; HL=head.R[:,NM:]; bag=blk&(abs(HL[:,0])<.06)&(HL[:,2]>1.462)&(HL[:,2]<1.555)&(HL[:,1]<-.02)&~((abs(HL[:,0])<.017)&(HL[:,2]>1.521)&(HL[:,1]<-.115)); print('mouth bag',bag.sum()); mouth=Part(head.P,head.R,head.W,[f for f in head.f if all(bag[i] for i in f) and all(HL[i,1]<0 for i in f)]).keep(lambda r:True); head.f=[f for f in head.f if not all(bag[i] for i in f)]; head.keep(lambda r:True)
head=subdivide(head)
def teeth(g):   # no LAYA columns on these
    ids=sorted({i for f in F[g] for i,_ in f}); m={i:k for k,i in enumerate(ids)}; W=np.eye(len(B))[[BI['head']]*len(ids)]; R=V0[ids]; return Part((np.c_[R,np.ones(len(R))]@M['head'].T)[:,:3],np.c_[R,DL[ids]],W,[tuple(m[i] for i,_ in f) for f in F[g]])
teeth_=[teeth(g) for g in('helper-upper-teeth','helper-lower-teeth')]; tongue=teeth('helper-tongue')
# fourteen real teeth a side on the jaw's own arch, with gums behind them (the body's helper teeth are one solid block)
from scipy.spatial import cKDTree as _KD
TI=sorted({i for g_ in('helper-upper-teeth','helper-lower-teeth') for f in F[g_] for i,_ in f}); TA=np.linalg.lstsq(np.c_[VL[TI],np.ones(len(TI))],V0[TI],rcond=None)[0]
def tooth_row(up,src):
    A=np.array([(0,-.1345),(.0088,-.1338),(.0177,-.1290),(.0222,-.1222),(.026,-.1152),(.0290,-.1073),(.0304,-.1010),(.0322,-.0953),(.0330,-.0885)]); A=A*[1,1]+([0,.0012] if up else [0,.0036]); A=np.r_[A[:0:-1]*[-1,1],A]; t=np.linspace(0,1,len(A)); u=np.linspace(0,1,400); from scipy.interpolate import CubicSpline; C=np.stack([CubicSpline(t,A[:,k])(u) for k in(0,1)],1); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; mid=L[-1]/2
    wd=[8.6,6.8,7.8,7.0,6.8,9.6,9.0] if up else [5.6,6.1,6.9,7.0,7.1,10.2,9.6]; hg=[10.6,9.4,10.4,8.8,8.4,7.8,7.4] if up else [9.0,9.2,10.2,8.8,8.4,7.8,7.4]; V=[];Fc=[];n=0
    for sd in(1,-1):
        o=0
        for w,h in zip(wd,hg):
            w*=.00100;h*=.00100;m=mid+sd*(o+w/2);o+=w; c=np.array([np.interp(m,L,C[:,k]) for k in(0,1)]);d=np.array([np.interp(m+.0005,L,C[:,k])-np.interp(m-.0005,L,C[:,k]) for k in(0,1)]);d/=np.linalg.norm(d);nn=np.array([d[1],-d[0]]); NU,NV=12,7
            th=np.linspace(0,2*np.pi,NU,endpoint=False)
            for q in np.linspace(0,1,NV):      # q 0 gum .. 1 biting edge
                k=1 if q<.8 else (1-((q-.8)/.2)**2.4*.45); f=.82+.18*np.sin(np.clip(q*1.5,0,1)*np.pi/2); dep=(.0034-.0016*q)*(1.5 if w>.0088 else 1)
                X=np.sign(np.cos(th))*abs(np.cos(th))**.62*w*.485*f*k; Y=np.sign(np.sin(th))*abs(np.sin(th))**.75*dep*k; p=c+d*X[:,None]+nn*(Y+.0004)[:,None]; z=(1.5195-h*q) if up else (1.4958+h*q); V.append(np.c_[p,np.full(NU,z)])
            for a_ in range(NV-1):
                for b_ in range(NU): Fc.append((n+a_*NU+b_,n+a_*NU+(b_+1)%NU,n+(a_+1)*NU+(b_+1)%NU,n+(a_+1)*NU+b_))
            Fc.append(tuple(n+(NV-1)*NU+b_ for b_ in range(NU))); n+=NU*NV
    V=np.concatenate(V); g=np.linspace(.03,.97,60); cc=np.stack([np.interp(g,u,C[:,k]) for k in(0,1)],1); dd=np.gradient(cc,axis=0); dd/=np.linalg.norm(dd,axis=1)[:,None]; nn=np.stack([dd[:,1],-dd[:,0]],1); z0,s_=(1.5195,1) if up else (1.4958,-1); rows=[np.c_[cc+nn*o_,np.full(60,z0+s_*z_)] for o_,z_ in((-.0045,.004),(-.0040,-.0008),(0,-.0022),(.0030,-.0008),(.0036,.003),(.0028,.006))]
    G=np.concatenate(rows); GF=[(a_*60+b_,a_*60+b_+1,(a_+1)*60+b_+1,(a_+1)*60+b_) for a_ in range(5) for b_ in range(59)]
    def mk(R,fc):
        R=np.c_[R,np.ones(len(R))]@TA
        dl=np.zeros((len(R),DL.shape[1])) if up else np.repeat(src.R[:,3:NM].mean(0)[None],len(R),0)
        if not up:   # the lower row turns with the jaw: fit each look as one stiff motion
            X=src.R[:,:3]; Q=np.c_[X,np.ones(len(X))]; S=np.linalg.lstsq(Q,src.R[:,3:NM],rcond=None)[0]; dl=np.c_[R,np.ones(len(R))]@S
        W=np.eye(len(B))[[BI['head']]*len(R)]; return Part((np.c_[R,np.ones(len(R))]@M['head'].T)[:,:3],np.c_[R,dl],W,fc)
    q=mk(V,Fc); r=mk(G,GF)
    for p in(q,r):
        N=p.normals(); c=np.array([0,-.09,1.507,1])@TA; hd=p.R[:,:3]-c
        if (N*(p.P-(np.r_[c,1]@M['head'].T)[:3])).sum()<0: p.f=[f[::-1] for f in p.f]
    return q,r
_r=[tooth_row(True,teeth_[0]),tooth_row(False,teeth_[1])]; teeth_=[q for q,_ in _r]; gums=[r for _,r in _r]
def split(p): p.L=p.R[:,NM:].copy(); D=p.R[:,3:NM].reshape(len(p.R),-1,3)@M['head'][:3,:3].T; p.R=p.R[:,:3].copy(); p.D=D; return p
for q in(head,mouth,tongue,*teeth_,*gums): split(q)
