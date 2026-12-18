"""Reference outputs for Unit 5 (binary morphology) from SciPy / scikit-image. Run: python3 tests/fixtures/make_fixtures5.py
Convention: pixels outside the image are background (border_value = 0), as in the textbook."""
import json, numpy as np
from scipy import ndimage as ndi
from skimage import morphology as sm, measure

rng = np.random.default_rng(5)
flat = lambda a: [int(v) for v in np.asarray(a).ravel()]
A = (ndi.gaussian_filter(rng.random((20, 24)), 1.2) > 0.5).astype(np.uint8)
A[0, :4] = 1; A[-1, -3:] = 1; A[:, 0] |= (np.arange(20) % 3 == 0)  # shapes touching the border
H, W = A.shape
out = {"w": W, "h": H, "A": flat(A), "cases": {}}
c = out["cases"]
ses = {
    "square3": np.ones((3, 3), bool),
    "cross3": np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], bool),
    "hline5": np.array([[1, 1, 1, 1, 1]], bool),
    "asym": np.array([[1, 1, 0], [0, 1, 0], [0, 0, 0]], bool),   # not symmetric, to pin down the convention
}
for n, S in ses.items():
    c[f"erode_{n}"] = flat(ndi.binary_erosion(A, S, border_value=0))
    c[f"dilate_{n}"] = flat(ndi.binary_dilation(A, S, border_value=0))
    c[f"open_{n}"] = flat(ndi.binary_opening(A, S, border_value=0))
    c[f"close_{n}"] = flat(ndi.binary_closing(A, S, border_value=0))
# hit-or-miss: end-point-like template  (1 = object, 0 = background, x = don't care)
s1 = np.array([[0, 0, 0], [0, 1, 0], [0, 1, 0]], bool)     # must be object
s2 = np.array([[1, 1, 1], [1, 0, 1], [0, 0, 0]], bool)     # must be background
c["hitmiss_endpoint"] = flat(ndi.binary_hit_or_miss(A, s1, s2))
# holes and components (4-connected background holes; 8- and 4-connected objects)
filled = ndi.binary_fill_holes(A)
c["fill_holes"] = flat(filled.astype(np.uint8))
out["components"] = {"8": int(measure.label(A, connectivity=2).max()), "4": int(measure.label(A, connectivity=1).max())}
out["components_labels8"] = flat(measure.label(A, connectivity=2))
# skeleton by Lantuejoul is not what skimage computes, so only erosions/openings are pinned here
json.dump(out, open("tests/fixtures/unit5.json", "w"))
print("ok", len(c))
