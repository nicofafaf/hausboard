import type { CharacterStyles } from "@/lib/characters/assets";
/**
 * Datenzugriffsschicht. Alle Prisma-Aufrufe der App laufen hier durch,
 * damit ein späterer Wechsel auf Postgres/D1 nur diese Datei betrifft.
 */
import { prisma } from "./db";
import { addDays, isDayKey, todayKey, weekKeyOf } from "./date";
import type { HistoryEntry } from "./haushalt/history";
import type { RhythmSpec, RhythmType } from "./rhythm";
import type { ScoreEntry } from "./haushalt/scores";
import type { PushPrefs } from "./push/prefs";
import { isTestAccountName } from "./haushalt/residents";
import { isSpecialDayKind, type SpecialDayRecord } from "./tage/days";
import {
  isWasteKind,
  isWasteRhythm,
  type WasteConfirmationView,
  type WasteExceptionView,
  type WasteKind,
  type WasteScheduleView,
  type WasteTerm,
} from "./haushalt/waste";
import { buildLegacySchedules, MUELL_KINDS } from "./muell/eineQuelle";
import type { MuellRhythmusAngabe, MuellTermin } from "./muell/karte";

/** Müllarten der Müllkarte – nur diese übernimmt eine externe Terminquelle. */
const MUELL_ART_KEYS = new Set<string>(MUELL_KINDS);
import type {
  AreaType,
  CompletionRecord,
  Scope,
  Snapshot,
  TaskRecord,
} from "./types";

type RhythmRow = {
  rhythm: string;
  monthsCsv: string | null;
  seasonFrom: string | null;
  seasonTo: string | null;
  cadence: string | null;
  dueOn?: string | null;
};

function toRhythmSpec(row: RhythmRow): RhythmSpec {
  return {
    type: row.rhythm as RhythmType,
    months: row.monthsCsv
      ? row.monthsCsv
          .split(",")
          .map((value) => Number(value.trim()))
          .filter((value) => Number.isInteger(value) && value >= 1 && value <= 12)
      : null,
    seasonFrom: row.seasonFrom,
    seasonTo: row.seasonTo,
    cadence: row.cadence,
    dueOn: row.dueOn ?? null,
  };
}

function rhythmColumns(spec: RhythmSpec) {
  return {
    rhythm: spec.type,
    monthsCsv: spec.months && spec.months.length > 0 ? spec.months.join(",") : null,
    seasonFrom: spec.seasonFrom ?? null,
    seasonTo: spec.seasonTo ?? null,
    cadence: spec.cadence ?? null,
    dueOn: spec.type === "once" ? (spec.dueOn ?? null) : null,
  };
}

function toTaskRecord(row: {
  id: string;
  areaId: string;
  scope: string;
  title: string;
  details: string | null;
  points: number;
  mandatory: boolean;
  sortOrder: number;
  rhythm: string;
  monthsCsv: string | null;
  seasonFrom: string | null;
  seasonTo: string | null;
  cadence: string | null;
  dueOn?: string | null;
  assigneeId?: string | null;
  owners: { personId: string }[];
  area: { ownerIds: string[]; type: string };
}): TaskRecord {
  const scope = row.scope as Scope;
  const ownTaskOwners = row.owners.map((owner) => owner.personId);
  // Private Aufgabe im gemeinsamen Bereich: TaskOwner schlägt Bereichs-Owner.
  const effectiveOwners =
    scope === "PRIVATE"
      ? ownTaskOwners.length > 0
        ? ownTaskOwners
        : row.area.ownerIds
      : [];

  return {
    id: row.id,
    areaId: row.areaId,
    scope,
    title: row.title,
    details: row.details,
    points: row.points,
    mandatory: row.mandatory,
    rhythm: toRhythmSpec(row),
    ownerIds: effectiveOwners,
    dueOn: row.dueOn ?? null,
    sortOrder: row.sortOrder,
    assigneeId: row.assigneeId ?? null,
  };
}

/** Ein Lesevorgang für alle drei Ansichten. */
export async function loadSnapshot(dayKey: string): Promise<Snapshot> {
  const [personRows, areaRows, taskRows, completionRows, onUseRows] = await Promise.all([
    prisma.person.findMany({
      include: { pauses: true },
      orderBy: [{ rotationOrder: "asc" }, { name: "asc" }],
    }),
    prisma.area.findMany({
      include: { owners: true },
      orderBy: [{ floorOrder: "asc" }, { sortOrder: "asc" }],
    }),
    prisma.task.findMany({
      where: { archivedAt: null, deletedAt: null },
      include: {
        owners: true,
        area: { include: { owners: true } },
      },
      orderBy: { sortOrder: "asc" },
    }),
    // 500 reichen für das Skelett; bei mehr Historie später aggregieren.
    prisma.taskCompletion.findMany({ orderBy: [{ completedOn: "desc" }], take: 500 }),
    prisma.onUseRequest.findMany({ where: { closedAt: null }, orderBy: { createdAt: "asc" } }),
  ]);

  return {
    dayKey,
    people: personRows.map((person) => ({
      id: person.id,
      name: person.name,
      role: person.role,
      rotationOrder: person.rotationOrder,
      active: person.active,
      canConfirm: person.canConfirm,
      earnsPoints: person.earnsPoints,
      getsReminders: person.getsReminders,
      expiresAt: person.expiresAt?.getTime() ?? null,
      photo: person.photo ?? null,
      avatarSeed: person.avatarSeed ?? null,
      bodyStyle: person.bodyStyle ?? null,
      hairStyle: person.hairStyle ?? null,
      beardStyle: person.beardStyle ?? null,
      browsStyle: person.browsStyle ?? null,
    })),
    pauses: personRows.flatMap((person) =>
      person.pauses.map((pause) => ({
        id: pause.id,
        personId: pause.personId,
        startsOn: pause.startsOn,
        endsOn: pause.endsOn,
        kind: pause.kind,
      })),
    ),
    areas: areaRows.map((area) => ({
      id: area.id,
      name: area.name,
      floor: area.floor,
      floorOrder: area.floorOrder,
      type: area.type as AreaType,
      ownerIds: area.owners.map((owner) => owner.personId),
      sortOrder: area.sortOrder,
    })),
    tasks: taskRows.map((task) =>
      toTaskRecord({
        ...task,
        area: {
          type: task.area.type,
          ownerIds: task.area.owners.map((owner) => owner.personId),
        },
      }),
    ),
    completions: completionRows.map(
      (completion): CompletionRecord => ({
        id: completion.id,
        taskId: completion.taskId,
        personId: completion.personId,
        completedOn: completion.completedOn,
        weekKey: completion.weekKey,
        occurrenceKey: completion.occurrenceKey,
        points: completion.points,
        source: completion.source,
        guestName: completion.guestName ?? null,
        status: completion.status,
        reportedAt: completion.reportedAt?.toISOString() ?? null,
        confirmedAt: completion.confirmedAt?.toISOString() ?? null,
        confirmedByPersonId: completion.confirmedByPersonId,
        rejectReason: completion.rejectReason,
        createdAt: completion.createdAt.toISOString(),
      }),
    ),
    onUseRequests: onUseRows.map((request) => ({
      id: request.id,
      taskId: request.taskId,
      requestedByPersonId: request.requestedByPersonId,
      createdAt: request.createdAt.toISOString(),
    })),
  };
}

