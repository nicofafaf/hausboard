import { redirect } from "next/navigation";
import TvReminder from "@/components/tv/TvReminder";
import { now } from "@/lib/clock";
import { formatClock, formatLongDate } from "@/lib/date";
import { buildDailyClose, buildWeekStart, reminderWindow } from "@/lib/reminders";
import { loadSnapshot } from "@/lib/repo";

export const dynamic = "force-dynamic";

/** Ruhige TV-Erinnerung als eigene Route – kein Overlay über dem Haus. */
export default async function TvReminderPage() {
  const current = now();
  const window = reminderWindow(current);
  if (!window) redirect("/tv?ambient=1");

  const snapshot = await loadSnapshot(window.dayKey);

  return (
    <TvReminder
      kind={window.kind}
      time={formatClock(current)}
      dateLabel={formatLongDate(window.dayKey)}
      weekly={window.kind === "wochenstart" ? buildWeekStart(snapshot, window.dayKey) : null}
      daily={window.kind === "tagesabschluss" ? buildDailyClose(snapshot, null) : null}
    />
  );
}
