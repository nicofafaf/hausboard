import { beforeEach, describe, expect, it, vi } from "vitest";
import { todayKey } from "../date";

/**
 * Die Bühnen-Aktionen ohne Datenbank: geprüft wird, was sie schreiben und was
 * sie neu zeichnen. Die echte Datenbank läuft in der Produktion.
 */
const mocks = vi.hoisted(() => ({
  requireFamily: vi.fn(),
  createShoppingItem: vi.fn(),
  setShoppingItemDone: vi.fn(),
  clearDoneShoppingItems: vi.fn(),
  deleteShoppingItem: vi.fn(),
  markWastePutOut: vi.fn(),
  listWasteSchedules: vi.fn(),
  listWasteExceptions: vi.fn(),
  listWasteConfirmations: vi.fn(),
  claimWastePickup: vi.fn(),
  deleteWasteException: vi.fn(),
  deleteWasteSchedule: vi.fn(),
  findFamilyPerson: vi.fn(),
  loadSnapshot: vi.fn(),
  markWasteBroughtIn: vi.fn(),
  saveWasteException: vi.fn(),
  saveWasteSchedule: vi.fn(),
  setSetting: vi.fn(),
  undoWasteConfirmation: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
  publishChange: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("../auth", () => ({ requireFamily: mocks.requireFamily }));
vi.mock("../events", () => ({ publishChange: mocks.publishChange }));
vi.mock("../repo", () => ({
  createShoppingItem: mocks.createShoppingItem,
  setShoppingItemDone: mocks.setShoppingItemDone,
  clearDoneShoppingItems: mocks.clearDoneShoppingItems,
  deleteShoppingItem: mocks.deleteShoppingItem,
  markWastePutOut: mocks.markWastePutOut,
  listWasteSchedules: mocks.listWasteSchedules,
  listWasteExceptions: mocks.listWasteExceptions,
  listWasteConfirmations: mocks.listWasteConfirmations,
  claimWastePickup: mocks.claimWastePickup,
  deleteWasteException: mocks.deleteWasteException,
  deleteWasteSchedule: mocks.deleteWasteSchedule,
  findFamilyPerson: mocks.findFamilyPerson,
  loadSnapshot: mocks.loadSnapshot,
  markWasteBroughtIn: mocks.markWasteBroughtIn,
  saveWasteException: mocks.saveWasteException,
  saveWasteSchedule: mocks.saveWasteSchedule,
  setSetting: mocks.setSetting,
  undoWasteConfirmation: mocks.undoWasteConfirmation,
}));

import { addShoppingStageAction, toggleShoppingItemAction } from "./shoppingActions";
import { confirmWasteStageAction } from "./wasteActions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireFamily.mockResolvedValue({ personId: "p1", name: "Nico", kind: "family" });
});

describe("Einkauf auf der Bühne", () => {
  it("legt einen Eintrag an und zeichnet die Bühne neu", async () => {
    const form = new FormData();
    form.set("name", "Hafermilch");
    form.set("category", "Sonstiges");

    await addShoppingStageAction(form);

    expect(mocks.createShoppingItem).toHaveBeenCalledWith({
      name: "Hafermilch",
      quantity: null,
      category: "Sonstiges",
      personId: "p1",
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/bereich/einkauf");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("hakt ein Ding ab und schreibt den neuen Stand", async () => {
    const form = new FormData();
    form.set("id", "item-1");
    form.set("done", "1");

    await toggleShoppingItemAction(form);

    expect(mocks.setShoppingItemDone).toHaveBeenCalledWith("item-1", true);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/bereich/einkauf");
  });
});

describe("Müll auf der Bühne", () => {
  it("setzt den Termin für die Familie als rausgebracht", async () => {
    const today = todayKey();
    mocks.listWasteSchedules.mockResolvedValue([
      { kind: "rest", rhythm: "weekly", startOn: today, note: null },
      { kind: "bio", rhythm: "weekly", startOn: today, note: null },
    ]);
    mocks.listWasteExceptions.mockResolvedValue([]);

    const form = new FormData();
    form.set("date", today);
    form.set("kinds", "rest,bio");

    await confirmWasteStageAction(form);

    expect(mocks.markWastePutOut).toHaveBeenCalledTimes(2);
    expect(mocks.markWastePutOut).toHaveBeenCalledWith("rest", today, "p1");
    expect(mocks.markWastePutOut).toHaveBeenCalledWith("bio", today, "p1");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/bereich/muell");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("weist einen Termin ab, der nicht im Plan steht", async () => {
    mocks.listWasteSchedules.mockResolvedValue([]);
    mocks.listWasteExceptions.mockResolvedValue([]);

    const form = new FormData();
    form.set("date", todayKey());
    form.set("kinds", "rest");

    await expect(confirmWasteStageAction(form)).rejects.toThrow("redirect:");
    expect(mocks.markWastePutOut).not.toHaveBeenCalled();
  });
});
