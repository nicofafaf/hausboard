"use server";

import { revalidatePath } from "next/cache";
import { requireTvPage } from "../auth";
import { addDays, todayKey } from "../date";
import { publishChange } from "../events";
import { buildWasteView } from "../haushalt/waste";
import { earnsJoker } from "../haushalt/confirm";
import { assigneeForWeek } from "../haushalt/rotation";
import {
  addNotice,
  awardJoker,
  confirmCompletion,
  getCompletionById,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
  markWastePutOut,
  setTaskAssignee,
} from "../repo";
import { buildAnnouncementCandidates } from "./announcements";

function refreshAll() {
  publishChange();
  revalidatePath("/", "layout");
}

/**
 * „Ich mach's“ am Fernseher. Der Client schickt nur die Kennung der Meldung;
 * der Server baut die drei Anlässe erneut auf und führt genau diesen aus.
 * So kann niemand über den TV fremde Aufgaben oder Bestätigungen einschleusen.
 */
export async function acceptTvAnnouncementAction(id: string): Promise<boolean> {
  await requireTvPage();
  if (typeof id !== "string" || id.length === 0) return false;

  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const waste = buildWasteView(
    await listWasteSchedules(),
    dayKey,
    await listWasteConfirmations(addDays(dayKey, -7), addDays(dayKey, 1)),
    await listWasteExceptions(),
  );
  const entry = buildAnnouncementCandidates(snapshot, waste, Date.now()).find(
    (candidate) => candidate.id === id,
  );
  if (!entry) return false;

  const action = entry.action;
  const person = snapshot.people.find(
    (candidate) => candidate.id === action.personId && candidate.active,
  );
  if (!person) return false;

  if (action.type === "task") {
    const task = snapshot.tasks.find((item) => item.id === action.taskId);
    if (!task) return false;
    await setTaskAssignee(task.id, person.id);
    await addNotice({
      personId: person.id,
      personName: person.name,
      text: `${person.name} übernimmt „${task.title}“ (am TV).`,
      kind: "HANDOVER",
    });
  } else if (action.type === "waste") {
    for (const kind of action.kinds) {
      await markWastePutOut(kind, action.date, person.id);
    }
    await addNotice({
      personId: person.id,
      personName: person.name,
      text: `${person.name} stellt den Müll raus (am TV).`,
      kind: "DONE",
    });
  } else {
    const completion = await getCompletionById(action.completionId);
    if (!completion || completion.status !== "PENDING") return false;
    if (completion.personId === person.id) return false;

    await confirmCompletion(completion.id, person.id);
    const task = snapshot.tasks.find((item) => item.id === completion.taskId);
    const rotation = assigneeForWeek(snapshot.dayKey, snapshot.people, snapshot.pauses);
    const expected = task?.assigneeId ?? rotation?.id ?? null;
    if (earnsJoker(expected, completion.personId)) {
      await awardJoker({
        personId: completion.personId,
        taskId: completion.taskId,
        dayKey: completion.completedOn,
      });
    }
    await addNotice({
      personId: person.id,
      personName: person.name,
      text: `${person.name} bestätigt „${completion.task.title}“ (am TV).`,
      kind: "DONE",
    });
  }

  refreshAll();
  return true;
}
