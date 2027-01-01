"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireFamily } from "../auth";
import { publishChange } from "../events";
import type { HausReaktionMeldung } from "../haus3d/reaktion";
import { roomDeleteBlocked } from "../verwalten/model";
import {
  createAreaRecord,
  createTaskRecord,
  setTaskArchived,
  updateAreaRecord,
  updateTaskRecord,
} from "../repo";
import { softDeleteTask } from "../trashData";
import { prisma } from "../db";
import {
  mayManageArea,
  mayManageTask,
  parseAreaForm,
  parseTaskForm,
  slugify,
  type AreaFormValues,
  type TaskFormValues,
} from "./taskInput";
import type { RhythmSpec } from "../rhythm";

export type ManageResult = { ok: true } | { ok: false; error: string };

function refresh(reaktion?: HausReaktionMeldung) {
  publishChange(reaktion);
  revalidatePath("/", "layout");
  revalidatePath("/verwalten");
  revalidatePath("/verwalten");
  revalidatePath("/papierkorb");
}

async function uniqueId(kind: "task" | "area", base: string): Promise<string> {
  const slug = slugify(base);
  let candidate = slug;
  let suffix = 2;
  for (;;) {
    const exists =
      kind === "task"
        ? await prisma.task.findUnique({ where: { id: candidate }, select: { id: true } })
        : await prisma.area.findUnique({ where: { id: candidate }, select: { id: true } });
    if (!exists) return candidate;
    candidate = `${slug}-${suffix}`;
    suffix += 1;
  }
}

/** Vorhandene Zusatzangaben (Monate, Saison) beim Bearbeiten erhalten. */
function mergedRhythm(
  old: {
    rhythm: string;
    monthsCsv: string | null;
    seasonFrom: string | null;
    seasonTo: string | null;
    cadence: string | null;
    everyDays?: number | null;
  },
  next: RhythmSpec,
): RhythmSpec {
  if (old.rhythm !== next.type) return next;
  return {
    ...next,
    months: old.monthsCsv
      ? old.monthsCsv
          .split(",")
          .map((value) => Number(value.trim()))
          .filter((value) => Number.isInteger(value) && value >= 1 && value <= 12)
      : null,
    seasonFrom: old.seasonFrom,
    seasonTo: old.seasonTo,
    cadence: old.cadence,
    everyDays: old.everyDays ?? next.everyDays ?? null,
  };
}

export async function createTaskAction(values: TaskFormValues): Promise<ManageResult> {
  const viewer = await requireFamily();
  const [areas, people] = await Promise.all([
    prisma.area.findMany({ select: { id: true, type: true } }),
    prisma.person.findMany({ where: { active: true, role: "ADMIN" }, select: { id: true } }),
  ]);
  const parsed = parseTaskForm(
    values,
    areas,
    people.map((person) => person.id),
  );
  if (!parsed.ok) return { ok: false, error: parsed.error };

  if (!mayManageTask(viewer, parsed.value)) {
    return { ok: false, error: "Private Aufgaben kann nur die zugeordnete Person anlegen." };
  }

  const id = await uniqueId("task", parsed.value.title);
  await createTaskRecord(id, parsed.value);
  // Runde 55: die Figur, der die neue Aufgabe gehört, dreht den Kopf zum Raum.
  refresh({
    art: "angelegt",
    areaId: parsed.value.areaId,
    personId: parsed.value.ownerIds[0] ?? viewer.personId,
    taskId: id,
  });
  return { ok: true };
}

export async function updateTaskAction(
  taskId: string,
  values: TaskFormValues,
): Promise<ManageResult> {
  const viewer = await requireFamily();
  const [task, areas, people] = await Promise.all([
    prisma.task.findUnique({
      where: { id: taskId },
      include: { owners: { select: { personId: true } } },
    }),
    prisma.area.findMany({ select: { id: true, type: true } }),
    prisma.person.findMany({ where: { active: true, role: "ADMIN" }, select: { id: true } }),
  ]);
  if (!task) return { ok: false, error: "Aufgabe nicht gefunden." };

  const oldOwners = task.owners.map((owner) => owner.personId);
  if (!mayManageTask(viewer, { scope: task.scope, ownerIds: oldOwners })) {
    return { ok: false, error: "Diese private Aufgabe gehört jemand anderem." };
  }

  const parsed = parseTaskForm(
    values,
    areas,
    people.map((person) => person.id),
  );
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (!mayManageTask(viewer, parsed.value)) {
    return { ok: false, error: "Private Aufgaben kann nur die zugeordnete Person pflegen." };
  }

  await updateTaskRecord(taskId, {
    ...parsed.value,
    rhythm: mergedRhythm(task, parsed.value.rhythm),
  });
  refresh();
  return { ok: true };
}

