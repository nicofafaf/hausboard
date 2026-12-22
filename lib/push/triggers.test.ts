import { describe, expect, it } from "vitest";
import { DEFAULT_PUSH_PREFS, type PushPrefs } from "./prefs";
import {
  TRIGGER_DEFS,
  buildTriggerDrafts,
  triggerEnabled,
  weekDrawEvent,
  type TriggerContext,
} from "./triggers";

/** Montag, 21.12.2026; Dienstag 22.12.; Sonntag 27.12. */
const MONDAY = "2026-12-21";
const TUESDAY = "2026-12-22";
const SUNDAY = "2026-12-27";
const MORNING = 7 * 60 + 5;
const EVENING = 19 * 60;

function prefs(overrides: Partial<PushPrefs> = {}): PushPrefs {
  return { ...DEFAULT_PUSH_PREFS, ...overrides };
}

function context(overrides: Partial<TriggerContext> = {}): TriggerContext {
  return {
    dayKey: TUESDAY,
    weekKey: "2026-W52",
    minuteOfDay: MORNING,
    prefs: prefs(),
    dueTasks: [],
    wasteToday: [],
    weekDraw: { event: null, ownTitles: [] },
    tv: { online: false, screenOn: false, paused: false, controllerActive: false },
    budget: null,
    ...overrides,
  };
}

describe("Auslöser-Schalter", () => {
  it("hat genau die fünf Auslöser mit eigenen Schaltern", () => {
    expect(TRIGGER_DEFS.map((entry) => [entry.key, entry.label])).toEqual([
      ["due", "Aufgabe heute fällig"],
      ["waste", "Müll rausstellen"],
      ["weekDraw", "Wochenzug startet oder endet"],
      ["tvFree", "TV läuft, Fernbedienung frei"],
      ["budget", "Essensbudget"],
    ]);
    expect(TRIGGER_DEFS.map((entry) => entry.field)).toEqual([
      "dueToday",
      "waste",
      "weekDraw",
      "tvFree",
      "budget",
    ]);
  });

  it("ist ohne Einstellung für alle Auslöser an", () => {
    for (const entry of TRIGGER_DEFS) {
      expect(triggerEnabled(DEFAULT_PUSH_PREFS, entry.key)).toBe(true);
    }
  });

  it("lässt jeden Auslöser einzeln abschalten", () => {
    expect(triggerEnabled(prefs({ tvFree: false }), "tvFree")).toBe(false);
    expect(triggerEnabled(prefs({ budget: false }), "budget")).toBe(false);
    expect(triggerEnabled(prefs({ dueToday: false }), "due")).toBe(false);
    expect(triggerEnabled(prefs({ weekDraw: false }), "weekDraw")).toBe(false);
    expect(triggerEnabled(prefs({ waste: false }), "waste")).toBe(false);
  });
});

describe("Aufgabe heute fällig", () => {
  it("schickt morgens je eigener Aufgabe genau eine Nachricht", () => {
    const runs = buildTriggerDrafts(
      context({
        dueTasks: [
          { id: "t1", title: "Küche wischen" },
          { id: "t2", title: "Bad putzen" },
        ],
      }),
    );
    expect(runs.map((run) => run.runKind)).toEqual(["due:t1", "due:t2"]);
    expect(runs.map((run) => run.draft.body)).toEqual([
      "Heute fällig: Küche wischen",
      "Heute fällig: Bad putzen",
    ]);
    expect(runs.every((run) => run.runDayKey === TUESDAY && run.draft.url === "/meine")).toBe(true);
    expect(new Set(runs.map((run) => run.draft.tag)).size).toBe(2);
  });

  it("schickt nichts vor 07:00, ohne Aufgabe oder mit Schalter aus", () => {
    expect(
      buildTriggerDrafts(
        context({
          minuteOfDay: 6 * 60 + 59,
          dueTasks: [{ id: "t1", title: "Küche wischen" }],
        }),
      ),
    ).toEqual([]);
    expect(buildTriggerDrafts(context())).toEqual([]);
    expect(
      buildTriggerDrafts(
        context({ prefs: prefs({ dueToday: false }), dueTasks: [{ id: "t1", title: "Küche" }] }),
      ),
    ).toEqual([]);
  });
});

describe("Müll rausstellen", () => {
  it("erinnert am Tag selbst an die Tonne", () => {
    const runs = buildTriggerDrafts(context({ wasteToday: ["Gelbe Tonne", "Rest"] }));
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({
      kind: "waste",
      runKind: "waste-day",
      runDayKey: TUESDAY,
      draft: {
        body: "Heute rausstellen: Gelbe Tonne + Rest",
        url: "/muell",
        tag: `hb-waste-day-${TUESDAY}`,
      },
    });
  });

  it("schickt nichts ohne Termin, mit Schalter aus oder vor 07:00", () => {
    expect(buildTriggerDrafts(context())).toEqual([]);
    expect(buildTriggerDrafts(context({ prefs: prefs({ waste: false }), wasteToday: ["Rest"] }))).toEqual([]);
    expect(
      buildTriggerDrafts(context({ minuteOfDay: 6 * 60, wasteToday: ["Rest"] })),
    ).toEqual([]);
  });
});

