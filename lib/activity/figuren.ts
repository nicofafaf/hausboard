/**
 * Spielfiguren für Activity: sechs gedämpfte Farbtöne für die Figuren auf dem
 * Brett. Die Farbe steht immer zusammen mit Name und Figur – nie allein.
 * Reine Daten, damit Handy und TV dieselbe Palette lesen.
 */

export const ACTIVITY_FARBEN = [
  { key: "messing", label: "Messing", hex: "#c9a227" },
  { key: "licht", label: "Licht", hex: "#f2efe9" },
  { key: "grau", label: "Grau", hex: "#9aa3ad" },
  { key: "rost", label: "Rost", hex: "#a2453f" },
  { key: "moos", label: "Moos", hex: "#6f7c62" },
  { key: "sand", label: "Sand", hex: "#b99a6b" },
] as const;

export type ActivityFarbe = (typeof ACTIVITY_FARBEN)[number]["key"];

export const ACTIVITY_FARBE_KEYS: readonly ActivityFarbe[] = ACTIVITY_FARBEN.map(
  (entry) => entry.key,
);

export function isActivityFarbe(value: unknown): value is ActivityFarbe {
  return typeof value === "string" && ACTIVITY_FARBE_KEYS.includes(value as ActivityFarbe);
}

export function activityFarbeInfo(key: ActivityFarbe): (typeof ACTIVITY_FARBEN)[number] {
  return ACTIVITY_FARBEN.find((entry) => entry.key === key) ?? ACTIVITY_FARBEN[0];
}

/** Standardfarbe für die n-te Person, falls noch keine gewählt wurde. */
export function activityFarbeForIndex(index: number): ActivityFarbe {
  return ACTIVITY_FARBE_KEYS[((index % ACTIVITY_FARBE_KEYS.length) + ACTIVITY_FARBE_KEYS.length) % ACTIVITY_FARBE_KEYS.length]!;
}
