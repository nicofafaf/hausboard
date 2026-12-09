import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALL_PLACES,
  type Place,
  createPinGame,
  goldRadiusKm,
  haversineKm,
  loadPlaces,
  mapPoint,
  mapPointToLatLon,
  nextPlace,
  pickPlaces,
  resolvePlace,
  scorePlace,
  screenToGeo,
  setPin,
  totalScores,
  zoomStep,
} from "./logic";

const now = 1_800_000_000_000;

function place(id: string, lat: number, lon: number, bucket: Place["bucket"] = "world"): Place {
  return {
    id,
    name: id,
    bucket,
    lat,
    lon,
    zoomStart: bucket === "world" ? 1 : 2,
    zoomMax: 4,
    questionImage: "/q.jpg",
    answerImage: "/a.jpg",
    resolution: "Satz zum Ort.",
    credit: { source: "Test", license: "CC0", author: "Test", url: "/q.jpg" },
    altText: "Testbild",
    photoPending: false,
  };
}

describe("Wo liegt was? – Geo und Wertung", () => {
  it("rechnet Haversine gegen drei Referenzstrecken", () => {
    const berlin = { lat: 52.52, lon: 13.405 };
    const hamburg = { lat: 53.5511, lon: 9.9937 };
    expect(haversineKm(berlin, hamburg)).toBeCloseTo(255, 0);
    expect(haversineKm(berlin, berlin)).toBe(0);
    const paris = { lat: 48.8566, lon: 2.3522 };
    const newYork = { lat: 40.7128, lon: -74.006 };
    expect(haversineKm(paris, newYork)).toBeCloseTo(5837, 0);
  });

  it("setzt den Pin nach dem Zoomen an derselben Koordinate", () => {
    const location = place("horkheim", 49.117, 9.154, "local");
    let state = createPinGame([location], now);
    state = zoomStep(state, 1, now);
    state = zoomStep(state, 1, now + 601);
    expect(state.zoom).toBe(4);
    state = setPin(state, "p:1", { lat: 49.12, lon: 9.16 }, now + 1_000);
    expect(state.pins["p:1"]).toEqual({ lat: 49.12, lon: 9.16 });
    expect(state.submitted["p:1"]).toBe(true);
  });

  it("Handy und TV ergeben bei gleicher Stelle dieselbe Distanz", () => {
    const location = place("schwetzingen", 49.386, 8.574, "local");
    const phone = setPin(createPinGame([location], now), "p:1", { lat: 49.39, lon: 8.58 }, now);
    const tv = setPin(createPinGame([location], now), "p:1", { lat: 49.39, lon: 8.58 }, now);
    expect(haversineKm(phone.pins["p:1"], location)).toBe(
      haversineKm(tv.pins["p:1"], location),
    );
    expect(phone.zoom).toBe(tv.zoom);
  });

  it("sperrt jeden Zoomwechsel für 0,6 Sekunden", () => {
    let state = createPinGame([place("a", 0, 0)], now);
    state = zoomStep(state, 1, now);
    expect(state.zoom).toBe(2);
    expect(state.zoomLockedUntil).toBe(now + 600);
    state = zoomStep(state, 1, now + 200);
    expect(state.zoom).toBe(2);
    state = zoomStep(state, 1, now + 600);
    expect(state.zoom).toBe(3);
  });

  it("wertet 8/5/3/2 und teilt exakt gleiche Distanzen", () => {
    const location = place("ziel", 0, 0);
    let state = createPinGame([location], now);
    state = setPin(state, "a", { lat: 0, lon: 0 }, now);
    state = setPin(state, "b", { lat: 0, lon: 0 }, now);
    state = setPin(state, "c", { lat: 1, lon: 0 }, now);
    state = setPin(state, "d", { lat: 2, lon: 0 }, now);
    const rows = scorePlace(state, ["a", "b", "c", "d"]);
    expect(rows.find((row) => row.playerId === "a")?.points).toBe(6.5);
    expect(rows.find((row) => row.playerId === "b")?.points).toBe(6.5);
    expect(rows.find((row) => row.playerId === "c")?.points).toBe(3);
    expect(rows.find((row) => row.playerId === "d")?.points).toBe(2);
  });

  it("gibt den Goldring nur einmal pro Minispiel", () => {
    const location = place("gold", 50, 9, "dach");
    let state = createPinGame([location], now);
    state = setPin(state, "a", { lat: 50.001, lon: 9.001 }, now);
    state = resolvePlace(state, ["a"], now);
    expect(state.goldAwarded).toBe(true);
    const second = nextPlace(state, now + 1);
    const scoredAgain = resolvePlace(
      setPin(second, "a", { lat: 50, lon: 9 }, now + 2),
      ["a"],
      now + 2,
    );
    expect(scoredAgain.goldAwarded).toBe(true);
    expect(goldRadiusKm("local")).toBe(0.2);
    expect(goldRadiusKm("world")).toBe(25);
  });

  it("wertet die Summe über mehrere Orte", () => {
    const a = place("a", 0, 0);
    const b = place("b", 10, 10);
    let state = createPinGame([a, b], now);
    state = setPin(state, "p:1", { lat: 0, lon: 0 }, now);
    state = resolvePlace(state, ["p:1"], now);
    expect(totalScores(state, ["p:1"])["p:1"]).toBe(8);
    state = nextPlace(state, now + 1);
    state = setPin(state, "p:1", { lat: 10, lon: 10 }, now + 2);
    state = resolvePlace(state, ["p:1"], now + 2);
    expect(totalScores(state, ["p:1"])["p:1"]).toBe(16);
  });

  it("lehnt einen Ort ohne vollständige Lizenzangabe ab", () => {
    const valid = place("ok", 0, 0);
    const invalid = { ...place("ohne", 1, 1), credit: { source: "x" } };
    const loaded = loadPlaces([valid, invalid]);
    expect(loaded.map((entry) => entry.id)).toEqual(["ok"]);
    expect(ALL_PLACES.length).toBeGreaterThanOrEqual(60);
    for (const entry of ALL_PLACES) {
      if (entry.photoPending) {
        expect(entry.credit).toBeUndefined();
        continue;
      }
      expect(entry.credit?.license.length).toBeGreaterThan(0);
      expect(entry.credit?.author.length).toBeGreaterThan(0);
    }
  });

  it("lässt Pending-Orte ohne Bild und Credit zu, aber nie mit einem falschen Nachweis", () => {
    const pending = {
      ...place("pending", 49.19, 9.22),
      questionImage: undefined,
      answerImage: undefined,
      credit: undefined,
      photoPending: true,
    };
    expect(loadPlaces([pending]).map((entry) => entry.id)).toEqual(["pending"]);
    expect(
      loadPlaces([{ ...pending, credit: { source: "x" } }]),
    ).toHaveLength(0);
    expect(loadPlaces([{ ...pending, questionImage: "/falsch.jpg" }])).toHaveLength(0);
  });

  it("hat für jeden Ort mit Foto ein eigenes Bild und einen vollständigen Nachweis", () => {
    const withPhoto = ALL_PLACES.filter((entry) => !entry.photoPending);
    const images = withPhoto.map((entry) => entry.questionImage);
    expect(new Set(images).size).toBe(withPhoto.length);
    for (const entry of withPhoto) {
      expect(entry.answerImage).toBe(entry.questionImage);
      expect(entry.questionImage).toBeTruthy();
      expect(existsSync(join(process.cwd(), "public", entry.questionImage!))).toBe(true);
      expect(entry.credit?.source).toBe("Wikimedia Commons");
      expect(entry.credit?.url).toContain("commons.wikimedia.org/wiki/File:");
      expect(entry.credit?.license.length).toBeGreaterThan(0);
      expect(entry.credit?.author.length).toBeGreaterThan(0);
    }
  });

  it("zieht ohne Doppelte, nie zwei gleiche Töpfe hintereinander und lokal nur mit Haushalt", () => {
    const pool = [
      place("w1", 0, 0, "world"),
      place("w2", 1, 1, "world"),
      place("d1", 2, 2, "dach"),
      place("d2", 3, 3, "dach"),
      place("l1", 4, 4, "local"),
    ];
    const withoutLocal = pickPlaces(pool, 4, { hasLocalPlayer: false, random: () => 0.1 });
    expect(withoutLocal.some((entry) => entry.bucket === "local")).toBe(false);
    const withLocal = pickPlaces(pool, 5, { hasLocalPlayer: true, random: () => 0.99 });
    expect(new Set(withLocal.map((entry) => entry.id)).size).toBe(withLocal.length);
    for (let index = 1; index < withLocal.length; index += 1) {
      expect(withLocal[index].bucket).not.toBe(withLocal[index - 1].bucket);
    }
  });

  it("projiziert Weltkoordinaten verlustfrei in die Karte", () => {
    expect(mapPoint(0, 0)).toEqual({ x: 500, y: 250 });
    expect(mapPoint(90, -180)).toEqual({ x: 0, y: 0 });
    expect(mapPointToLatLon(500, 250)).toEqual({ lat: 0, lon: 0 });
  });

  it("trifft nach dem Zoomen dieselbe Stelle wie vorher", () => {
    const target = { lat: 49.14, lon: 9.21 };
    const center = mapPoint(51, 10);
    for (const scale of [1, 2.4, 6, 14]) {
      const point = mapPoint(target.lat, target.lon);
      const screenX = point.x * scale + (500 - center.x * scale);
      const screenY = point.y * scale + (250 - center.y * scale);
      const hit = screenToGeo(screenX, screenY, center, scale);
      expect(hit.lat).toBeCloseTo(target.lat, 6);
      expect(hit.lon).toBeCloseTo(target.lon, 6);
    }
  });
});
