# Cuts, tailors and dresses one crew member. Shared head work (face looks, mouth, teeth) is in head_part.py.
exec(open('head_part.py').read()); SD=S
from scipy.ndimage import gaussian_filter1d,gaussian_filter
nk,sh,hipz=jh('neck01'),jh('upperarm01.L'),jh('upperleg01.L')[2]; HM=M['head'][:3,:3]; on_head=lambda R:(np.c_[R,np.ones(len(R))]@M['head'].T)[:,:3]; UP=np.array([0,0,1.]); TAU=2*np.pi
def outward(p):
    t=trimesh.Trimesh(p.P,p.tris(),process=False)
    if t.volume<0: p.f=[f[::-1] for f in p.f]
    return p
def strip(rows,W,R,closed=False):
    n=len(rows[0]); f=[]; m=n if closed else n-1
    for r in range(len(rows)-1):
        for i in range(m): j=(i+1)%n; f.append((r*n+i,r*n+j,(r+1)*n+j,(r+1)*n+i))
    return Part(np.concatenate(rows),np.concatenate([R]*len(rows)),np.concatenate([W]*len(rows)),f)
def merge(*ps):
    o=0;P=[];R=[];W=[];f=[];D=[];U=[]
    for p in ps:
        f+=[tuple(i+o for i in q) for q in p.f]; o+=len(p.P); P.append(p.P);R.append(p.R[:,:3]);W.append(p.W)
        if hasattr(p,'D'): D.append(p.D)
        if p.uv is not None: U.append(p.uv)
    q=Part(np.concatenate(P),np.concatenate(R),np.concatenate(W),f,np.concatenate(U) if len(U)==len(ps) else None)
    if len(D)==len(ps): q.D=np.concatenate(D)
    return q
def clip(p,fn):   # cut a mesh along fn(rest)=0 and keep the positive side, with new points right on the line
    v=np.asarray(fn(p.R),float); v=np.where(abs(v)<1e-6,1e-6,v); P=list(p.P);R=list(p.R);W=list(p.W);E={};out=[]
    def cut(a,b):
        k=(min(a,b),max(a,b))
        if k not in E: t=v[a]/(v[a]-v[b]); E[k]=len(P); P.append(p.P[a]*(1-t)+p.P[b]*t); R.append(p.R[a]*(1-t)+p.R[b]*t); W.append(p.W[a]*(1-t)+p.W[b]*t)
        return E[k]
    for f in p.f:
        s=v[list(f)]>0
        if s.all(): out.append(f); continue
        if not s.any(): continue
        q=[]
        for a,b in zip(f,f[1:]+f[:1]):
            if v[a]>0: q.append(a)
            if (v[a]>0)!=(v[b]>0): q.append(cut(a,b))
        if len(q)>2: out.append(tuple(q))
    p=Part(np.array(P),np.array(R),np.array(W),out); return p.keep(lambda r:True)
def biggest(p):   # drop loose crumbs
    a=np.arange(len(p.P))
    def r(i):
        while a[i]!=i: a[i]=a[a[i]]; i=a[i]
        return i
    for f in p.f:
        for i in f[1:]: a[r(i)]=r(f[0])
    g=np.array([r(i) for i in range(len(a))]); u,c=np.unique(g,return_counts=True); k=u[c.argmax()]; p.f=[f for f in p.f if g[f[0]]==k]; return p.keep(lambda r:True)
def clear_of(p,src,gap,mask=None):
    n=src.normals(); d,i=cKDTree(src.P).query(p.P,k=3); h=((p.P[:,None]-src.P[i])*n[i]).sum(2).max(1); w=1/(d+1e-4); nn=unit((n[i]*w[...,None]).sum(1)); k=np.clip(gap-h,0,.03)*(d[:,0]<.07)
    if mask is not None: k=k*mask
    p.P+=nn*k[:,None]
class Path:   # an evenly spaced, smoothed run along a cloth edge. E points off the cloth, N out of it
    def __init__(s,p,L,n,closed=False,sm_=2.0):
        nor=p.normals(); A=p.adj(); S=set(L); L=list(L); Q=p.P[L+(L[:1] if closed else [])]; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; g=np.linspace(0,d[-1],n,endpoint=not closed)
        e=[]
        for i in L:
            nb=[j for j in A[i] if j not in S]; e.append(p.P[i]-p.P[nb].mean(0) if nb else np.zeros(3))
        f=lambda a:np.stack([np.interp(g,d,np.r_[a,a[:1]][:,k] if closed else a[:,k]) for k in range(a.shape[1])],1); md='wrap' if closed else 'nearest'; G=lambda a,q:gaussian_filter1d(a,q,axis=0,mode=md)
        s.P=G(f(p.P[L]),sm_); s.R=G(f(p.R[L][:,:3]),sm_); s.W=G(f(p.W[L]),sm_); s.W/=s.W.sum(1,keepdims=True); s.N=unit(G(f(nor[L]),sm_*2)); s.T=unit((np.roll(s.P,-1,0)-np.roll(s.P,1,0)) if closed else np.gradient(s.P,axis=0)); x=G(f(np.array(e)),sm_*2); x-=s.T*(x*s.T).sum(1,keepdims=True); x-=s.N*(x*s.N).sum(1,keepdims=True); s.E=unit(G(unit(x),sm_)); s.s=g; s.n=n; s.c=closed
    def strip(s,rows): return strip(rows,s.W,s.R,s.c)
def run(p,L,ok):   # the longest unbroken stretch of a loop that passes ok
    k=ok(p.R[L]); n=len(L)
    if k.all(): return L
    st=next(i for i in range(n) if k[i] and not k[i-1]); L=L[st:]+L[:st]; k=np.r_[k[st:],k[:st]]; best=[];c=[]
    for i,v in zip(L,k):
        if v: c.append(i)
        else: best=max(best,c,key=len); c=[]
    return max(best,c,key=len)
def lay(src,Q,h,k=6):   # rest a point on the outside of a cloth, h above it
    n=src.normals(); d,i=cKDTree(src.P).query(Q,k=k); w=1/(d+2e-3)**2; w/=w.sum(1,keepdims=True); nn=unit((n[i]*w[...,None]).sum(1)); dd=(((Q[:,None]-src.P[i])*nn[:,None]).sum(2)*w).sum(1); return Q+nn*(h-dd)[:,None],nn
def tube(C,r,W,k=8,closed=False,mod=None,R=None):
    C=np.asarray(C,float); n=len(C); t=unit(np.roll(C,-1,0)-np.roll(C,1,0)) if closed else unit(np.gradient(C,axis=0)); u=np.zeros_like(C); v=np.array([.13,.21,.97]); v=unit(v-t[0]*v.dot(t[0]))
    for i in range(n): v=unit(v-t[i]*v.dot(t[i])); u[i]=v
    w=np.cross(t,u); rr=np.full(n,r) if mod is None else mod; a=np.arange(k)/k*TAU; P=(C[:,None]+(u[:,None]*np.cos(a)[None,:,None]+w[:,None]*np.sin(a)[None,:,None])*rr[:,None,None]).reshape(-1,3)
    f=[(i*k+j,i*k+(j+1)%k,((i+1)%n)*k+(j+1)%k,((i+1)%n)*k+j) for i in range(n if closed else n-1) for j in range(k)]; return Part(P,np.repeat(C if R is None else R,k,0),np.repeat(W,k,0),f)
