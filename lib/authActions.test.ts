import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Einladung öffnen ohne Datenbank: geprüft wird, dass der Gast-Code einmal
 * zurückkommt und in der Datenbank nur sein Hash landet.
 */
const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  destroyGuestSessions: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn(),
  guestCode: { updateMany: vi.fn(), create: vi.fn() },
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("./auth", () => ({
  GUEST_CODE_MS: 6 * 60 * 60 * 1000,
  requireAdmin: mocks.requireAdmin,
  destroyGuestSessions: mocks.destroyGuestSessions,
  getViewer: vi.fn(),
  clearAttempts: vi.fn(),
  clientIp: vi.fn(),
  createFamilySession: vi.fn(),
  createGuestSession: vi.fn(),
  destroySession: vi.fn(),
  destroySessionsForPerson: vi.fn(),
  isIpLocked: vi.fn(),
  noteFailure: vi.fn(),
}));
vi.mock("./db", () => ({
  prisma: {
    guestCode: mocks.guestCode,
    session: { deleteMany: vi.fn(), count: vi.fn() },
    person: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  },
}));

import { createGuestCodeAction } from "./authActions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue({ personId: "p1", name: "Nico", role: "ADMIN" });
  mocks.guestCode.updateMany.mockResolvedValue({ count: 0 });
  mocks.guestCode.create.mockResolvedValue({});
});

describe("Einladung öffnen", () => {
  it("gibt den Gast-Code einmal zurück und speichert nur den Hash", async () => {
    const result = await createGuestCodeAction();

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toMatch(/^\d{6}$/);
    expect(result.hint).toContain("Gültig bis");

    const call = mocks.guestCode.create.mock.calls[0][0];
    expect(call.data.codeHash).toEqual(expect.any(String));
    expect(call.data.codeHash).not.toBe(result.code);
    expect(call.data.expiresAt).toBeInstanceOf(Date);
    expect(mocks.destroyGuestSessions).toHaveBeenCalled();
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/verwaltung");
  });
});
