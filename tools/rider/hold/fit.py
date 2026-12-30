# fits the fingers round the handle using the real skin. python3 fit.py who side [y0 z0 tilt]
import json,sys,numpy as np
from scipy.optimize import minimize
who,s=sys.argv[1:3];o=json.load(open(f'hand_{who}.json'));H=o['HD'][s];X,Y,Z=[np.array(H[k]) for k in'XYZ'];sc=o['sc'];W0=np.array(o['joint']['hand'+s]);B=np.stack([X,Y,Z])   # rows
m=o['m'][0];P=(np.array(m['P'])-W0)@B.T*1000;SI=np.array(m['SI']);SW=np.array(m['SW']);names=np.array(m['names'])
at=np.array(H['at'])@B.T*1000;tip=np.array(H['tip'])@B.T*1000;ax=np.array(H['ax'])@B.T;ax/=np.linalg.norm(ax,axis=2,keepdims=True)
G=np.sign(np.dot(np.cross(X,Y),Z));sg=1 if s=='L' else -1
W={}   # weights per bone
for f in range(1,6):
    for j in range(1,4):
        k=np.where(names==f'f{f}{j}{s}')[0][0];W[f-1,j-1]=np.sum(np.where(SI==k,SW,0),1)
hk=np.where(names==f'hand{s}')[0][0];wh=np.sum(np.where(SI==hk,SW,0),1)
FV=[np.where(sum(W[f,j] for j in range(3))>.02)[0] for f in range(5)];PALM=np.where((wh>.5))[0]
DOM=[[np.where(W[f,j]>.6)[0] for j in range(3)] for f in range(5)]
def rot(a,d):   # rodrigues; hand basis may be left handed: axes were turned with the basis, so the sense flips with it
    d=np.radians(d)*np.sign(np.linalg.det(B));c,q=np.cos(d),np.sin(d);x,y,z=a;return np.array([[c+x*x*(1-c),x*y*(1-c)-z*q,x*z*(1-c)+y*q],[y*x*(1-c)+z*q,c+y*y*(1-c),y*z*(1-c)-x*q],[z*x*(1-c)-y*q,z*y*(1-c)+x*q,c+z*z*(1-c)]])
def finger(f,a,tw=0):
    R=rot(np.array([0,1.,0]),tw*sg) if tw else np.eye(3);p=at[f][0].copy();T=[]
    for j in range(3):
        R=R@rot(ax[f][j],a[j]);T.append((R,p.copy()))
        if j<2:p=p+R@(at[f][j+1]-at[f][j])
    return T
def skin(f,T):
    I=FV[f];v=P[I];out=np.zeros_like(v);t=np.zeros(len(I))
    for j in range(3):
        w=W[f,j][I];out+=w[:,None]*((v-at[f][j])@T[j][0].T+T[j][1]);t+=w
    return out+(1-t)[:,None]*v
r=11.6/sc
def bar(p,g):   # distance to the bar's middle; g = y0,z0,tilt,lift
    y0,z0,ti,li=g;d=np.array([np.cos(np.radians(ti))*np.cos(np.radians(li)),np.sin(np.radians(ti)),np.sin(np.radians(li))]);d/=np.linalg.norm(d);q=p-np.array([0,y0,z0]);return np.linalg.norm(q-(q@d)[:,None]*d,axis=1)
palmP=P[PALM]
def palmTop(q):   # how far a point is clear of the palm's skin: along Z against the nearest palm points
    d=np.hypot(q[:,None,0]-palmP[None,:,0],q[:,None,1]-palmP[None,:,1]);z=np.where(d<6,palmP[None,:,2],-99).max(1);return np.where(z>-90,q[:,2]-z,99)
