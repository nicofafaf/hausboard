import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, Record<string, unknown>>());
const personen = vi.hoisted(() => [] as Array<{ id: string; name: string }>);

vi.mock("@/lib/db", () => ({
  prisma: {
    albumCard: {
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { personId_cardId: { personId: string; cardId: string } };
        create: Record<string, unknown>;
        update: Record<string, unknown>;
      }) => {
        const key = `${where.personId_cardId.personId}|${where.personId_cardId.cardId}`;
        const current = store.get(key);
        if (!current) {
          const row = { id: key, ...create };
          store.set(key, row);
          return row;
        }
        const increment = (update.count as { increment?: number } | undefined)?.increment ?? 0;
        const row = { ...current, ...update, count: (current.count as number) + increment };
        store.set(key, row);
        return row;
      },
      findMany: async () => [...store.values()],
    },
    person: {
      findMany: async () => personen,
    },
  },
}));

import type { ChronikEintrag } from "./chronik";
import { chronikAusFamilieParty } from "./chronik";
import {
  ALBUM_GROESSE,
  ALBUM_KARTEN,
  albumAusChronik,
  ladeAlbum,
  settleAlbum,
  writeAlbumKarte,
} from "./album";
import type { FamiliePartyRoom } from "@/lib/games/types";

beforeEach(() => {
  store.clear();
  personen.length = 0;
});

const AT = new Date("2026-12-29T19:00:00+01:00");
const K1 = "karte-01-hafen-blitz";
const K2 = "karte-02-zahlenjagd-campus";
const K30 = "karte-30-wartberg-gipfelduell";

function eintrag(summary: Record<string, unknown>): ChronikEintrag {
  return {
    game: "familieparty",
    ref: "familieparty:1234:1",
    playedAt: AT,
    durationSec: 60,
    winnerName: "Nico",
    result: "Partie beendet",
    participants: [
      { personId: "nico", name: "Nico", score: 10, rolle: null },
      { personId: "selina", name: "Selina", score: 8, rolle: null },
    ],
    summary,
  };
}

describe("Album: Katalog der 30 Karten (F2)", () => {
  it("führt die 30 Katalogkarten von 1 bis 30 in fester Reihenfolge", () => {
    expect(ALBUM_GROESSE).toBe(30);
    expect(ALBUM_KARTEN).toHaveLength(30);
    expect(ALBUM_KARTEN.map((karte) => karte.nummer)).toEqual(
      Array.from({ length: 30 }, (_, index) => index + 1),
    );
    expect(new Set(ALBUM_KARTEN.map((karte) => karte.id)).size).toBe(30);
    expect(ALBUM_KARTEN[0]).toMatchObject({ id: K1, nummer: 1, name: "Hafen-Blitz" });
    expect(ALBUM_KARTEN[29]).toMatchObject({ id: K30, nummer: 30 });
  });

  it("sammelt nur Katalogkarten, nur Haushaltspersonen, die sie gespielt haben", () => {
    const karten = albumAusChronik(
      eintrag({
        album: [
          { gameId: K1, playerIds: ["p:nico", "g:gast1", "p:lukas"] },
          { gameId: "glockentakt", playerIds: ["p:nico", "p:selina"] },
          { gameId: K2, playerIds: ["p:selina"] },
          { gameId: K2, playerIds: ["p:selina"] },
        ],
      }),
    );
    expect(karten).toEqual([
      { cardId: K1, personId: "nico", personName: "Nico" },
      { cardId: K2, personId: "selina", personName: "Selina" },
    ]);
  });

  it("andere Spiele und leere Einträge tragen nichts ins Album", () => {
    expect(albumAusChronik({ ...eintrag({ album: [{ gameId: K1, playerIds: ["p:nico"] }] }), game: "activity" })).toEqual([]);
    expect(albumAusChronik(eintrag({}))).toEqual([]);
    expect(albumAusChronik({ ...eintrag({}), summary: null })).toEqual([]);
  });

  it("die Chronik trägt die gespielten Karten mit ihren Spielerinnen und Spielern", () => {
    const raum = {
      game: "familieparty",
      code: "1234",
      createdAt: AT.getTime() - 60_000,
      updatedAt: AT.getTime(),
      finished: true,
      round: 3,
      totalRounds: 3,
      players: [
        { id: "p:nico", name: "Nico", guest: false },
        { id: "p:selina", name: "Selina", guest: false },
        { id: "g:gast1", name: "Gast", guest: true },
      ],
      coins: { "p:nico": 5, "p:selina": 3 },
      awards: [],
      winnerIds: ["p:nico"],
      minigameAlbum: [
        { round: 1, gameId: K1, title: "Hafen-Blitz", winnerIds: ["p:nico"], winnerNames: ["Nico"], playerIds: ["p:nico", "p:selina", "g:gast1"] },
        { round: 2, gameId: K2, title: "Zahlenjagd am Campus", winnerIds: [], winnerNames: [] },
      ],
    } as unknown as FamiliePartyRoom;
    const chronik = chronikAusFamilieParty(raum);
    expect(chronik?.summary?.album).toEqual([
      { gameId: K1, playerIds: ["p:nico", "p:selina", "g:gast1"] },
      { gameId: K2, playerIds: [] },
    ]);
  });
});

