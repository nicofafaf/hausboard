/**
 * Was der Bereich „Müll" zeigt: die echten nächsten Termine aus dem Kalender,
 * der Abend-vorher-Hinweis nur wenn er zutrifft, und Karten mit dem jeweils
 * nächsten Termin je Tonne. Nichts wird geschätzt.
 */
import { diffDays, formatDate, type DayKey } from "../date";
import {
  WASTE_TYPES,
  pickupWhen,
  type WasteKind,
  type WastePickup,
  type WasteView,
} from "../haushalt/waste";
import { wasteWhen } from "./facts";

export interface WasteLine {
  date: DayKey;
  /** „morgen", „in 4 Tagen". */
  when: string;
  /** „Do, 11.12." */
  day: string;
  labels: string;
}

export interface WasteLead {
  labels: string;
  when: string;
  day: string;
  /** Zutreffender Hinweis für den Abend vorher, sonst null. */
  tonight: string | null;
}

export interface WasteCard {
  id: string;
  title: string;
  value: string;
  unit: string;
  hint: string;
  href: string;
}

export interface WastePutOut {
  kind: WasteKind;
  date: DayKey;
  label: string;
}

/** Nur die vier Tonnen, die eine Karte bekommen – Rest steht in „Alle Termine". */
const CARD_KINDS: WasteKind[] = WASTE_TYPES.slice(0, 4).map((type) => type.kind);

export function wasteLabels(pickups: WastePickup[]): string {
  return pickups.map((pickup) => pickup.label).join(" & ");
}

function dayLabel(date: DayKey): string {
  return formatDate(date);
}

/**
 * Der Abend-vorher-Hinweis: „heute Abend rausstellen" gilt nur, wenn der
 * nächste Termin morgen ist. Am Termintag selbst steht „heute rausstellen".
 */
export function tonightHint(view: WasteView): string | null {
  const days = view.next?.daysUntil ?? null;
  if (days === null) return null;
  if (days === 1) return "Heute Abend rausstellen";
  if (days === 0) return "Heute rausstellen";
  return null;
}

export function wasteLead(view: WasteView): WasteLead | null {
  if (!view.next || view.nextPickups.length === 0) return null;
  return {
    labels: wasteLabels(view.nextPickups),
    when: wasteWhen(view.next.daysUntil),
    day: dayLabel(view.next.date),
    tonight: tonightHint(view),
  };
}

/** Die folgenden Termine nach dem nächsten, je Tag eine Zeile. */
export function wasteFollowUps(view: WasteView, max = 3): WasteLine[] {
  if (!view.nextDate) return [];
  const byDate = new Map<DayKey, string[]>();
  for (const pickup of view.upcoming) {
    if (pickup.date <= view.nextDate) continue;
    const list = byDate.get(pickup.date) ?? [];
    list.push(pickup.label);
    byDate.set(pickup.date, list);
  }
  return [...byDate.entries()]
    .sort((left, right) => left[0].localeCompare(right[0]))
    .slice(0, max)
    .map(([date, labels]) => ({
      date,
      when: wasteWhen(diffDays(view.nextDate ?? date, date)),
      day: dayLabel(date),
      labels: labels.join(" & "),
    }));
}

/**
 * Vier Tonnen-Karten plus „Alle Termine". Fehlt ein Termin, steht dort „–"
 * statt einer erfundenen Zahl.
 */
export function wasteCards(view: WasteView, dayKey: DayKey): WasteCard[] {
  const cards = CARD_KINDS.map((kind): WasteCard => {
    const entry = view.entries.find((item) => item.kind === kind) ?? null;
    const type = WASTE_TYPES.find((item) => item.kind === kind);
    const title = type?.label ?? kind;
    if (!entry?.next) {
      return {
        id: kind,
        title,
        value: "–",
        unit: "kein Termin",
        hint: "Noch nicht gepflegt",
        href: "/muell",
      };
    }
    const next = entry.next;
    return {
      id: kind,
      title,
      value: String(next.daysUntil),
      unit: next.daysUntil === 0 ? "heute" : next.daysUntil === 1 ? "Tag" : "Tage",
      hint: pickupWhen(next.date, dayKey),
      href: "/muell",
    };
  });

  const last = view.upcoming[view.upcoming.length - 1] ?? null;
  cards.push({
    id: "alle",
    title: "Alle Termine",
    value: String(view.upcoming.length),
    unit: view.upcoming.length === 1 ? "Termin" : "Termine",
    hint: last ? `bis ${formatDate(last.date)}` : "Noch keine Abfuhr geplant",
    href: "/muell",
  });

  return cards;
}

/**
 * Die eine Hauptaktion: „rausgestellt" bestätigen – nur wenn der Termin heute
 * oder morgen ist, noch niemand bestätigt hat und es die Aktion wirklich gibt.
 */
export function wastePutOut(view: WasteView): WastePutOut | null {
  for (const pickup of view.nextPickups) {
    if (pickup.daysUntil < 0 || pickup.daysUntil > 1) continue;
    if (pickup.confirmation?.putOutAt) continue;
    return { kind: pickup.kind, date: pickup.date, label: pickup.label };
  }
  return null;
}
