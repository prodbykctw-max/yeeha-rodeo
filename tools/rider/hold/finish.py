# a full grip: every finger, the little one too, goes right round the bar. python3 finish.py who side [start y z tilt lift]
import sys,json
who,s=sys.argv[1:3];st=[float(x) for x in sys.argv[3:7]];code=open('fit.py').read().split('if len(sys.argv)>3:')[0];sys.argv=['x',who,s];exec(code)
WANT={1:215,2:225,3:210,4:182}
def axis(g):
    d=np.array([np.cos(np.radians(g[2]))*np.cos(np.radians(g[3])),np.sin(np.radians(g[2])),np.sin(np.radians(g[3]))]);return d/np.linalg.norm(d)
def around(p,g):   # where a point sits round the bar: 0 is the palm's side, 90 over the front, 180 straight across from the palm, 270 back again
    d=axis(g);q=p-np.array([0,g[0],g[1]]);q=q-(q@d)*d;Zp=np.array([0,0,1.])-d[2]*d;Zp/=np.linalg.norm(Zp);Yp=np.cross(Zp,d);Yp*=np.sign(Yp[1]);return np.degrees(np.arctan2(q@Yp,-(q@Zp)))%360
def fin(f,a,g):
    T=finger(f,a);v=skin(f,T);d=bar(v,g)-r;I=FV[f];gaps=[d[np.isin(I,DOM[f][j])].min() for j in range(3)];tp=T[2][0]@(tip[f]-at[f][2])+T[2][1];an=around(tp,g);an=an if an>20 else an+360
    a=np.array(a);E=1.6*np.sum(np.maximum(0,-1.6-d)**2)/8+9*max(0,-d.min()-2.6)**2+.5*max(0,gaps[0])**2+1.5*max(0,gaps[1])**2+2.5*max(0,gaps[2])**2+.012*max(0,WANT[f]-an)**2
    k=np.isin(I,DOM[f][2]);E+=1.5*np.sum(np.minimum(0,palmTop(v[k])-.3)**2)/8
    E+=1.5*np.sum(np.maximum(0,a-(95,108,75))**2+np.minimum(0,a-(8,20,12))**2)+.004*np.sum((a-(55,68,48))**2)+.01*(a[2]-.7*a[1])**2
    return E,gaps,an,d.min(),v
def best(f,g,S):
    b=None
    for s0 in S:
        q=minimize(lambda a:fin(f,a,g)[0],s0,method='Powell',options=dict(xtol=.1,ftol=1e-4,maxiter=2500))
        if b is None or q.fun<b.fun:b=q
    return b
S1=[[55,65,48],[35,60,50]];S2=[[55,65,48],[35,60,50],[75,60,40],[60,85,50],[25,75,60]]
def total(g):
    pd=bar(palmP,g)-r;E=4*max(0,-pd.min()-2.4)**2+2*max(0,pd.min())**2+1.0*np.sum(np.maximum(0,-1.8-pd)**2)/8
    for f in(1,2,3,4):E+=best(f,g,S1).fun*(1.6 if f==4 else 1)
    return E+.03*g[3]**2
R0=H['reach']*1000
if st:g=st
else:
    res=[]
    for y0 in(R0-8,R0-15,R0-22):
        for z0 in(29,34,39) if who!='chad' else (33,39,45):
            for ti in(6,14):res.append((total((y0,z0,ti,0)),(y0,z0,ti,0)))
    res.sort(key=lambda x:x[0]);print([(round(a),np.round(b).tolist()) for a,b in res[:4]],flush=True);g=list(res[0][1])
q=minimize(total,g,method='Nelder-Mead',options=dict(maxiter=55 if not st else 40,initial_simplex=[list(g)]+[[g[i]+d*(i==k) for i in range(4)] for k,d in enumerate((4,3,4,4))]));g=list(q.x)
A=[None]*5;print(who,s,'bar y z tilt lift',np.round(g,1).tolist(),'cost %.1f'%q.fun,'palm %.1f'%(bar(palmP,g)-r).min())
for f in(1,2,3,4):
    b=best(f,g,S2);A[f]=b.x;E,gaps,an,deep,v=fin(f,b.x,g);print('  ',f+1,np.round(b.x).tolist(),'gaps',np.round(gaps,1).tolist(),'round to %.0f'%an,'deepest %.1f'%deep)
fv=np.concatenate([fin(f,A[f],g)[4] for f in(1,2)])
A[0]=min((minimize(lambda a:fcost(0,a,g,others=fv),s0,method='Powell') for s0 in([-20,0,60,55],[0,20,40,40],[-10,10,30,60],[10,0,50,65])),key=lambda q:q.fun).x
c=fcost(0,A[0],g,True,fv);print('   thumb',np.round(A[0]).tolist(),'gaps',np.round(c[1],1).tolist(),'deepest %.1f'%c[3])
json.dump(dict(g=list(map(float,g)),A=[list(map(float,a)) for a in A]),open(f'grip_{who}_{s}.json','w'))
