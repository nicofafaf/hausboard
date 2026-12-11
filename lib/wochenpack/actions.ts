"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireFamily, requireTvPage } from "../auth";
import { publishChange } from "../events";
import { startOfIsoWeek, todayKey, weekKeyOf } from "../date";
import { ensureWeekPack, lockWeekPack, openWeekPack } from "./store";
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
  revalidatePath("/tv/pack");
}

export async function openWeekPackAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const week = currentWeek();
  const requested = String(formData.get("weekKey") ?? "");
  const weekKey = requested === week.weekKey ? requested : week.weekKey;
  await ensureWeekPack({ ...week, weekKey, personId: viewer.personId });
  await openWeekPack(weekKey);
  refresh();
}

export async function openWeekPackTvAction(formData: FormData): Promise<void> {
  await requireTvPage();
  const week = currentWeek();
  const requested = String(formData.get("weekKey") ?? "");
  const weekKey = requested === week.weekKey ? requested : week.weekKey;
  await ensureWeekPack({ ...week, weekKey, personId: "tv" });
  await openWeekPack(weekKey);
  refresh();
}

export async function lockWeekPackAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const week = currentWeek();
  const requested = String(formData.get("weekKey") ?? "");
  const weekKey = requested === week.weekKey ? requested : week.weekKey;
  await ensureWeekPack({ ...week, weekKey, personId: viewer.personId });
  const result = await lockWeekPack({ weekKey, personId: viewer.personId });
  if (!result.alreadyLocked) await sendShoppingReadyPush().catch(() => undefined);
  refresh();
  redirect(`/woche?zutaten=${result.added}`);
}
