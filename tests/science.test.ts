import { describe, expect, it } from "vitest";
import { multiplet, pascal, patternName, splittingTree } from "../src/widgets/nmr/multiplet";
import { averageMass, clusters, ionize, isotopePattern, monoisotopic, parseFormula } from "../src/widgets/ms/isotopes";

describe("NMR multiplets", () => {
  it("follows the n+1 rule with Pascal intensities", () => {
    const lines = multiplet([{ n: 3, J: 7 }]);
    expect(lines.map((l) => l.hz)).toEqual([-10.5, -3.5, 3.5, 10.5]);
    const top = Math.max(...lines.map((l) => l.I));
    expect(lines.map((l) => Math.round((l.I / top) * 3))).toEqual(pascal(3));
  });
  it("gives four lines for a doublet of doublets", () => {
    expect(multiplet([{ n: 1, J: 10 }, { n: 1, J: 4 }])).toHaveLength(4);
    expect(patternName([{ n: 1, J: 10 }, { n: 1, J: 4 }])).toBe("dd");
    expect(patternName([{ n: 6, J: 7 }])).toBe("sept");
  });
  it("tree has one level per spin", () => {
    expect(splittingTree([{ n: 2, J: 7 }, { n: 1, J: 3 }])).toHaveLength(4);
  });
});

describe("isotope patterns", () => {
  it("parses formulas with groups", () => {
    expect(parseFormula("C8H11NO2")).toEqual({ C: 8, H: 11, N: 1, O: 2 });
    expect(parseFormula("Mg(OH)2")).toBeNull();
    expect(parseFormula("C(CH3)4")).toEqual({ C: 5, H: 12 });
    expect(parseFormula("Xx2")).toBeNull();
  });
  it("matches known masses", () => {
    const glucose = parseFormula("C6H12O6")!;
    expect(monoisotopic(glucose)).toBeCloseTo(180.06339, 4);
    expect(averageMass(glucose)).toBeCloseTo(180.156, 2);
  });
  it("conserves probability and gives the M+1 of carbon", () => {
    const f = parseFormula("C8H10N4O2")!;
    const peaks = isotopePattern(f);
    expect(peaks.reduce((s, p) => s + p.p, 0)).toBeCloseTo(1, 4);
    const c = clusters(peaks);
    expect(c[1].p / c[0].p).toBeGreaterThan(0.09);
    expect(c[1].p / c[0].p).toBeLessThan(0.12);
  });
  it("shows the 3:1 chlorine pair", () => {
    const c = clusters(isotopePattern(parseFormula("CH3Cl")!));
    expect(c[2].p / c[0].p).toBeCloseTo(0.32, 1);
  });
  it("protonates", () => {
    const [m] = ionize(isotopePattern(parseFormula("C8H11NO2")!), "M+H");
    expect(m.mass).toBeCloseTo(154.0863, 3);
  });
});