describe("Wochenzug startet oder endet", () => {
  it("startet montags ab 07:00 und endet sonntags ab 18:00", () => {
    expect(weekDrawEvent(MONDAY, MORNING)).toBe("start");
    expect(weekDrawEvent(MONDAY, 6 * 60)).toBeNull();
    expect(weekDrawEvent(SUNDAY, 17 * 60)).toBeNull();
    expect(weekDrawEvent(SUNDAY, 18 * 60)).toBe("end");
    expect(weekDrawEvent(TUESDAY, MORNING)).toBeNull();
  });

  it("nennt die eigenen Aufgaben beim Start und beim Ende", () => {
    const start = buildTriggerDrafts(
      context({
        dayKey: MONDAY,
        weekDraw: { event: "start", ownTitles: ["Küche wischen", "Müll rausbringen"] },
      }),
    );
    expect(start).toHaveLength(1);
    expect(start[0]).toMatchObject({
      kind: "weekDraw",
      runKind: "weekdraw-start",
      runDayKey: MONDAY,
      draft: {
        body: "Wochenzug startet · Deine Aufgaben: Küche wischen, Müll rausbringen",
        url: "/woche/zug",
      },
    });

    const end = buildTriggerDrafts(
      context({
        dayKey: SUNDAY,
        weekKey: "2026-W52",
        minuteOfDay: 18 * 60,
        weekDraw: { event: "end", ownTitles: ["Bad putzen"] },
      }),
    );
    expect(end).toHaveLength(1);
    expect(end[0]).toMatchObject({
      runKind: "weekdraw-end",
      draft: { body: "Wochenzug endet · Deine Aufgaben: Bad putzen" },
    });
  });

  it("schickt nichts ohne eigene Aufgaben oder mit Schalter aus", () => {
    expect(
      buildTriggerDrafts(context({ dayKey: MONDAY, weekDraw: { event: "start", ownTitles: [] } })),
    ).toEqual([]);
    expect(
      buildTriggerDrafts(
        context({
          dayKey: MONDAY,
          prefs: prefs({ weekDraw: false }),
          weekDraw: { event: "start", ownTitles: ["Küche wischen"] },
        }),
      ),
    ).toEqual([]);
  });
});

describe("TV läuft und Fernbedienung ist frei", () => {
  const freeTv = { online: true, screenOn: true, paused: false, controllerActive: false };

  it("meldet sich abends, wenn der TV läuft und niemand steuert", () => {
    const runs = buildTriggerDrafts(context({ minuteOfDay: EVENING, tv: freeTv }));
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({
      kind: "tvFree",
      runKind: "tv-free",
      runDayKey: TUESDAY,
      draft: {
        body: "TV läuft. Die Fernbedienung ist frei.",
        url: "/fernbedienung",
        tag: `hb-tvfree-${TUESDAY}`,
      },
    });
  });

  it("schweigt, wenn der TV aus ist, pausiert, jemand steuert, es nicht Abend ist oder der Schalter aus ist", () => {
    for (const tv of [
      { ...freeTv, online: false },
      { ...freeTv, screenOn: false },
      { ...freeTv, paused: true },
      { ...freeTv, controllerActive: true },
    ]) {
      expect(buildTriggerDrafts(context({ minuteOfDay: EVENING, tv }))).toEqual([]);
    }
    expect(buildTriggerDrafts(context({ minuteOfDay: 17 * 60, tv: freeTv }))).toEqual([]);
    expect(buildTriggerDrafts(context({ minuteOfDay: 23 * 60, tv: freeTv }))).toEqual([]);
    expect(
      buildTriggerDrafts(context({ minuteOfDay: EVENING, tv: freeTv, prefs: prefs({ tvFree: false }) })),
    ).toEqual([]);
  });
});

describe("Essensbudget", () => {
  it("meldet das gerissene Wochenziel und zu wenig Gespartes", () => {
    const over = buildTriggerDrafts(
      context({
        budget: {
          hasBudget: true,
          hasEntries: true,
          spentCents: 16000,
          budgetCents: 15000,
          savedCents: 0,
        },
      }),
    );
    expect(over).toHaveLength(1);
    expect(over[0]).toMatchObject({
      kind: "budget",
      runKind: "budget-over",
      runDayKey: "2026-W52",
      draft: { url: "/essen/budget", tag: "hb-budget-2026-W52" },
    });
    expect(over[0].draft.body).toContain("Wochenziel gerissen");

    const low = buildTriggerDrafts(
      context({
        budget: {
          hasBudget: true,
          hasEntries: true,
          spentCents: 10001,
          budgetCents: 15000,
          savedCents: 4999,
        },
      }),
    );
    expect(low).toHaveLength(1);
    expect(low[0].runKind).toBe("budget-low");
    expect(low[0].draft.body).toContain("Unter 50 € gespart");
  });

  it("schweigt ohne Budget, ohne Ausgaben, bei 50 € gespart oder mit Schalter aus", () => {
    const base = { hasBudget: true, hasEntries: true, spentCents: 10000, budgetCents: 15000, savedCents: 5000 };
    expect(buildTriggerDrafts(context({ budget: { ...base, hasBudget: false, spentCents: 0, savedCents: 0 } }))).toEqual([]);
    expect(buildTriggerDrafts(context({ budget: { ...base, hasEntries: false, spentCents: 0, savedCents: 0 } }))).toEqual([]);
    expect(buildTriggerDrafts(context({ budget: base }))).toEqual([]);
    expect(
      buildTriggerDrafts(
        context({
          prefs: prefs({ budget: false }),
          budget: { ...base, spentCents: 16000, savedCents: 0 },
        }),
      ),
    ).toEqual([]);
  });
});
