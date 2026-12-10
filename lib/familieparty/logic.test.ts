import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, publicRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import {
  CITY_FIELDS,
  CITY_FINAL_INDEX,
  CITY_PATHS,
  CITY_QUARTERS,
  CITY_SHORTCUTS,
} from "./board";
import {
  FAMILIE_PARTY_DURATIONS,
  FAMILIE_PARTY_MINIGAME_RESULT_MS,
  FAMILIE_PARTY_START_COINS,
  advanceFamilieParty,
  chooseFamiliePartyJunction,
  familiePartyLeaderIds,
  familiePartyRanking,
  freeRollFamilieParty,
  normalizeFamiliePartyConfig,
  resolveFamiliePartyField,
  restartFamilieParty,
  rollFamilieParty,
  roundsForDuration,
  startFamilieParty,
  totalKeys,
} from "./logic";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const gast = { id: "g:gast", name: "Gast", guest: true };

function newRoom(options: Parameters<typeof normalizeFamiliePartyConfig>[0] = {}) {
  const base = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 30, ...options },
  });
  return joinRoom(base, selina, T + 1) as FamiliePartyRoom;
}

function started(options: Parameters<typeof normalizeFamiliePartyConfig>[0] = {}) {
  const room = newRoom(options);
  return startRoom(room, nico.id, T + 2) as FamiliePartyRoom;
}

/** Spielt ein automatisch geöffnetes Minispiel bis zum Ende durch. */
function clearMinigame(room: FamiliePartyRoom): FamiliePartyRoom {
  let next = room;
  let guard = 0;
  while (next.minigame && guard < 4) {
    next = advanceFamilieParty(next, next.minigame.endsAt);
    if (next.minigame?.resultAt !== null) {
      next = advanceFamilieParty(
        next,
        (next.minigame?.resultAt ?? next.minigame?.endsAt ?? T) + FAMILIE_PARTY_MINIGAME_RESULT_MS,
      );
    }
    guard += 1;
  }
  return next;
}

describe("FamilieParty – Stadtkarte", () => {
  it("hat 20 Felder in fünf Vierteln, alle mit echten Orten", () => {
    expect(CITY_FIELDS).toHaveLength(20);
    expect(CITY_QUARTERS).toHaveLength(5);
    expect(new Set(CITY_FIELDS.map((field) => field.quarter)).size).toBe(5);
    expect(CITY_FIELDS[0].name).toBe("Marktplatz Neckarsulm");
    expect(CITY_FIELDS[CITY_FINAL_INDEX].name).toBe("Schleuse Horkheim");
    expect(CITY_FIELDS[CITY_FINAL_INDEX].kind).toBe("sluice");
    expect(CITY_FIELDS.map((field) => field.name)).toEqual([
      "Marktplatz Neckarsulm",
      "Deutsches Zweirad- und NSU-Museum",
      "Audi Forum",
      "Neckarsulmer Weindorf",
      "Stadtpark Neckarsulm",
      "Ballei Neckarsulm",
      "Duell am Neckar",
      "Laube",
      "Ereignis am Neckar",
      "Neckarsteg-Zoll",
      "Scala-Kino",
      "Nacht am Neckar",
      "Ereignis vor Böckingen",
      "Taler-Runde am Weg",
      "Goldener Schlüsselfund",
      "Bukowski",
      "Rostiger Schlüsselfund am Steg",
      "Duell vor Horkheim",
      "Taler-Runde an der Schleuse",
      "Schleuse Horkheim",
    ]);
    expect(new Set(CITY_FIELDS.map((field) => field.kind))).toEqual(
      new Set(["normal", "event", "key", "encounter", "shop", "sluice", "night", "zoll"]),
    );
  });

  it("verbindet die Felder fest und hat genau zwei Abkürzungen", () => {
    expect(CITY_PATHS.filter((path) => path.kind === "main")).toHaveLength(19);
    expect(CITY_SHORTCUTS).toHaveLength(2);
    expect(CITY_SHORTCUTS.map((shortcut) => shortcut.from)).toEqual([
      "local-stadtpark",
      "local-bukowski",
    ]);
    for (const shortcut of CITY_SHORTCUTS) {
      const from = CITY_FIELDS.find((field) => field.id === shortcut.from)!;
      const to = CITY_FIELDS.find((field) => field.id === shortcut.to)!;
      expect(to.index).toBeGreaterThan(from.index + 1);
    }
  });

  it("rechnet jede Dauer exakt in Runden um", () => {
    const expected = new Map([
      [15, 5],
      [20, 7],
      [30, 10],
      [60, 15],
      [120, 20],
    ]);
    for (const [minutes, rounds] of expected) {
      expect(roundsForDuration(minutes)).toBe(rounds);
      expect(FAMILIE_PARTY_DURATIONS.find((entry) => entry.minutes === minutes)?.rounds).toBe(
        rounds,
      );
    }
    expect(normalizeFamiliePartyConfig({ durationMin: 60 }).rounds).toBe(15);
    expect(normalizeFamiliePartyConfig({ durationMin: 999 }).rounds).toBe(7);
  });
});

