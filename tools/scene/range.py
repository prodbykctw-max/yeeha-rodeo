# The rodeo grounds: two real places photographed all the way round, plus real dirt, grass and boards. Everything here is from Poly Haven, CC0, and the field plants are KCTW's own cards from Count On Being Busted (Poly Haven scans, CC0).
# RAW=folder with the downloads  python range.py  -> range.json (base64 pictures) for tools/speed/pack.mjs
import cv2,numpy as np,json,base64,os,io
from PIL import Image
RAW=os.environ.get('RAW','.')+'/'; BUSTED=os.environ.get('BUSTED','/home/claude/switchback/public/'); HERE=os.path.dirname(os.path.abspath(__file__)); K=.35; LOW=-12.; O={'hi':{},'lo':{}}; META={}
def web(a,q): b=io.BytesIO(); Image.fromarray(a).save(b,'WEBP',quality=q,method=6); return b.getvalue()
def put(k,a,hi,lo):      # (width, quality)
    for s,(w,q) in(('hi',hi),('lo',lo)):
        r=cv2.resize(a,(w,round(a.shape[0]*w/a.shape[1])),interpolation=cv2.INTER_AREA) if w!=a.shape[1] else a; b=web(r,q); O[s][k]=base64.b64encode(b).decode(); print(k,s,r.shape,len(b)//1000,'KB')
for key,n,gain in(('day','belfast_farmhouse',1.),('dusk','minedump_flats',1.)):
    I=cv2.imread(RAW+n+'.hdr',cv2.IMREAD_UNCHANGED)[...,::-1].astype(np.float32); h,w=I.shape[:2]; L=I@np.array([.2126,.7152,.0722],np.float32); B=cv2.GaussianBlur(L,(0,0),6); y,x=np.unravel_index(np.argmax(B),B.shape); el=(90-180*(np.arange(h//2)+.5)/h)*np.pi/180; wt=(np.sin(el)*np.cos(el)*(2*np.pi/w)*(np.pi/h))[:,None,None]; S=I[:h//2]; T=np.minimum(S,8.)
    m=dict(u=round((x+.5)/w,5),el=round(90-180*(y+.5)/h,2),sky=((T*wt).sum((0,1))).round(3).tolist(),sun=(((S-T)*wt).sum((0,1))).round(3).tolist(),ground=np.median(I[int(h*.52):int(h*.60)].reshape(-1,3),0).round(4).tolist()); print(n,m); META[key]=m
    bot=int(round(h*(90-LOW)/180)); X=np.minimum(I[:bot],8.); E=X/(X+K); put(key,(np.clip(E,0,1)*255+np.random.default_rng(1).random(E.shape)*.999).astype(np.uint8),(4096,84),(3072,78))
rd=lambda n:np.array(Image.open(RAW+n).convert('RGB'))
put('dirt_d',rd('damp_sand_diff.jpg'),(1024,80),(512,78)); put('dirt_n',rd('damp_sand_nor_gl.jpg'),(1024,80),(512,78)); put('grass_d',rd('withered_grass_diff.jpg'),(1024,72),(512,74)); put('wood_d',rd('weathered_planks_diff.jpg'),(1024,76),(512,76)); put('wood_n',rd('weathered_planks_nor_gl.jpg'),(1024,74),(512,74)); put('iron_n',rd('corrugated_iron_02_nor_gl.jpg'),(512,78),(256,78))
for k,f,c,hi,lo in(('brush','brush.webp',None,(1024,82),(768,80)),):
    im=Image.open(BUSTED+f).convert('RGBA')
    for s,(w,q) in(('hi',hi),('lo',lo)): b=io.BytesIO(); im.resize((w,im.height*w//im.width),Image.LANCZOS).save(b,'WEBP',quality=q,method=6); O[s][k]=base64.b64encode(b.getvalue()).decode(); print(k,s,len(b.getvalue())//1000,'KB')
json.dump(dict(meta=dict(K=K,low=LOW,**META),**O),open(os.environ.get('OUT',HERE+'/range.json'),'w'))
