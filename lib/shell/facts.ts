/**
 * Die Zustandszeile über jedem Bereich: eine Tatsache aus dem Haus,
 * keine Zierde. Fehlt die Tatsache, bleibt die Zeile weg.
 */
/** Alte Konsolen-Bereiche für die Zustandszeile; unabhängig vom neuen Bereichsmodell. */
export type FactArea = "heute" | "spiele" | "haushalt" | "muell" | "charaktere" | "einstellungen";

export interface ShellFacts {
  /** Offene Aufgaben der Tagesansicht (buildTodayView.totalOpen). */
  openToday: number | null;
  /** Offene Aufgaben laut Haus-Ansicht (buildHouseView.openCount). */
  openHouse: number | null;
  /** Wer diese Woche in der Rotation steht (assigneeForWeek). */
  rotationName: string | null;
  /** Nächster Mülltermin (buildWasteView.nextPickups). */
  nextWaste: { label: string; daysUntil: number } | null;
  /** Aktive Personen (snapshot.people, active). */
  peopleCount: number | null;
  /** Spiele im Katalog (GAME_IDS). */
  gameCount: number | null;
}

export const EMPTY_FACTS: ShellFacts = {
  openToday: null,
  openHouse: null,
  rotationName: null,
  nextWaste: null,
  peopleCount: null,
  gameCount: null,
};

/** „heute", „morgen", „in 3 Tagen" – nur aus dem echten Termin. */
export function wasteWhen(daysUntil: number): string {
  if (daysUntil <= 0) return "heute";
  if (daysUntil === 1) return "morgen";
  return `in ${daysUntil} Tagen`;
}

function tasks(count: number): string {
  return count === 1 ? "1 Aufgabe" : `${count} Aufgaben`;
}

/**
 * Eine Zeile je Bereich – oder null. Diese Funktion erfindet nichts:
 * jeder Text entsteht aus einem übergebenen Wert.
 */
export function factFor(area: FactArea, facts: ShellFacts): string | null {
  switch (area) {
    case "heute": {
      if (facts.openToday === null) return null;
      return facts.openToday === 0
        ? "Nichts offen heute"
        : `${tasks(facts.openToday)} offen`;
    }
    case "spiele": {
      if (facts.gameCount === null) return null;
      return facts.gameCount === 1 ? "1 Spiel bereit" : `${facts.gameCount} Spiele bereit`;
    }
    case "haushalt": {
      if (facts.openHouse === null) return null;
      const open = `${tasks(facts.openHouse)} offen`;
      return facts.rotationName ? `${open} · ${facts.rotationName} ist dran` : open;
    }
    case "muell": {
      if (!facts.nextWaste) return null;
      return `${facts.nextWaste.label} ${wasteWhen(facts.nextWaste.daysUntil)}`;
    }
    case "charaktere": {
      if (facts.peopleCount === null) return null;
      return facts.peopleCount === 1
        ? "1 Person im Haus"
        : `${facts.peopleCount} Personen im Haus`;
    }
    case "einstellungen":
    default:
      return null;
  }
}

/** Alle Zeilen auf einmal; null heißt: Zeile weglassen. */
export function buildAreaFacts(facts: ShellFacts): Record<FactArea, string | null> {
  const entries: FactArea[] = [
    "heute",
    "spiele",
    "haushalt",
    "muell",
    "charaktere",
    "einstellungen",
  ];
  return Object.fromEntries(entries.map((id) => [id, factFor(id, facts)])) as Record<
    FactArea,
    string | null
  >;
}
