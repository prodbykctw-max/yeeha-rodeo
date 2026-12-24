import sys,pickle; sys.path.insert(0,'.')
import bpy,numpy as np,math,json,trimesh
from scipy.spatial import cKDTree
import base
bpy.ops.wm.open_mainfile(filepath='/home/claude/rider/dressed.blend'); S=pickle.load(open('pose.pkl','rb')); SEAT=np.array(S['SEAT']); M={k:np.array(v) for k,v in S['mats'].items()}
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
XR=np.c_[full.R,DL[bi]]; assert np.allclose(full.R,V0[bi],atol=1e-3)
head=Part(full.P,XR,full.W,full.f).keep(lambda r:(r[:,2]>1.24).all() and (abs(r[:,0])<.17).all() and not((r[:,2]<1.40).all() and (r[:,1]>.03).all()))
hands=Part(full.P,full.R,full.W,[f for f in full.f if all(d[i] in hb or (full.W[i][[BI['larmL'],BI['larmR']]].sum()>.2 and abs(full.R[i][0])>hx-.06) for i in f)]); hands.keep(lambda r:True)
# close the mouth and drop the inside of it
tmr=trimesh.Trimesh(full.R,full.tris(),process=False); rsr=trimesh.ray.ray_pyembree.RayMeshIntersector(tmr,scale_to_box=False)._scene
rn0=Part(head.R[:,:3],head.R[:,:3],head.W,head.f).normals(); blk=rsr.run((head.R[:,:3]+rn0*.0004+[0,-.0004,0]).astype(np.float32),np.repeat(np.array([[0,-1.,0]],np.float32),len(head.R),0),dists=np.full(len(head.R),.2,np.float32),query='DISTANCE')<.19
bag=blk&(abs(head.R[:,0])<.06)&(head.R[:,2]>1.462)&(head.R[:,2]<1.555)&(head.R[:,1]<-.02)&~((abs(head.R[:,0])<.017)&(head.R[:,2]>1.521)&(head.R[:,1]<-.115)); print('mouth bag',bag.sum()); mouth=Part(head.P,head.R,head.W,[f for f in head.f if all(bag[i] for i in f) and all(head.R[i,1]<-.05 for i in f)]).keep(lambda r:True); head.f=[f for f in head.f if not all(bag[i] for i in f)]; head.keep(lambda r:True)
head=subdivide(head)
def teeth(g):
    ids=sorted({i for f in F[g] for i,_ in f}); m={i:k for k,i in enumerate(ids)}; W=np.eye(len(B))[[BI['head']]*len(ids)]; R=V0[ids]; return Part((np.c_[R,np.ones(len(R))]@M['head'].T)[:,:3],np.c_[R,DL[ids]],W,[tuple(m[i] for i,_ in f) for f in F[g]])
teeth_=[teeth(g) for g in('helper-upper-teeth','helper-lower-teeth')]; tongue=teeth('helper-tongue')
# fourteen real teeth a side on the jaw's own arch, with gums behind them (the body's helper teeth are one solid block)
from scipy.spatial import cKDTree as _KD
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
        dl=np.zeros((len(R),DL.shape[1])) if up else np.repeat(src.R[:,3:].mean(0)[None],len(R),0)
        if not up:   # the lower row turns with the jaw: fit each look as one stiff motion
            X=src.R[:,:3]; Q=np.c_[X,np.ones(len(X))]; S=np.linalg.lstsq(Q,src.R[:,3:],rcond=None)[0]; dl=np.c_[R,np.ones(len(R))]@S
        W=np.eye(len(B))[[BI['head']]*len(R)]; return Part((np.c_[R,np.ones(len(R))]@M['head'].T)[:,:3],np.c_[R,dl],W,fc)
    q=mk(V,Fc); r=mk(G,GF)
    for p in(q,r):
        N=p.normals(); c=np.array([0,-.09,1.507]); hd=p.R[:,:3]-c
        if (N*(p.P-(np.r_[c,1]@M['head'].T)[:3])).sum()<0: p.f=[f[::-1] for f in p.f]
    return q,r
