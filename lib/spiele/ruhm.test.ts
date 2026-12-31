import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, Record<string, unknown>>());

vi.mock("@/lib/db", () => ({
  prisma: {
    honor: {
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: {
          personId_figure_kind_title: { personId: string; figure: string; kind: string; title: string };
        };
        create: Record<string, unknown>;
        update: Record<string, unknown>;
      }) => {
        const key = Object.values(where.personId_figure_kind_title).join("|");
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
  },
}));

import type { ChronikEintrag } from "./chronik";
import {
  FIGUREN,
  ladeRuhmesregal,
  ruhmAusChronik,
  settleRuhm,
  writeRuhm,
} from "./ruhm";

beforeEach(() => {
  store.clear();
});

const AT = new Date("2026-12-29T19:00:00+01:00");

function eintrag(
  game: ChronikEintrag["game"],
  participants: ChronikEintrag["participants"],
  summary: Record<string, unknown>,
): ChronikEintrag {
  return {
    game,
    ref: `${game}:1:1`,
    playedAt: AT,
    durationSec: 60,
    winnerName: null,
    result: null,
    participants,
    summary,
  };
}

const nico = { personId: "nico", name: "Nico", score: 10, rolle: null };
const selina = { personId: "selina", name: "Selina", score: 8, rolle: null };
const lukas = { personId: "lukas", name: "Lukas", score: 6, rolle: "Saboteur" };

describe("Ruhmesregal: Figuren", () => {
  it("führt die sechs Figuren in fester Reihenfolge", () => {
    expect(FIGUREN.map((figur) => figur.name)).toEqual([
      "Wettmeister",
      "Kleine Flamme",
      "Talerhüter",
      "Mondwächter",
      "Schlüsselwart",
      "Chronistin",
    ]);
  });

  it("folgt der Welt aus plans/hausboard-welt.md", () => {
    const sinn = Object.fromEntries(FIGUREN.map((figur) => [figur.id, figur.sinn]));
    expect(sinn.wettmeister).toContain("FamilieParty");
    expect(sinn["kleine-flamme"]).toContain("Activity");
    expect(sinn.talerhueter).toContain("Schwarzmarkt");
    expect(sinn.mondwaechter).toContain("Nullstunde");
    expect(sinn.schluesselwart).toContain("Kopfgeld");
    expect(sinn.chronistin).toContain("Ruhm");
  });
});

