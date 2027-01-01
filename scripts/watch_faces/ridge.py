"""Draws the Tararua skyline as seen from the Masterton side, with an orange hut in front, at any time of day.

Every point on the hills is found by looking out from there across the real height data, so the peaks are the real ones,
drawn 2.35 times taller. Heights: Terrain Tiles on AWS (Mapzen; NZ data from LINZ).
"""
import numpy as np,math
from PIL import Image,ImageDraw,ImageFilter
from dem import xy,grid
from scipy.ndimage import map_coordinates as mc,gaussian_filter as gf
S=932
Z=12
A,X,Y=grid(-40.5,-41.15,175.05,175.85,Z)
rng=np.random.default_rng(4)
def noise(h,w,sy,sx,seed=0):
    n=gf(np.random.default_rng(seed).standard_normal((h,w)),(sy,sx),mode='wrap');return (n-n.mean())/n.std()
LAT,LON=-40.95,175.66
SNOW=None # metres up where the snow starts, or None for bare tops
def stand(lat,lon):
    """Look from somewhere else."""
    global LAT,LON
    LAT,LON=lat,lon
def scene(c=299,half=13.5,ex=2.35,horizon=690,d0=2500):
    px,py=xy(LAT,LON,Z);res=156543.034*math.cos(math.radians(LAT))/2**Z
    az=np.radians(np.linspace(c-half,c+half,S));h0=mc(A,[[py-Y],[px-X]],order=1)[0]+60
    d=np.arange(d0,42000,14.)
    xx=px-X+np.outer(np.sin(az),d)/res;yy=py-Y-np.outer(np.cos(az),d)/res
    h=mc(A,[yy,xx],order=1,cval=0)
    ang=(h-h0-d**2*0.87/(2*6371000))/d
    cm=np.maximum.accumulate(ang,1)
    pxrad=2*math.radians(half)/S
    thr=(horizon-np.arange(S))*pxrad/ex
    idx=np.stack([np.searchsorted(cm[i],thr) for i in range(S)],1)  # y,x
    hit=idx<len(d);ii=np.minimum(idx,len(d)-1);cols=np.arange(S)[None,:]
    dist=d[ii];alt=h[cols,ii]
    As=gf(A,0.6);gy,gx=np.gradient(As,res)
    gxh=mc(gx,[yy[cols,ii],xx[cols,ii]],order=1);gyh=mc(gy,[yy[cols,ii],xx[cols,ii]],order=1)
    return hit,dist,alt,gxh,gyh
