/**
 * Formulare für Aufgaben und Bereiche: prüfen, normalisieren, Rechte ableiten.
 * Reine Funktionen ohne Datenbank – die Server-Actions nutzen exakt dieselben
 * Regeln, damit die Oberfläche nicht die einzige Prüfung ist.
 */
import { isDayKey } from "../date";
import { rulePoints } from "../pointsRules";
import {
  normalizeEveryDays,
  EVERY_X_DAYS_MAX,
  EVERY_X_DAYS_MIN,
  type RhythmSpec,
  type RhythmType,
} from "../rhythm";
import type { Scope } from "../types";

export const TASK_RHYTHM_OPTIONS: { value: RhythmType; label: string }[] = [
  { value: "daily", label: "Täglich" },
  { value: "weekly", label: "Wöchentlich" },
  { value: "monthly", label: "Monatlich" },
  { value: "every_x_days", label: "Alle X Tage" },
  { value: "weekly_rotation", label: "Wöchentlich (Rotation)" },
  { value: "every_2_weeks", label: "Alle 2 Wochen" },
  { value: "every_4_weeks", label: "Alle 4 Wochen" },
  { value: "every_2_3_weeks", label: "Alle 2–3 Wochen" },
  { value: "every_3_months", label: "Alle 3 Monate" },
  { value: "semiannual", label: "Halbjährlich" },
  { value: "yearly", label: "Jährlich" },
  { value: "seasonal", label: "Saisonal" },
  { value: "once", label: "Einmalig mit Datum" },
  { value: "on_use", label: "Nach Bedarf" },
];

/** Drei feste Aufwandsstufen: 1 Kleinigkeit, 3 normal, 5 groß. */
export const POINT_CHOICES = [
  { value: 1, label: "Kleinigkeit", hint: "2 Min." },
  { value: 3, label: "normal", hint: "20 Min." },
  { value: 5, label: "groß", hint: "45 Min." },
] as const;

/**
 * Vorschlag aus dem Titel: Grundreinigung groß, Müll klein, sonst normal.
 * Der Vorschlag ist nur ein Startwert; die drei Stufen bleiben wählbar.
 */
export function suggestPoints(title: string, details = ""): 1 | 3 | 5 {
  const text = `${title} ${details}`.toLocaleLowerCase("de-DE");
  if (/(grundreinig|frühjahrsputz|keller|dachboden|fensterputz|backofen|kühlschrank)/.test(text)) {
    return 5;
  }
  if (/(müll|abfall|papier|briefkasten|schuhe|tasche|licht)/.test(text)) return 1;
  return 3;
}

export const FLOOR_OPTIONS = [
  { value: "EG", label: "Erdgeschoss", order: 0 },
  { value: "UG", label: "Untergeschoss", order: 1 },
  { value: "oben", label: "Obergeschoss", order: 2 },
  { value: "aussen", label: "Außenbereich", order: 3 },
];

export interface TaskFormValues {
  areaId: string;
  title: string;
  details: string;
  scope: string;
  rhythm: string;
  points: string | number;
  dueOn: string;
  ownerIds: string[];
  /** Nur bei „alle X Tage“: Abstand in Tagen (2–60). */
  everyDays?: string | number;
}

export interface NormalizedTask {
  areaId: string;
  title: string;
  details: string | null;
  scope: Scope;
  points: number;
  rhythm: RhythmSpec;
  ownerIds: string[];
}

export interface AreaRef {
  id: string;
  type: string;
}

export type InputResult<T> = { ok: true; value: T } | { ok: false; error: string };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function allowedRhythms(): Set<string> {
  return new Set(TASK_RHYTHM_OPTIONS.map((option) => option.value));
}

