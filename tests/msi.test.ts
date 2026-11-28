import { describe, expect, it } from "vitest";
import { buildModel, ionImage, N, spectrum, windowFraction, REGIONS, W, H, pickPixel } from "../src/widgets/msi/model";

const m = buildModel();
const mean = (a: Float32Array, mask: (p: number) => boolean) => {
  let s = 0;
  let n = 0;
  for (let p = 0; p < N; p++) if (mask(p)) (s += a[p]), n++;
  return s / n;
};
const RI = (id: string) => REGIONS.findIndex((r) => r.id === id);

describe("synthetic MSI", () => {
  it("has every region and a tissue area in a sane range", () => {
    for (let r = 0; r < REGIONS.length; r++) expect([...m.label].some((l) => l === r)).toBe(true);
    const tissue = m.tissue.reduce((a, b) => a + b, 0) / N;
    expect(tissue).toBeGreaterThan(0.45);
    expect(tissue).toBeLessThan(0.8);
  });

  it("raw TIC is dominated by detector offset, like the real data", () => {
    expect(m.offsetShare).toBeGreaterThan(0.75);
    expect(m.offsetShare).toBeLessThan(0.95);
  });

  it("window fraction integrates a Gaussian", () => {
    expect(windowFraction(500, 0.05, 499, 501)).toBeCloseTo(1, 5);
    expect(windowFraction(500, 0.05, 500, 501)).toBeCloseTo(0.5, 5);
  });

  it("striatum ion is brighter in CPu than in cortex", () => {
    const img = new Float32Array(N);
    ionImage(m, 555.25, 0.05, "ticCorr", false, img);
    expect(mean(img, (p) => m.label[p] === RI("cpu"))).toBeGreaterThan(3 * mean(img, (p) => m.label[p] === RI("l23")));
  });

  it("a wide bin mixes the cortical isobar into the striatum image", () => {
    const narrow = new Float32Array(N);
    const wide = new Float32Array(N);
    ionImage(m, 555.25, 0.05, "ticCorr", false, narrow);
    ionImage(m, 555.25, 1.0, "ticCorr", false, wide);
    const ratio = (img: Float32Array) => mean(img, (p) => m.label[p] === RI("l23")) / mean(img, (p) => m.label[p] === RI("cpu"));
    expect(ratio(wide)).toBeGreaterThan(2 * ratio(narrow));
  });

  it("TIC on raw data keeps scan stripes; baseline first removes them", () => {
    const rowDiff = (img: Float32Array) => {
      // mean absolute difference between adjacent rows, over tissue pixels
      let s = 0;
      let n = 0;
      for (let y = 1; y < H; y++)
        for (let x = 0; x < W; x++) {
          const p = y * W + x;
          if (m.label[p] === RI("cpu") && m.label[p - W] === RI("cpu")) (s += Math.abs(img[p] - img[p - W]) / (img[p] + 1e-9)), n++;
        }
      return s / n;
    };
    const a = new Float32Array(N);
    const b = new Float32Array(N);
    ionImage(m, 555.25, 0.1, "ticRaw", false, a);
    ionImage(m, 555.25, 0.1, "ticCorr", false, b);
    expect(rowDiff(a)).toBeGreaterThan(rowDiff(b));
  });

  it("spectra have finite values and peaks above the baseline", () => {
    const p = pickPixel(m, "cpu");
    const s = spectrum(m, p, 554, 557, 300, true);
    expect([...s.y].every(Number.isFinite)).toBe(true);
    expect(Math.max(...s.y)).toBeGreaterThan(10);
    const full = spectrum(m, -1, 300, 1000, 700, true);
    expect(Math.max(...full.y)).toBeGreaterThan(10);
  });
});

if (process.env.MSI_DUMP) {
  const fs = await import("node:fs");
  const dump = (name: string, rgb: (p: number) => [number, number, number]) => {
    const buf = Buffer.alloc(N * 3);
    for (let p = 0; p < N; p++) buf.set(rgb(p), p * 3);
    fs.writeFileSync(`${process.env.MSI_DUMP}/${name}.ppm`, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), buf]));
  };
  const hex = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
  dump("labels", (p) => hex(REGIONS[m.label[p]].color));
  for (const [mz, win, mode] of [[555.25, 0.05, "raw"], [555.25, 0.05, "ticRaw"], [555.25, 0.05, "ticCorr"], [555.25, 1, "ticCorr"], [772.52, 0.1, "ticCorr"], [482.3, 0.1, "ticCorr"], [609.28, 0.1, "ticCorr"], [690.41, 0.1, "ticCorr"]] as const) {
    const img = new Float32Array(N);
    ionImage(m, mz, win, mode, true, img);
    const sorted = [...img].sort((a, b) => a - b);
    const lo = sorted[Math.floor(N * 0.01)];
    const hi = sorted[Math.floor(N * 0.995)];
    dump(`ion_${mz}_${win}_${mode}`, (p) => {
      const v = Math.max(0, Math.min(1, (img[p] - lo) / (hi - lo)));
      return [Math.round(255 * Math.min(1, v * 1.6)), Math.round(255 * v * v), Math.round(255 * v * v * v)];
    });
  }
}