export async function archiveTaskAction(taskId: string, archived: boolean): Promise<ManageResult> {
  const viewer = await requireFamily();
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { owners: { select: { personId: true } } },
  });
  if (!task) return { ok: false, error: "Aufgabe nicht gefunden." };
  if (
    !mayManageTask(viewer, {
      scope: task.scope,
      ownerIds: task.owners.map((owner) => owner.personId),
    })
  ) {
    return { ok: false, error: "Diese private Aufgabe gehört jemand anderem." };
  }

  await setTaskArchived(taskId, archived);
  refresh();
  return { ok: true };
}

/** Aufgabe in den Papierkorb: 30 Tage zurückholbar, Punkte bleiben erhalten. */
export async function deleteTaskAction(taskId: string): Promise<ManageResult> {
  const viewer = await requireFamily();
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { owners: { select: { personId: true } } },
  });
  if (!task) return { ok: false, error: "Aufgabe nicht gefunden." };
  if (
    !mayManageTask(viewer, {
      scope: task.scope,
      ownerIds: task.owners.map((owner) => owner.personId),
    })
  ) {
    return { ok: false, error: "Diese private Aufgabe gehört jemand anderem." };
  }

  await softDeleteTask(taskId);
  refresh();
  return { ok: true };
}

export async function createAreaAction(values: AreaFormValues): Promise<ManageResult> {
  const viewer = await requireFamily();
  const people = await prisma.person.findMany({
    where: { active: true, role: "ADMIN" },
    select: { id: true },
  });
  const parsed = parseAreaForm(
    values,
    people.map((person) => person.id),
  );
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (!mayManageArea(viewer, parsed.value)) {
    return { ok: false, error: "Private Bereiche kann nur die zugeordnete Person anlegen." };
  }

  const id = await uniqueId("area", parsed.value.name);
  await createAreaRecord(id, parsed.value);
  refresh();
  return { ok: true };
}

export async function updateAreaAction(
  areaId: string,
  values: AreaFormValues,
): Promise<ManageResult> {
  const viewer = await requireFamily();
  const [area, people] = await Promise.all([
    prisma.area.findUnique({
      where: { id: areaId },
      include: { owners: { select: { personId: true } }, tasks: { select: { id: true } } },
    }),
    prisma.person.findMany({ where: { active: true, role: "ADMIN" }, select: { id: true } }),
  ]);
  if (!area) return { ok: false, error: "Bereich nicht gefunden." };

  if (
    !mayManageArea(viewer, {
      type: area.type,
      ownerIds: area.owners.map((owner) => owner.personId),
    })
  ) {
    return { ok: false, error: "Dieser private Bereich gehört jemand anderem." };
  }

  const parsed = parseAreaForm(
    values,
    people.map((person) => person.id),
  );
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (!mayManageArea(viewer, parsed.value)) {
    return { ok: false, error: "Private Bereiche kann nur die zugeordnete Person pflegen." };
  }
  if (area.type !== parsed.value.type && area.tasks.length > 0) {
    return {
      ok: false,
      error: "Ein Bereich mit Aufgaben kann nicht zwischen privat und gemeinsam wechseln.",
    };
  }

  await updateAreaRecord(areaId, parsed.value);
  refresh();
  return { ok: true };
}

/** Raum löschen: nur leer. Hängt eine Aufgabe daran, bleibt er stehen. */
export async function deleteAreaAction(areaId: string): Promise<ManageResult> {
  await requireAdmin();
  const area = await prisma.area.findUnique({
    where: { id: areaId },
    select: { id: true, _count: { select: { tasks: true } } },
  });
  if (!area) return { ok: false, error: "Der Raum fehlt. Starte eine neue Runde." };

  const blocked = roomDeleteBlocked(area._count.tasks);
  if (blocked) return { ok: false, error: blocked };

  await prisma.area.delete({ where: { id: areaId } });
  refresh();
  return { ok: true };
}

