"""Writes src/data/trout.json: rivers and lakes near huts that DOC or Fish & Game say hold trout.

    python scripts/trout.py      # needs nothing but Python, and downloads nothing

The words and the choices are in scripts/trout.json, written by hand from the pages each line links to, on 27 December 2026.
This finds the huts and puts each sign on its water, at the spot nearest the first hut. Each line of scripts/trout.json has:
  on       the water's name in src/data/waters.json. Where there are several with | between, the first that is near the hut
  at       the place itself, where the water has no name there
  huts     area/name, nearest the best water first
  fish     b brown, r rainbow, or '' where the source only says trout
  rules    the Fish & Game region whose rules apply
  extra    designated, controlled, fiordland or several of them: something more than a licence is needed. src/trout.js has the words
Fish & Game's pages may not be copied, so say what they say in our own words, briefly, and link to them. DOC's are CC BY 4.0.
Leave out season dates and bag limits: they change each year, and the page links to the rules instead.
"""
import json
import math
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
FAR = 4500  # metres: the furthest a sign may be from its first hut


def load(path):
    return json.loads((ROOT / path).read_text())


def apart(a, b):
    return math.hypot(a[0] - b[0], (a[1] - b[1]) * math.cos(math.radians(a[0]))) * 111195


def spots(row, size):
    """Where a river or lake of waters.json is: its first place is whole, and the rest are steps from it."""
    at = row[2:]
    return [((at[i] + (at[0] if i else 0)) / 1e4, (at[i + 1] + (at[1] if i else 0)) / 1e4) for i in range(0, len(at), size)]


def main():
    waters, huts = load('src/data/waters.json'), {f"{h['region']}/{h['name']}": h for h in load('src/data/huts.json')}
    named = {}
    for rows, size in ((waters['rivers'], 3), (waters['lakes'], 2)):
        for row in rows:
            named.setdefault(row[0], []).extend(spots(row, size))
    out, bad = [], []
    for t in load('scripts/trout.json'):
        missing = [h for h in t['huts'] if h not in huts]
        near = [huts[h] for h in t['huts'] if h in huts]
        if missing or not near:
            bad.append((t['name'], 'no such hut', missing))
            continue
        hut = (near[0]['lat'], near[0]['lon'])
        at = t.get('at')
        for name in [] if at else t['on'].split('|'):
            some = sorted(named.get(name, []), key=lambda p: apart(p, hut))
            if some and apart(some[0], hut) < FAR:
                at = some[0]
                break
        if not at:
            bad.append((t['name'], 'not near the hut', t['on']))
            continue
        print(f"{t['name']}: {', '.join(h['name'] + ' ' + str(round(apart(at, (h['lat'], h['lon'])))) for h in near)}")
        key = re.sub(r'[^a-z]+', '-', t['name'].lower().translate(str.maketrans('āēīōū', 'aeiou'))).strip('-')
        out.append({'id': key, 'name': t['name'], 'lat': round(at[0], 5), 'lon': round(at[1], 5), 'region': near[0]['region'], 'fish': t['fish'], 'huts': [h['id'] for h in near],
                    'rules': t['rules'], 'extra': t['extra'], 'about': t['about'], 'sources': t['sources']})
    (ROOT / 'src/data/trout.json').write_text('[\n' + ',\n'.join(json.dumps(o, ensure_ascii=False, separators=(',', ':')) for o in out) + '\n]\n')
    print(len(out), 'waters')
    for b in bad:
        print('LEFT OUT', *b)


if __name__ == '__main__':
    main()
