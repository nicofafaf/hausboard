import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, publicRoom, startRoom } from "../../games/engine";
import type { FamiliePartyRoom } from "../../games/types";
import {
  FAMILY_MINIGAME_ACTIVE_IDS,
  FAMILY_MINIGAME_BETTING_MS,
  FAMILY_MINIGAME_COUNTDOWN_MS,
  FAMILY_MINIGAME_IDS,
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigameCatalog,
  familyMinigamePhone,
  familyMinigamePhase,
  familyMinigameTv,
  pickFamilyMinigame,
  startFamilyMinigameRun,
} from "./framework";
import { scoreRows } from "./scoring";
import type {
  FamilyMinigameId,
  FamilyMinigameInput,
  FamilyMinigamePlayer,
  FamilyMinigameRun,
} from "./types";
import {
  advanceFamilieParty,
  inputFamiliePartyMinigame,
  resolveFamiliePartyField,
  rollFamilieParty,
  startFamiliePartyMinigame,
} from "../logic";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cleo", name: "Cleo" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };
const ALL = [A, B, C, D];
const OUTSIDER = "p:fremd";

function run(
  id: FamilyMinigameId,
  players: FamilyMinigamePlayer[] = [A, B],
  random: () => number = () => 0.2,
): ReturnType<typeof startFamilyMinigameRun> {
  return startFamilyMinigameRun(id, players, T, random, 4);
}

function taskTime(w: ReturnType<typeof startFamilyMinigameRun>): number {
  return w.countdownEndsAt + 100;
}

function tap(runState: FamilyMinigameRun, playerId: string, at: number): FamilyMinigameRun {
  return applyFamilyMinigameInput(runState, playerId, { kind: "tap" }, at);
}

function input(
  runState: FamilyMinigameRun,
  playerId: string,
  value: FamilyMinigameInput,
  at: number,
): FamilyMinigameRun {
  return applyFamilyMinigameInput(runState, playerId, value, at);
}

function sortHandWithMoves(
  runState: FamilyMinigameRun,
  playerId: string,
  hand: { id: string; value: number }[],
  startAt: number,
): FamilyMinigameRun {
  const target = [...hand].sort((first, second) => first.value - second.value);
  const current = [...hand];
  let next = runState;
  let at = startAt;
  for (let targetIndex = 0; targetIndex < target.length; targetIndex += 1) {
    let currentIndex = current.findIndex((card) => card.id === target[targetIndex].id);
    while (currentIndex > targetIndex) {
      next = input(next, playerId, { kind: "move", index: currentIndex, direction: "up" }, at);
      [current[currentIndex - 1], current[currentIndex]] = [current[currentIndex], current[currentIndex - 1]];
      currentIndex -= 1;
      at += 10;
    }
  }
  return next;
}

