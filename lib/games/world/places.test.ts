import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { WORLD_PINS, WORLD_PLACES, worldGamePlaces } from "./places";

const APPROVED = [
  "local-laube",
  "local-bukowski",
  "local-marktplatz",
  "local-museum",
  "local-audi-forum",
  "local-stadtpark",
  "local-scheuerberg",
  "local-ballei",
  "local-scala",
  "local-schleuse-horkheim",
];

describe("Weltkarte M1 – Ortsmodell", () => {
  it("enthält genau die zehn freigegebenen Pins und keine doppelten IDs", () => {
    expect(APPROVED).toHaveLength(10);
    expect(WORLD_PINS).toHaveLength(10);
    for (const id of APPROVED) {
      expect(WORLD_PINS.some((place) => place.id === id)).toBe(true);
    }
    const ids = WORLD_PLACES.map((place) => place.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("setzt keine zwei Pins exakt auf dieselbe Koordinate", () => {
    const keys = WORLD_PINS.map((place) => `${place.lat},${place.lon}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("hat für jeden Pin Koordinaten, Fakten, Zeiten und eine Quelle", () => {
    for (const place of WORLD_PINS) {
      expect(typeof place.lat).toBe("number");
      expect(typeof place.lon).toBe("number");
      expect(place.lat).toBeGreaterThanOrEqual(-90);
      expect(place.lat).toBeLessThanOrEqual(90);
      expect(place.lon).toBeGreaterThanOrEqual(-180);
      expect(place.lon).toBeLessThanOrEqual(180);
      expect(place.facts.length).toBeGreaterThan(0);
      expect(place.bestTime?.length).toBeGreaterThan(0);
      expect(place.avoidTime?.length).toBeGreaterThan(0);
      expect(place.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(place.opening?.source).toBeTruthy();
    }
  });

  it("gibt Pending-Orten kein Bild und keinen Credit", () => {
    const pending = WORLD_PINS.filter((place) => place.photoPending);
    expect(pending.length).toBeGreaterThan(0);
    for (const place of pending) {
      expect(place.photo).toBeUndefined();
      expect(JSON.stringify(place)).not.toContain("commons.wikimedia.org");
    }
  });

  it("prüft jedes vorhandene Foto und seinen vollständigen Nachweis", () => {
    for (const place of WORLD_PINS.filter((entry) => !entry.photoPending)) {
      expect(place.photo).toBeTruthy();
      expect(existsSync(join(process.cwd(), "public", place.photo!.src))).toBe(true);
      expect(place.photo!.credit.source.length).toBeGreaterThan(0);
      expect(place.photo!.credit.license.length).toBeGreaterThan(0);
      expect(place.photo!.credit.author.length).toBeGreaterThan(0);
      expect(place.photo!.credit.url.length).toBeGreaterThan(0);
    }
  });

  it("gibt dem Weindorf keinen zweiten Pin auf dem Marktplatz", () => {
    const weindorf = WORLD_PLACES.find((place) => place.id === "local-weindorf");
    expect(weindorf?.mapPin).toBe(false);
    expect(weindorf?.lat).toBeUndefined();
    expect(weindorf?.lon).toBeUndefined();
    expect(weindorf?.pinNote).toContain("Marktplatz");
  });

  it("hält Marstall intern: kein Pin, keine Adresse, keine Koordinaten", () => {
    const privatePlace = WORLD_PLACES.find((place) => place.id === "local-marstall");
    expect(privatePlace).toBeTruthy();
    expect(privatePlace?.mapPin).toBe(false);
    expect(privatePlace?.internalOnly).toBe(true);
    expect(privatePlace?.private).toBe(true);
    expect(privatePlace?.address).toBeUndefined();
    expect(privatePlace?.lat).toBeUndefined();
    expect(privatePlace?.lon).toBeUndefined();
    expect(privatePlace?.photo).toBeUndefined();
    expect(JSON.stringify(privatePlace)).not.toContain("49E");
    expect(JSON.stringify(privatePlace)).not.toContain("Marstallstraße");
  });

  it("übersetzt nur Pins ins Spiel und lässt Pending-Bilder leer", () => {
    const game = worldGamePlaces();
    expect(game).toHaveLength(10);
    expect(game.some((place) => place.id === "local-weindorf")).toBe(false);
    for (const place of game) {
      if (place.photoPending) {
        expect(place.questionImage).toBeUndefined();
        expect(place.answerImage).toBeUndefined();
        expect(place.credit).toBeUndefined();
      }
    }
  });

  it("verweist in den alten Spieldaten auf keine der vier gelöschten Dateien", () => {
    const raw = readFileSync("data/wo-liegt-was/places.json", "utf8");
    const old = JSON.parse(raw) as { places: { id: string; photoPending?: boolean; credit?: unknown; questionImage?: string }[] };
    for (const id of ["local-shooters", "local-kesselhaus"]) {
      const place = old.places.find((entry) => entry.id === id);
      expect(place?.photoPending).toBe(true);
      expect(place?.credit).toBeUndefined();
      expect(place?.questionImage).toBeUndefined();
    }
    for (const file of [
      "local-laube.jpg",
      "local-marstall.jpg",
      "local-shooters.jpg",
      "local-kesselhaus.jpg",
    ]) {
      expect(raw).not.toContain(file);
    }
    expect(raw).not.toContain('"local-marstall"');
  });
});
