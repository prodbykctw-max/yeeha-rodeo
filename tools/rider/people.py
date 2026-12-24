# The crowd: eight different adults on the same CC0 body, dressed, posed five ways, at two levels of detail. Writes people.pkl
import sys,pickle; sys.path.insert(0,'/home/claude/rider')
from pose import *
from scipy.spatial import cKDTree as KD
import trimesh
MD='macrodetails/'
def load(mix,uni,extra,h):
    V=[];F={};g=''
    for l in open(MH+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f': F.setdefault(g,[]).append([(int(c.split('/')[0])-1,0) for c in p[1:]])
    V=np.array(V)
    def t(f,w):
        for l in open(MH+'targets/'+f+'.target'):
            p=l.split()
            if len(p)==4 and p[0].isdigit(): V[int(p[0])]+=np.array([float(x) for x in p[1:]])*w
    for f,w in mix.items(): t(MD+f,w)
    for f,w in uni.items(): t(MD+'universal-'+f,w)
    for f,w in extra.items(): t(f,w)
    sk=json.load(open(MH+'rigs/default.mhskel')); J={k:V[v].mean(0) for k,v in sk['joints'].items()}; W=json.load(open(MH+'rigs/default_weights.mhw'))['weights']
    b=np.unique([i for f in F['body'] for i,_ in f]); lo=V[b,1].min(); S=h/(V[b,1].max()-lo); fix=lambda v:np.stack([v[...,0],-v[...,2],v[...,1]-lo],-1)*S
    return fix(V),F,sk,{k:fix(v) for k,v in J.items()},W,S
AW,MM='averageweight','averagemuscle'
def U(s,age='young',m=MM,w=AW): return f'{s}-{age}-{m}-{w}'
P=[ # name, race mix, body, height, top (sleeve reach 0..2), legs, hair, extras
 dict(n='w1',mix={'african-female-young':1},uni={U('female'):.7,U('female',w='maxweight'):.3},h=1.66,sl=.45,fit=.010,hair='afro'),
 dict(n='w2',mix={'caucasian-female-young':1},uni={U('female'):.6,U('female',m='maxmuscle',w='minweight'):.4},h=1.70,sl=0.0,fit=.006,hair='long'),
 dict(n='w3',mix={'african-female-young':.5,'caucasian-female-young':.5},uni={U('female',w='maxweight'):.65,U('female'):.35},h=1.62,sl=2,fit=.012,hair='bun'),
 dict(n='w4',mix={'asian-female-young':1},uni={U('female'):1},h=1.61,sl=.5,fit=.010,hair='bob'),
 dict(n='m1',mix={'african-male-young':1},uni={U('male',m='maxmuscle'):.6,U('male'):.4},h=1.82,sl=.6,fit=.016,hair='fade',beard=1),
 dict(n='m2',mix={'caucasian-male-young':.6,'caucasian-male-old':.4},uni={U('male'):.4,U('male',w='maxweight'):.6},h=1.78,sl=2,fit=.016,hair='bald',beard=1),
 dict(n='m3',mix={'african-male-young':.6,'asian-male-young':.4},uni={U('male'):.6,U('male',w='minweight'):.4},h=1.76,sl=.65,fit=.020,hair='locs'),
 dict(n='m4',mix={'caucasian-male-young':1},uni={U('male'):1},h=1.80,sl=2,fit=.014,hair='short',beard=.5)]
only=sys.argv[1:] ; OUT={}
def poses(arm,H,s):   # s: body height/1.68
    ch=jt(arm,'neck01'); C=lambda x,y,z:(x*s,ch[1]+y*s,ch[2]+z*s)
    def L(t,p): limb(arm,'upperarm01.L','lowerarm01.L','wrist.L',C(*t),p,1)
    def R(t,p): limb(arm,'upperarm01.R','lowerarm01.R','wrist.R',C(*t),p,1)
    def fresh(lean=0):
        for q in arm.pose.bones: q.matrix_basis=Matrix.Identity(4)
        rot(arm,'spine03',(1,0,0),lean); rot(arm,'head',(1,0,0),-lean*.5)
    def fist(sd,k):
        for f in range(2,6):
            for j,d in((1,60),(2,80),(3,45)): ax=(jt(arm,f'finger5-1.{sd}')-jt(arm,f'finger2-1.{sd}')).normalized(); rot(arm,f'finger{f}-{j}.{sd}',ax,(-1 if sd=='L' else 1)*d*k)
    def up(sd,a): rot(arm,'clavicle.'+sd,(0,1,0),(-a if sd=='L' else a))
    fresh(2); L((.25,-.02,-.56),(.4,.8,0)); R((-.25,-.02,-.56),(-.4,.8,0)); fist('L',.3); fist('R',.3); yield
    fresh(5); L((.035,-.36,-.10),(1,.1,-.7)); R((-.035,-.36,-.10),(-1,.1,-.7)); yield
    fresh(-5); up('L',18); up('R',18); L((.30,-.10,.50),(1,.2,-.2)); R((-.27,-.12,.52),(-1,.2,-.2)); fist('L',.15); fist('R',.15); yield
    fresh(-3); up('R',18); R((-.22,-.10,.52),(-1,.2,-.2)); L((.26,-.10,-.50),(.5,.8,0)); fist('R',1); fist('L',.4); yield
    fresh(0); R((-.12,-.44,.12),(-1,.1,-.8)); L((.20,-.26,-.28),(.8,.6,-.3)); fist('R',.55); fist('L',.7); yield
sm=lambda a,b,t:(lambda q:q*q*(3-2*q))(np.clip((t-a)/(b-a),0,1))
def relax(X,fa,it,k=.5):
    A={}
    for f in fa:
        for a,b in zip(f,f[1:]+f[:1]): A.setdefault(a,set()).add(b); A.setdefault(b,set()).add(a)
    ids=sorted(A); m={i:q for q,i in enumerate(ids)}; n=max(len(v) for v in A.values()); I=np.array([[m[j] for j in A[i]]+[m[i]]*(n-len(A[i])) for i in ids]); c=np.array([len(A[i]) for i in ids])[:,None]; Q=X[ids].copy()
    for _ in range(it): Q+=((Q[I].sum(1)-Q*(n-c))/c-Q)*k
    Y=X.copy(); Y[ids]=Q; return Y
def nrm(X,fa):
    N=np.zeros_like(X)
    for f in fa:
        for k in range(1,len(f)-1): c=np.cross(X[f[k]]-X[f[0]],X[f[k+1]]-X[f[0]]); N[list(f)]+=c
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
for p in P:
    if only and p['n'] not in only: continue
    clear(); V,F,sk,J,W,S=load(p['mix'],p['uni'],{},p['h']); arm=rig(sk,J); s=p['h']/1.68; B=[[i for i,_ in f] for f in F['body']]; used=np.unique([i for f in B for i in f]); N=nrm(V,B)
    j=lambda b:np.array(J[sk['bones'][b]['head']]); names=list(W); dom=np.full(len(V),-1); bw=np.zeros(len(V))
    for k,n in enumerate(names):
        for i,w in W[n]:
            if w>bw[int(i)]: bw[int(i)]=w; dom[int(i)]=k
    nm=np.array(names+['']); D=nm[dom]; isin=lambda *q:np.array([any(d.startswith(x) for x in q) for d in D])
    armb=isin('upperarm','lowerarm','wrist','metacarpal','finger'); 
    # how far down the arm: 0 shoulder, 1 elbow, 2 wrist
    ta=np.zeros(len(V))
    for sd in 'LR':
        a,b,c=j('upperarm01.'+sd),j('lowerarm01.'+sd),j('wrist.'+sd); m=armb&((V[:,0]>0)==(sd=='L')); d=(b-a)/np.linalg.norm(b-a); t1=((V-a)@d)/np.linalg.norm(b-a); e=(c-b)/np.linalg.norm(c-b); t2=((V-b)@e)/np.linalg.norm(c-b); ta[m]=np.where(t1[m]<1,t1[m],1+np.clip(t2[m],0,1.5))
    hip=j('upperleg01.L')[2]; neck=j('neck01')[2]; ank=j('foot.L')[2]; z=V[:,2]; eye=j('eye.L'); hd=isin('head','jaw','levator','oculi','orbic','oris','risor','special','tempo','neck','tongue')
    parts={}  # name: (X, faces, region, tint, ratio near, far)
    def add(n,X,fa,reg,tint,near,far): parts[n]=(X,fa,reg,tint,near,far)
    T0=np.ones(len(V))
    neckline=lambda X:(X[:,2]<neck+.035*s-.10*np.clip(-(X[:,1]-j('neck01')[1])/.12,0,1)*s)
    sl=p['sl']; tk=sl<.1
    intop=(z>hip-.015*s)&neckline(V)&(~armb|(ta<(sl if not tk else .02)))&~hd
    if tk: intop&=~((abs(V[:,0])<.075*s)&(z>neck-.10*s)&(V[:,1]<j('neck01')[1]))|(z<neck-.10*s)
    inleg=(z<hip+.05*s)&(z>ank+.015*s)&~armb; shoe=z<ank+.03*s
    ft=[f for f in B if all(intop[i] for i in f)]; fl=[f for f in B if all(inleg[i] for i in f)]; fs=[f for f in B if all(shoe[i] for i in f)]
    def garment(fa,off,it,ex=None):
        X=relax(V,fa,it); Nn=nrm(X,fa); ids=np.unique([i for f in fa for i in f]); X[ids]+=Nn[ids]*(off if np.isscalar(off) else off[ids][:,None]); kd=KD(V[used]); d,q=kd.query(X[ids]); o=((X[ids]-V[used][q])*N[used][q]).sum(1); X[ids]+=N[used][q]*np.maximum(0,.007-o)[:,None]; return X
    drape=p['fit']*(1+1.2*sm(neck-.25*s,hip,z)); Xt=garment(ft,drape,14 if not tk else 6)
    # loose cloth folds
    fo=(np.sin(z*95+V[:,0]*60+3*np.sin(V[:,1]*30))*.0028+np.sin(z*47-V[:,0]*90)*.0024)*sm(neck-.10*s,neck-.3*s,z)*(0 if tk else 1)+np.where(armb,np.sin(ta*22)*.003,0); Xt+=N*fo[:,None]; add('top',Xt,ft,1,T0*(.93+30*fo),620,130)
    kn=np.exp(-((z-j('lowerleg01.L')[2])/.05)**2); fo=(np.sin(z*130+V[:,0]*40)*.0025*(kn+.35)+np.sin(z*210)*.003*sm(ank+.12*s,ank+.03*s,z)); Xl=garment(fl,(.009+(.024 if p['n'][0]=='m' else .017)*sm(hip-.05*s,ank+.05*s,z))*1.0,12); Xl+=N*fo[:,None]; add('leg',Xl,fl,2,T0*(.95+30*fo),420,120)
    Xs=relax(V,fs,10); Xs+=nrm(Xs,fs)*.011; Xs[:,2]=np.maximum(Xs[:,2],.0); add('shoe',Xs,fs,4,np.where(Xs[:,2]<.018,2.2,1.),150,36)
    # skin that shows
    hide=lambda f:(all(intop[i] for i in f) and all(z[i]<neck-.0*s and (not armb[i] or ta[i]<sl-.12) for i in f) and all(neckline(V[[i]]-[0,0,-.03])[0] for i in f)) or all(inleg[i] and z[i]<hip+.02*s for i in f) or all(shoe[i] for i in f)
    vis=[f for f in B if not hide(f)]; hf=[f for f in vis if all(hd[i] for i in f)]; bf=[f for f in vis if not all(hd[i] for i in f)]
    def unit(n): 
        d=np.zeros(len(V))
        for l in open(MH+f'targets/expression/units/african/{n}.target'):
            q=l.split()
            if len(q)==4 and q[0].isdigit(): d[int(q[0])]=np.linalg.norm([float(x) for x in q[1:]])
        return d/d.max()
    lipm=sm(.45,.8,unit('mouth-compression'))*(N[:,1]<-.2); face=T0*(1-.42*lipm); ex=abs(V[:,0]); face*=1-.72*np.exp(-((ex-eye[0])/(.017*s))**4-((z-eye[2]-.0235*s+.25*np.maximum(0,ex-eye[0]-.006))/(.0042*s))**2)*(V[:,1]<eye[1]); face*=1-.5*np.exp(-((ex-eye[0])/(.016*s))**4-((z-eye[2])/(.007*s))**2)*(V[:,1]<eye[1]+.01)
    if p.get('beard'): bd=sm(eye[2]-.045*s,eye[2]-.075*s,z)*sm(neck+.035*s,neck+.06*s,z)*(V[:,1]<eye[1]+.055*s)*(1-lipm)*(1-np.exp(-(V[:,0]/(.020*s))**4-((z-(eye[2]-.082*s))/(.006*s))**2)); face*=1-.72*p['beard']*bd
    # scalp
    top=V[used][:,2].max(); hl=lambda X:X[:,2]-(eye[2]+.062*s-np.clip((X[:,1]-(eye[1]-.02))/.12,0,1.4)*.115*s); sc=hd&(hl(V)>0); ears=(abs(V[:,0])>.066*s)&(z<eye[2]+.03*s)&(V[:,1]>eye[1]+.02); hr=p['hair']
    if hr in('fade','short','bald','locs','long','bun','bob','afro'): face*=1-(.8 if hr!='bald' else .12)*sm(0,.012,hl(V))*hd*(~ears)
    add('head',V.copy(),hf,0,face,1150,150); add('body',V.copy(),bf,0,T0*.97,620,110)
    hfaces=[f for f in B if all(sc[i] and not ears[i] for i in f)]; c0=np.array([0,eye[1]+.095*s,eye[2]+.035*s]); X=relax(V,hfaces,4); e=sm(0,.035,hl(V)); rng=np.random.default_rng(len(hr)+len(p['n'])); ns=np.sin(V@[210,90,60])*np.sin(V@[70,190,110])*np.sin(V@[40,80,230])
    if hr!='bald':
        thick=dict(fade=.006,short=.018,locs=.014,long=.018,bun=.010,bob=.022,afro=.072)[hr]*s; amp=dict(afro=.007,short=.005,locs=.004).get(hr,.0015); u=(V-c0); u/=np.linalg.norm(u,axis=1)[:,None]; X=X+(N*.4+u*.6)*(thick*(.18+.82*e)+amp*ns*e)[:,None]; add('hair',X,hfaces,3,1+.35*ns*(hr!='bald'),260,70)
    Vx=[];Fx=[]
    def tube(C,r,k=7,col=1.):
        C=np.array(C);o=len(Vx);t=np.gradient(C,axis=0);t/=np.linalg.norm(t,axis=1)[:,None]
        for q,(c,tt) in enumerate(zip(C,t)):
            a=np.cross(tt,[0,1,.2]);a/=np.linalg.norm(a);b=np.cross(tt,a)
            for g in np.linspace(0,2*np.pi,k,endpoint=False): Vx.append(c+(a*np.cos(g)+b*np.sin(g)*.7)*r[q])
        for q in range(len(C)-1):
            for g in range(k): Fx.append((o+q*k+g,o+q*k+(g+1)%k,o+(q+1)*k+(g+1)%k,o+(q+1)*k+g))
        Fx.append(tuple(o+(len(C)-1)*k+g for g in range(k)))
    if hr in('long','bob','locs'):
        ln=dict(long=.40,bob=.17,locs=.27)[hr]*s; K=dict(long=13,bob=13,locs=22)[hr]
        for a in np.linspace(-2.05,2.05,K):   # 0 is the back
            R=(.083 if hr!='locs' else .078)*s; x,y=np.sin(a)*R*.95,eye[1]+.085*s+np.cos(a)*R*1.05; q=np.linspace(0,1,7); w=(.034 if hr!='locs' else .012)*s; L_=ln*(1-.12*rng.random())
            C=np.stack([x*(1+.22*q+.05*np.sin(q*7+a*3)),y+ (.02*q*np.cos(a)+.012*np.sin(q*6+a*5)*(hr=='long'))+.0*q,eye[2]+.035*s-q*L_+.03*s*(1-q)],1); C[:,1]=np.where(abs(a)<1.1,np.maximum(C[:,1],eye[1]+.115*s+.045*q),C[:,1]); tube(C,w*np.array([.6,1,1.05,1,.95,.8,.35]) if hr!='locs' else w*np.array([.8,1,1,1,1,1,.7]))
    if hr=='bun':
        for th in range(1): 
            C=[[0,eye[1]+.165*s+.0*q,eye[2]+.115*s+q] for q in np.linspace(-.036,.036,6)*s]; tube(C,np.array([.012,.032,.040,.040,.032,.010])*s,9)
    ob=[]
    def mk(n,X,fa,W_,tint,reg):
        ids=np.unique([i for f in fa for i in f]); m={i:k for k,i in enumerate(ids)}; me=bpy.data.meshes.new(n); me.from_pydata(X[ids].tolist(),[],[[m[i] for i in f] for f in fa]); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); at=me.attributes.new('tint','FLOAT','POINT'); at.data.foreach_set('value',np.asarray(tint)[ids].astype(np.float32)); o=bpy.data.objects.new(n,me); bpy.context.collection.objects.link(o)
        if W_ is None: vg=o.vertex_groups.new(name='head'); vg.add(list(range(len(ids))),1.,'REPLACE')
        else:
            for b_,l in W_.items():
                vg=None
                for i,w in l:
                    if int(i) in m and w>1e-3: vg=vg or o.vertex_groups.new(name=b_); vg.add([m[int(i)]],w,'REPLACE')
        return o
    for n,(X,fa,reg,tint,nr,fr) in parts.items(): ob.append((mk(n,X,fa,W,tint,reg),reg,nr,fr))
    if Vx: Q=np.array(Vx); ob.append((mk('strands',Q,Fx,None,1+.25*np.sin(np.arange(len(Q))*2.1),3),3,min(520,2*len(Q)),90))
    # eyes
    ei=[];ef=[];et=[]
    for sd in(1,-1):
        c=j('eye.L')*[sd,1,1]; r=.0118*s; o=len(ei); 
        for a in np.linspace(.0,1.15,5):
            for g in np.linspace(0,2*np.pi,10,endpoint=False): ei.append(c+r*np.array([np.sin(a)*np.cos(g),-np.cos(a),np.sin(a)*np.sin(g)])); et.append(.05 if a<.5 else 1.)
        for q in range(4):
            for g in range(10): ef.append((o+q*10+g,o+(q+1)*10+g,o+(q+1)*10+(g+1)%10,o+q*10+(g+1)%10))
    ob.append((mk('eyes',np.array(ei),ef,None,et,5),5,160,0))
    res={}
    for lod in(0,1):
        cur=[]
        for o,reg,nr,fr in ob:
            tgt=(nr,fr)[lod]
            if not tgt: continue
            o.modifiers.clear(); me=o.data; tc=sum(len(q.vertices)-2 for q in me.polygons); tm=o.modifiers.new('t','TRIANGULATE'); d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,tgt/tc); a=o.modifiers.new('a','ARMATURE'); a.object=arm; a.use_deform_preserve_volume=True; cur.append((o,reg))
        PP=[];NN=[];TT=None
        for _ in poses(arm,None,s):
            dg=bpy.context.evaluated_depsgraph_get(); pp=[];nn=[];tt=[];rr=[];ti=[];n0=0
            for o,reg in cur:
                me=o.evaluated_get(dg).data; n=len(me.vertices); q=np.zeros(n*3); me.vertices.foreach_get('co',q); pp.append(q.reshape(-1,3)); q=np.zeros(n*3); me.vertices.foreach_get('normal',q); nn.append(q.reshape(-1,3)); tt+=[[i+n0 for i in f.vertices] for f in me.polygons]; rr+=[reg]*n; q=np.zeros(n); me.attributes['tint'].data.foreach_get('value',q); ti.append(q); n0+=n
            PP.append(np.concatenate(pp));NN.append(np.concatenate(nn)); TT=np.array(tt); RR=np.array(rr); TI=np.concatenate(ti)
        assert len({len(x) for x in PP})==1
        # shading where cloth meets skin and under the chin
        me=trimesh.Trimesh(PP[0],TT,process=False); rg=np.random.default_rng(2); ds=rg.normal(size=(56,3)); ds/=np.linalg.norm(ds,axis=1)[:,None]; oc=np.zeros(len(PP[0]));w=np.zeros(len(oc))
        for q in ds:
            c=NN[0]@q; i=np.where(c>.08)[0]; h=me.ray.intersects_any(PP[0][i]+NN[0][i]*.004,np.repeat(q[None],len(i),0)); w[i]+=c[i];oc[i]+=c[i]*~h
        ao=np.clip(.25+.85*oc/np.maximum(w,1e-6),.2,1); res[lod]=dict(P=np.array(PP),N=np.array(NN),T=TT,reg=RR,tint=TI,ao=ao); print(p['n'],lod,len(PP[0]),len(TT))
    OUT[p['n']]=dict(lod=res,beard=p.get('beard',0),hair=hr,h=p['h'])
    pickle.dump(OUT,open('people.pkl' if not only else 'people_t.pkl','wb'))
