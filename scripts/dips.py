"""Writes src/data/dips.json: hot springs, and places DOC or OpenStreetMap say people swim, with the nearest track.

    LINZ_KEY=... python scripts/dips.py      # about 6,600 requests the first time, the same ones as falls.py

Run it after bake_tracks.py, bake_gaps.py, daywalks.py and camps.py. Needs numpy, pillow, mapbox-vector-tile and pyarrow. Each line is
[id, name, kind, lat, lon, altitude, map, track, about, link, near]:
  id      made from where it is. A place keeps the one it had in the last file, as people's visits are stored by it
  kind    soak: a hot spring people are known to bathe in. hot: any other hot spring. swim: a swimming spot
  map     the hut area or map sheet it is on. It and the altitude are null for the few that are on neither
  track   [metres in a straight line, name, kind] of the nearest track, or 0
  about   what is known of it, in our own words
  link    the DOC page that was read for it, or ''
  near    1 where the place is the campsite, hut or bay beside the water, not the water itself
The words, the swimming spots and which springs people bathe in are in scripts/dips.json, chosen by reading DOC's pages on
27 December 2026. Leave out anywhere DOC calls dangerous for swimming, and never add a hot spring as "soak" without a source.
Data: Topo50, LINZ, CC BY 4.0. Department of Conservation, CC BY 4.0. OpenStreetMap contributors, ODbL, from Overture Maps.
"""
import concurrent.futures as cf
import json
import os
import re
import urllib.request

import mapbox_vector_tile

import falls
import linz
from falls import ROOT, apart, load, plain

OUT = ROOT / 'src/data/dips.json'
CACHE = ROOT / '.cache/dips-osm.json'
BUCKET = 'overturemaps-us-west-2'
BOX = (166, -47.6, 179, -34)
ISLAND = (-37.53, 177.18), 3000  # Whakaari / White Island, which is closed to visitors
SAME, ONE, NAMESAKE = 100, 500, 1500  # metres: how close springs are to be one place, with different names, with no name, and with one name
MINE = 700  # metres: how far a spring in dips.json may be from the one on the maps
DOC = 'https://www.doc.govt.nz/parks-and-recreation/places-to-go/'


def in_tile(key):
    """LINZ's hot springs in one tile, as (lat, lon, name)."""
    data = linz.fetch('topographic-v2', key, 'pbf')
    _, x, y = map(int, key.split('/'))
    out = []
    for f in mapbox_vector_tile.decode(data, default_options={'y_coord_down': True}).get('pois', {}).get('features', []) if data else []:
        p = f['properties']
        if p.get('natural') == 'spring' and p.get('temp') == 'hot':
            px, py = f['geometry']['coordinates']
            if 0 <= px < falls.TILE and 0 <= py < falls.TILE:
                out.append((*falls.latlon(x + px / falls.TILE, y + py / falls.TILE), ' '.join((p.get('name') or '').split())))
    return out


def from_osm():
    """OpenStreetMap's hot springs, public hot baths and swimming areas, as [{lat, lon, name, tags}]."""
    if CACHE.exists():
        return json.loads(CACHE.read_text())
    import pyarrow.fs as fs
    import pyarrow.parquet as pq
    listing = urllib.request.urlopen(f'https://{BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/').read().decode()
    release = max(re.findall(r'release/(\d{4}-[\d.-]+)/', listing))
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2')

    def scan(path):
        f = pq.ParquetFile(s3.open_input_file(path))
        at = {f.metadata.schema.column(i).path: i for i in range(f.metadata.num_columns)}

        def meets(g):
            s = {k: f.metadata.row_group(g).column(at[f'bbox.{k}']).statistics for k in ('xmin', 'ymin', 'xmax', 'ymax')}
            return s['xmin'].min <= BOX[2] and s['xmax'].max >= BOX[0] and s['ymin'].min <= BOX[3] and s['ymax'].max >= BOX[1]
        groups = [g for g in range(f.metadata.num_row_groups) if meets(g)]
        out = []
        for r in f.read_row_groups(groups, columns=['bbox', 'class', 'names', 'source_tags']).to_pylist() if groups else []:
            b, tags = r['bbox'], dict(r['source_tags'] or [])
            wanted = r['class'] == 'hot_spring' or tags.get('leisure') == 'swimming_area' or tags.get('bath:type') == 'hot_spring'
            if wanted and BOX[0] <= b['xmin'] <= BOX[2] and BOX[1] <= b['ymin'] <= BOX[3] and 'boundary' not in tags and tags.get('leisure') != 'swimming_pool':
                out.append({'lat': (b['ymin'] + b['ymax']) / 2, 'lon': (b['xmin'] + b['xmax']) / 2, 'name': (r['names'] or {}).get('primary') or '', 'tags': tags})
        return out
    with cf.ThreadPoolExecutor(12) as pool:
        paths = [x.path for x in s3.get_file_info(fs.FileSelector(f'{BUCKET}/release/{release}/theme=base/type=water'))]
        found = [x for some in pool.map(scan, paths) for x in some]
    CACHE.parent.mkdir(exist_ok=True)
    CACHE.write_text(json.dumps(found))
    print('OpenStreetMap from Overture', release, len(found))
    return found


