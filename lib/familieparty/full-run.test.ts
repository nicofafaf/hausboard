import { describe, expect, it } from "vitest";
import { duelDeadline } from "./duell-live";
import { createRoom, joinRoom, startRoom } from "../games/engine";
import type { FamiliePartyRoom } from "../games/types";
import { CITY_FIELDS } from "./board";
import { FAMILIE_PARTY_MINIGAME_RESULT_MS } from "./logic";
import {
  advanceFamilieParty,
  buyFamiliePartyItem,
  chooseFamiliePartyJunction,
  chooseFamiliePartyMinigame,
  decideFamiliePartyZoll,
  resolveFamiliePartyField,
  rollFamilieParty,
  tapFamiliePartyFinale,
} from "./logic";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };

function started(): FamiliePartyRoom {
  const base = createRoom("familieparty", nico, "8080", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 15 },
  });
  const joined = joinRoom(base, selina, T + 1) as FamiliePartyRoom;
  return startRoom(joined, nico.id, T + 2) as FamiliePartyRoom;
}

function dieRandom(die: number): () => number {
  return () => (die - 0.5) / 6;
}

describe("FamilieParty – komplette Partie", () => {
  it("spielt fünf Runden bis zur Siegerehrung durch", () => {
    let room = started();
    let now = T + 100;
    const tick = () => {
      now += 1000;
      return now;
    };

    // Bewusste Würfel: früher Taler (in einer Fünf-Runden-Partie zählt jede
    // Runde zur Schlussphase), Stadtpark-Gabelung, Nachtfeld, Shop, Bukowski
    // und Schleuse. Die Reihenfolge folgt den zehn Zügen.
    const dice = [2, 5, 5, 5, 5, 5, 5, 3, 2, 1];
    const quarters = new Set<string>();
    let junctions = 0;
    let sawNight = false;
    let doubledGain: number | null = null;
    let bought = false;
    let buyerId: string | null = null;
    let manualFinaleHit = false;
    const events: string[] = [];

    const settleMinigame = () => {
      let guard = 0;
      while (room.minigame && guard < 12) {
        guard += 1;
        const game = room.minigame;
        if (game.status === "auswahl") {
          room = chooseFamiliePartyMinigame(
            room,
            game.chooserId ?? room.hostId,
            0,
            now,
          );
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
          now = (game.resultAt ?? now) + FAMILIE_PARTY_MINIGAME_RESULT_MS + 1;
          room = advanceFamilieParty(room, now);
        } else {
          break;
        }
      }
    };

    let guard = 0;
    while (room.phase !== "ergebnis" && guard < 80) {
      guard += 1;
      if (room.minigame) {
        settleMinigame();
        continue;
      }
      if (room.duel) {
        // Das Live-Duell läuft über mehrere Fristen; ohne Ping gewinnt die
        // andere Person nach 20 s, dann läuft die Endanzeige ab.
        now = (duelDeadline(room.duel) ?? now) + 21_000;
        room = advanceFamilieParty(room, now);
        now += 4_000;
        room = advanceFamilieParty(room, now);
        continue;
      }
      if (room.phase === "gabelung") {
        const junction = room.junction;
        expect(junction).not.toBeNull();
        // Hauptweg an beiden Gabelungen: Der Hauptweg führt über das
        // Nachtfeld Laube und später über die Taler-Runde vor Horkheim.
        const target =
          junction?.nodeId === "local-stadtpark"
            ? "local-ballei"
            : "taler-runde-horkheim";
        room = chooseFamiliePartyJunction(
          room,
          junction!.playerId,
          target,
          Math.max(tick(), room.turnEndsAt + 1),
        );
        junctions += 1;
        continue;
      }
      if (room.phase === "wurf") {
        const current = room.players[room.turnIndex];
        const currentField = CITY_FIELDS.find(
          (field) => field.id === String(room.positions[current!.id]),
        );
        if (!bought && currentField?.effect === "shop") {
          room = buyFamiliePartyItem(room, current!.id, "fahrkarte", tick());
          bought = true;
          buyerId = current!.id;
        }
        const die = dice.shift();
        events.push(
          `R${room.round} ${current?.name} D${die} @${room.positions[current!.id]} P${room.phase}`,
        );
        expect(die, `Würfel für ${current?.name} in Runde ${room.round}`).toBeDefined();
        const coinsBefore = room.coins[current!.id] ?? 0;
        room = rollFamilieParty(room, current!.id, tick(), dieRandom(die!));
        for (const index of room.lastMove?.path ?? []) {
          const field = CITY_FIELDS[index];
          if (field) quarters.add(field.quarter);
        }
        const field = room.lastField;
        events.push(`  -> ${room.positions[current!.id]} ${field?.kind} ${field?.name}`);
        if (room.phase !== "gabelung" && field?.kind === "night") {
          sawNight = true;
        }
        if (
          room.phase !== "gabelung" &&
          field?.doubled &&
          field.kind === "normal" &&
          field.coinDelta > 0
        ) {
          doubledGain = (room.coins[current!.id] ?? 0) - coinsBefore;
        }
        continue;
      }
      if (room.phase === "feld") {
        const current = room.players[room.turnIndex];
        const field = room.lastField;
        if (field?.kind === "night") sawNight = true;
        if (
          field?.doubled &&
          field.kind === "normal" &&
          field.coinDelta > 0 &&
          doubledGain === null
        ) {
          events.push(`  !! ${field.name} ${field.reward}`);
        }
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
        expect(finale).not.toBeNull();
        if (finale?.status !== "lauf") break;
        const playerId = finale.order[finale.turnIndex];
        if (!manualFinaleHit) {
          room = tapFamiliePartyFinale(
            room,
            playerId,
            Math.round((finale.windowStart + finale.windowEnd) / 2),
          );
          manualFinaleHit = true;
        } else {
          now = finale.turnEndsAt + 1;
          room = advanceFamilieParty(room, now);
        }
        continue;
      }
      break;
    }

    expect(guard, events.join("\n")).toBeLessThan(80);
    expect(room.phase).toBe("ergebnis");
    expect(room.finale?.status).toBe("ergebnis");
    expect(room.finale?.attempts.some((attempt) => !attempt.auto && attempt.hit)).toBe(true);
    expect(room.winnerIds.length).toBeGreaterThan(0);
    expect(room.finale?.result?.rows).toHaveLength(2);

    // Alle fünf Viertel wurden auf den Bewegungswegen durchlaufen.
    expect([...quarters].sort()).toEqual(
      ["boeckingen", "heilbronn", "horkheim", "neckarsulm-mitte", "neckarsulm-sued"].sort(),
    );
    expect(junctions).toBeGreaterThanOrEqual(2);
    expect(sawNight, events.join("\n")).toBe(true);
    expect(doubledGain, events.join("\n")).toBe(6);
    expect(bought).toBe(true);
    expect(buyerId).not.toBeNull();
    expect(room.inventory[buyerId!]).toContain("fahrkarte");
    expect(room.minigameHistory?.length ?? 0).toBeGreaterThanOrEqual(3);
    expect(room.positions[nico.id]).toBe("local-schleuse-horkheim");
    expect(room.positions[selina.id]).toBe("local-schleuse-horkheim");
  });
});
