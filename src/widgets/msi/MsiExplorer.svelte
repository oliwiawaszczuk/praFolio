<script lang="ts">
  import { onMount } from "svelte";
  import WidgetFrame from "../WidgetFrame.svelte";
  import Icon from "../../ui/Icon.svelte";
  import { INFERNO, linePath, observeWidth, onTap, ticks } from "../plot";
  import {
    buildModel,
    H,
    ionImage,
    MZ_MAX,
    MZ_MIN,
    N,
    pickPixel,
    REGIONS,
    spectrum,
    W,
    type Mode,
    type MsiModel,
  } from "./model";

  let { text, locale }: { text: Record<string, string>; locale: "pl" | "en" } = $props();

  const WINDOWS = [0.05, 0.1, 0.3, 1.0];
  const MODES: Mode[] = ["raw", "ticRaw", "ticCorr"];
  const ZOOMS = [
    { id: "all", label: () => text.zoomAll },
    { id: "mid", label: () => "±12 Da" },
    { id: "peak", label: () => text.zoomPeak },
  ] as const;

  let model = $state<MsiModel | null>(null);
  let mz = $state(555.25);
  let win = $state(0.05);
  let mode = $state<Mode>("raw");
  let noise = $state(true);
  let sel = $state(-1);
  let zoom = $state<"all" | "mid" | "peak">("peak");
  let showRegions = $state(false);
  let focusRegion = $state<number | null>(null);
  let scale = $state({ lo: 0, hi: 1 });

  let canvas: HTMLCanvasElement | undefined = $state();
  let plotEl: HTMLDivElement | undefined = $state();
  let plotW = $state(600);
  const plotH = 210;
  const pad = { l: 44, r: 10, t: 22, b: 26 };

  const img = new Float32Array(N);
  const named = $derived(model ? model.peaks.filter((p) => p.name) : []);
  const regionName = (i: number) => REGIONS[i].name[locale];

  onMount(() => {
    // Building the synthetic cube takes a moment; let the frame paint first.
    const id = requestAnimationFrame(() => {
      model = buildModel();
      sel = pickPixel(model, "cpu");
    });
    return () => cancelAnimationFrame(id);
  });

  $effect(() => {
    if (!plotEl) return;
    return observeWidth(plotEl, (w) => (plotW = Math.max(260, w)));
  });

  // Ion image (or region map) → canvas. Reads controls, writes only pixels and `scale`.
  $effect(() => {
    if (!model || !canvas) return;
    const ctx = canvas.getContext("2d")!;
    const data = ctx.createImageData(W, H);
    if (showRegions) {
      for (let p = 0; p < N; p++) {
        const r = model.label[p];
        const hex = REGIONS[r].color;
        const dim = focusRegion !== null && focusRegion !== r ? 0.22 : 1;
        for (let c = 0; c < 3; c++) data.data[p * 4 + c] = parseInt(hex.slice(1 + c * 2, 3 + c * 2), 16) * dim;
        data.data[p * 4 + 3] = 255;
      }
    } else {
      ionImage(model, mz, win, mode, noise, img);
      const sorted = Float32Array.from(img).sort();
      const lo = sorted[Math.floor(N * 0.005)];
      const hi = Math.max(lo + 1e-9, sorted[Math.floor(N * 0.995)]);
      for (let p = 0; p < N; p++) {
        const v = Math.round(255 * Math.min(1, Math.max(0, (img[p] - lo) / (hi - lo))));
        data.data[p * 4] = INFERNO[v * 3];
        data.data[p * 4 + 1] = INFERNO[v * 3 + 1];
        data.data[p * 4 + 2] = INFERNO[v * 3 + 2];
        data.data[p * 4 + 3] = 255;
      }
      scale = { lo, hi };
    }
    ctx.putImageData(data, 0, 0);
  });

  $effect(() => {
    if (!canvas) return;
    return onTap(canvas, (e) => {
      const r = canvas!.getBoundingClientRect();
      const x = Math.floor(((e.clientX - r.left) / r.width) * W);
      const y = Math.floor(((e.clientY - r.top) / r.height) * H);
      if (x >= 0 && y >= 0 && x < W && y < H) sel = y * W + x;
    });
  });

  // Mouse users can scrub the image while holding the button; touch keeps page scrolling.
  function scrub(e: PointerEvent) {
    if (e.pointerType !== "mouse" || !(e.buttons & 1) || !canvas) return;
    const r = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * W);
    const y = Math.floor(((e.clientY - r.top) / r.height) * H);
    if (x >= 0 && y >= 0 && x < W && y < H) sel = y * W + x;
  }

  const range = $derived(
    zoom === "all"
      ? [MZ_MIN, MZ_MAX]
      : zoom === "mid"
        ? [Math.max(MZ_MIN, mz - 12), Math.min(MZ_MAX, mz + 12)]
        : [mz - 1.2, mz + 1.2],
  );

  const plot = $derived.by(() => {
    if (!model || sel < 0) return null;
    const [lo, hi] = range;
    const n = Math.min(900, Math.round(plotW - pad.l - pad.r));
    const px = spectrum(model, sel, lo, hi, n, noise);
    const mean = spectrum(model, -1, lo, hi, n, noise);
    let ymax = 0;
    for (let i = 0; i < n; i++) ymax = Math.max(ymax, px.y[i], mean.y[i]);
    ymax *= 1.1;
    const sx = (v: number) => pad.l + ((v - lo) / (hi - lo)) * (plotW - pad.l - pad.r);
    const sy = (v: number) => plotH - pad.b - (v / ymax) * (plotH - pad.t - pad.b);
    const baseD = `${linePath(px.x, px.base, sx, sy)}L${sx(hi)} ${sy(0)}L${sx(lo)} ${sy(0)}Z`;
    return {
      lo,
      hi,
      sx,
      sy,
      pixel: linePath(px.x, px.y, sx, sy),
      mean: linePath(mean.x, mean.y, sx, sy),
      base: baseD,
      xt: ticks(lo, hi, Math.max(3, Math.floor(plotW / 110))),
      yt: ticks(0, ymax, 4),
      labels: named.filter((p) => p.mz >= lo && p.mz <= hi),
    };
  });

  $effect(() => {
    if (!plotEl) return;
    return onTap(plotEl, (e) => {
      if (!plot || !model) return;
      const r = plotEl!.getBoundingClientRect();
      const x = e.clientX - r.left;
      let v = plot.lo + ((x - pad.l) / (plotW - pad.l - pad.r)) * (plot.hi - plot.lo);
      // Snap to the nearest visible peak within a few pixels.
      let best = 10;
      for (const p of model.peaks) {
        const d = Math.abs(plot.sx(p.mz) - x);
        if (d < best && p.h > 2) {
          best = d;
          v = p.mz;
        }
      }
      mz = Math.min(MZ_MAX, Math.max(MZ_MIN, Math.round(v * 100) / 100));
    });
  });

  const note = $derived(mode === "raw" ? text.noteRaw : mode === "ticRaw" ? text.noteTicRaw : text.noteTicCorr);
  const binWarn = $derived(win >= 0.3 && Math.abs(mz - 555.32) < 0.8);
  const fill = $derived(`${((mz - MZ_MIN) / (MZ_MAX - MZ_MIN)) * 100}%`);
  const selXY = $derived(sel >= 0 ? { x: sel % W, y: Math.floor(sel / W) } : null);
  const legend = $derived(model ? [...new Set(model.label)].sort((a, b) => a - b) : []);
  const modeLabel = (m: Mode) => (m === "raw" ? text.raw : m === "ticRaw" ? text.ticRaw : text.ticCorr);
  const nudge = (d: number) => (mz = Math.min(MZ_MAX, Math.max(MZ_MIN, Math.round((mz + d) * 100) / 100)));
  const fmtScale = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 1 ? v.toFixed(2) : v.toPrecision(2));
