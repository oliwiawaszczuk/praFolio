import { describe, expect, it } from "vitest";
import {
  BY_SYM,
  DETECTORS,
  XRF_ELEMENTS,
  excitation,
  fwhm,
  moseleyKa,
  overlaps,
  xrfLines,
  xrfSpectrum,
} from "../src/widgets/xrf/xrf";

const [sdd, pin, prop] = DETECTORS;

describe("XRF", () => {
  it("Moseley's law predicts Kα within 4 % for Z 20-50", () => {
    for (const el of XRF_ELEMENTS.filter((e) => e.z >= 20 && e.z <= 50))
      expect(Math.abs(moseleyKa(el.z) - el.ka) / el.ka).toBeLessThan(0.04);
  });
  it("keeps edges above their lines", () => {
    for (const el of XRF_ELEMENTS) {
      expect(el.k).toBeGreaterThan(el.kb);
      expect(el.kb).toBeGreaterThan(el.ka);
      if (el.la) expect(el.l3).toBeGreaterThan(el.la);
    }
  });
  it("excites a line only above its absorption edge, more with higher voltage", () => {
    expect(excitation(7.112, 7)).toBe(0);
    expect(excitation(7.112, 8)).toBeGreaterThan(0);
    expect(excitation(7.112, 30)).toBeGreaterThan(excitation(7.112, 10));
    expect(xrfLines({ Fe: 1 }, 7)).toHaveLength(0);
    expect(xrfLines({ Fe: 1 }, 8).map((l) => l.name)).toEqual(["Kα", "Kβ"]);
  });
  it("shows only L lines of lead below its K edge", () => {
    const names = xrfLines({ Pb: 1 }, 40).map((l) => l.name);
    expect(names).toEqual(["Lα", "Lβ"]);
  });
  it("has the nominal detector resolution at Mn Kα and it grows with energy", () => {
    expect(fwhm(5.9, sdd)).toBeCloseTo(0.13, 6);
    expect(fwhm(5.9, prop)).toBeCloseTo(0.9, 6);
    expect(fwhm(20, sdd)).toBeGreaterThan(fwhm(2, sdd));
  });
  it("cannot separate Pb Lα from As Kα, and Mn Kβ / Fe Kα only with a good detector", () => {
    const pigments = xrfLines({ Pb: 1, As: 1 }, 30);
    expect(overlaps(pigments, sdd).some(([a, b]) => a.sym === "As" && b.sym === "Pb")).toBe(true);
    const steel = xrfLines({ Fe: 1, Mn: 1 }, 30);
    const mnFe = (d: (typeof DETECTORS)[number]) =>
      overlaps(steel, d).some(([a, b]) => a.sym === "Fe" && a.name === "Kα" && b.sym === "Mn" && b.name === "Kβ");
    expect(mnFe(sdd)).toBe(false);
    expect(mnFe(pin)).toBe(true);
  });
  it("puts the spectrum maximum at the strongest line", () => {
    const ys = xrfSpectrum(xrfLines({ Cu: 1 }, 30), 30, sdd, 30, 3000);
    let best = 0;
    for (let i = 1; i < ys.length; i++) if (ys[i] > ys[best]) best = i;
    expect((best * 30) / 3000).toBeCloseTo(BY_SYM.Cu.ka, 1);
  });
});
