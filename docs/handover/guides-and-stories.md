# Guides and stories

## Emergency guide
- Advice comes only from official New Zealand sources, named on each page. Recheck about yearly (next: December 2027), phone numbers and satellite texting first. In December 2026, 111 by satellite text only worked for people registered with Police for 111 TXT.
- Weak spot: helicopter advice is from LandSAR's 2010 field guide, which says approach from the side. Federated Mountain Clubs says the front quarters. Both say never behind, and wait for a thumbs up.
- No whistle code, as no New Zealand source was found.
- `src/gridref.js` gives Topo50 grid references for any place.

## Birds
- Nobody has listened to the calls. They were picked from pictures of the sound. If one is poor, change it in `scripts/birds/sources.json` and run `scripts/birds/media.py`.
- No call yet: harrier, tokoeka, scaup, mallard, grey duck, banded dotterel, black shag, little shag, white-faced heron.
- Search iNaturalist by exact taxon id. Its name search mixes species up.
- Keep the credits on each page.

## Plants
- Descriptions are Claude's words from general knowledge. Checked against sources: poisonous and stinging plants, tree ferns, toetoe and pampas, mānuka and kānuka, and Māori names where iNaturalist had them. The rest wasn't checked line by line.
- GBIF counts mountain toatoa under tanekaha. `scripts/plants/likely.py` takes it off.

## Rock
- GNS Science's 2023 map, CC BY 4.0. GNS's general website terms forbid copying, so use only data with its own licence.
- The plain names and "how it formed" words are Claude's own, not checked by a geologist. Edges can be a few hundred metres out.

## Night sky
- The Milky Way picture is made from Gaia data, CC BY-NC 3.0 IGO: fine while the site is non-commercial.
- Only Māori star names found in Te Ara or Te Aka were used.
- Unproven: pointing a real phone at the sky.

## Ice Age and lost birds
- Still to do: the Southern Alps ice. Someone must download `lgm_thick.tif` (113 MB, doi 10.17632/78djdtkpgv.1, CC BY 4.0) in a browser, as Mendeley blocks scripts. Then run `scripts/bake_ice.py` with it, and the "still to come" wording goes by itself.
- Ruapehu and Tongariro ice is our own simple model, and the two Tararua glaciers are drawn to published sizes. No geologist has checked them. Taranaki's glaciers are unknown.
- Lost birds are placed by region and height, not by fossil finds at each hut. New Zealand Birds Online's pictures may not be reused.

## Hut histories and trip reports
- README "Hut histories", "Then and now" and "Trip reports" give the clubs' terms. Credit the club on everything used.
- The Tararua club's robots.txt closes /TripReports, /TrampingReports, Tramper issues and everything under /pmwiki/uploads. Don't work around it. Open: /Category/Tararuas, /TTC, /TararuaHistory, /TararuaFootprints and /Photos.
- Its [archives policy](https://www.ttc.org.nz/Governance/ArchivesPolicy) expects sources cited and a copy of finished work given to the club.
- Hut articles by year and page: https://ttc.org.nz/TararuaTramper/Index-Huts-Track-Works. No history was found for North Mangahao Bivvy or Waikuku Lodge.
- Wellington club: reread https://reports.wtmc.org.nz/places to refresh the counts. Its older text is unproofread scans, and reports name private people: never copy members' names. The journals' other pages were not read.
- One slide titled "Te Matawai Hut" was left out, as it may show another hut.
