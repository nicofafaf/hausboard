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
import type { FamilyMinigamePlayer, FamilyMinigameRun } from "./types";
import {
  RATHAUS_SETS,
  correctNeighbours,
  satzMaxPairs,
  type RathausSatz,
} from "./minigame-06-rathaus-sortieren";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

interface RathausState {
  satz: RathausSatz;
  hands: Record<string, number[]>;
  submitted: Record<string, number | null>;
}

function start(practice = false) {
  return startFamilyMinigameRun("karte-06-rathaus-sortieren", [A, B], T, () => 0.7, 3, {
    practice,
  });
}

/** Schiebt die Karten mit „move“ in die richtige Reihe und liefert die Uhrzeit danach. */
function sortHand(
  run: FamilyMinigameRun,
  playerId: string,
  hand: number[],
  satz: RathausSatz,
  startAt: number,
): { run: FamilyMinigameRun; at: number } {
  const target = [...hand].sort((first, second) => {
    const diff = satz.values[first].value - satz.values[second].value;
    return satz.direction === "desc" ? -diff : diff;
  });
  const current = [...hand];
  let next = run;
  let at = startAt;
  for (let index = 0; index < target.length; index += 1) {
    let position = current.indexOf(target[index], index);
    while (position > index) {
      next = applyFamilyMinigameInput(
        next,
        playerId,
        { kind: "move", index: position, direction: "up" },
        at,
      );
      [current[position - 1], current[position]] = [current[position], current[position - 1]];
      position -= 1;
      at += 10;
    }
  }
  return { run: next, at };
}

describe("Karte 06 · Rathaus: Sortieren", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("wertet richtige Nachbarschaftspaare und gibt für Fertig ein Paar Bonus", () => {
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(15_000);
    const state = w.run.state as RathausState;
    expect(state.satz.values.length).toBeGreaterThanOrEqual(3);
    expect(state.satz.values.length).toBeLessThanOrEqual(5);
    expect(state.satz.source.startsWith("Quelle:")).toBe(true);
    expect(RATHAUS_SETS.length).toBeGreaterThanOrEqual(4);

    const sorted = sortHand(w.run, A.id, state.hands[A.id], state.satz, w.countdownEndsAt + 100);
    let run = applyFamilyMinigameInput(sorted.run, A.id, { kind: "submit" }, sorted.at);
    // Bert gibt ohne Sortieren ab.
    run = applyFamilyMinigameInput(run, B.id, { kind: "submit" }, w.countdownEndsAt + 200);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    const maxPairs = satzMaxPairs(state.satz);
    expect(anna.score).toBe(maxPairs + 1);
    expect(anna.label).toBe(`${maxPairs} von ${maxPairs} Paaren · Fertig-Bonus`);
    expect(bert.score).toBe(correctNeighbours(state.hands[B.id], state.satz) + 1);
    expect(evaluation.ranking[0]).toBe(A.id);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.coreValues?.[A.id]).toMatchObject({ unit: "Paare", better: "higher" });
    expect(evaluation.solution.length).toBeGreaterThan(0);

    const phone = familyMinigamePhone(run, A.id, sorted.at)!;
    expect(phone.mode).toBe("sort");
    expect(phone.cards).toHaveLength(state.satz.values.length);
    expect(phone.submitted).toBe(true);
    const tv = familyMinigameTv(run, w.countdownEndsAt + 100);
    expect(tv.detail).toBe(state.satz.source);
    expect(tv.cells.every((cell) => cell.label === "?")).toBe(true);
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    const practice = start(true);
    expect(practice.run.practice).toBe(true);
    expect(familyMinigamePracticeMs("karte-06-rathaus-sortieren")).toBe(15_000);
    const state = practice.run.state as RathausState;
    const sorted = sortHand(
      practice.run,
      A.id,
      state.hands[A.id],
      state.satz,
      practice.countdownEndsAt + 100,
    );
    const run = applyFamilyMinigameInput(sorted.run, A.id, { kind: "submit" }, sorted.at);
    const evaluation = evaluateFamilyMinigame(run, practice.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "karte-06-rathaus-sortieren",
      partyId: "party:practice",
      at: practice.endsAt,
      evaluation,
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(familyPartyRecordRows()).toEqual([]);
    expect(personalBest("karte-06-rathaus-sortieren", A.id)).toBeNull();
  });
});
