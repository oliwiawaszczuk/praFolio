import { gauss, rngFrom } from "../../lib/rng";

export const S = 128;
export type Img = Float32Array;

/** Synthetic axial head slice: skull ring, brain, ventricles, a bright lesion, plus noise. */
export function phantom(noise: number, seed = 3): Img {
  const r = rngFrom(seed);
  const out = new Float32Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = (x - S / 2) / (S * 0.42);
      const v = (y - S / 2) / (S * 0.47);
      const d = u * u + v * v;
      let val = 0.04;
      if (d < 1) val = d > 0.8 ? 0.95 : 0.45 + 0.08 * Math.sin(x * 0.5) * Math.cos(y * 0.4);
      const vl = ((x - S * 0.43) / (S * 0.052)) ** 2 + ((y - S * 0.47) / (S * 0.135)) ** 2;
      const vr = ((x - S * 0.57) / (S * 0.052)) ** 2 + ((y - S * 0.47) / (S * 0.135)) ** 2;
      if (vl < 1 || vr < 1) val = 0.15;
      if (((x - S * 0.66) / (S * 0.073)) ** 2 + ((y - S * 0.68) / (S * 0.0625)) ** 2 < 1) val = 0.85;
      out[y * S + x] = val + noise * gauss(r);
    }
  return out;
}

/** An S×S RGBA bitmap (e.g. a photo drawn on a canvas) as greyscale in [0, 1], plus noise. */
export function fromPixels(rgba: ArrayLike<number>, noise: number, seed = 3): Img {
  const r = rngFrom(seed);
  const out = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++)
    out[i] = (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) / 255 + noise * gauss(r);
  return out;
}

export function blur(src: Img, sigma: number): Img {
  if (sigma < 0.05) return src;
  const rad = Math.ceil(sigma * 3);
  const k = Array.from({ length: 2 * rad + 1 }, (_, i) => Math.exp(-((i - rad) ** 2) / (2 * sigma * sigma)));
  const sum = k.reduce((a, b) => a + b, 0);
  const tmp = new Float32Array(S * S);
  const out = new Float32Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let a = 0;
      for (let i = -rad; i <= rad; i++) a += src[y * S + Math.min(S - 1, Math.max(0, x + i))] * k[i + rad];
      tmp[y * S + x] = a / sum;
    }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let a = 0;
      for (let i = -rad; i <= rad; i++) a += tmp[Math.min(S - 1, Math.max(0, y + i)) * S + x] * k[i + rad];
      out[y * S + x] = a / sum;
    }
  return out;
}

export function threshold(src: Img, level: number): Img {
  return src.map((v) => (v >= level ? 1 : 0));
}

/** Sobel gradient magnitude, normalised to [0, 1]. */
export function edges(src: Img): Img {
  const out = new Float32Array(S * S);
  const at = (x: number, y: number) => src[Math.min(S - 1, Math.max(0, y)) * S + Math.min(S - 1, Math.max(0, x))];
  let max = 1e-9;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
      const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
      const m = Math.hypot(gx, gy);
      out[y * S + x] = m;
      if (m > max) max = m;
    }
  return out.map((v) => v / max);
}
