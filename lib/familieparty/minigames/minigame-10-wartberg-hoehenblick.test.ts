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
import { BAUWERKE, HOEHEN_MAX_M } from "./minigame-10-wartberg-hoehenblick";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

type HoehenState = { bauwerk: { name: string; meters: number } };

function start(practice = false) {
  return startFamilyMinigameRun("karte-10-wartberg-hoehenblick", [A, B], T, () => 0.6, 1, {
    practice,
  });
}

describe("Karte 10 · Wartberg: Höhenblick", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("nimmt je eine Schätzung und wertet die kleinste Abweichung", () => {
    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(10_000);
    const bauwerk = (w.run.state as HoehenState).bauwerk;
    expect(BAUWERKE.map((entry) => entry.name)).toContain(bauwerk.name);
    expect(bauwerk.meters).toBeGreaterThan(0);

    const at = w.countdownEndsAt + 100;
    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "estimate", value: bauwerk.meters }, at);
    run = applyFamilyMinigameInput(run, B.id, { kind: "estimate", value: bauwerk.meters + 30 }, at + 5);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    expect(anna.score).toBe(0);
    expect(bert.score).toBe(-30);
    expect(evaluation.coreValues?.[A.id].unit).toBe("m");
    expect(evaluation.solution).toBe(`${bauwerk.name}: ${bauwerk.meters} m`);
    expect(evaluation.ranking[0]).toBe(A.id);

    const phone = familyMinigamePhone(run, A.id, at)!;
    expect(phone.mode).toBe("range");
    expect(phone.max).toBe(HOEHEN_MAX_M);
    expect(phone.unit).toBe("m");
    expect(phone.confirmLabel).toBe("Höhe schätzen");
    expect(phone.instruction).toContain(bauwerk.name);

    const tv = familyMinigameTv(run, at);
    expect(tv.instruction).toContain(bauwerk.name);
    expect(tv.detail).toContain("40 m");
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    const practice = start(true);
    expect(practice.run.practice).toBe(true);
    expect(familyMinigamePracticeMs("karte-10-wartberg-hoehenblick")).toBe(20_000);
    const bauwerk = (practice.run.state as HoehenState).bauwerk;
    const run = applyFamilyMinigameInput(
      practice.run,
      A.id,
      { kind: "estimate", value: bauwerk.meters },
      practice.countdownEndsAt + 100,
    );
    const evaluation = evaluateFamilyMinigame(run, practice.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "karte-10-wartberg-hoehenblick",
      partyId: "party:practice",
      at: practice.endsAt,
      evaluation,
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(familyPartyRecordRows()).toEqual([]);
    expect(personalBest("karte-10-wartberg-hoehenblick", A.id)).toBeNull();
  });
});
