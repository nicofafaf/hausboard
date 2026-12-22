import { describe, expect, it } from "vitest";
import { TALER_PER_POINT, TALER_SOURCE } from "./rules";
import {
  MEAL_SAVING_GOAL_CENTS,
  WEEK_BONUS_POINTS,
  WEEK_BONUS_TALER,
  WEEK_TALER_SOURCE,
  buildWeekTalerReview,
  formatEuro,
  parseEuroToCents,
  parseMealExpenseInput,
  summarizeMealBudget,
  talerRuleSentence,
  weekBonusRef,
  weekSharedBonusRef,
  weekTalerRows,
} from "./woche";

const PEOPLE = [
  { personId: "nico", name: "Nico", points: 12, done: 4 },
  { personId: "selina", name: "Selina", points: 9, done: 3 },
  { personId: "lukas", name: "Lukas", points: 5, done: 2 },
];

describe("Taler der Woche", () => {
  it("rechnet jeden Punkt in zwei Taler um, je Person", () => {
    const rows = weekTalerRows(PEOPLE);
    expect(rows).toEqual([
      { personId: "nico", name: "Nico", points: 12, taler: 24 },
      { personId: "selina", name: "Selina", points: 9, taler: 18 },
      { personId: "lukas", name: "Lukas", points: 5, taler: 10 },
    ]);
    expect(rows.reduce((sum, row) => sum + row.taler, 0)).toBe(52);
  });

  it("sagt die Regel in einem Satz", () => {
    expect(TALER_PER_POINT).toBe(2);
    expect(talerRuleSentence(26)).toBe("26 Punkte × 2 = 52 Taler");
    expect(talerRuleSentence(1)).toBe("1 Punkt × 2 = 2 Taler");
  });

  it("hat eigene, eindeutige Schlüssel je Woche und Person", () => {
    expect(TALER_SOURCE.weekBonus).toBe("wochenbonus");
    expect(WEEK_TALER_SOURCE).toBe("wochenbonus");
    expect(weekBonusRef("2026-W51", "nico")).toBe("wochenbonus:2026-W51:nico");
    expect(weekBonusRef("2026-W52", "nico")).not.toBe(weekBonusRef("2026-W51", "nico"));
    expect(weekSharedBonusRef("2026-W51")).toBe("wochenbonus:2026-W51:gemeinsam");
  });

  it("gibt einen kleinen gemeinsamen Bonus von 10 Talern", () => {
    expect(WEEK_BONUS_POINTS).toBe(5);
    expect(WEEK_BONUS_TALER).toBe(10);
  });
});

describe("Ausgaben und Essensbudget", () => {
  it("liest Euro-Beträge mit Komma oder Punkt", () => {
    expect(parseEuroToCents("12,50")).toBe(1250);
    expect(parseEuroToCents("12.5")).toBe(1250);
    expect(parseEuroToCents("12")).toBe(1200);
    expect(parseEuroToCents("0,99 €")).toBe(99);
    expect(parseEuroToCents("abc")).toBeNull();
    expect(parseEuroToCents("-3")).toBeNull();
    expect(parseEuroToCents("")).toBeNull();
  });

  it("prüft Betrag, Datum und Zweck einer Ausgabe", () => {
    const ok = parseMealExpenseInput({
      amount: "34,20",
      spentOn: "2026-12-22",
      purpose: "  Wocheneinkauf   Rewe ",
    });
    expect(ok).toEqual({
      ok: true,
      amountCents: 3420,
      spentOn: "2026-12-22",
      purpose: "Wocheneinkauf Rewe",
    });
    expect(parseMealExpenseInput({ amount: "0", spentOn: "2026-12-22", purpose: "Test" }).ok).toBe(false);
    expect(parseMealExpenseInput({ amount: "10", spentOn: "22.12.2026", purpose: "Test" }).ok).toBe(false);
    expect(parseMealExpenseInput({ amount: "10", spentOn: "2026-12-22", purpose: " " }).ok).toBe(false);
  });

  it("zeigt ohne Einträge ehrlich 0 an, auch mit gesetztem Budget", () => {
    const empty = summarizeMealBudget({ spentCents: 0, budgetCents: 15000, entryCount: 0 });
    expect(empty.spentCents).toBe(0);
    expect(empty.savedCents).toBe(0);
    expect(empty.goalPercent).toBe(0);
    expect(empty.hasEntries).toBe(false);
    expect(empty.hasBudget).toBe(true);
  });

  it("rechnet gespart nur mit Budget und Einträgen", () => {
    const full = summarizeMealBudget({ spentCents: 9500, budgetCents: 15000, entryCount: 2 });
    expect(full.savedCents).toBe(5500);
    expect(full.goalPercent).toBe(100);
    expect(full.goalCents).toBe(MEAL_SAVING_GOAL_CENTS);

    const half = summarizeMealBudget({ spentCents: 12500, budgetCents: 15000, entryCount: 1 });
    expect(half.savedCents).toBe(2500);
    expect(half.goalPercent).toBe(50);

    const over = summarizeMealBudget({ spentCents: 18000, budgetCents: 15000, entryCount: 1 });
    expect(over.savedCents).toBe(0);
    expect(over.goalPercent).toBe(0);

    const noBudget = summarizeMealBudget({ spentCents: 4000, budgetCents: 0, entryCount: 1 });
    expect(noBudget.savedCents).toBe(0);
    expect(noBudget.hasBudget).toBe(false);
  });

  it("formatiert Euro für die Anzeige", () => {
    expect(formatEuro(0)).toBe("0,00 €");
    expect(formatEuro(1250)).toBe("12,50 €");
    expect(formatEuro(5000)).toBe("50,00 €");
  });
});

