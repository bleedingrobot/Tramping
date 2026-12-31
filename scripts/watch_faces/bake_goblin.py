"""Bakes twisted, mossy beech trees for the goblin forest watch face, into watch-faces/goblin/. The trees are made up.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_goblin.py <folder holding Jost[wght].ttf>
"""
import math

import numpy as np
from PIL import Image, ImageDraw
from art import S, blur, fbm, fonts, icon, noise, pic, save, xx, yy

def limb(d,x,y,a,w,l,r,out,depth=0,K=2):
    """A twisting limb that sheds others as it thins."""
    n=int(l/7);turn=r.normal(0,.012);
    for i in range(n):
        turn+=r.normal(0,.016);turn*=.95;a+=turn;a+=(-math.pi/2-a)*.012 if depth==0 else (.004 if math.cos(a)>0 else -.004)
        x2,y2=x+math.cos(a)*7,y+math.sin(a)*7;w2=w*(1-.55*i/n) if depth else w*(1-.42*i/n);kn=1+.10*math.sin(i*.9+x)
        d.line([(x*K,y*K),(x2*K,y2*K)],fill=255,width=max(1,int(w2*kn*K)));q=w2*kn/2;d.ellipse([(x2-q)*K,(y2-q)*K,(x2+q)*K,(y2+q)*K],fill=255);out.append((x2,y2,a,w2,depth))
        x,y=x2,y2
        if depth<4 and w2>2.4 and i>(n*.34 if depth==0 else 3) and r.random()<(.085 if depth==0 else .10):
            s=r.choice((-1,1));limb(d,x,y,a+s*r.uniform(.5,1.15),w2*r.uniform(.42,.68),l*r.uniform(.34,.6),r,out,depth+1,K)
def layer(seed,trees,w0,ground,leaf,K=2):
    r=np.random.default_rng(seed);m=Image.new('L',(S*K,S*K));d=ImageDraw.Draw(m);out=[]
    gx=np.arange(0,S+8,8);gy=ground+10*np.sin(gx/70+seed)+6*np.sin(gx/27+seed*2)+r.normal(0,1.5,len(gx));d.polygon([(a*K,b*K) for a,b in zip(gx,gy)]+[(S*K,S*K),(0,S*K)],fill=255)
    for x,lean,s in trees:
        y=np.interp(x,gx,gy)+12;w=w0*s
        for q in range(5):# roots
            aa=math.pi/2+(q-2)*.62;d.line([(x*K,(y-24*s)*K),((x+math.cos(aa)*w*1.0)*K,(y-4)*K),((x+math.cos(aa)*w*2.1)*K,(y+16)*K)],fill=255,width=int(w*.42*K),joint='curve')
        limb(d,x,y,-math.pi/2+lean,w,ground*1.02*r.uniform(.9,1.1),r,out)
    # small leaves in flat sprays
    for x,y,a,w,dep in out:
        if w<w0*.24 and r.random()<leaf:
            for _ in range(9):
                u,v=x+r.normal(0,17),y+r.normal(0,8);q=r.uniform(1.2,3.1);d.ellipse([(u-q*1.4)*K,(v-q)*K,(u+q*1.4)*K,(v+q)*K],fill=255)
    return np.asarray(m.resize((S,S),Image.LANCZOS)).astype(float)/255,out
L=[layer(11,[(90,.05,1),(210,-.1,.8),(330,.1,.7),(430,-.05,.9),(560,.08,.8),(650,-.08,1),(760,.05,.7),(860,-.1,.9)],15,600,.30),
   layer(23,[(150,.12,1),(300,-.14,.7),(620,.12,.8),(800,-.12,1.05)],30,640,.34),
   layer(38,[(66,.20,1.15),(866,-.22,1.1)],62,700,.42)]
