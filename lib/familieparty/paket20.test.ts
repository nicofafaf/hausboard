import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, startRoom } from "../games/engine";
import type { FamiliePartyAlbumEntry, FamiliePartyRoom } from "../games/types";
import { BOARD_NODES } from "./board-graph";
import { CITY_FIELDS } from "./board";
import { ereignisKarte, ereignisKarteGewichtet, ereignisStaerke } from "./ereignis-karten";
import { HANDKARTEN_MAX_HAND, HANDKARTEN_START_HAND } from "./handkarten";
import {
  FAMILIE_PARTY_KEY_COST,
  FAMILIE_PARTY_MILESTONE_BONUS,
  FAMILIE_PARTY_ROUND_PAYOUT,
  FAMILIE_PARTY_STAR_COST,
  applyFamiliePartyField,
  buyFamiliePartyKey,
  buyFamiliePartyStar,
  familiePartyFinalPoints,
  payRoundPlacement,
  playHandCard,
  zieheHandkarte,
} from "./logic";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const lukas = { id: "p:lukas", name: "Lukas", guest: false };

function newRoom(players = 3): FamiliePartyRoom {
  let room = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 30 },
  });
  room = joinRoom(room, selina, T + 1);
  if (players >= 3) room = joinRoom(room, lukas, T + 2);
  return startRoom(room, nico.id, T + 3) as FamiliePartyRoom;
}

/** Nico steht am Shopfeld und ist am Zug. */
function shopRoom(coins: number): FamiliePartyRoom {
  const feld = CITY_FIELDS.find((entry) => entry.effect === "shop");
  if (!feld) throw new Error("Kein Shopfeld im Stadtplan.");
  const room = newRoom();
  room.phase = "wurf";
  room.turnIndex = 0;
  room.turnEndsAt = 0;
  room.nextAt = null;
  room.junction = null;
  room.duel = null;
  room.minigame = null;
  room.zoll = null;
  room.positions[nico.id] = feld.id;
  room.coins[nico.id] = coins;
  room.lastShopRound[nico.id] = 0;
  return room;
}

describe("Paket 20 – Handkarten", () => {
  it("teilt zwei Karten aus, spielt eine aus und zieht am Rundenende auf drei nach", () => {
    const room = newRoom();
    expect(room.hand[nico.id]).toHaveLength(HANDKARTEN_START_HAND);
    room.phase = "wurf";
    room.turnIndex = 0;
    room.turnEndsAt = 0;
    room.coins[nico.id] = 20;
    room.hand[nico.id] = ["rennen-hafenlauf"];

    const gespielt = playHandCard(room, nico.id, "rennen-hafenlauf", {}, T + 10);
    expect(gespielt.hand[nico.id]).toHaveLength(1);
    expect(gespielt.handReveal?.cardId).toBe("rennen-hafenlauf");

    // Dieselbe Nachziehfunktion, die das Rundenende für alle aufruft.
    for (let index = 0; index < HANDKARTEN_MAX_HAND; index += 1) {
      zieheHandkarte(gespielt, nico.id);
    }
    expect(gespielt.hand[nico.id]).toHaveLength(HANDKARTEN_MAX_HAND);
  });

  it("hält die Hand bei drei Karten", () => {
    const room = newRoom();
    room.hand[nico.id] = ["rennen-hafenlauf", "schluessel-museum", "sonder-duell"];
    zieheHandkarte(room, nico.id);
    expect(room.hand[nico.id]).toHaveLength(HANDKARTEN_MAX_HAND);
  });
});

describe("Paket 20 – Taler", () => {
  it("zahlt am Rundenende 10/7/4/2 nach Platzierung", () => {
    expect([...FAMILIE_PARTY_ROUND_PAYOUT]).toEqual([10, 7, 4, 2]);
    const room = newRoom();
    room.round = 3;
    room.positions[nico.id] = BOARD_NODES[BOARD_NODES.length - 1].id;
    room.positions[selina.id] = BOARD_NODES[10].id;
    room.positions[lukas.id] = BOARD_NODES[5].id;
    const vorher = { ...room.coins };

    payRoundPlacement(room, T + 10);
    expect(room.lastPayout?.rows.map((row) => row.coins)).toEqual([10, 7, 4]);
    expect(room.coins[nico.id]).toBe(vorher[nico.id] + 10);
    expect(room.coins[selina.id]).toBe(vorher[selina.id] + 7);
    expect(room.coins[lukas.id]).toBe(vorher[lukas.id] + 4);
  });

  it("kauft Stern für 20 und Schlüssel für 5", () => {
    const stern = buyFamiliePartyStar(shopRoom(FAMILIE_PARTY_STAR_COST), nico.id, T + 10);
    expect(stern.coins[nico.id]).toBe(0);
    expect(stern.sterne[nico.id]).toBe(1);

    const schluessel = buyFamiliePartyKey(shopRoom(FAMILIE_PARTY_KEY_COST), nico.id, T + 10);
    expect(schluessel.coins[nico.id]).toBe(0);
    expect(schluessel.keys[nico.id].haus).toBe(1);
  });

  it("lehnt den Kauf ohne genug Taler ab", () => {
    expect(() => buyFamiliePartyStar(shopRoom(FAMILIE_PARTY_STAR_COST - 1), nico.id, T + 10)).toThrow(
      /Taler/,
    );
    expect(() => buyFamiliePartyKey(shopRoom(FAMILIE_PARTY_KEY_COST - 1), nico.id, T + 10)).toThrow(
      /Taler/,
    );
  });
});

describe("Paket 20 – Aufholen", () => {
  it("gibt dem Rückstand mehr, dem Gleichstand nicht", () => {
    const basis = ereignisStaerke(ereignisKarte(0));
    expect(ereignisStaerke(ereignisKarteGewichtet(0, false))).toBe(basis);
    expect(ereignisStaerke(ereignisKarteGewichtet(0, true))).toBeGreaterThan(basis);
  });

  it("gibt dem Rückstand am Talerfeld einen Taler mehr", () => {
    const feld = CITY_FIELDS.find((entry) => entry.effect === "taler");
    if (!feld) throw new Error("Kein Talerfeld im Stadtplan.");
    const room = newRoom(2);
    room.phase = "feld";
    room.turnIndex = 0;
    room.turnEndsAt = 0;
    room.positions[nico.id] = feld.id;
    room.coins[nico.id] = 6;
    room.coins[selina.id] = 10;
    const hinten = applyFamiliePartyField(room, nico.id, T + 10);

    const gleich = structuredClone(room);
    gleich.coins[nico.id] = 10;
    const vorn = applyFamiliePartyField(gleich, nico.id, T + 10);
    expect(hinten.coinDelta).toBeGreaterThan(vorn.coinDelta);
  });
});

describe("Paket 20 – Schlusspunkte", () => {
  it("rechnet Sterne doppelt, je 10 Taler einen Punkt und den Meilenstein-Bonus", () => {
    const room = newRoom();
    room.sterne[nico.id] = 2;
    room.coins[nico.id] = 25;
    room.minigameAlbum = [
      {
        round: 1,
        gameId: "woliegtwas" as FamiliePartyAlbumEntry["gameId"],
        title: "Wo liegt was?",
        winnerIds: [nico.id],
        winnerNames: [nico.name],
      },
    ];
    expect(familiePartyFinalPoints(room, nico.id)).toBe(
      2 * 2 + 2 + FAMILIE_PARTY_MILESTONE_BONUS,
    );
    // Selina startet mit 10 Talern: ein Punkt, kein Stern, kein Sieg.
    expect(familiePartyFinalPoints(room, selina.id)).toBe(1);
  });
});
