/**
 * Ruhige TV-Ansagen (Paket 31): drei Anlässe, ein Satz, höchstens zwei pro
 * Abend. Reine Funktionen auf Snapshot und Müllansicht – die Uhr und die
 * Minuten des Tages werden hereingereicht, damit Zeitzonen testbar bleiben.
 *
 * Kein Blinken, kein Rot, keine Mahnung: nur ein Satz mit Name, Dauer und
 * einer Frage. Die Ausführung („Ich mach's“) prüft der Server erneut.
 */
import { diffDays, type DayKey } from "../date";
import { buildTaskViews, type TaskView } from "../haushalt/board";
import type { WasteKind, WasteView } from "../haushalt/waste";
import type { PersonRecord, Snapshot } from "../types";

export type TvAnnouncementKind = "task" | "waste" | "confirm";

export type TvAnnouncementAction =
  | { type: "task"; taskId: string; personId: string }
  | { type: "waste"; kinds: WasteKind[]; date: DayKey; personId: string }
  | { type: "confirm"; completionId: string; personId: string };

export interface TvAnnouncement {
  id: string;
  kind: TvAnnouncementKind;
  /** Genau dieser Satz steht am TV und wird gesprochen. */
  text: string;
  action: TvAnnouncementAction;
}

export interface TvAnnouncementSettings {
  enabled: boolean;
  /** Minuten seit Mitternacht in Europe/Berlin. */
  fromMinute: number;
  toMinute: number;
  /** 0 … 1; Vorgabe 0,6. */
  volume: number;
}

export const TV_ANNOUNCEMENTS_KEY = "tvAnnouncements";

export const TV_ANNOUNCEMENT_DEFAULTS: TvAnnouncementSettings = {
  enabled: true,
  fromMinute: 18 * 60,
  toMinute: 22 * 60,
  volume: 0.6,
};

/** Eine Aufgabe gilt ab drei Tagen als liegen geblieben. */
export const ANNOUNCEMENT_TASK_DAYS = 3;

/** Eine Bestätigung zählt ab mehr als 24 Stunden. */
export const ANNOUNCEMENT_CONFIRM_MS = 24 * 60 * 60 * 1000;

/** Höchstens zwei Meldungen pro Abend. */
export const ANNOUNCEMENTS_PER_EVENING = 2;

/** „18:30“ → 1110. Ungültige Eingaben ergeben null. */
export function timeToMinute(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

export function minuteToTime(minute: number): string {
  const safe = Math.min(23 * 60 + 59, Math.max(0, Math.round(minute)));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

function clampVolume(value: unknown): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return TV_ANNOUNCEMENT_DEFAULTS.volume;
  return Math.round(Math.min(1, Math.max(0, number)) * 100) / 100;
}

/** Kaputtes JSON fällt still auf die Vorgabe zurück. */
export function parseTvAnnouncementSettings(raw: string | null | undefined): TvAnnouncementSettings {
  if (!raw) return { ...TV_ANNOUNCEMENT_DEFAULTS };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...TV_ANNOUNCEMENT_DEFAULTS };
  }
  if (typeof parsed !== "object" || parsed === null) return { ...TV_ANNOUNCEMENT_DEFAULTS };
  const value = parsed as { enabled?: unknown; from?: unknown; to?: unknown; volume?: unknown };
  const from = typeof value.from === "string" ? timeToMinute(value.from) : null;
  const to = typeof value.to === "string" ? timeToMinute(value.to) : null;
  return {
    enabled: value.enabled !== false,
    fromMinute: from ?? TV_ANNOUNCEMENT_DEFAULTS.fromMinute,
    toMinute: to ?? TV_ANNOUNCEMENT_DEFAULTS.toMinute,
    volume: clampVolume(value.volume),
  };
}

export function serializeTvAnnouncementSettings(settings: TvAnnouncementSettings): string {
  return JSON.stringify({
    enabled: settings.enabled,
    from: minuteToTime(settings.fromMinute),
    to: minuteToTime(settings.toMinute),
    volume: clampVolume(settings.volume),
  });
}

