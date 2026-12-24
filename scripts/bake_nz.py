"""Bake the map of the whole country behind the list of areas: public/art/nz.webp, with the sea left clear.

Its corners are in src/country.js as BOX, in zoom 8 pixels. Needs numpy, scipy, pillow and
mapbox-vector-tile, and LINZ_KEY the first time.
Elevation: Terrain Tiles on AWS (Mapzen; NZ data from LINZ). Lakes: LINZ, CC BY 4.0.
"""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

from bake_terrain import LAKE, ROOT, cover, mix, mosaic, smooth

X0, Y0, W, H = 63042, 39424, 2240, 3170  # zoom 8


def main():
    z = mosaic(8, X0, Y0, W, H)
    land = ndi.gaussian_filter((z > 0.5).astype(np.float32), 0.7)
    z = np.maximum(z, 0)
    gy, gx = np.gradient(ndi.gaussian_filter(z, 0.8) * 3.2, 450)
    norm = np.sqrt(gx * gx + gy * gy + 1)
    sun = np.clip((-gx * 0.8 + gy * 0.43 + 0.42) / norm, 0, 1)  # from the north-east, as on the 3D maps
    relief = ndi.gaussian_filter(ndi.maximum_filter(z, 9) - ndi.minimum_filter(z, 9), 3)
    snow = 2350 - np.linspace(0, 900, H)[:, None]  # it comes lower the further south you go
    col = np.broadcast_to(np.array([150, 164, 106], np.float32), (H, W, 3)).copy()
    col = mix(col, [66, 108, 66], smooth(relief, 110, 330))
    col = mix(col, [186, 158, 84], smooth(z, snow - 1250, snow - 950))
    col = mix(col, [150, 134, 118], smooth(z, snow - 700, snow - 450))
    col = mix(col, [250, 244, 236], smooth(z, snow - 330, snow))
    col = col * ((0.5 / norm)[..., None] * np.array([.86, .98, 1.08]) + (sun * 1.25)[..., None] * np.array([1.16, .98, .74]))
    lakes = cover({"x0": X0 * 16, "y0": Y0 * 16, "w": W * 16, "h": H * 16, "tiles": 8}, (W, H)) == LAKE
    col = mix(col, [74, 126, 134], ndi.gaussian_filter(lakes.astype(np.float32), 0.6))
    land[:, -8:] = 0  # the picture ends just off East Cape
    rgba = np.dstack([np.clip(col, 0, 255), land * 255]).round().astype(np.uint8)
    out = Image.fromarray(rgba, "RGBA").resize((W // 2, H // 2), Image.LANCZOS)
    out.save(ROOT / "public/art/nz.webp", quality=82, method=6)


if __name__ == "__main__":
    main()
