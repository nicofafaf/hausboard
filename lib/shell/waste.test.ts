import { describe, expect, it } from "vitest";
import type { WastePickup, WasteView } from "../haushalt/waste";
import {
  tonightHint,
  wasteCards,
  wasteFollowUps,
  wasteLabels,
  wasteLead,
  wastePutOut,
} from "./waste";

const DAY = "2026-12-10";

const pickup = (overrides: Partial<WastePickup> = {}): WastePickup => ({
  kind: "bio",
  label: "Bioabfall",
  short: "Bio",
  tone: "bio",
  date: "2026-12-11",
  daysUntil: 1,
  confirmation: null,
  movedFrom: null,
  ...overrides,
});

const view = (overrides: Partial<WasteView> = {}): WasteView => ({
  entries: [],
  next: null,
  nextDate: null,
  nextPickups: [],
  upcoming: [],
  configuredCount: 0,
  ...overrides,
});

describe("Müll-Bühne", () => {
  it("zeigt den Abend-vorher-Hinweis nur am Tag davor", () => {
    const tomorrow = view({ next: pickup({ daysUntil: 1 }), nextPickups: [pickup()] });
    expect(tonightHint(tomorrow)).toBe("Heute Abend rausstellen");

    const inThree = view({ next: pickup({ daysUntil: 3 }), nextPickups: [pickup({ daysUntil: 3 })] });
    expect(tonightHint(inThree)).toBeNull();

    const today = view({ next: pickup({ daysUntil: 0 }), nextPickups: [pickup({ daysUntil: 0 })] });
    expect(tonightHint(today)).toBe("Heute rausstellen");

    expect(tonightHint(view())).toBeNull();
  });

  it("nennt alle Tonnen eines Termins zusammen", () => {
    const both = view({
      next: pickup({ kind: "rest", label: "Restmüll", daysUntil: 1 }),
      nextDate: "2026-12-11",
      nextPickups: [
        pickup({ kind: "rest", label: "Restmüll", daysUntil: 1 }),
        pickup({ kind: "gelb", label: "Gelbe Tonne", daysUntil: 1 }),
      ],
    });
    expect(wasteLabels(both.nextPickups)).toBe("Restmüll & Gelbe Tonne");
    const lead = wasteLead(both);
    expect(lead?.labels).toBe("Restmüll & Gelbe Tonne");
    expect(lead?.when).toBe("morgen");
    expect(lead?.tonight).toBe("Heute Abend rausstellen");
    expect(wasteLead(view())).toBeNull();
  });

  it("listet die folgenden Termine ohne den nächsten", () => {
    const lines = wasteFollowUps(
      view({
        next: pickup({ daysUntil: 1 }),
        nextDate: "2026-12-11",
        upcoming: [
          pickup({ date: "2026-12-11", daysUntil: 1 }),
          pickup({ kind: "rest", label: "Restmüll", date: "2026-12-14", daysUntil: 4 }),
          pickup({ kind: "papier", label: "Papier & Karton", date: "2026-12-14", daysUntil: 4 }),
          pickup({ kind: "gelb", label: "Gelbe Tonne", date: "2026-12-18", daysUntil: 8 }),
        ],
      }),
    );
    expect(lines).toHaveLength(2);
    expect(lines[0].date).toBe("2026-12-14");
    expect(lines[0].labels).toBe("Restmüll & Papier & Karton");
    expect(lines[0].when).toBe("in 3 Tagen");
    expect(lines[1].when).toBe("in 7 Tagen");
  });

  it("macht aus fehlenden Terminen keine Zahl", () => {
    const cards = wasteCards(view(), DAY);
    expect(cards).toHaveLength(5);
    expect(cards.slice(0, 4).map((card) => card.title)).toEqual([
      "Restmüll",
      "Bioabfall",
      "Papier & Karton",
      "Gelbe Tonne",
    ]);
    for (const card of cards.slice(0, 4)) {
      expect(card.value).toBe("–");
      expect(card.unit).toBe("kein Termin");
    }
    expect(cards[4].title).toBe("Alle Termine");
    expect(cards[4].value).toBe("0");
  });

  it("zeigt je Tonne den nächsten Termin", () => {
    const cards = wasteCards(
      view({
        entries: [
          {
            kind: "bio",
            label: "Bioabfall",
            short: "Bio",
            tone: "bio",
            schedule: null,
            next: pickup({ daysUntil: 1 }),
            upcoming: [pickup()],
          },
        ],
        next: pickup({ daysUntil: 1 }),
        nextDate: "2026-12-11",
        nextPickups: [pickup()],
        upcoming: [pickup()],
      }),
      DAY,
    );
    const bio = cards.find((card) => card.id === "bio");
    expect(bio?.value).toBe("1");
    expect(bio?.unit).toBe("Tag");
    expect(bio?.hint).toBe("Morgen rausstellen");
    expect(cards[4].value).toBe("1");
    expect(cards[4].unit).toBe("Termin");
  });

  it("bietet die Rausstell-Aktion nur wenn sie zutrifft", () => {
    const tomorrow = wastePutOut(
      view({ next: pickup({ daysUntil: 1 }), nextPickups: [pickup({ daysUntil: 1 })] }),
    );
    expect(tomorrow).toEqual({ kind: "bio", date: "2026-12-11", label: "Bioabfall" });

    const done = wastePutOut(
      view({
        nextPickups: [
          pickup({
            daysUntil: 1,
            confirmation: {
              kind: "bio",
              date: "2026-12-11",
              putOutAt: "2026-12-10T19:00:00.000Z",
              putOutByName: "Nico",
              broughtInAt: null,
              broughtInByName: null,
            },
          }),
        ],
      }),
    );
    expect(done).toBeNull();

    const later = wastePutOut(view({ nextPickups: [pickup({ daysUntil: 4 })] }));
    expect(later).toBeNull();
  });
});
