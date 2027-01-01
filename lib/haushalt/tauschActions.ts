"use server";

/**
 * W5 P7: Server-Aktionen für den Tausch zu zweit. Anfragen legt an, wer die
 * Aufgabe gerade hat; bestätigen müssen beide Beteiligten. Erst mit der
 * zweiten Bestätigung wechselt die Zuständigkeit, und ein Chronik-Eintrag
 * (Hausnotiz mit Art TAUSCH) entsteht.
 */
import { revalidatePath } from "next/cache";
import { requireFamily } from "../auth";
import { todayKey } from "../date";
import { publishChange } from "../events";
import { clearLiveCache } from "../tv/liveCache";
import { addNotice, createHandover, loadSnapshot, resolveHandover, setTaskAssignee } from "../repo";
import { isResident } from "./residents";
import {
  neuerZustaendiger,
  tauschAblehnen,
  tauschBestaetigen,
  tauschChronikText,
  tauschStatus,
} from "./tausch";
import { prisma } from "../db";

function lese(formData: FormData, feld: string): string {
  return String(formData.get(feld) ?? "").trim();
}

function refreshAll() {
  publishChange();
  clearLiveCache();
  revalidatePath("/", "layout");
}

/** Tausch anfragen: „Tauschst du diese Aufgabe mit mir?“ */
export async function tauschAnfragenAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const taskId = lese(formData, "taskId");
  const toPersonId = lese(formData, "personId");
  if (!toPersonId || toPersonId === viewer.personId) throw new Error("Das ist deine eigene Aufgabe.");

  const snapshot = await loadSnapshot(todayKey());
  const task = snapshot.tasks.find((item) => item.id === taskId);
  if (!task) throw new Error("Diese Aufgabe gibt es nicht mehr.");
  if (task.assigneeId !== viewer.personId) {
    throw new Error("Tauschen kann nur, wer die Aufgabe gerade hat.");
  }
  const target = snapshot.people.find((person) => person.id === toPersonId && isResident(person));
  if (!target) throw new Error("Diese Person gehört nicht zum Haushalt.");

  await prisma.taskHandover.updateMany({
    where: { taskId, status: "PENDING" },
    data: { status: "DECLINED", resolvedAt: new Date() },
  });
  await createHandover({ taskId, fromPersonId: viewer.personId, toPersonId });
  await addNotice({
    personId: viewer.personId,
    personName: viewer.name,
    text: `${viewer.name} fragt ${target.name}: Tausch für „${task.title}“?`,
    kind: "HANDOVER",
  });
  refreshAll();
}

/** Bestätigen: beide Beteiligten je einmal; die zweite Bestätigung schließt ab. */
export async function tauschBestaetigenAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const handoverId = lese(formData, "handoverId");
  const anfrage = await prisma.taskHandover.findUnique({ where: { id: handoverId } });
  if (!anfrage) throw new Error("Diese Tauschanfrage gibt es nicht mehr.");

  const antwort = tauschBestaetigen(anfrage, viewer.personId, new Date());
  if (!antwort.ok) {
    if (antwort.grund === "fremd") throw new Error("Diese Anfrage gehört nicht zu dir.");
    return;
  }
  const { naechster, abgeschlossen } = antwort;
  await prisma.taskHandover.update({
    where: { id: handoverId },
    data: {
      fromConfirmedAt: naechster.fromConfirmedAt ? new Date(naechster.fromConfirmedAt) : null,
      toConfirmedAt: naechster.toConfirmedAt ? new Date(naechster.toConfirmedAt) : null,
    },
  });
  if (!abgeschlossen) {
    refreshAll();
    return;
  }

  // Beide haben bestätigt: Zuständigkeit wandert, Punkte wandern mit.
  const snapshot = await loadSnapshot(todayKey());
  const task = snapshot.tasks.find((item) => item.id === anfrage.taskId);
  const newId = neuerZustaendiger(anfrage);
  await setTaskAssignee(anfrage.taskId, newId);
  await resolveHandover(handoverId, "ACCEPTED");
  const von = snapshot.people.find((person) => person.id === anfrage.fromPersonId)?.name ?? anfrage.fromPersonId;
  const an = snapshot.people.find((person) => person.id === newId)?.name ?? newId;
  await addNotice({
    personId: newId,
    personName: an,
    text: tauschChronikText(task?.title ?? "Aufgabe", von, an),
    kind: "TAUSCH",
  });
  refreshAll();
}

/** Ablehnen: beendet die Anfrage ruhig, ohne die Aufgabe zu ändern. */
export async function tauschAblehnenAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const handoverId = lese(formData, "handoverId");
  const anfrage = await prisma.taskHandover.findUnique({ where: { id: handoverId } });
  if (!anfrage) return;
  const antwort = tauschAblehnen(anfrage, viewer.personId);
  if (!antwort.ok) {
    if (antwort.grund === "fremd") throw new Error("Diese Anfrage gehört nicht zu dir.");
    return;
  }
  if (tauschStatus(anfrage) === "abgeschlossen") return;
  await resolveHandover(handoverId, "DECLINED");
  refreshAll();
}
