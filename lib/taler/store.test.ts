import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  entries: [] as { id: string; amount: number; reason: string; source: string; ref: string | null }[],
  balance: 0,
  seq: 0,
  expenses: [] as { id: string; amountCents: number; spentOn: string; purpose: string; weekKey: string; createdByPersonId: string | null; createdAt: Date; createdBy?: { name: string } | null }[],
  settings: new Map<string, string>(),
  completions: [] as unknown[],
}));

vi.mock("../db", () => {
  const fake: any = {
    talerEntry: {
      findUnique: async ({ where }: any) =>
        state.entries.find((entry) => entry.ref === where.ref) ?? null,
      findMany: async ({ where }: any = {}) =>
        state.entries.filter((entry) => {
          if (where?.source && entry.source !== where.source) return false;
          if (where?.OR) {
            return where.OR.some((part: any) =>
              part.ref?.startsWith ? (entry.ref ?? "").startsWith(part.ref.startsWith) : false,
            );
          }
          return true;
        }),
      create: async ({ data }: any) => {
        if (data.ref && state.entries.some((entry) => entry.ref === data.ref)) {
          const error = new Error("unique") as Error & { code?: string };
          error.code = "P2002";
          throw error;
        }
        state.seq += 1;
        const row = { id: `entry-${state.seq}`, ...data };
        state.entries.push(row);
        return row;
      },
    },
    talerAccount: {
      findUnique: async () => ({ id: "haushalt", balance: state.balance }),
      upsert: async ({ update, create }: any) => {
        state.balance =
          update?.balance?.increment !== undefined
            ? state.balance + update.balance.increment
            : create?.balance ?? state.balance;
        return { id: "haushalt", balance: state.balance };
      },
    },
    mealExpense: {
      create: async ({ data, include }: any) => {
        state.seq += 1;
        const row = {
          id: `exp-${state.seq}`,
          ...data,
          createdAt: new Date(Date.UTC(2026, 11, 22, 12, state.seq)),
          createdBy: include?.createdBy ? { name: "Nico" } : undefined,
        };
        state.expenses.push(row);
        return row;
      },
      findMany: async ({ where }: any = {}) =>
        state.expenses
          .filter((row) => {
            if (!where?.weekKey) return true;
            if (Array.isArray(where.weekKey)) return where.weekKey.includes(row.weekKey);
            if (where.weekKey.in) return where.weekKey.in.includes(row.weekKey);
            return row.weekKey === where.weekKey;
          })
          .map((row) => ({ ...row, createdBy: row.createdByPersonId ? { name: "Nico" } : null })),
      deleteMany: async ({ where }: any = {}) => {
        const before = state.expenses.length;
        state.expenses = state.expenses.filter((row) => row.id !== where.id);
        return { count: before - state.expenses.length };
      },
    },
    setting: {
      findUnique: async ({ where }: any) =>
        state.settings.has(where.key)
          ? { key: where.key, value: state.settings.get(where.key) }
          : null,
      upsert: async ({ where, update, create }: any) => {
        const value = update?.value ?? create?.value;
        state.settings.set(where.key, value);
        return { key: where.key, value };
      },
    },
    $transaction: async (callback: any) => callback(fake),
  };
  return { prisma: fake };
});

