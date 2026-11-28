<script lang="ts">
  import { tick } from "svelte";
  import katex from "katex";
  import "katex/dist/katex.min.css";
  import WidgetFrame from "../WidgetFrame.svelte";
  import Icon from "../../ui/Icon.svelte";
  import { renderTex } from "./tex";
  import { highlight } from "./highlight";

  let { text, locale }: { text: Record<string, string>; locale: "pl" | "en" } = $props();

  // svelte-ignore state_referenced_locally
  const files = [1, 2, 3].map((n) => {
    const [name, subject] = text[`file${n}`].split("|");
    return { name, subject, original: text[`src${n}`] };
  });
  let srcs = $state(files.map((f) => f.original));
  let active = $state(0);
  let zoom = $state(1);
  let area: HTMLTextAreaElement | undefined = $state();

  const math = (tex: string, display: boolean): string => {
    try {
      return katex.renderToString(tex, { displayMode: display, throwOnError: false, output: "html" });
    } catch {
      return `<code>${tex}</code>`;
    }
  };

  const result = $derived.by(() => {
    const t0 = performance.now();
    const page = renderTex(srcs[active], { math, subject: files[active].subject, months: text.months, words: text.words });
    return { page, ms: performance.now() - t0 };
  });
  const lines = $derived(highlight(srcs[active]));
  const dirty = $derived(srcs.map((s, i) => s !== files[i].original));
  const seconds = $derived((Math.max(result.ms, 1) / 1000).toLocaleString(locale, { minimumFractionDigits: 3, maximumFractionDigits: 3 }));

  /** Wrap the selection (or a placeholder) in `before`/`after`, then select the inner text. */
  async function insert(before: string, after = "", placeholder = "") {
    const el = area;
    if (!el) return;
    const s = srcs[active];
    const a = el.selectionStart;
    const b = el.selectionEnd;
    const inner = s.slice(a, b) || placeholder;
    srcs[active] = s.slice(0, a) + before + inner + after + s.slice(b);
    await tick();
    el.focus({ preventScroll: true });
    el.setSelectionRange(a + before.length, a + before.length + inner.length);
  }

  // Block snippets start on their own line.
  const nl = () => {
    const el = area;
    if (!el) return "";
    const s = srcs[active];
    return el.selectionStart > 0 && s[el.selectionStart - 1] !== "\n" ? "\n" : "";
  };
  const TOOLS: { id: string; label: string; glyph: string; run: () => void }[] = [
    { id: "b", label: text.bold, glyph: "B", run: () => insert("\\textbf{", "}", "…") },
    { id: "i", label: text.italic, glyph: "I", run: () => insert("\\textit{", "}", "…") },
    { id: "h", label: text.heading, glyph: "H.", run: () => insert(`${nl()}\\subsection{`, "}\n", text.heading) },
    { id: "ul", label: text.list, glyph: "•≡", run: () => insert(`${nl()}\\begin{itemize}\n  \\item `, "\n\\end{itemize}\n", "…") },
    { id: "ol", label: text.numbered, glyph: "1≡", run: () => insert(`${nl()}\\begin{enumerate}\n  \\item `, "\n\\end{enumerate}\n", "…") },
    { id: "m", label: text.formula, glyph: "Σ", run: () => insert("$", "$", "\\frac{a}{b}") },
    { id: "box", label: text.box, glyph: "▤", run: () => insert(`${nl()}\\begin{uwaga}\n`, "\n\\end{uwaga}\n", "…") },
    { id: "tab", label: text.table, glyph: "⊞", run: () => insert(`${nl()}\\begin{tabular}{lr}\n  \\toprule\n  `, " & 1 \\\\\n  \\bottomrule\n\\end{tabular}\n", "A") },
  ];

  const reset = () => (srcs[active] = files[active].original);
  const zoomBy = (d: number) => (zoom = Math.min(1.4, Math.max(0.7, Math.round((zoom + d) * 10) / 10)));
</script>

