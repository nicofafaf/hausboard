import { describe, expect, it, beforeEach } from "vitest";
import {
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhone,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./framework";
import { resetFamilyPartyRecords } from "../records";
import type { FamilyMinigamePlayer } from "./types";
import { ZWILLING_OPTIONEN, ZWILLING_SLOT_MS } from "./minigame-14-nsu-museum-zwillingsblick";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cara", name: "Cara" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const TEAMS = { [A.id]: "t1", [B.id]: "t1", [C.id]: "t2", [D.id]: "t2" };

type ZwillingState = {
  puzzles: { motiv: string; options: string[]; answer: number }[];
};

function start(players: FamilyMinigamePlayer[] = [A, B, C, D], teams = TEAMS) {
  return startFamilyMinigameRun("karte-14-nsu-museum-zwillingsblick", players, T, () => 0.4, 1, {
    mode: "team",
    teams,
  });
}

describe("Karte 14 · NSU-Museum: Zwillingsblick", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("teilt Motiv und Auswahl auf zwei Handys und wertet nur richtige Paare", () => {
    const w = start();
    const state = w.run.state as ZwillingState;
    let run = w.run;
    // Bert wählt (Rolle b) alle vier Paare richtig, Cara rät daneben.
    for (let slot = 0; slot < state.puzzles.length; slot += 1) {
      const puzzle = state.puzzles[slot];
      const at = w.countdownEndsAt + slot * ZWILLING_SLOT_MS + 100;
      run = applyFamilyMinigameInput(run, B.id, { kind: "choice", value: String(puzzle.answer) }, at);
      run = applyFamilyMinigameInput(
        run,
        C.id,
        { kind: "choice", value: String((puzzle.answer + 1) % puzzle.options.length) },
        at,
      );
    }

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    const cara = evaluation.rows.find((row) => row.playerId === C.id)!;
    expect(anna.label).toBe("4 von 4 Paaren");
    expect(bert.score).toBe(4);
    expect(cara.valid).toBe(false);
    expect(evaluation.winnerIds.sort()).toEqual([A.id, B.id]);
    expect(evaluation.awards[A.id]).toBe(evaluation.awards[B.id]);
  });

  it("zeigt Anna das Motiv und Bert die sechs Motive, am TV beides", () => {
    const w = start([A, B], { [A.id]: "t1", [B.id]: "t1" });
    const state = w.run.state as ZwillingState;
    const at = w.countdownEndsAt + 100;
    const puzzle = state.puzzles[0];

    const anna = familyMinigamePhone(w.run, A.id, at)!;
    expect(anna.mode).toBe("tap");
    expect(anna.detail).toContain(puzzle.motiv);
    expect(anna.disabled).toBe(true);

    const bert = familyMinigamePhone(w.run, B.id, at)!;
    expect(bert.mode).toBe("choice");
    expect(bert.options).toHaveLength(ZWILLING_OPTIONEN);
    expect(bert.disabled).toBe(false);

    const tv = familyMinigameTv(w.run, at);
    // Barrierefreiheit: Motiv und Auswahl stehen zusätzlich am TV.
    expect(tv.instruction).toContain(puzzle.motiv);
    expect(tv.cells.map((cell) => cell.label).sort()).toEqual([...puzzle.options].sort());
  });
});
