import { beforeEach, describe, expect, it, vi } from "vitest";

const rows = vi.hoisted(() => new Map<string, Record<string, unknown>>());

vi.mock("@/lib/db", () => ({
  prisma: {
    gameChronicle: {
      upsert: async ({
        where,
        create,
      }: {
        where: { ref: string };
        create: Record<string, unknown>;
      }) => {
        if (rows.has(where.ref)) return rows.get(where.ref);
        const row = { id: where.ref, ...create, createdAt: new Date() };
        rows.set(where.ref, row);
        return row;
      },
      findFirst: async () => {
        const all = [...rows.values()].sort(
          (a, b) => (b.playedAt as Date).getTime() - (a.playedAt as Date).getTime(),
        );
        return all[0] ?? null;
      },
      findMany: async ({ where }: { where?: { playedAt?: { gte?: Date; lte?: Date } } }) => {
        const gte = where?.playedAt?.gte?.getTime() ?? -Infinity;
        const lte = where?.playedAt?.lte?.getTime() ?? Infinity;
        return [...rows.values()]
          .filter((row) => {
            const at = (row.playedAt as Date).getTime();
            return at >= gte && at <= lte;
          })
          .sort((a, b) => (a.playedAt as Date).getTime() - (b.playedAt as Date).getTime());
      },
    },
  },
}));

import type { ActivityRoom } from "@/lib/activity/engine";
import type { FamiliePartyRoom } from "@/lib/games/types";
import type { KopfgeldRaum } from "@/lib/kopfgeld/types";
import type { NullstundeRaum } from "@/lib/nullstunde/types";
import type { SmRaum } from "@/lib/schwarzmarkt/types";
import {
  chronikAusActivity,
  chronikAusFamilieParty,
  chronikAusKopfgeld,
  chronikAusNullstunde,
  chronikAusSchwarzmarkt,
  chronikAusZeile,
  chronikTagKurz,
  dauerSek,
  haushaltPerson,
  loadChronikZwischen,
  loadLetzteChronik,
  resetChronikSettledForTests,
  saveChronik,
} from "./chronik";

beforeEach(() => {
  rows.clear();
  resetChronikSettledForTests();
});

function partyRoom(overrides: Record<string, unknown> = {}): FamiliePartyRoom {
  return {
    code: "1234",
    createdAt: 1_000,
    updatedAt: 61_000,
    finished: true,
    round: 8,
    totalRounds: 8,
    winnerIds: ["p:nico"],
    players: [
      { id: "p:nico", name: "Nico", guest: false },
      { id: "p:selina", name: "Selina", guest: false },
      { id: "g:gast1", name: "Gast", guest: true },
    ],
    coins: { "p:nico": 12, "p:selina": 9, "g:gast1": 30 },
    finale: { result: { winnerIds: ["p:nico"], winnerNames: ["Nico"] } },
    awards: [
      { id: "taler", title: "Meiste Taler", winnerIds: ["p:nico", "g:gast1"] },
      { id: "duelle", title: "Meiste Duelle gewonnen", winnerIds: ["g:gast1"] },
    ],
    ...overrides,
  } as unknown as FamiliePartyRoom;
}

function activityRoom(overrides: Record<string, unknown> = {}): ActivityRoom {
  return {
    code: "5555",
    createdAt: 2_000,
    updatedAt: 62_000,
    phase: "ergebnis",
    finished: true,
    closed: false,
    modus: "brett",
    party: false,
    winnerPlayerId: "p:nico",
    winnerIds: [],
    teams: [],
    players: [
      { id: "p:nico", name: "Nico", guest: false, teamId: null, punkte: 7 },
      { id: "g:gast1", name: "Gast", guest: true, teamId: null, punkte: 9 },
    ],
    ...overrides,
  } as unknown as ActivityRoom;
}

function kopfgeldRoom(overrides: Record<string, unknown> = {}): KopfgeldRaum {
  return {
    code: "2222",
    createdAt: 3_000,
    updatedAt: 93_000,
    status: "FINAL",
    spieler: [
      { id: "p:nico", name: "Nico", istGast: false },
      { id: "g:gast1", name: "Gast", istGast: true },
    ],
    finale: {
      ausgeloestDurch: "ZEIT",
      podium: ["g:gast1", "p:nico"],
      zeilen: [
        { spielerId: "g:gast1", platz: 1, endstand: 20, missionId: "M1", missionErfuellt: true },
        { spielerId: "p:nico", platz: 2, endstand: 15, missionId: "M2", missionErfuellt: false },
      ],
      mvp: { kopfgeldjaegerId: "p:nico", saboteurId: "g:gast1", glueckskindId: "p:nico" },
    },
    ...overrides,
  } as unknown as KopfgeldRaum;
}

