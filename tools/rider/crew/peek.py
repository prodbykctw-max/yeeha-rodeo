# quick look at the parts without the game: ray-cast, simple light
import numpy as np,trimesh
from PIL import Image
def render(parts,views,out,size=(520,640)):   # parts: [(P,T,rgb)], views: [(eye,target,fov)]
    VV=[];TT=[];C=[];o=0
    for P,T,c in parts: VV.append(P);TT.append(T+o);C.append(np.repeat([c],len(T),0));o+=len(P)
    V=np.concatenate(VV);T=np.concatenate(TT);C=np.concatenate(C).astype(float); N=np.zeros_like(V); fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    for k in range(3): np.add.at(N,T[:,k],fn)
    N/=np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]; m=trimesh.Trimesh(V,T,process=False); R=trimesh.ray.ray_pyembree.RayMeshIntersector(m,scale_to_box=False)._scene; ims=[]
    for eye,tgt,fov in views:
        eye=np.array(eye,float); f=np.array(tgt)-eye; f/=np.linalg.norm(f); r=np.cross(f,[0,0,1]); r/=np.linalg.norm(r); u=np.cross(r,f); w,h=size; s=np.tan(np.radians(fov/2)); x,y=np.meshgrid((np.arange(w)+.5-w/2)/(h/2)*s,-(np.arange(h)+.5-h/2)/(h/2)*s); d=(f+x[...,None]*r+y[...,None]*u).reshape(-1,3); d/=np.linalg.norm(d,axis=1)[:,None]
        q=R.run(np.repeat(eye[None],len(d),0).astype(np.float32),d.astype(np.float32),query='INTERSECT',output=True); g=q['primID'].astype(int); hit=(g>=0)&(g<len(T)); g=np.where(hit,g,0); a,b=q['u'],q['v']; n=N[T[g,0]]*(1-a-b)[:,None]+N[T[g,1]]*a[:,None]+N[T[g,2]]*b[:,None]; n/=np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None]; bf=(n*d).sum(1)>0; n=np.where(bf[:,None],-n,n)
        L=-f*.5+u*.7-r*.6; L/=np.linalg.norm(L); hp=eye+d*q['tfar'][:,None]+n*.002; sd=R.run(hp.astype(np.float32),np.repeat(L[None],len(d),0).astype(np.float32),query='OCCLUDED'); sd=np.asarray(sd); sd=(sd==0)|(sd==-1) if sd.dtype!=bool else ~sd
        k=.30+.12*n[:,2]+.62*np.clip((n*L).sum(1),0,1)*np.where(sd,1,.25)+.10*np.clip((n@r),0,1); c=C[g]*k[:,None]; c=np.where(bf[:,None],c*[1,.6,.9],c); c=np.where(hit[:,None],c,[.55,.6,.66]); ims.append((np.clip(c,0,1)**.8*255).astype(np.uint8).reshape(h,w,3))
    Image.fromarray(np.concatenate(ims,1)).save(out)
