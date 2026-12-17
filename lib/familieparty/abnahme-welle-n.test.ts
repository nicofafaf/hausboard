/**
 * Abnahme Welle N: echte Partie mit vier Testspielern (Ada, Bo, Cy, Di)
 * über die echten Regeln aus `logic.ts` – Partie-Start, Zug, Minispiel,
 * Ergebnis, Shop-Kauf und Siegerehrung/Podest.
 */
import { describe, expect, it } from "vitest";
import { duelDeadline } from "./duell-live";
import { createRoom, joinRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import { CITY_FIELDS } from "./board";
import {
  FAMILIE_PARTY_MINIGAME_RESULT_MS,
  advanceFamilieParty,
  buyFamiliePartyItem,
  chooseFamiliePartyJunction,
  chooseFamiliePartyMinigame,
  decideFamiliePartyZoll,
  familiePartyFinaleRanking,
  resolveFamiliePartyField,
  rollFamilieParty,
  tapFamiliePartyFinale,
} from "./logic";

const T = 1_800_000_000_000;
const SPIELER = [
  { id: "p:ada", name: "Ada", guest: false },
  { id: "p:bo", name: "Bo", guest: false },
  { id: "p:cy", name: "Cy", guest: false },
  { id: "p:di", name: "Di", guest: false },
];

function dieRandom(die: number): () => number {
  return () => (die - 0.5) / 6;
}

describe("Welle N – Abnahmelauf mit vier Spielern", () => {
  it("spielt fünf Runden mit Ada, Bo, Cy und Di bis zum Podest", () => {
    let room = createRoom("familieparty", SPIELER[0], "8080", T, {
      maxPlayers: 4,
      familieparty: { durationMin: 15 },
    }) as FamiliePartyRoom;
    for (let i = 1; i < SPIELER.length; i += 1) {
      room = joinRoom(room, SPIELER[i], T + i) as FamiliePartyRoom;
    }
    room = startRoom(room, SPIELER[0].id, T + 10) as FamiliePartyRoom;

    // Partie-Start
    expect(room.players.map((p) => p.name)).toEqual(["Ada", "Bo", "Cy", "Di"]);
    expect(room.phase).toBe("wurf");
    expect(room.round).toBe(1);
    expect(room.totalRounds).toBe(5);
    expect(room.coins[SPIELER[0].id]).toBe(10);

    let now = T + 1000;
    const tick = () => {
      now += 1000;
      return now;
    };
    const zugReihenfolge: string[] = [];
    let minispiele = 0;
    let saWurf = false;
    let saGabelung = false;
    let saFeld = false;
    let saFinale = false;
    let bought = false;
    let buyerId: string | null = null;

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
          now = game.bettingEndsAt + 1;
          room = advanceFamilieParty(room, now);
        } else if (game.status === "lauf") {
          now = game.endsAt + 1;
          room = advanceFamilieParty(room, now);
        } else if (game.status === "ergebnis") {
          minispiele += 1;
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
        expect(junction).not.toBeNull();
        const target =
          junction?.nodeId === "local-stadtpark" ? "local-ballei" : "taler-runde-horkheim";
        room = chooseFamiliePartyJunction(
          room,
          junction!.playerId,
          target,
          Math.max(tick(), room.turnEndsAt + 1),
        );
        saGabelung = true;
        continue;
      }
      if (room.phase === "wurf") {
        const current: FamiliePartyRoom["players"][number] | undefined = room.players[room.turnIndex];
        expect(current).toBeDefined();
        const currentField = CITY_FIELDS.find(
          (field) => field.id === String(room.positions[current!.id]),
        );
        if (!bought && currentField?.effect === "shop") {
          room = buyFamiliePartyItem(room, current!.id, "fahrkarte", tick());
          bought = true;
          buyerId = current!.id;
        }
        zugReihenfolge.push(current!.name);
        saWurf = true;
        // Fester Wurf 3: Ada landet im ersten Zug auf Feld 3 (Shop).
        room = rollFamilieParty(room, current!.id, tick(), dieRandom(3));
        continue;
      }
      if (room.phase === "feld") {
        const current: FamiliePartyRoom["players"][number] | undefined = room.players[room.turnIndex];
        saFeld = true;
        room =
          room.zoll && room.zoll.offen === null
            ? decideFamiliePartyZoll(
                room,
                room.zoll.playerId,
                true,
                Math.max(tick(), room.turnEndsAt + 1),
              )
            : resolveFamiliePartyField(room, current!.id, Math.max(tick(), room.turnEndsAt + 1));
        continue;
      }
      if (room.phase === "finale") {
        const finale = room.finale;
        expect(finale).not.toBeNull();
        if (finale?.status !== "lauf") break;
        saFinale = true;
        const playerId = finale.order[finale.turnIndex];
        if (finale.attempts.length === 0) {
          room = tapFamiliePartyFinale(
            room,
            playerId,
            Math.round((finale.windowStart + finale.windowEnd) / 2),
          );
        } else {
          now = finale.turnEndsAt + 1;
          room = advanceFamilieParty(room, now);
        }
        continue;
      }
      break;
    }

    expect(guard).toBeLessThan(160);
    // Partie-Start und Zug: alle vier Personen kommen vor.
    expect(saWurf).toBe(true);
    expect(saFeld).toBe(true);
    expect(saGabelung).toBe(true);
    expect(new Set(zugReihenfolge).size).toBe(4);
    expect(zugReihenfolge.length).toBeGreaterThanOrEqual(12);
    // Minispiel: mindestens vier Rundenminispiele liefen bis zum Ergebnis.
    expect(minispiele).toBeGreaterThanOrEqual(4);
    expect(room.minigameHistory?.length ?? 0).toBeGreaterThanOrEqual(4);
    // Shop: Fahrkarte gekauft und im Gepäck.
    expect(bought).toBe(true);
    expect(buyerId).not.toBeNull();
    expect(room.inventory[buyerId!]).toContain("fahrkarte");
    // Ergebnis und Podest: vier Plätze, Finale an der Schleuse.
    expect(room.phase).toBe("ergebnis");
    expect(saFinale || room.finale?.status === "ergebnis").toBe(true);
    expect(room.finale?.status).toBe("ergebnis");
    const rows = room.finale?.result?.rows ?? [];
    expect(rows).toHaveLength(4);
    const podest = familiePartyFinaleRanking(room);
    expect(podest).toHaveLength(4);
    expect(podest[0]?.place).toBe(1);
    expect(podest.every((row, i) => i === 0 || row.place >= podest[i - 1]!.place)).toBe(true);
    expect(Math.max(...podest.map((row) => row.place))).toBeLessThanOrEqual(4);
    expect(new Set(podest.map((row) => row.name))).toEqual(new Set(["Ada", "Bo", "Cy", "Di"]));
    expect(room.winnerIds.length).toBeGreaterThan(0);
    expect(room.winnerIds).toContain(podest[0]?.playerId);
  });
});