export async function listPeople() {
  const rows = await prisma.person.findMany({
    orderBy: [{ rotationOrder: "asc" }, { name: "asc" }],
  });
  return rows.filter((person) => !isTestAccountName(person.name));
}

/** Geburtstage, Jahrestage und Haus-Tage, mit Namen der Person. */
export async function listSpecialDays(): Promise<SpecialDayRecord[]> {
  const rows = await prisma.specialDay.findMany({
    include: { person: { select: { name: true } } },
    orderBy: [{ month: "asc" }, { day: "asc" }, { createdAt: "asc" }],
  });
  return rows.flatMap((row) => {
    if (!isSpecialDayKind(row.kind)) return [];
    return [
      {
        id: row.id,
        personId: row.personId,
        personName: row.person?.name ?? null,
        kind: row.kind,
        title: row.title,
        day: row.day,
        month: row.month,
        year: row.year,
        gift: row.gift,
        createdByPersonId: row.createdByPersonId,
      },
    ];
  });
}

/** Minimaldaten für den Punkte-Stand (Woche + Gesamt). */
export async function loadScoreEntries(): Promise<ScoreEntry[]> {
  return prisma.taskCompletion.findMany({
    where: { status: { in: ["CONFIRMED", "AUTO"] } },
    select: { personId: true, points: true, completedOn: true },
  });
}

/** Verlauf, optional nach Person und Zeitraum gefiltert. */
export async function loadHistoryEntries(params: {
  personId: string | null;
  from: string | null;
  limit?: number;
  /** Fremde Privatbereiche bleiben auch im Verlauf maskiert. */
  viewerId?: string | null;
}): Promise<HistoryEntry[]> {
  const rows = await prisma.taskCompletion.findMany({
    where: {
      status: { in: ["CONFIRMED", "AUTO"] },
      ...(params.personId ? { personId: params.personId } : {}),
      ...(params.from ? { completedOn: { gte: params.from } } : {}),
      ...(params.viewerId
        ? {
            task: {
              OR: [
                { scope: "SHARED" },
                { owners: { some: { personId: params.viewerId } } },
                { area: { owners: { some: { personId: params.viewerId } } } },
              ],
            },
          }
        : {}),
    },
    include: {
      task: { select: { title: true, scope: true, area: { select: { name: true } } } },
      person: { select: { name: true } },
    },
    orderBy: [{ completedOn: "desc" }, { createdAt: "desc" }],
    take: params.limit ?? 400,
  });

  return rows.map((row) => ({
    id: row.id,
    taskId: row.taskId,
    taskTitle: row.task.title,
    areaName: row.task.area.name,
    personId: row.personId,
    personName: row.person.name,
    guestName: row.guestName ?? null,
    completedOn: row.completedOn,
    points: row.points,
    source: row.source,
    occurrenceKey: row.occurrenceKey,
    createdAt: row.createdAt.toISOString(),
    scope: row.task.scope as Scope,
  }));
}

export async function getCompletionById(id: string) {
  return prisma.taskCompletion.findUnique({
    where: { id },
    select: {
      id: true,
      taskId: true,
      personId: true,
      completedOn: true,
      occurrenceKey: true,
      status: true,
      points: true,
      task: { select: { title: true, scope: true, area: { select: { type: true } } } },
    },
  });
}

export async function deleteCompletionById(id: string) {
  await prisma.taskCompletion.deleteMany({ where: { id } });
}

export interface CompletionInput {
  taskId: string;
  personId: string;
  completedOn: string;
  occurrenceKey: string;
  points: number;
  source: string;
  guestName?: string | null;
  status?: string;
  reportedAt?: Date | null;
}

