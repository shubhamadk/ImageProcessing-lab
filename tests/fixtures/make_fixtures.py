"""Reference outputs for the TypeScript tests. Run: python3 tests/fixtures/make_fixtures.py
Needs numpy, scipy, opencv-python and scikit-image. The JSON it writes is committed, so CI does not need Python.
Border handling: OpenCV's BORDER_REFLECT_101 == scipy mode='mirror' == numpy pad mode='reflect' (edge pixel not repeated)."""
import json, cv2, numpy as np
from scipy import ndimage
from skimage.metrics import structural_similarity, peak_signal_noise_ratio, mean_squared_error

R101 = cv2.BORDER_REFLECT_101
rng = np.random.default_rng(0)
img = rng.integers(0, 256, (12, 16)).astype(np.uint8)
f = img.astype(np.float32)
H, W = img.shape
flat = lambda a: [float(v) for v in np.asarray(a, dtype=np.float64).ravel()]
case = lambda params, out: {"params": params, "expected": flat(out)}
filt = lambda k, a=f: cv2.filter2D(a, -1, np.asarray(k, np.float32), borderType=R101)

out = {"image": {"w": W, "h": H, "data": flat(img)}, "cases": {}}
c = out["cases"]

c["mean3"] = case({"size": 3}, cv2.blur(f, (3, 3), borderType=R101))
c["mean5"] = case({"size": 5}, cv2.blur(f, (5, 5), borderType=R101))
c["weighted3"] = case({"size": "3"}, filt(np.outer([1, 2, 1], [1, 2, 1]) / 16))
g = cv2.getGaussianKernel(5, 1.0)
c["gaussian5_s1"] = case({"size": 5, "sigma": 1.0}, filt(g @ g.T))
c["median3"] = case({"size": 3}, ndimage.median_filter(img, size=3, mode="mirror"))
c["median5"] = case({"size": 5}, ndimage.median_filter(img, size=5, mode="mirror"))
c["min3"] = case({"size": 3}, ndimage.minimum_filter(img, size=3, mode="mirror"))
c["max3"] = case({"size": 3}, ndimage.maximum_filter(img, size=3, mode="mirror"))

K4 = [[0, 1, 0], [1, -4, 1], [0, 1, 0]]
K8 = [[1, 1, 1], [1, -8, 1], [1, 1, 1]]
c["laplacian4_response"] = case({"neighbours": "four", "output": "laplacian"}, filt(K4))
c["laplacian8_sharpened"] = case({"neighbours": "eight", "output": "sharpened"}, f - filt(K8))
c["highpass_sum1"] = case({"kernel": "sum1"}, filt([[1, -2, 1], [-2, 5, -2], [1, -2, 1]]))
c["highpass_sum0"] = case({"kernel": "sum0"}, filt([[-1, -1, -1], [-1, 8, -1], [-1, -1, -1]]))

blur = cv2.GaussianBlur(f, (11, 11), 1.5, borderType=R101)
c["unsharp_s1.5_k1"] = case({"sigma": 1.5, "amount": 1.0}, f + 1.0 * (f - blur))
c["unsharp_s1.5_k2.5"] = case({"sigma": 1.5, "amount": 2.5}, f + 2.5 * (f - blur))
c["highboost_A1.5_n3"] = case({"A": 1.5, "size": 3}, 1.5 * f - cv2.blur(f, (3, 3), borderType=R101))