describe("Ruhmesregal: Einträge aus der Chronik", () => {
  it("FamilieParty: Sieg, Auszeichnungen und Chronistin je Person", () => {
    const ruhm = ruhmAusChronik(
      eintrag("familieparty", [nico, selina], {
        winnerIds: ["nico"],
        awards: [
          { id: "taler", title: "Meiste Taler", winners: ["nico"] },
          { id: "duelle", title: "Meiste Duelle gewonnen", winners: ["selina"] },
          { id: "comeback", title: "Bester Comeback", winners: ["g:gast1"] },
        ],
        rounds: 8,
      }),
    );
    const nicoRuhm = ruhm.filter((entry) => entry.personId === "nico").map((e) => `${e.figure}:${e.kind}:${e.title}`);
    const selinaRuhm = ruhm
      .filter((entry) => entry.personId === "selina")
      .map((e) => `${e.figure}:${e.kind}:${e.title}`);
    expect(nicoRuhm).toEqual([
      "chronistin:title:Chronistin",
      "wettmeister:title:Partiesieger",
      "wettmeister:award:Meiste Taler",
    ]);
    expect(selinaRuhm).toEqual([
      "chronistin:title:Chronistin",
      "wettmeister:award:Meiste Duelle gewonnen",
    ]);
    // Der Gast-Sieger einer Auszeichnung bekommt nichts.
    expect(ruhm.some((entry) => entry.personId.includes("gast"))).toBe(false);
    expect(ruhm.some((entry) => entry.title === "Bester Comeback")).toBe(false);
  });

  it("Activity: Sieg gehört zur Kleinen Flamme", () => {
    const ruhm = ruhmAusChronik(eintrag("activity", [nico, selina], { winnerIds: ["nico"] }));
    expect(ruhm.map((e) => `${e.personId}:${e.figure}:${e.kind}:${e.title}`)).toEqual([
      "nico:chronistin:title:Chronistin",
      "selina:chronistin:title:Chronistin",
      "nico:kleine-flamme:title:Activity-Sieg",
    ]);
  });

  it("Kopfgeld: Sieg, MVP-Auszeichnungen und erfüllte Missionen", () => {
    const ruhm = ruhmAusChronik(
      eintrag("kopfgeld", [nico], {
        winnerIds: ["nico"],
        mvp: { kopfgeldjaeger: "nico", saboteur: "g:gast1", glueckskind: "nico" },
        missionen: [
          { personId: "nico", missionId: "M1", erfuellt: true },
          { personId: "lukas", missionId: "M2", erfuellt: true },
        ],
      }),
    );
    expect(ruhm.map((e) => `${e.personId}:${e.figure}:${e.kind}:${e.title}`)).toEqual([
      "nico:chronistin:title:Chronistin",
      "nico:schluesselwart:title:Kopfgeld-Sieger",
      "nico:schluesselwart:award:Kopfgeldjäger",
      "nico:schluesselwart:award:Glückskind",
      "nico:schluesselwart:mission:Mission erfüllt",
    ]);
  });

  it("Nullstunde: Runde an den Mondwächter, Auftrag als Mission", () => {
    const ruhm = ruhmAusChronik(
      eintrag("nullstunde", [nico, lukas], {
        winnerIds: ["lukas"],
        auftraege: [
          { personId: "lukas", auftragId: "BRANDSTIFTER", titel: "Zwei Sicherungen sollen durchbrennen.", erfuellt: true },
          { personId: "nico", auftragId: "FALSCHE_HAND", titel: "Gib selbst eine falsche Ziffer ein.", erfuellt: false },
          { personId: "g:gast1", auftragId: "BRANDSTIFTER", titel: "Gastauftrag", erfuellt: true },
        ],
      }),
    );
    expect(ruhm.map((e) => `${e.personId}:${e.figure}:${e.kind}:${e.title}`)).toEqual([
      "nico:chronistin:title:Chronistin",
      "lukas:chronistin:title:Chronistin",
      "lukas:mondwaechter:title:Runde gewonnen",
      "lukas:mondwaechter:mission:Zwei Sicherungen sollen durchbrennen.",
    ]);
  });

  it("Schwarzmarkt: Sieg und Auszeichnungen, Gäste nie", () => {
    const ruhm = ruhmAusChronik(
      eintrag("schwarzmarkt", [nico, selina], {
        winnerIds: ["nico"],
        awards: [
          { id: "ZOCKER", titel: "Der Zocker", winner: "nico" },
          { id: "WITWENMACHERIN", titel: "Die Witwenmacherin", winner: "selina" },
          { id: "EISKALTER", titel: "Der Eiskalte", winner: null },
        ],
      }),
    );
    expect(ruhm.map((e) => `${e.personId}:${e.figure}:${e.kind}:${e.title}`)).toEqual([
      "nico:chronistin:title:Chronistin",
      "selina:chronistin:title:Chronistin",
      "nico:talerhueter:title:Schwarzmarkt-Sieger",
      "nico:talerhueter:award:Der Zocker",
      "selina:talerhueter:award:Die Witwenmacherin",
    ]);
  });
});

describe("Ruhmesregal: Ablage", () => {
  it("zählt Wiederholungen und merkt sich das letzte Datum", async () => {
    const ruhm = { personId: "nico", personName: "Nico", figure: "wettmeister" as const, kind: "title" as const, title: "Partiesieger", game: "familieparty" as const };
    await writeRuhm(ruhm, AT);
    const spaeter = new Date("2026-12-31T20:00:00+01:00");
    await writeRuhm(ruhm, spaeter);
    const row = store.get("nico|wettmeister|title|Partiesieger");
    expect(row?.count).toBe(2);
    expect((row?.firstAt as Date).toISOString()).toBe(AT.toISOString());
    expect((row?.lastAt as Date).toISOString()).toBe(spaeter.toISOString());
  });

  it("übergibt den Ruhm einer beendeten Partie und nichts aus unbekannten Spielen", async () => {
    await settleRuhm(eintrag("activity", [nico], { winnerIds: ["nico"] }));
    expect(store.size).toBe(2);
    await settleRuhm(null);
    expect(store.size).toBe(2);
  });

  it("liest das Regal in der Reihenfolge der Figuren", async () => {
    await settleRuhm(eintrag("activity", [nico], { winnerIds: ["nico"] }));
    await writeRuhm(
      { personId: "nico", personName: "Nico", figure: "wettmeister", kind: "title", title: "Partiesieger", game: "familieparty" },
      AT,
    );
    const regal = await ladeRuhmesregal();
    expect(regal.map((row) => row.figure)).toEqual(["wettmeister", "kleine-flamme", "chronistin"]);
    expect(regal[0].title).toBe("Partiesieger");
    expect(regal[1].title).toBe("Activity-Sieg");
  });
});
