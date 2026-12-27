"""Writes src/data/caves.json: places to see glowworms, easy caves and guided caves, with the nearest track.

    python scripts/caves.py

Run it after bake_tracks.py, bake_gaps.py and daywalks.py. It fetches nothing. Needs numpy, pillow and mapbox-vector-tile.
Each line is [id, name, kind, lat, lon, altitude, map, track, about, link, near, glow]:
  id      made from where it is. A place keeps the one it had in the last file, as people's visits are stored by it
  kind    glow: glowworms outdoors or in a tunnel. cave: a cave to go in, or look into, without a guide. tour: a cave with paid tours
  map     the hut area or map sheet it is on. It and the altitude are null for the few that are on neither
  track   [metres in a straight line, name, kind] of the nearest track, or 0
  about   what is known of it, in our own words
  link    the page that was read for it, or the tours' own site
  near    1 where the sign is at the start of the walk or only close, not exactly at the glowworms or cave
  glow    1 where there are glowworms
The places and words are in scripts/caves.json, chosen by reading every place page on DOC's site on 27 December 2026, and
the pages it links to. Leave out any cave that floods, needs ropes or experience, is closed, or is easily damaged. The ones left
out so far are listed there with why. Never add caves in bulk from a map: most are dangerous, private or fragile.
Data: Department of Conservation, CC BY 4.0. Places from the New Zealand Gazetteer, LINZ, CC BY 4.0, and OpenStreetMap contributors, ODbL.
"""
import json

import falls
from falls import ROOT, load

OUT = ROOT / 'src/data/caves.json'
DOC = 'https://www.doc.govt.nz/parks-and-recreation/places-to-go/'


def main():
    where, found = falls.ground(), falls.tracks()
    was, taken, out = load('src/data/caves.json') if OUT.exists() else [], set(), []
    for p in sorted(load('scripts/caves.json')['places'], key=lambda p: p['at']):
        at, link = p['at'], p['link']
        region, alt = where(at)
        # id_for reads the place from the third and fourth values, as in falls.json
        cid = falls.id_for(at, p['name'], [[w[0], w[1], *w[3:5]] for w in was], taken)
        out.append([cid, p['name'], p['kind'], *at, alt, region, falls.nearest(at, *found), p['about'],
                    link if link.startswith('http') else f'{DOC}{link}/', 0 if p['exact'] else 1, 1 if p['glow'] else 0])
    OUT.write_text('[\n' + ',\n'.join(json.dumps(c, ensure_ascii=False, separators=(',', ':')) for c in out) + '\n]\n')
    print(len(out), {k: sum(c[2] == k for c in out) for k in ('glow', 'cave', 'tour')}, 'off the maps:', [c[1] for c in out if not c[6]])
    print('gone since last time:', [w[:2] for w in was if w[0] not in taken])


if __name__ == '__main__':
    main()
