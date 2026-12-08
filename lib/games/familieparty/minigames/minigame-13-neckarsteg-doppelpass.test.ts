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
import {
  DOPPELPASS_TAKT_MS,
  doppelpassSchlaege,
} from "./minigame-13-neckarsteg-doppelpass";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cara", name: "Cara" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const TEAMS = { [A.id]: "t1", [B.id]: "t1", [C.id]: "t2", [D.id]: "t2" };

function start(players: FamilyMinigamePlayer[] = [A, B, C, D], teams = TEAMS) {
  return startFamilyMinigameRun("karte-13-neckarsteg-doppelpass", players, T, () => 0.5, 1, {
    mode: "team",
    teams,
  });
}

describe("Karte 13 · Neckarsteg: Doppelpass", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("hält den Takt über 600 ms und wertet die längste Serie des Teams", () => {
    expect(DOPPELPASS_TAKT_MS).toBeGreaterThanOrEqual(600);
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(12_000);

    const schlaege = doppelpassSchlaege(w.run.state as never, [A.id, B.id]);
    expect(schlaege.length).toBeGreaterThan(10);
    let run = w.run;
    for (const schlag of schlaege) {
      run = applyFamilyMinigameInput(run, schlag.playerId, { kind: "tap" }, schlag.at);
    }

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    // Bert hat selbst nur jeden zweiten Schlag getippt und bekommt trotzdem die Teamserie.
    expect(anna.score).toBe(bert.score);
    expect(anna.label).toContain(`${schlaege.length} in Folge`);
    expect(evaluation.awards[A.id]).toBe(evaluation.awards[B.id]);
    expect(evaluation.awards[A.id]).toBeGreaterThan(evaluation.awards[C.id] ?? 0);
    expect(evaluation.winnerIds.sort()).toEqual([A.id, B.id]);
  });

  it("bricht die Serie bei einem zu späten Tipp und beginnt von vorn", () => {
    const w = start([A, B], { [A.id]: "t1", [B.id]: "t1" });
    const schlaege = doppelpassSchlaege(w.run.state as never, [A.id, B.id]);
    let run = w.run;
    run = applyFamilyMinigameInput(run, schlaege[0].playerId, { kind: "tap" }, schlaege[0].at);
    // 400 ms nach dem Schlag liegt außerhalb des Nachlaufs von 350 ms.
    run = applyFamilyMinigameInput(run, schlaege[1].playerId, { kind: "tap" }, schlaege[1].at + 400);
    run = applyFamilyMinigameInput(run, schlaege[2].playerId, { kind: "tap" }, schlaege[2].at);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    expect(anna.label).toContain("1 in Folge");

    const phone = familyMinigamePhone(run, A.id, w.countdownEndsAt + 100)!;
    expect(phone.mode).toBe("tap");
    expect(familyMinigameTv(run, w.countdownEndsAt + 100).detail).toContain(`${DOPPELPASS_TAKT_MS} ms`);
  });
});
