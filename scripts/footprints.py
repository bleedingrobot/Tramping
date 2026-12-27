"""Turns saved pages of Tararua Footprints into public/footprints/tararua.json, in the club's own words.

  python3 scripts/footprints.py <folder of saved pages> <date they were read, like 2026-12-27>

Save each page of https://www.ttc.org.nz/TararuaFootprints/Contents as <name in its address>.html, leaving five seconds between
them as the site's robots.txt asks. Then run scripts/footprints_lines.mjs, which adds the lines for the map.

A numbered heading starts a route, and so does an unnumbered main heading, for the words about access and what is around.
Left out: menus, and the hut details and alerts that the club's site brings in from the Department of Conservation.
"""
import json
import re
import sys
import urllib.parse
from html.parser import HTMLParser
from pathlib import Path

SITE = 'https://www.ttc.org.nz/TararuaFootprints/'
CHAPTERS = [  # as the book has them, with what the site calls each
    ('MangatainokaValley', 'Mangatainoka Valley'), ('RuamahangaValley', 'Ruamāhanga Valley'), ('KiriwhakapapaValley', 'Kiriwhakapapa Valley'), ('MikimikiValley', 'Mikimiki Valley'),
    ('WaingawaValley', 'Waingawa Valley'), ('HoldsworthRoad-end', 'Holdsworth'), ('MangatarereValley', 'Mangatārere Valley'), ('KaipaitangataValley', 'Kaipaitangata Valley'),
    ('WaiohineValley', 'Waiohine Valley'), ('TauwharenīkauValley', 'Tauwharenīkau Valley'), ('HuttRiverSystem', 'Hutt River'), ('FrancesStream', 'Frances Stream'),
    ('NgatiawaWaikanaeAndMangaoneValley', 'Ngatiawa, Waikanae and Mangaone'), ('ŌtakiRiverSystem', 'Ōtaki River'), ('WaiotauruRiverSystem', 'Waiotauru River'), ('WaitohuValley', 'Waitohu Valley'),
    ('WaikawaValley', 'Waikawa Valley'), ('MakaretuValley', 'Makaretu Valley'), ('ŌhauValley', 'Ōhau Valley'), ('MangahaoValley', 'Mangahao Valley'),
    ('MajorCrossings', 'Major crossings'), ('RenataAlphaCrossing', 'Major crossings'), ('SouthernCrossing', 'Major crossings'), ('MiddleCrossing', 'Major crossings'), ('NorthernCrossing', 'Major crossings'),
    ('BannisterCrossing', 'Major crossings'), ('MainRangeCrossing', 'Major crossings'), ('HoldsworthMitreCrossing', 'Major crossings'),
    ('GorgeTrips', 'Gorge trips'), ('EscapeRoutes', 'Escape routes'),
]
GRADES = {'FG': 'Family Group', 'OT': 'Ordinary Tramper', 'BN': 'Bushcraft and Navigation'}
ALIASES = {'Otaki': 'Ōtaki', 'Ohau': 'Ōhau', 'Tauwharenikau': 'Tauwharenīkau'}  # older addresses, which the club's site still answers
BLOCKS = {'p', 'li', 'tr', 'dt', 'dd', 'pre', 'h1', 'h2', 'h3', 'h4', 'div', 'table', 'ul', 'ol', 'hr', 'figure', 'article'}
VOID = {'br', 'img', 'input', 'hr', 'meta', 'link'}
DROP = re.compile(r'noprint|wikitrail|fpltemplate|nzdoc|nztopo|category|thumb|rfloat smaller')


# People's names and numbers stay off this site and out of its public repository: they are on the club's own page.
PEOPLE = re.compile(r"(?:from (?:[A-Z][a-z]+ [A-Z][a-z]+(?: and )?)+,? |at |Phone |)\(?0\d \d{3} \d{4}\)?")


def tidy(text):
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r' (?=[.,;:)\]])(?!\.\d)', '', text)  # not before a height like .745
    return re.sub(r'(?<=[(\[]) ', '', text).strip()