def face_out(p,ref):   # flip a strip so it faces the same way as the cloth under it
    n=p.normals(); i=cKDTree(ref.P).query(p.P)[1]
    if (n*ref.normals()[i]).sum()<0: p.f=[f[::-1] for f in p.f]
    return p
def relax_(s,it,k=.5,mask=None):   # edges are smoothed along themselves, and only where the mask says so
    A=s.adj(); n=max(map(len,A)); I=np.array([a+[i]*(n-len(a)) for i,a in enumerate(A)]); c=np.array([len(a) for a in A])[:,None]; lp=s.loops(); mv=np.ones(len(s.P)) if mask is None else np.asarray(mask,float); w=mv.copy(); w[[i for l in lp for i in l]]=0
    for _ in range(it):
        q=s.P[I].sum(1)-s.P*(n-c); s.P=s.P+(q/c-s.P)*(k*w)[:,None]
        for l in lp: p=s.P[l]; s.P[l]=p+(p*.5+(np.roll(p,1,0)+np.roll(p,-1,0))*.25-p)*(mv[l]*k)[:,None]
Part.relax=relax_
# ---- cloth on cloth on skin
R0=trimesh.Trimesh(body.P,body.tris(),process=False)
jeans.relax(3,.45); jacket.relax(2,.4); tank.relax(4,.5)
clear_of(tank,body,.0035); clear_of(jeans,body,.005)
jeans=biggest(jeans); jacket=biggest(jacket)
ms=sm(sh[0]-.015,sh[0]-.055,abs(jacket.R[:,0])); lowj=sm(hipz+.17,hipz+.10,jacket.R[:,2])*(abs(jacket.R[:,0])<.26)
for _ in range(5): clear_of(jacket,tank,.0125,ms); clear_of(jacket,body,.0075); clear_of(jacket,jeans,.0165,lowj); jacket.relax(4,.5,lowj); jacket.relax(1,.35)
clear_of(jacket,jeans,.0165,lowj)
# the lowered shoulder and the front of her blazer are padded and pressed, not shrink-wrapped
so=np.array(SD['heads']['upperarm01.L']); near=lambda c,r:sm(r,r*.45,np.linalg.norm(jacket.P-c,axis=1))
for _ in range(3): jacket.relax(7,.5,near(so+[.02,0,.02],.13)); clear_of(jacket,body,.010)
if not MAN:
    for _ in range(4): jacket.relax(6,.5,((jacket.R[:,1]<nk[1])&(abs(jacket.R[:,0])<.17)&(jacket.R[:,2]>hipz+.10)&(jacket.R[:,2]<nk[2]-.06)).astype(float)); clear_of(jacket,tank,.0075,ms)
clear_of(jacket,tank,.0095,ms)
def spread(p,it):   # skin weights blend over a wider band, so the armpit opens like cloth instead of tearing into points
    A=p.adj(); n=max(map(len,A)); I=np.array([q+[i]*(n-len(q)) for i,q in enumerate(A)])
    for _ in range(it): p.W=p.W*.4+p.W[I].mean(1)*.6
    p.W/=p.W.sum(1,keepdims=True)
spread(jacket,14); spread(jeans,5); spread(tank,8)
yf=nk[1]-.02
# trousers: waist and hem
hem_j=.105; jeans=biggest(clip(jeans,lambda r:np.minimum(hipz+(.088 if MAN else .110)-r[:,2],r[:,2]-hem_j)))
# the hole for the neck is an oval round the neck itself, so nothing slides off the shoulder
col=lambda r,rx,ry:(np.hypot(r[:,0]/rx,(r[:,1]-nk[1]-.004)/ry)-1)*min(rx,ry)
# shirt neck
if MAN: nt=lambda r:np.maximum(nk[2]-.012+.42*(r[:,1]-.03)-r[:,2],col(r,.083,.090))
else: nt=lambda r:1.469+.27*(r[:,1]-.015)-r[:,2]
tank=biggest(clip(tank,lambda r:np.minimum(np.minimum(nt(r),r[:,2]-hipz-.045),(.135 if MAN else .118)-abs(r[:,0]))))
# jacket: neck, front opening, hem, cuffs
hz=hipz+(.034 if MAN else .022); vb=hipz+.215   # vb: her one button
neckP=(lambda r:np.maximum(nk[2]-.020+.40*(r[:,1]-.04)-r[:,2],col(r,.092,.088))) if MAN else (lambda r:np.maximum(nk[2]-.004+.40*(r[:,1]-.04)-r[:,2],col(r,.074,.074)))
if MAN: hw=lambda z:.050+.016*sm(hipz+.1,nk[2]-.07,z)
else: hw=lambda z:np.where(z>vb,-.004+.092*np.clip((z-vb)/(nk[2]-.08-vb),0,1.3)**.85,-.004+.070*np.clip((vb-.02-z)/(vb-.02-hz),0,1)**1.35)
opn=lambda r:np.where(r[:,1]<yf,abs(r[:,0])-hw(r[:,2]),.1)
def cuff(r):
    a=abs(r[:,0]); s=np.stack([a,r[:,1],r[:,2]],1); e,w=jh('lowerarm01.L'),jh('wrist.L'); d=w-e; t=((s-e)@d)/(d@d); return ((1.02 if MAN else .975)-t)*np.linalg.norm(d)
jacket=biggest(clip(jacket,lambda r:np.minimum.reduce([neckP(r),opn(r),r[:,2]-hz,cuff(r)])))
main=max(jacket.loops(),key=len); cuffs=[l for l in jacket.loops() if len(l)>12 and abs(jacket.R[l,0]).mean()>.35]; print('jacket loops',[(len(l),jacket.R[l,:3].mean(0).round(2).tolist()) for l in jacket.loops()][:6])
class _Torso: pass
TOR=_Torso(); _k=jacket.W[:,[BI[x] for x in('uarmL','larmL','handL','uarmR','larmR','handR')]].sum(1)<.35; TOR.P=jacket.P[_k]; _tn=jacket.normals()[_k]; TOR.normals=lambda:_tn   # collars and lapels only ever lie on the body of the jacket, not on the sleeve
extra=[];trim=[];steel=[];buttons=[]
def turn_in(p,sm_=1.5,back=.030):   # every edge gets a real fold with cloth thickness
    q=[]
    for l in p.loops():
        if len(l)<10: continue
        a=Path(p,l,max(24,int(len(l)*1.5)),True,sm_); r=[a.P+0*a.E,a.P+a.E*.0022-a.N*.0012,a.P+a.E*.0014-a.N*.0040,a.P-a.E*back*.4-a.N*.0052,a.P-a.E*back-a.N*.0052]; s=a.strip(r); q.append(face_out(s,s) if 0 else s)
    return merge(p,*[fix_dir(s,p) for s in q])
def fix_dir(s,p):   # first row must face like the cloth
    n=s.normals(); m=len(s.P)//5; i=cKDTree(p.P).query(s.P[:m])[1]
    if (n[:m]*p.normals()[i]).sum()<0: s.f=[f[::-1] for f in s.f]
    return s