C=lambda *a:np.array(a,float)
SC={
 'night':dict(sky=[(0,C(5,8,20)),(.45,C(12,20,44)),(.72,C(30,44,78))],sun=(60,35),light=C(70,90,140)*.55,amb=C(16,22,42),haze=C(26,38,68),hz=.75,stars=1,fg=C(6,9,14)),
 'dawn':dict(sky=[(0,C(38,52,98)),(.3,C(104,96,146)),(.52,C(222,140,132)),(.72,C(255,196,142))],sun=(100,9),light=C(255,140,92)*1.25,amb=C(62,50,92),haze=C(196,130,140),hz=.42,stars=0,fg=C(34,24,30)),
 'day':dict(sky=[(0,C(24,88,160)),(.4,C(78,150,206)),(.72,C(188,220,232))],sun=(40,42),light=C(255,246,222)*1.05,amb=C(84,108,140),haze=C(158,192,214),hz=.55,stars=0,fg=C(40,48,24)),
 'dusk':dict(sky=[(0,C(24,28,66)),(.3,C(92,56,104)),(.5,C(214,92,78)),(.66,C(255,158,70)),(.76,C(255,208,120))],sun=(285,3),light=C(255,150,80)*.5,amb=C(44,34,62),haze=C(226,116,78),hz=.62,stars=0,fg=C(18,12,18)),
}
def paint(G,s):
    hit,dist,alt,gx,gy=G
    ys=np.arange(S)/S;P=[p for p,_ in s['sky']]
    sky=np.stack([np.interp(ys,P,[c[k] for _,c in s['sky']]) for k in range(3)],-1)
    img=np.repeat(sky[:,None],S,1)
    if s['stars']:
        r=np.random.default_rng(11);xg,yg=np.meshgrid(np.arange(S),np.arange(S))
        # Milky Way
        t=(xg*.75+yg*.65-560)/120+noise(S,S,60,60,5)*.25;mw=np.exp(-t**2)*(.7+.16*noise(S,S,30,30,6)+.07*noise(S,S,8,8,7)).clip(0,2)
        img+=mw[...,None]*C(26,29,46)
        for _ in range(620):
            x,y=r.integers(2,S-3),r.integers(2,int(S*.66));b=r.power(.28)*255*(.4+.6*r.random())
            img[y:y+2,x:x+2]+=b*C(.92,.96,1.)
    n=np.stack([-gx*1.3,-gy*1.3,np.ones_like(gx)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
    a,e=map(math.radians,s['sun']);L=C(math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e))
    lam=np.clip((n*L).sum(-1),0,1)
    k=np.clip((alt-1050+noise(S,S,5,7,3)*55)/170,0,1)[...,None]
    f=np.clip((330-alt)/90,0,1)[...,None]
    alb=C(.20,.29,.17)*(1-k)+C(.66,.56,.34)*k;alb=alb*(1-f)+C(.42,.50,.26)*f
    if SNOW:
        rock=np.clip((alt-SNOW+250)/200,0,1)[...,None];alb=alb*(1-rock)+C(.42,.38,.36)*rock
        snow=np.clip((alt-SNOW+noise(S,S,6,6,31)*110-260*np.hypot(gx,gy))/160,0,1)[...,None];alb=alb*(1-snow)+C(.96,.97,1.)*snow
    alb=alb*(1+noise(S,S,2,2,9)*.07)[...,None]
    land=alb*(s['light']*lam[...,None]*1.15+s['amb']*(.65+.35*n[...,2:]))*1.25
    hz=(1-np.exp(-(dist-2500)/15000))[...,None]*s['hz']*1.25
    low=np.clip((560-alt)/600,0,1)[...,None]*.45*s['hz']
    hz=np.clip(hz+low,0,.93);land=land*(1-hz)+s['haze']*hz
    m=gf(hit.astype(float),.8)[...,None]
    img=img*(1-m)+land*m
    return img.clip(0,255)
def fore(img,s,lit):
    """near spur, tussock and a hut"""
    im=Image.fromarray(img.astype(np.uint8)).resize((S*2,S*2),Image.LANCZOS);d=ImageDraw.Draw(im);W=S*2
    fg=s['fg'];x=np.arange(W);nx=noise(1,W,0,60,2)[0]
    y=1330+90*np.exp(-((x-250)/420)**2)*-1.1+np.where(x>900,(x-900)*.02,0)-60*np.exp(-((x-1480)/330)**2)+nx*5+ (900-np.minimum(x,900))*.02
    d.polygon([(0,W)]+list(zip(x.tolist(),y.tolist()))+[(W,W)],fill=tuple(fg.astype(int).tolist()))
    r=np.random.default_rng(3);hi=(fg*1.0+s['light']*.11+s['amb']*.13)
    for i in range(9000):
        t=r.random()**1.7;xx=int(r.random()*W);yy=y[min(xx,W-1)]+t*560+2
        l=(9+t*42)*(.6+.8*r.random());dx=(r.random()-.42)*l*.9
        c=fg*.75+(hi-fg*.75)*r.random()*(1-t*.75)
        d.line([(xx,yy),(xx+dx,yy-l)],fill=tuple(int(v) for v in c.clip(0,255)),width=2+int(t*3))
    # hut
    hx,hy,w,h,dp=1310,1300,210,92,74
    k=lambda c,f:tuple(int(min(255,v*f)) for v in c)
    f={'night':.30,'dawn':.92,'day':1.,'dusk':.5}[s['n']]
    wall,side,roof=(226,92,32),(168,62,22),(150,54,24)
    tint=lambda c,g=1.:tuple(int(v) for v in (C(*c)*f*g*(.75+.25*s['light']/max(s['light'].max(),1))).clip(0,255))
    d.polygon([(hx,hy),(hx+w,hy),(hx+w,hy-h),(hx,hy-h)],fill=tint(wall))
    d.polygon([(hx,hy),(hx-dp,hy-10),(hx-dp,hy-h-6),(hx-dp/2,hy-h-56),(hx,hy-h)],fill=tint(side))
    d.polygon([(hx+8+w,hy-h+8),(hx+w-dp/2+6,hy-h-60),(hx-dp/2-4,hy-h-60),(hx+4,hy-h+8)],fill=tint((196,196,188),.72))
    for q in range(1,12):
        xx=hx+w*q/12;d.line([(xx+6,hy-h+6),(xx-dp/2+2,hy-h-58)],fill=tint((160,160,155),.7),width=2)
    d.polygon([(hx-dp-6,hy-h),(hx-dp/2-4,hy-h-62),(hx-dp/2+4,hy-h-60),(hx+6,hy-h+8),(hx-2,hy-h+8),(hx-dp/2,hy-h-46),(hx-dp,hy-h+4)],fill=tint((120,120,115),.6))
    d.rectangle([hx+150,hy-h-104,hx+164,hy-h-30],fill=tint((90,90,90),.7));d.rectangle([hx+145,hy-h-112,hx+169,hy-h-102],fill=tint((70,70,70),.7))
    win=(255,206,110) if lit else tint((70,92,104),1)
    d.rectangle([hx+100,hy-66,hx+142,hy-32],fill=win);d.rectangle([hx+154,hy-66,hx+196,hy-32],fill=win)
    for a in (121,175): d.line([(hx+a,hy-66),(hx+a,hy-32)],fill=tint(wall,.5),width=3)
    d.rectangle([hx+28,hy-72,hx+66,hy],fill=tint((92,40,20)))
    for i in range(260):
        xx=hx-dp-20+r.random()*(w+dp+50);l=10+r.random()*22;c=fg*.6+(hi-fg*.6)*r.random()*.8
        d.line([(xx,hy+10),(xx+(r.random()-.4)*12,hy+6-l)],fill=tuple(int(v) for v in c.clip(0,255)),width=3)
    a=np.asarray(im).astype(float)
    if lit:
        g=Image.new('L',(W//4,W//4));gd=ImageDraw.Draw(g);gd.rectangle([(hx+95)/4,(hy-70)/4,(hx+200)/4,(hy-28)/4],fill=255)
        g=np.asarray(g.filter(ImageFilter.GaussianBlur(16)).resize((W,W))).astype(float)/255
        a+=g[...,None]*C(255,150,50)*1.1
    # calm the bottom so numbers read
    v=np.clip((np.arange(W)-1400)/260,0,1)[:,None,None];a=a*(1-v*.55)
    im=Image.fromarray(a.clip(0,255).astype(np.uint8))
    return im.resize((S,S),Image.LANCZOS)
