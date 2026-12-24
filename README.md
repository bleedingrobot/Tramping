# Hut tracker

A hut bagging and tramp planning site for the Tararua, Aorangi and Ruahine ranges and Mt Taranaki, on a 3D map.

- **Huts:** 123 huts. Tap the hut icon to bag one, then add a date, notes, who you went with and what shape the hut was in.
- **Plan:** days, stops and hours, with daily totals, distance and climb along the tracks, and how many new huts the trip adds.
- **Road ends:** 50 car parks and track starts, with directions, access rules, the huts each one leads to and the roads in. They are marked on both maps.
- **Gear list and trip sheet:** each plan has a packing list that carries over to the next one, and a one-page sheet to print or send to someone at home (`src/sheet.js`).
- **Go or no-go:** grades each day of a plan at its highest point, offers better days, and finds trips in the four ranges with better weather.
- **Tramps:** link Garmin to bring them in directly, or add FIT, GPX or zip files. Huts within 150 m of the track are bagged with the date, legs are timed hut to hut, and each tramp can be replayed as a flyby.
- **Photos:** each goes on the map where it was taken. A Google Takeout copy can be searched for photos near huts and tracks.

The Look menu switches the map between dawn, Swiss mist and bright sun, and turns the stamps, bagging animation and other details on or off.

Records are kept in the browser (IndexedDB) and synced when signed in. Backups are made and loaded from the Garmin tab. James2's huts and trip plans from their spreadsheet are in `src/data/record.json` and load the first time a browser opens the site.

## Syncing

Sign-in is with Google only. `src/sync.js` keeps devices the same through a Supabase project, using the table in `supabase/migrations/`. `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (the publishable key, never the secret one) point a build at another project. Each hut, plan, tramp and leg time syncs separately, and the latest change wins.

## Garmin link

`src/garmin.js` finds activities that began in the four ranges and brings in the chosen ones. It goes through the Supabase function in `supabase/functions/garmin/`, which holds each person's key for Garmin's Personal API in `garmin_links`, a table no browser can read. The key is made at https://connect.garmin.com/app/settings/personalApiToken, lasts up to a year and can only read. Garmin's terms allow personal, non-commercial use.

## Weather and rivers

`src/weather.js` holds the rules and `src/check.js` the page. Forecasts come from Open-Meteo (free for non-commercial use, CC BY 4.0), reaching 10 days. Because forecast surface wind is for smoothed-out hills, places above 700 m also use the free wind at that height. River flows are live from Greater Wellington's Hilltop server, compared with each river's own daily flows for December 2024 to November 2026 in `src/data/rivers.json`: "High" is the top fifth of days and "Very high" the top twentieth. Ruahine and Taranaki have no gauge here yet. The check only warns. It never says a trip is safe.

## Photos

A photo's place, time and caption sync with the rest of the record (`src/album.js`). The pictures are shrunk to 1920 px and lose their hidden camera details, are kept in the browser, and go to a private Supabase Storage bucket when signed in (`src/photos.js`). The place comes from the photo, then from a recorded tramp under way at that time, then from the phone's position for a new photo, then from the hut page it was added on. Android removes the place from photos chosen in its photo picker, so there is also a way to choose through Files and a way to set the place on the map. `src/takeout.js` reads Takeout zips without unpacking them, and nothing is copied until it is chosen.

## Tracks

`src/data/tracks/` is the track network for each range, baked from LINZ Topo50 lines. Plans follow it (`src/network.js`), and "Find my next trip" searches it for the most new huts for the walking (`src/suggest.js`). Hours come from distance and climb, fitted to DOC times for 66 segments, and scale to the walker's own pace once there is a recorded tramp. LINZ marks some lines as routes rather than tracks. Those are dashed on the map and called out in plans. Routes that LINZ lacks but OpenStreetMap has, such as the main range between Herepai and Jumbo, are added by `scripts/osm.py`. Two that James2 walked and recorded, to Dorset Ridge Hut and Mid King Biv, are in `scripts/walked.json`, which holds only the lines: this repository is public, so never put dates, times or trailheads there. Both kinds are dotted, and called unofficial in plans, trip ideas and trip sheets. Plans never follow the ones that go above 2,000 m, which are climbs on Mt Taranaki.

## Road ends

`src/data/roadends.json` lists them. Directions, walking times and access rules are summed up from Department of Conservation pages (each entry links its source, `src`), read on 24 December 2026, so check them again now and then. `car` is any, 4wd, permit, permission or foot. `join` is where the track starts when that is some way from the car. `also` lists nearby places where other tracks leave the same road end, and `aka` names the site used before, so old plans still work. `src/data/hut-access.json` has access notes for huts with no road end. No landowner's name or number belongs in either: link the DOC page instead.

`src/data/roads.json` holds the roads in, from Topo50. Other places where a mapped track meets a road are offered too, marked as having no access notes. LINZ draws footbridges as short roads, so `scripts/roads.py` leaves out roads that go nowhere.

## Offline and topo maps

`src/sw.js` keeps the site itself, so it opens with no reception. `src/topo.js` is a flat Topo50 map with the phone's position. Its tiles are in `public/topo/`, packed as `src/packs.js` describes, about 157 MB for all four ranges. Every device saves them by itself unless it is on mobile data or has data saving on, and the Look menu has a button for then.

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
pip install numpy scipy pillow mapbox-vector-tile pyarrow
python scripts/bake_terrain.py                   # or name ranges to bake just those
LINZ_KEY=... python scripts/bake_tracks.py       # about 4,000 requests the first time
LINZ_KEY=... python scripts/bake_roads.py        # after bake_tracks.py, or after changing roadends.json
LINZ_KEY=... python scripts/pack_topo.py         # about 8,000 requests the first time
```

`LINZ_KEY` is the free key that https://basemaps.linz.govt.nz gives each visitor. Don't commit it.

## Data

- Huts: Department of Conservation, CC BY 4.0. Island Forks Hut, Holdsworth Lodge, Waikuku Lodge and road ends are placed from public hut listings, including NZ Route Guides.
- Road end directions and access notes: summed up from Department of Conservation pages, CC BY 4.0, and the Kāpiti Coast District Council's page on Ōtaki Gorge Road. Car park positions: © OpenStreetMap contributors.
- Track lines, roads and topo maps: LINZ, CC BY 4.0.
- Unofficial routes: © OpenStreetMap contributors, by way of Overture Maps. This puts the combined files in `src/data/tracks/` under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- Elevation: Terrain Tiles on AWS (Mapzen, with LINZ data for New Zealand).

Not for navigation.

## Working without reception

- `src/sw.js` keeps the site itself, one version back, and every file in `public/terrain` and `public/art`. The build lists those by fingerprint in `/files.json`, so only what changes is fetched again. Data imported by the code comes along with it.
- `src/packs.js` keeps the topo maps in IndexedDB. A new edition is saved in full before it replaces the old one.
- `src/ahead.js` keeps a ten-day forecast for places spread over all four ranges, and the river levels. They refresh every three hours while the site is open with a connection. `savedNow()` gives the saved weather for this hour.
- `src/ready.js` is the Get ready to go page, which fetches all of this and shows what is saved and how old it is.
- After days away the sign-in has to be renewed. Until then the person stays signed in on the page and changes wait on the device.
