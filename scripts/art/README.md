# Hut and range paintings

`huts.txt` describes every hut (id, shape and colours, setting), written from the photos on DOC's hut pages. The photos
themselves are not used or copied. `posters.txt` does the same for the four ranges. Each line becomes one painting made with
Z-Image Turbo in ComfyUI (8 steps, cfg 1, shift 3, `res_multistep`/`simple`, then a 1.5x second pass at denoise 0.4).

No photo or description was found for Island Forks Hut or North Mangahao Bivvy, so their colours are a guess.

## Words used

Huts, at 768x768 (1024x768 where a whole mountain has to fit, with "about a third as wide" and "The whole mountain with its
summit is in view below a band of open sky." added at the end):

> Vintage New Zealand travel poster illustration, hand-pulled screen print, bold simplified flat shapes with crisp edges, a
> small set of rich inks, subtle ink grain. The whole hut stands in the middle, about half as wide as the picture, seen
> completely from one corner with space all round it. Full-bleed artwork running off every edge. Nobody there, plain unmarked
> surfaces, no letters, no signs. The hut: … It stands here: …

- In forest: "Rounded leafy native New Zealand trees, tree ferns and flax crowd close around the hut, tall tree trunks, only a
  little sky."
- In the open: "New Zealand mountain plants: tussock, flax and low rounded shrubs."
- Then one light, varied from hut to hut unless the setting has its own weather: "early golden light, pale gold sky", "soft
  silver-green misty morning, pale mint sky", "clear bright midday, light teal-blue sky" or "rosy peach dusk, warm pink sky".

Posters, at 832x1248:

> Vintage New Zealand travel poster illustration, hand-pulled screen print, bold simplified flat shapes with crisp edges,
> limited rich palette of deep bush green, teal shadow, tussock gold, warm cream and one vivid orange accent, long low dawn
> light, subtle ink grain. Tall full-bleed artwork that fills the whole picture right to every edge, with a wide calm empty
> cream and gold sky across the top quarter. Nobody there, no letters, no signs. …

## From paintings to the site

ComfyUI saves `<region>/<hut>-<try>_00001_.png` and `poster/<region>-<try>_00001_.png`. Then:

    python3 scripts/art/tidy.py FOLDER   # needs Pillow

crops the rough paper edge and writes `public/art/huts/<region>/<hut>.webp` and `public/art/posters/<region>.webp`. It takes
the newest try of each, unless `picks.json` names another.

## The rest of New Zealand

`huts-nz.txt` describes the 813 huts outside the four home ranges, by DOC's asset id (`doc` in `src/data/huts.json`). DOC has no
photo of the last 32, so their shapes and colours are a guess. These were painted in one pass at 1216x880 (9 steps, seed 4242 plus
the hut's place in the list), cropped to 1058x767 from 79, 34, and laid out in sheets for `moods.py huts SHEET ids...`. The 29
posters were painted at 960x1440 (12 steps) and cropped by 6% at the sides and 5% at the top and bottom.

When a painting or poster is added, take the `"art": false` or `"poster": false` flag off its hut or area in the same commit.