function nullstundeRoom(overrides: Record<string, unknown> = {}): NullstundeRaum {
  return {
    code: "4444",
    createdAt: 4_000,
    updatedAt: 94_000,
    status: "ENDE",
    spieler: [
      { id: "p:nico", name: "Nico", istGast: false },
      { id: "g:gast1", name: "Gast", istGast: true },
      { id: "p:lukas", name: "Lukas", istGast: false },
    ],
    protokoll: {
      ausgang: "SABOTEUR_SIEG",
      grund: "TRESOR_GESCHLOSSEN",
      rollen: [
        { spielerId: "p:nico", rolle: "LOYALIST", auftragId: null, auftragErfuellt: null },
        { spielerId: "g:gast1", rolle: "SABOTEUR", auftragId: "BRANDSTIFTER", auftragErfuellt: true },
        { spielerId: "p:lukas", rolle: "SABOTEUR", auftragId: "FALSCHE_HAND", auftragErfuellt: false },
      ],
    },
    ...overrides,
  } as unknown as NullstundeRaum;
}

function schwarzmarktRoom(overrides: Record<string, unknown> = {}): SmRaum {
  return {
    code: "3333",
    createdAt: 5_000,
    updatedAt: 125_000,
    status: "ENDE",
    spieler: [
      { id: "p:nico", name: "Nico", istGast: false },
      { id: "g:gast1", name: "Gast", istGast: true },
    ],
    spielEnde: {
      gewinnerId: "p:nico",
      gewinnerName: "Nico",
      grund: "LETZTER",
      rangliste: [
        { platz: 1, spielerId: "p:nico", name: "Nico", geld: 9_000, leben: 2, ausgeschieden: false, istGewinner: true },
        { platz: 2, spielerId: "g:gast1", name: "Gast", geld: 0, leben: 0, ausgeschieden: true, istGewinner: false },
      ],
      awards: [
        { id: "ZOCKER", titel: "Der Zocker", spielerId: "p:nico", name: "Nico", wert: 500, text: "500 € gesetzt" },
        { id: "EISKALTER", titel: "Der Eiskalte", spielerId: "g:gast1", name: "Gast", wert: 2, text: "2× angenommen" },
      ],
    },
    ...overrides,
  } as unknown as SmRaum;
}

describe("Spiel-Chronik: Regeln", () => {
  it("nimmt nur Haushaltspersonen, nie Gäste", () => {
    expect(haushaltPerson("p:nico")).toBe("nico");
    expect(haushaltPerson("g:abc")).toBeNull();
    expect(haushaltPerson("p:nico", true)).toBeNull();
  });

  it("rechnet die Dauer in Sekunden, nie negativ", () => {
    expect(dauerSek(1_000, 61_000)).toBe(60);
    expect(dauerSek(61_000, 1_000)).toBe(0);
    expect(dauerSek(null, 1_000)).toBe(0);
  });
});

describe("FamilieParty", () => {
  it("speichert Ergebnis, Teilnehmer, Zeitpunkt, Dauer und Sieger", () => {
    const eintrag = chronikAusFamilieParty(partyRoom());
    expect(eintrag).not.toBeNull();
    expect(eintrag).toMatchObject({
      game: "familieparty",
      ref: "familieparty:1234:1000",
      durationSec: 60,
      winnerName: "Nico",
      result: "Partie beendet",
    });
    expect(eintrag?.participants.map((p) => p.name)).toEqual(["Nico", "Selina"]);
    expect(eintrag?.participants.some((p) => p.personId.includes("gast"))).toBe(false);
    expect(JSON.stringify(eintrag)).not.toContain("Gast");
    const awards = (eintrag?.summary?.awards ?? []) as Array<{ id: string; winners: string[] }>;
    expect(awards).toEqual([
      { id: "taler", title: "Meiste Taler", winners: ["nico"] },
      { id: "duelle", title: "Meiste Duelle gewonnen", winners: [] },
    ]);
  });

  it("schreibt nichts, solange die Partie läuft", () => {
    expect(chronikAusFamilieParty(partyRoom({ finished: false }))).toBeNull();
  });
});

