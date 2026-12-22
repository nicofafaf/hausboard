/**
 * Zustellung der fünf Auslöser. Jede Person bekommt nur ihre eigenen Geräte,
 * und jeder Auslöser wird vor dem Senden in `PushRun` beansprucht – so
 * verhindert die Datenbank doppelte Nachrichten auch nach einem Neustart.
 */
import { weekKeyOf } from "../date";
import { prisma } from "../db";
import { buildTaskViews } from "../haushalt/board";
import { berlinTime } from "../haushalt/reminders";
import { isResident } from "../haushalt/residents";
import { isHazardousWaste, wastePickupsOn } from "../haushalt/waste";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "../repo";
import { loadMealBudgetCard } from "../taler/store";
import { controllerActive, tvOnline } from "../tv/remote";
import { sendToAbo, type AboRow } from "./abo";
import { configureWebPush, getVapidConfig } from "./config";
import { DEFAULT_PUSH_PREFS, type PushPrefs } from "./prefs";
import {
  buildTriggerDrafts,
  weekDrawEvent,
  type TriggerBudget,
  type TriggerRun,
} from "./triggers";

export interface TriggerSendResult {
  sent: number;
  failed: number;
  reason?: "not-configured" | "no-subscribers" | "nothing-due";
}

type PrefRow = PushPrefs & { personId: string };

function toPrefs(row: PrefRow | undefined): PushPrefs {
  return row ? { ...DEFAULT_PUSH_PREFS, ...row } : DEFAULT_PUSH_PREFS;
}

function sharedDrawMap(
  draw: { assignments: { taskId: string; personId: string; scope: string }[] } | null,
): Record<string, string> {
  const map: Record<string, string> = {};
  if (!draw) return map;
  for (const entry of draw.assignments) {
    if (entry.scope === "SHARED") map[entry.taskId] = entry.personId;
  }
  return map;
}

async function deliverRun(personId: string, devices: AboRow[], run: TriggerRun): Promise<{ sent: number; failed: number }> {
  const existing = await prisma.pushRun.findUnique({
    where: {
      dayKey_kind_personId: { dayKey: run.runDayKey, kind: run.runKind, personId },
    },
    select: { id: true },
  });
  if (existing) return { sent: 0, failed: 0 };
  const claimed = await prisma.pushRun
    .create({ data: { dayKey: run.runDayKey, kind: run.runKind, personId } })
    .then(() => true)
    .catch(() => false);
  if (!claimed) return { sent: 0, failed: 0 };

  let sent = 0;
  let failed = 0;
  for (const device of devices) {
    const result = await sendToAbo(device, run.draft);
    if (result.ok) sent += 1;
    else failed += 1;
  }
  return { sent, failed };
}

export async function deliverTriggerPush(nowDate: Date = new Date()): Promise<TriggerSendResult> {
  const config = await getVapidConfig().catch(() => null);
  if (!config) return { sent: 0, failed: 0, reason: "not-configured" };
  await configureWebPush(config);

  const { dayKey, minuteOfDay } = berlinTime(nowDate);
  const weekKey = weekKeyOf(dayKey);

  const [prefRows, subscriptions] = await Promise.all([
    prisma.pushPref.findMany(),
    prisma.pushSubscription.findMany({
      include: {
        person: { select: { id: true, active: true, role: true, getsReminders: true } },
      },
    }),
  ]);

  // Nur Bewohner mit Erinnerungen, und nur die Geräte der jeweiligen Person.
  const active = subscriptions.filter(
    (subscription) => isResident(subscription.person) && subscription.person.getsReminders,
  );
  if (active.length === 0) return { sent: 0, failed: 0, reason: "no-subscribers" };

  const byPerson = new Map<string, AboRow[]>();
  for (const subscription of active) {
    const group = byPerson.get(subscription.personId) ?? [];
    group.push(subscription);
    byPerson.set(subscription.personId, group);
  }
  const prefsById = new Map<string, PrefRow>(prefRows.map((row) => [row.personId, row as PrefRow]));

  const [snapshot, wasteRows, confirmations, exceptions, screen, remote, budgetCard, draw] = await Promise.all([
    loadSnapshot(dayKey),
    listWasteSchedules(),
    listWasteConfirmations(dayKey, dayKey),
    listWasteExceptions(),
    prisma.tvScreenReport.findUnique({ where: { id: "haushalt" } }),
    prisma.tvRemoteState.findUnique({ where: { id: "haushalt" } }),
    loadMealBudgetCard(dayKey),
    prisma.weekDraw.findFirst({
      where: { weekKey },
      orderBy: { run: "desc" },
      include: { assignments: { orderBy: { sortOrder: "asc" } } },
    }),
  ]);

  const drawAssignees = sharedDrawMap(draw);
  const tasks = buildTaskViews(snapshot, drawAssignees);

  const wasteToday = [
    ...new Set(
      wastePickupsOn(wasteRows, dayKey, confirmations, exceptions)
        .filter((pickup) => !pickup.confirmation?.putOutAt && !isHazardousWaste(pickup.kind))
        .map((pickup) => pickup.label),
    ),
  ];

  const now = nowDate.getTime();
  const tv = {
    online: Boolean(screen && tvOnline(screen.updatedAt, now)),
    screenOn: screen?.screenOn !== false,
    paused: screen?.paused === true,
    controllerActive: controllerActive(remote?.controllerAt ?? null, now),
  };
  const budget: TriggerBudget | null = {
    hasBudget: budgetCard.hasBudget,
    hasEntries: budgetCard.hasEntries,
    spentCents: budgetCard.spentCents,
    budgetCents: budgetCard.budgetCents,
    savedCents: budgetCard.savedCents,
  };
  // Startet der Zug an einem anderen Tag (z. B. Dienstag), gilt der Tag des
  // Anlegens als Start; sonst Montag früh und Sonntagabend.
  const createdToday = draw ? berlinTime(draw.createdAt).dayKey === dayKey : false;
  const drawEvent = weekDrawEvent(dayKey, minuteOfDay) ?? (createdToday ? "start" : null);

  let sent = 0;
  let failed = 0;
  let dueRuns = 0;

  for (const [personId, devices] of byPerson) {
    const prefs = toPrefs(prefsById.get(personId));
    const dueTasks = tasks
      .filter((task) => {
        if (!task.due || task.completedInPeriod || task.status !== "open") return false;
        if (task.scope === "PRIVATE") return task.ownerIds.includes(personId);
        return task.assigneeId === personId;
      })
      .map((task) => ({ id: task.id, title: task.title }));
    const ownTitles = draw
      ? draw.assignments.filter((entry) => entry.personId === personId).map((entry) => entry.title)
      : [];

    const runs = buildTriggerDrafts({
      dayKey,
      weekKey,
      minuteOfDay,
      prefs,
      dueTasks,
      wasteToday,
      weekDraw: { event: ownTitles.length > 0 ? drawEvent : null, ownTitles },
      tv,
      budget,
    });
    dueRuns += runs.length;
    for (const run of runs) {
      const result = await deliverRun(personId, devices, run);
      sent += result.sent;
      failed += result.failed;
    }
  }

  return { sent, failed, reason: dueRuns === 0 ? "nothing-due" : undefined };
}
