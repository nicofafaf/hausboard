import { describe, expect, it } from "vitest";
import { WORLD_PINS } from "./places";
import {
  MAP_CENTER,
  layoutPins,
  matchesPlace,
  normalizeSearch,
  projectPlace,
} from "./map";

describe("Weltkarte M2 – Projektion und Suche", () => {
  it("normalisiert Umlaute, ß und beliebte Ersatzschreibweisen", () => {
    expect(normalizeSearch("Böckingen")).toBe("bockingen");
    expect(normalizeSearch("Hafenstraße")).toBe("hafenstrasse");
    expect(matchesPlace(WORLD_PINS.find((place) => place.id === "local-laube")!, "bockingen")).toBe(true);
    expect(matchesPlace(WORLD_PINS.find((place) => place.id === "local-laube")!, "böckingen")).toBe(true);
    expect(matchesPlace(WORLD_PINS.find((place) => place.id === "local-laube")!, "boeckingen")).toBe(true);
    expect(matchesPlace(WORLD_PINS.find((place) => place.id === "local-laube")!, "strasse")).toBe(false);
  });

  it("findet Orte über Name, Kategorie und Adresse", () => {
    const museum = WORLD_PINS.find((place) => place.id === "local-museum")!;
    expect(matchesPlace(museum, "museum")).toBe(true);
    expect(matchesPlace(museum, "kultur")).toBe(true);
    expect(matchesPlace(museum, "deutschordensplatz")).toBe(true);
    expect(matchesPlace(museum, "laube")).toBe(false);
  });

  it("projiziert alle Pins in die runde Scheibe und dreht sie um den Mittelpunkt", () => {
    for (const place of WORLD_PINS) {
      const point = projectPlace(place, -14, 1);
      expect(point.x).toBeGreaterThanOrEqual(3);
      expect(point.x).toBeLessThanOrEqual(97);
      expect(point.y).toBeGreaterThanOrEqual(3);
      expect(point.y).toBeLessThanOrEqual(97);
    }
    const center = projectPlace({ lat: MAP_CENTER.lat, lon: MAP_CENTER.lon }, 137, 1);
    expect(center.x).toBeCloseTo(50, 5);
    expect(center.y).toBeCloseTo(50, 5);
  });

  it("löst Kollisionen auf, ohne den echten Punkt zu verlieren", () => {
    const pins = layoutPins(WORLD_PINS, -14, 1);
    expect(pins).toHaveLength(WORLD_PINS.length);
    expect(new Set(pins.map((pin) => `${pin.point.x},${pin.point.y}`)).size).toBe(pins.length);
    for (const pin of pins) {
      expect(pin.truth).toEqual(projectPlace(pin.place, -14, 1));
      expect(Math.hypot(pin.point.x - pin.truth.x, pin.point.y - pin.truth.y)).toBeLessThan(50);
    }
  });
});
