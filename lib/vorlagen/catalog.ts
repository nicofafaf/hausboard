/**
 * W2-Vorlagen: 30 Aufgabenpakete (je eine Aufgabe), 10 Belohnungen und der
 * Sonntagsrückblick. Feste Kennungen: Paketkennung + Aufgabenschlüssel sorgen
 * dafür, dass zweimaliges Einspielen nichts doppelt.
 */
import type { RhythmSpec } from "@/lib/rhythm";

export interface VorlageTask {
  /** Eindeutiger Aufgabenschlüssel, z. B. "kueche.arbeitsflaechen". */
  key: string;
  title: string;
  areaId: string;
  points: number;
  minutes: number;
  rhythm: RhythmSpec;
  /** Wochentag als Text bei wöchentlichem Rhythmus (Montag … Sonntag). */
  weekday?: string;
  photo: boolean;
}

export interface VorlagePaket {
  /** Paketkennung. */
  key: string;
  room: VorlageRoom;
  title: string;
  task: VorlageTask;
}

export type VorlageRoom =
  | "kueche"
  | "bad"
  | "wohnen"
  | "muell"
  | "waesche"
  | "garten"
  | "gemeinsam"
  | "woche";

export const VORLAGE_ROOMS: ReadonlyArray<{ id: VorlageRoom; label: string }> = [
  { id: "kueche", label: "Küche" },
  { id: "bad", label: "Bad" },
  { id: "wohnen", label: "Wohnen" },
  { id: "muell", label: "Müll" },
  { id: "waesche", label: "Wäsche" },
  { id: "garten", label: "Garten und Terrasse" },
  { id: "gemeinsam", label: "Gemeinsam" },
  { id: "woche", label: "Woche" },
];

const daily: RhythmSpec = { type: "daily" };
const weekly: RhythmSpec = { type: "weekly" };
const twoWeeks: RhythmSpec = { type: "every_2_weeks" };
const monthly: RhythmSpec = { type: "every_4_weeks" };

function paket(
  room: VorlageRoom,
  slug: string,
  title: string,
  areaId: string,
  points: number,
  minutes: number,
  rhythm: RhythmSpec,
  photo = false,
  weekday?: string,
): VorlagePaket {
  const key = `${room}.${slug}`;
  return {
    key,
    room,
    title,
    task: { key, title, areaId, points, minutes, rhythm, weekday, photo },
  };
}

