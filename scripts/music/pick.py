"""Measure takes and find the best 56 s of each: pick.py -> report.json. Quick: ~1 s a take, in parallel."""
import os; os.environ["OPENBLAS_NUM_THREADS"]="1"
import glob,json,subprocess,sys,numpy as np
from concurrent.futures import ProcessPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__)); SR=22050;H=512;N=2048;fps=SR/H;LEN=56.0
EASY={"mist","tarn","stars","billy","fireside"}; NODRUM={"mist","tarn","stars"}
def go(f):
    n,s=os.path.basename(f)[:-5].rsplit("-",1)
    m=np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout,np.float32)
    P=np.array([abs(np.fft.rfft(np.hanning(N)*m[i:i+N]))**2 for i in range(0,len(m)-N,H)]);fr=np.fft.rfftfreq(N,1/SR)
    L=10*np.log10(P+1e-4);o=np.r_[0,np.maximum(L[1:,3:700]-L[:-1,3:700],0).mean(1)];o=o-np.convolve(o,np.ones(43)/43,"same")
    lag=np.arange(int(fps*60/185),int(fps*60/58)+1);d=(o*o).mean();ac=np.array([(o[:-l]*o[l:]).mean()/d for l in lag]);k=ac.argmax()
    sec=int(fps);E=np.array([10*np.log10((m[i*SR:(i+1)*SR]**2).mean()+1e-9) for i in range(len(m)//SR)])
    med=np.median(E);best=None
    for a in range(0,int(len(E)-LEN)):
        w=E[a:a+int(LEN)];first=w[:15].mean()-med
        sc=-w.std()-.5*max(0,med-6-w.min())+(first*(.3 if n in EASY else 1.0) if first<0 else 0)-.01*a
        if best is None or sc>best[0]: best=(sc,a)
    a=best[1];t=np.arange(len(o))/fps
    if n not in NODRUM: # begin on the strongest hit within half a second, a hair early
        q=np.where((t>=max(0,a-.5))&(t<a+.5))[0];a=max(0,float(t[q[o[q].argmax()]])+N/2/SR-.05)
    w=E[int(a):int(a)+int(LEN)];Q=P[int(a*fps):int((a+LEN)*fps)].sum(0);T=Q.sum()
    b=lambda x,y:round(float(100*Q[(fr>=x)&(fr<y)].sum()/T),1)
    return dict(name=n,seed=int(s),start=round(a,3),score=round(float(best[0]),2),lvl_std=round(float(w.std()),2),first5=round(float(w[:5].mean()-med),1),dip=round(float(w.min()-med),1),bpm=int(round(60*fps/lag[k])),beat=round(float(ac[k]),2),sub=b(20,90),bass=b(90,250),mid=b(250,2000),high=b(2000,11000),clip=round(float((abs(m)>.99).mean()*100),3))
if __name__=="__main__":
    with ProcessPoolExecutor(8) as ex: R=sorted(ex.map(go,glob.glob(HERE+"/raw/*.flac")),key=lambda r:(r["name"],-r["score"]))
    json.dump(R,open(HERE+"/report.json","w"),indent=1)
    for r in R: print(*[f"{k}={v}" if k not in("name","seed") else v for k,v in r.items()])
