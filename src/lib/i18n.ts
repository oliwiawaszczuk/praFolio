export const LOCALES = ["pl", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "pl";

export type T = { pl: string; en?: string };

export function tr(value: T | string | undefined, locale: Locale): string {
  if (value === undefined) return "";
  if (typeof value === "string") return value;
  return (locale === "en" ? value.en : undefined) ?? value.pl;
}

/** Polish lives at the root, English under /en. `path` has no leading slash. */
export function href(locale: Locale, path = ""): string {
  const clean = path.replace(/^\/+|\/+$/g, "");
  const prefix = locale === DEFAULT_LOCALE ? "" : `/${locale}`;
  return `${prefix}/${clean}`.replace(/\/+$/, "") || "/";
}

export function stripLocale(pathname: string): { locale: Locale; path: string } {
  const parts = pathname.replace(/^\/+|\/+$/g, "").split("/");
  if (parts[0] === "en") return { locale: "en", path: parts.slice(1).join("/") };
  return { locale: "pl", path: parts.join("/") };
}

/** "a|b|c" plural forms: Polish 1 | 2–4 | 5+, English 1 | many. */
export function plural(n: number, forms: string, locale: Locale): string {
  const f = forms.split("|");
  if (locale === "en" || f.length < 3) return `${n} ${n === 1 ? f[0] : (f[1] ?? f[0])}`;
  const m10 = n % 10;
  const m100 = n % 100;
  return `${n} ${n === 1 ? f[0] : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? f[1] : f[2]}`;
}

const MONTHS: Record<Locale, string[]> = {
  pl: ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

/** "2026-07" → "lip 2026" / "Jul 2026"; "2026" stays "2026". */
export function fmtMonth(value: string | undefined, locale: Locale): string {
  if (!value) return "";
  const [y, m] = value.split("-");
  return m ? `${MONTHS[locale][Number(m) - 1]} ${y}` : y;
}
