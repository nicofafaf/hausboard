/**
 * Sammelt alles für das Kalender-Abo: echte Mülltermine, Wochenaufgaben und
 * Wochenpacks der nächsten acht Wochen, dazu Familienparty-Termine. Die
 * Erzeugung ist rein; diese Datei liest nur.
 */
import { addDays, startOfIsoWeek, todayKey, weekKeyOf, type DayKey } from "../date";
import { pickupFor, wasteOccurrences, type WastePickup } from "../haushalt/waste";
import { weekPackFor } from "../haushalt/weekPack";
import {
  getSetting,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "../repo";
import { PARTY_EVENTS_KEY, parsePartyEvents } from "./partyEvents";
import type { CalendarInput } from "./calendar";

const FEED_DAYS = 180;
const FEED_WEEKS = 8;

export async function loadCalendarInput(at: DayKey = todayKey()): Promise<CalendarInput> {
  const snapshot = await loadSnapshot(at);
  const [schedules, exceptions, partyRaw] = await Promise.all([
    listWasteSchedules(),
    listWasteExceptions(),
    getSetting(PARTY_EVENTS_KEY),
  ]);

  const pickups: WastePickup[] = schedules
    .flatMap((schedule) =>
      wasteOccurrences(schedule, at, exceptions, FEED_DAYS)
        .filter((occurrence) => occurrence.date >= at)
        .map((occurrence) =>
          pickupFor(schedule.kind, schedule, occurrence.date, at, null, occurrence.movedFrom),
        ),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label));

  const firstWeek = startOfIsoWeek(at);
  const weekPacks = Array.from({ length: FEED_WEEKS }, (_, index) => {
    const startsOn = addDays(firstWeek, index * 7);
    const pack = weekPackFor(startsOn, snapshot.people, snapshot.pauses);
    return { weekKey: weekKeyOf(startsOn), startsOn, label: pack.label };
  });

  const weeklyTasks = snapshot.tasks
    .filter(
      (task) =>
        task.scope === "SHARED" &&
        (task.rhythm.type === "weekly" || task.rhythm.type === "weekly_rotation"),
    )
    .flatMap((task) =>
      Array.from({ length: FEED_WEEKS }, (_, index) => ({
        id: task.id,
        title: task.title,
        weekStart: addDays(firstWeek, index * 7),
      })),
    );

  const parties = parsePartyEvents(partyRaw).filter((event) => event.date >= at);

  return {
    pickups: pickups.map((pickup) => ({ kind: pickup.kind, label: pickup.label, date: pickup.date })),
    weeklyTasks,
    parties,
    weekPacks,
    generatedAt: new Date(),
  };
}