<WidgetFrame title={text.title} hint={text.hint}>
  <div class="win">
    <div class="titlebar">
      <span class="lights" aria-hidden="true"><i class="close"></i><i class="min"></i><i class="max"></i></span>
      <span class="wtitle">{text.project} - praTexEditOR</span>
    </div>
    <div class="cols">
      <section class="src" aria-label={text.editor}>
        <div class="ftabs" role="tablist">
          {#each files as f, i (f.name)}
            <button type="button" role="tab" class="ftab" aria-selected={i === active} onclick={() => (active = i)}>
              <Icon name="paper" size={13} />
              <span>{f.name}</span>
              {#if dirty[i]}<span class="dot" aria-hidden="true"></span>{/if}
            </button>
          {/each}
        </div>
        <div class="tools">
          {#each TOOLS as t (t.id)}
            <button type="button" class="tool t-{t.id}" title={t.label} aria-label={t.label} onclick={t.run}>{t.glyph}</button>
          {/each}
          <button type="button" class="tool restore" disabled={!dirty[active]} onclick={reset}><Icon name="refresh" size={14} />{text.reset}</button>
        </div>
        <div class="code">
          <pre class="hl" aria-hidden="true">{#each lines as l, i (i)}<div class="ln">{#if l}{@html l}{:else}<br />{/if}</div>{/each}</pre>
          <textarea
            bind:this={area}
            bind:value={srcs[active]}
            aria-label={text.editor}
            spellcheck="false"
            autocomplete="off"
            autocapitalize="off"
            wrap="soft"
          ></textarea>
        </div>
      </section>

      <section class="pdf" aria-label={text.preview}>
        <div class="pdfbar">
          <span class="pill" title={text.compiled}><span class="ok"></span>{seconds} s</span>
          <span class="grow"></span>
          <button type="button" class="tool" aria-label={text.zoomOut} title={text.zoomOut} onclick={() => zoomBy(-0.1)}><Icon name="minus" size={14} /></button>
          <span class="zoom">{Math.round(zoom * 100)} %</span>
          <button type="button" class="tool" aria-label={text.zoomIn} title={text.zoomIn} onclick={() => zoomBy(0.1)}><Icon name="plus" size={14} /></button>
        </div>
        <div class="pages">
          <article class="page" style="--z: {zoom}">
            <header>
              <span>{result.page.left}</span>
              <span>{result.page.date}</span>
            </header>
            <div class="body">{@html result.page.html}</div>
            <footer>1</footer>
          </article>
        </div>
      </section>
    </div>
  </div>
</WidgetFrame>

<style>
  .win {
    overflow: hidden;
    background: var(--bg-deep);
    border: 1px solid var(--line-3);
    border-radius: 12px;
    box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
  }
  .titlebar {
    position: relative;
    display: flex;
    align-items: center;
    height: 34px;
    padding: 0 12px;
    background: var(--bg-deepest);
    border-bottom: 1px solid var(--line-2);
  }
  .lights {
    display: flex;
    gap: 7px;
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
  .wtitle {
    position: absolute;
    inset: 0 90px;
    display: grid;
    place-items: center;
    overflow: hidden;
    font-family: var(--font-text);
    font-size: var(--fs-sm);
    font-weight: 600;
    color: var(--text-dim-1);
    white-space: nowrap;
    text-overflow: ellipsis;
    pointer-events: none;
  }
  .cols {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    height: clamp(420px, 70vh, 600px);
  }
  .src,
  .pdf {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .src {
    border-right: 1px solid var(--line-2);
  }
  .ftabs {
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
    background: var(--bg-panel);
    border-bottom: 1px solid var(--line-2);
  }
  .ftab {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: none;
    min-height: 36px;
    padding: 0 14px;
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    color: var(--text-dim-2);
    background: none;
    border: 0;
    border-top: 2px solid transparent;
    border-right: 1px solid var(--line-1);
    cursor: pointer;
    transition:
      color var(--t-fast),
      background var(--t-fast);
  }
  .ftab:hover {
    color: var(--text);
  }
  .ftab[aria-selected="true"] {
    color: var(--text-strong);
    background: var(--bg-deep);
    border-top-color: var(--accent);
  }
  .ftab :global(svg) {
    color: var(--syn-cmd);
  }
  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
  }
  .tools,
  .pdfbar {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px 8px;
    border-bottom: 1px solid var(--line-2);
  }
  .tool {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    min-width: 30px;
    height: 30px;
    padding: 0 6px;
    font-family: var(--font-ui);
    font-size: var(--fs-sm);
    color: var(--text-dim-1);
    background: none;
    border: 0;
    border-radius: 6px;
    cursor: pointer;
    transition:
      color var(--t-fast),
      background var(--t-fast);
  }
  .tool:hover:not(:disabled) {
    color: var(--text-strong);
    background: var(--hover);
  }
  .tool:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .t-b {
    font-weight: 800;
  }
  .t-i {
    font-style: italic;
    font-family: var(--font-text);
  }
  .restore {
    margin-left: auto;
    font-size: var(--fs-xs);
  }
  .code {
    position: relative;
    display: grid;
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }
  /* The highlighted copy and the textarea share one grid cell and identical text metrics,
     so the coloured text sits exactly under the (transparent) typed text. */
  .hl,
  textarea {
    grid-area: 1 / 1;
    margin: 0;
    padding: 10px 12px 40px 46px;
    font-family: var(--font-ui);
    font-size: 0.8rem;
    line-height: 1.6;
    tab-size: 2;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    border: 0;
  }
  .hl {
    counter-reset: ln;
    color: var(--text);
    pointer-events: none;
  }
  .ln {
    position: relative;
    counter-increment: ln;
  }
  .ln::before {
    content: counter(ln);
    position: absolute;
    left: -46px;
    width: 32px;
    text-align: right;
    color: var(--text-dim-4);
  }
  textarea {
    resize: none;
    overflow: hidden;
    color: transparent;
    caret-color: var(--accent);
    background: none;
    outline: none;
  }
  textarea::selection {
    color: transparent;
    background: var(--accent-a25);
  }
  .hl :global(i) {
    font-style: normal;
  }
  .hl :global(.t-cmd) {
    color: var(--syn-cmd);
  }
  .hl :global(.t-env),
  .hl :global(.t-title) {
    color: var(--syn-title);
  }
  .hl :global(.t-opt) {
    color: var(--text-dim-1);
  }
  .hl :global(.t-math) {
    color: var(--syn-math);
  }
  .hl :global(.t-com) {
    color: var(--text-dim-3);
    font-style: italic;
  }
  .hl :global(.t-pun) {
    color: var(--text-dim-2);
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 10px;
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    color: var(--text-dim-1);
    border: 1px solid var(--line-2);
    border-radius: 999px;
  }
  .ok {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--ok);
    box-shadow: 0 0 6px var(--ok);
  }
  .grow {
    flex: 1;
  }
  .zoom {
    min-width: 46px;
    font-family: var(--font-ui);
    font-size: var(--fs-xs);
    text-align: center;
    color: var(--text-dim-1);
  }
  .pages {
    flex: 1;
    min-height: 0;
    padding: 14px;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    background: var(--bg-deepest);
  }
  /* The page: notatki.sty look (accent headings, grey header with an accent rule, tinted boxes). */
  .page {
    display: flex;
    flex-direction: column;
    min-height: 100%;
    margin: 0 auto;
    padding: 1.6em 2.4em 1.2em;
    font-family: var(--font-text);
    font-size: calc(10.5px * var(--z));
    line-height: 1.45;
    color: var(--tex-ink);
    background: var(--paper);
    border-radius: 3px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
  }
  .page header {
    display: flex;
    justify-content: space-between;
    gap: 1em;
    padding-bottom: 0.5em;
    margin-bottom: 1.4em;
    font-size: 0.85em;
    color: var(--paper-dim);
    border-bottom: 1px solid var(--tex-accent);
  }
  .page footer {
    margin-top: auto;
    padding-top: 2em;
    text-align: center;
    font-size: 0.9em;
  }
  .body :global(h2),
  .body :global(h3),
  .body :global(h4) {
    display: flex;
    gap: 0.8em;
    margin: 1.2em 0 0.5em;
    font-weight: 700;
    line-height: 1.25;
  }
  .body :global(h2) {
    font-size: 1.45em;
    color: var(--tex-accent);
  }
  .body :global(h3) {
    font-size: 1.15em;
    color: var(--tex-ink);
  }
  .body :global(h4) {
    font-size: 1em;
    color: var(--tex-blue);
  }
  .body :global(> h2:first-child) {
    margin-top: 0;
  }
  .body :global(p) {
    margin: 0 0 0.55em;
  }
  .body :global(.date) {
    font-size: 0.9em;
    color: var(--paper-dim);
  }
  .body :global(.term) {
    color: var(--tex-accent);
  }
  .body :global(code) {
    font-family: var(--font-ui);
    font-size: 0.92em;
  }
  .body :global(ul),
  .body :global(ol) {
    margin: 0.2em 0 0.6em;
    padding-left: 1.8em;
  }
  .body :global(li p) {
    margin: 0 0 0.15em;
  }
  .body :global(.box) {
    --c: var(--tex-blue);
    margin: 1.3em 0 0.8em;
    padding: 0.4em 0.8em;
    background: color-mix(in srgb, var(--c) 22%, var(--paper));
    border-left: 3px solid var(--c);
    border-radius: 2px;
  }
  .body :global(.box-t) {
    margin: -1.6em 0 0.25em -0.6em;
    font-size: 0.9em;
    font-weight: 700;
    color: color-mix(in srgb, var(--c) 80%, black);
  }
  .body :global(.box-b p:last-child) {
    margin-bottom: 0;
  }
  .body :global(.orange) {
    --c: var(--tex-orange);
  }
  .body :global(.red) {
    --c: var(--tex-red);
  }
  .body :global(.green) {
    --c: var(--tex-green);
  }
  .body :global(.violet) {
    --c: var(--tex-violet);
  }
  .body :global(.eq) {
    position: relative;
    margin: 0.6em 0;
    overflow-x: auto;
  }
  .body :global(.eq-n) {
    position: absolute;
    right: 0;
    top: 50%;
    transform: translateY(-50%);
  }
  .body :global(figure) {
    margin: 1em 0;
    text-align: center;
  }
  .body :global(figcaption) {
    margin-top: 0.5em;
  }
  .body :global(table) {
    margin: 0 auto;
    border-collapse: collapse;
  }
  .body :global(td) {
    padding: 0.15em 0.7em;
    white-space: nowrap;
  }
  .body :global(figure.tbl) {
    overflow-x: auto;
  }
  .body :global(.rt td) {
    border-top: 1px solid var(--tex-ink);
  }
  .body :global(.rb td) {
    border-bottom: 1px solid var(--tex-ink);
  }
  .body :global(.a-r) {
    text-align: right;
  }
  .body :global(.a-c) {
    text-align: center;
  }
  .body :global(.img) {
    display: inline-grid;
    place-items: center;
    width: 60%;
    aspect-ratio: 16 / 7;
    font-size: 0.85em;
    color: var(--paper-dim);
    background: repeating-linear-gradient(45deg, var(--paper-line) 0 6px, transparent 6px 12px);
    border: 1px dashed var(--paper-dim);
  }
  .body :global(.img span) {
    font-weight: 700;
  }
  .body :global(.c-akcent) {
    color: var(--tex-accent);
  }
  .body :global(.center) {
    text-align: center;
  }
  @media (max-width: 760px) {
    .cols {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: 300px 420px;
      height: auto;
    }
    .src {
      border-right: 0;
      border-bottom: 1px solid var(--line-2);
    }
    .page {
      padding: 1.2em 1.4em 1em;
    }
  }
</style>
