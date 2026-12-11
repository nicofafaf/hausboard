"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canGuestTakeTask } from "../access";
import { requireAdmin, requirePerson } from "../auth";
import { todayKey } from "../date";
import { publishChange } from "../events";
import { occurrenceKeyFor, awardedPoints } from "../rhythm";
import { assigneeForWeek } from "../haushalt/rotation";
import {
  addNotice,
  closeOnUseRequest,
  loadSnapshot,
  recordCompletion,
  setSetting,
} from "../repo";
import { GUEST_INFO_KEY, serializeGuestInfo, type GuestInfo } from "./info";

function field(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim().slice(0, 200);
}

/** Admin pflegt die fünf Stichpunkte der Gast-Haus-Info. */
export async function saveGuestInfoAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const info: GuestInfo = {
    wifi: field(formData, "wifi"),
    bath: field(formData, "bath"),
    meals: field(formData, "meals"),
    shoes: field(formData, "shoes"),
    tv: field(formData, "tv"),
  };
  await setSetting(GUEST_INFO_KEY, serializeGuestInfo(info));
  revalidatePath("/gast-info");
  revalidatePath("/einstellungen");
  redirect("/einstellungen?ok=gast");
}

/**
 * Ein Gast übernimmt eine gemeinsame Aufgabe. Die Punkte gehen an die
 * begleitende Haushaltsperson; im Verlauf bleibt der Gastname stehen.
 */
export async function completeGuestTaskAction(formData: FormData): Promise<void> {
  const viewer = await requirePerson();
  if (viewer.role !== "GUEST") throw new Error("Nur Gäste können diesen Weg nutzen.");

  const dayKey = todayKey();
  const taskId = String(formData.get("taskId") ?? "");
  const snapshot = await loadSnapshot(dayKey);
  const task = snapshot.tasks.find((item) => item.id === taskId);
  if (!task) throw new Error("Diese Aufgabe gibt es nicht mehr.");
  const area = snapshot.areas.find((item) => item.id === task.areaId);
  if (!area || !canGuestTakeTask(task, area, viewer)) {
    throw new Error("Diese Aufgabe ist für Gäste nicht freigegeben.");
  }

  const rotation = assigneeForWeek(dayKey, snapshot.people, snapshot.pauses);
  const fixed = snapshot.people.find((person) => person.id === task.assigneeId);
  const partner =
    [fixed, rotation, ...snapshot.people].find(
      (person) =>
        person &&
        person.active &&
        (person.role === "ADMIN" || person.role === "FAMILY"),
    ) ?? null;
  if (!partner) throw new Error("Keine Haushaltsperson für die Punkte gefunden.");

  const request = snapshot.onUseRequests.find((item) => item.taskId === taskId) ?? null;
  const occurrenceKey = occurrenceKeyFor(task.rhythm, dayKey, request?.id ?? null);

  await recordCompletion({
    taskId,
    personId: partner.id,
    completedOn: dayKey,
    occurrenceKey,
    points: partner.earnsPoints ? awardedPoints(task, task.rhythm) : 0,
    source: "GUEST",
    guestName: viewer.name,
    status: "PENDING",
    reportedAt: new Date(),
  });

  if (request) await closeOnUseRequest(request.id);
  await addNotice({
    personId: partner.id,
    personName: partner.name,
    text: `Gast ${viewer.name} hat „${task.title}“ übernommen.`,
    kind: "DONE",
  });

  publishChange();
  revalidatePath("/", "layout");
}
