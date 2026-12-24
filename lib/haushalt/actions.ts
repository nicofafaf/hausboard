"use server";

import { revalidatePath } from "next/cache";
import { requireFamily } from "../auth";
import { canCompleteTask, canConfirm, canEarnPoints, canSeeTask } from "../access";
import { forbidden } from "next/navigation";
import { todayKey } from "../date";
import { canUndo } from "./history";
import { publishChange } from "../events";
import type { HausReaktionMeldung } from "../haus3d/reaktion";
import { awardedPoints, occurrenceKeyFor } from "../rhythm";
import { assigneeForWeek } from "./rotation";
import {
  addNotice,
  awardJoker,
  closeOnUseRequest,
  confirmCompletion,
  countJokers,
  createHandover,
  createOnUseRequest,
  deleteCompletion,
  deleteCompletionById,
  endAbsence,
  getCompletionById,
  getHandover,
  loadSnapshot,
  pausePerson,
  recordCompletion,
  rejectCompletion,
  reopenOnUseRequest,
  resolveHandover,
  resumePerson,
  setAbsence,
  setTaskAssignee,
  useJoker,
} from "../repo";
import { earnsJoker, mayConfirm } from "./confirm";
import { buildTaskViews } from "./board";
import { isResident, residents } from "./residents";
import { openTruth } from "./wahrheit";
import { writeCloseMark } from "@/lib/tv/closeMark";
import { clearLiveCache } from "@/lib/tv/liveCache";
import { creditTaler } from "@/lib/wochenpack/store";
import { TALER_SOURCE, talerForPoints } from "@/lib/taler/rules";

