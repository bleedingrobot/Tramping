"""Makes src/data/tides.json: LINZ's predicted tides for the places near the crossings in src/data/crossings.json.

  python scripts/tides.py            # fetches LINZ's files into .cache/tides the first time

LINZ lets anyone copy and pass on its tide tables with credit (New Zealand Nautical Almanac, page 2). It has a file for each
place and year at https://static.charts.linz.govt.nz/tide-tables/maj-ports/csv/, a few years ahead. PORTS says which are used.
When a later year comes out, change YEARS and run this again.

Each tide is three characters from '#' to '}' without the backslash: two for the minutes since the tide before, one for the
height in tenths of a metre plus 1 m. src/tides.js unpacks them.
"""
import csv
import datetime as dt
import io
import json
import pathlib
import re
import sys
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / '.cache/tides'
SITE = 'https://static.charts.linz.govt.nz/tide-tables/maj-ports/csv/'
YEARS = (2026, 2027, 2028)  # LINZ's files are out to 2029
NZ = ZoneInfo('Pacific/Auckland')
START = dt.datetime(2026, 12, 1, tzinfo=dt.timezone.utc)  # nobody plans a trip in the past
# LINZ's name for each file, and ours where that reads better.
PORTS = {
    'north-cape': ('North Cape - Otou', 'North Cape / Otou'), 'whangaroa': 'Whangaroa', 'opua': 'Opua', 'opononi': 'Opononi', 'marsden-point': 'Marsden Point',
    'leigh': 'Leigh', 'auckland': 'Auckland', 'anawhata': 'Anawhata', 'korotiti-bay': ('Korotiti Bay', 'Korotiti Bay, Aotea'), 'thames': 'Thames', 'whitianga': 'Whitianga',
    'moturiki': ('Moturiki Island', 'Moturiki Island, Mount Maunganui'), 'whakatane': 'Whakatāne', 'opotiki': 'Ōpōtiki Wharf', 'lottin-point': ('Lottin Point - Wakatiri', 'Lottin Point / Wakatiri'),
    'gisborne': 'Gisborne', 'napier': 'Napier', 'castlepoint': 'Castlepoint', 'wellington': 'Wellington', 'mana': 'Mana Marina', 'kapiti': ('Rangatira Point', 'Rangatira Point, Kapiti Island'),
    'whanganui': 'Whanganui River Entrance', 'port-taranaki': 'Port Taranaki', 'kawhia': 'Kawhia', 'raglan': 'Raglan',
    'picton': 'Picton', 'motuara': ('Motuara Island', 'Motuara Island, Queen Charlotte Sound'), 'nelson': 'Nelson', 'kaiteriteri': 'Kaiteriteri', 'tarakohe': 'Tarakohe', 'westport': 'Westport',
    'charleston': 'Charleston', 'jackson-bay': 'Jackson Bay', 'milford': ('Fresh Water Basin', 'Fresh Water Basin, Milford Sound'), 'deep-cove': ('Deep Cove', 'Deep Cove, Doubtful Sound'),
    'welcombe-bay': ('Welcombe Bay', 'Welcombe Bay, Preservation Inlet'), 'kaikoura': 'Kaikōura', 'lyttelton': 'Lyttelton', 'akaroa': 'Akaroa', 'timaru': 'Timaru', 'oamaru': 'Oamaru',
    'port-chalmers': 'Port Chalmers', 'green-island': 'Green Island', 'riverton': ('Riverton - Aparima', 'Riverton / Aparima'), 'bluff': 'Bluff', 'oban': ('Halfmoon Bay - Oban', 'Halfmoon Bay / Oban'),
}
# Places LINZ gives only as differences from another: its secondary ports table, New Zealand Nautical Almanac 2026-27, at
# https://static.charts.linz.govt.nz/tide-tables/sec-ports/<port>.pdf. high and low are minutes later. A height is
# (the port's - its mean sea level) x ratio + the mean sea level here. out is how far LINZ's own range strays from its mean.
FROM = {
    'cape-maria': {'name': 'Cape Maria van Diemen', 'lat': -34.4833, 'lon': 172.6333, 'of': 'port-taranaki', 'high': -52, 'low': -64, 'ratio': 0.84, 'msl': [1.99, 1.6], 'out': 42},
    'omapere': {'name': 'Ōmāpere', 'lat': -35.5333, 'lon': 173.3833, 'of': 'port-taranaki', 'high': -5, 'low': 1, 'ratio': 0.87, 'msl': [1.99, 1.6], 'out': 33},
    'whangamumu': {'name': 'Whangamumu Harbour', 'lat': -35.25, 'lon': 174.3, 'of': 'marsden-point', 'high': 14, 'low': 31, 'ratio': 0.82, 'msl': [1.63, 1.2], 'out': 51},
    'cape-kidnappers': {'name': 'Cape Kidnappers / Te Kauwae-a-Māui', 'lat': -39.6333, 'lon': 177.0833, 'of': 'napier', 'high': 0, 'low': -2, 'ratio': 0.89, 'msl': [1.01, 0.9], 'out': 17},
    'cape-palliser': {'name': 'Cape Palliser / Mātakitaki-a-Kupe', 'lat': -41.6167, 'lon': 175.2833, 'of': 'wellington', 'high': 10, 'low': 10, 'ratio': 0.92, 'msl': [1.15, 0.9]},
    'cape-farewell': {'name': 'Cape Farewell', 'lat': -40.5, 'lon': 172.6667, 'of': 'westport', 'high': -32, 'low': -30, 'ratio': 1.03, 'msl': [2.06, 2.1], 'out': 42},
    'greymouth': {'name': 'Greymouth', 'lat': -42.4333, 'lon': 171.2167, 'of': 'westport', 'high': 6, 'low': 8, 'ratio': 0.9, 'msl': [2.06, 2.0], 'out': 43},
    'hokitika': {'name': 'Hokitika River Bar', 'lat': -42.7167, 'lon': 170.9667, 'of': 'westport', 'high': 10, 'low': 10, 'ratio': 0.7, 'msl': [2.06, 1.2]},
    'okarito': {'name': 'Ōkārito', 'lat': -43.2167, 'lon': 170.1833, 'of': 'westport', 'high': 15, 'low': 15, 'ratio': 0.7, 'msl': [2.06, 1.2]},
    'nugget-point': {'name': 'Nugget Point', 'lat': -46.45, 'lon': 169.8167, 'of': 'bluff', 'high': 54, 'low': 52, 'ratio': 0.82, 'msl': [1.77, 1.5], 'out': 52},
    'ernest-islands': {'name': 'Ernest Islands', 'lat': -46.9667, 'lon': 167.6833, 'of': 'bluff', 'high': -120, 'low': -123, 'ratio': 0.86, 'msl': [1.77, 1.2], 'out': 29},
}


