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
import { PEGEL_HOCHWASSER_CM, PEGEL_MAX_CM, PEGEL_START_CM, pegelStandCm } from "./minigame-08-neckarsteg-pegel";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

type PegelState = { playAt: number; endsAt: number; anstiegCm: number };

function start(practice = false) {
  return startFamilyMinigameRun("karte-08-neckarsteg-pegel", [A, B], T, () => 0.6, 1, {
    practice,
  });
}

describe("Karte 08 · Neckarsteg: Pegel", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("nimmt je eine Schätzung und wertet die kleinste Abweichung", () => {
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(10_000);
    const state = w.run.state as PegelState;
    const ziel = pegelStandCm(state, w.endsAt);
    // Der belegte Ausgangsstand und die Obergrenze bleiben eingehalten.
    expect(pegelStandCm(state, w.countdownEndsAt)).toBe(PEGEL_START_CM);
    expect(ziel).toBeGreaterThan(PEGEL_START_CM);
    expect(ziel).toBeLessThanOrEqual(PEGEL_MAX_CM);

    const at = w.countdownEndsAt + 100;
    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "estimate", value: ziel }, at);
    run = applyFamilyMinigameInput(run, B.id, { kind: "estimate", value: ziel - 40 }, at + 5);
    run = applyFamilyMinigameInput(run, A.id, { kind: "estimate", value: 1 }, at + 10);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    expect(anna.score).toBe(0);
    expect(bert.score).toBe(-40);
    expect(evaluation.coreValues?.[B.id].value).toBe(40);
    expect(evaluation.coreValues?.[B.id].unit).toBe("cm");
    expect(evaluation.solution).toContain(`${ziel} cm`);
    expect(evaluation.solution).toContain(`${PEGEL_HOCHWASSER_CM} cm`);

    const phone = familyMinigamePhone(run, A.id, at)!;
    expect(phone.mode).toBe("range");
    expect(phone.min).toBe(0);
    expect(phone.max).toBe(PEGEL_MAX_CM);
    expect(phone.unit).toBe("cm");
    expect(phone.confirmLabel).toBe("Pegel schätzen");
    expect(phone.submitted).toBe(true);

    const tv = familyMinigameTv(run, at);
    expect(tv.detail).toContain("Hochwasser");
    // Das 300-cm-Band plus eine beschriftete Marke am Rand für die 500 cm.
    expect(tv.cells.length).toBe(Math.ceil(PEGEL_MAX_CM / 20) + 1);
    const marke = tv.cells[tv.cells.length - 1];
    expect(marke.tone).toBe("mark");
    expect(marke.label).toContain(`${PEGEL_HOCHWASSER_CM} cm`);
    expect(marke.label).toContain("außerhalb der Skala");
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    const practice = start(true);
    expect(practice.run.practice).toBe(true);
    expect(familyMinigamePracticeMs("karte-08-neckarsteg-pegel")).toBe(20_000);
    const state = practice.run.state as PegelState;
    const ziel = pegelStandCm(state, practice.endsAt);
    const run = applyFamilyMinigameInput(
      practice.run,
      A.id,
      { kind: "estimate", value: ziel },
      practice.countdownEndsAt + 100,
    );
    const evaluation = evaluateFamilyMinigame(run, practice.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "karte-08-neckarsteg-pegel",
      partyId: "party:practice",
      at: practice.endsAt,
      evaluation,
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(familyPartyRecordRows()).toEqual([]);
    expect(personalBest("karte-08-neckarsteg-pegel", A.id)).toBeNull();
  });
});
