#!/usr/bin/env python3
"""Paintings (big PNGs) -> the site's art. Usage: tidy.py SOURCE_FOLDER

SOURCE_FOLDER holds ComfyUI's output, <region>/<hut>-<try>_00001_.png and poster/<region>-<try>_00001_.png. picks.json says
which try to use when it isn't the newest. Many paintings come with a rough paper edge, so the outer rim is cropped off."""
import json, re, sys
from pathlib import Path
from PIL import Image

here = Path(__file__).resolve().parent
out = here.parent.parent / 'public' / 'art'
src = Path(sys.argv[1])
picks = json.loads((here / 'picks.json').read_text()) if (here / 'picks.json').exists() else {}
found = {}
for f in src.glob('*/*.png'):
    m = re.fullmatch(r'(.+)-(\d+)_\d+_', f.stem)
    if m:
        found.setdefault(f'{f.parent.name}/{m[1]}', {})[int(m[2])] = f
for name, tries in sorted(found.items()):
    f = tries[picks.get(name, max(tries))]
    im = Image.open(f).convert('RGB')
    w, h = im.size
    if name.startswith('poster/'):
        x, y = round(w * .05), round(h * .035)
        im = im.crop((x, y, w - x, h - y))
        dest, q = out / 'posters' / f'{name[7:]}.webp', 86
    else:
        x = round(w * .065)
        tall = round((w - 2 * x) * 145 / 200)  # the stamp's picture window
        top = min(h - x - tall, round((h - tall) * .62))
        im = im.crop((x, top, w - x, top + tall)).resize((480, 348), Image.LANCZOS)
        dest, q = out / 'huts' / f'{name}.webp', 80
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, 'WEBP', quality=q, method=6)
print(len(found), 'pictures')
