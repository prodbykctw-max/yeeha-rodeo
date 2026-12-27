# The stuff the screens are made of: paper, boards, leather, arena dirt, rope and worn ink. RAW=Poly Haven downloads (CC0), LASSO=rope.png/strip.png from lasso.py, BUSTED=KCTW's own paper scan from Count On Being Busted
import numpy as np,io,base64,os,json
from PIL import Image,ImageFilter
RAW=os.environ.get('RAW','/home/claude/ph')+'/'; LA=os.environ.get('LASSO','/home/claude/lasso')+'/'; BU=os.environ.get('BUSTED','/home/claude/switchback/public')+'/'; HERE=os.path.dirname(os.path.abspath(__file__)); O={}
def put(k,im,q,**a): b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6,**a); O[k]=base64.b64encode(b.getvalue()).decode(); print(k,im.size,len(b.getvalue())//1000,'KB')
def tile(im,b=48):      # make a crop repeat without a seam
    a=np.asarray(im).astype(np.float32); h,w=a.shape[:2]; r=np.linspace(0,1,b); x=a[:, :w-b].copy(); x[:,:b]=x[:,:b]*r[None,:,None]+a[:,w-b:]*(1-r)[None,:,None]; y=x[:h-b].copy(); y[:b]=y[:b]*r[:,None,None]+x[h-b:]*(1-r)[:,None,None]; return Image.fromarray(y.astype(np.uint8))
put('PAPER',Image.open(BU+'paper.webp').convert('RGB').resize((384,384),Image.LANCZOS),90)
put('DIRT',Image.open(RAW+'damp_sand_diff.jpg').convert('RGB').resize((512,512),Image.LANCZOS),56)
L=Image.open(RAW+'leather.jpg').convert('RGB').resize((640,640),Image.LANCZOS).crop((40,40,344,344)); put('LEATHER',tile(L),62)
W=Image.open(RAW+'weathered_planks_diff.jpg').convert('RGB'); put('BOARD',tile(W.resize((512,512),Image.LANCZOS).rotate(90).crop((0,0,304,304))),62)
put('ROPE',Image.open(LA+'rope.png'),76,alpha_quality=70); s=Image.open(LA+'strip.png').crop((0,22,300,180)); put('STRIP',s.resize((106,56),Image.LANCZOS),74,alpha_quality=70)
# ink that did not take everywhere: small bare spots and dry streaks from the roller
r=np.random.default_rng(4); n=256; f=lambda sx,sy:np.asarray(Image.fromarray((np.clip((lambda q:(q-q.mean())/q.std())(np.fft.ifft2(np.fft.fft2(r.normal(size=(n,n)))*np.exp(-2*(np.pi*np.fft.fftfreq(n)[:,None]*sy)**2-2*(np.pi*np.fft.fftfreq(n)[None,:]*sx)**2)).real)*42+128,0,255)).astype(np.uint8))).astype(np.float32)/255
a=f(1.0,1.0)*.62+f(5,5)*.30+f(26,.9)*.30; t=np.quantile(a,.955); al=np.clip((t-a)/.035+.5,0,1)*.93+.07*np.clip((t-a)*9,0,1); m=np.zeros((n,n,4),np.uint8); m[...,3]=(al*255).astype(np.uint8); put('INK',Image.fromarray(m),40,alpha_quality=60)
xy=json.load(open(LA+'rope.json')); P=xy['xy'][::3]+[xy['xy'][-1]]; d='M'+' L'.join(f'{x:.0f} {y:.0f}' for x,y in P)
open(HERE+'/../../src/stuff.js','w').write('// made by tools/scene/screens.py\n'+''.join(f"export const {k} = 'data:image/webp;base64,{v}';\n" for k,v in O.items() if k not in('ROPE','DIRT'))+"export const DIRT = 'data:image/webp;base64,"+O['DIRT']+"';\n"); json.dump(dict(rope=O['ROPE'],dirt=O['DIRT'],w=xy['w'],h=xy['h'],d=d),open(HERE+'/../../src/boot.json','w'))
