#!/usr/bin/env python3
"""Cuts sheets of night and snow paintings into the site's art. Usage: moods.py night SHEET.png [ids...]

A sheet holds 480 by 348 pictures, ten across, for every hut in huts.json in order of id, or only for the ids given."""
import json, sys
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[2]
mood, sheet, only = sys.argv[1], Image.open(sys.argv[2]).convert('RGB'), sys.argv[3:]
ids = only or sorted(h['id'] for h in json.loads((root / 'src/data/huts.json').read_text()))
W, H = 480, 348
for i, name in enumerate(ids):
    x, y = i % 10 * W, i // 10 * H
    dest = root / 'public/art' / mood / f'{name}.webp'
    dest.parent.mkdir(parents=True, exist_ok=True)
    sheet.crop((x, y, x + W, y + H)).save(dest, 'WEBP', quality=78, method=6)
print(len(ids), mood)
