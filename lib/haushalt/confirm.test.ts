import { describe, expect, it } from "vitest";
import {
  autoConfirmDue,
  earnsJoker,
  isSettled,
  mayConfirm,
  pendingSinceLabel,
  rejectHint,
  statusLabel,
} from "./confirm";
import { buildTaskViews } from "./board";
import type { AreaRecord, CompletionRecord, Snapshot, TaskRecord } from "../types";

const DAY = "2026-12-11";

const area = (overrides: Partial<AreaRecord> & Pick<AreaRecord, "id">): AreaRecord => ({
  name: overrides.id,
  floor: "1",
  floorOrder: 1,
  type: "SHARED",
  ownerIds: [],
  sortOrder: 0,
  ...overrides,
});

const task = (overrides: Partial<TaskRecord> & Pick<TaskRecord, "id" | "areaId">): TaskRecord => ({
  scope: "SHARED",
  title: overrides.id,
  details: null,
  points: 5,
  mandatory: true,
  rhythm: { type: "daily" },
  ownerIds: [],
  sortOrder: 0,
  ...overrides,
});

const completion = (
  overrides: Partial<CompletionRecord> & Pick<CompletionRecord, "taskId" | "personId">,
): CompletionRecord => ({
  id: `c-${overrides.taskId}`,
  completedOn: DAY,
  weekKey: "2026-W50",
  occurrenceKey: DAY,
  points: 5,
  source: "NORMAL",
  status: "PENDING",
  reportedAt: `${DAY}T08:00:00.000Z`,
  confirmedAt: null,
  confirmedByPersonId: null,
  rejectReason: null,
  createdAt: `${DAY}T08:00:00.000Z`,
  ...overrides,
});

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  dayKey: DAY,
  people: [
    { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
    { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
    { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: true },
  ],
  pauses: [],
  areas: [area({ id: "kueche", name: "Küche" })],
  tasks: [task({ id: "t1", areaId: "kueche" })],
  completions: [],
  onUseRequests: [],
  ...overrides,
});

describe("Bestätigungs-Regeln", () => {
  it("nur ein anderes Haushaltsmitglied bestätigt, nie die meldende Person", () => {
    const base = { reporterId: "nico", areaType: "SHARED", status: "PENDING" };
    expect(mayConfirm({ ...base, viewerId: "selina" })).toBe(true);
    expect(mayConfirm({ ...base, viewerId: "nico" })).toBe(false);
    expect(mayConfirm({ ...base, viewerId: "selina", areaType: "PRIVATE" })).toBe(false);
    expect(mayConfirm({ ...base, viewerId: "selina", status: "CONFIRMED" })).toBe(false);
  });

  it("bestätigt nach 24 Stunden automatisch, vorher nicht", () => {
    const now = new Date("2026-12-11T12:00:00.000Z").getTime();
    expect(autoConfirmDue("2026-12-10T13:00:00.000Z", now)).toBe(false);
    expect(autoConfirmDue("2026-12-10T11:00:00.000Z", now)).toBe(true);
    expect(autoConfirmDue(null, now)).toBe(false);
  });

  it("formuliert Nacharbeit und Status ruhig", () => {
    expect(rejectHint("  Flecken noch da ")).toBe("Nacharbeit: Flecken noch da");
    expect(rejectHint("   ")).toBe("Nacharbeit");
    expect(statusLabel("AUTO")).toBe("ohne Bestätigung");
    expect(statusLabel("PENDING")).toBe("wartet auf Bestätigung");
    expect(pendingSinceLabel("2026-12-11T09:00:00.000Z", new Date("2026-12-11T12:00:00.000Z").getTime())).toBe(
      "seit 3 Stunden",
    );
  });

  it("alte Zeilen ohne Status gelten als bestätigt", () => {
    expect(isSettled(undefined)).toBe(true);
    expect(isSettled("PENDING")).toBe(false);
  });

  it("ein Joker entsteht nur, wenn jemand für eine andere Person arbeitet", () => {
    expect(earnsJoker("selina", "nico")).toBe(true);
    expect(earnsJoker("nico", "nico")).toBe(false);
    expect(earnsJoker(null, "nico")).toBe(false);
  });
});

