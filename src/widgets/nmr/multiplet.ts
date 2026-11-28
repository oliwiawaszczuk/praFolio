export interface Coupling {
  n: number;
  J: number;
}
export interface Line {
  hz: number;
  I: number;
}

/** Pascal row n: binomial coefficients C(n, k). */
export function pascal(n: number): number[] {
  const row = [1];
  for (let k = 1; k <= n; k++) row.push((row[k - 1] * (n - k + 1)) / k);
  return row;
}

/** Splitting tree: one level per coupled spin, first-order (n+1 rule) couplings. */
export function splittingTree(groups: Coupling[]): Line[][] {
  const levels: Line[][] = [[{ hz: 0, I: 1 }]];
  for (const g of groups)
    for (let s = 0; s < g.n; s++) {
      const prev = levels[levels.length - 1];
      const next = new Map<string, Line>();
      for (const l of prev)
        for (const sign of [-1, 1]) {
          const hz = l.hz + (sign * g.J) / 2;
          const key = hz.toFixed(4);
          const cur = next.get(key);
          if (cur) cur.I += l.I / 2;
          else next.set(key, { hz, I: l.I / 2 });
        }
      levels.push([...next.values()].sort((a, b) => a.hz - b.hz));
    }
  return levels;
}

/** Final multiplet lines. */
export const multiplet = (groups: Coupling[]): Line[] => splittingTree(groups).at(-1)!;

/** Sum of Lorentzians (FWHM `lw` Hz) at the given frequency offsets in Hz. */
export function lineshape(lines: Line[], lw: number, hz: number): number {
  const g = lw / 2;
  let y = 0;
  for (const l of lines) y += (l.I * g * g) / ((hz - l.hz) ** 2 + g * g);
  return y;
}

const NAMES = ["s", "d", "t", "q", "quint", "sext", "sept"];

/** Multiplicity label, e.g. "t", "dd", "tq". Groups with J = 0 do not split. */
export function patternName(groups: Coupling[]): string {
  const parts = groups.filter((g) => g.n > 0 && g.J > 0).map((g) => NAMES[g.n] ?? `${g.n + 1}`);
  if (parts.length === 0) return "s";
  return parts.every((p) => p.length === 1) ? parts.join("") : parts.join(" × ");
}
