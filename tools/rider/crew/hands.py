# Real hands: every finger keeps its three joints, so the game can close them on a handle, pinch a hat brim or let them hang loose.
# WHO=laya|chad|theda python hands.py  ->  <who>/hands.pkl (posed like the ride, fingers relaxed)
import sys,os,pickle; sys.path.insert(0,'.')
from base import *; import pose
WHO=os.environ['WHO']; OUT=f'/home/claude/rp/crew/{WHO}'; os.makedirs(OUT,exist_ok=True)
for s in 'LR': pose.CURL[s]=0
clear(); V,VT,F,sk,J,W=load(); arm=rig(sk,J); body=mesh('body',V,VT,F['body'],W,arm); from mathutils import Vector
def pts():
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); return np.array([v.co for v in body.evaluated_get(dg).data.vertices])
pose.ride(arm); P=pts(); hx=arm.pose.bones['root'].head; near=P[(abs(P[:,0])<.03)&(abs(P[:,1]-hx.y)<.12)]; SEAT=(0,float(hx.y),float(near[:,2].min())); pose.arms(arm,SEAT); P=pts()
R=np.array([v.co for v in body.data.vertices]); names={g.index:g.name for g in body.vertex_groups}
def kind(n):   # which game bone a MakeHuman bone belongs to
    if n[-2:] not in('.L','.R'): return None
    s=n[-1]; b=n[:-2]
    if b.startswith('finger'): return f'f{b[6]}{b[8]}{s}'
    if b.startswith('metacarpal') or b.startswith('wrist'): return 'hand'+s
    if b.startswith('lowerarm'): return 'larm'+s
    return None
BN=[f'{x}{s}' for s in 'LR' for x in('larm','hand')]+[f'f{f}{j}{s}' for s in 'LR' for f in range(1,6) for j in(1,2,3)]; BI={b:i for i,b in enumerate(BN)}
WT=np.zeros((len(R),len(BN)))
for v in body.data.vertices:
    for g in v.groups:
        k=kind(names[g.group])
        if k: WT[v.index,BI[k]]+=g.weight
tot=WT.sum(1); hx=abs(np.array(J[sk['bones']['wrist.L']['head']])[0]); hd=WT[:,[i for b,i in BI.items() if not b.startswith('larm')]].sum(1)
ok=(hd>.5)|((WT[:,[BI['larmL'],BI['larmR']]].sum(1)>.2)&(abs(R[:,0])>hx-.06))
faces=[tuple(p.vertices) for p in body.data.polygons if all(ok[i] for i in p.vertices)]; ids=sorted({i for f in faces for i in f}); m={i:k for k,i in enumerate(ids)}; faces=[tuple(m[i] for i in f) for f in faces]; P,R,WT=P[ids],R[ids],WT[ids]; WT/=np.maximum(WT.sum(1,keepdims=True),1e-9)
def subdivide(P,R,WT,faces):
    me=bpy.data.meshes.new('t'); me.from_pydata(P.tolist(),[],faces); o=bpy.data.objects.new('t',me); bpy.context.collection.objects.link(o); md=o.modifiers.new('s','SUBSURF'); md.levels=1; ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; Q=np.array([v.co for v in ev.vertices]); ed=np.array([e.vertices[:] for e in me.edges])
    f2=lambda A:np.r_[A,(A[ed[:,0]]+A[ed[:,1]])/2,[A[list(f)].mean(0) for f in faces]]; nf=[tuple(p.vertices) for p in ev.polygons]; r=(Q,f2(R),f2(WT),nf); bpy.data.objects.remove(o); return r
