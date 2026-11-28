<script lang="ts">
  import { tick } from "svelte";
  import { navigate } from "astro:transitions/client";
  import WidgetFrame from "../WidgetFrame.svelte";
  import Icon from "../../ui/Icon.svelte";
  import { pretty, repoOf, run, suggest, type FsDir, type Line, type Msgs } from "./shell";

  let { text, root }: { text: Record<string, string>; locale: "pl" | "en"; root: FsDir } = $props();

  interface Block {
    id: number;
    where: string;
    branch: string | null;
    cmd: string;
    out: Line[];
    code: number;
    time: string;
    ms: number;
  }
  interface Tab {
    id: number;
    cwd: string[];
    blocks: Block[];
  }

  // svelte-ignore state_referenced_locally
  const msgs: Msgs = { help: text.help, user: text.user, home: text.home, opening: text.opening };
  let seq = 0;

  function exec(tab: Tab, cmd: string, time: string): string | undefined {
    const t0 = performance.now();
    const res = run(root, tab.cwd, cmd, msgs);
    const block: Block = {
      id: ++seq,
      where: pretty(tab.cwd),
      branch: repoOf(root, tab.cwd) ? "main" : null,
      cmd,
      out: res.out,
      code: res.code,
      time,
      ms: Math.round(performance.now() - t0),
    };
    tab.blocks = res.clear ? [] : [...tab.blocks, block];
    tab.cwd = res.cwd;
    return res.open;
  }

  // Two tabs to start with, like a workspace left open: home, and the tools folder.
  function start(): Tab[] {
    const home: Tab = { id: 1, cwd: [], blocks: [] };
    exec(home, "ls", "");
    const tools = root.children.find((c) => c.kind === "dir" && c.name === text.projectsDir);
    const second: Tab = { id: 2, cwd: tools ? [text.projectsDir] : [], blocks: [] };
    const toolsDir = tools?.kind === "dir" ? tools.children.find((c) => c.name === text.dir_tools) : undefined;
    if (toolsDir) second.cwd = [text.projectsDir, toolsDir.name];
    exec(second, "ls", "");
    return [home, second];
  }

  let tabs = $state<Tab[]>(start());
  let active = $state(0);
  let input = $state("");
  let pane: HTMLDivElement | undefined = $state();
  let field: HTMLInputElement | undefined = $state();
  let nextTab = 3;

  const tab = $derived(tabs[Math.min(active, tabs.length - 1)]);
  const tips = $derived(suggest(root, tab.cwd));
  const branch = $derived(repoOf(root, tab.cwd) ? "main" : null);
  const last = $derived(tab.blocks.at(-1));
  const label = (t: Tab) => t.cwd.at(-1) ?? "~";
  const TAGS = ["var(--accent)", "var(--ansi-blue)", "var(--ansi-green)", "var(--ansi-teal)", "var(--cat-dev)"];

  const now = () => new Date().toTimeString().slice(0, 5);

  async function submit(cmd: string) {
    const line = cmd.trim();
    if (!line) return;
    const open = exec(tab, line, now());
    input = "";
    await tick();
    pane?.scrollTo({ top: pane.scrollHeight, behavior: "smooth" });
    if (open) setTimeout(() => navigate(open), 450);
  }

  function addTab() {
    tabs.push({ id: nextTab++, cwd: [], blocks: [] });
    active = tabs.length - 1;
    field?.focus();
  }
  function closeTab(i: number) {
    tabs.splice(i, 1);
    if (active >= tabs.length || active > i) active = Math.max(0, active - 1);
  }

  /** Command echo colouring as in praftCMD: program in accent, flags in teal. */
  function words(cmd: string): { t: string; tone: string }[] {
    return cmd.split(/(\s+|&&)/).filter(Boolean).reduce<{ out: { t: string; tone: string }[]; head: boolean }>(
      (acc, w) => {
        if (/^\s+$/.test(w)) acc.out.push({ t: w, tone: "" });
        else if (w === "&&") {
          acc.out.push({ t: w, tone: "dim" });
          acc.head = true;
        } else {
          acc.out.push({ t: w, tone: acc.head ? "cmd" : w.startsWith("-") ? "flag" : "" });
          acc.head = false;
        }
        return acc;
      },
      { out: [], head: true },
    ).out;
  }
</script>

