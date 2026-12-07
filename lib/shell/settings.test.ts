import { describe, expect, it } from "vitest";
import { AREA_COUNT } from "./areas";
import { factFor, EMPTY_FACTS } from "./facts";
import { settingsCards, settingsLines } from "./settings";

const scene = { peopleCount: 3, calendarLinked: true, pushReady: false, areaCount: AREA_COUNT };

describe("Einstellungen", () => {
  it("hat keine Zustandszeile, weil es keine belegte Tatsache gibt", () => {
    expect(factFor("einstellungen", EMPTY_FACTS)).toBeNull();
    expect(factFor("einstellungen", { ...EMPTY_FACTS, peopleCount: 3 })).toBeNull();
  });

  it("beschreibt nur, was wirklich bekannt ist", () => {
    const lines = settingsLines(scene);
    expect(lines.map((line) => line.id)).toEqual([
      "licht",
      "push",
      "kalender",
      "personen",
      "bereiche",
    ]);
    const text = lines.map((line) => line.text).join(" ");
    expect(text).toContain("3 aktive Personen");
    expect(text).toContain(`${AREA_COUNT} Bereiche`);
    expect(text).toContain("Kalender-Link vorhanden");
    expect(text).toContain("Push braucht noch einen Schlüssel");
  });

  it("wechselt die Worte mit dem echten Zustand", () => {
    const offen = settingsLines({ ...scene, calendarLinked: false, pushReady: true, peopleCount: 1 });
    const text = offen.map((line) => line.text).join(" ");
    expect(text).toContain("Noch kein Kalender-Link");
    expect(text).toContain("1 aktive Person");
    expect(text).toContain("Push ist auf dem Server vorbereitet");
  });

  it("zeigt keine Push-Karte, solange der Schlüssel fehlt", () => {
    const cards = settingsCards(scene);
    expect(cards.map((card) => card.id)).toEqual(["personen", "kalender", "bereiche"]);
  });

  it("gibt mit Push-Schlüssel vier Karten mit echten Zielen", () => {
    const cards = settingsCards({ ...scene, pushReady: true });
    expect(cards).toHaveLength(4);
    expect(cards.map((card) => card.id)).toEqual(["personen", "kalender", "push", "bereiche"]);
    for (const card of cards) {
      expect(card.href.startsWith("/")).toBe(true);
      expect(card.unit.trim().length).toBeGreaterThan(0);
    }
    expect(cards[0].value).toBe("3");
    expect(cards[1].value).toBe("an");
    expect(cards[2].value).toBe("bereit");
    expect(cards[3].value).toBe(String(AREA_COUNT));
  });
});
