import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  requireFamily: vi.fn(),
  update: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("../auth", () => ({ requireFamily: mocks.requireFamily }));
vi.mock("../db", () => ({ prisma: { person: { update: mocks.update } } }));

import { setSoundAction } from "./actions";

describe("Ton-Schalter speichern", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.update.mockResolvedValue({});
    mocks.requireFamily.mockResolvedValue({
      kind: "family",
      personId: "selina",
      name: "Selina",
      role: "FAMILY",
    });
  });

  it("schreibt den Wert an die eigene Person", async () => {
    const result = await setSoundAction(false);
    expect(result).toEqual({ ok: true });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "selina" },
      data: { soundOn: false },
    });
  });

  it("schreibt nie an eine andere Person", async () => {
    await setSoundAction(true);
    expect(mocks.update.mock.calls[0]?.[0].where.id).toBe("selina");
    expect(mocks.update.mock.calls[0]?.[0].data.soundOn).toBe(true);
  });
});
