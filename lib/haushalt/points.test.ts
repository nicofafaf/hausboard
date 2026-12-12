import { describe, expect, it } from "vitest";
import { POINT_CHOICES, suggestPoints } from "./taskInput";

describe("Aufwandspunkte", () => {
  it("kennt genau drei Stufen", () => {
    expect(POINT_CHOICES.map((choice) => choice.value)).toEqual([1, 3, 5]);
  });

  it("schlägt Müll klein, Bad normal, Grundreinigung groß vor", () => {
    expect(suggestPoints("Müll raus")).toBe(1);
    expect(suggestPoints("Bad putzen")).toBe(3);
    expect(suggestPoints("Küche grundreinigen")).toBe(5);
  });

  it("nimmt die Notiz mit in den Vorschlag", () => {
    expect(suggestPoints("Frühjahrsputz", "Fenster und Keller")).toBe(5);
    expect(suggestPoints("Aufgabe", "")).toBe(3);
  });
});
