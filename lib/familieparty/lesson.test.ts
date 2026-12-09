import { beforeEach, describe, expect, it } from "vitest";
import { createRoom, joinRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import {
  FAMILY_MINIGAME_IDS,
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigameCatalog,
  startFamilyMinigameRun,
} from "./minigames/framework";
import { RACE_CARDS } from "./minigames/race";
import {
  advanceFamilieParty,
  decideFamiliePartyPractice,
  practiceFamiliePartyMinigame,
  startFamiliePartyMinigame,
} from "./logic";
import {
  familyRecord,
  formatFamilyRecord,
  gameRecordSummary,
  resetFamilyPartyRecords,
  writeFamilyPartyRecords,
} from "./records";
import type {
  FamilyMinigameEvaluation,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
} from "./minigames/types";
import { markPracticeSeen, practiceStorageKey, readPracticeSeen } from "./practice";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const anna = { id: A.id, name: A.name, guest: false };
const bert = { id: B.id, name: B.name, guest: false };

function opened(): FamiliePartyRoom {
  const base = createRoom("familieparty", anna, "9091", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 30 },
  });
  const joined = joinRoom(base, bert, T + 1) as FamiliePartyRoom;
  return startRoom(joined, anna.id, T + 2) as FamiliePartyRoom;
}

function run(id: (typeof FAMILY_MINIGAME_IDS)[number]) {
  return startFamilyMinigameRun(id, [A, B], T, () => 0.2, 1, { mode: "ffa" });
}

function evalWith(
  rows: { id: string; name: string; value: number }[],
  unit = "ms",
): FamilyMinigameEvaluation {
  const sorted = [...rows].sort((a, b) => a.value - b.value);
  return {
    rows: sorted.map((row, index) => ({
      playerId: row.id,
      name: row.name,
      score: 100 - row.value,
      label: `${row.value} ${unit}`,
      valid: true,
    })) as FamilyMinigameRow[],
    ranking: sorted.map((row) => row.id),
    awards: Object.fromEntries(sorted.map((row, index) => [row.id, index === 0 ? 8 : 2])),
    winnerIds: [sorted[0].id],
    tiedTop: false,
    solution: "",
    coreValues: Object.fromEntries(
      rows.map((row) => [
        row.id,
        { value: row.value, display: `${row.value} ${unit}`, unit, better: "lower" as const },
      ]),
    ),
  };
}

beforeEach(() => {
  resetFamilyPartyRecords();
});

