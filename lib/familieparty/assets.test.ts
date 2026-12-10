import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  FP_ASSET_BASE,
  FP_CARD,
  FP_CARD_TYPES,
  FP_CARDS,
  FP_CURRENCIES,
  FP_HANDKARTEN,
  FP_PALETTE,
  FP_SHOP_ITEMS,
} from "@/lib/familieparty/design";

/**
 * Prüft das erzeugte Asset-Set gegen die Design-Quelle. Der Test liest die
 * Dateien aus `public/assets/familieparty/`, damit ein vergessener
 * Generator-Lauf auffällt.
 */
const ROOT = process.cwd();
const ASSET_DIR = path.join(ROOT, "public", "assets", "familieparty");
const PALETTE = new Set<string>(Object.values(FP_PALETTE));

function svgFiles(group: string): string[] {
  return readdirSync(path.join(ASSET_DIR, group)).filter((name) => name.endsWith(".svg"));
}

function read(relative: string): string {
  return readFileSync(path.join(ASSET_DIR, relative), "utf8");
}

function bytes(relative: string): number {
  return statSync(path.join(ASSET_DIR, relative)).size;
}

describe("FamilieParty-Assets", () => {
  it("erzeugt für jede der 30 Karten eine eigene, gefüllte Datei", () => {
    const files = svgFiles("cards");
    expect(files).toHaveLength(30);
    expect(FP_CARDS).toHaveLength(30);

    for (const card of FP_CARDS) {
      const relative = `cards/${card.id}.svg`;
      expect(files).toContain(`${card.id}.svg`);
      expect(bytes(relative)).toBeGreaterThan(1200);
    }
  });

  it("gibt jeder Karte ein eigenes Motiv", () => {
    const motifs = FP_CARDS.map((card) => card.motif);
    expect(new Set(motifs).size).toBe(motifs.length);

    for (const card of FP_CARDS) {
      const svg = read(`cards/${card.id}.svg`);
      expect(svg).toContain(`data-motif="${card.motif}"`);
      // Ein Motiv besteht aus mehreren gezeichneten Formen, nicht aus einer Fläche.
      const shapes = svg.match(/<(?:path|circle|rect|line|ellipse) /g) ?? [];
      expect(shapes.length).toBeGreaterThan(6);
    }
  });

  it("hält das 3:4-Format und alle vier Zonen ein", () => {
    for (const card of FP_CARDS) {
      const svg = read(`cards/${card.id}.svg`);
      expect(svg).toContain(`viewBox="0 0 ${FP_CARD.width} ${FP_CARD.height}"`);
      for (const zone of ["motif", "title", "effect", "value"]) {
        expect(svg).toContain(`data-zone="${zone}"`);
      }
      expect(svg).toContain(card.name);
    }
  });

  it("nutzt nur Farben aus der gemeinsamen Palette", () => {
    for (const card of FP_CARDS) {
      const svg = read(`cards/${card.id}.svg`);
      const colors = [...svg.matchAll(/(?:fill|stroke)="(#[0-9a-fA-F]{3,8})"/g)].map((match) =>
        match[1].toLowerCase(),
      );
      expect(colors.length).toBeGreaterThan(0);
      for (const color of colors) {
        expect(PALETTE.has(color)).toBe(true);
      }
      const literals = [...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)]
        .map((match) => match[1])
        .filter((value) => !value.startsWith("#") && !value.startsWith("url(") && value !== "none" && value !== "currentColor");
      expect(literals).toEqual([]);
    }
  });

  it("unterscheidet die vier Kartentypen in Form und Muster", () => {
    const shapes = Object.values(FP_CARD_TYPES).map((style) => style.shape);
    const patterns = Object.values(FP_CARD_TYPES).map((style) => style.pattern);
    expect(new Set(shapes).size).toBe(4);
    expect(new Set(patterns).size).toBe(4);

    for (const type of Object.keys(FP_CARD_TYPES) as (keyof typeof FP_CARD_TYPES)[]) {
      const style = FP_CARD_TYPES[type];
      expect(style.label.length).toBeGreaterThan(0);
      const card = FP_CARDS.find((entry) => entry.type === type);
      expect(card).toBeDefined();
      const svg = read(`cards/${card!.id}.svg`);
      expect(svg).toContain(style.label);
    }
  });

  it("liefert Kartenrücken mit und ohne Foto-Overlay", () => {
    expect(bytes("card-back.svg")).toBeGreaterThan(1200);
    expect(bytes("card-back-frame.svg")).toBeGreaterThan(600);
    expect(read("card-back.svg")).toContain('viewBox="0 0 750 1000"');
    // Das Overlay darf keine deckende Fläche über das Foto legen.
    expect(read("card-back-frame.svg")).not.toContain(`fill="${FP_PALETTE.teal}"`);
  });

  it("gibt jedem Shop-Item und jeder Währung ein eigenes Icon", () => {
    expect(svgFiles("shop")).toHaveLength(FP_SHOP_ITEMS.length);
    expect(svgFiles("currency")).toHaveLength(FP_CURRENCIES.length);

    for (const item of FP_SHOP_ITEMS) {
      const svg = read(`shop/${item.id}.svg`);
      expect(svg).toContain(`data-motif="${item.motif}"`);
      expect(svg).toContain(item.name);
      expect(svg).toContain(String(item.price));
    }
    for (const currency of FP_CURRENCIES) {
      const svg = read(`currency/${currency.id}.svg`);
      expect(svg).toContain(`data-motif="${currency.motif}"`);
      expect(svg).toContain("1");
    }
  });

  it("legt fünf Viertel-Kacheln ab", () => {
    expect(svgFiles("tiles")).toHaveLength(5);
  });

  it("legt zwölf Handkarten mit 128×128 viewBox ab", () => {
    expect(FP_HANDKARTEN).toHaveLength(12);
    expect(svgFiles("hand")).toHaveLength(12);
    for (const karte of FP_HANDKARTEN) {
      const svg = read(`hand/${karte.id}.svg`);
      expect(svg).toContain('viewBox="0 0 128 128"');
      expect(svg).toContain(karte.name);
      expect(svg).toContain(String(karte.kosten));
    }
  });

  it("listet im Manifest genau die vorhandenen Dateien", () => {
    const manifest = JSON.parse(read("manifest.json")) as {
      files: { file: string; name: string; size: string; purpose: string; usedWhere: string }[];
      palette: Record<string, string>;
      stroke: Record<string, number>;
    };

    const onDisk = [
      ...svgFiles("cards").map((name) => `cards/${name}`),
      ...svgFiles("shop").map((name) => `shop/${name}`),
      ...svgFiles("currency").map((name) => `currency/${name}`),
      ...svgFiles("tiles").map((name) => `tiles/${name}`),
      "card-back.svg",
      "card-back-frame.svg",
    ].sort();

    const listed = manifest.files.map((entry) => entry.file).sort();
    expect(listed).toEqual(onDisk);
    expect(new Set(listed).size).toBe(listed.length);

    for (const entry of manifest.files) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.size).toMatch(/^\d+×\d+$/);
      expect(entry.purpose.length).toBeGreaterThan(20);
      expect(entry.usedWhere.length).toBeGreaterThan(10);
    }

    expect(manifest.palette).toEqual(FP_PALETTE);
    expect(manifest.stroke).toBeDefined();
    expect(FP_ASSET_BASE).toBe("/assets/familieparty");
  });
});
