<script lang="ts">
  import WidgetFrame from "../WidgetFrame.svelte";
  import Icon from "../../ui/Icon.svelte";
  import { lineshape, pascal, patternName, splittingTree, type Coupling } from "./multiplet";
  import { observeWidth, ticks } from "../plot";

  let { text, locale }: { text: Record<string, string>; locale: "pl" | "en" } = $props();

  const PRESETS = [
    { pl: "CH₃ etanolu", en: "ethanol CH₃", n1: 2, J1: 7.1, n2: 0, J2: 0, shift: 1.22 },
    { pl: "CH₂ etanolu", en: "ethanol CH₂", n1: 3, J1: 7.1, n2: 0, J2: 0, shift: 3.69 },
    { pl: "CH izopropylu", en: "isopropyl CH", n1: 6, J1: 6.9, n2: 0, J2: 0, shift: 2.9 },
    { pl: "dublet dubletów", en: "doublet of doublets", n1: 1, J1: 10.5, n2: 1, J2: 3.8, shift: 6.2 },
    { pl: "tryplet dubletów", en: "triplet of doublets", n1: 2, J1: 7.5, n2: 1, J2: 2.2, shift: 5.4 },
  ];
  const FIELDS = [60, 300, 600];

  let n1 = $state(2);
  let J1 = $state(7.1);
  let n2 = $state(0);
  let J2 = $state(3);
  let field = $state(300);
  let lw = $state(1.2);
  let shift = $state(1.22);

  let host: HTMLDivElement | undefined = $state();
  let w = $state(600);
  $effect(() => {
    if (!host) return;
    return observeWidth(host, (v) => (w = Math.max(260, v)));
  });

  const groups = $derived<Coupling[]>([
    { n: n1, J: J1 },
    { n: n2, J: J2 },
  ]);
  const tree = $derived(splittingTree(groups));
  const lines = $derived(tree[tree.length - 1]);
  const pattern = $derived(patternName(groups));
  // Multiplet width in Hz; the ppm window follows the field so the pattern always fills the plot,
  // while the ppm axis and readout show how much narrower it gets at higher fields.
  const spanHz = $derived(n1 * J1 + n2 * J2);
  const ppmHalf = $derived(Math.max(10, spanHz * 0.75 + 4 * lw) / field);
  const treeHalfHz = $derived(Math.max(10, spanHz * 0.75 + 4 * lw));

  const H = 240;
  const treeH = 96;
  const pad = { l: 12, r: 12, b: 26 };
  const sxHz = (hz: number) => pad.l + ((hz + treeHalfHz) / (2 * treeHalfHz)) * (w - pad.l - pad.r);

  const spec = $derived.by(() => {
    const n = Math.round(w - pad.l - pad.r);
    const ys: number[] = [];
    const halfHz = ppmHalf * field;
    for (let i = 0; i <= n; i++) ys.push(lineshape(lines, lw, -halfHz + (2 * halfHz * i) / n));
    const max = Math.max(...ys, 1e-9);
    const top = treeH + 14;
    const bottom = H - pad.b;
    let d = "";
    ys.forEach((y, i) => (d += `${i ? "L" : "M"}${(pad.l + i).toFixed(1)} ${(bottom - (y / max) * (bottom - top)).toFixed(1)}`));
    return d;
  });

  const levelY = (k: number) => 10 + (k / Math.max(1, tree.length - 1)) * (treeH - 14);
  const xt = $derived(ticks(shift - ppmHalf, shift + ppmHalf, Math.max(3, Math.floor(w / 120))));
  const tickDigits = $derived(xt.length > 1 && xt[1] - xt[0] < 0.05 ? 3 : 2);
  const sxPpm = (ppm: number) => pad.l + ((ppm - (shift - ppmHalf)) / (2 * ppmHalf)) * (w - pad.l - pad.r);

  function apply(p: (typeof PRESETS)[number]) {
    n1 = p.n1;
    J1 = p.J1;
    n2 = p.n2;
    J2 = p.J2 || 3;
    shift = p.shift;
  }
  const reset = () => apply(PRESETS[0]);
  const fill = (v: number, lo: number, hi: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const intensities = $derived(n2 === 0 ? pascal(n1).join(" : ") : null);
</script>

<WidgetFrame title={text.title} hint={text.hint}>
  <div class="nmr">
    <div class="plot" bind:this={host}>
      <svg width={w} height={H} role="img" aria-label={text.tree}>
        {#each tree as level, k (k)}
          {#if k > 0}
            {#each tree[k - 1] as parent (parent.hz)}
              {#each level.filter((c) => Math.abs(Math.abs(c.hz - parent.hz) - (k <= n1 ? J1 : J2) / 2) < 1e-6) as child (child.hz)}
                <line class="branch" x1={sxHz(parent.hz)} y1={levelY(k - 1)} x2={sxHz(child.hz)} y2={levelY(k)} />
              {/each}
            {/each}
          {/if}
          {#each level as node (node.hz)}
            <circle class="node" cx={sxHz(node.hz)} cy={levelY(k)} r="2.4" />
          {/each}
        {/each}
        {#each lines as l (l.hz)}
          <line class="drop" x1={sxHz(l.hz)} x2={sxHz(l.hz)} y1={levelY(tree.length - 1)} y2={H - pad.b} />
        {/each}
        <path class="spec" d={spec} />
        <line class="axis" x1={pad.l} x2={w - pad.r} y1={H - pad.b} y2={H - pad.b} />
        {#each xt as t (t)}
          <text class="tick" x={sxPpm(t)} y={H - 8} text-anchor="middle">{t.toFixed(tickDigits)}</text>
        {/each}
        <text class="unit" x={w - pad.r} y={H - pad.b - 6} text-anchor="end">δ / ppm</text>
      </svg>
      <div class="readout">
        <span class="big">{pattern}</span>
        <span>{lines.length} {text.lines} · {spanHz.toFixed(1)} Hz = {(spanHz / field).toFixed(4)} ppm</span>
        {#if intensities}<span>{intensities}</span>{/if}
      </div>
    </div>

    <div class="controls">
      <div class="ctl">
        <span class="lbl">{text.group1}</span>
        <div class="stepper">
          <button type="button" class="btn" aria-label="−" disabled={n1 <= 0} onclick={() => n1--}><Icon name="minus" size={16} /></button>
          <output>{n1}</output>
          <button type="button" class="btn" aria-label="+" disabled={n1 >= 6} onclick={() => n1++}><Icon name="plus" size={16} /></button>
        </div>
        <label class="slider">
          <span>{text.j}<sub>A</sub> = {J1.toFixed(1)} Hz</span>
          <input type="range" min="0" max="18" step="0.1" bind:value={J1} style="--fill: {fill(J1, 0, 18)}" />
        </label>
      </div>
      <div class="ctl">
        <span class="lbl">{text.group2}</span>
        <div class="stepper">
          <button type="button" class="btn" aria-label="−" disabled={n2 <= 0} onclick={() => n2--}><Icon name="minus" size={16} /></button>
          <output>{n2}</output>
          <button type="button" class="btn" aria-label="+" disabled={n2 >= 3} onclick={() => n2++}><Icon name="plus" size={16} /></button>
        </div>
        <label class="slider">
          <span>{text.j}<sub>B</sub> = {J2.toFixed(1)} Hz</span>
          <input type="range" min="0" max="18" step="0.1" bind:value={J2} disabled={n2 === 0} style="--fill: {fill(J2, 0, 18)}" />
        </label>
      </div>
      <div class="ctl">
        <span class="lbl">{text.field}</span>
        <div class="seg" role="group" aria-label={text.field}>
          {#each FIELDS as f (f)}
            <button type="button" aria-pressed={field === f} onclick={() => (field = f)}>{f} MHz</button>
          {/each}
        </div>
        <span class="small">{text.inPpm}: {(1 / field).toFixed(4)}</span>
      </div>
      <div class="ctl">
        <label class="slider">
          <span class="lbl">{text.width}: {lw.toFixed(1)} Hz</span>
          <input type="range" min="0.3" max="6" step="0.1" bind:value={lw} style="--fill: {fill(lw, 0.3, 6)}" />
        </label>
      </div>
    </div>

    <div class="presets">
      <span class="lbl">{text.presets}</span>
      <div class="chips">
        {#each PRESETS as p (p.en)}
          <button type="button" class="pchip" onclick={() => apply(p)}>{p[locale]}</button>
        {/each}
        <button type="button" class="btn ghost" onclick={reset}><Icon name="refresh" size={16} />{text.reset}</button>
      </div>
    </div>
  </div>
</WidgetFrame>

<style>
  .nmr {
    container-type: inline-size;
    display: grid;
    gap: 16px;
    grid-template-columns: minmax(0, 1fr);
  }
  @container (min-width: 720px) {
    .nmr {
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
    }
    .presets {
      grid-column: 1 / -1;
    }
  }
  .plot {
    position: relative;
    min-width: 0;
    background: var(--plot-bg);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-md);
    overflow: hidden;
  }
  svg {
    display: block;
  }
  .branch {
    stroke: var(--cat-notebook);
    stroke-width: 1.2;
    opacity: 0.7;
    transition: all 0.25s var(--ease);
  }
  .node {
    fill: var(--cat-notebook);
  }
  .drop {
    stroke: var(--line-2);
    stroke-dasharray: 2 3;
  }
  .spec {
    fill: none;
    stroke: var(--plot-line);
    stroke-width: 1.8;
    stroke-linejoin: round;
  }
  .axis {
    stroke: var(--plot-axis);
  }
  .tick,
  .unit {
    font-family: var(--font-ui);
    font-size: 10px;
    fill: var(--plot-axis);
  }
  .readout {
    position: absolute;
    top: 8px;
    right: 10px;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    color: var(--text-dim-2);
    pointer-events: none;
  }
  .big {
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--accent);
  }
  .controls {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }
  .ctl {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .lbl {
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    font-weight: 600;
    color: var(--text-dim-2);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .stepper {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .stepper output {
    min-width: 28px;
    text-align: center;
    font-family: var(--font-ui);
    font-size: 1.2rem;
    font-weight: 700;
    color: var(--text-strong);
  }
  .stepper .btn {
    width: 40px;
    padding: 0;
  }
  .slider {
    display: flex;
    flex-direction: column;
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    color: var(--text-dim-1);
  }
  .small {
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    color: var(--text-dim-3);
  }
  .presets {
    display: flex;
    flex-direction: column;
    gap: 6px;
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
  .pchip:hover {
    color: var(--text-strong);
    border-color: var(--cat-notebook);
  }
</style>