/** Abendfenster: von … bis, Ende exklusiv. */
export function isAnnouncementWindow(
  settings: TvAnnouncementSettings,
  minuteOfDay: number,
): boolean {
  if (!settings.enabled) return false;
  if (settings.fromMinute === settings.toMinute) return false;
  if (settings.fromMinute < settings.toMinute) {
    return minuteOfDay >= settings.fromMinute && minuteOfDay < settings.toMinute;
  }
  return minuteOfDay >= settings.fromMinute || minuteOfDay < settings.toMinute;
}

const NUMBER_WORDS = [
  "null",
  "einem",
  "zwei",
  "drei",
  "vier",
  "fünf",
  "sechs",
  "sieben",
  "acht",
  "neun",
  "zehn",
] as const;

/** „drei Tage“ – Zahlwort bis zehn, danach die Ziffer. */
export function daysWord(days: number): string {
  const safe = Math.max(1, Math.round(days));
  return NUMBER_WORDS[safe] ?? String(safe);
}

/** Wer am wenigsten offen hat, wird gefragt. Reine Regel, gleiche Stimmen alphabetisch. */
function pickPerson(
  people: PersonRecord[],
  tasks: TaskView[],
  options: { excludeId?: string | null; mustConfirm?: boolean } = {},
): PersonRecord | null {
  const load = new Map<string, number>();
  for (const task of tasks) {
    if (!task.due || task.completedInPeriod || !task.assigneeId) continue;
    load.set(task.assigneeId, (load.get(task.assigneeId) ?? 0) + 1);
  }

  const candidates = people.filter(
    (person) =>
      person.active &&
      (person.role === "ADMIN" || person.role === "FAMILY") &&
      (!options.excludeId || person.id !== options.excludeId) &&
      (!options.mustConfirm || person.canConfirm !== false),
  );

  return (
    [...candidates].sort(
      (a, b) =>
        (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0) ||
        a.name.localeCompare(b.name, "de"),
    )[0] ?? null
  );
}

/** Tage, die eine Aufgabe offen ist: seit der letzten Erledigung bzw. seit dem Termin. */
function openDays(task: TaskView, dayKey: DayKey): number | null {
  if (task.rhythm.type === "once" && task.dueOn) {
    return Math.max(0, diffDays(task.dueOn, dayKey));
  }
  return task.daysSince;
}

function taskAnnouncement(
  snapshot: Snapshot,
  tasks: TaskView[],
  dayKey: DayKey,
): TvAnnouncement | null {
  const candidates = tasks
    .filter(
      (task) =>
        task.scope === "SHARED" &&
        !task.voluntary &&
        task.due &&
        !task.completedInPeriod &&
        task.status === "open" &&
        task.assigneeId === null &&
        task.areaId !== "",
    )
    .map((task) => ({ task, days: openDays(task, dayKey) }))
    .filter(
      (entry): entry is { task: TaskView; days: number } =>
        entry.days !== null && entry.days >= ANNOUNCEMENT_TASK_DAYS,
    )
    .sort((a, b) => b.days - a.days || a.task.title.localeCompare(b.task.title, "de"));

  const entry = candidates[0];
  if (!entry) return null;

  const person = pickPerson(snapshot.people, tasks);
  if (!person) return null;

  return {
    id: `task:${entry.task.id}`,
    kind: "task",
    // Beispiel: „Die Küche ist seit drei Tagen nicht erledigt. Nico, übernimmst du sie?“
    text: `„${entry.task.title}“ ist seit ${daysWord(entry.days)} Tagen offen. ${person.name}, übernimmst du sie?`,
    action: { type: "task", taskId: entry.task.id, personId: person.id },
  };
}