_r=[tooth_row(True,teeth_[0]),tooth_row(False,teeth_[1])]; teeth_=[q for q,_ in _r]; gums=[r for _,r in _r]
def split(p): D=p.R[:,3:].reshape(len(p.R),-1,3)@M['head'][:3,:3].T; p.R=p.R[:,:3].copy(); p.D=D; return p
for q in(head,mouth,tongue,*teeth_,*gums): split(q)
# ---- cloth clean-up
jacket.relax(3,.45); jeans.relax(4,.5); tank.relax(3)
N=body.normals(); KT=cKDTree(body.P)
def clear_of(p,src,gap,ks=1):   # push p outside src by gap
    n=src.normals(); d,i=cKDTree(src.P).query(p.P); h=((p.P-src.P[i])*n[i]).sum(1); k=np.clip(gap-h,0,.03)*(d<.06); p.P+=n[i]*k[:,None]
clear_of(tank,body,.003); clear_of(jeans,body,.004); clear_of(jacket,tank,.006); clear_of(jacket,body,.005)
def neck_path(p,zmin):
    L=max(p.loops(),key=lambda l:p.R[l,2].max()); ok=p.R[L,2]>zmin; k=next(i for i in range(len(L)) if ok[i] and not ok[i-1]); L=L[k:]+L[:k]; n=next((i for i in range(len(L)) if p.R[L[i],2]<=zmin),len(L)); return L[:n]
def edge_out(p,L,nor):
    A=p.adj(); s=set(L); e=np.array([p.P[i]-p.P[[j for j in A[i] if j not in s] or [i]].mean(0) for i in L]); t=np.gradient(p.P[L],axis=0); t=unit(t); e-=t*(e*t).sum(1,keepdims=True); e-=nor[L]*(e*nor[L]).sum(1,keepdims=True); e=unit(e)
    for _ in range(4): e[1:-1]=unit(e[1:-1]*.5+(e[:-2]+e[2:])*.25)
    return e
def strip(rows,W,R,closed=False):
    n=len(rows[0]); f=[]; m=n if closed else n-1
    for r in range(len(rows)-1):
        for i in range(m): j=(i+1)%n; f.append((r*n+i,r*n+j,(r+1)*n+j,(r+1)*n+i))
    return Part(np.concatenate(rows),np.concatenate([R]*len(rows)),np.concatenate([W]*len(rows)),f)
def orient(p,ref):   # faces point away from ref normals' inside
    n=p.normals(); i=cKDTree(ref.P).query(p.P)[1]; 
    if ((p.P-ref.P[i])*n).sum()<0: p.f=[f[::-1] for f in p.f]
    return p
def merge(*ps):
    o=0;P=[];R=[];W=[];f=[]
    for p in ps: f+=[tuple(i+o for i in q) for q in p.f]; o+=len(p.P); P.append(p.P);R.append(p.R);W.append(p.W)
    return Part(np.concatenate(P),np.concatenate(R),np.concatenate(W),f)
def tube(C,r,W,k=8,closed=False,mod=None,R=None):
    C=np.asarray(C,float); n=len(C); t=unit(np.roll(C,-1,0)-np.roll(C,1,0)) if closed else unit(np.gradient(C,axis=0)); u=np.zeros_like(C); v=np.array([.13,.21,.97]); v=unit(v-t[0]*v.dot(t[0]))
    for i in range(n): v=unit(v-t[i]*v.dot(t[i])); u[i]=v
    w=np.cross(t,u); rr=np.full(n,r) if mod is None else mod; a=np.arange(k)/k*2*np.pi; P=(C[:,None]+(u[:,None]*np.cos(a)[None,:,None]+w[:,None]*np.sin(a)[None,:,None])*rr[:,None,None]).reshape(-1,3)
    f=[(i*k+j,i*k+(j+1)%k,((i+1)%n)*k+(j+1)%k,((i+1)%n)*k+j) for i in range(n if closed else n-1) for j in range(k)]; return Part(P,np.repeat(C if R is None else R,k,0),np.repeat(W,k,0),f)
