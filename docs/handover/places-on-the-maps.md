# Places on the maps

README has a section on each. True of nearly all of them, and Claude's choice: no badges, not plan stops (campsites are), and walking past only suggests a visit, never ticks it. Stories are in our own words with links. Pages were read on 27 December 2026.

## Lost huts
- **Missing from today's Topo50 and hut list does not mean gone.** Eight huts were added wrongly and taken off again: Passburn, Mokai, Rainbow, Track Burn, Acton, Mangatutara, Makino Bivouac, Aorere Shelter. Don't add them back. Barretts Hut (Southland) is private and standing. Check Hut Bagger before adding any.
- Hut Bagger titles many replaced huts "(old)". Some still stand (Pāhautea, Top Forks), or the page doesn't say (Manuoha, Anatoki Forks, Happy Daze, Port William, Waiopaoa), so they were left out.
- Say "old" or "first" clearly, so "lost" isn't read as today's hut being gone.
- Read so far: 1979 and 1999 for the whole country, 1969 for the home ranges only.
- Not placed: Mid Ōtaki Hut, the first Waerenga Hut, the old Nina Hut, the 1908 Routeburn Flats Hut.
- Te Urewera: 18 huts from a removal list are worded neutrally, as what became of each wasn't confirmed.
- Good sources: remotehuts.co.nz and Hut Bagger.

## Bridges
LINZ seldom says which footbridges swing, so many are just "footbridge". DOC's 2019 bridge list was deliberately not used, as DOC said releasing it didn't authorise publication. Recheck the four marked shut: the Whitcombe road end cableway, and the Percy Burn, Edwin Burn and Francis Burn viaducts.

## Waterfalls
From LINZ Topo50, which leaves out small falls and gives no height for about half. The Gazetteer files rapids as waterfalls, so those are left out.

## Campsites
The built-in ones are DOC's only. People can add their own (30 December 2026, asked for by James). Left out on purpose: nohoanga (for Ngāi Tahu whānui) and sites DOC doesn't mark as public.

## Hot springs and swimming spots
- LAWA's tested spots are used with its permission (December 2026): names, places, types and links only, never results, and always with credit.
- Recheck Awakeri (closed in 2026) and Mōrere (closed for long stretches).

## Giant trees
- The NZ Tree Register has no open licence: single facts only, linked, with no photos.
- Closed: Yakas. Private, look from outside: Old Goff, Karamea walking tree, Mauiakura, the Chook Tree. Position only close by: Hinehopu, Ngongotaha, H tree, Hakarimata, Kiriwhakapapa, Trounson. Not confirmed: whether the Tane Moana track is open.
- Sources disagree on the Kaniwhaniwha kahikatea's height, and the page tells both.

## Trout
- Fish & Game's terms allow no copying, so only facts in our own words, linked. Its access maps aren't used.
- Recheck each October: "designated" and "controlled" waters come from the 2026/27 rules.
- None found near Taranaki or Aorangi huts.

## Plane wrecks
- Crashes from the last 50 years are left out, and a test checks. No directions to the sites.
- Only Shingle Slip Knob and Fighting Bay are placed from LINZ. The rest come from descriptions, 200 m to 3 km off, and say so.
- Sources differ by a day on the Taranaki Ventura (3 or 4 October 1944). The gazetteer's 1940 for Johnston Peak is wrong: it was May 1942.
- Parawai Tramping Club's PDFs on eight Tararua crashes are the best source not used. Their site closes them to automated reading, so they are only linked.

## Lighthouses and shipwrecks
- Placed from a description: French Pass, Centre Island, Rainbow Warrior memorial, SS Wairarapa graves, HMS Buffalo, SS Penguin, Taiaroa (1886), Surat.
- Two LINZ "wrecks" up hills are aircraft, and are with the plane wrecks.
- Recheck: East Cape (closed by slips), the Matiu/Somes lighthouse track (closed), Honeycomb Rock (lambing closure in September and October), and the disputed way to Hananui II.
- Pages ask people to leave everything, as the law protects wrecks from before 1900.

## Old tramways and mines
- Called "relics" in the code. Weakest positions: Karapoti, Sawmill Flat, Papa Creek log hauler, Waikawa mill, Haast mica road, Mangahao to Makahika tramline. Nothing found for the Aorangi Range.
- Left out on purpose: Puhipuhi mercury mines, Snowy Battery and the asbestos mine (poisoned or closed), Pike River (a memorial), May Morn tramway (no access facts).
- Closed when read, so recheck: Boars Head Mine track, Kirwans loop by Capleston, one Goldsborough tunnel, part of Charming Creek.

## Glowworms and caves
- Never add caves in bulk. `scripts/caves.json` holds what was left out and why.
- Recheck: Abbey Caves, Aranui, Limestone Creek, and that the guided tours still run. No glowworm place with open access was found in the Wairarapa.

## Mystery spots
Every fact is worked out from data in the repository, with no invented stories. A spot that moves over 100 m gets a new id, and an old live find no longer shows.

## Explorers
Lines are best guesses, the easiest way between places the accounts name. Don't present them as the exact route, or one to walk. Rerun `scripts/explorers.py` after changing a story, or a test fails.

## Strange tales
Many pins are rough, and say so. Māori stories are kept out of this layer on purpose. Wilderness magazine's "Haunted huts" article is behind a paywall and wasn't read.

## Māori stories of the land
- Only stories the iwi themselves published, credited by the iwi's own name, and linked to their words. No versions collected by others. Short summaries, never copied text. Showing full words would need each iwi's permission.
- Some places were left out because access is restricted, there are burials, or the content isn't suited to the site. Ask before adding a place the source treats as tapu.
- Not covered yet: Waikaremoana and Hikurangi. Documents not found: Ngāruahine, Ngāti Apa ki te Rā Tō, Maungaharuru-Tangitū, Ngāti Rārua.

## Place name stories
About 3,550 names only link to the register, because their text quotes a book in copyright or points to Ngāi Tahu's Kā Huru Manu atlas. Using those words needs permission, which hasn't been asked for.

## Tides
- The tables end on 31 December 2028. Before then, change `YEARS` in `scripts/tides.py` and run it.
- Recheck DOC's low tide rules about yearly. DOC's Whangamumu page contradicts itself, and the site says so.
- Plans are judged as if leaving at 8 am without stops. Not included: Te Araroa and council estuaries, Cathedral Caves.
