import { describe, expect, it } from "vitest";
import { applyFamilyMinigameInput, evaluateFamilyMinigame, familyMinigamePhone, familyMinigameTv, startFamilyMinigameRun } from "./framework";
import type { FamilyMinigamePlayer } from "./types";
import {
  PEGELDUELL_ABSTAND_CM,
  PEGELDUELL_FAHNE_A_CM,
  PEGELDUELL_FAHNE_B_CM,
  PEGELDUELL_QUELLE,
  PEGELDUELL_RUNDEN_MS,
  pegelduellAbweichung,
} from "./minigame-29-neckarsteg-pegelduell";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

function start() {
  return startFamilyMinigameRun("karte-29-neckarsteg-pegelduell", [A, B], T, () => 0.3, 1, {
    mode: "duel",
    teams: { [A.id]: "rot", [B.id]: "blau" },
  });
}

describe("Karte 29 – Neckarsteg: Pegelduell", () => {
  it("nimmt echte Pegelwerte mit Quelle", () => {
    expect(PEGELDUELL_FAHNE_A_CM).toBe(0);
    expect(PEGELDUELL_FAHNE_B_CM).toBe(218);
    expect(PEGELDUELL_ABSTAND_CM).toBe(218);
    expect(PEGELDUELL_QUELLE).toContain("PEGELONLINE");
    expect(PEGELDUELL_QUELLE).toContain("218 cm");
  });

  it("lässt beide gleichzeitig schätzen und wertet die kleinste Abweichung", () => {
    const w = start();
    const state = w.run.state as { playAt: number };
    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "estimate", value: 218 }, state.playAt + 100);
    run = applyFamilyMinigameInput(run, B.id, { kind: "estimate", value: 250 }, state.playAt + 120);
    expect(pegelduellAbweichung(run.state as never, A.id, 0)).toBe(0);
    expect(pegelduellAbweichung(run.state as never, B.id, 0)).toBe(32);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.winnerIds).toEqual([A.id]);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(2);
    expect(evaluation.solution).toContain("218 cm");
  });

  it("erteilt bei gleicher Schätzung keinem den Sieg und lässt das Stechen entscheiden", () => {
    const w = start();
    const state = w.run.state as { playAt: number };
    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "estimate", value: 210 }, state.playAt + 100);
    run = applyFamilyMinigameInput(run, B.id, { kind: "estimate", value: 210 }, state.playAt + 120);
    const ohneStechen = evaluateFamilyMinigame(run, state.playAt + PEGELDUELL_RUNDEN_MS - 10);
    expect(ohneStechen.tiedTop).toBe(true);
    expect(Object.values(ohneStechen.awards)).toEqual([5, 5]);

    // Stechen in der zweiten Runde: Anna trifft, Bert liegt daneben.
    const stechen = state.playAt + PEGELDUELL_RUNDEN_MS + 200;
    run = applyFamilyMinigameInput(run, A.id, { kind: "estimate", value: 218 }, stechen);
    run = applyFamilyMinigameInput(run, B.id, { kind: "estimate", value: 260 }, stechen + 20);
    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.winnerIds).toEqual([A.id]);
    expect(evaluation.rows.find((row) => row.playerId === A.id)?.label).toContain("Stechen 0 cm");
  });

  it("gibt eine Schätzung je Runde und Person ab", () => {
    const w = start();
    const state = w.run.state as { playAt: number };
    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "estimate", value: 200 }, state.playAt + 100);
    run = applyFamilyMinigameInput(run, A.id, { kind: "estimate", value: 250 }, state.playAt + 200);
    expect((run.state as { schaetzungen: unknown[] }).schaetzungen).toHaveLength(1);
    const phone = familyMinigamePhone(run, A.id, state.playAt + 300)!;
    expect(phone.disabled).toBe(true);
    expect(phone.mode).toBe("slider");
    expect(phone.unit).toBe("cm");
    // Die erste Runde zeigt die Teilung, erst das Stechen blendet sie aus.
    const ersteRunde = familyMinigamePhone(w.run, B.id, state.playAt + 100)!;
    expect(ersteRunde.detail).toContain("Runde 1 von 2");
  });

  it("zeigt die Fähnchen mit Skala und im Stechen ohne Teilung", () => {
    const w = start();
    const state = w.run.state as { playAt: number };
    const erste = familyMinigameTv(w.run, state.playAt + 100);
    expect(erste.cells).toHaveLength(16);
    expect(erste.cells.filter((cell) => cell.tone === "mark")).toHaveLength(2);
    expect(erste.cells.some((cell) => cell.label.startsWith("220"))).toBe(true);

    const stechen = familyMinigameTv(w.run, state.playAt + PEGELDUELL_RUNDEN_MS + 100);
    expect(stechen.cells.every((cell) => !/^\d+/.test(cell.label))).toBe(true);
    expect(stechen.instruction).toContain("Stechen");
  });
});
