<script lang="ts">
  import Icon from "../ui/Icon.svelte";

  type Item = { type: "image" | "video"; src: string; full: string; caption: string; w: number; h: number };
  let { items, labels }: { items: Item[]; labels: Record<string, string> } = $props();

  let open = $state<number | null>(null);
  let dialog: HTMLDialogElement | undefined = $state();

  function show(i: number) {
    open = i;
    dialog?.showModal();
  }
  function close() {
    dialog?.close();
    open = null;
  }
  const step = (d: number) => open !== null && (open = (open + d + items.length) % items.length);

  // Swipe between images on touch screens.
  let sx = 0;
  const down = (e: PointerEvent) => (sx = e.clientX);
  function up(e: PointerEvent) {
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
  }
</script>

<div class="grid">
  {#each items as it, i (it.full)}
    <button type="button" class="thumb" onclick={() => show(i)} aria-label="{labels.enlarge}: {it.caption}">
      {#if it.type === "image"}
        <img src={it.src} alt={it.caption} loading="lazy" width={it.w} height={it.h} />
      {:else}
        <video src={it.src} muted playsinline preload="metadata"></video>
        <span class="play"><Icon name="play" size={20} /></span>
      {/if}
      <span class="zoom"><Icon name="fullscreen" size={16} /></span>
    </button>
  {/each}
</div>

<dialog bind:this={dialog} onclose={() => (open = null)} onpointerdown={down} onpointerup={up}>
  {#if open !== null}
    {@const it = items[open]}
    <div class="lb">
      <div class="bar">
        <span class="count">{open + 1} / {items.length}</span>
        <button type="button" class="btn" onclick={close}><Icon name="close" size={16} />{labels.close}</button>
      </div>
      <figure>
        {#if it.type === "image"}
          <img src={it.full} alt={it.caption} />
        {:else}
          <video src={it.full} controls autoplay playsinline></video>
        {/if}
        {#if it.caption}<figcaption>{it.caption}</figcaption>{/if}
      </figure>
      {#if items.length > 1}
        <div class="nav">
          <button type="button" class="btn" onclick={() => step(-1)}><Icon name="arrowLeft" size={16} />{labels.prevImage}</button>
          <button type="button" class="btn" onclick={() => step(1)}>{labels.nextImage}<Icon name="arrowRight" size={16} /></button>
        </div>
      {/if}
    </div>
  {/if}
</dialog>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
    gap: 10px;
  }
  .thumb {
    position: relative;
    aspect-ratio: 4 / 3;
    padding: 0;
    overflow: hidden;
    background: var(--bg-deepest);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-md);
    cursor: zoom-in;
  }
  .thumb img,
  .thumb video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.5s var(--ease);
  }
  .thumb:hover img,
  .thumb:hover video {
    transform: scale(1.05);
  }
  .zoom,
  .play {
    position: absolute;
    display: grid;
    place-items: center;
    color: var(--text-strong);
    background: rgba(0, 0, 0, 0.55);
    border-radius: 50%;
  }
  .zoom {
    right: 8px;
    bottom: 8px;
    width: 30px;
    height: 30px;
  }
  .play {
    left: 50%;
    top: 50%;
    width: 46px;
    height: 46px;
    transform: translate(-50%, -50%);
  }
  dialog {
    width: 100vw;
    height: 100dvh;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: rgba(10, 10, 10, 0.94);
    color: var(--text);
  }
  dialog::backdrop {
    background: rgba(0, 0, 0, 0.7);
  }
  .lb {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom));
    gap: 10px;
  }
  .bar,
  .nav {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .count {
    font-family: var(--font-ui);
    font-size: var(--fs-sm);
    color: var(--text-dim-2);
  }
  figure {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
  figure img,
  figure video {
    max-width: 100%;
    max-height: calc(100% - 30px);
    object-fit: contain;
    border-radius: var(--radius-sm);
  }
  figcaption {
    font-size: var(--fs-sm);
    color: var(--text-dim-1);
    text-align: center;
  }
</style>
