import { describe, expect, it } from "vitest";
import {
  payoutMoment,
  sundayMoment,
  taskMoment,
  weekTrophyMoment,
} from "./moments";

describe("Große Momente (Welle Y)", () => {
  it("zeigt beim Erledigen Punkte und Taler sichtbar an", () => {
    const moment = taskMoment({ title: "Küche wischen", points: 3, taler: 6 });
    expect(moment.kind).toBe("task");
    expect(moment.title).toBe("Küche wischen");
    expect(moment.value).toBe(3);
    expect(moment.unit).toBe("Punkte");
    expect(moment.rows).toEqual([
      { label: "Punkte", value: "+3 Punkte gutgeschrieben" },
      { label: "Taler", value: "+6 Taler gutgeschrieben" },
    ]);
    expect(moment.closeLabel).toBe("Weiter");
  });

  it("nimmt bei offener Bestätigung ehrlich 0 Punkte", () => {
    const moment = taskMoment({ title: "Müll raus", points: 0, taler: 0, pending: true });
    expect(moment.value).toBe(0);
    expect(moment.text).toContain("bestätigt");
    expect(moment.rows?.[1].value).toBe("Keine Gutschrift");
  });

  it("zählt bei der Taler-Auszahlung die gebuchten Taler hoch", () => {
    const moment = payoutMoment({
      weekKey: "2026-W51",
      totalCreditedTaler: 24,
      totalPoints: 9,
      bonusTaler: 3,
      bonusSentence: "Alle drei hatten ihren Anteil.",
    });
    expect(moment.kind).toBe("payout");
    expect(moment.kicker).toContain("KW 51");
    expect(moment.value).toBe(24);
    expect(moment.unit).toBe("Taler gutgeschrieben");
    expect(moment.rows).toEqual([
      { label: "Punkte", value: "9 Punkte" },
      { label: "Gemeinsamer Bonus", value: "+3 Taler" },
    ]);
    expect(moment.closeLabel).toBe("Zum Rückblick");
  });

  it("fasst im Sonntagsritual Taler und Budget zusammen", () => {
    const moment = sundayMoment({
      weekKey: "2026-W51",
      totalCreditedTaler: 18,
      budgetCents: 15000,
      bonusTaler: 0,
    });
    expect(moment.kind).toBe("sunday");
    expect(moment.value).toBe(18);
    expect(moment.title).toContain("Sonntag");
    expect(moment.rows?.[0].value).toContain("150,00");
    expect(moment.closeLabel).toBe("Fertig");
  });

  it("lässt den Wochenpokal ohne Datenquelle sauber leer", () => {
    const moment = weekTrophyMoment(null);
    expect(moment.kind).toBe("trophy");
    expect(moment.empty).toBe(true);
    expect(moment.value).toBeUndefined();
    expect(moment.rows).toBeUndefined();
    expect(moment.title).toBe("Noch offen.");
    expect(moment.text).toContain("keine Quelle");
    expect(moment.closeLabel).toBe("Schließen");
  });

  it("zeigt den Wochenpokal mit Daten, ohne welche zu erfinden", () => {
    const moment = weekTrophyMoment({ weekKey: "2026-W51", winnerName: "Selina", points: 14 });
    expect(moment.empty).toBeUndefined();
    expect(moment.value).toBe(14);
    expect(moment.title).toContain("Selina");
  });
});
