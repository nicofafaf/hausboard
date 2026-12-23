import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BRAND_COLORS,
  appIconSvg,
  fullLogoSvg,
  markSvg,
  ogLogoSvg,
  splashSvg,
} from "./marke";

describe("HausBoard-Zeichen (Welle V)", () => {
  it("verbindet Haus und Messing aus wenigen eigenen Linien", () => {
    const svg = markSvg();
    expect(svg).toContain('viewBox="0 0 512 512"');
    expect(svg).toContain(`stroke="${BRAND_COLORS.brass}"`);
    expect(svg).toContain('cx="256" cy="256" r="190"');
    expect(svg).toContain("M112 252 L256 128 L400 252");
    expect(svg).toContain("M158 236 V384 H354 V236");
    expect(svg).toContain("M224 384 V300 M288 384 V300 M224 342 H288");
    expect(svg).not.toMatch(/<image|href=|https?:\/\/(?!www\.w3\.org)/i);
  });

  it("liefert Vollmarke, helle/dunkle Zeichen und App-Icons", () => {
    expect(markSvg({ color: BRAND_COLORS.light })).toContain(BRAND_COLORS.light);
    expect(markSvg({ color: BRAND_COLORS.dark })).toContain(BRAND_COLORS.dark);
    const full = fullLogoSvg();
    expect(full).toContain("HausBoard");
    expect(full).toContain("HAUS · AUFGABEN · TALER");
    const app = appIconSvg();
    expect(app).toContain(`fill="${BRAND_COLORS.bg}"`);
    expect(app).toContain('rx="112"');
    const maskable = appIconSvg({ maskable: true });
    expect(maskable).toContain(`fill="${BRAND_COLORS.bg}"`);
    expect(maskable).not.toContain('rx="112"');
  });

  it("hält Startbild und Open-Graph im HausBoard-Look", () => {
    const splash = splashSvg({ width: 1170, height: 2532, markSize: 360 });
    expect(splash).toContain('width="1170" height="2532"');
    expect(splash).toContain(BRAND_COLORS.bg);
    expect(splash).toContain(BRAND_COLORS.brass);
    const og = ogLogoSvg();
    expect(og).toContain('width="1200" height="630"');
    expect(og).toContain("HausBoard");
    expect(og).not.toMatch(/<image|href=/i);
  });

  it("hält die erzeugten Marken-Dateien und App-Symbole vor", () => {
    const root = process.cwd();
    const files = [
      "public/brand/hausboard-full.svg",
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
    for (const file of files) {
      expect(fs.existsSync(path.join(root, file)), file).toBe(true);
    }
    const png = fs.readFileSync(path.join(root, "public/icons/icon-192.png"));
    expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(192);
    expect(png.readUInt32BE(20)).toBe(192);
    const ico = fs.readFileSync(path.join(root, "public/favicon.ico"));
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBeGreaterThanOrEqual(2);
  });
});
