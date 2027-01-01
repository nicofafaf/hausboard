/**
 * Der Versand um 19:00. Einmal je Tag, auch nach einem Neustart: der Lauf
 * wird vor dem Senden in `PushRun` beansprucht. Jede Person bekommt nur ihre
 * eigenen offenen Aufgaben; wer nichts offen hat, bekommt nichts.
 */
import { now } from "../clock";
import { prisma } from "../db";
import { openEveningRows } from "../haushalt/evening";
import { buildMyTasks } from "../haushalt/meine";
import { isResident } from "../haushalt/residents";
import { berlinTime } from "../haushalt/reminders";
import { loadSnapshot } from "../repo";
import { sendToAbo, type AboRow } from "./abo";
import { eveningDraft, isEveningTime } from "./evening";
import { ladeSpieleabendTage, spieleabendHeute } from "../haushalt/spieleabend";

export const EVENING_RUN_KIND = "evening";
export const EVENING_RUN_PERSON = "system";

export interface EveningResult {
  sent: number;
  failed: number;
  reason?: "not-evening" | "already-sent" | "no-subscribers" | "nothing-open";
}

export async function deliverEveningPush(nowDate: Date = now()): Promise<EveningResult> {
  const { dayKey, minuteOfDay } = berlinTime(nowDate);
  if (!isEveningTime(minuteOfDay)) return { sent: 0, failed: 0, reason: "not-evening" };

  // Der Tag wird vor dem Senden beansprucht; ein zweiter Lauf findet ihn vor.
  const claimed = await prisma.pushRun
    .create({ data: { dayKey, kind: EVENING_RUN_KIND, personId: EVENING_RUN_PERSON } })
    .then(() => true)
    .catch(() => false);
  if (!claimed) return { sent: 0, failed: 0, reason: "already-sent" };

  const snapshot = await loadSnapshot(dayKey);
  const subscriptions = await prisma.pushSubscription.findMany({
    include: {
      person: { select: { id: true, active: true, getsReminders: true, role: true } },
    },
  });
  const active = subscriptions.filter(
    (subscription) =>
      isResident(subscription.person) && subscription.person.getsReminders,
  );
  if (active.length === 0) return { sent: 0, failed: 0, reason: "no-subscribers" };

  const byPerson = new Map<string, AboRow[]>();
  for (const subscription of active) {
    const group = byPerson.get(subscription.personId) ?? [];
    group.push(subscription);
    byPerson.set(subscription.personId, group);
  }

  // W5 P3: An Spieleabend-Tagen nimmt die Erinnerung einen kurzen Hinweis mit.
  const spieleabend = spieleabendHeute(dayKey, (await ladeSpieleabendTage().catch(() => null)) ?? []);

  let sent = 0;
  let failed = 0;
  let drafts = 0;

  for (const [personId, devices] of byPerson) {
    const rows = openEveningRows(buildMyTasks(snapshot, personId, dayKey).today);
    const draft = eveningDraft(rows, dayKey, spieleabend);
    if (!draft) continue;
    drafts += 1;
    for (const device of devices) {
      const result = await sendToAbo(device, draft);
      if (result.ok) sent += 1;
      else failed += 1;
    }
  }

  return { sent, failed, reason: drafts === 0 ? "nothing-open" : undefined };
}