/** Idempotent pro Vorkommen: mehrfaches Abhaken erzeugt keine Duplikate. */
export async function recordCompletion(input: CompletionInput) {
  const status = input.status ?? "CONFIRMED";
  const reportedAt = input.reportedAt ?? (status === "PENDING" ? new Date() : null);
  return prisma.taskCompletion.upsert({
    where: {
      taskId_occurrenceKey: {
        taskId: input.taskId,
        occurrenceKey: input.occurrenceKey,
      },
    },
    update: {
      personId: input.personId,
      points: input.points,
      source: input.source,
      guestName: input.guestName ?? null,
      status,
      reportedAt,
      confirmedAt: status === "CONFIRMED" ? new Date() : null,
      rejectReason: null,
    },
    create: {
      ...input,
      status,
      reportedAt,
      weekKey: weekKeyOf(input.completedOn),
    },
  });
}

/** Eine fertig gemeldete Aufgabe bestätigen; Punkte zählen ab jetzt. */
export async function confirmCompletion(id: string, byPersonId: string) {
  return prisma.taskCompletion.update({
    where: { id },
    data: { status: "CONFIRMED", confirmedAt: new Date(), confirmedByPersonId: byPersonId },
  });
}

/** Zurückweisen: Aufgabe wird wieder offen, der Grund bleibt sichtbar. */
export async function rejectCompletion(id: string, reason: string) {
  return prisma.taskCompletion.update({
    where: { id },
    data: { status: "REJECTED", rejectReason: reason.slice(0, 120), confirmedAt: null },
  });
}

/** Nach 24 Stunden ohne Bestätigung: gilt als erledigt, markiert als AUTO. */
export async function settlePendingCompletions(now: Date = new Date()) {
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return prisma.taskCompletion.updateMany({
    where: { status: "PENDING", reportedAt: { lt: cutoff } },
    data: { status: "AUTO", confirmedAt: now },
  });
}

export interface PendingConfirmationRow {
  id: string;
  taskId: string;
  taskTitle: string;
  areaName: string;
  areaType: string;
  personId: string;
  personName: string;
  guestName: string | null;
  reportedAt: string | null;
  points: number;
}

/** Offene Bestätigungen, die dieser Betrachter bestätigen darf. */
export async function listPendingConfirmations(
  viewerId: string,
): Promise<PendingConfirmationRow[]> {
  const rows = await prisma.taskCompletion.findMany({
    where: {
      status: "PENDING",
      personId: { not: viewerId },
      task: { scope: "SHARED", area: { type: "SHARED" } },
    },
    include: {
      task: { select: { title: true, area: { select: { name: true, type: true } } } },
      person: { select: { name: true } },
    },
    orderBy: { reportedAt: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    taskId: row.taskId,
    taskTitle: row.task.title,
    areaName: row.task.area.name,
    areaType: row.task.area.type,
    personId: row.personId,
    personName: row.person.name,
    guestName: row.guestName ?? null,
    reportedAt: row.reportedAt?.toISOString() ?? null,
    points: row.points,
  }));
}

/** Anzahl offener Bestätigungen für die Anzeige (ohne eigene Meldungen). */
export async function countPendingConfirmations(viewerId: string): Promise<number> {
  return prisma.taskCompletion.count({
    where: {
      status: "PENDING",
      personId: { not: viewerId },
      task: { scope: "SHARED", area: { type: "SHARED" } },
    },
  });
}

/** Alle offenen Bestätigungen – für den Fernseher, ohne Personenbezug. */
export async function countAllPendingConfirmations(): Promise<number> {
  return prisma.taskCompletion.count({ where: { status: "PENDING" } });
}

// --- Tausch, Übernahme, Joker, Abwesenheit, Nachrichten ----------------------

export async function setTaskAssignee(taskId: string, personId: string | null) {
  return prisma.task.update({ where: { id: taskId }, data: { assigneeId: personId } });
}

export async function createHandover(input: {
  taskId: string;
  fromPersonId: string;
  toPersonId: string;
}) {
  const open = await prisma.taskHandover.findFirst({
    where: { taskId: input.taskId, status: "PENDING" },
  });
  if (open) return open;
  return prisma.taskHandover.create({ data: input });
}

export async function getHandover(id: string) {
  return prisma.taskHandover.findUnique({ where: { id } });
}

export async function resolveHandover(id: string, status: "ACCEPTED" | "DECLINED") {
  return prisma.taskHandover.update({
    where: { id },
    data: { status, resolvedAt: new Date() },
  });
}

export async function listOpenHandovers(personId: string) {
  return prisma.taskHandover.findMany({
    where: { toPersonId: personId, status: "PENDING" },
    orderBy: { createdAt: "asc" },
  });
}

export async function listHandoversForTask(taskId: string) {
  return prisma.taskHandover.findMany({
    where: { taskId, status: "PENDING" },
    orderBy: { createdAt: "asc" },
  });
}

/** Joker gutschreiben, wenn jemand für eine andere Person gearbeitet hat. */
export async function awardJoker(input: {
  personId: string;
  taskId: string;
  dayKey: string;
}) {
  const existing = await prisma.joker.findFirst({
    where: { personId: input.personId, earnedOnTaskId: input.taskId, earnedOn: input.dayKey },
  });
  if (existing) return existing;
  return prisma.joker.create({
    data: {
      personId: input.personId,
      earnedOnTaskId: input.taskId,
      earnedOn: input.dayKey,
    },
  });
}

export async function countJokers(personId: string): Promise<number> {
  return prisma.joker.count({ where: { personId, usedAt: null } });
}

export async function listJokers(personId: string) {
  return prisma.joker.findMany({
    where: { personId },
    orderBy: [{ usedAt: "asc" }, { createdAt: "desc" }],
  });
}

/** Einen Joker einlösen: die Aufgabe gilt als erledigt, Punkte bleiben. */
export async function useJoker(personId: string, taskId: string) {
  const joker = await prisma.joker.findFirst({
    where: { personId, usedAt: null },
    orderBy: { createdAt: "asc" },
  });
  if (!joker) return null;
  return prisma.joker.update({
    where: { id: joker.id },
    data: { usedOnTaskId: taskId, usedAt: new Date() },
  });
}

