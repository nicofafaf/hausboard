"use server";

import { revalidatePath } from "next/cache";
import { requireFamily } from "../auth";
import { canCompleteTask, canSeeTask } from "../access";
import { todayKey } from "../date";
import { canUndo } from "./history";
import { publishChange } from "../events";
import { awardedPoints, occurrenceKeyFor } from "../rhythm";
import { assigneeForWeek } from "./rotation";
import {
  closeOnUseRequest,
  createOnUseRequest,
  deleteCompletion,
  deleteCompletionById,
  getCompletionById,
  loadSnapshot,
  pausePerson,
  recordCompletion,
  reopenOnUseRequest,
  resumePerson,
} from "../repo";

function readField(formData: FormData, key: string): string {
  const value = formData.get(key);
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Formularfeld "${key}" fehlt.`);
  }
  return value;
}

function refreshAll() {
  publishChange();
  revalidatePath("/", "layout");
}

/**
 * Abhaken: Punkte gehen an die angemeldete Person – die Sitzung entscheidet,
 * nicht ein verstecktes Formularfeld. Private Aufgaben nur für ihre Besitzer.
 */
export async function completeTaskAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const dayKey = todayKey();
  const taskId = readField(formData, "taskId");

  const snapshot = await loadSnapshot(dayKey);
  const task = snapshot.tasks.find((item) => item.id === taskId);
  if (!task) throw new Error(`Aufgabe ${taskId} nicht gefunden.`);
  if (!canCompleteTask(task, viewer)) {
    throw new Error("Diese Aufgabe gehört zu einem privaten Bereich.");
  }

  const request = snapshot.onUseRequests.find((item) => item.taskId === taskId) ?? null;
  const occurrenceKey = occurrenceKeyFor(task.rhythm, dayKey, request?.id ?? null);

  const assignee = assigneeForWeek(dayKey, snapshot.people, snapshot.pauses);
  const source =
    task.rhythm.type === "weekly_rotation" && assignee && assignee.id !== viewer.personId
      ? "TAKEOVER"
      : task.rhythm.type === "on_use"
        ? "ON_USE"
        : "NORMAL";

  await recordCompletion({
    taskId,
    personId: viewer.personId,
    completedOn: dayKey,
    occurrenceKey,
    points: awardedPoints(task, task.rhythm),
    source,
  });

  if (request) await closeOnUseRequest(request.id);

  refreshAll();
}

/**
 * Weiterreichen: eine andere aktive Person übernimmt die Aufgabe. Die
 * Erledigung wird auf diese Person gebucht – nicht stillschweigend auf die
 * angemeldete Person.
 */
export async function handOverTaskAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const dayKey = todayKey();
  const taskId = readField(formData, "taskId");
  const personId = readField(formData, "personId");

  const snapshot = await loadSnapshot(dayKey);
  const task = snapshot.tasks.find((item) => item.id === taskId);
  if (!task) throw new Error(`Aufgabe ${taskId} nicht gefunden.`);
  if (!canCompleteTask(task, viewer)) {
    throw new Error("Diese Aufgabe gehört zu einem privaten Bereich.");
  }

  const person = snapshot.people.find((item) => item.id === personId && item.active);
  if (!person) throw new Error("Diese Person ist nicht aktiv.");
  if (!canSeeTask(task, person.id)) {
    throw new Error("Diese Aufgabe gehört zu einem privaten Bereich.");
  }

  const request = snapshot.onUseRequests.find((item) => item.taskId === taskId) ?? null;
  const occurrenceKey = occurrenceKeyFor(task.rhythm, dayKey, request?.id ?? null);

  await recordCompletion({
    taskId,
    personId: person.id,
    completedOn: dayKey,
    occurrenceKey,
    points: awardedPoints(task, task.rhythm),
    source: "TAKEOVER",
  });

  if (request) await closeOnUseRequest(request.id);

  refreshAll();
}

/** Erledigung des aktuellen Vorkommens zurücknehmen. */
export async function undoTaskAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const taskId = readField(formData, "taskId");
  const occurrenceKey = readField(formData, "occurrenceKey");

  const snapshot = await loadSnapshot(todayKey());
  const task = snapshot.tasks.find((item) => item.id === taskId);
  if (!task || !canSeeTask(task, viewer.personId)) {
    throw new Error("Diese Aufgabe gehört zu einem privaten Bereich.");
  }

  await deleteCompletion(taskId, occurrenceKey);
  if (occurrenceKey.startsWith("on_use:")) {
    await reopenOnUseRequest(occurrenceKey.slice("on_use:".length));
  }

  refreshAll();
}

/**
 * Verlauf-Korrektur: Erledigungen von heute und gestern zurücknehmen,
 * damit ein Fehlklick nicht in der Historie klebt.
 */
export async function undoCompletionByIdAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const completionId = readField(formData, "completionId");
  const completion = await getCompletionById(completionId);
  if (!completion) return;

  const snapshot = await loadSnapshot(todayKey());
  const task = snapshot.tasks.find((item) => item.id === completion.taskId);
  if (!task || !canSeeTask(task, viewer.personId)) {
    throw new Error("Diese Aufgabe gehört zu einem privaten Bereich.");
  }

  if (!canUndo(completion.completedOn, todayKey())) {
    throw new Error("Nur Erledigungen von heute oder gestern können zurückgenommen werden.");
  }

  await deleteCompletionById(completionId);
  if (completion.occurrenceKey.startsWith("on_use:")) {
    await reopenOnUseRequest(completion.occurrenceKey.slice("on_use:".length));
  }

  refreshAll();
}

/** on_use: Aufgabe manuell in "Heute" anfordern. */
export async function triggerOnUseAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const taskId = readField(formData, "taskId");

  const snapshot = await loadSnapshot(todayKey());
  const task = snapshot.tasks.find((item) => item.id === taskId);
  if (!task || !canSeeTask(task, viewer.personId)) {
    throw new Error("Diese Aufgabe gehört zu einem privaten Bereich.");
  }

  await createOnUseRequest(taskId, viewer.personId);
  refreshAll();
}

/** Person pausieren (Urlaub/krank) – offen, bis sie wieder aktiviert wird. */
export async function pausePersonAction(formData: FormData): Promise<void> {
  await requireFamily();
  const personId = readField(formData, "personId");
  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  if (!snapshot.people.some((person) => person.id === personId)) {
    throw new Error(`Person ${personId} nicht gefunden.`);
  }
  const alreadyPaused = snapshot.pauses.some(
    (pause) =>
      pause.personId === personId &&
      pause.startsOn <= dayKey &&
      (pause.endsOn === null || pause.endsOn >= dayKey),
  );
  if (!alreadyPaused) await pausePerson(personId, dayKey);
  refreshAll();
}

export async function resumePersonAction(formData: FormData): Promise<void> {
  await requireFamily();
  const personId = readField(formData, "personId");
  await resumePerson(personId, todayKey());
  refreshAll();
}
