/**
 * Etappe 5: Die Duelle 23 bis 27 müssen ihre Taler exakt nach der bestehenden
 * Regel auszahlen (Sieger 8, Verlierer 2 aus `scoreFlagship`), und zwar einmal
 * pro Duell statt pro Runde. Zuschauer-Handys dürfen nicht eingreifen, ein
 * fehlendes zweites Duell-Handy darf die Runde nicht hängen lassen, und die
 * Übungsrunde berührt weder Taler noch Rekordbuch.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { createRoom, joinRoom, startRoom } from "../../games/engine";
import type { FamiliePartyRoom } from "../../games/types";
import {
  advanceFamilieParty,
  decideFamiliePartyPractice,
  inputFamiliePartyMinigame,
  practiceFamiliePartyMinigame,
  startFamiliePartyMinigame,
} from "../logic";
import {
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhone,
  familyMinigamePracticeMs,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./framework";
import { familyPartyRecordRows, personalBest, resetFamilyPartyRecords } from "../records";
import type { FamilyMinigameId, FamilyMinigamePlayer, FamilyMinigameRun } from "./types";
import { DUEL_TIPP_PERIODE_MS, DUEL_TIPP_RUNDEN_MS } from "./minigame-23-marktplatz-duell-tipp";
import { zweikampfSignale } from "./minigame-24-schleuse-zweikampf";
import { REIZ_RUNDEN_MS } from "./minigame-25-deutschhof-reizbild";
import { BREZEL_RUNDEN_MS } from "./minigame-27-altstadt-brezelduell";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const lena = { id: "g:lena", name: "Lena", guest: true };

const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const DUEL_TEAMS = { [A.id]: "rot", [B.id]: "blau" };

const DUEL_KARTEN: FamilyMinigameId[] = [
  "karte-23-marktplatz-duell-tipp",
  "karte-24-schleuse-zweikampf",
  "karte-25-deutschhof-reizbild",
  "karte-26-neckarturm-turmduell",
  "karte-27-altstadt-brezelduell",
];

function startDuel(id: FamilyMinigameId, players: FamilyMinigamePlayer[] = [A, B]) {
  return startFamilyMinigameRun(id, players, T, () => 0.3, 1, { mode: "duel", teams: DUEL_TEAMS });
}

type Zug = { run: FamilyMinigameRun; at: number; playerId: string; input: { kind: string; value?: string | number } };

/** Anna spielt je Karte eine klare Gewinnlinie; Bert bleibt dahinter. */
function gewinnZuege(id: FamilyMinigameId, run: FamilyMinigameRun): Zug[] {
  const playAt = (run.state as { playAt: number }).playAt;
  if (id === "karte-23-marktplatz-duell-tipp") {
    const zuege: Zug[] = [];
    for (let runde = 0; runde < 2; runde += 1) {
      const start = playAt + runde * DUEL_TIPP_RUNDEN_MS + 5;
      zuege.push({ run, at: start, playerId: A.id, input: { kind: "tap" } });
      zuege.push({ run, at: start + DUEL_TIPP_PERIODE_MS / 4, playerId: B.id, input: { kind: "tap" } });
    }
    return zuege;
  }
  if (id === "karte-24-schleuse-zweikampf") {
    const signale = zweikampfSignale(run.state as never);
    return signale.flatMap((signal) => [
      { run, at: signal.at + 30, playerId: A.id, input: { kind: "tap" } },
      { run, at: signal.at + 200, playerId: B.id, input: { kind: "tap" } },
    ]);
  }
  if (id === "karte-25-deutschhof-reizbild") {
    const runden = (run.state as unknown as { runden: { motiv: string; optionen: string[] }[] }).runden;
    return runden.slice(0, 3).map((runde, index) => ({
      run,
      at: playAt + index * REIZ_RUNDEN_MS + 100,
      playerId: A.id,
      input: { kind: "choice", value: runde.motiv },
    }));
  }
  if (id === "karte-26-neckarturm-turmduell") {
    const griffe = (run.state as unknown as { griffe: { at: number; seite: "links" | "rechts" }[] }).griffe;
    return griffe.map((griff) => ({
      run,
      at: griff.at + 50,
      playerId: A.id,
      input: { kind: "choice", value: griff.seite },
    }));
  }
  return [0, 1, 2].map((runde) => ({
    run,
    at: playAt + runde * BREZEL_RUNDEN_MS + 100,
    playerId: A.id,
    input: { kind: "choice", value: 4 },
  }));
}