export async function addNotice(input: {
  personId: string | null;
  personName: string;
  text: string;
  kind: string;
}) {
  return prisma.houseNotice.create({ data: input });
}

export async function listNotices(limit = 6) {
  return prisma.houseNotice.findMany({ orderBy: { createdAt: "desc" }, take: limit });
}

export async function setAbsence(input: {
  personId: string;
  kind: string;
  startsOn: string;
  endsOn: string | null;
}) {
  await prisma.personPause.updateMany({
    where: { personId: input.personId, endsOn: null },
    data: { endsOn: input.startsOn },
  });
  return prisma.personPause.create({
    data: {
      personId: input.personId,
      kind: input.kind,
      startsOn: input.startsOn,
      endsOn: input.endsOn,
    },
  });
}

export async function endAbsence(personId: string, dayKey: string) {
  return resumePerson(personId, dayKey);
}

export async function deleteCompletion(taskId: string, occurrenceKey: string) {
  await prisma.taskCompletion.deleteMany({ where: { taskId, occurrenceKey } });
}

export async function createOnUseRequest(taskId: string, requestedByPersonId: string | null) {
  const open = await prisma.onUseRequest.findFirst({
    where: { taskId, closedAt: null },
  });
  if (open) return open;
  return prisma.onUseRequest.create({ data: { taskId, requestedByPersonId } });
}

export async function closeOnUseRequest(id: string) {
  await prisma.onUseRequest.update({ where: { id }, data: { closedAt: new Date() } });
}

export async function reopenOnUseRequest(id: string) {
  await prisma.onUseRequest.update({ where: { id }, data: { closedAt: null } });
}

export async function pausePerson(personId: string, startsOn: string, note: string | null = null) {
  return prisma.personPause.create({ data: { personId, startsOn, note } });
}

/**
 * Pause beenden: Eine heute begonnene Pause wird entfernt, eine ältere endet
 * gestern – so ist die Person ab heute wieder regulär in der Rotation.
 */
export async function resumePerson(personId: string, dayKey: string) {
  const openPauses = await prisma.personPause.findMany({
    where: { personId, endsOn: null },
  });
  for (const pause of openPauses) {
    if (pause.startsOn >= dayKey) {
      await prisma.personPause.delete({ where: { id: pause.id } });
    } else {
      await prisma.personPause.update({
        where: { id: pause.id },
        data: { endsOn: addDays(dayKey, -1) },
      });
    }
  }
}

// --- Aufgabenkatalog pflegen ------------------------------------------------

export interface CatalogTaskRow {
  id: string;
  areaId: string;
  areaName: string;
  scope: Scope;
  title: string;
  details: string | null;
  points: number;
  rhythm: RhythmSpec;
  ownerIds: string[];
  dueOn: string | null;
  archived: boolean;
  sortOrder: number;
}

export interface CatalogAreaRow {
  id: string;
  name: string;
  floor: string;
  floorOrder: number;
  type: AreaType;
  ownerIds: string[];
  sortOrder: number;
}

/** Alle Aufgaben inklusive archivierter – nur für die Pflege-Ansicht. */
export async function loadTaskCatalog(): Promise<CatalogTaskRow[]> {
  const rows = await prisma.task.findMany({
    where: { deletedAt: null },
    include: { owners: true, area: { select: { name: true } } },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    areaId: row.areaId,
    areaName: row.area.name,
    scope: row.scope as Scope,
    title: row.title,
    details: row.details,
    points: row.points,
    rhythm: toRhythmSpec(row),
    ownerIds: row.owners.map((owner) => owner.personId),
    dueOn: row.dueOn,
    archived: row.archivedAt !== null,
    sortOrder: row.sortOrder,
  }));
}

export async function loadCatalogAreas(): Promise<CatalogAreaRow[]> {
  const rows = await prisma.area.findMany({
    include: { owners: true },
    orderBy: [{ floorOrder: "asc" }, { sortOrder: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    floor: row.floor,
    floorOrder: row.floorOrder,
    type: row.type as AreaType,
    ownerIds: row.owners.map((owner) => owner.personId),
    sortOrder: row.sortOrder,
  }));
}

export interface TaskWriteInput {
  areaId: string;
  scope: Scope;
  title: string;
  details: string | null;
  points: number;
  rhythm: RhythmSpec;
  ownerIds: string[];
}

export async function createTaskRecord(id: string, input: TaskWriteInput) {
  const max = await prisma.task.aggregate({ _max: { sortOrder: true } });
  return prisma.task.create({
    data: {
      id,
      areaId: input.areaId,
      scope: input.scope,
      title: input.title,
      details: input.details,
      points: input.points,
      mandatory: true,
      ...rhythmColumns(input.rhythm),
      sortOrder: (max._max.sortOrder ?? 0) + 1,
      owners:
        input.scope === "PRIVATE"
          ? { create: input.ownerIds.map((personId) => ({ personId })) }
          : undefined,
    },
  });
}

export async function updateTaskRecord(id: string, input: TaskWriteInput) {
  return prisma.task.update({
    where: { id },
    data: {
      areaId: input.areaId,
      scope: input.scope,
      title: input.title,
      details: input.details,
      points: input.points,
      ...rhythmColumns(input.rhythm),
      owners: {
        deleteMany: {},
        create: input.scope === "PRIVATE" ? input.ownerIds.map((personId) => ({ personId })) : [],
      },
    },
  });
}

export async function setTaskArchived(id: string, archived: boolean) {
  return prisma.task.update({
    where: { id },
    data: { archivedAt: archived ? new Date() : null },
  });
}

export interface AreaWriteInput {
  name: string;
  floor: string;
  floorOrder: number;
  type: AreaType;
  ownerIds: string[];
}

export async function createAreaRecord(id: string, input: AreaWriteInput) {
  const max = await prisma.area.aggregate({ _max: { sortOrder: true } });
  return prisma.area.create({
    data: {
      id,
      name: input.name,
      floor: input.floor,
      floorOrder: input.floorOrder,
      type: input.type,
      sortOrder: (max._max.sortOrder ?? 0) + 1,
      owners:
        input.type === "PRIVATE"
          ? { create: input.ownerIds.map((personId) => ({ personId })) }
          : undefined,
    },
  });
}

export async function updateAreaRecord(id: string, input: AreaWriteInput) {
  return prisma.area.update({
    where: { id },
    data: {
      name: input.name,
      floor: input.floor,
      floorOrder: input.floorOrder,
      type: input.type,
      owners: {
        deleteMany: {},
        create: input.type === "PRIVATE" ? input.ownerIds.map((personId) => ({ personId })) : [],
      },
    },
  });
}

// --- Einkaufsliste ----------------------------------------------------------

export interface ShoppingItemRow {
  id: string;
  name: string;
  quantity: string | null;
  category: string;
  done: boolean;
  priority: boolean;
  createdByName: string | null;
  createdAt: string;
  completedAt: string | null;
  deletedAt?: string | null;
}

export async function listShoppingItems(): Promise<ShoppingItemRow[]> {
  const rows = await prisma.shoppingItem.findMany({
    where: { deletedAt: null },
    orderBy: [{ done: "asc" }, { createdAt: "asc" }],
    include: { createdBy: { select: { name: true } } },
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    quantity: row.quantity,
    category: row.category,
    done: row.done,
    priority: row.priority,
    createdByName: row.createdBy?.name ?? null,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
  }));
}