describe("Übungsrunde 2.0", () => {
  it("läuft im normalen Minispiel: Angebot vor dem Wettfenster, keine Taler, kein Album, kein Rekord", () => {
    const room = startFamiliePartyMinigame(opened(), "ereignis", T + 10, () => 0.2, "feld", "schleusenwaerter", {
      practice: true,
    });
    const game = room.minigame!;
    expect(game.status).toBe("angebot");
    expect(game.offerEndsAt).toBe(T + 6_010);
    expect(game.bettingEndsAt).toBeGreaterThan(game.offerEndsAt!);
    expect(game.bets).toHaveLength(0);

    const beforeCoins = JSON.stringify(room.coins);
    const beforeKeys = JSON.stringify(room.keys);
    const beforeAlbum = JSON.stringify(room.minigameAlbum);
    const practicing = decideFamiliePartyPractice(room, A.id, "ueben", T + 20);
    expect(practicing.minigame?.status).toBe("uebung");
    expect(practicing.minigame?.practiceRun?.practice).toBe(true);
    expect(practicing.minigame?.run.practice).toBe(false);

    const practiceEnd = practicing.minigame!.practiceRun!.endsAt;
    // advance ist der einzige Zeitgeber; die Übungsrunde endet ohne Awards.
    const finished = advanceFamilieParty(practicing, practiceEnd + 1);
    expect(finished.minigame?.status).toBe("uebung");
    expect(finished.minigame?.practiceResult).not.toBeNull();
    expect(finished.minigame?.evaluation).toBeNull();
    expect(JSON.stringify(finished.coins)).toBe(beforeCoins);
    expect(JSON.stringify(finished.keys)).toBe(beforeKeys);
    expect(JSON.stringify(finished.minigameAlbum)).toBe(beforeAlbum);
    expect(familyRecord("schleusenwaerter")).toHaveLength(0);

    expect(() => practiceFamiliePartyMinigame(finished, B.id, "weiter", practiceEnd + 2)).toThrow(
      /Gastgeber/,
    );
    const weiter = practiceFamiliePartyMinigame(finished, A.id, "weiter", practiceEnd + 2);
    expect(weiter.minigame?.status).toBe("wetten");
    expect(weiter.minigame?.practiceRun).toBeNull();
    expect(weiter.minigame?.bets).toHaveLength(0);
    expect(JSON.stringify(weiter.coins)).toBe(beforeCoins);
  });

  it("„Kenne ich“ merkt die Person und überspringt das Angebot erst, wenn alle es kennen", () => {
    const room = startFamiliePartyMinigame(opened(), "ereignis", T + 10, () => 0.2, "feld", "glockentakt", {
      practice: true,
    });
    const one = decideFamiliePartyPractice(room, A.id, "kenne", T + 20);
    expect(one.minigame?.status).toBe("angebot");
    expect(one.minigame?.knownIds).toEqual([A.id]);
    const all = decideFamiliePartyPractice(one, B.id, "kenne", T + 21);
    expect(all.minigame?.status).toBe("wetten");
  });

  it("Merker pro Person und Gerät bleibt lokal getrennt", () => {
    const memory = {
      values: new Map<string, string>(),
      getItem(key: string) {
        return this.values.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        this.values.set(key, value);
      },
    };
    expect(readPracticeSeen(memory, "blitzduell", A.id)).toBe(false);
    markPracticeSeen(memory, "blitzduell", A.id);
    expect(readPracticeSeen(memory, "blitzduell", A.id)).toBe(true);
    expect(readPracticeSeen(memory, "blitzduell", B.id)).toBe(false);
    expect(readPracticeSeen(memory, "glockentakt", A.id)).toBe(false);
    expect(memory.values.has(practiceStorageKey("blitzduell", A.id))).toBe(true);
  });
});

describe("Spielformen und Kernwerte", () => {
  it("jede Karte hat genau eine Form und genau einen Kernwert", () => {
    const catalog = familyMinigameCatalog();
    expect(catalog).toHaveLength(FAMILY_MINIGAME_IDS.length);
    for (const entry of catalog) {
      expect(["time", "race", "survival", "estimate", "duel"]).toContain(entry.form);
      expect(entry.metric.name.length).toBeGreaterThan(2);
      expect(["lower", "higher"]).toContain(entry.metric.better);
    }
  });

  it("jede Karte liefert pro Person genau einen Kernwert", () => {
    for (const id of FAMILY_MINIGAME_IDS) {
      const w = run(id);
      const evaluation = evaluateFamilyMinigame(w.run, w.endsAt);
      expect(Object.keys(evaluation.coreValues ?? {}).sort()).toEqual([A.id, B.id].sort());
      for (const value of Object.values(evaluation.coreValues ?? {})) {
        expect(Number.isFinite(value.value)).toBe(true);
        expect(value.display.length).toBeGreaterThan(0);
      }
    }
  });

  it("Rennen endet beim ersten Ziel, ist nie unentschieden und lässt andere zu Ende laufen", () => {
    const w = run("hafenlauf");
    const card = RACE_CARDS.find((entry) => entry.id === "hafenlauf")!;
    let first = w.run;
    let finishAt = 0;
    for (let index = 0; index < card.length; index += 1) {
      finishAt = w.countdownEndsAt + 200 + index * 90;
      first = applyFamilyMinigameInput(
        first,
        A.id,
        { kind: "tap", value: index % 2 === 0 ? "left" : "right" },
        finishAt,
      );
    }
    expect(first.endsAt).toBe(Math.min(w.endsAt, finishAt + 5_000));
    const afterA = applyFamilyMinigameInput(first, A.id, { kind: "tap", value: "left" }, finishAt + 10);
    expect(afterA.state).toEqual(first.state);
    let second = first;
    for (let index = 0; index < 7; index += 1) {
      second = applyFamilyMinigameInput(
        second,
        B.id,
        { kind: "tap", value: index % 2 === 0 ? "left" : "right" },
        finishAt + 100 + index * 20,
      );
    }
    expect(second.state).not.toEqual(first.state);
    const evaluation = evaluateFamilyMinigame(second, second.endsAt);
    expect(evaluation.winnerIds).toEqual([A.id]);
    expect(evaluation.tiedTop).toBe(false);
    expect(evaluateFamilyMinigame(second, second.endsAt).winnerIds).toEqual([A.id]);
  });

  it("Blitzduell ist Best of 3: zwei Rundensiege entscheiden", () => {
    const w = startFamilyMinigameRun("blitzduell", [A, B], T, () => 0.2, 1, { mode: "duel" });
    const state = w.run.state as unknown as { goTimes: number[] };
    let next = applyFamilyMinigameInput(w.run, A.id, { kind: "tap" }, state.goTimes[0] + 10);
    next = applyFamilyMinigameInput(next, B.id, { kind: "tap" }, state.goTimes[0] + 20);
    next = applyFamilyMinigameInput(next, A.id, { kind: "tap" }, state.goTimes[1] + 10);
    next = applyFamilyMinigameInput(next, B.id, { kind: "tap" }, state.goTimes[1] + 20);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.winnerIds).toEqual([A.id]);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(2);
    expect(evaluation.coreValues?.[A.id].display).toContain("2 Siege");
  });

  it("Blind-Stopp ist Best of 3 und der Kernwert bleibt die Abweichung", () => {
    const w = startFamilyMinigameRun("blindstopp", [A, B], T, () => 0.2, 1, { mode: "duel" });
    let next = applyFamilyMinigameInput(w.run, A.id, { kind: "tap" }, w.countdownEndsAt + 5_000);
    next = applyFamilyMinigameInput(next, B.id, { kind: "tap" }, w.countdownEndsAt + 5_200);
    next = applyFamilyMinigameInput(next, A.id, { kind: "tap" }, w.countdownEndsAt + 11_000);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.winnerIds).toEqual([A.id]);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(2);
    expect(evaluation.coreValues?.[A.id].unit).toBe("ms");
  });
});

