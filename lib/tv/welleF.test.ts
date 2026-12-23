import { describe, expect, it } from "vitest";
import {
  TV_COLOR_KEY_ORDER,
  TV_COLOR_KEY_LABEL,
  TV_COLOR_TARGETS,
  TV_EMPTY,
  TV_FOCUS_COLOR,
  TV_FOCUS_WIDTH_PX,
  TV_TRANSITION_MS,
  colorKeyFromEvent,
  colorTargetsForPath,
  normalizeTvPath,
} from "./welleF";

const STUFEN = [
  "/tv",
  "/tv/buehne",
  "/tv/zug",
  "/tv/kisten",
  "/tv/chronik",
  "/tv/budget",
  "/tv/muell",
  "/tv/sonntag",
  "/tv/haus",
  "/tv/essen",
  "/tv/erinnerung",
  "/tv/familieparty",
  "/tv/koppeln",
];

describe("Welle F: Farbtasten", () => {
  it("gibt es auf jeder TV-Stufe und deckt alle vier Farben ab", () => {
    for (const stufe of STUFEN) {
      const targets = TV_COLOR_TARGETS[stufe];
      expect(targets, stufe).toBeDefined();
      expect(targets.map((entry) => entry.key)).toEqual(TV_COLOR_KEY_ORDER);
      for (const entry of targets) {
        expect(entry.label.length).toBeGreaterThan(0);
        expect(entry.label.length).toBeLessThanOrEqual(12);
        expect(entry.selector.length).toBeGreaterThan(0);
      }
    }
  });

  it("benennt die vier Farben kurz und deutlich", () => {
    expect(TV_COLOR_KEY_LABEL).toEqual({
      red: "Rot",
      green: "Grün",
      yellow: "Gelb",
      blue: "Blau",
    });
  });

  it("normalisiert Pfade und fällt auf /tv zurück", () => {
    expect(normalizeTvPath("/tv/buehne/")).toBe("/tv/buehne");
    expect(normalizeTvPath("/tv/haus?x=1")).toBe("/tv/haus");
    expect(normalizeTvPath("")).toBe("/tv");
    expect(colorTargetsForPath("/tv/unbekannt")).toEqual(TV_COLOR_TARGETS["/tv"]);
  });

  it("erkennt Tastendrücke der Fernbedienung und des Browsers", () => {
    expect(colorKeyFromEvent({ key: "r" })).toBe("red");
    expect(colorKeyFromEvent({ key: "G" })).toBe("green");
    expect(colorKeyFromEvent({ key: "y" })).toBe("yellow");
    expect(colorKeyFromEvent({ key: "b" })).toBe("blue");
    expect(colorKeyFromEvent({ key: "F1" })).toBe("red");
    expect(colorKeyFromEvent({ key: "F2" })).toBe("green");
    expect(colorKeyFromEvent({ key: "F3" })).toBe("yellow");
    expect(colorKeyFromEvent({ key: "F4" })).toBe("blue");
    expect(colorKeyFromEvent({ key: "ColorF0Red" })).toBe("red");
    expect(colorKeyFromEvent({ key: "ColorF1Green" })).toBe("green");
    expect(colorKeyFromEvent({ key: "ColorF2Yellow" })).toBe("yellow");
    expect(colorKeyFromEvent({ key: "ColorF3Blue" })).toBe("blue");
    expect(colorKeyFromEvent({ keyCode: 403 })).toBe("red");
    expect(colorKeyFromEvent({ keyCode: 406 })).toBe("blue");
    expect(colorKeyFromEvent({ key: "Enter" })).toBeNull();
    expect(colorKeyFromEvent({ key: "ArrowRight" })).toBeNull();
  });
});

describe("Welle F: harte Regeln", () => {
  it("nutzt 380 ms, Messing-Fokusring 3 px", () => {
    expect(TV_TRANSITION_MS).toBe(380);
    expect(TV_FOCUS_COLOR).toBe("#c9a227");
    expect(TV_FOCUS_WIDTH_PX).toBe(3);
  });

  it("hat für jeden Leerzustand einen ganzen Satz mit nächstem Schritt", () => {
    for (const [name, text] of Object.entries(TV_EMPTY)) {
      expect(text.endsWith("."), name).toBe(true);
      expect(text.split(" ").length, name).toBeGreaterThan(5);
      expect(/Handy|Verwalten|Karte|Bildschirm/.test(text), name).toBe(true);
    }
  });
});
