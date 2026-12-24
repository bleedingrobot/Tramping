"""Makes the files in src/data/sky for the night sky view: the stars, the lines that join them and the Milky Way.

    pip install numpy scipy pillow astropy healpy
    npm pack d3-celestial@0.7.35 && tar xzf d3-celestial-0.7.35.tgz
    python scripts/sky/bake_sky.py package/data

The Milky Way is a count of the 1.8 billion stars in Gaia DR3, from the copy the Space Telescope Science Institute keeps on AWS.
"""
import io
import json
import struct
import sys
import urllib.request
from pathlib import Path

import healpy as hp
import numpy as np
from astropy.io import fits
from PIL import Image
from scipy.ndimage import gaussian_filter, median_filter

GAIA = 'https://stpubdata.s3.amazonaws.com/gaia/gaia_dr3/public/hats/gaia/point_map.fits'
OUT = Path(__file__).parents[2] / 'src/data/sky'
W, H = 2048, 1024  # the whole sky in galactic coordinates, with the middle of the galaxy in the middle
FAINTEST = 7.4
NORTHMOST = 56  # degrees: what is further north never clears the horizon at Cape Reinga
# Constellations worth a name on the picture, and what most people call them
NAMED = {'Cru': 'Southern Cross', 'Cen': 'Centaurus', 'Car': 'Carina', 'Ori': 'Orion', 'Sco': 'Scorpius', 'Sgr': 'Sagittarius', 'CMa': 'Canis Major', 'Tau': 'Taurus', 'Gem': 'Gemini',
         'Leo': 'Leo', 'Vir': 'Virgo', 'Lib': 'Libra', 'Aql': 'Aquila', 'Lyr': 'Lyra', 'Cyg': 'Cygnus', 'Peg': 'Pegasus', 'Gru': 'Grus', 'Cap': 'Capricornus', 'Aqr': 'Aquarius', 'Vel': 'Vela',
         'Pup': 'Puppis', 'TrA': 'Triangulum Australe', 'Crv': 'Corvus', 'Phe': 'Phoenix', 'Pav': 'Pavo', 'Ari': 'Aries', 'Psc': 'Pisces', 'Cnc': 'Cancer', 'Hya': 'Hydra', 'Boo': 'Boötes', 'Oph': 'Ophiuchus'}
# Māori names, from Te Ara and Te Aka Māori Dictionary. Names differ between iwi.
MAORI = {'Sirius': 'Takurua', 'Canopus': 'Atutahi', 'Rigel': 'Puanga', 'Aldebaran': 'Taumata-kuku', 'Antares': 'Rehua', 'Cru': 'Māhutonga'}


def milky_way():
    with urllib.request.urlopen(GAIA) as r:
        hdu = fits.open(io.BytesIO(r.read()))[1]
    counts = np.concatenate([np.ravel(x) for x in hdu.data[hdu.columns[0].name]]).astype(float)
    lon, lat = np.meshgrid(180 - (np.arange(W) + .5) / W * 360, 90 - (np.arange(H) + .5) / H * 180)
    th, ph = hp.Rotator(coord=['G', 'C'])(np.radians(90 - lat).ravel(), np.radians(lon).ravel())
    v = hp.get_interp_val(counts, th, ph, nest=True).reshape(H, W)
    # Two small patches that Gaia has fewer stars for, filled from the sky above and below them
    x, y = slice(108, 152), slice(462, 502)
    t = np.linspace(0, 1, 40)[:, None]
    v[y, x] = v[452:462, x].mean(0) * (1 - t) + v[502:512, x].mean(0) * t
    # Star clusters are single bright dots here, and to the eye they are faint stars, so take them out. The Magellanic Clouds stay.
    calm = median_filter(v, 13)
    clouds = ((lon + 80) ** 2 + (lat + 33) ** 2 < 11 ** 2) | ((lon + 57.5) ** 2 + (lat + 44.5) ** 2 < 4 ** 2)
    v = np.where((v > calm * 1.35) & ~clouds, calm, v)
    far = np.abs(lat) > 62  # stretched thin near the poles, with nothing to show there
    v = np.where(far, gaussian_filter(v, (3, 60), mode='wrap'), gaussian_filter(v, .7, mode='wrap'))
    tone = np.clip((v - np.percentile(v, 4)) / (np.percentile(v, 99.75) - np.percentile(v, 4)), 0, 1) ** .5
    Image.fromarray((tone * 255 + .5).astype('u1')).convert('RGB').save(OUT / 'milkyway.webp', quality=94, method=6)


def stars(src):
    names = json.loads((src / 'starnames.json').read_text())
    rows = []
    for f in json.loads((src / 'stars.8.json').read_text())['features']:
        ra, dec = f['geometry']['coordinates']
        mag = f['properties']['mag']
        if mag > FAINTEST or dec > NORTHMOST:
            continue
        try:
            bv = float(f['properties']['bv'])
        except ValueError:
            bv = .6
        rows.append((mag, ra % 360, dec, min(2, max(-.4, bv)), f['id']))
    rows.sort()
    with open(OUT / 'stars.bin', 'wb') as o:  # brightest first: where (east, north), how bright, what colour
        for mag, ra, dec, bv, _ in rows:
            o.write(struct.pack('<HhBB', round(ra / 360 * 65536) % 65536, round(dec / 90 * 32767), round((mag + 2) * 25), round((bv + .4) * 100)))
    known = []
    for mag, ra, dec, _, i in rows:
        name = names.get(str(i), {}).get('name', '')
        if mag < 2.05 and name:
            known.append([name, MAORI.get(name, ''), round(ra, 3), round(dec, 3), mag])
    return len(rows), known


def figures(src):
    out = []
    for f in json.loads((src / 'constellations.lines.json').read_text())['features']:
        lines = [[[round(a % 360, 2), round(d, 2)] for a, d in line] for line in f['geometry']['coordinates']]
        pts = [p for line in lines for p in line]
        if min(d for _, d in pts) > NORTHMOST - 6:
            continue
        v = np.mean([[np.cos(np.radians(d)) * np.cos(np.radians(a)), np.cos(np.radians(d)) * np.sin(np.radians(a)), np.sin(np.radians(d))] for a, d in pts], 0)
        mid = [round(float(np.degrees(np.arctan2(v[1], v[0])) % 360), 1), round(float(np.degrees(np.arcsin(v[2] / np.linalg.norm(v)))), 1)]
        out.append({'name': NAMED.get(f['id'], ''), 'maori': MAORI.get(f['id'], ''), 'at': mid, 'lines': lines})
    return out


if __name__ == '__main__':
    src = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    milky_way()
    n, known = stars(src)
    groups = [['Pleiades', 'Matariki', 56.75, 24.12], ["Orion's Belt", 'Tautoru', 84.05, -1.2], ['Large Magellanic Cloud', '', 80.9, -69.75], ['Small Magellanic Cloud', '', 13.2, -72.8]]
    (OUT / 'names.json').write_text(json.dumps({'stars': known, 'groups': groups, 'figures': figures(src)}, ensure_ascii=False, separators=(',', ':')))
    print(n, 'stars;', ', '.join(k[0] for k in known))
