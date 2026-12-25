# Music for videos

Ten tracks made with [ACE-Step v1 3.5B](https://huggingface.co/ACE-Step/ACE-Step-v1-3.5B) (Apache 2.0) in ComfyUI. The words for each are in `make.py`.

1. `make.py` queues four takes of each, 100 seconds long, in a local ComfyUI, and keeps them in `raw/`. It needs `ace_step_v1_3.5b.safetensors`.
2. `pick.py` measures them (steady level, beat, bass) and finds the best 56 seconds. The longest video is about 50. It needs ffmpeg and numpy.
3. `finish.py ../../public/music` cuts, levels to -16 LUFS and saves them. `picks.json` says which take to use where the measured best was not the one.

To add a track, put its file in `public/music/` and a line in `src/look/music.js`.

Used now:

- billy seed 5104 from 11.699 s, -16.0 LUFS, peak -1.8 dB, 766 KB
- fireside seed 5102 from 0.902 s, -16.0 LUFS, peak -2.8 dB, 766 KB
- mist seed 5101 from 16 s, -16.0 LUFS, peak -2.6 dB, 766 KB
- ridge seed 5101 from 3.247 s, -16.0 LUFS, peak -2.0 dB, 766 KB
- river seed 5101 from 0.972 s, -16.0 LUFS, peak -1.9 dB, 766 KB
- scree seed 5104 from 22.357 s, -16.0 LUFS, peak -1.6 dB, 766 KB
- stars seed 5101 from 24 s, -16.0 LUFS, peak -1.9 dB, 766 KB
- summit seed 5102 from 4.64 s, -16.0 LUFS, peak -3.2 dB, 766 KB
- swingbridge seed 5102 from 27.094 s, -16.0 LUFS, peak -1.9 dB, 766 KB
- tarn seed 5101 from 0 s, -16.0 LUFS, peak -4.5 dB, 766 KB
