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
  LUECKE_PERIODE_MS,
  LUECKE_VERSUCHE,
  lueckeZeiger,
} from "./minigame-11-theresienwiese-lueckenlauf";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

type LueckeState = { playAt: number; center: number };

function start(practice = false) {
  return startFamilyMinigameRun("karte-11-theresienwiese-lueckenlauf", [A, B], T, () => 0.5, 1, {
    practice,
  });
}

describe("Karte 11 · Theresienwiese: Lückenlauf", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("wertet den besten der drei Versuche und nimmt keinen vierten", () => {
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(8_000);
    const state = w.run.state as LueckeState;
    expect(state.center).toBe(0.5);

    const playAt = w.countdownEndsAt;
    // Zeiger nach einer halben Periode: genau in der Mitte der Lücke.
    const mitte = playAt + Math.round(LUECKE_PERIODE_MS / 2);
    expect(lueckeZeiger(state, mitte)).toBeCloseTo(state.center, 6);

    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "tap" }, playAt + 10);
    run = applyFamilyMinigameInput(run, A.id, { kind: "tap" }, mitte);
    run = applyFamilyMinigameInput(run, A.id, { kind: "tap" }, mitte + 1);
    // Ein vierter Versuch wird nicht angenommen.
    run = applyFamilyMinigameInput(run, A.id, { kind: "tap" }, mitte + 2);
    run = applyFamilyMinigameInput(run, B.id, { kind: "tap" }, playAt + Math.round(LUECKE_PERIODE_MS / 2) + 80);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    expect(anna.label).toContain("Mitte");
    expect(evaluation.coreValues?.[A.id].value).toBe(0);
    expect(evaluation.coreValues?.[A.id].better).toBe("lower");
    expect(anna.score).toBeGreaterThan(bert.score);
    expect(evaluation.ranking[0]).toBe(A.id);
    expect(evaluation.solution).toContain("50 %");

    const phone = familyMinigamePhone(run, A.id, mitte)!;
    expect(phone.mode).toBe("tap");
    expect(phone.submitted).toBe(true);
    expect(phone.status).toContain(`${LUECKE_VERSUCHE}`);

    const tv = familyMinigameTv(run, playAt + 200);
    expect(tv.cells).toHaveLength(21);
    expect(tv.cells.some((cell) => cell.label === "▲")).toBe(true);
    expect(tv.cells.some((cell) => cell.label === "Lücke")).toBe(true);
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    const practice = start(true);
    expect(practice.run.practice).toBe(true);
    expect(familyMinigamePracticeMs("karte-11-theresienwiese-lueckenlauf")).toBe(15_000);
    const run = applyFamilyMinigameInput(
      practice.run,
      A.id,
      { kind: "tap" },
      practice.countdownEndsAt + Math.round(LUECKE_PERIODE_MS / 2),
    );
    const evaluation = evaluateFamilyMinigame(run, practice.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "karte-11-theresienwiese-lueckenlauf",
      partyId: "party:practice",
      at: practice.endsAt,
      evaluation,
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(familyPartyRecordRows()).toEqual([]);
    expect(personalBest("karte-11-theresienwiese-lueckenlauf", A.id)).toBeNull();
  });
});