def digit(n):
    assert 0 <= n < 90, n
    return chr(35 + n + (n >= 57))  # 92 is the backslash


def rows(name, year):
    f = CACHE / f'{name} {year}.csv'
    if not f.exists():
        f.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(SITE + urllib.parse.quote(f.name), timeout=60) as r:
            f.write_bytes(r.read())
    return list(csv.reader(io.StringIO(f.read_text('utf-8-sig'))))


def degrees(text):
    d, m, side = re.match(r"\s*(\d+)°([\d.]+)'([NSEW])", text).groups()
    return round((int(d) + float(m) / 60) * (-1 if side in 'SW' else 1), 4)


def port(names):
    file, ours = names if isinstance(names, tuple) else (names, names)
    out, lat, lon = [], None, None
    for year in YEARS:
        table = rows(file, year)
        lat, lon = degrees(table[0][2]), degrees(table[0][3])
        assert 'Daylight' in table[2][0] and 'metres' in table[2][1], table[2]
        for r in table[3:]:
            if len(r) < 6:
                continue
            for hm, h in zip(r[4::2], r[5::2]):
                if not hm.strip():
                    continue
                at = dt.datetime(int(r[3]), int(r[2]), int(r[0]), *map(int, hm.split(':')))
                # The hour when daylight saving ends comes twice, so take the one that fits the usual gap between tides.
                both = {at.replace(tzinfo=NZ, fold=k).astimezone(dt.timezone.utc) for k in (0, 1)}
                t = min(both, key=lambda x: abs((x - out[-1][0]).total_seconds() / 60 - 373)) if out else min(both)
                out.append((t, float(h)))
    out = [x for x in out if x[0] >= START]
    text = ''
    for i, (t, h) in enumerate(out):
        gap = round((t - out[i - 1][0]).total_seconds() / 60) if i else 0
        assert not i or 100 < gap < 800, (ours, t, gap)
        if 0 < i < len(out) - 1:
            assert (h > out[i - 1][1]) == (h > out[i + 1][1]) and h != out[i - 1][1], (ours, t, 'neither high nor low')
        text += digit(gap // 90) + digit(gap % 90) + digit(round(h * 10) + 10)
    return {'name': ours, 'lat': lat, 'lon': lon, 'from': out[0][0].strftime('%Y-%m-%dT%H:%MZ'), 'end': int(out[-1][0].timestamp() * 1000), 'tides': text}


ports = {}
for id, names in PORTS.items():
    try:
        ports[id] = port(names)
    except AssertionError as e:
        print('left out', id, e, file=sys.stderr)
out = ROOT / 'src/data/tides.json'
out.write_text(json.dumps({'ports': ports | FROM}, ensure_ascii=False, separators=(',', ':')) + '\n')
print(len(ports), 'ports,', out.stat().st_size // 1000, 'kB')
