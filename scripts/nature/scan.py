# Peaks, rivers and streams from Overture Maps (OpenStreetMap data, ODbL 1.0). Run scan.py land, scan.py water, then bake.py. Needs pyarrow.
import sys,json,re,struct,math,urllib.request,concurrent.futures as cf,time
import pyarrow.fs as fs, pyarrow.parquet as pq
R='/home/user/tramping/'
B='overturemaps-us-west-2'
kind=sys.argv[1]
regs=json.load(open(R+'src/data/regions.json'))+json.load(open(R+'src/data/gaps.json'));W=256*4096
def ll(px,py): 
    return px/W*360-180, math.degrees(math.atan(math.sinh(math.pi*(1-2*py/W))))
boxes={}
for r in regs:
    x0,y1=ll(r['x0'],r['y0']);x1,y0=ll(r['x0']+r['w'],r['y0']+r['h']);boxes[r['id']]=(x0,y0,x1,y1)
rel=max(re.findall(r'release/(\d{4}-[\d.-]+)/',urllib.request.urlopen(f'https://{B}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/').read().decode()))
s3=fs.S3FileSystem(anonymous=True,region='us-west-2')
files=[x.path for x in s3.get_file_info(fs.FileSelector(f'{B}/release/{rel}/theme=base/type={kind}'))]
meets=lambda b,x0,y0,x1,y1:x0<=b[2] and x1>=b[0] and y0<=b[3] and y1>=b[1]
def scan(p):
    f=pq.ParquetFile(s3.open_input_file(p));md=f.metadata;at={md.schema.column(i).path:i for i in range(md.num_columns)}
    gs=[]
    for g in range(md.num_row_groups):
        s={k:md.row_group(g).column(at['bbox.'+k]).statistics for k in('xmin','ymin','xmax','ymax')}
        if any(meets(b,s['xmin'].min,s['ymin'].min,s['xmax'].max,s['ymax'].max) for b in boxes.values()): gs.append(g)
    out=[]
    for g in gs:
        for r in f.read_row_group(g,columns=['geometry','bbox','class','subtype','names','elevation'] if kind=='land' else ['geometry','bbox','class','subtype','names']).to_pylist():
            b=r['bbox'];h=[k for k,x in boxes.items() if meets(x,b['xmin'],b['ymin'],b['xmax'],b['ymax'])]
            if not h: continue
            G=r['geometry'];o='<' if G[0] else '>';t=struct.unpack_from(o+'I',G,1)[0]%1000
            if t==1: pts=[struct.unpack_from(o+'2d',G,5)]
            elif t==2:
                n=struct.unpack_from(o+'I',G,5)[0];q=struct.unpack_from(f'{o}{2*n}d',G,9);pts=list(zip(q[::2],q[1::2]))
            else: continue
            out+= [dict(region=k,cls=r['class'],sub=r['subtype'],name=(r['names'] or {}).get('primary') or '',elev=r.get('elevation'),points=pts) for k in h]
    return out
t=time.time();res=[]
with cf.ThreadPoolExecutor(16) as ex:
    for o in ex.map(scan,files): res+=o
json.dump(res,open(f'/tmp/{kind}.json','w'))
import collections
print(rel,kind,len(files),len(res),round(time.time()-t),collections.Counter((r['region'],r['cls'],len(r['points'])>1,bool(r['name'])) for r in res).most_common(40))
