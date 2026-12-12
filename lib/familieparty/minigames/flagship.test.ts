import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, startRoom } from "../../games/engine";
import type { FamiliePartyRoom } from "../../games/types";
import {
  FAMILY_MINIGAME_ACTIVE_IDS,
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhone,
  familyMinigameTv,
  pickFamilyMinigame,
  startFamilyMinigameRun,
} from "./framework";
import { familyMinigameMeta } from "./catalog";
import { scoreFlagship } from "./flagship";
import type {
  FamilyMinigameId,
  FamilyMinigameMode,
  FamilyMinigamePlayer,
  FamilyMinigameRun,
  FamilyMinigameTeam,
} from "./types";
import { startFamiliePartyMinigame } from "../logic";
import { markPracticeSeen, PRACTICE_GAMES, practiceStorageKey, readPracticeSeen } from "../practice";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };
const C: FamilyMinigamePlayer = { id: "p:cleo", name: "Cleo" };
const D: FamilyMinigamePlayer = { id: "p:dino", name: "Dino" };

function start(
  id: FamilyMinigameId,
  players: FamilyMinigamePlayer[] = [A, B],
  mode: FamilyMinigameMode = "ffa",
  teams: Record<string, string> = {},
  teamDefinitions: FamilyMinigameTeam[] = [],
) {
  return startFamilyMinigameRun(id, players, T, () => 0.2, 1, { mode, teams, teamDefinitions });
}

function send(
  run: FamilyMinigameRun,
  playerId: string,
  kind: "tap" | "hold" | "release" | "open",
  at: number,
): FamilyMinigameRun {
  return applyFamilyMinigameInput(run, playerId, { kind }, at);
}

