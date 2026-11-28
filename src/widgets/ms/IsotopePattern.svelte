<script lang="ts">
  import WidgetFrame from "../WidgetFrame.svelte";
  import { averageMass, clusters, ionize, isotopePattern, monoisotopic, parseFormula, type Ion } from "./isotopes";
  import { observeWidth, ticks } from "../plot";

  let { text, locale }: { text: Record<string, string>; locale: "pl" | "en" } = $props();

  const PRESETS = [
    { f: "C8H11NO2", pl: "dopamina", en: "dopamine" },
    { f: "C6H12O6", pl: "glukoza", en: "glucose" },
    { f: "C8H10N4O2", pl: "kofeina", en: "caffeine" },
    { f: "CH2Cl2", pl: "dichlorometan", en: "dichloromethane" },
    { f: "C6H5Br", pl: "bromobenzen", en: "bromobenzene" },
    { f: "C42H82NO8P", pl: "fosfatydylocholina 34:1", en: "phosphatidylcholine 34:1" },
  ];
  const IONS: Ion[] = ["M", "M+H", "M+Na", "M-H"];
  const RES = [1000, 10000, 100000];

  let input = $state("C8H11NO2");
  let ion = $state<Ion>("M+H");
  let res = $state(10000);

  let host: HTMLDivElement | undefined = $state();
  let w = $state(600);
  $effect(() => {
    if (!host) return;
    return observeWidth(host, (v) => (w = Math.max(260, v)));
  });

  const formula = $derived(parseFormula(input));
  const peaks = $derived(formula ? ionize(isotopePattern(formula), ion) : []);
  const groups = $derived(clusters(peaks).filter((c) => c.p > 1e-4));
  const maxP = $derived(Math.max(...groups.map((g) => g.p), 1e-12));
  const ionLabel = (i: Ion) => (i === "M" ? "M" : `[${i}]${i === "M-H" ? "⁻" : "⁺"}`);
  const sub = (f: string) => f.replace(/\d+/g, (d) => [...d].map((c) => "₀₁₂₃₄₅₆₇₈₉"[Number(c)]).join(""));

  const H = 230;
  const pad = { l: 40, r: 12, t: 14, b: 26 };
  const plot = $derived.by(() => {
    if (!groups.length) return null;
    const lo = groups[0].mass - 0.8;
    const hi = groups[groups.length - 1].mass + 0.8;
    const sx = (m: number) => pad.l + ((m - lo) / (hi - lo)) * (w - pad.l - pad.r);
    const sy = (v: number) => H - pad.b - v * (H - pad.t - pad.b);
    // Profile: Gaussians with FWHM = m / R over the fine structure.
    const n = Math.round(w - pad.l - pad.r);
    const ys = new Float32Array(n + 1);
    for (const p of peaks) {
      if (p.mass < lo || p.mass > hi) continue;
      const sigma = p.mass / res / 2.3548;
      const i0 = Math.max(0, Math.floor(((p.mass - 5 * sigma - lo) / (hi - lo)) * n));
      const i1 = Math.min(n, Math.ceil(((p.mass + 5 * sigma - lo) / (hi - lo)) * n));
      for (let i = i0; i <= i1; i++) {
        const m = lo + ((hi - lo) * i) / n;
        ys[i] += p.p * Math.exp(-((m - p.mass) ** 2) / (2 * sigma * sigma));
      }
    }
    const ymax = Math.max(...ys, 1e-12);
    let d = "";
    for (let i = 0; i <= n; i++) d += `${i ? "L" : "M"}${(pad.l + i).toFixed(1)} ${sy(ys[i] / ymax).toFixed(1)}`;
    return { sx, sy, d, xt: ticks(lo, hi, Math.max(3, Math.floor(w / 100))) };
  });
</script>

