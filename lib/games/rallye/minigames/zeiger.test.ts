import { describe, expect, it } from "vitest";
import {
  applyMinigameInput,
  beginMinigame,
  evaluateMinigame,
  pointsForResult,
} from "./framework";
import { ZEIGER_PERIOD_MS, zeigerPosition, type ZeigerState } from "./zeiger";

const NOW = 1_800_000_000_000;
const PLAYERS = [
  { id: "p:a", name: "Nico" },
  { id: "p:b", name: "Selina" },
];

/** Startet eine Runde mit festem Versatz 0: Der Zeiger beginnt links am Rand. */
function run() {
  return beginMinigame("zeiger", PLAYERS, () => 0, NOW);
}

/** Zeitpunkt, zu dem der Zeiger bei Versatz 0 genau in der Mitte steht. */
const MITTE = NOW + ZEIGER_PERIOD_MS / 4;

describe("Zeiger stoppen", () => {
  it("wertet den Abstand zur Mitte aus und vergibt 2 und 1 Punkt", () => {
    let current = applyMinigameInput(run(), "p:a", { kind: "stop" }, MITTE);
    current = applyMinigameInput(current, "p:b", { kind: "stop" }, NOW + 10);

    const result = evaluateMinigame(current, NOW + 10_000);
    expect(result.rows[0].playerId).toBe("p:a");
    expect(result.rows[0].score).toBe(1000);
    expect(result.rows[0].label).toContain("0 % aus der Mitte");
    expect(pointsForResult(result)).toEqual({ "p:a": 2, "p:b": 1 });
  });

  it("teilt die Punkte bei Gleichstand", () => {
    let current = applyMinigameInput(run(), "p:a", { kind: "stop" }, MITTE);
    current = applyMinigameInput(current, "p:b", { kind: "stop" }, MITTE);
    const result = evaluateMinigame(current, NOW + 10_000);
    expect(result.tiedTop).toBe(true);
    expect(pointsForResult(result)).toEqual({ "p:a": 2, "p:b": 2 });
  });

  it("nimmt Eingaben außerhalb des Zeitfensters nicht an", () => {
    const current = run();
    expect(() => applyMinigameInput(current, "p:a", { kind: "stop" }, NOW - 1)).toThrow();
    expect(() => applyMinigameInput(current, "p:a", { kind: "stop" }, NOW + 10_001)).toThrow();
    expect(() => applyMinigameInput(current, "p:fremd", { kind: "stop" }, NOW + 10)).toThrow();
  });

  it("lässt keine zweite Eingabe und keine Client-Position zu", () => {
    let current = applyMinigameInput(run(), "p:a", { kind: "stop" }, MITTE);
    const first = (current.state as ZeigerState).stops["p:a"];
    current = applyMinigameInput(current, "p:a", { kind: "stop" }, NOW + 900);
    expect((current.state as ZeigerState).stops["p:a"]).toBe(first);
    // Tippen ist keine Stopp-Eingabe und ändert nichts.
    current = applyMinigameInput(current, "p:b", { kind: "tap" }, NOW + 100);
    expect((current.state as ZeigerState).stops["p:b"]).toBeNull();
    expect(evaluateMinigame(current, NOW + 10_000).rows.find((row) => row.playerId === "p:b")?.valid).toBe(
      false,
    );
  });

  it("bleibt zwischen -1 und 1 und ist bei jedem Versatz stetig", () => {
    let previous = zeigerPosition(0);
    for (let ms = 1; ms <= ZEIGER_PERIOD_MS * 2; ms += 1) {
      const value = zeigerPosition(ms);
      expect(value).toBeGreaterThanOrEqual(-1);
      expect(value).toBeLessThanOrEqual(1);
      expect(Math.abs(value - previous)).toBeLessThan(0.01);
      previous = value;
    }
  });
});
