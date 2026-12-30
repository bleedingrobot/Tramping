# Plans, tramps and the record

## Planning on the map
Claude's choices: with a plan open, a tap on a hut adds it straight away; the start is tapped before a track; a track is added junction to junction, and tapping it again turns it round; a tapped track belongs to the leg after the last stop. A plan stays in one area.

## The glowing plan
Hot pink is kept for this alone. Only plans glow, not tramps or guided routes. The purple climbs lie over the pink, so a steep plan looks more purple.

## Flying a plan
Claude's choices: every hut passed shows its painting, nights use the night one, and the flight waits 2.5 seconds at each night's stop. Campsites and road ends show their name only. Unproven on a real phone.

## Planned tramps on the map
Claude's choices: off until switched on, plans with no date are shown, and a plan someone has sent shows before it is added. Other people's plans never show unless they have been sent.
James2 asked that the key shows only for plans in view. It is at the bottom left of the map, open to begin with on a computer and folded on a phone, and Route Guides parts have a blue-green edge.

## Trip totals
Any new export of a plan should use `src/totals.js`. Legs with no mapped track are left out of distance and climb, and the words say so.

## Watch courses
- A download on purpose: Chromium can't share GPX files, and Garmin's personal key is read-only.
- Garmin Connect on Android has no import button. Open the file from the Files app, or use Import on Garmin's website.
- Unproven: opening one on a real phone, following it on a watch, and whether hut markers show.

## Sharing
- Shared links show a copy, sent only on a button press. Tramp stories hide both ends of the track, photos there and companions' names by default. Trip links end three weeks after the call-for-help time.
- Emailing a plan: the site sends nothing itself. It opens a filled-in email. A new plan starts with nobody ticked, and several people on one email see each other's addresses. Gmail's compose address isn't documented by Google.
- Giving a plan to someone on the site: they get their own copy. The list shows names, never email addresses. Notes go only if ticked, and rescue details, gear and saved people never go. Offers wait up to 60 days.
- The pop-up comes up once per plan on each device, then the plan waits on the Plan tab (Claude's choice). Notifications start off, as browsers insist on asking.
- Unproven: a notification arriving on a real phone.
- Unproven: a plan sent between two real accounts, and a story link with real uploaded photos.

## Today page
Progress is kept on the phone, never synced. The hut book fields follow DOC's post of 31 March 2025. The page warns against writing health details or phone numbers.

## Where this weekend
People pick the areas they would drive to, kept on the device. Never put a home location in the repository.

## Hut visits
Claude's choices: dates within 3 days are one visit; passing within 150 m on a recorded tramp counts; hut totals count each hut once. Recorded visits can't be removed one by one.

## Badges and track notes
Badges are worked out, never stored. June to August stands in for snow. Track notes are private unless another feature shares them.

## Day walks
A day walk is a recording of 1 km or more, there and back in one day, that passed no hut. Suggestions are DOC's walks only. Some of DOC's lines are only part of a walk, so those show no length and are never marked walked.

## Joined tramps
- Days under 36 hours apart. Within 1 km a new day joins by itself; up to 15 km it asks.
- A joined tramp gets a new id. A tramp's points must never change under the same id.

## Tapping tramps
Several tramps on one track give a list. Taps do nothing while a plan, suggested walk, story or half-filled form is open.

## Photos
- Android's photo picker strips locations, so there is also "Choose from Files".
- Takeout search: within 500 m of a hut, 300 m of a track in a hut area, or during a recorded tramp and within 2 km of it. Photos with no location are offered by date and marked as a guess.
- Photos near tracks outside the hut areas are left out unless taken on a recorded tramp, as those tracks include town walkways.
- Takeout photos are saved smaller and get no second backup copy, as agreed with James2.
- HEIC photos may not open in Chrome.
- In a video, up to 30 photos can be chosen. Until then it ticks at most 8.

## Te Araroa
The Trust refreshes its files in November, February, May and August. Nothing reruns `scripts/araroa.py` by itself. Ferries are left out, and canoe sections count as trail.