export const VORLAGE_PAKETE: ReadonlyArray<VorlagePaket> = [
  // Küche (5)
  paket("kueche", "arbeitsflaechen", "Arbeitsflächen abwischen", "kueche", 5, 5, daily),
  paket("kueche", "spuele", "Spüle sauber hinterlassen", "kueche", 5, 5, daily),
  paket("kueche", "boden", "Küchenboden wischen", "kueche", 15, 15, weekly, false, "Montag"),
  paket("kueche", "kuehlschrank", "Kühlschrank ausräumen", "kueche", 20, 20, monthly, true),
  paket("kueche", "backofen", "Backofen reinigen", "kueche", 25, 30, monthly, true),
  // Bad (4)
  paket("bad", "waschbecken", "Waschbecken und Spiegel", "bad_ug", 5, 5, daily),
  paket("bad", "toilette", "Toilette putzen", "bad_ug", 10, 10, weekly, false, "Dienstag"),
  paket("bad", "dusche", "Dusche entkalken", "bad_ug", 15, 15, weekly, false, "Donnerstag"),
  paket("bad", "boden", "Bad wischen", "bad_ug", 20, 15, twoWeeks, true),
  // Wohnen (4)
  paket("wohnen", "aufraeumen", "Wohnzimmer aufräumen", "wohnzimmer", 5, 5, daily),
  paket("wohnen", "saugen", "Wohnzimmer saugen", "wohnzimmer", 15, 15, weekly, false, "Freitag"),
  paket("wohnen", "wischen", "Wohnzimmer wischen", "wohnzimmer", 20, 20, twoWeeks),
  paket("wohnen", "fenster", "Fenster putzen", "wohnzimmer", 25, 30, monthly, true),
  // Müll (3)
  paket("muell", "rausbringen", "Müll rausbringen", "flur", 5, 5, daily),
  paket("muell", "tonne", "Tonnen an die Straße stellen", "flur", 10, 10, weekly, false, "Sonntag"),
  paket("muell", "sammeln", "Papier und Gelbe Tonne sammeln", "flur", 10, 10, weekly, false, "Mittwoch"),
  // Wäsche (4)
  paket("waesche", "waschen", "Wäsche waschen", "waschkueche", 10, 10, weekly, false, "Samstag"),
  paket("waesche", "aufhaengen", "Wäsche aufhängen", "waschkueche", 10, 10, weekly, false, "Samstag"),
  paket("waesche", "falten", "Wäsche zusammenlegen", "waschkueche", 15, 15, weekly, false, "Sonntag"),
  paket("waesche", "schrank", "Kleiderschrank sortieren", "waschkueche", 20, 20, twoWeeks, true),
  // Garten und Terrasse (3)
  paket("garten", "giessen", "Pflanzen gießen", "garten", 5, 5, daily),
  paket("garten", "fegen", "Terrasse fegen", "garten", 10, 10, weekly, false, "Samstag"),
  paket("garten", "rasen", "Rasen mähen", "garten", 25, 30, monthly, true),
  // Gemeinsam (4)
  paket("gemeinsam", "abraeumen", "Tische abräumen", "wohnzimmer", 5, 5, daily),
  paket("gemeinsam", "einkauf", "Einkauf erledigen", "wohnzimmer", 10, 20, weekly, false, "Montag"),
  paket("gemeinsam", "besprechen", "Wochenplan besprechen", "wohnzimmer", 10, 10, weekly, false, "Sonntag"),
  paket("gemeinsam", "grossputz", "Großputz zu zweit", "wohnzimmer", 25, 30, monthly, true),
  // Woche (3)
  paket("woche", "plan", "Wochenplan stellen", "wohnzimmer", 10, 10, weekly, false, "Sonntag"),
  paket("woche", "budget", "Budget prüfen", "wohnzimmer", 10, 10, weekly, false, "Freitag"),
  paket("woche", "rueckblick", "Wochenrückblick halten", "wohnzimmer", 10, 10, weekly, false, "Sonntag"),
];

export const VORLAGE_SONNTAG_KEY = "sonntag.rueckblick";

export interface VorlageBelohnung {
  key: string;
  title: string;
  cost: number;
}

export const VORLAGE_BELOHNUNGEN: ReadonlyArray<VorlageBelohnung> = [
  { key: "filmabend", title: "Filmabend", cost: 60 },
  { key: "essen-bestellen", title: "Essen bestellen", cost: 80 },
  { key: "freifahrt", title: "Freifahrt", cost: 40 },
  { key: "spieleabend", title: "Spieleabend", cost: 50 },
  { key: "ausflug", title: "Ausflug in der Nähe", cost: 120 },
  { key: "kino", title: "Kino", cost: 100 },
  { key: "faulenztag", title: "Faulenztag", cost: 70 },
  { key: "lieblingsessen", title: "Lieblingsessen kochen", cost: 45 },
  { key: "badetag", title: "Badetag", cost: 55 },
  { key: "talerbonus", title: "Talerbonus 20 % für eine Woche", cost: 90 },
];

export const VORLAGE_META = {
  packageCount: VORLAGE_PAKETE.length,
  rewardCount: VORLAGE_BELOHNUNGEN.length,
} as const;

/** Paketkennung aus dem Aufgabenschlüssel: "kueche.spuele" → "kueche.spuele". */
export function packageKeyOfTask(taskKey: string): string {
  return taskKey;
}

/** Kurzer Text für die Aufgabenbeschreibung: Minuten, Wochentag, Beweisfoto. */
export function vorlageDetails(task: VorlageTask): string {
  const parts = [`ca. ${task.minutes} Min`];
  if (task.weekday) parts.push(`Wochentag: ${task.weekday}`);
  if (task.photo) parts.push("Beweisfoto");
  return parts.join(" · ");
}
