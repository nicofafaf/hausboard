/**
 * Einstellungen, die nicht schon in Person, SpecialDay oder PushPref stehen.
 * Sie liegen als JSON in der Setting-Tabelle; kaputte Werte fallen still auf
 * die Vorgabe zurück.
 */

export const HOUSEHOLD_SETTINGS_KEY = "householdSettings";
export const PERSON_PROFILE_SETTINGS_KEY = "personProfiles";
export const BOX_SETTINGS_KEY = "boxSettings";
export const DISPLAY_SETTINGS_KEY = "displaySettings";

export interface HouseholdSettings {
  name: string;
  address: string;
  waste: string;
  timeZone: string;
}

export const HOUSEHOLD_DEFAULTS: HouseholdSettings = {
  name: "Haushalt Neckarsulm",
  address: "Rathausstraße 39/1, 74172 Neckarsulm",
  waste: "Müllabfuhr nach Plan",
  timeZone: "Europe/Berlin",
};

export interface PersonProfile {
  color: string;
  dislikes: string;
  allergies: string;
}

export const PERSON_COLORS = [
  "#c9a227",
  "#8fd3bd",
  "#d08a58",
  "#8aa9d6",
  "#c98ab0",
  "#9bbf7a",
] as const;

export const PERSON_PROFILE_DEFAULTS: PersonProfile = {
  color: PERSON_COLORS[0],
  dislikes: "",
  allergies: "",
};

export type PersonProfiles = Record<string, PersonProfile>;

export interface BoxSettings {
  /** Die Alltagskiste ist gratis; die beiden anderen Kisten haben Preise. */
  eveningPriceCents: number;
  feastPriceCents: number;
  sundayDuel: boolean;
}

export const BOX_DEFAULTS: BoxSettings = {
  eveningPriceCents: 690,
  feastPriceCents: 1290,
  sundayDuel: true,
};

export const WEEK_PACK_SIZE = 7;

export interface DisplaySettings {
  sound: boolean;
  /** Kurzer Ton beim Ziehen einer Kiste; Standard aus. */
  mealSound: boolean;
  reduceMotion: boolean;
  tvFontSize: 100 | 125 | 150;
  cardBrightness: number;
}

export const DISPLAY_DEFAULTS: DisplaySettings = {
  sound: true,
  mealSound: false,
  reduceMotion: false,
  tvFontSize: 100,
  cardBrightness: 100,
};

function clean(value: unknown, max = 200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function parseObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function money(value: unknown, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(99_900, Math.max(0, Math.round(number)));
}

function percent(value: unknown, fallback: number, min = 40, max = 140): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

export function parseHouseholdSettings(raw: string | null | undefined): HouseholdSettings {
  const data = parseObject(raw);
  return {
    name: clean(data.name) || HOUSEHOLD_DEFAULTS.name,
    address: clean(data.address) || HOUSEHOLD_DEFAULTS.address,
    waste: clean(data.waste) || HOUSEHOLD_DEFAULTS.waste,
    timeZone: clean(data.timeZone, 60) || HOUSEHOLD_DEFAULTS.timeZone,
  };
}

export function serializeHouseholdSettings(value: HouseholdSettings): string {
  return JSON.stringify({
    name: clean(value.name) || HOUSEHOLD_DEFAULTS.name,
    address: clean(value.address) || HOUSEHOLD_DEFAULTS.address,
    waste: clean(value.waste) || HOUSEHOLD_DEFAULTS.waste,
    timeZone: clean(value.timeZone, 60) || HOUSEHOLD_DEFAULTS.timeZone,
  });
}

export function parsePersonProfiles(raw: string | null | undefined): PersonProfiles {
  const data = parseObject(raw);
  const result: PersonProfiles = {};
  for (const [personId, value] of Object.entries(data)) {
    if (!personId || !value || typeof value !== "object") continue;
    const entry = value as Record<string, unknown>;
    const color = clean(entry.color, 20);
    result[personId] = {
      color: /^#[0-9a-fA-F]{6}$/.test(color) ? color : PERSON_PROFILE_DEFAULTS.color,
      dislikes: clean(entry.dislikes),
      allergies: clean(entry.allergies),
    };
  }
  return result;
}

export function serializePersonProfiles(value: PersonProfiles): string {
  return JSON.stringify(value);
}

export function parseBoxSettings(raw: string | null | undefined): BoxSettings {
  const data = parseObject(raw);
  return {
    eveningPriceCents: money(data.eveningPriceCents, BOX_DEFAULTS.eveningPriceCents),
    feastPriceCents: money(data.feastPriceCents, BOX_DEFAULTS.feastPriceCents),
    sundayDuel: data.sundayDuel !== false,
  };
}

export function serializeBoxSettings(value: BoxSettings): string {
  return JSON.stringify({
    eveningPriceCents: money(value.eveningPriceCents, BOX_DEFAULTS.eveningPriceCents),
    feastPriceCents: money(value.feastPriceCents, BOX_DEFAULTS.feastPriceCents),
    sundayDuel: value.sundayDuel !== false,
  });
}

export function parseDisplaySettings(raw: string | null | undefined): DisplaySettings {
  const data = parseObject(raw);
  const size = Number(data.tvFontSize);
  return {
    sound: data.sound !== false,
    mealSound: data.mealSound === true,
    reduceMotion: data.reduceMotion === true,
    tvFontSize: size === 125 || size === 150 ? size : 100,
    cardBrightness: percent(data.cardBrightness, DISPLAY_DEFAULTS.cardBrightness),
  };
}

export function serializeDisplaySettings(value: DisplaySettings): string {
  return JSON.stringify({
    sound: value.sound !== false,
    mealSound: value.mealSound === true,
    reduceMotion: value.reduceMotion === true,
    tvFontSize: value.tvFontSize === 125 || value.tvFontSize === 150 ? value.tvFontSize : 100,
    cardBrightness: percent(value.cardBrightness, DISPLAY_DEFAULTS.cardBrightness),
  });
}

/** „6,90 €“ ohne Intl-Überraschungen. */
export function euroLabel(cents: number): string {
  return `${(cents / 100).toFixed(2).replace(".", ",")} €`;
}

/** Aus einem Euro-Feld werden Cent; leer oder kaputt ergibt den Rückfall. */
export function eurosToCents(value: string, fallback: number): number {
  const normalized = value.trim().replace(",", ".");
  const number = Number(normalized);
  if (!Number.isFinite(number) || number < 0) return fallback;
  return Math.min(99_900, Math.round(number * 100));
}
