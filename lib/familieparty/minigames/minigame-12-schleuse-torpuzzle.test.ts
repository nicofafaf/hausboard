import { describe, expect, it, beforeEach } from "vitest";
import {
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhone,
  familyMinigamePracticeMs,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./framework";
import {
  familyPartyRecordRows,
  personalBest,
  resetFamilyPartyRecords,
  writeFamilyPartyRecords,
} from "../records";
import type { FamilyMinigamePlayer } from "./types";
import {
  TOR_MARKEN,
  TOR_PERIODEN_MS,
  TOR_SPERRE_MS,
  TOR_TOLERANZ,
  torRing,
} from "./minigame-12-schleuse-torpuzzle";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

type TorState = { playAt: number; versatz: number[] };

function start(practice = false) {
  return startFamilyMinigameRun("karte-12-schleuse-torpuzzle", [A, B], T, () => 0.3, 1, {
    practice,
  });
}

/** Zeitpunkt, zu dem ein Ring genau auf seiner Marke steht. */
function markenZeit(state: TorState, ring: number): number {
  const periode = TOR_PERIODEN_MS[ring];
  const versatz = state.versatz[ring];
  const anteil = (((TOR_MARKEN[ring] - versatz) % 1) + 1) % 1;
  return state.playAt + Math.round(anteil * periode);
}

describe("Karte 12 · Schleuse: Torpuzzle", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("rastet Ringe auf der Marke ein und straft Tipps daneben", () => {
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(12_000);
    const state = w.run.state as TorState;

    // Ein Tipp daneben sperrt 300 ms.
    const daneben = state.playAt + Math.round(TOR_PERIODEN_MS[0] * 0.5);
    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "choice", value: 0 }, daneben);
    run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: 0 }, daneben + TOR_SPERRE_MS - 50);
    expect(familyMinigameTv(run, daneben).players.find((entry) => entry.playerId === A.id)!.status).toContain("0 von 3");

    // Jetzt alle drei Ringe auf ihrer Marke einrasten. Liegt eine Marke noch
    // in der Sperre, wird die nächste Runde des Rings genommen.
    const sperreEnde = daneben + TOR_SPERRE_MS + 1;
    const marken = [0, 1, 2].map((ring) => {
      let at = markenZeit(state, ring);
      while (at < sperreEnde) at += TOR_PERIODEN_MS[ring];
      expect(Math.abs(torRing(state, ring, at) - TOR_MARKEN[ring])).toBeLessThanOrEqual(TOR_TOLERANZ);
      return { ring, at };
    });
    const zeiten = marken.map((entry) => entry.at).sort((a, b) => a - b);
    for (const at of zeiten) {
      const ring = marken.find((entry) => entry.at === at)!.ring;
      for (const player of [A.id, B.id]) {
        run = applyFamilyMinigameInput(run, player, { kind: "choice", value: ring }, at);
      }
    }

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    expect(anna.label).toContain("Tor offen");
    expect(anna.score).toBe(1_000_000 - (zeiten[2] - state.playAt));
    expect(evaluation.coreValues?.[A.id].better).toBe("lower");
    expect(evaluation.coreValues?.[A.id].unit).toBe("s");
    expect(evaluation.solution).toContain("25 %");

    const tv = familyMinigameTv(run, zeiten[0]);
    expect(tv.cells).toHaveLength(3);
    expect(tv.cells[0].label).toContain("Ring 1");
    const phone = familyMinigamePhone(run, A.id, zeiten[0])!;
    expect(phone.mode).toBe("choice");
    expect(phone.options?.map((option) => option.id)).toEqual(["0", "1", "2"]);
    expect(phone.submitted).toBe(true);
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    const practice = start(true);
    expect(practice.run.practice).toBe(true);
    expect(familyMinigamePracticeMs("karte-12-schleuse-torpuzzle")).toBe(15_000);
    const state = practice.run.state as TorState;
    let run = practice.run;
    for (const ring of [0, 1, 2]) {
      run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: ring }, markenZeit(state, ring));
    }
    const evaluation = evaluateFamilyMinigame(run, practice.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "karte-12-schleuse-torpuzzle",
      partyId: "party:practice",
      at: practice.endsAt,
      evaluation,
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(familyPartyRecordRows()).toEqual([]);
    expect(personalBest("karte-12-schleuse-torpuzzle", A.id)).toBeNull();
  });
});
