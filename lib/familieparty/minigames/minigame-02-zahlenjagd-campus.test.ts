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
import { CAMPUS_LOCK_MS, CAMPUS_TASK_MS } from "./minigame-02-zahlenjagd-campus";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

interface CampusState {
  cells: number[];
  tasks: { question: string; answer: number; stage: string }[];
}

function start(round = 1, practice = false) {
  return startFamilyMinigameRun("karte-02-zahlenjagd-campus", [A, B], T, () => 0.3, round, {
    practice,
  });
}

function indexOf(cells: number[], value: number): number {
  return cells.indexOf(value);
}

describe("Karte 02 · Zahlenjagd am Campus", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("zeigt ein 5×4-Feld, nimmt Treffer und sperrt Fehltipps 200 ms", () => {
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(10_000);
    const state = w.run.state as CampusState;
    expect(state.cells).toHaveLength(20);
    for (const task of state.tasks) expect(state.cells).toContain(task.answer);

    const answer = state.tasks[0].answer;
    const right = indexOf(state.cells, answer);
    const wrong = state.cells.findIndex((value) => value !== answer);

    let run = w.run;
    const at = w.countdownEndsAt + 100;
    // Fehltipp: keine Punkte, aber 200 ms Sperre.
    run = applyFamilyMinigameInput(run, A.id, { kind: "cell", index: wrong, value: state.cells[wrong] }, at);
    run = applyFamilyMinigameInput(run, A.id, { kind: "cell", index: right, value: answer }, at + CAMPUS_LOCK_MS - 50);
    let evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.rows.find((row) => row.playerId === A.id)!.score).toBe(0);

    // Nach der Sperre zählt die richtige Kachel.
    run = applyFamilyMinigameInput(
      run,
      A.id,
      { kind: "cell", index: right, value: answer },
      at + CAMPUS_LOCK_MS,
    );
    // Ein zweiter Treffer auf dieselbe Aufgabe zählt nicht doppelt.
    run = applyFamilyMinigameInput(
      run,
      A.id,
      { kind: "cell", index: right, value: answer },
      at + CAMPUS_LOCK_MS + 10,
    );
    evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    expect(anna.score).toBe(1);
    expect(evaluation.awards[A.id]).toBe(8);

    const phone = familyMinigamePhone(run, A.id, at + 200)!;
    expect(phone.mode).toBe("grid");
    expect(phone.columns).toBe(5);
    expect(phone.options).toHaveLength(20);
    const tv = familyMinigameTv(run, at + 200);
    expect(tv.cells).toHaveLength(20);
    expect(tv.columns).toBe(5);
    expect(tv.instruction).toBe(state.tasks[0].question);
    expect(Math.floor((at + 200 - w.countdownEndsAt) / CAMPUS_TASK_MS)).toBe(0);
  });

  it("füllt das Feld auch bei einem festen Zufallswert zu Ende", () => {
    // Regression: Ein konstanter Zufallswert darf das Auffüllen nicht blockieren.
    const w = startFamilyMinigameRun("karte-02-zahlenjagd-campus", [A, B], T, () => 0.2, 1);
    const state = w.run.state as CampusState;
    expect(state.cells).toHaveLength(20);
    expect(new Set(state.cells).size).toBe(20);
    for (const task of state.tasks) expect(state.cells).toContain(task.answer);
  });

  it("nimmt ab Runde 3 Differenzen und ab Runde 5 Produkte", () => {
    expect(start(1).run.state).toMatchObject({ tasks: expect.any(Array) });
    const early = start(1).run.state as CampusState;
    expect(early.tasks.every((task) => task.stage === "suchen")).toBe(true);
    const middle = start(3).run.state as CampusState;
    expect(middle.tasks.slice(0, 3).every((task) => task.stage === "differenz")).toBe(true);
    const late = start(5).run.state as CampusState;
    expect(late.tasks.every((task) => task.stage === "produkt")).toBe(true);
    expect(late.tasks.every((task) => late.cells.includes(task.answer))).toBe(true);
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    const practice = start(1, true);
    expect(practice.run.practice).toBe(true);
    expect(familyMinigamePracticeMs("karte-02-zahlenjagd-campus")).toBe(15_000);
    const state = practice.run.state as CampusState;
    const right = indexOf(state.cells, state.tasks[0].answer);
    const run = applyFamilyMinigameInput(
      practice.run,
      A.id,
      { kind: "cell", index: right, value: state.cells[right] },
      practice.countdownEndsAt + 100,
    );
    const evaluation = evaluateFamilyMinigame(run, practice.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "karte-02-zahlenjagd-campus",
      partyId: "party:practice",
      at: practice.endsAt,
      evaluation,
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(familyPartyRecordRows()).toEqual([]);
    expect(personalBest("karte-02-zahlenjagd-campus", A.id)).toBeNull();
  });
});
