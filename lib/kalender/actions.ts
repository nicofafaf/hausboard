"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireFamily } from "../auth";
import { deleteSetting, getSetting, setSetting } from "../repo";
import { newUrlToken } from "../tokens";
import { CALENDAR_TOKEN_KEY } from "./config";
import { PARTY_EVENTS_KEY, addPartyEvent, parsePartyEvents, removePartyEvent } from "./partyEvents";

/** Neuen geheimen Kalender-Token erzeugen. Ein alter wird ungültig. */
export async function createCalendarTokenAction(): Promise<void> {
  await requireFamily();
  await setSetting(CALENDAR_TOKEN_KEY, newUrlToken());
  revalidatePath("/kalender");
  revalidatePath("/einstellungen");
}

export async function revokeCalendarTokenAction(): Promise<void> {
  await requireFamily();
  await deleteSetting(CALENDAR_TOKEN_KEY);
  revalidatePath("/kalender");
  revalidatePath("/einstellungen");
}

/** Familienparty-Termin eintragen – nur der Admin. */
export async function addPartyEventAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const title = String(formData.get("title") ?? "");
  const date = String(formData.get("date") ?? "");
  const existing = parsePartyEvents(await getSetting(PARTY_EVENTS_KEY));
  await setSetting(PARTY_EVENTS_KEY, JSON.stringify(addPartyEvent(existing, { title, date })));
  revalidatePath("/kalender");
}

export async function removePartyEventAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const existing = parsePartyEvents(await getSetting(PARTY_EVENTS_KEY));
  await setSetting(PARTY_EVENTS_KEY, JSON.stringify(removePartyEvent(existing, id)));
  revalidatePath("/kalender");
}