vi.mock("../repo", () => ({
  loadSnapshot: async (dayKey: string) => ({
    dayKey,
    people: [
      { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
      { id: "selina", name: "Selina", role: "ADMIN", rotationOrder: 1, active: true },
      { id: "lukas", name: "Lukas", role: "ADMIN", rotationOrder: 2, active: true },
    ],
    pauses: [],
    areas: [],
    tasks: [],
    completions: state.completions,
    onUseRequests: [],
  }),
}));

const { addMealExpense, ensureWeeklyTalerBonus, loadTalerWeek, setMealBudgetCents } = await import("./store");

function completion(personId: string, points: number, completedOn: string) {
  return {
    id: `${personId}-${completedOn}-${points}`,
    taskId: "t1",
    personId,
    completedOn,
    weekKey: "2026-W51",
    occurrenceKey: `occ-${personId}-${completedOn}-${points}`,
    points,
    source: "NORMAL",
    status: "CONFIRMED",
    createdAt: `${completedOn}T10:00:00.000Z`,
  };
}

describe("Taler-Gutschrift am Ende der Woche", () => {
  beforeEach(() => {
    state.entries = [];
    state.balance = 0;
    state.expenses = [];
    state.settings.clear();
    state.completions = [];
    state.seq = 0;
  });

  it("bucht Punkte × 2 je Bewohner und den gemeinsamen Bonus genau einmal", async () => {
    // Gleicher Anteil: 12/12/12 → alle drei haben ihren Anteil geschafft.
    state.completions = [
      completion("nico", 12, "2026-12-15"),
      completion("selina", 12, "2026-12-16"),
      completion("lukas", 12, "2026-12-17"),
    ];
    const first = await ensureWeeklyTalerBonus("2026-12-22");
    expect(first.weekKey).toBe("2026-W51");
    expect(first.weekShare.granted).toBe(true);
    expect(first.creditedNow).toEqual({ personal: 72, shared: 10, total: 82 });
    expect(state.balance).toBe(82);
    expect(state.entries).toHaveLength(4);
    expect(state.entries.map((entry) => entry.amount).sort((a, b) => a - b)).toEqual([10, 24, 24, 24]);
    expect(state.entries.every((entry) => entry.source === "wochenbonus")).toBe(true);
    expect(new Set(state.entries.map((entry) => entry.ref)).size).toBe(4);

    // Neuladen: keine zweite Gutschrift, kein zweiter Kontostand.
    const second = await ensureWeeklyTalerBonus("2026-12-22");
    expect(second.creditedNow.total).toBe(0);
    expect(state.balance).toBe(82);
    expect(state.entries).toHaveLength(4);
  });

  it("gibt keinen gemeinsamen Bonus, wenn ein Bewohner seinen Anteil nicht schafft", async () => {
    // Nico 10, Selina 10, Lukas 3 → Anteil 23/3 = 7,67 → Lukas darunter.
    state.completions = [
      completion("nico", 10, "2026-12-15"),
      completion("selina", 10, "2026-12-16"),
      completion("lukas", 3, "2026-12-17"),
    ];
    const result = await ensureWeeklyTalerBonus("2026-12-22");
    expect(result.weekShare.granted).toBe(false);
    expect(result.creditedNow).toEqual({ personal: 46, shared: 0, total: 46 });
    expect(state.entries).toHaveLength(3);
    expect(state.entries.some((entry) => entry.ref?.endsWith(":gemeinsam"))).toBe(false);
    expect(state.balance).toBe(46);
  });

  it("bucht für eine leere Woche nichts", async () => {
    const result = await ensureWeeklyTalerBonus("2026-12-22");
    expect(result.creditedNow.total).toBe(0);
    expect(state.entries).toHaveLength(0);
    expect(state.balance).toBe(0);
  });
});

describe("Essensbudget in der Datenbank", () => {
  beforeEach(() => {
    state.entries = [];
    state.balance = 0;
    state.expenses = [];
    state.settings.clear();
    state.completions = [];
    state.seq = 0;
  });

  it("leitet die Woche aus dem Datum ab und speichert die Ausgabe", async () => {
    const row = await addMealExpense({
      amount: "34,20",
      spentOn: "2026-12-22",
      purpose: "Wocheneinkauf",
      personId: "nico",
    });
    expect(row.amountCents).toBe(3420);
    expect(row.weekKey).toBe("2026-W52");
    expect(row.purpose).toBe("Wocheneinkauf");
  });

  it("zeigt die Karte ohne Einträge und mit Budget ehrlich mit 0 gespart", async () => {
    await setMealBudgetCents(15000);
    const view = await loadTalerWeek("2026-12-22");
    expect(view.current.totalSpentCents).toBe(0);
    expect(view.current.savedCents).toBe(0);
    expect(view.current.goalPercent).toBe(0);
    expect(view.current.hasEntries).toBe(false);
    expect(view.expenses).toHaveLength(0);
  });

  it("rechnet Ausgaben, Gespartes und die Gutschrift der Vorwoche zusammen", async () => {
    state.completions = [
      completion("nico", 12, "2026-12-15"),
      completion("selina", 12, "2026-12-16"),
      completion("lukas", 12, "2026-12-17"),
    ];
    await setMealBudgetCents(15000);
    await addMealExpense({ amount: "60", spentOn: "2026-12-22", purpose: "Wocheneinkauf", personId: "nico" });
    await addMealExpense({ amount: "35,50", spentOn: "2026-12-23", purpose: "Markt", personId: "selina" });

    const view = await loadTalerWeek("2026-12-22");
    expect(view.previous.totalPoints).toBe(36);
    expect(view.previous.totalTaler).toBe(72);
    expect(view.previous.totalCreditedTaler).toBe(72);
    expect(view.previous.bonusTaler).toBe(10);
    expect(view.previous.bonusGranted).toBe(true);
    expect(view.current.totalSpentCents).toBe(9550);
    expect(view.current.savedCents).toBe(5450);
    expect(view.current.goalPercent).toBe(100);
    expect(view.expenses.map((row) => row.amountCents).sort((a, b) => a - b)).toEqual([3550, 6000]);
    expect(view.balance).toBe(82);

    // Zweites Laden ändert nichts.
    const again = await loadTalerWeek("2026-12-22");
    expect(again.balance).toBe(82);
    expect(again.previous.totalCreditedTaler).toBe(72);
    expect(again.current.savedCents).toBe(5450);
  });
});
