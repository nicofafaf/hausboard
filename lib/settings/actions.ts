"use server";

import { revalidatePath } from "next/cache";
import { forbidden, redirect } from "next/navigation";
import { lastAdminError, normalizeRole } from "../access";
import { requireAdmin } from "../auth";
import { backupFileName, type BackupEntry } from "../backup/files";
import { listBackupEntries, runPgDump, runPgRestore } from "../backup/storage";
import { parseBackupText, restoreBackupData } from "../backup/import";
import { prisma } from "../db";
import { isSecurityUnlocked } from "../security/phrase";
import { getPushPrefs, savePushPrefs, getSetting, setSetting } from "../repo";
import { parseSpieleabendTage, setzeSpieleabendTage } from "../haushalt/spieleabend";
import {
  parseTvAnnouncementSettings,
  serializeTvAnnouncementSettings,
  timeToMinute,
  TV_ANNOUNCEMENTS_KEY,
} from "../tv/announcements";
import {
  BOX_SETTINGS_KEY,
  DISPLAY_SETTINGS_KEY,
  HOUSEHOLD_SETTINGS_KEY,
  PERSON_PROFILE_SETTINGS_KEY,
  eurosToCents,
  parseBoxSettings,
  parseDisplaySettings,
  parseHouseholdSettings,
  parsePersonProfiles,
  serializeBoxSettings,
  serializeDisplaySettings,
  serializeHouseholdSettings,
  serializePersonProfiles,
  type DisplaySettings,
} from "./model";

function refresh(): void {
  revalidatePath("/einstellungen");
  revalidatePath("/tv");
  revalidatePath("/", "layout");
}

function text(formData: FormData, key: string, max = 200): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function listValues(formData: FormData, key: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of formData.getAll(key)) {
    const clean = String(value).trim().replace(/\s+/g, " ").slice(0, 40);
    const folded = clean.toLocaleLowerCase("de-DE");
    if (!clean || seen.has(folded)) continue;
    seen.add(folded);
    result.push(clean);
    if (result.length >= 12) break;
  }
  return result;
}

export async function saveHouseholdSettingsAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const current = parseHouseholdSettings(await getSetting(HOUSEHOLD_SETTINGS_KEY));
  const next = {
    name: text(formData, "name", 80) || current.name,
    address: text(formData, "address", 160) || current.address,
    waste: text(formData, "waste", 120) || current.waste,
    timeZone: text(formData, "timeZone", 60) || current.timeZone,
  };
  await setSetting(HOUSEHOLD_SETTINGS_KEY, serializeHouseholdSettings(next));
  refresh();
}

function parseBirthday(value: string): { day: number; month: number; year: number | null } | null | "invalid" {
  const raw = value.trim();
  if (!raw) return null;
  const german = /^(\d{1,2})\.(\d{1,2})\.?(\d{4})?$/.exec(raw);
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const day = german ? Number(german[1]) : iso ? Number(iso[3]) : Number.NaN;
  const month = german ? Number(german[2]) : iso ? Number(iso[2]) : Number.NaN;
  const year = german ? (german[3] ? Number(german[3]) : null) : iso ? Number(iso[1]) : null;
  if (!Number.isInteger(day) || !Number.isInteger(month)) return "invalid";
  if (day < 1 || day > 31 || month < 1 || month > 12) return "invalid";
  return { day, month, year };
}

export async function savePersonSettingsAction(formData: FormData): Promise<void> {
  const viewer = await requireAdmin();
  const personId = text(formData, "personId", 80);
  const person = personId
    ? await prisma.person.findUnique({ where: { id: personId } })
    : null;
  if (!person || !person.active || person.role === "GUEST") return;

  const role = normalizeRole(text(formData, "role", 20));
  if (person.role !== role && !(await isSecurityUnlocked(viewer.personId))) {
    forbidden();
  }
  const adminCount = await prisma.person.count({ where: { active: true, role: "ADMIN" } });
  if (lastAdminError({ targetRole: person.role, nextRole: role, adminCount })) return;

  const household = role === "ADMIN";
  const notifications = household && formData.get("notifications") === "on";

  const profiles = parsePersonProfiles(await getSetting(PERSON_PROFILE_SETTINGS_KEY));
  const color = text(formData, "color", 20);
  const dislikes = listValues(formData, "dislikes");
  const allergies = listValues(formData, "allergies");
  profiles[person.id] = {
    color: /^#[0-9a-fA-F]{6}$/.test(color) ? color : profiles[person.id]?.color ?? "#c9a227",
    dislikes: dislikes.join(", "),
    allergies: allergies.join(", "),
  };

  const birthday = parseBirthday(text(formData, "birthday", 20));

  await prisma.$transaction(async (tx) => {
    await tx.person.update({
      where: { id: person.id },
      data: { role, getsReminders: notifications, dislikes, allergies },
    });
    if (person.role !== role) {
      await tx.roleChange.create({
        data: {
          personId: person.id,
          fromRole: person.role,
          toRole: role,
          changedByPersonId: viewer.personId,
        },
      });
    }
    if (birthday !== "invalid") {
      await tx.specialDay.deleteMany({ where: { personId: person.id, kind: "BIRTHDAY" } });
      if (birthday) {
        await tx.specialDay.create({
          data: {
            personId: person.id,
            kind: "BIRTHDAY",
            day: birthday.day,
            month: birthday.month,
            year: birthday.year,
            createdByPersonId: viewer.personId,
          },
        });
      }
    }
  });

  await setSetting(PERSON_PROFILE_SETTINGS_KEY, serializePersonProfiles(profiles));
  refresh();
}

