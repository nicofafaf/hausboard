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
import { MARKT_RUNDEN, MARKT_SLOT_MS } from "./minigame-17-marktplatz-marktstand";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cara", name: "Cara" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const TEAMS = { [A.id]: "t1", [B.id]: "t1", [C.id]: "t2", [D.id]: "t2" };

function start(players: FamilyMinigamePlayer[] = [A, B, C, D], teams = TEAMS) {
  return startFamilyMinigameRun("karte-17-marktplatz-marktstand", players, T, () => 0.5, 1, {
    mode: "team",
    teams,
  });
}

describe("Karte 17 · Marktplatz: Marktstand", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("rechnet die Münzen im Kassenbon nach", () => {
    for (const runde of MARKT_RUNDEN) {
      const summe = runde.coins.reduce((total, coin) => total + coin.cent * coin.count, 0);
      expect(summe).toBe(runde.sum);
    }
    expect(MARKT_RUNDEN).toHaveLength(3);
  });

  it("zählt je Team nur die schnellste richtige Antwort", () => {
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(10_000);
    let run = w.run;
    // Runde 1: Anna antwortet schnell richtig, Bert später auch richtig – das bleibt ein Punkt.
    run = applyFamilyMinigameInput(
      run,
      A.id,
      { kind: "number", value: MARKT_RUNDEN[0].sum },
      w.countdownEndsAt + 100,
    );
    run = applyFamilyMinigameInput(
      run,
      B.id,
      { kind: "number", value: MARKT_RUNDEN[0].sum },
      w.countdownEndsAt + 900,
    );
    // Runde 2: Cara richtig, Dino daneben.
    run = applyFamilyMinigameInput(
      run,
      C.id,
      { kind: "number", value: MARKT_RUNDEN[1].sum },
      w.countdownEndsAt + MARKT_SLOT_MS + 100,
    );
    run = applyFamilyMinigameInput(
      run,
      D.id,
      { kind: "number", value: MARKT_RUNDEN[1].sum + 5 },
      w.countdownEndsAt + MARKT_SLOT_MS + 200,
    );
    // Runde 3: Dino richtig.
    run = applyFamilyMinigameInput(
      run,
      D.id,
      { kind: "number", value: MARKT_RUNDEN[2].sum },
      w.countdownEndsAt + 2 * MARKT_SLOT_MS + 100,
    );

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    const cara = evaluation.rows.find((row) => row.playerId === C.id)!;
    expect(anna.label).toBe("1 von 3 Beträgen richtig");
    expect(bert.label).toBe(anna.label);
    expect(cara.label).toBe("2 von 3 Beträgen richtig");
    expect(evaluation.winnerIds.sort()).toEqual([C.id, D.id]);
    expect(evaluation.awards[C.id]).toBe(evaluation.awards[D.id]);
    // Die Punkte gehen an das ganze Team, nicht an die Person mit der Eingabe.
    expect(evaluation.awards[A.id]).toBe(evaluation.awards[B.id]);
    expect(evaluation.solution).toContain("4,90 €");
  });

  it("zeigt auf beiden Handys dasselbe Ziffernfeld und am TV Münzen plus Betrag", () => {
    const w = start([A, B], { [A.id]: "t1", [B.id]: "t1" });
    const at = w.countdownEndsAt + 100;
    const anna = familyMinigamePhone(w.run, A.id, at)!;
    const bert = familyMinigamePhone(w.run, B.id, at)!;
    expect(anna.mode).toBe("number");
    expect(bert.mode).toBe("number");
    expect(anna.min).toBe(bert.min);
    expect(anna.max).toBe(bert.max);

    let run = applyFamilyMinigameInput(
      w.run,
      A.id,
      { kind: "number", value: MARKT_RUNDEN[0].sum },
      at,
    );
    const nachher = familyMinigamePhone(run, A.id, at + 100)!;
    expect(nachher.submitted).toBe(true);
    expect(nachher.disabled).toBe(true);

    const tv = familyMinigameTv(run, at);
    expect(tv.cells).toHaveLength(MARKT_RUNDEN[0].coins.length);
    expect(tv.detail).toContain("Runde 1 von 3");
    // In der Auflösung steht der Kassenbon der letzten Runde.
    const result = familyMinigameTv(run, w.endsAt);
    expect(result.cells.at(-1)?.label).toBe("5,00 €");
    expect(result.instruction).toContain(MARKT_RUNDEN[2].bon);
  });
});
