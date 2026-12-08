import { describe, expect, it } from "vitest";
import { createRoom, joinRoom, startRoom } from "../engine";
import type { FamiliePartyRoom } from "../types";
import { FAMILIE_PARTY_MINIGAME_RESULT_MS } from "./logic";
import {
  advanceFamilieParty,
  chooseFamiliePartyJunction,
  chooseFamiliePartyMinigame,
  inputFamiliePartyMinigame,
  resolveFamiliePartyField,
  rollFamilieParty,
  tapFamiliePartyFinale,
} from "./logic";
import { startFamilyMinigameRun } from "./minigames/framework";
import type { FamilyMinigameId, FamilyMinigameInput } from "./minigames/types";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };

/** Die sechs Karten aus Etappe 1, in der Reihenfolge ihrer Nummern. */
const KARTEN: FamilyMinigameId[] = [
  "karte-01-hafen-blitz",
  "karte-02-zahlenjagd-campus",
  "karte-03-merkfolge-kilianskirche",
  "karte-04-neckarturm-wie-weit",
  "karte-05-altstadt-wo-war-das",
  "karte-06-rathaus-sortieren",
];

/** Je Karte eine plausible Eingabe, damit die Wertung wirklich läuft. */
const EINGABEN: Record<string, FamilyMinigameInput> = {
  "karte-01-hafen-blitz": { kind: "choice", value: 0 },
  "karte-02-zahlenjagd-campus": { kind: "cell", index: 0, value: 0 },
  "karte-03-merkfolge-kilianskirche": { kind: "cell", value: 0 },
  "karte-04-neckarturm-wie-weit": { kind: "estimate", value: 700 },
  "karte-05-altstadt-wo-war-das": { kind: "cell", value: 3 },
  "karte-06-rathaus-sortieren": { kind: "submit" },
};

function started(): FamiliePartyRoom {
  const base = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    // Sieben Runden: genug Zeit für alle sechs neuen Karten.
    familieparty: { durationMin: 20 },
  });
  const joined = joinRoom(base, selina, T + 1) as FamiliePartyRoom;
  return startRoom(joined, nico.id, T + 2) as FamiliePartyRoom;
}

function dieRandom(die: number): () => number {
  return () => (die - 0.5) / 6;
}

/**
 * Setzt die Karte der laufenden Runde auf eine der neuen Karten.
 *
 * Die Rotation der Partie zieht aus derselben Modul-Registry; für den
 * Komplettlauf wird hier festgelegt, welche Karte diese Runde spielt, damit
 * alle sechs wirklich vorkommen. Alles danach – Eingabe, Wertung, Taler,
 * Rekord, nächste Runde – läuft über die normalen Aktionen.
 */
function forceCard(room: FamiliePartyRoom, gameId: FamilyMinigameId, random: () => number): void {
  const game = room.minigame;
  if (!game) return;
  const started = startFamilyMinigameRun(gameId, game.run.players, game.run.startedAt, random, room.round, {
    mode: game.mode,
    teams: game.teams,
    teamDefinitions: game.teamDefinitions,
  });
  game.gameId = gameId;
  game.title = started.run.title;
  game.run = started.run;
  game.bettingEndsAt = started.bettingEndsAt;
  game.countdownEndsAt = started.countdownEndsAt;
  game.endsAt = started.endsAt;
  game.practiceGoal = "";
  room.nextAt = Math.min(room.nextAt ?? started.bettingEndsAt, started.bettingEndsAt);
}

