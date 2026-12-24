# Night and snow paintings

Made from the finished day paintings, so each hut stays the same hut. ComfyUI, Z-Image Turbo, image to image:

1. Crop the day painting to the stamp's window (the same box as `tidy.py`) and scale it to 1104 by 800.
2. Tint it. Night: multiply with #6a84c4 at 0.88. Snow: screen with #9fb0c4 at 0.6 (17 huts that stayed bare: #bccadb at 0.72, denoise 0.82, seed 777).
3. Encode it and sample: 12 steps, res_multistep, simple, cfg 1, shift 3, seed 4242. Denoise 0.75 for night, 0.78 for snow.
4. Trim 2.2% off each side, scale to 480 by 348, lay them out in a sheet and cut it up with `moods.py`.

The prompt is the usual poster style, then the mood, then the hut's line from `huts.txt`.

- Night: "A clear moonlit night: the sky is rich midnight blue full of small stars, hills and trees in layered navy and deep teal, pale blue moonlight on the roof, and every window of the hut glows bright warm yellow, with golden lamplight falling on the ground in front. The hut: ..."
- Snow: "Full bleed picture with no border. Deep winter after heavy snow, clear strong colours: thick smooth white snow covers the whole roof of the hut, deep white snow covers all the ground, snow lies on every branch and plant, big soft snowflakes falling, slate blue-grey sky, cool blue shadows on the snow. The same hut, its walls keep their own strong colour: ..."

## The rest of New Zealand

The 813 huts in `huts-nz.txt` use the same steps, with these changes:

- Night is unchanged, unless the day painting has an orange or brown sky. Those (Hooker, Tasman Saddle, Rangipo) need multiply with #3458c0 at 1 and denoise 0.86.
- Snow: screen with #bccadb at 0.66, denoise 0.8, seed 4242 plus the hut's place in the list.
- The colour of the roof is taken out of the hut's line and "roof" becomes "snow-covered roof", or the roof stays bare.
- Snow prompt for huts in forest: "a thick smooth white blanket of snow covers the whole roof of the hut so none of the roof colour shows, thick white snow covers all of the ground ... Rounded umbrella-shaped leafy trees with bare trunks and tree ferns stand behind the hut, dark green leaves topped with thick caps of white snow." Without it the trees turn into bare northern ones and firs.
- For huts in the open: "White snowy hills and snow-capped tussock clumps behind the hut."
- Arched and A-frame huts need "keeps its own unusual shape" and a line that starts with the shape.