describe("FamilieParty – Rundenkern", () => {
  it("startet mit zwei bis vier Spielern, Laterne und Starttaler", () => {
    const room = started();
    expect(room.phase).toBe("wurf");
    expect(room.totalRounds).toBe(10);
    expect(room.players).toHaveLength(2);
    expect(room.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS);
    expect(totalKeys(room.keys[nico.id])).toBe(0);
    expect(familiePartyLeaderIds(room)).toEqual([nico.id, selina.id]);
  });

  it("würfelt serverseitig, zieht Feld für Feld und löst das Feld aus", () => {
    const room = started();
    const next = rollFamilieParty(room, nico.id, T + 10, () => 0);
    expect(next.lastRoll).toMatchObject({ playerId: nico.id, die: 1, steps: 1, tailwind: false });
    expect(next.positions[nico.id]).toBe("local-museum");
    expect(next.lastMove?.path).toEqual([1]);
    expect(next.lastField?.fieldId).toBe("local-museum");
    expect(next.keys[nico.id].haus).toBe(1);
    expect(next.phase).toBe("feld");
    expect(() => rollFamilieParty(next, nico.id, T + 11, () => 0)).toThrow();
  });

  it("gibt den Zug erst nach der Feldaktion weiter und lässt keinen Doppelzug zu", () => {
    const room = started();
    const moved = rollFamilieParty(room, nico.id, T + 10, () => 0);
    const waiting = resolveFamiliePartyField(moved, nico.id, moved.turnEndsAt + 1);
    expect(waiting.phase).toBe("wurf");
    expect(waiting.turnIndex).toBe(1);
    expect(waiting.round).toBe(1);
    expect(() => resolveFamiliePartyField(waiting, nico.id, T + 21)).toThrow();
    expect(() => rollFamilieParty(waiting, nico.id, T + 22, () => 0)).toThrow();
  });

  it("nimmt die feste Abkürzung nur beim Landen", () => {
    const room = started();
    const atSteg = structuredClone(room);
    atSteg.positions[nico.id] = "local-weindorf";
    atSteg.turnIndex = 0;
    let moved = rollFamilieParty(atSteg, nico.id, T + 10, () => 1 / 6);
    expect(moved.phase).toBe("gabelung");
    moved = chooseFamiliePartyJunction(moved, nico.id, "local-scheuerberg", moved.turnEndsAt + 1);
    expect(moved.positions[nico.id]).toBe("local-scheuerberg");
    expect(moved.lastMove?.shortcut).toContain("Neckarsteg");
    expect(moved.lastMove?.path).toEqual([4, 9]);
  });

  it("zeigt die Laterne bei Gleichstand allen Führenden", () => {
    const room = started();
    room.keys[nico.id] = { haus: 1, golden: 0, rostig: 0 };
    room.keys[selina.id] = { haus: 1, golden: 0, rostig: 0 };
    expect(familiePartyLeaderIds(room).sort()).toEqual([nico.id, selina.id]);
    room.keys[selina.id] = { haus: 2, golden: 0, rostig: 0 };
    expect(familiePartyLeaderIds(room)).toEqual([selina.id]);
  });

  it("gibt Verfolgern bei 1 oder 2 Aufwind, dem Führenden nicht", () => {
    const room = started();
    room.keys[nico.id] = { haus: 2, golden: 0, rostig: 0 };
    room.turnIndex = 1;
    const moved = rollFamilieParty(room, selina.id, T + 10, () => 1 / 6);
    expect(moved.lastRoll?.die).toBe(2);
    expect(moved.lastRoll?.tailwind).toBe(true);
    expect(moved.positions[selina.id]).toBe("local-weindorf");

    const leaderRoom = started();
    leaderRoom.keys[nico.id] = { haus: 2, golden: 0, rostig: 0 };
    const leaderMove = rollFamilieParty(leaderRoom, nico.id, T + 10, () => 1 / 6);
    expect(leaderMove.lastRoll?.tailwind).toBe(false);
    expect(leaderMove.positions[nico.id]).toBe("local-audi-forum");
  });

  it("gibt dem eindeutig Letzten genau einen Gratiswurf", () => {
    const room = started();
    room.keys[nico.id] = { haus: 2, golden: 0, rostig: 0 };
    room.turnIndex = 1;
    let free = freeRollFamilieParty(room, selina.id, T + 10, () => 0);
    expect(free.phase).toBe("wurf");
    expect(free.turnIndex).toBe(1);
    expect(free.freeRollUsed).toContain(selina.id);
    expect(free.positions[selina.id]).toBe("local-audi-forum");
    expect(free.lastRoll?.free).toBe(true);
    expect(() => freeRollFamilieParty(free, selina.id, T + 11, () => 0)).toThrow();
    free = clearMinigame(free);
    const normal = rollFamilieParty(free, selina.id, Math.max(T + 12, free.turnEndsAt + 1), () => 0);
    // Aufwind gilt weiter: von Feld 2 bis zur Gabelung Stadtpark.
    expect(normal.positions[selina.id]).toBe("local-stadtpark");
    expect(normal.phase).toBe("gabelung");
  });

  it("verdoppelt in den letzten fünf Runden nur Taler, keine Schlüssel", () => {
    const room = started({ durationMin: 15, lastRoundDouble: true });
    room.round = room.totalRounds;
    room.turnIndex = 0;
    const moved = rollFamilieParty(room, nico.id, T + 10, () => 0);
    expect(moved.lastField?.doubled).toBe(true);
    expect(moved.keys[nico.id].haus).toBe(1);
    expect(moved.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS);
  });

  it("beendet nach der letzten Runde im Finale-Zustand", () => {
    const room = started();
    room.totalRounds = 1;
    room.round = 1;
    let next = clearMinigame(rollFamilieParty(room, nico.id, T + 10, () => 0));
    next = clearMinigame(resolveFamiliePartyField(next, nico.id, next.turnEndsAt + 1));
    next = clearMinigame(rollFamilieParty(next, selina.id, T + 30, () => 0));
    next = clearMinigame(resolveFamiliePartyField(next, selina.id, next.turnEndsAt + 1));
    expect(next.phase).toBe("finale");
    expect(next.finale?.status).toBe("lauf");
    expect(next.finale?.order[0]).toBe(nico.id);
    expect(next.finished).toBe(false);
    expect(familiePartyRanking(next)[0].value).toBe(1);
  });

  it("behält Position, Schlüssel und Taler beim Reconnect", () => {
    const room = started();
    const moved = rollFamilieParty(room, nico.id, T + 10, () => 0);
    const reconnected = joinRoom(moved, nico, T + 20) as FamiliePartyRoom;
    expect(reconnected.players).toHaveLength(2);
    expect(reconnected.positions[nico.id]).toBe("local-museum");
    expect(reconnected.keys[nico.id].haus).toBe(1);
    expect(reconnected.coins[nico.id]).toBe(FAMILIE_PARTY_START_COINS);
  });

  it("lässt Gäste mitspielen, aber keine Runde eröffnen", () => {
    expect(() => createRoom("familieparty", gast, "8090", T)).toThrow();
    const room = joinRoom(createRoom("familieparty", nico, "8091", T), gast, T + 1);
    expect(room.players.map((player) => player.name)).toEqual(["Nico", "Gast"]);
    expect(room.players[1].guest).toBe(true);
  });

  it("gibt dem Handy keine Karte und keine Fremdaktion", () => {
    const room = started();
    const play = publicRoom(room, "play");
    const tv = publicRoom(room, "tv");
    expect(play.familieparty?.board).toBeNull();
    expect(tv.familieparty?.board?.fields).toHaveLength(20);
    expect(JSON.stringify(play.familieparty)).not.toMatch(/random|server/i);
    expect(play.familieparty?.turnId).toBe(nico.id);
  });

  it("setzt beim Neustart alles zurück, behält aber die Personen", () => {
    const room = started();
    const moved = rollFamilieParty(room, nico.id, T + 10, () => 0);
    const restarted = restartFamilieParty(moved, nico.id, T + 20);
    expect(restarted.players).toHaveLength(2);
    expect(restarted.phase).toBe("wurf");
    expect(restarted.round).toBe(1);
    expect(restarted.positions[nico.id]).toBe("local-marktplatz");
    expect(totalKeys(restarted.keys[nico.id])).toBe(0);
    expect(restarted.freeRollUsed).toEqual([]);
  });

  it("prüft die Startgrenzen serverseitig", () => {
    const solo = createRoom("familieparty", nico, "8092", T);
    expect(() => startFamilieParty(solo as FamiliePartyRoom, nico.id, T + 1)).toThrow();
  });
});