describe("FamilieParty – Partie mit den neuen Karten", () => {
  it("spielt die sechs Karten in einer vollständigen Partie bis zur Siegerehrung", () => {
    let room = started();
    let now = T + 100;
    const tick = () => {
      now += 1000;
      return now;
    };
    const queue = [...KARTEN];
    const played: string[] = [];
    const results: { gameId: string; rows: number; awards: number }[] = [];
    // Sechs Runden je drei Schritte (Position 18), dann die Eins auf die
    // Schleuse: So bleibt die Partie lange genug offen für alle sechs Karten.
    const dice = [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 1, 1];
    let seed = 0.15;
    const random = () => {
      seed = (seed * 9301 + 0.49297) % 1;
      return seed;
    };

    const settleMinigame = () => {
      let guard = 0;
      while (room.minigame && guard < 16) {
        guard += 1;
        const game = room.minigame;
        const forced = queue[0];
        if (game.status === "auswahl") {
          room = chooseFamiliePartyMinigame(room, game.chooserId ?? room.hostId, 0, now);
        } else if (game.status === "angebot") {
          now = (game.offerEndsAt ?? now) + 1;
          room = advanceFamilieParty(room, now);
        } else if (game.status === "wetten") {
          if (forced && game.gameId !== forced) {
            forceCard(room, forced, random);
            continue;
          }
          now = game.bettingEndsAt + 1;
          room = advanceFamilieParty(room, now);
        } else if (game.status === "lauf") {
          const input = EINGABEN[game.gameId];
          if (input) {
            for (const player of game.run.players) {
              try {
                room = inputFamiliePartyMinigame(
                  room,
                  player.id,
                  input,
                  game.countdownEndsAt + 300,
                );
              } catch {
                // Karten ohne Eingabe in dieser Phase bleiben ohne Wertung.
              }
            }
          }
          now = room.minigame!.endsAt + 1;
          room = advanceFamilieParty(room, now);
        } else if (game.status === "ergebnis") {
          results.push({
            gameId: game.gameId,
            rows: game.ranking.length,
            awards: Object.keys(game.awards).length,
          });
          if (game.gameId === queue[0]) {
            played.push(queue.shift()!);
          }
          now = (game.resultAt ?? now) + FAMILIE_PARTY_MINIGAME_RESULT_MS + 1;
          room = advanceFamilieParty(room, now);
        } else {
          break;
        }
      }
    };

    let guard = 0;
    while (room.phase !== "ergebnis" && guard < 90) {
      guard += 1;
      if (room.minigame) {
        settleMinigame();
        continue;
      }
      if (room.duel) {
        now = room.duel.endsAt + 1;
        room = advanceFamilieParty(room, now);
        continue;
      }
      if (room.phase === "gabelung") {
        const junction = room.junction;
        const target =
          junction?.nodeId === "local-stadtpark" ? "local-ballei" : "taler-runde-horkheim";
        room = chooseFamiliePartyJunction(room, junction!.playerId, target, tick());
        continue;
      }
      if (room.phase === "wurf") {
        const current = room.players[room.turnIndex];
        const die = dice.shift() ?? 3;
        room = rollFamilieParty(room, current!.id, tick(), dieRandom(die));
        continue;
      }
      if (room.phase === "feld") {
        const current = room.players[room.turnIndex];
        room = resolveFamiliePartyField(room, current.id, tick());
        continue;
      }
      if (room.phase === "finale") {
        const finale = room.finale;
        if (finale?.status !== "lauf") break;
        const playerId = finale.order[finale.turnIndex];
        room = tapFamiliePartyFinale(
          room,
          playerId,
          Math.round((finale.windowStart + finale.windowEnd) / 2),
        );
        continue;
      }
      break;
    }

    expect(guard).toBeLessThan(90);
    expect(room.phase).toBe("ergebnis");
    expect(room.finale?.status).toBe("ergebnis");
    expect(room.winnerIds.length).toBeGreaterThan(0);
    // Alle sechs neuen Karten kamen in dieser Partie wirklich auf den Tisch.
    expect([...new Set(played)].sort()).toEqual([...KARTEN].sort());
    expect(queue).toEqual([]);
    for (const gameId of KARTEN) {
      const result = results.find((entry) => entry.gameId === gameId);
      expect(result, gameId).toBeDefined();
      expect(result!.rows).toBe(2);
    }
  });
});
