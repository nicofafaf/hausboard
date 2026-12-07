import { describe, expect, it } from "vitest";
import {
  advance,
  answerHausrallye,
  createRoom,
  joinRoom,
  publicRoom,
  restartRoom,
  startRoom,
} from "../engine";
import type { HausrallyeRoom } from "../types";
import { HAUSRALLYE_ROUNDS, stationById } from "./stations";

const T = 1_700_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const lukas = { id: "p:lukas", name: "Lukas", guest: false };
const gast = { id: "g:gast1", name: "Gast", guest: true };

function roomWith(players = [nico, selina]): HausrallyeRoom {
  let room = createRoom("hausrallye", nico, "9191", T);
  for (const player of players.slice(1)) room = joinRoom(room, player, T + 1);
  return startRoom(room, nico.id, T + 2) as HausrallyeRoom;
}

function validValue(room: HausrallyeRoom): string {
  const station = stationById(room.stationIds[room.stationIndex]);
  if (!station) return "1";
  if (station.kind === "number") return "1";
  if (station.kind === "choice") return station.options?.[0]?.id ?? "1";
  return "done";
}

function answerAll(room: HausrallyeRoom, valueFor: (id: string) => string): HausrallyeRoom {
  let next = room;
  const value = valueFor(next.players[0]?.id ?? "");
  for (const player of next.players) {
    next = answerHausrallye(next, player.id, value, next.phaseAt + 1) as HausrallyeRoom;
  }
  return next;
}

