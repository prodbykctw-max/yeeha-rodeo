# last pass: hand place fixed, fingers fitted again so nothing sinks in more than a firm squeeze
import sys,json,io,contextlib
who,s,src=sys.argv[1:4];g=json.load(open(f'grip_{src}.json'))['g'];argv=sys.argv
code=open('fit.py').read().split('if len(sys.argv)>3:')[0]
sys.argv=['x',who,s];exec(code)
def tight(f,a,g):   # what a hand on a bar looks like: no skin deeper than a squeeze, pads touching
    E,gaps,v,deep,T=fcost(f,a,g,True);return E+6*max(0,-deep-1.6)**2
for it in range(2):
    q=minimize(lambda h:sum((lambda q:q.fun)(min((minimize(lambda a:tight(f,a,h),s0,method='Powell',options=dict(xtol=.1,ftol=1e-4,maxiter=1500)) for s0 in ([[38,50,40]] if f<4 else [[30,45,35]])),key=lambda q:q.fun)) for f in(1,2,3,4))+3*max(0,-(bar(palmP,h)-r).min()-1.6)**2+3*max(0,(bar(palmP,h)-r).min())**2+.02*h[2]**2+.05*h[3]**2,g,method='Nelder-Mead',options=dict(maxiter=28,initial_simplex=[g]+[[g[i]+d*(i==k) for i in range(4)] for k,d in enumerate((2,-1.5,4,2))]));g=list(q.x)
A=[None]*5
for f in(1,2,3,4):
    A[f]=min((minimize(lambda a:tight(f,a,g),s0,method='Powell',options=dict(xtol=.05,ftol=1e-5)) for s0 in([38,50,40],[25,35,30],[50,65,45],[15,55,45])),key=lambda q:q.fun).x
fv=np.concatenate([fcost(f,A[f],g,True)[2] for f in(1,2)])
A[0]=min((minimize(lambda a:fcost(0,a,g,others=fv)+0,s0,method='Powell') for s0 in([-20,0,60,55],[0,20,40,40],[-10,10,30,60],[10,0,50,65])),key=lambda q:q.fun).x
print(who,s,'bar',np.round(g,2).tolist(),'%.1f'%q.fun,'palm %.1f'%(bar(palmP,g)-r).min())
for f in range(5):c=fcost(f,A[f],g,True,fv if f==0 else None);print(' ',f+1,np.round(A[f],1).tolist(),'gaps',np.round(c[1],1).tolist(),'deepest %.1f'%c[3])
json.dump(dict(g=list(map(float,g)),A=[list(map(float,a)) for a in A]),open(f'grip_{who}_{s}.json','w'))
