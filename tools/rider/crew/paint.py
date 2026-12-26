# Skin painted in LAYA's face coordinates (same mesh, so every lip and brow lands on the right spot of any face), wrapped by this head's own shape.
import pickle,numpy as np,os
from scipy.interpolate import LinearNDInterpolator,NearestNDInterpolator
from scipy.ndimage import gaussian_filter
from PIL import Image
WHO=os.environ['WHO']; D=pickle.load(open(f'{WHO}/parts.pkl','rb')); R=D['P']['face'][1]; L=D['L']; CY=-.045; Z0,Z1=1.20,1.695; S=1400; MAN=WHO=='chad'
def uvof(R): return np.stack([np.arctan2(R[:,0],-(R[:,1]-CY))/(2*np.pi)+.5,np.clip((R[:,2]-Z0)/(Z1-Z0),.004,.996)],1)
if __name__=='__main__':
    uv=uvof(R); u,v=np.meshgrid((np.arange(S)+.5)/S,1-(np.arange(S)+.5)/S); A=np.c_[L,R]; pad=np.r_[uv,uv+[1,0],uv-[1,0]]; ok=(pad[:,0]>-.06)&(pad[:,0]<1.06); pad=pad[ok]; AA=np.r_[A,A,A][ok]
    f=LinearNDInterpolator(pad,AA,fill_value=np.nan)(u,v); f=np.where(np.isnan(f),NearestNDInterpolator(pad,AA)(u,v),f); x,y,z,X,Y,Z=[f[...,k] for k in range(6)]; ax=abs(x)
    def n(s,k=0): g=np.random.default_rng(k).normal(size=(S,S)); g=gaussian_filter(g,s,mode='wrap'); return g/g.std()
    an=lambda sx,sy,k:(lambda q:q/q.std())(gaussian_filter(np.random.default_rng(k).normal(size=(S,S)),(sy,sx),mode='wrap'))
    sm=lambda a,b,t:(lambda q:q*q*(3-2*q))(np.clip((t-a)/(b-a),0,1)); g=lambda cx,cz,sx,sz:np.exp(-((ax-cx)/sx)**2-((z-cz)/sz)**2)*(y<-.05)
    base=np.array([196,138,102.] if MAN else [138,86,58.])/255; c=np.ones((S,S,3))*base; mix=lambda c,col,a:c*(1-a[...,None])+np.array(col)/255*a[...,None]
    calm=sm(1.68,1.62,z); c*=(1+calm*(.014*n(40,1)+.007*n(7,2)+.008*n(1.2,3)))[...,None]; ro=(.50 if MAN else .52)+.025*n(3,4)*calm
    W=(lambda r,g_,b:(r,g_,b)) ; blush=(178,100,76) if MAN else (128,60,44); lite=(222,168,130) if MAN else (176,114,78); deep=(126,78,56) if MAN else (78,44,30)
    c=mix(c,blush,.26*g(.045,1.535,.018,.014)); c=mix(c,blush,.16*g(0,1.535,.012,.01)); c=mix(c,deep,.26*g(.058,1.517,.013,.018)); c=mix(c,lite,.30*g(.046,1.553,.014,.006)); c=mix(c,lite,.24*g(0,1.552,.0045,.02)); c=mix(c,lite,.12*g(0,1.61,.03,.015)); c=mix(c,deep,.20*g(0,1.488,.02,.004)); c=mix(c,deep,.40*sm(1.475,1.440,z)*(y<-.03)*sm(-.115,-.06,y)); c=mix(c,deep,.22*g(.0125,1.528,.004,.005))
    ro-=.10*g(.046,1.553,.016,.008)+.10*g(0,1.54,.008,.02)+.06*g(0,1.61,.03,.02)
    if MAN: ro-=.10*sm(1.615,1.65,z)      # a shaved head has a soft shine
    cw=.0226; lm=1.5058+.0009*(x/cw)**2; t=ax/cw; hu=.0112*np.clip(1-t**1.5,0,1)**.75-.0016*np.exp(-(x/.0030)**2); hl=.0134*np.clip(1-t**2.6,0,1)**.8; d=z-lm; fr=y<-.085
    if MAN: hu=hu*.88; hl=hl*.90
    lip=((sm(hu+.0006,hu-.0006,d)*(d>=0))+(sm(-hl-.0007,-hl+.0007,d)*(d<0)))*(t<1.02)*fr
    LC,LH,LE,LL=((156,96,82),(176,116,100),(118,70,60),(70,40,34)) if MAN else ((164,16,30),(206,46,56),(98,8,18),(54,6,10)); la=.62 if MAN else .96
    c=mix(c,LC,la*lip); c=mix(c,LH,.40*lip*np.exp(-((x/.012)**2)-((d+.0062)/.0032)**2)); c=mix(c,LE,.45*lip*sm(.75,1.0,t)); c=np.where((lip>.3)[...,None],c*(1+.045*n(1.2,8))[...,None],c); line=np.exp(-(d/.0011)**2)*(t<1.04)*fr; c=mix(c,LL,.8*line); ro=ro*(1-lip)+((.40 if MAN else .24)+.04*n(1.2,8))*lip
    # brows drawn hair by hair, lids and lash line
    bt=np.clip((ax-.0125)/.033,0,1); bz=1.5815+(.0030 if MAN else .0060)*np.sin(np.clip(bt*1.25,0,1)*np.pi/1.55)-.004*sm(.7,1,bt); bw=(.0044 if MAN else .0027)*(1-.72*sm(.45,1,bt))*sm(-.02,.12,(ax-.0125)/.033); fine=np.clip(.55+.45*an(.7,1.8,9),0,1); br=sm(bw+.0010,bw-.0010,abs(z-bz)+.0005*an(.6,1.5,12))*(ax>.011)*(ax<.047)*fr; c=mix(c,(24,14,11),.98*br*(.5+.5*fine))
    ez=1.5668; ed=((ax-.0300)/.0135)**2+((z-ez-.0008)/.0058)**2; ed=gaussian_filter(ed,1.5)
    if MAN: c=mix(c,(70,40,30),.55*sm(1.5,1.1,ed)*fr)
    else: c=mix(c,(16,8,8),.92*sm(1.36,1.08,ed)*fr); c=mix(c,(96,48,33),.40*sm(4.0,1.4,ed)*fr*(z>ez)); c=mix(c,(190,120,74),.35*np.exp(-((ax-.030)/.012)**2-((z-1.5785)/.0025)**2)*fr)
    if MAN:   # beard: a solid short beard with a clean cheek line, thinning over the last few millimetres
        ch=np.interp(-y,[.02,.045,.06,.08,.10,.115,.14],[1.565,1.560,1.545,1.522,1.509,1.505,1.500]); lo=np.interp(-y,[.02,.045,.07,.09,.12,.14],[1.500,1.492,1.468,1.452,1.448,1.448]); w=.0005*an(1,1,31)
        jaw=sm(-.0035,.0060,ch-z+w)*sm(-.004,.007,z-lo+2*w)*sm(-.018,-.030,y); mt=1.5262-.22*np.maximum(0,ax-.008)-24*np.maximum(0,ax-.020)**2; mus=sm(.037,.030,ax+2*w)*np.maximum(sm(1.504,1.509,z),sm(.0205,.0245,ax))*sm(1.488,1.493,z)*sm(.0015,-.0040,z-mt+w)*sm(-.085,-.095,y)*(1-.15*np.exp(-(x/.003)**2)); jaw=jaw*sm(-.044,-.056,y); BM=np.maximum(jaw,mus)*(1-np.clip(lip*1.8,0,1)); near=np.exp(-((ax)/.0085)**2-((z-1.4935)/.0025)**2)*fr; BM=np.clip(gaussian_filter(BM,4.5),0,1)*(1-np.clip(lip*1.8,0,1)); side=sm(1.560,1.535,z)
        strand=np.clip(.80+.20*an(.55,2.4,21),0,1); c=mix(c,(30,21,17),np.clip(BM*(.35+.50*side)*strand,0,1)); ro=ro*(1-BM)+.72*BM; Image.fromarray((np.clip(BM*(.35+.65*side),0,1)*255).astype(np.uint8)).save(f'{WHO}/beard.png')
    else:     # baby hairs and a soft shadow where the hair starts
        HLN=np.interp(Y,[-.150,-.128,-.112,-.095,-.080,-.066,-.052,-.040,-.025,0,.03,.08],[1.640,1.641,1.634,1.616,1.592,1.560,1.541,1.526,1.506,1.488,1.478,1.474]); hd=Z-HLN; fz=sm(-.012,.002,hd)*np.clip(.55+.5*an(.7,3.0,11),0,1); c=mix(c,(16,10,9),np.clip(.85*fz**1.6,0,1)); c=mix(c,(14,9,8),sm(.000,.004,hd)); ro=ro*(1-fz*.5)+.7*fz*.5
    Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)).save(f'{WHO}/face_d.png'); Image.fromarray((np.clip(ro,.1,1)*255).astype(np.uint8)).save(f'{WHO}/face_r.png')
