import { describe, expect, it } from "vitest";
import { classify, detectOs, fmtSize, parseRelease } from "../src/lib/release";

const asset = (name: string, size = 1) => ({ name, size, browser_download_url: `https://x/${name}` });

describe("release assets", () => {
  it("classifies Tauri bundles by extension and arch", () => {
    expect(classify("praTexEditOR_0.2.0_aarch64.dmg")).toEqual({ os: "macos", kind: "dmg", arch: "arm64" });
    expect(classify("praTexEditOR_0.2.0_x64_en-US.msi")).toEqual({ os: "windows", kind: "msi", arch: "x64" });
    expect(classify("praTexEditOR_0.2.0_x64-setup.exe")).toEqual({ os: "windows", kind: "exe", arch: "x64" });
    expect(classify("praTexEditOR_0.0.1_amd64.AppImage")).toEqual({ os: "linux", kind: "AppImage", arch: "x64" });
    expect(classify("praTexEditOR-0.0.1-1.x86_64.rpm")).toEqual({ os: "linux", kind: "rpm", arch: "x64" });
  });

  it("skips updater files", () => {
    for (const n of ["praTexEditOR.app.tar.gz", "praTexEditOR.app.tar.gz.sig", "latest.json", "x.AppImage.sig"])
      expect(classify(n)).toBeNull();
  });

  it("parses the API and orders by OS, then installer preference", () => {
    const r = parseRelease({
      tag_name: "v0.2.0",
      published_at: "2026-11-30T12:00:00Z",
      html_url: "https://github.com/o/r/releases/tag/v0.2.0",
      assets: [asset("a.rpm"), asset("a.deb"), asset("a.AppImage"), asset("a.msi"), asset("a.dmg"), asset("latest.json")],
    });
    expect(r?.tag).toBe("v0.2.0");
    expect(r?.date).toBe("2026-11-30");
    expect(r?.assets.map((a) => a.kind)).toEqual(["dmg", "msi", "AppImage", "deb", "rpm"]);
  });

  it("returns null without installable files or on bad JSON", () => {
    expect(parseRelease({ tag_name: "v1", assets: [asset("latest.json")] })).toBeNull();
    expect(parseRelease({ message: "Not Found" })).toBeNull();
    expect(parseRelease(null)).toBeNull();
  });

  it("formats sizes and detects desktop OS only", () => {
    expect(fmtSize(94513656)).toBe("90 MB");
    expect(fmtSize(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(detectOs("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)")).toBe("macos");
    expect(detectOs("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("windows");
    expect(detectOs("Mozilla/5.0 (X11; Linux x86_64)")).toBe("linux");
    expect(detectOs("Mozilla/5.0 (Linux; Android 14)")).toBeNull();
    expect(detectOs("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBeNull();
  });
});
