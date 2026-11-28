// Synthetic MALDI-MSI of a coronal rat brain section (~bregma +0.8 mm).
// Everything is generated: anatomy from geometry, spectra from per-region peak profiles,
// plus the acquisition artefacts the real data shows (detector offset with scan drift,
// m/z-dependent correlated noise, uneven matrix sensitivity, close isobaric ions).
import { rngFrom } from "../../lib/rng";

export const W = 150;
export const H = 100;
export const N = W * H;
export const MZ_MIN = 300;
export const MZ_MAX = 1000;
/** Instrument m/z sampling step (Da). */
export const STEP = 0.0336;
/** Pixel size in mm (16 mm field of view across W pixels). */
export const PX_MM = 16 / W;

type L = { pl: string; en: string };

export const REGIONS = [
  { id: "off", name: { pl: "Poza tkanką", en: "Off-tissue" }, color: "#2b2b2b" },
  { id: "l1", name: { pl: "Kora, warstwa I", en: "Cortex, layer I" }, color: "#f2c46d" },
  { id: "l23", name: { pl: "Kora, warstwy II/III", en: "Cortex, layers II/III" }, color: "#e8a94f" },
  { id: "l4", name: { pl: "Kora, warstwa IV", en: "Cortex, layer IV" }, color: "#d98d3e" },
  { id: "l5", name: { pl: "Kora, warstwa V", en: "Cortex, layer V" }, color: "#c7732f" },
  { id: "l6", name: { pl: "Kora, warstwa VI", en: "Cortex, layer VI" }, color: "#ad5c25" },
  { id: "wm", name: { pl: "Istota biała (ciało modzelowate, pęczki)", en: "White matter (corpus callosum, bundles)" }, color: "#e9edf2" },
  { id: "vent", name: { pl: "Komory boczne", en: "Lateral ventricles" }, color: "#5b9bd5" },
  { id: "cpu", name: { pl: "Prążkowie (CPu)", en: "Striatum (CPu)" }, color: "#7bc47f" },
  { id: "acb", name: { pl: "Jądro półleżące", en: "Nucleus accumbens" }, color: "#4db6ac" },
  { id: "sept", name: { pl: "Przegroda", en: "Septum" }, color: "#b48ce0" },
  { id: "pir", name: { pl: "Kora gruszkowata", en: "Piriform cortex" }, color: "#f06292" },
  { id: "tu", name: { pl: "Guzek węchowy", en: "Olfactory tubercle" }, color: "#ff8a65" },
  { id: "vp", name: { pl: "Brzuszna gałka blada", en: "Ventral pallidum" }, color: "#9fa8da" },
] as const satisfies readonly { id: string; name: L; color: string }[];

export type RegionId = (typeof REGIONS)[number]["id"];
export const R = REGIONS.length;
const RI = Object.fromEntries(REGIONS.map((r, i) => [r.id, i])) as Record<RegionId, number>;

export interface Peak {
  mz: number;
  /** Peak height at full abundance (a.u., offset level ≈ 1). */
  h: number;
  sigma: number;
  /** Relative abundance per region (index = REGIONS order). */
  prof: Float32Array;
  key?: string;
  name?: L;
  /** Matrix peaks do not scale with tissue texture. */
  matrix?: boolean;
}

export interface MsiModel {
  peaks: Peak[];
  /** Dominant region per pixel. */
  label: Uint8Array;
  tissue: Uint8Array;
  /** Per-peak abundance maps A_k(p), already including sensitivity and texture. */
  maps: Float32Array[];
  /** Multiplicative detector-offset gain per pixel (scan drift + meander stripes). */
  gain: Float32Array;
  /** TIC of raw spectra (offset + signal) and of baseline-corrected spectra. */
  ticRaw: Float32Array;
  ticSig: Float32Array;
  /** Mean abundance of each peak over tissue pixels (for the mean spectrum). */
  meanA: Float32Array;
  meanGain: number;
  /** Share of the raw TIC that is detector offset, averaged over tissue. */
  offsetShare: number;
}

// ---------------------------------------------------------------- instrument

/** Detector offset level: ≈1.0 at low m/z, ≈0.75 above 1000 Da. */
export function offsetLevel(mz: number): number {
  const t = Math.min(1, Math.max(0, (mz - MZ_MIN) / (MZ_MAX - MZ_MIN)));
  return 1 - 0.25 * t * t * (3 - 2 * t);
}