jt=lambda b:np.array(arm.pose.bones[b].head); tl=lambda b:np.array(arm.pose.bones[b].tail); un=lambda a:a/np.linalg.norm(a)
# the palm's own axes for each hand, and the hinge line of every finger joint
AX={};JN={};FR={}
for s,g in(('L',1),('R',-1)):
    w=jt('wrist.'+s); k2,k5,k3=jt(f'finger2-1.{s}'),jt(f'finger5-1.{s}'),jt(f'finger3-1.{s}'); Y=un(k3-w); X=k2-k5; X=un(X-Y*X.dot(Y)); Z=np.cross(X,Y)*(-g)   # X toward the pointer finger, Y toward the fingertips, Z out of the palm
    tip=tl(f'finger3-3.{s}'); 
    if (tip-k3).dot(Z)<0: print('palm check',s,(tip-k3).dot(Z))
    FR[s]=dict(X=X,Y=Y,Z=Z,w=w,k2=k2,k3=k3,k5=k5)
    for f in range(1,6):
        for j in(1,2,3):
            b=f'finger{f}-{j}.{s}'; n=f'f{f}{j}{s}'; JN[n]=jt(b); d=un(tl(b)-jt(b))
            if f>1: a=np.cross(d,Z); a=un(a)      # turning about this by + closes the finger into the palm
            else: a=None
            AX[n]=(d,a)
    # the thumb bends across the palm: its hinge is square to its own bones and faces the pointer finger
    p1,p2,p3,p4=[jt(f'finger1-{j}.{s}') for j in(1,2,3)]+[tl(f'finger1-3.{s}')]
    for j in(1,2,3): d=AX[f'f1{j}{s}'][0]; nl=un(X*.35+Z*.75-Y*.1); a=un(np.cross(d,un(np.cross(np.cross(d,nl),d)))); AX[f'f1{j}{s}']=(d,a)
TIP={f'{f}{s}':tl(f'finger{f}-3.{s}') for s in 'LR' for f in range(1,6)}
P2,R2,W2,f2=subdivide(P,R,WT,faces)
# ---- boots on a real last: heel, waist, ball and toe where a foot has them, a welted sole with thickness, a solid stacked heel
M={b.name:np.array(b.matrix@arm.data.bones[b.name].matrix_local.inverted()) for b in arm.pose.bones}
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); jh=lambda b:np.array(J[sk['bones'][b]['head']])
STY=dict(laya=dict(top=.415,toe=1.0,wide=1.0,heel=.036),chad=dict(top=.225,toe=1.06,wide=1.10,heel=.032),theda=dict(top=.225,toe=.98,wide=.98,heel=.040))[WHO]
def ring(rows,closed=True,o=0):
    n=len(rows[0]); return [(o+r*n+i,o+r*n+(i+1)%n,o+(r+1)*n+(i+1)%n,o+(r+1)*n+i) for r in range(len(rows)-1) for i in range(n)]
def flip(P,f):
    P=np.asarray(P); t=np.array([(q[0],q[k],q[k+1]) for q in f for k in range(1,len(q)-1)]); c=P.mean(0); vol=np.einsum('ij,ij->i',P[t[:,0]]-c,np.cross(P[t[:,1]]-c,P[t[:,2]]-c)).sum(); return f if vol>0 else [q[::-1] for q in f]