describe("Activity", () => {
  it("speichert Brettrunde mit Siegerperson und Dauer", () => {
    const eintrag = chronikAusActivity(activityRoom());
    expect(eintrag).toMatchObject({
      game: "activity",
      ref: "activity:5555:2000",
      durationSec: 60,
      winnerName: "Nico",
      result: "Brettrunde beendet",
    });
    expect(eintrag?.participants).toEqual([
      { personId: "nico", name: "Nico", score: 7, rolle: null },
    ]);
  });

  it("nennt einen Gast nie als Sieger", () => {
    const eintrag = chronikAusActivity(activityRoom({ winnerPlayerId: "g:gast1" }));
    expect(eintrag?.winnerName).toBe("Unentschieden");
    expect(JSON.stringify(eintrag)).not.toContain("Gast");
  });

  it("speichert Teamrunden mit Teamnamen und Teamwert", () => {
    const eintrag = chronikAusActivity(
      activityRoom({
        party: true,
        winnerPlayerId: null,
        winnerIds: ["team-a"],
        teams: [
          { id: "team-a", name: "Morgenrot", score: 12 },
          { id: "team-b", name: "Abendrot", score: 8 },
        ],
        players: [
          { id: "p:nico", name: "Nico", guest: false, teamId: "team-a", punkte: 0 },
          { id: "p:lukas", name: "Lukas", guest: false, teamId: "team-b", punkte: 0 },
        ],
      }),
    );
    expect(eintrag?.winnerName).toBe("Morgenrot");
    expect(eintrag?.result).toBe("Teamrunde beendet");
    expect(eintrag?.participants).toEqual([
      { personId: "nico", name: "Nico", score: 12, rolle: "Morgenrot" },
      { personId: "lukas", name: "Lukas", score: 8, rolle: "Abendrot" },
    ]);
  });

  it("schreibt nichts in Lobby oder laufender Runde", () => {
    expect(chronikAusActivity(activityRoom({ finished: false, phase: "spiel" }))).toBeNull();
    expect(chronikAusActivity(activityRoom({ finished: false, phase: "lobby" }))).toBeNull();
  });
});

describe("Kopfgeld", () => {
  it("speichert Finale, Platzierungen und MVP ohne Gäste", () => {
    const eintrag = chronikAusKopfgeld(kopfgeldRoom());
    expect(eintrag).toMatchObject({
      game: "kopfgeld",
      ref: "kopfgeld:2222:3000",
      durationSec: 90,
      result: "Finale beendet",
    });
    // Sieger ist ein Gast: kein Name, kein Gast in den Teilnehmern.
    expect(eintrag?.winnerName).toBe("Unentschieden");
    expect(eintrag?.participants).toEqual([
      { personId: "nico", name: "Nico", score: 15, rolle: "Platz 2" },
    ]);
    expect(eintrag?.summary?.mvp).toEqual({
      kopfgeldjaeger: "nico",
      saboteur: null,
      glueckskind: "nico",
    });
    expect(JSON.stringify(eintrag)).not.toContain("Gast");
  });

  it("schreibt nichts vor dem Finale", () => {
    expect(chronikAusKopfgeld(kopfgeldRoom({ status: "RUNNING" }))).toBeNull();
  });
});

describe("Nullstunde", () => {
  it("speichert Ausgang, Rollen und Aufträge ohne Gäste", () => {
    const eintrag = chronikAusNullstunde(nullstundeRoom());
    expect(eintrag).toMatchObject({
      game: "nullstunde",
      ref: "nullstunde:4444:4000",
      durationSec: 90,
      winnerName: "Saboteure",
      result: "Sieg der Saboteure",
    });
    expect(eintrag?.participants).toEqual([
      { personId: "nico", name: "Nico", score: null, rolle: "Loyalist" },
      { personId: "lukas", name: "Lukas", score: null, rolle: "Saboteur" },
    ]);
    expect(eintrag?.summary?.auftraege).toEqual([
      { personId: "lukas", auftragId: "FALSCHE_HAND", titel: "Gib selbst eine falsche Ziffer ein.", erfuellt: false },
    ]);
    expect(JSON.stringify(eintrag)).not.toContain("Gast");
  });

  it("schreibt nichts vor dem Ende", () => {
    expect(chronikAusNullstunde(nullstundeRoom({ status: "RUNNING" }))).toBeNull();
  });
});

