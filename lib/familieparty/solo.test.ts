import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  gameRecordSummary,
  personalBest,
  resetFamilyPartyRecords,
  setFamilyPartyRecordSink,
  writeFamilyPartyRecords,
} from "./records";
import { SOLO_PRACTICE_HREF, soloEvaluate, soloPhone, soloTv, startSoloRun } from "./solo";
import type { FamilyMinigameEvaluation } from "./minigames/types";

const T = 1_800_000_000_000;
const A = { id: "p:anna", name: "Anna" };

function evaluation(value: number): FamilyMinigameEvaluation {
  return {
    rows: [{ playerId: A.id, name: A.name, score: value, label: `${value} Treffer`, valid: true }],
    ranking: [A.id],
    awards: {},
    winnerIds: [A.id],
    tiedTop: false,
    solution: "",
    coreValues: {
      [A.id]: { value, display: `${value} Treffer`, unit: "Treffer", better: "higher" },
    },
  };
}

describe("Einzelspiel ohne Runde", () => {
  it("führt vom Ergebnis mit Üben direkt in die Übungsrunde", () => {
    expect(SOLO_PRACTICE_HREF).toBe("/familieparty/spiel?szene=modus&uebung=1");
  });

  it("startet mit einer Person und drei Sekunden Countdown", () => {
    const run = startSoloRun("glockentakt", A, T);
    expect(run.players).toHaveLength(1);
    expect(run.players[0].id).toBe(A.id);
    expect(run.countdownEndsAt - T).toBe(3_000);
    expect(run.endsAt).toBeGreaterThan(run.countdownEndsAt);
    expect(run.practice).toBe(false);
  });

  it("liefert Bühne und Steuerung ohne Raum", () => {
    const run = startSoloRun("glockentakt", A, T);
    const tv = soloTv(run, T + 4_000);
    const task = soloPhone(run, A.id, T + 4_000);
    expect(tv.gameId).toBe("glockentakt");
    expect(task?.gameId).toBe("glockentakt");
    expect(task?.mode).toBe("tap");
  });

  it("wertet den Lauf am Ende aus", () => {
    const run = startSoloRun("glockentakt", A, T);
    const result = soloEvaluate(run, run.endsAt + 1);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].playerId).toBe(A.id);
    expect(result.coreValues?.[A.id]).toBeDefined();
  });
});

describe("Rekord im Einzelspiel", () => {
  beforeEach(() => resetFamilyPartyRecords());
  afterEach(() => setFamilyPartyRecordSink(null));

  it("speichert den ersten Wert und überschreibt ihn nur mit einem besseren", () => {
    const first = writeFamilyPartyRecords({
      gameId: "glockentakt",
      partyId: "solo",
      at: T,
      evaluation: evaluation(100),
    });
    expect(first.newRecordIds).toEqual([A.id]);
    expect(personalBest("glockentakt", A.id)?.value).toBe(100);

    writeFamilyPartyRecords({
      gameId: "glockentakt",
      partyId: "solo",
      at: T + 1,
      evaluation: evaluation(90),
    });
    expect(personalBest("glockentakt", A.id)?.value).toBe(100);

    writeFamilyPartyRecords({
      gameId: "glockentakt",
      partyId: "solo",
      at: T + 2,
      evaluation: evaluation(130),
    });
    expect(personalBest("glockentakt", A.id)?.value).toBe(130);
  });

  it("schreibt eine Übung nicht ins Rekordbuch", () => {
    const written = writeFamilyPartyRecords({
      gameId: "glockentakt",
      partyId: "solo",
      at: T,
      evaluation: evaluation(100),
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(personalBest("glockentakt", A.id)).toBeNull();
  });

  it("meldet echte Partie-Rekorde an die dauerhafte Ablage", () => {
    const seen: string[] = [];
    setFamilyPartyRecordSink((input) => seen.push(input.gameId));
    writeFamilyPartyRecords({
      gameId: "glockentakt",
      partyId: "R1",
      at: T,
      evaluation: evaluation(100),
    });
    expect(seen).toEqual(["glockentakt"]);

    writeFamilyPartyRecords({
      gameId: "glockentakt",
      partyId: "R1",
      at: T + 1,
      evaluation: evaluation(120),
      practice: true,
    });
    expect(seen).toEqual(["glockentakt"]);
  });

  it("zeigt leere Rekorde gar nicht", () => {
    expect(gameRecordSummary("glockentakt", A.id)).toEqual({ family: null, personal: null });
  });
});