jn=jacket.normals(); L=neck_path(jacket,1.10); e=edge_out(jacket,L,jn); p=jacket.P[L]; n=jn[L]; rz=jacket.R[L,2]; ry=jacket.R[L,1]
back=sm(-.03,.03,ry); w=.056*sm(1.10,1.20,rz)*(1-.0*back)+.006; w*=1-.5*np.exp(-((rz-1.335)/.008)**2)*(1-back); w=np.convolve(np.pad(w,2,'edge'),[.1,.2,.4,.2,.1],'valid')[:,None]; up=np.array([0,0,1.])
rows=[p-e*.004+n*.002, p+e*.008+n*.006+up*.016*back[:,None], p+e*.004+n*.014+up*.020*back[:,None], p-e*w*.35+n*.017+up*.012*back[:,None], p-e*w*.7+n*.015, p-e*w+n*.012]
collar=strip(rows,jacket.W[L],jacket.R[L]); orient(collar,jacket); clear_of(collar,jacket,.005)
def turn_in(p,skip=()):   # hems and cuffs get a real folded edge
    q=[]; nor=p.normals()
    for l in p.loops(): e=edge_out(p,l,nor); a=p.P[l]; q.append(strip([a,a+e*.003-nor[l]*.0025,a-nor[l]*.006,a-e*.022-nor[l]*.006],p.W[l],p.R[l],True))
    return merge(p,*q)
