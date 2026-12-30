# WHO=laya|chad|theda python tools/rider/shoulders/level.py : level shoulders. Needs numpy and scipy.
# The bodies were draped with the right arm up in the air (collarbone lifted 18 degrees) and the left hand down on the handle, so the right shoulder sat 43 to 58 mm higher than the left and never came down.
# This writes down how far a collarbone turns between arm down and arm up (the game now does that on both sides), and gives the cloth one more shape: how the right side lies with that arm down, which is the left side folded over.
# A spot on one side finds its twin on the other in the body's own resting stance, where both sides are the same. The left sleeve lifts well without a shape of its own (tried, it came out worse).
# Safe to run again. Run tools/speed/pack.mjs and the build after.
from store import *
from scipy.spatial import cKDTree
Mt=H['MATS']; B=M['bones']; b2=lambda p:np.stack([p[...,0]+SEAT[0],-p[...,2]+SEAT[1],p[...,1]+SEAT[2]],-1); MIR=np.diag([-1.,1,1,1]); hom=lambda p:np.c_[p,np.ones(len(p))]
base=lambda n:'hand'+n[3] if n[0]=='f' and n[1].isdigit() else ('head' if n=='hat' else 'handR' if n=='mic' else n)
swap=lambda n:n[:-1]+dict(L='R',R='L')[n[-1]] if n[-1] in 'LR' and n[:-1] in('clav','uarm','larm','hand','thigh','shin','foot') else n
BIND=np.array([Mt[base(n)] for n in B]); inv=np.linalg.inv(BIND)
def other(side):   # the same body with this side's arm where the other side has it
    m=('clav'+side,'uarm'+side,'larm'+side,'hand'+side); return np.array([MIR@Mt[swap(base(n))]@MIR if base(n) in m else Mt[base(n)] for n in B])@inv
DR,UL=other('R'),other('L')
def turn(D,b): R=D[B.index(b)][:3,:3]; ang=np.arccos(np.clip((np.trace(R)-1)/2,-1,1)); ax=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]])/(2*np.sin(ang)); return gd(ax)*ang
M['clav']={'R':turn(DR,'clavR').round(5).tolist(),'L':turn(UL,'clavL').round(5).tolist(),'arm':turn(DR,'uarmR').round(5).tolist()}; M.pop('clavDown',None)
print(WHO,'collarbones turn',{k:float(np.degrees(np.linalg.norm(v)).round(1)) for k,v in M['clav'].items()},M['clav'])
PARTS=[k for k in ('jacket','collar','trim','steel','buttons','tank','pearl') if k in Q]; JK=None; info=[]
def weights(q,n): W=np.zeros((n,len(B))); si,sw=q['si'].reshape(-1,4),q['sw'].reshape(-1,4)/255; [np.add.at(W,(np.arange(n),si[:,j]),sw[:,j]) for j in range(4)]; return W
NEARN=.05   # a spot that faces the other way is no twin
# closest point on a set of triangles, for many points
def nearest(PT,NT,A,Bb,C,NA,cl=0,ct=None,k=40):   # cl, ct: how much of each spot belongs to the arm, so a sleeve never pairs up with the ribs next to it
    ce=(A+Bb+C)/3; tr=cKDTree(ce); d,i=tr.query(PT,k=min(k,len(ce))); best=np.full(len(PT),9.); tri_=np.zeros(len(PT),int); w3=np.zeros((len(PT),3))
    for j in range(i.shape[1]):
        t=i[:,j]; a,b,c=A[t],Bb[t],C[t]; ab,ac,ap=b-a,c-a,PT-a; d1=(ab*ap).sum(1); d2=(ac*ap).sum(1); d00=(ab*ab).sum(1); d01=(ab*ac).sum(1); d11=(ac*ac).sum(1); de=np.maximum(d00*d11-d01*d01,1e-14); v=(d11*d1-d01*d2)/de; w=(d00*d2-d01*d1)/de; v=np.clip(v,0,1); w=np.clip(w,0,1); s=np.maximum(v+w,1); v/=s; w/=s; u=1-v-w
        cp=a*u[:,None]+b*v[:,None]+c*w[:,None]; e=np.linalg.norm(cp-PT,axis=1)+np.where((NA[t]*NT).sum(1)<.1,NEARN,0)+(0 if ct is None else .09*np.maximum(0,abs(ct[t]-cl)-.12)); ok=e<best; best[ok]=e[ok]; tri_[ok]=t[ok]; w3[ok]=np.stack([u,v,w],1)[ok]
    return best,tri_,w3
