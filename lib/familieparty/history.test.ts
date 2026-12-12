import { describe, expect, it } from "vitest";
import type { FamiliePartyRoom } from "../games/types";
import { partyHistoryForRoom, partyHistoryPlayers } from "./history";

const T = 1_797_045_411_555;

function room(overrides: Partial<FamiliePartyRoom> = {}): FamiliePartyRoom {
  return {
    game: "familieparty",
    finished: true,
    code: "111331",
    createdAt: T,
    updatedAt: T + 900_000,
    totalRounds: 5,
    round: 5,
    players: [
      { id: "p:lukas", name: "Lukas", guest: false },
      { id: "p:nico", name: "Nico", guest: false },
      { id: "p:selina", name: "Selina", guest: false },
    ],
    coins: { "p:lukas": 54, "p:nico": 77, "p:selina": 68 },
    winnerIds: ["p:lukas"],
    finale: {
      result: {
        rows: [],
        winnerIds: ["p:lukas"],
        winnerNames: ["Lukas"],
        solution: "Schleuse Horkheim: Lukas gewinnt.",
      },
    },
    ...overrides,
  } as unknown as FamiliePartyRoom;
}

describe("FamilieParty im Verlauf", () => {
  it("nimmt Datum, Sieger und den Talerstand der Partie auf", () => {
    const entry = partyHistoryForRoom(room());
    expect(entry).toMatchObject({
      partyId: `111331:${T}`,
      rounds: 5,
      winnerId: "p:lukas",
      winnerName: "Lukas",
      winnerCoins: 54,
    });
    expect(entry.rows).toEqual([
      { personId: "p:lukas", name: "Lukas", coins: 54 },
      { personId: "p:nico", name: "Nico", coins: 77 },
      { personId: "p:selina", name: "Selina", coins: 68 },
    ]);
    expect(entry.playedAt.getTime()).toBe(T + 900_000);
  });

  it("nennt bei Gleichstand beide Sieger", () => {
    const entry = partyHistoryForRoom(
      room({
        finale: {
          result: {
            rows: [],
            winnerIds: ["p:lukas", "p:nico"],
            winnerNames: ["Lukas", "Nico"],
            solution: "Gleichstand.",
          },
        },
      } as unknown as Partial<FamiliePartyRoom>),
    );
    expect(entry.winnerName).toBe("Lukas & Nico");
    expect(entry.winnerCoins).toBe(54);
  });

  it("fällt ohne Finale auf winnerIds zurück und bleibt lesbar", () => {
    const entry = partyHistoryForRoom(room({ finale: null, winnerIds: [], totalRounds: 0 }));
    expect(entry.winnerName).toBe("Unentschieden");
    expect(entry.winnerCoins).toBe(0);
    expect(entry.rounds).toBe(5);
  });

  it("ignoriert kaputte JSON-Zeilen im Verlauf", () => {
    expect(
      partyHistoryPlayers([
        { personId: "p:lukas", name: "Lukas", coins: 54 },
        { personId: "p:nico", name: "Nico" },
        null,
        "kaputt",
      ]),
    ).toEqual([{ personId: "p:lukas", name: "Lukas", coins: 54 }]);
  });
});
