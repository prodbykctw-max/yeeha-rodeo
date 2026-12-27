# LaTheda's lines for her On Air trick, word for word from the LTNB News feed in the LUber app. Free voice (Kokoro, Apache 2.0), treated like a hand microphone.
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
from scipy.signal import butter,sosfilt,resample_poly
k=Kokoro('kokoro-v1.0.onnx','voices-v1.0.bin'); SR=44100
V='af_bella'   # a made-up voice, not LaTheda's. Her own recording can replace src/voice/line_1.m4a and line_2.m4a any time
flt=lambda x,t,f,o=2:sosfilt(butter(o,f,t,fs=SR,output='sos'),x)
SAY=[('aɪm hˈɪɹ fɔːɹ lˈeɪə!','ɑːɹ jˈuː hˈɪɹ fɔːɹ lˈeɪə?'),('hɛlˈoʊ!','aɪ æm lˌɑːθˈiːdə nˈænə bˈuː bˈuː, ænd aɪ æm hˈɪɹ... lˈaɪv!')]
for i,(a,b) in enumerate(SAY):
    o=[]
    for j,p in enumerate((a,b)):
        x,sr=k.create(p,voice=V,speed=1.0,lang='en-us',is_phonemes=True); x=resample_poly(x,SR,sr); q=np.where(np.abs(x)>.015)[0]; x=x[max(0,q[0]-500):q[-1]+1800]; o+=[x,np.zeros(int(SR*(.10 if j==0 else 0)))]
    y=np.concatenate(o); y=flt(y,'high',150); y=y+.55*flt(flt(y,'high',2200),'low',6500)+.15*flt(y,'high',6500)      # a hand microphone up close
    env=np.sqrt(np.maximum(flt(y*y,'low',16,1),1e-7)); y=y/np.maximum(env,.03)**.5; y=np.tanh(1.5*y/np.abs(y).max()); y/=np.abs(y).max()/.95
    f=np.ones(len(y)); n=int(.05*SR); f[-n:]=np.linspace(1,0,n); sf.write(f'theda_{i}.wav',y*f,SR); print(V,i,round(len(y)/SR,2))
