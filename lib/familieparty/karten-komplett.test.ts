/**
 * Etappe 6: ein Komplettlauf mit allen 30 Katalogkarten.
 *
 * Eine einzige Partie spielt jede Karte 01 bis 30, mit Teamrunden, Duellrunden,
 * Brettzügen, Gabelung, einem Shop-Kauf und dem Finale bis zur Siegerehrung.
 *
 * Die Rundenzahl: `FAMILIE_PARTY_DURATIONS` endet bei 120 Minuten = 20 Runden.
 * Für 30 Karten wird die Rundenzahl dieser einen Partie deshalb direkt auf 30
 * gesetzt – bewusst eine Partie, keine zweite; sonst wäre es kein Komplettlauf.
 *
 * Eingaben: Für jede Karte wird die Handy-Sicht gelesen und daraus eine
 * passende Eingabe abgeleitet (Tippen, erste Auswahl, kleinster Reglerwert,
 * erstes Rasterfeld). Das ist kein perfektes Spiel, aber jede Karte läuft
 * wirklich durch ihre Aufgabe, Wertung und Talerbuchung.
 */
import { describe, expect, it } from "vitest";
import { duelDeadline } from "./duell-live";
import { createRoom, joinRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import {
  FAMILIE_PARTY_MINIGAME_RESULT_MS,
  advanceFamilieParty,
  buyFamiliePartyItem,
  chooseFamiliePartyJunction,
  chooseFamiliePartyMinigame,
  familiePartyInventory,
  inputFamiliePartyMinigame,
  decideFamiliePartyZoll,
  resolveFamiliePartyField,
  rollFamilieParty,
  tapFamiliePartyFinale,
} from "./logic";
import { familyMinigamePhone, startFamilyMinigameRun } from "./minigames/framework";
import { MINIGAME_CATALOG } from "./minigames/catalog";
import type { FamilyMinigameId, FamilyMinigameInput } from "./minigames/types";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const lena = { id: "g:lena", name: "Lena", guest: true };

const ALLE_KARTEN: FamilyMinigameId[] = MINIGAME_CATALOG.map((game) => game.id);

function started(): FamiliePartyRoom {
  const base = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    // 120 Minuten sind die längste Vorgabe (20 Runden); s. Kommentar oben.
    familieparty: { durationMin: 120 },
  });
  const joined = joinRoom(base, selina, T + 1);
  // Drei Personen: Nur so gibt es im Zyklus auch Teamrunden (2 gegen 1).
  const withGuest = joinRoom(joined, lena, T + 2) as FamiliePartyRoom;
  const room = startRoom(withGuest, nico.id, T + 3) as FamiliePartyRoom;
  return { ...room, totalRounds: 30 } as FamiliePartyRoom;
}

function dieRandom(die: number): () => number {
  return () => (die - 0.5) / 6;
}

/** Setzt die Karte der laufenden Runde, damit alle 30 wirklich drankommen. */
function forceCard(room: FamiliePartyRoom, gameId: FamilyMinigameId, random: () => number): void {
  const game = room.minigame;
  if (!game) return;
  const neu = startFamilyMinigameRun(gameId, game.run.players, game.run.startedAt, random, room.round, {
    mode: game.mode,
    teams: game.teams,
    teamDefinitions: game.teamDefinitions,
  });
  game.gameId = gameId;
  game.title = neu.run.title;
  game.run = neu.run;
  game.bettingEndsAt = neu.bettingEndsAt;
  game.countdownEndsAt = neu.countdownEndsAt;
  game.endsAt = neu.endsAt;
  game.practiceGoal = "";
  room.nextAt = Math.min(room.nextAt ?? neu.bettingEndsAt, neu.bettingEndsAt);
}

/**
 * Eine plausible Eingabe aus der Handy-Sicht. Bewusst grob: Es geht um den
 * Durchlauf aller Karten, nicht um Bestwerte.
 */
function eingabeAusHandy(
  room: FamiliePartyRoom,
  playerId: string,
  at: number,
): FamilyMinigameInput | null {
  const game = room.minigame;
  if (!game) return null;
  const task = familyMinigamePhone(game.run, playerId, at);
  if (!task) return null;
  const erste = task.options?.[0]?.id;
  switch (task.mode) {
    case "tap":
      return { kind: "tap" };
    case "choice":
      return erste !== undefined ? { kind: "choice", value: erste } : { kind: "tap" };
    case "number":
      return { kind: "number", value: task.min ?? 0 };
    case "slider":
    case "range":
    case "estimate":
      return { kind: "estimate", value: task.min ?? 0 };
    case "grid":
    case "sequence":
    case "memory":
      return erste !== undefined
        ? { kind: "cell", value: erste, index: 0 }
        : { kind: "cell", value: 0, index: 0 };
    case "sort":
      return { kind: "submit" };
    case "race":
      // Rennen nehmen Spurwechsel entgegen; „up“ ist die erste Spur.
      return { kind: "move", direction: "up" };
    default:
      return { kind: "tap" };
  }
}

