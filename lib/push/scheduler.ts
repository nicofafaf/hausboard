import * as webpush from "web-push";
import { prisma } from "../db";
import { addDays } from "../date";
import { buildDailyClose, buildWeekStart, berlinTime, reminderWindow } from "../haushalt/reminders";
import { listWasteConfirmations, listWasteExceptions, listWasteSchedules, loadSnapshot } from "../repo";
import { isHazardousWaste, wasteLabelText, wastePickupsOn } from "../haushalt/waste";
import { getVapidConfig } from "./config";
import { buildPushMessage, isPushWindow } from "./messages";

/**
 * Ein Versandlauf: höchstens eine Nachricht pro Erinnerungsart und Tag.
 * Push ist bewusst leise – nur zwischen 18:00 und 21:00, nie in der Nacht.
 */
export interface PushTickResult {
  sent: number;
  reason?: "not-configured" | "outside-window" | "no-reminder" | "already-sent" | "no-subscribers";
}

let vapidReady = false;

function prepareWebPush(): boolean {
  const config = getVapidConfig();
  if (!config) return false;
  if (!vapidReady) {
    webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
    vapidReady = true;
  }
  return true;
}

export async function deliverPush(nowDate: Date = new Date()): Promise<PushTickResult> {
  if (!prepareWebPush()) return { sent: 0, reason: "not-configured" };

  const { dayKey, minuteOfDay } = berlinTime(nowDate);
  if (!isPushWindow(minuteOfDay)) return { sent: 0, reason: "outside-window" };

  const reminder = reminderWindow(nowDate);
  if (!reminder) return { sent: 0, reason: "no-reminder" };

  const tomorrow = addDays(dayKey, 1);
  const [wasteRows, tomorrowConfirmations, wasteExceptions] = await Promise.all([
    listWasteSchedules(),
    listWasteConfirmations(tomorrow, tomorrow),
    listWasteExceptions(),
  ]);
  // Schon bestätigte Tonnen nicht noch einmal anmahnen. Schadstoffe laufen
  // bewusst nicht am Abend davor mit – dafür gibt es eine Woche vorher den
  // Sammelstellen-Hinweis auf der Müllseite und am TV.
  const wasteTomorrow = wastePickupsOn(
    wasteRows,
    tomorrow,
    tomorrowConfirmations,
    wasteExceptions,
  ).filter((pickup) => !pickup.confirmation?.putOutAt && !isHazardousWaste(pickup.kind));
  const wasteLabels = wasteTomorrow.map((pickup) => pickup.label);

  const alreadySent = await prisma.pushRun.findUnique({
    where: { dayKey_kind: { dayKey, kind: reminder.kind } },
  });
  if (alreadySent) return { sent: 0, reason: "already-sent" };

  const subscriptions = await prisma.pushSubscription.findMany({
    include: { person: { select: { id: true, name: true, active: true } } },
  });
  const active = subscriptions.filter((subscription) => subscription.person.active);
  if (active.length === 0) return { sent: 0, reason: "no-subscribers" };

  // Erst den Lauf beanspruchen, dann senden: parallele Instanzen erzeugen
  // keine doppelten Nachrichten. Ein Absturz nach dem Anspruch ist bewusst
  // lieber ein ausgefallener als ein doppelter Abend.
  try {
    await prisma.pushRun.create({ data: { dayKey, kind: reminder.kind } });
  } catch {
    return { sent: 0, reason: "already-sent" };
  }

  const snapshot = await loadSnapshot(dayKey);
  const weekStart = reminder.kind === "wochenstart" ? buildWeekStart(snapshot, dayKey) : null;

  let sent = 0;
  for (const subscription of active) {
    let message;
    if (reminder.kind === "tagesabschluss") {
      const daily = buildDailyClose(snapshot, subscription.personId);
      // Auch ohne offene Aufgabe erinnern, wenn morgen Müll raus muss.
      if (daily.total === 0 && wasteLabels.length === 0) continue;
      message = buildPushMessage({
        kind: "tagesabschluss",
        dayKey,
        openCount: daily.total,
        wasteTomorrow: wasteLabels,
      });
    } else {
      message = buildPushMessage({
        kind: "wochenstart",
        dayKey,
        assigneeName: weekStart?.assigneeName ?? null,
        wasteTomorrow: wasteLabels,
      });
    }

    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        JSON.stringify(message),
        { TTL: 60 * 60 * 4 },
      );
      sent += 1;
      await prisma.pushSubscription.update({
        where: { id: subscription.id },
        data: { lastSeenAt: new Date() },
      });
    } catch (error) {
      const statusCode =
        typeof error === "object" && error !== null && "statusCode" in error
          ? Number((error as { statusCode?: unknown }).statusCode)
          : 0;
      // Abgelaufene oder widerrufene Abos sofort entfernen.
      if (statusCode === 404 || statusCode === 410) {
        await prisma.pushSubscription
          .deleteMany({ where: { id: subscription.id } })
          .catch(() => undefined);
      }
    }
  }

  // Alte Laufmarken wachsen nicht unbegrenzt mit.
  await prisma.pushRun
    .deleteMany({ where: { sentAt: { lt: new Date(nowDate.getTime() - 1000 * 60 * 60 * 24 * 45) } } })
    .catch(() => undefined);

  return { sent };
}

const globalForPush = globalThis as unknown as { hausboardPushTimer?: ReturnType<typeof setInterval> };

/**
 * Wird von `instrumentation.ts` einmal pro Node-Prozess gestartet. Der Timer
 * ist unref'ed, damit er Tests und einen geordneten Shutdown nicht festhält.
 */
export function startPushScheduler(): void {
  if (globalForPush.hausboardPushTimer) return;

  const tick = () => {
    void deliverPush().catch(() => undefined);
  };
  tick();
  const timer = setInterval(tick, 60_000);
  timer.unref?.();
  globalForPush.hausboardPushTimer = timer;
}