def ribs(path,wide,hgt,n,amp,over=.003,src=None,tight=0.):   # knitted band sewn over an edge
    a=amp*np.cos(np.arange(path.n)*TAU/4)[:,None]; P,E,N=path.P,path.E,path.N; md='wrap' if path.c else 'nearest'; c=P.mean(0)
    def at(d,h):
        q=P-E*d; nn=N
        if src is not None and d>.004: q,nn=lay(src,q,0); q=gaussian_filter1d(q,3,axis=0,mode=md); nn=unit(gaussian_filter1d(nn,3,axis=0,mode=md))
        q=q+nn*h; k=tight*sm(wide*.75,0,d); return q+((c+E*((q-c)*E).sum(1,keepdims=True))-q)*k
    return path.strip([at(wide+.002,.0005),at(wide,hgt*.6+a*.4),at(wide*.88,hgt+a),at(wide*.5,hgt*1.15+a),at(wide*.1,hgt+a),at(-over,hgt*.4+a*.6),at(-over,-.003),at(wide*.4,-.006)])
if MAN:
    # blouson: knit hem and cuffs, stand-and-fold collar, metal zip on both open fronts, slant pockets
    neck=run(jacket,main,lambda r:r[:,2]>nk[2]-.085); a=Path(jacket,neck,150,False,2.5); u=np.linspace(-1,1,a.n); U=unit(a.E*.35+UP*sm(.95,.55,abs(u))[:,None]*.9+a.E*.4*sm(.55,.95,abs(u))[:,None]); hgt=(.026*sm(1.0,.72,abs(u))+.003)[:,None]; w=(.044+.011*sm(.60,.97,abs(u)))[:,None]
    P,E,N=a.P,a.E,a.N; top=P+U*hgt; O=unit(N+.15*UP-.25*E); r=[P-E*.003+N*.001,P+U*hgt*.5+N*.001,top,top+O*.004+UP*.0015,top+O*.008-UP*.001]
    for k in(.35,.7,1.0):
        q=P-E*w*k+N*.006; q,_=lay(TOR,q,.0115-.0035*k); r.append(q*(k if k<1 else 1)+(top+O*.011)*(1-(k if k<1 else 1)))
    r.append(lay(TOR,r[-1],.0022)[0]); r.append(lay(TOR,r[-3],.0022)[0]); r=[gaussian_filter1d(x,1.2,axis=0,mode='nearest') for x in r]; collar=a.strip(r)
    n=collar.normals()[a.n*6:a.n*7]; 
    if (n*N).sum()<0: collar.f=[f[::-1] for f in collar.f]
    fronts=[run(jacket,main,lambda r,g=g:(r[:,0]*g>.01)&(r[:,1]<yf)&(r[:,2]>hz+.030)&(r[:,2]<nk[2]-.075)&(abs(r[:,0])<.12)) for g in(1,-1)]
    for L in fronts:
        b=Path(jacket,L,max(60,int(.42/.0032)),False,2.5); m=np.arange(b.n)%2; C=b.P+b.E*.0035+b.N*.0015; steel.append(tube(C,.002,b.W,6,mod=.0014+.0014*m,R=b.R)); t=b.strip([b.P-b.E*.004+b.N*.0012,b.P+b.E*.0035+b.N*.0002,b.P+b.E*.0035-b.N*.0012]); trim.append(fix_dir2(t,b) if 0 else t)
        st=b.P-b.E*.012; q,_=lay(TOR,st,.0008); 
    hemL=run(jacket,main,lambda r:r[:,2]<hz+.004); hp=Path(jacket,hemL,384,False,3); print('hem path',len(hemL),len(main),hp.P.min(0).round(3),hp.P.max(0).round(3),'E',hp.E.mean(0).round(2),'len',hp.s[-1].round(3)); trim.append(ribs(hp,.036,.0062,0,.0009,src=jacket))
    for l in cuffs: trim.append(ribs(Path(jacket,l,168,True,4),.045,.0062,0,.0010,tight=.10))
else:
    # blazer: notched lapels rolling to one button, flap pockets, plain sleeve
    zn=nk[2]-.092; zc=nk[2]-.088
    def lapel(g):
        L=run(jacket,main,lambda r:(r[:,0]*g>-.02)&(r[:,1]<yf)&(r[:,2]>vb+.010)&(r[:,2]<zn)); a=Path(jacket,L,70,False,3)
        if a.R[0,2]>a.R[-1,2]: 
            for k in('P','R','W','N','E','T'): setattr(a,k,getattr(a,k)[::-1])
        t=np.linspace(0,1,a.n); w=(.004+.068*sm(0,1,t**.75)-.004*sm(.6,1,t))[:,None]; tilt=(.020*sm(.72,1,t))[:,None]; r=[a.P-a.N*.003,a.P+a.E*.0025+a.N*.0015,a.P+a.N*.0055]
        for k in(.22,.45,.7,.9,1.0): q=a.P-a.E*w*k+UP*tilt*k*(1 if 1 else 0); q,_=lay(TOR,q,.0052 if k<1 else .0042); r.append(q)
        r.append(lay(TOR,r[-1],.0012)[0]); r.append(lay(TOR,r[-3],.0012)[0]); r=[gaussian_filter1d(x,1.5,axis=0,mode='nearest') for x in r]; s=a.strip(r); n=s.normals()[a.n*5:a.n*6]
        if (n*a.N).sum()<0: s.f=[f[::-1] for f in s.f]
        cap=[r[k][-1] for k in range(2,8)]+[r[k][-1] for k in(8,9)]; return s,a,r
    LP=[lapel(g) for g in(1,-1)]
    neck=run(jacket,main,lambda r:r[:,2]>zc); a=Path(jacket,neck,150,False,2.5); u=np.linspace(-1,1,a.n); P,E,N=a.P,a.E,a.N; bk=sm(.95,.45,abs(u))[:,None]; U=unit(E*.5+UP*bk); hgt=.020*bk+.0025; top=P+U*hgt; w=(.040+.012*sm(.7,1,abs(u)))[:,None]; O=unit(N+.1*UP); dn=(UP*(-.012*sm(.80,1,abs(u)))[:,None])*0
    r=[P-E*.003-N*.002,P+U*hgt*.5,top,top+O*.0045]
    for k in(.3,.65,1.0): q=P-E*w*k+N*.006; q,_=lay(TOR,q,.0092-.0035*k); r.append(q*(.5+.5*k)+(top+O*.0085)*(.5-.5*k))
    r.append(r[-1]-N*.003); r.append(r[-3]-N*.004); r=[gaussian_filter1d(x,1.2,axis=0,mode='nearest') for x in r]; cb=a.strip(r); n=cb.normals()[a.n*5:a.n*6]
    if (n*N).sum()<0: cb.f=[f[::-1] for f in cb.f]
    collar=merge(cb,LP[0][0],LP[1][0])
# ---- things sewn onto the cloth: placed on the flat pattern (rest pose), laid on the draped cloth
FR=np.where((jacket.R[:,1]<yf)&(abs(jacket.R[:,0])<sh[0]+.02))[0]; FK=cKDTree(jacket.R[FR][:,[0,2]]); JN=jacket.normals()
def sew(X,Z,h):
    q=np.stack([X,Z],1); d,i=FK.query(q,k=5); w=1/(d+3e-3)**2; w/=w.sum(1,keepdims=True); i=FR[i]; A=jacket.P[i]; g=np.zeros((len(q),3)); W=np.zeros((len(q),len(B))); nn=unit((JN[i]*w[...,None]).sum(1))
    for a in range(len(q)):   # local straight fit from pattern to draped cloth
        dd,ii=FK.query(q[a],k=14); ii=FR[ii]; ww=np.exp(-(dd/.02)**2)+1e-3; S=np.linalg.lstsq(np.c_[jacket.R[ii][:,[0,2]],np.ones(14)]*ww[:,None],jacket.P[ii]*ww[:,None],rcond=None)[0]; g[a]=np.r_[q[a],1]@S; W[a]=(jacket.W[ii]*ww[:,None]).sum(0)/ww.sum()
    return g+nn*np.asarray(h)[:,None],nn,W
