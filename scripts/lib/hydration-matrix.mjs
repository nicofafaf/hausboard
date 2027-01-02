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
  // W33 P4: drei weitere Routen der Matrix.
  {
    route: "/mehr",
    erwartet: ["More", "The plan", "Shopping list", "Dates"],
    verboten: ["Mehr", "Der Plan", "Einkaufsliste", "Termine", "Einrichten"],
  },
  {
    route: "/ausgaben",
    erwartet: ["Costs", "What did it cost?", "Totals", "Months"],
    verboten: ["Ausgaben", "Was hat es gekostet?", "Summen", "Monate"],
  },
  {
    route: "/tv",
    erwartet: ["Open on the television", "The TV view is built for the large screen", "Control it on the phone"],
    verboten: ["Am Fernseher öffnen", "Die TV-Ansicht", "Fernbedienung"],
  },
];

/**
 * W33 P4: Definirtes Lastprofil fuer die Matrix: vier eigene Burner laufen
 * waehrend der Matrix und werden danach beendet. Last vorher/nachher wird im
 * Ergebnis (`sprachmarke.last`) protokolliert.
 */
export const HYDRATION_LASTPROFIL = {
  eigeneBurner: 4,
  beschreibung: "4 eigene Burner (yes, HAUSBOARD_BURNER=1, Prozessgruppe je Burner)",
  maxLaufzeitS: 240,
};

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
