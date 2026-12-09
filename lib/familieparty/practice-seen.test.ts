import { beforeEach, describe, expect, it } from "vitest";
import { createRoom, joinRoom, publicRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import { markFamiliePartyPracticeSeen } from "./logic";
import { resetFamilyPracticeSeen } from "./practice-seen";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const gast = { id: "g:session-1", name: "Gast", guest: true };

function started(guestId = gast.id): FamiliePartyRoom {
  const base = createRoom("familieparty", nico, "8091", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 30 },
  });
  const joined = joinRoom(base, { ...gast, id: guestId }, T + 1) as FamiliePartyRoom;
  return startRoom(joined, nico.id, T + 2) as FamiliePartyRoom;
}

describe("FamilieParty – practiceSeen als Serverzustand", () => {
  beforeEach(() => resetFamilyPracticeSeen());

  it("überlebt einen Reconnect und ist nur für die eigene Person sichtbar", () => {
    let room = started();
    room = markFamiliePartyPracticeSeen(room, nico.id, "blitzreaktion", T + 10);
    room = markFamiliePartyPracticeSeen(room, nico.id, "karte-01-hafen-blitz", T + 11);

    const reconnected = structuredClone(room);
    const nicoView = publicRoom(reconnected, "play", T + 20, nico.id);
    expect(nicoView.familieparty?.practiceSeen).toEqual(["blitzreaktion", "karte-01-hafen-blitz"]);

    const guestView = publicRoom(reconnected, "play", T + 20, gast.id);
    expect(guestView.familieparty?.practiceSeen).toEqual([]);
  });

  it("bleibt für eine Familienperson auch in einem neuen Raum erhalten", () => {
    let first = started();
    first = markFamiliePartyPracticeSeen(first, nico.id, "gedaechtniswette", T + 10);

    const fresh = started();
    const view = publicRoom(fresh, "play", T + 20, nico.id);
    expect(view.familieparty?.practiceSeen).toEqual(["gedaechtniswette"]);
  });

  it("setzt bei einem Gast mit neuer Session neu auf", () => {
    let first = started();
    first = markFamiliePartyPracticeSeen(first, gast.id, "zahlenjagd", T + 10);
    expect(publicRoom(first, "play", T + 20, gast.id).familieparty?.practiceSeen).toEqual([
      "zahlenjagd",
    ]);

    const second = started("g:session-2");
    const newGuest = publicRoom(second, "play", T + 20, "g:session-2");
    expect(newGuest.familieparty?.practiceSeen).toEqual([]);
  });

  it("schreibt keine Taler, Schlüssel oder Positionen", () => {
    let room = started();
    const before = {
      coins: structuredClone(room.coins),
      keys: structuredClone(room.keys),
      positions: structuredClone(room.positions),
    };
    room = markFamiliePartyPracticeSeen(room, nico.id, "merkfolge", T + 10);
    expect(room.coins).toEqual(before.coins);
    expect(room.keys).toEqual(before.keys);
    expect(room.positions).toEqual(before.positions);
  });

  it("merkt jede Übung nur einmal", () => {
    let room = started();
    room = markFamiliePartyPracticeSeen(room, nico.id, "sortieren", T + 10);
    room = markFamiliePartyPracticeSeen(room, nico.id, "sortieren", T + 11);
    expect(room.practiceSeen[nico.id]).toEqual(["sortieren"]);
  });
});
