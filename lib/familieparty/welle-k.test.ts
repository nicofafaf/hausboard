import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const WURZEL = "components/familieparty/zustand";
const SVGS = [
  "kabel-getrennt",
  "pfeil-rechts",
  "pfeil-links",
  "pfeil-vor",
  "thron-messing",
  "silh-figur",
  "silh-wuerfel",
  "silh-taler",
  "schluessel-z07",
  "figur-laufrad",
];
const SCREENS: [string, string, string][] = [
  ["Z-01", "Z01Laden.tsx", "Z01Laden"],
  ["Z-02", "Z02Verbindung.tsx", "Z02Verbindung"],
  ["Z-03", "Z03Rundenstart.tsx", "Z03Rundenstart"],
  ["Z-04", "Z04ZugAnkuendigung.tsx", "Z04ZugAnkuendigung"],
  ["Z-05", "Z05Duell.tsx", "Z05Duell"],
  ["Z-06", "Z06ShopTheke.tsx", "Z06ShopTheke"],
  ["Z-07", "Z07Schluessel.tsx", "Z07Schluessel"],
  ["Z-08", "Z08Podest.tsx", "Z08Podest"],
  ["Z-09", "Z09Silhouette.tsx", "Z09Silhouette"],
  ["Z-10", "Z10SpielErklaerung.tsx", "Z10SpielErklaerung"],
];

const lese = (pfad: string) => readFileSync(pfad, "utf8");

describe("Welle K – Zustands- und Ereignis-Screens Z-01 bis Z-10", () => {
  it("liefert alle zehn Screens als eigene Komponenten mit Kennung", () => {
    for (const [id, datei, name] of SCREENS) {
      const pfad = `${WURZEL}/${datei}`;
      expect(existsSync(pfad), pfad).toBe(true);
      const text = lese(pfad);
      expect(text).toContain(`export function ${name}`);
      expect(text).toContain(`data-screen="${id}"`);
    }
  });

  it("hat für die eigenen Motive gültige SVGs im Linienstil", () => {
    for (const slug of SVGS) {
      const pfad = `public/assets/familieparty/zustand/${slug}.svg`;
      expect(existsSync(pfad), pfad).toBe(true);
      const svg = lese(pfad);
      expect(svg).toContain("<svg");
      expect(svg).toContain("viewBox=");
      expect(svg).toContain("<desc>");
      expect(svg).not.toContain("<script");
      expect(svg).not.toContain("<image");
    }
  });

  it("erweitert den Asset-Check um die neuen SVGs", () => {
    const check = lese("scripts/asset-check.mjs");
    expect(check).toContain("const GATE_K");
    for (const slug of SVGS) expect(check).toContain(`"${slug}"`);
  });

  it("zeigt alle zehn Screens im Styleguide und löst jeden einzeln aus", () => {
    const page = lese("app/dev/styleguide/page.tsx");
    for (const [id, , name] of SCREENS) {
      expect(page).toContain(`id="${id}"`);
      expect(page).toContain(name);
    }
    expect(page).toContain("Neu laden");
    expect(page).toContain("Erneut trennen");
    expect(page).toContain("Erklärung abspielen");
    expect(page).toContain("onClick");
  });

  it("löst die Screens live an den richtigen Stellen aus", () => {
    expect(lese("components/familieparty/FamiliePartyTv.tsx")).toContain("Z01Laden");
    expect(lese("components/familieparty/FamiliePartyTv.tsx")).toContain("Z02Verbindung");
    expect(lese("components/familieparty/tvstage/Ablauf.tsx")).toContain("Z03Rundenstart");
    expect(lese("components/familieparty/ZugSequenz.tsx")).toContain("Z04ZugAnkuendigung");
    expect(lese("components/familieparty/tvstage/FlagshipStage.tsx")).toContain("Z05Duell");
    expect(lese("components/familieparty/FamiliePartyShop.tsx")).toContain("Z06ShopTheke");
    expect(lese("components/familieparty/FamiliePartyTv.tsx")).toContain("Z07Schluessel");
    expect(lese("components/familieparty/FamiliePartyTv.tsx")).toContain("Z08Podest");
    expect(lese("components/familieparty/brett3d/BrettLive.tsx")).toContain("Z09Silhouette");
    expect(lese("components/familieparty/FamiliePartyTv.tsx")).toContain("Z10SpielErklaerung");
    expect(lese("components/familieparty/sofort/SofortTv.tsx")).toContain("Z10SpielErklaerung");
  });

  it("hält die Regeln der Art Bible ein: Farben, Fokus, Größe, keine verbotenen Stile", () => {
    const css = lese(`${WURZEL}/zustand.module.css`);
    const alle = [...SCREENS.map(([, datei]) => lese(`${WURZEL}/${datei}`)), css].join("\n");
    for (const farbe of ["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"]) {
      expect(css).toContain(farbe);
    }
    const erlaubt = new Set([
      "#0b0d10",
      "#c9a227",
      "#f2efe9",
      "#9aa3ad",
      "#131a22",
      "#171207",
      "#8f7448",
      "#e6d3ae",
      "#1b232c",
      "#2a2415",
      "#17414b",
      "#6b7a4b",
      "#7a2b3a",
      "#5b6b78",
      "#b4553f",
      "#5f4c2b",
    ]);
    for (const farbe of css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []) {
      expect(erlaubt.has(farbe.toLowerCase()), farbe).toBe(true);
    }
    expect(css).toContain(":focus-visible");
    expect(css).toContain("outline: 4px solid #c9a227");
    expect(css).toContain("min-height: 56px");
    expect(css).toContain("min-height: 44px");
    expect(css).toContain("font-size: 28px");
    expect(css).toContain("prefers-reduced-motion");
    expect(css).not.toMatch(/neon|backdrop-filter|confetti|konfetti/i);
    // Keine Emojis in den neuen Screens.
    expect(alle).not.toMatch(/\p{Extended_Pictographic}/u);
    // Der Schlüssel nutzt das vorhandene GLB, mit eigenem SVG als Ersatz.
    expect(lese(`${WURZEL}/Z07Schluessel.tsx`)).toContain("/assets/familieparty3d/schluessel.glb");
    expect(lese(`${WURZEL}/Z07Schluessel.tsx`)).toContain("schluessel-z07.svg");
    // Die Spiel-Erklärung nutzt vorhandene Motive, keine KI-Bilder.
    expect(lese(`${WURZEL}/Z10SpielErklaerung.tsx`)).toContain("/assets/familieparty/cards/");
  });

  it("erklärt jedes Minispiel in zwei Sekunden mit Punkten und endet von selbst", () => {
    const z10 = lese(`${WURZEL}/Z10SpielErklaerung.tsx`);
    expect(z10).toContain("dauerMs = 2000");
    expect(z10).toContain("Punkte");
    expect(z10).toContain("onEnde");
    expect(z10).toContain("spielMotiv");
  });
});