TOL=1.3
def fcost(f,a,g,full=False,others=None):
    tw=a[3] if f==0 else 0;T=finger(f,a,tw);v=skin(f,T);d=bar(v,g)-r;E=2.*np.sum(np.maximum(0,-TOL-d)**2)/8;gaps=[]
    I=FV[f]
    for j in range(3):
        k=np.isin(I,DOM[f][j]);q=d[k].min();gaps.append(q);E+=([.6,2,2] if f else [.0,.6,2])[j]*max(0,q)**2
    k=np.isin(I,DOM[f][2]);c=palmTop(v[k]);E+=2*np.sum(np.minimum(0,c-.3)**2)/8
    if f: hi,lo,na=(92,105,75),(2,10,5),(45,66,48)
    else: hi,lo,na=(40,50,72),(-40,-25,0),(0,15,35)
    a3=np.array(a[:3]);E+=1.5*np.sum(np.maximum(0,a3-hi)**2+np.minimum(0,a3-lo)**2)+.006*np.sum((a3-na)**2)
    if f:E+=.01*(a3[2]-.75*a3[1])**2
    else:
        E+=1.5*(max(0,tw-72)**2+min(0,tw)**2)
        if others is not None:
            dd=np.sqrt(((v[k][::3,None]-others[None])**2).sum(2)).min(1);E+=2.5*np.sum(np.minimum(0,dd-2.2)**2)/4+.15*max(0,dd.min()-3)**2   # thumb lies on the fingers, not in them
    return (E,gaps,v,d.min(),T) if full else E
def fitf(f,g,a0,others=None):
    best=None
    for s0 in a0:
        q=minimize(lambda a:fcost(f,a,g,others=others),s0,method='Powell',options=dict(xtol=.05,ftol=1e-5,maxiter=4000))
        if best is None or q.fun<best.fun:best=q
    return best
S0=[[30,60,52],[50,62,50],[70,62,48],[12,62,55]]
def whole(g,quick=False):
    pd=bar(palmP,g)-r;E=2.*np.sum(np.maximum(0,-1.2-pd)**2)/6+3*max(0,pd.min()+.2)**2;A=[None]*5
    for f in(1,2,3,4):
        q=fitf(f,g,S0[:3] if quick else S0);A[f]=q.x;E+=q.fun
    return E,A,pd.min()
if len(sys.argv)>3:g0=list(map(float,sys.argv[3:7]));res=[(whole(g0)[0],g0)]
else:
    res=[];R0=H['reach']*1000
    for y0 in(R0-4,R0+3,R0+10):
        for z0 in(20,24,28,33):
            for ti in(0,):
                E,A,pp=whole((y0,z0,ti,0),True);res.append((E,(y0,z0,ti,0)));print(y0,z0,ti,'%.1f palm %.1f'%(E,pp),flush=True)
    res.sort(key=lambda x:x[0])
    q=minimize(lambda g:whole(g,True)[0]+.02*g[2]**2+.05*g[3]**2,[*res[0][1]],method='Nelder-Mead',options=dict(maxiter=45,initial_simplex=[[*res[0][1]]]+[[res[0][1][i]+d*(i==k) for i in range(4)] for k,d in enumerate((3,2.5,6,4))]));res=[(q.fun,list(q.x))]
g=res[0][1];E,A,pp=whole(g);print(who,s,'reach',round(H['reach']*1000,1),'bar',np.round(g,2).tolist(),'cost %.2f palm gap %.2f'%(E,pp))
fv=np.concatenate([fcost(f,A[f],g,True)[2] for f in(1,2)])
th=fitf(0,g,[[-20,0,60,55],[0,20,40,40],[-10,10,30,60],[10,0,50,65]],fv);A[0]=th.x
for f in range(5):
    c=fcost(f,A[f],g,True,fv if f==0 else None);print(f+1,np.round(A[f],1).tolist(),'cost %.2f'%c[0],'gaps',np.round(c[1],1).tolist(),'deepest %.1f'%c[3])
json.dump(dict(g=list(map(float,g)),A=[list(map(float,a)) for a in A]),open(f'grip_{who}_{s}.json','w'))
