# Night and snow paintings

Made from the finished day paintings, so each hut stays the same hut. ComfyUI, Z-Image Turbo, image to image:

1. Crop the day painting to the stamp's window (the same box as `tidy.py`) and scale it to 1104 by 800.
2. Tint it. Night: multiply with #6a84c4 at 0.88. Snow: screen with #9fb0c4 at 0.6 (17 huts that stayed bare: #bccadb at 0.72, denoise 0.82, seed 777).
3. Encode it and sample: 12 steps, res_multistep, simple, cfg 1, shift 3, seed 4242. Denoise 0.75 for night, 0.78 for snow.
4. Trim 2.2% off each side, scale to 480 by 348, lay them out in a sheet and cut it up with `moods.py`.

The prompt is the usual poster style, then the mood, then the hut's line from `huts.txt`.

- Night: "A clear moonlit night: the sky is rich midnight blue full of small stars, hills and trees in layered navy and deep teal, pale blue moonlight on the roof, and every window of the hut glows bright warm yellow, with golden lamplight falling on the ground in front. The hut: ..."
- Snow: "Full bleed picture with no border. Deep winter after heavy snow, clear strong colours: thick smooth white snow covers the whole roof of the hut, deep white snow covers all the ground, snow lies on every branch and plant, big soft snowflakes falling, slate blue-grey sky, cool blue shadows on the snow. The same hut, its walls keep their own strong colour: ..."
