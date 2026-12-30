# Reads and writes the model files: src/laya.js or src/rider_<who>.js and leaves every other part exactly as it was.
import os,json,gzip,base64,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__))
WHO=os.environ['WHO']; SRC=os.path.join(HERE,'../../../src/')+('laya' if WHO=='laya' else 'rider_'+WHO)+'.js'; H=json.load(open(os.path.join(HERE,'stance.json')))[WHO]; H['MATS']={k:np.array(v,np.float32) for k,v in H['MATS'].items()}; SEAT=np.array(H['SEAT'])   # stance.json: where every bone was when the body was dressed
t=open(SRC).read(); lines=t.split('\n'); i0=next(i for i,l in enumerate(lines) if l.startswith('export const RIDER=')); i1=next(i for i,l in enumerate(lines) if l.startswith('export const RIDER_BIN=')); M=json.loads(lines[i0][len('export const RIDER='):].rstrip(';')); B=gzip.decompress(base64.b64decode(lines[i1].split('"')[1]))
g=lambda a:np.stack([a[...,0]-SEAT[0],a[...,2]-SEAT[2],-(a[...,1]-SEAT[1])],-1); gd=lambda a:np.stack([a[...,0],a[...,2],-a[...,1]],-1); un=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-9); NL=len(M['looks'])
# ---- read what is there
def rd(p):
    f=lambda ty,o,n:np.frombuffer(B,ty,n,o).copy(); q=dict(p=f(np.uint16,p['p'],p['n']*4),nr=f(np.int8,p['nr'],p['n']*4),uv=f(np.float32,p['uv'],p['n']*2),si=f(np.uint8,p['si'],p['n']*4),sw=f(np.uint8,p['sw'],p['n']*4),ix=f(np.uint16,p['ix'],p['ni']),lo=p['lo'],hi=p['hi'])
    if 'm' in p: q['m']=(p['m']['s'],f(np.int16,p['m']['at'],p['n']*3*NL))
    if 'c' in p: q['c']=f(np.uint8,p['c'],p['n']*4)
    if 'd' in p: q['d']=(p['d']['s'],f(np.int16,p['d']['at'],p['n']*3))
    if 'd' in p and 'n' in p['d']: q['dn']=f(np.int8,p['d']['n'],p['n']*3)
    return q
Q={k:rd(p) for k,p in M['parts'].items()}
pos=lambda q:np.array(q['lo'])+q['p'].reshape(-1,4)[:,:3]/65535*(np.array(q['hi'])-np.array(q['lo']))
def setpos(q,P): lo,hi=P.min(0),P.max(0); a=q['p'].reshape(-1,4); a[:,:3]=np.round((P-lo)/(hi-lo)*65535); q['p']=a.ravel(); q['lo']=lo.round(5).tolist(); q['hi']=hi.round(5).tolist()
def tri(f): return np.array([(q[0],q[k],q[k+1]) for q in f for k in range(1,len(q)-1)])
def normals(P,T): n=np.zeros_like(P); c=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); [np.add.at(n,T[:,k],c) for k in range(3)]; return un(n)
def enc(P,N,uv,W,T,A,C=None):   # W: dense weights over M['bones']
    lo,hi=P.min(0),P.max(0); q4=np.zeros((len(P),4),np.uint16); q4[:,:3]=np.round((P-lo)/(hi-lo)*65535); q4[:,3]=(A*65535).astype(np.uint16); o=np.argsort(-W,1)[:,:4]; ww=np.take_along_axis(W,o,1); ww=ww/ww.sum(1,keepdims=True); wb=np.round(ww*255).astype(int); wb[:,0]+=255-wb.sum(1); q=dict(p=q4.ravel(),nr=np.round(np.c_[N,0*N[:,0]]*127).astype(np.int8).ravel(),uv=uv.astype(np.float32).ravel(),si=o.astype(np.uint8).ravel(),sw=wb.astype(np.uint8).ravel(),ix=T.astype(np.uint16).ravel(),lo=lo.round(5).tolist(),hi=hi.round(5).tolist())
    if C is not None: q['c']=np.round(np.clip(np.c_[C,np.ones(len(C))],0,1)*255).astype(np.uint8).ravel()
    return q
def save():
    # ---- write
    buf=bytearray()
    def put(a): o=len(buf); buf.extend(a.tobytes()); buf.extend(b'\0'*(-len(buf)%4)); return o
    for k,q in Q.items():
        e=dict(n=len(q['p'])//4,ni=len(q['ix']),lo=q['lo'],hi=q['hi'],p=put(q['p']),nr=put(q['nr']),uv=put(q['uv']),si=put(q['si']),sw=put(q['sw']),ix=put(q['ix']))
        if 'm' in q: e['m']=dict(s=q['m'][0],at=put(q['m'][1]))
        if 'c' in q: e['c']=put(q['c'])
        if 'd' in q: e['d']=dict(s=q['d'][0],at=put(q['d'][1])); e['d'].update(dict(n=put(q['dn'])) if 'dn' in q else {})
        M['parts'][k]=e
    lines[i0]='export const RIDER='+json.dumps(M,separators=(',',':'))+';'; lines[i1]='export const RIDER_BIN="'+base64.b64encode(gzip.compress(bytes(buf),9)).decode()+'";'; open(SRC,'w').write('\n'.join(lines)); print(WHO,{k:M['parts'][k]['ni']//3 for k in('hands','boots','soles','teeth')},len(M['bones']),'bones')