class Page(HTMLParser):
    """The blocks of a page, as [kind, text, anchors], where kind is h2 to h4, p, li or note."""

    def __init__(self, name):
        super().__init__()
        self.name, self.blocks, self.open, self.text, self.anchors, self.link = name, [], [], '', [], None

    def flush(self):
        kind = next((t for t, _ in reversed(self.open) if t in ('h1', 'h2', 'h3', 'h4', 'li', 'dd')), None) or ('note' if any(c.split()[:1] == ['note'] for _, c in self.open) else 'p')
        text = tidy(self.text)
        text = tidy(re.sub(r'\[\[|\]\]', '', text))  # links that the club's site could not read
        if text:
            self.blocks.append([kind, text, self.anchors])
            self.anchors = []
        self.text = ''

    def dropped(self):
        return any(DROP.search(c) or t in ('form', 'iframe', 'script', 'figure') for t, c in self.open)

    def handle_starttag(self, tag, attrs):
        a = {k: v or '' for k, v in attrs}
        if a.get('id') and tag == 'a':
            self.anchors.append(a['id'])
        if tag == 'br':
            self.text += ' '
        if tag == 'img' and not self.dropped() and (g := re.search(r'upname=Q(\w\w)\.png', a.get('src', ''))):
            self.text += f' {{{g[1]}}} '
        if tag in BLOCKS:
            self.flush()
        if tag in VOID:
            return
        self.open.append((tag, a.get('class', '')))
        if tag == 'a' and a.get('href', '').startswith('http') and '/TararuaFootprints/' not in a['href'] and not self.dropped():
            self.link = (len(self.text), a['href'].replace('#', '%23').replace('|', '%7C'), '')
        if tag == 'a' and '/TararuaFootprints/' in a.get('href', '') and '#' in a['href'] and '#gr' not in a['href'] and not self.dropped():
            page, anchor = urllib.parse.unquote(a['href']).split('/TararuaFootprints/')[1].split('#', 1)
            self.link = (len(self.text), page, anchor)
        elif tag == 'a' and a.get('href', '').startswith('#'):
            self.link = (len(self.text), self.name, a['href'][1:])

    def handle_endtag(self, tag):
        at = next((i for i in range(len(self.open) - 1, -1, -1) if self.open[i][0] == tag), None)
        if at is None:
            return
        if tag == 'a' and self.link:
            i, page, anchor = self.link
            if tidy(self.text[i:]):
                self.text = f'{self.text[:i]}⟦{page}#{anchor}|{self.text[i:].strip()}⟧{" " if self.text[-1:].isspace() else ""}'
            self.link = None
        if tag in BLOCKS:
            self.flush()
        if tag == 'td' and not self.dropped():
            self.text += ' '
        del self.open[at:]

    def handle_data(self, data):
        if not self.dropped():
            self.text += data


