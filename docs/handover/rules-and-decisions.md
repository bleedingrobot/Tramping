# Rules and decisions

As of 29 December 2026 (NZ).

## James2's rules
- The entire site must work offline. A new feature works with no reception, or says plainly that it needs a connection.
- Graphics and looks are very important.
- Merge pull requests without asking, once checks pass, then say so.
- Always start from `origin/main`. Run no more than two jobs at once. Group small fixes into one pull request.
- Don't wait for a deploy or schedule a check on it: say "merged, deploying" and stop. Check the live site only for changes to sign-in, syncing, backups or the database, or when James2 reports a problem.
- Use lower effort or a smaller model for routine fixes.
- Hut research follows one process and template, goes into that hut's notes on the site, and records the date added. See [hut-research.md](hut-research.md).
- Visitors start with an empty record.
- Direction: guided tracks are always fine both ways, whichever way the GPS was recorded. What matters is that climb, descent and hours are right for the way planned.
- Old huts stay on the lost huts map even where a newer hut stands there now.
- Keep features close to hand. A screen saver buried in a menu was called too complicated.
- Offer new visual ideas as something that can be switched on or off.
- Talk in short, plain English.

## Hidden on purpose
Hidden, not deleted. Don't bring them back unless asked. The switches are in `src/main.js`.
- Find my next trip: `FIND_NEXT`
- Finish an area (the fewest trips): `FEWEST_TRIPS`
- Food and fuel, with the gear list weights: `FOOD_AND_FUEL`

"Where this weekend" stays.

## In progress on 29 December 2026
- Separate switches to hide Route Guides lines and GPS recordings, so real tracks under them can be seen. Check whether it is merged.
- North Mangahao Bivvy (Tararua) and Tauanui Hut (Aorangi) have no way in on the maps, though the bivvy's page now names Scotts Road. For the bivvy, drawing a line from the research notes (Scotts Road, Punga Hut) was offered. No answer yet.
- The monthly recheck of hut research still runs from the old account. Don't set up another until James2 says the old one is off.
- Ice Age: the Southern Alps ice file is still to be added. See [guides-and-stories.md](guides-and-stories.md).

## Look and feel
- Style: dawn-lit 3D terrain, bush green, tussock cream, hut orange, Barlow Condensed. Build on it, don't replace it.
- Art: vintage New Zealand travel poster, screen print, flat shapes. All 936 huts have day, night and snow paintings, and every hut area has a poster. Wording, hut descriptions and recipes are in `scripts/art`.
- Draw original art. No permission was found to reuse the reference pictures. DOC photos were only looked at.
- Guessed colours, as no photo was found: Island Forks Hut, North Mangahao Bivvy and the last 32 huts in `scripts/art/huts-nz.txt`.
- `"art": false` on a hut or `"poster": false` on an area means no painting yet. Take it off in the commit that adds one.
- Relighting uses extra terrain pictures from `scripts/bake_terrain.py`. Remake them if the terrain changes.

## Where buttons go
README "Finding things" has the rules, and a test fails if the map gets more buttons.
- Six map buttons on a phone: Layers, topo, location, SOS, photos, More. Settings and the screen saver are under More.
- What gets used most is a guess, as nothing measures it. If the screen saver is missed, put it back beside the map.
- The wider left panel on a computer or iPad is kept per device, not synced. 320 px of map always stays.

## Proven on a real phone
Google sign-in, map smoothness, and adding a Garmin walk with photos on it.

Everything else was tested in a phone-sized browser. Not reported on yet: compass, camera, photo locations through Files, bird calls, video sharing, a full offline download, watch courses, low battery mode, joined tramps, live mystery finds, the glowing plan and paper maps on a real printer. Syncing new kinds of item between two signed-in devices is also untried.

Many details were Claude's choice and James2 was not asked. These notes mark them "Claude's choice", so change them freely if James2 says otherwise.
