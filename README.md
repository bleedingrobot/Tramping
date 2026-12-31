# Hut tracker

A hut bagging and tramp planning site for all of New Zealand, on a 3D map of each area.

- **Huts:** 936 huts in 33 areas. Tapping the area's name at the top opens a map of the country, and typing a name finds a hut anywhere. Tap the hut icon to bag one, then add a date, notes, who you went with and what shape the hut was in. Each bagged hut counts its visits: recorded tramps that pass it are counted by themselves, and others can be added by hand (`src/visits.js`). Dates within three days are one visit, and the hut totals still count each hut once.
- **Plan:** days, stops and hours, with daily totals, distance and climb along the tracks, and how many new huts the trip adds.
- **Steepness and climbs:** both maps can be coloured by how steep the ground is, and a plan shows the shape of its way with its hardest climbs, marked on the maps too (`src/steep.js`).
- **Hidden for now:** "Find my next trip" (`FIND_NEXT`), Finish an area (`FEWEST_TRIPS`), and Food and fuel with the gear list weights (`FOOD_AND_FUEL`). Set these in `src/main.js` to `true` to show them.
- **Where this weekend:** the forecast for the next ten days beside the new huts in each area someone would drive to, with the best trips first (`src/where.js`). The areas are chosen on the page and kept on the device only. Nobody's home is asked for or stored.
- **Finish an area:** the fewest round trips that bag every hut left in an area, each in its own colour on the map, and which huts no trip reaches and why (`src/finish.js`).
- **Night sky:** the stars, planets, moon and Milky Way over the real hills at any hut, for tonight, any other night or each night of a plan, with when it is dark and when the moon clears the ridge (`src/look/night.js`).
- **Road ends:** 232 car parks and track starts, with directions, access rules, the huts each one leads to and the roads in. They are marked on both maps, and a Drive button opens Google Maps with the way there.
- **Campsites:** DOC's 324 campsites are marked on both maps, with what is at each one and how to get there. They can be stops in a plan (`src/camps.js`).
- **Waterfalls:** the ones on LINZ's Topo50 maps, on both maps, with their height and the nearest track, to tick off when you have been (`src/falls.js`).
- **Swingbridges and cableways:** the footbridges, swingbridges, walkwires and cableways on tracks, with their length and what they cross, to tick off, with badges for the count (`src/bridges.js`).
- **Tide times:** 29 beaches, estuaries and river mouths on coastal walks where the tide decides when you can pass, with the hours to cross on any day. They are marked on both maps, and a plan that reaches one at the wrong time says so, says when to set off instead and offers first days that fit (`src/tides.js`).
- **Hot springs and swimming spots:** on both maps, with what is known about getting in, the nearest track, photos and a tick for the ones you have been to (`src/dips.js`).
- **Lighthouses and shipwrecks:** 64 lights and 52 wrecks on both maps, with their stories, how to get there, low tide times where they matter, photos and a tick for the ones you have been to (`src/coast.js`).
- **Old tramways, gold diggings and mines:** on both maps, with their stories, what is left to see, the nearest track, photos and a tick for the ones you have been to (`src/relics.js`).
- **Follow the explorers:** twelve early journeys over the ranges, flown on the 3D map with the story told place by place (`src/explorers.js`).
- **Lost huts:** where huts used to stand, on both maps, with what became of them, their stories where there are any, and a button to see them on the old map (`src/lost.js`).
- **Glowworms and easy caves:** 36 places for a night walk or an easy look underground, with when it is dark enough, how to look without harm, and a tick for the ones you have been to (`src/caves.js`).
- **Giant and famous trees:** 54 of the biggest, oldest and best known trees, on both maps, with their size beside a hut and a person, their stories, how to get there and a tick for the ones you have been to (`src/trees.js`).
- **Trout near huts:** 65 rivers and lakes near huts that DOC or Fish & Game say hold trout, on both maps, hut pages and plans, with the extra licences some need and a link to the current rules (`src/trout.js`).
- **Mystery spots:** 1,262 places beside tracks that stay off the maps until someone has walked past them, with riddles and clues under Explore (`src/mystery.js`).
- **Plane wrecks:** where aircraft came down in the ranges between 1934 and 1963, on both maps, with what happened, who was aboard and what is left (`src/wrecks.js`).
- **Gear list and trip sheet:** each plan has a packing list that carries over to the next one, and a one-page sheet to print or send to someone at home (`src/sheet.js`).
- **Food and fuel:** how much food and gas a plan needs from its days, climb, people and spare days, added to the gear list with what the pack weighs each morning. The sums and where they come from are at the top of `src/food.js`.
- **Send to your watch:** saves a plan, or one day of it, as a GPX file that Garmin Connect opens as a course (`src/gpx.js`). Legs with no mapped track are straight lines, and the page says which. Garmin's own key can't add courses, and Chrome won't share GPX files, so it is a download.
- **Straight to the watch:** the same page sends a plan, or one day of it, to the Hut Tracker app on a recent Garmin watch (`src/watch.js`, `src/fit.js`, `supabase/functions/watch`). The watch is linked once with a code. It needs a connection, and the app is a private beta for now. See `watch/README.md`.
- **Today:** on the days of a plan the site opens with the time to the next hut, today's way, the light left, the saved weather and words to copy into the hut book (`src/today.js`). Someone's place on the way comes from the phone's position or a tap on a stop, and is kept on that device only.
- **Looking back:** a tramp, photos or a hut from this day in a past year, or within three days of it, above the hut list (`src/back.js`).
- **Go or no-go:** grades each day of a plan at its highest point, offers better days, and finds trips in the areas kept on the device with better weather.
- **Guided routes:** routes someone has written up, each with a start, a finish and a way round, shown by arrows on both maps. Add a GPX file from NZ Route Guides and paste in its words (`src/guided.js`).
- **Tramps:** link Garmin to bring them in directly, or add FIT, GPX or zip files. Recordings that follow on from each other over days are joined into one tramp: by themselves when they are added and each starts within 1 km of the last, or after asking when the gap is up to 15 km. Any others can be joined by hand from a tramp's page, by tapping their lines or from a list. A joined tramp can be separated again (`src/join.js`). Huts within 150 m of the track are bagged with the date, legs are timed hut to hut, and each tramp can be replayed as a flyby. **Make a video** asks which photos to put in, up to 30, and keeps the answer with the tramp (`src/look/pick.js`).
- **Old maps:** a line that slides across the topo map, with 1939, 1969, 1979 or 1999 on one side and today on the other (`src/sweep.js`, `src/old.js`). Today's tracks are left off the old side, and today's huts stay on both, so a hut drawn with no marker has gone. The four home areas are saved with today's maps. The rest of the country is a separate download, asked for in Settings under Maps on this device. The packs share out the tiles where areas overlap, so it is all or nothing. They hold zoom 14 beside huts and tracks only, so elsewhere the closest look comes straight from [MapsPast](https://mapspast.org.nz), with its owner's permission. Where MapsPast has no sheet from a year, the nearest other year that has one shows instead (a 1949 series for most of 1939's gaps), with a dashed line round it and its year on it (`src/data/old-gaps.json`).
- **Someone at home:** a private link for one person, with the way, the huts, when the party is due out and when to call 111 (`src/home.js`).
- **Sharing a plan:** sends a copy of a plan to someone else on the site, picked from a list or by email address, for them to add to their own (`src/give.js`).
- **Tramp stories:** a tramp's words, photos, map and hut stamps as a page to share, or a year of them as an A4 yearbook to print (`src/story.js`, `src/yearbook.js`).
- **Tracks walked:** every track a recorded tramp has covered turns orange on both maps, with a percentage for each area and what is left of each named track (`src/walked.js`).
- **Te Araroa:** how much of the national trail the recorded tramps have covered, section by section, on both maps (`src/araroa.js`).
- **Tapping a tramp:** a tap on a recorded tramp's line, or on an orange track it walked, opens that tramp on either map. Where several share the track it lists them to choose from (`src/tap.js`). A tap on any other track, or on a guided route, says what it is, with a button to open its page. With a mouse the pointer is a hand to drag with, and an arrow over anything on the map that can be clicked (`src/hover.js`).
- **Photos:** each goes on the map where it was taken. A Google Takeout copy can be searched for photos near the huts and tracks of any area, or taken during a recorded tramp (`trampFinder` in `src/near.js`). Those with no location are offered by date (`dayFinder`), and a table says what happened to the rest.
- **Challenges and badges:** a sewn patch for finishing an area, bagging the tops, winter visits, distance and more, each showing how far along it is and which huts are left.
- **Day walks:** DOC's 1,218 walks that take a day or less, the nearest first, with their time, grade, alerts and a Drive button (`src/walks.js`). Recorded day walks have their own count and badges. Away from the hut areas the panel leads with them, under the name of the place in view (`src/whereabouts.js`).
- **Birds:** the ones likely at each hut, with photos and calls, to tick off as heard or seen. Bird, under More beside the map, looks one up by size, colour and place, starting with what is likely near you (`src/birds.js`).
- **Track notes:** signs for slips, windfall, river crossings, campsites and the like, dropped on the map with or without reception. A plan, a suggested trip and the trip sheet list the ones on their way.
- **Hut histories:** who built a hut, what stood there before and what has happened since, on the pages of the Tararua and Aorangi huts and a few elsewhere (`src/histories.js`).
- **Trip reports:** links from hut pages to the Tararua and Wellington tramping clubs' reports of trips there (`src/trip-reports.js`).
- **Then and now:** the Tararua and Wellington tramping clubs' old photos of a hut with your own beside them, a slider between the two, and a camera that shows the old photo so you can take the same view (`src/then.js`).
- **Place name stories:** a sign on each peak, river and place whose name has a recorded origin, on both maps, with a page to read, a list for each area and the nearest ones on each hut's page (`src/names.js`).

## Finding things

The map has six buttons on a phone, plus old maps while the topo map is open. A test fails if that grows, so a new feature goes in one of these places instead:

- **Layers** (`src/menu.js`): something drawn on the map. Add it to `LAYERS` as well as the switches below.
- **More:** a tool used from anywhere, such as naming a bird. Its buttons are in `#moremenu` in `index.html`.
- **Explore tab** (`exploreView` in `src/main.js`): something to read or look through. A switch that hides a sign on the map leaves its page there.
- **Plan tab** and a plan's own page: what helps to prepare. A plan shows what could stop the trip above its days, and the rest under them. Each plan in the list names every hut it stops at or goes within 150 m of, in walking order (`hutsPassed` in `src/analyse.js`). "New huts" counts only its stops. With three plans or more in an area, they can be filtered by days, walking hours, new huts and whether a date is set (`picked` in `src/planned.js`).

The Huts and Plan tabs start with the hut list and the plans, so put nothing long above those. Adding tramps from Garmin or a file is a page of the Tramps tab. A hut's page has a row of buttons to its parts, made from its headings by `PARTS` in `src/main.js`.

On a computer or tablet the panel's edge has a handle to drag it wider (`src/widen.js`). The width is kept on that device, not synced, and is the CSS variable `--sheet`, so place anything beside the panel with that.

Settings is under More (`src/settings.js`): map style, which maps to keep on the device, a switch for each detail, sign-in, backup and shared links. A new switch goes in `SWITCHES` in `src/look.js` and in one of the `GROUPS` in `src/settings.js`.

Records are kept in the browser (IndexedDB) and synced when signed in. With the site open twice on one device, each save first takes in what the other copy saved, item by item (`src/store.js`). Backups are made and loaded from Settings. A new browser starts with an empty record.

**Find a hut**, at the top left of both maps (`#seek`, `findHut` in `src/main.js`), opens the Huts tab's own search with the cards above it out of the way. It covers every hut in New Zealand and works offline. Choosing one moves both maps there. Enter opens the first match. It hides while something else needs that corner, or while stops are being picked.

## Picking stops on the map

`src/picker.js`. With a plan open, a tap on a hut, campsite or road end on either map puts it in the plan instead of opening its page, and a bar shows the day so far with Undo, Next day and Done. A road end becomes the start if the plan has none. The hours come from the tracks. The Pick stops on the map button does the same without a first tap, and moves the panel out of the way on a phone. A plan with no stops moves to the area of the first place tapped; after that it stays in one area. Links in the panel still open a place's own page.

A tap on a track sends the plan along it, junction to junction, before the next stop. It starts from whichever end is nearer the last stop; Turn round, or a second tap, sets the other direction. It is kept in the leg as `via`, two points along the track in walking order, and `findWay` in `src/network.js` joins the chosen tracks by the quickest way, doubling back only when nothing else joins up. Closed tracks are never used.

A plan's `start` is '' when it has no date, which every page that uses it allows for.

**Plan completed**, at the foot of a plan, bags its huts and sets `done` to the day it was pressed (`finishPlan` in `src/main.js`). The plan stays in the record and syncs as before, but leaves the plan list, the planned tramps on the maps, Today and Get ready to go (`notDone` in `src/planned.js`), and is listed by date with the recorded tramps on the Tramps tab. Its page there is to read, with notes that can still be written, and **Move back to my plans** undoes it, leaving the huts bagged. If someone at home still has a live link, the finished page keeps the I'm out safe button.

### The open plan on the maps

The plan that is open glows pink on both maps, with arrows running the way it is walked and a light that goes from start to finish (`src/glow.js`). `showPlan(legs, walk)` takes it as `walk`; anything in `legs`, such as the plan's climbs, is drawn over it. Keep that pink (`GLOW`) for this alone.

- Between two stops with no known track there is only a straight line of pale dots, with no glow, arrows or light, so that nobody takes it for a way to walk. On the 3D map it goes through the air, as a line on the ground bends with the hills. The plan says so under the stop.
- Where a track is walked both ways, each set of arrows keeps to the left of the line, so out and back can be told apart.
- What moves is on a canvas of its own over each map, about 30 times a second, so neither map is drawn again for it. It stops while its map is out of sight.
- With low battery mode, less movement asked for by the device, or Moving arrows on plans turned off in Settings, the arrows stand still and the light is gone. Call `glowAgain` on the maps after a change to any of these.

### Flying a plan

**Fly this plan**, under a plan's figures, flies the 3D map along the whole way before it is walked (`flyPlan` in `src/main.js`, worked out by `flightOver` in `src/planfly.js`). It names the day and the leg, and counts up the plan's own distance and hours. Each hut's painting comes up as it is reached, and the flight waits where a night is spent. A stretch with no track is flown in a straight line and says so. It uses only what is on the device. It is also on a plan someone has sent, before it is added.

## Welcome tour

`src/tour.js` shows someone new around in five steps, each lighting up a real part of the page: choosing an area, ticking off huts, planning, saving maps and the map buttons. It opens by itself once on a browser with an empty record. Settings has a button for it, and `/#tour` opens it from a link. If a step's button moves, change its `at` in `STEPS`.

## Treasure map

The fourth map style, picked in Settings: the 3D map as a pen drawing on old paper. The topo map stays as LINZ prints it, because people navigate by it.

- **The ground** (`src/look/ink.js`) is drawn by the shader from the `-plain` pictures, which only say what grows where, and from the slope of the land. The strokes run downhill and are redrawn finer as the view comes closer. Ripples follow the coast from a chart worked out from the country's heights.
- **The drawings** (`src/look/glyphs.js`) are mountains, hills, bush, sheep, ships and monsters that stand up wherever the view is from. They sink into the ground between 34 and 21 km, where the real hills take over. Real peaks carry the mountains and real bush the trees; the sea creatures are for fun.
- `python scripts/treasure.py` works out where they go, after `bake_beyond.py`. `node scripts/art/treasure/draw.mjs` draws them all in code onto `public/art/treasure.webp`. A new kind goes in both, in `KINDS` and in `SIZE`.
- Moving sun and weather are off in this style, as they are in Bright sun.

## Low battery mode

Low battery under More beside the map, or the switch at the top of Settings, turns it on. Chrome also lets the site offer it once when the battery falls to 20%. It is never turned on without asking. `src/low.js` holds the choice, on this device only and apart from the settings, which it never changes: anything that behaves differently asks `low.on`, or `still()` for things that move by themselves.

- Only the topo map is shown, and the 3D map is not even loaded if the site opens in this mode. Flybys, videos and the screen saver say why they don't play.
- The position is looked up every two minutes, for as long as it takes to get within 25 m, and only while the map or the Today page can be seen (`save` in `src/gps.js`). The strip over the map says how old it is and has an Update button.
- Downloads and syncing that start by themselves wait, and a download never keeps the screen on. Anything someone asks for still runs. DOC alerts are still fetched when the site opens.
- The dark map is a CSS filter over the tiles and lines, so anything drawn in those panes must still be told apart when turned round. It has its own switch, for strong sun.

With or without this mode, the 3D map stops its drawing loop while the topo map covers it: call `map.wake()` when it comes back into view.

## Syncing

Sign-in is with Google only. `src/sync.js` keeps devices the same through a Supabase project, using the table in `supabase/migrations/`. `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (the publishable key, never the secret one) point a build at another project. Each hut, plan, tramp, photo, track note and leg time syncs separately, and the latest change wins.

## Nightly backup

Each night at 14:20 UTC the database copies whatever changed in `items` into `backup.items`, and calls `supabase/functions/backup/` to copy new photos into the private R2 bucket `tramping-photo-backups` (`supabase/migrations/20261227000000_backup.sql`, `20261230020000_photos_r2.sql`). No browser can reach either. Nothing is cleared, and photos stop being copied when R2's free 10 GB is nearly full. It first moves over any picture still in Supabase's own storage. Pictures from Google Takeout are not copied, because the originals are still in Google Photos and there can be thousands (`20261228000000_takeout_photos.sql`). To get a deleted one back, find it with Takeout again rather than with `restore`, which would bring back its place and caption without the picture. Garmin keys and share links are left out. `select * from backup.runs order by at desc` shows how each night went.

To put things back as they were at a moment, run `select backup.restore('<user id>', '2026-12-27 09:00+13')` in the SQL editor. Add `array['visit']` for some kinds only, and an array of ids for single items. Later additions stay, and devices take the change in at their next sync. The record's copy is in the same Supabase project, so it does not help if the project itself is deleted: Settings, Backup saves a file for that, without photos.

## Badges and track notes

`src/badges.js` works badges out from the record each time, so nothing about them is stored or synced. To add one, add a line there with a painting from `public/art` for its patch (`src/look/patches.js`). Season badges need a date: the date a hut was bagged, or a recorded tramp that passed it. Snow is not recorded anywhere, so June to August stands in for it.

`src/pins.js` holds the track notes. A plan lists those within 250 m of its way or 400 m of a stop. `src/placer.js` is the map with a cross, shared with photos. A track note starts on what the map already shows, and moves to where a phone is only if that is in view.

## Birds

`src/data/birds.json` lists the birds, with credits for each photo and call. `public/birds/` holds the media and `huts.json`, the birds likely at each hut, all saved on every device (about 13 MB). Ticks are kept in the record as `birds`, by hut and bird.

`scripts/birds/likely.py` counts open GBIF records (CC0 and CC BY) within about 10 km of each hut since 2000. Records are thick where people go birding and thin elsewhere, so it is a guide only. To add a bird or change a photo, edit `scripts/birds/sources.json` and `src/data/birds.json`, then run `scripts/birds/media.py <bird>`. Use exact species when searching iNaturalist: its name search mixes up species. Birds with no clear, open recording have no call.

## Trees and plants

`src/data/plants.json` is the guide: what each plant looks like, what it is mixed up with, warnings, and the answers `fits` in `src/plants.js` matches (`form`, `leaf`, `long`, `signs`, `colours`, `where`). `care` marks the ones that poison or sting. `public/plants/` holds the photos and `huts.json`, the plants likely near each hut, all saved on every device (about 18 MB). Finds are kept in the record as `plants`, one for each plant.

`scripts/plants/likely.py` counts open GBIF records (CC0 and CC BY) around each hut and favours plants that suit its height, so it is a guide only. Run it again after adding, removing or reordering plants, as `huts.json` goes by their numbers. To add a plant or change a photo, edit `scripts/plants/sources.json` and `src/data/plants.json`, then run `scripts/plants/media.py <plant>`. Photos are CC0 or CC BY from iNaturalist, from records other people have confirmed, searched by exact species number.

## Trip totals

`src/totals.js` adds up a plan's distance, climb, descent and hours, and puts them in words. The plan's page, trip sheet, Someone at home page and email, paper maps and watch files all use it, so they always agree. A leg the map has no track for is left out of the distance and climb, and the words say which.

## Shared links

`src/share.js` makes the links, and `share.html` is the small page they open. A link shows a copy that is only sent when someone presses the button, and a later change waits until it is sent too. The copies are in the table `shares`, which browsers can only read for their own account. Whoever holds a link gets its copy from the Supabase function in `supabase/functions/share/`, which needs the exact 128-bit id, never lists anything, and gives photo addresses that last an hour. The id comes after the `#`, so it does not reach web server logs. Turning a link off deletes its row. A trip's link also ends three weeks after the time to call for help.

A story leaves out clock times and heart rates always, and by default the first and last 500 to 900 m of track, photos taken there or with no place, and who came along. Anyone signed in can write a row, so `cleanTrip` and `cleanStory` check everything a link sends and the pages escape it.

A plan's link can be emailed (`src/tell.js`). The site sends nothing itself: **Write the email** makes or updates the link, then opens a filled-in email for the person to check and send. On a computer that is Gmail's compose page, in the account they sign in to the site with, because a `mailto:` link does nothing on a Mac with no mail app set up. On a phone it is `mailto:`, because Gmail's compose address only shows the inbox there. Saved addresses are items of the kind `person`, so they sync and are backed up with the rest of the record, and are never part of what a link shows. A plan's `tell` lists who is ticked.

"I'm out safe" can be pressed with no reception. It is kept on the device and sent when the site is next open online.

Deploy the function by hand when `supabase/functions/share` changes, with JWT checking off, since readers are not signed in.

## Sharing a plan with someone on the site

`src/give.js`. Share this plan, on a plan's page, sends a copy to other people who sign in to the site: ticked from a list of everyone signed up, or by typing the Google address they use. It waits at the top of their Plan tab until they add it or turn it down, for up to 60 days. An added copy is an ordinary plan of their own, and a change on either side stays there. Sending again offers the new version as another plan. The site sends no email.

When someone opens the site and a plan is waiting, a pop-up (`#gift`) shows who sent it. **See the plan** opens a page to look it over before adding it. It comes up once per plan on each device, and waits while a flyby, the tour or anything else has the screen.

`src/notify.js` adds a notification for when the site is closed, switched on per device under Settings, Sign-in, or from the pop-up. A new row in `plan_offers` makes the database call the function in `supabase/functions/push/`, which sends it through the browser's own push service, and `src/sw.js` shows it. The tables and functions are in `supabase/migrations/20261229090000_push.sql`. The function made its own signing keys, kept in `push_keys`: if they are ever lost, everyone has to turn notifications on again. Signing out turns them off on that device. An iPhone only allows them once the site is on the Home Screen. Deploy the function by hand when its folder changes, with JWT checking off, as the database calls it with a key from the vault.

`planCopy` picks out what goes: name, area, first day, stops, tracks and hours, and the notes only if ticked. Rescue details, saved people and the gear list never go.

The copies are in `plan_offers`, which no browser can read. The functions in `supabase/migrations/20261229030000_plan_offers.sql` are the only way in. People are who Google says they are (`auth.identities`), because someone can change their own details in `auth.users`. The list gives names, never addresses, and a plan sent to a typed address looks the same to the sender whether or not anyone has signed up with it, until that person adds it. Plan offers are left out of the nightly backup.

## Garmin link

`src/garmin.js` finds activities that began in one of the areas and brings in the chosen ones. It goes through the Supabase function in `supabase/functions/garmin/`, which holds each person's key for Garmin's Personal API in `garmin_links`, a table no browser can read. The key is made at https://connect.garmin.com/app/settings/personalApiToken, lasts up to a year and can only read. Garmin's terms allow personal, non-commercial use.

## Adding an area

Add it to `src/data/regions.json` and its huts to `src/data/huts.json` (`"art": false` until a hut has a painting, `"poster": false` until the area has a poster), add its council to `src/councils.js`, then run the scripts under Terrain, tracks and topo maps. `tiles` and `step` are explained in `scripts/bake_terrain.py`.

The third of the country that lies in no hut area is covered by the sheets in `src/data/gaps.json`, so that the 3D map is clear wherever someone scrolls or stands. A sheet has land, tracks, main roads and rivers, but no huts or access land. Its topo map has all of its land at zoom 13, and zoom 14 beside tracks. The top of the panel names the place in the middle of the map, or the sheet when zoomed far out, and the lists show the nearest day walks and hut area. In the code `REGIONS` is the hut areas and `MAPS` is those and the sheets: badges, totals and tramps only ever use `REGIONS`.

## Weather and rivers

`src/weather.js` holds the rules and `src/check.js` the page. Forecasts come from Open-Meteo (free for non-commercial use, CC BY 4.0), reaching 10 days. Because forecast surface wind is for smoothed-out hills, places above 700 m also use the free wind at that height, for wind chill as it is and for gusts at 1.4 times as much (`GUSTY`, from the steady winds and gusts MetService's mountain forecasts pair up). Forecasts start from yesterday, because that rain is still in the rivers on the first day. River flows are live from the Hilltop servers of Greater Wellington and Marlborough councils (`"by"` in the file), compared with each river's own daily flows for December 2024 to November 2026 in `src/data/rivers.json`: "High" is the top fifth of days and "Very high" the top twentieth. The Wairau's gauge only has flows from July 2026, so its levels are scaled by how the nearby Branch River's full two years compare with the same months. Other areas link to their council's river page (`src/councils.js`): Horizons' terms ask for written consent to republish, Waikato's and Canterbury's servers need a login or key, and Southland's cannot be read by a browser from another site. The check only warns. It never says a trip is safe, and it says so whenever rivers or DOC's alerts could not be read. Rivers and alerts are added when the page is drawn, not when the forecast is fetched, so a saved check never goes by old ones.

## Night sky

`src/look/heavens.js` does the sums with the astronomy-engine package, `src/look/nightland.js` works out the land seen from a hut so that any moon can light it, and `src/look/nightsky.js` paints both. All of it comes with the site, so it works with no reception. The land comes from the area's own height grid and, past its edge, the coarse one for the whole country. Trees are left out, and the moon is drawn about twice its size. Close ground has made-up texture, as the grid is too coarse to have any. A moon behind a ridge still lights the sky, so the "darkest" hours are those with the moon truly down.

`scripts/sky/bake_sky.py` makes the files in `src/data/sky`. The Milky Way is a picture of where Gaia counted stars, so it is not a photograph. Māori star names are only the ones found in Te Ara or Te Aka Māori Dictionary.

## Campsites

`src/data/camps.json` is made by `scripts/camps.py` from two DOC lists, and is part of the site's own code, so it works with no reception. Places set aside as nohoanga, and those DOC does not mark as public, are left out. `region` is null for the 74 that are on no area's map: they show on the maps and in the search, but can't be plan stops. A campsite within 300 m of a track is joined to it by `joinCamps` in `src/network.js` when an area loads. Those joins are kept apart in `beside`, so trip ideas and tracks walked see the network as it was. Campsites are never bagged.

People can add their own, from the Plan page, the top of the Campsites list, or a day of a plan that has a stop missing, which then stops there. They work as added road ends do (see Road ends), kept as a track note of the kind `campsite`, and `fillPlaces` puts them in the same list as DOC's, marked `own`. Their pages credit nothing to DOC, and a plan never says DOC has no alerts for one.

## Waterfalls

`scripts/falls.py` makes `src/data/falls.json`, which is part of the site's own code and loads after the page. LINZ's tiles have every Topo50 waterfall from zoom 12. Drops with one name within 1 km of each other are one waterfall, and the New Zealand Gazetteer gives the official names, plus a few that the maps leave out. The nearest track is measured in a straight line at bake time, from `public/range` and DOC's day walks, so run the script again after changing tracks. A waterfall keeps its `id` between runs because visits are stored by it, as `state.falls`. Topo50 leaves out small waterfalls. A photo added from a waterfall's page keeps its id as `fall`, so it shows there however far off it was taken.

## River, lake and sea names

`scripts/waters.py` makes `src/data/waters.json`, which comes with the site like the waterfalls: every named river, stream and lake in LINZ's zoom 10 tiles, except streams under 1.5 km and lakes under about 120 m across, and the bays, harbours and channels of the New Zealand Gazetteer. The register has no sizes for those and its seas are single points, so `SEAS` and `KINDS` in the script say by hand how big they are and where the seas are named. Many spots are kept along each river, so that one can be found clear of the huts.

`choose` in `src/waters.js` decides which names go up, for both maps. Huts and signs come first, and a river that already shows its name on another sign is left out. On the 3D map a name behind a hill is hidden (`behindHill` in `src/map.js`). The topo map has its own print, so names are only added to it below zoom 11.5, where that is too small to read. Names take no taps and stay out of flybys and videos.

The rivers' lines on the 3D map are OpenStreetMap's, and only the longer ones. `scripts/creeks.py` adds a line from LINZ for every other stream that has its name on the map, as `creeks` in `public/range/<area>.json`. Without one, a name such as Sentry Box Stream lies on bare ground and the road beside it is taken for the stream. There are thousands, so they are lighter to draw and fade out by 26 km (`src/look/rivers.js`). Run it again after `waters.py` or `nature/bake.py`.

## Tides

`src/data/crossings.json` is written by hand. Each place has the rule from its DOC page (`src`, read on `checked`), in one of three forms:

- `at: "low"` with `before` and `after`: minutes either side of low tide in which it can be crossed.
- `at: "high"` with `before` and `after`: minutes either side of high tide to keep clear of.
- `at` alone: the page says low or high tide but gives no hours, so the site shows the time of that tide and does not judge the plan.

`around` says how to get past at any tide. A plan never warns about a place that has one. `near` is how close, in metres, a leg has to come for the place to be on it. `only` lists huts for a place where our network has no track. `port` is the tide table it uses and `shift` the minutes DOC says to add.

`src/data/tides.json` has the high and low tides of LINZ's 46 daily ports, and 11 places LINZ works out from one of those by a fixed difference. It is part of the site's own code, so it works with no reception. It runs to the end of 2028. To carry it on, change the years at the top of `scripts/tides.py` and run it: LINZ publishes about three years ahead. Between a high and a low, the chart draws the height as a cosine, a common approximation.

A plan is judged as if you set off at 8 am each day (`SET_OFF`) and walk without stops. Only the part of a crossing time in daylight counts, and a day is only suggested with 30 minutes to spare. The Today page uses the time you really left instead. Not included: estuaries with no DOC rule, such as those on Te Araroa, because we found no hours for them that a plan could rely on.

`scripts/joins.json` holds short pieces of road that our track sources leave out, such as the one through Tōtaranui campground, and `scripts/join_tracks.py` adds them to the networks. Without that one, the Abel Tasman Coast Track is cut in two.


## Te Araroa

`scripts/araroa.py` makes `src/data/araroa.json` from the section routes that Te Araroa Trust shares at https://www.teararoa.org.nz/trail-maps. It is part of the site's own code and loads after the page, so it works with no reception. The Trust refreshes its files through the year, so run the script again with the newest and change `SEASON`; it warns if a name or a bypass no longer fits. The ferries are left out, and bypasses are kept but not counted in the total. The total is measured along the section lines, and is about 20 km more than the Trust's kilometre markers give. `src/walked.js` does the counting, with a network for each section because it measures a whole network at the scale of one latitude. Against James2's recordings the Trust's line was mostly within 10 m and at most 41 m off, so the 60 m limit fits.

## Hot springs and swimming spots

`scripts/dips.py` makes `src/data/dips.json`, which comes with the site like the waterfalls. The hot springs are LINZ's Topo50 ones and OpenStreetMap's, with those of one place put together. The swimming spots are the campsites and places where DOC suggests a swim, plus the few that OpenStreetMap marks. `scripts/dips.json` holds the words and the choices, made by reading DOC's pages on 27 December 2026.

- A hot spring is only "soak" when a source says people bathe there. The rest carry a warning, and nothing guesses.
- Beaches and rivers DOC calls dangerous are left out. So is Whakaari / White Island. Closed or private springs stay on the map and say so.
- `scripts/lawa.py` makes `src/data/lawa.json`, the spots that councils test, from LAWA's lists. LAWA gave permission in December 2026 for names, places, types and links, with credit to LAWA and the council on every spot. **Never show or save water quality results.** The page says that tested does not mean clean, and links to LAWA.
- LAWA's own download has the rest of the country, and needs a person to fetch it, as the site checks for robots. It gives Northland's spots only as numbers, so `scripts/lawa.json` names those, from LAWA's own pages where they were found and LINZ's maps where not. Spots not tested in the last two summers are left out, and so are those at beaches DOC calls dangerous.
- LAWA's lists don't give the address of each spot's page. `scripts/lawa.json` has the ones that a web search of LAWA's site turned up (January 2027), over half of them, and the rest link to LAWA's swimming page. Never guess one: the addresses don't always match the names. Add only an address that a search or LAWA itself shows.
- Auckland's list also has river and lake sites tested for other reasons. `scripts/lawa.json` names the ones for swimming: LAWA marks them "(CISH)", or their ids sit among those of the swimming sites.
- A LAWA spot within 300 m of one from DOC or OpenStreetMap is the same place: it keeps the old id and words, and gains the LAWA link.
- `near` marks a place that is the campsite, hut or bay beside the water, not the water itself.
- Visits are `state.dips`, item kind `dip`. A place keeps its `id` between runs because visits are stored by it.

## Lighthouses and shipwrecks

`scripts/coast.py` makes `src/data/coast.json`, which comes with the site. The places are the lighthouses and wrecks on LINZ's Topo50 maps, plus a few with a story that LINZ leaves out. `scripts/coast.json` holds the stories, written by hand from the pages each one names, read in December 2026.

- LINZ marks only about 50 wrecks, and names half of them. Those with no story stay on the map and say that we don't know the ship.
- `rough` marks a sign placed from a description, and the page says so. `shut` says why someone can't go right up to it.
- `tide` shows the day's low tides on the page, and `cross` the low tide rule of a crossing on the way, from `src/data/crossings.json`.
- Wreck pages ask people to leave everything where it is, as the law protects wrecks from before 1900.
- Visits are `state.coast`, item kind `coast`. A place keeps its `id` between runs because visits are stored by it.

## Old tramways and mines

`scripts/relics.py` makes `src/data/relics.json`, which comes with the site like the waterfalls. `scripts/relics.json` holds the places and their stories, in our own words, from DOC's pages and Tararua Footprints, read on 27 December 2026. The script adds LINZ's named, disused underground mines that are not part of one of those, with no story.

- `near` marks a place on the right track or stretch of river whose exact spot is not known. Its page says so.
- Mines closed because the ground is poisoned are left out (Puhipuhi, the Snowy Battery), and so is Pike River. Closed tracks say so in their story.
- Every page says to keep out of tunnels and shafts unless a sign says they are open. Don't add a tunnel to walk through without a source for it.
- Visits are `state.relics`, item kind `relic`. A place keeps its `id` between runs because visits are stored by it.

## Giant and famous trees

`scripts/trees.json` is kept by hand: one tree a line, with its position, way in, story and sources. `scripts/trees.py` adds the map, altitude and nearest track, and writes `src/data/trees.json`, which comes with the site, so it works with no reception.

The NZ Tree Register has no open licence. Only single facts come from it, in our own words, with a link. Don't copy it in bulk, and don't use its photos. `place` says where a position came from; `near` means the sign is close by, not at the tree, and the page says so. `access` is `open`, `closed`, `private` or `rough` (no proper track). Before adding a tree, check that it is still standing and that people are welcome to visit.

Visits are `state.trees`, synced as the kind `tree`. A recorded tramp that went within 100 m only suggests a visit. The pictures are drawn to scale from the height and girth, though the shape of the crown is only typical of its kind.

## Trout near huts

`scripts/trout.py` makes `src/data/trout.json`, part of the site's own code, from `scripts/trout.json`, which is written by hand. Every line has the pages it rests on. The script puts the sign on the water at the spot nearest the first hut.

- Fish & Game's terms don't allow copying, so what its pages say is given briefly in our own words, with a link. DOC's words are CC BY 4.0. Fish & Game's access maps are not used.
- Season dates, bag limits and gear rules are left out on purpose: they change each year. The pages link to the rules instead.
- `extra` marks water that needs more than a licence: `designated` and `controlled` come from the 2026/27 rules, so check them each October. The words are in `EXTRA` in `src/trout.js`.
- `fish` is empty where the source only says trout. Don't guess.
- Nothing is ticked off or synced.

## Mystery spots

`scripts/mystery.py` makes `src/data/mystery.json` from what the site already holds: tracks, heights, streams, peaks, huts and access land. Nothing is downloaded, and every fact a spot tells is worked out from those. Its kinds are long views, deep valleys, places the winter sun never reaches, halfway points, unnamed passes, streams meeting, half degrees of latitude and longitude, the place furthest from a road, and the middle of an area's huts.

- A spot is always on a formed track over conservation land or a reserve, never on a route, an unofficial or closed track, steep ground or above 1,900 m. Keep it that way, so that nobody is drawn off a track. The map sheets with no huts have none.
- A recorded tramp that comes within 60 m uncovers a spot. That is worked out each time and never stored. The phone's position uncovers one too, with the site open, and those are `state.finds`, item kind `find`.
- The pages never say where a hidden spot is beyond the clue asked for. A plan only says how many its way goes past.
- A spot keeps its `id` between runs because finds are stored by it. Run the script again after changing tracks or heights. A spot that moves more than 100 m is a new one, and a find of the old one no longer shows.

## Swingbridges and cableways

`scripts/bridges.py` makes `src/data/bridges.json`, which comes with the site like the waterfalls. They are the foot traffic bridges, walkwires and cableways of LINZ's Topo50 maps that are on a track, at zoom 12. OpenStreetMap, by way of Overture Maps, says which ones swing, names some, and adds a few that LINZ lacks. A bridge keeps its `id` between runs because crossings are stored by it, as `state.bridges`, item kind `bridge`.

- LINZ's tiles leave out how a bridge is built, so most are called footbridges. `foot` means that nobody has said it swings, not that it doesn't.
- Footbridges under 20 m are left out unless they have a name or are known to swing. So are cableways over 200 m or more than 100 m from a track: those are ski lifts, gondolas and farm or river-gauging lines.
- `scripts/bridges.json` holds what DOC says about single ones, read on 27 December 2026, and which are shut. A cableway with no note there carries a warning not to count on it.
- DOC's register of its structures, released in 2019, is not used: DOC said that letting it out did not approve publishing it.
- A recorded tramp has crossed a bridge when it comes within 30 m of the middle and of both ends, and goes from one end to the other (`crossedBy`). It suggests a tick and never makes one.

## Glowworms and easy caves

`scripts/caves.json` holds the places and words, chosen by reading every place page on DOC's site and a few council and visitor pages on 27 December 2026. `scripts/caves.py` turns it into `src/data/caves.json`, which comes with the site.

- Never add caves in bulk from LINZ or OpenStreetMap. Most are dangerous, private or fragile, so each one here has a page that suggests visiting it.
- Caves that flood, need ropes or experience, are closed, or are easily damaged are left out. `left out` in the same file lists the ones considered, with why, and a test keeps the best known off the map.
- `near` marks a sign that is at the start of the walk or only close by.
- "Dark tonight from" is when the sun is 9 degrees below the horizon, worked out on the device.
- Visits are `state.caves`, item kind `cave`. A place keeps its `id` between runs because visits are stored by it.

## Lost huts

`src/data/lost.json` is kept by hand. It is part of the site's own code and loads after the page. `scripts/lost.py` reads the lettering on the old maps in `public/topo` and prints huts that are no longer listed, to check by eye before adding. That covers 1979 and 1999 for the whole country, and 1969 for the Tararua, Ruahine, Aorangi and Taranaki maps. A hut missing from today's map and from DOC's list can still be standing, often privately, so look each one up on Hut Bagger before adding it. Hut Bagger also lists old huts that a later one replaced, which the maps can't show. Each line has:

- `place`: how the hut was placed. `listed` is a published position (for Te Urewera, today's Topo50, which still shows huts that were burnt in 2022), `mark` the hut's own square on an old map, `map` its label on an old map, and `rough` a description, or today's hut on about the same site.
- `years`: the old maps that show it. The last one is what "See it on the old map" opens.
- `built`, `gone`, `why`, `story`, `sources`: only where someone has published them. A story is in our own words and must have a source.
- `now`: the hut that took its place, if it is one of ours. A hut that shares its name with one of today's within 3 km must have this, or a test fails.

A hut with no story is only known to be on an old map and not on today's. It may have been renamed or moved, and the page says so. Lost huts can't be bagged or put in a plan. The marks came out within about 90 m for four in five of the huts we could check.

## Ghosts and strange tales

`src/data/strange.json` is kept by hand and is part of the site's own code, so the tales can be read with no reception. `src/strange.js` draws the signs, the list and the pages, and `src/look/tales.js` the pictures. Each tale has a `kind` (`ghost`, `bird`, `beast` or `odd`), the name of its picture in `art`, `when`, a one-line teaser in `line`, the `story`, what it may really have been in `maybe`, and `sources`. `place` is `spot` (the place itself), `near`, or `rough` (somewhere about there), and the page says which. Stories are in our own words, say who claimed what, and must have a source. Māori stories are left out, as they belong with the iwi who tell them.

## Plane wrecks

`src/data/wrecks.json` is kept by hand and loads after the page. Many of these places are graves, so the words are plain, there is nothing to tick off and no badge, and no page tells people how to get there. Each line has:

- `place`: `map` where LINZ's Topo50 marks the wreck, or `rough` where it was put from a written description. A rough one has `within`, how many metres off it may be, and the page says so.
- `aboard`, `died`, `crew`: how many, and their names where they are published. `grave` is for the ones where someone is buried at the site.
- `left`: what someone has published about what is still there.
- `story`, `sources`: in our own words, always with a source.

Crashes from the last 50 years are left out, and a test checks it. LINZ marks inland wrecks as `historic=wreck` in the `pois` layer of its zoom 12 vector tiles. It does not say whether each is an aircraft or a boat, and only two of them are away from the water. `note` is for what a page should say about its place on the map.

## Follow the explorers

`scripts/explorers.json` is kept by hand: each journey's stops, in order, with the words for each and its sources. `via` points only steer the line. `scripts/explorers.py` finds the easiest way on foot between them on the 3D map's heights and writes `src/data/explorers.json`, so run it after changing a word or a place; a test fails if the two differ. No account drew a line, and each page says which parts are a guess.

- A journey must fit on one area's map or map sheet. What happened beyond its edge is told in words.
- Stories are in our own words. Quotes are only from writing old enough to be out of copyright, and were checked against the source.
- Say whose way it was. Most of these followed Māori trails, often with Māori guides.
- The flight (`flyJourney` in `src/main.js`) waits at each stop for most of its reading time.

## Māori stories of the land

`src/data/korero.json` is kept by hand and is part of the site's own code, so it works with no reception. Rules for adding to it:

- Only what an iwi has published itself: its statements in a Treaty settlement deed, or its own website. Not Te Ara, Wikipedia or a collector's book. `source` links to it, and `page` is the page of the PDF file, which is not always the number printed on it.
- `brief` is a short summary in our words. The iwi's own words are not copied: Te Tari Whakatau licenses its site CC BY 4.0 but leaves out what belongs to others, and iwi wrote these statements. To show the full words, ask the iwi.
- Two iwi who tell of the same place each get their own entry in `tellings`, and neither is corrected by the other.
- Leave out places where the statement is about burials, or says that people should keep away.

## Day walks and place names

`scripts/daywalks.py` makes `src/data/daywalks.json` and `src/data/placenames.json`. Both are part of the site's own code, loaded after the page, so they work with no reception. Walks DOC gives more than a day for are left out. A walk starts at the end of its line nearest a road, and its page says when that is over 200 m off. DOC's line is sometimes only part of a walk, or a group of tracks: `fit` in `src/walks.js` spots those by their time, leaves out the length and never marks them as walked. Otherwise a walk is walked once a recording covers 70% of it. Council tracks are not in DOC's list.

A recorded tramp is a day walk if it is 1 km or more, began and finished on the same day, and passed no hut (`kindOfWalk`). It is worked out each time, never stored. The badges' pictures are drawn in `src/look/patches.js`, as there is no hut to paint.

The names are the New Zealand Gazetteer's settlements, lakes, bays, beaches, islands and waterfalls. The closest for its size gives the name (`REACH` in `src/whereabouts.js`). The register has only the middle of each lake, so beside a very large one it is named after a town or bay.

## DOC alerts

`src/alerts.js` shows the closures and alerts DOC has put on huts, tracks and campsites: on a hut's or campsite's page, on any plan that uses the hut or walks the track, in the go or no-go check, on the trip sheet and listed for each area. They come through the Supabase function in `supabase/functions/doc-alerts/`, which holds DOC's key as the secret `DOC_API_KEY`, asks https://api.doc.govt.nz at most once an hour and keeps the answer in `doc_alerts`. The last ones read are kept on the device for when there is no reception, with their age. A road end's page shows the alerts on the tracks that start there. In the go or no-go check any alert means "Think twice", unless its title is only about hut fittings, fees, or pest and weed control (`isHazard`). An alert counts as closed or unsafe by its title, or by its text saying that the track, route or hut is closed. Trip suggestions leave out a hut whose alert title says it is closed now, destroyed or removed. If DOC could not be asked, the site says so and never gives an all clear. Alerts for whole parks and roads are not in DOC's feed, so its alerts page is linked too. DOC plans to change its APIs in early 2027 (https://api.doc.govt.nz/news).

## Photos

A photo's place, time and caption sync with the rest of the record (`src/album.js`). The pictures are shrunk to 1920 px (1600 px and about half the file size for ones from Takeout) and lose their hidden camera details, are kept in the browser, and go to a private Cloudflare R2 bucket, `tramping-photos`, when signed in (`src/photos.js`). The browser sends and fetches them there directly, at addresses that work for one file and a short time. The function in `supabase/functions/photos/` signs those for the person's own folder only, with the secrets `R2_ACCOUNT_ID`, `R2_KEY_ID` and `R2_SECRET`. The bucket needs a CORS policy that allows GET and PUT with `content-type` from the site's address. Without the secrets, Supabase's own storage is used, as it was before 30 December 2026. The share and backup functions use `r2.js` from there too, so deploy all three when it changes. The place comes from the photo, then from a recorded tramp under way at that time, then from the phone's position for a new photo, then from the hut page it was added on. Android removes the place from photos chosen in its photo picker, so there is also a way to choose through Files and a way to set the place on the map. `src/takeout.js` reads Takeout zips without unpacking them, and nothing is copied until it is chosen. An area's tracks are fetched when the first photo from there turns up, and the page says so if they do not load.

## Tracks

`public/range/<area>.json` holds an area's track network, its rivers and peaks, and the roads to its road ends. The network is baked from LINZ Topo50 lines, then the Department of Conservation's own track lines where Topo50 has none (`scripts/doc.py`). Plans follow it (`src/network.js`), and "Find my next trip" searches it for the most new huts for the walking (`src/suggest.js`). Hours come from distance and climb, fitted to DOC times for 66 segments, and scale to the walker's own pace once there is a recorded tramp. LINZ marks some lines as routes rather than tracks. Those are dashed on the map and called out in plans. Routes that both lack but OpenStreetMap has, such as the main range between Herepai and Jumbo, are added by `scripts/osm.py`. Far from any hut it takes only the longer ones, so that towns' footpaths stay out. `scripts/guides.json` holds a few lines from NZ Route Guides, whose owner is happy for them to be used here. `scripts/old.json` holds old tracks to huts that have no other, traced by eye from LINZ's 1999 NZMS260 maps at mapspast.org.nz (CC BY 3.0 NZ), with a short straight join to the hut where the printed line stops at the bush edge. The Route Guides site's robots.txt closes `/routes` to automated reading, so get more from the site's owner or by its Download GPX button, never with a script. Two that James2 walked and recorded, to Dorset Ridge Hut and Mid King Biv, are in `scripts/walked.json`, which holds only the lines: this repository is public, so never put dates, times or trailheads there. All of these are dotted, and called unofficial in plans, trip ideas and trip sheets. Plans never follow the ones that go above 2,000 m, which are climbs on Mt Taranaki.

**A guide's times.** Distance and climb can't show that a track is overgrown or in and out of gullies. `src/data/guidetimes.json` lists stretches where Tararua Footprints gives a time well over the sum, one for each direction it speaks of, with the middle of a range such as 4 to 5 hours. `src/guidetimes.js` uses the guide's time where the sum comes to less than 85% of it, for plans, trip ideas and guided routes, and shares it out along the stretch so that a plan over part of it gets its share. It never makes a time shorter. Plans say which section the hours come from. A line with `by` takes its times from somewhere else, and says where in the words that plans show: the Papatahi Crossing has 4 hours from Western Lake Road to Wharepapa Hut and 4.5 on to Papatahi Hut, from the track sign and club trip reports (the research note on Wharepapa Hut has them). Add a line there when another stretch turns out too quick.

**Climb and descent.** Plans give metres up and metres down, and both decide the hours. `scripts/climbs.py` works them out for every track from heights about 8 m apart, and keeps the shape of the ground (`rise`), so that a plan that joins or leaves a track part of the way along gets the right share. Run it after `bake_tracks.py`. `src/climb.js` does the same sums in the app: bumps under 10 m are left out, and the climb less the descent is always the height gained.

`src/walked.js` works out which stretches of the network the recordings cover. Nothing is stored, so new track lines or tramps show up by themselves. A recording counts for a mapped line up to 60 m away, unless another line fits it much better, and stretches shorter than 200 m are taken as crossings. Vehicle tracks and routes count towards an area's total. Closed tracks and unofficial routes do not. The limits were checked against James2's own recordings.

To see what is mapped under other lines, Layers has **GPS recordings** and **Route Guides**. Each hides every copy of its lines: the recorded tramps, their orange and the `walked` kind, or the guided routes and the `guide` kind. Plans still use them. The orange goes off and on with the recordings, as it comes from them.

**Planned tramps.** `src/planned.js`. The switch in Layers, off to begin with, draws every plan still to come in the area in view, each in its own colour, with plans someone has sent that are waiting for an answer. Plans with no date count, and those that are over do not. A tap opens the plan, or a list where several go the same way. They step aside while a page with lines of its own is open, such as one plan. It works offline, but a plan someone sends has to arrive first.

**The key.** `src/mapkey.js`. While a plan's lines are on the part of the map in view, a small key says what each sort of line on it is, and only those that are there. It leaves out plans that are off the screen, and goes when none is on it. With planned tramps on, it first names the plan of each colour, and the samples of line styles are grey, as the style says the kind of track and the colour only which plan it is. The styles are left out when every part is a formed track, and a tap folds the key or opens it. On a phone it starts folded, with the plans' colours beside the word. The parts that follow NZ Route Guides have a blue-green edge where the others have white, on the open plan and on planned tramps. A file someone added, or a join this site drew, counts as another unofficial route.

**A track's page.** `src/trackpage.js`. The button in a tapped track's words opens it: the length, highest point and hours each way, how much is walked, DOC's alerts, DOC's walks along it, and the huts and road ends on it. Pieces with one name that carry on from each other are one track, and one with no name is only the piece tapped. Hours for the whole are left out where it branches, loops or is closed, as there is no one way along it. DOC's day walks go by their lines. The site has no lines for DOC's longer trips, so those go by the same name, or are listed apart as going to a hut on the track.

## Guided routes

`src/routes.js` holds the rules. A GPX file has its points in order but does not say which way the guide's words go, or whether the other way is safe. So `way` is `one`, `better`, `either` or empty for "not said", and is only ever set by a person: never guess it. The routes in `src/data/guided.json` are all `either`: James2 said on 29 December 2026 that these tracks are always fine both ways, and a file's order is only the way the GPS went. `why` is for warnings. Pasting the guide's words turns the route round if their "From A to B" goes the other way from the file. `joinRoutes` in `src/network.js` puts routes on the network for plans. Going against a one way route costs a plan so much that it is only used when nothing else joins the stops, and plans and trip sheets warn whenever they go against the arrows. Trip ideas don't use guided routes.

A file can hold a network of tracks that branch, as pieces in no order and pointing any way. `sections` cuts it into one route for each stretch between junctions, kept together by `set`, so that each has its own direction. A piece that is in the file twice is taken once, and one recorded by walking, with a point every few steps, is thinned so that its wobbles don't add distance. A route with no direction and no words has no arrows and gives no warnings. Stretches that the map already has as tracks are not added to the network again. The exception is where the map's track is in two pieces, as the Wharite Peak Track is where it dips over the edge of the Ruahine area: a route along it joins them. Recorded heights are evened out too, so that a watch's wobbles don't add climb. A direction on one of those still gives a warning (`runsAlong`), but does not make plans look for another way.

Routes people add are kept in their record and synced as `guide` items. `src/data/guided.json` holds the ones that come with the site, for everyone. A file whose creator is routeguides.co.nz is never taken as a tramp, so it bags no huts.

**Links to Route Guides.** Route Guides has a page for each stretch between two places, but a GPX file holds many stretches and names only one page, in `src`. So never use `src` as a section's page. `src/data/guidepages.json` gives each section its own: the page's number and title, or two when the section runs over both. They were matched on 29 December 2026 by where each end is, from the site's lists at `/legs` and `/places`, which its robots.txt allows (`/routes` it does not). Where a section is part of a longer page, the title shows it. A section with no sure match has no link, and nor do lines this site drew itself or sections a person adds from a file.

## Parts to check

`src/careful.js`. A plan that leaves the Topo50 and DOC tracks has a box at the top, **Check these parts very carefully**, that lists each such part by day and leg: its name the way it is walked, how much of it no track covers and at which end, where its line came from, and what is known there. It covers Route Guides lines first of all, and also OpenStreetMap, old and recorded lines, and legs with no known track. It works offline, and goes with the trip sheet, shared links, the go or no-go check, plans someone sends, paper maps and watch courses.

What it says of a route is that route's own `why`, or the guide's grade from `notes`, so put new warnings there. Where a route has neither, it says that the site has nothing. Kilometres in or beside a river come from the area's `streams`, which have gaps, so it never says that a part has no water. It says "not official tracks" only of lines the Topo50 and DOC data lack, and doesn't claim that DOC looks after the rest.

## Tararua Footprints

The Tararua Tramping Club's route guide, on Tararua hut pages, on plans that follow its routes, and on a page of its own from the Plan tab (`src/footprints.js`). The words are the club's, unchanged, in `public/footprints/tararua.json`: never shorten or reword them there. The club said yes to using what it has made public, with credit, so every route credits the club and Merv Rodgers, who gave it the text.

To bring in a newer copy, save the guide's pages as `scripts/footprints.py` describes, five seconds apart, run that, and then `node scripts/footprints_lines.mjs`. The first leaves out menus, quotations, the hut details and alerts the club's site takes from DOC, and people's names and phone numbers, which stay off this public repository. The second works out which huts each route goes to, and a line on the mapped tracks for the ones listed in `scripts/footprints_ways.json`. Those lines are ours, not the club's, and the page says so. Compare the hours it prints with the guide's: where a track is closed or missing, the way found is a long detour, and the route should have no line. Run it again when the track network is baked again.

## Road ends

`src/data/roadends.json` lists them. Directions, walking times and access rules are summed up from Department of Conservation pages (each entry links its source, `src`), read on 24 December 2026, so check them again now and then. `car` is any, 4wd, permit, permission or foot. `join` is where the track starts when that is some way from the car. `also` lists nearby places where other tracks leave the same road end, and `aka` names the site used before, so old plans still work. `src/data/hut-access.json` has access notes for huts with no road end. No landowner's name or number belongs in either: link the DOC page instead.

The roads in are in the `access` part of `public/range/<area>.json`, from Topo50. Other places where a mapped track meets a road are offered too, marked as having no access notes. LINZ draws footbridges as short roads, so `scripts/roads.py` leaves out roads that go nowhere. Of those close together only the quickest is shown, plus any that is the only way to a hut.

An entry's `read` is the day its page was read, when that is not 24 December 2026. After adding any, run `scripts/bake_roads.py` for their areas, which needs a LINZ key, to get their drive and draw their roads, then `scripts/roadnames.py` to write the roads' names along them on the 3D map (`names` in `access`, written like the rivers'). Until then their pages leave out the distance.

`src/ownends.js` lets someone add their own, from the Plan page, the top of the Road ends list, or a plan whose start is not on the map, which then starts there. The cross starts on what the map already shows, and the locate button takes it to where the person is. Each is a track note of the kind `roadend`, its name on the first line of the note, so it needs nothing new in the database. Within 300 m of a mapped track, plans start from it with walking times. Only the person who added it sees it. Road ends and campsites someone added always show on both maps, even with those layers off, and stand to one side of a hut that has their place. While a plan is open, every hut, road end and campsite goes ahead of all other signs and names on both maps (`setPlanning`), so that it can be tapped as a stop, and the climb signs step aside from them.

## Research notes

`src/data/research.json` holds what was found out about huts when someone looked into them, shown on each hut's page by `src/research.js`. The Research notes page, opened from the Plan tab, lists them all with the ones to check again first. One note covers one topic, so that facts which go out of date at different speeds have their own dates.

- `id`, `huts` (every hut it is about), `topic`, `points` (one fact each; say so when a figure is an estimate) and `sources` (each `name` and `url`). `gaps` is optional: what was looked for and not found.
- `pictures` is optional: `src` (in `public/art/research/<area>/`, so it is saved with that area), `width`, `height`, `alt`, `credit`, and a `key` for a map's lines. `scripts/research_map.py` draws the maps from `scripts/research_maps.json`. Keep only pictures we drew or that carry a licence allowing it, such as DOC photos credited to DOC (CC BY 4.0, but not the ones marked ©). Link to everything else.
- `added` is the day it was first written, `checked` the day every point was last read at its source, and `recheck` the day to look again. All are New Zealand dates. Checking a note again changes `checked` and `recheck`, never `added`.
- Set `recheck` by how fast the facts change: a month for closures, permission and slips; six months for road and season rules; a year for routes, times and huts. Use the known date when there is one.
- This repository is public. Never put a landowner's name, number or address here.

Every hut page has a button, Refresh research (or Research this hut, when there are no notes), that copies a prompt to paste to Claude. `askClaude` in `src/research.js` writes it from the hut's notes: what to check first, what is overdue and what is still to find out.

## Hut histories

`src/data/histories.json` holds them by hut id: `about` (optional, what is most worth knowing), `years` (each a year or decade and what happened, oldest first) and `sources` (`name`, `url`, and `club` on the Tararua Tramping Club's own pages, which adds a thank you). Where sources disagree the text says so. The club is happy for anything it has made public to be used here, as long as it is credited. Its website's robots.txt closes its magazine PDFs to automated reading, so ask for a copy rather than fetching them.

## Then and now

`src/data/then.json` lists the old photos: `key`, `hut`, `year`, `width`, `height`, `about`, `by` (the photographer), `page` (where the club shows it) and `retake` for a view worth taking again. The pictures are in `public/art/then/<area>/<key>.jpg`, so they are saved with their area. `club` is `wtmc` for the Wellington Tramping and Mountaineering Club and left out for the Tararua Tramping Club. `lost` puts a photo on a lost hut's page as well as, or instead of, a hut's. The Tararua club marks its photos CC BY-NC-ND, so never crop or change one, and always name the photographer. The Wellington club asks for credit and a link back. Its 1950s photos come from slides whose photographer nobody has traced, so take one down if they turn up and ask. Which of someone's photos goes beside an old one is kept on that photo as `then`, and syncs with it.

## Trip reports

`src/data/trip-reports.json` lists the club's reports, newest first: `date` (year, or year and month), `page` (the end of its address, copied exactly from the club's [list of Tararua trips](https://ttc.org.nz/Category/Tararuas), never guessed), `about` (our own few words) and `huts`. A report is only listed under a hut that its title or the club's summary names. The reports are closed to automated reading, so the site links to them and does not copy them.

`src/data/wtmc.json` gives each hut's page in the Wellington Tramping and Mountaineering Club's [trip report database](https://reports.wtmc.org.nz/places) and how many reports that page listed in the month under `counted`. The count includes trips that only passed by. Huts were matched by name and range, so check the range when two huts share a name. The site links to the club's reports and copies none of their words or members' names. The club said on 28 December 2026 that its old photos and journals can be used with credit and a link back.

## Public access land

An optional layer, off until it is switched on in Settings or from the Plan tab. It shades land with a recorded right of public access on both maps, and a tap says what kind of land it is. Plans say how far their tracks leave that land, whether or not the layer is on. `src/land.js` holds all of it.

`scripts/bake_land.py` builds `public/land/<area>.json` from the Outdoor Access Commission's Public Access Areas, which is updated monthly. A plan's track counts as on public land within 45 m of it, because narrow road parcels and Topo50 lines rarely sit exactly on each other, and stretches under 150 m are let go. Riverbeds and lakes are not in the data, and neither is Te Urewera, which its own Act opens to the public, so plans there are not checked. No colour means no right is recorded, never that access is refused, and colour is never a promise: keep that wording.

## Hunting areas

An optional layer, off until it is switched on in Layers, Settings or from the Plan tab. It shades where DOC lets people hunt: open with a permit, restricted (striped) and no hunting (striped). A tap gives the animals, dog rule, seasons, a link to DOC's permit page and the date it was all taken from DOC. It takes turns with the other ground colours (`WASHES` in `src/main.js`) and reaches both maps through `setLand`, with `paintHunt` as its painter. While it is on, a tap leaves out the rock, so that the pop-up fits a phone. `src/hunt.js` holds all of it.

`scripts/bake_hunt.py` builds `public/hunt/<area>.json` for every map, the sheets included, from DOC's recreational hunting areas and the web page each one points to. To refresh, delete `.cache/hunt` and run it. Where DOC's map and page disagree, the stricter is used. DOC asks that its data is shown with the date it was taken, and rules change, so the wording always sends people to DOC. Keep it that way.

**My hunting.** `src/huntlog.js`. A person's own hunts (day, animals seen and got, notes, photos) and private spots, from the More menu. They are track notes of the kinds `hunt` and `huntspot`, so they save, sync and back up like the rest and work offline. `trackNotes` in `src/ownends.js` leaves them out, which keeps them out of plans, trip sheets, badges and anything shared, so use it for any new list of notes. Photos taken at a spot are ordinary photos, and can show in a shared tramp. The switch `huntpins` hides them on both maps.

## Phone signal

An optional layer like the one for access land, off until it is switched on in Settings or from the Plan tab. Stripes show where a phone is likely to have a signal and dots where it is possible, drawn alike on both maps and in the key, and a tap says how far off the nearest is. Hut pages say whether to expect one, and plans say where each day's way has it, whether or not the layer is on. `src/signal.js` holds all of it.

`scripts/bake_signal.py` builds `public/signal/<area>.json` for every map, the sheets included. It works out which ground has a clear line to a cell tower on OpenStreetMap: likely within 15 km, possible within 35. On farmland it adds the networks' own coverage from the Commerce Commission, which is updated about once a year and only downloads in a browser. That file marks whole parcels of land, so it calls all of a forest park uncovered, tops included: never use it on conservation land. The script's notes say how the result was checked. It is an estimate, so the wording is always "likely", "possible" and "none expected", with the advice to carry a beacon. Keep it that way.

## Steepness and climbs

An optional layer, off until it is switched on in Layers, Settings or from a plan. It takes turns with access land and rock colours (`WASHES` in `src/main.js`), as each colours the whole ground. It comes to both maps through `setLand`, with `paintSteep` as its painter. The colours leave out hut orange so that walked tracks stay clear. They are worked out from the smoothed slope as each tile is drawn, so `BANDS` can be changed without baking anything.

`scripts/bake_steep.py` builds `public/steep/`: the slope of every area and sheet in strips, the whole country at an eighth of the detail for when the map is far out, and the heights along every track. Run it after baking the tracks, or a test fails. `src/steep.js` keeps six areas in memory at most, because a large one takes 28 MB.

A plan's climbs come from those heights. A climb is 100 m or more up without losing more than 40 m on the way, trimmed to where it is steep, and it counts for its height less 7% of its length. Guided routes use the heights saved with them. The heights come from 20 m contours, so low bluffs are missing: the wording says effort, never safety or avalanche danger. Keep it that way.

## What rock is this?

A tap on bare ground, on either map, says what it is made of, how old it is and how it formed, with a page on each kind of rock, a section on each hut's page and an optional colouring of both maps. `src/rock.js` holds all of it. Taps on huts, signs, tramps, guided routes and tracks still come first.

`scripts/bake_rock.py` builds `public/rock/<area>.json` for every map, between the hut areas too, from GNS Science's Geological Map of New Zealand 1:250 000 (4th edition, 2023, CC BY 4.0). Lines between rocks are eased by up to 40 m, together, so that no gaps open. The ages, names and notes are GNS's. The plain names and the words on how each kind formed are this site's own: `kindOf` picks one from the main rock and how loose ground got there, and a test fails if a rock has none. Sandstone and mudstone in the country's basement are called greywacke and argillite, except in the Murihiku Terrane. Lakes and glaciers have no rock on the map. Edges can be a few hundred metres out, and the pages say so.

## Ice Age and lost birds
The Ice Age switch (in Layers) lays the ice of about 20,000 years ago on both maps. On the 3D map a slider melts it down to today, forest turns to brown grass and shrubs, and the tops go white above the snow line of the time (`snowAt` in `src/ice.js`). Tapping the ice says how deep it was. The Ice Age page (under Explore) has a picture of the whole country with the sea 120 m lower, and 23 lost birds drawn to scale beside a person. Hut pages say what lay over the hut and which of the birds lived there. The hut page part and the Explore button share a switch of their own.

`scripts/bake_ice.py` builds `public/ice/<area>.png`, `public/ice/nz.png` (for the land beyond the area), `public/art/ice-age.webp` and `src/data/ice.json`. Its opening comment says where the ice comes from and why. The South Island needs a file that has to be downloaded in a browser. Until it is given one, `ice.json` says `"alps": false` and the pages say that the ice of the Southern Alps is still to come.

- Ruapehu and Tongariro come from a simple ice flow model made for this site. The two Tararua glaciers are drawn to published sizes, not copied from a published outline.
- `src/data/lostbirds.json` holds what is said about each bird, summed up from New Zealand Birds Online. Where they lived is by broad region and height, not by fossil finds at each hut. The outlines in `src/look/lostshapes.js` are our own.
- `src/look/iceage.js` paints the 3D ice. The ice stands on the ground as a number at each corner of it, so moving the slider rebuilds nothing.

## Offline and topo maps

`src/sw.js` keeps the site itself, so it opens with no reception. `src/areas.js` remembers which areas are kept on the device: the four home ranges until someone changes it on that map's page. A kept area has its 3D map, paintings, tracks and topo map saved by itself, unless the device is on mobile data or has data saving on; the others are fetched as they are looked at. What has been looked at stays on the device: `src/sw.js` keeps the 3D maps, paintings and tracks, and `src/seen.js` keeps topo tiles, today's and MapsPast's, until someone clears them. Only a full device lets go of the longest unseen. Those tiles don't count as a saved area, and a new edition of an area replaces them as they are looked at again. That page can also save the whole country, and its **Download everything** button adds the old maps and full copies of the person's own photos. After that, whatever is new on the site saves by itself on Wi-Fi.

`src/topo.js` is a flat Topo50 map with the phone's position. Its tiles are in `public/topo/`, packed as `src/packs.js` describes. The home ranges go to zoom 15; the others stop at 14, near huts and tracks, and are enlarged from there. Under and between the areas lies a map of the whole country to zoom 12, which every device saves along with its areas.

It turns with the same hands as the 3D map (`src/twist.js`): a twist of two fingers, a sideways swipe on a trackpad, a drag with the right mouse button, or the Rotate button on a computer. A compass shows while it is turned, and a tap on it puts north back at the top. Leaflet can't turn a map, so `src/turn.js` turns its whole box with CSS. Two rules for new things on that map:

- Leaflet's container points are not places on the screen once the map is turned. Go through `turner.toScreen` and `turner.toBox`, use `turner.screen()` for the size of what is seen, and `turner.back` for a distance to pan. Fit places in view with `show`, not `fitBounds`.
- Markers and pop-ups stay upright by themselves. A marker's `iconSize` and `iconAnchor` say which point of it stays put. Leaflet's tooltips are not used and would turn with the map.

## Run it

```
npm install
npm run dev
npm test
npm run build   # static site in dist/
```

## Terrain, tracks and topo maps

These are generated. Rebuild them after changing `src/data/regions.json` or hut positions:

```
pip install numpy scipy pillow mapbox-vector-tile pyarrow shapely
python scripts/bake_terrain.py                   # or name ranges to bake just those
LINZ_KEY=... python scripts/bake_tracks.py       # about 4,000 requests the first time
python scripts/join_tracks.py                    # short missing pieces, always after bake_tracks.py
LINZ_KEY=... python scripts/bake_gaps.py         # tracks and main roads of the sheets in gaps.json, after bake_terrain.py
python scripts/bake_steep.py                     # steepness and the heights along tracks, after bake_gaps.py as well
LINZ_KEY=... python scripts/bake_roads.py        # after bake_tracks.py, or after changing roadends.json
LINZ_KEY=... python scripts/roadnames.py         # the names along those roads, always after bake_roads.py or bake_gaps.py
python scripts/nature/scan.py && python scripts/nature/bake.py   # rivers and peaks, after bake_terrain.py
python scripts/bake_land.py                      # about 1,500 requests the first time, then needs no key; delete .cache/land for newer data
python scripts/bake_signal.py <file> <date>        # phone signal, after bake_land.py, from a file to download by hand; see the script
LINZ_KEY=... python scripts/pack_topo.py <area>  # only the areas named, after bake_tracks.py
python scripts/pack_old.py <area>                 # the old maps of a home area, from MapsPast's scans; add a year in src/old.js too
python scripts/pack_old.py --rest                # and of the rest of the country, about two hours the first time
python scripts/fill_old.py                       # then what goes in their gaps, from other years, and the outlines of those; about half an hour
LINZ_KEY=... python scripts/bake_beyond.py       # the 3D land under and between the areas
LINZ_KEY=... python scripts/pack_country.py      # the topo map under and between the areas, after pack_topo.py
LINZ_KEY=... python scripts/pack_gaps.py         # a closer topo map for the sheets between them, after pack_country.py
LINZ_KEY=... python scripts/pack_closer.py       # the closer tiles the areas' own packs leave out, after all of those
python scripts/bake_nz.py                        # the map of the whole country
node scripts/bake_walks.mjs                      # which DOC walks pass each hut and road end
python scripts/hut_facts.py                      # bunks, types, closures and web pages from DOC
curl -o gaz.csv https://gazetteer.linz.govt.nz/gaz.csv && python scripts/names.py gaz.csv   # place name stories, after rivers and peaks
python scripts/camps.py                          # DOC's campsites, after bake_terrain.py
LINZ_KEY=... python scripts/daywalks.py gaz.csv   # DOC's day walks and the names of places
LINZ_KEY=... python scripts/falls.py gaz.csv      # waterfalls, after the tracks and day walks
LINZ_KEY=... python scripts/bridges.py            # swingbridges and cableways, after the tracks and day walks
python scripts/tides.py                          # tide tables, needed again before the end of 2028
LINZ_KEY=... python scripts/waters.py gaz.csv     # names of rivers, lakes and the sea
LINZ_KEY=... python scripts/creeks.py             # lines for the named streams that have none, after both of those
LINZ_KEY=... python scripts/dips.py               # hot springs and swimming spots, after the campsites
python scripts/lawa.py auckland-sites.xlsx water-quality.xlsx   # LAWA's swimming spots, after dips.py
LINZ_KEY=... python scripts/coast.py              # lighthouses and shipwrecks
LINZ_KEY=... python scripts/relics.py             # old tramways, gold diggings and mines, after the day walks
python scripts/trees.py                            # giant and famous trees, needs no key
```

`LINZ_KEY` is the free key that https://basemaps.linz.govt.nz gives each visitor. Don't commit it.

## Data

- Huts, campsites and day walks: Department of Conservation, CC BY 4.0. Names of places: New Zealand Gazetteer, LINZ, CC BY 4.0. Island Forks Hut, Holdsworth Lodge, Waikuku Lodge and road ends are placed from public hut listings, including NZ Route Guides.
- Road end directions and access notes: summed up from Department of Conservation pages, CC BY 4.0, and the Kāpiti Coast District Council's page on Ōtaki Gorge Road. Car park positions: © OpenStreetMap contributors.
- Te Araroa: Te Araroa Trust, teararoa.org.nz, CC BY 4.0, simplified.
- Footbridges, walkwires and cableways: Topo50, LINZ, CC BY 4.0. Which ones swing, some names and a few more bridges: © OpenStreetMap contributors, by way of Overture Maps, which puts `src/data/bridges.json` under the ODbL 1.0.
- Names of rivers, lakes and the sea, and waterfalls: Topo50 and the New Zealand Gazetteer, LINZ, CC BY 4.0.
- Tide tables: sourced from Toitū Te Whenua LINZ data, in the site's own format. These are not official tide tables. Rules for each place: Department of Conservation, and tramping.net.nz for the Gorge River mouth.
- Glowworms and caves: Department of Conservation, CC BY 4.0, and the pages linked from each place. Places from the New Zealand Gazetteer, LINZ, CC BY 4.0, and © OpenStreetMap contributors, ODbL, from Overture Maps.
- Hot springs and swimming spots: Topo50, LINZ, CC BY 4.0. Department of Conservation, CC BY 4.0. © OpenStreetMap contributors, ODbL, from Overture Maps.
- Tested swimming spots (`src/data/lawa.json`): Land, Air, Water Aotearoa (LAWA) and LAWA partner agencies, with LAWA's permission. CC BY 4.0 unless LAWA says otherwise. Some names changed.
- Lighthouses and shipwrecks: Topo50, LINZ, CC BY 4.0. Stories are in our own words from the sources named on each page.
- Old tramways, gold diggings and mines: Department of Conservation, CC BY 4.0. Topo50, LINZ, CC BY 4.0. Facts about the Tararua ones: [Tararua Footprints](https://www.ttc.org.nz), with the Tararua Tramping Club's permission.
- Giant and famous trees: facts from the [NZ Tree Register](https://www.treeregister.nz), the Department of Conservation and the other pages named on each tree, in our own words. Some positions © OpenStreetMap contributors, ODbL, from Overture Maps.
- Early explorers: our own words, from the sources named on each journey's page, among them Te Ara, NZHistory, the Department of Conservation and, with its permission, the Tararua Tramping Club. Lines are worked out from the terrain.
- Lost huts: old maps from LINZ and its predecessors, CC BY 3.0 NZ, by way of [MapsPast](https://mapspast.org.nz). Stories are in our own words from the sources named on each page, among them the [Tararua Tramping Club](https://www.ttc.org.nz), with its permission, and the Department of Conservation, CC BY 4.0.
- Plane wrecks: in our own words from the sources named on each page. The places of the Shingle Slip Knob and Fighting Bay wrecks: LINZ, CC BY 4.0.
- Track lines, roads and topo maps: LINZ, CC BY 4.0. More track lines: Crown Copyright, Department of Conservation Te Papa Atawhai, CC BY.
- Tracks to Carkeek Hut and along lower Dorset Ridge: NZ Route Guides.
- Guided routes from Waiohine Pinnacles to Carkeek Hut (line and words) and around the Mangahao dams, Burn Hut, Massey Knob, Putara Road, East Peak, Mangahao Flats Hut, Poads Road, the Ohau River, from Kiriwhakapapa to Nichols Hut, and in the Remutaka Range from the Pakuratahi River to South Saddle, and in the Ruahine Range around Kiritaki Hut, Wharite Peak, Tamaki West Road, Forks Hut, the Pohangina River huts, Daphne, Howletts, Waterfall and Crow huts, the Makaroro and Maropea rivers, and from Golden Crown to Ikawetea Forks and No Man's Road (lines): madpom, around Leon Kinvig, Longview and Mākāretu huts and along the Ngamoko tops (lines): bozzy, to Hapi Daze Hut (line): ellya, to Island Forks Hut from Waitewaewae Hut and from Mick (lines): jimbob, and from Waiopehu to Mitre Flats Hut (lines): robbiet, NZ Route Guides, with the site owner's permission. The line from McGregor Bivvy up to the main ridge (`rg-671-22`) is ours, drawn up the spur Tararua Footprints describes, and so is the one from Raukawa Lodge to Boar Inn (`rg-77-13`), straight down the river bed. So are two pieces of river traced from the Topo50 map, below Daphne Hut (`rg-462-32`) and up the Makaroro from Gold Creek (`rg-550-25`), and the short ends that join five sections to a track or road (`rg-550-1`, `rg-550-3`, `rg-550-24`, `rg-415-5`, `rg-415-8`). Directions, where given: Tararua Footprints.
- Tararua Footprints: text by Merv Rodgers, given to the Tararua Tramping Club, [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/), used with the club's permission, so not for commercial use.
- Ice Age ice, South Island: James, W., Quincey, D., Carrivick, J. and Glasser, N. (2019), https://doi.org/10.17632/78djdtkpgv.1, CC BY 4.0, simplified. Snow line at Ruapehu: Eaves and others (2016), https://doi.org/10.5194/cp-12-943-2016. Tararua glaciers: sizes from Brook and Kirkbride (2018).
- Lost birds: facts from New Zealand Birds Online, https://nzbirdsonline.org.nz, in our own words.
- Rock: GNS Science. Heron, D.W. (custodian) 2023, Geological Map of New Zealand 1:250 000 (4th ed.), https://doi.org/10.21420/5XTJ-5718, CC BY 4.0, simplified.
- Unofficial routes: © OpenStreetMap contributors, by way of Overture Maps. This puts the files in `public/range/` under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- Place name stories: the [New Zealand Gazetteer](https://gazetteer.linz.govt.nz/), New Zealand Geographic Board and LINZ, CC BY 4.0. `scripts/names.py` cuts office notes and leaves out what the register quotes from A.W. Reed and Peter Dowling's book, which is still in copyright: those names link to the register instead.
- Milky Way: star counts from ESA/Gaia/DPAC, [CC BY-NC 3.0 IGO](https://www.cosmos.esa.int/web/gaia-users/license), so not for commercial use. Stars and constellation lines: Hipparcos, by way of [d3-celestial](https://github.com/ofrohn/d3-celestial) (BSD 3-Clause, © 2015 Olaf Frohn; its licence is in `src/data/sky/LICENSE-d3-celestial`).
- Hunting areas: Department of Conservation, [Recreational Permit Hunting Areas](https://doc-deptconservation.opendata.arcgis.com/) and its hunting pages, CC BY 4.0. Outlines are eased by a few metres.
- Public access land: Herenga ā Nuku Aotearoa, the Outdoor Access Commission, CC BY 4.0 (its [copyright page](https://www.herengaanuku.govt.nz/copyright-and-attribution/), which the data service points to), from LINZ, DOC and council records. Parcels of the same sort are joined and outlines eased by a few metres.
- Phone signal: worked out from cell towers, © OpenStreetMap contributors, by way of Overture Maps, which puts the files in `public/signal/` under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), and off conservation land from the [Commerce Commission](https://www.comcom.govt.nz/regulated-industries/telecommunications/monitoring-the-telecommunications-market/telecommunications-connectivity-map)'s 4G coverage as at 30 June 2025, CC BY 4.0 (its [copyright page](https://comcom.govt.nz/using-our-website/copyright)).
- Birds: records from [GBIF](https://www.gbif.org), CC0 and CC BY 4.0. Calls: Department of Conservation, reusable with credit, and iNaturalist observers, CC0 and CC BY 4.0. Photos: iNaturalist observers, CC0 and CC BY 4.0. Each is named on the bird's page.
- Music for videos: made for this site with [ACE-Step v1 3.5B](https://huggingface.co/ACE-Step/ACE-Step-v1-3.5B) (Apache 2.0). `scripts/music/README.md` has the words and seeds.
- Elevation: Terrain Tiles on AWS (Mapzen, with LINZ data for New Zealand).

Not for navigation.

## Emergency guide

The red SOS button beside the map, a row in Settings and a button on the Today page open it. `/#emergency` does too, and Android offers that when the site's home screen icon is held down. `src/sos.js` is the page, `src/look/rescue.js` its pictures and `src/data/emergency.json` the advice.

- It must open with nothing but the site's own code: no fetches, no files from `public/`, no 3D map.
- Every part names its sources in `from`, and a test checks that. The advice is shortened from New Zealand rescue, outdoor and first aid organisations (iPhone's satellite steps are Apple's, and satellite texting is One NZ's). Don't add advice without a source, and change `checked` only after reading them all again. Check the phone numbers first.
- `src/gridref.js` turns a position into a Topo50 grid reference, rounded to the nearest 100 m. It was checked against the map server of the Department of Conservation (1,429 huts, all within a millimetre) and the sheet names against LINZ's calculator. The Chathams have a grid of their own, so only latitude and longitude show there.
- The page looks for the position itself while it is open, without moving the map. In low battery mode it stops once it is within 25 m, and has a Check again button.
- Nothing is sent or dialled by itself. Call 111 and Text it to someone open the phone's own apps.

## Paper maps

**Paper maps** on a plan's page makes A4 pages of the topo map with the way, its huts and the kilometre grid on them, at 1:50,000 or 1:25,000, to print or save as a PDF. A trip that needs more than one page gets an overview with its days as well.

- `src/paperpages.js` lays the pages out on the NZTM2000 grid, so that squares are square. They go in walking order, and ground that is already on a page is not printed again.
- `src/papermap.js` draws each page as one picture at 300 dots an inch, from the same tiles as the topo map, so it works with no reception where the maps are saved. A page says so if part of the map could not be had.
- `src/pdf.js` writes the PDF by hand. Its pages are exactly A4, so distances measure true when it is printed at 100%.

## The Back button

`src/trail.js` gives each page, the topo map and anything that covers the screen a step in the browser's history, so Back on a phone closes one at a time. A new thing that covers the whole screen needs a line in `COVERS` in `src/main.js`.

## Staying quick

- `src/map.js` draws only when something has changed. Moving water and weather redraw the ground but not the markers, and on a phone they wait while a list is scrolled.
- `src/pace.js` draws the moving map a little coarser on a phone that can't keep up. It is always sharp at rest.
- See-through, two-sided materials need `forceSinglePass`, or three.js draws them twice.
- The panel shows before the 3D map's code runs, and `src/early.js` has the first area's files on their way by then. Saving maps for later waits until the first map is up.

A phone stops a page's downloads when it sleeps or shows another app. `backAgain` in `src/main.js` starts them again as soon as the site is back on screen, unless someone pressed Pause, and the screen is kept on while Maps on this device is open and something is on its way.

## Working without reception

- `src/sw.js` keeps the site itself, one version back, and every file in `public/terrain`, `public/art`, `public/range` and `public/names` for the kept areas. The build lists those by fingerprint in `/files.json`, so only what changes is fetched again. Data imported by the code comes along with it.
- A page asks for its tracks by the fingerprint it was built with (`trackFiles`, written into `index.html`). The first opening after an update still has the service worker from before, which would otherwise hand over the old tracks, and new road ends would be joined to nothing.
- `src/packs.js` keeps the topo maps in IndexedDB. Each area has its own edition, and a new one is saved in full before it replaces the old one. A download that breaks off waits for the connection and carries on, in the middle of a file if need be. Saved files and tile lists are only opened when a tile is asked for, so keep it that way: reading them all as the site opened took seconds on a phone with the whole country saved.
- Everything the site ships must be reachable by Download everything: `tests/everything.test.js` fails if a topo pack is left out, or if a folder in `public/` is missing from the list in `vite.config.js`.
- `src/ahead.js` keeps a ten-day forecast for places spread over the kept areas, and the river levels. They refresh every three hours while the site is open with a connection. `savedNow()` gives the saved weather for this hour.
- `src/ready.js` is the Get ready to go page, which fetches all of this and shows what is saved and how old it is.
- After days away the sign-in has to be renewed. Until then the person stays signed in on the page and changes wait on the device.