describe("FamilieParty – Minispiel-Gerüst", () => {
  it("registriert alle Spiele datengetrieben", () => {
    const catalog = familyMinigameCatalog();
    expect(catalog).toHaveLength(FAMILY_MINIGAME_IDS.length);
    expect(catalog.map((entry) => entry.id)).toEqual(FAMILY_MINIGAME_IDS);
    expect(new Set(catalog.map((entry) => entry.id)).size).toBe(FAMILY_MINIGAME_IDS.length);
    expect(FAMILY_MINIGAME_ACTIVE_IDS.length).toBeGreaterThanOrEqual(26);
    for (const entry of catalog) {
      expect(entry.title.length).toBeGreaterThan(2);
      expect(entry.description.length).toBeGreaterThan(10);
      expect(entry.durationMs).toBeGreaterThan(0);
    }
  });

  it("hält Wetten, Countdown und Aufgabe in festen Serverfenstern", () => {
    const w = run("blitzreaktion");
    expect(w.bettingEndsAt).toBe(T + FAMILY_MINIGAME_BETTING_MS);
    expect(w.countdownEndsAt).toBe(T + FAMILY_MINIGAME_BETTING_MS + FAMILY_MINIGAME_COUNTDOWN_MS);
    expect(w.endsAt).toBe(w.countdownEndsAt + 12_000);
    expect(familyMinigamePhase(w.run, T)).toBe("countdown");
    expect(familyMinigamePhase(w.run, w.countdownEndsAt - 1)).toBe("countdown");
    expect(familyMinigamePhase(w.run, w.countdownEndsAt)).toBe("task");
    expect(familyMinigamePhase(w.run, w.endsAt)).toBe("result");
  });

  it("weist Eingaben vor dem Countdown, nach der Grenze und von Fremden ab", () => {
    const w = run("blitzreaktion", [A, B], () => 0);
    expect(() => tap(w.run, A.id, w.countdownEndsAt - 1)).toThrow(/Countdown/);
    expect(() => tap(w.run, A.id, w.endsAt + 1)).toThrow(/vorbei/);
    expect(() => tap(w.run, OUTSIDER, w.countdownEndsAt + 10)).toThrow(/nicht in diesem Minispiel/);
    expect(familyMinigamePhone(w.run, OUTSIDER, taskTime(w))).toBeNull();
  });

  it("begrenzt Eingaben pro Sekunde serverseitig", () => {
    const w = run("zahlenjagd");
    let next = w.run;
    for (let index = 0; index < 20; index += 1) {
      next = input(next, A.id, { kind: "number", value: 50 }, w.countdownEndsAt + 10);
    }
    expect(next.accepted).toBe(12);
  });

  it("vergibt bei Gleichstand die Rangsumme geteilt und lässt Reste verfallen", () => {
    const evaluation = scoreRows(
      [
        { playerId: A.id, name: A.name, score: 10, label: "gleich", valid: true },
        { playerId: B.id, name: B.name, score: 10, label: "gleich", valid: true },
        { playerId: C.id, name: C.name, score: 5, label: "danach", valid: true },
        { playerId: D.id, name: D.name, score: 1, label: "letzter", valid: true },
      ],
      ALL,
    );
    expect(evaluation.tiedTop).toBe(true);
    expect(evaluation.winnerIds).toEqual([A.id, B.id]);
    expect(evaluation.awards[A.id]).toBe(6);
    expect(evaluation.awards[B.id]).toBe(6);
    expect(evaluation.awards[C.id]).toBe(3);
    expect(evaluation.awards[D.id]).toBe(2);
    expect(Object.values(evaluation.awards).reduce((sum, value) => sum + value, 0)).toBe(17);
  });

  it("wählt alle aktiven Spiele ohne Wiederholung und beginnt danach einen neuen Zyklus", () => {
    const used = FAMILY_MINIGAME_ACTIVE_IDS.slice(0, 5);
    expect(pickFamilyMinigame(used, () => 0)).toBe(FAMILY_MINIGAME_ACTIVE_IDS[5]);
    expect(pickFamilyMinigame([...FAMILY_MINIGAME_ACTIVE_IDS], () => 0)).toBe(FAMILY_MINIGAME_ACTIVE_IDS[0]);
    const seen = new Set<FamilyMinigameId>();
    for (let index = 0; index < FAMILY_MINIGAME_ACTIVE_IDS.length; index += 1) {
      seen.add(pickFamilyMinigame([...seen], () => 0));
    }
    expect(seen.size).toBe(FAMILY_MINIGAME_ACTIVE_IDS.length);
  });

  it("enthält zehn fertige Katalogkarten", () => {
    expect(FAMILY_MINIGAME_ACTIVE_IDS).toContain("karte-01-hafen-blitz");
    expect(FAMILY_MINIGAME_ACTIVE_IDS).toContain("karte-02-zahlenjagd-campus");
    expect(FAMILY_MINIGAME_ACTIVE_IDS).toContain("karte-03-merkfolge-kilianskirche");
    expect(FAMILY_MINIGAME_ACTIVE_IDS).toContain("karte-04-neckarturm-wie-weit");
    expect(FAMILY_MINIGAME_ACTIVE_IDS).toContain("karte-05-altstadt-wo-war-das");
    expect(FAMILY_MINIGAME_ACTIVE_IDS).toContain("karte-06-rathaus-sortieren");
    expect(FAMILY_MINIGAME_ACTIVE_IDS).toContain("karte-07-stadtgalerie-farbcode");
    expect(FAMILY_MINIGAME_ACTIVE_IDS).toContain("karte-08-neckarsteg-pegel");
    expect(FAMILY_MINIGAME_ACTIVE_IDS).toContain("karte-09-deutschhof-was-passt-nicht");
    expect(FAMILY_MINIGAME_ACTIVE_IDS).toContain("karte-10-wartberg-hoehenblick");
    expect(FAMILY_MINIGAME_ACTIVE_IDS.length).toBeGreaterThanOrEqual(26);
  });
});