def boot(s):
    g=1 if s=='L' else -1; an=jh('foot.'+s); kn=jh('lowerleg01.'+s); to=jh('toe2-1.'+s); fw=un((to-an)*[1,1,0]); sd=np.cross(fw,[0,0,1.]); sd=sd*(1 if sd[0]*g>0 else -1); ax=lambda z:an+(kn-an)*((z-an[2])/(kn[2]-an[2])); o=an*[1,1,0]; K=44; a=np.linspace(0,2*np.pi,K,endpoint=False); C,S=np.cos(a),np.sin(a); wk,tk=STY['wide'],STY['toe']; hh=STY['heel']
    rows=[]
    def shaft(z,f,b,w,dip=0): y=np.where(C>0,C*f,C*b); q=ax(z)+fw*y[:,None]+sd*(S*w)[:,None]; q[:,2]+=dip*np.cos(2*a); return q
    tall=[(.415,.066,.066,.060,.016),(.395,.065,.066,.060,.014),(.36,.064,.068,.0605,.006),(.32,.063,.068,.060,0),(.27,.060,.064,.057,0),(.23,.056,.059,.052,0)]
    low=[(.225,.050,.053,.045,.004),(.215,.050,.053,.045,.003)]
    neck=[(.195,.052,.054,.0465,0),(.172,.0505,.050,.043,0),(.160,.0525,.0495,.0425,0),(.148,.0500,.048,.0405,0),(.136,.0535,.0475,.040,0),(.124,.0530,.0475,.0385,0)]
    st=(tall if STY['top']>.3 else low)+neck
    inn=[(z+0,f-.004,b-.004,w-.004,d) for z,f,b,w,d in st[:1]]; deep=[(st[0][0]-.05,st[0][1]-.006,st[0][2]-.006,st[0][3]-.006,0)]
    for q in deep+inn+st: rows.append(shaft(*q))
    # round the instep: (front point) (back point) half width, square-ness
    fan=[((.066,.112),(-.057,.092),.0375,.95),((.082,.099),(-.0635,.066),.0365,.95),((.098,.088),(-.0640,.040),.0360,.92),((.114,.0785),(-.034,hh+.001),.0365,.9),((.130,.0710),(.004,hh*.80),.0380,.88),((.146,.0650),(.044,hh*.48),.0405,.86),((.160,.0600),(.082,.0125),.0440,.84),((.172,.0562),(.114,.0088),.0462,.83),((.184,.0520),(.142,.0084),.0452,.83),((.195,.0472),(.167,.0090),.0405,.85),((.2050,.0415),(.187,.0104),.0325,.88),((.2125,.0355),(.202,.0122),.0225,.92),((.2170,.0298),(.2105,.0145),.0125,.96),((.2185,.0245),(.2165,.0180),.0045,1.)]
    med=lambda y:.0035*np.sin(np.clip((y-.02)/.18,0,1)*np.pi)     # the big-toe side runs straighter
    for (fy,fz),(by,bz),w,e in fan:
        fy2=fy*tk if fy>.12 else fy; by2=by*tk if by>.12 else by; ct=np.array([(fy2+by2)/2,(fz+bz)/2]); h=np.array([(fy2-by2)/2,(fz-bz)/2]); y=ct[0]+h[0]*C; z=ct[1]+h[1]*C; rows.append(o+fw*y[:,None]+np.array([0,0,1.])*z[:,None]+sd*(np.sign(S)*abs(S)**e*w*wk-med(y))[:,None])
    R=np.concatenate(rows); f=ring(rows); n=len(R); R=np.r_[R,[rows[-1].mean(0)]]; f+=[((len(rows)-1)*K+i,(len(rows)-1)*K+(i+1)%K,n) for i in range(K)]; f=flip(R[:n+1],f)
    k=1-sm(.080,.150,R[:,2]); W=np.zeros((len(R),2)); W[:,1]=k; W[:,0]=1-k     # shin, foot
    # sole: welt a little wider than the boot, real thickness, arch, toe spring
    ys=np.array([-.0685,-.064,-.052,-.030,0,.03,.055,.080,.105,.130,.155,.175,.192,.206,.2165,.2225]); ws=np.array([0,.019,.0305,.0365,.0355,.0335,.0350,.0405,.0460,.0490,.0480,.0435,.0360,.0260,.0140,0]); u=(1-np.cos(np.linspace(0,np.pi,34)))/2; y=ys[0]+u*(ys[-1]-ys[0]); w=np.interp(y,ys,ws); from scipy.interpolate import PchipInterpolator as PC; w=PC(ys,ws)(y); zc=PC([-.07,-.02,.02,.05,.08,.11,.15,.19,.225],[hh+.002,hh+.001,hh*.80,hh*.52,.0135,.0088,.0080,.0095,.0145])(y); y2=np.where(y>.12,y*tk,y)
    top=np.concatenate([np.stack([y2,w*wk-med(y),zc],1),np.stack([y2,-w*wk-med(y),zc],1)[1:-1][::-1]]); mk=lambda q,inset,dz: (lambda c,r:o+fw*(c[:,0]*(1-0*inset))[:,None]+sd*r[:,None]+np.array([0,0,1.])*(c[:,2]+dz)[:,None])(q,q[:,1]-np.sign(q[:,1]+med(q[:,0]))*np.minimum(abs(q[:,1]+med(q[:,0])),inset))
    sr=[mk(top,.030,.001),mk(top,.004,.0022),mk(top,.0008,.0016),mk(top,0,-.0010),mk(top,.0004,-.0045),mk(top,.0018,-.0062),mk(top,.030,-.0062)]; SP=np.concatenate(sr); n=len(top); sf=ring(sr); sf+=[tuple(range(n))[::-1],tuple((len(sr)-1)*n+i for i in range(n))]; sf=flip(SP,sf)
    # heel: a solid block shaped like the seat of the sole, flat in front
    th=np.linspace(0,2*np.pi,40,endpoint=False); hr=[]
    for q,(zz,sc) in enumerate([(hh-.0035,1.0),(hh*.72,.965),(hh*.36,.945),(.0055,.95),(.0045,.965),(.0004,.965),(0,.95)]): cy,cx=np.cos(th),np.sin(th); yy=np.where(cy>0,cy**.35 if 0 else np.abs(cy)**.45*np.sign(cy),cy)*.0325*sc; xx=np.sign(cx)*np.abs(cx)**.9*.0335*sc*wk; hr.append(o+fw*(yy-.0335)[:,None]+sd*xx[:,None]+np.array([0,0,zz]))
    HP=np.concatenate(hr); hf=ring(hr); hf+=[tuple(range(40)),tuple(6*40+i for i in range(40))]; hf=flip(HP,hf)
    f2_=sf+[tuple(i+len(SP) for i in q) for q in hf]; SR=np.r_[SP,HP]; SW=np.tile([0,1.],(len(SR),1))
    def pz(R,W): h=np.c_[R,np.ones(len(R))]; return W[:,:1]*(h@M['lowerleg01.'+s].T)[:,:3]+W[:,1:]*(h@M['foot.'+s].T)[:,:3]
    return dict(up=(pz(R,W),R,W,f),sole=(pz(SR,SW),SR,SW,f2_))
