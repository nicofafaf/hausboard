import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, publicRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import {
  advanceFamilieParty,
  betFamiliePartyMinigame,
  buyFamiliePartyItem,
  FAMILIE_PARTY_FINALE_GATES,
  FAMILIE_PARTY_MINIGAME_RESULT_MS,
  familiePartyFinaleRanking,
  inputFamiliePartyMinigame,
  joinFamiliePartySpectator,
  resolveFamiliePartyField,
  retryFamiliePartyFinale,
  rollFamilieParty,
  startFamilieParty,
  startFamiliePartyFinale,
  startFamiliePartyMinigame,
  tapFamiliePartyFinale,
  totalKeys,
} from "./logic";

const T = 1_800_000_000_000;
const A = { id: "p:anna", name: "Anna", guest: false };
const B = { id: "p:bert", name: "Bert", guest: false };
const C = { id: "p:cleo", name: "Cleo", guest: false };
const D = { id: "p:dino", name: "Dino", guest: false };

function roomWith(count: number, options: { lastRoundDouble?: boolean } = {}): FamiliePartyRoom {
  let room = createRoom("familieparty", A, "8096", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 30, lastRoundDouble: options.lastRoundDouble },
  });
  for (const player of [B, C, D].slice(0, count - 1)) room = joinRoom(room, player, T + 1) as FamiliePartyRoom;
  return startRoom(room, A.id, T + 2) as FamiliePartyRoom;
}

function clearMinigame(room: FamiliePartyRoom): FamiliePartyRoom {
  let next = room;
  let guard = 0;
  while (next.minigame && guard < 6) {
    next = advanceFamilieParty(next, next.minigame.endsAt);
    if (next.minigame?.resultAt != null) {
      next = advanceFamilieParty(next, next.minigame.resultAt + FAMILIE_PARTY_MINIGAME_RESULT_MS);
    }
    guard += 1;
  }
  return next;
}

function toFinale(room: FamiliePartyRoom): FamiliePartyRoom {
  let next = structuredClone(room);
  next.totalRounds = 1;
  next.round = 1;
  next.turnIndex = 0;
  next.phase = "wurf";
  let guard = 0;
  while (next.phase !== "finale" && !next.finished && guard < 20) {
    if (next.minigame) {
      next = clearMinigame(next);
    } else if (next.phase === "wurf") {
      const current = next.players[next.turnIndex];
      next = rollFamilieParty(next, current.id, T + 100 + guard * 100, () => 0.2);
    } else if (next.phase === "feld") {
      const current = next.players[next.turnIndex];
      next = resolveFamiliePartyField(
        next,
        current.id,
        Math.max(T + 150 + guard * 100, next.turnEndsAt + 1),
      );
    } else {
      break;
    }
    guard += 1;
  }
  return next;
}

function playFinale(room: FamiliePartyRoom): FamiliePartyRoom {
  let next = room;
  let guard = 0;
  while (next.phase === "finale" && next.finale?.status === "lauf" && guard < 20) {
    const finale = next.finale;
    const current = finale.order[finale.turnIndex];
    next = tapFamiliePartyFinale(next, current, finale.windowStart + 10);
    guard += 1;
  }
  return next;
}

