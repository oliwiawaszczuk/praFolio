<script lang="ts">
  import WidgetFrame from "../WidgetFrame.svelte";
  import Icon from "../../ui/Icon.svelte";
  import { blur, edges, fromPixels, phantom, S, threshold, type Img } from "./pipeline";
  import pigeonUrl from "./pigeon.png?url";
  import { observeWidth } from "../plot";

  // `photo`: offer the pigeon photo as a source (praIMG works on photos, the rest on scans).
  let { text, photo: withPhoto = false }: { text: Record<string, string>; locale: "pl" | "en"; photo?: boolean } = $props();

  type NodeId = "load" | "blur" | "threshold" | "edges" | "view";
  const ORDER: NodeId[] = ["load", "blur", "threshold", "edges", "view"];
  const NODE_W = 150;
  // svelte-ignore state_referenced_locally
  const NODE_H = withPhoto ? 292 : 262;

  type Source = "photo" | "scan";
  // svelte-ignore state_referenced_locally
  let source = $state<Source>(withPhoto ? "photo" : "scan");
  // Raw pixels are big and never change after loading: no deep proxy.
  let photo = $state.raw<Uint8ClampedArray | null>(null);
  // svelte-ignore state_referenced_locally
  let noise = $state(withPhoto ? 0.04 : 0.12);
  let sigma = $state(1.2);
  let level = $state(0.55);
  let bypass = $state<Record<NodeId, boolean>>({ load: false, blur: false, threshold: true, edges: false, view: false });
  let pos = $state<Record<NodeId, { x: number; y: number }>>(layout(700));
  let dragging = $state<NodeId | null>(null);

  let board: HTMLDivElement | undefined = $state();
  let bw = $state(700);
  let userMoved = false;

  function layout(width: number): Record<NodeId, { x: number; y: number }> {
    const cols = Math.max(2, Math.min(5, Math.floor((width - 16) / (NODE_W + 24))));
    const gapX = cols > 1 ? (width - 16 - NODE_W) / (cols - 1) : 0;
    const out = {} as Record<NodeId, { x: number; y: number }>;
    ORDER.forEach((id, i) => {
      const row = Math.floor(i / cols);
      // Snake rows so wires stay short when wrapping.
      const col = row % 2 === 0 ? i % cols : cols - 1 - (i % cols);
      out[id] = { x: 8 + col * gapX, y: 12 + row * (NODE_H + 28) + (i % 2) * 14 };
    });
    return out;
  }

  $effect(() => {
    if (!board) return;
    return observeWidth(board, (w) => {
      bw = w;
      if (!userMoved) pos = layout(w);
    });
  });

  $effect(() => {
    if (!withPhoto) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = S;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, S, S);
      photo = ctx.getImageData(0, 0, S, S).data;
    };
    img.src = pigeonUrl;
  });

  // Wire animation runs only while the board is on screen.
  let visible = $state(false);
  $effect(() => {
    if (!board) return;
    const io = new IntersectionObserver((e) => (visible = e[0].isIntersecting));
    io.observe(board);
    return () => io.disconnect();
  });

  const boardH = $derived(Math.max(...ORDER.map((id) => pos[id].y)) + NODE_H + 16);

  const outputs = $derived.by(() => {
    const out = {} as Record<NodeId, Img>;
    out.load = source === "photo" && photo ? fromPixels(photo, noise) : phantom(noise);
    out.blur = bypass.blur ? out.load : blur(out.load, sigma);
    out.threshold = bypass.threshold ? out.blur : threshold(out.blur, level);
    out.edges = bypass.edges ? out.threshold : edges(out.threshold);
    out.view = out.edges;
    return out;
  });

  function draw(canvas: HTMLCanvasElement, img: Img) {
    const ctx = canvas.getContext("2d")!;
    const data = ctx.createImageData(S, S);
    for (let i = 0; i < S * S; i++) {
      const v = Math.max(0, Math.min(255, img[i] * 255));
      data.data[i * 4] = v;
      data.data[i * 4 + 1] = v * 0.93 + 8;
      data.data[i * 4 + 2] = v * 0.8 + 10;
      data.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
  }

  // Svelte action: repaint the thumbnail whenever its image changes.
  function thumb(canvas: HTMLCanvasElement, img: Img) {
    draw(canvas, img);
    return { update: (next: Img) => draw(canvas, next) };
  }

  let grab = { dx: 0, dy: 0 };
  function startDrag(e: PointerEvent, id: NodeId) {
    if ((e.target as HTMLElement).closest("button")) return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    dragging = id;
    const r = board!.getBoundingClientRect();
    grab = { dx: e.clientX - r.left - pos[id].x, dy: e.clientY - r.top - pos[id].y };
  }
  function moveDrag(e: PointerEvent) {
    if (!dragging || !board) return;
    const r = board.getBoundingClientRect();
    const x = Math.min(bw - NODE_W - 4, Math.max(4, e.clientX - r.left - grab.dx));
    const y = Math.max(4, e.clientY - r.top - grab.dy);
    pos[dragging] = { x, y };
    userMoved = true;
  }
  const endDrag = () => (dragging = null);
  function resetLayout() {
    userMoved = false;
    pos = layout(bw);
  }

  const wires = $derived(
    ORDER.slice(0, -1).map((id, i) => {
      const a = pos[id];
      const b = pos[ORDER[i + 1]];
      const x1 = a.x + NODE_W;
      const y1 = a.y + 22;
      const x2 = b.x;
      const y2 = b.y + 22;
      const c = Math.max(40, Math.abs(x2 - x1) / 2);
      return `M${x1} ${y1} C${x1 + c} ${y1} ${x2 - c} ${y2} ${x2} ${y2}`;
    }),
  );
  const titles: Record<NodeId, string> = $derived({
    load: text.load,
    blur: text.blur,
    threshold: text.threshold,
    edges: text.edges,
    view: text.view,
  });
  const fill = (v: number, lo: number, hi: number) => `${((v - lo) / (hi - lo)) * 100}%`;
</script>

<WidgetFrame title={text.title} hint={text.hint}>
  <div class="toolbar">
    <button type="button" class="btn" onclick={resetLayout}><Icon name="refresh" size={16} />{text.reset}</button>
  </div>
  <div class="board" class:paused={!visible} bind:this={board} style="height: {boardH}px">
    <svg class="wires" width={bw} height={boardH} aria-hidden="true">
      {#each wires as d, i (i)}
        <path {d} class="wire-bg" />
        <path {d} class="wire" class:off={bypass[ORDER[i + 1]]} />
      {/each}
    </svg>
    {#each ORDER as id (id)}
      <div
        class="node"
        class:dragging={dragging === id}
        class:bypassed={bypass[id]}
        style="transform: translate({pos[id].x}px, {pos[id].y}px); width: {NODE_W}px"
      >
        <div
          class="head"
          role="button"
          tabindex="-1"
          aria-label={titles[id]}
          onpointerdown={(e) => startDrag(e, id)}
          onpointermove={moveDrag}
          onpointerup={endDrag}
          onpointercancel={endDrag}
        >
          <span class="port in" class:hidden={id === "load"}></span>
          <Icon name="grid" size={13} />
          <span class="title">{titles[id]}</span>
          <span class="port out" class:hidden={id === "view"}></span>
        </div>
        <canvas width={S} height={S} use:thumb={outputs[id]}></canvas>
        <div class="params">
          {#if id === "load"}
            {#if withPhoto}
              <div class="source" role="group" aria-label={text.source}>
                <button type="button" aria-pressed={source === "photo"} onclick={() => (source = "photo")}>{text.photo}</button>
                <button type="button" aria-pressed={source === "scan"} onclick={() => (source = "scan")}>{text.scan}</button>
              </div>
            {/if}
            <label>
              <span>{text.noise} {noise.toFixed(2)}</span>
              <input type="range" min="0" max="0.4" step="0.01" bind:value={noise} style="--fill: {fill(noise, 0, 0.4)}" />
            </label>
          {:else if id === "blur"}
            <label>
              <span>{text.sigma} {sigma.toFixed(1)}</span>
              <input type="range" min="0" max="4" step="0.1" bind:value={sigma} disabled={bypass.blur} style="--fill: {fill(sigma, 0, 4)}" />
            </label>
          {:else if id === "threshold"}
            <label>
              <span>{text.level} {level.toFixed(2)}</span>
              <input type="range" min="0.05" max="0.95" step="0.01" bind:value={level} disabled={bypass.threshold} style="--fill: {fill(level, 0.05, 0.95)}" />
            </label>
          {/if}
          {#if id === "blur" || id === "threshold" || id === "edges"}
            <button type="button" class="bypass" aria-pressed={bypass[id]} onclick={() => (bypass[id] = !bypass[id])}>
              {text.bypass}
            </button>
          {/if}
        </div>
      </div>
    {/each}
  </div>
</WidgetFrame>

<style>
  .toolbar {
    display: flex;
    justify-content: flex-end;
  }
  .board {
    position: relative;
    background:
      radial-gradient(var(--line-2) 1px, transparent 1px) 0 0 / 18px 18px,
      var(--plot-bg);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-md);
    overflow: hidden;
    transition: height 0.3s var(--ease);
  }
  .wires {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .wire-bg {
    fill: none;
    stroke: var(--bg-deepest);
    stroke-width: 6;
  }
  .wire {
    fill: none;
    stroke: var(--cat-tools);
    stroke-width: 2;
    stroke-dasharray: 6 5;
    animation: flow 1.2s linear infinite;
  }
  .paused .wire {
    animation-play-state: paused;
  }
  .wire.off {
    stroke: var(--text-dim-3);
  }
  @keyframes flow {
    to {
      stroke-dashoffset: -22;
    }
  }
  .node {
    position: absolute;
    top: 0;
    left: 0;
    display: flex;
    flex-direction: column;
    background: var(--bg-panel-2);
    border: 1px solid var(--line-3);
    border-radius: var(--radius-md);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
    transition:
      box-shadow var(--t-fast),
      border-color var(--t-fast),
      opacity var(--t-fast);
  }
  .node.dragging {
    z-index: 5;
    border-color: var(--cat-tools);
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.5);
  }
  .node.bypassed {
    opacity: 0.6;
  }
  .head {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    padding: 6px 12px;
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    font-weight: 600;
    color: var(--text-strong);
    background: color-mix(in srgb, var(--cat-tools) 18%, transparent);
    border-bottom: 1px solid var(--line-2);
    border-radius: var(--radius-md) var(--radius-md) 0 0;
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  .head:active {
    cursor: grabbing;
  }
  .head :global(svg) {
    color: var(--cat-tools);
    flex: none;
  }
  .title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .port {
    position: absolute;
    top: 50%;
    width: 10px;
    height: 10px;
    margin-top: -5px;
    border-radius: 50%;
    background: var(--bg-deepest);
    border: 2px solid var(--cat-tools);
  }
  .port.in {
    left: -6px;
  }
  .port.out {
    right: -6px;
  }
  .port.hidden {
    display: none;
  }
  canvas {
    width: calc(100% - 16px);
    margin: 8px 8px 0;
    aspect-ratio: 1;
    border-radius: 6px;
    image-rendering: pixelated;
  }
  .params {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px 8px 8px;
    font-family: var(--font-ui);
    font-size: 0.66rem;
    color: var(--text-dim-1);
  }
  .params label {
    display: flex;
    flex-direction: column;
  }
  .bypass {
    align-self: flex-start;
  }
  .source {
    display: flex;
    gap: 4px;
  }
  .source button,
  .bypass {
    min-height: 26px;
    padding: 2px 10px;
    font-family: var(--font-ui);
    font-size: 0.66rem;
    color: var(--text-dim-1);
    background: var(--bg-deepest);
    border: 1px solid var(--line-2);
    border-radius: 999px;
    cursor: pointer;
  }
  .source button[aria-pressed="true"],
  .bypass[aria-pressed="true"] {
    color: var(--accent-ink);
    background: var(--accent);
    border-color: var(--accent);
  }
</style>
