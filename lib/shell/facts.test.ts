import { describe, expect, it } from "vitest";
import { EMPTY_FACTS, buildAreaFacts, factFor, wasteWhen, type ShellFacts } from "./facts";

const facts = (overrides: Partial<ShellFacts> = {}): ShellFacts => ({
  openToday: 3,
  openHouse: 36,
  rotationName: "Selina",
  nextWaste: { label: "Restmüll", daysUntil: 1 },
  peopleCount: 3,
  gameCount: 6,
  ...overrides,
});

describe("Zustandszeile", () => {
  it("sagt für Heute, wie viel offen ist", () => {
    expect(factFor("heute", facts())).toBe("3 Aufgaben offen");
    expect(factFor("heute", facts({ openToday: 1 }))).toBe("1 Aufgabe offen");
    expect(factFor("heute", facts({ openToday: 0 }))).toBe("Nichts offen heute");
  });

  it("nennt beim Haushalt die Rotation", () => {
    expect(factFor("haushalt", facts())).toBe("36 Aufgaben offen · Selina ist dran");
    expect(factFor("haushalt", facts({ rotationName: null }))).toBe("36 Aufgaben offen");
  });

  it("nennt beim Müll den echten Termin", () => {
    expect(factFor("muell", facts())).toBe("Restmüll morgen");
    expect(factFor("muell", facts({ nextWaste: { label: "Biotonne", daysUntil: 0 } }))).toBe(
      "Biotonne heute",
    );
    expect(factFor("muell", facts({ nextWaste: { label: "Papier", daysUntil: 4 } }))).toBe(
      "Papier in 4 Tagen",
    );
  });

  it("zählt Spiele, Personen und Charaktere aus den Daten", () => {
    expect(factFor("spiele", facts())).toBe("6 Spiele bereit");
    expect(factFor("spiele", facts({ gameCount: 1 }))).toBe("1 Spiel bereit");
    expect(factFor("charaktere", facts())).toBe("3 Personen im Haus");
    expect(factFor("charaktere", facts({ peopleCount: 1 }))).toBe("1 Person im Haus");
  });

  it("lässt die Zeile weg, wenn keine Tatsache da ist", () => {
    const areas = ["heute", "spiele", "haushalt", "muell", "charaktere", "einstellungen"] as const;
    for (const area of areas) {
      expect(factFor(area, EMPTY_FACTS)).toBeNull();
    }
    expect(factFor("einstellungen", facts())).toBeNull();
  });

  it("enthält nirgends einen Zähler", () => {
    const lines = Object.values(buildAreaFacts(facts()));
    for (const line of lines) {
      if (line) expect(line.toLowerCase()).not.toContain("bereich");
    }
    expect(lines.filter(Boolean)).toHaveLength(5);
  });

  it("deckt alle sechs Bereiche ab", () => {
    const lines = buildAreaFacts(facts());
    expect(Object.keys(lines)).toHaveLength(6);
    expect(Object.keys(lines)).toEqual(["heute", "spiele", "haushalt", "muell", "charaktere", "einstellungen"]);
  });

  it("formuliert Tage aus der Zahl", () => {
    expect(wasteWhen(0)).toBe("heute");
    expect(wasteWhen(1)).toBe("morgen");
    expect(wasteWhen(2)).toBe("in 2 Tagen");
    expect(wasteWhen(-1)).toBe("heute");
  });
});
