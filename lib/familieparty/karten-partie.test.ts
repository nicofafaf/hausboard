import { describe, expect, it } from "vitest";
import { duelDeadline } from "./duell-live";
import { createRoom, joinRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import { FAMILIE_PARTY_MINIGAME_RESULT_MS } from "./logic";
import {
  advanceFamilieParty,
  chooseFamiliePartyJunction,
  chooseFamiliePartyMinigame,
  inputFamiliePartyMinigame,
  decideFamiliePartyZoll,
  resolveFamiliePartyField,
  rollFamilieParty,
  tapFamiliePartyFinale,
} from "./logic";
import { startFamilyMinigameRun } from "./minigames/framework";
import type { FamilyMinigameId, FamilyMinigameInput } from "./minigames/types";
import { galerieAnswer } from "./minigames/minigame-07-stadtgalerie-farbcode";
import { pegelStandCm } from "./minigames/minigame-08-neckarsteg-pegel";
import { deutschhofSlot } from "./minigames/minigame-09-deutschhof-was-passt-nicht";
import { LUECKE_PERIODE_MS } from "./minigames/minigame-11-theresienwiese-lueckenlauf";
import { TOR_MARKEN, TOR_PERIODEN_MS } from "./minigames/minigame-12-schleuse-torpuzzle";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };

