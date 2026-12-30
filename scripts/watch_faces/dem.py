import numpy as np,io,math,urllib.request,concurrent.futures as cf,os
from PIL import Image
def xy(lat,lon,z):
    n=256*2**z;s=math.sin(math.radians(lat));return (lon+180)/360*n,(0.5-math.log((1+s)/(1-s))/(4*math.pi))*n
def grid(la0,la1,lo0,lo1,z):
    x0,y0=xy(la0,lo0,z);x1,y1=xy(la1,lo1,z);tx0,ty0,tx1,ty1=int(x0//256),int(y0//256),int(x1//256),int(y1//256)
    big=np.zeros(((ty1-ty0+1)*256,(tx1-tx0+1)*256),np.float32)
    def g(t):
        x,y=t
        a=np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",timeout=60).read())).convert('RGB')).astype(np.float32)
        return a[...,0]*256+a[...,1]+a[...,2]/256-32768
    J=[(x,y) for x in range(tx0,tx1+1) for y in range(ty0,ty1+1)]
    with cf.ThreadPoolExecutor(16) as ex:
        for (x,y),a in zip(J,ex.map(g,J)): big[(y-ty0)*256:(y-ty0+1)*256,(x-tx0)*256:(x-tx0+1)*256]=a
    return big,tx0*256,ty0*256
if __name__=='__main__':
    for n,b,z in (('far',(-40.5,-41.15,175.05,175.85),12),('holds',(-40.80,-40.93,175.35,175.52),14)):
        a,x,y=grid(*b,z);np.savez(n+'.npz',a=a,x=x,y=y,z=z);print(n,a.shape,a.min(),a.max())
