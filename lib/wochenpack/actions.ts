"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "../db";
import { requireFamily } from "../auth";
import { publishChange } from "../events";
import { startOfIsoWeek, todayKey, weekKeyOf } from "../date";
import {
  WeekPackFullError,
  ensureWeekPack,
  getWeekPack,
  lockWeekPack,
  setWeekPackDay,
} from "./store";
import { normalizeLeftovers, normalizeTimeBudget } from "./preferences";
import { BOXES, type BoxId } from "./stages";
import { sendShoppingReadyPush } from "@/lib/push/scheduler";

function currentWeek() {
  const day = todayKey();
  return { weekKey: weekKeyOf(day), startsOn: startOfIsoWeek(day) };
}

function refresh() {
  publishChange();
  revalidatePath("/woche");
  revalidatePath("/woche/pack");
  revalidatePath("/einkauf");
  revalidatePath("/essen");
  revalidatePath("/essen/kisten");
  revalidatePath("/essen/einkauf");
  revalidatePath("/tv/pack");
  revalidatePath("/tv/essen");
}

export async function planWeekPackDayAction(formData: FormData): Promise<void> {
  await requireFamily();
  const cardId = String(formData.get("cardId") ?? "");
  const dayIndex = Number(formData.get("dayIndex"));
  if (!cardId || !Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex > 6) return;
  await setWeekPackDay({ cardId, dayIndex });
  refresh();
}

export async function buyWeekPackAction(formData: FormData): Promise<void> {
  await requireFamily();
  const boxId = String(formData.get("boxId") ?? "") as BoxId;
  const box = BOXES.find((entry) => entry.id === boxId);
  if (!box || box.price === 0) redirect("/essen/kisten");
  // Erst auf der Detailseite wird gepackt und abgebucht: Zeit und Reste
  // müssen vor dem Ziehen feststehen.
  redirect(`/essen/kisten/${boxId}`);
}

export async function openWeekPackAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const week = currentWeek();
  const boxId = String(formData.get("boxId") ?? "alltag") as BoxId;
  const box = BOXES.find((entry) => entry.id === boxId);
  if (!box) redirect("/essen/kisten");
  const timeBudget = normalizeTimeBudget(formData.get("timeBudget"));
  const leftovers = normalizeLeftovers(formData.getAll("leftover").map(String));
  try {
    await ensureWeekPack({ ...week, personId: viewer.personId, boxId, timeBudget, leftovers });
  } catch (error) {
    const reason =
      error instanceof WeekPackFullError
        ? "voll"
        : error instanceof Error && error.message.includes("Taler")
          ? "taler"
          : "filter";
    redirect(`/essen/kisten/${boxId}?fehler=${reason}`);
  }
  refresh();
  redirect(`/essen/kisten/${boxId}`);
}

export async function markRecipeCookedAction(formData: FormData): Promise<void> {
  await requireFamily();
  const recipeId = String(formData.get("recipeId") ?? "").slice(0, 80);
  if (!recipeId) return;
  const weekKey = weekKeyOf(todayKey());
  await prisma.$transaction([
    prisma.recipeCollection.updateMany({
      where: { recipeId },
      data: { cookedCount: { increment: 1 } },
    }),
    prisma.cookedWeek.upsert({
      where: { weekKey },
      create: { weekKey },
      update: { cookedAt: new Date(), count: { increment: 1 } },
    }),
  ]);
  revalidatePath("/essen/sammlung");
  revalidatePath("/essen");
}

export async function lockWeekPackAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const week = currentWeek();
  const requested = String(formData.get("weekKey") ?? "");
  const requestedBox = String(formData.get("boxId") ?? "alltag") as BoxId;
  const weekKey = requested === week.weekKey ? requested : week.weekKey;
  const boxId = BOXES.some((box) => box.id === requestedBox) ? requestedBox : "alltag";
  if (boxId === "alltag") {
    await ensureWeekPack({ ...week, weekKey, personId: viewer.personId, boxId });
  } else if (!(await getWeekPack(weekKey, boxId))) {
    redirect("/essen/kisten");
  }
  const result = await lockWeekPack({ weekKey, personId: viewer.personId, boxId });
  if (!result.alreadyLocked) await sendShoppingReadyPush().catch(() => undefined);
  refresh();
  redirect(`/essen?zutaten=${result.added}`);
}
