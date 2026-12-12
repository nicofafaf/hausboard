import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  publishChange: vi.fn(),
  requireAdmin: vi.fn(),
  requireFamily: vi.fn(),
  findArea: vi.fn(),
  deleteArea: vi.fn(),
  createAreaRecord: vi.fn(),
  updateAreaRecord: vi.fn(),
  createTaskRecord: vi.fn(),
  updateTaskRecord: vi.fn(),
  setTaskArchived: vi.fn(),
  softDeleteTask: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("../events", () => ({ publishChange: mocks.publishChange }));
vi.mock("../auth", () => ({
  requireAdmin: mocks.requireAdmin,
  requireFamily: mocks.requireFamily,
}));
vi.mock("../repo", () => ({
  createAreaRecord: mocks.createAreaRecord,
  updateAreaRecord: mocks.updateAreaRecord,
  createTaskRecord: mocks.createTaskRecord,
  updateTaskRecord: mocks.updateTaskRecord,
  setTaskArchived: mocks.setTaskArchived,
}));
vi.mock("../trashData", () => ({ softDeleteTask: mocks.softDeleteTask }));
vi.mock("../db", () => ({
  prisma: {
    area: { findUnique: mocks.findArea, delete: mocks.deleteArea },
    task: { findUnique: vi.fn() },
  },
}));

import { deleteAreaAction } from "./taskActions";

describe("Raum löschen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ kind: "family", personId: "nico", role: "ADMIN" });
  });

  it("ist gesperrt, solange eine Aufgabe daran hängt", async () => {
    mocks.findArea.mockResolvedValue({ id: "kueche", _count: { tasks: 6 } });
    const result = await deleteAreaAction("kueche");
    expect(result).toEqual({ ok: false, error: expect.stringContaining("6 Aufgaben") });
    expect(mocks.deleteArea).not.toHaveBeenCalled();
  });

  it("löscht einen leeren Raum", async () => {
    mocks.findArea.mockResolvedValue({ id: "gaeste_wc_ug", _count: { tasks: 0 } });
    const result = await deleteAreaAction("gaeste_wc_ug");
    expect(result).toEqual({ ok: true });
    expect(mocks.deleteArea).toHaveBeenCalledWith({ where: { id: "gaeste_wc_ug" } });
  });

  it("löscht nur als Admin", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;403"));
    await expect(deleteAreaAction("gaeste_wc_ug")).rejects.toThrow();
    expect(mocks.deleteArea).not.toHaveBeenCalled();
  });
});
