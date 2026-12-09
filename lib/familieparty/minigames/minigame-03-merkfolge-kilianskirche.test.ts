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
import { GLOCKEN_WINDOWS } from "./minigame-03-merkfolge-kilianskirche";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

interface Level {
  sequence: number[];
  revealStartsAt: number;
  revealEndsAt: number;
  closesAt: number;
}

interface GlockenState {
  levels: Level[];
  progress: Record<string, { level: number; index: number; best: number; out: boolean }>;
}

function start(practice = false) {
  return startFamilyMinigameRun("karte-03-merkfolge-kilianskirche", [A, B], T, () => 0.4, 2, {
    practice,
  });
}

function playLevel(run: ReturnType<typeof start>["run"], playerId: string, level: Level) {
  let next = run;
  let at = level.revealEndsAt + 100;
  for (const step of level.sequence) {
    next = applyFamilyMinigameInput(next, playerId, { kind: "cell", value: step }, at);
    at += 100;
  }
  return next;
}

describe("Karte 03 · Merkfolge an der Kilianskirche", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("zeigt drei Fenster, wird Runde für Runde länger und straft Fehler", () => {
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(13_000);
    const state = w.run.state as GlockenState;
    expect(state.levels.length).toBeGreaterThan(2);
    expect(state.levels[0].sequence).toHaveLength(2);
    expect(state.levels[1].sequence).toHaveLength(3);
    expect(state.levels[0].sequence.every((step) => step < GLOCKEN_WINDOWS)).toBe(true);
    // Ein Schritt dauert mindestens 600 ms.
    expect(state.levels[0].revealEndsAt - state.levels[0].revealStartsAt).toBeGreaterThanOrEqual(
      state.levels[0].sequence.length * 600,
    );

    let run = w.run;
    // Während des Vormachens zählt kein Tipp.
    run = applyFamilyMinigameInput(
      run,
      A.id,
      { kind: "cell", value: state.levels[0].sequence[0] },
      state.levels[0].revealStartsAt + 50,
    );
    expect((run.state as GlockenState).progress[A.id].best).toBe(0);

    run = playLevel(run, A.id, state.levels[0]);
    run = playLevel(run, A.id, state.levels[1]);
    let progress = (run.state as GlockenState).progress[A.id];
    expect(progress.best).toBe(3);

    // Bert tippt im zweiten Level falsch und ist draußen.
    const wrong = (state.levels[0].sequence[0] + 1) % GLOCKEN_WINDOWS;
    run = applyFamilyMinigameInput(
      run,
      B.id,
      { kind: "cell", value: wrong },
      state.levels[0].revealEndsAt + 100,
    );
    progress = (run.state as GlockenState).progress[B.id];
    expect(progress.out).toBe(true);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    expect(anna.score).toBe(3);
    expect(anna.label).toBe("3 Schritte");
    expect(evaluation.rows.find((row) => row.playerId === B.id)!.valid).toBe(false);
    expect(evaluation.awards[A.id]).toBe(8);
    // Wer keine gültige Folge hat, bekommt keinen Taler.
    expect(evaluation.awards[B.id]).toBeUndefined();

    const phone = familyMinigamePhone(run, B.id, state.levels[0].revealEndsAt - 100)!;
    expect(phone.mode).toBe("sequence");
    expect(phone.options).toHaveLength(3);
    expect(phone.columns).toBe(3);
    const tv = familyMinigameTv(run, state.levels[0].revealStartsAt + 100);
    expect(tv.cells).toHaveLength(3);
    expect(tv.cells.filter((cell) => cell.tone === "active")).toHaveLength(1);
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    const practice = start(true);
    expect(practice.run.practice).toBe(true);
    expect(familyMinigamePracticeMs("karte-03-merkfolge-kilianskirche")).toBe(15_000);
    const state = practice.run.state as GlockenState;
    const run = playLevel(practice.run, A.id, state.levels[0]);
    const evaluation = evaluateFamilyMinigame(run, practice.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "karte-03-merkfolge-kilianskirche",
      partyId: "party:practice",
      at: practice.endsAt,
      evaluation,
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(familyPartyRecordRows()).toEqual([]);
    expect(personalBest("karte-03-merkfolge-kilianskirche", A.id)).toBeNull();
  });
});
