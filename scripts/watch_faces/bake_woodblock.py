"""Bakes a hut under the tops as a Japanese-style print for the woodblock watch face, into watch-faces/woodblock/.

The tops are the real ones seen from the Masterton side, as in ridge.py. The hut is made up.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_woodblock.py <folder holding Jost[wght].ttf, and ShipporiMincho-Regular.ttf>
"""
import math

import numpy as np
from PIL import Image, ImageDraw
from art import S, arr, blur, fonts, icon, noise, pic, save, topline, xx, yy
from ridge import scene

VIEW = dict(half=11, ex=2.3, horizon=640)
far=(6500,9000,13000,19000,42000)
SNOW=None # where it starts in metres, and its colours in the light and shade by each look


def look_out():
    global hit,dist,alt,gx,gy,T
    hit,dist,alt,gx,gy=scene(**VIEW)
    T=[topline(hit,dist,f) for f in far]


LOOK={'dawn':dict(sky=[(96,120,164),(236,176,170),(252,224,190)],land=[((52,70,88),(36,46,72)),((96,104,124),(62,74,104)),((150,136,150),(102,102,134)),((198,164,164),(146,130,156)),((230,190,178),(188,154,166))],sun=((240,120,84),(240,330),70),mist=(252,224,204),hill=((56,72,66),(34,46,56)),win=(255,206,96)),
'day':dict(sky=[(30,66,112),(128,168,186),(238,226,196)],land=[((38,78,74),(24,52,60)),((74,116,104),(44,82,88)),((116,150,140),(74,112,122)),((160,182,172),(112,146,156)),((198,206,190),(158,178,180))],sun=None,mist=(240,230,204),hill=((58,88,54),(34,58,46)),win=(40,50,60)),
'dusk':dict(sky=[(56,52,104),(206,96,84),(250,192,110)],land=[((52,48,76),(34,32,58)),((92,66,96),(62,48,82)),((142,84,102),(98,64,96)),((190,110,104),(138,82,102)),((224,146,112),(184,108,104))],sun=((214,62,44),(676,300),84),mist=(250,206,150),hill=((44,46,58),(28,28,46)),win=(255,206,96)),
'night':dict(sky=[(12,20,46),(28,48,86),(66,96,128)],land=[((22,36,62),(12,22,44)),((32,52,82),(20,34,60)),((44,68,100),(28,46,76)),((56,84,116),(40,62,94)),((72,102,130),(54,80,110))],sun=((236,226,190),(330,170),60),mist=(74,100,126),hill=((20,34,46),(12,20,34)),win=(255,204,92))}
def draw(k):
    L=LOOK[k];v=np.clip(yy/400,0,1);im=np.stack([np.interp(v,[0,.45,1],[c[j] for c in L['sky']]) for j in range(3)],-1)
    # the printer's wiped shade at the very top
    b=np.clip(1-(yy+14*noise(S,S,3,120,4))/110,0,1)[...,None]*.6;im=im*(1-b)+np.array(L['sky'][0])*.55*b
    if L['sun']:
        c,(sx,sy),r=L['sun'];d=(np.hypot(xx-sx,yy-sy)<r+noise(S,S,22,22,3)*1.2)[...,None];im=np.where(d,np.array(c,float),im)
    ink=np.array((22,24,38),float)*(1 if k!='night' else .5)
    sh=blur(gx*.8-gy*.6,1.3)
    for i in range(4,-1,-1):
        on=yy>=T[i][None];lo,hi=L['land'][i];band=hit&(dist<far[i])
        shade=(sh>.05)
        c=np.where(shade[...,None],np.array(hi,float),np.array(lo,float));im=np.where(on[...,None],c,im)
        dep=(yy-T[i][None]);f=np.clip((dep-20)/(90+18*i),0,1)[...,None]*((.62 if i else .3));im=np.where(on[...,None],im*(1-f)+np.array(L['mist'],float)*f,im)
        w=(2.6-.32*i)*(1+.35*noise(1,S,1,14,i)[0]);s=np.hypot(1,np.gradient(T[i]));line=(np.abs(dep)/s<w[None])
        im=np.where(line[...,None],ink*(1-.13*i)+np.array(hi)*.13*i,im)
    if SNOW:
        up,colours=SNOW;w=(np.clip((alt-up+90*noise(S,S,14,5,77)+700*sh)/40,0,1)*hit)[...,None];cold=np.where(shade[...,None],np.array(colours[k][0],float),np.array(colours[k][1],float))
        edge=(np.abs(yy-T[4][None])/np.hypot(1,np.gradient(T[4]))<2.0)[...,None];im=np.where(edge,im,im*(1-w)+cold*w)
    # drifting bands of mist with round ends, as the old prints have
    I=pic(im);
    M=Image.new('L',(S*2,S*2));d=ImageDraw.Draw(M)
    for x0,x1,y,h in((-60,300,498,26),(120,470,526,22),(610,1000,474,24),(520,820,500,18)):d.rounded_rectangle([x0*2,y*2,x1*2,(y+h)*2],h,fill=235)
    I.paste(Image.new('RGB',(S,S),L['mist']),(0,0),M.resize((S,S),Image.LANCZOS));d=None
    # foreground hill
    K=3;big=I.resize((S*K,S*K),Image.LANCZOS);d=ImageDraw.Draw(big);P=lambda q:[(a*K,b*K) for a,b in q];ik=tuple(int(v) for v in ink)
    hx=np.arange(-10,S+20,6);hy=622-46*np.exp(-((hx-600)/230)**2)+10*np.sin(hx/70)+4*np.sin(hx/23)
    d.polygon(P(list(zip(hx,hy))+[(S+20,S+20),(-10,S+20)]),fill=L['hill'][0]);d.line(P(zip(hx,hy)),fill=ik,width=3*K+1)
    # hut
    ox,oy=560,520;q=lambda *p:P([(ox+a,oy+b) for a,b in p]);night=k!='day'
    wall,side,roof,roof2=((214,190,146),(150,120,92),(196,64,44),(150,42,36)) if k=='day' else ((150,104,92),(96,66,78),(170,50,48),(120,34,44)) if k=='dusk' else ((70,82,98),(44,54,74),(104,44,54),(76,32,46))
    lw=2*K+1
    def poly(p,c):d.polygon(p,fill=c);d.line(p+p[:1],fill=ik,width=lw,joint='curve')
    poly(q((128,-52),(139,-52),(139,-14),(128,-14)),(60,60,70))
    poly(q((0,8),(52,-30),(104,8),(104,68),(0,68)),wall);poly(q((104,8),(200,8),(200,66),(104,68)),side)
    poly(q((52,-34),(150,-34),(212,12),(110,14)),roof);poly(q((52,-34),(60,-34),(-4,14),(-14,12)),roof2)
    for a in range(70,150,14):d.line(q((a,-33),(a+59,12)),fill=roof2,width=K)
    for a in range(12,104,12):d.line(q((a,14 if 20<a<84 else 20),(a,67)),fill=side,width=K)
    poly(q((38,24),(64,24),(64,68),(38,68)),(60,40,40));
    for a in(126,162):poly(q((a,24),(a+22,24),(a+22,44),(a,44)),L['win']);d.line(q((a+11,24),(a+11,44)),fill=ik,width=K);d.line(q((a,34),(a+22,34)),fill=ik,width=K)
    # tussock and flax in cut lines
    r=np.random.default_rng(5)
    for _ in range(120):
        x=r.uniform(20,S-20);y0=np.interp(x,hx,hy)+r.uniform(4,60);
        if 540<x<790 and y0<600:continue
        n=r.integers(5,9);h=r.uniform(10,24)
        for j in range(n):
            a=(j-(n-1)/2)*.24;d.line(P([(x,y0),(x+math.sin(a)*h*.6,y0-h*.6),(x+math.sin(a)*h*1.3,y0-h*math.cos(a))]),fill=L['hill'][1] if r.random()<.7 else tuple(min(255,v+26) for v in L['hill'][0]),width=K+1)
    I=big.resize((S,S),Image.LANCZOS);a=arr(I)
    f=np.clip((yy-640)/90,0,1)[...,None];a=a*(1-f)+np.array(L['hill'][1],float)*f
    # wood grain and uneven ink
    g=np.sin((yy+18*noise(S,S,22,190,7)+30*np.exp(-((xx-250)/90)**2-((yy-200)/50)**2))/2.6)
    a*=(1+.022*g+.022*noise(S,S,1,34,8)+.018*noise(S,S,1,1,9))[...,None]
    return pic(a)