describe("Album: Ablage (F2)", () => {
  it("zählt Wiederholungen und merkt sich den ersten Fund", async () => {
    const eintragKarte = { cardId: K1, personId: "nico", personName: "Nico" };
    await writeAlbumKarte(eintragKarte, AT);
    const spaeter = new Date("2026-12-31T20:00:00+01:00");
    await writeAlbumKarte(eintragKarte, spaeter);
    const row = store.get(`nico|${K1}`);
    expect(row?.count).toBe(2);
    expect((row?.firstAt as Date).toISOString()).toBe(AT.toISOString());
    expect((row?.lastAt as Date).toISOString()).toBe(spaeter.toISOString());
    // Eine Karte je Person und Katalogkarte.
    expect(store.size).toBe(1);
  });

  it("übergibt das Album einer Partie und bleibt bei Fehlern ruhig", async () => {
    await settleAlbum(
      eintrag({ album: [{ gameId: K1, playerIds: ["p:nico", "g:gast1"] }, { gameId: K2, playerIds: ["p:selina"] }] }),
    );
    expect([...store.keys()].sort()).toEqual([`nico|${K1}`, `selina|${K2}`].sort());
    const vorher = store.size;
    await settleAlbum(null);
    await settleAlbum(eintrag({ album: [{ gameId: "kein-katalog", playerIds: ["p:nico"] }] }));
    expect(store.size).toBe(vorher);
  });

  it("liest je Person die Karten in Katalog-Reihenfolge, auch mit null Karten", async () => {
    personen.push({ id: "lukas", name: "Lukas" }, { id: "nico", name: "Nico" }, { id: "selina", name: "Selina" });
    await writeAlbumKarte({ cardId: K30, personId: "nico", personName: "Nico" }, AT);
    await writeAlbumKarte({ cardId: K1, personId: "nico", personName: "Nico" }, AT);
    await writeAlbumKarte({ cardId: "kein-katalog", personId: "nico", personName: "Nico" }, AT);
    await writeAlbumKarte({ cardId: K2, personId: "selina", personName: "Selina" }, AT);
    const stand = await ladeAlbum();
    expect(stand.gesamt).toBe(30);
    expect(stand.personen.map((person) => person.personName)).toEqual(["Lukas", "Nico", "Selina"]);
    const nico = stand.personen.find((person) => person.personId === "nico")!;
    expect(nico.karten).toEqual([K1, K30]);
    expect(nico.anzahl).toBe(2);
    expect(stand.personen.find((person) => person.personId === "lukas")).toMatchObject({ karten: [], anzahl: 0 });
    expect(stand.personen.find((person) => person.personId === "selina")).toMatchObject({ karten: [K2], anzahl: 1 });
  });
});