<WidgetFrame title={text.title} hint={text.hint}>
  <div class="iso">
    <div class="inputs">
      <label class="field">
        <span class="lbl">{text.formula}</span>
        <input class:bad={!formula} type="text" bind:value={input} spellcheck="false" autocomplete="off" autocapitalize="off" />
      </label>
      <div class="ctl">
        <span class="lbl">{text.ion}</span>
        <div class="seg" role="group" aria-label={text.ion}>
          {#each IONS as i (i)}
            <button type="button" aria-pressed={ion === i} onclick={() => (ion = i)}>{ionLabel(i)}</button>
          {/each}
        </div>
      </div>
      <div class="ctl">
        <span class="lbl">{text.resolution}</span>
        <div class="seg" role="group" aria-label={text.resolution}>
          {#each RES as r (r)}
            <button type="button" aria-pressed={res === r} onclick={() => (res = r)}>R {r.toLocaleString(locale)}</button>
          {/each}
        </div>
      </div>
    </div>

    <div class="chips">
      <span class="lbl">{text.presets}</span>
      {#each PRESETS as p (p.f)}
        <button type="button" class="pchip" aria-pressed={input === p.f} onclick={() => (input = p.f)}>
          <b>{sub(p.f)}</b>{p[locale]}
        </button>
      {/each}
    </div>

    <div class="plot" bind:this={host}>
      {#if plot && formula}
        <svg width={w} height={H} role="img" aria-label={text.title}>
          {#each [0.25, 0.5, 0.75, 1] as t (t)}
            <line class="grid" x1={pad.l} x2={w - pad.r} y1={plot.sy(t)} y2={plot.sy(t)} />
            <text class="tick" x={pad.l - 6} y={plot.sy(t) + 3} text-anchor="end">{t * 100}%</text>
          {/each}
          {#each plot.xt as t (t)}
            <text class="tick" x={plot.sx(t)} y={H - 8} text-anchor="middle">{t}</text>
          {/each}
          <path class="profile" d={plot.d} />
          {#each groups as g (g.nominal)}
            <line class="stick" x1={plot.sx(g.mass)} x2={plot.sx(g.mass)} y1={plot.sy(0)} y2={plot.sy(g.p / maxP)} />
          {/each}
        </svg>
      {:else}
        <p class="invalid">{text.invalid}</p>
      {/if}
    </div>

    {#if formula}
      <div class="stats">
        <div><span class="lbl">{text.mono}</span><b>{monoisotopic(formula).toFixed(5)}</b></div>
        <div><span class="lbl">{text.avg}</span><b>{averageMass(formula).toFixed(3)}</b></div>
      </div>
      <div class="table" role="table" aria-label={text.table}>
        {#each groups.slice(0, 8) as g (g.nominal)}
          <div class="trow" role="row">
            <span role="cell" class="tag">M{g.nominal ? `+${g.nominal}` : ""}</span>
            <span role="cell">{g.mass.toFixed(4)}</span>
            <span role="cell" class="bar"><i style="width: {(g.p / maxP) * 100}%"></i></span>
            <span role="cell" class="pct">{((g.p / maxP) * 100).toFixed(1)}%</span>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</WidgetFrame>

<style>
  .iso {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .inputs {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: flex-end;
  }
  .field,
  .ctl {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .field {
    flex: 1 1 200px;
  }
  .field input {
    min-height: 42px;
    padding: 6px 12px;
    font-family: var(--font-ui);
    font-size: 1.05rem;
    letter-spacing: 0.03em;
    color: var(--text-strong);
    background: var(--bg-deepest);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-md);
    outline: none;
    transition: border-color var(--t-fast);
  }
  .field input:focus {
    border-color: var(--accent-a40);
  }
  .field input.bad {
    border-color: var(--danger);
  }
  .lbl {
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    font-weight: 600;
    color: var(--text-dim-2);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .pchip {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    min-height: 40px;
    padding: 4px 10px;
    font-size: var(--fs-xs);
    line-height: 1.3;
    color: var(--text-dim-1);
    background: var(--bg-deep);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-sm);
    cursor: pointer;
  }
  .pchip b {
    font-family: var(--font-ui);
    color: var(--text-strong);
  }
  .pchip[aria-pressed="true"] {
    border-color: var(--accent);
    background: var(--accent-a10);
  }
  .plot {
    min-height: 230px;
    background: var(--plot-bg);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-md);
    overflow: hidden;
  }
  svg {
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
  .profile {
    fill: var(--accent-a10);
    stroke: var(--plot-line);
    stroke-width: 1.5;
  }
  .stick {
    stroke: var(--plot-line-2);
    stroke-width: 2;
    opacity: 0.8;
  }
  .invalid {
    padding: 24px;
    font-family: var(--font-ui);
    font-size: var(--fs-sm);
    color: var(--danger);
  }
  .stats {
    display: flex;
    flex-wrap: wrap;
    gap: 20px;
  }
  .stats div {
    display: flex;
    flex-direction: column;
  }
  .stats b {
    font-family: var(--font-ui);
    font-size: 1.15rem;
    color: var(--accent);
  }
  .table {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-family: var(--font-ui);
    font-size: var(--fs-sm);
  }
  .trow {
    display: grid;
    grid-template-columns: 52px 92px 1fr 60px;
    align-items: center;
    gap: 10px;
  }
  .tag {
    color: var(--text-dim-2);
  }
  .bar {
    height: 8px;
    background: var(--line-1);
    border-radius: 4px;
    overflow: hidden;
  }
  .bar i {
    display: block;
    height: 100%;
    background: var(--plot-line);
    border-radius: 4px;
    transition: width 0.3s var(--ease);
  }
  .pct {
    text-align: right;
    color: var(--text-dim-1);
  }
</style>