sx = cv2.Sobel(f, cv2.CV_32F, 1, 0, ksize=3, borderType=R101)
sy = cv2.Sobel(f, cv2.CV_32F, 0, 1, ksize=3, borderType=R101)
c["sobel_gx"] = case({"direction": "gx", "combine": "magnitude"}, sx)
c["sobel_mag"] = case({"direction": "both", "combine": "magnitude"}, np.hypot(sx, sy))
c["sobel_sumabs"] = case({"direction": "both", "combine": "sum-abs"}, np.abs(sx) + np.abs(sy))
px = filt([[-1, 0, 1], [-1, 0, 1], [-1, 0, 1]])
py = filt([[-1, -1, -1], [0, 0, 0], [1, 1, 1]])
c["prewitt_mag"] = case({"direction": "both", "combine": "magnitude"}, np.hypot(px, py))
P = np.pad(f, ((0, 1), (0, 1)), mode="reflect")
rx = P[:-1, :-1] - P[1:, 1:]
ry = P[:-1, 1:] - P[1:, :-1]
c["roberts_mag"] = case({"direction": "both", "combine": "magnitude"}, np.hypot(rx, ry))
c["roberts_gy"] = case({"direction": "gy", "combine": "magnitude"}, ry)

# magnification (independent implementation: scipy map_coordinates, order 1, clamped at the edge)
for fac in (2, 3):
    c[f"replicate_x{fac}"] = case({"factor": fac}, np.kron(f, np.ones((fac, fac))))
    yy, xx = np.mgrid[0:H * fac, 0:W * fac] / fac
    c[f"bilinear_x{fac}"] = case({"factor": fac}, ndimage.map_coordinates(f, [yy, xx], order=1, mode="nearest"))

# point operations
r = f.astype(np.float64)
c["gamma_0.5"] = case({"gamma": 0.5, "c": 1.0}, 255 * (r / 255) ** 0.5)
c["gamma_2.2_c0.8"] = case({"gamma": 2.2, "c": 0.8}, 255 * 0.8 * (r / 255) ** 2.2)
c["log_auto"] = case({"auto": True, "c": 40}, (255 / np.log(256)) * np.log1p(r))
c["inverse_log_auto"] = case({"auto": True, "c": 40}, np.expm1(r / (255 / np.log(256))))
c["negative"] = case({}, 255 - r)
c["bitplane_5"] = case({"mode": "plane", "plane": 5}, ((img >> 5) & 1) * 255)
c["bitplane_top3"] = case({"mode": "top", "plane": 3}, (img.astype(int) & ~((1 << 3) - 1)))
c["threshold_100"] = case({"T": 100}, np.where(img >= 100, 255, 0))
lo, hi = float(img.min()), float(img.max())
c["stretch_auto"] = case({"mode": "auto"}, (r - lo) * 255 / (hi - lo))

# histogram methods on a low-contrast image
low = rng.integers(60, 141, (24, 32)).astype(np.uint8)
out["low"] = {"w": 32, "h": 24, "data": flat(low)}
hist = np.bincount(low.ravel(), minlength=256)
cdf = hist.cumsum() / low.size
lut = np.floor(255 * cdf + 0.5)
out["cases"]["equalize"] = case({}, lut[low])
# specification with a Gaussian target (mean 128, sd 40); closest cumulative value, ties to the smallest level
z = np.arange(256)
w_t = np.exp(-((z - 128) ** 2) / (2 * 40 ** 2))
G = np.floor(255 * w_t.cumsum() / w_t.sum() + 0.5)
s_k = lut
zmap = np.array([int(np.argmin(np.abs(G - s))) for s in s_k])
out["cases"]["specify_gauss"] = case({"shape": "gaussian", "mean": 128, "spread": 40}, zmap[low])

# metrics
a = rng.integers(0, 256, (20, 24)).astype(np.uint8)
b = np.clip(a.astype(int) + rng.integers(-30, 31, a.shape), 0, 255).astype(np.uint8)
out["metrics"] = {
    "w": 24, "h": 20, "a": flat(a), "b": flat(b),
    "mse": float(mean_squared_error(a, b)),
    "psnr": float(peak_signal_noise_ratio(a, b, data_range=255)),
    "ssim": float(structural_similarity(a, b, gaussian_weights=True, sigma=1.5, use_sample_covariance=False, data_range=255)),
}
json.dump(out, open("tests/fixtures/unit2.json", "w"))
print(len(out["cases"]), "cases")