def patch(cx,cz,ang,L,H,h,nx=22,ny=6):   # a flap or welt with soft raised edges
    a,b=np.meshgrid(np.linspace(-1,1,nx),np.linspace(-1,1,ny)); c,s=np.cos(ang),np.sin(ang); x=a*L/2;y=b*H/2; X=cx+x*c-y*s; Z=cz+x*s+y*c; e=np.minimum(1-abs(a),(1-abs(b))*H/L*1.5); hh=.0022+h*np.sqrt(np.clip(e/.10,0,1)); P,n,W=sew(X.ravel(),Z.ravel(),hh.ravel()); P,_n=P,n
    f=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]; q=Part(P,np.stack([X.ravel(),0*X.ravel()+yf,Z.ravel()],1),W,f)
    if (q.normals()*n).sum()<0: q.f=[t[::-1] for t in q.f]
    return q
def button(cx,cz,r=.0105):
    P,n,W=sew(np.array([cx]),np.array([cz]),np.array([.004])); n=n[0]; x=unit(np.cross(n,UP)); y=np.cross(n,x); a=np.linspace(0,TAU,24,endpoint=False); rows=[P[0]+(x[None]*np.cos(a)[:,None]+y[None]*np.sin(a)[:,None])*r*k+n*h for k,h in((1,-.002),(1,.0015),(.9,.0032),(.72,.0030),(.62,.0018),(.02,.0018))]; q=strip(rows,np.repeat(W,24,0),np.repeat([[cx,yf,cz]],24,0),True)
    if (q.normals()@n).sum()<0: q.f=[f[::-1] for f in q.f]
    return q
if MAN:
    for g in(1,-1): extra.append(patch(g*.135,hipz+.172,g*1.18,.112,.016,.0026))
else:
    for g in(1,-1): extra.append(patch(g*.098,hipz+.108,g*-.05,.088,.034,.0026))
    buttons.append(button(.010,vb-.004,.0115))
jk=turn_in(jacket); jacket_=merge(jk,*extra)
# ---- shirt neckband
tl=max(tank.loops(),key=lambda l:tank.R[l,2].mean()); tp=Path(tank,tl,192,True,3)
if MAN: band=ribs(tp,.013,.0022,0,.0005,.0035)
else:   # turtleneck folded over once
    P,E,N=tp.P,tp.E,tp.N; am=.0009*np.cos(np.arange(192)*TAU/4)[:,None]; r=[P-E*.004-N*.001,P+E*.003+N*.001,P+E*.005+N*.0045+am*N,P+E*.001+N*.0080+am*N]+[P-E*d+N*(.0085+q)+am*N for d,q in((.012,.0003),(.024,.0006),(.034,.0004),(.039,-.0012))]+[P-E*.038+N*.003,P-E*.028+N*.002]; band=tp.strip(r)
n=band.normals(); 
if (n[192*4:192*5]*tp.N).sum()<0: band.f=[f[::-1] for f in band.f]
trim_t=[band]
for q in trim:
    if q is None: continue
    n=q.normals(); i=cKDTree(jacket.P).query(q.P)[1]; m=len(q.P)//2
    if (n[:m]*JN[i][:m]).sum()<0: q.f=[f[::-1] for f in q.f]
# ---- belt and buckle
L=max(jeans.loops(),key=lambda l:jeans.R[l,2].mean()); b=Path(jeans,L,150,True,3); P,E,N=b.P,b.E,b.N; bw=.036 if MAN else .024
def on_jeans(d,h):
    q,nn=lay(jeans,P-E*d,0,8); q=gaussian_filter1d(q,3,axis=0,mode='wrap'); nn=unit(gaussian_filter1d(nn,4,axis=0,mode='wrap')); return q+nn*h
belt=b.strip([on_jeans(.001,-.001),on_jeans(0,.0070),on_jeans(.003,.0090),on_jeans(bw*.5,.0098),on_jeans(bw-.004,.0090),on_jeans(bw,.0070),on_jeans(bw+.001,-.001)]); fix=belt.normals()[450:600]
if (fix*N).sum()<0: belt.f=[f[::-1] for f in belt.f]
i=np.argmin(b.R[:,1]+abs(b.R[:,0])*3); bc=P[i]-E[i]*bw*.5+N[i]*.0098; bu=unit(np.cross(E[i],N[i])); a=np.linspace(0,TAU,56,endpoint=False); bx,bz=(.040,.029) if MAN else (.019,.0145); sq=lambda c,p:np.sign(c)*abs(c)**p; rw=[]
for rr,h in((1,-.002),(1.01,.002),(.97,.0045),(.90,.0050),(.86,.0034),(.60,.0040),(.55,.0056),(.30,.0066),(.02,.0070)) if MAN else ((1,-.002),(1,.003),(.95,.0045),(.80,.0045),(.74,.002),(.02,.0015)): rp=1+(.012*np.cos(a*28) if rr==.90 else 0*a); rw.append(bc+(bu[None]*(sq(np.cos(a),.8 if MAN else .55)*rp)[:,None]*bx+E[i][None]*(sq(np.sin(a),.8 if MAN else .55)*rp)[:,None]*bz)*rr+N[i]*h)
buckle=strip(rw,np.repeat(b.W[[i]],56,0),np.repeat(b.R[[i]],56,0),True)
if (buckle.normals()@N[i]).sum()<0: buckle.f=[f[::-1] for f in buckle.f]
# ---- boots under the trousers
src=open('laya_finish.py').read(); x=src.index('def boot(s):'); y=src.index('def outward(p):'); t=src[x:y]; t=t[:t.index('bl=[boot')]
t=t.replace("SH=[(.415,.064,.066,.060,.016),(.40,.063,.065,.059,.015),(.34,.063,.067,.060,.004),(.27,.059,.062,.056,0),(.20,.052,.055,.048,0),","SH=[(.22,.046,.050,.042,0),").replace("ax(.40)-[0,0,.0],.056,.058,.052,.015","ax(.22),.040,.044,.036,0"); exec(t)
bl=[boot(s) for s in 'LR']; boots=merge(*[outward(q[0]) for q in bl]); soles=merge(*[outward(q[1]) for q in bl])
clear_of(jeans,boots,.007,jeans.R[:,2]<.24); jeans.relax(2,.4,(jeans.R[:,2]<.30).astype(float)); jeans=turn_in(jeans,2,.02)
# ---- head
HL=head.L; HR=head.R; HK=cKDTree(HR)
ey=jh('eye.L'); eyes=[]
def ball(c,r,n=28,m=20):
    th=np.linspace(0,TAU,n,endpoint=False); rows=[np.stack([np.cos(th)*np.sin(f),-np.cos(f)+0*th,np.sin(th)*np.sin(f)],1)*r+c for f in np.linspace(.004,np.pi-.004,m)]; q=outward(strip(rows,rigid(n,'head'),rows[0],True)); q.R=q.P.copy(); q.P=on_head(q.P); return q
