# Tailoring. Every jacket and pair of jeans gets its own cutting pattern (a flat map), then folds where a body bends, seams where cloth is really joined, stitching, pockets and wear are worked out on it.
# WHO=laya|chad|theda python tailor.py
from store import *
import xatlas,ctypes,io,cv2
from scipy.spatial import cKDTree
from PIL import Image
S=2048; LIB=ctypes.CDLL('./ras.so'); rngs=np.random.default_rng(12); GR=rngs.random((64,64,64)).astype(np.float32); J={k:np.array(v,np.float32) for k,v in M['joint'].items()}; B_=M['bones']; sm=lambda a,b,t:(lambda q:q*q*(3-2*q))(np.clip((t-a)/(b-a),0,1)); lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-6,None)**(1/2.4)-.055)
def n3(P,f,o=0.):     # soft 3D noise, about -1..1
    q=P*f+o; i=np.floor(q).astype(np.int32); t=(q-i); t=t*t*(3-2*t); i&=63; j=(i+1)&63; X,Y,Z=i[:,0],i[:,1],i[:,2]; X1,Y1,Z1=j[:,0],j[:,1],j[:,2]; u,v,w=t[:,0],t[:,1],t[:,2]; L=lambda a,b,k:a+(b-a)*k
    return (L(L(L(GR[X,Y,Z],GR[X1,Y,Z],u),L(GR[X,Y1,Z],GR[X1,Y1,Z],u),v),L(L(GR[X,Y,Z1],GR[X1,Y,Z1],u),L(GR[X,Y1,Z1],GR[X1,Y1,Z1],u),v),w)-.5)*2
def folds(x,k=0,sharp=1.25):   # puffed cloth between creases; every fold has its own height
    i=np.floor(x).astype(np.int32); t=x-i; return np.sin(np.pi*t)**(1/sharp)*(.35+.65*GR[(i+k)&63,k&63,(k*7)&63])
