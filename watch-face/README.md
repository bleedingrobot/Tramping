# Tararua Skyline watch face

A watch face for the fēnix 9 Pro 51 mm (466 x 466). It shows the Tararua tops from the Masterton side, drawn from real height data, with an orange hut in front.

- There are eight pictures, from night through sunrise to nightfall, picked by the real sunrise and sunset. The hut's windows are lit from sunset until the sun is nearly up.
- The sun follows the dotted path between sunrise and sunset. The moon shows its real shape and roughly where it is.
- Height, steps, time to sunset or sunrise, heart rate and days of battery are along the bottom.
- With the wrist down it is black except for the time, the line of the tops and the hut's windows. Garmin turns the screen off if more than a tenth of its light is used then, so keep it dark.
- The sun and moon are worked out on the watch (`source/Sun.mc`), from the last place it knew. It never turns GPS on and sends nothing anywhere.

The pictures, numerals and icon are made by `scripts/watch_face/bake.py`. To build it, see `watch/README.md`:

    monkeyc -f watch-face/monkey.jungle -d fenix9pro51mm -o TararuaSkyline.prg -y key.der

Heights: Terrain Tiles on AWS (Mapzen; NZ data from LINZ). Numerals: Barlow Condensed by Jeremy Tribby, SIL Open Font License.
