"""Where place names came from: the origin notes in the New Zealand Gazetteer, for the areas in src/data/regions.json.

    curl -o gaz.csv https://gazetteer.linz.govt.nz/gaz.csv
    python scripts/names.py gaz.csv            # after scripts/nature/bake.py, whose peaks give the heights

Writes public/names/<area>.json as { stories: [[id, name, type, lat, lon, height or 0, story], ...], elsewhere: [[id, name, type], ...] }.
The register is CC BY 4.0 (LINZ, for the New Zealand Geographic Board). Many of its notes quote A.W. Reed and Peter Dowling's
"Place Names of New Zealand", a book still in copyright, so those words are left out and the name goes under "elsewhere", to be read on
the register. So do names whose note is only a link to another atlas. Office notes (who sent the name in, which map it was on) are cut too.
"""
import csv, json, math, pathlib, re, sys, unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[1]
WORLD = 256 * 4096
SKIP = re.compile(r'^(Suburb|Town|City|Local Authority|Railway.*|Road|Appellation|Recreation.*|Government Purpose Reserve|Facility|Canal|Port|Building|Bridge|Bank|Site)$')
BOOK = re.compile(r'Reeds?\b|Dowling')
QUOTE = re.compile(r"(?:^|;\s*|\n\s*|(?<=\.)\s+)['‘’\"“](?:(?!Source:).)*?['‘’\"”]?\s*\(?Source:[^\n;]*?(?:Reed|Dowling)[^\n;]*?(?:19|20)\d\d\)?\.?", re.S)
LINK = re.compile(r'(?:See )?\[([^\]]*)\]\((?:[^()]|\([^)]*\))*\)\)?')
# Sentences about paperwork, not about the name.
OFFICE = re.compile('|'.join([
    r'^(The )?[Nn]ames? (was |were |is |are )?(re-?)?(submitted|suggested|adopted|obtained|supplied|found|sourced|taken|confirmed|proposed|recorded|came|appears?|from|either|shown|in (local|common|general|current)|officially|added|spelt|checked|validated|approved|listed|provided|collected|used|also)\b(?!.*\b(after|because|meaning|means|descri|refers|due to|honou?r)\b(?!.*(field|research|letter|request|check|visit|meeting|discussion|consult)))',
    r'^(The )?[Nn]ames? (was |were |is )?(re-?)?(submitted|suggested|supplied|proposed)\b.*\b(Chief Surveyor|Geological Survey|field|Commissioner|Department|Director|Council|map)\b',
    r'^(The )?(names were|these were|they were) .*(maps|charts|checked|list)', r'^One of (a|the|many|several)\b.*\b(names?|series|features)\b.*\b(map|submitted|proposed|sourced|list|Chief Survey|facilitate|district|nomenclature)',
    r'^(Origin|Meaning|Source|Derivation)\b.*\b(unknown|not known|uncertain|not recorded)', r'\b[Oo]rigin (of (the )?name )?(is )?(unknown|not known)', r'^(Local(ly)? (name|known|usage)|Descriptive( name)?|Name descriptive|Known locally|In (local|common) use)\.?$',
    r'^(Not|Un)\s?named on', r'^(Not|Instead of|In lieu of|In place of|Rather than|Formerly|Also known as|Known as|Was)\b.{0,45}$', r'^(Names? (were|was) received|Originally named in \d|Mentioned in|Depicted|Marked on|Obtained|Provided|Supplied|Trig,|No further|No information|Disallowed|Duplicat|Recorded by|Associated with|The names? (was|were) (considered|approved|submitted|proposed|suggested))',
    r'^((An? |The )?(name )?(\w+ ){0,3}|This (feature|name) .{0,30}|Names? .{0,25}|.{0,25}well[- ]established .{0,30}|In )(local(ly)?|common|commn|wide|historical)( \w+){0,5}( for (many|\w+) years)?\.?$', r'\bpage \d|\bp\.? ?\d+[-–]\d+', r'^S\.\s?\d', r'NZGB Act', r'^(Also )?[Oo]fficial by', r'^(Position|Superseded|Replace[sd]|Listed in|Submitted|Submission|Confirm|Proposed (by|as)|Previously (shown|recorded)|Shown (on|as)|Appears? (on|in)|Refer(red)?\b|Gazett|See (also )?|Spelling|Amended|Altered|Spelt|Correct(ion|ed)? |Extent|Recorded (on|as|in)|File|Named? on|Noted on|Validated|Approved|Assigned)',
    r'\bNZMS\s?\d', r'\bNZTopo', r'\bSO (Plan )?\d', r'\bGaz(ette)? (19|20)', r'^Previously ',
    r'^These were checked', r'^[\d\W]+$', r'^Ngāti Hei traditional name\.?$', r'^Traditional (Māori )?name\.?$', r'papatupu', r'^(\d{4} Annual Report|Original Gazette [Cc]ard|New name for a feature|Feature no longer|Long-?standing name|Local name|Name in existing use|Originally [Ss]ubmitted|Change (from|of name)|In preference|Existing local name|Literal translation unknown)', r'origin not established', r'^(It was|Name|It is) (in )?(common|local|general|current) (use|usage)',
]))
SHORT = re.compile(r"(?:\b(?:[A-Z]|Mr|Mrs|Ms|Dr|St|Mt|Capt|Rev|Prof|No|Lit|Messrs?|Messers|ca?|approx|p|pp|vol|Lt|Col|Sgt|Hon|Jr|Snr|Co|Ltd|Gov|Sir|Nth|Sth|cf|e\.g|i\.e|J\.P))\.$")


