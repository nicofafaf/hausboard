import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TaskView } from "../haushalt/board";

const mocks = vi.hoisted(() => ({
  claim: vi.fn(),
  findSubscriptions: vi.fn(),
  loadSnapshot: vi.fn(),
  buildMyTasks: vi.fn(),
  sendToAbo: vi.fn(),
}));

vi.mock("../db", () => ({
  prisma: {
    pushRun: { create: mocks.claim },
    pushSubscription: { findMany: mocks.findSubscriptions },
  },
}));
vi.mock("../repo", () => ({ loadSnapshot: mocks.loadSnapshot }));
vi.mock("../haushalt/meine", () => ({ buildMyTasks: mocks.buildMyTasks }));
vi.mock("./abo", () => ({ sendToAbo: mocks.sendToAbo }));

import { deliverEveningPush } from "./eveningSend";

/** 12.12.2026, 19:00 in Europe/Berlin (CET, UTC+1). */
const AT_1900 = new Date("2026-12-12T18:00:00Z");
const AT_1859 = new Date("2026-12-12T17:59:00Z");

function task(overrides: Partial<TaskView> = {}): TaskView {
  return {
    id: "t1",
    title: "Küche wischen",
    areaName: "Küche",
    points: 5,
    due: true,
    overdue: false,
    completedInPeriod: false,
    voluntary: false,
    rhythm: { type: "daily" },
    lastCompletedByName: null,
    lastCompletedOn: null,
    ...overrides,
  } as TaskView;
}

function subscription(personId: string, id = `abo-${personId}`) {
  return {
    id,
    endpoint: `https://push.example.invalid/${id}`,
    p256dh: "p".repeat(30),
    auth: "a".repeat(20),
    failCount: 0,
    personId,
    person: { id: personId, active: true, getsReminders: true, role: "FAMILY" },
  };
}

describe("Abendversand", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.claim.mockResolvedValue({ id: "run-1" });
    mocks.loadSnapshot.mockResolvedValue({ dayKey: "2026-12-12" });
    mocks.sendToAbo.mockResolvedValue({ ok: true });
    mocks.findSubscriptions.mockResolvedValue([subscription("nico")]);
    mocks.buildMyTasks.mockReturnValue({ today: [task()] });
  });

  it("sendet nicht vor 19:00", async () => {
    const result = await deliverEveningPush(AT_1859);
    expect(result.reason).toBe("not-evening");
    expect(mocks.claim).not.toHaveBeenCalled();
    expect(mocks.sendToAbo).not.toHaveBeenCalled();
  });

  it("sendet am selben Tag kein zweites Mal", async () => {
    mocks.claim.mockRejectedValue(new Error("Unique"));
    const result = await deliverEveningPush(AT_1900);
    expect(result.reason).toBe("already-sent");
    expect(mocks.sendToAbo).not.toHaveBeenCalled();
  });

  it("schickt niemandem mit 0 offenen Aufgaben etwas", async () => {
    mocks.buildMyTasks.mockReturnValue({ today: [] });
    const result = await deliverEveningPush(AT_1900);
    expect(result.reason).toBe("nothing-open");
    expect(mocks.sendToAbo).not.toHaveBeenCalled();
  });

  it("schickt nur der Person mit eigenen offenen Aufgaben", async () => {
    mocks.findSubscriptions.mockResolvedValue([subscription("nico"), subscription("selina")]);
    mocks.buildMyTasks.mockImplementation((_snapshot: unknown, personId: string) => ({
      today: personId === "nico" ? [task()] : [],
    }));

    const result = await deliverEveningPush(AT_1900);

    expect(result).toMatchObject({ sent: 1, failed: 0 });
    expect(mocks.sendToAbo).toHaveBeenCalledTimes(1);
    const [device, draft] = mocks.sendToAbo.mock.calls[0] ?? [];
    expect(device.personId).toBe("nico");
    expect(draft).toMatchObject({
      body: "Noch 1 offen. 1 muss heute weg.",
      url: "/abend",
    });
  });

  it("zählt Fehlschläge, ohne den Lauf zu wiederholen", async () => {
    mocks.sendToAbo.mockResolvedValue({ ok: false, status: 500 });
    const result = await deliverEveningPush(AT_1900);
    expect(result).toMatchObject({ sent: 0, failed: 1 });
    expect(mocks.claim).toHaveBeenCalledTimes(1);
  });
});
