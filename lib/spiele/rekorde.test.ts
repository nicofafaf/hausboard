import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, Record<string, unknown>>());
const keyOf = (key: { game: string; metric: string; personId: string }) =>
  `${key.game}:${key.metric}:${key.personId}`;

vi.mock("@/lib/db", () => ({
  prisma: {
    gameRecord: {
      findUnique: async ({
        where,
      }: {
        where: { game_metric_personId: { game: string; metric: string; personId: string } };
      }) => store.get(keyOf(where.game_metric_personId)) ?? null,
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { game_metric_personId: { game: string; metric: string; personId: string } };
        create: Record<string, unknown>;
        update: Record<string, unknown>;
      }) => {
        const key = keyOf(where.game_metric_personId);
        const current = store.get(key);
        const row = current ? { ...current, ...update } : { id: key, ...create };
        store.set(key, row);
        return row;
      },
      findMany: async () => [...store.values()],
    },
  },
}));

import { resetFamilyPartyRecords, writeFamilyPartyRecords } from "@/lib/familieparty/records";
import type { FamilyMinigameEvaluation } from "@/lib/familieparty/minigames/types";
import type { ChronikEintrag } from "./chronik";
import {
  ACTIVITY_REKORD_METRIC,
  istBesser,
  ladeRekordbuch,
  recordEingabe,
  rekordMetricName,
  rekordeAusActivity,
  rekordeAusFamilieParty,
  settleRekorde,
} from "./rekorde";

beforeEach(() => {
  store.clear();
  resetFamilyPartyRecords();
});

const PARTY_ID = "1234:1000";

function partyEvaluation(entries: Array<{ id: string; name: string; value: number }>): FamilyMinigameEvaluation {
  return {
    rows: entries.map((entry) => ({
      playerId: entry.id,
      name: entry.name,
      score: entry.value,
      label: `${entry.value} Treffer`,
      valid: true,
    })),
    ranking: [],
    awards: {},
    winnerIds: [],
    tiedTop: false,
    solution: "",
    coreValues: Object.fromEntries(
      entries.map((entry) => [
        entry.id,
        { value: entry.value, display: `${entry.value} Treffer`, unit: "Treffer", better: "higher" as const },
      ]),
    ),
  };
}

const AT = new Date("2026-12-29T19:00:00+01:00");

function activityEintrag(participants: ChronikEintrag["participants"]): ChronikEintrag {
  return {
    game: "activity",
    ref: "activity:5555:2000",
    playedAt: AT,
    durationSec: 60,
    winnerName: "Nico",
    result: "Brettrunde beendet",
    participants,
    summary: null,
  };
}

describe("Rekordbuch: Regeln", () => {
  it("kennt die Richtung: höher oder niedriger ist besser", () => {
    expect(istBesser(130, 100, "higher")).toBe(true);
    expect(istBesser(90, 100, "higher")).toBe(false);
    expect(istBesser(90, 100, "lower")).toBe(true);
    expect(istBesser(110, 100, "lower")).toBe(false);
  });

  it("nennt Kernwerte lesbar", () => {
    expect(rekordMetricName(ACTIVITY_REKORD_METRIC)).toBe("Activity · Brettrunde");
    expect(rekordMetricName("familieparty:glockentakt")).toContain("FamilieParty ·");
    expect(rekordMetricName("unbekannt")).toBe("unbekannt");
  });
});

describe("Rekordbuch: Werte aus der Partie", () => {
  it("nimmt aus FamilieParty nur Haushaltspersonen, nie Gäste", () => {
    writeFamilyPartyRecords({
      gameId: "glockentakt",
      partyId: PARTY_ID,
      at: AT.getTime(),
      evaluation: partyEvaluation([
        { id: "p:nico", name: "Nico", value: 12 },
        { id: "p:selina", name: "Selina", value: 9 },
        { id: "g:gast1", name: "Gast", value: 40 },
      ]),
    });
    const eingaben = rekordeAusFamilieParty(PARTY_ID, "familieparty:1234:1000");
    expect(eingaben.map((entry) => entry.personId).sort()).toEqual(["nico", "selina"]);
    expect(eingaben.every((entry) => entry.game === "familieparty")).toBe(true);
    expect(eingaben.every((entry) => entry.ref === "familieparty:1234:1000")).toBe(true);
    expect(eingaben.every((entry) => entry.metric === "familieparty:glockentakt")).toBe(true);
    expect(JSON.stringify(eingaben)).not.toContain("Gast");
  });

  it("übernimmt aus Activity nur Personenwerte der Brettrunde", () => {
    const eingaben = rekordeAusActivity(
      activityEintrag([
        { personId: "nico", name: "Nico", score: 7, rolle: null },
        { personId: "selina", name: "Selina", score: 0, rolle: null },
        { personId: "lukas", name: "Lukas", score: 12, rolle: "Morgenrot" },
      ]),
    );
    expect(eingaben).toEqual([
      {
        game: "activity",
        metric: ACTIVITY_REKORD_METRIC,
        personId: "nico",
        personName: "Nico",
        value: 7,
        unit: "Punkte",
        better: "higher",
        achievedAt: AT,
        ref: "activity:5555:2000",
      },
    ]);
  });
});