BOOT={s:boot(s) for s in 'LR'}; REST={'shin'+s:jh('lowerleg01.'+s) for s in 'LR'}|{'foot'+s:jh('foot.'+s) for s in 'LR'}
MAIN={'hips':'root','spine':'spine04','chest':'spine02','neck':'neck01','head':'head'}
for s in 'LR': MAIN.update({f'clav{s}':f'clavicle.{s}',f'uarm{s}':f'upperarm01.{s}',f'larm{s}':f'lowerarm01.{s}',f'hand{s}':f'wrist.{s}',f'thigh{s}':f'upperleg01.{s}',f'shin{s}':f'lowerleg01.{s}',f'foot{s}':f'foot.{s}'})
MATS={k:M[v] for k,v in MAIN.items()}
pickle.dump(dict(MATS=MATS,BOOT=BOOT,REST=REST,P=P2,R=R2,W=W2,f=f2,BN=BN,AX=AX,JN=JN,FR=FR,TIP=TIP,SEAT=SEAT,wrist={s:jt('wrist.'+s) for s in 'LR'},elbow={s:jt('lowerarm01.'+s) for s in 'LR'}),open(OUT+'/hands.pkl','wb'))
g=lambda a:np.round([a[0]-SEAT[0],a[2]-SEAT[2],-(a[1]-SEAT[1])],5); print(WHO,len(P),len(P2),len(f2),'wrists',g(jt('wrist.L')),g(jt('wrist.R')),'elbows',g(jt('lowerarm01.L')),g(jt('lowerarm01.R')))
for s in 'LR': print(s,{k:g(v+np.array(SEAT)).round(2).tolist() for k,v in FR[s].items() if k in 'XYZ'},'hand length',round(float(np.linalg.norm(TIP['3'+s]-FR[s]['w'])),3),'knuckle width',round(float(np.linalg.norm(FR[s]['k2']-FR[s]['k5'])),3))