describe("FamilieParty – Finale an der Schleuse", () => {
  it("stellt die Reihenfolge nach Schlüsseln auf", () => {
    const room = roomWith(3);
    room.keys[A.id] = { haus: 2, golden: 0, rostig: 0 };
    room.keys[B.id] = { haus: 1, golden: 0, rostig: 0 };
    const final = startFamiliePartyFinale(room, T + 10, () => 0.5);
    expect(final.phase).toBe("finale");
    expect(final.finale?.order).toEqual([A.id, B.id, C.id]);
    expect(final.finale?.gates).toBe(FAMILIE_PARTY_FINALE_GATES);
  });

  it("wertet einen Treffer im engeren zweiten Fenster", () => {
    const room = roomWith(2);
    let final = startFamiliePartyFinale(room, T + 10, () => 0);
    const first = final.finale!;
    final = tapFamiliePartyFinale(final, first.order[0], first.windowStart + 1);
    expect(final.finale?.attempts[0]?.hit).toBe(true);
    final = tapFamiliePartyFinale(final, final.finale!.order[1], final.finale!.windowStart + 1);
    expect(final.finale?.gate).toBe(1);
    expect(final.finale?.windowEnd! - final.finale!.windowStart).toBe(550);
  });

  it("gibt der Schleusen-Marke genau einmal einen zweiten Versuch", () => {
    const room = roomWith(2);
    room.inventory[A.id] = ["schleusenmarke"];
    let final = startFamiliePartyFinale(room, T + 10, () => 0);
    final = tapFamiliePartyFinale(final, A.id, T + 11);
    expect(final.finale?.attempts.at(-1)?.hit).toBe(false);
    expect(final.finale?.retryPending).toBe(true);
    expect(final.inventory[A.id]).toContain("schleusenmarke");
    const coinsBefore = final.coins[A.id];
    final = retryFamiliePartyFinale(final, A.id, T + 100);
    expect(final.inventory[A.id]).not.toContain("schleusenmarke");
    expect(final.finale?.retryUsed).toContain(A.id);
    expect(final.coins[A.id]).toBe(coinsBefore + 5);
    final = tapFamiliePartyFinale(final, A.id, final.finale!.windowStart + 1);
    expect(final.finale?.attempts.at(-1)?.hit).toBe(true);
  });

  it("lässt einen fehlenden Spieler automatisch weiterziehen", () => {
    const room = roomWith(2);
    let final = startFamiliePartyFinale(room, T + 10, () => 0);
    const firstTurn = final.finale!.order[0];
    final = advanceFamilieParty(final, final.finale!.turnEndsAt + 1);
    expect(final.finale?.attempts.at(-1)).toMatchObject({
      playerId: firstTurn,
      auto: true,
      hit: false,
    });
    expect(final.finale?.turnIndex).toBe(1);
  });

  it("behält das Finale beim Reconnect", () => {
    const room = roomWith(2);
    let final = startFamiliePartyFinale(room, T + 10, () => 0);
    final = tapFamiliePartyFinale(final, A.id, final.finale!.windowStart + 1);
    const reconnected = joinRoom(final, B, T + 500) as FamiliePartyRoom;
    expect(reconnected.finale?.turnIndex).toBe(1);
    expect(reconnected.finale?.attempts[0]?.hit).toBe(true);
    const play = publicRoom(reconnected, "play", T + 500, B.id);
    expect(play.familieparty?.finale?.currentPlayerId).toBe(B.id);
  });

  it("setzt die drei Endboni vor die Rangliste", () => {
    let room = toFinale(roomWith(2));
    room.distance[A.id] = 9;
    room.distance[B.id] = 4;
    room.minigameAlbum = [
      { round: 1, gameId: "zahlenjagd", title: "Zahlenjagd", winnerIds: [A.id], winnerNames: [A.name] },
    ];
    room.lastPayout = {
      round: room.totalRounds,
      rows: [
        { playerId: B.id, name: B.name, place: 1, coins: 10 },
        { playerId: A.id, name: A.name, place: 2, coins: 7 },
      ],
    };
    room = playFinale(room);
    expect(room.endBonuses.map((bonus) => bonus.id)).toEqual([
      "minigame-siege",
      "strecke",
      "letzte-runde",
    ]);
    expect(room.sterne[A.id]).toBe(2);
    expect(room.sterne[B.id]).toBe(1);
    expect(room.finale?.result?.rows.find((row) => row.playerId === A.id)?.stars).toBe(2);
  });

  it("spielt 2 Spieler bis zur Siegerehrung und füllt das Album", () => {
    let room = toFinale(roomWith(2));
    expect(room.phase).toBe("finale");
    room = playFinale(room);
    expect(room.phase).toBe("ergebnis");
    expect(room.finished).toBe(true);
    expect(room.winnerIds.length).toBeGreaterThan(0);
    expect(familiePartyFinaleRanking(room)).toHaveLength(2);
    expect(room.minigameAlbum.length).toBeGreaterThan(0);
  });

  it("spielt 4 Spieler bis zur Siegerehrung", () => {
    let room = toFinale(roomWith(4));
    room = playFinale(room);
    expect(room.phase).toBe("ergebnis");
    expect(room.finale?.result?.rows).toHaveLength(4);
    expect(room.finale?.result?.winnerNames.length).toBeGreaterThan(0);
  });

  it("gibt in der letzten Runde einen Schlüssel und startet danach das Finale", () => {
    let room = roomWith(2, { lastRoundDouble: true });
    room.totalRounds = 1;
    room.round = 1;
    room.turnIndex = 0;
    room.phase = "wurf";
    room = rollFamilieParty(room, A.id, T + 10, () => 0);
    room = clearMinigame(room);
    room = resolveFamiliePartyField(room, A.id, room.turnEndsAt + 1);
    room = clearMinigame(room);
    room = rollFamilieParty(room, B.id, T + 30, () => 0);
    room = clearMinigame(room);
    room = resolveFamiliePartyField(room, B.id, room.turnEndsAt + 1);
    room = clearMinigame(room);
    expect(totalKeys(room.keys[A.id])).toBe(1);
    expect(room.phase).toBe("finale");
    expect(room.finale?.status).toBe("lauf");
  });
});

