/**
 * Erinnerungs-Einstellungen je Person. Reine Regeln: Uhrzeit und Anlässe,
 * Vorgabe 19:00. Die Anlässe sind bewusst als feste Liste gehalten, damit
 * Oberfläche, Versand und Tests dieselben Schlüssel nutzen.
 */
export type PushKind =
  | "tasks"
  | "waste"
  | "weekpack"
  | "mealpack"
  | "shopping"
  | "confirm"
  | "review"
  | "days"
  | "due"
  | "waste-day"
  | "weekdraw"
  | "tvfree"
  | "budget";

export interface PushPrefs {
  /** Minuten seit Mitternacht in Europe/Berlin. */
  minute: number;
  tasks: boolean;
  waste: boolean;
  weekPack: boolean;
  mealPack: boolean;
  shoppingDone: boolean;
  confirm: boolean;
  review: boolean;
  /** Fünf neue Auslöser (Runde 12). */
  dueToday: boolean;
  weekDraw: boolean;
  tvFree: boolean;
  budget: boolean;
  /** W5 P5: Erinnerung um 18:00 für offene Aufgaben des Tages (Vorgabe an). */
  erinnerung18?: boolean;
}

export const PUSH_KINDS: {
  key: PushKind;
  field: "tasks" | "waste" | "weekPack" | "mealPack" | "shoppingDone" | "confirm" | "review";
  label: string;
}[] = [
  { key: "tasks", field: "tasks", label: "Aufgaben abends" },
  { key: "waste", field: "waste", label: "Müll am Vorabend" },
  { key: "weekpack", field: "weekPack", label: "Wochenaufgaben da" },
  { key: "mealpack", field: "mealPack", label: "Essenspack Montag" },
  { key: "shopping", field: "shoppingDone", label: "Einkaufsliste fertig" },
  { key: "confirm", field: "confirm", label: "Bestätigung wartet" },
  { key: "review", field: "review", label: "Wochenrückblick" },
];

export const DEFAULT_PUSH_MINUTE = 19 * 60;

export const DEFAULT_PUSH_PREFS: PushPrefs = {
  minute: DEFAULT_PUSH_MINUTE,
  tasks: true,
  waste: true,
  weekPack: true,
  mealPack: true,
  shoppingDone: true,
  confirm: true,
  review: true,
  dueToday: true,
  weekDraw: true,
  tvFree: true,
  budget: true,
  erinnerung18: true,
};

/** Ungültige oder fehlende Werte fallen ruhig auf 19:00 zurück. */
export function normalizeMinute(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_PUSH_MINUTE;
  const whole = Math.round(value);
  if (whole < 0 || whole > 23 * 60 + 59) return DEFAULT_PUSH_MINUTE;
  return whole;
}

export function formatMinute(minute: number): string {
  const safe = normalizeMinute(minute);
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

/** "19:00" aus einem Zeitfeld; ungültige Eingabe ergibt null. */
export function parseTime(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

/**
 * Fällig, sobald die eingestellte Minute erreicht ist – mit zehn Minuten
 * Spielraum, damit ein Minuten-Takt oder ein Neustart nichts verpasst.
 */
export function isDueAt(prefsMinute: number, minuteOfDay: number): boolean {
  const start = normalizeMinute(prefsMinute);
  const delta = minuteOfDay - start;
  return delta >= 0 && delta < 10;
}

/** Nur die eingeschalteten Anlässe, in ruhiger Reihenfolge. */
export function enabledKinds(prefs: PushPrefs): PushKind[] {
  return PUSH_KINDS.filter((entry) => prefs[entry.field]).map((entry) => entry.key);
}

export function kindLabel(kind: PushKind): string {
  return PUSH_KINDS.find((entry) => entry.key === kind)?.label ?? kind;
}
