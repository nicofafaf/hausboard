import { describe, expect, it } from "vitest";
import {
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhone,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./framework";
import { familyMinigameMeta } from "./catalog";
import type { FamilyMinigameId, FamilyMinigameInput, FamilyMinigamePlayer } from "./types";

/**
 * Runde BD: die fünf neuen Spiele der Bibliothek. Jedes muss starten, Eingaben
 * annehmen, auswerten und TV wie Handy getrennt beschreiben.
 */
const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

const NEU: { id: FamilyMinigameId; input: FamilyMinigameInput }[] = [
  { id: "spurfolge", input: { kind: "cell", value: "1" } },
  { id: "gleichklang", input: { kind: "tap" } },
  { id: "halteband", input: { kind: "hold" } },
  { id: "signalwechsel", input: { kind: "choice", value: "0" } },
  { id: "saatkorb", input: { kind: "tap" } },
];

describe("FamilieParty – Bibliothek Runde BD", () => {
  for (const spiel of NEU) {
    it(`${spiel.id}: startet, wertet aus und trennt TV und Handy`, () => {
      const start = startFamilyMinigameRun(spiel.id, [A, B], T, () => 0.25, 1, {
        mode: "ffa",
        teams: {},
        teamDefinitions: [],
      });
      const run = start.run;
      const dauer = start.endsAt - run.countdownEndsAt; // reine Spielzeit ohne Countdown
      expect(dauer).toBeGreaterThanOrEqual(20_000);
      expect(dauer).toBeLessThanOrEqual(30_000);
      const meta = familyMinigameMeta(spiel.id);
      expect(meta.form).toBe("time");
      expect(meta.metric.better).toBe("higher");

      const nach = applyFamilyMinigameInput(run, A.id, spiel.input, run.countdownEndsAt + 1_200);
      const wertung = evaluateFamilyMinigame(nach, run.countdownEndsAt + 4_000);
      expect(wertung.rows).toHaveLength(2);
      expect(wertung.rows.some((row) => row.playerId === A.id)).toBe(true);
      expect(wertung.awards[A.id]).toBeGreaterThan(0);

      const tv = familyMinigameTv(nach, run.countdownEndsAt + 2_000, wertung);
      expect(tv.cells.length).toBeGreaterThan(0);
      expect(tv.players).toHaveLength(2);
      expect(tv.columns).toBeGreaterThan(0);

      const handy = familyMinigamePhone(nach, A.id, run.countdownEndsAt + 2_000, wertung);
      expect(handy?.gameId).toBe(spiel.id);
      expect(typeof handy?.mode).toBe("string");
      expect(handy?.phase).toBe("task");
      // Vor der Aufgabe bleibt die Eingabe zu.
      const vorher = familyMinigamePhone(nach, A.id, T, null);
      expect(vorher?.disabled).toBe(true);
    });
  }

  it("Gleichklang zählt nur Runden mit mindestens zwei Tippern", () => {
    let run = startFamilyMinigameRun("gleichklang", [A, B], T, () => 0.1, 1, {
      mode: "ffa",
      teams: {},
      teamDefinitions: [],
    }).run;
    // Fenster der ersten Runde: playAt + 1500, ±450 ms.
    run = applyFamilyMinigameInput(run, A.id, { kind: "tap" }, run.countdownEndsAt + 1_600);
    run = applyFamilyMinigameInput(run, B.id, { kind: "tap" }, run.countdownEndsAt + 1_700);
    const wertung = evaluateFamilyMinigame(run, T + 20_000);
    expect(wertung.rows.find((row) => row.playerId === A.id)?.label).toContain("1 von 5");
  });

  it("Halteband sammelt nur Zeit, solange der Knopf gehalten wird", () => {
    let run = startFamilyMinigameRun("halteband", [A, B], T, () => 0.1, 1, {
      mode: "ffa",
      teams: {},
      teamDefinitions: [],
    }).run;
    run = applyFamilyMinigameInput(run, A.id, { kind: "hold" }, run.countdownEndsAt + 1_000);
    run = applyFamilyMinigameInput(run, A.id, { kind: "release" }, run.countdownEndsAt + 5_000);
    const wertung = evaluateFamilyMinigame(run, T + 24_000);
    expect(wertung.rows.find((row) => row.playerId === A.id)?.valid).toBe(true);
  });
});
