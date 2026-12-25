"""Queue ACE-Step takes in ComfyUI; raw flacs land in raw/. make.py [names] [seeds]"""
import json, os, sys, time, urllib.parse, urllib.request
C="http://127.0.0.1:8188"; HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.path.join(HERE,"raw")
END="instrumental, no vocals, no singing, professional mix, wide stereo, high quality, cinematic travel film music"
JOBS=dict(l.split(": ",1) for l in """mist: ambient, slow warm evolving synth pads, soft felt piano notes, long reverb, misty mountain valley at dawn, peaceful, weightless, no drums, 60 bpm
tarn: relaxing neoclassical, gentle solo piano with soft strings, still alpine lake, tender, hopeful, slow, no drums, 66 bpm
stars: space ambient, deep analog synth drones, slow shimmering arpeggio, night sky, wonder, dreamy, no drums, 70 bpm
billy: lofi hip hop, dusty drums, warm electric piano chords, mellow bass, vinyl crackle, cosy rainy hut, chill, 78 bpm
fireside: indie folk, fingerpicked acoustic guitar, soft banjo, light stomps, warm upright bass, campfire, uplifting and easygoing, 92 bpm
river: roots dub reggae, huge deep bassline, offbeat guitar skank, tape echo, spring reverb, melodica, steppers drums, heavy sub bass, 140 bpm
swingbridge: dubstep, heavy wobble bass, half-time drums, massive sub bass, dark synth stabs, big drop, energetic, 140 bpm
ridge: driving techno, pounding four on the floor kick, hypnotic synth sequence, rolling bass, crisp hi-hats, peak time, energetic, 132 bpm
scree: liquid drum and bass, fast breakbeat, rolling reese bass, lush pads, energetic, uplifting, 174 bpm
summit: melodic house, euphoric synth lead, four on the floor kick, sidechained chords, soaring, triumphant, energetic, 124 bpm""".splitlines())
def graph(n,seed): return {
 "1":{"class_type":"CheckpointLoaderSimple","inputs":{"ckpt_name":"ace_step_v1_3.5b.safetensors"}},
 "2":{"class_type":"ModelSamplingSD3","inputs":{"model":["1",0],"shift":5.0}},
 "3":{"class_type":"TextEncodeAceStepAudio","inputs":{"clip":["1",1],"tags":f"{JOBS[n]}, {END}","lyrics":"[instrumental]","lyrics_strength":0.99}},
 "4":{"class_type":"ConditioningZeroOut","inputs":{"conditioning":["3",0]}},
 "5":{"class_type":"EmptyAceStepLatentAudio","inputs":{"seconds":100.0,"batch_size":1}},
 "6":{"class_type":"KSampler","inputs":{"model":["2",0],"positive":["3",0],"negative":["4",0],"latent_image":["5",0],"seed":seed,"steps":60,"cfg":5.0,"sampler_name":"euler","scheduler":"simple","denoise":1.0}},
 "7":{"class_type":"VAEDecodeAudio","inputs":{"samples":["6",0],"vae":["1",2]}},
 "8":{"class_type":"SaveAudio","inputs":{"audio":["7",0],"filename_prefix":f"tramping/{n}-{seed}"}}}
get=lambda u: urllib.request.urlopen(u,timeout=60).read()
names=[a for a in sys.argv[1:] if not a.isdigit()] or list(JOBS); seeds=[int(a) for a in sys.argv[1:] if a.isdigit()] or [5101,5102,5103,5104]
pend={}
for s in seeds:
  for n in names:
    if os.path.exists(f"{RAW}/{n}-{s}.flac"): continue
    r=json.loads(get(urllib.request.Request(C+"/prompt",json.dumps({"prompt":graph(n,s)}).encode(),{"Content-Type":"application/json"}))); pend[r["prompt_id"]]=(n,s)
print("queued",len(pend),flush=True); t0=time.time()
while pend and time.time()-t0<3000:
  time.sleep(4)
  for pid in list(pend):
    try: h=json.loads(get(f"{C}/history/{pid}"))
    except OSError as e: print("retry",e,flush=True); break
    if pid not in h: continue
    n,s=pend.pop(pid); fs=[a for o in h[pid].get("outputs",{}).values() for a in o.get("audio",[])]
    if not fs: print("FAILED",n,s,str(h[pid].get("status"))[:400],flush=True); continue
    q=urllib.parse.urlencode({k:fs[0][k] for k in("filename","subfolder","type")})
    open(f"{RAW}/{n}-{s}.flac","wb").write(get(f"{C}/view?{q}")); print("done",n,s,flush=True)
print("END, left",len(pend))