def read(folder):
    chapters, routes, anchors = [], [], {}
    for name, title in CHAPTERS:
        html = next(p for p in folder.glob('*.html') if urllib.parse.unquote(p.stem) == name).read_text()
        page = Page(name)
        page.feed(html[html.index("<div id='wikitext'>"):html.index('by-nc-nc')].rsplit('<', 1)[0])
        page.flush()
        cid = re.sub(r'[^a-z]+', '-', title.lower().translate(str.maketrans('āēīōū', 'aeiou'))).strip('-')
        if not any(c['id'] == cid for c in chapters):
            chapters.append({'id': cid, 'name': title, 'url': SITE + urllib.parse.quote(name)})
        crossing = title == 'Major crossings' and name != 'MajorCrossings'
        here = None
        for kind, text, marks in page.blocks:
            text = re.sub(r'(?<!\w)Q(FG|OT|BN)\b', r'{\1}', text)
            bare = re.sub(r'⟦[^|]*\|([^⟧]*)⟧', r'\1', text)
            no = re.match(r'(\d+\.\d+)\s+', bare) if kind in ('h2', 'h3') else None
            if no or kind == 'h2':
                heading = bare[no.end():] if no else re.sub(r'^\d+ ', '', bare)
                grades = re.findall(r'\{(\w\w)\}', heading)
                heading = tidy(re.sub(r'\{\w\w\}|\bthen\b(?= *\{)', '', heading)).strip(' .')
                if crossing and not no:  # the warning that every crossing repeats, and the list of the others
                    here = None
                    continue
                first = not any(r['chapter'] == cid for r in routes)
                here = {'id': no[1] if no else f"{cid}-{len([r for r in routes if r['chapter'] == cid])}", 'no': no[1] if no else '', 'name': title if first and not no else heading[:1].upper() + heading[1:], 'chapter': cid, 'url': SITE + urllib.parse.quote(name) + (f'#{marks[-1]}' if marks else ''), 'grades': grades, 'words': []}
                routes.append(here)
            elif here is not None:
                text = re.sub(r'\{(\w\w)\}', lambda g: f'({GRADES[g[1]]})', text)
                text = PEOPLE.sub(lambda m: f"{'from' if m[0].startswith('from') else 'See' if m[0].startswith('Phone') else 'using' if m[0].startswith('at') else ''} (contact details are on the club's page)".strip(), text)
                here['words'].append(text if kind == 'p' else ['h' if kind[0] == 'h' else 'li' if kind == 'dd' else kind, text])
            for m in marks:
                if here is not None:
                    anchors[(name, m)] = here['id']
    for r in routes:  # what is left of a hut's box or a menu once the rest is taken out
        r['words'] = [w for w in r['words'] if len(plain := re.sub(r'⟦[^|]*\||⟧', '', w if isinstance(w, str) else w[1])) > 30 or not isinstance(w, str) and w[0] == 'h' or plain[-1:] == '.']
        while r['words'] and not isinstance(r['words'][-1], str) and r['words'][-1][0] == 'h':
            r['words'].pop()
        r['name'] = re.sub(r'\s*\[*#\S*$', '', r['name']).replace('Pinnnacle', 'Pinnacle')
        if r['name'].count(')') > r['name'].count('('):
            r['name'] = r['name'].rstrip(')')
    routes = [r for r in routes if r['words']]
    known = {r['id'] for r in routes}

    def point(m):  # a link inside the guide goes to the route it means, or else is plain words
        page, anchor, text = m[1], m[2], m[3]
        if page.startswith('http'):
            return f"[[{page.replace('%23', '#')}|{text}]]"
        for old, new in ALIASES.items():
            page = re.sub(rf'^{old}(?=[A-Z])', new, page)
        to = anchors.get((page, anchor)) or anchor.removeprefix('sec')
        if to not in known:
            to = text
        return f'[[{to}|{text}]]' if to in known else text
    for r in routes:
        r['words'] = [re.sub(r'⟦([^#]*)#([^|]*)\|([^⟧]*)⟧', point, w) if isinstance(w, str) else [w[0], re.sub(r'⟦([^#]*)#([^|]*)\|([^⟧]*)⟧', point, w[1])] for w in r['words']]
        dates = re.findall(r'(?:revised|updated|edited) (?:(January|February|March|April|May|June|July|August|September|October|November|December) )?(20\d\d)', ' '.join(w if isinstance(w, str) else w[1] for w in r['words']))
        if dates:
            r['revised'] = max((' '.join(filter(None, d)) for d in dates), key=lambda d: (d[-4:], 'JanFebMarAprMayJunJulAugSepOctNovDec'.find(d[:3])))
    return chapters, routes


if __name__ == '__main__':
    chapters, routes = read(Path(sys.argv[1]))
    out = Path('public/footprints/tararua.json')
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps({'read': sys.argv[2], 'url': SITE + 'Contents', 'chapters': chapters, 'routes': routes}, ensure_ascii=False, indent=0) + '\n')
    print(len(routes), 'routes in', len(chapters), 'chapters,', out.stat().st_size, 'bytes')
