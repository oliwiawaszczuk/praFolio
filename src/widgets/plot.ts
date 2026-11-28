/** "Nice" tick values covering [lo, hi] with about `count` steps. */
export function ticks(lo: number, hi: number, count = 6): number[] {
  const span = hi - lo;
  if (!(span > 0)) return [lo];
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => span / s <= count) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

/** SVG path through (xs[i], ys[i]) mapped by sx/sy. */
export function linePath(xs: ArrayLike<number>, ys: ArrayLike<number>, sx: (v: number) => number, sy: (v: number) => number): string {
  let d = "";
  for (let i = 0; i < xs.length; i++) d += `${i ? "L" : "M"}${sx(xs[i]).toFixed(1)} ${sy(ys[i]).toFixed(1)}`;
  return d;
}

export const fmt = (v: number, digits = 2) => v.toFixed(digits);

/** Inferno-like colormap as a 256×RGB lookup table. */
export const INFERNO: Uint8ClampedArray = (() => {
  const stops = [
    [0, 0, 4],
    [40, 11, 84],
    [101, 21, 110],
    [159, 42, 99],
    [212, 72, 66],
    [245, 125, 21],
    [250, 193, 39],
    [252, 255, 164],
  ];
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * (stops.length - 1);
    const k = Math.min(stops.length - 2, Math.floor(t));
    const f = t - k;
    for (let c = 0; c < 3; c++) lut[i * 3 + c] = stops[k][c] + (stops[k + 1][c] - stops[k][c]) * f;
  }
  return lut;
})();

/** Track the rendered width of an element (no polling: ResizeObserver). */
export function observeWidth(el: HTMLElement, cb: (w: number) => void): () => void {
  const ro = new ResizeObserver((e) => cb(e[0].contentRect.width));
  ro.observe(el);
  return () => ro.disconnect();
}

/** Tap (not drag/scroll) detection that works the same for touch, pen and mouse. */
export function onTap(el: HTMLElement, cb: (e: PointerEvent) => void): () => void {
  let start: { x: number; y: number; id: number } | null = null;
  const down = (e: PointerEvent) => (start = { x: e.clientX, y: e.clientY, id: e.pointerId });
  const up = (e: PointerEvent) => {
    if (start && start.id === e.pointerId && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 10) cb(e);
    start = null;
  };
  const cancel = () => (start = null);
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", cancel);
  return () => {
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", cancel);
  };
}
