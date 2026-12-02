<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "../ui/Icon.svelte";
  import type { IconName } from "../ui/icons";
  import { OSES, detectOs, fetchRelease, fmtSize, type Os, type Release } from "../lib/release";

  interface Labels {
    title: string;
    yours: string;
    all: string;
    macHint: string;
    os: Record<Os, string>;
  }
  let { repo, initial, labels }: { repo: string; initial: Release | null; labels: Labels } = $props();

  const ICON: Record<Os, IconName> = { macos: "apple", windows: "windows", linux: "linux" };

  // svelte-ignore state_referenced_locally
  let release = $state(initial);
  let mine = $state<Os | null>(null);

  const groups = $derived(
    release
      ? OSES.map((os) => ({ os, assets: release!.assets.filter((a) => a.os === os) })).filter((g) => g.assets.length)
      : [],
  );

  // The build holds a snapshot; one request per visit picks up releases published since the last deploy.
  onMount(() => {
    mine = detectOs(navigator.userAgent);
    fetchRelease(repo)
      .then((r) => {
        if (r) release = r;
      })
      .catch(() => {});
  });
</script>

{#if release}
  <section class="dl">
    <h2 class="dl-title mono">
      <Icon name="download" size={15} />
      {labels.title}
      <a class="ver" href={release.url} target="_blank" rel="noopener">{release.tag}</a>
      {#if release.date}<small>{release.date}</small>{/if}
    </h2>
    <div class="groups">
      {#each groups as g (g.os)}
        <div class="group" class:mine={g.os === mine}>
          <div class="os">
            <Icon name={ICON[g.os]} size={18} />
            <span>{labels.os[g.os]}</span>
            {#if g.os === mine}<small class="mono">{labels.yours}</small>{/if}
          </div>
          <div class="files">
            {#each g.assets as a (a.name)}
              <a class="file mono" href={a.url} title={a.name}>
                <Icon name="download" size={14} />
                <span class="kind">.{a.kind}</span>
                {#if a.arch}<span class="arch">{a.arch}</span>{/if}
                <span class="size">{fmtSize(a.size)}</span>
              </a>
            {/each}
          </div>
          {#if g.os === "macos"}<p class="hint">{labels.macHint}</p>{/if}
        </div>
      {/each}
    </div>
    <a class="all mono" href={`https://github.com/${repo}/releases`} target="_blank" rel="noopener">
      {labels.all}
      <Icon name="external" size={13} />
    </a>
  </section>
{/if}

<style>
  .dl {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .dl-title {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    font-size: var(--fs-xs);
    font-weight: 600;
    color: var(--text-dim-2);
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .dl-title :global(svg) {
    color: var(--accent);
  }
  .ver {
    padding: 1px 7px;
    color: var(--accent);
    text-transform: none;
    letter-spacing: 0;
    background: var(--accent-a10);
    border: 1px solid var(--accent-a25);
    border-radius: 999px;
  }
  .ver:hover {
    border-color: var(--accent-a70);
  }
  .dl-title small {
    font-weight: 400;
    letter-spacing: 0;
    color: var(--text-dim-3);
  }
  .groups {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .group {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px 12px;
    background: var(--bg-deep);
    border: 1px solid var(--line-2);
    border-radius: var(--radius-md);
    transition: border-color var(--t-fast);
  }
  .group.mine {
    border-color: var(--accent-a40);
    background: var(--accent-a10);
  }
  .os {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: var(--fs-md);
    color: var(--text-strong);
  }
  .os :global(svg) {
    color: var(--text-dim-1);
  }
  .mine .os :global(svg) {
    color: var(--accent);
  }
  .os small {
    margin-left: auto;
    font-size: var(--fs-xs);
    color: var(--accent);
  }
  .files {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .file {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 34px;
    padding: 4px 11px;
    font-size: var(--fs-xs);
    color: var(--text);
    background: var(--bg-deepest);
    border: 1px solid var(--line-2);
    border-radius: 999px;
    transition:
      color var(--t-fast),
      border-color var(--t-fast);
  }
  .file:hover {
    color: var(--accent);
    border-color: var(--accent-a40);
  }
  .mine .file {
    border-color: var(--accent-a25);
  }
  .kind {
    font-weight: 600;
  }
  .arch,
  .size {
    color: var(--text-dim-3);
  }
  .hint {
    font-size: var(--fs-xs);
    line-height: 1.45;
    color: var(--text-dim-2);
  }
  .all {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: var(--fs-xs);
    color: var(--text-dim-2);
  }
  .all:hover {
    color: var(--accent);
  }
</style>