function wasteAnnouncement(
  snapshot: Snapshot,
  tasks: TaskView[],
  waste: WasteView | null,
): TvAnnouncement | null {
  const pickup = waste?.next;
  if (!pickup || pickup.daysUntil < 0 || pickup.daysUntil > 1) return null;

  // Nur Tonnen, die noch nicht rausgestellt sind.
  const open = waste!.nextPickups.filter((entry) => !entry.confirmation?.putOutAt);
  if (open.length === 0) return null;

  const person = pickPerson(snapshot.people, tasks);
  if (!person) return null;

  const when = pickup.daysUntil === 0 ? "Heute" : "Morgen";
  const labels = open.map((entry) => entry.label).join(" und ");
  const question = open.length === 1 ? "Steht sie schon draußen?" : "Stehen sie schon draußen?";

  return {
    id: `waste:${pickup.date}:${open.map((entry) => entry.kind).join(",")}`,
    kind: "waste",
    text: `${when} früh kommt die Abfuhr für ${labels}. ${question}`,
    action: {
      type: "waste",
      kinds: open.map((entry) => entry.kind),
      date: pickup.date,
      personId: person.id,
    },
  };
}

function confirmAnnouncement(
  snapshot: Snapshot,
  tasks: TaskView[],
  now: number,
): TvAnnouncement | null {
  const areaById = new Map(snapshot.areas.map((area) => [area.id, area]));
  const taskById = new Map(snapshot.tasks.map((task) => [task.id, task]));
  const personById = new Map(snapshot.people.map((person) => [person.id, person]));

  const waiting = snapshot.completions
    .filter((completion) => {
      if (completion.status !== "PENDING" || !completion.reportedAt) return false;
      const reported = new Date(completion.reportedAt).getTime();
      if (!Number.isFinite(reported) || now - reported < ANNOUNCEMENT_CONFIRM_MS) return false;
      const task = taskById.get(completion.taskId);
      if (!task || task.scope !== "SHARED") return false;
      return areaById.get(task.areaId)?.type === "SHARED";
    })
    .sort(
      (a, b) =>
        new Date(a.reportedAt ?? 0).getTime() - new Date(b.reportedAt ?? 0).getTime(),
    );

  for (const completion of waiting) {
    const task = taskById.get(completion.taskId);
    const reporter = personById.get(completion.personId);
    if (!task || !reporter) continue;

    const confirmer = pickPerson(snapshot.people, tasks, {
      excludeId: completion.personId,
      mustConfirm: true,
    });
    if (!confirmer) continue;

    const hours = Math.floor(
      (now - new Date(completion.reportedAt ?? 0).getTime()) / 3_600_000,
    );
    return {
      id: `confirm:${completion.id}`,
      kind: "confirm",
      text: `${reporter.name} wartet seit ${hours} Stunden auf deine Bestätigung für „${task.title}“.`,
      action: { type: "confirm", completionId: completion.id, personId: confirmer.id },
    };
  }

  return null;
}

/**
 * Alle drei Anlässe, ohne Zeitfenster: erst Müll (Termin tonight), dann die
 * alte Aufgabe, zuletzt die wartende Bestätigung. Die Anzeige nimmt davon
 * höchstens zwei pro Abend.
 */
export function buildAnnouncementCandidates(
  snapshot: Snapshot,
  waste: WasteView | null,
  now: number,
): TvAnnouncement[] {
  const tasks = buildTaskViews(snapshot);
  return [
    wasteAnnouncement(snapshot, tasks, waste),
    taskAnnouncement(snapshot, tasks, snapshot.dayKey),
    confirmAnnouncement(snapshot, tasks, now),
  ].filter((entry): entry is TvAnnouncement => entry !== null);
}

/** Nur im Abendfenster, nie während einer Partie oder eines Bretts. */
export function selectTvAnnouncements(
  candidates: TvAnnouncement[],
  settings: TvAnnouncementSettings,
  minuteOfDay: number,
  gameActive: boolean,
): TvAnnouncement[] {
  if (gameActive || !isAnnouncementWindow(settings, minuteOfDay)) return [];
  return candidates.slice(0, ANNOUNCEMENTS_PER_EVENING);
}

/**
 * Der Client merkt sich pro Abend, was schon lief. Diese reine Auswahl ist
 * die Grundlage dafür und bleibt so testbar.
 */
export function nextEveningAnnouncement(
  candidates: TvAnnouncement[],
  shownIds: string[],
  silent: boolean,
): TvAnnouncement | null {
  if (silent) return null;
  if (shownIds.length >= ANNOUNCEMENTS_PER_EVENING) return null;
  return candidates.find((entry) => !shownIds.includes(entry.id)) ?? null;
}
