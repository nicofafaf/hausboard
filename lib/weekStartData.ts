/**
 * Lädt den Sonntagscheck. Wird von /woche und vom TV gemeinsam genutzt, damit
 * beide dieselben Zahlen zeigen. Außerhalb des Fensters passiert nichts.
 */
import { now } from "./clock";
import { addDays, startOfIsoWeek } from "./date";
import { berlinTime } from "./haushalt/reminders";
import { buildTaskViews } from "./haushalt/board";
import { buildWeekSummary } from "./haushalt/weekSummary";
import { buildWeekStartScreen, weekStartMonday, type WeekStartScreen } from "./haushalt/weekStartScreen";
import { wastePickupsBetween } from "./haushalt/waste";
import {
  listJokersBetween,
  listSpecialDays,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "./repo";

export async function loadWeekStartScreen(
  nowDate: Date = now(),
): Promise<WeekStartScreen | null> {
  const { dayKey, minuteOfDay } = berlinTime(nowDate);
  const monday = weekStartMonday(dayKey, minuteOfDay);
  if (!monday) return null;

  const snapshot = await loadSnapshot(dayKey);
  const currentTasks = buildTaskViews(snapshot);
  const sunday = addDays(monday, 6);
  const nextTasks = buildTaskViews({ ...snapshot, dayKey: monday }).filter(
    (task) =>
      task.scope === "SHARED" &&
      !task.voluntary &&
      (task.due ||
        (task.dueOn !== null && task.dueOn >= monday && task.dueOn <= sunday)),
  );

  const lastSunday = addDays(monday, -1);
  const [jokers, specialDays, schedules, exceptions, confirmations] = await Promise.all([
    listJokersBetween(startOfIsoWeek(lastSunday), lastSunday),
    listSpecialDays(),
    listWasteSchedules(),
    listWasteExceptions(),
    listWasteConfirmations(monday, sunday),
  ]);

  const lastWeek = buildWeekSummary({
    dayKey: lastSunday,
    people: snapshot.people,
    tasks: currentTasks,
    completions: snapshot.completions,
    jokers,
  });

  return buildWeekStartScreen({
    monday,
    people: snapshot.people,
    nextTasks,
    currentTasks,
    lastWeek,
    waste: wastePickupsBetween(
      schedules,
      monday,
      sunday,
      dayKey,
      confirmations,
      exceptions,
    ),
    specialDays,
  });
}