zl=[i for i in max(jacket.loops(),key=lambda l:jacket.R[l,2].max())]; nr=jacket.R[zl]; ys=jh('spine01')[1]
fr=[(q,s) for s in(1,-1) for q in [[i for i in zl if jacket.R[i,0]*s>0 and jacket.R[i,1]<ys-.02 and 1.04<jacket.R[i,2]<1.33]]]; zips=[]
for q,_ in fr:
    q=sorted(q,key=lambda i:jacket.R[i,2]); C=jacket.P[q]+jn[q]*.004
    for _ in range(3): C[1:-1]=C[1:-1]*.5+(C[:-2]+C[2:])*.25
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; m=int(s[-1]/.0035); g=np.linspace(0,s[-1],m); I=np.stack([np.interp(g,s,C[:,k]) for k in range(3)],1); Wz=np.stack([np.interp(g,s,jacket.W[q][:,k]) for k in range(len(B))],1); zips.append(tube(I,.0024,Wz,5,mod=.0022+.0014*(np.arange(m)%2)))
jacket=turn_in(jacket)
# ---- belt
jn2=jeans.normals(); L=max(jeans.loops(),key=lambda l:jeans.R[l,2].mean()); e=edge_out(jeans,L,jn2); p=jeans.P[L]; n=jn2[L]; belt=strip([p+e*.002+n*.001,p+e*.003+n*.007,p-e*.018+n*.009,p-e*.036+n*.008,p-e*.037+n*.002],jeans.W[L],jeans.R[L],True); orient(belt,jeans)
i=min(range(len(L)),key=lambda k:jeans.R[L[k],1]+abs(jeans.R[L[k],0])*3); bc=p[i]-e[i]*.017+n[i]*.012; bu=unit(np.cross(e[i],n[i])); a=np.linspace(0,2*np.pi,28,endpoint=False); rw=[]
for rr,h in((1,0),(1,.003),(.9,.0055),(.82,.004),(.45,.0065),(.02,.0075)): rw.append(bc+(bu[None]*np.cos(a)[:,None]*.034+e[i][None]*np.sin(a)[:,None]*.024)*rr+n[i]*h)
buckle=strip(rw,np.repeat(jeans.W[L][[i]],28,0),np.repeat(jeans.R[L][[i]],28,0),True); nn=buckle.normals(); 
if (nn@n[i]).sum()<0: buckle.f=[f[::-1] for f in buckle.f]
# ---- cowboy boots
def boot(s):
    g=1 if s=='L' else -1; an=jh('foot.'+s); kn=jh('lowerleg01.'+s); to=jh('toe2-1.'+s); fw=unit((to-an)*[1,1,0]); sd=np.cross(fw,[0,0,1.])*1; ax=lambda z:an+(kn-an)*((z-an[2])/(kn[2]-an[2]))
    jr=jeans.R[(jeans.R[:,0]*g>0)]; rows=[];zz=[]; K=36; a=np.linspace(0,2*np.pi,K,endpoint=False); C,Sn=np.cos(a),np.sin(a)
    def loop(c,f,b,wd,dip=0,sq=1.0,tilt=None):   # front reach f, back reach b, half width
        x=np.sign(Sn)*abs(Sn)**sq*wd; y=np.where(C>0,C*f,C*b); q=c+fw*y[:,None]+sd*x[:,None]; q[:,2]+=dip*(np.cos(2*a)); return q
    SH=[(.415,.064,.066,.060,.016),(.40,.063,.065,.059,.015),(.34,.063,.067,.060,.004),(.27,.059,.062,.056,0),(.20,.052,.055,.048,0),(.15,.050,.049,.042,0),(.120,.054,.047,.039,0)]
    rows.append(loop(ax(.40)-[0,0,.0],.056,.058,.052,.015)); 
    for z,f,b,wd,dp in SH: rows.append(loop(ax(z),f,b,wd,dp))
    o=an*[1,1,0]
    # fan over the instep: (front y,z) (back y,z) half width
    for fy,fz,by,bz,wd in((.066,.098,-.050,.078,.037),(.088,.082,-.056,.052,.036),(.112,.070,-.055,.036,.037),(.138,.060,-.030,.0265,.040),(.164,.052,.030,.0165,.0425),(.188,.045,.085,.0095,.042),(.212,.038,.140,.0075,.036),(.234,.031,.190,.0075,.026),(.250,.024,.226,.0085,.0155),(.2575,.017,.2515,.011,.006)):
        ct=np.array([(fy+by)/2,(fz+bz)/2]); h=np.array([(fy-by)/2,(fz-bz)/2]); q=[]
        for c,sn in zip(C,Sn): t=ct+h*c; q.append(o+fw*t[0]+np.array([0,0,1.])*t[1]+sd*(np.sign(sn)*abs(sn)**.85*wd))
        rows.append(np.array(q))
    R=np.concatenate(rows); W=np.zeros((len(R),len(B))); k=sm(.135,.075,R[:,2]) if 0 else 1-sm(.085,.15,R[:,2]); W[:,BI['foot'+s]]=k; W[:,BI['shin'+s]]=1-k; up=strip(rows,W[:K],R[:K],True); up.R=R; up.W=W; up.P=pose_pts(R,W,MAIN)
    # sole and stacked heel
    th=np.linspace(0,2*np.pi,48,endpoint=False); u=(1-np.cos(th))/2; y=-.058+u*.319; wd=np.interp(y,[-.058,-.045,-.01,.05,.11,.165,.205,.24,.261],[0,.027,.035,.030,.040,.045,.037,.020,0]); zc=np.interp(y,[-.06,-.02,.05,.10,.26],[.030,.027,.014,.0065,.0085]); pl=o+fw*y[:,None]+sd*(np.where(np.sin(th)>=0,1,-1)*wd)[:,None]+np.stack([0*y,0*y,zc],1); dn=np.array([0,0,-.007]); cen=np.repeat(pl.mean(0)[None],48,0)
    so=strip([cen+[0,0,.004],pl+[0,0,.003],pl,pl+dn,cen*[1,1,0]+[0,0,zc.mean()-.004]],rigid(48,'foot'+s),pl,True)
    hh=[]; 
    for z,k2 in((.026,1),(.012,.93),(-.012,.86),(-.012,.02)): q=np.stack([np.cos(th)*.030,np.sin(th)*.031],1)*k2; yy=np.minimum(q[:,0],.022*k2); hh.append(o+fw*(yy-.026)[:,None]+sd*q[:,1][:,None]+np.array([0,0,z]))
    he=strip(hh,rigid(48,'foot'+s),hh[0],True); sol=merge(so,he); sol.R=sol.P.copy(); sol.P=pose_pts(sol.P,sol.W,MAIN)
    for q in(up,sol):
        c=q.P.mean(0); 
        if s=='x': pass
    return up,sol