for g_ in('helper-l-eye','helper-r-eye'): ids=sorted({i for f in F[g_] for i,_ in f}); c=V0[ids].mean(0); r=np.median(np.linalg.norm(V0[ids]-c,axis=1)); print(g_,c.round(4),r.round(4)); eyes.append(ball(c,r))
EC=[q.R.mean(0) for q in eyes]; eyes=merge(*eyes)
skr=trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(HR,head.tris(),process=False),scale_to_box=False)._scene
def cast(o,d): return skr.run(np.asarray(o,np.float32),np.asarray(d,np.float32),dists=np.full(len(o),.4,np.float32),query='DISTANCE')
def glasses(cx,zc,hx,hz_,px,pz,rim,dep,fit=.0030,arm=.0032,top=0.):   # px,pz: 1 = ellipse, smaller = squarer
    a=np.linspace(0,TAU,64,endpoint=False); fx=sq(np.cos(a),px)*hx; fz=sq(np.sin(a),pz)*hz_; fz=fz+top*np.maximum(0,fx/hx)*np.maximum(0,fz/hz_); wrap=lambda x:.55*np.maximum(0,x-.006)**1.55*2.2
    X,Z=np.meshgrid(np.linspace(-.066,.066,45),np.linspace(zc-hz_*1.05,zc+hz_*1.05,15)); O=np.stack([X.ravel(),0*X.ravel()-.40,Z.ravel()],1); t=cast(O,np.repeat([[0,1.,0]],len(O),0)); yy=-.40+t; ok=(t<.39)&(abs(abs(X.ravel())-cx)<hx*1.05); y0=(yy[ok]-wrap(abs(X.ravel()[ok]))).min()-fit; print('glasses y0',round(float(y0),4)); L=[];Fr=[]
    for g in(1,-1):
        at=lambda k,off,add=0:np.stack([g*(cx+fx*k+np.sign(fx)*0+add*np.cos(a)),y0+wrap(cx+fx*k)+off,zc+fz*k+add*np.sin(a)],1)
        rows=[at(k,o) for k,o in((1.0,0),(.8,-.0010),(.5,-.0017),(.2,-.0020),(.01,-.0021))]; q=strip(rows,rigid(64,'head'),rows[0],True); q.R=q.P.copy(); q.P=on_head(q.P); L.append(q)
        rr=[at(1,dep*.5,-.0002),at(1,-dep*.35,-.0002),at(1,-dep*.5,rim*.25),at(1,-dep*.5,rim*.75),at(1,-dep*.3,rim),at(1,dep*.5,rim),at(1,dep*.5,-.0002)]; q=outward(strip(rr,rigid(64,'head'),rr[0],True)); q.R=q.P.copy(); q.P=on_head(q.P); Fr.append(q)
        xo=cx+hx+rim*.6; yo=y0+wrap(cx+hx); ez=zc+hz_*.55; ear=HR[(HR[:,0]*g>.05)&(HL[:,1]>-.075)&(HL[:,1]<-.02)&(abs(HR[:,2]-ez)<.012)]; ew=abs(ear[:,0]).max()+.0025 if len(ear) else .078; ya=ear[:,1].min() if len(ear) else -.05
        K=np.array([[xo-.003,yo-.001,ez],[xo+.0035,yo+.003,ez],[xo+.005,yo+.012,ez],[ew,ya-.004,ez-.001],[ew+.001,ya+.018,ez-.003],[ew-.002,ya+.032,ez-.017]])*[g,1,1]; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(K,axis=0),axis=1))]; gx=np.linspace(0,s[-1],34); C=np.stack([np.interp(gx,s,K[:,k]) for k in range(3)],1); C=np.r_[C[:1],gaussian_filter1d(C,1.4,axis=0,mode='nearest')[1:]]; T=unit(np.gradient(C,axis=0)); S=unit(np.cross(T,UP)); th=.0016; hh=(arm*(1+.7*sm(.03,0,gx)))[:,None]; rr=[C+S*th+UP*hh,C+S*th*1.3,C+S*th-UP*hh,C-S*th-UP*hh,C-S*th*1.3,C-S*th+UP*hh,C+S*th+UP*hh]; q=outward(strip(rr,rigid(34,'head'),C)); q.R=q.P.copy(); q.P=on_head(q.P); Fr.append(q)
    s=np.linspace(-1,1,13); xb=cx-hx-rim*.3; C=np.stack([s*xb,y0+wrap(0)-.0012*(1-s**2)-.0004,zc+hz_*.38+.0022*(1-s**2)],1); hh=(rim*.72+.0008*abs(s))[:,None]; rr=[C+[0,-dep*.45,0]+UP*hh*.7,C+[0,-dep*.45,0]-UP*hh*.7,C+[0,dep*.3,0]-UP*hh,C+[0,dep*.3,0]+UP*hh,C+[0,-dep*.45,0]+UP*hh*.7]; q=outward(strip(rr,rigid(13,'head'),C)); q.R=q.P.copy(); q.P=on_head(q.P); Fr.append(q); return merge(*L),merge(*Fr)