describe("Hausrallye", () => {
  it("zieht alle sechs Stationen genau einmal", () => {
    let room = roomWith();
    const seen: string[] = [];
    for (let round = 0; round < HAUSRALLYE_ROUNDS; round += 1) {
      expect(room.phase).toBe("station");
      seen.push(room.stationIds[room.stationIndex]);
      room = answerAll(room, () => validValue(room));
      expect(room.phase).toBe("aufloesung");
      room = advance(room, room.nextAt!) as HausrallyeRoom;
    }
    expect(seen).toHaveLength(6);
    expect(new Set(seen).size).toBe(6);
    expect(room.phase).toBe("ergebnis");
    expect(room.finished).toBe(true);
  });

  it("vergibt Teilnahme, Hausmehrheit und Schnelligkeit", () => {
    let room = roomWith([nico, selina, lukas]);
    room = { ...room, stationIds: ["kueche", ...room.stationIds.slice(1)], stationIndex: 0 };
    const station = room.stationIds[room.stationIndex];
    expect(station).toBe("kueche");
    // Nico und Selina wählen die Hausmehrheit, Lukas etwas anderes.
    room = answerHausrallye(room, nico.id, "1", room.phaseAt + 1) as HausrallyeRoom;
    room = answerHausrallye(room, selina.id, "1", room.phaseAt + 2) as HausrallyeRoom;
    room = answerHausrallye(room, lukas.id, "9", room.phaseAt + 3) as HausrallyeRoom;
    expect(room.phase).toBe("aufloesung");
    expect(room.points[nico.id]).toBe(4);
    expect(room.points[selina.id]).toBe(3);
    expect(room.points[lukas.id]).toBe(1);
    expect(room.lastResult?.correctValues).toEqual(["1"]);
    expect(room.lastResult?.fastestId).toBe(nico.id);
  });

  it("teilt den Sieg bei Gleichstand am Ende", () => {
    let room = roomWith();
    for (let round = 0; round < HAUSRALLYE_ROUNDS; round += 1) {
      room = answerAll(room, () => validValue(room));
      if (round < HAUSRALLYE_ROUNDS - 1) {
        room = advance(room, room.nextAt!) as HausrallyeRoom;
      }
    }
    expect(room.phase).toBe("aufloesung");
    room = {
      ...room,
      points: { [nico.id]: 5, [selina.id]: 5 },
    };
    room = advance(room, room.nextAt!) as HausrallyeRoom;
    expect(room.winnerIds.sort()).toEqual([nico.id, selina.id].sort());
    expect(publicRoom(room, "tv").hausrallye?.winnerNames.sort()).toEqual(["Nico", "Selina"]);
  });

  it("löst bei Zeitablauf genau einmal auf und zählt nicht doppelt", () => {
    const room = roomWith();
    const once = advance(room, room.nextAt!) as HausrallyeRoom;
    const twice = advance(once, room.nextAt!) as HausrallyeRoom;
    expect(once.phase).toBe("aufloesung");
    expect(twice.phase).toBe("aufloesung");
    expect(twice.points).toEqual(once.points);
    expect(twice.lastResult).toEqual(once.lastResult);
  });

  it("zeigt am Handy während der Station keine Lösung", () => {
    const room = roomWith();
    const play = publicRoom(room, "play");
    expect(play.hausrallye?.lastResult).toBeNull();
    const serialized = JSON.stringify(play);
    expect(serialized).not.toContain("correctValues");
    expect(serialized).not.toContain("Hausmehrheit");
    expect(publicRoom(room, "tv").hausrallye?.lastResult).toBeNull();
  });

  it("lässt Gäste mitspielen, aber nicht eröffnen oder starten", () => {
    expect(() => createRoom("hausrallye", gast, "9292", T)).toThrow();
    let room = createRoom("hausrallye", nico, "9292", T);
    room = joinRoom(room, gast, T + 1);
    room = joinRoom(room, selina, T + 2);
    expect(() => startRoom(room, gast.id, T + 3)).toThrow();
    const started = startRoom(room, nico.id, T + 3) as HausrallyeRoom;
    expect(started.players.find((player) => player.id === gast.id)?.guest).toBe(true);
    const answered = answerHausrallye(started, gast.id, validValue(started), started.phaseAt + 1) as HausrallyeRoom;
    expect(answered.answers.some((answer) => answer.playerId === gast.id)).toBe(true);
    // Gast bleibt reiner Raumzustand; es gibt keine Datenbankzeile für Gäste.
    expect(answered.players.find((player) => player.id === gast.id)?.guest).toBe(true);
  });

  it("Nur zuhause lässt Gäste draußen", () => {
    let room = createRoom("hausrallye", nico, "9393", T);
    room = joinRoom(room, gast, T + 1);
    expect(() => startRoom(room, nico.id, T + 2, { mode: "family" })).toThrow();
    room = joinRoom(room, selina, T + 2);
    const started = startRoom(room, nico.id, T + 3, { mode: "family" }) as HausrallyeRoom;
    expect(started.guestMode).toBe("family");
    expect(started.players.some((player) => player.guest)).toBe(false);
  });

  it("Reconnect behält die Punkte", () => {
    let room = roomWith();
    room = answerAll(room, () => validValue(room));
    const points = { ...room.points };
    const again = joinRoom(room, nico, room.nextAt!);
    expect(again.game).toBe("hausrallye");
    if (again.game !== "hausrallye") throw new Error("falsches Spiel");
    expect(again.points).toEqual(points);
    expect(publicRoom(again, "play").hausrallye?.points).toEqual(points);
  });

  it("startet mit gewählter Zeit und Modus neu", () => {
    let lobby = createRoom("hausrallye", nico, "9494", T);
    lobby = joinRoom(lobby, selina, T + 1);
    let room = startRoom(lobby, nico.id, T + 3, { seconds: 20, mode: "guests" }) as HausrallyeRoom;
    expect(room.durationMs).toBe(20_000);
    room = answerAll(room, () => validValue(room));
    room = advance(room, room.nextAt!) as HausrallyeRoom;
    const restarted = restartRoom(room, nico.id, T + 10_000) as HausrallyeRoom;
    expect(restarted.phase).toBe("station");
    expect(restarted.durationMs).toBe(20_000);
    expect(restarted.round).toBe(1);
    expect(restarted.points[nico.id]).toBe(0);
  });
});
