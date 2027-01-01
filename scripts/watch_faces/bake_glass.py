"""Bakes peaks and a sun in coloured glass and lead for the stained glass watch face, into watch-faces/glass/.

The peaks are made up: the real skyline is too level to make a good window.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_glass.py <folder holding Jost[wght].ttf>
"""
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt

from art import S, arr, blur, fonts, icon, noise, pic, save, xx, yy

LOOKS={'dawn':dict(at=(290,230),sky=[(255,216,150),(255,176,140),(244,132,150),(150,110,190),(70,80,170)],sun=(255,240,190),snow=(255,224,214),m=[(36,96,110),(70,84,160),(170,92,150)],hill=[(90,140,120),(48,96,110)],low=[(60,90,130),(56,60,120),(110,80,140)]),
'day':dict(at=(690,190),sky=[(255,206,90),(250,222,130),(120,196,226),(40,130,206),(20,76,168)],sun=(255,190,40),snow=(226,240,246),m=[(20,110,84),(28,104,150),(86,84,170)],hill=[(40,140,70),(18,104,74)],low=[(18,120,140),(16,84,130),(24,140,130)]),
'dusk':dict(at=(290,260),sky=[(255,190,70),(255,138,50),(236,70,60),(172,40,96),(84,28,110)],sun=(255,232,130),snow=(255,190,130),m=[(38,30,92),(96,30,110),(170,40,84)],hill=[(110,40,96),(62,30,86)],low=[(56,30,90),(28,36,100),(98,34,84)]),
'night':dict(at=(680,170),sky=[(120,160,220),(60,100,190),(34,62,150),(24,38,110),(16,22,76)],sun=(250,246,220),snow=(170,200,240),m=[(10,58,76),(18,50,110),(40,50,130)],hill=[(14,84,92),(10,56,78)],low=[(12,48,90),(16,36,86),(10,62,86)])}
PEAKS=[((214,300),-70,470,600,.42,2),((726,286),470,1010,600,.42,2),((470,206),130,800,610,.40,1),((60,420),-160,290,620,.30,0),((880,410),660,1080,620,.30,0)]
def draw(k):
    L=LOOKS[k];lab=np.zeros((S,S),int);sx,sy=L['at'];R=np.hypot(xx-sx,yy-sy);A=np.arctan2(yy-sy,xx-sx);r=np.random.default_rng(3)
    rings=[86,170,268,392,2000];ring=np.digitize(R,rings);col=np.zeros((S,S,3))
    n=[1,11,16,22,26];lab=ring*1000
    for i in range(1,5):
        m=ring==i;c=np.floor((A/(2*np.pi)+.5)*n[i]+i*.37).astype(int)%n[i];lab[m]=(ring*1000+c)[m]
    base={}
    for v in np.unique(lab):
        i=v//1000;c=np.array(L['sun'] if i==0 else L['sky'][min(i-1,4)],float);
        if i:o=np.array(L['sky'][min(i,4)],float);c=c*(1-(q:=r.random()*.5))+o*q
        col[lab==v]=c*(1+r.normal(0,.09))
    off=10000
    def fill(pts,v,c,j=.07):
        im=Image.new('1',(S,S));ImageDraw.Draw(im).polygon([tuple(p) for p in pts],fill=1);m=np.asarray(im);lab[m]=v;col[m]=np.array(c,float)*(1+r.normal(0,j))
    lerp=lambda a,b,u:(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u)
    # peaks from back to front: top, the two feet, how far down the snow comes, colour. Lit from the left.
    for (ax,ay),lx,rx,by,sn,ci in PEAKS:
        A=(ax,ay);c=np.array(L['m'][ci],float);snow=np.array(L['snow'],float);w=rx-lx
        l1=lerp(A,(lx,by),.46);l1=(l1[0]+w*.035,l1[1]-6);r1=lerp(A,(rx,by),.42);r1=(r1[0]-w*.03,r1[1]-8)   # shoulders
        m1=(ax+w*.035,ay+(by-ay)*.30);m2=(ax-w*.02,ay+(by-ay)*.60);m3=(ax+w*.05,by)                         # the ridge towards us
        sl=lerp(A,l1,sn);sr=lerp(A,r1,sn+.08);sm=lerp(A,m1,min(1,sn+.5));ql=((sl[0]+sm[0])/2,(sl[1]+sm[1])/2-(by-ay)*.07);qr=((sm[0]+sr[0])/2,(sm[1]+sr[1])/2-(by-ay)*.05)
        bl=(lx+(m3[0]-lx)*.52,by);br=(m3[0]+(rx-m3[0])*.5,by)
        e0=off;fill([A,l1,(lx,by),m3,m2,m1],e0,c)
        fill([l1,(lx,by),bl],e0+1,c*1.02);fill([l1,bl,m2],e0+2,c*1.42);fill([bl,m3,m2],e0+3,c*1.14);fill([A,l1,m2,m1],e0+4,c*1.62)
        fill([A,r1,br,m2,m1],e0+5,c*.62);fill([r1,(rx,by),br],e0+6,c*.82);fill([m2,br,m3],e0+7,c*.74)
        fill([A,sl,ql,sm],e0+8,snow,.03);fill([A,sm,qr,sr],e0+9,snow*.66,.03);off+=20
    # long hills in front, each a sweep of a few panes
    for i,(y0,am,ph,n) in enumerate(((520,34,1.9,6),(566,30,4.6,5))):
        top=y0+am*np.sin(xx/170+ph);m=yy>top;c=np.floor((xx-150*(yy-top)/120*(1 if i else -1))/(S/n)).astype(int)+20
        for v in np.unique(c[m]):q=m&(c==v);lab[q]=off+v;col[q]=np.array(L['hill'][i],float)*(1+r.normal(0,.14))
        off+=60
    # the lower part is one calm pane field for the time
    low=yy>610+10*np.sin(xx/90);l=20000+(np.floor((xx-466)/210+.5).astype(int)+5)*(yy>842)+10*(yy>842)
    for v in np.unique(l[low]):m=low&(l==v);col[m]=np.array(L['low'][v%3],float)*(.36 if v==20000 else .8);lab[m]=v
    e=np.zeros((S,S),bool);e[:-1]|=lab[1:]!=lab[:-1];e[:,:-1]|=lab[:,1:]!=lab[:,:-1];e|=np.abs(np.hypot(xx-466,yy-466)-452)<1
    D=edt(~e);lead=np.clip(5.6-D,0,1)[...,None]
    tex=1+.10*noise(S,S,7,7,1)+.06*noise(S,S,2,16,2)+.05*noise(S,S,30,30,3);glow=(.62+.5*np.clip(D/34,0,1)**.7)
    light=1+.22*np.exp(-(R/260)**2);a=col*(tex*glow*light)[...,None]*.98
    a+=np.clip(noise(S,S,1.2,1.2,5)-3,0,1)[...,None]*60 # seeds in the glass
    b=np.stack([blur(a[...,j],16) for j in range(3)],-1);a=a*.84+b*.2
    ht=np.clip(1-np.abs(D-0)/5.6,0,1);gyv,gxv=np.gradient(blur(ht,1));sp=np.clip((-gyv-gxv)*2.2,0,1)[...,None]
    a=a*(1-lead)+lead*(np.array((17,18,22.))+sp*70)
    a*=np.clip((466-np.hypot(xx-466,yy-466))/3,0,1)[...,None]
    return pic(a),e


def make():
    for name in LOOKS:
        im, lead = draw(name)
        save("glass", name, im)
        if name == "dusk":
            icon("glass", im, (90, 60, 640, 610))
            # wrist down, the lead lines alone are lit, in the colours of the glass beside them
            line = blur(lead * 1., .8) * 1.5 * (yy < 612) * (np.hypot(xx - 466, yy - 466) < 446)
            dim = np.stack([blur(arr(im)[..., k], 9) for k in range(3)], -1) * 1.1
            save("glass", "asleep", pic(dim * line.clip(0, 1)[..., None]), False)
    fonts("glass", size=85, weight=400)


if __name__ == "__main__":
    make()
