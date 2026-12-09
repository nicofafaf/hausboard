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
import { LOTSEN_STRECKE, lotsenSpurAt, lotsenStrecke } from "./minigame-16-hafen-lotsen";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cara", name: "Cara" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const TEAMS = { [A.id]: "t1", [B.id]: "t1", [C.id]: "t2", [D.id]: "t2" };

type LotsenState = {
  mode: "team";
  teams: Record<string, string>;
  playAt: number;
  endsAt: number;
  baken: { at: number; lane: number }[];
  moves: Record<string, { at: number; lane: number }[]>;
};

function start(players: FamilyMinigamePlayer[] = [A, B, C, D], teams = TEAMS) {
  return startFamilyMinigameRun("karte-16-hafen-lotsen", players, T, () => 0.4, 1, {
    mode: "team",
    teams,
  });
}

describe("Karte 16 · Hafen: Lotsen", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("fährt ohne Steuerrad nur bis zur ersten Bake und hängt nicht", () => {
    const w = start();
    const { strecke, treffer } = lotsenStrecke(w.run.state as LotsenState, "t1");
    expect(strecke).toBeGreaterThan(0);
    expect(strecke).toBeLessThan(LOTSEN_STRECKE);
    expect(treffer).toBeGreaterThan(0);

    const evaluation = evaluateFamilyMinigame(w.run, w.endsAt);
    expect(evaluation.rows).toHaveLength(4);
    expect(evaluation.coreValues?.[A.id].value).toBe(strecke);
    expect(evaluation.coreValues?.[A.id].unit).toBe("m");
  });

  it("bringt das Boot mit Spurwechseln bis zum Anleger", () => {
    const w = start([A, B], { [A.id]: "t1", [B.id]: "t1" });
    let run = w.run;
    // Erste Bake liegt in der Mitte: einmal nach links reicht.
    run = applyFamilyMinigameInput(run, B.id, { kind: "choice", value: "0" }, w.countdownEndsAt + 100);
    expect(lotsenSpurAt(run.state as LotsenState, w.countdownEndsAt + 100, "t1")).toBe(0);
    // Vor der dritten Bake zurück nach rechts.
    run = applyFamilyMinigameInput(run, B.id, { kind: "choice", value: "1" }, w.countdownEndsAt + 8_000);

    const { strecke, treffer } = lotsenStrecke(run.state as LotsenState, "t1");
    expect(treffer).toBe(0);
    expect(strecke).toBe(LOTSEN_STRECKE);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.winnerIds.sort()).toEqual([A.id, B.id]);
    expect(evaluation.awards[A.id]).toBe(evaluation.awards[B.id]);
  });

  it("legt die Karte nur auf ein Handy und nennt die Hindernisse am TV als Text", () => {
    const w = start([A, B], { [A.id]: "t1", [B.id]: "t1" });
    const at = w.countdownEndsAt + 100;
    const karte = familyMinigamePhone(w.run, A.id, at)!;
    expect(karte.mode).toBe("tap");
    expect(karte.detail).toContain("Bake 35 m");
    expect(karte.disabled).toBe(true);

    const steuer = familyMinigamePhone(w.run, B.id, at)!;
    expect(steuer.mode).toBe("choice");
    expect(steuer.options).toHaveLength(2);
    expect(steuer.detail).not.toContain("Bake 35 m");

    const tv = familyMinigameTv(w.run, at);
    expect(tv.detail).toContain("Bake 35 m voraus");
  });
});