/** White-noise σ falls with m/z (0.053 → 0.027). */
export function noiseSigma(mz: number): number {
  const t = Math.min(1, Math.max(0, (mz - MZ_MIN) / (MZ_MAX - MZ_MIN)));
  return 0.053 - 0.026 * t;
}

/** Peak FWHM grows with m/z (≈0.088 Da at 300 → ≈0.16 Da at 1000). */
export function fwhm(mz: number): number {
  return 0.088 + ((mz - MZ_MIN) / (MZ_MAX - MZ_MIN)) * 0.072;
}

const SQRT2PI = Math.sqrt(2 * Math.PI);
const OFFSET_INTEGRAL = (() => {
  let s = 0;
  const n = 700;
  for (let i = 0; i < n; i++) s += offsetLevel(MZ_MIN + ((i + 0.5) * (MZ_MAX - MZ_MIN)) / n);
  return (s * (MZ_MAX - MZ_MIN)) / n;
})();

// Abramowitz–Stegun 7.1.26, good to ~1e-7 — plenty for window integrals.
function erf(x: number): number {
  const s = Math.sign(x);
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}

/** Fraction of a Gaussian peak's area inside [lo, hi]. */
export function windowFraction(mu: number, sigma: number, lo: number, hi: number): number {
  const k = 1 / (sigma * Math.SQRT2);
  return 0.5 * (erf((hi - mu) * k) - erf((lo - mu) * k));
}

/** Deterministic standard normal from integer coordinates (stable noise while scrubbing). */
function hashNormal(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  const u1 = ((h >>> 0) + 1) / 4294967297;
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  const u2 = (h >>> 0) / 4294967296;
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ---------------------------------------------------------------- anatomy

/** Smooth value noise in [−1, 1]. */
function valueNoise(seed: number, scale: number): (x: number, y: number) => number {
  const r = rngFrom(seed);
  const G = 64;
  const grid = Float32Array.from({ length: G * G }, () => r() * 2 - 1);
  const at = (i: number, j: number) => grid[(((j % G) + G) % G) * G + (((i % G) + G) % G)];
  const sm = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / scale;
    const fy = y / scale;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const tx = sm(fx - i);
    const ty = sm(fy - j);
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * tx;
    const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * tx;
    return a + (b - a) * ty;
  };
}

function inBrain(x: number, y: number): boolean {
  const ax = Math.abs(x);
  const yy = y - 4.9;
  // Interhemispheric fissure (dorsal) and a shallow ventral midline notch.
  if (ax < 0.07 && y < 2.05) return false;
  const b = yy < 0 ? 4.0 : 4.6 - 0.55 * Math.exp(-((ax / 0.9) ** 2));
  const a = yy < 0 ? 6.9 : 6.9 * (1 - 0.22 * (yy / 4.6) ** 2);
  return (ax / a) ** 2.3 + (Math.abs(yy) / b) ** 2 <= 1;
}

function inEllipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number, rot = 0): boolean {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const dx = x - cx;
  const dy = y - cy;
  const u = (dx * c + dy * s) / rx;
  const v = (-dx * s + dy * c) / ry;
  return u * u + v * v <= 1;
}

/** Chamfer (3-4) distance transform: distance (in cells) to the nearest outside cell. */
function distanceInside(mask: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h);
  const INF = 1e9;
  for (let i = 0; i < w * h; i++) d[i] = mask[i] ? INF : 0;
  const get = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!d[i]) continue;
      d[i] = Math.min(d[i], get(x - 1, y) + 3, get(x, y - 1) + 3, get(x - 1, y - 1) + 4, get(x + 1, y - 1) + 4);
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!d[i]) continue;
      d[i] = Math.min(d[i], get(x + 1, y) + 3, get(x, y + 1) + 3, get(x + 1, y + 1) + 4, get(x - 1, y + 1) + 4);
    }
  for (let i = 0; i < w * h; i++) d[i] /= 3;
  return d;
}

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface Anatomy {
  /** Smooth wobble in [−1, 1] (mm coordinates) so borders are never perfect curves. */
  wob: (x: number, y: number) => number;
  fascicle: (x: number, y: number) => boolean;
  /** Fine uniform noise in [0, 1) for dithered borders. */
  dither: (x: number, y: number) => number;
}

