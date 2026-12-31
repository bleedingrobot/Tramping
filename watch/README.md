# Watch app

A small Garmin Connect IQ app for recent Garmin watches (the list is in `manifest.xml`). It lists the routes sent from the site, and the watch saves the chosen one with its own courses. It is in Garmin's store only as a private beta.

- The first time, it shows a code. Someone types that into "Send to your watch" on a plan, and the watch is linked to their account.
- It talks to `supabase/functions/watch`, with a key only that watch has. The site makes the course file (`src/fit.js`).
- One watch each: linking another replaces the first.

To build it you need Garmin's SDK, and the device files for each watch, which come only through Garmin's SDK Manager with a Garmin sign-in. Keep the signing key out of this repository, which is public.

    openssl genrsa -out key.pem 4096
    openssl pkcs8 -topk8 -inform PEM -outform DER -in key.pem -out key.der -nocrypt
    monkeyc -f watch/monkey.jungle -d fenix947mm -o HutTracker.prg -y key.der

Copy the `.prg` file to `GARMIN/Apps` on the watch. A beta in the store shows only for the account that uploaded it, so this is how anyone else gets the app.

The list leaves out the small Instinct screens (E and 3 Solar), where the words do not fit, and watches that cannot save a course, such as the Venu 3 and Forerunner 55.

To try it in the simulator without an account, see `watch/stand-in.mjs`.

For Garmin's store, build with `-e -r -o HutTracker.iq` in place of `-d` and the `.prg`, and upload it as a new version of the beta. Raise the version in `manifest.xml` first. Every update needs the same signing key.