describe("Schwarzmarkt", () => {
  it("speichert Sieger, Rangliste und Auszeichnungen ohne Gäste", () => {
    const eintrag = chronikAusSchwarzmarkt(schwarzmarktRoom());
    expect(eintrag).toMatchObject({
      game: "schwarzmarkt",
      ref: "schwarzmarkt:3333:5000",
      durationSec: 120,
      winnerName: "Nico",
      result: "Spiel beendet",
    });
    expect(eintrag?.participants).toEqual([
      { personId: "nico", name: "Nico", score: 9_000, rolle: "Platz 1" },
    ]);
    expect(eintrag?.summary?.awards).toEqual([
      { id: "ZOCKER", titel: "Der Zocker", winner: "nico" },
      { id: "EISKALTER", titel: "Der Eiskalte", winner: null },
    ]);
    expect(JSON.stringify(eintrag)).not.toContain("Gast");
  });

  it("schreibt nichts vor dem Ende", () => {
    expect(chronikAusSchwarzmarkt(schwarzmarktRoom({ status: "RUNNING" }))).toBeNull();
  });
});

describe("Ablage", () => {
  it("schreibt jeden Eintrag genau einmal", async () => {
    const eintrag = chronikAusFamilieParty(partyRoom())!;
    expect(await saveChronik(eintrag)).toBe(true);
    expect(await saveChronik(eintrag)).toBe(false);
    expect(rows.size).toBe(1);
  });

  it("liest die letzte Partie und die Partien einer Woche", async () => {
    await saveChronik(chronikAusFamilieParty(partyRoom())!);
    await saveChronik(
      chronikAusSchwarzmarkt(
        schwarzmarktRoom({
          createdAt: new Date("2026-12-29T19:00:00+01:00").getTime(),
          updatedAt: new Date("2026-12-29T19:30:00+01:00").getTime(),
        }),
      )!,
    );
    const letzte = await loadLetzteChronik();
    expect(letzte?.game).toBe("schwarzmarkt");
    const woche = await loadChronikZwischen("2026-12-28", "2027-01-03");
    expect(woche.map((e) => e.game)).toEqual(["schwarzmarkt"]);
    const leer = await loadChronikZwischen("2026-12-21", "2026-12-27");
    expect(leer).toEqual([]);
  });

  it("verwirft unbekannte Spiele beim Lesen", () => {
    expect(
      chronikAusZeile({
        ref: "x:1",
        game: "unbekannt",
        playedAt: new Date(),
        durationSec: 1,
        winnerName: null,
        result: null,
        participants: [],
        summary: null,
      }),
    ).toBeNull();
  });

  it("formatiert den Tag kurz in Haushaltszeit", () => {
    expect(chronikTagKurz(new Date("2026-12-29T23:30:00+01:00"))).toBe("29.12.");
  });
});

describe("Siegerkennungen für das Ruhmesregal", () => {
  it("nennt nur Haushaltspersonen als Sieger", () => {
    expect(chronikAusFamilieParty(partyRoom())?.summary?.winnerIds).toEqual(["nico"]);
    expect(chronikAusActivity(activityRoom())?.summary?.winnerIds).toEqual(["nico"]);
    expect(chronikAusActivity(activityRoom({ winnerPlayerId: "g:gast1" }))?.summary?.winnerIds).toEqual([]);
    expect(chronikAusKopfgeld(kopfgeldRoom())?.summary?.winnerIds).toEqual([]);
    expect(chronikAusNullstunde(nullstundeRoom())?.summary?.winnerIds).toEqual(["lukas"]);
    expect(chronikAusSchwarzmarkt(schwarzmarktRoom())?.summary?.winnerIds).toEqual(["nico"]);
  });

  it("zählt Teammitglieder als Sieger einer Teamrunde", () => {
    const eintrag = chronikAusActivity(
      activityRoom({
        party: true,
        winnerPlayerId: null,
        winnerIds: ["team-a"],
        teams: [
          { id: "team-a", name: "Morgenrot", score: 12 },
          { id: "team-b", name: "Abendrot", score: 8 },
        ],
        players: [
          { id: "p:nico", name: "Nico", guest: false, teamId: "team-a", punkte: 0 },
          { id: "g:gast1", name: "Gast", guest: true, teamId: "team-a", punkte: 0 },
          { id: "p:lukas", name: "Lukas", guest: false, teamId: "team-b", punkte: 0 },
        ],
      }),
    );
    expect(eintrag?.summary?.winnerIds).toEqual(["nico"]);
  });
});