describe("Wochenrückblick: Punkte, Gutschrift, Ausgaben, Gespartes", () => {
  const entries = [
    { amount: 24, ref: weekBonusRef("2026-W51", "nico") },
    { amount: 18, ref: weekBonusRef("2026-W51", "selina") },
    { amount: 10, ref: weekBonusRef("2026-W51", "lukas") },
    { amount: WEEK_BONUS_TALER, ref: weekSharedBonusRef("2026-W51") },
  ];
  const expenses = [
    { amountCents: 6000, createdByPersonId: "nico" },
    { amountCents: 3500, createdByPersonId: "selina" },
  ];

  it("passt Punkte × 2 und die gebuchte Gutschrift zusammen", () => {
    const review = buildWeekTalerReview({
      weekKey: "2026-W51",
      from: "2026-12-14",
      to: "2026-12-20",
      completed: true,
      people: PEOPLE,
      entries,
      expenses,
      budgetCents: 15000,
      bonusGranted: true,
      bonusSentence: "Alle drei Bewohner haben in 2026-W51 ihren Anteil geschafft.",
    });
    expect(review.people.map((row) => [row.points, row.taler, row.creditedTaler])).toEqual([
      [12, 24, 24],
      [9, 18, 18],
      [5, 10, 10],
    ]);
    expect(review.totalPoints).toBe(26);
    expect(review.totalTaler).toBe(52);
    expect(review.totalCreditedTaler).toBe(52);
    expect(review.bonusTaler).toBe(10);
    expect(review.bonusGranted).toBe(true);
    expect(review.people.map((row) => row.spentCents)).toEqual([6000, 3500, 0]);
    expect(review.totalSpentCents).toBe(9500);
    expect(review.savedCents).toBe(5500);
    expect(review.goalPercent).toBe(100);
  });

  it("zeigt die laufende Woche ohne gebuchte Gutschrift ehrlich als offen", () => {
    const review = buildWeekTalerReview({
      weekKey: "2026-W52",
      from: "2026-12-21",
      to: "2026-12-27",
      completed: false,
      people: PEOPLE,
      entries,
      expenses: [],
      budgetCents: 15000,
      bonusGranted: false,
      bonusSentence: "Offen: Nico hat noch Punkte vor sich.",
    });
    expect(review.totalTaler).toBe(52);
    expect(review.totalCreditedTaler).toBe(0);
    expect(review.bonusTaler).toBe(0);
    expect(review.bonusGranted).toBe(false);
    expect(review.totalSpentCents).toBe(0);
    expect(review.savedCents).toBe(0);
    expect(review.hasEntries).toBe(false);
  });

  it("bucht keinen gemeinsamen Bonus, wenn die Bedingung fehlt", () => {
    const review = buildWeekTalerReview({
      weekKey: "2026-W51",
      from: "2026-12-14",
      to: "2026-12-20",
      completed: true,
      people: PEOPLE,
      entries: entries.slice(0, 3),
      expenses,
      budgetCents: 15000,
      bonusGranted: false,
      bonusSentence: "Nicht geschafft.",
    });
    expect(review.bonusTaler).toBe(0);
    expect(review.bonusGranted).toBe(false);
    expect(review.totalCreditedTaler).toBe(52);
  });
});