bl=[boot(s) for s in 'LR']
def outward(p):
    t=trimesh.Trimesh(p.P,p.tris(),process=False); 
    if t.volume<0: p.f=[f[::-1] for f in p.f]
    return p
boots=merge(*[outward(b[0]) for b in bl]); soles=merge(*[outward(b[1]) for b in bl])
# jeans vanish inside the boot shaft
jeans.keep(lambda r:(r[:,2]>.335).all())
for s in 'LR':
    k=jeans.W[:,BI['shin'+s]]+jeans.W[:,BI['foot'+s]]>.5; a=jh('foot.'+s);b=jh('lowerleg01.'+s); t=(jeans.R[:,2]-a[2])/(b[2]-a[2]); ax=a+(b-a)*t[:,None]; A=pose_pts(ax,rigid(len(ax),'shin'+s),MAIN); q=(1-sm(.40,.47,jeans.R[:,2]))*k; rad=np.linalg.norm(jeans.P-A,axis=1); lim=np.minimum(1,.050/np.maximum(rad,1e-6)); jeans.P=A+(jeans.P-A)*(1+(lim-1)*q)[:,None]
# ---- bandana, tied at the back
hp=head; pl=lambda r:1.6115-.36*(r[:,1]+.145); cap=Part(head.P,head.R,head.W,head.f).keep(lambda r:(r[:,2]>pl(r)).all()); cap.relax(6); cn=cap.normals(); hc=jh('head')+[0,.01,.07]
cap.P+=cn*(.010+.004*np.sin(cap.R[:,[1]]*160+cap.R[:,[0]]*60)*sm(1.60,1.66,cap.R[:,[2]])*.5)
L=cap.loops()[0]; cn=cap.normals(); a=cap.P[L]
# the hem is a clean ring laid round the skull, not the cap's stepped edge (that ruffled over the ears)
from scipy.ndimage import gaussian_filter1d
OH=lambda R:(np.c_[R,np.ones(len(R))]@M['head'].T)[:,:3]
RA=np.linspace(-np.pi,np.pi,72,endpoint=False); HCy=hc[1]
def ring(up,off):
    q=head.R; h=q[:,2]-pl(q)-up; m=abs(h)<.012; an=np.arctan2(q[m,0],-(q[m,1]-HCy)); r=np.hypot(q[m,0],q[m,1]-HCy); ear=(q[m,1]>-.09)&(abs(q[m,0])>.066)&(up<.02); rr=np.array([np.median(r[np.argsort(abs(np.angle(np.exp(1j*(an-t))))+ear*.35)[:7]]) for t in RA]); rr=gaussian_filter1d(rr,2.2,mode='wrap')+off; x=np.sin(RA)*rr; y=HCy-np.cos(RA)*rr; return np.stack([x,y,1.6115-.36*(y+.145)+up],1)
RG=[ring(.030,.0045),ring(.026,.0115),ring(.014,.0140),ring(.002,.0135),ring(-.003,.0110),ring(-.002,.003)]
band=strip([OH(r) for r in RG],rigid(72,'head'),RG[2],True); orient(band,cap)
k=max(range(len(L)),key=lambda i:cap.R[L[i],1]-abs(cap.R[L[i],0])*2); kc=a[k]+cn[L[k]]*.012; HM=M['head'][:3,:3]; bk=[]
def ell(c,r,n=14,m=10):
    th=np.linspace(0,2*np.pi,n,endpoint=False); rows=[c+(HM@np.stack([np.cos(th)*np.sin(f)*r[0],np.cos(f)*r[1]+0*th,np.sin(th)*np.sin(f)*r[2]])).T for f in np.linspace(.05,np.pi-.05,m)]; return outward(strip(rows,rigid(n,'head'),rows[0],True))
