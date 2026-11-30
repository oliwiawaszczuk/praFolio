// X-ray fluorescence: line energies (keV) and absorption edges from the X-ray Data Booklet.
// Intensities are a teaching model: fluorescence yield × tube excitation × window transmission, no matrix effects.

export interface XElement {
  z: number;
  sym: string;
  ka: number;
  kb: number;
  /** K absorption edge. */
  k: number;
  la?: number;
  lb?: number;
  /** L3 edge (excites Lα) and L2 edge (excites Lβ1). */
  l3?: number;
  l2?: number;
}

export const XRF_ELEMENTS: XElement[] = [
  { z: 15, sym: "P", ka: 2.013, kb: 2.139, k: 2.145 },
  { z: 16, sym: "S", ka: 2.308, kb: 2.464, k: 2.472 },
  { z: 17, sym: "Cl", ka: 2.622, kb: 2.816, k: 2.822 },
  { z: 19, sym: "K", ka: 3.314, kb: 3.59, k: 3.608 },
  { z: 20, sym: "Ca", ka: 3.692, kb: 4.013, k: 4.038 },
  { z: 22, sym: "Ti", ka: 4.511, kb: 4.932, k: 4.966 },
  { z: 24, sym: "Cr", ka: 5.415, kb: 5.947, k: 5.989 },
  { z: 25, sym: "Mn", ka: 5.899, kb: 6.49, k: 6.539 },
  { z: 26, sym: "Fe", ka: 6.404, kb: 7.058, k: 7.112 },
  { z: 28, sym: "Ni", ka: 7.478, kb: 8.265, k: 8.333 },
  { z: 29, sym: "Cu", ka: 8.048, kb: 8.905, k: 8.979 },
  { z: 30, sym: "Zn", ka: 8.639, kb: 9.572, k: 9.659 },
  { z: 33, sym: "As", ka: 10.544, kb: 11.726, k: 11.867, la: 1.282, l3: 1.324 },
  { z: 35, sym: "Br", ka: 11.924, kb: 13.292, k: 13.474, la: 1.48, l3: 1.55 },
  { z: 38, sym: "Sr", ka: 14.165, kb: 15.836, k: 16.105, la: 1.806, l3: 1.94 },
  { z: 47, sym: "Ag", ka: 22.163, kb: 24.942, k: 25.514, la: 2.984, lb: 3.151, l3: 3.351, l2: 3.524 },
  { z: 50, sym: "Sn", ka: 25.271, kb: 28.486, k: 29.2, la: 3.444, lb: 3.663, l3: 3.929, l2: 4.156 },
  { z: 79, sym: "Au", ka: 68.804, kb: 77.985, k: 80.725, la: 9.713, lb: 11.442, l3: 11.919, l2: 13.734 },
  { z: 82, sym: "Pb", ka: 74.969, kb: 84.936, k: 88.005, la: 10.551, lb: 12.614, l3: 13.035, l2: 15.2 },
];

export const BY_SYM: Record<string, XElement> = Object.fromEntries(XRF_ELEMENTS.map((e) => [e.sym, e]));

export type LineName = "Kα" | "Kβ" | "Lα" | "Lβ";

export interface XLine {
  sym: string;
  z: number;
  name: LineName;
  e: number;
  i: number;
}

/** Moseley's law for Kα: E = (3/4)·Ry·(Z − 1)², in keV. */
export const moseleyKa = (z: number) => 0.75 * 0.0136057 * (z - 1) ** 2;

/** Rough fluorescence yields: light elements mostly emit Auger electrons instead of photons. */
export const yieldK = (z: number) => z ** 4 / (z ** 4 + 1.12e6);
export const yieldL = (z: number) => z ** 4 / (z ** 4 + 1.0e8);

/** Kβ share of K emission grows slowly with Z. */
export const kBetaShare = (z: number) => Math.min(0.22, 0.1 + 0.0025 * (z - 16));

/**
 * How well a tube at `kv` excites an edge: Kramers continuum (kv − E)/E weighted by
 * photoabsorption ~ (edge/E)³ above the edge. Zero at or below the edge.
 */
export function excitation(edge: number, kv: number): number {
  if (kv <= edge) return 0;
  const n = 64;
  const de = (kv - edge) / n;
  let s = 0;
  for (let k = 0; k < n; k++) {
    const e = edge + (k + 0.5) * de;
    s += ((kv - e) / e) * (edge / e) ** 3 * de;
  }
  return s;
}