export async function saveNotificationSettingsAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const fields = ["tasks", "waste", "mealPack", "shoppingDone", "confirm"] as const;
  const people = await prisma.person.findMany({
    where: { active: true, role: { in: ["ADMIN", "FAMILY", "FRIEND"] } },
    select: { id: true },
  });

  for (const person of people) {
    const current = await getPushPrefs(person.id);
    const next = { ...current };
    for (const field of fields) {
      next[field] = formData.get(field) === "on";
    }
    await savePushPrefs(person.id, next);
  }

  // W5 P3: fester Wochentag für den Spieleabend.
  if (formData.has("spieleabend")) {
    await setzeSpieleabendTage(parseSpieleabendTage(String(formData.get("spieleabend") ?? "")));
  }

  const currentTv = parseTvAnnouncementSettings(await getSetting(TV_ANNOUNCEMENTS_KEY));
  const from = timeToMinute(text(formData, "tvFrom", 5));
  const to = timeToMinute(text(formData, "tvTo", 5));
  const rawVolume = Number(formData.get("tvVolume"));
  await setSetting(
    TV_ANNOUNCEMENTS_KEY,
    serializeTvAnnouncementSettings({
      enabled: formData.get("tv") === "on",
      fromMinute: from ?? currentTv.fromMinute,
      toMinute: to ?? currentTv.toMinute,
      volume: Number.isFinite(rawVolume)
        ? Math.min(1, Math.max(0, rawVolume > 1 ? rawVolume / 100 : rawVolume))
        : currentTv.volume,
    }),
  );
  refresh();
}

export async function saveBoxSettingsAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const current = parseBoxSettings(await getSetting(BOX_SETTINGS_KEY));
  const next = {
    eveningPriceCents: eurosToCents(text(formData, "eveningPrice", 20), current.eveningPriceCents),
    feastPriceCents: eurosToCents(text(formData, "feastPrice", 20), current.feastPriceCents),
    sundayDuel: formData.get("sundayDuel") === "on",
  };
  await setSetting(BOX_SETTINGS_KEY, serializeBoxSettings(next));
  refresh();
}

export async function saveDisplaySettingsAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const current = parseDisplaySettings(await getSetting(DISPLAY_SETTINGS_KEY));
  const rawSize = Number(formData.get("tvFontSize"));
  const rawBrightness = Number(formData.get("cardBrightness"));
  const next: DisplaySettings = {
    sound: formData.get("sound") === "on",
    mealSound: formData.get("mealSound") === "on",
    reduceMotion: formData.get("reduceMotion") === "on",
    tvFontSize: rawSize === 125 || rawSize === 150 ? rawSize : current.tvFontSize,
    cardBrightness: Number.isFinite(rawBrightness)
      ? Math.min(140, Math.max(40, Math.round(rawBrightness)))
      : current.cardBrightness,
  };
  await setSetting(DISPLAY_SETTINGS_KEY, serializeDisplaySettings(next));
  refresh();
}

export async function restoreBackupAction(formData: FormData): Promise<void> {
  const viewer = await requireAdmin();
  if (!(await isSecurityUnlocked(viewer.personId))) forbidden();
  const name = text(formData, "name", 120);
  const entries = await listBackupEntries();
  if (!entries.some((entry) => entry.name === name)) {
    redirect("/einstellungen?fehler=wiederherstellen");
  }

  try {
    // Wenn die gewählte Datei gerade selbst geschrieben wurde, nicht überschreiben.
    if (name !== backupFileName()) {
      let safety: BackupEntry | null = null;
      try {
        safety = await runPgDump();
        if (safety.name === name) {
          // Seltene Minuten-Kollision: die gewählte Datei bleibt unangetastet.
          throw new Error("Sicherung würde die gewählte Datei überschreiben.");
        }
      } catch (error) {
        console.error(
          "Sicherung vor dem Wiederherstellen fehlgeschlagen:",
          error instanceof Error ? error.message : error,
        );
        redirect("/einstellungen?fehler=wiederherstellen");
      }
    }
    await runPgRestore(name);
  } catch (error) {
    console.error(
      "Wiederherstellen fehlgeschlagen:",
      error instanceof Error ? error.message : error,
    );
    redirect("/einstellungen?fehler=wiederherstellen");
  }

  refresh();
  redirect("/einstellungen?ok=wiederhergestellt");
}

/** JSON-Sicherung einlesen: ersetzt die Haushaltsdaten, nicht die Anmeldung. */
export async function importJsonBackupAction(formData: FormData): Promise<void> {
  const viewer = await requireAdmin();
  if (!(await isSecurityUnlocked(viewer.personId))) forbidden();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0 || file.size > 20 * 1024 * 1024) {
    redirect("/einstellungen?fehler=json-import");
  }
  try {
    const text = await file.text();
    const parsed = parseBackupText(text);
    await restoreBackupData(parsed);
  } catch (error) {
    console.error(
      "JSON-Sicherung einlesen fehlgeschlagen:",
      error instanceof Error ? error.message : error,
    );
    redirect("/einstellungen?fehler=json-import");
  }

  refresh();
  revalidatePath("/", "layout");
  redirect("/einstellungen?ok=json-import");
}