export function parseTaskForm(
  values: TaskFormValues,
  areas: AreaRef[],
  personIds: string[],
): InputResult<NormalizedTask> {
  const title = text(values.title);
  if (title.length < 2) return { ok: false, error: "Der Titel braucht mindestens zwei Zeichen. Gib einen längeren Titel ein." };
  if (title.length > 120) return { ok: false, error: "Der Titel ist zu lang (max. 120 Zeichen)." };

  const area = areas.find((item) => item.id === values.areaId);
  if (!area) return { ok: false, error: "Der Bereich fehlt. Wähle einen vorhandenen Bereich." };

  if (values.scope !== "SHARED" && values.scope !== "PRIVATE") {
    return { ok: false, error: "Die Art fehlt. Wähle gemeinsam oder privat." };
  }
  const scope: Scope = values.scope;
  if (area.type === "PRIVATE" && scope !== "PRIVATE") {
    return { ok: false, error: "Aufgaben in einem privaten Bereich müssen privat sein." };
  }

  if (!allowedRhythms().has(values.rhythm)) {
    return { ok: false, error: "Der Rhythmus fehlt oder ist ungültig. Wähle einen gültigen Rhythmus." };
  }

  const rawPoints = Number(values.points);
  if (!Number.isFinite(rawPoints) || rawPoints < 0 || rawPoints > 100) {
    return { ok: false, error: "Punkte bitte zwischen 0 und 100." };
  }

  const ownerIds = [...new Set(values.ownerIds)].filter((id) => personIds.includes(id));
  if (scope === "PRIVATE" && ownerIds.length === 0) {
    return { ok: false, error: "Private Aufgaben brauchen mindestens eine zugeordnete Person." };
  }

  const rhythmType = values.rhythm as RhythmType;
  let rhythm: RhythmSpec;
  if (rhythmType === "once") {
    if (!isDayKey(values.dueOn)) {
      return { ok: false, error: "Für eine einmalige Aufgabe bitte ein Datum wählen." };
    }
    rhythm = { type: "once", dueOn: values.dueOn };
  } else if (rhythmType === "every_x_days") {
    const everyDays = normalizeEveryDays(values.everyDays);
    if (everyDays === null) {
      return {
        ok: false,
        error: `Für „alle X Tage“ bitte eine ganze Zahl von ${EVERY_X_DAYS_MIN} bis ${EVERY_X_DAYS_MAX} angeben.`,
      };
    }
    rhythm = { type: "every_x_days", everyDays };
  } else {
    rhythm = { type: rhythmType };
  }

  const details = text(values.details);
  if (details.length > 500) return { ok: false, error: "Die Notiz ist zu lang (max. 500 Zeichen)." };

  // Punkte nach fester Regel: täglich 1, privat 2, gemeinsam gespeicherter Wert.
  const points = rulePoints(scope, rhythmType, rawPoints);

  return {
    ok: true,
    value: {
      areaId: area.id,
      title,
      details: details.length > 0 ? details : null,
      scope,
      points,
      rhythm,
      ownerIds: scope === "PRIVATE" ? ownerIds : [],
    },
  };
}

export interface AreaFormValues {
  name: string;
  floor: string;
  type: string;
  ownerIds: string[];
}

export interface NormalizedArea {
  name: string;
  floor: string;
  floorOrder: number;
  type: "SHARED" | "PRIVATE";
  ownerIds: string[];
}

export function parseAreaForm(
  values: AreaFormValues,
  personIds: string[],
): InputResult<NormalizedArea> {
  const name = text(values.name);
  if (name.length < 2) return { ok: false, error: "Der Bereichsname braucht mindestens zwei Zeichen. Gib einen längeren Namen ein." };
  if (name.length > 60) return { ok: false, error: "Der Bereichsname ist zu lang (max. 60 Zeichen)." };

  const floor = FLOOR_OPTIONS.find((option) => option.value === values.floor);
  if (!floor) return { ok: false, error: "Das Stockwerk fehlt. Wähle ein Stockwerk." };

  if (values.type !== "SHARED" && values.type !== "PRIVATE") {
    return { ok: false, error: "Die Art fehlt. Wähle gemeinsam oder privat." };
  }
  const type = values.type;
  const ownerIds = [...new Set(values.ownerIds)].filter((id) => personIds.includes(id));
  if (type === "PRIVATE" && ownerIds.length === 0) {
    return { ok: false, error: "Private Bereiche brauchen mindestens eine zugeordnete Person." };
  }

  return {
    ok: true,
    value: {
      name,
      floor: floor.value,
      floorOrder: floor.order,
      type,
      ownerIds: type === "PRIVATE" ? ownerIds : [],
    },
  };
}

export interface Manager {
  role: string;
  personId: string;
}

/** Aufgaben und Bereiche pflegen nur Bewohner (Rolle ADMIN); Gäste nie. */
export function mayManageTask(
  viewer: Manager,
  _task: { scope: string; ownerIds: string[] },
): boolean {
  return viewer.role === "ADMIN";
}

export function mayManageArea(
  viewer: Manager,
  _area: { type: string; ownerIds: string[] },
): boolean {
  return viewer.role === "ADMIN";
}

/** Lesbare ID aus einem Titel; Kollisionen löst die Action mit einem Suffix. */
export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[äöüß]/g, (char) => ({ ä: "ae", ö: "oe", ü: "ue", ß: "ss" })[char] ?? char)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "eintrag"
  );
}
