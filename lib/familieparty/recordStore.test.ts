import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, Record<string, unknown>>());

vi.mock("@/lib/db", () => ({
  prisma: {
    soloRecord: {
      findUnique: async ({ where }: { where: { gameId_playerId: { gameId: string; playerId: string } } }) => {
        const key = `${where.gameId_playerId.gameId}:${where.gameId_playerId.playerId}`;
        return store.get(key) ?? null;
      },
      findMany: async ({ where }: { where?: { playerId?: string } } = {}) => {
        const rows = [...store.values()];
        return where?.playerId ? rows.filter((row) => row.playerId === where.playerId) : rows;
      },
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { gameId_playerId: { gameId: string; playerId: string } };
        create: Record<string, unknown>;
        update: Record<string, unknown>;
      }) => {
        const key = `${where.gameId_playerId.gameId}:${where.gameId_playerId.playerId}`;
        const current = store.get(key);
        const row = current
          ? { ...current, ...update, updatedAt: new Date() }
          : { id: key, ...create, at: new Date(), updatedAt: new Date() };
        store.set(key, row);
        return row;
      },
    },
  },
}));

import {
  isBetterRecord,
  persistPartyRecords,
  readFamilyRecords,
  readRecord,
  writeRecord,
} from "./recordStore";
import type { FamilyMinigameEvaluation } from "./minigames/types";

const A = { id: "p:anna", name: "Anna" };
const B = { id: "p:bert", name: "Bert" };

function partyEvaluation(value: number): FamilyMinigameEvaluation {
  return {
    rows: [{ playerId: A.id, name: A.name, score: value, label: `${value} Treffer`, valid: true }],
    ranking: [A.id],
    awards: {},
    winnerIds: [A.id],
    tiedTop: false,
    solution: "",
    coreValues: {
      [A.id]: { value, display: `${value} Treffer`, unit: "Treffer", better: "higher" },
    },
  };
}

describe("Rekord-Persistenz", () => {
  beforeEach(() => store.clear());

  it("kennt die Richtung: höher oder niedriger ist besser", () => {
    expect(isBetterRecord(130, 100, "higher")).toBe(true);
    expect(isBetterRecord(90, 100, "higher")).toBe(false);
    expect(isBetterRecord(90, 100, "lower")).toBe(true);
    expect(isBetterRecord(110, 100, "lower")).toBe(false);
  });

  it("schreibt den ersten Wert und nur einen besseren danach", async () => {
    const first = await writeRecord({
      gameId: "glockentakt",
      playerId: A.id,
      playerName: A.name,
      value: 100,
      unit: "Treffer",
      better: "higher",
    });
    expect(first.improved).toBe(true);
    expect((await readRecord("glockentakt", A.id))?.value).toBe(100);

    const worse = await writeRecord({
      gameId: "glockentakt",
      playerId: A.id,
      playerName: A.name,
      value: 90,
      unit: "Treffer",
      better: "higher",
    });
    expect(worse.improved).toBe(false);
    expect((await readRecord("glockentakt", A.id))?.value).toBe(100);

    const better = await writeRecord({
      gameId: "glockentakt",
      playerId: A.id,
      playerName: A.name,
      value: 130,
      unit: "Treffer",
      better: "higher",
    });
    expect(better.improved).toBe(true);
    expect((await readRecord("glockentakt", A.id))?.value).toBe(130);
  });

  it("schreibt Partie-Rekorde dauerhaft und nur besser", async () => {
    await persistPartyRecords({ gameId: "glockentakt", evaluation: partyEvaluation(100) });
    expect((await readRecord("glockentakt", A.id))?.value).toBe(100);

    await persistPartyRecords({ gameId: "glockentakt", evaluation: partyEvaluation(90) });
    expect((await readRecord("glockentakt", A.id))?.value).toBe(100);

    await persistPartyRecords({ gameId: "glockentakt", evaluation: partyEvaluation(130) });
    expect((await readRecord("glockentakt", A.id))?.value).toBe(130);
  });

  it("lässt eine Übung aus der dauerhaften Ablage", async () => {
    await persistPartyRecords({
      gameId: "glockentakt",
      evaluation: partyEvaluation(100),
      practice: true,
    });
    expect(await readRecord("glockentakt", A.id)).toBeNull();
  });

  it("liest je Person und den Familienbestwert", async () => {
    await writeRecord({
      gameId: "glockentakt",
      playerId: A.id,
      playerName: A.name,
      value: 100,
      unit: "Treffer",
      better: "higher",
    });
    await writeRecord({
      gameId: "glockentakt",
      playerId: B.id,
      playerName: B.name,
      value: 140,
      unit: "Treffer",
      better: "higher",
    });

    const family = await readFamilyRecords();
    expect(family.glockentakt?.playerId).toBe(B.id);
    expect(family.glockentakt?.value).toBe(140);
  });
});
