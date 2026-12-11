"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../auth";
import { setSetting } from "../repo";
import {
  serializeTvAnnouncementSettings,
  timeToMinute,
  TV_ANNOUNCEMENT_DEFAULTS,
  TV_ANNOUNCEMENTS_KEY,
} from "./announcements";

/** Admin stellt An, Zeitfenster und Lautstärke der ruhigen TV-Ansagen ein. */
export async function saveTvAnnouncementsAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const enabled = formData.get("enabled") === "on";
  const from = timeToMinute(String(formData.get("from") ?? ""));
  const to = timeToMinute(String(formData.get("to") ?? ""));
  if (from === null || to === null || from >= to) {
    redirect("/einstellungen?fehler=tv");
  }

  const rawVolume = Number(formData.get("volume"));
  const volume = Number.isFinite(rawVolume)
    ? Math.min(1, Math.max(0, rawVolume > 1 ? rawVolume / 100 : rawVolume))
    : TV_ANNOUNCEMENT_DEFAULTS.volume;

  await setSetting(
    TV_ANNOUNCEMENTS_KEY,
    serializeTvAnnouncementSettings({ enabled, fromMinute: from, toMinute: to, volume }),
  );
  revalidatePath("/tv");
  revalidatePath("/einstellungen");
  redirect("/einstellungen?ok=tv");
}
