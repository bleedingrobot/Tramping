// The height grid behind each range, shared by the 3D map and the drawings made from it.
let last = { id: null, job: null };

/** { data, w, h }: metres above the sea, row by row from the north-west. Only the newest range is kept. */
export function loadHeights(id) {
  if (last.id !== id) {
    const job = readHeights(`${import.meta.env.BASE_URL}terrain/${id}-height.png`);
    last = { id, job };
    job.catch(() => { if (last.job === job) last = { id: null, job: null }; });
  }
  return last.job;
}

/** The heights in a picture made by scripts/bake_terrain.py. */
export async function readHeights(url, Kind = Float32Array) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Terrain did not load');
  const img = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const d = cx.getImageData(0, 0, img.width, img.height).data;
  const out = new Kind(img.width * img.height);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4] * 256 + d[i * 4 + 1];
  return { data: out, w: img.width, h: img.height };
}