/** Erledigte Einkäufe inklusive aufgeräumter – Grundlage für „oft gekauft“. */
export async function listShoppingHistory(limit = 200): Promise<ShoppingItemRow[]> {
  const rows = await prisma.shoppingItem.findMany({
    where: { done: true },
    orderBy: [{ completedAt: "desc" }, { createdAt: "desc" }],
    take: limit,
    include: { createdBy: { select: { name: true } } },
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    quantity: row.quantity,
    category: row.category,
    done: row.done,
    priority: row.priority,
    createdByName: row.createdBy?.name ?? null,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
  }));
}

export async function createShoppingItem(input: {
  name: string;
  quantity: string | null;
  category: string;
  personId: string;
}) {
  return prisma.shoppingItem.create({
    data: {
      name: input.name,
      quantity: input.quantity,
      category: input.category,
      createdByPersonId: input.personId,
    },
  });
}

export async function setShoppingItemPriority(id: string, priority: boolean) {
  return prisma.shoppingItem.update({
    where: { id },
    data: { priority },
  });
}

export async function setShoppingItemDone(id: string, done: boolean) {
  return prisma.shoppingItem.update({
    where: { id },
    data: { done, completedAt: done ? new Date() : null },
  });
}

export async function deleteShoppingItem(id: string) {
  await prisma.shoppingItem.updateMany({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() },
  });
}

/** Rückgängig: der weich gelöschte Eintrag kommt unverändert zurück. */
export async function restoreShoppingItem(id: string) {
  await prisma.shoppingItem.updateMany({ where: { id }, data: { deletedAt: null } });
}

/** Aufräumen löscht weich: die Häufigkeit der Vorschläge bleibt erhalten. */
export async function clearDoneShoppingItems() {
  await prisma.shoppingItem.updateMany({
    where: { done: true, deletedAt: null },
    data: { deletedAt: new Date() },
  });
}

// --- Essenskarten -----------------------------------------------------------

export interface MealIngredientRow {
  id: string;
  name: string;
  shoppingItemId: string | null;
}

export interface MealCardRow {
  id: string;
  weekKey: string;
  title: string;
  ingredients: MealIngredientRow[];
}

export async function listMealCards(weekKey: string): Promise<MealCardRow[]> {
  const rows = await prisma.mealCard.findMany({
    where: { weekKey },
    include: { ingredients: { orderBy: { sortOrder: "asc" } } },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    weekKey: row.weekKey,
    title: row.title,
    ingredients: row.ingredients.map((ingredient) => ({
      id: ingredient.id,
      name: ingredient.name,
      shoppingItemId: ingredient.shoppingItemId,
    })),
  }));
}

export async function createMealCard(input: {
  weekKey: string;
  title: string;
  personId: string;
  ingredients: string[];
}) {
  return prisma.mealCard.create({
    data: {
      weekKey: input.weekKey,
      title: input.title.slice(0, 80),
      createdByPersonId: input.personId,
      ingredients: {
        create: input.ingredients.slice(0, 20).map((name, index) => ({
          name: name.slice(0, 80),
          sortOrder: index,
        })),
      },
    },
    include: { ingredients: true },
  });
}

/** Zutat auf die Liste: Einkaufseintrag und Verknüpfung in einem Schritt. */
export async function addMealIngredientToShopping(input: {
  ingredientId: string;
  name: string;
  quantity: string | null;
  category: string;
  personId: string;
}) {
  return prisma.$transaction(async (tx) => {
    const item = await tx.shoppingItem.create({
      data: {
        name: input.name,
        quantity: input.quantity,
        category: input.category,
        createdByPersonId: input.personId,
      },
    });
    await tx.mealIngredient.update({
      where: { id: input.ingredientId },
      data: { shoppingItemId: item.id },
    });
    return item;
  });
}

// --- Joker im Zeitraum ------------------------------------------------------

