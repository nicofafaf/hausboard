/**
 * Familienparty-Termine. Es gibt dafür keine eigene Tabelle: eine kleine
 * JSON-Liste in den Einstellungen reicht, weil nur wenige Termine im Jahr
 * anstehen. Ungültige Zeilen fallen still weg.
 */
import { isDayKey } from "../date";

export const PARTY_EVENTS_KEY = "family_party_events";

export interface PartyEvent {
  id: string;
  title: string;
  date: string;
}

export function parsePartyEvents(raw: string | null): PartyEvent[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const seen = new Set<string>();
  const events: PartyEvent[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id.trim() : "";
    const title = typeof record.title === "string" ? record.title.trim().slice(0, 80) : "";
    const date = typeof record.date === "string" ? record.date.trim() : "";
    if (!id || !title || !isDayKey(date) || seen.has(id)) continue;
    seen.add(id);
    events.push({ id, title, date });
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, "de"));
}

export function addPartyEvent(
  existing: PartyEvent[],
  input: { title: string; date: string },
): PartyEvent[] {
  const title = input.title.trim().slice(0, 80);
  if (!title || !isDayKey(input.date)) return existing;
  const id = `p-${input.date.replaceAll("-", "")}-${existing.length + 1}`;
  if (existing.some((event) => event.id === id)) return existing;
  return parsePartyEvents(JSON.stringify([...existing, { id, title, date: input.date }]));
}

export function removePartyEvent(existing: PartyEvent[], id: string): PartyEvent[] {
  return existing.filter((event) => event.id !== id);
}
