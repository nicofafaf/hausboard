import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import { CITY_FIELDS } from "./board";
import {
  FAMILIE_PARTY_CATCHUP,
  FAMILIE_PARTY_CATCHUP_MIN_DEFICIT,
  FAMILIE_PARTY_MAX_LOSS,
  FAMILIE_PARTY_TALER_GAIN,
  advanceFamilieParty,
  applyFamiliePartyField,
  familiePartyTalerRang,
  istFamiliePartyVorletzterOderLetzter,
  rollFamilieParty,
  startFamiliePartyMinigame,
  verliereTaler,
} from "./logic";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const lukas = { id: "p:lukas", name: "Lukas", guest: false };

function newRoom(players = 2): FamiliePartyRoom {
  let room = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 30 },
  });
  room = joinRoom(room, selina, T + 1);
  if (players >= 3) room = joinRoom(room, lukas, T + 2);
  return startRoom(room, nico.id, T + 3) as FamiliePartyRoom;
}

function aufTalerfeld(room: FamiliePartyRoom, coins: number): FamiliePartyRoom {
  const feld = CITY_FIELDS.find((entry) => entry.effect === "taler");
  if (!feld) throw new Error("Kein Talerfeld im Stadtplan.");
  const next = structuredClone(room);
  next.turnIndex = 0;
  next.round = 1;
  next.totalRounds = 10;
  next.phase = "feld";
  next.turnEndsAt = 0;
  next.nextAt = null;
  next.junction = null;
  next.zoll = null;
  next.encounter = null;
  next.duel = null;
  next.minigame = null;
  next.positions[nico.id] = feld.id;
  next.coins[nico.id] = coins;
  next.coins[selina.id] = 10;
  return next;
}

describe("FamilieParty – Comeback", () => {
  it("gibt den Aufhol-Taler genau ab zwei Talern Rückstand", () => {
    const zweiHinten = applyFamiliePartyField(aufTalerfeld(newRoom(), 8), nico.id, T + 10);
    expect(zweiHinten.coinDelta).toBe(FAMILIE_PARTY_TALER_GAIN + FAMILIE_PARTY_CATCHUP);
    expect(zweiHinten.gummiband).toEqual({
      behind: true,
      deficit: 2,
      rank: 2,
      bonus: FAMILIE_PARTY_CATCHUP,
    });

    const einerHinten = applyFamiliePartyField(aufTalerfeld(newRoom(), 9), nico.id, T + 10);
    expect(einerHinten.coinDelta).toBe(FAMILIE_PARTY_TALER_GAIN);
    expect(einerHinten.gummiband).toEqual({ behind: false, deficit: 1, rank: 2, bonus: 0 });
    expect(FAMILIE_PARTY_CATCHUP_MIN_DEFICIT).toBe(2);
  });

  it("schreibt den Minispiel-Ausgleich mit Rang und Talern in den Beleg", () => {
    let room = newRoom(3);
    room.coins[nico.id] = 6;
    room.coins[selina.id] = 10;
    room.coins[lukas.id] = 10;
    room = startFamiliePartyMinigame(room, "audi", T + 10, () => 0.99, "feld", "labor-mix");
    room = advanceFamilieParty(room, room.minigame!.endsAt);
    expect(room.minigame?.gummibandAudit).toEqual([
      {
        playerId: nico.id,
        behind: true,
        deficit: 4,
        rank: 3,
        bonus: FAMILIE_PARTY_CATCHUP,
        coinsBefore: 6,
        coinsAfter: room.coins[nico.id],
      },
    ]);
    expect(room.coins[nico.id]).toBeGreaterThan(6);
  });

  it("lässt die Führung ohne Ausgleich und ohne Abzug", () => {
    const fuehrend = applyFamiliePartyField(aufTalerfeld(newRoom(), 10), nico.id, T + 10);
    expect(fuehrend.gummiband).toEqual({ behind: false, deficit: 0, rank: 1, bonus: 0 });
    expect(fuehrend.coinDelta).toBe(FAMILIE_PARTY_TALER_GAIN);
  });

  it("deckelt jeden Verlust auf vier Taler", () => {
    const room = newRoom();
    room.coins[nico.id] = 10;
    expect(verliereTaler(room, nico.id, 10)).toBe(FAMILIE_PARTY_MAX_LOSS);
    expect(room.coins[nico.id]).toBe(6);

    room.coins[nico.id] = 2;
    expect(verliereTaler(room, nico.id, 10)).toBe(2);
    expect(room.coins[nico.id]).toBe(0);
  });

  it("lässt auch mit null Talern weiterwürfeln", () => {
    const room = newRoom();
    room.coins[nico.id] = 0;
    room.phase = "wurf";
    room.turnIndex = 0;
    room.turnEndsAt = 0;
    room.nextAt = null;
    room.junction = null;
    room.minigame = null;
    room.duel = null;
    room.zoll = null;
    room.encounter = null;

    const moved = rollFamilieParty(room, nico.id, T + 10, () => 0);
    expect(moved.lastRoll?.playerId).toBe(nico.id);
    expect(moved.skipTurns[nico.id] ?? 0).toBe(0);
  });

  it("gibt die ranggewichtete Ziehung dem vorletzten und letzten Platz", () => {
    const room = newRoom(3);
    room.coins[nico.id] = 10;
    room.coins[selina.id] = 8;
    room.coins[lukas.id] = 6;

    expect(familiePartyTalerRang(room, nico.id)).toBe(1);
    expect(familiePartyTalerRang(room, selina.id)).toBe(2);
    expect(familiePartyTalerRang(room, lukas.id)).toBe(3);
    expect(istFamiliePartyVorletzterOderLetzter(room, nico.id)).toBe(false);
    expect(istFamiliePartyVorletzterOderLetzter(room, selina.id)).toBe(true);
    expect(istFamiliePartyVorletzterOderLetzter(room, lukas.id)).toBe(true);

    const zwei = newRoom(2);
    zwei.coins[nico.id] = 10;
    zwei.coins[selina.id] = 8;
    expect(istFamiliePartyVorletzterOderLetzter(zwei, nico.id)).toBe(false);
    expect(istFamiliePartyVorletzterOderLetzter(zwei, selina.id)).toBe(true);
  });
});