LOOK={'dawn':dict(sky=[(255,226,214),(166,150,166)],c=[(150,132,140),(78,78,82),(26,30,32)],moss=[(176,176,126),(130,146,80),(96,118,48)],ray=(255,226,206)),
'day':dict(sky=[(236,240,190),(150,176,112)],c=[(134,160,104),(66,92,56),(20,32,22)],moss=[(176,198,96),(132,166,52),(104,140,36)],ray=(255,250,200)),
'dusk':dict(sky=[(255,226,150),(196,130,66)],c=[(176,122,66),(94,66,40),(30,24,18)],moss=[(214,176,80),(160,142,46),(110,112,30)],ray=(255,220,140)),
'night':dict(sky=[(34,66,84),(12,26,40)],c=[(18,42,54),(10,24,34),(3,8,13)],moss=[(30,64,66),(20,50,48),(12,34,32)],ray=None)}
def worms():
    """Glow-worms along the branches, each with its thread."""
    r=np.random.default_rng(6);g=np.zeros((S,S));I=Image.new('L',(S*2,S*2));dd=ImageDraw.Draw(I);P=[p for i in(1,2) for p in L[i][1] if p[4]>=1 and 90<p[0]<850 and 70<p[1]<560]+[(r.uniform(120,810),r.uniform(560,650),0,0,1) for _ in range(40)]
    th=Image.new('L',(S*2,S*2));dt=ImageDraw.Draw(th)
    for j in r.choice(len(P),min(len(P),150),replace=False):
        x,y=P[j][:2];l=r.uniform(6,44) if y<560 else 0;q=r.uniform(1.4,3.4);dd.ellipse([(x-q)*2,(y+l-q)*2,(x+q)*2,(y+l+q)*2],fill=255);
        for n in range(int(l/7)):dt.ellipse([(x-.8)*2,(y+n*7)*2,(x+.8)*2,(y+n*7+1.6)*2],fill=150)
    g=np.asarray(I.resize((S,S),Image.LANCZOS)).astype(float)/255;th=np.asarray(th.resize((S,S),Image.LANCZOS)).astype(float)/255
    return (g*1.0)[...,None]*np.array((190,255,240))+(blur(g,5)*4.4)[...,None]*np.array((50,200,220))+(blur(g,22)*9)[...,None]*np.array((10,90,120))+th[...,None]*np.array((60,130,140))

def draw(k):
    Q=LOOK[k];d=np.hypot((xx-466)*.8,yy-330);v=np.clip(d/470,0,1)[...,None];a=np.array(Q['sky'][0],float)*(1-v)+np.array(Q['sky'][1])*v;a*=(1+.06*fbm(3,40,40))[...,None]
    for i,(m,pts) in enumerate(L):
        mo=np.clip((m-np.roll(m,(5+3*i),0))*1.0,0,1);up=blur(np.clip(m-np.roll(m,(4,10,16)[i],0),0,1),.8)  # upper edges, where moss sits
        tx=1+.16*noise(S,S,14,3,20+i)+.12*noise(S,S,2,2,30+i);c=np.array(Q['c'][i],float)*tx[...,None]
        gr=np.clip((yy-(600,640,700)[i])/60,0,1)*(.75+.35*fbm(40+i,26,14));f=np.clip(up*1.0+gr*(.85,.8,.55)[i]+np.clip(noise(S,S,16,7,50+i)*.35-.12,0,.5),0,1)*(.8+.3*noise(S,S,1.5,1.5,60+i)).clip(.25,1.3);f=f.clip(0,.95)[...,None]
        c=c*(1-f)+np.array(Q['moss'][i],float)*f*(1+.18*noise(S,S,1.3,1.3,70+i))[...,None];a=a*(1-m[...,None])+c*m[...,None]
        if i<2:
            h=(.20,.10)[i]*np.exp(-((yy-590)/110)**2)[...,None];a=a*(1-h)+np.array(Q['sky'][0],float)*h
            if Q['ray']:
                an=np.arctan2(xx-700,yy+190);R=np.clip(blur(np.interp(an,np.linspace(-1.2,1.2,400),blur(np.random.default_rng(4).standard_normal(400),3.5)*3.4),1),0,1)*np.clip(1-yy/760,0,1)*np.exp(-((an+.30)/.42)**2);a=a+R[...,None]*np.array(Q['ray'])*(.26,.20)[i]
    if k=='night':a+=worms()
    f=np.clip((yy-640)/130,0,1)[...,None]*.66;a*=1-f;a*=1-.45*np.clip((np.hypot(xx-466,yy-466)-300)/166,0,1)[...,None]**2
    return pic(a)


if __name__ == "__main__":
    for name in LOOK:
        im = draw(name)
        save("goblin", name, im)
        if name == "day":
            icon("goblin", im, (120, 130, 660, 670))
    save("goblin", "asleep", pic(worms() * .8 * (yy < 620)[..., None]), False)  # wrist down, only the glow-worms are lit
    fonts("goblin", size=85)
