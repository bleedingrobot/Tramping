# Guided routes

README "Guided routes" and "A guide's times" say how it works. Routes are in `src/data/guided.json`.

## Rules
- Don't read routeguides.co.nz/routes automatically: its robots.txt closes it. James2 presses Download GPX and sends the file with the guide's words.
- Mark every section "either way". Don't ask, and don't call it assumed.
- Check climb, descent and hours for the way walked.

## Adding a file
1. Split it where lines meet, leave out sections already on the site, and name them.
2. Look for warnings and times in Tararua Footprints (Tararua only) or the hut research notes. For Ruahine, trip reports on tararualite.blogspot.com were useful.
3. Compare hut-to-hut ways before and after. A hut joined on one side only gives long detours.
4. Give each section its own page in `src/data/guidepages.json` (README, "Links to Route Guides"). The number in the file is one section's page, not the whole file's.
5. One pull request.

## The warning on plans
James2 asked on 30 December 2026 for plans to warn that Route Guides parts "need to be checked very carefully", naming the parts. Always shown, with no switch to hide it (Claude's choice). README "Parts to check" has the rules. 20 or so Tararua sections have no words of their own (`why`), so the warning says the site has nothing on them. Filling those in would make it better.

## Traps
- A file can hold every line twice, mix drawn lines with wandering recordings, or be empty.
- Recorded heights drift, so compare the ends with the ground.
- Ends are easy to swap when naming. A test checks hut and peak names.
- The site's own hours are too short on rough or overgrown ground. `src/data/guidetimes.json` holds better ones. Four of the Tararua ones have a time one way only. Party times include breaks.
- Hours already filled in on saved plans don't change.

## Files on the site (Route Guides number)
- Tararua: 679, 650, 713, 191, 671, 2275
- Remutaka: 77
- Ruahine: 492, 494, 2226, 462, 550, 415, 1462, 2659

## Lines drawn from maps, not walked
Their pages say so: rg-671-22, the first 200 m of rg-671-16, rg-77-13, rg-462-32, rg-550-25, and short ends on rg-550-1, rg-550-3, rg-550-24, rg-415-5 and rg-415-8.

## Known limits
- The West Peak spur line (713) stops about 300 m short of the Harris Creek bridge, so plans can't join it to the valley track.
- Whakanui Track's hours may be short: DOC says 7 h "to Wainuiomata" without saying where from.
- Upper Makaroro to Ruahine Corner: the site says about 5 h. A party took 7 h 30 with breaks, and the section's page says so.
- Papatahi Crossing starts at "Western Lake Road at Papatahi Crossing", not the plain "Western Lake Road".
- Kumeti Road to Kiritaki Hut takes DOC's hours, but its distance leaves out 1.3 km up Mangapuaka Stream.
- Left out: the closed piece of the Coppermine Track, and Comet Road (public road).

## Gaps still open, 29 December 2026
- No way in at all: North Mangahao Bivvy (Route Guides has nothing) and Tauanui Hut. There are no Aorangi files yet, and Washpool and Pararaki huts don't link to Sutherlands Hut.
- Missing links in the Ruahine: Herricks Hut to Dead Dog Hut; Forks and Te Ekaou huts to Kiritaki Hut; Triangle or Rangiwahia Hut to Pourangaki Hut; the farm stretches from Mill Road and Mania Road.

## Tararua Footprints
- The club's route guide, read on 27 December 2026, CC BY-NC-ND 4.0. Words are unchanged except that private people's names and phone numbers, quotations, menus and DOC boxes were taken out. Many entries have no date, and the page says to check.
- 56 of over 180 routes have a map line, worked out from mapped tracks and not drawn by the club. Tried with no good line: 5.9, 5.13, 5.15, 5.17, 9.4 to 9.6, 9.8, 9.17, 10.14, 18.1, 18.4, 18.7, 18.9, 20.7. Add places to `scripts/footprints_ways.json` to draw more.