<WidgetFrame title={text.title} hint={text.hint}>
  <div class="mac">
    <div class="titlebar">
      <span class="lights" aria-hidden="true"><i class="close"></i><i class="min"></i><i class="max"></i></span>
      <span class="ws"><span class="ws-dot"></span>{text.workspace}</span>
      <div class="strip" role="tablist">
        {#each tabs as t, i (t.id)}
          <div class="tab" class:active={i === active} style="--tag: {TAGS[(t.id - 1) % TAGS.length]}">
            <button type="button" class="pick" role="tab" aria-selected={i === active} onclick={() => (active = i)}>
              <Icon name="code" size={12} />
              <span class="tag"></span>
              <span class="label">{label(t)}</span>
            </button>
            {#if tabs.length > 1}
              <button type="button" class="x" aria-label={text.closeTab} title={text.closeTab} onclick={() => closeTab(i)}>
                <Icon name="close" size={11} />
              </button>
            {/if}
          </div>
        {/each}
        {#if tabs.length < 5}
          <button type="button" class="plus" aria-label={text.newTab} title={text.newTab} onclick={addTab}><Icon name="plus" size={15} /></button>
        {/if}
      </div>
    </div>

    <div class="body">
      <div class="pane" bind:this={pane}>
        {#each tab.blocks as b (b.id)}
          <article class="block" class:fail={b.code !== 0}>
            <header>
              <span class="where">{b.where}{#if b.branch}<span class="br">⎇ {b.branch}</span>{/if}</span>
              {#if b.time}<span class="time">{b.time}</span>{/if}
              <span class="st">{b.code === 0 ? "✓" : `✗ ${b.code}`} {b.ms} ms</span>
            </header>
            <div class="cmd">{#each words(b.cmd) as w, wi (wi)}<span class={w.tone}>{w.t}</span>{/each}</div>
            {#each b.out as line, li (li)}
              <div class="line">
                {#each line as seg, si (si)}{#if seg.go}<button type="button" class="seg {seg.tone ?? ''}" onclick={() => submit(seg.go!)}>{seg.t}</button>{:else}<span class={seg.tone ?? ""}>{seg.t}</span>{/if}{/each}
              </div>
            {/each}
          </article>
        {/each}
      </div>

      <form class="input" onsubmit={(e) => (e.preventDefault(), submit(input))}>
        <div class="meta">
          <span class="path">{pretty(tab.cwd)}</span>
          {#if branch}<span class="chip">⎇ {branch}</span>{/if}
          {#if last}<span class="last" class:fail={last.code !== 0}>{last.code === 0 ? "✓" : `✗ ${last.code}`} · {last.ms} ms</span>{/if}
        </div>
        <div class="row">
          <span class="caret">›</span>
          <input
            bind:this={field}
            bind:value={input}
            placeholder={text.placeholder}
            aria-label={text.placeholder}
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            enterkeyhint="go"
          />
          <button type="submit" class="go" aria-label={text.run} title={text.run}><Icon name="arrowRight" size={15} /></button>
        </div>
      </form>
    </div>
  </div>
  <div class="tips">
    <span>{text.suggestions}</span>
    {#each tips as c (c)}<button type="button" onclick={() => submit(c)}>{c}</button>{/each}
  </div>
</WidgetFrame>

<style>
  .mac {
    overflow: hidden;
    background: var(--bg-app);
    border: 1px solid var(--line-3);
    border-radius: 12px;
    box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
    font-family: var(--font-ui);
  }
  .titlebar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    min-width: 0;
  }
  .lights {
    display: flex;
    gap: 7px;
    padding: 0 6px 0 2px;
    flex: none;
  }
  .lights i {
    width: 12px;
    height: 12px;
    border-radius: 50%;
  }
  .lights .close {
    background: var(--mac-close);
  }
  .lights .min {
    background: var(--mac-min);
  }
  .lights .max {
    background: var(--mac-max);
  }
  .ws {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    flex: none;
    padding: 6px 12px;
    font-size: var(--fs-xs);
    font-weight: 600;
    color: var(--text-strong);
    background: var(--accent-a10);
    border: 1px solid var(--accent-a40);
    border-radius: 10px;
  }
  .ws-dot,
  .tag {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex: none;
  }
  .ws-dot {
    background: var(--accent);
    box-shadow: 0 0 7px var(--accent);
  }
  .strip {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tab {
    display: inline-flex;
    align-items: center;
    flex: none;
    max-width: 180px;
    font-size: var(--fs-xs);
    font-weight: 600;
    color: var(--text-dim-3);
    background: rgba(0, 0, 0, 0.2);
    border: 1px solid var(--line-1);
    border-radius: 10px;
    transition:
      background var(--t-fast),
      color var(--t-fast),
      border-color var(--t-fast);
  }
  .tab:hover:not(.active) {
    color: var(--text-dim-1);
    background: var(--hover);
  }
  .tab.active {
    color: var(--text-strong);
    background: var(--accent-a10);
    border-color: var(--accent-a25);
    box-shadow: 0 0 14px var(--accent-a10);
  }
  .pick {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    min-height: 30px;
    padding: 4px 6px 4px 10px;
    font: inherit;
    color: inherit;
    background: none;
    border: 0;
    cursor: pointer;
  }
  .tab.active .pick :global(svg) {
    color: var(--accent);
  }
  .tag {
    background: var(--tag);
    box-shadow: 0 0 7px var(--tag);
  }
  .label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .x,
  .plus,
  .go {
    display: grid;
    place-items: center;
    flex: none;
    color: var(--text-dim-2);
    background: none;
    border: 0;
    border-radius: 6px;
    cursor: pointer;
  }
  .x {
    width: 22px;
    height: 22px;
    margin-right: 4px;
  }
  .plus {
    width: 30px;
    height: 30px;
  }
  .x:hover,
  .plus:hover,
  .go:hover {
    color: var(--text-strong);
    background: var(--hover);
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0 8px 8px;
    padding: 8px;
    background: var(--bg-deep);
    border: 1px solid var(--accent-a25);
    border-radius: 10px;
  }
  .pane {
    display: flex;
    flex-direction: column;
    gap: 6px;
    height: clamp(260px, 46vh, 400px);
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }
  .block {
    flex: none;
    padding: 6px 10px 8px;
    font-size: var(--fs-sm);
    line-height: 1.55;
    color: var(--text);
    background: var(--bg-panel);
    border: 1px solid var(--line-2);
    border-left: 3px solid var(--ok);
    border-radius: 8px;
    animation: in 0.2s var(--ease);
  }
  .block.fail {
    border-left-color: var(--danger);
  }
  @keyframes in {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
  }
  .block header {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 0.64rem;
    color: var(--text-dim-3);
  }
  .where {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .br {
    margin-left: 8px;
  }
  .st {
    padding: 0 6px;
    color: var(--ok);
    background: color-mix(in srgb, var(--ok) 14%, transparent);
    border-radius: 999px;
  }
  .fail .st {
    color: var(--danger);
    background: color-mix(in srgb, var(--danger) 14%, transparent);
  }
  .line {
    min-height: 1.55em;
  }
  .cmd,
  .line {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .cmd {
    color: var(--text-strong);
  }
  .cmd .cmd,
  .line .cmd {
    color: var(--accent);
  }
  .flag {
    color: var(--ansi-teal);
  }
  .dim {
    color: var(--text-dim-3);
  }
  .dir {
    font-weight: 700;
    color: var(--ansi-blue);
  }
  .md {
    color: var(--ansi-teal);
  }
  .head {
    font-weight: 700;
    color: var(--accent);
  }
  .bold {
    font-weight: 700;
    color: var(--text-strong);
  }
  .err {
    color: var(--danger);
  }
  .ok {
    color: var(--ok);
  }
  .seg {
    display: inline;
    padding: 0;
    font: inherit;
    font-weight: inherit;
    text-align: left;
    background: none;
    border: 0;
    border-radius: 3px;
    cursor: pointer;
  }
  .seg.file {
    color: var(--text);
  }
  .seg:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .input {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 10px;
    background: var(--bg-panel);
    border: 1px solid var(--line-2);
    border-radius: 10px;
    transition: border-color var(--t-fast);
  }
  .input:focus-within {
    border-color: var(--accent-a40);
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    font-size: 0.66rem;
    color: var(--text-dim-2);
  }
  .path {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chip {
    flex: none;
    padding: 1px 8px;
    color: var(--accent);
    background: var(--accent-a10);
    border: 1px solid var(--accent-a25);
    border-radius: 999px;
  }
  .last {
    flex: none;
    margin-left: auto;
    color: var(--ok);
  }
  .last.fail {
    color: var(--danger);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .caret {
    color: var(--accent);
    font-weight: 700;
  }
  .row input {
    flex: 1;
    min-width: 0;
    min-height: 32px;
    font: inherit;
    /* 16px stops iOS from zooming into the field. */
    font-size: max(16px, var(--fs-md));
    color: var(--text-strong);
    background: none;
    border: 0;
    outline: none;
  }
  .row input::placeholder {
    color: var(--text-dim-4);
  }
  .go {
    width: 34px;
    height: 34px;
    color: var(--accent);
  }
  .tips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    color: var(--text-dim-2);
  }
  .tips button {
    min-height: 30px;
    padding: 3px 12px;
    font: inherit;
    color: var(--text);
    background: var(--bg-deepest);
    border: 1px solid var(--line-2);
    border-radius: 999px;
    cursor: pointer;
    transition:
      border-color var(--t-fast),
      color var(--t-fast);
  }
  .tips button:hover {
    color: var(--accent);
    border-color: var(--accent-a40);
  }
  @media (max-width: 560px) {
    .ws {
      display: none;
    }
    .block {
      font-size: var(--fs-xs);
    }
  }
</style>
