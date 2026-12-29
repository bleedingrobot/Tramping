# Hut research

Follow this whenever James2 asks for research on a hut, track or trip, or pastes a prompt that starts "Please refresh the research on" or "Please research". James2 wants it as thorough as possible. Fields are in README "Research notes". Good examples: Forks, Te Ekaou and North Mangahao Bivvy in `src/data/research.json`.

## Process
1. Read what we have: `research.json`, `hut-access.json`, `roadends.json` and `walks.json` in `src/data`. Update an existing note rather than adding a second.
2. Search every group below, with the hut's other names and spellings (Biv, Bivvy, Bivouac), nearby huts, streams and road names. Open each hit, and don't stop at DOC.
   - DOC: hut page, tracks past it, road end map
   - Club trip reports: reports.wtmc.org.nz, pntmc.org.nz/newsletters (a trip notice in one month: read the next two issues for the report), ttc.org.nz, parawaitc.org.nz, vuwtc.org.nz. These gave the best times and routes.
   - hutbagger.co.nz/huts/<name>: newest dated comments
   - tramper.nz hut page and forum (often undated); routeguides.co.nz/places pages, never /routes
   - Blogs, hunting forum, news
   - Ruahine Users Group minutes (napiertrampingclub.org.nz), Te Araroa notes, council and forest owner pages
   - Ours: public access land, track lengths, Topo50
3. For each way in, get the start and parking, permission, distance, time each way (at least two parties if possible), route in order, hardest part, rivers, and how recent it is.
4. Compare sources. The newest dated first-hand report wins. Give both where they differ. Name the source of a fact that has only one undated source.
5. List what could not be found, or a page that would not open, in `gaps`.
6. Draw a map for every hut without a plain track (`scripts/research_map.py`). Keep DOC photos credited to DOC, and others with an open licence. Link to ones marked ©.
7. Reread every point against its source, write the notes, and fix the hut's line in `hut-access.json`. Run the tests and merge when checks pass.
8. Tell James2 the best option, what needs them, and the soonest recheck date.

## Template
One note per topic, in this order, those that apply: Best way in (compares the ways) / Permission / each way in / Rules / Hazards and navigation / What the hut is like.

## Rules
- New Zealand dates. `checked` means every point was read at its source that day. A recheck changes `checked` and `recheck`, never `added`.
- Recheck after 1 month for permission, closures, slips and logging; 6 months for hut state, road and season rules; 12 months for routes and times.
- Mark our estimates. No weather, river levels or DOC alerts, as the site shows those live.
- Never a private person's name, number or address, even if a blog prints it. A club's published contact is fine.

## Done so far
Every North Island hut on the site (251) has notes. The South Island has none, and it was offered and not picked.

About 47 notes fall due on 27 January 2027, about 207 more on 27 June and 185 on 27 December. The `recheck` dates in `research.json` are the true list. Ones to look at first in January:
- Tararua: Ōtaki Gorge Road, Ōhau Gorge slip, Tarn Ridge Hut (water damaged, replacement not confirmed), Totara Flats slip, Mangahao Flats track, Waiotauru slips
- Ruahine: Iron Gate and Kelly Knight tracks, Aranga Hut, Mokai Road, Purity permission, Hapi Daze replacement, No Man's Road ballot
- Remutaka and Aorangi: Jacob's Ladder reroute, farm access at Western Lake Road, Tauanui Hut's state, Cameron Hut track
- Further north: Kaweka road closures, Hauhungaroa locked gate, Pirongia tracks to Pāhautea Hut, Daly's Clearing Hut replacement, Kauritatahi track, Nikau Flat, Kotepato and Tangihua permission

Upper Nina Bivvy moved 260 m down the valley: our marker and the track to it were moved by hand to DOC's new spot in December 2026, and baking the tracks again does the same. Leon Kinvig Hut moved about 600 m. Our marker is DOC's listed spot, probably the old one, so auto-bagging may miss it. Not found: a way in to Mangaotane Hut, the road to start from for Okui Hut, and what still stands of the 11 closed Te Urewera huts.

## Monthly recheck
A scheduled job on the 28th of each month, run from the old account when this was written. Don't start a second until James2 says the first is off.
1. Branch from the latest main. List notes with `recheck` on or before today in New Zealand, oldest first, with any left from earlier runs.
2. Do closures, slips, permission and roads first, then hut state, then routes.
3. Follow the process above, and try the `gaps` again.
4. Edit only what a source supports. If a source won't open, leave the note's dates so it stays due.
5. One-month notes get the 27th of the next month. A closure that is over moves to 6 or 12 months. A known date wins.
6. In big months, make one pull request per batch of areas.
7. Tell James2 only what matters to someone going: a track, road or hut closed or reopened, a slip, permission changed, a hut moved, burnt, replaced or removed. Huts they haven't bagged first. If nothing matters, say nothing. Always say if a run failed or couldn't finish.

## Tips
- DOC pages open with curl. Hut Bagger, tramper.nz and reports.wtmc.org.nz need a page reader, limited to about 100 reads an hour in the old account.
- Hut Bagger shows a sign-in page when the name in a link is wrong. Check it for a newer hut on the same site.
- DOC hut pages give a grid reference: compare it with our marker, as some huts have moved. DOC's media releases tell of new, burnt and rebuilt huts.
- Off limits on ttc.org.nz: see [guides-and-stories.md](guides-and-stories.md).
