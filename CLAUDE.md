# Hut tracker

A hut bagging and tramp planning site for all of New Zealand, live at https://tramping.vercel.app. Plain JavaScript built with Vite, three.js for the 3D map, Leaflet for the topo map, Supabase for sign-in and syncing. Used mostly on an Android phone. **Everything must work offline.**

## Commands
- `npm install`, `npm run dev`, `npm run build` (the site goes in `dist/`)
- `npm test` runs everything; `node --test tests/tides.test.js` runs one file. Pull requests run the tests and the build.

## Where the code lives
- `src/main.js`: starts the site, pages and panels. Long, so search it rather than reading it all.
- `src/map.js` is the 3D map, `src/topo.js` the topo map, `src/look/` the drawing, sky, film and posters.
- `src/store.js` holds a person's record, `src/sync.js` syncs it, `src/sw.js` and `src/packs.js` keep things offline.
- Other features have their own file in `src/`, with a comment at the top saying what it does.
- `src/data/` is built-in data, `public/` baked maps and art, `scripts/` makes both, `supabase/` the database and functions.
- `watch/` is the Garmin app that takes routes, `watch-faces/` two Garmin watch faces.

## Which README section to read
Don't read the whole README. Find the heading with `grep -n '^## ' README.md` and read that section only.
- One feature: the section with its name (Tides, Birds, Guided routes and so on)
- New area or huts: Adding an area. Baked maps and tracks: Terrain, tracks and topo maps
- Anything saved or downloaded: Offline and topo maps, Working without reception
- Sign-in, syncing or the database: Syncing, Nightly backup, Shared links
- Slow maps or loading: Staying quick. A page that covers the screen: The Back button
- New data: Data, for licences and credits. Hut research: Research notes

## Past decisions and gaps
`docs/handover/README.md` lists notes on what was decided, what is hidden on purpose, what is unproven and what to recheck. Read the one that fits the job. This repository is public, so keep private details out of them.

## Working rules, from James2
- Start work from `origin/main`, whatever GitHub's default branch is.
- Run no more than two threads at once. Queue the rest.
- Group small fixes into one thread and one pull request.
- Don't schedule a wake-up just to merge something or check it is live. Use GitHub auto-merge where it's available. If the deploy hasn't finished when you do, say "merged, deploying" and stop.
- Check the live site only for changes to sign-in, syncing, backups or the database, or if James2 reports a problem.
- Use a lower effort level or a smaller model for routine fixes, where you can choose.
- The monthly hut recheck is not changed by these rules.
