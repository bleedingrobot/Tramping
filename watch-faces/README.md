# Watch faces

Free Garmin watch faces for the fēnix 9 Pro 51 mm (466 x 466 AMOLED). Both show heart rate and days of battery, and go almost black with the wrist down: Garmin turns the screen off if more than a tenth of its light is used then. Neither turns GPS on or sends anything anywhere.

- **Tararua Skyline** (`skyline/`): the tops from the Masterton side, drawn from real height data, with an orange hut in front. Eight pictures, from night through sunrise to nightfall, follow the real sunrise and sunset. The sun rides a dotted path, and the moon shows its real shape and roughly where it is.
- **Tararua Topo** (`topo/`): a map around one of six huts, pale by day and dark by night, with hands or digital time. Holding the face opens the watch's editor, for the hut, the hands, the colour and the two numbers at the bottom.

`shared/` holds what both use: the sun and moon (`Sun.mc`), worked out on the watch, the readings and the fonts. The pictures and numerals are made by `scripts/watch_faces/bake.py` and `bake_topo.py`.

To add a hut to the topo face, add it to `HUTS` in `bake_topo.py`, two styles and two pictures in `topo/resources/resources.xml`, and the lists in `TopoView.mc`, all in the same order.

To build one, see `watch/README.md` for the SDK and key:

    monkeyc -f watch-faces/skyline/monkey.jungle -d fenix9pro51mm -o TararuaSkyline.prg -y key.der

The app ids in the manifests and the signing key must stay the same, or updates won't reach people who have the face.

Heights: Terrain Tiles on AWS (Mapzen; NZ data from LINZ). Tracks and huts: LINZ Topo50 and the Department of Conservation, CC BY 4.0. Numerals: Barlow Condensed by Jeremy Tribby, SIL Open Font License.
