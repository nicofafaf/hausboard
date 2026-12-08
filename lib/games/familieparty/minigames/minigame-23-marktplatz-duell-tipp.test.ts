import { describe, expect, it } from "vitest";
import { applyFamilyMinigameInput, evaluateFamilyMinigame, familyMinigamePhone, familyMinigameTv, startFamilyMinigameRun } from "./framework";
import type { FamilyMinigamePlayer } from "./types";
import {
  DUEL_TIPP_PERIODE_MS,
  DUEL_TIPP_RUNDEN,
  DUEL_TIPP_RUNDEN_MS,
  duellTippPosition,
} from "./minigame-23-marktplatz-duell-tipp";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

function start() {
  return startFamilyMinigameRun("karte-23-marktplatz-duell-tipp", [A, B], T, () => 0.3, 1, {
    mode: "duel",
    teams: { [A.id]: "rot", [B.id]: "blau" },
  });
}

describe("Karte 23 – Marktplatz: Duell-Tipp", () => {
  it("lässt das Ziel langsam wandern und in der Mitte stehen", () => {
    const w = start();
    const state = w.run.state as { playAt: number };
    expect(duellTippPosition(state, state.playAt)).toBeCloseTo(50, 5);
    const viertel = duellTippPosition(state, state.playAt + DUEL_TIPP_PERIODE_MS / 4);
    expect(viertel).toBeGreaterThan(88);
    // 1,3 s pro Wanderung: nie hektisch.
    expect(DUEL_TIPP_PERIODE_MS).toBeGreaterThanOrEqual(1_000);
  });

  it("gibt die Runde der Person, die näher an der Mitte tippt", () => {
    const w = start();
    const state = w.run.state as { playAt: number };
    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "tap" }, state.playAt + 5);
    run = applyFamilyMinigameInput(run, B.id, { kind: "tap" }, state.playAt + DUEL_TIPP_PERIODE_MS / 4);
    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.winnerIds).toContain(A.id);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(2);
    expect(evaluation.rows.find((row) => row.playerId === A.id)?.label).toContain(`von ${DUEL_TIPP_RUNDEN}`);
  });

  it("erlaubt nur einen Tipp je Runde und Person", () => {
    const w = start();
    const state = w.run.state as { playAt: number };
    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "tap" }, state.playAt + 5);
    run = applyFamilyMinigameInput(run, A.id, { kind: "tap" }, state.playAt + 60);
    expect((run.state as { tipps: unknown[] }).tipps).toHaveLength(1);
  });

  it("entscheidet Best-of-three nach zwei Rundensiegen und endet früher", () => {
    const w = start();
    const state = w.run.state as { playAt: number };
    let run = w.run;
    for (let runde = 0; runde < 2; runde += 1) {
      const start = state.playAt + runde * DUEL_TIPP_RUNDEN_MS + 5;
      run = applyFamilyMinigameInput(run, A.id, { kind: "tap" }, start);
      run = applyFamilyMinigameInput(run, B.id, { kind: "tap" }, start + DUEL_TIPP_PERIODE_MS / 4);
    }
    expect(run.endsAt).toBeLessThan(w.endsAt);
    const evaluation = evaluateFamilyMinigame(run, run.endsAt);
    expect(evaluation.winnerIds).toEqual([A.id]);
  });

  it("zeigt das Ziel am TV, aber nicht die Position am Handy", () => {
    const w = start();
    const state = w.run.state as { playAt: number };
    const tv = familyMinigameTv(w.run, state.playAt + 100);
    expect(tv.cells.some((cell) => cell.tone === "mark")).toBe(true);
    expect(tv.kicker).toBe("FamilieParty · Duell");
    const phone = familyMinigamePhone(w.run, A.id, state.playAt + 100)!;
    expect(phone.mode).toBe("tap");
    expect(JSON.stringify(phone)).not.toContain("position");
  });
});
