import { beforeEach, describe, expect, it } from "vitest";
import {
  RACE_CARDS,
  raceKeyInput,
  type RaceCard,
  type RaceState,
} from "./race";
import {
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhase,
  familyMinigamePhone,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./framework";
import type {
  FamilyMinigameInput,
  FamilyMinigamePlayer,
  FamilyMinigameRun,
} from "./types";
import {
  formatFamilyRecord,
  personalBest,
  resetFamilyPartyRecords,
  writeFamilyPartyRecords,
} from "../records";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cleo", name: "Cleo" };

function card(id: string): RaceCard {
  return RACE_CARDS.find((entry) => entry.id === id)!;
}

function start(id: string, players: FamilyMinigamePlayer[] = [A, B]) {
  return startFamilyMinigameRun(id as RaceCard["id"], players, T, () => 0.2, 1, {
    mode: "ffa",
  });
}

function stepInput(
  race: RaceState,
  data: RaceCard,
  playerId: string,
  index: number,
): FamilyMinigameInput {
  if (data.pattern === "alternate") {
    return { kind: "tap", value: index % 2 === 0 ? "left" : "right" };
  }
  if (data.pattern === "direction") {
    return { kind: "tap", value: race.directions[index] };
  }
  return { kind: "tap" };
}

/** Läuft eine Karte bis zum Ziel; 90 ms Abstand bleibt unter dem Serverlimit. */
function runToFinish(
  run: FamilyMinigameRun,
  data: RaceCard,
  playerId: string,
  startAt: number,
): { run: FamilyMinigameRun; finishAt: number } {
  let next = run;
  let at = startAt;
  for (let index = 0; index < data.length; index += 1) {
    const state = next.state as RaceState;
    if (data.pattern === "rhythm") {
      at = state.playAt + (index + 1) * (data.beatMs ?? 600);
      next = applyFamilyMinigameInput(next, playerId, { kind: "tap" }, at);
    } else if (data.pattern === "hold") {
      const held = data.holdMs ?? 900;
      next = applyFamilyMinigameInput(next, playerId, { kind: "hold" }, at);
      at += held;
      next = applyFamilyMinigameInput(next, playerId, { kind: "release" }, at);
      at += 90;
    } else {
      next = applyFamilyMinigameInput(
        next,
        playerId,
        stepInput(state, data, playerId, index),
        at,
      );
      at += 90;
    }
  }
  const state = next.state as RaceState;
  return { run: next, finishAt: state.finishedAt[playerId] ?? at };
}

function runSteps(
  run: FamilyMinigameRun,
  data: RaceCard,
  playerId: string,
  count: number,
  startAt: number,
): FamilyMinigameRun {
  let next = run;
  let at = startAt;
  for (let index = 0; index < count; index += 1) {
    const state = next.state as RaceState;
    if (data.pattern === "rhythm") {
      at = state.playAt + (index + 1) * (data.beatMs ?? 600);
      next = applyFamilyMinigameInput(next, playerId, { kind: "tap" }, at);
    } else if (data.pattern === "hold") {
      const held = data.holdMs ?? 900;
      next = applyFamilyMinigameInput(next, playerId, { kind: "hold" }, at);
      at += held;
      next = applyFamilyMinigameInput(next, playerId, { kind: "release" }, at);
      at += 90;
    } else {
      next = applyFamilyMinigameInput(
        next,
        playerId,
        stepInput(state, data, playerId, index),
        at,
      );
      at += 90;
    }
  }
  return next;
}

describe("Strecken-Modul – acht Datenkarten", () => {
  it("lädt alle acht Karten 09 bis 16 aus JSON, nicht aus acht Komponenten", () => {
    expect(RACE_CARDS).toHaveLength(8);
    expect(RACE_CARDS.map((entry) => entry.card)).toEqual([9, 10, 11, 12, 13, 14, 15, 16]);
    expect(new Set(RACE_CARDS.map((entry) => entry.id)).size).toBe(8);
    expect(new Set(RACE_CARDS.map((entry) => entry.pattern))).toEqual(
      new Set(["alternate", "hold", "rhythm", "direction"]),
    );
    for (const entry of RACE_CARDS) {
      expect(entry.name.length).toBeGreaterThan(3);
      expect(entry.description.length).toBeGreaterThan(10);
      expect(entry.instruction.length).toBeGreaterThan(20);
      expect(entry.length % entry.checkpoints).toBe(0);
      expect(entry.length).toBeGreaterThan(entry.checkpoints);
    }
  });

  it("startet alle gleichzeitig aus derselben Serverzeit", () => {
    const w = start("hafenlauf");
    const state = w.run.state as RaceState;
    expect(w.run.startedAt).toBe(T);
    expect(state.playAt).toBe(w.countdownEndsAt);
    expect(state.steps[A.id]).toBe(0);
    expect(state.steps[B.id]).toBe(0);
    expect(familyMinigamePhase(w.run, w.countdownEndsAt)).toBe("task");
  });
});

describe("Strecken-Modul – Rennen und Ruhemodus", () => {
  it("der erste Einlauf beendet das Rennen nach fünf Sekunden", () => {
    const data = card("hafenlauf");
    const w = start("hafenlauf");
    const { run: finished, finishAt } = runToFinish(
      w.run,
      data,
      A.id,
      w.countdownEndsAt + 100,
    );
    expect(finished.endsAt).toBe(finishAt + 5_000);
    expect(familyMinigamePhase(finished, finishAt + 4_999)).toBe("task");
    expect(familyMinigamePhase(finished, finishAt + 5_000)).toBe("result");
    expect(() =>
      applyFamilyMinigameInput(finished, B.id, { kind: "tap", value: "left" }, finishAt + 5_001),
    ).toThrow(/vorbei/);
  });

  it("wertet die anderen nach Strecke und Checkpoints, nicht nach Warten", () => {
    const data = card("hafenlauf");
    const w = start("hafenlauf", [A, B, C]);
    const { run: afterA } = runToFinish(w.run, data, A.id, w.countdownEndsAt + 100);
    let next = runSteps(afterA, data, B.id, 18, w.countdownEndsAt + 500);
    next = runSteps(next, data, C.id, 6, w.countdownEndsAt + 520);
    const state = next.state as RaceState;
    expect(state.steps[B.id]).toBeGreaterThan(state.steps[C.id]);
    expect(state.checkpoints[B.id]).toBeGreaterThan(state.checkpoints[C.id]);
    const evaluation = evaluateFamilyMinigame(next, next.endsAt);
    expect(evaluation.ranking).toEqual([A.id, B.id, C.id]);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(5);
    expect(evaluation.awards[C.id]).toBe(3);
    expect(evaluation.winnerIds).toEqual([A.id]);
  });

  it("teilt bei Gleichstand die Rangsumme, auch am Ziel", () => {
    const data = card("hafenlauf");
    const w = start("hafenlauf");
    const first = runToFinish(w.run, data, A.id, w.countdownEndsAt + 100);
    const second = runToFinish(first.run, data, B.id, w.countdownEndsAt + 100);
    const state = second.run.state as RaceState;
    expect(state.finishedAt[A.id]).toBe(state.finishedAt[B.id]);
    const evaluation = evaluateFamilyMinigame(second.run, second.run.endsAt);
    expect(evaluation.winnerIds.sort()).toEqual([A.id, B.id].sort());
    expect(evaluation.tiedTop).toBe(true);
    expect(evaluation.awards[A.id]).toBe(6);
    expect(evaluation.awards[B.id]).toBe(6);
  });

  it("das Handy sieht nur den eigenen Fortschritt, keine fremde Platzierung", () => {
    const data = card("hafenlauf");
    const w = start("hafenlauf", [A, B]);
    const next = runSteps(w.run, data, B.id, 9, w.countdownEndsAt + 100);
    const phone = familyMinigamePhone(next, A.id, w.countdownEndsAt + 1_000)!;
    const payload = JSON.stringify(phone);
    expect(phone.mode).toBe("race");
    expect(phone.race?.progress).toBe(0);
    expect(phone.race?.checkpoint).toBe(0);
    expect(phone.race?.cardNumber).toBe(9);
    expect(payload).not.toContain(B.name);
    expect(payload).not.toContain(B.id);
    expect(payload).not.toContain("\"lanes\"");
    expect(payload).not.toContain("\"place\"");
    const tv = familyMinigameTv(next, w.countdownEndsAt + 1_000);
    expect(tv.race?.lanes).toHaveLength(2);
    expect(tv.race?.lanes.find((lane) => lane.playerId === B.id)?.progress).toBeGreaterThan(0);
  });
});

describe("Strecken-Modul – vier Eingabemuster", () => {
  it("Tastaturbedienung deckt abwechselnd, halten, Takt und Richtung ab", () => {
    expect(raceKeyInput("alternate", "ArrowLeft")).toEqual({ kind: "tap", value: "left" });
    expect(raceKeyInput("alternate", "ArrowRight")).toEqual({ kind: "tap", value: "right" });
    expect(raceKeyInput("direction", "ArrowLeft")).toEqual({ kind: "tap", value: "left" });
    expect(raceKeyInput("direction", "ArrowRight")).toEqual({ kind: "tap", value: "right" });
    expect(raceKeyInput("rhythm", " ")).toEqual({ kind: "tap" });
    expect(raceKeyInput("hold", " ", "down")).toEqual({ kind: "hold" });
    expect(raceKeyInput("hold", " ", "up")).toEqual({ kind: "release" });
    // Enter zählt wie die Leertaste, damit am TV auch Enter allein reicht.
    expect(raceKeyInput("rhythm", "Enter")).toEqual({ kind: "tap" });
    expect(raceKeyInput("hold", "Enter", "down")).toEqual({ kind: "hold" });
    expect(raceKeyInput("hold", "Enter", "up")).toEqual({ kind: "release" });
  });

  it("alle vier Muster führen über dieselbe Engine ins Ziel", () => {
    for (const data of RACE_CARDS) {
      const w = start(data.id);
      const { run: finished } = runToFinish(w.run, data, A.id, w.countdownEndsAt + 100);
      const state = finished.state as RaceState;
      expect(state.finishedAt[A.id]).not.toBeNull();
      expect(state.steps[A.id]).toBe(data.length);
      expect(state.checkpoints[A.id]).toBe(data.checkpoints);
      expect(finished.endsAt).toBe((state.finishedAt[A.id] ?? 0) + 5_000);
      expect(evaluateFamilyMinigame(finished, finished.endsAt).winnerIds).toEqual([A.id]);
    }
  });

  it("hält die Strecke vor dem Start und nach dem Ziel an", () => {
    const data = card("hafenlauf");
    const w = start("hafenlauf");
    expect(() =>
      applyFamilyMinigameInput(w.run, A.id, { kind: "tap", value: "left" }, w.countdownEndsAt - 1),
    ).toThrow(/Countdown/);
    const { run: finished } = runToFinish(w.run, data, A.id, w.countdownEndsAt + 100);
    const after = applyFamilyMinigameInput(
      finished,
      A.id,
      { kind: "tap", value: "left" },
      finished.endsAt - 1,
    );
    expect(after.state).toEqual(finished.state);
  });
});

describe("Strecken-Modul – Übung und Rekordbuch", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("eine Übung schreibt keinen Rekord, ein unfertiges Rennen auch nicht", () => {
    const data = card("hafenlauf");
    const w = start("hafenlauf");
    const practice = startFamilyMinigameRun("hafenlauf", [A], T, () => 0.2, 1, {
      mode: "ffa",
      practice: true,
      durationMs: 45_000,
    });
    const { run: finished } = runToFinish(practice.run, data, A.id, practice.countdownEndsAt + 100);
    const evaluation = evaluateFamilyMinigame(finished, finished.endsAt);
    expect(
      writeFamilyPartyRecords({
        gameId: "hafenlauf",
        partyId: "R",
        at: T,
        evaluation,
        practice: true,
      }).newRecordIds,
    ).toEqual([]);
    expect(formatFamilyRecord("hafenlauf")).toBeNull();

    const unfinished = runSteps(w.run, data, B.id, 8, w.countdownEndsAt + 100);
    const partial = evaluateFamilyMinigame(unfinished, unfinished.endsAt);
    expect(partial.coreValues?.[B.id].recordEligible).toBe(false);
    expect(
      writeFamilyPartyRecords({
        gameId: "hafenlauf",
        partyId: "R",
        at: T,
        evaluation: partial,
        practice: false,
      }).newRecordIds,
    ).toEqual([]);
    expect(personalBest("hafenlauf", B.id)).toBeNull();
  });

  it("die Bestzeit kommt nur aus einer gewerteten Partie", () => {
    const data = card("hafenlauf");
    const w = start("hafenlauf");
    const { run: finished } = runToFinish(w.run, data, A.id, w.countdownEndsAt + 100);
    const evaluation = evaluateFamilyMinigame(finished, finished.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "hafenlauf",
      partyId: "R",
      at: T,
      evaluation,
      practice: false,
    });
    expect(written.newRecordIds).toContain(A.id);
    expect(personalBest("hafenlauf", A.id)?.value).toBe(
      evaluation.coreValues?.[A.id].value,
    );
    expect(formatFamilyRecord("hafenlauf")).toContain("Anna");
  });
});
