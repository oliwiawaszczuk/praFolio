<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "../ui/Icon.svelte";

  let { title, badge, hint, children }: { title: string; badge?: string; hint?: string; children: Snippet } = $props();
</script>

<section class="frame">
  <header>
    <span class="spark"><Icon name="sparkles" size={16} /></span>
    <h3>{title}</h3>
    {#if badge}<span class="badge">{badge}</span>{/if}
  </header>
  {#if hint}<p class="hint"><Icon name="hand" size={15} />{hint}</p>{/if}
  {@render children()}
</section>

<style>
  /* Raised card with an offset plate underneath, so the interactive part reads as separate from the prose. */
  .frame {
    --plate: 10px;
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin: 0 var(--plate) var(--plate) 0;
    padding: 16px;
    background: var(--bg-panel-2);
    border: 1px solid var(--accent-a40);
    border-radius: var(--radius-lg);
    box-shadow:
      var(--plate) var(--plate) 0 -1px var(--bg-deep),
      var(--plate) var(--plate) 0 0 var(--accent-a25),
      var(--shadow-lift);
    transition:
      transform 0.35s var(--ease),
      box-shadow 0.35s var(--ease),
      border-color 0.35s var(--ease);
  }
  .frame::before {
    content: "";
    position: absolute;
    top: -1px;
    left: 24px;
    right: 24px;
    height: 2px;
    border-radius: 2px;
    background: linear-gradient(90deg, transparent, var(--accent), transparent);
    pointer-events: none;
  }
  @media (hover: hover) {
    .frame:hover {
      transform: translate(-3px, -3px);
      border-color: var(--accent-a70);
      box-shadow:
        calc(var(--plate) + 3px) calc(var(--plate) + 3px) 0 -1px var(--bg-deep),
        calc(var(--plate) + 3px) calc(var(--plate) + 3px) 0 0 var(--accent-a40),
        var(--shadow-lift-hi);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .frame {
      transition: none;
    }
    .frame:hover {
      transform: none;
    }
  }
  header {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .spark {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    color: var(--accent-ink);
    background: var(--accent);
  }
  h3 {
    font-family: var(--font-ui);
    font-size: var(--fs-md);
    color: var(--text-strong);
  }
  .badge {
    margin-left: auto;
    padding: 2px 9px;
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    color: var(--text-dim-2);
    border: 1px dashed var(--line-3);
    border-radius: 999px;
  }
  .hint {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: var(--fs-sm);
    color: var(--text-dim-2);
  }
  .hint :global(svg) {
    flex: none;
    color: var(--accent);
  }
  @media (max-width: 560px) {
    .frame {
      --plate: 6px;
      padding: 12px;
      margin-left: -4px;
    }
  }
</style>
