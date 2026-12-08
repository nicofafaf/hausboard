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
import { TAKT_FENSTER_MS, TAKT_MS, taktErgebnis } from "./minigame-19-audi-forum-taktstrasse";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cara", name: "Cara" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const TEAMS = { [A.id]: "t1", [B.id]: "t1", [C.id]: "t2", [D.id]: "t2" };

type TaktState = {
  mode: "team";
  teams: Record<string, string>;
  playAt: number;
  endsAt: number;
  takte: number[];
  taps: { playerId: string; at: number }[];
};

function start(players: FamilyMinigamePlayer[] = [A, B, C, D], teams = TEAMS) {
  return startFamilyMinigameRun("karte-19-audi-forum-taktstrasse", players, T, () => 0.5, 1, {
    mode: "team",
    teams,
  });
}

describe("Karte 19 · Audi Forum: Taktstraße", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("zählt nur Takte im Trefferfenster und nennt Ausschuss", () => {
    expect(TAKT_MS).toBeGreaterThan(TAKT_FENSTER_MS * 2);
    const w = start();
    const state = w.run.state as TaktState;
    let run = w.run;
    for (const takt of state.takte.slice(0, 6)) {
      run = applyFamilyMinigameInput(run, A.id, { kind: "tap" }, takt);
    }
    // Ein Tipp zwischen zwei Takten ist Ausschuss.
    const daneben = state.takte[6] + Math.floor(TAKT_MS / 2);
    run = applyFamilyMinigameInput(run, A.id, { kind: "tap" }, daneben);

    const ergebnis = taktErgebnis(run.state as TaktState, [A.id, B.id]);
    expect(ergebnis.treffer).toBe(6);
    expect(ergebnis.ausschuss).toBe(1);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    expect(anna.label).toContain("6 fehlerfreie Takte");
    expect(anna.score).toBe(bert.score);
    expect(evaluation.winnerIds.sort()).toEqual([A.id, B.id]);
    expect(evaluation.coreValues?.[A.id].unit).toBe("Takte");
  });

  it("lässt den Takt am TV pulsieren, nicht nur als Zahl", () => {
    const w = start([A, B], { [A.id]: "t1", [B.id]: "t1" });
    const state = w.run.state as TaktState;
    const takt = state.takte[1];
    const tv = familyMinigameTv(w.run, takt);
    expect(tv.cells.filter((cell) => cell.tone === "active")).toHaveLength(1);
    expect(tv.detail).toContain(`Takt ${TAKT_MS} ms`);
    // Kurz vor dem Takt pulsiert noch nichts.
    expect(familyMinigameTv(w.run, takt + TAKT_FENSTER_MS + 20).cells.every((cell) => cell.tone !== "active")).toBe(true);

    const phone = familyMinigamePhone(w.run, A.id, takt)!;
    expect(phone.mode).toBe("tap");
    expect(phone.disabled).toBe(false);
  });
});