describe("FamilieParty – Zuschauer und Album", () => {
  function bettingOpen(): FamiliePartyRoom {
    return startFamiliePartyMinigame(roomWith(2), "audi", T + 10, () => 0.2, "feld", "zahlenjagd");
  }

  function opened(): FamiliePartyRoom {
    const room = bettingOpen();
    return advanceFamilieParty(room, room.minigame!.bettingEndsAt);
  }

  it("lässt Zuschauer wetten, aber nicht in den Spielstand schreiben", () => {
    const room = bettingOpen();
    const spectator = joinFamiliePartySpectator(room, { id: "s:gast", name: "Zuschauer" }, T + 100);
    const pick = room.minigame!.ranking[0];
    const bet = betFamiliePartyMinigame(spectator, "s:gast", pick, 2, T + 200);
    expect(bet.minigame?.bets[0]).toMatchObject({ playerId: "s:gast", stake: 2 });
    expect(bet.spectatorCoins["s:gast"]).toBe(8);
    expect(() => inputFamiliePartyMinigame(bet, "s:gast", { kind: "number", value: 10 }, T + 300)).toThrow();
    expect(() => rollFamilieParty(bet, "s:gast", T + 300)).toThrow();
    expect(() => buyFamiliePartyItem(bet, "s:gast", "fahrkarte", T + 300)).toThrow();

    const publicSpectator = publicRoom(bet, "play", T + 300, "s:gast");
    expect(publicSpectator.familieparty?.myRole).toBe("spectator");
    expect(publicSpectator.familieparty?.board).toBeNull();
    expect(publicSpectator.familieparty?.minigame?.phone).toBeNull();
    expect(publicSpectator.familieparty?.minigame?.tv).not.toBeNull();
    expect(publicSpectator.familieparty?.minigame?.myBet?.stake).toBe(2);
  });

  it("zahlt Zuschauer-Wetten aus dem Zuschauer-Topf", () => {
    let room = bettingOpen();
    const spectator = joinFamiliePartySpectator(room, { id: "s:gast", name: "Zuschauer" }, T + 100);
    const pick = spectator.minigame!.ranking[0];
    room = betFamiliePartyMinigame(spectator, "s:gast", pick, 3, T + 200);
    room = advanceFamilieParty(room, room.minigame!.bettingEndsAt);
    const state = room.minigame!.run.state as unknown as { target: number };
    room = inputFamiliePartyMinigame(room, pick, { kind: "number", value: state.target }, room.minigame!.countdownEndsAt + 50);
    room = advanceFamilieParty(room, room.minigame!.endsAt);
    expect(room.spectatorCoins["s:gast"]).toBeGreaterThan(7);
  });

  it("schreibt jede Glücksrunde mit Sieger ins Album", () => {
    let room = opened();
    const state = room.minigame!.run.state as unknown as { target: number };
    const winner = room.minigame!.ranking[0];
    room = inputFamiliePartyMinigame(room, winner, { kind: "number", value: state.target }, room.minigame!.countdownEndsAt + 50);
    room = advanceFamilieParty(room, room.minigame!.endsAt);
    expect(room.minigameAlbum).toHaveLength(1);
    expect(room.minigameAlbum[0]).toMatchObject({
      gameId: "zahlenjagd",
      title: "Zahlenjagd",
      winnerIds: [winner],
    });
    expect(room.minigameAlbum[0].winnerNames).toHaveLength(1);
  });
});
