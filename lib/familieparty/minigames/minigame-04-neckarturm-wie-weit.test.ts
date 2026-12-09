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
import { TURM_MAX_METERS } from "./minigame-04-neckarturm-wie-weit";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

function start(practice = false) {
  return startFamilyMinigameRun("karte-04-neckarturm-wie-weit", [A, B], T, () => 0.6, 4, {
    practice,
  });
}

function guessOf(state: unknown): number {
  return (state as { targetMeters: number }).targetMeters;
}

describe("Karte 04 · Neckarturm: Wie weit?", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("nimmt je eine Schätzung und wertet die kleinste Abweichung", () => {
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(10_000);
    const target = guessOf(w.run.state);
    expect(target).toBeGreaterThan(0);
    expect(target).toBeLessThanOrEqual(TURM_MAX_METERS);

    let run = w.run;
    const at = w.countdownEndsAt + 100;
    run = applyFamilyMinigameInput(run, A.id, { kind: "estimate", value: target }, at);
    run = applyFamilyMinigameInput(run, B.id, { kind: "estimate", value: target + 300 }, at + 10);
    // Eine zweite Schätzung wird nicht angenommen.
    run = applyFamilyMinigameInput(run, A.id, { kind: "estimate", value: 1_999 }, at + 20);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    expect(anna.score).toBe(0);
    expect(bert.score).toBe(-300);
    expect(anna.label).toContain(`${target} m`);
    expect(evaluation.coreValues?.[A.id].value).toBe(0);
    expect(evaluation.coreValues?.[A.id].better).toBe("lower");
    expect(evaluation.ranking[0]).toBe(A.id);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.solution).toBe(`Echte Strecke: ${target} m`);

    const phone = familyMinigamePhone(run, A.id, at)!;
    expect(phone.mode).toBe("range");
    expect(phone.min).toBe(0);
    expect(phone.max).toBe(2_000);
    expect(phone.confirmLabel).toBe("Strecke schätzen");
    expect(phone.submitted).toBe(true);
    const tv = familyMinigameTv(run, at);
    expect(tv.cells.some((cell) => cell.label === "A")).toBe(true);
    expect(tv.cells.some((cell) => cell.label === "B")).toBe(true);
    expect(tv.detail).toContain("Maßstab");
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    const practice = start(true);
    expect(practice.run.practice).toBe(true);
    expect(familyMinigamePracticeMs("karte-04-neckarturm-wie-weit")).toBe(20_000);
    const target = guessOf(practice.run.state);
    const run = applyFamilyMinigameInput(
      practice.run,
      A.id,
      { kind: "estimate", value: target },
      practice.countdownEndsAt + 100,
    );
    const evaluation = evaluateFamilyMinigame(run, practice.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "karte-04-neckarturm-wie-weit",
      partyId: "party:practice",
      at: practice.endsAt,
      evaluation,
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(familyPartyRecordRows()).toEqual([]);
    expect(personalBest("karte-04-neckarturm-wie-weit", A.id)).toBeNull();
  });
});