/** Medial wall of the striatum: the lateral ventricle runs along it as a thin crescent. */
const ventX = (y: number) => 0.62 + 0.3 * smoothstep(2.5, 4.9, y);
const ventW = (y: number) => 0.06 + 0.13 * (1 - smoothstep(2.6, 4.9, y));

/** Region of one point given its depth below the pial surface (mm). */
function regionAt(x: number, y: number, depth: number, a: Anatomy): number {
  const ax = Math.abs(x);
  const n = a.wob(x, y);
  // Corpus callosum arches over the midline and continues as the external capsule.
  const ccTop = 2.2 + 0.09 * ax * ax;
  if (ax < 1.5 && y > ccTop && y < ccTop + 0.3 + 0.08 * ax) return RI.wm;
  // Cortical thickness grows laterally; below the rhinal line the surface turns piriform / tubercle.
  const cT = 1.7 + 0.75 * Math.min(1, ax / 5.5) + 0.06 * n;
  const below = y > 5.7 - 0.25 * (ax - 4) + 0.15 * n;
  // Under the callosum near the midline there is no cortex, only septum and ventricles.
  const subcallosal = ax < ventX(y) + ventW(y) && y > ccTop;
  if (!below && !subcallosal) {
    if (depth < cT) {
      const f = depth / cT;
      return f < 0.1 ? RI.l1 : f < 0.36 ? RI.l23 : f < 0.5 ? RI.l4 : f < 0.76 ? RI.l5 : RI.l6;
    }
    if (depth < cT + 0.3 && ax > 1.2) return RI.wm;
  } else if (ax > 2.5 + 0.3 * Math.sin(y * 2)) {
    if (depth < 1.3) return RI.pir;
  } else if (depth < 0.7 + 0.08 * n) return RI.tu;

  const vx = ventX(y);
  const vw = ventW(y);
  const ventBottom = 4.95 + 0.1 * n;
  if (y < ventBottom && Math.abs(ax - vx) < vw) return RI.vent;
  // Septum: the wedge between the two ventricles, tapering ventrally towards the midline.
  if (y < 6.6) {
    const taper = 1 - smoothstep(ventBottom - 0.6, 6.6, y);
    if (ax < (vx - vw) * (0.35 + 0.65 * taper) + 0.04 * n) return RI.sept;
  }
  // Accumbens: ventromedial to the striatum around the anterior commissure, no sharp border
  // with the striatum above (a wobbly, lopsided outline).
  const ux = (ax - 1.25) / (1.15 + 0.2 * Math.max(0, y - 6.3));
  const uy = (y - 6.35) / 1.3;
  const acb = ux * ux + uy * uy + 0.28 * n;
  if (inEllipse(ax, y, 1.72, 5.55, 0.17, 0.13, 0.5)) return RI.wm; // anterior commissure
  // Striatum ends on a curved floor: higher medially, lower where it meets the piriform side.
  const striatal = y < 6.35 + 0.75 * smoothstep(1.4, 4.2, ax) + 0.12 * n;
  if (acb < 1.35 && y > 4.6) {
    // Dithered blend: the accumbens fades into the striatum instead of having an outline.
    const t = smoothstep(0.55, 1.35, acb);
    if (a.dither(x, y) >= t) return RI.acb;
    if (striatal) return a.fascicle(x, y) ? RI.wm : RI.cpu;
  }
  if (striatal) return a.fascicle(x, y) ? RI.wm : RI.cpu;
  return ax < 3.1 ? RI.vp : RI.pir;
}

// ---------------------------------------------------------------- spectra

function prof(values: Partial<Record<RegionId | "cortex" | "tissue", number>>): Float32Array {
  const p = new Float32Array(R);
  const tissue = values.tissue ?? 0;
  for (let i = 1; i < R; i++) p[i] = tissue;
  if (values.cortex !== undefined) for (const id of ["l1", "l23", "l4", "l5", "l6"] as const) p[RI[id]] = values.cortex;
  for (const [k, v] of Object.entries(values)) if (k in RI) p[RI[k as RegionId]] = v as number;
  return p;
}

function peak(mz: number, h: number, profile: Float32Array, extra: Partial<Peak> = {}): Peak {
  return { mz, h, sigma: fwhm(mz) / 2.3548, prof: profile, ...extra };
}