describe("Bestätigung im Aufgabenstand", () => {
  it("eine fertig gemeldete Aufgabe verlässt die offene Liste", () => {
    const view = buildTaskViews(snapshot({ completions: [completion({ taskId: "t1", personId: "nico" })] }));
    expect(view[0]).toMatchObject({
      status: "pending",
      due: false,
      completedInPeriod: false,
      pendingById: "nico",
      statusLabel: "wartet auf Bestätigung",
    });
  });

  it("nach Bestätigung zählt sie als erledigt", () => {
    const view = buildTaskViews(
      snapshot({
        completions: [
          completion({
            taskId: "t1",
            personId: "nico",
            status: "CONFIRMED",
            confirmedByPersonId: "selina",
          }),
        ],
      }),
    );
    expect(view[0]).toMatchObject({ status: "done", completedInPeriod: true, statusLabel: "erledigt" });
  });

  it("nach 24 Stunden ohne Bestätigung gilt sie als erledigt, markiert als AUTO", () => {
    const view = buildTaskViews(
      snapshot({
        completions: [completion({ taskId: "t1", personId: "nico", status: "AUTO" })],
      }),
    );
    expect(view[0]).toMatchObject({ status: "done", statusLabel: "ohne Bestätigung" });
  });

  it("Zurückweisen setzt die Aufgabe auf offen, mit Nacharbeit", () => {
    const view = buildTaskViews(
      snapshot({
        completions: [
          completion({
            taskId: "t1",
            personId: "nico",
            status: "REJECTED",
            rejectReason: "Flecken noch da",
          }),
        ],
      }),
    );
    expect(view[0]).toMatchObject({
      status: "rejected",
      due: true,
      completedInPeriod: false,
      rejectReason: "Flecken noch da",
    });
    expect(view[0].statusReason).toBe("Nacharbeit: Flecken noch da");
  });

  it("private Aufgaben bestätigt der Besitzer selbst", () => {
    const view = buildTaskViews(
      snapshot({
        areas: [area({ id: "bad", name: "Bad", type: "PRIVATE", ownerIds: ["selina"] })],
        tasks: [task({ id: "p1", areaId: "bad", scope: "PRIVATE", ownerIds: ["selina"] })],
        completions: [
          completion({ taskId: "p1", personId: "selina", status: "CONFIRMED", occurrenceKey: DAY }),
        ],
      }),
    );
    expect(view[0]).toMatchObject({ status: "done", completedInPeriod: true });
  });

  it("Tausch: die feste Zuständigkeit schlägt die Rotation und trägt den neuen Namen", () => {
    // Nach einem angenommenen Tausch steht die Aufgabe bei Lukas, nicht bei der Rotation.
    const view = buildTaskViews(
      snapshot({ tasks: [task({ id: "t1", areaId: "kueche", assigneeId: "lukas" })] }),
    );
    expect(view[0].assigneeId).toBe("lukas");
    expect(view[0].assigneeName).toBe("Lukas");
  });

  it("Übernahme: eine freie gemeinsame Aufgabe hat noch niemanden", () => {
    const view = buildTaskViews(snapshot({ tasks: [task({ id: "t1", areaId: "kueche" })] }));
    expect(view[0].assigneeId).toBeNull();
    expect(view[0].scope).toBe("SHARED");
    expect(view[0].due || view[0].voluntary).toBe(true);
  });

  it("wer abwesend ist, gibt gemeinsame Aufgaben frei und sammelt keine Rückstände", () => {
    const view = buildTaskViews(
      snapshot({
        tasks: [task({ id: "t1", areaId: "kueche", assigneeId: "selina" })],
        pauses: [{ id: "p", personId: "selina", startsOn: "2026-12-01", endsOn: null, kind: "SICK" }],
        completions: [completion({ taskId: "t1", personId: "selina", status: "CONFIRMED", completedOn: "2026-11-01", occurrenceKey: "2026-11-01" })],
      }),
    );
    expect(view[0]).toMatchObject({ released: true, assigneeId: null, overdue: false });
  });
});
