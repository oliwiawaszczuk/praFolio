import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { tr, type Locale, type T } from "./i18n";
import type { WidgetId } from "./model";

/** Widget strings from content/widgets.yaml, resolved to one language. */
export function widgetText(widget: WidgetId, locale: Locale): Record<string, string> {
  const all = parse(fs.readFileSync(path.join(process.cwd(), "content", "widgets.yaml"), "utf8")) as Record<
    string,
    Record<string, T>
  >;
  const block = all[widget];
  if (!block) throw new Error(`content/widgets.yaml: brak sekcji "${widget}"`);
  for (const [k, v] of Object.entries(block))
    if (Object.keys(v).some((x) => x !== "pl" && x !== "en"))
      throw new Error(`content/widgets.yaml: ${widget}.${k} ma dziwne klucze - tekst z przecinkiem weź w cudzysłów`);
  return Object.fromEntries(Object.entries(block).map(([k, v]) => [k, tr(v, locale)]));
}