describe("FamilieParty – die acht Minispiele", () => {
  it("Blitzreaktion: zu früh disqualifiziert, der erste gültige Tipp gewinnt", () => {
    const w = run("blitzreaktion", [A, B], () => 0);
    const state = w.run.state as unknown as { goAt: number };
    const early = tap(w.run, A.id, w.countdownEndsAt + 1);
    expect(w.run.accepted).toBe(0);
    const p1 = tap(early, B.id, state.goAt + 20);
    const evaluation = evaluateFamilyMinigame(p1, w.endsAt);
    expect(evaluation.awards[A.id] ?? 0).toBe(0);
    expect(evaluation.awards[B.id]).toBe(8);
    expect(evaluation.solution).toContain("Bert");
    const phone = familyMinigamePhone(p1, A.id, w.endsAt, evaluation)!;
    expect(phone.status).toContain("disqualifiziert");
  });

  it("Blitzreaktion: gleiche Zeit teilt die Punkte", () => {
    const w = run("blitzreaktion", [A, B], () => 0);
    const state = w.run.state as unknown as { goAt: number };
    let next = tap(w.run, A.id, state.goAt + 10);
    next = tap(next, B.id, state.goAt + 10);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.tiedTop).toBe(true);
    expect(evaluation.awards[A.id]).toBe(6);
    expect(evaluation.awards[B.id]).toBe(6);
  });

  it("Zahlenjagd: das Handy bekommt nie die Zielzahl", () => {
    const w = run("zahlenjagd", [A, B], () => 0.2);
    const state = w.run.state as unknown as { target: number };
    const phone = familyMinigamePhone(w.run, A.id, taskTime(w))!;
    expect(phone.mode).toBe("number");
    expect(phone.detail).not.toContain(String(state.target));
    expect(JSON.stringify(phone)).not.toContain("\"target\"");
    expect(familyMinigameTv(w.run, taskTime(w)).cells).toHaveLength(12);
  });

  it("Zahlenjagd: richtige Antwort in Zeit gewinnt, falsche zählt nicht", () => {
    const w = run("zahlenjagd", [A, B], () => 0.2);
    const state = w.run.state as unknown as { target: number; playAt: number };
    let next = input(w.run, A.id, { kind: "number", value: state.target }, state.playAt + 50);
    next = input(next, B.id, { kind: "number", value: state.target + 1 }, state.playAt + 60);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id] ?? 0).toBe(0);
    expect(evaluation.rows.find((row) => row.playerId === B.id)?.valid).toBe(false);
  });

  it("Zahlenjagd: gleiche richtige Zeit teilt die Punkte", () => {
    const w = run("zahlenjagd", [A, B], () => 0.2);
    const state = w.run.state as unknown as { target: number; playAt: number };
    let next = input(w.run, A.id, { kind: "number", value: state.target }, state.playAt + 50);
    next = input(next, B.id, { kind: "number", value: state.target }, state.playAt + 50);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.tiedTop).toBe(true);
    expect(evaluation.awards[A.id]).toBe(6);
    expect(evaluation.awards[B.id]).toBe(6);
  });

  it("Merkfolge: erst nach dem Merkfenster tippen, Handy ohne Folge", () => {
    const w = run("merkfolge", [A, B], () => 0.1);
    const state = w.run.state as unknown as { sequence: number[]; revealEndsAt: number };
    const phone = familyMinigamePhone(w.run, A.id, state.revealEndsAt - 100)!;
    expect(phone.mode).toBe("sequence");
    expect(phone).not.toHaveProperty("sequence");
    expect(JSON.stringify(phone)).not.toContain("revealEndsAt");
    expect(() => input(w.run, A.id, { kind: "cell", value: state.sequence[0] }, state.revealEndsAt - 1)).toThrow(
      /ansehen/,
    );
    let next = w.run;
    for (let index = 0; index < state.sequence.length; index += 1) {
      next = input(next, A.id, { kind: "cell", value: state.sequence[index] }, state.revealEndsAt + 100 + index * 50);
    }
    next = input(next, B.id, { kind: "cell", value: state.sequence[0] }, state.revealEndsAt + 100);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(5);
    expect(evaluation.solution).toBeTruthy();
  });

  it("Merkfolge: vollständige gleiche Folge teilt die Punkte", () => {
    const w = run("merkfolge", [A, B], () => 0.1);
    const state = w.run.state as unknown as { sequence: number[]; revealEndsAt: number };
    let next = w.run;
    for (const player of [A, B]) {
      for (let index = 0; index < state.sequence.length; index += 1) {
        next = input(next, player.id, { kind: "cell", value: state.sequence[index] }, state.revealEndsAt + 100 + index * 10);
      }
    }
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.tiedTop).toBe(true);
    expect(evaluation.awards[A.id]).toBe(6);
    expect(evaluation.awards[B.id]).toBe(6);
  });

  it("Schieber: exaktes gemeinsames Ziel und gleicher Abstand teilen", () => {
    const w = run("schieber", [A, B], () => 0.1);
    const state = w.run.state as unknown as { target: number; values: Record<string, number | null> };
    const phone = familyMinigamePhone(w.run, A.id, taskTime(w))!;
    expect(phone.detail).toContain(String(state.target));
    expect(JSON.stringify(phone)).not.toContain("values");
    let next = input(w.run, A.id, { kind: "slider", value: 4 }, taskTime(w));
    next = input(next, B.id, { kind: "slider", value: 5 }, taskTime(w));
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.solution).toContain("genau getroffen");
    expect(evaluation.awards[A.id]).toBe(6);
    expect(evaluation.awards[B.id]).toBe(6);
  });

  it("Schieber: gleicher Abstand zum Ziel teilt die Punkte", () => {
    const w = run("schieber", [A, B], () => 0.1);
    let next = input(w.run, A.id, { kind: "slider", value: 4 }, taskTime(w));
    next = input(next, B.id, { kind: "slider", value: 4 }, taskTime(w));
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.tiedTop).toBe(true);
    expect(evaluation.awards[A.id]).toBe(6);
    expect(evaluation.awards[B.id]).toBe(6);
  });

  it("Schätzen: das Handy zeigt die Frage, aber nicht die Lösung", () => {
    const w = run("schaetzen", [A, B], () => 0);
    const state = w.run.state as unknown as { question: { answer: number; unit: string } };
    const phone = familyMinigamePhone(w.run, A.id, taskTime(w))!;
    expect(phone.mode).toBe("estimate");
    expect(phone.detail).toContain(state.question.unit);
    expect(JSON.stringify(phone)).not.toContain(String(state.question.answer));
  });

  it("Schätzen: gleicher Abstand teilt die Punkte, der nächste Tipp gewinnt sonst", () => {
    const w = run("schaetzen", [A, B], () => 0);
    const state = w.run.state as unknown as { question: { answer: number } };
    let next = input(w.run, A.id, { kind: "estimate", value: state.question.answer - 1 }, taskTime(w));
    next = input(next, B.id, { kind: "estimate", value: state.question.answer + 1 }, taskTime(w));
    const tie = evaluateFamilyMinigame(next, w.endsAt);
    expect(tie.tiedTop).toBe(true);
    expect(tie.awards[A.id]).toBe(6);
    expect(tie.awards[B.id]).toBe(6);

    let close = input(w.run, A.id, { kind: "estimate", value: state.question.answer }, taskTime(w));
    close = input(close, B.id, { kind: "estimate", value: state.question.answer + 5 }, taskTime(w));
    const evaluation = evaluateFamilyMinigame(close, w.endsAt);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(5);
  });

  it("Sortieren: eigene Karten, Verschieben und Abgabe", () => {
    const w = run("sortieren", [A, B], () => 0);
    const state = w.run.state as unknown as { hands: Record<string, { id: string; value: number }[]> };
    const phone = familyMinigamePhone(w.run, A.id, taskTime(w))!;
    expect(phone.mode).toBe("sort");
    expect(phone.cards).toHaveLength(4);
    expect(phone.cards?.map((card) => card.id)).toEqual(state.hands[A.id].map((card) => card.id));
    const before = state.hands[A.id].map((card) => card.id);
    let next = input(w.run, A.id, { kind: "move", index: 0, direction: "down" }, taskTime(w));
    const after = (next.state as unknown as typeof state).hands[A.id].map((card) => card.id);
    expect(after[0]).toBe(before[1]);
    expect(after[1]).toBe(before[0]);
    // Beide sortieren ihre eigenen Karten und geben gleichzeitig ab.
    const hands = (next.state as unknown as typeof state).hands;
    next = sortHandWithMoves(next, A.id, hands[A.id], taskTime(w) + 200);
    next = sortHandWithMoves(next, B.id, hands[B.id], taskTime(w) + 400);
    next = input(next, A.id, { kind: "submit" }, taskTime(w) + 800);
    next = input(next, B.id, { kind: "submit" }, taskTime(w) + 800);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.rows.every((row) => row.valid)).toBe(true);
    expect(evaluation.tiedTop).toBe(true);
  });

  it("Duell-Tipp: gleicher Reiz, schnellster richtiger Tipp gewinnt", () => {
    const w = run("duelltipp", [A, B], () => 0);
    const state = w.run.state as unknown as { question: { correct: number } };
    const phone = familyMinigamePhone(w.run, A.id, taskTime(w))!;
    expect(JSON.stringify(phone)).not.toContain("\"correct\"");
    let next = input(w.run, A.id, { kind: "choice", value: state.question.correct }, taskTime(w) + 50);
    next = input(next, B.id, { kind: "choice", value: state.question.correct }, taskTime(w) + 200);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(5);
  });

  it("Duell-Tipp: zwei Paarungen können gleichzeitig gewinnen", () => {
    const w = run("duelltipp", ALL, () => 0);
    const state = w.run.state as unknown as { question: { correct: number } };
    let next = input(w.run, A.id, { kind: "choice", value: state.question.correct }, taskTime(w) + 50);
    next = input(next, C.id, { kind: "choice", value: state.question.correct }, taskTime(w) + 50);
    next = input(next, B.id, { kind: "choice", value: state.question.correct }, taskTime(w) + 150);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.tiedTop).toBe(true);
    expect(evaluation.awards[A.id]).toBe(6);
    expect(evaluation.awards[C.id]).toBe(6);
    expect(evaluation.awards[B.id]).toBe(3);
  });

  it("Gedächtnis-Wette: erst wetten, dann Symbole wählen, keine Sequenz am Handy", () => {
    const w = run("gedaechtniswette", [A, B], () => 0.1);
    const state = w.run.state as unknown as {
      sequence: number[];
      pool: string[];
      revealEndsAt: number;
    };
    const phone = familyMinigamePhone(w.run, A.id, state.revealEndsAt - 100)!;
    expect(phone.mode).toBe("memory");
    expect(phone.memoryStep).toBe("bet");
    expect(JSON.stringify(phone)).not.toContain("sequence");
    expect(() => input(w.run, A.id, { kind: "bet", value: 3 }, state.revealEndsAt - 1)).toThrow(/ansehen/);
    let next = input(w.run, A.id, { kind: "bet", value: 5 }, state.revealEndsAt + 50);
    for (const index of state.sequence) {
      next = input(next, A.id, { kind: "pick", value: state.pool[index] }, state.revealEndsAt + 100);
    }
    next = input(next, B.id, { kind: "bet", value: 3 }, state.revealEndsAt + 50);
    next = input(next, B.id, { kind: "pick", value: state.pool[state.sequence[0]] }, state.revealEndsAt + 100);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(5);
    expect(evaluation.solution).toBeTruthy();
  });

  it("Gedächtnis-Wette: gleiche Trefferzahl und gleiche Wette teilen", () => {
    const w = run("gedaechtniswette", [A, B], () => 0.1);
    const state = w.run.state as unknown as {
      sequence: number[];
      pool: string[];
      revealEndsAt: number;
    };
    let next = w.run;
    for (const player of [A, B]) {
      next = input(next, player.id, { kind: "bet", value: 5 }, state.revealEndsAt + 50);
      for (const index of state.sequence) {
        next = input(next, player.id, { kind: "pick", value: state.pool[index] }, state.revealEndsAt + 100);
      }
    }
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.tiedTop).toBe(true);
    expect(evaluation.awards[A.id]).toBe(6);
    expect(evaluation.awards[B.id]).toBe(6);
  });
});