def lashes():   # upper lashes grow where the lid meets the eye, found by looking at the face from the front
    out=[]; er=np.median(np.linalg.norm(eyes.R[:len(eyes.R)//2]-EC[0],axis=1))
    for g,c in zip((1,-1),EC):
        xs=np.linspace(-.0118,.0122,42); zs=np.linspace(-.002,.013,90); root=[]
        for x_ in xs:
            X=np.full(90,c[0]+g*x_); Z=c[2]+zs; h=-.40+cast(np.stack([X,0*X-.40,Z],1),np.repeat([[0,1.,0]],90,0)); q=er**2-(X-c[0])**2-(Z-c[2])**2; ye=np.where(q>0,c[1]-np.sqrt(np.maximum(q,0)),9); k=np.where((h<ye)&(zs>-.0015))[0]; k=k[0] if len(k) else 60; root.append([X[k],min(h[k],c[1]-er*.6)-.0003,Z[k]])
        root=np.array(root); root[:,1:]=gaussian_filter1d(root[:,1:],1.6,axis=0,mode='nearest'); rr=np.random.default_rng(4)
        for j,t in enumerate(np.linspace(0,1,len(xs))):
            p=root[j]; ln=(.0040+.0050*t)*(1+.12*rr.normal()); d=unit(np.array([g*(.8*(t-.40)),-1.0,.05])); s=np.linspace(0,1,6); C=p+d*(s*ln)[:,None]+UP*(ln*.85*s**1.8)[:,None]; sx=unit(np.cross(d,UP)); w=.00040*(1-s*.92); k=strip([C-sx*w[:,None],C+sx*w[:,None]],rigid(6,'head'),C); k.R=k.P.copy(); k.P=on_head(k.P); i=np.argmin(np.linalg.norm(HR-p,axis=1)); k.D=np.repeat(head.D[[i]],12,0); out.append(k)
    return merge(*out)
def skull(line,off,n=96):   # clean ring round the skull, ears ignored
    A=np.linspace(-np.pi,np.pi,n,endpoint=False); cy=ey[1]+.082; r=np.zeros(n); y=np.full(n,cy)
    for _ in range(4): z=line(y); O=np.stack([0*A,0*A+cy,z],1); d=np.stack([np.sin(A),-np.cos(A),0*A],1); r=cast(O,d); r=gaussian_filter1d(np.minimum(r,np.median(r)*1.45),2.0,mode='wrap'); y=cy-np.cos(A)*r
    return A,cy,r+off,z
gold=[];P_={}
if MAN:
    lensP,frameP=glasses(.0335,ey[2]-.001,.0262,.0188,.50,.52,.0040,.0050,top=.0012)
    # hat: creased crown, curled brim, sized to his own skull
    hl=lambda y:ey[2]+.0475-.05*(y-ey[1]); A,cy,rb,z0=skull(hl,.0065); nA=len(A); cs,sn=np.cos(A),np.sin(A); H=.108; rows=[]
    def hp(k,h,add=0.): return np.stack([sn*(rb*k+add),cy-cs*(rb*k+add),z0+h],1)
    rows.append(hp(1,-.004)); 
    for q in np.linspace(0,1,34):
        th=q*np.pi/2; k=np.cos(th)**.42 if q<1 else .004; h=H*np.sin(th)**.60; q_=hp(k*(1-.13*(h/H)**1.3),h); x=q_[:,0]; y=(q_[:,1]-cy)/rb.mean(); t=(h/H)**3
        fr=sm(.15,-.75,y); q_[:,0]*=1-.30*fr*(h/H)**1.5; x=q_[:,0]; q_[:,2]-=t*(.034*np.exp(-(x/.021)**2)*(1-.35*sm(.4,.95,abs(y)))+.021*fr*np.exp(-((abs(x)-.040)/.016)**2)+.010*fr); rows.append(q_)
    crown=strip(rows,rigid(nA,'head'),rows[1],True)
    def brim(s,t): w=.083+.010*abs(cs)**2; c=s*w; up=.056*abs(sn)**2.6*s**1.9-.010*np.maximum(0,cs)**2*s**1.6-.006*np.maximum(0,-cs)**2*s**1.4; q=hp(1,up+t-.004,c*(1-.13*abs(sn)**2.6*s)); return q
    S_=np.linspace(0,1,14); rows=[brim(s,.0) for s in S_]+[brim(1.012,.0016)]+[brim(s,.0034) for s in S_[::-1]]; br=strip(rows,rigid(nA,'head'),rows[0],True); hat=merge(outward(crown) if 0 else crown,br); hat.R=hat.P.copy(); hat.P=on_head(hat.P)
    c0=crown.normals(); o=crown.P-np.array([0,cy,z0.mean()]); 
    if (c0*o).sum()<0: crown.f=[f[::-1] for f in crown.f]
    if (br.normals()[nA*20:nA*28]@UP).sum()<0: br.f=[f[::-1] for f in br.f]
    hat=merge(crown,br); hat.R=hat.P.copy(); hat.P=on_head(hat.P)
    rows=[hp(1-.13*(max(h,0)/H)**1.3*0,h,d) for h,d in((-.001,.0004),(.0005,.0024),(.006,.0030),(.012,.0027),(.018,.0026),(.0235,.0018),(.0245,-.001))]; hb=strip(rows,rigid(nA,'head'),rows[0],True)
    if ((hb.P-[0,cy,z0.mean()])*hb.normals()).sum()<0: hb.f=[f[::-1] for f in hb.f]
    hb.R=hb.P.copy(); hb.P=on_head(hb.P); P_['hat']=hat; P_['hatband']=hb
    # beard: the skin it grows from, kept as its own part so short hairs can stand on it
    def beard(L):
        x,y,z=abs(L[:,0]),L[:,1],L[:,2]; ch=np.interp(-y,[.02,.045,.06,.08,.10,.115,.14],[1.565,1.560,1.545,1.522,1.509,1.505,1.500]); lo=np.interp(-y,[.02,.045,.07,.09,.12,.14],[1.500,1.492,1.468,1.452,1.448,1.448]); jaw=sm(-.004,.006,ch-z)*sm(-.004,.006,z-lo)*sm(-.018,-.030,y); mt=1.5262-.22*np.maximum(0,x-.008)-24*np.maximum(0,x-.020)**2; mus=sm(.037,.031,x)*np.maximum(sm(1.504,1.509,z),sm(.0205,.0245,x))*sm(1.488,1.493,z)*sm(.0015,-.0035,z-mt)*sm(-.085,-.095,y); return np.maximum(jaw,mus)*sm(-.044,-.054,y)
    bm=beard(HL); bd=Part(head.P,head.R,head.W,[f for f in head.f if max(bm[i] for i in f)>.01]); keep=np.unique([i for f in bd.f for i in f]); bd.D=head.D[keep]; bl_=HL[keep]; m={i:k for k,i in enumerate(keep)}; bd=Part(head.P[keep],head.R[keep],head.W[keep],[tuple(m[i] for i in f) for f in bd.f]); bd.D=head.D[keep]; P_['beard']=bd
    # Cuban chain: flat interlocking links lying on the shirt
    def chain(drop,rad,n,lw,lt):
        N0=600; a=np.linspace(0,TAU,N0,endpoint=False); front=(1-np.cos(a))/2; c=np.array([0,nk[1]+.004,nk[2]-.028]); R=c+np.stack([np.sin(a)*rad*(1+.30*front),np.cos(a)*rad*(.95+.40*front),-drop*front**1.5+.016*(1-front)],1); G=merge(Part(head.P,head.R,head.W,head.f),tank); gr=Part(G.R,G.R,G.W,G.f); rn=gr.normals(); K=cKDTree(G.R)
        for _ in range(30):
            d,i=K.query(R,k=4); h=((R[:,None]-G.R[i])*rn[i]).sum(2).max(1); R+=unit(rn[i].mean(1))*np.clip(.0060-h,-.004,.02)[:,None]; R=R*.5+(np.roll(R,2,0)+np.roll(R,-2,0))*.25
        d,i=K.query(R,k=6); w=1/(d+.004); w/=w.sum(1,keepdims=True); W=(G.W[i]*w[...,None]).sum(1); gn=G.normals(); O=unit((gn[i]*w[...,None]).sum(1)); P=(G.P[i]*w[...,None]).sum(1)
        for _ in range(3):
            P=gaussian_filter1d(P,7,axis=0,mode='wrap'); O=unit(gaussian_filter1d(O,9,axis=0,mode='wrap')); K2=cKDTree(G.P); d,j=K2.query(P,k=4); h=((P[:,None]-G.P[j])*gn[j]).sum(2).max(1); P+=O*np.maximum(-.004,.0052-h)[:,None]
        P=gaussian_filter1d(P,4,axis=0,mode='wrap')+O*.0012; W=gaussian_filter1d(W,6,axis=0,mode='wrap'); s=np.r_[0,np.cumsum(np.linalg.norm(np.roll(P,-1,0)-P,axis=1))]; g=np.linspace(0,s[-1],n,endpoint=False); f=lambda A:np.stack([np.interp(g,s,np.r_[A,A[:1]][:,k]) for k in range(A.shape[1])],1); C,OO,WW,RR=f(P),unit(f(O)),f(W),f(R); T=unit(np.roll(C,-1,0)-np.roll(C,1,0)); S=unit(np.cross(OO,T)); pit=s[-1]/n; out=[]; print('chain length',s[-1].round(3),'pitch',pit.round(4))
        U=np.linspace(0,TAU,13,endpoint=False); v=np.linspace(0,TAU,5,endpoint=False)
        for q in range(n):   # each link leans and twists so the next one passes through it
            ln=pit*1.02; ax=unit(T[q]*.86+S[q]*.50); bx=unit(np.cross(OO[q],ax)); cc=C[q]+(ax[None]*np.cos(U)[:,None]*ln+bx[None]*np.sin(U)[:,None]*lw)+OO[q][None]*(np.sin(U)*np.cos(U)*2*lt*.55-0)[:,None]*1.0; tt=unit(np.roll(cc,-1,0)-np.roll(cc,1,0)); n1=unit(OO[q][None]-tt*(tt@OO[q])[:,None]); n2=np.cross(tt,n1); Q=(cc[:,None]+n1[:,None]*np.cos(v)[None,:,None]*lt*.80+n2[:,None]*np.sin(v)[None,:,None]*lt).reshape(-1,3); k=5; ff=[(i*k+j,i*k+(j+1)%k,((i+1)%13)*k+(j+1)%k,((i+1)%13)*k+j) for i in range(13) for j in range(k)]; out.append(outward(Part(Q,np.repeat(RR[[q]],65,0),np.repeat(WW[[q]],65,0),ff)))
        return merge(*out)
    gold+=[chain(.105,.074,92,.0056,.0020),buckle]
else:
    lensP,frameP=glasses(.0325,ey[2]-.0015,.0245,.0190,  .72,.74,.0032,.0040,fit=.0045,arm=.0022,top=.0030); P_['lashes']=lashes()
    # hair: a full rounded set, brushed back from the forehead, covering the tops of the ears
    HLN=lambda y:np.interp(y,[-.150,-.128,-.112,-.095,-.080,-.066,-.052,-.040,-.025,0,.03,.08],[1.640,1.641,1.634,1.616,1.592,1.560,1.541,1.526,1.506,1.488,1.478,1.474])
    ctr=np.array([0,ey[1]+.075,ey[2]+.018]); nF,nT=108,88; ph=np.linspace(-1.565,1.565,nF); th=np.linspace(np.radians(-6),np.radians(262),nT); FI,TH=np.meshgrid(ph,th); d=np.stack([np.sin(FI),-np.cos(FI)*np.cos(TH),np.cos(FI)*np.sin(TH)],-1); r=cast(np.repeat(ctr[None],nF*nT,0),d.reshape(-1,3)).reshape(nT,nF); r=np.minimum(r,.135); r=gaussian_filter(r,1.6,mode='nearest'); S=ctr+d*r[...,None]; dd=S[...,2]-HLN(S[...,1]); dd=gaussian_filter(dd,1.2)
    nx,ny,nz=d[...,0],d[...,1],d[...,2]; A_=.014+.026*np.clip(nz,0,1)**1.2+.018*np.clip(ny,0,1)+.006*abs(nx)**2+.016*np.clip(-ny,0,1)*np.clip(nz,0,1); lip=np.sqrt(np.clip(1-(1-np.clip(dd/.040,0,1))**2,0,1)); rg=np.random.default_rng(9); n1=lambda s,k:(lambda q:q/q.std())(gaussian_filter1d(np.random.default_rng(k).normal(size=(nF*8)),s,mode='nearest')[::8]); sh1=(ph[None]+.05*np.sin(TH*1.7+ph[None]*2)); g_=lambda s,k:np.interp(sh1,ph,n1(s,k)); off=.0030+A_*lip+lip*(.0022*g_(29,1)+.0010*g_(10,2)+.0006*g_(5,3)); rr_=r+off; Q=ctr+d*rr_[...,None]
    q=strip([Q[i] for i in range(nT)],rigid(nF,'head'),Q[0]); q.R=np.c_[Q.reshape(-1,3),dd.reshape(-1,1),FI.reshape(-1,1),TH.reshape(-1,1)]; q=biggest(clip(q,lambda r:r[:,3]-.0005)); q.uv=np.stack([q.R[:,4]*4.2,(q.R[:,5]+.1)/4.7],1); q.R=q.R[:,:3]; q.P=on_head(q.R)
    if ((q.R-ctr)*(np.linalg.inv(HM)@q.normals().T).T).sum()<0: q.f=[f[::-1] for f in q.f]
    lp_=max(q.loops(),key=len); e_=q.R[lp_]; cu=strip([on_head(ctr+(e_-ctr)*k) for k in(1,.93,.80)],q.W[lp_],e_,True); cu.uv=np.tile(q.uv[lp_],(3,1)); cu.R=np.concatenate([ctr+(e_-ctr)*k for k in(1,.93,.80)]); q.R=q.R[:,:3]; q=merge(q,cu)   # turned under at the edge, so nobody sees inside
    P_['hair']=q; from scipy.interpolate import RegularGridInterpolator as RG; RQ=RG((th,ph),rr_,bounds_error=False,fill_value=None); DQ=RG((th,ph),dd,bounds_error=False,fill_value=None); cards=[]
    def card(p0,t0,t1,lift,wd,col,drift,n=16,flick=0.):
        s=np.linspace(0,1,n); T=t0+(t1-t0)*s; Fh=p0+drift*np.sin(s*2.6); dr=lambda F_:np.stack([np.sin(F_),-np.cos(F_)*np.cos(T),np.cos(F_)*np.sin(T)],1); prof=np.sin(np.clip(s*1.15,0,1)*np.pi*.5)**.7; rows=[]
        for e in(-1,-.33,.33,1): F_=Fh+e*wd*(1-.35*s)/np.maximum(.35,np.cos(Fh))*8; rad=RQ(np.stack([T,F_],1))+lift*prof*(1-.45*abs(e))+flick*np.clip(s-.75,0,1)**1.5*8-.0012; rows.append(ctr+dr(F_)*rad[:,None])
        k=strip(rows,rigid(n,'head'),rows[0]); k.R=k.P.copy(); k.P=on_head(k.P); k.uv=np.concatenate([np.stack([np.full(n,(col+u)/4),s],1) for u in(.02,.34,.66,.98)]); 
        o=k.normals(); 
        if (o*(k.P-on_head(ctr[None]))).sum()<0: k.f=[f[::-1] for f in k.f]
        cards.append(k)
    def edge(p):   # where the hair starts at this angle
        t=np.linspace(th[0],np.pi*.6,200); q=DQ(np.stack([t,0*t+p],1)); i=np.argmax(q>0); return t[i]
    for k,p in enumerate(np.linspace(-1.28,1.28,74)): t=edge(p); card(p+.01*rg.normal(),t-.015,t+rg.uniform(.5,1.3),rg.uniform(.0004,.0014),.0008+.0005*rg.random(),k%4,rg.normal()*.05)
    for k in range(70): p=rg.uniform(-1.35,1.35); t=edge(p)+rg.uniform(.15,2.4); e_=min(t+rg.uniform(.7,1.5),th[-1]-.05); card(p,t,e_,rg.uniform(.0004,.0022),.0007+.0005*rg.random(),k%4,rg.normal()*.07,flick=.0006*(rg.random()<.3))
    P_['cards']=merge(*cards); print('hair cards',len(cards))
    # hoops, brooch, buckle
    for g in(1,-1):
        lb=HR[(HR[:,0]*g>.05)&(HL[:,2]<1.512)&(HL[:,2]>1.485)&(abs(HL[:,1]+.05)<.03)]; e=lb[np.argmin(lb[:,2])]; a=np.linspace(0,TAU,48,endpoint=False); R_=.0175; c=e+[g*.0025,0,-R_+.002]; C=c+np.stack([0*a+g*.003*(1-np.sin(a))*0,np.cos(a)*R_,np.sin(a)*R_],1); t=tube(C,.0019,rigid(48,'head'),9,True); t.R=t.P.copy(); t.P=on_head(t.P); gold.append(t)
    s_,a_,r_=LP[0]; i=int(a_.n*.66); c=r_[4][i]*.5+r_[5][i]*.5; n_=unit(np.cross(r_[5][i]-r_[4][i],r_[4][i+3]-r_[4][i-3])); n_=n_ if n_@a_.N[i]>0 else -n_; x=unit(np.cross(n_,UP)); y=np.cross(n_,x); W_=a_.W[[i]]; R_=a_.R[[i]]
    for k in range(8):   # a small flower pin
        an=k*TAU/8; pc=c+(x*np.cos(an)+y*np.sin(an))*.0098+n_*.003; aa=np.linspace(0,TAU,14,endpoint=False); ux=x*np.cos(an)+y*np.sin(an); uy=np.cross(n_,ux); rows=[pc+(ux[None]*np.cos(aa)[:,None]*.0068+uy[None]*np.sin(aa)[:,None]*.0042)*q_+n_*h for q_,h in((1,-.002),(1,.0005),(.8,.0022),(.45,.0016),(.03,.0010))]; q=strip(rows,np.repeat(W_,14,0),np.repeat(R_,14,0),True)
        if (q.normals()@n_).sum()<0: q.f=[f[::-1] for f in q.f]
        gold.append(q)
    aa=np.linspace(0,TAU,20,endpoint=False); rows=[c+(x[None]*np.cos(aa)[:,None]+y[None]*np.sin(aa)[:,None])*.0052*np.cos(f)+n_*(.003+.0048*np.sin(f)) for f in np.linspace(0,1.54,7)]; q=strip(rows,np.repeat(W_,20,0),np.repeat(R_,20,0),True)
    if (q.normals()@n_).sum()<0: q.f=[f[::-1] for f in q.f]
    P_['pearl']=q; gold.append(buckle)
    # microphone in the fist
    Hh=lambda b:np.array(SD['heads'][b+'.R']); Ht=lambda b:np.array(SD['tails'][b+'.R']); k1=np.mean([Hh(f'finger{f}-1') for f in(2,3,4,5)],0); k2=np.mean([Hh(f'finger{f}-2') for f in(2,3,4,5)],0); k3=np.mean([Ht(f'finger{f}-3') for f in(2,3,4,5)],0); ax=unit(Hh('finger2-2')+Hh('finger2-1')-Hh('finger5-2')-Hh('finger5-1')); gc=(k1+k2+k3)/3; print('fist',k1.round(3),k2.round(3),k3.round(3),'axis',ax.round(2)); SD['mic']=(gc,ax)
    x=unit(np.cross(ax,[0,-1.,0])); y=np.cross(ax,x); WH=rigid(1,'handR')
    def turn(prof,n=32,pw=1.):
        a=np.linspace(0,TAU,n,endpoint=False); rows=[gc+ax*h+(x[None]*sq(np.cos(a),pw)[:,None]+y[None]*sq(np.sin(a),pw)[:,None])*r for h,r in prof]; q=outward(strip(rows,np.repeat(WH,n,0),rows[0],True)); q.R=q.P.copy(); return q
    P_['mic']=turn([(-.085,.001),(-.085,.0105),(-.082,.0118),(-.02,.0125),(.05,.0142),(.092,.0165),(.095,.0178),(.099,.0180),(.101,.0165)]); P_['micflag']=turn([(.050,.015),(.050,.0245),(.052,.0258),(.086,.0258),(.088,.0245),(.088,.015)],48,.28)
    u_=np.linspace(-1.25,np.pi/2-.02,16); P_['micball']=turn([(.118+.0245*np.sin(q),.0235*np.cos(q)) for q in u_],40)
head.f=[f for f in head.f if nt(HR[list(f)]).min()<.05 or HL[list(f),2].min()>1.44]
if MAN: teeth_[0].P=teeth_[0].P+HM@np.array([0,0,.0004]); gums[0].P=gums[0].P+HM@np.array([0,0,.0042])
# the tongue rides on the jaw, and the throat is closed off in the dark
_q=np.c_[teeth_[1].P,np.ones(len(teeth_[1].P))]; _A=np.linalg.lstsq(_q,teeth_[1].D.reshape(len(_q),-1),rcond=None)[0]; tongue.D=(np.c_[tongue.P,np.ones(len(tongue.P))]@_A).reshape(len(tongue.P),-1,3); tongue.P=tongue.P+HM@np.array([0,.004,-.004])
_a=np.linspace(0,TAU,24,endpoint=False); _c=np.array([0,TA[3]@[0,1,0]+(np.array([0,-.075,1.500])@TA[:3])[1],(np.array([0,-.075,1.500,1])@TA)[2]]); thr=strip([_c+np.stack([np.cos(_a)*.033*k,0*_a+.012*(1-k),np.sin(_a)*.040*k],1) for k in(1,.6,.02)],rigid(24,'head'),np.zeros((24,3)),True); thr.R=thr.P.copy(); thr.P=on_head(thr.P); thr.D=np.zeros((len(thr.P),)+mouth.D.shape[1:]); mouth=merge(mouth,thr)
P=dict(face=head,hands=hands,jeans=jeans,jacket=jacket_,collar=collar,tank=tank,trimt=merge(*trim_t),boots=boots,soles=soles,belt=belt,gold=merge(*gold),lens=lensP,frame=frameP,eyes=eyes,mouth=mouth,tongue=None,teeth=None)
if trim: P['trim']=merge(*trim)
if steel: P['steel']=merge(*steel)
if buttons: P['buttons']=merge(*buttons)
P.update(P_); P['tongue']=merge(tongue,*gums); P['teeth']=merge(*teeth_)
SOFT=('lens','cards','lashes','beard'); TV=[];TF=[];o=0
for k,p in P.items():
    if k in SOFT: continue
    t=p.tris(); TV.append(p.P); TF.append(t+o); o+=len(p.P)
rs=trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(np.concatenate(TV),np.concatenate(TF),process=False),scale_to_box=False)._scene
for k,p in P.items():
    n=p.normals(); occ=np.zeros(len(p.P)); D=.20
    for _ in range(96): r=unit(rng.normal(size=n.shape)); r=unit(n+r*.995); t=rs.run((p.P+n*.0035).astype(np.float32),r.astype(np.float32),dists=np.full(len(n),D,np.float32),query='DISTANCE'); occ+=np.where(t<D*.999,1-t/D,0)
    p.ao=np.clip(1.05-occ/96*1.30,.18,1)
    if k in('mouth','tongue','teeth'): p.ao=np.full(len(n),.55 if k=='teeth' else .3)
    if k=='cards': p.ao=np.clip(p.ao*.5+.5,0,1)
joints={b:(np.array(SD['heads'][m])).tolist() for b,m in MAIN.items()}; tails={b:list(SD['tails'][m]) for b,m in MAIN.items()}
pickle.dump(dict(P={k:(p.P,p.R[:,:3],p.W,p.tris(),p.normals(),p.ao) for k,p in P.items()},uv={k:p.uv for k,p in P.items() if p.uv is not None},L=HL,morph={k:p.D for k,p in P.items() if hasattr(p,'D')},looks=LK,B=B,joints=joints,tails=tails,SEAT=SEAT,M=M,EC=[on_head(c[None])[0].tolist() for c in EC],rest={b:jh(m).tolist() for b,m in MAIN.items()}),open(OUT+'/parts.pkl','wb'))
print({k:len(p.tris()) for k,p in P.items()},sum(len(p.tris()) for p in P.values()))
