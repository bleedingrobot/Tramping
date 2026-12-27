"""Which plants are likely near each hut, from open GBIF records (CC0 and CC BY), into public/plants/huts.json.

Usage: python scripts/plants/likely.py   (about 1300 requests the first time; answers are kept in scripts/.cache/plants)

Counts are of records since 1970 within about 10 km, or 20 or 40 km where few have been made. Only plants in src/data/plants.json are used. The answer for a hut is
'<plant number in base 36><1 to 3>' for each plant, the most likely first: 3 often recorded, 2 sometimes, 1 now and then.
Records are gathered from the valley floor to the tops, so a plant of the hut's own height counts for more than one that
belongs well above or below it. A plant with an "isle" lives only there, so a record elsewhere is taken as a planted one.
"""
import json, math, pathlib, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).parents[2]
CACHE = ROOT / 'scripts/.cache/plants'
API = 'https://api.gbif.org/v1/'
NORTH = set('tararua aorangi ruahine taranaki northland coromandel pureora raukumara te-urewera kaweka tongariro whanganui remutaka'.split())
REACH, ENOUGH = (10, 20, 40), 60  # how far to look, in km, and the fewest records that say anything
# GBIF counts mountain toatoa as a kind of tanekaha, so its own records are taken off
INSIDE = {'tanekaha': 'mountain-toatoa'}


def ask(path, **query):
    url = f'{API}{path}?{urllib.parse.urlencode(query, doseq=True)}'
    for tries in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'hut-tracker-build/1.0'}), timeout=90) as r:
                return json.load(r)
        except OSError:
            time.sleep(3 * 2 ** tries)
    raise SystemExit(f'No answer from {url}')


def counts(hut, keys, km):
    f = CACHE / f"{hut['id'].replace('/', '_')}-{km}.json"
    if f.exists():
        return json.loads(f.read_text())
    up, across = km / 111.2, km / (111.2 * math.cos(math.radians(hut['lat'])))
    d = ask('occurrence/search', country='NZ', taxonKey=keys, license=['CC0_1_0', 'CC_BY_4_0'], year='1970,2026', hasGeospatialIssue='false', occurrenceStatus='PRESENT',
            decimalLatitude=f"{hut['lat'] - up:.4f},{hut['lat'] + up:.4f}", decimalLongitude=f"{hut['lon'] - across:.4f},{hut['lon'] + across:.4f}",
            limit=0, facet='taxonKey', facetLimit=1000)
    out = {c['name']: c['count'] for x in d['facets'] for c in x['counts']}
    f.write_text(json.dumps(out))
    return out


def near(hut, keys):
    for km in REACH:
        c = counts(hut, keys, km)
        if sum(c.get(k, 0) for k in keys) >= ENOUGH:
            break
    return c


def suits(plant, hut):
    """How well a plant fits the hut's height: 1 at home there, less if it belongs higher or lower."""
    if hut.get('alt') is None:
        return 1
    edge = 1300 - 75 * max(0, -hut['lat'] - 39.5)  # roughly where bush gives way to tops, lower in the south
    zone = 'tops' if hut['alt'] > edge - 60 else 'high' if hut['alt'] > edge - 600 else 'low'
    if zone in plant['where']:
        return 1
    return 0.5 if zone == 'high' or 'high' in plant['where'] else 0.12


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    plants = json.loads((ROOT / 'src/data/plants.json').read_text())
    huts = json.loads((ROOT / 'src/data/huts.json').read_text())
    keys = {}
    for p in plants:
        found = {}
        for name in p['latin']:
            m = ask('species/match', name=name, kingdom='Plantae', strict='true')
            if m.get('rank') == 'SPECIES' and m['matchType'] == 'EXACT':
                found[m['speciesKey'] if p['id'] not in INSIDE.values() else m['usageKey']] = 1
        keys[p['id']] = [str(k) for k in found]
        if not found:
            print('GBIF does not know', p['name'])
    every = sorted({k for v in keys.values() for k in v})
    with ThreadPoolExecutor(6) as pool:
        found = list(pool.map(lambda h: near(h, every), huts))
    digits = '0123456789abcdefghijklmnopqrstuvwxyz'
    code = lambda n: (digits[n // 36] if n > 35 else '') + digits[n % 36]
    out, few = {}, []
    for h, c in zip(huts, found):
        isle = 'N' if h['region'] in NORTH else 'S'
        n = {k: sum(c.get(x, 0) for x in v) for k, v in keys.items()}
        for k, inner in INSIDE.items():
            n[k] -= n[inner]
        n = [n[p['id']] if p.get('isle', isle) == isle else 0 for p in plants]
        if sum(n) < ENOUGH / 2:  # some may have been planted, or counted twice above
            few.append(h['id'])
            continue
        fit = [math.sqrt(v) * suits(p, h) for v, p in zip(n, plants)]  # the root, as some plants are recorded far more than they are common
        top = sorted(fit, reverse=True)[4]
        rate = [v / top for v in fit]
        out[h['id']] = ' '.join(f'{code(i)}{3 if rate[i] >= 0.7 and n[i] >= 4 else 2 if rate[i] >= 0.4 and n[i] >= 2 else 1}' for i in sorted(range(len(n)), key=lambda i: -fit[i]) if n[i] >= 1 and rate[i] >= 0.1)
    (ROOT / 'public/plants').mkdir(exist_ok=True)
    (ROOT / 'public/plants/huts.json').write_text(json.dumps({'plants': [p['id'] for p in plants], 'huts': out}, separators=(',', ':')))
    print(len(out), 'of', len(huts), 'huts. Too few records:', few)


main()