/** Named ions (synthetic m/z values, not real assignments). */
export function namedPeaks(): Peak[] {
  return [
    peak(555.25, 46, prof({ cpu: 1, acb: 0.85, tu: 0.5, vp: 0.3, tissue: 0.06 }), {
      key: "striatum",
      name: { pl: "prążkowie", en: "striatum" },
    }),
    peak(555.4, 30, prof({ cortex: 0.7, l23: 1, l5: 0.9, pir: 0.8, tissue: 0.05 }), {
      key: "isobar",
      name: { pl: "izobar w korze", en: "cortical isobar" },
    }),
    peak(772.52, 55, prof({ wm: 1, tissue: 0.12, vent: 0.02 }), {
      key: "wm",
      name: { pl: "istota biała", en: "white matter" },
    }),
    peak(798.54, 38, prof({ tissue: 0.8, wm: 0.18, vent: 0.05, l1: 0.45 }), {
      key: "grey",
      name: { pl: "istota szara", en: "grey matter" },
    }),
    peak(482.3, 34, prof({ l5: 1, l23: 0.45, l6: 0.55, l4: 0.3, l1: 0.1, pir: 0.4, tissue: 0.08 }), {
      key: "layer5",
      name: { pl: "kora, warstwa V", en: "cortex, layer V" },
    }),
    peak(690.41, 30, prof({ sept: 1, tu: 0.9, pir: 0.6, vp: 0.7, acb: 0.25, tissue: 0.05 }), {
      key: "ventral",
      name: { pl: "przegroda i brzuszne", en: "septum & ventral" },
    }),
    peak(412.22, 26, prof({ vent: 1, l1: 0.35, tissue: 0.04 }), {
      key: "csf",
      name: { pl: "komory (płyn)", en: "ventricles (fluid)" },
    }),
    peak(609.28, 40, prof({ off: 1, tissue: 0.42, vent: 0.75 }), {
      key: "matrix",
      name: { pl: "matryca", en: "matrix" },
      matrix: true,
    }),
  ];
}

function minorPeaks(seed: number): Peak[] {
  const r = rngFrom(seed);
  const out: Peak[] = [];
  const ids = REGIONS.map((x) => x.id).filter((id) => id !== "off");
  // Matrix cluster and reagent-related peaks, present everywhere.
  for (const mz of [333.12, 334.12, 516.19, 517.2, 627.31, 868.4])
    out.push(peak(mz, 8 + r() * 14, prof({ off: 1, tissue: 0.45, vent: 0.7 }), { matrix: true }));
  // Tissue peaks with random regional mixtures, plus near-threshold ones.
  for (let i = 0; i < 46; i++) {
    const p: Partial<Record<RegionId | "tissue", number>> = { tissue: 0.1 + r() * 0.4 };
    for (let k = 0; k < 2; k++) p[ids[Math.floor(r() * ids.length)]] = 0.6 + r() * 0.4;
    const mz = MZ_MIN + 10 + r() * (MZ_MAX - MZ_MIN - 20);
    const h = i < 30 ? 3 + r() * 15 : 0.12 + r() * 0.4;
    out.push(peak(Math.round(mz * 100) / 100, h, prof(p)));
  }
  return out;
}

// ---------------------------------------------------------------- build