describe("FamilieParty – aktive Heilbronn-Spiele", () => {
  it("bietet genau die aktiven Spiele in der Bibliothek", () => {
    expect(PRACTICE_GAMES.map((game) => game.id)).toEqual(FAMILY_MINIGAME_ACTIVE_IDS);
    expect(PRACTICE_GAMES.every((game) => game.goal.length > 20)).toBe(true);
  });

  it("wertet FFA 8/5/3/2 und gibt auch ohne Eingabe 2 statt 0", () => {
    const rows = [
      { playerId: A.id, name: A.name, score: 100, label: "1", valid: true },
      { playerId: B.id, name: B.name, score: 80, label: "2", valid: true },
      { playerId: C.id, name: C.name, score: 60, label: "3", valid: true },
      { playerId: D.id, name: D.name, score: 40, label: "4", valid: true },
    ];
    const four = scoreFlagship(rows, [A, B, C, D], "ffa", {});
    expect([A, B, C, D].map((player) => four.awards[player.id])).toEqual([8, 5, 3, 2]);
    const missing = scoreFlagship(
      [
        { playerId: A.id, name: A.name, score: 100, label: "1", valid: true },
        { playerId: B.id, name: B.name, score: 0, label: "keine Eingabe", valid: false },
      ],
      [A, B],
      "ffa",
      {},
    );
    expect(missing.awards[A.id]).toBe(8);
    expect(missing.awards[B.id]).toBe(2);
  });

  it("wertet Duelle 8/2 und Teams 5/2, bei 2 gegen 1 4/2 bzw. 7/2", () => {
    const rows = [A, B].map((player, index) => ({
      playerId: player.id,
      name: player.name,
      score: 100 - index * 10,
      label: "",
      valid: true,
    }));
    const duel = scoreFlagship(rows, [A, B], "duel", { [A.id]: "rot", [B.id]: "blau" });
    expect(duel.awards[A.id]).toBe(8);
    expect(duel.awards[B.id]).toBe(2);

    const four = scoreFlagship(
      [
        { playerId: A.id, name: A.name, score: 100, label: "", valid: true },
        { playerId: B.id, name: B.name, score: 100, label: "", valid: true },
        { playerId: C.id, name: C.name, score: 40, label: "", valid: true },
        { playerId: D.id, name: D.name, score: 40, label: "", valid: true },
      ],
      [A, B, C, D],
      "team",
      { [A.id]: "rot", [B.id]: "rot", [C.id]: "blau", [D.id]: "blau" },
    );
    expect([A, B, C, D].map((player) => four.awards[player.id])).toEqual([5, 5, 2, 2]);

    const three = scoreFlagship(
      [
        { playerId: A.id, name: A.name, score: 100, label: "", valid: true },
        { playerId: B.id, name: B.name, score: 100, label: "", valid: true },
        { playerId: C.id, name: C.name, score: 40, label: "", valid: true },
      ],
      [A, B, C],
      "team",
      { [A.id]: "rot", [B.id]: "rot", [C.id]: "blau" },
    );
    expect(three.awards[A.id]).toBe(4);
    expect(three.awards[B.id]).toBe(4);
    expect(three.awards[C.id]).toBe(2);

    const soloWins = scoreFlagship(
      [
        { playerId: A.id, name: A.name, score: 30, label: "", valid: true },
        { playerId: B.id, name: B.name, score: 30, label: "", valid: true },
        { playerId: C.id, name: C.name, score: 100, label: "", valid: true },
      ],
      [A, B, C],
      "team",
      { [A.id]: "rot", [B.id]: "rot", [C.id]: "blau" },
    );
    expect(soloWins.awards[A.id]).toBe(2);
    expect(soloWins.awards[B.id]).toBe(2);
    expect(soloWins.awards[C.id]).toBe(7);
  });

  it("Schleusen-Wärter: dosieren, drei Tore, fairer Start für alle", () => {
    const w = start("schleusenwaerter");
    const playAt = w.countdownEndsAt;
    let next = send(w.run, A.id, "hold", playAt + 100);
    const releases = [2_434, 2_956, 3_435];
    let at = playAt + 100;
    for (const duration of releases) {
      at += duration;
      next = send(next, A.id, "release", at);
      next = send(next, A.id, "open", at + 10);
      next = send(next, A.id, "hold", at + 20);
      at += 20;
    }
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(2);
    expect(evaluation.rows.find((row) => row.playerId === A.id)?.label).toContain("6 von 6");
    const tv = familyMinigameTv(next, w.countdownEndsAt + 100);
    expect(tv.cells).toHaveLength(3);
    const phone = familyMinigamePhone(next, A.id, w.countdownEndsAt + 100)!;
    expect(phone.controls).toEqual(["hold", "release", "open"]);
    expect(phone.hand).toContain("HALTEN");
  });

  it("Glocken-Takt: Muster mit 16 Schlägen, Endspurt vier gleiche Glocken", () => {
    const w = start("glockentakt");
    const state = w.run.state as unknown as { pattern: number[]; times: number[] };
    let next = w.run;
    for (const time of state.times) next = send(next, A.id, "tap", time);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(2);
    expect(state.pattern).toHaveLength(16);
    expect(new Set(state.pattern.slice(12)).size).toBe(1);
    expect(familyMinigamePhone(next, A.id, w.countdownEndsAt + 100)!.gameId).toBe("glockentakt");
  });

  it("Bass-Takt: 24 Schläge, Endspurt wird schneller, Gegenrhythmus bleibt getrennt", () => {
    const w = start("basstakt");
    const state = w.run.state as unknown as { times: number[] };
    let next = w.run;
    for (const time of state.times) next = send(next, A.id, "tap", time);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(state.times).toHaveLength(24);
    expect(state.times[17] - state.times[16]).toBeLessThan(state.times[1] - state.times[0]);
    expect(familyMinigamePhone(next, A.id, w.countdownEndsAt + 100)!.instruction).toContain("ruhig");
  });

  it("Blitzduell: Fehlstart ist Niederlage, das Handy zeigt keinen fremden Tipp", () => {
    const w = start("blitzduell");
    const state = w.run.state as unknown as { goAt: number };
    const early = send(w.run, A.id, "tap", state.goAt - 1);
    const next = send(early, B.id, "tap", state.goAt + 40);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.awards[A.id]).toBe(2);
    expect(evaluation.awards[B.id]).toBe(8);
    expect(familyMinigamePhone(next, A.id, w.countdownEndsAt + 100)!.status).toContain("Fehlstart");
    expect(familyMinigamePhone(next, B.id, w.countdownEndsAt + 100)!.status).not.toContain("Fehlstart");
  });

  it("Blind-Stopp: verdeckte Uhr, genaueste Schätzung gewinnt", () => {
    const w = start("blindstopp");
    const next = send(w.run, A.id, "tap", w.countdownEndsAt + 5_000);
    const evaluation = evaluateFamilyMinigame(next, w.endsAt);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(2);
    expect(evaluation.solution).toContain("5,00");
    const phone = familyMinigamePhone(w.run, A.id, w.countdownEndsAt + 100)!;
    expect(phone.status).not.toMatch(/\d,\d\d s/);
  });

  it("startet fair, auch wenn die Taler vor dem Spiel weit auseinanderliegen", () => {
    let room = createRoom("familieparty", { id: "p:host", name: "Host", guest: false }, "8190", T, {
      maxPlayers: 4,
      familieparty: { durationMin: 30 },
    }) as FamiliePartyRoom;
    room = joinRoom(room, { id: "p:arm", name: "Arm", guest: false }, T + 1) as FamiliePartyRoom;
    room = startRoom(room, "p:host", T + 2) as FamiliePartyRoom;
    room.coins["p:host"] = 100;
    room.coins["p:arm"] = 0;
    const started = startFamiliePartyMinigame(room, "audi", T + 10, () => 0.2, "feld", "schleusenwaerter");
    const state = started.minigame!.run.state as unknown as {
      players: Record<string, { gate: number; fill: number; filling: boolean }>;
    };
    expect(state.players["p:host"]).toMatchObject({ gate: 0, fill: 0, filling: false });
    expect(state.players["p:arm"]).toMatchObject({ gate: 0, fill: 0, filling: false });
    expect(started.minigame!.startsAt).toBe(T + 10);
  });

  it("startet die modusfähigen Spiele auch im Duell und im Team", () => {
    for (const id of FAMILY_MINIGAME_ACTIVE_IDS.filter((entry) => familyMinigameMeta(entry).duelCapable)) {
      const duel = start(id, [A, B], "duel", { [A.id]: "rot", [B.id]: "blau" });
      expect(duel.run.mode).toBe("duel");
      const team = start(
        id,
        [A, B, C, D],
        "team",
        { [A.id]: "rot", [B.id]: "rot", [C.id]: "blau", [D.id]: "blau" },
        [
          { id: "rot", name: "Rot", playerIds: [A.id, B.id] },
          { id: "blau", name: "Blau", playerIds: [C.id, D.id] },
        ],
      );
      expect(team.run.teamDefinitions).toHaveLength(2);
      expect(familyMinigameTv(team.run, team.countdownEndsAt + 100).kicker).toContain("2 gegen 2");
    }
  });

  it("garantiert bei 6/7/10/15/20 Runden Duelle, Teams und Wiederholungsfreiheit", () => {
    const host = { id: "p:host", name: "Host", guest: false };
    const players = [
      { id: "p:two", name: "Zwei", guest: false },
      { id: "p:three", name: "Drei", guest: false },
      { id: "p:four", name: "Vier", guest: false },
    ];
    for (const total of [6, 7, 10, 15, 20]) {
      let room = createRoom("familieparty", host, `81${total}`, T, {
        maxPlayers: 4,
        familieparty: { durationMin: 30 },
      }) as FamiliePartyRoom;
      for (const player of players) room = joinRoom(room, player, T + 1) as FamiliePartyRoom;
      room = startRoom(room, host.id, T + 2) as FamiliePartyRoom;
      const games = new Set<string>();
      const modes = new Set<string>();
      for (let round = 1; round <= total; round += 1) {
        room = structuredClone(room);
        room.minigame = null;
        room.duel = null;
        room.round = round;
        room.phase = "wurf";
        room = startFamiliePartyMinigame(room, "audi", T + 100 + round, () => 0.1);
        games.add(room.minigame!.gameId);
        modes.add(room.minigame!.mode);
      }
      expect(modes.has("duel")).toBe(true);
      expect(modes.has("team")).toBe(true);
      expect(games.size).toBeGreaterThanOrEqual(6);
      expect(pickFamilyMinigame([...FAMILY_MINIGAME_ACTIVE_IDS], () => 0)).toBe("zweirad-gang");
    }
  });
});

describe("FamilieParty – Übungsmerker", () => {
  function memoryStorage() {
    const map = new Map<string, string>();
    return {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => map.set(key, value),
    };
  }

  it("merkt pro Spieler und Gerät, nicht global", () => {
    const storage = memoryStorage();
    expect(readPracticeSeen(storage, "schleusenwaerter", "p:anna")).toBe(false);
    markPracticeSeen(storage, "schleusenwaerter", "p:anna");
    expect(readPracticeSeen(storage, "schleusenwaerter", "p:anna")).toBe(true);
    expect(readPracticeSeen(storage, "schleusenwaerter", "p:bert")).toBe(false);
    expect(readPracticeSeen(storage, "schleusenwaerter", null)).toBe(false);
    expect(practiceStorageKey("schleusenwaerter", "p:anna")).toContain("p:anna");
  });

  it("lässt Überspringen ohne Einfluss auf die Partie zu", () => {
    const storage = memoryStorage();
    markPracticeSeen(storage, "glockentakt", "p:anna");
    expect(readPracticeSeen(storage, "glockentakt", "p:anna")).toBe(true);
    expect(readPracticeSeen(storage, "basstakt", "p:anna")).toBe(false);
  });
});
