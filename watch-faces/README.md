# Watch faces

Free Garmin watch faces for round AMOLED watches, first made for the fēnix 9 Pro 51 mm (466 x 466). They show heart rate and days of battery, and go almost black with the wrist down: Garmin turns the screen off if more than a tenth of its light is used then. None turns GPS on or sends anything anywhere.

- **Tararua Skyline** (`skyline/`): the tops from the Masterton side, drawn from real height data, with an orange hut in front. Eight pictures, from night through sunrise to nightfall, follow the real sunrise and sunset. The sun rides a dotted path, and the moon shows its real shape and roughly where it is.
- **Tararua Topo** (`topo/`): a map around one of six huts, pale by day and dark by night, with hands or digital time. Holding the face opens the watch's editor, for the hut, the hands, the colour and the two numbers at the bottom.
- **Tararua Print** (`print/`): the ridges as an old travel poster, with mist in the valleys and a hut whose light comes on at dusk. Five pictures follow the sun, and the moon shows its real shape.
- **Tararua Stars** (`stars/`): the real stars turning around the south celestial pole, above the hills south of Dundas, each with a trail of the last 80 minutes. The watch draws them once a minute from a list of 262 stars.
- **Tararua Lines** (`lines/`): every real ridge of the range seen from above, as a glowing web whose colours follow the sun.
- **Tararua Ink** (`ink/`): the skyline in brush and ink on paper, with a red sun that crosses the sky. The paper is dark at night.
- **Tararua Bush** (`bush/`): a photo of a small waterfall on the Barra Track, in light that follows the sun, with hands.
- **Tararua Woodblock** (`woodblock/`): a made-up hut under the real tops, as a Japanese-style print. Its windows are lit at dawn, dusk and night.
- **Tararua Stained Glass** (`glass/`): made-up peaks and a sun in coloured glass and lead.
- **Tararua Goblin Forest** (`goblin/`): made-up twisted, mossy beech trees, with glow-worms at night and with the wrist down.
- **Tararua Hut Stamps** (`stamps/`): the site's own hut paintings as postage stamps, one of ten huts each day, with the date in the postmark.
- **Tararua Moonrise** (`moonrise/`): a huge moon in its real shape behind the tops. It climbs while the moon is up, and waits half hidden the rest of the time.

`taranaki/` holds Taranaki faces of the same kinds: Skyline, Ink, Print, Woodblock, Stained Glass, Lines, Paper, Stars, Hut Stamps and Moonrise. Each uses the code of the Tararua face of the same name and has only its own app id, name, pictures and fonts, so a fix to one is a fix to both, and both need an update in the store. `bake_taranaki.py` makes them. The mountain is the real one, except in Stained Glass.

`worlds/` holds nineteen fantasy and sci-fi faces, all original and from no particular book: Dragon Moon (`dragon/`), Dragon Crest, Dragon Flight (`above/`), Dragon Mark, Dragon Eye, Spell Circle, Sea Monster (`kraken/`), Angel Light, Starship, Visitors, Ringed World, Black Hole, Two Suns, Giant Robot, Neon City, Adrift, Wormhole, Cockpit and Star Whales. Each is four pictures that follow the sun and a dim one for when the wrist is down. `bake_worlds.py` makes them, with one drawing file for each in `scripts/watch_faces/worlds/`.

Woodblock, Stained Glass, Goblin Forest and those in `worlds/` share one view, `shared/painted/PaintedView.mc`. A new face that is one picture for each part of the day needs only its pictures, fonts and the heights of its words.
- **Tararua Paper** (`paper/`): the hills around Mitre as layers of cut paper, one for each 95 m of height, with hands. Green by day, plum and apricot around sunrise and sunset, blue by night.
- **Tararua Paper Digital** (`paper-digital/`): the same cut paper around Mount Hector, with the time as big numbers of cream paper laid on top. Their soft shadow is a font of its own.
- **Tararua Light** (`light/`): real photos that change with the sun. Blue ridges at dawn and by night, Mitre Peak by day with the time standing behind the summit, and Kāpiti Island at sunset.

The vívoactive 5 has no setting for the height's units and always says feet, so Skyline follows its distance units there.

`shared/` holds what they share: the sun and moon (`Sun.mc`), worked out on the watch, the readings and the fonts. The pictures and numerals are made by `scripts/watch_faces/bake.py` for Skyline and a `bake_` script for each of the others.

`store/` holds the pictures and words for each face's page in Garmin's store.

To add a hut to the topo face, add it to `HUTS` in `bake_topo.py`, two styles in `topo/resources/resources.xml`, two pictures in each `topo/sizes/*/pictures.xml`, and the lists in `TopoView.mc`, all in the same order.

Everything is laid out on a screen 466 across, and `shared/source/Fit.mc` fits it to others. Pictures and fonts are baked for each size, in `sizes/`. All but Topo fit the 51 round AMOLED watches with Connect IQ 5.0 or later. Seven of them can't blend a glow, so in Skyline, Print, Ink and Moonrise `sizes/390-plain` and `416-plain` give them a sun and moon without one (Moonrise has no glow there), and in Light a peak with a hard edge. Topo fits only the 23 that have Garmin's on-watch editor, as that is the only way to pick its hut. To add a watch of a size already here, add its id to `manifest.xml`. A new size also needs a line in each `monkey.jungle`, its size in the bake scripts, and copies of `pictures.xml` and `fonts.xml`.

To build one, see `watch/README.md` for the SDK and key:

    monkeyc -f watch-faces/skyline/monkey.jungle -d fenix9pro51mm -o TararuaSkyline.prg -y key.der

The app ids in the manifests and the signing key must stay the same, or updates won't reach people who have the face.

Heights: Terrain Tiles on AWS (Mapzen; NZ data from LINZ). Stars: Hipparcos, by way of d3-celestial (BSD 3-Clause, © 2015 Olaf Frohn). Tracks and huts: LINZ Topo50 and the Department of Conservation, CC BY 4.0. Numerals: Barlow Condensed by Jeremy Tribby and Jost by Owen Earl, Shippori Mincho by FONTDASU and Cormorant Garamond by Catharsis Fonts, Marcellus by Astigmatic and Josefin Sans by Santiago Orozco, SIL Open Font License. The moon in Moonrise, Dragon Moon and Sea Monster is from NASA's Lunar Reconnaissance Orbiter (Wikimedia Commons, `Moon_nearside_LRO.jpg`). Photos in Light: "Tararuas", "Mitre Peak - Tararua Range" and "Kāpiti Island" by [Geoff McKay](https://www.flickr.com/people/129472387@N07), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), cropped, recoloured and darkened, with more sky added above Mitre. Photo in Bush: "Barra Track Mini-Waterfall", also by Geoff McKay, CC BY 2.0, cropped, recoloured and darkened.