/** Air path + detector window: soft lines below ~2 keV are strongly absorbed. */
export const transmission = (e: number) => Math.exp(-((1.1 / e) ** 3));

export interface Detector {
  id: "sdd" | "pin" | "prop";
  /** FWHM at Mn Kα (5.9 keV), keV. */
  fwhm59: number;
  /** Fano statistics of the medium, keV per keV: Si ≈ 0.0024, gas counters far worse. */
  stat: number;
}

export const DETECTORS: Detector[] = [
  { id: "sdd", fwhm59: 0.13, stat: 0.0024 },
  { id: "pin", fwhm59: 0.18, stat: 0.0024 },
  { id: "prop", fwhm59: 0.9, stat: 0.137 },
];

/** Energy-dependent FWHM: electronic noise (constant) plus counting statistics (∝ E). */
export function fwhm(e: number, d: Detector): number {
  const noise2 = Math.max(0, d.fwhm59 ** 2 - d.stat * 5.9);
  return Math.sqrt(noise2 + d.stat * e);
}

/** Emission lines of a sample (element → relative amount) excited by a tube at `kv`. */
export function xrfLines(sample: Record<string, number>, kv: number): XLine[] {
  const out: XLine[] = [];
  for (const [sym, c] of Object.entries(sample)) {
    const el = BY_SYM[sym];
    if (!el || !(c > 0)) continue;
    const wk = c * yieldK(el.z) * excitation(el.k, kv);
    if (wk > 0) {
      const b = kBetaShare(el.z);
      out.push({ sym, z: el.z, name: "Kα", e: el.ka, i: wk * (1 - b) * transmission(el.ka) });
      out.push({ sym, z: el.z, name: "Kβ", e: el.kb, i: wk * b * transmission(el.kb) });
    }
    if (el.la && el.l3) {
      const wl = c * yieldL(el.z) * excitation(el.l3, kv);
      if (wl > 0) out.push({ sym, z: el.z, name: "Lα", e: el.la, i: wl * transmission(el.la) });
    }
    if (el.lb && el.l2) {
      const wl = 0.6 * c * yieldL(el.z) * excitation(el.l2, kv);
      if (wl > 0) out.push({ sym, z: el.z, name: "Lβ", e: el.lb, i: wl * transmission(el.lb) });
    }
  }
  return out.sort((a, b) => a.e - b.e);
}

/** Measured spectrum on [0, eMax]: Gaussian peaks plus scattered tube continuum. */
export function xrfSpectrum(lines: XLine[], kv: number, det: Detector, eMax: number, n: number): Float64Array {
  const ys = new Float64Array(n + 1);
  for (const l of lines) {
    const s = fwhm(l.e, det) / 2.3548;
    const amp = l.i / (s * Math.sqrt(2 * Math.PI));
    const i0 = Math.max(0, Math.floor(((l.e - 5 * s) / eMax) * n));
    const i1 = Math.min(n, Math.ceil(((l.e + 5 * s) / eMax) * n));
    for (let i = i0; i <= i1; i++) {
      const e = (eMax * i) / n;
      ys[i] += amp * Math.exp(-((e - l.e) ** 2) / (2 * s * s));
    }
  }
  let top = 0;
  for (const y of ys) top = Math.max(top, y);
  // Continuum peaks around kv/2 at ~1.5 % of the strongest line, so it shows mainly on a log scale.
  const bg = 0.06 * (top || 1);
  for (let i = 1; i <= n; i++) {
    const e = (eMax * i) / n;
    if (e < kv) ys[i] += (bg * ((kv - e) * e)) / (kv * kv) * transmission(e);
  }
  return ys;
}

/** Pairs of lines from different elements closer than half the detector FWHM - unresolved. */
export function overlaps(lines: XLine[], det: Detector, minShare = 0.01): [XLine, XLine][] {
  const top = Math.max(0, ...lines.map((l) => l.i));
  const vis = lines.filter((l) => l.i >= top * minShare);
  const out: [XLine, XLine][] = [];
  for (let a = 0; a < vis.length; a++)
    for (let b = a + 1; b < vis.length && vis[b].e - vis[a].e < 2; b++)
      if (vis[a].sym !== vis[b].sym && vis[b].e - vis[a].e < fwhm(vis[a].e, det) / 2) out.push([vis[a], vis[b]]);
  return out;
}
