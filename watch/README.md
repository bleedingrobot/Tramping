# Watch app (a test)

A small Garmin Connect IQ app for the fēnix 9. It fetches one route, `public/watch-test.fit`, and the watch saves it with its own courses. The site itself never uses that file, so it is not one it saves for offline. It is not in Garmin's store. If the test works, the next step is a list of your own plans.

To build it you need Garmin's SDK, and the fēnix 9 device files, which come only through Garmin's SDK Manager with a Garmin sign-in. Keep the signing key out of this repository, which is public.

    openssl genrsa -out key.pem 4096
    openssl pkcs8 -topk8 -inform PEM -outform DER -in key.pem -out key.der -nocrypt
    monkeyc -f watch/monkey.jungle -d fenix947mm -o HutTracker.prg -y key.der

Copy the `.prg` file to `GARMIN/Apps` on the watch.
