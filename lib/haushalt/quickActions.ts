"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireFamily } from "../auth";
import { prisma } from "../db";
import { createTaskRecord } from "../repo";
import { publishChange } from "../events";
import { parseTaskForm, slugify } from "./taskInput";

function returnPath(formData: FormData): string {
  const value = formData.get("returnTo");
  return value === "/haus" ? "/haus" : "/heute";
}

function quickFailed(formData: FormData): never {
  redirect(`${returnPath(formData)}?fehler=aufgabe`);
}

async function quickId(title: string): Promise<string> {
  const base = `schnell-${slugify(title)}`;
  let candidate = base;
  let suffix = 2;
  for (;;) {
    const exists = await prisma.task.findUnique({ where: { id: candidate }, select: { id: true } });
    if (!exists) return candidate;
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
}

/**
 * Aufgabe in einem Zug: gemeinsam, fest bei der anlegenden Person, ohne
 * Zusatzfelder. Punkte zählen deshalb normal; tägliche Aufgaben bleiben bei 0.
 */
export async function createQuickTaskAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const areas = await prisma.area.findMany({
    where: { type: "SHARED" },
    select: { id: true, type: true },
  });
  const parsed = parseTaskForm(
    {
      areaId: String(formData.get("areaId") ?? ""),
      title: String(formData.get("title") ?? ""),
      details: "",
      scope: "SHARED",
      rhythm: String(formData.get("rhythm") ?? "weekly"),
      points: String(formData.get("points") ?? "5"),
      dueOn: "",
      ownerIds: [],
    },
    areas,
    [viewer.personId],
  );
  if (!parsed.ok) quickFailed(formData);

  const id = await quickId(parsed.value.title);
  await createTaskRecord(id, parsed.value);
  await prisma.task.update({
    where: { id },
    data: { assigneeId: viewer.personId },
  });

  if (formData.get("saveTemplate") === "on") {
    await prisma.taskTemplate.create({
      data: {
        personId: viewer.personId,
        title: parsed.value.title,
        areaId: parsed.value.areaId,
        points: parsed.value.points,
        rhythm: parsed.value.rhythm.type,
      },
    });
  }

  // Runde 55: neue Aufgabe -> Figur dreht den Kopf kurz zum Raum.
  publishChange({
    art: "angelegt",
    areaId: parsed.value.areaId,
    personId: viewer.personId,
    taskId: id,
  });
  revalidatePath("/heute");
  revalidatePath("/haus");
  revalidatePath("/mein-verlauf");
  revalidatePath("/");
  redirect(returnPath(formData));
}

/** Eigene Vorlage löschen; die ID allein reicht nie. */
export async function deleteQuickTemplateAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await prisma.taskTemplate.deleteMany({ where: { id, personId: viewer.personId } });
  revalidatePath("/heute");
  revalidatePath("/haus");
}
