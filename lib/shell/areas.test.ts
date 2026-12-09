import { describe, expect, it } from "vitest";
import {
  AREAS,
  AREA_COUNT,
  areaAnnouncement,
  areaAt,
  clampArea,
  nextArea,
} from "./areas";

const KNOWN_ROUTES = [
  "/heute",
  "/haushalt",
  "/bereich/muell",
  "/bereich/spiele",
  "/bereich/charaktere",
  "/bereich/einstellungen",
  "/haus",
  "/muell",
  "/figur",
  "/einstellungen",
  "/familieparty",
  "/spiele/welt",
  "/wo-liegt-was",
  "/woche",
  "/verlauf",
  "/einkauf",
  "/verwaltung",
];

describe("Bereiche der Konsole", () => {
  it("hat sechs Bereiche in fester Reihenfolge", () => {
    expect(AREA_COUNT).toBe(6);
    expect(AREAS.map((area) => area.id)).toEqual([
      "heute",
      "spiele",
      "haushalt",
      "muell",
      "charaktere",
      "einstellungen",
    ]);
    expect(AREAS.map((area) => area.order)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("gibt jedem Bereich Titel, Satz und ein gültiges Ziel", () => {
    for (const area of AREAS) {
      expect(area.title.length).toBeGreaterThan(2);
      expect(area.sentence.length).toBeGreaterThan(10);
      expect(area.href.startsWith("/")).toBe(true);
      expect(area.image.startsWith("/kulissen/")).toBe(true);
      expect(area.image.endsWith(".jpg")).toBe(true);
      expect(KNOWN_ROUTES).toContain(area.href);
    }
  });

  it("hat kein Ziel doppelt", () => {
    const hrefs = AREAS.map((area) => area.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("verlinkt in den Spielen FamilieParty, Spielewelt und Wo liegt was", () => {
    const spiele = AREAS.find((area) => area.id === "spiele")!;
    expect(spiele.links).toHaveLength(3);
    const hrefs = spiele.links!.map((link) => link.href).filter(Boolean);
    expect(hrefs).toEqual(["/familieparty", "/spiele/welt", "/wo-liegt-was"]);
    for (const link of spiele.links!) {
      if (link.href) expect(KNOWN_ROUTES).toContain(link.href);
    }
  });
});

describe("nextArea", () => {
  it("läuft vorwärts um", () => {
    expect(nextArea(0, 1)).toBe(1);
    expect(nextArea(4, 1)).toBe(5);
    expect(nextArea(5, 1)).toBe(0);
  });

  it("läuft rückwärts um", () => {
    expect(nextArea(0, -1)).toBe(5);
    expect(nextArea(1, -1)).toBe(0);
    expect(nextArea(5, -1)).toBe(4);
  });

  it("bewegt sich ohne Richtung nicht", () => {
    expect(nextArea(3, 0)).toBe(3);
  });

  it("kommt mit beliebigen Zählern und Indizes zurecht", () => {
    expect(nextArea(2, 1, 3)).toBe(0);
    expect(nextArea(2, -1, 3)).toBe(1);
    expect(nextArea(9, 1, 6)).toBe(4);
    expect(nextArea(0, 1, 0)).toBe(0);
    expect(nextArea(Number.NaN, 1)).toBe(1);
  });

  it("bleibt nach sechs Schritten wieder am Anfang", () => {
    let index = 0;
    for (let step = 0; step < AREA_COUNT; step += 1) index = nextArea(index, 1);
    expect(index).toBe(0);
  });
});

describe("Sichten auf einen Bereich", () => {
  it("begrenzt Indizes", () => {
    expect(clampArea(-3)).toBe(0);
    expect(clampArea(99)).toBe(5);
    expect(areaAt(99).id).toBe("einstellungen");
  });

  it("sagt den aktiven Bereich an", () => {
    expect(areaAnnouncement(0)).toBe("Bereich 1 von 6: Heute");
    expect(areaAnnouncement(2)).toBe("Bereich 3 von 6: Haushalt");
    expect(areaAnnouncement(5)).toBe("Bereich 6 von 6: Einstellungen");
  });
});
