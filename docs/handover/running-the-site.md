# Running the site

## Deploys (Vercel)
- The free plan allows 100 builds a day, reached once on 24 December 2026. Only `main` builds; `claude/` branches are switched off in `vercel.json`, so there are no previews.
- A refused build doesn't retry. The next merge that builds carries everything before it.
- If a build hangs (27 December 2026, about 45 minutes), cancel all but the newest in the Vercel dashboard.
- The repository and each build are about 3 GB, mostly map packs. GitHub advises at most 10 GB of history, and Vercel's free plan 100 GB of traffic a month. A device saving everything takes about 3 GB. Think before adding or remaking packs.

## Supabase
- Use only the project named "Tramping". Leave every other project alone.
- Free projects pause after about a week unused. Whether the nightly job prevents that is unproven.
- Functions (`garmin`, `share`, `doc-alerts`, `backup`, `push`, `watch`) must be redeployed by hand when their folder changes.
- A new kind of synced item needs the constraint `items_kind_check` widened **before** the code goes live, or the whole sync fails. Copy `supabase/migrations/20261227070000_dips.sql`: it adds to the existing list, so parallel work doesn't undo itself.
- After a failed sign-in renewal, Supabase waits 60 seconds, so syncing starts about a minute after reception returns.
- Secrets live only in Supabase, never in the repository or a chat.

## Backup
README "Nightly backup" has how to check and restore. Ask James2 what to restore first. A rehearsal of the restore worked. Not tried live: putting a photo file back, or a phone taking in a restore.

## Garmin
- Someone pastes their own Garmin key into the site after signing in. Keys last up to a year, and Garmin emails before they expire.
- Garmin answers 400 to a search with its area filter, so the function lists everything and the site filters.
- The personal key is read-only, so it can't push courses to a watch. The Hut Tracker watch app does that instead: see `watch/README.md`.

## DOC alerts
- They come through the `doc-alerts` function, at most once an hour. The DOC key is a function secret. A 403 means the key isn't subscribed to that API.
- DOC says its APIs change substantially in early 2027: recheck at https://api.doc.govt.nz/news.
- Park-wide and road alerts aren't in the feed unless DOC ties them to a hut or track.
- Go or no-go goes by more than closures: a slip or a missing bridge makes it "Think twice". New DOC wording counts until it is added to `MINOR` in `src/alerts.js`.
- "Closed or unsafe" goes by the title, or text saying the place is closed. Trip suggestions skip huts whose alert title says closed now, destroyed or removed. They still offer unsafe-but-open huts, dated closures and closed tracks, with the alert shown.

## Offline
- Files in `public/art` or `public/terrain` are saved by themselves for kept areas. "Download everything" (about 3.1 GB) is in Settings. `tests/everything.test.js` fails if a new pack or `public/` folder is left out.
- Topo that was only looked at is kept until cleared, at James2's request. It never counts as a saved area.
- Downloads run only while the site is open. Chrome's Background Fetch could carry on with it closed, but couldn't be tested, so it isn't built.
- Broken old-map pictures at Taranaki were once seen on a phone. The guess is an unreadable saved file. Bad files are now fetched again. If it comes back, look at the phone's storage.

## Low battery mode
- Position every 2 minutes, a dark map, and an offer at 20% battery. DOC alerts are still fetched on opening, for safety.
- Anything new that moves, downloads or syncs by itself must ask `low.on` or `still()`.
- Hours of battery saved are unproven.

## Speed
- The main script is about 1 MB (320 kB compressed). It only matters on a first visit.
- Using fewer Leaflet layers was tried, with no gain.

## Writing code
- For a list a page fetches and then redraws itself, use `createAsk` in `src/ask.js`, or it asks over and over with no reception.
- A full-screen view needs a line in `COVERS` in `src/main.js`, or Back won't close it.
- Short class names in `src/style.css` have clashed twice. Check a new one is unused, or scope it.
- A new switch goes in `SWITCHES` (`src/look.js`) and in `GROUPS` (`src/settings.js`), and map switches in `LAYERS` (`src/menu.js`).
- Every switch is also written on `<html>` as `data-<switch>`. A tap handler or test must look for `button[data-...]`. A bare selector once made every map tap open the wrong page.
- If a welcome tour button moves, change its step in `src/tour.js`.

## Testing
- Start Chromium with `--disable-3d-apis` when the 3D map isn't being tested.
- Use city centres for made-up positions, never a real person's.
- Open-Meteo has a daily limit per address, so use a stand-in forecast in tests.

## Hosts that refuse scripts
From the container used until now:
- LINZ, DOC's open data and iNaturalist work once allowed in the environment's network settings.
- OpenStreetMap's servers are blocked. The scripts read Overture Maps on S3 instead.
- comcom.govt.nz and Mendeley refuse scripts, so those files need a browser download.
- Hut Bagger, tramper.nz and fishandgame.org.nz refuse curl but open with a page reader.
