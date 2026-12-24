import { redirect } from "next/navigation";
import TvReminder from "@/components/tv/TvReminder";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { requireTvPage } from "@/lib/auth";
import WasteReminderCard from "@/components/waste/WasteReminderCard";
import { now } from "@/lib/clock";
import { addDays, formatClock, formatLongDate } from "@/lib/date";
import { buildDailyClose, buildWeekStart, reminderWindow } from "@/lib/haushalt/reminders";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "@/lib/repo";
import { rotationCandidates } from "@/lib/haushalt/rotation";
import { wastePickupsBetween } from "@/lib/haushalt/waste";
import { wasteReminderItems } from "@/lib/haushalt/wasteReminder";
import { wasteTvToken } from "@/lib/haushalt/wasteTvToken";

export const dynamic = "force-dynamic";

/** Ruhige TV-Erinnerung als eigene Route – kein Overlay über dem Haus. */
export default async function TvReminderPage({
  searchParams,
}: {
  searchParams: Promise<{ zustand?: string }>;
}) {
  const { zustand } = await searchParams;
  await requireTvPage();
  const current = now();
  const window = reminderWindow(current);
  if (!window) redirect(zustand ? `/tv?ambient=1&zustand=${encodeURIComponent(zustand)}` : "/tv?ambient=1");

  const snapshot = await loadSnapshot(window.dayKey);

  // Müll, der morgen (bzw. in einer Woche bei Schadstoffen) raus muss.
  // Am TV gibt es keine Sitzung – die Knöpfe tragen deshalb einen Schlüssel
  // mit, den nur diese Seite kennt.
  const [schedules, exceptions, confirmations] = await Promise.all([
    listWasteSchedules(),
    listWasteExceptions(),
    listWasteConfirmations(addDays(window.dayKey, 1), addDays(window.dayKey, 7)),
  ]);
  const pickups = wastePickupsBetween(
    schedules,
    addDays(window.dayKey, 1),
    addDays(window.dayKey, 7),
    window.dayKey,
    confirmations,
    exceptions,
  );
  const wasteItems = wasteReminderItems(pickups, window.dayKey, snapshot.people, snapshot.pauses);
  const people = rotationCandidates(snapshot.people).map((person) => ({
    id: person.id,
    name: person.name,
  }));
  const tokens = Object.fromEntries(
    wasteItems.map((item) => [
      `${item.pickup.kind}|${item.pickup.date}`,
      wasteTvToken(item.pickup.kind, item.pickup.date),
    ]),
  );

  return (
    <>
      <TvPagePresence stage="heute" title="Erinnerung" hint="Ruhiger Blick auf den Tag" />
      <TvReminder
      kind={window.kind}
      time={formatClock(current)}
      dateLabel={formatLongDate(window.dayKey)}
      weekly={window.kind === "wochenstart" ? buildWeekStart(snapshot, window.dayKey) : null}
      daily={window.kind === "tagesabschluss" ? buildDailyClose(snapshot, null) : null}
      waste={
        wasteItems.length > 0 ? (
          <WasteReminderCard items={wasteItems} people={people} mode="tv" tokens={tokens} />
        ) : null
      }
      />
    </>
  );
}
