// Latest GitHub release → download buttons. Pure parsing is shared by the build and the browser island.

export const OSES = ["macos", "windows", "linux"] as const;
export type Os = (typeof OSES)[number];

export interface Asset {
  name: string;
  url: string;
  size: number;
  os: Os;
  /** Installer type shown to the visitor, e.g. "dmg", "AppImage". */
  kind: string;
  arch: string;
}

export interface Release {
  tag: string;
  date: string;
  url: string;
  assets: Asset[];
}

// Order = preference inside one OS group. Updater bundles (.app.tar.gz, .sig, latest.json) are not for people.
const KINDS: [RegExp, Os, string][] = [
  [/\.dmg$/i, "macos", "dmg"],
  [/\.msi$/i, "windows", "msi"],
  [/\.exe$/i, "windows", "exe"],
  [/\.AppImage$/i, "linux", "AppImage"],
  [/\.deb$/i, "linux", "deb"],
  [/\.rpm$/i, "linux", "rpm"],
];

export function classify(name: string): { os: Os; kind: string; arch: string } | null {
  const hit = KINDS.find(([re]) => re.test(name));
  if (!hit) return null;
  const arch = /aarch64|arm64/i.test(name)
    ? "arm64"
    : /universal/i.test(name)
      ? "universal"
      : /x86_64|x64|amd64/i.test(name)
        ? "x64"
        : "";
  return { os: hit[1], kind: hit[2], arch };
}

interface ApiAsset {
  name: string;
  browser_download_url: string;
  size: number;
}
interface ApiRelease {
  tag_name: string;
  published_at: string | null;
  html_url: string;
  assets: ApiAsset[];
}

export function parseRelease(json: unknown): Release | null {
  const r = json as Partial<ApiRelease> | null;
  if (!r || typeof r.tag_name !== "string" || !Array.isArray(r.assets)) return null;
  const rank = (a: Asset) => KINDS.findIndex(([, , k]) => k === a.kind);
  const assets = r.assets
    .flatMap((a) => {
      const c = classify(a.name);
      return c ? [{ name: a.name, url: a.browser_download_url, size: a.size, ...c }] : [];
    })
    .sort((a, b) => OSES.indexOf(a.os) - OSES.indexOf(b.os) || rank(a) - rank(b) || a.arch.localeCompare(b.arch));
  if (assets.length === 0) return null;
  return { tag: r.tag_name, date: (r.published_at ?? "").slice(0, 10), url: r.html_url ?? "", assets };
}

export function fmtSize(bytes: number): string {
  const mb = bytes / 1024 / 1024;
  return mb >= 10 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
}

export function detectOs(ua: string): Os | null {
  if (/Android|iPhone|iPad|iPod/i.test(ua)) return null;
  if (/Mac OS X|Macintosh/i.test(ua)) return "macos";
  if (/Windows/i.test(ua)) return "windows";
  if (/Linux|X11|CrOS/i.test(ua)) return "linux";
  return null;
}

export async function fetchRelease(repo: string, token?: string): Promise<Release | null> {
  const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`GitHub ${res.status} dla ${repo}`);
  return parseRelease(await res.json());
}

const cache = new Map<string, Promise<Release | null>>();

/** Build-time snapshot; a failed fetch hides the section instead of breaking the build (the island retries live). */
export function getRelease(repo: string): Promise<Release | null> {
  let p = cache.get(repo);
  if (!p) {
    p = fetchRelease(repo, process.env.GITHUB_TOKEN).catch((e) => {
      console.warn(`[release] ${repo}: ${e instanceof Error ? e.message : e}`);
      return null;
    });
    cache.set(repo, p);
  }
  return p;
}