class Flat:
    def __init__(s,name):
        q=Q[name]; P=pos(q); N=q['nr'].reshape(-1,4)[:,:3].astype(np.float32)/127; T=q['ix'].reshape(-1,3).astype(np.uint32); W=np.zeros((len(P),len(B_)),np.float32); np.add.at(W,(np.arange(len(P))[:,None],q['si'].reshape(-1,4)),q['sw'].reshape(-1,4)/255.)
        a=xatlas.Atlas(); a.add_mesh(P.astype(np.float32),T,N); co=xatlas.ChartOptions(); co.max_cost=6.0; co.normal_deviation_weight=1.2; co.roundness_weight=.1; co.straightness_weight=2; po=xatlas.PackOptions(); po.resolution=1024; po.padding=5; po.bilinear=True; a.generate(co,po); vm,ix,uv=a[0]; print(name,'charts',a.chart_count,'fill',round(float(a.utilization),2),'pts',len(P),'->',len(vm))
        for k,c in (('p',4),('nr',4),('si',4),('sw',4),('c',4)):
            if k in q: q[k]=q[k].reshape(-1,c)[vm].ravel()
        for k in('m','d'):
            if k in q: n=len(P); L_=q[k][1].reshape(-1,n,3)[:,vm]; q[k]=(q[k][0],L_.ravel())
        q['ix']=ix.astype(np.uint16).ravel(); q['uv']=uv.astype(np.float32).ravel(); assert len(vm)<65536
        s.name=name; s.q=q; P,N,W=P[vm],N[vm],W[vm]; px=np.stack([uv[:,0],1-uv[:,1]],1).astype(np.float32)*S; at=np.concatenate([P,N,W],1).astype(np.float32); K=at.shape[1]; O=np.zeros((S*S,K),np.float32); Mk=np.zeros(S*S,np.uint8); T2=ix.astype(np.int32); LIB.ras(S,len(T2),T2.copy(order='C').ctypes.data_as(ctypes.c_void_p),px.ctypes.data_as(ctypes.c_void_p),K,at.ctypes.data_as(ctypes.c_void_p),O.ctypes.data_as(ctypes.c_void_p),Mk.ctypes.data_as(ctypes.c_void_p))
        s.in_=Mk.astype(bool); s.i=np.where((np.abs(O[:,3:6]).sum(1)>0)|s.in_)[0]; O=O[s.i]; s.P=O[:,:3]; s.N=un(O[:,3:6]); s.W=O[:,6:]; e=np.linalg.norm(P[ix[:,1]]-P[ix[:,0]],axis=1); eu=np.linalg.norm(px[ix[:,1]]-px[ix[:,0]],axis=1); s.mpp=float(np.median(e/np.maximum(eu,1e-6))); print(' mm per dot at 1024',round(s.mpp*2000,2))
        # open edges of the cloth: hems, fronts, cuffs
        key=np.round(P*20000).astype(np.int64); _,wd=np.unique(key,axis=0,return_inverse=True); E=np.sort(np.concatenate([wd[ix[:,[0,1]].astype(int)],wd[ix[:,[1,2]].astype(int)],wd[ix[:,[2,0]].astype(int)]]),1); u,c=np.unique(E,axis=0,return_counts=True); rep=np.zeros(wd.max()+1,int); rep[wd]=np.arange(len(wd)); ed=u[c==1]; a_,b_=P[rep[ed[:,0]]],P[rep[ed[:,1]]]; pt=np.concatenate([a_+(b_-a_)*t for t in np.linspace(0,1,6)]); s.edge=cKDTree(pt).query(s.P,workers=2)[0] if len(pt) else np.full(len(s.P),9.); s.h=np.zeros(len(s.P),np.float32); s.col=np.ones((len(s.P),3),np.float32)
    w=lambda s,*b:sum(s.W[:,B_.index(x)] for x in b if x in B_)
    def img(s,v,fill=0.): I=np.full((S*S,)+v.shape[1:],fill,np.float32); I[s.i]=v; return I.reshape((S,S)+v.shape[1:])
    def grad(s,v):   # change per metre across the cloth
        I=s.img(v); m=s.img(np.ones(len(v),np.float32)); gx=(np.roll(I,-1,1)-np.roll(I,1,1))*(np.roll(m,-1,1)*np.roll(m,1,1)); gy=(np.roll(I,-1,0)-np.roll(I,1,0))*(np.roll(m,-1,0)*np.roll(m,1,0)); return gx.reshape(-1)[s.i]/(2*s.mpp),gy.reshape(-1)[s.i]/(2*s.mpp)
    def seam(s,d,along,mask=1.,depth=.0009,stitch=(.0035,),both=True,thread=None,pitch=.0034,welt=.0006):  # d: signed distance to the seam line, in metres
        a=np.abs(d); s.h+=mask*(-depth*np.exp(-(a/.0011)**2)+welt*np.exp(-((a-.0045)/.0042)**2)*(1. if both else (d>0))); s.col*=(1-.55*mask*np.exp(-(a/.0010)**2))[:,None]
        for o in stitch:
            for g in((1,-1) if both else (1,)): l=np.exp(-((d-g*o)/.00075)**2)*mask; dash=sm(.18,.32,np.abs((along/pitch)%1-.5)*-1+.5); s.h+=-.00035*l*(1-dash)-.00018*l+.00022*l*dash; 
            if thread is not None:
                for g in((1,-1) if both else (1,)): l=np.exp(-((d-g*o)/.00062)**2)*mask*sm(.16,.30,.5-np.abs((along/pitch)%1-.5)); s.col=s.col*(1-l[:,None])+np.array(thread,np.float32)*l[:,None]
    def finish(s,key,size,strength=1.,ao=.9,q=(84,80)):
        m=s.img(np.ones(len(s.h),np.float32)); H_=s.img(s.h); 
        def bl(I,g): return cv2.GaussianBlur(I*m,(0,0),g)/np.maximum(cv2.GaussianBlur(m,(0,0),g),1e-3)
        cav=(H_-bl(H_,10))*m; big=(H_-bl(H_,40))*m; shade=np.exp(np.clip(cav/.0016,-1.2,.5)*.22*ao+np.clip(big/.0030,-1.4,.6)*.20*ao); gx,gy=s.grad(s.h*strength); nx,ny=-gx,gy; l=np.sqrt(nx*nx+ny*ny+1); n=np.stack([nx/l,ny/l,1/l],1)*.5+.5
        def grow(I):   # spill past the pattern's edge so no gap shows
            f=I.copy(); mk=(s.img(s.in_[s.i].astype(np.float32))>.5); inv=(~mk).astype(np.uint8); _,lab=cv2.distanceTransformWithLabels(inv,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); yy,xx=np.where(mk); L=np.zeros(lab.max()+1,int); L[lab[yy,xx]]=yy*S+xx; return I.reshape(-1,3)[L[lab]].reshape(S,S,3)
        NI=grow(s.img(n.astype(np.float32),.5)); CI=grow(s.img(s.col))*shade[...,None]; s.NI,s.CI=NI,CI; down=lambda I,z:cv2.resize(I,(z,z),interpolation=cv2.INTER_AREA)
        def web(I,z,qq): o=io.BytesIO(); Image.fromarray((np.clip(down(I,z),0,1)*255+.5).astype(np.uint8)).save(o,'WEBP',quality=qq,method=6); return base64.b64encode(o.getvalue()).decode()
        C8=srgb(np.clip(CI,0,1)); TX[key+'_d']=web(C8,size,q[0]); TX[key+'_n']=web(NI,size,q[1]); TX[key+'_d@lo']=web(C8,size//2,q[0]); TX[key+'_n@lo']=web(NI,size//2,q[1]); print('  ',key,[len(TX[key+e])*3//4000 for e in('_d','_n','_d@lo','_n@lo')],'KB'); cv2.imwrite(f'{WHO}/{key}_n.png',(down(NI,1024)[...,::-1]*255)); cv2.imwrite(f'{WHO}/{key}_d.png',(down(C8,1024)[...,::-1]*255))
jt=next(i for i,l in enumerate(lines) if l.startswith('export const RIDER_TEX=')); TX=json.loads(lines[jt][len('export const RIDER_TEX='):].strip().rstrip(';'))
nrm=lambda v:v/np.linalg.norm(v)
def limb(P,A,B,C):     # along a bent limb: metres from the joint (minus above, plus below), how far round from the inside of the bend, radius
    a,c=nrm(B-A),nrm(C-B); d1=(P-B)@a; d2=(P-B)@c; use=(d1+d2)>0; s=np.where(use,d2,d1); ax=np.where(use[:,None],c,a); r=(P-B)-ax*s[:,None]; R=np.linalg.norm(r,axis=1); f=nrm(nrm(A-B)+nrm(C-B)); f1=nrm(f-a*(f@a)); f2=nrm(f-c*(f@c)); F=np.where(use[:,None],f2,f1); U=np.cross(ax,F); cs=(r*F).sum(1)/np.maximum(R,1e-6); sn=(r*U).sum(1)/np.maximum(R,1e-6); return s,np.arctan2(sn,cs),R,np.linalg.norm(B-A),np.linalg.norm(C-B)
def sleeve(c,A,B,C,mask,cuff,el=.0030,wv=1.,k=0):   # folds at the inside of the bend fan out to the outside; the cuff stacks up
    s,ph,R,l1,l2=limb(c.P,A,B,C); inn=.5+.5*np.cos(ph); nz=n3(c.P,16.,k)+.5*n3(c.P,37.,k+9); lam=(.0125+.020*(1-inn))*wv; c.h+=mask*el*np.exp(-(s/(.055+.03*(1-inn)))**2)*(.18+.82*inn**1.2)*folds(s/lam+.75*nz+.35*np.sin(ph),k)
    dc=cuff-s if cuff is not None else None
    if dc is not None: c.h+=mask*(s>0)*.0021*np.exp(-(np.maximum(dc-.012,0)/.055)**2)*sm(.0,.016,dc)*folds(dc/(.0135*wv)+.8*nz+.28*ph,k+3)
    c.h+=mask*.0016*sm(.0,.05,np.abs(s))*folds(np.abs(s)/(.047*wv)+.55*ph*np.sign(s)+1.3*n3(c.P,9.,k+4),k+5)*(.4+.6*sm(-.6,.6,n3(c.P,7.,k+2))); return s,ph,R
SIDE={'L':1,'R':-1}
def jacket():
    c=Flat('jacket'); P=c.P; arm={d:c.w('uarm'+d,'larm'+d,'hand'+d,'elb'+d) for d in 'LR'}; body=1-arm['L']-arm['R']; kind={'laya':'leather','chad':'poplin','theda':'wool'}[WHO]; wv={'leather':1.15,'poplin':.9,'wool':1.35}[kind]; amp={'leather':1.15,'poplin':1.1,'wool':.8}[kind]; th={'leather':None,'poplin':lin(np.array([54,74,122])/255.)*1.0/lin(np.array([.14,.19,.32])).max(),'wool':None}[kind]; th=None
    y0=P[body>.6,1].min(); print(' hem',y0.round(3)); phiT=np.arctan2(P[:,0],P[:,2]-(J['chest'][2]*.6+J['spine'][2]*.4)); rT=np.hypot(P[:,0],P[:,2]-.05)
    for i,d in enumerate('LR'):
        m=sm(.35,.75,arm[d]); A,Bj,C=J['uarm'+d],J['larm'+d],J['hand'+d]; l2=np.linalg.norm(C-Bj); s_,_,_,_,_=limb(P,A,Bj,C); cuff=np.percentile(s_[(arm[d]>.9)],99.8); s,ph,R=sleeve(c,A,Bj,C,m,cuff,.0034*amp,wv,11*i+1)
        for g,o in((2.05,1),(-2.05,-1)): c.seam((ph-g)*R,s,m*(.0+1.*(np.abs(ph)<3.1)),depth=.0007,stitch=(.0032,) if kind!='wool' else (),both=False,welt=.0004)
        if kind!='wool': c.seam(cuff-.026-s,ph*R,m,stitch=(.003,),both=False,depth=.0006)
        w=arm[d]; gx,gy=c.grad(w); g=np.maximum(np.hypot(gx,gy),1.5); dd=(w-.5)/g; near=np.exp(-(np.abs(w-.5)/.42)**4); c.seam(dd,np.arctan2(P[:,2]-A[2],P[:,1]-A[1]+.02)*.075,near,depth=.0011,stitch=(.0035,) if kind!='wool' else (),welt=.0008)
        Ap=A+np.array([-SIDE[d]*.035,-.085,0],np.float32); v=P-Ap; r=np.linalg.norm(v,axis=1); th_=np.arctan2(v[:,1],-SIDE[d]*v[:,0]); c.h+=body*.0024*amp*np.exp(-((r-.05)/.085)**2)*folds(th_/(.52*wv)+.9*n3(P,10.,40+i)+r*5,21+i)      # pull lines from the armpit
    yw=y0+.085; nz=n3(P,13.,50)+.5*n3(P,29.,51); c.h+=body*.0034*amp*np.exp(-((P[:,1]-yw)/.062)**2)*(.35+.65*sm(.4,1.5,np.abs(phiT)))*folds((P[:,1]-yw)/(.0235*wv)+1.0*nz+.5*np.sin(phiT*2+.6),30)
    c.h+=.0016*n3(P,8.5,60)+.0007*n3(P,21.,61); front=(c.N[:,2]>.15)&(body>.55); back=(c.N[:,2]<-.1)&(body>.5)
    b2=sm(.5,.85,body)
    for g in(1,-1): c.seam((phiT-g*1.62)*rT,P[:,1],b2*(P[:,1]<J['uarmL'][1]-.05),depth=.0008,stitch=(.0035,) if kind!='wool' else (),both=False)
    c.seam((P[:,2]-J['uarmL'][2]+.004)*1.0,P[:,0],b2*(c.N[:,1]>.55),depth=.0008,stitch=(.0035,) if kind!='wool' else (),both=False)
    if kind=='wool':
        c.seam(P[:,0],P[:,1],b2*back,depth=.0010,stitch=()); 
        for g in(1,-1):
            c.seam(P[:,0]-g*(.088+.10*(P[:,1]-.30)),P[:,1],b2*front*(P[:,1]>y0+.03)*(P[:,1]<.42),depth=.0006,stitch=())
            fx=np.abs(P[:,0]-g*.122)-.062; fy=np.abs(P[:,1]-(y0+.092+.10*(np.abs(P[:,0])-.12)*-1))-.024; f=np.maximum(fx,fy); fl=front*body; c.h+=fl*.0022*sm(.0016,-.0016,f); c.seam(f+.006,P[:,0]+P[:,1],fl*(f<.002),depth=.0001,stitch=(0.,),both=False,welt=0); c.col*=(1-.45*fl*np.exp(-(f/.0013)**2))[:,None]; tp=np.abs(P[:,1]-(y0+.120-.10*(np.abs(P[:,0])-.12))); c.seam(tp,P[:,0],fl*(fx<.003),depth=.0012,stitch=(),welt=.0008)
        fx=np.abs(P[:,0]-.112)-.042; ln=P[:,1]-(.462+.16*(P[:,0]-.112)); f=np.maximum(fx,np.abs(ln)-.0085); c.h+=front*.0016*sm(.0014,-.0014,f); c.col*=(1-.5*front*np.exp(-(f/.0012)**2))[:,None]
    else:
        c.seam(P[:,1]-(.485+.05*np.abs(P[:,0])),P[:,0],b2*back,depth=.0010,stitch=(.0035,.0075),both=False)
        for g in(1,-1):
            a_=np.array([g*.090,y0+.150]); b_=np.array([g*.128,y0+.045]); ab=b_-a_; L_=np.linalg.norm(ab); ab/=L_; v=P[:,:2]-a_; t=v@ab; dd=v@np.array([-ab[1],ab[0]]); cap=np.maximum(np.abs(t-L_/2)-L_/2,0); f=np.hypot(np.maximum(np.abs(dd)-(.0060 if kind=='poplin' else .0045),0),cap); fl=front*1.; c.h+=fl*(.0014*sm(.0016,-.0002,f)-(.0016*np.exp(-(dd/.0011)**2)*(cap==0))); c.col*=(1-.65*fl*np.exp(-(dd/.0010)**2)*(cap==0))[:,None]; c.seam(np.where(cap==0,np.abs(dd)-.0085,9),t,fl,depth=0,stitch=(0.,),both=False,welt=0)
            if kind=='leather':
                tooth=np.exp(-(dd/.0019)**2)*(cap==0)*fl; z=sm(.25,.45,np.abs((t/.0022)%1-.5)); c.col=c.col*(1-tooth[:,None])+np.array([2.2,2.2,2.3],np.float32)*tooth[:,None]*(.35+.65*z[:,None]); c.h+=.0010*tooth*z
        if kind=='leather':      # quilted ribs over the shoulder, like a riding jacket
            for d in 'LR': s_,ph,R,_,_=limb(P,J['uarm'+d],J['larm'+d],J['hand'+d]); m=sm(.6,.95,arm[d]); o=np.abs(ph)>1.75; top=(s_<-.085)&(s_>-.175); rb=m*o*top; c.h+=rb*.0016*np.abs(np.sin(np.pi*(s_+.085)/.0125)); c.col*=(1-.4*rb*np.exp(-((((s_+.085)/.0125)%1-.5)*2)**2*-1)*0)[:,None]
    e=c.edge; c.h+=.0010*np.exp(-((e-.0035)/.0032)**2); 
    if kind!='wool': c.seam(e-.0085,(P[:,0]+P[:,1]+P[:,2]),np.ones(len(P)),depth=.0002,stitch=(0.,),both=False,welt=0)
    if kind=='leather':
        cr=1-np.abs(n3(P+.012*np.stack([n3(P,30.,70+k) for k in range(3)],1),85.,71)); cr2=1-np.abs(n3(P+.006*np.stack([n3(P,60.,75+k) for k in range(3)],1),190.,72)); c.h-=.00030*np.clip(cr-.86,0,1)/.14+.00010*np.clip(cr2-.86,0,1)/.14
        hh=c.h-.0; wear=.8*np.clip(np.exp(-(e/.0045)**2)*.8+sm(.0022,.0052,hh)*.55,0,1)*sm(-.5,.5,n3(P,45.,73)); mott=1+.16*n3(P,6.,74)+.10*n3(P,24.,76); c.col*=mott[:,None]; c.col=c.col*(1-.55*wear[:,None])+np.array([1.9,1.55,1.3],np.float32)*.55*wear[:,None]
    elif kind=='wool': c.col*=(1+.045*n3(P,420.,80)+.05*n3(P,160.,81)+.05*n3(P,9.,82))[:,None]
    else: c.col*=(1+.04*n3(P,7.,83)+.03*n3(P,120.,84)+.10*np.exp(-(e/.004)**2))[:,None]
    c.col=np.clip(c.col*.62,0,1); c.finish('jacket',1024); return c
def jeans():
    c=Flat('jeans'); P=c.P; leg={d:c.w('thigh'+d,'shin'+d,'foot'+d,'kne'+d) for d in 'LR'}; hip=np.clip(1-leg['L']-leg['R'],0,1); den=WHO!='theda'; h0=J['hips']; fade=np.zeros(len(P),np.float32); streak=np.zeros(len(P),np.float32); gold=lin(np.array([176,116,48])/255.); top=P[:,1].max()
    for i,d in enumerate('LR'):
        g=SIDE[d]; m=sm(.25,.7,leg[d]); H_,K_,F_=J['thigh'+d],J['shin'+d],J['foot'+d]; s_,_,_,_,_=limb(P,H_,K_,F_); hem=np.percentile(s_[(leg[d]>.9)],99.8); s,ph,R=sleeve(c,H_,K_,F_,m,hem if hem<.42 else None,.0042 if den else .0030,1.55 if den else 1.3,13*i+2); l1=np.linalg.norm(K_-H_)
        sh=np.sign(((np.cross(nrm(F_-K_),nrm(nrm(H_-K_)+nrm(F_-K_))))*np.array([g,0,0])).sum()) or 1; out=ph*sh       # + is the outside of the leg
        for a_,w_ in((1.62,1.),(-1.62,.85)): dd=(out-a_)*R; c.seam(dd,s,m*w_,depth=.0010,stitch=(.0030,.0072) if den and a_>0 else ((.0030,) if den else ()),both=False,thread=gold*1.0 if den else None,welt=.0009); fade+=m*np.exp(-((np.abs(dd)-.005)/.006)**2)*(.25+.55*np.clip(n3(P*np.array([1,1,1]),70.,90),-.2,1)) if den else 0
        fr=np.abs(ph)>1.9; kn=np.exp(-(s/.075)**2)*np.clip(-np.cos(ph),0,1); fade+=m*(.55*kn+.42*np.clip(-np.cos(ph),0,1)**2*sm(.02,-.10,s)*sm(-.40,-.28,s)*(1+.0*s)); 
        v=P-(H_+np.array([-g*.05,.0,.055],np.float32)); r=np.linalg.norm(v,axis=1); an=np.arctan2(v[:,1],g*v[:,0]); f=folds(an/(.42 if den else .40)+.8*n3(P,10.,93+i),35+i); lap=(c.N[:,1]>-.2)*np.exp(-((r-.06)/.075)**2); c.h+=.0030*lap*f; fade+=.30*lap*sm(.45,.95,f)*den     # lap creases
    c.h+=.0012*n3(P,9.,95)+.0005*n3(P,26.,96); streak=n3(P,14.,92)*.5+n3(P,240.,91)*.5
    c.seam(P[:,0],P[:,1]+P[:,2],sm(.4,.8,hip)*(np.abs(P[:,0])<.02),depth=.0010,stitch=(.003,.007) if den else (),both=False,thread=gold if den else None); c.seam(top-.036-P[:,1],P[:,0]+P[:,2],sm(.4,.8,hip),depth=.0009,stitch=(.003,) if den else (),thread=gold if den else None)
    if den:
        for g in(1,-1):      # back pockets, coin seam, front pocket curve with rivets
            bk=(c.N[:,2]<-.1)*(hip+leg['L']*(g>0)+leg['R']*(g<0)>.6); x=np.abs(P[:,0]-g*.085); y=P[:,1]-(top-.075); f=np.maximum(x-.058+.10*np.clip(-y-.06,0,1),np.maximum(y,-y-.115+.35*x)); c.h+=bk*.0015*sm(.0016,-.0016,f); c.col*=(1-.4*bk*np.exp(-(f/.0012)**2))[:,None]
            for o in(.004,.010): c.seam(np.where(f<.002,f+o,9),P[:,0]*.7+P[:,1],bk*1.,depth=0,stitch=(0.,),both=False,welt=0,thread=gold)
            ft=(c.N[:,2]>-.05)*(hip>.15); cu=np.hypot(P[:,0]-g*(np.abs(P[:,0]).max()*0+.165),P[:,1]-(top-.03))-.075; ins=(P[:,1]<top-.036)*(np.abs(P[:,0])<.150)
            for o in(.004,.009): c.seam(np.where(ins>0,cu-o,9),np.arctan2(P[:,1]-top+.03,P[:,0]-g*.165)*.075,ft*1.,depth=0,stitch=(0.,),both=False,welt=0,thread=gold)
            c.seam(np.where(ins>0,cu,9),P[:,1],ft*1.,depth=.0014,stitch=(),welt=.0008)
    e=c.edge; c.h+=.0012*np.exp(-((e-.0045)/.004)**2); 
    if den: c.seam(e-.011,P[:,0]+P[:,2],(P[:,1]<J['shinL'][1]-.1)*1.,depth=.0002,stitch=(0.,),both=False,welt=0,thread=gold)
    if den:
        fade=np.clip(fade*.95+.10*n3(P,5.,97)+.55*np.exp(-(e/.004)**2),0,1.1); dark,mid,lite=[lin(np.array(v)/255.) for v in((23,29,43),(47,58,80),(112,124,143))]; k=np.clip(.30+.62*fade+.07*streak+.05*n3(P,330.,98),0,1.2)[:,None]; base=np.where(k<.5,dark+(mid-dark)*k*2,mid+(lite-mid)*(k*2-1)); tc=c.col; isth=np.abs(tc-gold).sum(1)<.06; keep=np.clip(tc.mean(1,keepdims=True),0,1); thr=np.exp(-((np.abs(tc-gold)).sum(1)/.16)**2)[:,None]; c.col=np.clip(base*np.where(thr>.3,1,keep)*(1-thr)+gold*thr,0,1)
    else: c.col=np.clip(c.col*(.62*(1+.05*n3(P,300.,99)))[:,None],0,1)
    c.finish('jeans',1024); return c
if __name__=='__main__':
    if M.get('cut'): raise SystemExit('already cut: restore the model file first')
    jacket(); jeans(); M['cut']=1; lines[jt]='export const RIDER_TEX='+json.dumps(TX)+';'; save()
