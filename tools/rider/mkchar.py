# Makes a copy of the LAYA rider pipeline for another character, with that character's body, clothes, hair, accessories and skin.
import sys, os, shutil, re
CH = sys.argv[1]; SRC = '/home/claude/yr-new/tools/rider'; D = f'/home/claude/rp/{CH}'
os.makedirs(D, exist_ok=True)
for f in os.listdir(SRC):
    if f.endswith('.py'): shutil.copy(f'{SRC}/{f}', D)
def edit(f, old, new, count=1):
    p = f'{D}/{f}'; s = open(p).read(); n = s.count(old)
    assert n == count, f'{f}: expected {count} match, found {n}: {old[:70]!r}'
    open(p, 'w').write(s.replace(old, new))
def lines(f, a, b, new):   # replace 1-based lines a..b
    p = f'{D}/{f}'; L = open(p).read().split('\n'); L[a-1:b] = new.split('\n'); open(p, 'w').write('\n'.join(L))
C = {
 'chad': dict(
   body="""    t(M+'african-male-young',.40); t(M+'caucasian-male-young',.45); t(M+'asian-male-young',.15)
    t(M+'universal-male-young-averagemuscle-maxweight',.45); t(M+'universal-male-young-averagemuscle-averageweight',.55)
    t(M+'proportions/male-young-averagemuscle-averageweight-idealproportions',.5)
    for f,w in {'head/head-fat-incr':.35,'head/head-square':.35,'neck/neck-scale-horiz-incr':.35,'nose/nose-scale-horiz-incr':.25,'mouth/mouth-lowerlip-volume-incr':.2}.items(): t(f,w)
    for s in 'lr':
        for f,w in {'cheek-volume-incr':.3}.items(): t(f'cheek/{s}-{f}',w)
    pass""",
   jacket_lo='.95', shirt="lambda i: .925<z(i)<1.40 and not dom.get(i,'').startswith(('upperarm','lowerarm')) and abs(V[i,0])<.16",
   plane='1.628-.40*(r[:,1]+.145)', plane_y='1.628-.40*(y+.145)', plane_e='1.628-.40*(R[T][:,:,1]+.145)',
   hairoff='cap.P+=cn*(.0045+.0015*np.sin(cap.R[:,[1]]*300+cap.R[:,[0]]*240))',
   gold='gold=[chain(.075,.072,.0052)]', hoops=False, brooch=False, zips=True,
   skin=(182,128,95), lips='natural', beard=True),
 'theda': dict(
   body="""    t(M+'african-female-young',.85); t(M+'caucasian-female-young',.15)
    t(M+'universal-female-young-averagemuscle-maxweight',.45); t(M+'universal-female-young-averagemuscle-averageweight',.55)
    t(M+'proportions/female-young-averagemuscle-averageweight-idealproportions',.5)
    for f,w in {'head/head-round':.35,'head/head-fat-incr':.2,'mouth/mouth-upperlip-volume-incr':.5,'mouth/mouth-lowerlip-volume-incr':.5,'mouth/mouth-angles-up':.3,'nose/nose-scale-horiz-incr':.2,'neck/neck-scale-vert-incr':.2}.items(): t(f,w)
    for s in 'lr':
        for f,w in {'cheek-volume-incr':.35,'cheek-bones-incr':.3}.items(): t(f'cheek/{s}-{f}',w)
        for f,w in {'eye-scale-incr':.35}.items(): t(f'eyes/{s}-{f}',w)""",
   jacket_lo='.90', shirt="lambda i: .90<z(i)<1.40 and not dom.get(i,'').startswith(('upperarm','lowerarm'))",
   plane='1.612-.46*(r[:,1]+.145)', plane_y='1.612-.46*(y+.145)', plane_e='1.612-.46*(R[T][:,:,1]+.145)',
   hairoff='cap.P+=cn*(.010+.040*sm(1.58,1.71,cap.R[:,[2]])+.014*sm(1.55,1.60,cap.R[:,[2]])+.004*np.sin(cap.R[:,[1]]*95+cap.R[:,[0]]*80)+.003*np.sin(cap.R[:,[0]]*210-cap.R[:,[2]]*170))',
   gold='gold=[]', hoops=True, brooch=True, zips=False,
   skin=(124,78,55), lips='red', beard=False),
}[CH]
# ---- body
lines('base.py', 20, 27, C['body'])
# ---- clothes
edit('dress.py', "if q<1.03 or q>1.405: return False", f"if q<{C['jacket_lo']} or q>1.405: return False")
s = open(f'{D}/dress.py').read(); a = s.index("tank=mesh('tank',V,VT,pick(T,"); b = s.index("),W,arm)", a)
open(f'{D}/dress.py', 'w').write(s[:a] + f"tank=mesh('tank',V,VT,pick(T,{C['shirt']}" + s[b:])
if CH == 'theda':   # turtleneck: the shirt also climbs the neck
    edit('dress.py', "subdiv(tank,1); relax(tank,2); tune(tank,lambda x,y,q:.0045 if q>1.0 else .002); tank=bake(tank)",
         "subdiv(tank,1); relax(tank,2); tune(tank,lambda x,y,q:.0045 if q>1.0 else .002); tank=bake(tank)\n"
         "neckT=mesh('neckT',V,VT,pick(F['body'],lambda i: 1.36<z(i)<1.475 and abs(V[i,0])<.075 and not dom.get(i,'').startswith(('upperarm','clavicle','shoulder')) and not (V[i,1]<J[sk['bones']['neck01']['head']][1]-.03 and z(i)>1.455)),W,arm); subdiv(neckT,1); relax(neckT,3); tune(neckT,lambda x,y,q:.009+.003*(q<1.40)); neckT=bake(neckT)")
    edit('dress.py', "for o in (body,jeans,jacket,bpy.data.objects['tank'],", "for o in (body,jeans,jacket,bpy.data.objects['tank'],bpy.data.objects['neckT'],")
    edit('finish.py', "tank=from_obj('tank','tank_r')", "tank=from_obj('tank','tank_r'); neckT=from_obj('neckT','neckT_r')")
    edit('finish.py', "clear_of(tank,body,.003);", "clear_of(tank,body,.003); clear_of(neckT,body,.006);")
