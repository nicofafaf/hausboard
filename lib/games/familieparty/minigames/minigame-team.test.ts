/**
 * Etappe 3: Die Teamspiele 13 bis 17 müssen ihre Punkte dem Team zuschlagen
 * und ohne zweites Handy sauber zu Ende kommen – nicht hängen, nicht werfen.
 */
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
import type { FamilyMinigameId, FamilyMinigamePlayer } from "./types";
import { MARKT_RUNDEN } from "./minigame-17-marktplatz-marktstand";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cara", name: "Cara" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const TEAMS = { [A.id]: "t1", [B.id]: "t1", [C.id]: "t2", [D.id]: "t2" };

const TEAM_KARTEN: FamilyMinigameId[] = [
  "karte-13-neckarsteg-doppelpass",
  "karte-14-nsu-museum-zwillingsblick",
  "karte-15-stadtgalerie-team-tresor",
  "karte-16-hafen-lotsen",
  "karte-17-marktplatz-marktstand",
];

type State = Record<string, unknown>;

function start(id: FamilyMinigameId, players: FamilyMinigamePlayer[] = [A, B, C, D], teams = TEAMS) {
  return startFamilyMinigameRun(id, players, T, () => 0.3, 1, { mode: "team", teams });
}

/** Eine Aktion nur von Anna; Bert gibt nichts ein und muss trotzdem punkten. */
function annasZug(id: FamilyMinigameId, run: ReturnType<typeof start>["run"], at: number) {
  const state = run.state as State;
  if (id === "karte-13-neckarsteg-doppelpass") {
    return applyFamilyMinigameInput(run, A.id, { kind: "tap" }, at);
  }
  if (id === "karte-14-nsu-museum-zwillingsblick") {
    const puzzles = state.puzzles as { answer: number }[];
    return applyFamilyMinigameInput(run, A.id, { kind: "choice", value: String(puzzles[0].answer) }, at);
  }
  if (id === "karte-15-stadtgalerie-team-tresor") {
    const code = state.code as number[];
    return applyFamilyMinigameInput(run, A.id, { kind: "choice", value: String(code[0]) }, at);
  }
  return applyFamilyMinigameInput(
    run,
    A.id,
    { kind: "number", value: MARKT_RUNDEN[0].sum },
    at,
  );
}

describe("Teamspiele 13–17", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("schlägt die Punkte dem Team zu und nicht der Person mit der Eingabe", () => {
    for (const id of TEAM_KARTEN) {
      if (id === "karte-16-hafen-lotsen") continue; // eigene Wertung im Kartentest
      const w = start(id);
      const run = annasZug(id, w.run, w.countdownEndsAt + 100);
      const evaluation = evaluateFamilyMinigame(run, w.endsAt);
      expect(evaluation.awards[A.id], id).toBe(evaluation.awards[B.id]);
      expect(evaluation.winnerIds, id).toContain(A.id);
      expect(evaluation.winnerIds, id).toContain(B.id);
      expect(evaluation.winnerIds, id).not.toContain(C.id);
      expect(evaluation.awards[A.id], id).toBeGreaterThan(evaluation.awards[C.id] ?? 0);
      expect(evaluation.rows.find((row) => row.playerId === B.id)?.valid, id).toBe(true);
    }
  });

  it("beendet die Runde ohne zweites Handy sauber statt zu hängen", () => {
    for (const id of TEAM_KARTEN) {
      const w = start(id, [A], { [A.id]: "t1" });
      const dauer = w.endsAt - w.countdownEndsAt;
      expect(dauer, id).toBeGreaterThan(0);
      const at = w.countdownEndsAt + 100;

      // Eine Person macht beide Rollen: das Handy bleibt bedienbar.
      const phone = familyMinigamePhone(w.run, A.id, at)!;
      expect(phone.disabled, id).toBe(false);
      expect(familyMinigameTv(w.run, at).cells.length, id).toBeGreaterThan(0);

      const evaluation = evaluateFamilyMinigame(w.run, w.endsAt);
      expect(evaluation.rows, id).toHaveLength(1);
      expect(Number.isFinite(evaluation.rows[0].score), id).toBe(true);
      expect(evaluation.ranking, id).toEqual([A.id]);
    }
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    for (const id of TEAM_KARTEN) {
      const w = startFamilyMinigameRun(id, [A, B], T, () => 0.3, 1, {
        mode: "team",
        teams: { [A.id]: "t1", [B.id]: "t1" },
        practice: true,
      });
      expect(w.run.practice, id).toBe(true);
      const evaluation = evaluateFamilyMinigame(w.run, w.endsAt);
      const written = writeFamilyPartyRecords({
        gameId: id,
        partyId: "party:practice",
        at: w.endsAt,
        evaluation,
        practice: true,
      });
      expect(written.newRecordIds, id).toEqual([]);
      expect(personalBest(id, A.id), id).toBeNull();
    }
    expect(familyPartyRecordRows()).toEqual([]);
    expect(familyMinigamePracticeMs("karte-13-neckarsteg-doppelpass")).toBe(15_000);
    expect(familyMinigamePracticeMs("karte-14-nsu-museum-zwillingsblick")).toBe(20_000);
    expect(familyMinigamePracticeMs("karte-15-stadtgalerie-team-tresor")).toBe(20_000);
    expect(familyMinigamePracticeMs("karte-16-hafen-lotsen")).toBe(20_000);
    expect(familyMinigamePracticeMs("karte-17-marktplatz-marktstand")).toBe(15_000);
  });
});
