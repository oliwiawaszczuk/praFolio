import { describe, expect, it } from "vitest";
import { formatDate, group, renderTex, stripComments } from "../src/widgets/latex/tex";

const o = {
  math: (t: string, d: boolean) => `<m${d ? " d" : ""}>${t}</m>`,
  subject: "Przedmiot",
  months: "stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|września|października|listopada|grudnia",
  words: "Tabela|Rysunek|Definicja|Twierdzenie|Fakty|Uwaga|Ważne|Pułapka|Podsumowanie|obraz",
};
const html = (s: string) => renderTex(s, o).html;

describe("LaTeX preview", () => {
  it("parses groups and comments", () => {
    expect(group("{a{b}c}d", 0)).toEqual(["a{b}c", 7]);
    expect(stripComments("a % b\nc \\% d")).toBe("a \nc \\% d");
    expect(formatDate("04.11.2026", o.months)).toBe("4 listopada 2026");
    expect(formatDate("2026-10-26", o.months)).toBe("26 października 2026");
  });
  it("numbers notes, sections and sets the header", () => {
    const p = renderTex("\\notatka[26.10.2026][Wykład 4]{Sekwencjonowanie}\n\\subsection{HGP}\n\\subsection*{Bez}", o);
    expect(p.left).toBe("Wykład 4");
    expect(p.date).toBe("26 października 2026");
    expect(p.html).toContain('<span class="num">1</span>Sekwencjonowanie');
    expect(p.html).toContain('<span class="num">1.1</span>HGP');
    expect(p.html).not.toContain(">1.2<");
  });
  it("renders boxes, definitions and inline formatting", () => {
    const h = html("\\section{A}\n\\begin{fakty}[Liczby]\nKoszt: \\textbf{3} mld \\\\ 15 lat\n\\end{fakty}\n\\begin{definicja}[PCR]\nx\n\\end{definicja}\n\\begin{uwaga}\ny\n\\end{uwaga}");
    expect(h).toContain('class="box blue"><div class="box-t">Liczby</div>');
    expect(h).toContain("<strong>3</strong> mld <br>");
    expect(h).toContain("Definicja 1.1: PCR");
    expect(h).toContain('box-t">Uwaga</div>');
  });
  it("handles lists, maths and escapes", () => {
    const h = html("\\begin{itemize}\n\\item $a^2$ i 5\\% \\item \\pojecie{b}\n\\end{itemize}\n\\begin{equation}F(n)=1\\end{equation}\n<tag>");
    expect(h).toContain("<ul><li><p><m>a^2</m> i 5%</p></li><li><p><strong class=\"term\">b</strong></p></li></ul>");
    expect(h).toContain('<m d>F(n)=1</m><span class="eq-n">(1)</span>');
    expect(h).toContain("&lt;tag&gt;");
  });
  it("renders booktabs tables with a numbered caption", () => {
    const h = html("\\begin{table}[H]\n\\centering\n\\begin{tabular}{lr}\n\\toprule\nA & 1 \\\\\n\\midrule\nB & 2 \\\\\n\\bottomrule\n\\end{tabular}\n\\caption{Wyniki}\n\\end{table}");
    expect(h).toContain('<tr class="rt "><td class="a-l">A</td><td class="a-r">1</td></tr>');
    expect(h).toContain('<tr class="rt rb"><td class="a-l">B</td>');
    expect(h).toContain("<figcaption>Tabela 1: Wyniki</figcaption>");
  });
  it("never throws on broken input", () => {
    for (const s of ["\\begin{itemize}\\item", "\\textbf{", "$x", "\\notatka[", "\\begin{tabular}{l} a & b"]) expect(() => html(s)).not.toThrow();
  });
});