# ---- hair instead of the bandana
edit('finish.py', "pl=lambda r:1.6115-.36*(r[:,1]+.145)", f"pl=lambda r:{C['plane']}")
edit('finish.py', "cap.P+=cn*(.010+.004*np.sin(cap.R[:,[1]]*160+cap.R[:,[0]]*60)*sm(1.60,1.66,cap.R[:,[2]])*.5)", C['hairoff'])
edit('finish.py', "bandana=merge(cap,band,*bk)", "bandana=merge(cap)")
edit('paint.py', "pl=1.6115-.36*(y+.145)", f"pl={C['plane_y']}")
edit('export.py', "keep=(R[T][:,:,2]<1.6115-.36*(R[T][:,:,1]+.145)+.010).any(1)", f"keep=(R[T][:,:,2]<{C['plane_e']}+.010).any(1)")
# ---- jewelry
edit('finish.py', "gold=[chain(.045,.062,.0030),chain(.085,.066,.0024)]", C['gold'])
if not C['hoops']:
    s = open(f'{D}/finish.py').read(); a = s.index("for s in(1,-1): a=np.linspace(0,2*np.pi,36,endpoint=False); lob="); b = s.index("\n", a); open(f'{D}/finish.py', 'w').write(s[:a] + "pass" + s[b:])
