import { describe, expect, it } from "vitest";
import type { PersonRecord } from "../types";
import { pickupFor, type WasteConfirmationView, type WasteKind } from "./waste";
import {
  WASTE_HAZARD_DAYS,
  remindsToday,
  reminderEvening,
  wasteReminderHeadline,
  wasteReminderItems,
} from "./wasteReminder";

const people = (): PersonRecord[] =>
  [
    { id: "nico", name: "Nico", rotationOrder: 0 },
    { id: "selina", name: "Selina", rotationOrder: 1 },
    { id: "lukas", name: "Lukas", rotationOrder: 2 },
  ].map((person) => ({
    ...person,
    role: "FAMILY",
    active: true,
    adult: false,
    createdAt: "2026-01-01T00:00:00.000Z",
  })) as PersonRecord[];

function pickup(kind: WasteKind, date: string, today: string, confirmation: WasteConfirmationView | null = null) {
  const type = {
    rest: { rhythm: "every_2_weeks" as const },
    bio: { rhythm: "weekly" as const },
    papier: { rhythm: "every_4_weeks" as const },
    gelb: { rhythm: "every_2_weeks" as const },
    schadstoff: { rhythm: "once" as const },
    sonstiges: { rhythm: "once" as const },
  }[kind];
  return pickupFor(
    kind,
    { kind, rhythm: type.rhythm, startOn: date, note: null },
    date,
    today,
    confirmation,
  );
}

describe("wasteReminderItems", () => {
  const today = "2026-12-15";

  it("nimmt nur den Termin von morgen auf", () => {
    const items = wasteReminderItems(
      [
        pickup("bio", "2026-12-16", today),
        pickup("rest", "2026-12-17", today),
        pickup("gelb", "2026-12-15", today),
      ],
      today,
      people(),
    );
    expect(items.map((item) => item.pickup.kind)).toEqual(["bio"]);
    expect(items[0].lead).toBe("morgen");
  });

  it("erinnert bei Schadstoffen nicht am Abend davor, sondern eine Woche vorher", () => {
    const eveningBefore = wasteReminderItems(
      [pickup("schadstoff", "2026-12-16", today)],
      today,
      people(),
    );
    expect(eveningBefore).toHaveLength(0);

    const weekBefore = wasteReminderItems(
      [pickup("schadstoff", "2026-12-22", today)],
      today,
      people(),
    );
    expect(weekBefore).toHaveLength(1);
    expect(weekBefore[0].lead).toBe("woche");
    expect(weekBefore[0].hazardous).toBe(true);
  });

  it("erinnert nicht an Terminen von gestern oder heute", () => {
    const items = wasteReminderItems(
      [pickup("bio", "2026-12-14", today), pickup("bio", "2026-12-15", today)],
      today,
      people(),
    );
    expect(items).toHaveLength(0);
  });

  it("schlägt die Person aus der Wochenrotation vor", () => {
    const [item] = wasteReminderItems([pickup("bio", "2026-12-16", today)], today, people());
    expect(item.suggestedPersonId).not.toBeNull();
    expect(["nico", "selina", "lukas"]).toContain(item.suggestedPersonId);
  });

  it("übernimmt Zusage und Erledigung aus der Bestätigung", () => {
    const confirmation: WasteConfirmationView = {
      kind: "bio",
      date: "2026-12-16",
      putOutAt: null,
      putOutByName: null,
      broughtInAt: null,
      broughtInByName: null,
      claimedAt: "2026-12-15T18:40:00.000Z",
      claimedByName: "Selina",
      claimedByPersonId: "selina",
    };
    const [item] = wasteReminderItems(
      [pickup("bio", "2026-12-16", today, confirmation)],
      today,
      people(),
    );
    expect(item.claimedByPersonId).toBe("selina");
    expect(item.claimedByName).toBe("Selina");
    expect(item.done).toBe(false);
  });

  it("kennzeichnet erledigte Termine", () => {
    const confirmation: WasteConfirmationView = {
      kind: "bio",
      date: "2026-12-16",
      putOutAt: "2026-12-15T19:05:00.000Z",
      putOutByName: "Nico",
      broughtInAt: null,
      broughtInByName: null,
    };
    const [item] = wasteReminderItems(
      [pickup("bio", "2026-12-16", today, confirmation)],
      today,
      people(),
    );
    expect(item.done).toBe(true);
  });
});

describe("wasteReminderHeadline und Abstände", () => {
  it("nennt den Vorlauf im Text, nicht nur in der Farbe", () => {
    const today = "2026-12-15";
    const morgen = wasteReminderItems([pickup("gelb", "2026-12-16", today)], today, people());
    expect(wasteReminderHeadline(morgen)).toBe("Morgen: Gelbe Tonne");

    const woche = wasteReminderItems([pickup("schadstoff", "2026-12-22", today)], today, people());
    expect(wasteReminderHeadline(woche)).toBe("In einer Woche: Schadstoffe");
  });

  it("rechnet den Erinnerungsabend aus dem Termin", () => {
    expect(reminderEvening("2026-12-16", false)).toBe("2026-12-15");
    expect(reminderEvening("2026-12-16", true)).toBe("2026-12-09");
    expect(WASTE_HAZARD_DAYS).toBe(7);
  });

  it("prüft die Auswahlregel direkt", () => {
    expect(remindsToday("bio", 1)).toBe(true);
    expect(remindsToday("bio", 0)).toBe(false);
    expect(remindsToday("schadstoff", 7)).toBe(true);
    expect(remindsToday("schadstoff", 1)).toBe(false);
  });
});
