import { describe, expect, it, beforeEach } from "vitest";
import {
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhone,
  familyMinigamePracticeMs,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./framework";
import {
  familyPartyRecordRows,
  personalBest,
  resetFamilyPartyRecords,
  writeFamilyPartyRecords,
} from "../records";
import type { FamilyMinigamePlayer } from "./types";
import { DEUTSCHHOF_SLOT_MS, DEUTSCHHOF_SPERRE_MS, deutschhofSlot } from "./minigame-09-deutschhof-was-passt-nicht";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

type DeutschhofState = { puzzles: { wrong: number }[] };

function start(practice = false) {
  return startFamilyMinigameRun("karte-09-deutschhof-was-passt-nicht", [A, B], T, () => 0.4, 1, {
    practice,
  });
}

function wrongOf(state: unknown, slot: number): number {
  return (state as DeutschhofState).puzzles[slot].wrong;
}

describe("Karte 09 · Deutschhof: Was passt nicht?", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("sperrt nach einem Fehltipp 200 ms und wertet nur Treffer", () => {
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(8_000);
    const at = w.countdownEndsAt + 100;
    expect(deutschhofSlot(w.run.state as never, at)).toBe(0);
    const falsch = (wrongOf(w.run.state, 0) + 1) % 6;

    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "cell", index: falsch }, at);
    const gesperrt = evaluateFamilyMinigame(run, w.endsAt);
    expect(gesperrt.rows.find((row) => row.playerId === A.id)!.valid).toBe(false);

    // Innerhalb der Sperre wird der richtige Tipp nicht angenommen.
    run = applyFamilyMinigameInput(run, A.id, { kind: "cell", index: wrongOf(w.run.state, 0) }, at + 50);
    expect(evaluateFamilyMinigame(run, w.endsAt).rows.find((row) => row.playerId === A.id)!.valid).toBe(false);

    run = applyFamilyMinigameInput(
      run,
      A.id,
      { kind: "cell", index: wrongOf(w.run.state, 0) },
      at + DEUTSCHHOF_SPERRE_MS + 10,
    );
    run = applyFamilyMinigameInput(
      run,
      B.id,
      { kind: "cell", index: wrongOf(w.run.state, 1) },
      at + DEUTSCHHOF_SLOT_MS,
    );

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    expect(anna.label).toContain("1 von 2");
    expect(evaluation.coreValues?.[A.id].value).toBe(1);
    expect(evaluation.solution).toContain("passt nicht");

    const tv = familyMinigameTv(run, at);
    expect(tv.cells).toHaveLength(6);
    const phone = familyMinigamePhone(run, A.id, at)!;
    expect(phone.mode).toBe("grid");
    expect(phone.options).toHaveLength(6);
    expect(phone.columns).toBe(3);
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    const practice = start(true);
    expect(practice.run.practice).toBe(true);
    expect(familyMinigamePracticeMs("karte-09-deutschhof-was-passt-nicht")).toBe(15_000);
    const run = applyFamilyMinigameInput(
      practice.run,
      A.id,
      { kind: "cell", index: wrongOf(practice.run.state, 0) },
      practice.countdownEndsAt + 100,
    );
    const evaluation = evaluateFamilyMinigame(run, practice.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "karte-09-deutschhof-was-passt-nicht",
      partyId: "party:practice",
      at: practice.endsAt,
      evaluation,
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(familyPartyRecordRows()).toEqual([]);
    expect(personalBest("karte-09-deutschhof-was-passt-nicht", A.id)).toBeNull();
  });
});
