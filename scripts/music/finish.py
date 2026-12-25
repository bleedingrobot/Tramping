"""Cut, level and save the picked takes: finish.py OUTDIR. picks.json {name: {seed, start}} overrides the measured best."""
import json,os,re,subprocess,sys
from concurrent.futures import ThreadPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__));OUT=sys.argv[1];LEN=56;R=json.load(open(HERE+"/report.json"))
P=json.load(open(HERE+"/picks.json")) if os.path.exists(HERE+"/picks.json") else {}
def lufs(f,af="anull"):
    x=subprocess.run(["ffmpeg","-hide_banner","-nostats","-i",f,"-af",af+",ebur128=peak=true","-f","null","-"],capture_output=True,text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS",x)[-1]),float(re.findall(r"Peak:\s+(-?[\d.]+)",x)[-1])
def one(n):
    c=[r for r in R if r["name"]==n];r={**(next(x for x in c if x["seed"]==P[n]["seed"]) if n in P else c[0]),**P.get(n,{})}
    raw=f"{HERE}/raw/{n}-{r['seed']}.flac";cut=f"atrim={r['start']}:{r['start']+LEN},asetpts=PTS-STARTPTS";g=-16-lufs(raw,cut)[0];out=f"{OUT}/{n}.mp3"
    for _ in range(2):
        subprocess.run(["ffmpeg","-v","error","-y","-i",raw,"-af",f"{cut},volume={g:.2f}dB,alimiter=limit=0.8:level=0,afade=t=in:d=0.03,afade=t=out:st={LEN-.4}:d=0.4","-ar","44100","-c:a","libmp3lame","-b:a","112k","-map_metadata","-1",out],check=True)
        i,p=lufs(out);g+=-16-i
    return f"{n} seed {r['seed']} from {r['start']} s, {i} LUFS, peak {p} dB, {os.path.getsize(out)//1024} KB"
print(*ThreadPoolExecutor(8).map(one,dict.fromkeys(r["name"] for r in R)),sep="\n")
