import { describe, expect, it } from "vitest";
import { applyFamilyMinigameInput, evaluateFamilyMinigame, familyMinigamePhone, familyMinigameTv, startFamilyMinigameRun } from "./framework";
import type { FamilyMinigamePlayer } from "./types";
import {
  REIZ_RUNDEN,
  REIZ_RUNDEN_MS,
  REIZ_SCHATTEN,
  REIZ_SIEGE_ZUM_SIEG,
  REIZ_SPERRE_MS,
  REIZ_OPTIONEN,
  reizSiege,
} from "./minigame-25-deutschhof-reizbild";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

function start() {
  return startFamilyMinigameRun("karte-25-deutschhof-reizbild", [A, B], T, () => 0.3, 1, {
    mode: "duel",
    teams: { [A.id]: "rot", [B.id]: "blau" },
  });
}

type ReizState = {
  playAt: number;
  runden: { motiv: string; schatten: string; optionen: string[] }[];
  sieger: (string | null)[];
  sperre: Record<string, number>;
};

describe("Karte 25 – Deutschhof: Reizbild", () => {
  it("baut fünf Runden mit fünf Motiven und einem Schatten", () => {
    const w = start();
    const state = w.run.state as ReizState;
    expect(state.runden).toHaveLength(REIZ_RUNDEN);
    for (const runde of state.runden) {
      expect(runde.optionen).toHaveLength(REIZ_OPTIONEN);
      expect(runde.optionen).toContain(runde.motiv);
      expect(runde.schatten.length).toBeGreaterThan(10);
      expect(runde.schatten).not.toContain(runde.motiv);
      // Die Motive sind echte Heilbronner Bauwerke, keine Platzhalter.
      expect(REIZ_SCHATTEN.some((entry) => entry.motiv === runde.motiv)).toBe(true);
    }
  });

  it("gibt die Runde der ersten richtigen Antwort und sperrt Fehltipps 300 ms", () => {
    const w = start();
    const state = w.run.state as ReizState;
    const runde = state.runden[0];
    const falsch = runde.optionen.find((motiv) => motiv !== runde.motiv)!;
    let run = applyFamilyMinigameInput(w.run, B.id, { kind: "choice", value: falsch }, state.playAt + 50);
    expect((run.state as ReizState).sieger[0]).toBeNull();
    const phone = familyMinigamePhone(run, B.id, state.playAt + 100)!;
    expect(phone.disabled).toBe(true);
    expect(phone.status).toContain("Gesperrt");

    run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: runde.motiv }, state.playAt + 120);
    expect((run.state as ReizState).sieger[0]).toBe(A.id);
    expect((run.state as ReizState).sperre[B.id]).toBe(state.playAt + 50 + REIZ_SPERRE_MS);

    // Wer zuerst richtig war, gibt die Runde nicht mehr her.
    run = applyFamilyMinigameInput(run, B.id, { kind: "choice", value: runde.motiv }, state.playAt + 400);
    expect((run.state as ReizState).sieger[0]).toBe(A.id);
  });

  it("entscheidet Best-of-five nach drei gewonnenen Runden", () => {
    const w = start();
    const state = w.run.state as ReizState;
    let run = w.run;
    for (let index = 0; index < REIZ_SIEGE_ZUM_SIEG; index += 1) {
      run = applyFamilyMinigameInput(
        run,
        A.id,
        { kind: "choice", value: state.runden[index].motiv },
        state.playAt + index * REIZ_RUNDEN_MS + 100,
      );
    }
    expect(reizSiege(run.state as never)[A.id]).toBe(3);
    expect(run.endsAt).toBeLessThan(w.endsAt);
    const evaluation = evaluateFamilyMinigame(run, run.endsAt);
    expect(evaluation.winnerIds).toEqual([A.id]);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(2);
    expect(evaluation.solution).toContain("3 von 5");
  });

  it("zeigt den Schatten und die fünf Motive am TV, nie die Lösung am Handy", () => {
    const w = start();
    const state = w.run.state as ReizState;
    const tv = familyMinigameTv(w.run, state.playAt + 100);
    expect(tv.instruction).toContain(state.runden[0].schatten);
    expect(tv.cells.map((cell) => cell.label)).toEqual(state.runden[0].optionen);
    const phone = familyMinigamePhone(w.run, A.id, state.playAt + 100)!;
    expect(phone.mode).toBe("choice");
    expect(phone.options).toHaveLength(REIZ_OPTIONEN);
    // Das Handy zeigt die Auswahl, aber keine Markierung der Lösung.
    expect(phone).not.toHaveProperty("answer");
    expect(phone.status).not.toContain(state.runden[0].motiv);
  });
});
