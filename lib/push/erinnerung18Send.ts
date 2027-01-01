/**
 * W5 P5: Versand der Erinnerung um 18:00. Einmal je Person und Tag, auch nach
 * einem Neustart: der Lauf wird vor dem Senden in `PushRun` beansprucht
 * (Schlüssel `erinnerung18:<Tag>:<Person>`). Wer im Urlaub ist, wer die
 * Erinnerung abgeschaltet hat oder wer nichts offen hat, bekommt nichts.
 */
import { now } from "../clock";
import { prisma } from "../db";
import { openEveningRows } from "../haushalt/evening";
import { erinnerungDraft, erinnerungErlaubt, istErinnerungZeit } from "../haushalt/erinnerung18";
import { buildMyTasks } from "../haushalt/meine";
import { isResident } from "../haushalt/residents";
import { berlinTime } from "../haushalt/reminders";
import { isPausedOn } from "../haushalt/rotation";
import { loadSnapshot } from "../repo";
import { sendToAbo, type AboRow } from "./abo";

export const ERINNERUNG18_RUN_KIND = "erinnerung18";

export interface Erinnerung18Result {
  sent: number;
  failed: number;
  reason?: "not-time" | "no-subscribers" | "nothing-open";
}

export async function deliverErinnerung18Push(nowDate: Date = now()): Promise<Erinnerung18Result> {
  const { dayKey, minuteOfDay } = berlinTime(nowDate);
  if (!istErinnerungZeit(minuteOfDay)) return { sent: 0, failed: 0, reason: "not-time" };

  const [snapshot, subscriptions, prefRows] = await Promise.all([
    loadSnapshot(dayKey),
    prisma.pushSubscription.findMany({
      include: { person: { select: { id: true, active: true, getsReminders: true, role: true } } },
    }),
    prisma.pushPref.findMany().catch(() => []),
  ]);

  const active = subscriptions.filter(
    (subscription) => isResident(subscription.person) && subscription.person.getsReminders,
  );
  if (active.length === 0) return { sent: 0, failed: 0, reason: "no-subscribers" };

  const prefsById = new Map(prefRows.map((row) => [row.personId, row as { erinnerung18?: boolean | null }]));
  const byPerson = new Map<string, AboRow[]>();
  for (const subscription of active) {
    const group = byPerson.get(subscription.personId) ?? [];
    group.push(subscription);
    byPerson.set(subscription.personId, group);
  }

  let sent = 0;
  let failed = 0;
  let drafts = 0;

  for (const [personId, devices] of byPerson) {
    if (!erinnerungErlaubt(prefsById.get(personId))) continue;
    // W5 P8: Wer im Urlaub oder abwesend ist, bekommt keine Erinnerungen.
    if (isPausedOn(personId, snapshot.pauses, dayKey)) continue;
    const rows = openEveningRows(buildMyTasks(snapshot, personId, dayKey).today);
    const draft = erinnerungDraft(
      rows.map((row) => row.title),
      dayKey,
    );
    if (!draft) continue;
    const claimed = await prisma.pushRun
      .create({ data: { dayKey, kind: ERINNERUNG18_RUN_KIND, personId } })
      .then(() => true)
      .catch(() => false);
    if (!claimed) continue;
    drafts += 1;
    for (const device of devices) {
      const result = await sendToAbo(device, draft);
      if (result.ok) sent += 1;
      else failed += 1;
    }
  }

  return { sent, failed, reason: drafts === 0 ? "nothing-open" : undefined };
}
