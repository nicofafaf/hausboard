/**
 * W32 P4: Hydrationsmatrix fuer die Sprachmarke.
 * Drei Verzoegerungsstufen (600/1200/1800 ms je JS-Chunk) auf drei Seiten;
 * je Seite sind englische Begriffe (muessen sichtbar sein) und verbotene
 * deutsche Begriffe (duerfen nicht sichtbar sein) fest dokumentiert.
 */
export const HYDRATION_DELAYS_MS = [600, 1200, 1800];

export const SPRACHMARKE_FAELLE = [
  {
    route: "/",
    erwartet: ["Today", "Control TV", "Game night today"],
    verboten: ["Heute", "Bereiche", "Zuhause"],
  },
  {
    route: "/einkauf",
    erwartet: ["What is missing?", "SHOPPING", "Add", "Costs"],
    verboten: ["Was fehlt?", "Einkaufsliste", "TV steuern", "Heute", "SONSTIGES"],
  },
  {
    route: "/personen",
    erwartet: ["People", "Create person", "Role", "Save"],
    verboten: ["Personen", "Person anlegen", "Rolle", "Speichern", "Löschen", "Tage"],
  },
];

export function hydrationFaelle() {
  const out = [];
  for (const delayMs of HYDRATION_DELAYS_MS) {
    for (const fall of SPRACHMARKE_FAELLE) {
      out.push({ ...fall, delayMs, key: `${fall.route}@${delayMs}ms` });
    }
  }
  return out;
}

/** Mindestwartezeit, damit die Marke nicht vor der verzoegerten Hydration erscheint. */
export function hydrationWarteMindestMs(delayMs) {
  const d = Number(delayMs) || 0;
  return Math.max(300, Math.round(d * 0.6));
}