export function buildModel(seed = 7): MsiModel {
  const SS = 2; // 2×2 supersampling for partial-volume edges
  const w2 = W * SS;
  const h2 = H * SS;
  const mm2 = PX_MM / SS;
  const toX = (i: number) => -8 + (i + 0.5) * mm2;
  const toY = (j: number) => (j + 0.5) * mm2;

  const mask = new Uint8Array(w2 * h2);
  for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) mask[j * w2 + i] = inBrain(toX(i), toY(j)) ? 1 : 0;
  const dist = distanceInside(mask, w2, h2);

  const fr = rngFrom(seed + 11);
  const fascicles: { x: number; y: number; r: number }[] = [];
  for (let gy = 2.9; gy < 6.4; gy += 0.42)
    for (let gx = 1.4; gx < 5.6; gx += 0.42) {
      const x = gx + (fr() - 0.5) * 0.3;
      const y = gy + (fr() - 0.5) * 0.3;
      // Bundles are denser and larger laterally, where the internal capsule fans out.
      const lateral = Math.min(1, (gx - 1.4) / 3.5);
      // Fewer bundles ventromedially, where the striatum fades into the accumbens.
      const ventral = smoothstep(4.6, 6, y) * (1 - lateral);
      if (fr() < (0.35 + 0.5 * lateral) * (1 - 0.8 * ventral)) fascicles.push({ x, y, r: 0.07 + fr() * 0.06 + 0.05 * lateral });
    }
  const isFascicle = (x: number, y: number) => {
    const ax = Math.abs(x) + (x < 0 ? 0.13 : 0); // hemispheres not perfectly mirrored
    return fascicles.some((f) => (ax - f.x) ** 2 + (y - f.y) ** 2 < f.r * f.r);
  };

  const grain = valueNoise(seed + 22, 0.09);
  const anatomy: Anatomy = { wob: valueNoise(seed + 21, 0.7), fascicle: isFascicle, dither: (x, y) => 0.5 + 0.5 * grain(x, y) };
  const ab = new Float32Array(N * R);
  for (let j = 0; j < h2; j++)
    for (let i = 0; i < w2; i++) {
      const k = j * w2 + i;
      const reg = mask[k] ? regionAt(toX(i), toY(j), dist[k] * mm2, anatomy) : RI.off;
      const p = Math.floor(j / SS) * W + Math.floor(i / SS);
      ab[p * R + reg] += 1 / (SS * SS);
    }

  const label = new Uint8Array(N);
  const tissue = new Uint8Array(N);
  for (let p = 0; p < N; p++) {
    let best = 0;
    for (let r = 1; r < R; r++) if (ab[p * R + r] > ab[p * R + best]) best = r;
    label[p] = best;
    tissue[p] = ab[p * R + RI.off] < 0.5 ? 1 : 0;
  }

  // Uneven matrix crystallisation (multiplies all signal) and fine biological texture.
  const blotch = valueNoise(seed + 3, 14);
  const blotch2 = valueNoise(seed + 4, 5);
  const texture = valueNoise(seed + 5, 2.2);
  const sens = new Float32Array(N);
  const tex = new Float32Array(N);
  for (let p = 0; p < N; p++) {
    const x = p % W;
    const y = Math.floor(p / W);
    // Shot-to-shot laser/ionisation variation, plus the odd misfired spot.
    const shot = Math.exp(0.16 * hashNormal(p, 911)) * (hashNormal(p, 913) > 2.75 ? 0.2 : 1);
    sens[p] = Math.max(0.35, 1 + 0.32 * blotch(x, y) + 0.12 * blotch2(x, y)) * shot;
    tex[p] = 1 + 0.14 * texture(x, y);
  }

  // Detector offset drifts during the meandering scan (rows alternate direction).
  const gain = new Float32Array(N);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = y * W + (y % 2 === 0 ? x : W - 1 - x);
      gain[y * W + x] = 1 + 0.11 * Math.sin((2 * Math.PI * t) / (W * 6.5)) + 0.045 * (y % 2 ? 1 : -1) + 0.1 * (t / N - 0.5);
    }

  const peaks = [...namedPeaks(), ...minorPeaks(seed)].sort((a, b) => a.mz - b.mz);
  const maps = peaks.map((pk) => {
    const m = new Float32Array(N);
    for (let p = 0; p < N; p++) {
      let a = 0;
      for (let r = 0; r < R; r++) a += ab[p * R + r] * pk.prof[r];
      m[p] = a * sens[p] * (pk.matrix ? 1 : tex[p]);
    }
    return m;
  });

  const ticRaw = new Float32Array(N);
  const ticSig = new Float32Array(N);
  const meanA = new Float32Array(peaks.length);
  let nT = 0;
  let share = 0;
  let meanGain = 0;
  for (let p = 0; p < N; p++) {
    let sig = 0;
    for (let k = 0; k < peaks.length; k++) sig += peaks[k].h * peaks[k].sigma * SQRT2PI * maps[k][p];
    const off = gain[p] * OFFSET_INTEGRAL;
    ticSig[p] = sig;
    ticRaw[p] = sig + off;
    meanGain += gain[p];
    if (tissue[p]) {
      nT++;
      share += off / ticRaw[p];
      for (let k = 0; k < peaks.length; k++) meanA[k] += maps[k][p];
    }
  }
  for (let k = 0; k < peaks.length; k++) meanA[k] /= nT;

  return { peaks, label, tissue, maps, gain, ticRaw, ticSig, meanA, meanGain: meanGain / N, offsetShare: share / nT };
}

// ---------------------------------------------------------------- queries

export type Mode = "raw" | "ticRaw" | "ticCorr";

