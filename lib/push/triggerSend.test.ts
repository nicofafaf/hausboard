import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getVapidConfig: vi.fn(),
  sendToAbo: vi.fn(),
  findSubscriptions: vi.fn(),
  findPrefs: vi.fn(),
  pushRunFind: vi.fn(),
  pushRunCreate: vi.fn(),
  loadSnapshot: vi.fn(),
  loadMealBudgetCard: vi.fn(),
  tvScreenFind: vi.fn(),
  tvRemoteFind: vi.fn(),
  weekDrawFind: vi.fn(),
  listWasteSchedules: vi.fn(),
  listWasteConfirmations: vi.fn(),
  listWasteExceptions: vi.fn(),
  wastePickupsOn: vi.fn(),
}));

vi.mock("../db", () => ({
  prisma: {
    pushSubscription: { findMany: mocks.findSubscriptions },
    pushPref: { findMany: mocks.findPrefs },
    pushRun: { findUnique: mocks.pushRunFind, create: mocks.pushRunCreate },
    tvScreenReport: { findUnique: mocks.tvScreenFind },
    tvRemoteState: { findUnique: mocks.tvRemoteFind },
    weekDraw: { findFirst: mocks.weekDrawFind },
  },
}));
vi.mock("../repo", () => ({
  loadSnapshot: mocks.loadSnapshot,
  listWasteSchedules: mocks.listWasteSchedules,
  listWasteConfirmations: mocks.listWasteConfirmations,
  listWasteExceptions: mocks.listWasteExceptions,
}));
vi.mock("../haushalt/waste", () => ({ wastePickupsOn: mocks.wastePickupsOn, isHazardousWaste: (kind: string) => kind === "schadstoff" }));
vi.mock("./config", () => ({ getVapidConfig: mocks.getVapidConfig, configureWebPush: vi.fn(async () => true) }));
vi.mock("./abo", () => ({ sendToAbo: mocks.sendToAbo }));
vi.mock("../taler/store", () => ({ loadMealBudgetCard: mocks.loadMealBudgetCard }));

import { deliverTriggerPush } from "./triggerSend";

/** Dienstag, 22.12.2026, 07:05 Berlin (CET). */
const MORNING = new Date("2026-12-22T06:05:00Z");

const subA = { id: "abo-a1", personId: "nico", endpoint: "https://push.example.invalid/a1", p256dh: "p", auth: "a", failCount: 0 };
const subB = { id: "abo-b1", personId: "selina", endpoint: "https://push.example.invalid/b1", p256dh: "p", auth: "a", failCount: 0 };

function resetDefaults() {
  mocks.getVapidConfig.mockResolvedValue({ publicKey: "pub", privateKey: "priv", subject: "mailto:test@example.invalid" });
  mocks.findSubscriptions.mockResolvedValue([
    { ...subA, person: { id: "nico", name: "Nico", role: "ADMIN", active: true, getsReminders: true } },
    { ...subB, person: { id: "selina", name: "Selina", role: "ADMIN", active: true, getsReminders: true } },
  ]);
  mocks.findPrefs.mockResolvedValue([
    { personId: "nico", minute: 1140, tasks: true, waste: true, weekPack: true, mealPack: true, shoppingDone: true, confirm: true, review: true, dueToday: true, weekDraw: true, tvFree: true, budget: true },
    { personId: "selina", minute: 1140, tasks: true, waste: false, weekPack: true, mealPack: true, shoppingDone: true, confirm: true, review: true, dueToday: false, weekDraw: false, tvFree: false, budget: false },
  ]);
  mocks.pushRunFind.mockResolvedValue(null);
  mocks.pushRunCreate.mockResolvedValue({ id: "run" });
  mocks.loadSnapshot.mockResolvedValue({
    dayKey: "2026-12-22",
    people: [
      { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
      { id: "selina", name: "Selina", role: "ADMIN", rotationOrder: 1, active: true },
    ],
    tasks: [{ id: "t1", title: "Küche wischen", areaId: "k", scope: "SHARED", points: 3, assigneeId: "nico", rhythm: { type: "daily" }, archivedAt: null, deletedAt: null, owners: [] }],
    areas: [], completions: [], pauses: [], onUseRequests: [], onUseCompletions: [],
  });
  mocks.loadMealBudgetCard.mockResolvedValue({ weekKey: "2026-W52", spentCents: 0, savedCents: 0, budgetCents: 0, goalCents: 5000, goalPercent: 0, hasEntries: false, hasBudget: false, entryCount: 0 });
  mocks.tvScreenFind.mockResolvedValue(null);
  mocks.tvRemoteFind.mockResolvedValue(null);
  mocks.weekDrawFind.mockResolvedValue(null);
  mocks.listWasteSchedules.mockResolvedValue([]);
  mocks.listWasteConfirmations.mockResolvedValue([]);
  mocks.listWasteExceptions.mockResolvedValue([]);
  mocks.wastePickupsOn.mockReturnValue([]);
  mocks.sendToAbo.mockResolvedValue({ ok: true });
}

describe("Auslöser-Versand", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetDefaults();
  });

  it("sendet nur an Geräte der betroffenen Person mit eingeschaltetem Auslöser", async () => {
    mocks.wastePickupsOn.mockReturnValue([{ kind: "gelb", label: "Gelbe Tonne", confirmation: null }]);
    const result = await deliverTriggerPush(MORNING);
    expect(result.sent).toBeGreaterThan(0);
    // Nico bekommt Aufgabe + Müll, Selina hat beide Schalter aus.
    const endpoints = mocks.sendToAbo.mock.calls.map((call) => call[0].endpoint);
    expect(endpoints).not.toContain(subB.endpoint);
    expect(new Set(endpoints)).toEqual(new Set([subA.endpoint]));
    expect(mocks.sendToAbo.mock.calls.length).toBe(2);
  });

  it("sendet einen Auslöser nur einmal pro Tag", async () => {
    mocks.wastePickupsOn.mockReturnValue([{ kind: "gelb", label: "Gelbe Tonne", confirmation: null }]);
    let claimed = false;
    mocks.pushRunFind.mockImplementation(async () => (claimed ? { id: "run" } : null));
    mocks.pushRunCreate.mockImplementation(async () => {
      if (claimed) throw new Error("Unique");
      claimed = true;
      return { id: "run" };
    });
    await deliverTriggerPush(MORNING);
    const firstCount = mocks.sendToAbo.mock.calls.length;
    await deliverTriggerPush(MORNING);
    expect(mocks.sendToAbo.mock.calls.length).toBe(firstCount);
  });

  it("meldet sich ohne VAPID-Schlüssel nicht", async () => {
    mocks.getVapidConfig.mockResolvedValue(null);
    const result = await deliverTriggerPush(MORNING);
    expect(result.reason).toBe("not-configured");
    expect(mocks.sendToAbo).not.toHaveBeenCalled();
  });
});