# ---- how far each spot of the jacket's right side is from where its twin says it should be, with that arm down
D=DR; ARM=[B.index(x) for x in('uarmR','larmR','handR','uarmL','larmL','handL') if x in B]+[B.index(x) for x in('elbR','elbL') if x in B]; NK=[B.index('neck'),B.index('head')]
def open_(k):
    q=Q[k]; q.pop('d',None); q.pop('dn',None); P=b2(pos(q)); n=len(P); W=weights(q,n); T=q['ix'].reshape(-1,3).astype(int); nr=q['nr'].reshape(-1,4)[:,:3]/127.; nr=np.stack([nr[:,0],-nr[:,2],nr[:,1]],1); Mi=np.linalg.inv(np.einsum('nb,bij->nij',W,BIND)); R0=np.einsum('nij,nj->ni',Mi,hom(P))[:,:3]; Nr=un(np.einsum('nij,nj->ni',Mi[:,:3,:3],nr)); return P,n,W,T,R0,Nr,np.einsum('nij,nj->ni',np.einsum('nb,bij->nij',W,D),hom(P))[:,:3],W[:,ARM].sum(1)
def sst(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
P,n,W,T,R0,Nr,moved,aw=open_('jacket'); c=T[R0[T][:,:,0].mean(1)>-.03]; X=R0*[-1,1,1]; NX=Nr*[-1,1,1]; me=np.where(R0[:,0]<.02)[0]
best,ti,w3=nearest(R0[me],Nr[me],X[c[:,0]],X[c[:,1]],X[c[:,2]],un(NX[c].mean(1)),aw[me],aw[c].mean(1)); want=((P*[-1,1,1])[c[ti]]*w3[:,:,None]).sum(1); ok=best<.020
KEY=lambda r,a:np.c_[r,a*.12]; SRC=cKDTree(KEY(R0[me][ok],aw[me][ok])); OFF=(want-moved[me])[ok]; print(WHO,'twins off by mm',(np.percentile(best,[50,90])*1000).round(1),'sure of',int(ok.sum()),'of',len(me))
top=R0[W[:,B.index('uarmR')]>.5][:,2].max()   # the top of the shoulder
# ---- one smooth flow in the resting body, shared by every piece: the jacket, its collar and cuffs and the shirt move together, so nothing tears, and each keeps its own folds
for k in PARTS:
    P,n,W,T,R0,Nr,moved,aw=open_(k); f=sst(-.010,-.085,R0[:,0])*(1-np.clip(W[:,NK].sum(1)*3,0,1))*np.maximum(sst(top-.34,top-.20,R0[:,2]),np.clip(aw*2,0,1))   # nothing changes at the middle, the neck or the hem
    if f.max()<=0: continue
    d,i=SRC.query(KEY(R0,aw),k=120); g=np.exp(-(d/.030)**2)+np.exp(-(d/.09)**2)*1e-4+1e-12; off=(OFF[i]*g[...,None]).sum(1)/g.sum(1,keepdims=True)*f[:,None]
    if k=='jacket':   # ironed: folds that were pressed in with the arm up open out, and the cloth settles on the left side's own surface, folded over. Points that touch stay together
        key=np.unique(P.round(5),axis=0,return_inverse=True)[1].ravel(); m_=key.max()+1; cnt=np.bincount(key,minlength=m_); av=lambda a:np.stack([np.bincount(key,a[:,x],m_)/cnt for x in range(a.shape[1])],1); F=np.bincount(key,f,m_)/cnt; Y=av(moved+off); AW=np.bincount(key,aw,m_)/cnt; TK=key[T]; TK=TK[(TK[:,0]!=TK[:,1])&(TK[:,1]!=TK[:,2])&(TK[:,0]!=TK[:,2])]
        E=np.unique(np.sort(np.r_[TK[:,:2],TK[:,1:],TK[:,[0,2]]],1),axis=0); deg=np.bincount(E.ravel(),minlength=m_)[:,None]; lap=lambda Z:(lambda s_:(np.add.at(s_,E[:,0],Z[E[:,1]]),np.add.at(s_,E[:,1],Z[E[:,0]]),np.where(deg>0,s_/np.maximum(deg,1),Z))[2])(np.zeros_like(Z))
        lt=T[R0[T][:,:,0].mean(1)>-.03]; Q3=P*[-1,1,1]; A3,B3,C3=Q3[lt[:,0]],Q3[lt[:,2]],Q3[lt[:,1]]; N3=un(np.cross(B3-A3,C3-A3)); a3=aw[lt].mean(1); sg=np.sign((un(np.cross(P[T][:,1]-P[T][:,0],P[T][:,2]-P[T][:,0]))*un(np.einsum('nij,nj->ni',np.einsum('nb,bij->nij',W,BIND)[:,:3,:3],Nr))[T[:,0]]).sum(1).mean())
        NEARN=0   # from here on only the place counts, not which way it faces
        land=lambda ix:(lambda r:(r[0],r[1],A3[r[1]]*r[2][:,:1]+B3[r[1]]*r[2][:,1:2]+C3[r[1]]*r[2][:,2:]))(nearest(Y[ix],np.ones((len(ix),3)),A3,B3,C3,N3,AW[ix],a3))
        JR=R0[(W[:,B.index('uarmR')]>.35)&(W[:,B.index('uarmR')]<.65)].mean(0); RK=av(R0); IN=(F>.05)&(np.linalg.norm(RK-JR,axis=1)<.17)&(RK[:,0]<-.10); zone=np.where(IN)[0]; print(WHO,'shoulder at',JR.round(3),'spots',len(zone)); ring=lambda b,k:[b.__setitem__(E[b[E[:,0]],1],True) or b.__setitem__(E[b[E[:,1]],0],True) for _ in range(k)]
        for it in range(5):
            NV=normals(Y,TK); e,t3,hit=land(zone); d_=(NV[zone]*N3[t3]).sum(1); b=np.zeros(m_,bool); b[zone[(d_<.45)&(e<.030)]]=True; n0=int(b.sum()); ring(b,2); b&=IN; ix=np.where(b)[0]; print(WHO,'ironing',it,'pinched spots',n0,'of',len(zone))
            if not len(ix): break
            for _ in range(25): Y[ix]=Y[ix]*.3+lap(Y)[ix]*.7; e,t3,hit=land(ix); g_=(e<.045)[:,None]; Y[ix]=np.where(g_,hit,Y[ix])
        off=Y[key]-moved
    Dl=np.einsum('nb,bij->nij',W,D)[:,:3,:3]; dl=gd(np.einsum('nij,nj->ni',np.linalg.inv(Dl),off)); m=float(abs(dl).max())
    if m<.0004: continue
    # which way the cloth faces in that shape: taken from the shape itself, so light does not draw the old folds on it
    ky=np.unique(P.round(5),axis=0,return_inverse=True)[1].ravel(); mk=ky.max()+1; ck=np.bincount(ky,minlength=mk); gn=lambda Z:normals(np.stack([np.bincount(ky,Z[:,x],mk)/ck for x in range(3)],1),ky[T])[ky]; sk_=lambda n_:un(np.einsum('nij,nj->ni',np.einsum('nb,bij->nij',W,D)[:,:3,:3],n_)); n0=Q[k]['nr'].reshape(-1,4)[:,:3]/127.; n0=np.stack([n0[:,0],-n0[:,2],n0[:,1]],1); flip=np.sign((gn(P)*n0).sum(1).mean()); a_=(gn(P)*flip*n0).sum(1); print(WHO,k,'baked against real facing, degrees',np.degrees(np.arccos(np.clip(np.percentile(a_[R0[:,0]>.1] if (R0[:,0]>.1).any() else a_,[50,10]),-1,1))).round(1)); h_=np.clip(f*4,0,1)[:,None]*(np.linalg.norm(off,axis=1)>.0005)[:,None]
    n1=un(gn(moved+off)*flip) if k=='jacket' else un(sk_(n0)+(gn(moved+off)-gn(moved))*flip); nb=un(np.einsum('nij,nj->ni',np.linalg.inv(Dl),un(sk_(n0)*(1-h_)+n1*h_))); dn=gd(nb-n0)
    s=m/32000; q=Q[k]; q['d']=(s,np.round(dl/s).astype(np.int16).ravel()); q['dn']=np.clip(np.round(dn*60),-127,127).astype(np.int8).ravel(); info.append((k,n,round(float(np.linalg.norm(off,axis=1).max()*1000))))
print(WHO,info); save()
