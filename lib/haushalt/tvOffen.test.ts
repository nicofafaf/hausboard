import { describe, expect, it } from "vitest";
import { buildTvOffen, tvOffenListe } from "./tvOffen";
import type { CompletionRecord, Snapshot, TaskRecord } from "../types";

const DAY = "2026-12-29";

const personen = [
  { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
  { id: "selina", name: "Selina", role: "ADMIN", rotationOrder: 1, active: true },
  { id: "lukas", name: "Lukas", role: "ADMIN", rotationOrder: 2, active: true },
  { id: "gast", name: "Gast Max", role: "GUEST", rotationOrder: null, active: true },
];

const bereiche = [
  { id: "kueche", name: "Küche", floor: "1", floorOrder: 1, type: "SHARED" as const, ownerIds: [], sortOrder: 0 },
  { id: "wohnzimmer", name: "Wohnzimmer", floor: "1", floorOrder: 1, type: "SHARED" as const, ownerIds: [], sortOrder: 1 },
  { id: "bad_ug", name: "Bad UG", floor: "0", floorOrder: 0, type: "SHARED" as const, ownerIds: [], sortOrder: 2 },
  { id: "zimmer_lukas", name: "Zimmer Lukas", floor: "3", floorOrder: 3, type: "PRIVATE" as const, ownerIds: ["lukas"], sortOrder: 3 },
];

function aufgabe(id: string, areaId: string, title: string, rhythm: TaskRecord["rhythm"], extra: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id,
    areaId,
    scope: "SHARED",
    title,
    details: null,
    points: 1,
    mandatory: true,
    rhythm,
    ownerIds: [],
    sortOrder: 0,
    ...extra,
  };
}

function erledigt(taskId: string, completedOn: string, occurrenceKey = completedOn): CompletionRecord {
  return {
    id: `c-${taskId}-${completedOn}`,
    taskId,
    personId: "nico",
    completedOn,
    weekKey: completedOn.slice(0, 7),
    occurrenceKey,
    points: 1,
    source: "NORMAL",
    status: "CONFIRMED",
    createdAt: `${completedOn}T12:00:00.000Z`,
  };
}

function snapshot(tasks: TaskRecord[], completions: CompletionRecord[] = []): Snapshot {
  return {
    dayKey: DAY,
    people: personen,
    pauses: [],
    areas: bereiche,
    tasks,
    completions,
    onUseRequests: [],
  };
}

