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
import { KURIER_STRECKE, kurierFahrt, kurierSpurAt } from "./minigame-22-boeckingen-kurierfahrt";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cara", name: "Cara" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const TEAMS = { [A.id]: "t1", [B.id]: "t1", [C.id]: "t2", [D.id]: "t2" };

type KurierState = {
  mode: "team";
  playAt: number;
  endsAt: number;
  baken: { at: number; lane: number }[];
  moves: Record<string, { at: number; lane: number }[]>;
  teams: Record<string, string>;
};

function start(players: FamilyMinigamePlayer[] = [A, B, C, D], teams = TEAMS) {
  return startFamilyMinigameRun("karte-22-boeckingen-kurierfahrt", players, T, () => 0.42, 1, {
    mode: "team",
    teams,
  });
}

describe("Karte 22 · Böckingen: Kurierfahrt", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("liefert ohne Lenken nur das erste Paket und hängt nicht", () => {
    const w = start();
    const fahrt = kurierFahrt(w.run.state as KurierState, "t1");
    expect(fahrt.strecke).toBeGreaterThan(0);
    expect(fahrt.strecke).toBeLessThan(KURIER_STRECKE);
    expect(fahrt.treffer).toBeGreaterThan(0);
    expect(fahrt.pakete).toBe(1);

    const evaluation = evaluateFamilyMinigame(w.run, w.endsAt);
    expect(evaluation.rows).toHaveLength(4);
    expect(evaluation.coreValues?.[A.id].unit).toBe("Pakete");
  });

  it("bringt mit Ansage alle vier Pakete ans Ziel", () => {
    const w = start([A, B], { [A.id]: "t1", [B.id]: "t1" });
    const state = w.run.state as KurierState;
    // Die ansagende Rolle lenkt nicht.
    const unveraendert = applyFamilyMinigameInput(w.run, A.id, { kind: "choice", value: "0" }, w.countdownEndsAt + 50);
    expect(((unveraendert.state as KurierState).moves.t1 ?? [])).toHaveLength(0);

    let run = w.run;
    run = applyFamilyMinigameInput(run, B.id, { kind: "choice", value: "0" }, w.countdownEndsAt + 100);
    expect(kurierSpurAt(run.state as KurierState, w.countdownEndsAt + 100, "t1")).toBe(0);
    run = applyFamilyMinigameInput(run, B.id, { kind: "choice", value: "1" }, w.countdownEndsAt + 8_500);

    const fahrt = kurierFahrt(run.state as KurierState, "t1");
    expect(fahrt.treffer).toBe(0);
    expect(fahrt.strecke).toBe(KURIER_STRECKE);
    expect(fahrt.pakete).toBe(4);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.winnerIds.sort()).toEqual([A.id, B.id]);
    expect(evaluation.awards[A.id]).toBe(evaluation.awards[B.id]);
    expect(state.baken).toHaveLength(3);
  });

  it("nennt die Ansage am TV als Text und legt die Route auf ein Handy", () => {
    const w = start([A, B], { [A.id]: "t1", [B.id]: "t1" });
    const at = w.countdownEndsAt + 100;
    const tv = familyMinigameTv(w.run, at);
    expect(tv.detail).toContain("Bake 35 m voraus");
    expect(tv.cells).toHaveLength(3);

    const route = familyMinigamePhone(w.run, A.id, at)!;
    expect(route.mode).toBe("tap");
    expect(route.detail).toContain("Bake 35 m voraus");
    expect(route.disabled).toBe(true);

    const lenkung = familyMinigamePhone(w.run, B.id, at)!;
    expect(lenkung.mode).toBe("choice");
    expect(lenkung.options).toHaveLength(2);
    expect(lenkung.detail).not.toContain("Bake 35 m voraus");
  });
});