/** Die zwölf Karten aus Etappe 1 und 2, in der Reihenfolge ihrer Nummern. */
const KARTEN: FamilyMinigameId[] = [
  "karte-01-hafen-blitz",
  "karte-02-zahlenjagd-campus",
  "karte-03-merkfolge-kilianskirche",
  "karte-04-neckarturm-wie-weit",
  "karte-05-altstadt-wo-war-das",
  "karte-06-rathaus-sortieren",
  "karte-07-stadtgalerie-farbcode",
  "karte-08-neckarsteg-pegel",
  "karte-09-deutschhof-was-passt-nicht",
  "karte-10-wartberg-hoehenblick",
  "karte-11-theresienwiese-lueckenlauf",
  "karte-12-schleuse-torpuzzle",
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

interface Eingabe {
  input: FamilyMinigameInput;
  at: number;
}

/**
 * Für die Karten ab 07 reicht kein blinder Tipp: Dort wird die Lösung aus dem
 * Serverzustand gelesen, damit die Wertung wirklich Treffer sieht.
 */
function eingabenFuer(gameId: string, state: unknown, playAt: number, endsAt: number): Eingabe[] {
  const einfach = EINGABEN[gameId];
  if (einfach) return [{ input: einfach, at: playAt + 300 }];
  switch (gameId) {
    case "karte-07-stadtgalerie-farbcode": {
      const puzzle = (state as { puzzles: { options: number[] }[] }).puzzles[0];
      return [
        {
          input: { kind: "choice", value: puzzle.options.indexOf(galerieAnswer(puzzle as never)) },
          at: playAt + 300,
        },
      ];
    }
    case "karte-08-neckarsteg-pegel": {
      const ziel = pegelStandCm(state as never, endsAt);
      return [{ input: { kind: "estimate", value: ziel }, at: playAt + 300 }];
    }
    case "karte-09-deutschhof-was-passt-nicht": {
      // Sechs Tipps: Der richtige ist dabei, Fehltipps kosten nur die Sperre.
      const slot = deutschhofSlot(state as never, playAt + 300);
      const wrong = (state as { puzzles: { wrong: number }[] }).puzzles[slot].wrong;
      return [0, 1, 2, 3, 4, 5].map((_, index) => ({
        input: { kind: "cell" as const, index: index === 0 ? wrong : index - 1 },
        at: playAt + 300 + index * 250,
      }));
    }
    case "karte-10-wartberg-hoehenblick": {
      const meters = (state as { bauwerk: { meters: number } }).bauwerk.meters;
      return [{ input: { kind: "estimate", value: meters }, at: playAt + 300 }];
    }
    case "karte-11-theresienwiese-lueckenlauf": {
      // Eine halbe Periode: Der Zeiger steht genau in der Lückenmitte.
      return [
        { input: { kind: "tap" }, at: playAt + Math.round(LUECKE_PERIODE_MS / 2) },
      ];
    }
    case "karte-12-schleuse-torpuzzle": {
      const tor = state as { playAt: number; versatz: number[] };
      return TOR_PERIODEN_MS.map((periode, ring) => {
        const anteil = (((TOR_MARKEN[ring] - tor.versatz[ring]) % 1) + 1) % 1;
        return {
          input: { kind: "choice" as const, value: ring },
          at: tor.playAt + Math.round(anteil * periode),
        };
      });
    }
    default:
      return [];
  }
}

function started(): FamiliePartyRoom {
  const base = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    // Genug Zeit für eine ganze Runde neuer Karten.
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
 * alle zwölf wirklich vorkommen. Alles danach – Eingabe, Wertung, Taler,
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
  it("spielt die sechs Karten aus Etappe 1 bis zur Siegerehrung", () => {
    const { played, results, queue } = partie(KARTEN.slice(0, 6), 12);
    expect(queue).toEqual([]);
    expect([...new Set(played)].sort()).toEqual([...KARTEN.slice(0, 6)].sort());
    for (const gameId of KARTEN.slice(0, 6)) {
      const result = results.find((entry) => entry.gameId === gameId);
      expect(result, gameId).toBeDefined();
      expect(result!.rows).toBe(2);
    }
  });

  it("spielt die sechs Karten aus Etappe 2 bis zur Siegerehrung", () => {
    const { played, results, queue } = partie(KARTEN.slice(6), 12);
    expect(queue).toEqual([]);
    expect([...new Set(played)].sort()).toEqual([...KARTEN.slice(6)].sort());
    for (const gameId of KARTEN.slice(6)) {
      const result = results.find((entry) => entry.gameId === gameId);
      expect(result, gameId).toBeDefined();
      expect(result!.rows).toBe(2);
    }
  });

  function partie(
    karten: FamilyMinigameId[],
    schritte: number,
  ): { played: string[]; results: { gameId: string; rows: number; awards: number }[]; queue: FamilyMinigameId[] } {
    let room = started();
    let now = T + 100;
    const tick = () => {
      now += 1000;
      return now;
    };
    const queue = [...karten];
    const played: string[] = [];
    const results: { gameId: string; rows: number; awards: number }[] = [];
    // Je Runde drei Schritte, dann die Eins auf die Schleuse: So bleibt die
    // Partie lange genug offen für alle Karten dieses Durchlaufs.
    const dice = [
      ...Array.from({ length: schritte }, () => 3),
      ...Array.from({ length: 4 }, () => 1),
    ];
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
          const entries = eingabenFuer(
            game.gameId,
            game.run.state,
            game.countdownEndsAt,
            game.endsAt,
          );
          for (const entry of entries) {
            for (const player of game.run.players) {
              try {
                room = inputFamiliePartyMinigame(room, player.id, entry.input, entry.at);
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
    while (room.phase !== "ergebnis" && guard < 160) {
      guard += 1;
      if (room.minigame) {
        settleMinigame();
        continue;
      }
      if (room.duel) {
        now = (duelDeadline(room.duel) ?? now) + 21_000;
        room = advanceFamilieParty(room, now);
        now += 4_000;
        room = advanceFamilieParty(room, now);
        continue;
      }
      if (room.phase === "gabelung") {
        const junction = room.junction;
        const target =
          junction?.nodeId === "local-stadtpark" ? "local-ballei" : "taler-runde-horkheim";
        room = chooseFamiliePartyJunction(
          room,
          junction!.playerId,
          target,
          Math.max(tick(), room.turnEndsAt + 1),
        );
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
        room =
          room.zoll && room.zoll.offen === null
            ? decideFamiliePartyZoll(
                room,
                room.zoll.playerId,
                true,
                Math.max(tick(), room.turnEndsAt + 1),
              )
            : resolveFamiliePartyField(room, current.id, Math.max(tick(), room.turnEndsAt + 1));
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

    expect(guard).toBeLessThan(160);
    expect(room.phase).toBe("ergebnis");
    expect(room.finale?.status).toBe("ergebnis");
    expect(room.winnerIds.length).toBeGreaterThan(0);
    return { played, results, queue };
  }
});
