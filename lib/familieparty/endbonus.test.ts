import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import { applyEndBonuses } from "./endbonus";

const T = 1_800_000_000_000;
const A = { id: "p:anna", name: "Anna", guest: false };
const B = { id: "p:bert", name: "Bert", guest: false };
const C = { id: "p:cleo", name: "Cleo", guest: false };

function room(): FamiliePartyRoom {
  let next = createRoom("familieparty", A, "8097", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 15 },
  });
  next = joinRoom(next, B, T + 1) as FamiliePartyRoom;
  next = joinRoom(next, C, T + 2) as FamiliePartyRoom;
  return startRoom(next, A.id, T + 3) as FamiliePartyRoom;
}

describe("FamilieParty – Endbonus", () => {
  it("gibt Sterne für Minispiel-Siege, Strecke und die letzte Runde", () => {
    const next = room();
    next.totalRounds = 5;
    next.minigameAlbum = [
      { round: 1, gameId: "zahlenjagd", title: "Zahlenjagd", winnerIds: [A.id], winnerNames: [A.name] },
      { round: 2, gameId: "zahlenjagd", title: "Zahlenjagd", winnerIds: [A.id], winnerNames: [A.name] },
      { round: 3, gameId: "zahlenjagd", title: "Zahlenjagd", winnerIds: [B.id], winnerNames: [B.name] },
    ];
    next.distance = { [A.id]: 12, [B.id]: 8, [C.id]: 3 };
    next.lastPayout = {
      round: 5,
      rows: [
        { playerId: B.id, name: B.name, place: 1, coins: 10 },
        { playerId: A.id, name: A.name, place: 2, coins: 7 },
        { playerId: C.id, name: C.name, place: 3, coins: 4 },
      ],
    };

    const bonuses = applyEndBonuses(next);
    expect(bonuses.map((bonus) => bonus.id)).toEqual([
      "minigame-siege",
      "strecke",
      "letzte-runde",
    ]);
    expect(bonuses[0].winnerIds).toEqual([A.id]);
    expect(bonuses[1].winnerIds).toEqual([A.id]);
    expect(bonuses[2].winnerIds).toEqual([B.id]);
    expect(next.sterne[A.id]).toBe(2);
    expect(next.sterne[B.id]).toBe(1);
    expect(next.sterne[C.id]).toBe(0);
  });

  it("nimmt der Führung nichts weg und vergibt keinen Bonus ohne Datengrundlage", () => {
    const next = room();
    next.sterne[C.id] = 3;
    expect(applyEndBonuses(next)).toEqual([]);
    expect(next.sterne[C.id]).toBe(3);
  });

  it("teilt den Bonus bei Gleichstand", () => {
    const next = room();
    next.distance = { [A.id]: 7, [B.id]: 7, [C.id]: 2 };
    const bonuses = applyEndBonuses(next);
    expect(bonuses.find((bonus) => bonus.id === "strecke")?.winnerIds).toEqual([A.id, B.id]);
    expect(next.sterne[A.id]).toBe(1);
    expect(next.sterne[B.id]).toBe(1);
  });
});
