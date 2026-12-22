import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  update: vi.fn(),
  deleteMany: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock("web-push", () => ({ sendNotification: mocks.send }));
vi.mock("../db", () => ({
  prisma: {
    pushSubscription: {
      update: mocks.update,
      deleteMany: mocks.deleteMany,
      upsert: mocks.upsert,
    },
  },
}));

import { FAIL_LIMIT, deleteOwnAbo, deletePushSubscriptionsForPerson, nextFailCount, saveAbo, sendToAbo, shouldDropAbo } from "./abo";

const draft = {
  kind: "tasks" as const,
  title: "HausBoard",
  body: "Noch 5 offen. 2 müssen heute weg.",
  tag: "hb-evening-2026-12-12",
  url: "/abend",
};

function abo(failCount = 0) {
  return {
    id: "abo-1",
    endpoint: "https://push.example.invalid/abc",
    p256dh: "p".repeat(30),
    auth: "a".repeat(20),
    failCount,
  };
}

function pushError(statusCode: number) {
  return Object.assign(new Error(`status ${statusCode}`), { statusCode });
}

describe("Abo speichern", () => {
  beforeEach(() => vi.clearAllMocks());

  it("meldet denselben Endpunkt erneut an, ohne ein zweites Abo anzulegen", async () => {
    mocks.upsert.mockResolvedValue({ id: "abo-1" });
    const subscription = { endpoint: "https://push.example.invalid/abc", p256dh: "p", auth: "a" };

    await saveAbo("nico", subscription, "Handy");
    await saveAbo("nico", subscription, "Handy");

    expect(mocks.upsert).toHaveBeenCalledTimes(2);
    for (const call of mocks.upsert.mock.calls) {
      expect(call[0].where).toEqual({ endpoint: subscription.endpoint });
    }
  });
});

describe("Zustellen und aufräumen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.update.mockResolvedValue({});
    mocks.deleteMany.mockResolvedValue({ count: 1 });
  });

  it("merkt sich den Erfolg und setzt den Zähler zurück", async () => {
    mocks.send.mockResolvedValue({ statusCode: 201 });
    const result = await sendToAbo(abo(3), draft);

    expect(result.ok).toBe(true);
    expect(mocks.update.mock.calls[0]?.[0].data).toMatchObject({ failCount: 0, lastError: null });
    expect(mocks.update.mock.calls[0]?.[0].data.lastOkAt).toBeInstanceOf(Date);
    expect(mocks.deleteMany).not.toHaveBeenCalled();
  });

  it("löscht ein totes Abo bei 410 sofort", async () => {
    mocks.send.mockRejectedValue(pushError(410));
    const result = await sendToAbo(abo(0), draft);

    expect(result.ok).toBe(false);
    expect(mocks.deleteMany).toHaveBeenCalledWith({ where: { id: "abo-1" } });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("löscht ein totes Abo bei 404 sofort", async () => {
    mocks.send.mockRejectedValue(pushError(404));
    await sendToAbo(abo(2), draft);
    expect(mocks.deleteMany).toHaveBeenCalledWith({ where: { id: "abo-1" } });
  });

  it("zählt andere Fehler hoch, ohne zu löschen", async () => {
    mocks.send.mockRejectedValue(pushError(500));
    await sendToAbo(abo(3), draft);

    expect(mocks.update.mock.calls[0]?.[0].data.failCount).toBe(4);
    expect(mocks.deleteMany).not.toHaveBeenCalled();
  });

  it("löscht beim fünften Fehlversuch", async () => {
    mocks.send.mockRejectedValue(pushError(500));
    await sendToAbo(abo(FAIL_LIMIT - 1), draft);

    expect(mocks.deleteMany).toHaveBeenCalledWith({ where: { id: "abo-1" } });
  });

  it("kennt die Grenze", () => {
    expect(nextFailCount(4)).toBe(5);
    expect(shouldDropAbo(4)).toBe(false);
    expect(shouldDropAbo(5)).toBe(true);
  });
});

describe("Abo-Regeln bei Abmeldung und Logs", () => {
  beforeEach(() => vi.clearAllMocks());

  it("löscht beim Abmelden nur das eigene Abo", async () => {
    mocks.deleteMany.mockResolvedValue({ count: 1 });
    await deleteOwnAbo("https://push.example.invalid/abc", "nico");
    expect(mocks.deleteMany).toHaveBeenCalledWith({
      where: { endpoint: "https://push.example.invalid/abc", personId: "nico" },
    });
  });

  it("löscht bei Abmeldung einer Person nur deren Geräte", async () => {
    mocks.deleteMany.mockResolvedValue({ count: 2 });
    await deletePushSubscriptionsForPerson("nico");
    expect(mocks.deleteMany).toHaveBeenCalledWith({ where: { personId: "nico" } });
  });

  it("schreibt den Endpunkt nicht im Klartext ins Log", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.send.mockRejectedValue(pushError(500));
    mocks.update.mockResolvedValue({});
    await sendToAbo(abo(0), draft);
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).not.toContain("push.example.invalid");
    expect(logged).not.toContain("https://");
    warn.mockRestore();
  });
});