function readField(formData: FormData, key: string): string {
  const value = formData.get(key);
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Formularfeld "${key}" fehlt.`);
  }
  return value;
}

function refreshAll(reaktion?: HausReaktionMeldung) {
  publishChange(reaktion);
  // Runde AM: Die gemeinsame TV-Auswertung ist nach einer Änderung veraltet.
  clearLiveCache();
  revalidatePath("/", "layout");
}

/**
 * Der gemeinsame Kern: Erledigung schreiben, Taler gutschreiben, Meldung
 * anlegen. Wer die Punkte bekommt, entscheidet der Aufrufer.
 */
async function completeTaskCore(input: {
  taskId: string;
  personId: string;
  personName: string;
  earnsPoints: boolean;
  /** Direkt buchen, ohne zweite Bestätigung (Aufgaben-Blatt). */
  confirm?: boolean;
}): Promise<{ status: "PENDING" | "CONFIRMED"; points: number }> {
  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const task = snapshot.tasks.find((item) => item.id === input.taskId);
  if (!task) throw new Error(`Aufgabe ${input.taskId} nicht gefunden.`);

  const request = snapshot.onUseRequests.find((item) => item.taskId === input.taskId) ?? null;
  const occurrenceKey = occurrenceKeyFor(task.rhythm, dayKey, request?.id ?? null);

  // Vor der Erledigung: war das die letzte Pflicht-Aufgabe? Dann merkt sich
  // der TV den Moment, auch wenn er gerade aus ist.
  const before = openTruth(buildTaskViews(snapshot));
  const wasMust = before.rows.some((row) => row.id === input.taskId && row.mustToday);
  const mustAfter = before.mustToday - (wasMust ? 1 : 0);
  const openAfter = before.count - 1;

  const assignee = assigneeForWeek(dayKey, snapshot.people, snapshot.pauses);
  const source =
    task.rhythm.type === "weekly_rotation" && assignee && assignee.id !== input.personId
      ? "TAKEOVER"
      : task.rhythm.type === "on_use"
        ? "ON_USE"
        : "NORMAL";

  const area = snapshot.areas.find((item) => item.id === task.areaId);
  // Gemeinsame Aufgabe: erst fertig melden, dann bestätigt jemand anderes.
  // Private Aufgabe: der Besitzer hakt selbst ab.
  const needsConfirmation =
    !input.confirm && task.scope === "SHARED" && area?.type === "SHARED";

  const points = input.earnsPoints ? awardedPoints(task, task.rhythm) : 0;
  const completion = await recordCompletion({
    taskId: input.taskId,
    personId: input.personId,
    completedOn: dayKey,
    occurrenceKey,
    points,
    source,
    status: needsConfirmation ? "PENDING" : "CONFIRMED",
    reportedAt: needsConfirmation ? new Date() : null,
  });
  if (!needsConfirmation) {
    await creditTaler(
      talerForPoints(points),
      `Aufgabe: ${task.title}`,
      `completion:${completion.id}`,
      TALER_SOURCE.task,
    ).catch(() => undefined);
  }

  if ((before.mustToday > 0 && mustAfter < 1) || (before.count > 0 && openAfter < 1)) {
    await writeCloseMark(dayKey, new Date()).catch(() => undefined);
  }

  if (request) await closeOnUseRequest(request.id);

  if (needsConfirmation) {
    await addNotice({
      personId: input.personId,
      personName: input.personName,
      text: `${input.personName} hat „${task.title}“ fertig gemeldet.`,
      kind: "DONE",
    });
  }

  // Runde 55: die Person, die erledigt hat, nickt einmal; der Raum leuchtet kurz.
  refreshAll({
    art: "erledigt",
    areaId: task.areaId,
    personId: input.personId,
    taskId: input.taskId,
  });
  return { status: needsConfirmation ? "PENDING" : "CONFIRMED", points };
}

/**
 * Abhaken: Punkte gehen an die angemeldete Person – die Sitzung entscheidet,
 * nicht ein verstecktes Formularfeld. Private Aufgaben nur für ihre Besitzer.
 */
export async function completeTaskAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const taskId = readField(formData, "taskId");
  const snapshot = await loadSnapshot(todayKey());
  const task = snapshot.tasks.find((item) => item.id === taskId);
  if (!task) throw new Error(`Aufgabe ${taskId} nicht gefunden.`);
  if (!canCompleteTask(task, viewer)) {
    throw new Error("Diese Aufgabe gehört zu einem privaten Bereich.");
  }
  await completeTaskCore({
    taskId,
    personId: viewer.personId,
    personName: viewer.name,
    earnsPoints: canEarnPoints(viewer),
  });
}

export interface CompleteResult {
  ok: boolean;
  message: string;
  /** Für die Bewegung danach: wer bekommt wie viele Punkte. */
  personId?: string;
  personName?: string;
  points?: number;
  /** Taler, die mit dieser Erledigung gutgeschrieben wurden (1 Punkt = 2 Taler). */
  taler?: number;
}

/**
 * Aus dem Aufgaben-Blatt: das Blatt wählt, wer es gemacht hat. Die Punkte
 * gehen an diese Person, nicht an die Sitzung.
 */
export async function completeTaskForPersonAction(
  _prev: CompleteResult | null,
  formData: FormData,
): Promise<CompleteResult> {
  const viewer = await requireFamily();
  const taskId = String(formData.get("taskId") ?? "");
  const personId = String(formData.get("personId") ?? "");
  const snapshot = await loadSnapshot(todayKey());
  const task = snapshot.tasks.find((item) => item.id === taskId);
  if (!task) return { ok: false, message: "Diese Aufgabe gibt es nicht mehr." };
  if (!canCompleteTask(task, viewer)) {
    return { ok: false, message: "Diese Aufgabe gehört zu einem privaten Bereich." };
  }
  const person = snapshot.people.find((item) => item.id === personId && isResident(item));
  if (!person) return { ok: false, message: "Diese Person gehört nicht zum Haushalt." };

  const result = await completeTaskCore({
    taskId,
    personId: person.id,
    personName: person.name,
    earnsPoints: person.earnsPoints !== false,
    // Das Blatt ist die Bestätigung: eine Person wählt, wer es gemacht hat.
    confirm: true,
  });
  const taler = result.status === "PENDING" ? 0 : talerForPoints(result.points);
  return {
    ok: true,
    message:
      result.status === "PENDING"
        ? `Fertig gemeldet. ${person.name} bekommt die Punkte nach der Bestätigung.`
        : `Erledigt. ${person.name} bekommt ${result.points} ${result.points === 1 ? "Punkt" : "Punkte"} · +${taler} Taler.`,
    personId: person.id,
    personName: person.name,
    points: result.status === "PENDING" ? 0 : result.points,
    taler,
  };
}

/**
 * Ein-Tipp-Abhaken aus der Haus-Liste: die Person ist die angemeldete Person.
 * Eigene Aktion mit einfachen Text-Argumenten, damit der Aufruf aus dem
 * Client ohne Formular sauber übertragen wird.
 */
export async function completeTaskQuickAction(
  taskId: string,
  personId: string,
): Promise<CompleteResult> {
  const formData = new FormData();
  formData.set("taskId", taskId);
  formData.set("personId", personId);
  return completeTaskForPersonAction(null, formData);
}

/** Bestätigen: nur ein anderes Haushaltsmitglied, nie die meldende Person. */
export async function confirmTaskAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  if (!canConfirm(viewer)) forbidden();
  const completionId = readField(formData, "completionId");
  const completion = await getCompletionById(completionId);
  if (!completion) throw new Error("Diese Meldung gibt es nicht mehr.");

  if (
    !mayConfirm({
      reporterId: completion.personId,
      viewerId: viewer.personId,
      areaType: completion.task.area.type,
      status: completion.status,
    })
  ) {
    throw new Error("Bestätigen kann nur ein anderes Haushaltsmitglied.");
  }

  const confirmed = await confirmCompletion(completionId, viewer.personId);
  await creditTaler(
    talerForPoints(confirmed.points),
    `Aufgabe: ${completion.task.title}`,
    `completion:${confirmed.id}`,
    TALER_SOURCE.task,
  ).catch(() => undefined);

  // Wer für eine andere Person gearbeitet hat, bekommt einen Joker.
  const snapshot = await loadSnapshot(completion.completedOn);
  const task = snapshot.tasks.find((item) => item.id === completion.taskId);
  const rotation = assigneeForWeek(completion.completedOn, snapshot.people, snapshot.pauses);
  const expected = task?.assigneeId ?? rotation?.id ?? null;
  if (earnsJoker(expected, completion.personId)) {
    await awardJoker({
      personId: completion.personId,
      taskId: completion.taskId,
      dayKey: completion.completedOn,
    });
  }

  await addNotice({
    personId: viewer.personId,
    personName: viewer.name,
    text: `${viewer.name} hat „${completion.task.title}“ bestätigt.`,
    kind: "DONE",
  });

  refreshAll();
}

/** Zurückweisen: Aufgabe wird wieder offen, der Grund bleibt als Nacharbeit. */
export async function rejectTaskAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  if (!canConfirm(viewer)) forbidden();
  const completionId = readField(formData, "completionId");
  const reason = readField(formData, "reason").trim();
  if (reason.length < 2) throw new Error("Der Grund fehlt. Gib einen kurzen Grund an.");

  const completion = await getCompletionById(completionId);
  if (!completion) throw new Error("Diese Meldung gibt es nicht mehr.");
  if (
    !mayConfirm({
      reporterId: completion.personId,
      viewerId: viewer.personId,
      areaType: completion.task.area.type,
      status: completion.status,
    })
  ) {
    throw new Error("Zurückweisen kann nur ein anderes Haushaltsmitglied.");
  }

  await rejectCompletion(completionId, reason);
  await addNotice({
    personId: viewer.personId,
    personName: viewer.name,
    text: `${viewer.name} hat „${completion.task.title}“ zurückgewiesen: ${reason}`,
    kind: "REJECT",
  });
  refreshAll();
}

/** Freie Aufgabe direkt nehmen; die Punkte gehen an die Person, die sie macht. */
export async function takeTaskAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const taskId = readField(formData, "taskId");
  const snapshot = await loadSnapshot(todayKey());
  const task = snapshot.tasks.find((item) => item.id === taskId);
  if (!task || !canSeeTask(task, viewer.personId)) {
    throw new Error("Diese Aufgabe gehört zu einem privaten Bereich.");
  }
  if (task.scope !== "SHARED") throw new Error("Private Aufgaben werden nicht geteilt.");

  await setTaskAssignee(taskId, viewer.personId);
  await addNotice({
    personId: viewer.personId,
    personName: viewer.name,
    text: `${viewer.name} übernimmt „${task.title}“.`,
    kind: "HANDOVER",
  });
  refreshAll();
}

/** Tausch anfragen: „Kannst du übernehmen?“ */
export async function requestHandoverAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const taskId = readField(formData, "taskId");
  const toPersonId = readField(formData, "personId");
  if (toPersonId === viewer.personId) throw new Error("Das ist deine eigene Aufgabe.");

  const snapshot = await loadSnapshot(todayKey());
  const task = snapshot.tasks.find((item) => item.id === taskId);
  if (!task || !canSeeTask(task, viewer.personId)) {
    throw new Error("Diese Aufgabe gehört zu einem privaten Bereich.");
  }
  const person = snapshot.people.find((item) => item.id === toPersonId && isResident(item));
  if (!person) throw new Error("Diese Person gehört nicht zum Haushalt.");

  await createHandover({ taskId, fromPersonId: viewer.personId, toPersonId });
  await addNotice({
    personId: viewer.personId,
    personName: viewer.name,
    text: `${viewer.name} fragt ${person.name}: „${task.title}“ übernehmen?`,
    kind: "HANDOVER",
  });
  refreshAll();
}

/** Antwort auf eine Tausch-Anfrage: annehmen wechselt die Zuständigkeit. */
export async function answerHandoverAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const handoverId = readField(formData, "handoverId");
  const answer = readField(formData, "answer");
  const handover = await getHandover(handoverId);
  if (!handover || handover.toPersonId !== viewer.personId) {
    throw new Error("Diese Anfrage gehört nicht zu dir.");
  }
  if (handover.status !== "PENDING") return;

  if (answer === "accept") {
    await setTaskAssignee(handover.taskId, viewer.personId);
    await resolveHandover(handoverId, "ACCEPTED");
    const snapshot = await loadSnapshot(todayKey());
    const task = snapshot.tasks.find((item) => item.id === handover.taskId);
    await addNotice({
      personId: viewer.personId,
      personName: viewer.name,
      text: `${viewer.name} übernimmt „${task?.title ?? "eine Aufgabe"}“.`,
      kind: "HANDOVER",
    });
  } else {
    await resolveHandover(handoverId, "DECLINED");
  }
  refreshAll();
}

/** Joker einlösen: eigene Aufgabe gilt als erledigt, Punkte bleiben. */
export async function redeemJokerAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const taskId = readField(formData, "taskId");
  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const task = snapshot.tasks.find((item) => item.id === taskId);
  if (!task || !canSeeTask(task, viewer.personId)) {
    throw new Error("Diese Aufgabe gehört zu einem privaten Bereich.");
  }
  if ((await countJokers(viewer.personId)) === 0) {
    throw new Error("Du hast gerade keinen Joker.");
  }

  const request = snapshot.onUseRequests.find((item) => item.taskId === taskId) ?? null;
  const occurrenceKey = occurrenceKeyFor(task.rhythm, dayKey, request?.id ?? null);
  const joker = await useJoker(viewer.personId, taskId);
  if (!joker) throw new Error("Du hast gerade keinen Joker.");

  await recordCompletion({
    taskId,
    personId: viewer.personId,
    completedOn: dayKey,
    occurrenceKey,
    points: canEarnPoints(viewer) ? awardedPoints(task, task.rhythm) : 0,
    source: "JOKER",
    status: "CONFIRMED",
  });
  await addNotice({
    personId: viewer.personId,
    personName: viewer.name,
    text: `${viewer.name} löst einen Joker für „${task.title}“ ein.`,
    kind: "DONE",
  });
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

  const person = snapshot.people.find((item) => item.id === personId && isResident(item));
  if (!person) throw new Error("Diese Person gehört nicht zum Haushalt.");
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
    points: person.earnsPoints ? awardedPoints(task, task.rhythm) : 0,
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
  if (!residents(snapshot.people).some((person) => person.id === personId)) {
    throw new Error(`Person ${personId} gehört nicht zum Haushalt.`);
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

/** Abwesenheit mit Zeitraum: gemeinsame Aufgaben werden freigegeben. */
export async function setAbsenceAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const personId = readField(formData, "personId");
  const kind = readField(formData, "kind");
  const from = readField(formData, "from");
  const to = formData.get("to");

  if (viewer.role !== "ADMIN" && viewer.personId !== personId) {
    throw new Error("Abwesenheit kann nur die eigene Person oder der Admin setzen.");
  }
  if (!["SICK", "VACATION", "AWAY"].includes(kind)) {
    throw new Error("Der Grund fehlt. Wähle krank, Urlaub oder unterwegs.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) throw new Error("Der Starttag fehlt. Wähle einen Tag.");
  const endsOn = typeof to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : null;
  if (endsOn && endsOn < from) throw new Error("Das Ende liegt vor dem Start.");

  await setAbsence({ personId, kind, startsOn: from, endsOn });
  refreshAll();
}

export async function endAbsenceAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const personId = readField(formData, "personId");
  if (viewer.role !== "ADMIN" && viewer.personId !== personId) {
    throw new Error("Abwesenheit kann nur die eigene Person oder der Admin beenden.");
  }
  await endAbsence(personId, todayKey());
  refreshAll();
}