function spiele(id: FamilyMinigameId) {
  const w = startDuel(id);
  let run = w.run;
  for (const zug of gewinnZuege(id, w.run)) {
    if (zug.at > run.endsAt) break;
    run = applyFamilyMinigameInput(run, zug.playerId, zug.input as never, zug.at);
  }
  return { w, run };
}

/** Ein Raum in Runde 3: Dort ist der Moduszyklus beim Duell. */
function duelRoom(): FamiliePartyRoom {
  const base = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 20 },
  });
  const joined = joinRoom(base, selina, T + 1);
  const withLena = joinRoom(joined, lena, T + 2) as FamiliePartyRoom;
  const started = startRoom(withLena, nico.id, T + 3) as FamiliePartyRoom;
  return { ...started, round: 3 };
}

describe("Duelle 23–27", () => {
  beforeEach(() => resetFamilyPartyRecords());

  it("zahlt dem Sieger 8 und dem Verlierer 2 Taler, einmal pro Duell statt pro Runde", () => {
    for (const id of DUEL_KARTEN) {
      const { w, run } = spiele(id);
      const evaluation = evaluateFamilyMinigame(run, Math.min(w.endsAt, run.endsAt));
      expect(evaluation.winnerIds, id).toEqual([A.id]);
      expect(evaluation.awards[A.id], id).toBe(8);
      expect(evaluation.awards[B.id], id).toBe(2);
      // Auch bei drei Runden oder vier Signalen gibt es genau zwei Beträge.
      expect(Object.keys(evaluation.awards), id).toHaveLength(2);
      expect(evaluation.rows, id).toHaveLength(2);
    }
  });

  it("bucht die 8/2 aus einem laufenden Duell genau einmal auf die Taler", () => {
    const room = duelRoom();
    const started = startFamiliePartyMinigame(
      room,
      "feld",
      T + 1_000,
      () => 0.3,
      "feld",
      "karte-24-schleuse-zweikampf",
    );
    const game = started.minigame!;
    expect(game.mode).toBe("duel");
    expect(game.run.players).toHaveLength(2);
    const [erster, zweiter] = game.run.players;

    let laufend = advanceFamilieParty(started, game.bettingEndsAt + 1);
    expect(laufend.minigame?.status).toBe("lauf");

    const signale = zweikampfSignale(laufend.minigame!.run.state as never);
    for (const signal of signale.slice(0, 3)) {
      laufend = inputFamiliePartyMinigame(laufend, erster.id, { kind: "tap" }, signal.at + 30);
    }
    const vorher = { ...laufend.coins };

    const fertig = advanceFamilieParty(laufend, laufend.minigame!.endsAt + 1);
    const ergebnis = fertig.minigame!;
    expect(ergebnis.status).toBe("ergebnis");
    expect(ergebnis.awards[erster.id]).toBe(8);
    expect(ergebnis.awards[zweiter.id]).toBe(2);
    expect(fertig.coins[erster.id]! - (vorher[erster.id] ?? 0)).toBe(8);
    expect(fertig.coins[zweiter.id]! - (vorher[zweiter.id] ?? 0)).toBe(2);

    // Noch einmal aufräumen zahlt nicht doppelt aus.
    const nochmal = advanceFamilieParty(fertig, fertig.minigame!.resultAt! + 10);
    expect(nochmal.coins[erster.id]).toBe(fertig.coins[erster.id]);
    expect(nochmal.coins[zweiter.id]).toBe(fertig.coins[zweiter.id]);
  });

  it("lässt Zuschauer-Handys nicht mitreden", () => {
    const room = duelRoom();
    const started = startFamiliePartyMinigame(
      room,
      "feld",
      T + 1_000,
      () => 0.3,
      "feld",
      "karte-25-deutschhof-reizbild",
    );
    const game = started.minigame!;
    const spectator = started.players.find(
      (player) => !game.run.players.some((entry) => entry.id === player.id),
    )!;
    expect(familyMinigamePhone(game.run, spectator.id, game.countdownEndsAt + 100)).toBeNull();
    expect(() =>
      applyFamilyMinigameInput(game.run, spectator.id, { kind: "tap" }, game.countdownEndsAt + 100),
    ).toThrow(/nicht in diesem Minispiel/);

    const laufend = advanceFamilieParty(started, game.bettingEndsAt + 1);
    expect(laufend.minigame?.status).toBe("lauf");
    expect(() =>
      inputFamiliePartyMinigame(
        laufend,
        spectator.id,
        { kind: "choice", value: "Rathaus" },
        laufend.minigame!.countdownEndsAt + 100,
      ),
    ).toThrow(/nicht in diesem Minispiel/);
  });

  it("beendet das Duell ohne zweites Handy sauber statt zu hängen", () => {
    for (const id of DUEL_KARTEN) {
      const w = startDuel(id, [A]);
      expect(w.endsAt - w.countdownEndsAt, id).toBeGreaterThan(0);
      const at = w.countdownEndsAt + 100;
      const phone = familyMinigamePhone(w.run, A.id, at)!;
      expect(phone.disabled, id).toBe(false);
      expect(familyMinigameTv(w.run, at).cells.length, id).toBeGreaterThan(0);

      const evaluation = evaluateFamilyMinigame(w.run, w.endsAt);
      expect(evaluation.rows, id).toHaveLength(1);
      expect(Number.isFinite(evaluation.rows[0].score), id).toBe(true);
      expect(evaluation.ranking, id).toEqual([A.id]);
    }
  });

  it("lässt die Übungsrunde aus Talern und Rekordbuch", () => {
    const room = duelRoom();
    const angebot = startFamiliePartyMinigame(
      room,
      "feld",
      T + 1_000,
      () => 0.3,
      "feld",
      "karte-26-neckarturm-turmduell",
      { practice: true },
    );
    expect(angebot.minigame?.status).toBe("angebot");
    const teilnehmer = angebot.minigame!.run.players[0];
    const talerVorher = { ...angebot.coins };

    const uebung = decideFamiliePartyPractice(angebot, teilnehmer.id, "ueben", T + 1_100);
    expect(uebung.minigame?.status).toBe("uebung");
    expect(uebung.minigame?.practiceRun?.practice).toBe(true);

    const vorbei = advanceFamilieParty(uebung, uebung.minigame!.endsAt + 1);
    expect(vorbei.minigame?.practiceResult).not.toBeNull();
    expect(vorbei.coins).toEqual(talerVorher);
    expect(familyPartyRecordRows()).toEqual([]);

    const weiter = practiceFamiliePartyMinigame(vorbei, nico.id, "weiter", T + 30_000);
    expect(weiter.minigame?.status).toBe("wetten");
    expect(weiter.coins).toEqual(talerVorher);
  });

  it("teilt bei einem Duell ohne jede Eingabe 5/5 – kein Nullpunkt", () => {
    for (const id of DUEL_KARTEN) {
      const w = startDuel(id);
      const evaluation = evaluateFamilyMinigame(w.run, w.endsAt);
      expect(Object.values(evaluation.awards).sort((a, b) => a - b), id).toEqual([5, 5]);
      expect(personalBest(id, A.id), id).toBeNull();
    }
  });

  it("führt die Übungsdauern der fünf Duelle", () => {
    expect(familyMinigamePracticeMs("karte-23-marktplatz-duell-tipp")).toBe(15_000);
    expect(familyMinigamePracticeMs("karte-24-schleuse-zweikampf")).toBe(15_000);
    expect(familyMinigamePracticeMs("karte-25-deutschhof-reizbild")).toBe(15_000);
    expect(familyMinigamePracticeMs("karte-26-neckarturm-turmduell")).toBe(20_000);
    expect(familyMinigamePracticeMs("karte-27-altstadt-brezelduell")).toBe(15_000);
  });
});