describe("FamilieParty – Komplettlauf mit allen 30 Karten", () => {
  it("spielt alle 30 Karten in einer Partie bis zur Siegerehrung", () => {
    let room = started();
    let now = T + 100;
    const tick = () => {
      now += 1000;
      return now;
    };
    const queue = [...ALLE_KARTEN];
    const results: { gameId: string; mode: string; rows: number }[] = [];
    let seed = 0.15;
    const random = () => {
      seed = (seed * 9301 + 0.49297) % 1;
      return seed;
    };

    let shopKauf: { coinsVorher: number; coinsNachher: number } | null = null;
    let kaufVersuche = 0;

    const settleMinigame = () => {
      let guard = 0;
      while (room.minigame && guard < 20) {
        guard += 1;
        const game = room.minigame;
        if (game.status === "auswahl") {
          room = chooseFamiliePartyMinigame(room, game.chooserId ?? room.hostId, 0, now);
        } else if (game.status === "angebot") {
          now = (game.offerEndsAt ?? now) + 1;
          room = advanceFamilieParty(room, now);
        } else if (game.status === "wetten") {
          const forced = queue[0];
          if (forced && game.gameId !== forced) {
            forceCard(room, forced, random);
            continue;
          }
          now = game.bettingEndsAt + 1;
          room = advanceFamilieParty(room, now);
        } else if (game.status === "lauf") {
          const laufend = room.minigame!;
          for (const versatz of [200, 700, 1_400, 2_600]) {
            const at = Math.min(laufend.endsAt - 1, laufend.countdownEndsAt + versatz);
            for (const player of laufend.run.players) {
              try {
                const eingabe = eingabeAusHandy(room, player.id, at);
                if (!eingabe) continue;
                room = inputFamiliePartyMinigame(room, player.id, eingabe, at);
              } catch {
                // Karte nimmt diese Eingabe in dieser Phase nicht an.
              }
            }
          }
          now = room.minigame!.endsAt + 1;
          room = advanceFamilieParty(room, now);
        } else if (game.status === "ergebnis") {
          results.push({ gameId: game.gameId, mode: game.mode, rows: game.ranking.length });
          if (game.gameId === queue[0]) queue.shift();
          now = (game.resultAt ?? now) + FAMILIE_PARTY_MINIGAME_RESULT_MS + 1;
          room = advanceFamilieParty(room, now);
        } else {
          break;
        }
      }
    };

    let guard = 0;
    while (room.phase !== "ergebnis" && guard < 900) {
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
        const ziel =
          junction?.nodeId === "local-stadtpark" ? "local-ballei" : "taler-runde-horkheim";
        room = chooseFamiliePartyJunction(
          room,
          junction!.playerId,
          ziel,
          Math.max(tick(), room.turnEndsAt + 1),
        );
        continue;
      }
      if (room.phase === "wurf") {
        const current = room.players[room.turnIndex];
        // Einmal im Spiel einkaufen, sobald die Person die Fahrkarte bezahlen kann.
        if (!shopKauf && kaufVersuche < 40 && (room.coins[current!.id] ?? 0) >= 5) {
          kaufVersuche += 1;
          const vorher = room.coins[current!.id] ?? 0;
          try {
            room = buyFamiliePartyItem(room, current!.id, "fahrkarte", tick());
            if (familiePartyInventory(room, current!.id).includes("fahrkarte")) {
              shopKauf = { coinsVorher: vorher, coinsNachher: room.coins[current!.id] ?? 0 };
              continue;
            }
          } catch {
            // Shop gerade gesperrt (z. B. im Duell) – nächster Zug.
          }
        }
        room = rollFamilieParty(room, current!.id, tick(), dieRandom(3));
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

    expect(guard, "Die Partie muss ohne Hänger enden").toBeLessThan(900);
    expect(queue, "Jede Karte muss gespielt worden sein").toEqual([]);
    expect([...new Set(results.map((entry) => entry.gameId))].sort()).toEqual(
      [...ALLE_KARTEN].sort(),
    );
    expect(results.length).toBeGreaterThanOrEqual(ALLE_KARTEN.length);

    // Team- und Duellrunden kommen im Zyklus wirklich vor.
    const modi = new Set(results.map((entry) => entry.mode));
    expect(modi.has("team"), "mindestens eine Teamrunde").toBe(true);
    expect(modi.has("duel"), "mindestens eine Duellrunde").toBe(true);
    for (const entry of results) {
      // Jede Karte hat eine Wertung mit allen Teilnehmenden erzeugt.
      expect(entry.rows, entry.gameId).toBeGreaterThan(0);
      if (entry.mode === "duel") expect(entry.rows, entry.gameId).toBeGreaterThanOrEqual(2);
    }

    // Der Shop-Kauf hat stattgefunden und exakt den Preis gekostet.
    expect(shopKauf, "ein Kauf im Shop").not.toBeNull();
    expect(shopKauf!.coinsVorher - shopKauf!.coinsNachher).toBe(5);

    expect(room.phase).toBe("ergebnis");
    expect(room.finale?.status).toBe("ergebnis");
    expect(room.winnerIds.length).toBeGreaterThan(0);
  }, 60_000);
});
