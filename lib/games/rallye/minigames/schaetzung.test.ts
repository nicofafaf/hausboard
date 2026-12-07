import { describe, expect, it } from "vitest";
import {
  applyMinigameInput,
  beginMinigame,
  evaluateMinigame,
  pointsForResult,
} from "./framework";
import { SCHAETZFRAGEN, type SchaetzungState } from "./schaetzung";

const NOW = 1_800_000_000_000;
const PLAYERS = [
  { id: "p:a", name: "Nico" },
  { id: "p:b", name: "Selina" },
];

/** random() = 0 wählt die erste Frage; ihre Antwort ist 230 Minuten. */
function run() {
  return beginMinigame("schaetzung", PLAYERS, () => 0, NOW);
}

describe("Schätzfrage", () => {
  it("hat mindestens 20 Fragen mit Einheit und Antwort", () => {
    expect(SCHAETZFRAGEN.length).toBeGreaterThanOrEqual(20);
    for (const frage of SCHAETZFRAGEN) {
      expect(frage.frage.length).toBeGreaterThan(10);
      expect(frage.einheit.length).toBeGreaterThan(0);
      expect(Number.isFinite(frage.antwort)).toBe(true);
    }
    const ids = new Set(SCHAETZFRAGEN.map((frage) => frage.id));
    expect(ids.size).toBe(SCHAETZFRAGEN.length);
  });

  it("nimmt die Frage erst bei der Auflösung in die Anzeige", () => {
    const current = run();
    expect((current.state as SchaetzungState).frage.antwort).toBe(230);
    const result = evaluateMinigame(current, NOW + 30_000);
    expect(result.loesung).toContain("230");
    expect(result.loesung).toContain("Minuten");
  });

  it("wertet den Abstand zur Antwort aus", () => {
    let current = applyMinigameInput(run(), "p:a", { kind: "schaetzung", value: 240 }, NOW + 100);
    current = applyMinigameInput(current, "p:b", { kind: "schaetzung", value: 100 }, NOW + 200);
    const result = evaluateMinigame(current, NOW + 30_000);
    expect(result.rows[0].playerId).toBe("p:a");
    expect(result.rows[0].label).toBe("240 Minuten");
    expect(pointsForResult(result)).toEqual({ "p:a": 2, "p:b": 1 });
  });

  it("teilt die Punkte bei gleichem Abstand", () => {
    let current = applyMinigameInput(run(), "p:a", { kind: "schaetzung", value: 220 }, NOW + 100);
    current = applyMinigameInput(current, "p:b", { kind: "schaetzung", value: 240 }, NOW + 200);
    const result = evaluateMinigame(current, NOW + 30_000);
    expect(result.tiedTop).toBe(true);
    expect(pointsForResult(result)).toEqual({ "p:a": 2, "p:b": 2 });
  });

  it("nimmt Eingaben außerhalb des Zeitfensters nicht an", () => {
    expect(() => applyMinigameInput(run(), "p:a", { kind: "schaetzung", value: 5 }, NOW - 5)).toThrow();
    expect(() =>
      applyMinigameInput(run(), "p:a", { kind: "schaetzung", value: 5 }, NOW + 30_001),
    ).toThrow();
    expect(() =>
      applyMinigameInput(run(), "p:fremd", { kind: "schaetzung", value: 5 }, NOW + 10),
    ).toThrow();
  });

  it("ignoriert ungültige Zahlen und Wertet nur Serverwissen", () => {
    let current = applyMinigameInput(
      run(),
      "p:a",
      { kind: "schaetzung", value: Number.NaN },
      NOW + 10,
    );
    expect((current.state as SchaetzungState).guesses["p:a"]).toBeUndefined();

    current = applyMinigameInput(current, "p:a", { kind: "tap" }, NOW + 20);
    expect((current.state as SchaetzungState).guesses["p:a"]).toBeUndefined();

    current = applyMinigameInput(current, "p:b", { kind: "schaetzung", value: 230 }, NOW + 30);
    const result = evaluateMinigame(current, NOW + 30_000);
    // Nur eine gültige Schätzung: sie bekommt die zwei Punkte, niemand sonst.
    expect(pointsForResult(result)).toEqual({ "p:b": 2 });
    expect(result.rows.find((row) => row.playerId === "p:a")?.valid).toBe(false);
  });
});