brooch = ""
if C['brooch']:
    brooch = """
jn3=jacket.normals(); cand=np.where((jacket.R[:,0]>.05)&(jacket.R[:,0]<.12)&(abs(jacket.R[:,2]-1.29)<.03))[0]; bi_=cand[np.argmin(jacket.R[cand,1])]; bc_=jacket.P[bi_]+jn3[bi_]*.004; bn_=jn3[bi_]; bu_=unit(np.cross(bn_,[0,0,1.])); bv_=np.cross(bn_,bu_); ba_=np.linspace(0,2*np.pi,28,endpoint=False)
brw=[bc_+(bu_[None]*np.cos(ba_)[:,None]+bv_[None]*np.sin(ba_)[:,None])*rr+bn_*h for rr,h in((.017,0),(.017,.0025),(.0145,.0045),(.009,.0058),(.002,.0064))]; br_=strip(brw,np.repeat(jacket.W[[bi_]],28,0),np.repeat(jacket.R[[bi_]],28,0),True)
if (br_.normals()@bn_).sum()<0: br_.f=[f[::-1] for f in br_.f]
gold.append(br_)"""
edit('finish.py', "gold=merge(*gold,buckle)", brooch + "\ngold=merge(*gold,buckle)")
if not C['zips']: edit('finish.py', "steel=merge(*zips),", "")
if CH == 'theda': edit('finish.py', "tank=tank,", "tank=merge(tank,neckT),")
# ---- skin, lips, beard
sk_ = C['skin']; edit('paint.py', "    ro-=.10*g(.046,1.553,.016,.008)", f"    c*=np.array([{sk_[0]}/178,{sk_[1]}/121,{sk_[2]}/88.])\n    ro-=.10*g(.046,1.553,.016,.008)")
if C['lips'] == 'natural':
    edit('paint.py', "c=mix(c,(150,12,24),.95*lip)", "c=mix(c,(150,94,80),.5*lip)"); edit('paint.py', "c=mix(c,(196,40,48),.45*lip", "c=mix(c,(170,110,94),.15*lip")
    edit('paint.py', "c=mix(c,(92,8,16),.5*lip*sm(.75,1.0,t))", "c=mix(c,(110,66,56),.25*lip*sm(.75,1.0,t))"); edit('paint.py', "c=mix(c,(58,8,12),.85*line)", "c=mix(c,(66,38,32),.6*line)")
if C['beard']:   # short full beard and mustache, with sideburns up to the hairline
    edit('paint.py', "    ez=1.5668;", """    cheek=sm(.005,-.005,z-(1.533-1.05*np.maximum(0,ax-.022))); chin=sm(1.418,1.442,z); front=sm(-.008,-.034,y); bd=cheek*chin*front
    sb=sm(-.088,-.072,y)*sm(-.018,-.034,y)*sm(1.592,1.576,z)*sm(1.47,1.49,z)*sm(.05,.06,ax); mus=sm(.035,.027,ax)*sm(1.502,1.508,z)*sm(1.528,1.521,z)*fr
    BM=np.clip(bd+sb+mus,0,1)*(1-np.clip(lip*1.5,0,1)); BT=np.clip(.62+.30*an(1.6,2.8,21)+.22*an(.5,1.9,22),0,1)
    c=mix(c,(20,14,11),np.clip(.92*BM*BT,0,1)); ro=ro*(1-.35*BM)+.65*.35*BM
    ez=1.5668;""")
# ---- export: this character's own file, reusing LAYA's fabric textures
edit('export.py', "for n in('denim_d','denim_n','leather_d','leather_n'): o,l=H['tex'][n]; im=Image.open(io.BytesIO(cw[base+o:base+o+l])); print(n,im.size); tex(n,im,512,80)\n", "")
edit('export.py', "cw=pickle.loads(pickle.dumps(gzip.open('/home/claude/cw/pack.bin.gz').read())); hn=struct.unpack('<I',cw[:4])[0]; H=json.loads(cw[4:4+hn]); base=4+hn+(-(4+hn)%4); tx={}", "tx={}")
edit('export.py', "open('/home/claude/yb/src/laya.js','w')", f"open('/home/claude/yr-new/src/rider_{CH}.js','w')")
edit('dress.py', "'/home/claude/rider/dressed.blend'", f"'/home/claude/rider/dressed_{CH}.blend'")
edit('finish.py', "'/home/claude/rider/dressed.blend'", f"'/home/claude/rider/dressed_{CH}.blend'")
print('made', D)
