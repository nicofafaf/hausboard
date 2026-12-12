import { describe, expect, it } from "vitest";
import type { EveningRow } from "../haushalt/evening";
import { EVENING_MINUTE, eveningDraft, eveningPushText, isEveningTime } from "./evening";

function row(overrides: Partial<EveningRow> = {}): EveningRow {
  return {
    id: "t1",
    title: "Küche wischen",
    areaName: "Küche",
    points: 5,
    overdue: false,
    mustToday: true,
    lastCompletedByName: null,
    lastCompletedOn: null,
    ...overrides,
  };
}

describe("19:00 mit fester Uhr", () => {
  it("trifft nur die Minute 19:00", () => {
    expect(isEveningTime(18 * 60 + 59)).toBe(false);
    expect(isEveningTime(EVENING_MINUTE)).toBe(true);
    expect(isEveningTime(19 * 60 + 1)).toBe(false);
  });
});

describe("Text der Nachricht", () => {
  it("nennt offene und heutige Aufgaben", () => {
    expect(eveningPushText(5, 2)).toBe("Noch 5 offen. 2 müssen heute weg.");
  });

  it("bleibt bei einer Aufgabe richtig", () => {
    expect(eveningPushText(1, 1)).toBe("Noch 1 offen. 1 muss heute weg.");
  });

  it("sagt es, wenn heute nichts weg muss", () => {
    expect(eveningPushText(3, 0)).toBe("Noch 3 offen. Keine muss heute weg.");
  });

  it("schweigt bei null offenen Aufgaben", () => {
    expect(eveningPushText(0, 0)).toBeNull();
  });
});

describe("Nachricht für eine Person", () => {
  it("zählt nur ihre offenen Aufgaben", () => {
    const draft = eveningDraft([row(), row({ id: "t2", mustToday: false })], "2026-12-12");
    expect(draft).toMatchObject({
      body: "Noch 2 offen. 1 muss heute weg.",
      url: "/abend",
      tag: "hb-evening-2026-12-12",
    });
  });

  it("gibt nichts zurück, wenn nichts offen ist", () => {
    expect(eveningDraft([], "2026-12-12")).toBeNull();
  });
});
