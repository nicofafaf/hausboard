"use server";

import { revalidatePath } from "next/cache";
import { requireFamily } from "../auth";
import { savePushPrefs } from "../repo";
import { DEFAULT_PUSH_MINUTE, normalizeMinute, parseTime } from "./prefs";

/** Schalter und Uhrzeit aus den Einstellungen speichern. */
export async function savePushPrefsAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const time = parseTime(String(formData.get("time") ?? ""));
  const prefs = {
    minute: time ?? normalizeMinute(DEFAULT_PUSH_MINUTE),
    tasks: formData.get("tasks") === "on",
    waste: formData.get("waste") === "on",
    weekPack: formData.get("weekPack") === "on",
    mealPack: formData.get("mealPack") === "on",
    shoppingDone: formData.get("shoppingDone") === "on",
    confirm: formData.get("confirm") === "on",
    review: formData.get("review") === "on",
  };
  await savePushPrefs(viewer.personId, prefs);
  revalidatePath("/einstellungen");
  revalidatePath("/kalender");
}
