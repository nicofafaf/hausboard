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
import { GALERIE_SLOT_MS, galerieAnswer, galerieSlot } from "./minigame-07-stadtgalerie-farbcode";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

function start(practice = false) {
  return startFamilyMinigameRun("karte-07-stadtgalerie-farbcode", [A, B], T, () => 0.3, 1, {
    practice,
  });
}

type GalerieState = { puzzles: { options: number[] }[] };

function solutionOption(state: unknown, slot: number): number {
  const puzzle = (state as GalerieState).puzzles[slot];
  return puzzle.options.indexOf(galerieAnswer(puzzle as never));
}

describe("Karte 07 · Stadtgalerie: Farbcode", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("wertet jede gefüllte Lücke und nimmt nur einen Tipp je Muster", () => {
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(10_000);
    const at = w.countdownEndsAt + 100;
    expect(galerieSlot(w.run.state as never, at)).toBe(0);

    let run = applyFamilyMinigameInput(
      run0(w),
      A.id,
      { kind: "choice", value: solutionOption(w.run.state, 0) },
      at,
    );
    // Zweiter Tipp im selben Muster zählt nicht.
    run = applyFamilyMinigameInput(
      run,
      A.id,
      { kind: "choice", value: solutionOption(w.run.state, 0) },
      at + 10,
    );
    run = applyFamilyMinigameInput(
      run,
      B.id,
      { kind: "choice", value: (solutionOption(w.run.state, 0) + 1) % 3 },
      at + 10,
    );
    run = applyFamilyMinigameInput(
      run,
      A.id,
      { kind: "choice", value: solutionOption(w.run.state, 1) },
      at + GALERIE_SLOT_MS,
    );

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    expect(anna.label).toContain("2 Lücken richtig");
    expect(bert.valid).toBe(true);
    expect(evaluation.coreValues?.[A.id].value).toBe(2);
    expect(evaluation.coreValues?.[A.id].better).toBe("higher");
    expect(evaluation.ranking[0]).toBe(A.id);

    const tv = familyMinigameTv(run, at);
    expect(tv.cells).toHaveLength(6);
    expect(tv.cells.some((cell) => cell.label === "?")).toBe(true);
    const phone = familyMinigamePhone(run, A.id, at)!;
    expect(phone.mode).toBe("choice");
    expect(phone.options).toHaveLength(3);
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    const practice = start(true);
    expect(practice.run.practice).toBe(true);
    expect(familyMinigamePracticeMs("karte-07-stadtgalerie-farbcode")).toBe(15_000);
    const run = applyFamilyMinigameInput(
      run0(practice),
      A.id,
      { kind: "choice", value: solutionOption(practice.run.state, 0) },
      practice.countdownEndsAt + 100,
    );
    const evaluation = evaluateFamilyMinigame(run, practice.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "karte-07-stadtgalerie-farbcode",
      partyId: "party:practice",
      at: practice.endsAt,
      evaluation,
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(familyPartyRecordRows()).toEqual([]);
    expect(personalBest("karte-07-stadtgalerie-farbcode", A.id)).toBeNull();
  });
});

function run0(w: ReturnType<typeof start>) {
  return w.run;
}
