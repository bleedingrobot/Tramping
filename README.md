# Hut tracker

A hut bagging and tramp planning site for the Tararua, Aorangi and Ruahine ranges and Mt Taranaki, on a 3D map.

- **Huts:** 123 huts. Tap the hut icon to bag one, then add a date and notes.
- **Plan:** days, stops and hours, with daily totals and how many new huts the trip adds.
- **Tramps:** add Garmin FIT, GPX or zip files. Huts within 150 m of the track are bagged with the date, legs are timed hut to hut, and each tramp can be replayed as a flyby.

The Look menu switches the map between dawn, Swiss mist and bright sun, and turns the stamps, bagging animation and other details on or off.

Records are kept in the browser (IndexedDB) and synced when signed in. Backups are made and loaded from the Garmin tab. James2's huts and trip plans from their spreadsheet are in `src/data/record.json` and load the first time a browser opens the site.

## Syncing

`src/sync.js` keeps devices the same through a Supabase project, using the table in `supabase/migrations/`. `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (the publishable key, never the secret one) point a build at another project. Each hut, plan, tramp and leg time syncs separately, and the latest change wins.

## Offline and topo maps

`src/sw.js` keeps the site itself, so it opens with no reception. `src/topo.js` is a flat topo map with the phone's position. Its tiles come in packs (`src/packs.js` describes the files) that a phone can save. The topo button stays hidden until there are packs at `/topo/`, or at `VITE_TOPO_URL`.

## Run it

```
npm install
npm run dev
npm test
npm run build   # static site in dist/
```

## Terrain

`public/terrain/` is generated. To rebuild it after changing `src/data/regions.json` or hut positions:

```
pip install numpy scipy pillow
python scripts/bake_terrain.py            # or name ranges to bake just those
```

## Data

- Huts: Department of Conservation, CC BY 4.0. Island Forks Hut, Holdsworth Lodge, Waikuku Lodge and road ends are placed from public hut listings, including NZ Route Guides.
- Elevation: Terrain Tiles on AWS (Mapzen, with LINZ data for New Zealand).

Not for navigation.
