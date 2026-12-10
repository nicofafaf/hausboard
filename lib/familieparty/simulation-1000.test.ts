import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import {
  advanceFamilieParty,
  chooseFamiliePartyJunction,
  decideFamiliePartyZoll,
  FAMILIE_PARTY_MINIGAME_RESULT_MS,
  resolveFamiliePartyField,
  rollFamilieParty,
  tapFamiliePartyFinale,
} from "./logic";

const T = 1_800_000_000_000;
const A = { id: "p:a", name: "Ada", guest: false };
const B = { id: "p:b", name: "Bo", guest: false };
const C = { id: "p:c", name: "Cy", guest: false };
const D = { id: "p:d", name: "Di", guest: false };
const E = { id: "p:e", name: "Em", guest: false };
const F = { id: "p:f", name: "Fo", guest: false };

function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function neuePartie(seed: number): FamiliePartyRoom {
  let room = createRoom("familieparty", A, "9000", T, {
    maxPlayers: 6,
    familieparty: { durationMin: 15 },
  });
  for (const [index, player] of [B, C, D, E, F].entries()) {
    room = joinRoom(room, player, T + 1 + index) as FamiliePartyRoom;
  }
  return startRoom(room, A.id, T + 6) as FamiliePartyRoom;
}

/**
 * Spielt eine Partie mit dem echten Kern. Der Wächter beendet jede Schleife,
 * die nicht in der Siegerehrung landet; eine Ausnahme ist ein Testfehler.
 */
function spielePartie(seed: number): FamiliePartyRoom {
  let room = neuePartie(seed);
  const random = rng(seed);
  let now = T + 3;
  for (let guard = 0; guard < 4_000; guard += 1) {
    if (room.phase === "ergebnis") return room;
    now = Math.max(
      now + 1_000,
      room.turnEndsAt + 1,
      room.nextAt ?? 0,
      room.minigame?.endsAt ?? 0,
      room.finale?.turnEndsAt ?? 0,
    );

    try {
      if (room.duel) {
        room = advanceFamilieParty(room, Math.max(now, room.nextAt ?? now));
        continue;
      }
      if (room.minigame) {
        const game = room.minigame;
        const at =
          game.status === "auswahl"
            ? game.choiceEndsAt
            : game.status === "angebot"
              ? game.offerEndsAt
              : game.status === "wetten"
                ? game.bettingEndsAt
                : game.status === "lauf"
                  ? game.endsAt
                  : game.resultAt !== null
                    ? game.resultAt + FAMILIE_PARTY_MINIGAME_RESULT_MS
                    : now + 1_000;
        room = advanceFamilieParty(room, Math.max(now, at ?? now + 1_000));
        continue;
      }
      if (room.zoll && room.zoll.offen === null) {
        room = decideFamiliePartyZoll(room, room.zoll.playerId, true, now);
        continue;
      }
      if (room.junction) {
        const to = room.junction.options[0]?.to;
        if (to) {
          room = chooseFamiliePartyJunction(
            room,
            room.junction.playerId,
            to,
            Math.max(now, room.turnEndsAt + 1),
          );
          continue;
        }
      }
      if (room.phase === "finale" && room.finale?.status === "lauf") {
        if (room.finale.retryPending) {
          room = advanceFamilieParty(room, room.finale.turnEndsAt + 1);
          continue;
        }
        const current = room.finale.order[room.finale.turnIndex];
        if (!current) {
          room = advanceFamilieParty(room, room.finale.turnEndsAt + 1);
          continue;
        }
        room = tapFamiliePartyFinale(room, current, room.finale.windowStart + 10);
        continue;
      }
      if (room.phase === "wurf") {
        const current = room.players[room.turnIndex];
        room = rollFamilieParty(room, current.id, now, random);
        continue;
      }
      if (room.phase === "feld") {
        const current = room.players[room.turnIndex];
        room = resolveFamiliePartyField(room, current.id, Math.max(now, room.turnEndsAt + 1));
        continue;
      }
      room = advanceFamilieParty(room, now);
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      throw new Error(`Partie ${seed} warf in Phase ${room.phase}: ${text}`);
    }
  }
  throw new Error(`Partie ${seed} endete nicht; Phase ${room.phase}.`);
}

describe("FamilieParty – 1000 Partien", () => {
  it(
    "beendet jede Partie mit mindestens einem Sieger, ohne Ausnahme und ohne Endlosschleife",
    () => {
      const start = performance.now();
      const results: { winnerIds: string[]; awards: number; phase: string }[] = [];
      for (let seed = 1; seed <= 1_000; seed += 1) {
        const room = spielePartie(seed);
        results.push({
          winnerIds: room.winnerIds,
          awards: room.awards.length,
          phase: room.phase,
        });
      }
      const dauer = performance.now() - start;

      expect(results).toHaveLength(1_000);
      expect(results.every((row) => row.phase === "ergebnis")).toBe(true);
      expect(results.every((row) => row.winnerIds.length > 0)).toBe(true);
      expect(results.some((row) => row.awards > 0)).toBe(true);
      // eslint-disable-next-line no-console
      console.log(
        `1000 Partien: ${dauer.toFixed(0)} ms, ${(dauer / 1_000).toFixed(2)} ms je Partie, ` +
          `${results.filter((row) => row.winnerIds.length > 1).length} geteilte Siege.`,
      );
    },
    180_000,
  );
});
