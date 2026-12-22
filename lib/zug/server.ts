/**
 * Datenbank-Seite des Wochenzugs: Lesen der gespeicherten Läufe und Start über
 * Prisma. Die Regeln selbst stehen in lib/zug/store.ts und lib/zug/fairness.ts.
 */
import type { Viewer } from "../access";
import { weekKeyOf, type DayKey } from "../date";
import { prisma } from "../db";
import { loadSnapshot } from "../repo";
import type { WeekDrawRecord, ZugView } from "./view";
import { buildZugView } from "./view";
import { startWeekDraw, type StartDrawResult, type WeekDrawStore } from "./store";

type DrawRow = {
  id: string;
  weekKey: string;
  run: number;
  seed: string;
  createdBy: string | null;
  createdAt: Date;
  assignments: {
    taskId: string;
    personId: string;
    title: string;
    points: number;
    scope: string;
    sortOrder: number;
  }[];
};

function toRecord(row: DrawRow): WeekDrawRecord {
  return {
    id: row.id,
    weekKey: row.weekKey,
    run: row.run,
    seed: row.seed,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    assignments: row.assignments
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((entry) => ({
        taskId: entry.taskId,
        personId: entry.personId,
        title: entry.title,
        points: entry.points,
        scope: entry.scope,
        sortOrder: entry.sortOrder,
      })),
  };
}

const INCLUDE = { assignments: { orderBy: { sortOrder: "asc" as const } } };

export const prismaWeekDrawStore: WeekDrawStore = {
  async runsForWeek(weekKey) {
    const rows = await prisma.weekDraw.findMany({
      where: { weekKey },
      select: { id: true, run: true, createdAt: true },
      orderBy: { run: "asc" },
    });
    return rows.map((row) => ({
      id: row.id,
      run: row.run,
      createdAt: row.createdAt.toISOString(),
    }));
  },
  async historyForWeeks(weekKeys) {
    if (weekKeys.length === 0) return [];
    const rows = await prisma.weekDraw.findMany({
      where: { weekKey: { in: weekKeys } },
      include: INCLUDE,
      orderBy: { run: "asc" },
    });
    return rows.map(toRecord);
  },
  async saveDraw(input) {
    const row = await prisma.weekDraw.create({
      data: {
        weekKey: input.weekKey,
        run: input.run,
        seed: input.seed,
        createdBy: input.createdBy,
        createdAt: new Date(input.createdAt),
        assignments: {
          create: input.assignments.map((entry) => ({
            taskId: entry.taskId,
            personId: entry.personId,
            title: entry.title,
            points: entry.points,
            scope: entry.scope,
            sortOrder: entry.sortOrder,
          })),
        },
      },
      include: INCLUDE,
    });
    return toRecord(row);
  },
};

/** Gültiger Lauf (höchste Nummer) und Anzahl der Läufe dieser Woche. */
export async function readWeekDrawState(
  weekKey: string,
): Promise<{ record: WeekDrawRecord | null; runsUsed: number }> {
  const rows = await prisma.weekDraw.findMany({
    where: { weekKey },
    include: INCLUDE,
    orderBy: { run: "desc" },
  });
  const runsUsed = rows.reduce((max, row) => Math.max(max, row.run), 0);
  return { record: rows[0] ? toRecord(rows[0] as DrawRow) : null, runsUsed };
}

/** Der Wochenzug dieser Woche, wie ihn TV, Handy und /woche zeigen. */
export async function loadZugView(dayKey: DayKey): Promise<ZugView> {
  const weekKey = weekKeyOf(dayKey);
  const [snapshot, state] = await Promise.all([loadSnapshot(dayKey), readWeekDrawState(weekKey)]);
  return buildZugView({
    dayKey,
    people: snapshot.people,
    draw: state.record,
    runsUsed: state.runsUsed,
  });
}

export type StartZugResult =
  | { ok: true; view: ZugView; record: WeekDrawRecord }
  | Extract<StartDrawResult, { ok: false }>;

/** Start oder einmaliger Neustart für den heutigen Tag. Rechte prüft der Store. */
export async function startZugDraw(
  viewer: Viewer | null,
  dayKey: DayKey,
  confirm: boolean,
): Promise<StartZugResult> {
  const snapshot = await loadSnapshot(dayKey);
  const result = await startWeekDraw({
    store: prismaWeekDrawStore,
    viewer,
    confirm,
    dayKey,
    people: snapshot.people,
    tasks: snapshot.tasks,
  });
  if (!result.ok) return result;
  const view = buildZugView({
    dayKey,
    people: snapshot.people,
    draw: result.record,
    runsUsed: result.runsUsed,
  });
  return { ok: true, view, record: result.record };
}
