import type { Metadata } from "next";
import TvReminder from "@/components/tv/TvReminder";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { requireTvPage } from "@/lib/auth";
import WasteReminderCard from "@/components/waste/WasteReminderCard";
import { now } from "@/lib/clock";
import { addDays, formatClock, formatLongDate } from "@/lib/date";
import {
  berlinTime,
  buildDailyClose,
  buildWeekStart,
  reminderWindow,
} from "@/lib/haushalt/reminders";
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
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Erinnerung · TV · HausBoard" };

/** Ruhige TV-Erinnerung als eigene Route – kein Overlay über dem Haus. */
export default async function TvReminderPage() {
  await requireTvPage();
  const { s, sprache } = await serverS();
  const current = now();
  const zeit = berlinTime(current);
  // Am Abend gilt das Ritual (Wochenstart/Tagesabschluss); außerhalb der
  // Fenster zeigt die Route ruhig den Tagesabschluss, damit die Karten auf
  // /tv/erinnerung immer ein echtes Ziel haben.
  const window = reminderWindow(current) ?? {
    kind: "tagesabschluss" as const,
    dayKey: zeit.dayKey,
    minuteOfDay: zeit.minuteOfDay,
  };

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
  // Leichte Kennungen für die Kartenreihe im Keyart; die Einzelheiten und
  // Formulare kommen weiter aus WasteReminderCard (Server-Teil).
  const wasteKarten = wasteItems.map((item) => ({
    slug: `${item.pickup.kind}-${item.pickup.date}`,
    lead: item.lead === "woche" ? s("In 1 Woche") : s("Morgen"),
    titel: item.pickup.label,
    zustand: item.done ? s("Erledigt") : item.claimedByName ? s("Zugesagt") : s("Offen"),
  }));

  return (
    <>
      <TvPagePresence stage="heute" title={s("Erinnerung")} hint={s("Ruhiger Blick auf den Tag")} />
      <TvReminder
      kind={window.kind}
      time={formatClock(current)}
      dateLabel={formatLongDate(window.dayKey, sprache)}
      weekly={window.kind === "wochenstart" ? buildWeekStart(snapshot, window.dayKey) : null}
      daily={window.kind === "tagesabschluss" ? buildDailyClose(snapshot, null) : null}
      wasteKarten={wasteKarten}
      waste={
        wasteItems.length > 0 ? (
          <WasteReminderCard items={wasteItems} people={people} mode="tv" tokens={tokens} sprache={sprache} />
        ) : null
      }
      />
    </>
  );
}
