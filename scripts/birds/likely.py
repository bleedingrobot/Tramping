"""Which birds are likely at each hut, from open GBIF records (CC0 and CC BY), into public/birds/huts.json.

Usage: python scripts/birds/likely.py   (about 950 requests the first time; answers are kept in scripts/.cache/birds)

Counts are of records within about 10 km since 2000. Only birds in src/data/birds.json are used. The answer for a hut is
'<bird number in base 36><1 to 3>' for each bird, the most recorded first: 3 often, 2 sometimes, 1 now and then.
A bird with an "isle" lives only there, so a record on the other side of Cook Strait is taken as a mistake.
"""
import json, math, pathlib, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).parents[2]
CACHE = ROOT / 'scripts/.cache/birds'
API = 'https://api.gbif.org/v1/'
NORTH = set('tararua aorangi ruahine taranaki northland coromandel pureora raukumara te-urewera kaweka tongariro whanganui remutaka'.split())
KM, ENOUGH = 10, 40  # how far to look, and the fewest records that say anything


def ask(path, **query):
    url = f'{API}{path}?{urllib.parse.urlencode(query, doseq=True)}'
    for tries in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'hut-tracker-build/1.0'}), timeout=90) as r:
                return json.load(r)
        except OSError:
            time.sleep(3 * 2 ** tries)
    raise SystemExit(f'No answer from {url}')


def counts(hut, km):
    f = CACHE / f"{hut['id'].replace('/', '_')}-{km}.json"
    if f.exists():
        return json.loads(f.read_text())
    up, across = km / 111.2, km / (111.2 * math.cos(math.radians(hut['lat'])))
    d = ask('occurrence/search', country='NZ', classKey=212, license=['CC0_1_0', 'CC_BY_4_0'], year='2000,2026', hasGeospatialIssue='false', occurrenceStatus='PRESENT',
            decimalLatitude=f"{hut['lat'] - up:.4f},{hut['lat'] + up:.4f}", decimalLongitude=f"{hut['lon'] - across:.4f},{hut['lon'] + across:.4f}",
            limit=0, facet='speciesKey', facetLimit=300)
    out = {c['name']: c['count'] for x in d['facets'] for c in x['counts']}
    f.write_text(json.dumps(out))
    return out


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    birds = json.loads((ROOT / 'src/data/birds.json').read_text())
    huts = json.loads((ROOT / 'src/data/huts.json').read_text())
    keys = {}
    for i, b in enumerate(birds):
        for name in b['latin']:
            m = ask('species/match', name=name, **{'class': 'Aves'}, strict='true')
            if m.get('rank') in ('SPECIES', 'SUBSPECIES') and m.get('speciesKey'):
                keys[str(m['speciesKey'])] = i
        if i not in keys.values():
            print('GBIF does not know', b['name'])
    with ThreadPoolExecutor(4) as pool:
        found = list(pool.map(lambda h: counts(h, KM), huts))
    digits = '0123456789abcdefghijklmnopqrstuvwxyz'
    code = lambda n: (digits[n // 36] if n > 35 else '') + digits[n % 36]
    out, unknown = {}, {}
    for h, c in zip(huts, found):
        n = [0] * len(birds)
        isle = 'N' if h['region'] in NORTH else 'S'
        for k, v in c.items():
            if k in keys:
                n[keys[k]] += v if birds[keys[k]].get('isle', isle) == isle else 0
            else:
                unknown[k] = unknown.get(k, 0) + v
        if sum(n) < ENOUGH:
            print('Too few records:', h['id'], sum(n))
            continue
        top = sorted(n, reverse=True)[2]  # the third most recorded stands for a bird met on nearly every visit
        rate = [min(1, v / top) for v in n]
        out[h['id']] = ' '.join(f'{code(i)}{3 if rate[i] >= 0.4 and n[i] >= 8 else 2 if rate[i] >= 0.12 and n[i] >= 4 else 1}' for i in sorted(range(len(n)), key=lambda i: -n[i]) if n[i] >= 2 and rate[i] >= 0.02)
    (ROOT / 'public/birds').mkdir(exist_ok=True)
    (ROOT / 'public/birds/huts.json').write_text(json.dumps({'birds': [b['id'] for b in birds], 'huts': out}, separators=(',', ':')))
    print(len(out), 'of', len(huts), 'huts. Left out most:', sorted(unknown.items(), key=lambda x: -x[1])[:25])


main()
