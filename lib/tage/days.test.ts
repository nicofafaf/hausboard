import { describe, expect, it } from "vitest";
import {
  ageLabel,
  canSeeGift,
  dateLabel,
  daySentence,
  daysLabel,
  headline,
  nextOccurrence,
  occurrenceInYear,
  specialDaysOn,
  todayGreeting,
  upcomingSpecialDays,
  weekAheadLines,
  withVisibleGift,
  type SpecialDayRecord,
} from "./days";

const TODAY = "2026-12-11";

const record = (overrides: Partial<SpecialDayRecord> = {}): SpecialDayRecord => ({
  id: "t1",
  personId: "selina",
  personName: "Selina",
  kind: "BIRTHDAY",
  title: null,
  day: 11,
  month: 12,
  year: null,
  gift: null,
  createdByPersonId: "nico",
  ...overrides,
});

describe("Termine", () => {
  it("nimmt heute, in drei und in sieben Tagen", () => {
    expect(nextOccurrence(record({ day: 11 }), TODAY)).toBe("2026-12-11");
    expect(nextOccurrence(record({ day: 14 }), TODAY)).toBe("2026-12-14");
    expect(nextOccurrence(record({ day: 18 }), TODAY)).toBe("2026-12-18");
  });

  it("rollt einen vergangenen Tag ins nächste Jahr", () => {
    expect(nextOccurrence(record({ day: 10 }), TODAY)).toBe("2027-12-10");
  });

  it("legt den 29. Februar in normalen Jahren auf den 28.", () => {
    expect(occurrenceInYear(2, 29, 2027)).toBe("2027-02-28");
    expect(occurrenceInYear(2, 29, 2028)).toBe("2028-02-29");
  });

  it("nennt die Tage ruhig", () => {
    expect(daysLabel(0)).toBe("heute");
    expect(daysLabel(1)).toBe("morgen");
    expect(daysLabel(3)).toBe("in 3 Tagen");
  });

  it("zeigt die nächsten fünf, ohne Archiv", () => {
    const list = [18, 14, 11, 19, 20, 25].map((day, index) =>
      record({ id: `t${index}`, day }),
    );
    const upcoming = upcomingSpecialDays(list, TODAY, 5);
    expect(upcoming.map((entry) => entry.days)).toEqual([0, 3, 7, 8, 9]);
    expect(upcoming[0].when).toBe("heute");
    expect(upcoming[1].when).toBe("in 3 Tagen");
  });
});

describe("Texte", () => {
  it("schreibt den Tag aus", () => {
    expect(dateLabel(record({ day: 14, month: 3 }))).toBe("14. März");
    expect(headline(record())).toBe("Selina hat Geburtstag");
    expect(headline(record({ kind: "WEDDING" }))).toBe("Selina hat Hochzeitstag");
    expect(headline(record({ kind: "OWN", title: "Grillabend" }))).toBe(
      "Selina: Grillabend",
    );
    expect(headline(record({ kind: "HOUSE", personId: null, personName: null, title: "Einzug" }))).toBe(
      "Einzug",
    );
    expect(daySentence(record())).toBe("Heute: Selina hat Geburtstag.");
  });

  it("nennt das Alter nur mit Jahr und nur beim Geburtstag „wird“", () => {
    expect(ageLabel(record({ year: null }), 2026)).toBeNull();
    expect(ageLabel(record({ year: 2002 }), 2026)).toBe("wird 24");
    expect(ageLabel(record({ kind: "WEDDING", year: 2002 }), 2026)).toBe("24 Jahre");
    expect(ageLabel(record({ kind: "HOUSE", year: 2025 }), 2026)).toBe("1. Mal");
  });

  it("streift im TV-Kopf nur die nächsten sieben Tage", () => {
    const list = [
      record({ id: "a", day: 14 }),
      record({ id: "b", day: 18, personName: "Nico", kind: "ANNIVERSARY" }),
      record({ id: "c", day: 25 }),
    ];
    expect(weekAheadLines(list, TODAY)).toEqual([
      "In 3 Tagen: Selina hat Geburtstag",
      "In 7 Tagen: Nico hat Jahrestag",
    ]);
  });

  it("sagt den Tag heute genau einmal an", () => {
    expect(todayGreeting([record()], TODAY)).toBe("Heute: Selina hat Geburtstag.");
    expect(todayGreeting([record({ day: 14 })], TODAY)).toBeNull();
    expect(todayGreeting([record(), record({ id: "b", personName: "Nico", kind: "ANNIVERSARY" })], TODAY)).toBe(
      "Heute: Selina hat Geburtstag. Heute: Nico hat Jahrestag.",
    );
    expect(specialDaysOn([record()], TODAY).map((entry) => entry.id)).toEqual(["t1"]);
  });
});

describe("Geschenkidee", () => {
  it("bleibt für die eintragende Person und Admins sichtbar", () => {
    const entry = record({ id: "g1", gift: "Ein Tag im Spa" });
    expect(canSeeGift(entry, { personId: "nico", role: "ADMIN" })).toBe(true);
    expect(canSeeGift(entry, { personId: "selina", role: "FAMILY" })).toBe(false);
    expect(withVisibleGift(entry, { personId: "selina", role: "FAMILY" }).gift).toBeNull();
    expect(withVisibleGift(entry, { personId: "selina", role: "ADMIN" }).gift).toBe(
      "Ein Tag im Spa",
    );
  });
});
