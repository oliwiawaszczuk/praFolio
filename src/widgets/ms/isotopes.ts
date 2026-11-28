// Monoisotopic masses and natural abundances (IUPAC / NIST).
export const ELEMENTS: Record<string, [mass: number, abundance: number][]> = {
  H: [[1.00782503, 0.999885], [2.01410178, 0.000115]],
  C: [[12, 0.9893], [13.00335484, 0.0107]],
  N: [[14.00307401, 0.99636], [15.0001089, 0.00364]],
  O: [[15.99491462, 0.99757], [16.9991317, 0.00038], [17.999161, 0.00205]],
  F: [[18.99840316, 1]],
  Na: [[22.98976928, 1]],
  P: [[30.97376199, 1]],
  S: [[31.97207117, 0.9499], [32.97145876, 0.0075], [33.9678669, 0.0425], [35.96708071, 0.0001]],
  Cl: [[34.96885268, 0.7576], [36.96590260, 0.2424]],
  K: [[38.96370649, 0.932581], [39.9639982, 0.000117], [40.96182526, 0.067302]],
  Br: [[78.9183376, 0.5069], [80.9162897, 0.4931]],
  I: [[126.9044719, 1]],
};

export const ELECTRON = 0.00054858;
export const PROTON = 1.00727646;

export type Formula = Record<string, number>;

/** Parses formulas like "C8H11NO2" or "Ca(OH)2"-style groups. Returns null if invalid. */
export function parseFormula(src: string): Formula | null {
  const s = src.replace(/\s+/g, "");
  if (!s) return null;
  let i = 0;
  const num = () => {
    const m = /^\d+/.exec(s.slice(i));
    if (!m) return 1;
    i += m[0].length;
    return Number(m[0]);
  };
  const group = (): Formula | null => {
    const out: Formula = {};
    while (i < s.length && s[i] !== ")") {
      if (s[i] === "(") {
        i++;
        const inner = group();
        if (!inner || s[i] !== ")") return null;
        i++;
        const k = num();
        for (const [e, n] of Object.entries(inner)) out[e] = (out[e] ?? 0) + n * k;
        continue;
      }
      const m = /^[A-Z][a-z]?/.exec(s.slice(i));
      if (!m || !ELEMENTS[m[0]]) return null;
      i += m[0].length;
      out[m[0]] = (out[m[0]] ?? 0) + num();
    }
    return out;
  };
  const f = group();
  if (!f || i !== s.length || Object.keys(f).length === 0) return null;
  const atoms = Object.values(f).reduce((a, b) => a + b, 0);
  return atoms > 0 && atoms <= 600 ? f : null;
}

export interface IsoPeak {
  mass: number;
  p: number;
}

function convolve(a: IsoPeak[], b: IsoPeak[], prune: number): IsoPeak[] {
  const out = new Map<number, IsoPeak>();
  for (const x of a)
    for (const y of b) {
      const p = x.p * y.p;
      if (p < prune) continue;
      const mass = x.mass + y.mass;
      const key = Math.round(mass * 1e5);
      const cur = out.get(key);
      if (cur) {
        cur.mass = (cur.mass * cur.p + mass * p) / (cur.p + p);
        cur.p += p;
      } else out.set(key, { mass, p });
    }
  return [...out.values()];
}

/** Fine isotopic structure of a neutral formula (pruned below `prune` probability). */
export function isotopePattern(f: Formula, prune = 1e-7): IsoPeak[] {
  let dist: IsoPeak[] = [{ mass: 0, p: 1 }];
  for (const [el, n] of Object.entries(f)) {
    const iso = ELEMENTS[el].map(([mass, p]) => ({ mass, p }));
    // Exponentiation by squaring keeps big counts (C60…) fast.
    let base = iso;
    let k = n;
    let acc: IsoPeak[] = [{ mass: 0, p: 1 }];
    while (k > 0) {
      if (k & 1) acc = convolve(acc, base, prune);
      k >>= 1;
      if (k) base = convolve(base, base, prune);
    }
    dist = convolve(dist, acc, prune);
  }
  return dist.sort((a, b) => a.mass - b.mass);
}

export type Ion = "M" | "M+H" | "M+Na" | "M-H";

/** Shift neutral masses to the observed ion (singly charged). */
export function ionize(peaks: IsoPeak[], ion: Ion): IsoPeak[] {
  const d =
    ion === "M+H" ? PROTON : ion === "M+Na" ? ELEMENTS.Na[0][0] - ELECTRON : ion === "M-H" ? -PROTON : 0;
  return peaks.map((p) => ({ mass: p.mass + d, p: p.p }));
}

export const monoisotopic = (f: Formula) =>
  Object.entries(f).reduce((s, [el, n]) => s + ELEMENTS[el][0][0] * n, 0);

export const averageMass = (f: Formula) =>
  Object.entries(f).reduce((s, [el, n]) => s + n * ELEMENTS[el].reduce((a, [m, p]) => a + m * p, 0), 0);

/** Group fine peaks by nominal mass offset (M, M+1, …) for the table. */
export function clusters(peaks: IsoPeak[]): { nominal: number; mass: number; p: number }[] {
  if (peaks.length === 0) return [];
  const m0 = peaks.reduce((a, b) => (b.p > a.p && b.mass < peaks[0].mass + 0.5 ? b : a), peaks[0]).mass;
  const map = new Map<number, { nominal: number; mass: number; p: number }>();
  for (const pk of peaks) {
    const k = Math.round(pk.mass - m0);
    const cur = map.get(k);
    if (cur) {
      cur.mass = (cur.mass * cur.p + pk.mass * pk.p) / (cur.p + pk.p);
      cur.p += pk.p;
    } else map.set(k, { nominal: k, mass: pk.mass, p: pk.p });
  }
  return [...map.values()].sort((a, b) => a.nominal - b.nominal);
}
