from base import *
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
def jt(arm,b): bpy.context.view_layer.update(); return arm.pose.bones[b].head.copy()
def ride(arm,k=1.0):   # +x is her left. k: 0 standing .. 1 riding
    for p in arm.pose.bones: p.matrix_basis=Matrix.Identity(4)
    r=lambda b,a,d: rot(arm,b,a,d*k)
    r('root',X,8)                                   # sits back on her pockets a little
    r('spine04',X,-5); r('spine03',X,-6); r('spine02',X,-5); r('spine01',X,3); r('neck01',X,3); r('head',X,4)
    for s,g in (('L',1),('R',-1)): leg(arm,s,g,k)
def twist(arm,bone,axis,vec_rest,want,k):   # roll a bone about its own length until a rest-pose direction points the wanted way
    p=arm.pose.bones[bone]; bpy.context.view_layer.update(); R=p.matrix.to_3x3()@arm.data.bones[bone].matrix_local.to_3x3().inverted(); ax=Vector(axis).normalized(); c=R@Vector(vec_rest); c=(c-ax*c.dot(ax)).normalized(); w=Vector(want); w=(w-ax*w.dot(ax)).normalized()
    ang=math.atan2(ax.dot(c.cross(w)),c.dot(w)); rot(arm,bone,ax,math.degrees(ang)*k)
def leg(arm,s,g,k):   # thigh over the barrel, knee out and forward, shin hanging down the horse's side, heel low
    a,b,c=jt(arm,'upperleg01.'+s),jt(arm,'lowerleg01.'+s),jt(arm,'foot.'+s); L1=(b-a).length; L2=(c-b).length
    td=Vector((g*.70,-.66,-.62)).normalized(); d0=(b-a).normalized(); d=d0.lerp(td,k).normalized(); aim(arm,'upperleg01.'+s,d,b-a)
    pole=Vector((g*.38,-1,.35)); twist(arm,'upperleg01.'+s,d,(0,-1,0),pole,k)
    b,c=jt(arm,'lowerleg01.'+s),jt(arm,'foot.'+s); sd=Vector((-g*.10,.40,-1)).normalized(); d1=(Vector((0,.05,-1)).lerp(sd,k)).normalized(); aim(arm,'lowerleg01.'+s,d1,c-b); twist(arm,'lowerleg01.'+s,d1,(0,-1,0),(g*.45,-1,0),k)
    f=jt(arm,'foot.'+s); t=arm.pose.bones['toe2-1.'+s].head.copy() if 'toe2-1.'+s in arm.pose.bones else f; want=Vector((g*.42,-1,.12 if 0 else -.18)); aim(arm,'foot.'+s,((t-f).normalized()).lerp(want.normalized(),k),t-f)
def limb(arm,up,lo,wr,target,pole,k):   # two-bone reach
    a=jt(arm,up); b=jt(arm,lo); c=jt(arm,wr); L1=(b-a).length; L2=(c-b).length; t=c.lerp(Vector(target),k); d=t-a; D=min(d.length,(L1+L2)*.995); d.normalize(); x=(L1*L1-L2*L2+D*D)/(2*D); h=math.sqrt(max(0,L1*L1-x*x))
    p=Vector(pole); p=(p-d*p.dot(d)).normalized(); p0=((b-a)-d*(b-a).dot(d)); p0=p0.normalized() if p0.length>1e-5 else p; p=p0.lerp(p,k).normalized(); e=a+d*x+p*h
    aim(arm,up,e-a,b-a); b=jt(arm,lo); c=jt(arm,wr); aim(arm,lo,a+d*D-b,c-b)
def arms(arm,seat,k=1.0):
    H=lambda x,y,z:(seat[0]+x,seat[1]+y,seat[2]+z)
    rot(arm,'clavicle.R',Y,18*k)
    limb(arm,'upperarm01.R','lowerarm01.R','wrist.R',H(-.33,-.06,1.02),(-1,.25,-.1),k)       # hat hand, up high
    limb(arm,'upperarm01.L','lowerarm01.L','wrist.L',H(.055,-.31,.215),(1,.35,-.35),k)       # rope hand, down in front
    for s in 'LR':
        for f in range(2,6):
            for j,d in ((1,62),(2,80),(3,45)):
                b=f'finger{f}-{j}.{s}'; q=arm.pose.bones[b]; hand=arm.pose.bones['wrist.'+s]
                # curl axis: across the knuckles
                ax=(jt(arm,f'finger5-1.{s}')-jt(arm,f'finger2-1.{s}')).normalized(); rot(arm,b,ax,(1 if s=='L' else 1)*d*k*CURL[s])
        ax=(jt(arm,f'finger5-1.{s}')-jt(arm,f'finger2-1.{s}')).normalized()
        rot(arm,f'finger1-2.{s}',ax,25*k*CURL[s]); rot(arm,f'finger1-3.{s}',ax,30*k*CURL[s])
import os
WHO=os.environ.get('WHO','laya')
CURL={'L':-1,'R':{'laya':1,'chad':.22,'theda':1.0}[WHO]}   # laya holds a hat, he rides with an open hand, she grips a microphone