def asleep():
    """For when the wrist is down: the line of the tops, the hut in outline and its lit windows."""
    im = Image.new("RGB", (S * 2, S * 2))
    d = ImageDraw.Draw(im)
    for t, c in ((T[4], (120, 96, 84)), (T[1], (78, 70, 74))):
        d.line([(x * 2, v * 2) for x, v in enumerate(t) if v < 640], fill=c, width=4, joint="curve")
    q = lambda *p: [((560 + a) * 2, (520 + b) * 2) for a, b in p]
    d.polygon(q((-14, 12), (52, -34), (150, -34), (212, 12), (200, 66), (104, 68), (0, 68), (0, 8)), fill=(0, 0, 0))
    for p in (q((0, 8), (0, 68), (104, 68), (200, 66), (200, 12)), q((104, 14), (104, 68)), q((-14, 12), (52, -34), (150, -34), (212, 12), (110, 14), (52, -34))):
        d.line(p, fill=(150, 66, 50), width=4, joint="curve")
    for a in (126, 162):
        d.rectangle(q((a, 24), (a + 22, 44)), fill=(255, 200, 96))
    return im.resize((S, S), Image.LANCZOS)


def make():
    look_out()
    for name in LOOK:
        im = draw(name)
        save("woodblock", name, im)
        if name == "dusk":
            icon("woodblock", im, (440, 200, 900, 660))
    save("woodblock", "asleep", asleep(), False)
    fonts("woodblock", "ShipporiMincho-Regular", 79, None)


if __name__ == "__main__":
    make()
