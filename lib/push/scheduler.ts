import * as webpush from "web-push";
import { prisma } from "../db";
import { addDays, startOfIsoWeek, weekKeyOf, weekdayIndex } from "../date";
import { berlinTime } from "../haushalt/reminders";
import { buildMyTasks } from "../haushalt/meine";
import { weekPackFor } from "../haushalt/weekPack";
import {
  listSpecialDays,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "../repo";
import { todayGreeting } from "../tage/days";
import { isHazardousWaste, wastePickupsOn } from "../haushalt/waste";
import { ensureWeekPack } from "../wochenpack/store";
import { getVapidConfig } from "./config";
import { buildPushDrafts, type PushDraft } from "./notifications";
import { enabledKinds, isDueAt, normalizeMinute, type PushPrefs } from "./prefs";

/**
 * Ein Versandlauf. Jede Person bekommt ihre Anlässe zu ihrer Uhrzeit, je Tag
 * und Anlass höchstens einmal. Der Lauf ist pro Person markiert, damit drei
 * Geräte im Haushalt nicht nur eine Nachricht auslösen.
 */
export interface PushTickResult {
  sent: number;
  failed: number;
  reason?:
    | "not-configured"
    | "no-reminder"
    | "already-sent"
    | "no-subscribers";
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

function errorStatus(error: unknown): number {
  if (typeof error === "object" && error !== null && "statusCode" in error) {
    return Number((error as { statusCode?: unknown }).statusCode);
  }
  return 0;
}

async function sendTo(
  subscription: { id: string; endpoint: string; p256dh: string; auth: string },
  payload: PushDraft,
): Promise<boolean> {
  try {
    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      JSON.stringify(payload),
      { TTL: 60 * 60 * 4 },
    );
    await prisma.pushSubscription
      .update({
        where: { id: subscription.id },
        data: { lastSeenAt: new Date(), lastSuccessAt: new Date(), lastError: null },
      })
      .catch(() => undefined);
    return true;
  } catch (error) {
    const status = errorStatus(error);
    console.warn(
      `Push nicht zugestellt (${status || "Netzwerk"}):`,
      subscription.endpoint.slice(0, 60),
      error instanceof Error ? error.message : error,
    );
    if (status === 404 || status === 410) {
      await prisma.pushSubscription.deleteMany({ where: { id: subscription.id } }).catch(() => undefined);
    } else {
      await prisma.pushSubscription
        .update({
          where: { id: subscription.id },
          data: { lastError: `${status || "Netzwerk"}: ${error instanceof Error ? error.message : "Fehler"}`.slice(0, 300) },
        })
        .catch(() => undefined);
    }
    return false;
  }
}

/** Testmeldung an genau dieses Gerät. Ergebnis wird ehrlich zurückgegeben. */
export async function sendTestPush(subscriptionId: string): Promise<{
  ok: boolean;
  status?: number;
  error?: string;
}> {
  if (!prepareWebPush()) return { ok: false, error: "VAPID-Schlüssel fehlen." };
  const subscription = await prisma.pushSubscription.findUnique({ where: { id: subscriptionId } });
  if (!subscription) return { ok: false, error: "Abo nicht gefunden." };

  const dayKey = berlinTime().dayKey;
  const ok = await sendTo(subscription, {
    kind: "tasks",
    title: "HausBoard",
    body: "Testmeldung",
    tag: `hb-test-${dayKey}`,
    url: "/",
  });
  if (ok) return { ok: true };
  const fresh = await prisma.pushSubscription
    .findUnique({ where: { id: subscriptionId }, select: { lastError: true } })
    .catch(() => null);
  return { ok: false, error: fresh?.lastError ?? "Zustellung fehlgeschlagen." };
}

export async function deliverPush(nowDate: Date = new Date()): Promise<PushTickResult> {
  if (!prepareWebPush()) return { sent: 0, failed: 0, reason: "not-configured" };

  const { dayKey, minuteOfDay } = berlinTime(nowDate);
  const snapshot = await loadSnapshot(dayKey);
  const tomorrow = addDays(dayKey, 1);

  const [prefRows, subscriptions, wasteRows, tomorrowConfirmations, exceptions] = await Promise.all([
    prisma.pushPref.findMany(),
    prisma.pushSubscription.findMany({
      include: {
        person: {
          select: { id: true, name: true, role: true, active: true, getsReminders: true },
        },
      },
    }),
    listWasteSchedules(),
    listWasteConfirmations(tomorrow, tomorrow),
    listWasteExceptions(),
  ]);

  const prefsById = new Map<string, PushPrefs>(prefRows.map((row) => [row.personId, row]));
  const activeSubs = subscriptions.filter(
    (subscription) =>
      subscription.person.active &&
      subscription.person.getsReminders &&
      subscription.person.role !== "GUEST" &&
      subscription.person.role !== "TV",
  );
  if (activeSubs.length === 0) return { sent: 0, failed: 0, reason: "no-subscribers" };

  const wasteLabels = wastePickupsOn(wasteRows, tomorrow, tomorrowConfirmations, exceptions)
    .filter((pickup) => !pickup.confirmation?.putOutAt && !isHazardousWaste(pickup.kind))
    .map((pickup) => pickup.label);
  const uniqueWaste = [...new Set(wasteLabels)];

  const greeting = todayGreeting(await listSpecialDays(), dayKey);

  const pendingRows = await prisma.taskCompletion.findMany({
    where: { status: "PENDING", task: { scope: "SHARED", area: { type: "SHARED" } } },
    select: { personId: true, person: { select: { name: true } } },
    orderBy: { reportedAt: "asc" },
  });

  const isSunday = weekdayIndex(dayKey) === 6;
  const weekPack = isSunday ? weekPackFor(tomorrow, snapshot.people, snapshot.pauses) : null;
  const weekStart = startOfIsoWeek(dayKey);
  const reviewReady =
    isSunday &&
    snapshot.completions.some(
      (completion) =>
        (completion.status === "CONFIRMED" || completion.status === "AUTO") &&
        completion.completedOn >= weekStart &&
        completion.completedOn <= dayKey,
    );

  let sent = 0;
  let failed = 0;
  let due = 0;

  // Montag früh: das Essenspack und die fertige Einkaufsliste. Getrennt von
  // der persönlichen Abendzeit, damit die Nachricht wirklich morgens kommt.
  const mondayMorning = weekdayIndex(dayKey) === 0 && isDueAt(7 * 60, minuteOfDay);
  const mondayPack = mondayMorning
    ? await ensureWeekPack({
        weekKey: weekKeyOf(dayKey),
        startsOn: startOfIsoWeek(dayKey),
        personId: "system",
      }).catch(() => null)
    : null;

  // Alle Geräte einer Person bekommen dieselbe Nachricht – aber nur einmal.
  const byPerson = new Map<string, typeof activeSubs>();
  for (const subscription of activeSubs) {
    const group = byPerson.get(subscription.personId) ?? [];
    group.push(subscription);
    byPerson.set(subscription.personId, group);
  }

  for (const [personId, devices] of byPerson) {
    const prefs = prefsById.get(personId) ?? {
      minute: normalizeMinute(null),
      tasks: true,
      waste: true,
      weekPack: true,
      mealPack: true,
      shoppingDone: true,
      confirm: true,
      review: true,
    };
    const dueNow = isDueAt(prefs.minute, minuteOfDay);
    if (!dueNow && !mondayPack) continue;

    // Nur eigene Aufgaben: der gemeinsame Pool wäre am Abend keine ruhige Zahl.
    const openTasks = buildMyTasks(snapshot, personId, dayKey).today.length;
    const pendingFrom = pendingRows.find((row) => row.personId !== personId)?.person.name ?? null;

    const drafts = buildPushDrafts(
      {
        dayKey,
        openTaskCount: openTasks,
        wasteTomorrow: uniqueWaste,
        pendingFrom,
        weekPackMine: weekPack?.personId === personId,
        mealPackReady: Boolean(mondayPack),
        shoppingReady: Boolean(mondayPack?.lockedAt),
        reviewReady,
        daysToday: greeting,
      },
      enabledKinds(prefs),
    ).filter((draft) => dueNow || draft.kind === "mealpack" || draft.kind === "shopping");

    for (const draft of drafts) {
      const existing = await prisma.pushRun.findUnique({
        where: { dayKey_kind_personId: { dayKey, kind: draft.kind, personId } },
        select: { id: true },
      });
      if (existing) continue;
      const claimed = await prisma.pushRun
        .create({ data: { dayKey, kind: draft.kind, personId } })
        .then(() => true)
        .catch(() => false);
      if (!claimed) continue;
      due += 1;
      for (const device of devices) {
        const ok = await sendTo(device, draft);
        if (ok) sent += 1;
        else failed += 1;
      }
    }
  }

  await prisma.pushRun
    .deleteMany({ where: { sentAt: { lt: new Date(nowDate.getTime() - 1000 * 60 * 60 * 24 * 45) } } })
    .catch(() => undefined);

  return { sent, failed, reason: due === 0 ? "no-reminder" : undefined };
}

/**
 * „Einkaufsliste fertig“ direkt nach dem Festlegen. Der Montagslauf sendet
 * dieselbe Nachricht zusätzlich, wenn das Pack schon vor 07:00 feststand.
 */
export async function sendShoppingReadyPush(nowDate: Date = new Date()): Promise<PushTickResult> {
  if (!prepareWebPush()) return { sent: 0, failed: 0, reason: "not-configured" };
  const { dayKey } = berlinTime(nowDate);
  const [prefRows, subscriptions] = await Promise.all([
    prisma.pushPref.findMany(),
    prisma.pushSubscription.findMany({
      include: { person: { select: { active: true, role: true, getsReminders: true } } },
    }),
  ]);
  const active = subscriptions.filter(
    (subscription) =>
      subscription.person.active &&
      subscription.person.getsReminders &&
      subscription.person.role !== "GUEST" &&
      subscription.person.role !== "TV",
  );
  if (active.length === 0) return { sent: 0, failed: 0, reason: "no-subscribers" };
  const prefsById = new Map(prefRows.map((row) => [row.personId, row]));
  const draft: PushDraft = {
    kind: "shopping",
    title: "HausBoard",
    body: "Einkaufsliste fertig",
    tag: `hb-shopping-${dayKey}`,
    url: "/einkauf",
  };
  let sent = 0;
  let failed = 0;
  const byPerson = new Map<string, typeof active>();
  for (const subscription of active) {
    const group = byPerson.get(subscription.personId) ?? [];
    group.push(subscription);
    byPerson.set(subscription.personId, group);
  }
  for (const [personId, devices] of byPerson) {
    const pref = prefsById.get(personId);
    if (pref && !pref.shoppingDone) continue;
    const claimed = await prisma.pushRun
      .create({ data: { dayKey, kind: "shopping", personId } })
      .then(() => true)
      .catch(() => false);
    if (!claimed) continue;
    for (const device of devices) {
      const ok = await sendTo(device, draft);
      if (ok) sent += 1;
      else failed += 1;
    }
  }
  return { sent, failed, reason: sent === 0 ? "no-reminder" : undefined };
}

const globalForPush = globalThis as unknown as { hausboardPushTimer?: ReturnType<typeof setInterval> };

/** Wird von `instrumentation.ts` einmal pro Node-Prozess gestartet. */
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