describe("Rekordbuch: Ablage", () => {
  const base = {
    game: "activity" as const,
    metric: ACTIVITY_REKORD_METRIC,
    personId: "nico",
    personName: "Nico",
    unit: "Punkte",
    better: "higher" as const,
    ref: "activity:1",
  };

  it("schreibt den ersten Wert und nur einen besseren mit neuem Datum", async () => {
    const first = await recordEingabe({ ...base, value: 100, achievedAt: AT });
    expect(first.improved).toBe(true);

    const worse = await recordEingabe({
      ...base,
      value: 90,
      achievedAt: new Date("2026-12-30T19:00:00+01:00"),
    });
    expect(worse.improved).toBe(false);

    const better = await recordEingabe({
      ...base,
      value: 130,
      achievedAt: new Date("2026-12-31T19:00:00+01:00"),
    });
    expect(better.improved).toBe(true);
    const row = store.get(`activity:${ACTIVITY_REKORD_METRIC}:nico`);
    expect(row?.value).toBe(130);
    expect((row?.achievedAt as Date).toISOString()).toBe("2026-12-31T18:00:00.000Z");
  });

  it("hält bei niedriger-besser-Werten den kleineren Wert", async () => {
    const lower = { ...base, metric: "familieparty:test", better: "lower" as const };
    await recordEingabe({ ...lower, value: 20, achievedAt: AT });
    expect((await recordEingabe({ ...lower, value: 25, achievedAt: AT })).improved).toBe(false);
    expect((await recordEingabe({ ...lower, value: 15, achievedAt: AT })).improved).toBe(true);
    expect(store.get(`activity:familieparty:test:nico`)?.value).toBe(15);
  });

  it("übergibt die Rekorde einer beendeten Partie und nichts aus anderen Spielen", async () => {
    writeFamilyPartyRecords({
      gameId: "glockentakt",
      partyId: PARTY_ID,
      at: AT.getTime(),
      evaluation: partyEvaluation([{ id: "p:nico", name: "Nico", value: 12 }]),
    });
    await settleRekorde({
      game: "familieparty",
      ref: `familieparty:${PARTY_ID}`,
      playedAt: AT,
      durationSec: 60,
      winnerName: "Nico",
      result: "Partie beendet",
      participants: [],
      summary: null,
    });
    expect(store.has("familieparty:familieparty:glockentakt:nico")).toBe(true);

    await settleRekorde({
      game: "kopfgeld",
      ref: "kopfgeld:2222:3000",
      playedAt: AT,
      durationSec: 60,
      winnerName: "Nico",
      result: "Finale beendet",
      participants: [{ personId: "nico", name: "Nico", score: 15, rolle: "Platz 1" }],
      summary: null,
    });
    expect(store.size).toBe(1);
  });

  it("liest das Rekordbuch sortiert nach Kernwert und Bestwert", async () => {
    await recordEingabe({ ...base, value: 7, achievedAt: AT });
    await recordEingabe({ ...base, personId: "selina", personName: "Selina", value: 12, achievedAt: AT });
    await recordEingabe({
      ...base,
      game: "familieparty",
      metric: "familieparty:glockentakt",
      value: 9,
      unit: "Treffer",
      achievedAt: AT,
    });
    const buch = await ladeRekordbuch();
    expect(buch.map((row) => row.personName)).toEqual(["Selina", "Nico", "Nico"]);
    expect(buch[0].metricName).toBe("Activity · Brettrunde");
    expect(buch[0].value).toBe(12);
    expect(buch[1].value).toBe(7);
    expect(buch[2].metricName).toContain("FamilieParty ·");
  });
});