/** Ion image for the window [mz − win/2, mz + win/2] in the chosen processing mode. */
export function ionImage(m: MsiModel, mz: number, win: number, mode: Mode, noise: boolean, out: Float32Array): void {
  const lo = mz - win / 2;
  const hi = mz + win / 2;
  const hits: { k: number; area: number }[] = [];
  m.peaks.forEach((pk, k) => {
    if (pk.mz + 5 * pk.sigma < lo || pk.mz - 5 * pk.sigma > hi) return;
    const area = pk.h * pk.sigma * SQRT2PI * windowFraction(pk.mz, pk.sigma, lo, hi);
    if (area > 1e-6) hits.push({ k, area });
  });
  const offWin = offsetLevel(mz) * win;
  const nAmp = noiseSigma(mz) * Math.sqrt(win * STEP) * 1.9;
  const bin = Math.round(mz / 0.02);
  let meanRaw = 0;
  let meanSig = 0;
  for (let p = 0; p < N; p++) {
    meanRaw += m.ticRaw[p];
    meanSig += m.ticSig[p];
  }
  meanRaw /= N;
  meanSig /= N;
  for (let p = 0; p < N; p++) {
    let s = 0;
    for (const h of hits) s += h.area * m.maps[h.k][p];
    // Additive detector noise plus counting (shot) noise that grows with the signal.
    if (noise) s += nAmp * hashNormal(p, bin) + Math.sqrt(Math.max(0, s) * 0.06) * hashNormal(p, bin + 7);
    const offset = m.gain[p] * offWin;
    if (mode === "raw") out[p] = s + offset;
    else if (mode === "ticRaw") out[p] = ((s + offset) / m.ticRaw[p]) * meanRaw;
    else out[p] = (s / Math.max(m.ticSig[p], meanSig * 0.05)) * meanSig;
  }
}

export interface Spectrum {
  x: Float32Array;
  y: Float32Array;
  base: Float32Array;
}

/**
 * Spectrum of one pixel (or the tissue mean when p < 0) on n columns over [lo, hi].
 * Columns wider than a peak show the column maximum, as spectrum viewers do.
 */
export function spectrum(m: MsiModel, p: number, lo: number, hi: number, n: number, noise: boolean): Spectrum {
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const base = new Float32Array(n);
  const dx = (hi - lo) / n;
  const g = p < 0 ? m.meanGain : m.gain[p];
  const amp = (k: number) => (p < 0 ? m.meanA[k] : m.maps[k][p]);
  const fine = dx < fwhm(lo) / 3;
  for (let i = 0; i < n; i++) {
    const c = lo + (i + 0.5) * dx;
    x[i] = c;
    base[i] = g * offsetLevel(c);
    let nz = 0;
    if (noise) {
      const s = noiseSigma(c) * (p < 0 ? 0.15 : 1);
      if (fine) {
        const j = Math.round(c / STEP);
        nz = s * 0.75 * (hashNormal(p + 7, j) + hashNormal(p + 7, j - 1));
      } else nz = s * (1.6 + 0.6 * Math.abs(hashNormal(p + 7, i + Math.round(lo))));
    }
    y[i] = base[i] + nz;
  }
  m.peaks.forEach((pk, k) => {
    if (pk.mz < lo - 5 * pk.sigma || pk.mz > hi + 5 * pk.sigma) return;
    const a = pk.h * amp(k) * (noise && p >= 0 ? Math.max(0, 1 + 0.12 * hashNormal(p, k + 17)) : 1);
    if (fine) {
      const i0 = Math.max(0, Math.floor((pk.mz - 5 * pk.sigma - lo) / dx));
      const i1 = Math.min(n - 1, Math.ceil((pk.mz + 5 * pk.sigma - lo) / dx));
      for (let i = i0; i <= i1; i++) y[i] += a * Math.exp(-((x[i] - pk.mz) ** 2) / (2 * pk.sigma * pk.sigma));
    } else {
      const i = Math.floor((pk.mz - lo) / dx);
      if (i >= 0 && i < n) y[i] = Math.max(y[i], base[i] + a);
    }
  });
  return { x, y, base };
}

/** The pixel with the most abundant region of a given id (centre-ish), for default selection. */
export function pickPixel(m: MsiModel, region: RegionId): number {
  const r = RI[region];
  let best = -1;
  let bestScore = -Infinity;
  for (let p = 0; p < N; p++) {
    if (m.label[p] !== r) continue;
    const x = p % W;
    const score = -Math.abs(x - W * 0.3) - Math.abs(Math.floor(p / W) - H * 0.45);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}