bk.append(ell(kc,(.016,.013,.014)))
for s,ang,ln in((1,.35,.15),(-1,.22,.18)):
    t=np.linspace(0,1,14)[:,None]; mid=kc+(HM@np.stack([s*(np.sin(ang)*t[:,0]*ln+.012*np.sin(t[:,0]*7)),.018*np.sin(t[:,0]*5+s)+.030*t[:,0]**.5,-t[:,0]*ln*.95])).T; wd=(.008+.026*t**.6)*(1-.75*sm(.75,1,t)); sx=HM@np.array([1,.35*s,0.]); bk.append(strip([mid-sx*wd+0,mid-sx*wd*.4+HM@np.array([0,.006,0.]),mid+sx*wd*.4-HM@np.array([0,.004,0.]),mid+sx*wd],rigid(14,'head'),mid))
bandana=merge(cap,band,*bk)
# ---- shades, chains, hoops
def on_head(R): return (np.c_[R,np.ones(len(R))]@M['head'].T)[:,:3]
fy=lambda x,z:min([v[1] for v in head.R[(abs(head.R[:,0]-x)<.008)&(abs(head.R[:,2]-z)<.008)]] or [-.1]); ey=jh('eye.L'); lens=[];fram=[]
for s in(1,-1):
    a=np.linspace(0,2*np.pi,40,endpoint=False); lx=np.sign(np.cos(a))*abs(np.cos(a))**.78*.0285; lz=np.sign(np.sin(a))*abs(np.sin(a))**.82*.0215; lz=np.where(lz<0,lz*1.05,lz); cx=.0325; Z=ey[2]-.002
    def at(k,off): x=cx+lx*k; z=Z+lz*k; y=-.1545+1.9*np.maximum(0,x-.012)**2*6-off*0; return np.stack([s*x,y+0*a+off,z],1)
    rows=[at(k,o) for k,o in((1,0),(.8,-.002),(.5,-.0035),(.06,-.004))]; q=strip(rows,rigid(40,'head'),rows[0],True); q.f=list(q.f)+[tuple(range(120,160))]; q.R=q.P.copy(); q.P=on_head(q.P); lens.append(q); r=at(1.02,0); t=tube(r,.0020,rigid(40,'head'),6,True); t.R=t.P.copy(); t.P=on_head(t.P); fram.append(t)
    xo=(cx+.0285)*s; yo=at(1,0)[0][1]; arm=np.array([[xo,yo,Z+.008],[xo+s*.007,yo+.010,Z+.009],[s*.0735,-.085,Z+.008],[s*.0755,-.045,Z+.004],[s*.073,-.028,Z-.010]]); u=np.linspace(0,1,5); g=np.linspace(0,1,18); arm=np.stack([np.interp(g,u,arm[:,k]) for k in range(3)],1); t=tube(arm,.0020,rigid(18,'head'),6); t.R=t.P.copy(); t.P=on_head(t.P); fram.append(t)
g=np.linspace(-1,1,9); br=np.stack([g*.0065,-.1555-.002*(1-g**2),ey[2]+.006+.002*(1-g**2)],1); t=tube(br,.0020,rigid(9,'head'),6); t.P=on_head(t.P); fram.append(t)
SHX=min(fy(x,ey[2]+dz) for x in(0,.006,.012) for dz in(0,.006)); print('nose bridge y',SHX,'lens y',lens[0].R[:,1].min(),lens[0].R[:,1].max())
def chain(drop,rad,r):
    a=np.linspace(0,2*np.pi,320,endpoint=False); c=np.array([0,-.018,1.395]); front=(1-np.cos(a))/2; R=c+np.stack([np.sin(a)*rad*(1+.25*front),np.cos(a)*rad*(.9+.35*front),-drop*front**1.6+.012*(1-front)],1); hn=head.normals(); K=cKDTree(head.R); 
    rn=Part(head.R,head.R,head.W,head.f).normals()
    for _ in range(14):
        i=K.query(R)[1]; h=((R-head.R[i])*rn[i]).sum(1); R+=rn[i]*np.clip(r*1.3-h,-.004,.02)[:,None]; R=R*.6+(np.roll(R,1,0)+np.roll(R,-1,0))*.2
    i=K.query(R)[1]; W=head.W[i]; W=(W+np.roll(W,3,0)+np.roll(W,-3,0))/3; P=head.P[i]+hn[i]*((R-head.R[i])*rn[i]).sum(1)[:,None]
    for _ in range(12): P=P*.5+(np.roll(P,1,0)+np.roll(P,-1,0))*.25
    P+=hn[i]*r*.6; return tube(P,r,W,5,True,mod=r*(.72+.42*abs(np.sin(np.arange(320)*np.pi/4))))
