import { describe, expect, it } from "vitest";
import { buildWasteView, type WasteConfirmationView, type WasteScheduleView } from "../haushalt/waste";
import { wasteStageCards } from "./wasteStage";

const TODAY = "2026-12-10";

function schedules(start = TODAY): WasteScheduleView[] {
  return [
    { kind: "rest", rhythm: "weekly", startOn: start, note: null },
    { kind: "bio", rhythm: "weekly", startOn: start, note: null },
    { kind: "papier", rhythm: "every_2_weeks", startOn: "2026-12-14", note: null },
  ];
}

describe("Müll-Bühne", () => {
  it("stellt den nächsten Termin in die Mitte, mit Tonne und Tag", () => {
    const cards = wasteStageCards(buildWasteView(schedules(), TODAY), TODAY, 3);
    expect(cards[0].title).toBe("Restmüll & Bioabfall");
    expect(cards[0].tagline).toBe("Heute rausstellen");
    expect(cards[0].status).toBe("Heute");
    expect(cards[0].tone).toBe("rest");
    expect(cards[0].cta).toBe("Erledigt");
    expect(cards[0].meta).toContain("10. Dezember");
  });

  it("zeigt danach die folgenden Termine mit Tonne und Datum", () => {
    const cards = wasteStageCards(buildWasteView(schedules(), TODAY), TODAY, 3);
    const papier = cards.find((card) => card.id === "waste-2026-12-14");
    expect(papier?.title).toBe("Papier & Karton");
    expect(papier?.tagline).toBe("in 4 Tagen · Mo");
    expect(papier?.meta).toContain("14. Dezember");
    expect(cards.at(-1)?.title).toBe("Abfallkalender");
  });

  it("macht den Termin am nächsten Tag zur Mitte und nennt den Vorabend", () => {
    const cards = wasteStageCards(buildWasteView(schedules("2026-12-11"), TODAY), TODAY, 3);
    expect(cards[0].tagline).toBe("Morgen rausstellen");
    expect(cards[0].status).toBe("Morgen");
    expect(cards[0].meta).toContain("am Vorabend rausstellen");
  });

  it("zeigt nach dem Erledigen die Bestätigung statt des Knopfs", () => {
    const confirmations: WasteConfirmationView[] = [
      {
        kind: "rest",
        date: TODAY,
        putOutAt: "2026-12-10T18:40:00.000Z",
        putOutByName: "Nico",
        broughtInAt: null,
        broughtInByName: null,
      },
      {
        kind: "bio",
        date: TODAY,
        putOutAt: "2026-12-10T18:40:00.000Z",
        putOutByName: "Nico",
        broughtInAt: null,
        broughtInByName: null,
      },
    ];
    const cards = wasteStageCards(buildWasteView(schedules(), TODAY, confirmations), TODAY, 3);
    expect(cards[0].status).toBe("Rausgestellt");
    expect(cards[0].cta).toBe("Müllplan");
  });

  it("bleibt ohne Termine ruhig und führt zum Abfallkalender", () => {
    const cards = wasteStageCards(buildWasteView([], TODAY), TODAY, 3);
    expect(cards[0].title).toBe("Diese Woche nichts");
    expect(cards[0].cta).toBe("Abfallkalender");
    expect(cards[0].href).toBe("/muell");
    expect(cards.map((card) => card.id)).toEqual([
      "waste-quiet",
      "waste-plan",
      "waste-shopping",
    ]);
  });
});