describe("Rekordbuch", () => {
  it("schreibt nur gewertete Partien und hält Gleichstände", () => {
    const first = writeFamilyPartyRecords({
      gameId: "glockentakt",
      partyId: "R1",
      at: T,
      evaluation: evalWith([
        { id: A.id, name: A.name, value: 100 },
        { id: B.id, name: B.name, value: 120 },
      ], "Treffer"),
    });
    expect(first.newRecordIds.sort()).toEqual([A.id, B.id].sort());
    expect(formatFamilyRecord("glockentakt")).toContain("120 Treffer");
    expect(formatFamilyRecord("glockentakt")).toContain("Bert");

    const second = writeFamilyPartyRecords({
      gameId: "glockentakt",
      partyId: "R2",
      at: T + 1,
      evaluation: evalWith([
        { id: A.id, name: A.name, value: 130 },
        { id: B.id, name: B.name, value: 130 },
      ], "Treffer"),
    });
    expect(second.newRecordIds.sort()).toEqual([A.id, B.id].sort());
    const record = familyRecord("glockentakt");
    expect(record).toHaveLength(2);
    expect(record.map((row) => row.playerId).sort()).toEqual([A.id, B.id].sort());
    expect(gameRecordSummary("glockentakt", A.id).personal).toContain("130");
  });

  it("Übung und Schätzspiel schreiben keinen Rekord", () => {
    const evaluation = evalWith([{ id: A.id, name: A.name, value: 100 }]);
    expect(
      writeFamilyPartyRecords({ gameId: "glockentakt", partyId: "R", at: T, evaluation, practice: true })
        .newRecordIds,
    ).toEqual([]);
    expect(
      writeFamilyPartyRecords({
        gameId: "schaetzen",
        partyId: "R",
        at: T,
        evaluation: { ...evaluation, hitRate: "3 von 3 nah dran" },
      }).newRecordIds,
    ).toEqual([]);
    expect(familyRecord("glockentakt")).toHaveLength(0);
  });

  it("Schätzspiel bekommt eine Trefferquote statt eines Rekords", () => {
    const w = run("schaetzen");
    const evaluation = evaluateFamilyMinigame(w.run, w.endsAt);
    expect(evaluation.hitRate).toMatch(/\d+ von \d+ nah dran/);
    expect(familyRecord("schaetzen")).toHaveLength(0);
  });
});
