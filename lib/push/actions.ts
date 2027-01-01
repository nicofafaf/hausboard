"use server";

import { revalidatePath } from "next/cache";
import { requireFamily } from "../auth";
import { getPushPrefs, savePushPrefs } from "../repo";
import { DEFAULT_PUSH_MINUTE, normalizeMinute, parseTime } from "./prefs";
import { TRIGGER_DEFS } from "./triggers";

/** Schalter und Uhrzeit aus den Einstellungen speichern. */
export async function savePushPrefsAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const current = await getPushPrefs(viewer.personId);
  const time = parseTime(String(formData.get("time") ?? ""));
  const prefs = {
    ...current,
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

/** Fünf Auslöser-Schalter auf /einstellungen speichern; nur für die eigene Person. */
export async function savePushTriggersAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const current = await getPushPrefs(viewer.personId);
  const next = { ...current };
  for (const entry of TRIGGER_DEFS) {
    next[entry.field] = formData.get(entry.field) === "on";
  }
  // W5 P5: Erinnerung 18 Uhr je Person. Fehlt das Feld (ältere Formulare), bleibt der Stand.
  if (formData.has("erinnerung18")) {
    next.erinnerung18 = formData.get("erinnerung18") === "on";
  }
  await savePushPrefs(viewer.personId, next);
  revalidatePath("/einstellungen");
}
