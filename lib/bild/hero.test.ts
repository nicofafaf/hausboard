import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HERO_BILDER, heroBild } from "./hero";

const PUBLIC = join(__dirname, "..", "..", "public");

describe("Hero-Bilder", () => {
  it("liefert WebP-Varianten mit festen Maßen", () => {
    const heute = heroBild("/art/keyart/start/heute.jpg");
    expect(heute.width).toBe(1392);
    expect(heute.height).toBe(752);
    expect(heute.sizes).toBe("100vw");
    expect(heute.srcSet).toContain("heute-640.webp 640w");
    expect(heute.srcSet).toContain("heute-1280.webp 1280w");
  });

  it("hat für jede Variante und jedes Rückfallbild eine Datei", () => {
    for (const bild of Object.values(HERO_BILDER)) {
      expect(existsSync(join(PUBLIC, bild.src))).toBe(true);
      for (const teil of (bild.srcSet ?? "").split(",")) {
        const url = teil.trim().split(" ")[0];
        if (!url) continue;
        expect(url.endsWith(".webp")).toBe(true);
        expect(existsSync(join(PUBLIC, url))).toBe(true);
      }
    }
  });

  it("gibt unbekannten Pfaden sichere Maße", () => {
    const andere = heroBild("/art/foo.jpg");
    expect(andere).toEqual({ src: "/art/foo.jpg", width: 1920, height: 1080 });
  });
});
