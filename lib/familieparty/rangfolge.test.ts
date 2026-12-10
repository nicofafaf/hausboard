import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import {
  familiePartyFinaleRanking,
  familiePartyLeaderIds,
  familiePartyRanking,
  startFamiliePartyFinale,
} from "./logic";

const T = 1_800_000_000_000;
const A = { id: "p:anna", name: "Anna", guest: false };
const B = { id: "p:bert", name: "Bert", guest: false };
const C = { id: "p:cleo", name: "Cleo", guest: false };

function roomWith(names: string[] = [A.name, B.name, C.name]): FamiliePartyRoom {
  let room = createRoom("familieparty", A, "8097", T, {
    maxPlayers: 6,
    familieparty: { durationMin: 30 },
  });
  room = joinRoom(room, B, T + 1) as FamiliePartyRoom;
  if (names.length >= 3) room = joinRoom(room, C, T + 2) as FamiliePartyRoom;
  const started = startRoom(room, A.id, T + 3) as FamiliePartyRoom;
  started.players.forEach((player, index) => {
    player.name = names[index] ?? player.name;
  });
  return started;
}

describe("FamilieParty – Rangfolge", () => {
  it("sortiert laufend nach Schlüsseln, dann Taler, dann Position", () => {
    const room = roomWith();
    room.keys[A.id] = { haus: 1, golden: 0, rostig: 0 };
    room.coins[A.id] = 5;
    room.positions[A.id] = "local-audi-forum";
    room.keys[B.id] = { haus: 1, golden: 0, rostig: 0 };
    room.coins[B.id] = 7;
    room.keys[C.id] = { haus: 2, golden: 0, rostig: 0 };
    room.coins[C.id] = 0;

    expect(familiePartyRanking(room).map((row) => row.playerId)).toEqual([C.id, B.id, A.id]);
    expect(familiePartyLeaderIds(room)).toEqual([C.id]);
  });

  it("teilt die Laterne bei gleichem Schlüssel, Taler und Feld", () => {
    const room = roomWith([A.name, B.name]);
    room.keys[A.id] = { haus: 1, golden: 0, rostig: 0 };
    room.keys[B.id] = { haus: 1, golden: 0, rostig: 0 };
    room.coins[A.id] = 4;
    room.coins[B.id] = 4;
    room.positions[A.id] = "local-museum";
    room.positions[B.id] = "local-museum";
    expect(familiePartyLeaderIds(room).sort()).toEqual([A.id, B.id]);
  });

  it("setzt das Finale ohne Namens-Tiebreak in Spielerreihenfolge", () => {
    const room = roomWith(["Zoe", "Anna"]);
    room.keys[A.id] = { haus: 2, golden: 0, rostig: 0 };
    room.keys[B.id] = { haus: 2, golden: 0, rostig: 0 };
    room.coins[A.id] = 10;
    room.coins[B.id] = 10;
    room.positions[A.id] = "local-museum";
    room.positions[B.id] = "local-museum";

    const final = startFamiliePartyFinale(room, T + 10, () => 0.5);
    expect(final.finale?.order).toEqual([A.id, B.id]);
  });

  it("wertet das Finale nach Schlusspunkten: Sterne doppelt, je 10 Taler ein Punkt", () => {
    const room = roomWith();
    room.sterne[A.id] = 1;
    room.coins[A.id] = 0;
    room.keys[A.id] = { haus: 2, golden: 0, rostig: 0 };
    room.positions[A.id] = "local-marktplatz";
    room.keys[B.id] = { haus: 1, golden: 0, rostig: 0 };
    room.coins[B.id] = 100;
    room.positions[B.id] = "local-schleuse-horkheim";
    room.keys[C.id] = { haus: 1, golden: 0, rostig: 0 };
    room.coins[C.id] = 100;
    room.positions[C.id] = "local-audi-forum";

    const rows = familiePartyFinaleRanking(room);
    expect(rows.map((row) => row.finalPoints)).toEqual([10, 10, 2]);
    expect(rows[2].playerId).toBe(A.id);
    expect(new Set(rows.slice(0, 2).map((row) => row.playerId))).toEqual(new Set([B.id, C.id]));

    room.sterne[A.id] = 0;
    room.coins[A.id] = 100;
    room.keys[A.id] = { haus: 1, golden: 0, rostig: 0 };
    room.positions[A.id] = "local-audi-forum";
    room.positions[B.id] = "local-audi-forum";
    const tied = familiePartyFinaleRanking(room);
    expect(tied.every((row) => row.place === 1)).toBe(true);
    expect(tied.every((row) => row.winner)).toBe(true);
  });
});