</script>

<WidgetFrame title={text.title} badge={text.synthetic} hint={text.tapHint}>
  <div class="msi">
    <div class="image-col">
      <div class="image-wrap">
        <canvas bind:this={canvas} width={W} height={H} onpointermove={scrub} aria-label={text.title}></canvas>
        {#if selXY}
          <svg class="overlay" viewBox="0 0 {W} {H}" aria-hidden="true">
            <line x1={selXY.x + 0.5} x2={selXY.x + 0.5} y1="0" y2={H} />
            <line y1={selXY.y + 0.5} y2={selXY.y + 0.5} x1="0" x2={W} />
            <rect x={selXY.x - 1.5} y={selXY.y - 1.5} width="4" height="4" />
          </svg>
        {/if}
        {#if !model}
          <div class="loading">…</div>
        {/if}
      </div>

      {#if showRegions}
        <div class="legend">
          {#each legend as r (r)}
            <button
              type="button"
              class="lchip"
              aria-pressed={focusRegion === r}
              onclick={() => (focusRegion = focusRegion === r ? null : r)}
            >
              <i style="background: {REGIONS[r].color}"></i>{regionName(r)}
            </button>
          {/each}
        </div>
      {:else}
        <div class="colorbar">
          <span>{fmtScale(scale.lo)}</span>
          <i></i>
          <span>{fmtScale(scale.hi)}</span>
        </div>
      {/if}

      <div class="row-btns">
        <button type="button" class="btn" aria-pressed={showRegions} onclick={() => ((showRegions = !showRegions), (focusRegion = null))}>
          <Icon name="layers" size={16} />{text.showRegions}
        </button>
        <span class="chip" title={text.offsetShare}>
          {text.offsetShare}: {model ? Math.round(model.offsetShare * 100) : "…"}%
        </span>
      </div>
    </div>

    <div class="controls">
      <div class="ctl">
        <div class="ctl-head">
          <span class="lbl">{text.mz}</span>
          <output class="mzout">{mz.toFixed(2)}</output>
        </div>
        <input
          type="range"
          min={MZ_MIN}
          max={MZ_MAX}
          step="0.01"
          bind:value={mz}
          style="--fill: {fill}"
          aria-label={text.mz}
        />
        <div class="nudge">
          <button type="button" class="btn" onclick={() => nudge(-1)}>−1</button>
          <button type="button" class="btn" onclick={() => nudge(-0.05)}>−0.05</button>
          <button type="button" class="btn" onclick={() => nudge(0.05)}>+0.05</button>
          <button type="button" class="btn" onclick={() => nudge(1)}>+1</button>
        </div>
      </div>

      <div class="ctl">
        <span class="lbl">{text.markers}</span>
        <div class="ions">
          {#each named as p (p.mz)}
            <button
              type="button"
              class="ion"
              aria-pressed={Math.abs(mz - p.mz) < 0.005}
              onclick={() => ((mz = p.mz), (showRegions = false))}
            >
              <b>{p.mz.toFixed(2)}</b>{p.name?.[locale]}
            </button>
          {/each}
        </div>
      </div>

      <div class="ctl">
        <span class="lbl">{text.window}</span>
        <div class="seg" role="group" aria-label={text.window}>
          {#each WINDOWS as w (w)}
            <button type="button" aria-pressed={win === w} onclick={() => (win = w)}>{w} Da</button>
          {/each}
        </div>
      </div>

      <div class="ctl">
        <span class="lbl">{text.mode}</span>
        <div class="seg" role="group" aria-label={text.mode}>
          {#each MODES as m (m)}
            <button type="button" aria-pressed={mode === m} onclick={() => ((mode = m), (showRegions = false))}>
              {modeLabel(m)}
            </button>
          {/each}
        </div>
      </div>

      <div class="ctl">
        <span class="lbl">{text.noise}</span>
        <div class="seg" role="group" aria-label={text.noise}>
          <button type="button" aria-pressed={noise} onclick={() => (noise = true)}>{text.on}</button>
          <button type="button" aria-pressed={!noise} onclick={() => (noise = false)}>{text.off}</button>
        </div>
      </div>

      {#key note + binWarn}
        <p class="note"><Icon name="info" size={16} /><span>{note}</span></p>
        {#if binWarn}
          <p class="note warn"><Icon name="alert" size={16} /><span>{text.noteBin}</span></p>
        {/if}
      {/key}
    </div>

    <div class="spectrum">
      <div class="spec-head">
        <span class="lbl">
          {text.pixel}
          {#if selXY && model}
            <em>({selXY.x}, {selXY.y}) · {regionName(model.label[sel])}</em>
          {/if}
        </span>
        <div class="seg" role="group">
          {#each ZOOMS as z (z.id)}
            <button type="button" aria-pressed={zoom === z.id} onclick={() => (zoom = z.id)}>{z.label()}</button>
          {/each}
        </div>
      </div>
      <div class="plot" bind:this={plotEl}>
        {#if plot}
          <svg width={plotW} height={plotH} role="img" aria-label={text.pixel}>
            {#each plot.yt as t (t)}
              <line class="grid" x1={pad.l} x2={plotW - pad.r} y1={plot.sy(t)} y2={plot.sy(t)} />
              <text class="tick" x={pad.l - 6} y={plot.sy(t) + 3} text-anchor="end">{t}</text>
            {/each}
            {#each plot.xt as t (t)}
              <text class="tick" x={plot.sx(t)} y={plotH - 8} text-anchor="middle">{t}</text>
            {/each}
            <rect
              class="band"
              x={plot.sx(Math.max(plot.lo, mz - win / 2))}
              width={Math.max(2, plot.sx(Math.min(plot.hi, mz + win / 2)) - plot.sx(Math.max(plot.lo, mz - win / 2)))}
              y={pad.t}
              height={plotH - pad.t - pad.b}
            />
            <path class="base" d={plot.base} />
            <path class="mean" d={plot.mean} />
            <path class="px" d={plot.pixel} />
            {#each plot.labels as p (p.mz)}
              <text class="plabel" x={plot.sx(p.mz)} y={pad.t - 8} text-anchor="middle">{p.mz.toFixed(2)}</text>
            {/each}
          </svg>
          <div class="plegend">
            <span><i class="sw px"></i>{text.pixel}</span>
            <span><i class="sw mean"></i>{text.mean}</span>
            <span><i class="sw base"></i>offset</span>
          </div>
        {/if}
      </div>
    </div>
  </div>
</WidgetFrame>

<style>
  .msi {
    container-type: inline-size;
    display: grid;
    gap: 16px;
    grid-template-columns: minmax(0, 1fr);
  }
  @container (min-width: 660px) {
    .msi {
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    }
    .spectrum {
      grid-column: 1 / -1;
    }
  }
  .image-col,
  .controls {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  .image-wrap {
    position: relative;
    border-radius: var(--radius-md);
    overflow: hidden;
    border: 1px solid var(--line-2);
    background: #000;
  }
  canvas {
    width: 100%;
    height: auto;
    aspect-ratio: 150 / 100;
    image-rendering: pixelated;
    cursor: crosshair;
  }
  .overlay {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .overlay line {
    stroke: rgba(255, 255, 255, 0.35);
    stroke-width: 0.35;
    stroke-dasharray: 1.5 1.5;
  }
  .overlay rect {
    fill: none;
    stroke: var(--text-strong);
    stroke-width: 0.6;
  }
  .loading {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--text-dim-2);
  }
  .colorbar {
    display: flex;
    align-items: center;
    gap: 8px;
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    color: var(--text-dim-2);
  }
  .colorbar i {
    flex: 1;
    height: 8px;
    border-radius: 4px;
    background: linear-gradient(to right, #000004, #280b54, #65156e, #9f2a63, #d44842, #f57d15, #fac127, #fcffa4);
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .lchip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 30px;
    padding: 3px 10px;
    font-size: var(--fs-xs);
    color: var(--text-dim-1);
    background: var(--bg-deep);
    border: 1px solid var(--line-2);
    border-radius: 999px;
    cursor: pointer;
  }
  .lchip i {
    width: 10px;
    height: 10px;
    border-radius: 3px;
  }
  .lchip[aria-pressed="true"] {
    border-color: var(--accent);
    color: var(--text-strong);
  }
  .row-btns {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .row-btns .btn[aria-pressed="true"] {
    color: var(--accent);
    border-color: var(--accent-a40);
    background: var(--accent-a10);
  }
  .ctl {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .ctl-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }
  .lbl {
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    font-weight: 600;
    color: var(--text-dim-2);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .lbl em {
    margin-left: 6px;
    font-style: normal;
    text-transform: none;
    letter-spacing: 0;
    color: var(--text-dim-1);
  }
  .mzout {
    font-family: var(--font-ui);
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--accent);
  }
  .nudge {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px;
  }
  .nudge .btn {
    min-height: 36px;
    padding: 4px;
  }
  .ions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .ion {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    min-height: 40px;
    padding: 4px 10px;
    font-size: var(--fs-xs);
    line-height: 1.25;
    color: var(--text-dim-1);
    background: var(--bg-deep);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition:
      border-color var(--t-fast),
      background var(--t-fast);
  }
  .ion b {
    font-family: var(--font-ui);
    color: var(--text-strong);
  }
  .ion:hover {
    border-color: var(--line-3);
  }
  .ion[aria-pressed="true"] {
    border-color: var(--accent);
    background: var(--accent-a10);
  }
  .note {
    display: flex;
    gap: 8px;
    padding: 10px 12px;
    font-size: var(--fs-sm);
    line-height: 1.45;
    color: var(--text-dim-1);
    background: var(--bg-deep);
    border-left: 3px solid var(--plot-line-2);
    border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
    animation: rise 0.35s var(--ease) both;
  }
  .note :global(svg) {
    flex: none;
    margin-top: 2px;
    color: var(--plot-line-2);
  }
  .note.warn {
    border-color: var(--accent);
  }
  .note.warn :global(svg) {
    color: var(--accent);
  }
  .spectrum {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .spec-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .plot {
    position: relative;
    min-height: 210px;
    background: var(--plot-bg);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-md);
    overflow: hidden;
    cursor: crosshair;
  }
  .plot svg {
    display: block;
  }
  .grid {
    stroke: var(--plot-grid);
  }
  .tick {
    font-family: var(--font-ui);
    font-size: 10px;
    fill: var(--plot-axis);
  }
  .band {
    fill: var(--accent-a25);
  }
  .base {
    fill: rgba(144, 164, 174, 0.12);
    stroke: rgba(144, 164, 174, 0.6);
    stroke-dasharray: 4 3;
  }
  .mean {
    fill: none;
    stroke: var(--plot-line-2);
    stroke-width: 1.2;
    opacity: 0.75;
  }
  .px {
    fill: none;
    stroke: var(--plot-line);
    stroke-width: 1.4;
  }
  .plabel {
    font-family: var(--font-ui);
    font-size: 10px;
    fill: var(--text-dim-1);
  }
  .plegend {
    display: flex;
    flex-wrap: wrap;
    padding: 0 10px 8px;
    gap: 12px;
    font-family: var(--font-ui);
    font-size: 10px;
    color: var(--text-dim-2);
    pointer-events: none;
  }
  .plegend span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .sw {
    width: 12px;
    height: 2px;
  }
  .sw.px {
    background: var(--plot-line);
  }
  .sw.mean {
    background: var(--plot-line-2);
  }
  .sw.base {
    background: rgba(144, 164, 174, 0.8);
  }
</style>
