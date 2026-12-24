import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BRAND_COLORS,
  BRAND_MARK_PATHS,
  WORDMARK_PATHS,
  appIconSvg,
  fullLogoSvg,
  markSvg,
  ogLogoSvg,
  splashSvg,
  wordmarkSvg,
} from "./marke";

describe("HausBoard-Marke (Runde 44)", () => {
  it("zeichnet die Bildmarke im 24er-Raster mit Strich 1,75", () => {
    const svg = markSvg();
    expect(svg).toContain('viewBox="0 0 512 512"');
    expect(svg).toContain(`stroke="${BRAND_COLORS.brass}"`);
    expect(svg).toContain('stroke-width="1.75"');
    expect(svg).toContain('stroke-linecap="round"');
    for (const d of BRAND_MARK_PATHS) expect(svg).toContain(d);
    expect(svg).not.toMatch(/<text|<image|href=|https?:\/\/(?!www\.w3\.org)/i);
  });

  it("setzt die Wortmarke als reine Pfade ohne Text-Element", () => {
    const word = wordmarkSvg();
    expect(word).not.toContain("<text");
    expect(word).toContain('viewBox="0 0 152 32"');
    for (const d of WORDMARK_PATHS) expect(word).toContain(d);
    expect(new Set(WORDMARK_PATHS).size).toBe(WORDMARK_PATHS.length);
    const full = fullLogoSvg();
    expect(full).not.toContain("<text");
    expect(full).toContain('aria-label="HausBoard"');
    expect(full).toContain(BRAND_COLORS.brass);
    expect(full).toContain(BRAND_COLORS.light);
  });

  it("liefert App-Icon, maskierbares Icon, Splash und OG aus denselben Pfaden", () => {
    const app = appIconSvg();
    expect(app).toContain(`fill="${BRAND_COLORS.bg}"`);
    expect(app).not.toContain("<text");
    const maskable = appIconSvg({ maskable: true });
    expect(maskable).toContain(`fill="${BRAND_COLORS.bg}"`);
    expect(maskable).not.toContain('rx="112"');
    const splash = splashSvg({ width: 1170, height: 2532, markSize: 360 });
    expect(splash).not.toContain("<text");
    expect(splash).toContain(BRAND_COLORS.bg);
    expect(splash).toContain(BRAND_COLORS.brass);
    expect(ogLogoSvg()).not.toContain("<text");
  });

  it("hält die erzeugten Marken-Dateien und App-Symbole vor", () => {
    const root = process.cwd();
    const files = [
      "public/brand/hausboard-full.svg",
      "public/brand/hausboard-wordmark.svg",
      "public/brand/hausboard-mark.svg",
      "public/brand/hausboard-mark-light.svg",
      "public/brand/hausboard-mark-dark.svg",
      "public/brand/hausboard-app-icon.svg",
      "public/brand/hausboard-app-icon-maskable.svg",
      "public/icons/icon-192.png",
      "public/icons/icon-512.png",
      "public/icons/icon-maskable-512.png",
      "public/icons/apple-touch-icon.png",
      "public/icons/favicon-16.png",
      "public/icons/favicon-32.png",
      "public/icons/favicon-48.png",
      "public/favicon.ico",
      "public/og/hausboard-og.png",
      "public/icons/splash-1170x2532.png",
      "public/icons/splash-1284x2778.png",
      "public/icons/splash-1290x2796.png",
    ];
    for (const file of files) expect(fs.existsSync(path.join(root, file)), file).toBe(true);
    for (const file of files.filter((f) => f.endsWith(".svg"))) {
      const svg = fs.readFileSync(path.join(root, file), "utf8");
      expect(svg, file).not.toMatch(/<text|<image|href=|https?:\/\/(?!www\.w3\.org)/i);
    }
    const png = fs.readFileSync(path.join(root, "public/icons/icon-192.png"));
    expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(192);
    expect(png.readUInt32BE(20)).toBe(192);
    const big = fs.readFileSync(path.join(root, "public/icons/icon-512.png"));
    expect(big.readUInt32BE(16)).toBe(512);
    expect(big.readUInt32BE(20)).toBe(512);
    const mask = fs.readFileSync(path.join(root, "public/icons/icon-maskable-512.png"));
    expect(mask.readUInt32BE(16)).toBe(512);
    expect(mask.readUInt32BE(20)).toBe(512);
  });
});
