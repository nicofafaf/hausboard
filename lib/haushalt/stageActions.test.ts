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
  setShoppingItemPriority: vi.fn(),
  loadSnapshot: vi.fn(),
  recordCompletion: vi.fn(),
  closeOnUseRequest: vi.fn(),
  deleteCompletion: vi.fn(),
  deleteCompletionById: vi.fn(),
  getCompletionById: vi.fn(),
  createOnUseRequest: vi.fn(),
  addNotice: vi.fn(),
  awardJoker: vi.fn(),
  confirmCompletion: vi.fn(),
  rejectCompletion: vi.fn(),
  countJokers: vi.fn(),
  createHandover: vi.fn(),
  getHandover: vi.fn(),
  resolveHandover: vi.fn(),
  setTaskAssignee: vi.fn(),
  useJoker: vi.fn(),
  setAbsence: vi.fn(),
  endAbsence: vi.fn(),
  pausePerson: vi.fn(),
  resumePerson: vi.fn(),
  reopenOnUseRequest: vi.fn(),
  listWasteSchedules: vi.fn(),
  listWasteExceptions: vi.fn(),
  listWasteConfirmations: vi.fn(),
  claimWastePickup: vi.fn(),
  deleteWasteException: vi.fn(),
  deleteWasteSchedule: vi.fn(),
  findFamilyPerson: vi.fn(),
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
  setShoppingItemPriority: mocks.setShoppingItemPriority,
  loadSnapshot: mocks.loadSnapshot,
  recordCompletion: mocks.recordCompletion,
  closeOnUseRequest: mocks.closeOnUseRequest,
  deleteCompletion: mocks.deleteCompletion,
  deleteCompletionById: mocks.deleteCompletionById,
  getCompletionById: mocks.getCompletionById,
  createOnUseRequest: mocks.createOnUseRequest,
  addNotice: mocks.addNotice,
  awardJoker: mocks.awardJoker,
  confirmCompletion: mocks.confirmCompletion,
  rejectCompletion: mocks.rejectCompletion,
  countJokers: mocks.countJokers,
  createHandover: mocks.createHandover,
  getHandover: mocks.getHandover,
  resolveHandover: mocks.resolveHandover,
  setTaskAssignee: mocks.setTaskAssignee,
  useJoker: mocks.useJoker,
  setAbsence: mocks.setAbsence,
  endAbsence: mocks.endAbsence,
  pausePerson: mocks.pausePerson,
  resumePerson: mocks.resumePerson,
  reopenOnUseRequest: mocks.reopenOnUseRequest,
  listWasteSchedules: mocks.listWasteSchedules,
  listWasteExceptions: mocks.listWasteExceptions,
  listWasteConfirmations: mocks.listWasteConfirmations,
  claimWastePickup: mocks.claimWastePickup,
  deleteWasteException: mocks.deleteWasteException,
  deleteWasteSchedule: mocks.deleteWasteSchedule,
  findFamilyPerson: mocks.findFamilyPerson,
  markWasteBroughtIn: mocks.markWasteBroughtIn,
  saveWasteException: mocks.saveWasteException,
  saveWasteSchedule: mocks.saveWasteSchedule,
  setSetting: mocks.setSetting,
  undoWasteConfirmation: mocks.undoWasteConfirmation,
}));

import type { Snapshot } from "../types";
import { completeTaskAction, handOverTaskAction } from "./actions";
import {
  addShoppingStageAction,
  setShoppingItemPriorityAction,
  toggleShoppingItemAction,
} from "./shoppingActions";
import { confirmWasteStageAction } from "./wasteActions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireFamily.mockResolvedValue({
    personId: "p1",
    name: "Nico",
    kind: "family",
    role: "ADMIN",
    adult: true,
    canConfirm: true,
    earnsPoints: true,
    getsReminders: true,
    expiresAt: null,
  });
});

describe("Einkauf auf der Bühne", () => {
  it("legt einen Eintrag an und zeichnet die Bühne neu", async () => {
    const form = new FormData();
    form.set("name", "Hafermilch");
    form.set("category", "Vorrat");

    await addShoppingStageAction(form);

    expect(mocks.createShoppingItem).toHaveBeenCalledWith({
      name: "Hafermilch",
      quantity: null,
      category: "Vorrat",
      personId: "p1",
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/bereich/einkauf");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("setzt ein Ding auf dringend", async () => {
    const form = new FormData();
    form.set("id", "item-1");
    form.set("priority", "1");

    await setShoppingItemPriorityAction(form);

    expect(mocks.setShoppingItemPriority).toHaveBeenCalledWith("item-1", true);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/bereich/einkauf");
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

describe("Woche auf der Bühne", () => {
  it("erledigt eine Aufgabe für die angemeldete Person", async () => {
    const today = todayKey();
    mocks.loadSnapshot.mockResolvedValue({
      dayKey: today,
      tasks: [
        { id: "t1", areaId: "a1", scope: "SHARED", ownerIds: [], rhythm: { type: "weekly" }, points: 2 },
      ],
      areas: [{ id: "a1", name: "Küche", floor: "1", floorOrder: 1, type: "SHARED", ownerIds: [], sortOrder: 0 }],
      people: [{ id: "p1", name: "Nico", role: "ADMIN", active: true, rotationOrder: 0 }],
      pauses: [],
      completions: [],
      onUseRequests: [],
    } as unknown as Snapshot);

    const form = new FormData();
    form.set("taskId", "t1");

    await completeTaskAction(form);

    expect(mocks.recordCompletion).toHaveBeenCalledWith(
      expect.objectContaining({
        taskId: "t1",
        personId: "p1",
        completedOn: today,
        points: 2,
        source: "NORMAL",
        status: "PENDING",
      }),
    );
    expect(mocks.addNotice).toHaveBeenCalled();
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("reicht weiter: die gewählte Person bekommt die Erledigung", async () => {
    const today = todayKey();
    mocks.loadSnapshot.mockResolvedValue({
      dayKey: today,
      tasks: [{ id: "t1", scope: "SHARED", ownerIds: [], rhythm: { type: "weekly" }, points: 2 }],
      people: [
        { id: "p1", name: "Nico", role: "ADMIN", active: true, rotationOrder: 0 },
        { id: "p2", name: "Selina", role: "ADMIN", active: true, rotationOrder: 1 },
      ],
      pauses: [],
      completions: [],
      onUseRequests: [],
    } as unknown as Snapshot);

    const form = new FormData();
    form.set("taskId", "t1");
    form.set("personId", "p2");

    await handOverTaskAction(form);

    expect(mocks.recordCompletion).toHaveBeenCalledWith(
      expect.objectContaining({ taskId: "t1", personId: "p2", source: "TAKEOVER" }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("reicht keine private Aufgabe an eine fremde Person weiter", async () => {
    const today = todayKey();
    mocks.loadSnapshot.mockResolvedValue({
      dayKey: today,
      tasks: [
        { id: "t2", scope: "PRIVATE", ownerIds: ["p1"], rhythm: { type: "weekly" }, points: 2 },
      ],
      people: [
        { id: "p1", name: "Nico", role: "ADMIN", active: true, rotationOrder: 0 },
        { id: "p3", name: "Lukas", role: "ADMIN", active: true, rotationOrder: 2 },
      ],
      pauses: [],
      completions: [],
      onUseRequests: [],
    } as unknown as Snapshot);

    const form = new FormData();
    form.set("taskId", "t2");
    form.set("personId", "p3");

    await expect(handOverTaskAction(form)).rejects.toThrow("privaten");
    expect(mocks.recordCompletion).not.toHaveBeenCalled();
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
