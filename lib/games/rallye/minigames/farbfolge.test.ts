import { describe, expect, it } from "vitest";
import {
  applyMinigameInput,
  beginMinigame,
  evaluateMinigame,
  minigameReihe,
  pointsForResult,
} from "./framework";
import { FARBFOLGE_GROW_MS, FARBFOLGE_MAX, type FarbfolgeState } from "./farbfolge";

const NOW = 1_800_000_000_000;
const PLAYERS = [
  { id: "p:a", name: "Nico" },
  { id: "p:b", name: "Selina" },
];

/** random() = 0 ergibt eine Reihe aus lauter Farbe 0. */
function run() {
  return beginMinigame("farbfolge", PLAYERS, () => 0, NOW);
}

describe("Farbfolge", () => {
  it("zeigt anfangs nur die erste Farbe und gibt danach eine mehr frei", () => {
    const current = run();
    expect(minigameReihe(current, NOW)).toEqual([0]);
    expect(minigameReihe(current, NOW + FARBFOLGE_GROW_MS)).toEqual([0, 0]);
    expect(minigameReihe(current, NOW + FARBFOLGE_GROW_MS * 20)).toHaveLength(FARBFOLGE_MAX);
  });

  it("prüft die Reihenfolge auf dem Server und wertet die tiefste Stelle aus", () => {
    let current = applyMinigameInput(run(), "p:a", { kind: "farbe", value: 0 }, NOW + 10);
    current = applyMinigameInput(
      current,
      "p:a",
      { kind: "farbe", value: 0 },
      NOW + FARBFOLGE_GROW_MS,
    );
    current = applyMinigameInput(current, "p:b", { kind: "farbe", value: 1 }, NOW + 20);

    const result = evaluateMinigame(current, NOW + 45_000);
    expect(result.rows[0].playerId).toBe("p:a");
    expect(result.rows[0].score).toBe(2);
    expect(result.rows[1].score).toBe(0);
    expect(pointsForResult(result)).toEqual({ "p:a": 2, "p:b": 1 });
  });

  it("setzt nach einem Fehler zurück, behält aber die beste Tiefe", () => {
    let current = applyMinigameInput(run(), "p:a", { kind: "farbe", value: 0 }, NOW + 10);
    expect((current.state as FarbfolgeState).progress["p:a"].index).toBe(1);
    // Erst wenn die zweite Farbe sichtbar ist, wird eine falsche Eingabe geprüft.
    current = applyMinigameInput(
      current,
      "p:a",
      { kind: "farbe", value: 3 },
      NOW + FARBFOLGE_GROW_MS + 10,
    );
    const entry = (current.state as FarbfolgeState).progress["p:a"];
    expect(entry.index).toBe(0);
    expect(entry.best).toBe(1);
    expect(entry.fehler).toBe(1);
  });

  it("sperrt Farben, die noch nicht sichtbar sind, und ungültige Werte", () => {
    const current = run();
    // Sichtbar ist genau eine Farbe; mehr als ein Treffer ist nicht möglich.
    let after = applyMinigameInput(current, "p:a", { kind: "farbe", value: 0 }, NOW + 10);
    after = applyMinigameInput(after, "p:a", { kind: "farbe", value: 0 }, NOW + 20);
    expect((after.state as FarbfolgeState).progress["p:a"].index).toBe(1);
    expect((after.state as FarbfolgeState).progress["p:a"].best).toBe(1);

    const invalid = applyMinigameInput(current, "p:b", { kind: "farbe", value: 9 }, NOW + 30);
    expect((invalid.state as FarbfolgeState).progress["p:b"].fehler).toBe(0);
  });

  it("nimmt Eingaben außerhalb des Zeitfensters nicht an", () => {
    expect(() => applyMinigameInput(run(), "p:a", { kind: "farbe", value: 0 }, NOW - 1)).toThrow();
    expect(() =>
      applyMinigameInput(run(), "p:a", { kind: "farbe", value: 0 }, NOW + 45_001),
    ).toThrow();
    expect(() =>
      applyMinigameInput(run(), "p:fremd", { kind: "farbe", value: 0 }, NOW + 10),
    ).toThrow();
  });

  it("teilt die Punkte, wenn beide gleich weit kommen", () => {
    let current = applyMinigameInput(run(), "p:a", { kind: "farbe", value: 0 }, NOW + 10);
    current = applyMinigameInput(current, "p:b", { kind: "farbe", value: 0 }, NOW + 20);
    const result = evaluateMinigame(current, NOW + 45_000);
    expect(result.tiedTop).toBe(true);
    expect(pointsForResult(result)).toEqual({ "p:a": 2, "p:b": 2 });
  });
});
