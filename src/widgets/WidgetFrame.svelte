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
  .frame {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 16px;
    background: var(--bg-panel);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-lg);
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
      padding: 12px;
      margin-inline: -4px;
    }
  }
</style>