export async function listJokersBetween(from: string, to: string) {
  const rows = await prisma.joker.findMany({
    where: { usedAt: { not: null } },
    select: { personId: true, usedAt: true },
  });
  return rows.flatMap((row) => {
    if (!row.usedAt) return [];
    const usedOn = todayKey(row.usedAt);
    if (usedOn < from || usedOn > to) return [];
    return [{ personId: row.personId, usedOn }];
  });
}

// --- Einstellungen ----------------------------------------------------------

export async function getSetting(key: string): Promise<string | null> {
  const row = await prisma.setting.findUnique({ where: { key } });
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string) {
  await prisma.setting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

export async function deleteSetting(key: string) {
  await prisma.setting.deleteMany({ where: { key } });
}

// --- Erinnerungen je Person -------------------------------------------------

export async function getPushPrefs(personId: string): Promise<PushPrefs> {
  const row = await prisma.pushPref.findUnique({ where: { personId } });
  return {
    minute: row?.minute ?? 19 * 60,
    tasks: row?.tasks ?? true,
    waste: row?.waste ?? true,
    weekPack: row?.weekPack ?? true,
    mealPack: row?.mealPack ?? true,
    shoppingDone: row?.shoppingDone ?? true,
    confirm: row?.confirm ?? true,
    review: row?.review ?? true,
    dueToday: row?.dueToday ?? true,
    weekDraw: row?.weekDraw ?? true,
    tvFree: row?.tvFree ?? true,
    budget: row?.budget ?? true,
  };
}

export async function savePushPrefs(personId: string, prefs: PushPrefs) {
  return prisma.pushPref.upsert({
    where: { personId },
    update: prefs,
    create: { personId, ...prefs },
  });
}

export async function listPushSubscriptions(personId: string) {
  return prisma.pushSubscription.findMany({
    where: { personId },
    orderBy: { createdAt: "asc" },
  });
}

export async function countPushSubscriptions(personId: string): Promise<number> {
  return prisma.pushSubscription.count({ where: { personId } });
}

export async function findPushSubscriptionByEndpoint(endpoint: string) {
  return prisma.pushSubscription.findUnique({ where: { endpoint } });
}

// --- Müllplan ---------------------------------------------------------------

/**
 * Eine Müllquelle: Gelesen wird nur noch `WasteAppointment` + `WasteCycle`.
 * Die alte Tabelle `WasteSchedule` bleibt als Archiv liegen und wird nicht
 * mehr gelesen. Ausnahmen wendet `wasteOccurrences` an, wie bisher.
 */
export async function listWasteSchedules(): Promise<WasteScheduleView[]> {
  const dayKey = todayKey();
  const [appointments, cycles] = await Promise.all([
    prisma.wasteAppointment.findMany({ select: { kind: true, date: true } }),
    prisma.wasteCycle.findMany({ select: { kind: true, rhythm: true, startOn: true } }),
  ]);
  return buildLegacySchedules({
    appointments: appointments.map((row) => ({ kind: row.kind, date: row.date }) as MuellTermin),
    cycles: cycles.map((row) => ({
      kind: row.kind,
      rhythm: row.rhythm,
      startOn: row.startOn,
    }) as MuellRhythmusAngabe),
    dayKey,
  });
}

/**
 * Speichert einen Rhythmus in der neuen Quelle: als `WasteCycle` oder, bei
 * „einmalig“, als einzelner Termin. Die alte Tabelle bleibt unberührt.
 */
export async function saveWasteSchedule(input: WasteScheduleView) {
  if (input.rhythm === "once") {
    await prisma.wasteCycle.deleteMany({ where: { kind: input.kind } });
    if (isDayKey(input.startOn)) {
      await prisma.wasteAppointment.upsert({
        where: { kind_date: { kind: input.kind, date: input.startOn } },
        update: {},
        create: { kind: input.kind, date: input.startOn },
      });
    }
    return;
  }
  if (!isWasteRhythm(input.rhythm)) return;
  await prisma.wasteCycle.upsert({
    where: { kind: input.kind },
    update: { rhythm: input.rhythm, startOn: input.startOn },
    create: { kind: input.kind, rhythm: input.rhythm, startOn: input.startOn },
  });
}

export async function deleteWasteSchedule(kind: WasteKind) {
  await prisma.$transaction([
    prisma.wasteCycle.deleteMany({ where: { kind } }),
    prisma.wasteAppointment.deleteMany({ where: { kind } }),
  ]);
}

/**
 * Übernimmt echte Termine einer Quelle in die neue Quelle: Sie ersetzen die
 * eingetragenen Termine und den Rhythmus dieser Müllart. Arten, die die
 * Müllkarte nicht kennt (Schadstoff, Sonstiges), werden nicht übernommen.
 */
export async function saveWasteSourceTerms(
  groups: { kind: WasteKind; terms: WasteTerm[] }[],
  meta: { note: string },
) {
  const statements = groups.flatMap((group) => {
    if (!MUELL_ART_KEYS.has(group.kind)) return [];
    const dates = [
      ...new Set(
        group.terms.filter((term) => term.active !== false && isDayKey(term.date)).map((term) => term.date),
      ),
    ].sort();
    if (dates.length === 0) return [];
    return [
      prisma.wasteAppointment.deleteMany({ where: { kind: group.kind } }),
      prisma.wasteAppointment.createMany({
        data: dates.map((date) => ({ kind: group.kind, date })),
        skipDuplicates: true,
      }),
      prisma.wasteCycle.deleteMany({ where: { kind: group.kind } }),
    ];
  });

  void meta;
  if (statements.length > 0) await prisma.$transaction(statements);
}

export async function listWasteExceptions(): Promise<WasteExceptionView[]> {
  const rows = await prisma.wasteException.findMany({
    orderBy: [{ date: "asc" }, { kind: "asc" }],
  });
  return rows.flatMap((row) => {
    if (!isWasteKind(row.kind)) return [];
    if (row.movedTo !== null && !isDayKey(row.movedTo)) return [];
    return [{ kind: row.kind, date: row.date, movedTo: row.movedTo }];
  });
}

/** Legt die Ausnahme für genau einen Abholtag an oder überschreibt sie. */
export async function saveWasteException(input: {
  kind: WasteKind;
  date: string;
  movedTo: string | null;
}) {
  return prisma.wasteException.upsert({
    where: { kind_date: { kind: input.kind, date: input.date } },
    update: { movedTo: input.movedTo },
    create: { kind: input.kind, date: input.date, movedTo: input.movedTo },
  });
}

export async function deleteWasteException(kind: WasteKind, date: string) {
  await prisma.wasteException.deleteMany({ where: { kind, date } });
}

export async function listWasteConfirmations(
  from: string,
  to: string,
): Promise<WasteConfirmationView[]> {
  const rows = await prisma.wasteConfirmation.findMany({
    where: { date: { gte: from, lte: to } },
    include: {
      putOutBy: { select: { name: true } },
      broughtInBy: { select: { name: true } },
      claimedBy: { select: { name: true } },
    },
    orderBy: { date: "asc" },
  });
  return rows.flatMap((row) => {
    if (!isWasteKind(row.kind)) return [];
    return [
      {
        kind: row.kind,
        date: row.date,
        putOutAt: row.putOutAt ? row.putOutAt.toISOString() : null,
        putOutByName: row.putOutBy?.name ?? null,
        broughtInAt: row.broughtInAt ? row.broughtInAt.toISOString() : null,
        broughtInByName: row.broughtInBy?.name ?? null,
        claimedAt: row.claimedAt ? row.claimedAt.toISOString() : null,
        claimedByName: row.claimedBy?.name ?? null,
        claimedByPersonId: row.claimedByPersonId ?? null,
      },
    ];
  });
}

/** Eine Person mit ihrer Figur – für den Editor. */
export async function loadPerson(id: string) {
  return prisma.person.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      role: true,
      active: true,
      avatarSeed: true,
      bodyStyle: true,
      hairStyle: true,
      beardStyle: true,
      browsStyle: true,
    },
  });
}

