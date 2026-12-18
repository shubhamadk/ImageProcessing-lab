"""Reference outputs for Unit 6 from OpenCV and scikit-image. Run: python3 tests/fixtures/make_fixtures6.py"""
import json, cv2, numpy as np
from scipy import ndimage as ndi
from skimage.filters import threshold_otsu

rng = np.random.default_rng(6)
flat = lambda a: [float(v) for v in np.asarray(a, dtype=np.float64).ravel()]
# a test picture with clear structure: shapes on a gradient, plus noise
yy, xx = np.mgrid[0:60, 0:80]
img = 40 + 0.5 * xx + 90 * (((xx - 30) ** 2 + (yy - 28) ** 2) < 14 ** 2) + 70 * ((xx > 50) & (xx < 72) & (yy > 12) & (yy < 44))
img = np.clip(img + rng.normal(0, 4, img.shape), 0, 255).astype(np.uint8)
out = {"w": 80, "h": 60, "img": flat(img), "cases": {}}
# Otsu (skimage returns t with foreground img > t) on the image and on a two-peak sample
out["otsu"] = int(threshold_otsu(img))
bimodal = np.concatenate([rng.normal(70, 12, 3000), rng.normal(180, 15, 2000)]).clip(0, 255).astype(np.uint8)
out["otsu_bimodal"] = {"data": [int(v) for v in bimodal], "t": int(threshold_otsu(bimodal))}
# adaptive thresholding (OpenCV replicates the border); window 11 and 15, C = 2 and 5
for mode, flag in [("mean", cv2.ADAPTIVE_THRESH_MEAN_C), ("gaussian", cv2.ADAPTIVE_THRESH_GAUSSIAN_C)]:
    for size, C in [(11, 2), (15, 5)]:
        out["cases"][f"adaptive_{mode}_{size}_{C}"] = {"params": {"mode": mode, "size": size, "C": C},
            "expected": [int(v) // 255 for v in cv2.adaptiveThreshold(img, 255, flag, cv2.THRESH_BINARY, size, C).ravel()]}
# Canny with no smoothing, 3x3 Sobel, L2 gradient
for lo, hi in [(40, 100), (60, 150)]:
    e = cv2.Canny(img, lo, hi, apertureSize=3, L2gradient=True)
    out["cases"][f"canny_{lo}_{hi}"] = {"params": {"low": lo, "high": hi}, "expected": [int(v) // 255 for v in e.ravel()]}
json.dump(out, open("tests/fixtures/unit6.json", "w"))
print("ok", out["otsu"], out["otsu_bimodal"]["t"], len(out["cases"]))
