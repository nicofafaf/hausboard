import { describe, expect, it } from "vitest";
import {
  buildWasteMonth,
  buildWasteView,
  nextWastePickup,
  parseWasteExceptionForm,
  parseWasteForm,
  pickupFromConfirmation,
  pickupWhen,
  shiftFollowingExceptions,
  staleWastePickups,
  wasteOccurrences,
  wastePickupsBetween,
  wastePickupsOn,
  type WasteConfirmationView,
  type WasteExceptionView,
  type WasteScheduleView,
  upcomingWastePickups,
} from "./waste";

const schedule = (overrides: Partial<WasteScheduleView> = {}): WasteScheduleView => ({
  kind: "rest",
  rhythm: "weekly",
  startOn: "2026-12-07",
  note: null,
  ...overrides,
});

describe("Müllplan", () => {
  it("nimmt den Starttermin, wenn er heute oder später liegt", () => {
    expect(nextWastePickup(schedule(), "2026-12-06")).toBe("2026-12-07");
    expect(nextWastePickup(schedule(), "2026-12-07")).toBe("2026-12-07");
  });

  it("rechnet Wochen und 2-/4-Wochen-Rhythmen ab dem Starttermin weiter", () => {
    expect(nextWastePickup(schedule(), "2026-12-08")).toBe("2026-12-14");
    expect(nextWastePickup(schedule({ rhythm: "every_2_weeks" }), "2026-12-20")).toBe(
      "2026-12-21",
    );
    expect(nextWastePickup(schedule({ rhythm: "every_4_weeks" }), "2027-01-03")).toBe(
      "2027-01-04",
    );
  });

  it("beendet einmalige Termine nach dem Tag", () => {
    const once = schedule({ rhythm: "once", startOn: "2026-12-12" });
    expect(nextWastePickup(once, "2026-12-12")).toBe("2026-12-12");
    expect(nextWastePickup(once, "2026-12-13")).toBeNull();
    expect(upcomingWastePickups(once, "2026-12-06")).toEqual(["2026-12-12"]);
  });

  it("liefert die nächsten vier Termine", () => {
    expect(upcomingWastePickups(schedule(), "2026-12-06")).toEqual([
      "2026-12-07",
      "2026-12-14",
      "2026-12-21",
      "2026-12-28",
    ]);
  });

  it("formuliert heute, morgen und später verständlich", () => {
    expect(pickupWhen("2026-12-06", "2026-12-06")).toBe("Heute rausstellen");
    expect(pickupWhen("2026-12-07", "2026-12-06")).toBe("Morgen rausstellen");
    expect(pickupWhen("2026-12-12", "2026-12-06")).toBe("in 6 Tagen · Sa");
  });

  it("prüft das Formular und normalisiert leere Notizen", () => {
    const valid = new FormData();
    valid.set("kind", "bio");
    valid.set("rhythm", "weekly");
    valid.set("startOn", "2026-12-09");
    valid.set("note", "  ");
    expect(parseWasteForm(valid)).toEqual({
      ok: true,
      value: { kind: "bio", rhythm: "weekly", startOn: "2026-12-09", note: null },
    });

    const invalid = new FormData();
    invalid.set("kind", "rest");
    invalid.set("rhythm", "weekly");
    invalid.set("startOn", "2026-02-31");
    expect(parseWasteForm(invalid).ok).toBe(false);
  });

  it("baut eine Ansicht mit allen Müllarten und dem frühesten Termin", () => {
    const view = buildWasteView(
      [
        schedule({ kind: "bio", startOn: "2026-12-08" }),
        schedule({ kind: "rest", startOn: "2026-12-07" }),
      ],
      "2026-12-06",
    );
    expect(view.entries).toHaveLength(5);
    expect(view.configuredCount).toBe(2);
    expect(view.next?.kind).toBe("rest");
    expect(view.nextDate).toBe("2026-12-07");
    expect(view.nextPickups.map((pickup) => pickup.kind)).toEqual(["rest"]);
    expect(view.upcoming[0]).toMatchObject({ kind: "rest", date: "2026-12-07" });
    expect(view.entries.find((entry) => entry.kind === "papier")?.next).toBeNull();
  });

  it("gruppiert mehrere Tonnen am selben Tag", () => {
    const view = buildWasteView(
      [
        schedule({ kind: "rest", startOn: "2026-12-07" }),
        schedule({ kind: "gelb", startOn: "2026-12-07", rhythm: "every_2_weeks" }),
      ],
      "2026-12-06",
    );
    expect(view.nextDate).toBe("2026-12-07");
    expect(view.nextPickups.map((pickup) => pickup.label)).toEqual([
      "Restmüll",
      "Gelber Sack",
    ]);
  });

  it("hängt Bestätigungen an den passenden Termin", () => {
    const confirmation: WasteConfirmationView = {
      kind: "rest",
      date: "2026-12-07",
      putOutAt: "2026-12-06T19:12:00.000Z",
      putOutByName: "Nico",
      broughtInAt: null,
      broughtInByName: null,
    };
    const view = buildWasteView([schedule()], "2026-12-06", [confirmation]);
    expect(view.nextPickups[0].confirmation?.putOutByName).toBe("Nico");
    expect(pickupFromConfirmation(confirmation, "2026-12-06").daysUntil).toBe(1);
    expect(
      wastePickupsOn([schedule()], "2026-12-07", [confirmation])[0].confirmation?.putOutByName,
    ).toBe("Nico");
  });

  it("baut einen Monatskalender mit den Abholungen", () => {
    const month = buildWasteMonth("2026-12", [schedule()], "2026-12-06");
    expect(month.label).toBe("Dezember 2026");
    expect(month.weeks).toHaveLength(5);
    expect(month.weeks[0][0].date).toBeNull();
    expect(month.weeks[0][1].date).toBe("2026-12-01");
    expect(month.weeks.flat().find((day) => day.date === "2026-12-06")?.isToday).toBe(true);
    expect(
      month.weeks
        .flat()
        .filter((day) => day.pickups.length > 0)
        .map((day) => day.date),
    ).toEqual(["2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
    expect(month.pickupCount).toBe(4);
  });

  it("sammelt die Abholungen einer Woche, auch vergangene Tage", () => {
    const rows = [
      schedule({ kind: "rest", startOn: "2026-12-06" }),
      schedule({ kind: "gelb", startOn: "2026-12-09", rhythm: "every_2_weeks" }),
    ];
    const week = wastePickupsBetween(rows, "2026-11-30", "2026-12-06", "2026-12-06");
    expect(week.map((pickup) => `${pickup.kind}:${pickup.date}`)).toEqual(["rest:2026-12-06"]);
    const nextWeek = wastePickupsBetween(rows, "2026-12-07", "2026-12-13", "2026-12-06");
    expect(nextWeek.map((pickup) => `${pickup.kind}:${pickup.date}`)).toEqual([
      "gelb:2026-12-09",
      "rest:2026-12-13",
    ]);
  });

  it("hält sich im Wochenausschnitt an Ausnahmen", () => {
    const exceptions: WasteExceptionView[] = [
      { kind: "gelb", date: "2026-12-09", movedTo: "2026-12-10" },
    ];
    const rows = [schedule({ kind: "gelb", startOn: "2026-12-09", rhythm: "every_2_weeks" })];
    const week = wastePickupsBetween(
      rows,
      "2026-12-07",
      "2026-12-13",
      "2026-12-06",
      [],
      exceptions,
    );
    expect(week.map((pickup) => pickup.date)).toEqual(["2026-12-10"]);
  });

  it("zeigt verschobene Termine im Monat am neuen Tag", () => {
    const exceptions: WasteExceptionView[] = [
      { kind: "rest", date: "2026-12-07", movedTo: "2026-12-08" },
    ];
    const month = buildWasteMonth("2026-12", [schedule()], "2026-12-06", [], exceptions);
    const days = month.weeks.flat().filter((day) => day.pickups.length > 0);
    expect(days.map((day) => day.date)).toEqual([
      "2026-12-08",
      "2026-12-14",
      "2026-12-21",
      "2026-12-28",
    ]);
    expect(days[0].pickups[0].movedFrom).toBe("2026-12-07");
  });

  it("lässt vergangene Tage des laufenden Monats leer", () => {
    const month = buildWasteMonth("2026-12", [schedule()], "2026-12-09");
    expect(month.weeks.flat().find((day) => day.date === "2026-12-07")?.pickups).toEqual([]);
    expect(month.pickupCount).toBe(3);
  });

  it("findet rausgestellte Tonnen, die noch nicht reingeholt wurden", () => {
    const rows: WasteConfirmationView[] = [
      {
        kind: "rest",
        date: "2026-12-03",
        putOutAt: "2026-12-02T19:00:00.000Z",
        putOutByName: "Nico",
        broughtInAt: null,
        broughtInByName: null,
      },
      {
        kind: "bio",
        date: "2026-12-04",
        putOutAt: "2026-12-03T19:00:00.000Z",
        putOutByName: "Nico",
        broughtInAt: "2026-12-04T18:00:00.000Z",
        broughtInByName: "Selina",
      },
    ];
    const stale = staleWastePickups(rows, "2026-12-06");
    expect(stale.map((pickup) => pickup.kind)).toEqual(["rest"]);
    expect(stale[0].daysUntil).toBe(-3);
    expect(staleWastePickups(rows, "2026-12-06", 2)).toEqual([]);
  });

  it("verschiebt einen einzelnen Termin, ohne den Rhythmus zu verbiegen", () => {
    const exceptions: WasteExceptionView[] = [
      { kind: "rest", date: "2026-12-07", movedTo: "2026-12-08" },
    ];
    const view = buildWasteView([schedule()], "2026-12-06", [], exceptions);
    expect(view.nextDate).toBe("2026-12-08");
    expect(view.next?.movedFrom).toBe("2026-12-07");
    expect(view.upcoming.map((pickup) => pickup.date)).toEqual([
      "2026-12-08",
      "2026-12-14",
      "2026-12-21",
      "2026-12-28",
    ]);
    expect(wastePickupsOn([schedule()], "2026-12-07", [], exceptions)).toEqual([]);
    expect(wastePickupsOn([schedule()], "2026-12-08", [], exceptions)).toHaveLength(1);
  });

  it("lässt ausgefallene Termine verschwinden", () => {
    const exceptions: WasteExceptionView[] = [
      { kind: "rest", date: "2026-12-07", movedTo: null },
    ];
    const view = buildWasteView([schedule()], "2026-12-06", [], exceptions);
    expect(view.nextDate).toBe("2026-12-14");
    expect(wastePickupsOn([schedule()], "2026-12-07", [], exceptions)).toEqual([]);
    expect(
      wasteOccurrences(schedule(), "2026-12-06", exceptions).map((entry) => entry.date),
    ).not.toContain("2026-12-07");
  });

  it("lässt Ausnahmen anderer Müllarten unberührt", () => {
    const exceptions: WasteExceptionView[] = [
      { kind: "bio", date: "2026-12-07", movedTo: null },
    ];
    expect(wastePickupsOn([schedule()], "2026-12-07", [], exceptions)).toHaveLength(1);
  });

  it("verschiebt alle folgenden Termine im selben Abstand", () => {
    const shifts = shiftFollowingExceptions(schedule(), "2026-12-07", 1);
    expect(shifts.map((shift) => shift.date)).toEqual([
      "2026-12-14",
      "2026-12-21",
      "2026-12-28",
      "2027-01-04",
      "2027-01-11",
      "2027-01-18",
    ]);
    expect(shifts[0].movedTo).toBe("2026-12-15");
    expect(shiftFollowingExceptions(schedule(), "2026-12-07", 0)).toEqual([]);
  });

  it("überschreibt bestehende Ausnahmen nicht", () => {
    const existing: WasteExceptionView[] = [
      { kind: "rest", date: "2026-12-14", movedTo: null },
    ];
    const shifts = shiftFollowingExceptions(schedule(), "2026-12-07", 1, existing);
    expect(shifts.map((shift) => shift.date)).not.toContain("2026-12-14");
    expect(shifts[0].date).toBe("2026-12-21");
  });

  it("prüft das Ausnahmeformular", () => {
    const moved = new FormData();
    moved.set("kind", "rest");
    moved.set("date", "2026-12-07");
    moved.set("mode", "moved");
    moved.set("movedTo", "2026-12-08");
    expect(parseWasteExceptionForm(moved)).toEqual({
      ok: true,
      value: { kind: "rest", date: "2026-12-07", movedTo: "2026-12-08" },
    });

    const cancelled = new FormData();
    cancelled.set("kind", "gelb");
    cancelled.set("date", "2026-12-07");
    cancelled.set("mode", "cancelled");
    expect(parseWasteExceptionForm(cancelled)).toEqual({
      ok: true,
      value: { kind: "gelb", date: "2026-12-07", movedTo: null },
    });

    const sameDay = new FormData();
    sameDay.set("kind", "rest");
    sameDay.set("date", "2026-12-07");
    sameDay.set("mode", "moved");
    sameDay.set("movedTo", "2026-12-07");
    expect(parseWasteExceptionForm(sameDay).ok).toBe(false);

    const brokenDate = new FormData();
    brokenDate.set("kind", "rest");
    brokenDate.set("date", "2026-02-31");
    brokenDate.set("mode", "cancelled");
    expect(parseWasteExceptionForm(brokenDate).ok).toBe(false);
  });

  it("findet alle Abholungen an einem bestimmten Tag", () => {
    const rows = [
      schedule({ kind: "rest", startOn: "2026-12-07" }),
      schedule({ kind: "bio", startOn: "2026-12-08" }),
      schedule({ kind: "gelb", startOn: "2026-12-07", rhythm: "every_4_weeks" }),
    ];
    expect(wastePickupsOn(rows, "2026-12-07").map((pickup) => pickup.kind)).toEqual([
      "rest",
      "gelb",
    ]);
    expect(wastePickupsOn(rows, "2026-12-08").map((pickup) => pickup.kind)).toEqual(["bio"]);
    expect(wastePickupsOn(rows, "2026-12-09")).toEqual([]);
  });
});