gold=[chain(.045,.062,.0030),chain(.085,.066,.0024)]
for s in(1,-1): a=np.linspace(0,2*np.pi,36,endpoint=False); lob=head.R[(head.R[:,0]*s>.06)&(head.R[:,2]<1.512)&(head.R[:,2]>1.49)&(abs(head.R[:,1]+.05)<.03)]; lb=lob[np.argmin(lob[:,2])] if len(lob) else np.array([s*.075,-.05,1.505]); c=lb+[s*.003,0,-.018]; r=c+np.stack([0*a,np.cos(a)*.021,np.sin(a)*.021],1); t=tube(r,.0017,rigid(36,'head'),6,True); t.P=on_head(t.P); gold.append(t)
gold=merge(*gold,buckle)
eyes=[]
for s in 'LR': c=jh('eye.'+s); q=ell(np.zeros(3),(.0118,.0118,.0118)); q.P=on_head(q.P@np.linalg.inv(HM).T*0+ (q.P)+c); eyes.append(q)
eyes=merge(*eyes)
# ---- hair roots: just under the bandana edge, temple to temple round the back
LR=cap.R[cap.loops()[0]]; ang=np.arctan2(LR[:,0],LR[:,1]-hc[1]); o=np.argsort(ang); roots=[]
for a in np.linspace(-2.25,2.25,46): roots.append([float(np.interp(a,ang[o],LR[o][:,k])) for k in range(3)])
_d=[q.D for q in(tongue,*gums)]; tongue=merge(tongue,*gums); tongue.D=np.concatenate(_d)
TEETH=merge(*teeth_); TEETH.D=np.concatenate([q.D for q in teeth_])
P=dict(face=head,hands=hands,jeans=jeans,jacket=merge(jacket),collar=collar,tank=tank,boots=boots,soles=soles,belt=belt,gold=gold,steel=merge(*zips),bandana=bandana,lens=merge(*lens),frame=merge(*fram),eyes=eyes,mouth=mouth,tongue=tongue,teeth=TEETH)
# ---- soft shading between all the parts
big=[];o=0;TV=[];TF=[]
for k,p in P.items():
    if k in('lens',): continue
    t=p.tris(); TV.append(p.P); TF.append(t+o); o+=len(p.P)
tm=trimesh.Trimesh(np.concatenate(TV),np.concatenate(TF),process=False); rs=trimesh.ray.ray_pyembree.RayMeshIntersector(tm,scale_to_box=False)._scene
for k,p in P.items():
    n=p.normals(); occ=np.zeros(len(p.P)); D=.22
    for _ in range(96):
        r=unit(rng.normal(size=n.shape)); r=unit(n+r*.995); t=rs.run((p.P+n*.0035).astype(np.float32),r.astype(np.float32),dists=np.full(len(n),D,np.float32),query='DISTANCE'); occ+=np.where(t<D*.999,1-t/D,0)
    p.ao=np.clip(1.04-occ/96*1.35,.16,1)
    if k in('mouth','tongue','teeth'): p.ao=np.full(len(n),.55 if k=='teeth' else .3)
joints={b:(np.array(S['heads'][m])).tolist() for b,m in MAIN.items()}; tails={b:list(S['tails'][m]) for b,m in MAIN.items()}
pickle.dump(dict(P={k:(p.P,p.R,p.W,p.tris(),p.normals(),p.ao) for k,p in P.items()},morph={k:p.D for k,p in P.items() if hasattr(p,'D')},looks=LK,B=B,joints=joints,tails=tails,SEAT=SEAT,roots=roots,rootsP=on_head(np.array(roots)).tolist(),M=M,rest={b:jh(m).tolist() for b,m in MAIN.items()}),open('parts.pkl','wb'))
for k,p in P.items(): print(k,len(p.P),len(p.tris()))