describe("FamilieParty – Minispiel im Raum", () => {
  const anna = { id: A.id, name: A.name, guest: false };
  const bert = { id: B.id, name: B.name, guest: false };

  function opened(): FamiliePartyRoom {
    const base = createRoom("familieparty", anna, "8094", T, {
      maxPlayers: 4,
      familieparty: { durationMin: 30 },
    });
    const joined = joinRoom(base, bert, T + 1) as FamiliePartyRoom;
    const started = startRoom(joined, anna.id, T + 2) as FamiliePartyRoom;
    return startFamiliePartyMinigame(started, "audi", T + 10, () => 0.2, "feld", "zahlenjagd");
  }

  it("Zuschauer ohne Schreibrecht und Handy ohne Fremdeingaben", () => {
    const room = advanceFamilieParty(opened(), opened().minigame!.bettingEndsAt);
    const game = room.minigame!;
    expect(() => inputFamiliePartyMinigame(room, OUTSIDER, { kind: "number", value: 50 }, game.countdownEndsAt + 100)).toThrow(
      /nicht in diesem Minispiel/,
    );
    const play = publicRoom(room, "play", game.countdownEndsAt + 100, anna.id);
    const spectator = publicRoom(room, "play", game.countdownEndsAt + 100, OUTSIDER);
    expect(play.familieparty?.minigame?.phone).not.toBeNull();
    expect(spectator.familieparty?.minigame?.phone).toBeNull();
    expect(play.familieparty?.minigame?.tv).toBeNull();
    expect(publicRoom(room, "tv", game.countdownEndsAt + 100).familieparty?.minigame?.tv).not.toBeNull();
  });

  it("startet automatisch am Ereignisfeld und am Rundenende", () => {
    const base = createRoom("familieparty", anna, "8095", T, {
      maxPlayers: 4,
      familieparty: { durationMin: 30 },
    });
    const joined = joinRoom(base, bert, T + 1) as FamiliePartyRoom;
    const started = startRoom(joined, anna.id, T + 2) as FamiliePartyRoom;
    const atEventStart = structuredClone(started);
    atEventStart.positions[anna.id] = "local-laube";
    const atEvent = rollFamilieParty(atEventStart, anna.id, T + 10, () => 0);
    expect(atEvent.positions[anna.id]).toBe("ereignis-neckar");
    expect(atEvent.minigame?.gameId).toBeTruthy();
    expect(atEvent.minigame?.status).toBe("auswahl");
    expect(atEvent.minigame?.offerEndsAt).toBeNull();
    expect(atEvent.minigame?.choiceEndsAt).toBe(T + 10 + 8_000);
    expect(atEvent.minigame?.resume).toBe("feld");

    const roundEnd = structuredClone(started);
    roundEnd.turnIndex = 1;
    roundEnd.phase = "feld";
    roundEnd.positions[bert.id] = 1;
    const nextRound = resolveFamiliePartyField(roundEnd, bert.id, T + 20);
    expect(nextRound.round).toBe(2);
    expect(nextRound.minigame?.resume).toBe("wurf");
    expect(nextRound.minigameRound).toBe(1);
  });

  it("behält ein laufendes Minispiel beim Reconnect", () => {
    const room = advanceFamilieParty(opened(), opened().minigame!.bettingEndsAt);
    const game = room.minigame!;
    const state = game.run.state as unknown as { target: number };
    const played = inputFamiliePartyMinigame(
      room,
      A.id,
      { kind: "number", value: state.target },
      game.countdownEndsAt + 100,
    );
    const reconnected = joinRoom(played, bert, game.countdownEndsAt + 500) as FamiliePartyRoom;
    expect(reconnected.minigame?.run.accepted).toBe(played.minigame?.run.accepted);
    expect(reconnected.minigame?.run.accepted).toBe(1);
    expect(reconnected.minigame?.gameId).toBe("zahlenjagd");
    const play = publicRoom(reconnected, "play", game.countdownEndsAt + 500, B.id);
    expect(play.familieparty?.minigame?.phone?.mode).toBe("number");
  });
});
