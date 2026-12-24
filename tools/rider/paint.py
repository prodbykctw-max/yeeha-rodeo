import pickle,numpy as np,io
from scipy.interpolate import LinearNDInterpolator,NearestNDInterpolator
from scipy.ndimage import gaussian_filter
from PIL import Image
D=pickle.load(open('parts.pkl','rb')); Pp,R,W,T,Nn,ao=D['P']['face']; CY=-.045; Z0,Z1=1.20,1.665; S=1400
def uvof(R): return np.stack([np.arctan2(R[:,0],-(R[:,1]-CY))/(2*np.pi)+.5,np.clip((R[:,2]-Z0)/(Z1-Z0),.004,.996)],1)
if __name__=='__main__':
    rng=np.random.default_rng(5); uv=uvof(R); rad=np.hypot(R[:,0],R[:,1]-CY); rn=Nn; front=np.ones(len(R),bool)
    u,v=np.meshgrid((np.arange(S)+.5)/S,1-(np.arange(S)+.5)/S); f=LinearNDInterpolator(uv,np.c_[R,rad],fill_value=np.nan)(u,v); nz=NearestNDInterpolator(uv,np.c_[R,rad])(u,v); f=np.where(np.isnan(f),nz,f); x,y,z=f[...,0],f[...,1],f[...,2]
    from collections import Counter
    E=Counter()
    for a,b,c in T:
        for q in((a,b),(b,c),(c,a)): E[tuple(sorted(q))]+=1
    bd=np.unique([i for e,k in E.items() if k==1 for i in e]); m=bd[(abs(R[bd,0])<.034)&(R[bd,2]>1.485)&(R[bd,2]<1.525)&(R[bd,1]<-.1)]; cw=abs(R[m,0]).max(); print('mouth',len(m),cw,R[m,2].min(),R[m,2].max())
    cw=.0226; lm=1.5058+.0009*(x/cw)**2; e=bd[(abs(abs(R[bd,0])-.03)<.016)&(abs(R[bd,2]-1.567)<.013)&(R[bd,1]<-.08)]; print('eye rim',len(e),abs(R[e,0]).min() if len(e) else 0,abs(R[e,0]).max() if len(e) else 0,R[e,2].min() if len(e) else 0,R[e,2].max() if len(e) else 0)
    def n(s,k=0): g=np.random.default_rng(k).normal(size=(S,S)); g=gaussian_filter(g,s,mode='wrap'); return g/g.std()
    sm=lambda a,b,t:(lambda q:q*q*(3-2*q))(np.clip((t-a)/(b-a),0,1)); g=lambda cx,cz,sx,sz:np.exp(-((abs(x)-cx)/sx)**2-((z-cz)/sz)**2)*(y<-.05)
    c=np.ones((S,S,3))*np.array([178,121,88.])/255; mix=lambda c,col,a:c*(1-a[...,None])+np.array(col)/255*a[...,None]
    c*=(1+.022*n(40,1)+.014*n(7,2)+.012*n(1.3,3))[...,None]; ro=.50+.03*n(3,4)
    c=mix(c,(176,92,70),.32*g(.045,1.535,.018,.014)); c=mix(c,(170,96,72),.18*g(0,1.535,.012,.01)); c=mix(c,(132,80,56),.22*g(.058,1.517,.013,.018)); c=mix(c,(214,160,122),.30*g(.046,1.553,.014,.006)); c=mix(c,(214,160,122),.22*g(0,1.552,.0045,.02)); c=mix(c,(126,74,54),.14*g(0,1.488,.02,.004)); c=mix(c,(120,72,54),.35*sm(1.475,1.445,z)*(y<-.03)*sm(-.115,-.06,y))
    ro-=.10*g(.046,1.553,.016,.008)+.10*g(0,1.54,.008,.02)+.06*g(0,1.61,.03,.02)
    t=abs(x)/cw; hu=.0112*np.clip(1-t**1.5,0,1)**.75-.0016*np.exp(-(x/.0030)**2); hl=.0134*np.clip(1-t**2.6,0,1)**.8; d=z-lm; fr=y<-.085
    lip=((sm(hu+.0006,hu-.0006,d)*(d>=0))+(sm(-hl-.0007,-hl+.0007,d)*(d<0)))*(t<1.02)*fr; st=1+.05*n(1.2,8); c=mix(c,(150,12,24),.95*lip); c=mix(c,(196,40,48),.45*lip*np.exp(-((x/.012)**2)-((d+.0062)/.0032)**2)); c=mix(c,(92,8,16),.5*lip*sm(.75,1.0,t)); c=np.where((lip>.3)[...,None],c*(st*(1-.0*d))[...,None],c); line=np.exp(-(d/.0011)**2)*(t<1.04)*fr; c=mix(c,(58,8,12),.85*line); ro=ro*(1-lip)+(.20+.05*n(1.2,8))*lip
    # brows and lashes (they show around the shades)
    ax=abs(x); bt=np.clip((ax-.0125)/.033,0,1); bz=1.5815+.0065*np.sin(np.clip(bt*1.25,0,1)*np.pi/1.55)-.004*sm(.7,1,bt); bw=.0036*(1-.75*sm(.45,1,bt))*sm(-.02,.12,(ax-.0125)/.033); an=lambda sx,sy,k:(lambda q:q/q.std())(gaussian_filter(np.random.default_rng(k).normal(size=(S,S)),(sy,sx),mode='wrap')); hair=np.clip(.6+.35*an(1.2,3,9),0,1); br=sm(bw+.0009,bw-.0009,abs(z-bz))*(ax>.011)*(ax<.047)*fr; c=mix(c,(28,16,13),.86*br*(.6+.4*hair))
    ez=1.5668; ed=((ax-.0300)/.0135)**2+((z-ez-.0008)/.0058)**2; ed=gaussian_filter(ed,1.5); c=mix(c,(22,12,12),.9*sm(1.55,1.1,ed)*fr); c=mix(c,(96,52,44),.35*sm(3.6,1.5,ed)*fr*(z>ez))
    pl=1.6115-.36*(y+.145); hd=(pl-z); fz=sm(.016,.002,hd)*np.clip(.62+.4*an(1.1,9,11),0,1); fz=fz*sm(.007,.001,hd); c=mix(c,(20,13,12),np.clip(.55*fz,0,1)*(ax<.2)*(z>1.50))
    side=sm(-.075,-.055,y)*sm(1.50,1.53,z)*sm(.03,.005,hd); c=mix(c,(20,13,12),.6*side)
    c=np.clip(c,0,1); Image.fromarray((c*255).astype(np.uint8)).save('face_d.png'); Image.fromarray((np.clip(ro,.1,1)*255).astype(np.uint8)).save('face_r.png')