def baths(tags):
    """What OpenStreetMap says about bathing: None if it does not say people bathe there."""
    if tags.get('amenity') != 'public_bath':
        return None
    return 'OpenStreetMap has this as a free place to bathe.' if tags.get('fee') == 'no' else 'Public baths, by OpenStreetMap. Check the hours, the price and whether they are open.'


def gathered(springs):
    """Puts the springs of each place together. The first with a name gives the place."""
    out = []
    for at, name, about in sorted(springs, key=lambda s: not s[1]):  # keeps LINZ's before OpenStreetMap's
        for s in out:
            far = apart(at, s['at'])
            if far < (SAME if name and plain(name) != plain(s['name']) else NAMESAKE if name else ONE):
                break
        else:
            s = {'at': at, 'name': name, 'about': None, 'soak': False, 'link': ''}
            out.append(s)
        if about:
            s.update(about=s['about'] or about, soak=True)
    return out


def main():
    os.environ.setdefault('LINZ_PER_MINUTE', '660')
    ours, camps = load('scripts/dips.json'), {c['name']: c for c in load('src/data/camps.json')}
    with cf.ThreadPoolExecutor(24) as pool:
        mapped = sorted({s for some in pool.map(in_tile, falls.land()) for s in some})
    osm = from_osm()
    springs = [((lat, lon), name, None) for lat, lon, name in mapped]
    springs += [((o['lat'], o['lon']), o['name'], baths(o['tags'])) for o in osm if o['tags'].get('natural') == 'hot_spring' or baths(o['tags'])]
    hot = gathered([s for s in springs if apart(s[0], ISLAND[0]) > ISLAND[1]])
    print(len(mapped), 'hot springs on LINZ\'s maps,', len(hot), 'places with OpenStreetMap\'s')
    for x in ours['hot']:
        s = min(hot, key=lambda s: apart(x['at'], s['at']))
        if apart(x['at'], s['at']) > MINE:
            print('not on the maps:', x['name'])
            hot.append(s := {'at': tuple(x['at'])})
        s.update(name=x['name'], soak=x['soak'], about=x['about'], link=DOC + x['doc'] + '/' if x['doc'] else '')
    rows = [(s['at'], s['name'], 'soak' if s['soak'] else 'hot', s['about'] or '', s['link'], 0) for s in hot]

    swims = [(tuple(x['at']), x['name'], 'swim', x['about'], f"{DOC}{x['doc']}/", 0 if x['exact'] else 1) for x in ours['swim']]
    for camp, (name, about) in ours['camps'].items():
        c = camps[camp]
        swims.append(((c['lat'], c['lon']), name, 'swim', about or 'DOC lists swimming among the things to do at the campsite here.', f"https://www.doc.govt.nz/link/{c['link']}.aspx" if c.get('link') else '', 1))
    for o in osm:
        at = (o['lat'], o['lon'])
        if o['tags'].get('leisure') == 'swimming_area' and all(apart(at, s[0]) > ONE for s in swims):
            swims.append((at, o['name'], 'swim', 'OpenStreetMap has this as a place to swim.', '', 0))
    where, found = falls.ground(), falls.tracks()
    was, taken, out = load('src/data/dips.json') if OUT.exists() else [], set(), []
    for at, name, kind, about, link, near in sorted(rows + swims):
        region, alt = where(at)
        # id_for reads the place from the third and fourth values, as in falls.json
        fid = falls.id_for(at, name, [[w[0], w[1], *w[3:5]] for w in was], taken)
        out.append([fid, name, kind, round(at[0], 5), round(at[1], 5), alt, region, falls.nearest(at, *found), about, link, near])
    OUT.write_text('[\n' + ',\n'.join(json.dumps(d, ensure_ascii=False, separators=(',', ':')) for d in out) + '\n]\n')
    print(len(out), {k: sum(d[2] == k for d in out) for k in ('soak', 'hot', 'swim')}, 'off the maps:', [d[1] or d[0] for d in out if not d[6]])
    print('gone since last time:', [w[:2] for w in was if w[0] not in taken])


if __name__ == '__main__':
    main()
