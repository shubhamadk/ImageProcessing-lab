"""Reference outputs for Units 3 and 4 (frequency domain, transforms, restoration filters).
Run: python3 tests/fixtures/make_fixtures3.py   Needs numpy and scipy. Border mode 'mirror' = reflect without repeating the edge."""
import json, numpy as np
from scipy import ndimage, fft as sfft
from scipy.linalg import hadamard

rng = np.random.default_rng(3)
flat = lambda a: [float(v) for v in np.asarray(a, dtype=np.float64).ravel()]
out = {}

# --- FFT / DCT / Hadamard
a = rng.integers(0, 256, (8, 16)).astype(float)
F = np.fft.fft2(a)
out["fft"] = {"w": 16, "h": 8, "data": flat(a), "re": flat(F.real), "im": flat(F.imag)}
v = rng.integers(0, 256, 16).astype(float)
out["dct1d"] = {"x": flat(v), "X": flat(sfft.dct(v, norm="ortho"))}
out["dct2d"] = {"w": 16, "h": 8, "data": flat(a), "X": flat(sfft.dctn(a, norm="ortho"))}
Hn = hadamard(8) / np.sqrt(8)
h8 = rng.integers(0, 256, 8).astype(float)
out["hadamard1d"] = {"x": flat(h8), "X": flat(Hn @ h8)}

# --- frequency filters (zero-pad to powers of two >= 2x the image, as the site does)
img = rng.integers(0, 256, (10, 12)).astype(float)   # h = 10, w = 12
h, w = img.shape
P = 1 << int(np.ceil(np.log2(2 * w))); Q = 1 << int(np.ceil(np.log2(2 * h)))
pad = np.zeros((Q, P)); pad[:h, :w] = img
G = np.fft.fft2(pad)
u = np.fft.fftfreq(P) * P; vv = np.fft.fftfreq(Q) * Q
U, V = np.meshgrid(u, vv)
D = np.hypot(U, V)
filt = lambda Hf: np.fft.ifft2(G * Hf).real[:h, :w]
D0, n = 6.0, 2
lp = {"ideal": (D <= D0).astype(float), "butterworth": 1 / (1 + (D / D0) ** (2 * n)), "gaussian": np.exp(-D**2 / (2 * D0**2))}
cases = {}
for name, L in lp.items():
    cases[f"{name}_low"] = {"params": {"type": "low", "D0": D0, "order": n}, "expected": flat(filt(L))}
    cases[f"{name}_high"] = {"params": {"type": "high", "D0": D0, "order": n}, "expected": flat(filt(1 - L))}
D0b, W = 8.0, 4.0
with np.errstate(all="ignore"):
    rej = {
        "ideal": np.where((D >= D0b - W / 2) & (D <= D0b + W / 2), 0.0, 1.0),
        "butterworth": np.where(D == 0, 1.0, 1 / (1 + ((D * W) / (D**2 - D0b**2)) ** (2 * n))),
        "gaussian": np.where(D == 0, 1.0, 1 - np.exp(-(((D**2 - D0b**2) / (D * W)) ** 2))),
    }
for name, R in rej.items():
    R = np.nan_to_num(R, nan=0.0)
    cases[f"bandreject_{name}"] = {"params": {"profile": name, "D0": D0b, "width": W, "order": n}, "expected": flat(filt(R))}
    cases[f"bandpass_{name}"] = {"params": {"profile": name, "D0": D0b, "width": W, "order": n}, "expected": flat(filt(1 - R))}
lap = -4 * np.pi**2 * ((U / P) ** 2 + (V / Q) ** 2)
cases["freq_laplacian_response"] = {"params": {"output": "laplacian"}, "expected": flat(filt(lap))}
cases["freq_laplacian_sharpened"] = {"params": {"output": "sharpened"}, "expected": flat(img - filt(lap))}
sigma = 1.5
Hb = np.exp(-2 * np.pi**2 * sigma**2 * ((U / P) ** 2 + (V / Q) ** 2))
cases["blur_sigma1.5"] = {"params": {"sigma": sigma}, "expected": flat(filt(Hb))}
f_ = np.hypot(U / P, V / Q) / 0.5
cases["inverse_s1.5_c0.3"] = {"params": {"sigma": sigma, "cutoff": 0.3}, "expected": flat(filt(np.where(f_ <= 0.3, 1 / Hb, 0.0)))}
K = 0.01
cases["wiener_s1.5_K0.01"] = {"params": {"sigma": sigma, "K": K}, "expected": flat(filt(Hb / (Hb**2 + K)))}
out["freq"] = {"w": w, "h": h, "data": flat(img), "cases": cases}

# --- restoration filters on a positive image (no zeros) and with mirror borders
pos = rng.integers(1, 256, (9, 11)).astype(float)
ph, pw = pos.shape
gf = lambda fn, size: ndimage.generic_filter(pos, fn, size=size, mode="mirror")
def gmean(x): return float(np.exp(np.mean(np.log(x))))
def hmean(x): return float(len(x) / np.sum(1 / x))
def contra(Q_):
    return lambda x: float(np.sum((x / 255) ** (Q_ + 1)) / np.sum((x / 255) ** Q_) * 255)
def alpha(d):
    def f(x):
        s = np.sort(x); t = d // 2
        return float(np.mean(s[t:len(s) - t]))
    return f
rest = {
    "geometric3": {"params": {"size": 3}, "expected": flat(gf(gmean, 3))},
    "harmonic3": {"params": {"size": 3}, "expected": flat(gf(hmean, 3))},
    "contraharmonic_q1.5_s3": {"params": {"size": 3, "Q": 1.5}, "expected": flat(gf(contra(1.5), 3))},
    "contraharmonic_qm1.5_s5": {"params": {"size": 5, "Q": -1.5}, "expected": flat(gf(contra(-1.5), 5))},
    "midpoint3": {"params": {"size": 3}, "expected": flat(gf(lambda x: (x.min() + x.max()) / 2, 3))},
    "alpha_d4_s3": {"params": {"size": 3, "d": 4}, "expected": flat(gf(alpha(4), 3))},
    "alpha_d12_s5": {"params": {"size": 5, "d": 12}, "expected": flat(gf(alpha(12), 5))},
}
out["restoration"] = {"w": pw, "h": ph, "data": flat(pos), "cases": rest}

# --- coding
out["coding"] = {"igs_in": [108, 139, 135, 244, 172], "igs_out_4bit": [6, 9, 8, 15, 11]}
json.dump(out, open("tests/fixtures/unit3.json", "w"))
print("ok", len(cases), len(rest))