/** Figur speichern; ein leerer Wert nimmt sie wieder weg. */
export async function savePersonName(personId: string, name: string): Promise<void> {
  await prisma.person.update({ where: { id: personId }, data: { name } });
}

export async function savePersonAvatar(personId: string, seed: string | null): Promise<void> {
  // „Figur entfernen“ nimmt auch die 3D-Teile mit – sonst bliebe eine halbe Figur.
  await prisma.person.update({
    where: { id: personId },
    data:
      seed === null
        ? {
            avatarSeed: null,
            bodyStyle: null,
            hairStyle: null,
            beardStyle: null,
            browsStyle: null,
          }
        : { avatarSeed: seed },
  });
}

/** Gewählte 3D-Teile speichern – vier Bezeichner, nie ein Bild. */
export async function savePersonAvatarStyles(
  personId: string,
  styles: CharacterStyles,
): Promise<void> {
  await prisma.person.update({
    where: { id: personId },
    data: {
      bodyStyle: styles.body,
      hairStyle: styles.hair,
      beardStyle: styles.beard,
      browsStyle: styles.brows,
    },
  });
}

/** Eine aktive Familienperson – für Zusagen vom Handy oder vom TV. */
export async function findFamilyPerson(id: string) {
  return prisma.person.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      role: true,
      active: true,
      avatarSeed: true,
      bodyStyle: true,
      hairStyle: true,
      beardStyle: true,
      browsStyle: true,
    },
  });
}

/** Zusage für einen Termin: „diese Person stellt die Tonne raus“. */
export async function claimWastePickup(kind: WasteKind, date: string, personId: string) {
  return prisma.wasteConfirmation.upsert({
    where: { kind_date: { kind, date } },
    update: { claimedByPersonId: personId, claimedAt: new Date() },
    create: { kind, date, claimedByPersonId: personId, claimedAt: new Date() },
  });
}

/** Zusage zurücknehmen – der Termin bleibt sonst unberührt. */
export async function clearWasteClaim(kind: WasteKind, date: string) {
  await prisma.wasteConfirmation.updateMany({
    where: { kind, date },
    data: { claimedByPersonId: null, claimedAt: null },
  });
}

/** Idempotent: Der erste „Rausgestellt“-Eintrag bleibt stehen. */
export async function markWastePutOut(kind: WasteKind, date: string, personId: string) {
  const existing = await prisma.wasteConfirmation.findUnique({
    where: { kind_date: { kind, date } },
  });
  if (!existing) {
    await prisma.wasteConfirmation.create({
      data: { kind, date, putOutAt: new Date(), putOutByPersonId: personId },
    });
  } else if (!existing.putOutAt) {
    await prisma.wasteConfirmation.update({
      where: { id: existing.id },
      data: { putOutAt: new Date(), putOutByPersonId: personId },
    });
  }
}

/**
 * Nimmt die letzte Bestätigung eines Termins zurück: erst das Reinstellen,
 * dann das Rausstellen. Ohne offene Reinstellung verschwindet der Eintrag.
 */
export async function undoWasteConfirmation(
  kind: WasteKind,
  date: string,
): Promise<"broughtIn" | "putOut" | "none"> {
  const existing = await prisma.wasteConfirmation.findUnique({
    where: { kind_date: { kind, date } },
  });
  if (!existing) return "none";

  if (existing.broughtInAt) {
    await prisma.wasteConfirmation.update({
      where: { id: existing.id },
      data: { broughtInAt: null, broughtInByPersonId: null },
    });
    return "broughtIn";
  }

  await prisma.wasteConfirmation.deleteMany({ where: { id: existing.id } });
  return "putOut";
}

