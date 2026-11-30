<script lang="ts">
  import WidgetFrame from "../WidgetFrame.svelte";
  import { observeWidth, onTap, ticks } from "../plot";
  import {
    BY_SYM,
    DETECTORS,
    XRF_ELEMENTS,
    moseleyKa,
    overlaps,
    xrfLines,
    xrfSpectrum,
    type Detector,
    type XLine,
  } from "./xrf";

  let { text }: { text: Record<string, string>; locale: "pl" | "en" } = $props();

  // Rough weight fractions; trace elements are there to be found on the log scale.
  const PRESETS: { key: string; sample: Record<string, number> }[] = [
    { key: "steel", sample: { Fe: 70, Cr: 18, Ni: 8, Mn: 2 } },
    { key: "brass", sample: { Cu: 62, Zn: 35, Pb: 3 } },
    { key: "bone", sample: { Ca: 38, P: 17, Sr: 0.05, Zn: 0.02 } },
    { key: "pigments", sample: { Pb: 45, Ca: 25, Fe: 12, Cu: 10, As: 8 } },
    { key: "solder", sample: { Sn: 60, Pb: 37, Ag: 3 } },
    { key: "soil", sample: { Fe: 4, Ca: 3, K: 2, Ti: 0.5, Mn: 0.08, Sr: 0.03, Zn: 0.01 } },
  ];
  const DET_LABEL: Record<Detector["id"], string> = { sdd: "detSdd", pin: "detPin", prop: "detProp" };

  let sample = $state<Record<string, number>>({ ...PRESETS[0].sample });
  let kv = $state(30);
  let det = $state<Detector>(DETECTORS[0]);
  let log = $state(false);
  let picked = $state<{ sym: string; name: string } | null>(null);

  let host: HTMLDivElement | undefined = $state();
  let w = $state(600);
  $effect(() => {
    if (!host) return;
    return observeWidth(host, (v) => (w = Math.max(260, v)));
  });

  const H = 240;
  const pad = { l: 12, r: 12, t: 30, b: 26 };
  const LOG_DECADES = 4;

  const lines = $derived(xrfLines(sample, kv));
  const top = $derived(Math.max(0, ...lines.map((l) => l.i)));
  const minShare = $derived(log ? 1e-4 : 0.02);
  // Zoom to the lines (the continuum alone up to kv would squash light-element spectra to one corner).
  const eMax = $derived(lines.length ? Math.min(kv, Math.max(5, lines[lines.length - 1].e * 1.12 + 1.5)) : kv);
  const sx = (e: number) => pad.l + (e / eMax) * (w - pad.l - pad.r);

  const plot = $derived.by(() => {
    const n = Math.round(w - pad.l - pad.r);
    const ys = xrfSpectrum(lines, kv, det, eMax, n);
    let max = 0;
    for (const y of ys) max = Math.max(max, y);
    const norm = (y: number) =>
      max <= 0 ? 0 : log ? Math.max(0, 1 + Math.log10(Math.max(y / max, 1e-12)) / LOG_DECADES) : y / max;
    const sy = (v: number) => H - pad.b - v * (H - pad.t - pad.b);
    let d = "";
    for (let i = 0; i <= n; i++) d += `${i ? "L" : "M"}${(pad.l + i).toFixed(1)} ${sy(norm(ys[i])).toFixed(1)}`;
    const yAt = (e: number) => sy(norm(ys[Math.min(n, Math.max(0, Math.round((e / eMax) * n)))]));
    return { d, yAt, area: `${d}L${w - pad.r} ${H - pad.b}L${pad.l} ${H - pad.b}Z` };
  });

  // One label per element (its strongest line), stacked up to two rows when labels collide.
  const labels = $derived.by(() => {
    const best = new Map<string, XLine>();
    for (const l of lines) if (l.i >= top * minShare && (best.get(l.sym)?.i ?? 0) < l.i) best.set(l.sym, l);
    const placed: { x: number; y: number; t: string }[] = [];
    for (const l of [...best.values()].sort((a, b) => b.i - a.i)) {
      const x = sx(l.e);
      let y = Math.max(pad.t - 6, plot.yAt(l.e) - 8);
      for (let row = 0; row < 3 && placed.some((p) => Math.abs(p.x - x) < 46 && Math.abs(p.y - y) < 12); row++) y -= 13;
      if (y < 10) continue;
      placed.push({ x, y, t: `${l.sym} ${l.name}` });
    }
    return placed;
  });

  const pick = $derived(picked ? lines.find((l) => l.sym === picked!.sym && l.name === picked!.name) : undefined);
  const pickEdge = $derived.by(() => {
    if (!pick) return null;
    const el = BY_SYM[pick.sym];
    if (pick.name[0] === "K") return { e: el.k, t: text.edgeK };
    return pick.name === "Lα" ? { e: el.l3!, t: text.edgeL3 } : { e: el.l2!, t: text.edgeL2 };
  });

  $effect(() => {
    if (!host) return;
    return onTap(host, (ev) => {
      const r = host!.getBoundingClientRect();
      const e = ((ev.clientX - r.left - pad.l) / (w - pad.l - pad.r)) * eMax;
      let best: XLine | null = null;
      for (const l of lines)
        if (l.i >= top * 1e-4 && Math.abs(l.e - e) < eMax * 0.03 && (!best || Math.abs(l.e - e) < Math.abs(best.e - e))) best = l;
      picked = best ? { sym: best.sym, name: best.name } : null;
    });
  });

  const clash = $derived(overlaps(lines, det).slice(0, 3));
  const xt = $derived(ticks(0, eMax, Math.max(3, Math.floor(w / 80))));
  const fill = (v: number, lo: number, hi: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const keV = (e: number) => e.toFixed(3);

  function toggle(sym: string) {
    const next = { ...sample };
    if (sym in next) delete next[sym];
    else next[sym] = 10;
    sample = next;
  }
  const isPreset = (p: (typeof PRESETS)[number]) =>
    Object.keys(p.sample).length === Object.keys(sample).length &&
    Object.entries(p.sample).every(([k, v]) => sample[k] === v);

  // Moseley plot: √E(Kα) against Z.
  const MH = 150;
  const mpad = { l: 30, r: 12, t: 12, b: 24 };
  const Z0 = 12;
  const Z1 = 85;
  const mx = (z: number) => mpad.l + ((z - Z0) / (Z1 - Z0)) * (w - mpad.l - mpad.r);
  const my = (v: number) => MH - mpad.b - (v / 9.5) * (MH - mpad.t - mpad.b);
  // Label selected points left to right, skipping ones that would sit on a neighbour's label.
  const mlabels = $derived.by(() => {
    const out: { x: number; y: number; t: string }[] = [];
    for (const el of XRF_ELEMENTS.filter((e) => e.sym in sample)) {
      const x = mx(el.z);
      if (out.length && x - out[out.length - 1].x < 20) continue;
      out.push({ x, y: my(Math.sqrt(el.ka)) - 8, t: el.sym });
    }
    return out;
  });
  const law = $derived(`M${mx(Z0)} ${my(Math.sqrt(moseleyKa(Z0)))}L${mx(Z1)} ${my(Math.sqrt(moseleyKa(Z1)))}`);
</script>

<WidgetFrame title={text.title} hint={text.hint}>
  <div class="xrf">
    <div class="presets">
      <span class="lbl">{text.sample}</span>
      <div class="chips">
        {#each PRESETS as p (p.key)}
          <button type="button" class="pchip" aria-pressed={isPreset(p)} onclick={() => ((sample = { ...p.sample }), (picked = null))}>
            {text[p.key]}
          </button>
        {/each}
      </div>
    </div>

    <div class="plot" bind:this={host}>
      <svg width={w} height={H} role="img" aria-label={text.title}>
        {#if lines.length}
          <path class="area" d={plot.area} />
          <path class="spec" d={plot.d} />
          {#if pick}
            <line class="pick" x1={sx(pick.e)} x2={sx(pick.e)} y1={pad.t - 4} y2={H - pad.b} />
          {/if}
          {#if pickEdge && pickEdge.e < eMax}
            <line class="edge" x1={sx(pickEdge.e)} x2={sx(pickEdge.e)} y1={pad.t} y2={H - pad.b} />
          {/if}
          {#each labels as l (l.t)}
            <text class="peak" x={l.x} y={l.y} text-anchor="middle">{l.t}</text>
          {/each}
        {/if}
        <line class="axis" x1={pad.l} x2={w - pad.r} y1={H - pad.b} y2={H - pad.b} />
        {#each xt as t (t)}
          <text class="tick" x={sx(t)} y={H - 8} text-anchor="middle">{t}</text>
        {/each}
        <text class="tick" x={w - pad.r} y={H - pad.b - 6} text-anchor="end">{text.energy}</text>
      </svg>
      {#if !Object.keys(sample).length}
        <p class="empty">{text.noSample}</p>
      {:else if !lines.length}
        <p class="empty">{text.noLines}</p>
      {/if}
      {#if pick}
        <div class="readout">
          <span class="big">{pick.sym} {pick.name}</span>
          <span>{keV(pick.e)} keV</span>
          {#if pick.name === "Kα"}
            <span>{text.predicted}: {keV(moseleyKa(pick.z))} keV ({(((moseleyKa(pick.z) - pick.e) / pick.e) * 100).toFixed(1)}%)</span>
          {/if}
          {#if pickEdge}<span>{pickEdge.t}: {keV(pickEdge.e)} keV</span>{/if}
        </div>
      {/if}
    </div>

    {#if clash.length}
      <div class="clash">
        <span class="lbl">{text.overlap}</span>
        {#each clash as [a, b] (`${a.sym}${a.name}${b.sym}${b.name}`)}
          <span>{a.sym} {a.name} {keV(a.e)} · {b.sym} {b.name} {keV(b.e)} <em>Δ {Math.round((b.e - a.e) * 1000)} eV</em></span>
        {/each}
      </div>
    {/if}

    <div class="controls">
      <div class="ctl">
        <label class="slider">
          <span class="lbl">{text.voltage}: {kv} kV</span>
          <input type="range" min="5" max="50" step="1" bind:value={kv} style="--fill: {fill(kv, 5, 50)}" />
        </label>
        <span class="small">{text.voltageNote}</span>
      </div>
      <div class="ctl">
        <span class="lbl">{text.detector}</span>
        <div class="seg" role="group" aria-label={text.detector}>
          {#each DETECTORS as d (d.id)}
            <button type="button" aria-pressed={det.id === d.id} onclick={() => (det = d)}>{text[DET_LABEL[d.id]]}</button>
          {/each}
        </div>
        <span class="small">{text.fwhmAt}: {Math.round(det.fwhm59 * 1000)} eV</span>
      </div>
      <div class="ctl">
        <span class="lbl">{text.scale}</span>
        <div class="seg" role="group" aria-label={text.scale}>
          <button type="button" aria-pressed={!log} onclick={() => (log = false)}>{text.linear}</button>
          <button type="button" aria-pressed={log} onclick={() => (log = true)}>{text.log}</button>
        </div>
      </div>
    </div>

    <div class="presets">
      <span class="lbl">{text.elements}</span>
      <div class="chips">
        {#each XRF_ELEMENTS as el (el.sym)}
          <button type="button" class="echip" aria-pressed={el.sym in sample} onclick={() => toggle(el.sym)}>
            <small>{el.z}</small>{el.sym}
          </button>
        {/each}
      </div>
    </div>

    <div class="moseley">
      <span class="lbl">{text.moseley}</span>
      <svg width={w} height={MH} role="img" aria-label={text.moseley}>
        {#each [2, 4, 6, 8] as v (v)}
          <line class="grid" x1={mpad.l} x2={w - mpad.r} y1={my(v)} y2={my(v)} />
          <text class="tick" x={mpad.l - 6} y={my(v) + 3} text-anchor="end">{v}</text>
        {/each}
        {#each [20, 40, 60, 80] as z (z)}
          <text class="tick" x={mx(z)} y={MH - 8} text-anchor="middle">Z = {z}</text>
        {/each}
        <path class="law" d={law} />
        {#each XRF_ELEMENTS as el (el.sym)}
          <circle class="pt" class:on={el.sym in sample} cx={mx(el.z)} cy={my(Math.sqrt(el.ka))} r={el.sym in sample ? 4 : 2.6} />
        {/each}
        {#each mlabels as l (l.t)}
          <text class="ptl" x={l.x} y={l.y} text-anchor="middle">{l.t}</text>
        {/each}
        <text class="tick" x={mpad.l + 4} y={mpad.t + 4}>√E(Kα) / √keV</text>
      </svg>
      <span class="small">{text.moseleyNote}</span>
    </div>
  </div>
</WidgetFrame>

<style>
  .xrf {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .plot {
    position: relative;
    min-width: 0;
    background: var(--plot-bg);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-md);
    overflow: hidden;
    touch-action: pan-y;
  }
  svg {
    display: block;
  }
  .area {
    fill: var(--accent-a10);
  }
  .spec {
    fill: none;
    stroke: var(--plot-line);
    stroke-width: 1.6;
    stroke-linejoin: round;
  }
  .axis {
    stroke: var(--plot-axis);
  }
  .grid {
    stroke: var(--plot-grid);
  }
  .tick {
    font-family: var(--font-ui);
    font-size: 10px;
    fill: var(--plot-axis);
  }
  .peak {
    font-family: var(--font-ui);
    font-size: 10px;
    font-weight: 600;
    fill: var(--text-strong);
    paint-order: stroke;
    stroke: var(--plot-bg);
    stroke-width: 3px;
    pointer-events: none;
  }
  .pick {
    stroke: var(--cat-notebook);
    stroke-width: 1.5;
  }
  .edge {
    stroke: var(--cat-notebook);
    stroke-dasharray: 3 4;
    opacity: 0.7;
  }
  .empty {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    padding: 24px;
    font-family: var(--font-ui);
    font-size: var(--fs-sm);
    color: var(--text-dim-2);
    text-align: center;
  }
  .readout {
    position: absolute;
    top: 8px;
    right: 10px;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    padding: 6px 8px;
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    color: var(--text-dim-1);
    background: color-mix(in srgb, var(--plot-bg) 85%, transparent);
    border-radius: var(--radius-sm);
    pointer-events: none;
  }
  .big {
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--cat-notebook);
  }
  .clash {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px 14px;
    padding: 8px 12px;
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    color: var(--text-dim-1);
    border: 1px dashed var(--st-paused);
    border-radius: var(--radius-md);
  }
  .clash em {
    font-style: normal;
    color: var(--st-paused);
  }
  .controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
  @container (min-width: 620px) {
    .controls {
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.4fr) minmax(0, 0.8fr);
    }
  }
  .ctl,
  .presets,
  .moseley {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .lbl {
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    font-weight: 600;
    color: var(--text-dim-2);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .slider {
    display: flex;
    flex-direction: column;
  }
  .small {
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    color: var(--text-dim-3);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .pchip {
    min-height: 36px;
    padding: 4px 12px;
    font-size: var(--fs-sm);
    color: var(--text-dim-1);
    background: var(--bg-deep);
    border: 1px solid var(--line-2);
    border-radius: 999px;
    cursor: pointer;
    transition: border-color var(--t-fast), color var(--t-fast);
  }
  .pchip:hover,
  .echip:hover {
    color: var(--text-strong);
    border-color: var(--cat-notebook);
  }
  .pchip[aria-pressed="true"] {
    color: var(--text-strong);
    border-color: var(--accent);
    background: var(--accent-a10);
  }
  .echip {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 40px;
    min-height: 40px;
    padding: 2px 6px;
    font-family: var(--font-ui);
    font-size: var(--fs-sm);
    font-weight: 700;
    line-height: 1.1;
    color: var(--text-dim-1);
    background: var(--bg-deep);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: border-color var(--t-fast), color var(--t-fast);
  }
  .echip small {
    font-size: 9px;
    font-weight: 400;
    color: var(--text-dim-3);
  }
  .echip[aria-pressed="true"] {
    color: var(--accent-ink);
    background: var(--cat-notebook);
    border-color: var(--cat-notebook);
  }
  .echip[aria-pressed="true"] small {
    color: var(--accent-ink);
  }
  .moseley svg {
    background: var(--plot-bg);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-md);
  }
  .law {
    stroke: var(--cat-notebook);
    stroke-width: 1.2;
    stroke-dasharray: 4 4;
  }
  .pt {
    fill: var(--line-3);
  }
  .pt.on {
    fill: var(--plot-line);
  }
  .ptl {
    font-family: var(--font-ui);
    font-size: 10px;
    font-weight: 600;
    fill: var(--text-strong);
  }
</style>
