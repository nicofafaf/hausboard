/**
 * Typen für den Aufgabenkatalog (data/tasks.json).
 * Der Katalog ist die einzige Datenquelle für den Seed.
 */

export type CatalogRhythmType =
  | "daily"
  | "weekly"
  | "weekly_rotation"
  | "every_2_weeks"
  | "every_4_weeks"
  | "every_2_3_weeks"
  | "every_3_months"
  | "semiannual"
  | "yearly"
  | "seasonal"
  | "on_use";

export interface CatalogRhythm {
  type: CatalogRhythmType;
  months?: number[];
  from?: string;
  to?: string;
  cadence?: string;
}

export interface CatalogPerson {
  id: string;
  name: string;
  role: string;
}

export interface CatalogArea {
  id: string;
  name: string;
  floor: string;
  type: "shared" | "private";
  owner?: string[];
}

export interface CatalogTask {
  id: string;
  area: string;
  scope: "shared" | "private";
  rhythm: CatalogRhythm;
  points: number;
  title: string;
  details?: string;
  mandatory?: boolean;
}

export interface Catalog {
  people: CatalogPerson[];
  areas: CatalogArea[];
  tasks: CatalogTask[];
}

/** Stockwerke in der Reihenfolge, in der sie angezeigt werden. */
export const FLOOR_ORDER: Record<string, number> = {
  EG: 0,
  UG: 1,
  oben: 2,
  aussen: 3,
};

/**
 * Sonderfall im Katalog: zwei private Aufgaben liegen im gemeinsamen Bereich
 * "Flur / Haustür" und tragen dort keinen owner. Laut Absprache gehören sie
 * Selina und Nico. Diese Zuordnung wird beim Seed als TaskOwner gespeichert.
 */
export const PRIVATE_TASK_OWNER_OVERRIDES: Record<string, string[]> = {
  "p-flur-sn-daily": ["selina", "nico"],
  "p-flur-sn-weekly": ["selina", "nico"],
};
