/**
 * Erinnerung an Abfuhrtermine – am Abend vor dem Termin, für Schadstoffe eine
 * Woche vorher (Sammelstelle statt Tonne an der Straße).
 *
 * Reine Funktionen: Die Termine kommen herein, die Uhr wird hereingereicht,
 * damit die Auswahl ohne Datenbank testbar bleibt. Wer zuständig ist, folgt
 * derselben Wochenrotation wie die Wochenaufgaben.
 */
import { addDays, diffDays, type DayKey } from "../date";
import { assigneeForWeek, type PauseRecord } from "./rotation";
import type { PersonRecord } from "../types";
import { isHazardousWaste, wasteLabelText, type WastePickup } from "./waste";

/** Tonnen: am Abend davor. */
export const WASTE_REMINDER_DAYS = 1;
/** Schadstoffe: eine Woche vorher, weil sie zur Sammelstelle gebracht werden. */
export const WASTE_HAZARD_DAYS = 7;

export interface WasteReminderItem {
  pickup: WastePickup;
  hazardous: boolean;
  /** "morgen" für Tonnen, "woche" für Schadstoffe. */
  lead: "morgen" | "woche";
  /** Vorschlag aus der Wochenrotation. */
  suggestedPersonId: string | null;
  suggestedName: string | null;
  claimedByPersonId: string | null;
  claimedByName: string | null;
  done: boolean;
}

/** Soll dieser Termin heute Abend auf der Erinnerung stehen? */
export function remindsToday(kind: WastePickup["kind"], daysUntil: number): boolean {
  if (isHazardousWaste(kind)) return daysUntil === WASTE_HAZARD_DAYS;
  return daysUntil === WASTE_REMINDER_DAYS;
}

/**
 * Kandidaten sind alle Termine der nächsten Tage (die Seite übergibt sie);
 * hier wird ausgewählt und angereichert.
 */
export function wasteReminderItems(
  pickups: WastePickup[],
  dayKey: DayKey,
  people: PersonRecord[],
  pauses: PauseRecord[] = [],
): WasteReminderItem[] {
  return pickups
    .filter((pickup) => remindsToday(pickup.kind, diffDays(dayKey, pickup.date)))
    .map((pickup): WasteReminderItem => {
      const assignee = assigneeForWeek(pickup.date, people, pauses);
      const hazardous = isHazardousWaste(pickup.kind);
      return {
        pickup,
        hazardous,
        lead: hazardous ? "woche" : "morgen",
        suggestedPersonId: assignee?.id ?? null,
        suggestedName: assignee?.name ?? null,
        claimedByPersonId: pickup.confirmation?.claimedByPersonId ?? null,
        claimedByName: pickup.confirmation?.claimedByName ?? null,
        done: Boolean(pickup.confirmation?.putOutAt),
      };
    })
    .sort((a, b) => a.pickup.date.localeCompare(b.pickup.date));
}

/** „Morgen: Gelbe Tonne“ bzw. „In einer Woche: Schadstoffe“. */
export function wasteReminderHeadline(items: WasteReminderItem[]): string | null {
  if (items.length === 0) return null;
  const labels = wasteLabelText(items.map((item) => item.pickup));
  return items[0].lead === "woche" ? `In einer Woche: ${labels}` : `Morgen: ${labels}`;
}

/** Der Abend, an dem erinnert wird: einen Tag vor dem Termin bzw. eine Woche. */
export function reminderEvening(date: DayKey, hazardous: boolean): DayKey {
  return addDays(date, hazardous ? -WASTE_HAZARD_DAYS : -WASTE_REMINDER_DAYS);
}