def plain(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c)).lower()


def sentences(text):
    out = []
    for part in re.split(r'(?<=[.!?])\s+(?=[A-ZĀĒĪŌŪ‘\'"“(\[])', text):
        if out and (SHORT.search(out[-1]) or out[-1].count('(') > out[-1].count(')') or out[-1].count('“') > out[-1].count('”')):
            out[-1] += ' ' + part
        else:
            out.append(part)
    return out


def story(note):
    """What the note says about the name in words that may be reused, and whether it holds something that may not be."""
    kept_back = bool(BOOK.search(note)) or 'kahurumanu' in note.lower()
    text = QUOTE.sub('\n', note)
    if BOOK.search(text) or re.search(r'Source\s*:', text):  # not a shape we know, so take no chances
        text = '\n'.join(p for p in re.split(r'\n', QUOTE.sub('\n', note)) if not BOOK.search(p) and 'Source' not in p)
    text = re.sub(r'(?:See )?\[See [^\]]*\]\((?:[^()]|\([^)]*\))*\)\)*', '\n', text)
    text = LINK.sub(lambda m: '' if re.search(r'^See|entry|history relating|for more', m[0]) else m[1], text)
    text = re.sub(r'\[See [^\]]*\]\(', '', text)  # a link cut short in the register
    text = re.sub(r'https?://\S+', '', text)
    out = []
    for para in re.split(r'\s*\n\s*|\s*;\s*;\s*', text):
        said = [s for s in sentences(para.strip(' ;')) if s.strip() and not OFFICE.search(s.strip())]
        if said:
            out.append(' '.join(' '.join(said).split()).strip(' ;'))
    text = '\n'.join(out)
    return (text if len(re.sub(r'\W', '', text)) >= 16 else ''), kept_back


def inside(r, lat, lon):
    s = math.sin(math.radians(lat))
    x, y = (lon + 180) / 360 * WORLD - r['x0'], (.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD - r['y0']
    return 0 <= x <= r['w'] and 0 <= y <= r['h']


def height(name, lat, lon, peaks):
    """From the area's peaks, where one of the same name is within 1.5 km."""
    mine = {plain(n).strip() for n in re.split(r'[/()]', name)}
    for n, a, o, up in peaks:
        if math.hypot((o - lon) * math.cos(math.radians(lat)), a - lat) * 111.3 < 1.5 and mine & {plain(x).strip() for x in re.split(r'[/()]', n)}:
            return up
    return 0


def main(path):
    rows = []
    for r in csv.DictReader(open(path, encoding='utf-8-sig')):
        if not r['info_origin'].strip() or SKIP.match(r['feat_type']) or re.search('Replaced|Discontinued', r['status']):
            continue
        try:
            lat, lon = float(r['crd_latitude']), float(r['crd_longitude'])
        except ValueError:
            continue
        if not -48.5 < lat < -33:
            continue
        text, kept_back = story(r['info_origin'])
        if text or kept_back:
            rows.append((int(r['name_id']), r['name'].strip(), r['feat_type'], round(lat, 5), round(lon, 5), text))
    (ROOT / 'public/names').mkdir(exist_ok=True)
    total = 0
    for g in json.loads((ROOT / 'src/data/regions.json').read_text()):
        peaks = json.loads((ROOT / f"public/range/{g['id']}.json").read_text()).get('peaks', [])
        here = sorted((r for r in rows if inside(g, r[3], r[4])), key=lambda r: plain(r[1]))
        out = {'stories': [[i, n, t, a, o, height(n, a, o, peaks), s] for i, n, t, a, o, s in here if s], 'elsewhere': [[i, n, t] for i, n, t, a, o, s in here if not s]}
        file = ROOT / f"public/names/{g['id']}.json"
        file.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n')
        total += file.stat().st_size
        print(g['id'], len(out['stories']), len(out['elsewhere']), file.stat().st_size)
    print('bytes', total)


if __name__ == '__main__':
    main(sys.argv[1])
