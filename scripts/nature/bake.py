# Puts what scan.py found into public/range/<region>.json, as "peaks" and "streams". Name regions to do just those.
import json,math,re,sys
import pathlib;R=str(pathlib.Path(__file__).resolve().parents[2])+'/';regs=json.load(open(R+'src/data/regions.json'))+json.load(open(R+'src/data/gaps.json'));W=256*4096
from PIL import Image
import numpy as np
def px(r,lon,lat):
    s=math.sin(math.radians(lat));return ((lon+180)/360*W-r['x0'],(0.5-math.log((1+s)/(1-s))/(4*math.pi))*W-r['y0'])
def dist(a,b): return math.hypot((a[0]-b[0])*math.cos(math.radians(a[1]))*111320,(a[1]-b[1])*110900)
def simp(p,tol):
    if len(p)<3: return p
    a,b=p[0],p[-1];L=dist(a,b) or 1e-9;c=math.cos(math.radians(a[1]))
    best,k=0,0
    for i in range(1,len(p)-1):
        ax,ay,bx,by=0,0,(b[0]-a[0])*c*111320,(b[1]-a[1])*110900;x,y=(p[i][0]-a[0])*c*111320,(p[i][1]-a[1])*110900
        t=max(0,min(1,(x*bx+y*by)/(bx*bx+by*by+1e-9)));d=math.hypot(x-t*bx,y-t*by)
        if d>best: best,k=d,i
    return p if False else ([a,b] if best<tol else simp(p[:k+1],tol)[:-1]+simp(p[k:],tol))
land=json.load(open('/tmp/land.json'));water=json.load(open('/tmp/water.json'))
peaks={};rivers={}
for r in regs:
    if sys.argv[1:] and r['id'] not in sys.argv[1:]: continue
    H=np.array(Image.open(R+f"public/terrain/{r['id']}-height.png").convert('RGB')).astype(int);H=H[...,0]*256+H[...,1];h,w=H.shape
    def alt(lon,lat,n=0):
        x,y=px(r,lon,lat);c,q=round(x/r['w']*(w-1)),round(y/r['h']*(h-1))
        if not(0<=c<w and 0<=q<h): return None
        return int(H[max(0,q-n):q+n+1,max(0,c-n):c+n+1].max())
    out=[];seen=set()
    for f in land:
        if f['region']!=r['id'] or f['cls'] not in('peak','volcano') or not f['name'] or len(f['points'])>1: continue
        lon,lat=f['points'][0];a=alt(lon,lat,2)
        if a is None: continue
        e=f['elev'];e=e if e and abs(e-a)<150 else a
        k=(f['name'],round(lon,2),round(lat,2))
        if k in seen: continue
        seen.add(k);out.append([f['name'],round(lat,5),round(lon,5),int(e)])
    out.sort(key=lambda p:-p[3]);peaks[r['id']]=out
    byname={}
    for f in water:
        if f['region']!=r['id'] or f['cls'] not in('river','stream') or len(f['points'])<2: continue
        pts=[p for p in f['points']]
        if f['cls']=='stream' and not f['name']: continue
        L=sum(dist(a,b) for a,b in zip(pts,pts[1:]));byname.setdefault((f['name'],f['cls']) if f['name'] else id(f),[]).append((L,pts,f['cls']))
    rv=[]
    for k,v in byname.items():
        tot=sum(x[0] for x in v);big=v[0][2]=='river'
        if not big and tot<9000: continue
        for L,p,_ in v:
            run=[]
            for q in p+[None]:
                ok=q is not None and alt(*q) is not None
                if ok: run.append(q)
                else:
                    if len(run)>1: s=simp(run,22);rv.append([2 if big else 1,[c for q in s for c in(round(q[1]*1e5),round(q[0]*1e5))]])
                    run=[]
    rivers[r['id']]=rv
    print(r['id'],len(out),out[:6],'rivers',len(rv),sum(len(x[1])//2 for x in rv), round(sum(sum(dist(a,b) for a,b in zip(q,q[1:])) for q in [[(x[1][i+1]/1e5,x[1][i]/1e5) for i in range(0,len(x[1]),2)] for x in rv])/1000),'km')
def pack(rv): # numbers as differences, so they stay short
    o=[]
    for k,c in rv:
        d=c[:2]+[c[i]-c[i-2] for i in range(2,len(c))];o.append([k]+d)
    return o
for k in peaks:
    p=R+f'public/range/{k}.json'
    try: d=json.load(open(p))
    except FileNotFoundError: d={}
    d.update(streams=pack(rivers[k]),peaks=peaks[k])
    open(p,'w').write(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