/** Nur nach dem Rausstellen möglich; der erste Eintrag bleibt stehen. */
export async function markWasteBroughtIn(kind: WasteKind, date: string, personId: string) {
  await prisma.wasteConfirmation.updateMany({
    where: { kind, date, putOutAt: { not: null }, broughtInAt: null },
    data: { broughtInAt: new Date(), broughtInByPersonId: personId },
  });
}

// --- Sicherung --------------------------------------------------------------

import type { BackupData } from "./backup";

/** Vollständige Haushaltsdaten ohne Sitzungen, Gast-Codes oder Code-Hashes. */
export async function loadBackupData(): Promise<BackupData> {
  const [
    people,
    pauses,
    areas,
    tasks,
    completions,
    onUseRequests,
    shoppingItems,
    wasteSchedules,
    wasteConfirmations,
    wasteExceptions,
  ] = await Promise.all([
    prisma.person.findMany({ orderBy: [{ rotationOrder: "asc" }, { name: "asc" }] }),
    prisma.personPause.findMany({ orderBy: { startsOn: "asc" } }),
    prisma.area.findMany({ include: { owners: true }, orderBy: [{ floorOrder: "asc" }, { sortOrder: "asc" }] }),
    prisma.task.findMany({
      include: { owners: true },
      orderBy: [{ areaId: "asc" }, { sortOrder: "asc" }],
    }),
    prisma.taskCompletion.findMany({ orderBy: [{ completedOn: "asc" }, { createdAt: "asc" }] }),
    prisma.onUseRequest.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.shoppingItem.findMany({ orderBy: { createdAt: "asc" } }),
    listWasteSchedules(),
    prisma.wasteConfirmation.findMany({ orderBy: [{ date: "asc" }, { kind: "asc" }] }),
    prisma.wasteException.findMany({ orderBy: [{ date: "asc" }, { kind: "asc" }] }),
  ]);

  return {
    people: people.map((person) => ({
      id: person.id,
      name: person.name,
      role: person.role,
      rotationOrder: person.rotationOrder,
      active: person.active,
      canConfirm: person.canConfirm,
      earnsPoints: person.earnsPoints,
      getsReminders: person.getsReminders,
      expiresAt: person.expiresAt?.getTime() ?? null,
      adult: person.adult,
      createdAt: person.createdAt.toISOString(),
    })),
    pauses: pauses.map((pause) => ({
      id: pause.id,
      personId: pause.personId,
      startsOn: pause.startsOn,
      endsOn: pause.endsOn,
      note: pause.note,
    })),
    areas: areas.map((area) => ({
      id: area.id,
      name: area.name,
      floor: area.floor,
      floorOrder: area.floorOrder,
      type: area.type,
      sortOrder: area.sortOrder,
      ownerIds: area.owners.map((owner) => owner.personId),
    })),
    tasks: tasks.map((task) => ({
      id: task.id,
      areaId: task.areaId,
      scope: task.scope as Scope,
      title: task.title,
      details: task.details,
      points: task.points,
      mandatory: task.mandatory,
      rhythm: task.rhythm,
      monthsCsv: task.monthsCsv,
      seasonFrom: task.seasonFrom,
      seasonTo: task.seasonTo,
      cadence: task.cadence,
      dueOn: task.dueOn,
      archivedAt: task.archivedAt ? task.archivedAt.toISOString() : null,
      sortOrder: task.sortOrder,
      ownerIds: task.owners.map((owner) => owner.personId),
    })),
    completions: completions.map((completion) => ({
      id: completion.id,
      taskId: completion.taskId,
      personId: completion.personId,
      completedOn: completion.completedOn,
      weekKey: completion.weekKey,
      occurrenceKey: completion.occurrenceKey,
      points: completion.points,
      source: completion.source,
      createdAt: completion.createdAt.toISOString(),
    })),
    onUseRequests: onUseRequests.map((request) => ({
      id: request.id,
      taskId: request.taskId,
      requestedByPersonId: request.requestedByPersonId,
      createdAt: request.createdAt.toISOString(),
      closedAt: request.closedAt ? request.closedAt.toISOString() : null,
    })),
    shoppingItems: shoppingItems.map((item) => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      category: item.category,
      done: item.done,
      priority: item.priority,
      createdByPersonId: item.createdByPersonId,
      createdAt: item.createdAt.toISOString(),
      completedAt: item.completedAt ? item.completedAt.toISOString() : null,
    })),
    wasteSchedules: wasteSchedules.map((schedule) => ({
      kind: schedule.kind,
      rhythm: schedule.rhythm,
      startOn: schedule.startOn,
      note: schedule.note,
    })),
    wasteConfirmations: wasteConfirmations.map((confirmation) => ({
      id: confirmation.id,
      kind: confirmation.kind,
      date: confirmation.date,
      putOutAt: confirmation.putOutAt ? confirmation.putOutAt.toISOString() : null,
      putOutByPersonId: confirmation.putOutByPersonId,
      broughtInAt: confirmation.broughtInAt ? confirmation.broughtInAt.toISOString() : null,
      broughtInByPersonId: confirmation.broughtInByPersonId,
      createdAt: confirmation.createdAt.toISOString(),
      updatedAt: confirmation.updatedAt.toISOString(),
    })),
    wasteExceptions: wasteExceptions.map((exception) => ({
      id: exception.id,
      kind: exception.kind,
      date: exception.date,
      movedTo: exception.movedTo,
      createdAt: exception.createdAt.toISOString(),
    })),
  };
}
