import { describe, expect, it } from "vitest";
import {
  CATALOG_OPEN_FIELDS,
  LEGACY_MINIGAMES,
  MINIGAME_CATALOG,
  type CatalogGameId,
} from "./catalog";

const SNAPSHOT: CatalogGameId[] = [
  "karte-01-hafen-blitz",
  "karte-02-zahlenjagd-campus",
  "karte-03-merkfolge-kilianskirche",
  "karte-04-neckarturm-wie-weit",
  "karte-05-altstadt-wo-war-das",
  "karte-06-rathaus-sortieren",
  "karte-07-stadtgalerie-farbcode",
  "karte-08-neckarsteg-pegel",
  "karte-09-deutschhof-was-passt-nicht",
  "karte-10-wartberg-hoehenblick",
  "karte-11-theresienwiese-lueckenlauf",
  "karte-12-schleuse-torpuzzle",
  "karte-13-neckarsteg-doppelpass",
  "karte-14-nsu-museum-zwillingsblick",
  "karte-15-stadtgalerie-team-tresor",
  "karte-16-hafen-lotsen",
  "karte-17-marktplatz-marktstand",
  "karte-18-kilianskirche-glockenfolge",
  "karte-19-audi-forum-taktstrasse",
  "karte-20-experimenta-forschungsteam",
  "karte-21-deutschhof-bildergeschichte",
  "karte-22-boeckingen-kurierfahrt",
  "karte-23-marktplatz-duell-tipp",
  "karte-24-schleuse-zweikampf",
  "karte-25-deutschhof-reizbild",
  "karte-26-neckarturm-turmduell",
  "karte-27-altstadt-brezelduell",
  "karte-28-bukowski-nachtduell",
  "karte-29-neckarsteg-pegelduell",
  "karte-30-wartberg-gipfelduell",
];

describe("FamilieParty – 30er-Katalog (Etappe 0)", () => {
  it("hat genau die 30 IDs aus der Designbibel", () => {
    expect(MINIGAME_CATALOG.map((game) => game.id)).toEqual(SNAPSHOT);
    expect(new Set(MINIGAME_CATALOG.map((game) => game.id)).size).toBe(30);
  });

  it("verteilt die Modi 12 frei, 10 Team, 8 Duell", () => {
    const count = (mode: string) => MINIGAME_CATALOG.filter((game) => game.mode === mode).length;
    expect(count("ffa")).toBe(12);
    expect(count("team")).toBe(10);
    expect(count("duel")).toBe(8);
  });

  it("deckt alle fünf Viertel ab", () => {
    expect(new Set(MINIGAME_CATALOG.map((game) => game.quarter))).toEqual(
      new Set(["Neckarsulm", "Neckar", "Heilbronn Mitte", "Bildung", "Böckingen & draußen"]),
    );
  });

  it("hat für jede Karte Name, Ort, Dauer, Übungstyp und Trägerbild", () => {
    for (const game of MINIGAME_CATALOG) {
      expect(game.name.length, game.id).toBeGreaterThan(0);
      expect(game.place.length, game.id).toBeGreaterThan(0);
      expect(game.durationSeconds, game.id).toBeGreaterThanOrEqual(7);
      expect(game.durationSeconds, game.id).toBeLessThanOrEqual(15);
      expect(game.practiceTypes.length, game.id).toBeGreaterThan(0);
      expect(game.carrierImage.length, game.id).toBeGreaterThan(0);
    }
    expect(CATALOG_OPEN_FIELDS).toEqual([]);
  });

  it("passt die Spielerzahl-Matrix an den Modus an", () => {
    for (const game of MINIGAME_CATALOG) {
      if (game.mode === "ffa") {
        expect(game.playerMatrix).toEqual({ 2: "ffa", 3: "ffa", 4: "ffa" });
      } else if (game.mode === "duel") {
        expect(game.playerMatrix).toEqual({ 2: "duel", 3: "duel", 4: "duel" });
      } else {
        expect(game.playerMatrix).toEqual({ 2: "none", 3: "team", 4: "team" });
      }
    }
  });

  it("führt alle 30 Karten als fertig", () => {
    const fertig = MINIGAME_CATALOG.filter((game) => game.implemented).map((game) => game.id);
    expect(fertig).toEqual([
      "karte-01-hafen-blitz",
      "karte-02-zahlenjagd-campus",
      "karte-03-merkfolge-kilianskirche",
      "karte-04-neckarturm-wie-weit",
      "karte-05-altstadt-wo-war-das",
      "karte-06-rathaus-sortieren",
      "karte-07-stadtgalerie-farbcode",
      "karte-08-neckarsteg-pegel",
      "karte-09-deutschhof-was-passt-nicht",
      "karte-10-wartberg-hoehenblick",
      "karte-11-theresienwiese-lueckenlauf",
      "karte-12-schleuse-torpuzzle",
      "karte-13-neckarsteg-doppelpass",
      "karte-14-nsu-museum-zwillingsblick",
      "karte-15-stadtgalerie-team-tresor",
      "karte-16-hafen-lotsen",
      "karte-17-marktplatz-marktstand",
      "karte-18-kilianskirche-glockenfolge",
      "karte-19-audi-forum-taktstrasse",
      "karte-20-experimenta-forschungsteam",
      "karte-21-deutschhof-bildergeschichte",
      "karte-22-boeckingen-kurierfahrt",
      "karte-23-marktplatz-duell-tipp",
      "karte-24-schleuse-zweikampf",
      "karte-25-deutschhof-reizbild",
      "karte-26-neckarturm-turmduell",
      "karte-27-altstadt-brezelduell",
      "karte-28-bukowski-nachtduell",
      "karte-29-neckarsteg-pegelduell",
      "karte-30-wartberg-gipfelduell",
    ]);
    expect(MINIGAME_CATALOG.filter((game) => !game.implemented)).toHaveLength(0);
    expect(MINIGAME_CATALOG.every((game) => game.legacy === false)).toBe(true);
    expect(LEGACY_MINIGAMES).toHaveLength(8);
    expect(LEGACY_MINIGAMES.every((game) => game.implemented && game.legacy)).toBe(true);
  });

  it("hält CatalogGameId, LegacyGameId und AnyGameId ohne Überschneidung", () => {
    const catalogIds = new Set<string>(MINIGAME_CATALOG.map((game) => game.id));
    const legacyIds = new Set<string>(LEGACY_MINIGAMES.map((game) => game.id));
    expect(catalogIds.size).toBe(30);
    expect(legacyIds.size).toBe(8);
    const overlap = [...catalogIds].filter((id) => legacyIds.has(id));
    expect(overlap).toEqual([]);
    expect(catalogIds.size + legacyIds.size).toBe(38);
  });
});
