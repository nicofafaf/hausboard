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

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

interface Signal {
  at: number;
  until: number;
  crane: number;
  green: boolean;
}

function start(practice = false) {
  return startFamilyMinigameRun("karte-01-hafen-blitz", [A, B], T, () => 0.2, 3, {
    practice,
  });
}

describe("Karte 01 · Hafen-Blitz", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("spielt acht Sekunden, wertet Treffer und zieht Fehltipps ab", () => {
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(8_000);
    const state = w.run.state as { signals: Signal[] };
    expect(state.signals.length).toBeGreaterThan(3);
    expect(state.signals.some((signal) => signal.green)).toBe(true);
    expect(state.signals.some((signal) => !signal.green)).toBe(true);

    const green = state.signals.find((signal) => signal.green)!;
    const red = state.signals.find((signal) => !signal.green)!;
    const hitAt = Math.floor((green.at + green.until) / 2);
    const missAt = Math.floor((red.at + red.until) / 2);

    let run = w.run;
    run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: green.crane }, hitAt);
    run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: red.crane }, missAt);
    run = applyFamilyMinigameInput(run, B.id, { kind: "choice", value: green.crane }, hitAt);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    expect(anna.label).toBe("1 Treffer · 1 Fehltipps");
    expect(anna.score).toBe(0);
    expect(bert.score).toBe(1);
    expect(evaluation.ranking[0]).toBe(B.id);
    expect(evaluation.awards[B.id]).toBe(8);
    expect(evaluation.awards[A.id]).toBe(5);

    const phone = familyMinigamePhone(run, A.id, w.countdownEndsAt + 100)!;
    expect(phone.mode).toBe("choice");
    expect(phone.layout).toBe("zones");
    expect(phone.options).toHaveLength(4);
    const tv = familyMinigameTv(run, w.countdownEndsAt + 100);
    expect(tv.cells).toHaveLength(4);
    expect(tv.columns).toBe(2);
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    const practice = start(true);
    expect(practice.run.practice).toBe(true);
    expect(familyMinigamePracticeMs("karte-01-hafen-blitz")).toBe(15_000);
    const state = practice.run.state as { signals: Signal[] };
    const green = state.signals.find((signal) => signal.green)!;
    let run = practice.run;
    for (const player of [A, B]) {
      run = applyFamilyMinigameInput(
        run,
        player.id,
        { kind: "choice", value: green.crane },
        Math.floor((green.at + green.until) / 2),
      );
    }
    const evaluation = evaluateFamilyMinigame(run, practice.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "karte-01-hafen-blitz",
      partyId: "party:practice",
      at: practice.endsAt,
      evaluation,
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(familyPartyRecordRows()).toEqual([]);
    expect(personalBest("karte-01-hafen-blitz", A.id)).toBeNull();
  });
});
