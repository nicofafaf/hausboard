/**
 * Etappe 6: Jede der 30 Katalogkarten wird einmal als Übungsrunde gespielt.
 *
 * Die Eingaben kommen aus der Handy-Sicht (Modus, Optionen, Grenzen), nicht aus
 * dem Modulzustand: So prüft der Test, dass jede Karte ihre Übung wirklich
 * bedienbar hält und mit einer endlichen Wertung endet. Eine Karte, die ohne
 * kartenspezifische Lösung keine gültige Zeile liefert, fällt hier nicht durch –
 * sie muss aber sauber enden und darf nichts ins Rekordbuch schreiben.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  FAMILY_MINIGAME_IDS,
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhone,
  familyMinigamePracticeMs,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./framework";
import { MINIGAME_CATALOG } from "./catalog";
import {
  familyPartyRecordRows,
  personalBest,
  resetFamilyPartyRecords,
  writeFamilyPartyRecords,
} from "../records";
import type {
  FamilyMinigameId,
  FamilyMinigameInput,
  FamilyMinigamePhoneTask,
  FamilyMinigamePlayer,
} from "./types";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

const KARTEN = FAMILY_MINIGAME_IDS.filter((id) => id.startsWith("karte-"));

/**
 * Diese Karten brauchen die richtige Antwort (grünes Signal, falsches Motiv,
 * Codehälfte, Reihenfolge, Betrag, Glockenfolge, Kugelreihe, Formenfolge).
 * Blind die erste Fläche zu tippen ergibt dort keine gültige Zeile; die Karten
 * selbst prüfen ihre Lösung in ihren eigenen Kartentests. Hier müssen sie nur
 * sauber enden und dürfen nichts ins Rekordbuch schreiben.
 */
const OHNE_BLINDLOESUNG: FamilyMinigameId[] = [
  "karte-01-hafen-blitz",
  "karte-02-zahlenjagd-campus",
  "karte-09-deutschhof-was-passt-nicht",
  "karte-14-nsu-museum-zwillingsblick",
  "karte-15-stadtgalerie-team-tresor",
  "karte-17-marktplatz-marktstand",
  "karte-18-kilianskirche-glockenfolge",
  "karte-20-experimenta-forschungsteam",
  "karte-28-bukowski-nachtduell",
];

/** Eine plausible Eingabe allein aus der Handy-Sicht. */
function eingabeAusAufgabe(task: FamilyMinigamePhoneTask): FamilyMinigameInput | null {
  const option = task.options?.[0]?.id ?? "0";
  switch (task.mode) {
    case "tap":
      return { kind: "tap" };
    case "choice":
      return { kind: "choice", value: option };
    case "number":
      return { kind: "number", value: task.min ?? 0 };
    case "slider":
    case "range":
    case "estimate":
      return { kind: "estimate", value: task.min ?? 0 };
    case "sort":
      return { kind: "submit" };
    case "grid":
      return { kind: "cell", index: 0, value: 0 };
    case "sequence":
    case "memory":
      return { kind: "cell", value: 0 };
    case "race":
      return { kind: "move", direction: "up" };
    default:
      return null;
  }
}

describe("FamilieParty – alle 30 Übungsrunden", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("enthält genau 30 Karten und alle sind fertig", () => {
    expect(KARTEN).toHaveLength(30);
    expect(MINIGAME_CATALOG).toHaveLength(30);
    for (const id of KARTEN) {
      const eintrag = MINIGAME_CATALOG.find((game) => game.id === id);
      expect(eintrag, id).toBeDefined();
      expect(eintrag!.implemented, id).toBe(true);
    }
  });

  it("spielt jede Übung einmal durch, ohne Rekord und ohne Taler", () => {
    const ohneGueltigeZeile: FamilyMinigameId[] = [];
    for (const id of KARTEN) {
      const dauer = familyMinigamePracticeMs(id);
      const w = startFamilyMinigameRun(id, [A, B], T, () => 0.3, 1, {
        practice: true,
        durationMs: dauer,
      });
      expect(w.run.practice, id).toBe(true);
      expect(w.endsAt - w.countdownEndsAt, id).toBe(dauer);

      let run = w.run;
      for (let at = w.countdownEndsAt + 120; at < w.endsAt - 100; at += 400) {
        for (const player of [A, B]) {
          const task = familyMinigamePhone(run, player.id, at);
          if (!task || task.disabled) continue;
          const input = eingabeAusAufgabe(task);
          if (!input) continue;
          try {
            run = applyFamilyMinigameInput(run, player.id, input, at);
          } catch {
            // Manche Karten schließen ihr Fenster hart; der nächste Takt kommt.
          }
        }
      }

      const evaluation = evaluateFamilyMinigame(run, run.endsAt);
      expect(evaluation.rows, id).toHaveLength(2);
      for (const row of evaluation.rows) {
        expect(Number.isFinite(row.score), `${id} · ${row.playerId}`).toBe(true);
        expect(row.name.length, id).toBeGreaterThan(0);
      }
      if (!evaluation.rows.some((row) => row.valid)) ohneGueltigeZeile.push(id);
      expect(familyMinigameTv(run, run.endsAt).cells.length, id).toBeGreaterThan(0);

      const written = writeFamilyPartyRecords({
        gameId: id,
        partyId: "party:uebung",
        at: run.endsAt,
        evaluation,
        practice: true,
      });
      expect(written.newRecordIds, id).toEqual([]);
    }

    // Übungen schreiben nie ins Rekordbuch.
    expect(familyPartyRecordRows()).toEqual([]);
    for (const id of KARTEN) {
      expect(personalBest(id, A.id), id).toBeNull();
      expect(personalBest(id, B.id), id).toBeNull();
    }

    // Karten, die ohne kartenspezifische Lösung keine gültige Zeile liefern,
    // werden nicht versteckt: Der Test hält die Liste ausdrücklich fest.
    expect([...ohneGueltigeZeile].sort()).toEqual([...OHNE_BLINDLOESUNG].sort());
    // Alle anderen 21 Karten werten die blinde Übungseingabe schon gültig.
    expect(KARTEN.length - ohneGueltigeZeile.length).toBe(21);
  });

  it("gibt jeder Übung eine eigene, feste Dauer zwischen 12 und 45 Sekunden", () => {
    for (const id of KARTEN) {
      const dauer = familyMinigamePracticeMs(id);
      expect(dauer, id).toBeGreaterThanOrEqual(12_000);
      expect(dauer, id).toBeLessThanOrEqual(45_000);
    }
  });
});
