# Maps and tracks

## Areas
- 936 huts in 33 areas, plus 42 map sheets (`near-*`) for land in no hut area. In `src/geo.js`, `REGIONS` is the hut areas only (badges, totals, photos) and `MAPS` is those plus the sheets. A tramp's region may be a sheet, so use `sheetOf`.
- The home ranges keep their old ids and are saved offline by default. New areas' topo stops at zoom 14.
- `scripts/hut_facts.py` refreshes bunks, closures and DOC links. Then change the date in the closed notice in `src/main.js`. Run `scripts/camps.py` with it, as closed campsites carry `CLOSED_AT`.
- Our own access notes cover the four home ranges. Elsewhere the site links to DOC's page.
- Mapzen elevation has a broken row across Aotea (Great Barrier). `bake_terrain.py` repairs it.
- Left out: town names on the 3D map.

## River levels
Checked 24 December 2026. Working: Greater Wellington, and Marlborough (the Wairau's levels are scaled estimates). Not usable then: Horizons (terms need written consent to republish), Waikato (login), Canterbury (sign-up key), Southland (no browser access), Hawke's Bay (server error, try again). No data server confirmed for Northland, Bay of Plenty, Gisborne, Taranaki, Tasman, West Coast or Otago. Those link to the council.

## Tracks
- LINZ is the base, then DOC, OpenStreetMap, Route Guides, tracings of LINZ's 1999 maps, and a few short recordings (`scripts/walked.json`, line only, with no dates or home points).
- OpenStreetMap, guide, old and walked lines are dotted and called unofficial. Plans never use the ones above 2,000 m.
- The track files are under ODbL 1.0. Keep the "© OpenStreetMap contributors" credit.
- After every `bake_tracks.py`, run `scripts/join_tracks.py` (it joins a cut at Tōtaranui), `scripts/climbs.py` and `scripts/bake_steep.py`. Rerun `scripts/mystery.py` after track changes.
- All 131 huts that had no track were looked for by eye on the 1999 maps. No need to search them again.
- No mapped track in the home ranges, when last listed: North Mangahao, North Ohau, Tauanui, Ellis, Kylie, Rockslide, Toka, Waterfall. Guided routes have since filled some, so check.
- Known gap: Boo Boo Hut and Pinnacle Bivvy (Hokitika) don't join in a plan. LINZ's line stops 209 m short.
- A mapped track that dips over an area's edge can be in two pieces.
- Looked at and not used: bigruns.wordpress.com and tararuask.com (no reuse terms), Outdoor Access Commission national tracks, Wilderness Magazine (personal use only), AllTrails (no automated reading).

## Tracks walked
Worked out live and never stored. Claude's choices: vehicle tracks count, unofficial and closed ones are coloured but don't count, and each area's total is every track on its map, so neighbours overlap.

## Road ends
- Summed up from about 65 DOC pages read on 24 December 2026. DOC has no single list.
- Recheck: North Egmont parking limits (end of December 2026); No Man's Road ballot and season, each year; Mangakukeke Road (Purity Hut), closed 1 June to 31 October; Ōtaki Gorge Road, closed by a slip since November 2026 and not expected to reopen until later in January 2027.
- No DOC access notes found for Manawatu River and Hinerua Extension roads (Ruahine), or Maude, Plymouth, Carrington and Auroa roads (Taranaki).
- Approximate: the Tauanui forestry gate. The Ōtaki Forks sign is at Boielles Flat, and cars may have to stop before it.
- Mokai Road: since 18 December 2026 DOC says not to follow the old orange triangles. Use the legal road.
- Tararua, 30 December 2026: nine more from DOC's pages. Left out: Abbotts Creek and Kaipaitangata Road, as we found no sure place for the car, and Gladstone Road (Mill Block), which is beside Poulton Drive. The North Manakau Road marker is at DOC's closed campsite, so cars may have to stop before it. The Scotts Road marker is the locked gate, placed from a public listing.
- Ruahine, 30 December 2026: seven more. Left out: Coppermine Road and Wharite Road, which are off the Ruahine map, and Paget Road, as its parking place was not found. Ngamoko Road is only named by DOC, with no parking details.
- Rest of the North Island, 30 December 2026: 61 more in Kaweka, Remutaka, Tongariro, Te Urewera, Whanganui, Pureora, Coromandel, Raukumara and Northland.
- Recheck: Kiwi Road and Mangapapa Road, closed 1 August to 31 October; Gribbon Road, closed 1 September to 10 October; Mangatepopo's 4 hour limit, late October to mid May; the Cape Brett track fee.
- Still from the map only, as DOC gives no sure start: the Plateau, Matakuhia and Pukahunui car parks (Whirinaki), Crawford Road, the Karangahake end of the North-South Track, the Waipapa Track, Old Kaimai Road, Ōtara Road (Te Waiti Hut) and Forest Road on Aotea. Rangihau Road is DOC's "rough 4WD road", with no parking details.
- South Island and Rakiura, 30 December 2026: 105 more, wherever DOC names the start clearly. Trilobite gives Chaffey, Cobb and Fenella huts a way in. About 150 South Island ones are still from the map only.
- Recheck (South): Dart Track slip; Anti Crow (Waimakariri) cut; Kiwi Road (Onamalutu); Tasman valley at Husky Flat; Rapid Creek bridge; Lees Valley closures (1 August to 30 September, and April); parking fees at White Horse Hill and Kepler; the Mount Fyffe, Rolling River and Skippers roads after storms.
- Left out (South): the Red Hills (State Highway 63), Baton Valley and Richmond Saddle roads, Dusky Trail, the Divide, Macetown, Klondyke Corner, Gillespie Pass and Courthouse Flat, as DOC gave no clear start or the map has no track from there. DOC's Lees Valley and Princhester pages hold phone numbers or emails: link, don't copy.
- A listed road end takes the place of every map-only one within 500 m, and the numbers in names such as "Road towards Boar Inn 8" then shift. Put each name it replaces in `aka`, or old saved plans open at the wrong place.
- "Kashmir Road" on the list is by the Daphne side road. Plans to Longview and Awatere start at "Kashmir Road car park".
- Drives, 30 December 2026: worked out for every listed road end but six: two on Rakiura and two on Aotea, which have no highway, West Arm, reached by boat, and Masters Shelter, across paddocks. They run to the nearest state highway by the easiest way, or to the edge of the area's map, where the page gives only the unsealed part. Unnamed unmetalled roads count eight times over, as they may be private and took the Puketitiri side of Kaweka a way DOC does not give. LINZ gives no number to SH 38 from Murupara to Aniwaniwa, so `scripts/bake_roads.py` adds it.

## Old maps
- From MapsPast: 1939, 1969 (gaps from 1959), 1979 and 1999. Keep the way requests identify the site: the page's referrer, and the user agent in `scripts/pack_old.py`.
- Zoom 14 is packed only beside huts and tracks. Closer in, tiles come from MapsPast.
- Gaps between scanned sheets are 254 white as often as 255, so 250 and up counts as a gap.
- Where a year has no sheet, the nearest other year shows inside a dashed line. Beige sea has no sheets.
- Old sheets sit slightly off today's map, so a hut drawn elsewhere may just be an inaccurate map.

## Turning the topo map
Written by hand in `src/turn.js`, because leaflet-rotate is GPL-3.0. It leans on private parts of Leaflet 1.9.4, so retest turning before upgrading Leaflet.

## Public access land
Data dated 2 December 2026, updated monthly by the Outdoor Access Commission, CC BY 4.0. To refresh, delete `.cache/land` and run `bake_land.py`. Colour is never a promise, and no colour means "ask first", never "forbidden".

## Hunting areas
- Taken from DOC on 31 December 2026: 1,917 areas and about 930 pages. Refresh before the roar (March and April) each year, or sooner. Nothing does this by itself.
- 75 of DOC's page links were dead, so those areas say DOC does not give the animals or dog rules.
- DOC is changing some data addresses during 2026. The hunting layer had already been renamed.
- The licence on DOC's published item is CC BY 4.0, and it says it covers permitted, restricted and prohibited areas. An older note inside the layer says only permitted areas should be passed on. We show all three, as DOC publishes all three and leaving out "no hunting" would be unsafe.
- Hunt logs and private spots came later the same day, also asked for by James2. They must never reach a shared plan, link or trip sheet. Recording runs and town maps were dropped: James2 says Garmin does that better.

## Phone signal
- The Commerce Commission's coverage files mark whole land parcels, so every forest park comes out as no signal. Don't use them inside parks. There, signal is worked out from line of sight to towers on OpenStreetMap: likely within 15 km, possible from 15 to 35 km.
- If someone reports real signal, or none, adjust those distances.
- Stripes mean likely and dots possible. The two maps and the key must match, so change all three together: the pattern and `signalShader` in `src/signal.js`, and `.lot.sig` in `style.css`.
- The official radio register wasn't used, as no reuse terms were found.

## Steepness
- Heights come from 20 m contours, so low bluffs are missing. The site says effort, not safety, and not for avalanches. Keep that.
- Only one of steepness, access land and rock colours shows at a time.
- Not tried: Otago, Fiordland, and the treasure map style.

## Treasure map style
A new layer that draws lines on the 3D map needs a colour for this style too (`wayColour`, `pathColour` and `treasure()` in `src/map.js`), or pale lines vanish. The topo map keeps its normal look, as people navigate by it. No Māori motifs or taniwha among the sea monsters.

## Water names
From LINZ and the New Zealand Gazetteer. The register has no sizes for bays, so how far off each shows goes by its kind of word. Open sea names are placed by hand.

## Paper maps
Magnetic north is worked out for the start of 2027. Redo it in a few years. The grid is ours, as the tiles have none.
