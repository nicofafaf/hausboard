import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  requireAdmin: vi.fn(),
  isSecurityUnlocked: vi.fn(),
  publishChange: vi.fn(),
  findUnique: vi.fn(),
  count: vi.fn(),
  update: vi.fn(),
  txUpdate: vi.fn(),
  roleChange: vi.fn(),
  deleteSessions: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("../auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("../events", () => ({ publishChange: mocks.publishChange }));
vi.mock("../security/phrase", () => ({ isSecurityUnlocked: mocks.isSecurityUnlocked }));
vi.mock("../db", () => ({
  prisma: {
    person: {
      findUnique: mocks.findUnique,
      count: mocks.count,
      update: mocks.update,
    },
    session: { deleteMany: mocks.deleteSessions },
    roleChange: { create: mocks.roleChange },
    $transaction: async (fn: (tx: unknown) => Promise<void>) =>
      fn({
        person: { update: mocks.txUpdate },
        roleChange: { create: mocks.roleChange },
      }),
  },
}));

import { deletePersonCardAction, savePersonCardAction } from "./manageActions";

const adminViewer = { kind: "family", personId: "nico", role: "ADMIN", name: "Nico" };

function cardForm(fields: Record<string, string>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return form;
}

describe("Person im Blatt ändern", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue(adminViewer);
    mocks.isSecurityUnlocked.mockResolvedValue(true);
    mocks.count.mockResolvedValue(2);
    mocks.findUnique.mockResolvedValue({
      id: "selina",
      name: "Selina",
      role: "FAMILY",
      active: true,
    });
  });

  it("schreibt neuen Namen und neue Rolle, ohne Codes zu lesen", async () => {
    const result = await savePersonCardAction(
      cardForm({ personId: "selina", name: " Selina  K. ", role: "FRIEND" }),
    );

    expect(result).toEqual({ ok: true });
    expect(mocks.findUnique.mock.calls[0]?.[0].select).not.toHaveProperty("codeHash");
    const data = mocks.txUpdate.mock.calls[0]?.[0].data;
    expect(data).toMatchObject({ name: "Selina K.", role: "FRIEND" });
    expect(Object.keys(data)).not.toContain("codeHash");
    expect(mocks.roleChange).toHaveBeenCalledWith({
      data: {
        personId: "selina",
        fromRole: "FAMILY",
        toRole: "FRIEND",
        changedByPersonId: "nico",
      },
    });
  });

  it("ändert ohne Sicherheitsphrase keine Rolle, aber den Namen", async () => {
    mocks.isSecurityUnlocked.mockResolvedValue(false);
    const result = await savePersonCardAction(
      cardForm({ personId: "selina", name: "Selina", role: "ADMIN" }),
    );
    expect(result.ok).toBe(false);
    expect(mocks.txUpdate).not.toHaveBeenCalled();
  });

  it("lässt den letzten Admin nicht fallen", async () => {
    mocks.count.mockResolvedValue(1);
    mocks.findUnique.mockResolvedValue({ id: "nik", name: "Nik", role: "ADMIN", active: true });
    const result = await savePersonCardAction(
      cardForm({ personId: "nik", name: "Nik", role: "FRIEND" }),
    );
    expect(result).toEqual({ ok: false, error: expect.stringContaining("letzte Admin") });
    expect(mocks.txUpdate).not.toHaveBeenCalled();
  });

  it("schreibt ohne Admin gar nichts", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;403"));
    await expect(
      savePersonCardAction(cardForm({ personId: "selina", name: "X", role: "FRIEND" })),
    ).rejects.toThrow();
    expect(mocks.txUpdate).not.toHaveBeenCalled();
  });
});

describe("Person im Blatt löschen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue(adminViewer);
    mocks.count.mockResolvedValue(2);
    mocks.findUnique.mockResolvedValue({ id: "lukas", name: "Lukas", role: "FAMILY", active: true });
  });

  it("braucht die Bestätigung", async () => {
    const result = await deletePersonCardAction(cardForm({ personId: "lukas" }));
    expect(result.ok).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("löscht weich erst mit Bestätigung", async () => {
    const result = await deletePersonCardAction(
      cardForm({ personId: "lukas", bestaetigt: "ja" }),
    );
    expect(result).toEqual({ ok: true });
    expect(mocks.update.mock.calls[0]?.[0].data.active).toBe(false);
    expect(mocks.deleteSessions).toHaveBeenCalledWith({ where: { personId: "lukas" } });
  });
});
