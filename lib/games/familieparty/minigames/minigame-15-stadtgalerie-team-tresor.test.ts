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
import { TRESOR_SPERRE_MS, TRESOR_STELLEN } from "./minigame-15-stadtgalerie-team-tresor";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cara", name: "Cara" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const TEAMS = { [A.id]: "t1", [B.id]: "t1", [C.id]: "t2", [D.id]: "t2" };

type TresorState = { code: number[] };

function start(players: FamilyMinigamePlayer[] = [A, B, C, D], teams = TEAMS) {
  return startFamilyMinigameRun("karte-15-stadtgalerie-team-tresor", players, T, () => 0.3, 1, {
    mode: "team",
    teams,
  });
}

describe("Karte 15 · Stadtgalerie: Team-Tresor", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("öffnet nur die eigenen Stellen und wertet den ganzen Tresor", () => {
    const w = start();
    const state = w.run.state as TresorState;
    let run = w.run;
    for (let index = 0; index < TRESOR_STELLEN; index += 1) {
      // Gerade Stellen gehören zu Anna, ungerade zu Bert.
      const player = index % 2 === 0 ? A.id : B.id;
      run = applyFamilyMinigameInput(
        run,
        player,
        { kind: "choice", value: String(state.code[index]) },
        w.countdownEndsAt + 100 * (index + 1),
      );
    }

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    expect(anna.label).toBe(`${TRESOR_STELLEN} von ${TRESOR_STELLEN} Stellen offen`);
    expect(bert.score).toBe(anna.score);
    expect(evaluation.winnerIds.sort()).toEqual([A.id, B.id]);
    expect(evaluation.solution).toBe(`Code: ${state.code.join(" ")}`);
    expect(evaluation.coreValues?.[A.id].value).toBe(TRESOR_STELLEN);
  });

  it("sperrt nach einem Fehltipp für 300 ms und zeigt am TV die offenen Stellen", () => {
    const w = start([A, B], { [A.id]: "t1", [B.id]: "t1" });
    const state = w.run.state as TresorState;
    const falsch = (state.code[0] + 1) % 10;
    const at = w.countdownEndsAt + 100;
    let run = applyFamilyMinigameInput(run0(w), A.id, { kind: "choice", value: String(falsch) }, at);
    // Direkt danach zählt die richtige Ziffer noch nicht.
    run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: String(state.code[0]) }, at + 100);
    let evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.rows.find((row) => row.playerId === A.id)!.valid).toBe(false);

    run = applyFamilyMinigameInput(
      run,
      A.id,
      { kind: "choice", value: String(state.code[0]) },
      at + TRESOR_SPERRE_MS,
    );
    evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.rows.find((row) => row.playerId === A.id)!.label).toContain("1 von");

    const tv = familyMinigameTv(run, at + TRESOR_SPERRE_MS);
    expect(tv.cells.filter((cell) => cell.label === "?")).toHaveLength(TRESOR_STELLEN - 1);
    const phone = familyMinigamePhone(run, B.id, at + TRESOR_SPERRE_MS)!;
    expect(phone.mode).toBe("choice");
    expect(phone.options).toHaveLength(10);
    expect(phone.detail).toContain("2, 4, 6");
  });
});

function run0(w: ReturnType<typeof start>) {
  return w.run;
}
