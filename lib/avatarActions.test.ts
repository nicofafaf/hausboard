import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_AVATAR, encodeAvatar } from "./avatar";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
  getViewer: vi.fn(),
  loadPerson: vi.fn(),
  savePersonAvatar: vi.fn(),
  savePersonAvatarStyles: vi.fn(),
  savePersonName: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("./auth", () => ({ getViewer: mocks.getViewer }));
vi.mock("./repo", () => ({
  loadPerson: mocks.loadPerson,
  savePersonAvatar: mocks.savePersonAvatar,
  savePersonAvatarStyles: mocks.savePersonAvatarStyles,
  savePersonName: mocks.savePersonName,
}));

import { saveAvatarAction } from "./avatarActions";

describe("Fremdfigur speichern", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redirect.mockImplementation((url: string) => {
      throw new Error(`REDIRECT ${url}`);
    });
    mocks.loadPerson.mockResolvedValue({
      id: "selina",
      name: "Selina",
      role: "FAMILY",
      active: true,
      avatarSeed: null,
      bodyStyle: null,
      hairStyle: null,
      beardStyle: null,
      browsStyle: null,
    });
  });

  it("der Admin schreibt in die Figur der Zielperson, nie in die eigene", async () => {
    mocks.getViewer.mockResolvedValue({ kind: "family", personId: "nico", role: "ADMIN" });
    const form = new FormData();
    form.set("person", "selina");
    form.set("name", "Selina Neu");
    form.set("seed", encodeAvatar({ ...DEFAULT_AVATAR, shirt: 2 }));
    form.set("body", "body_female");

    await expect(saveAvatarAction(form)).rejects.toThrow(/gespeichert=1&person=selina/);

    expect(mocks.savePersonAvatar).toHaveBeenCalledTimes(1);
    expect(mocks.savePersonAvatar.mock.calls[0]?.[0]).toBe("selina");
    expect(mocks.savePersonAvatar.mock.calls[0]?.[0]).not.toBe("nico");
    expect(mocks.savePersonName).toHaveBeenCalledWith("selina", "Selina Neu");
    expect(mocks.savePersonAvatarStyles).toHaveBeenCalledWith(
      "selina",
      expect.objectContaining({ body: "body_female" }),
    );
  });

  it("eine Familienperson ohne Adminrecht kann keine fremde Figur speichern", async () => {
    mocks.getViewer.mockResolvedValue({ kind: "family", personId: "nico", role: "FAMILY" });
    const form = new FormData();
    form.set("person", "selina");
    form.set("seed", encodeAvatar(DEFAULT_AVATAR));

    await expect(saveAvatarAction(form)).rejects.toThrow(/fehler=/);
    expect(mocks.savePersonAvatar).not.toHaveBeenCalled();
    expect(mocks.savePersonAvatarStyles).not.toHaveBeenCalled();
    expect(mocks.savePersonName).not.toHaveBeenCalled();
  });
});
