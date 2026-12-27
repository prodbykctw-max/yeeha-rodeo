# Straight, even teeth: the rounded corners that left dark notches between them are squared off and neighbours touch.
from store import *
import scipy.sparse as sp, scipy.sparse.csgraph as cg
q=Q['teeth']; P=pos(q); T=q['ix'].reshape(-1,3); k=np.round(P*50000).astype(int); _,w=np.unique(k,axis=0,return_inverse=True); w=w.ravel(); t=w[T]; n=w.max()+1; g_=sp.coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),shape=(n,n)); c,l=cg.connected_components(g_,directed=False); l=l[w]
if M.get('even'): raise SystemExit('done already')
ups=sorted([i for i in range(c) if P[l==i][:,1].mean()>np.median(P[:,1])],key=lambda i:P[l==i][:,0].mean()); cen=np.array([P[l==i].mean(0) for i in ups]); edge=min(P[l==i][:,1].min() for i in ups)
for j,i in enumerate(ups):
    m=l==i; p=P[m]; ce=p.mean(0); a=cen[max(0,j-1)]; b=cen[min(len(ups)-1,j+1)]; tan=(b-a)*[1,0,1]; tan/=np.linalg.norm(tan); s=(p-ce)@tan; half=max(abs(s.min()),abs(s.max())); gap=min(np.linalg.norm((cen[j]-cen[j-1])[[0,2]]) if j else 9,np.linalg.norm((cen[j+1]-cen[j])[[0,2]]) if j<len(ups)-1 else 9)/2
    lo=p[:,1].min(); y=p[:,1]-lo; k_=np.exp(-(y/.0022)**2); want=edge-.0009+.0011*min(1,(abs(ce[0])/.022))**2; p[:,1]=want+y*(1-.72*np.exp(-(y/.0030)**2)); 
    sq=1+.10*np.clip(1-y/.006,0,1); wide=np.clip(gap*1.03/half,.95,1.14); p+=np.outer(s*(np.clip(wide*sq,.95,1.22)-1),tan); P[m]=p
setpos(q,P); N=normals(P,T); 
E_={}; [E_.setdefault(a,[]).append(i) for i,a in enumerate(w)]; acc=np.zeros((n,3)); np.add.at(acc,w,N); q['nr']=np.c_[np.round(un(acc)[w]*127),np.zeros(len(P))].astype(np.int8).ravel(); M['even']=1; save()
