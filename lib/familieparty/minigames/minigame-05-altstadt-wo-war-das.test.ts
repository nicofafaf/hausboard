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
  ORTSFOTO_ZOOM,
  RATING_COLUMNS,
  RATING_ROWS,
  feldMitte,
  fieldName,
  ortsFotoDistance,
  ortsFotos,
  ortsFotoVerfuegbar,
} from "./minigame-05-altstadt-wo-war-das";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

function start(practice = false) {
  return startFamilyMinigameRun("karte-05-altstadt-wo-war-das", [A, B], T, () => 0.1, 2, {
    practice,
  });
}

describe("Karte 05 · Altstadt: Wo war das?", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("zeigt nur vollständig belegte Fotos und wertet den Feldabstand", () => {
    expect(ortsFotoVerfuegbar()).toBe(true);
    const fotos = ortsFotos();
    expect(fotos.length).toBeGreaterThan(0);
    for (const foto of fotos) {
      expect(foto.credit.license.length).toBeGreaterThan(0);
      expect(foto.credit.author.length).toBeGreaterThan(0);
      expect(foto.feld).toBeGreaterThanOrEqual(0);
      expect(foto.feld).toBeLessThan(RATING_COLUMNS * RATING_ROWS);
    }
    // Ein Foto ohne Nachweis fällt raus, es gibt keinen Platzhalter.
    expect(ortsFotos([{ id: "x", ort: "X", motiv: "y", src: "/x.jpg", alt: "x", feld: 1 }])).toEqual([]);

    const w = start();
    expect(w.endsAt - w.countdownEndsAt).toBe(12_000);
    const foto = (w.run.state as { foto: { feld: number } }).foto;
    const right = foto.feld;
    const wrong = (right + 1) % (RATING_COLUMNS * RATING_ROWS);

    let run = w.run;
    const at = w.countdownEndsAt + 100;
    run = applyFamilyMinigameInput(run, A.id, { kind: "cell", value: right }, at);
    run = applyFamilyMinigameInput(run, B.id, { kind: "cell", value: wrong }, at + 10);

    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    const anna = evaluation.rows.find((row) => row.playerId === A.id)!;
    const bert = evaluation.rows.find((row) => row.playerId === B.id)!;
    expect(anna.score).toBe(0);
    expect(bert.score).toBe(-ortsFotoDistance(wrong, right));
    expect(evaluation.coreValues?.[A.id]).toMatchObject({ value: 0, unit: "Felder", better: "lower" });
    expect(evaluation.ranking[0]).toBe(A.id);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.hitRate).toBe("2 von 2 nah dran");

    const phone = familyMinigamePhone(run, A.id, at)!;
    expect(phone.mode).toBe("grid");
    expect(phone.columns).toBe(5);
    expect(phone.options).toHaveLength(20);
    expect(phone.submitted).toBe(true);
    const tv = familyMinigameTv(run, at);
    expect(tv.image?.src.startsWith("/images/")).toBe(true);
    expect(tv.image?.credit).toContain("Foto:");
    expect(tv.cells).toHaveLength(20);
    // Während der Aufgabe noch ohne Zoom und Treffer-Marke.
    expect(tv.image?.zoom).toBeUndefined();
    expect(tv.image?.marker).toBeUndefined();
    expect(phone.image?.src).toBe(tv.image?.src);
    expect(phone.image?.marker).toBeUndefined();

    // Nach der Auflösung: Zoom auf das Zielfeld und sichtbare Treffer-Marke,
    // am TV und am Handy an derselben Stelle.
    const mitte = feldMitte(right);
    const resultTv = familyMinigameTv(run, w.endsAt, evaluation);
    expect(resultTv.phase).toBe("result");
    expect(resultTv.image?.src).toBe(tv.image?.src);
    expect(resultTv.image?.zoom).toEqual({ scale: ORTSFOTO_ZOOM, x: mitte.x, y: mitte.y });
    expect(resultTv.image?.marker).toEqual({ x: mitte.x, y: mitte.y, label: `Feld ${fieldName(right)}` });
    const resultPhone = familyMinigamePhone(run, A.id, w.endsAt, evaluation)!;
    expect(resultPhone.image?.zoom).toEqual(resultTv.image?.zoom);
    expect(resultPhone.image?.marker).toEqual(resultTv.image?.marker);
  });

  it("lässt die Übungsrunde aus Wertung und Rekordbuch", () => {
    const practice = start(true);
    expect(practice.run.practice).toBe(true);
    expect(familyMinigamePracticeMs("karte-05-altstadt-wo-war-das")).toBe(20_000);
    const foto = (practice.run.state as { foto: { feld: number } }).foto;
    const run = applyFamilyMinigameInput(
      practice.run,
      A.id,
      { kind: "cell", value: foto.feld },
      practice.countdownEndsAt + 100,
    );
    const evaluation = evaluateFamilyMinigame(run, practice.endsAt);
    const written = writeFamilyPartyRecords({
      gameId: "karte-05-altstadt-wo-war-das",
      partyId: "party:practice",
      at: practice.endsAt,
      evaluation,
      practice: true,
    });
    expect(written.newRecordIds).toEqual([]);
    expect(familyPartyRecordRows()).toEqual([]);
    expect(personalBest("karte-05-altstadt-wo-war-das", A.id)).toBeNull();
  });
});
