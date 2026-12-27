# The arena announcer: a free voice (Kokoro, Apache 2.0) taken down deep and pushed hard. His voice is in front; the room behind him is small, short and quiet, with no echo.
import numpy as np,soundfile as sf,sys
from kokoro_onnx import Kokoro
from scipy.signal import butter,sosfilt,fftconvolve,resample_poly
k=Kokoro('kokoro-v1.0.onnx','voices-v1.0.bin'); SR=44100; rg=np.random.default_rng(5)
SAY={'laya':('Laya!',.90,0,1.24),'chad':('Chad!',1.0,0,1.24),'theda':('lˌɑːθˈiːdə, nˈænə bˈuː bˈuː!',.88,1,1.24)}
flt=lambda x,t,f,o=2:sosfilt(butter(o,f,t,fs=SR,output='sos'),x)
def slow(x,r): n=int(len(x)*r); return np.interp(np.linspace(0,len(x)-1,n),np.arange(len(x)),x)      # lower and longer together, like a bigger chest
# The room: a short soft bloom, never separate repeats. It sits far under the voice and is gone in under half a second.
ROOM=.24; t=np.arange(int(SR*.6))/SR; ir=rg.normal(size=len(t))*np.exp(-t/.10)*(t>.012); ir=flt(flt(ir,'low',3200),'high',260); ir/=np.sqrt((ir*ir).sum())
def fit(b,m):      # overlap-add: same sound, new length
    w=2048; hop=512; out=np.zeros(m+w); nr=np.zeros(m+w); W=np.hanning(w); pos=0
    while pos<m:
        s=int(pos/m*max(1,len(b)-w)); best=0
        if pos: best=max(range(-400,401,20),key=lambda o:np.dot(b[max(0,min(len(b)-w,s+o)):][:w-hop],out[pos:pos+w-hop]))
        s=max(0,min(len(b)-w,s+best)); out[pos:pos+w]+=b[s:s+w]*W; nr[pos:pos+w]+=W; pos+=hop
    return (out/np.maximum(nr,.2))[:m]
for n,(p,sp,ph,dp) in SAY.items():
    x,sr=k.create(p,voice='am_michael',speed=sp,lang='en-us',is_phonemes=bool(ph)); x=resample_poly(x,SR,sr); i=np.where(np.abs(x)>.02)[0]; x=x[max(0,i[0]-900):i[-1]+2500]; a=slow(x,dp); m=len(a); b=fit(slow(x,dp*1.335),m)
    y=a+.28*flt(b,'low',700); y=flt(y,'high',60); y=y+.55*flt(y,'low',170)+.80*flt(flt(y,'high',2000),'low',7000); y/=np.abs(y).max(); env=np.sqrt(np.maximum(flt(y*y,'low',14,1),1e-6)); y=y/np.maximum(env,.12)**.45; y=np.tanh(1.2*y/np.abs(y).max()); y=np.r_[y,np.zeros(int(SR*.5))]; wet=fftconvolve(y,ir)[:len(y)]; z=y+ROOM*wet
    f=np.ones(len(z)); q=int(.25*SR); f[-q:]=np.linspace(1,0,q)**2; z=z*f/np.abs(z).max()*.93; sf.write(f'say_{n}.wav',z,SR); print(n,round(len(z)/SR,2),'s, voice',round(m/SR,2)); np.save(f'dry_{n}.npy',y[:m]) if len(sys.argv)>1 else 0
