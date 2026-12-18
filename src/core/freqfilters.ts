/** Transfer functions H(D) used by the frequency-domain methods. D is the distance from the origin in spectrum pixels. */
import type { Transfer } from './fft';
import { radius } from './fft';

export type Profile = 'ideal' | 'butterworth' | 'gaussian';
export type Pass = 'low' | 'high';

/** Low-pass profile value at distance D. */
export function lowpass(profile: Profile, D: number, D0: number, order = 2): number {
  switch (profile) {
    case 'ideal': return D <= D0 ? 1 : 0;
    case 'butterworth': return 1 / (1 + Math.pow(D / D0, 2 * order));
    case 'gaussian': return Math.exp(-(D * D) / (2 * D0 * D0));
  }
}

/** High-pass is one minus low-pass, for all three profiles. */
export function passValue(profile: Profile, pass: Pass, D: number, D0: number, order = 2): number {
  const lp = lowpass(profile, D, D0, order);
  return pass === 'low' ? lp : 1 - lp;
}

export const passTransfer = (profile: Profile, pass: Pass, D0: number, order = 2): Transfer => (u, v) => passValue(profile, pass, radius(u, v), D0, order);

/** Band-reject profile: zero around radius D0 with width W. */
export function bandReject(profile: Profile, D: number, D0: number, W: number, order = 2): number {
  switch (profile) {
    case 'ideal': return D >= D0 - W / 2 && D <= D0 + W / 2 ? 0 : 1;
    case 'butterworth': {
      if (D === 0) return 1; // D²−D0² is nonzero at the origin whenever D0 > 0
      const d = D * W;
      const q = D * D - D0 * D0;
      return q === 0 ? 0 : 1 / (1 + Math.pow(d / q, 2 * order));
    }
    case 'gaussian': {
      if (D === 0) return 1;
      return 1 - Math.exp(-Math.pow((D * D - D0 * D0) / (D * W), 2));
    }
  }
}

export const bandTransfer = (profile: Profile, kind: 'reject' | 'pass', D0: number, W: number, order = 2): Transfer => (u, v) => {
  const rej = bandReject(profile, radius(u, v), D0, W, order);
  return kind === 'reject' ? rej : 1 - rej;
};

/** Frequency response of the Laplacian for unit pixel spacing: −4π²((u/P)² + (v/Q)²). */
export const laplacianTransfer: Transfer = (u, v, P, Q) => -4 * Math.PI * Math.PI * ((u / P) ** 2 + (v / Q) ** 2);

/** Frequency response of a spatial Gaussian blur of standard deviation σ pixels: exp(−2π²σ²((u/P)² + (v/Q)²)). */
export const blurTransferValue = (sigma: number, u: number, v: number, P: number, Q: number): number =>
  Math.exp(-2 * Math.PI * Math.PI * sigma * sigma * ((u / P) ** 2 + (v / Q) ** 2));

export const blurTransfer = (sigma: number): Transfer => (u, v, P, Q) => blurTransferValue(sigma, u, v, P, Q);

/** Inverse filter: 1/H inside a cutoff radius (a fraction of the Nyquist frequency), zero outside. */
export const inverseTransfer = (sigma: number, cutoff: number): Transfer => (u, v, P, Q) => {
  const f = Math.hypot(u / P, v / Q) / 0.5; // 1 = Nyquist along an axis
  return f <= cutoff ? 1 / blurTransferValue(sigma, u, v, P, Q) : 0;
};

/** Wiener filter for a known real H: H / (H² + K). */
export const wienerTransfer = (sigma: number, K: number): Transfer => (u, v, P, Q) => {
  const h = blurTransferValue(sigma, u, v, P, Q);
  return h / (h * h + K);
};
