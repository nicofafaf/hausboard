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
import { KUGELN, kugelById, kugelVerhalten } from "./minigame-20-experimenta-forschungsteam";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cara", name: "Cara" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const TEAMS = { [A.id]: "t1", [B.id]: "t1", [C.id]: "t2", [D.id]: "t2" };

type ForschungsState = {
  runden: string[][];
  fortschritt: Record<string, { runde: number; index: number; fertig: number; falsch: number }>;
};

function start(players: FamilyMinigamePlayer[] = [A, B, C, D], teams = TEAMS) {
  return startFamilyMinigameRun("karte-20-experimenta-forschungsteam", players, T, () => 0.5, 1, {
    mode: "team",
    teams,
  });
}

describe("Karte 20 · experimenta: Forschungsteam", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("nutzt belegte Dichten und lässt die Kugeln danach schweben oder sinken", () => {
    const werte: Record<string, number> = Object.fromEntries(KUGELN.map((kugel) => [kugel.id, kugel.dichte]));
    // LEIFIphysik, „Dichten verschiedener Stoffe“.
    expect(werte).toEqual({
      kork: 0.15,
      eis: 0.92,
      wasser: 1.0,
      glas: 2.5,
      alu: 2.7,
      eisen: 7.8,
    });
    expect(kugelVerhalten(kugelById("eis").dichte)).toBe("schwebt");
    expect(kugelVerhalten(kugelById("alu").dichte)).toBe("sinkt");
  });

  it("wertet die Reihenfolge von leicht nach schwer und startet nach einem Fehltipp neu", () => {
    const w = start();
    const state = w.run.state as ForschungsState;
    const runde = state.runden[0];
    let run = w.run;
    for (const [index, id] of runde.entries()) {
      run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: id }, w.countdownEndsAt + 100 * (index + 1));
    }
    let stand = (run.state as ForschungsState).fortschritt.t1;
    expect(stand.fertig).toBe(1);

    // Falsche Kugel: der Fortschritt der neuen Runde beginnt bei 0.
    run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: state.runden[1][3] }, w.countdownEndsAt + 900);
    stand = (run.state as ForschungsState).fortschritt.t1;
    expect(stand.fertig).toBe(1);
    expect(stand.index).toBe(0);
    expect(stand.falsch).toBe(1);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    expect(anna.label).toContain("1 Reihenfolgen");
    expect(anna.score).toBe(bert.score);
    expect(evaluation.winnerIds.sort()).toEqual([A.id, B.id]);
    expect(evaluation.solution).toContain("Dichte");
  });

  it("zeigt Dichte und Verhalten am TV, die Namen am Handy", () => {
    const w = start([A, B], { [A.id]: "t1", [B.id]: "t1" });
    const tv = familyMinigameTv(w.run, w.countdownEndsAt + 100);
    expect(tv.cells).toHaveLength(4);
    for (const cell of tv.cells) {
      expect(cell.label).toContain("g/cm³");
      expect(cell.label).toMatch(/schwebt|sinkt/);
    }
    const phone = familyMinigamePhone(w.run, A.id, w.countdownEndsAt + 100)!;
    expect(phone.mode).toBe("choice");
    expect(phone.options).toHaveLength(4);
    expect(phone.options?.every((option) => !option.label.includes("g/cm³"))).toBe(true);
  });
});