describe("TV-Ansicht Offen", () => {
  it("zählt offen wie das Haus und sortiert Überfällige älteste zuerst, höchstens fünf", () => {
    const view = buildTvOffen(
      snapshot(
        [
          // 12 Tage überfällig (alle 4 Wochen, zuletzt vor 40 Tagen erledigt).
          aufgabe("kueche-4w", "kueche", "Kühlschrank innen reinigen", { type: "every_4_weeks" }, { assigneeId: "selina" }),
          // 16 Tage überfällig (alle 2 Wochen, zuletzt vor 30 Tagen).
          aufgabe("wohn-2w", "wohnzimmer", "Fenster putzen", { type: "every_2_weeks" }, { assigneeId: "nico" }),
          // 4 Tage überfällig (einmalig, fällig am 25.12.).
          aufgabe("bad-once", "bad_ug", "Abfluss prüfen", { type: "once", dueOn: "2026-12-25" }),
          // 14 Tage überfällig (wöchentlich, zuletzt vor 3 Wochen erledigt).
          aufgabe("wohn-w", "wohnzimmer", "Große Wohnzimmerreinigung", { type: "weekly_rotation" }),
          // zwei weitere Überfällige: 9 Tage und 7 Tage.
          aufgabe("kueche-2", "kueche", "Backofen reinigen", { type: "every_4_weeks" }),
          aufgabe("bad-2", "bad_ug", "Dusche entkalken", { type: "every_4_weeks" }),
          // täglich: offen, nie überfällig.
          aufgabe("kueche-d", "kueche", "Arbeitsflächen abwischen", { type: "daily" }),
        ],
        [
          erledigt("kueche-4w", "2026-11-19"),
          erledigt("wohn-2w", "2026-11-29"),
          erledigt("wohn-w", "2026-12-08", "2026-W50"),
          erledigt("kueche-2", "2026-11-24"),
          erledigt("bad-2", "2026-11-22"),
        ],
      ),
    );

    expect(view.offen).toBe(7);
    expect(view.ueberfaellig).toBe(6);
    expect(view.aufgaben).toHaveLength(5);
    expect(view.aufgaben.map((a) => a.titel)).toEqual([
      "Fenster putzen", // 16 Tage
      "Große Wohnzimmerreinigung", // 14 Tage
      "Kühlschrank innen reinigen", // 12 Tage
      "Dusche entkalken", // 9 Tage
      "Backofen reinigen", // 7 Tage
    ]);
    expect(view.aufgaben[0]).toMatchObject({
      raum: "Wohnzimmer",
      wer: "Nico",
      zustand: "seit 16 Tagen",
      ueberfaelligTage: 16,
    });
    expect(view.aufgaben[2]).toMatchObject({ raum: "Küche", wer: "Selina", zustand: "seit 12 Tagen" });
    expect(["Nico", "Selina", "Lukas"]).toContain(view.aufgaben[1].wer);
    expect(view.aufgaben[3]).toMatchObject({ raum: "Bad UG", wer: "Gemeinsam", zustand: "seit 9 Tagen" });
    expect(view.aufgaben[4]).toMatchObject({ raum: "Küche", wer: "Gemeinsam", zustand: "seit 7 Tagen" });
    expect(view.aussage).toBe("6 überfällig");
    expect(view.satz).toBe("Zuerst die älteste erledigen: „Fenster putzen“.");
    // Die tägliche Aufgabe ist offen, aber nie überfällig: sie steht nur in „naechste“.
    expect(view.naechste.map((a) => a.titel)).toEqual(["Arbeitsflächen abwischen"]);
    expect(tvOffenListe(view)).toBe(view.aufgaben);
    // Die 6. überfällige Aufgabe („Abfluss prüfen“) fällt aus der Liste, bleibt aber offen gezählt.
    expect(view.aufgaben.some((a) => a.titel === "Abfluss prüfen")).toBe(false);
  });

  it("sagt „Nichts überfällig“ und zeigt die nächsten fälligen Aufgaben, ohne Gäste und ohne private Bereiche", () => {
    const view = buildTvOffen(
      snapshot([
        aufgabe("kueche-d", "kueche", "Arbeitsflächen abwischen", { type: "daily" }),
        aufgabe("wohn-w", "wohnzimmer", "Große Wohnzimmerreinigung", { type: "weekly_rotation" }),
        // Private Aufgabe und Gast-Zuständigkeit: tauchen nicht auf.
        aufgabe("privat", "zimmer_lukas", "Zimmer aufräumen", { type: "daily" }, { scope: "PRIVATE", ownerIds: ["lukas"] }),
        aufgabe("gast", "kueche", "Gast hilft beim Abwasch", { type: "weekly_rotation" }, { assigneeId: "gast" }),
      ]),
    );

    expect(view.offen).toBe(3);
    expect(view.ueberfaellig).toBe(0);
    expect(view.aufgaben).toEqual([]);
    expect(view.aussage).toBe("Nichts überfällig");
    // Nie erledigte Wochenaufgaben stehen vorn, täglich zuletzt; Gast wird zu „Gemeinsam“.
    expect(view.naechste.map((a) => a.titel)).toEqual([
      "Gast hilft beim Abwasch",
      "Große Wohnzimmerreinigung",
      "Arbeitsflächen abwischen",
    ]);
    expect(["Nico", "Selina", "Lukas"]).toContain(view.naechste[0].wer);
    expect(view.naechste[2]).toMatchObject({ raum: "Küche", wer: "Gemeinsam", zustand: "täglich fällig" });
    const text = JSON.stringify(view);
    expect(text).not.toContain("Gast Max");
    expect(text).not.toContain("Zimmer aufräumen");
    expect(view.satz.startsWith("Nichts überfällig. Als Nächstes dran: ")).toBe(true);
    expect(view.satz).toContain("Gast hilft beim Abwasch");
    expect(tvOffenListe(view)).toBe(view.naechste);
  });

  it("bleibt ruhig, wenn alles erledigt ist", () => {
    const view = buildTvOffen(
      snapshot(
        [aufgabe("kueche-d", "kueche", "Arbeitsflächen abwischen", { type: "daily" })],
        [erledigt("kueche-d", DAY, DAY)],
      ),
    );
    expect(view.offen).toBe(0);
    expect(view.ueberfaellig).toBe(0);
    expect(view.aufgaben).toEqual([]);
    expect(view.naechste).toEqual([]);
    expect(view.aussage).toBe("Nichts überfällig");
    expect(view.satz).toBe("Nichts überfällig. Alles ist erledigt.");
  });
});
