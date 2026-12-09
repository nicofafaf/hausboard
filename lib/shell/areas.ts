/**
 * Die sechs Bereiche der Konsole: reine Daten, keine Logik.
 * Jeder Bereich hat ein Ziel in der App – kein Eintrag ohne `href`.
 */
export type AreaId = "heute" | "spiele" | "haushalt" | "muell" | "charaktere" | "einstellungen";

export interface AreaLink {
  label: string;
  /** Ohne Ziel ist der Eintrag noch nicht spielbar (z. B. Trinkversion). */
  href?: string;
  note?: string;
}

export interface Area {
  id: AreaId;
  title: string;
  sentence: string;
  href: string;
  image: string;
  order: number;
  links?: AreaLink[];
}

export const AREAS: Area[] = [
  {
    id: "heute",
    title: "Heute",
    sentence: "Was heute ansteht, wer was übernimmt und wie viele Punkte noch offen sind.",
    href: "/heute",
    image: "/kulissen/wohnzimmer-abend.jpg",
    order: 1,
  },
  {
    id: "spiele",
    title: "Spiele",
    sentence: "Ein Abend am Fernseher, das Handy als Controller – FamilieParty, Spielewelt, Wo liegt was.",
    href: "/bereich/spiele",
    image: "/kulissen/pokertisch-spotlicht.jpg",
    order: 2,
    links: [
      { label: "FamilieParty", href: "/familieparty", note: "Stadtkarte, Schlüssel, 30 Minispiele" },
      { label: "Spielewelt", href: "/spiele/welt", note: "Blitzduell am TV, Handys per Code" },
      { label: "Wo liegt was?", href: "/wo-liegt-was", note: "Fahnen setzen, Distanz zählt" },
    ],
  },
  {
    id: "haushalt",
    title: "Haushalt",
    sentence: "Aufgaben, Räume und der Wochenplan – wer diese Woche in der Rotation steht.",
    href: "/haushalt",
    image: "/kulissen/kueche-abend.jpg",
    order: 3,
  },
  {
    id: "muell",
    title: "Müll",
    sentence: "Welche Tonne morgen an die Straße muss und wer sie rausstellt.",
    href: "/bereich/muell",
    image: "/kulissen/tonnen-nacht.jpg",
    order: 4,
  },
  {
    id: "charaktere",
    title: "Charaktere",
    sentence: "Wer mitspielt: Figuren, Farben und der eigene Avatar am Tisch.",
    href: "/bereich/charaktere",
    image: "/kulissen/podest-konfetti.jpg",
    order: 5,
  },
  {
    id: "einstellungen",
    title: "Einstellungen",
    sentence: "Personen, Bereiche, Erinnerungen und was abends auf dem Fernseher läuft.",
    href: "/bereich/einstellungen",
    image: "/kulissen/schleuse-regen.jpg",
    order: 6,
  },
];

export const AREA_COUNT = AREAS.length;

/**
 * Nächster Bereich mit Umlauf: Richtung 1 vorwärts, −1 zurück.
 * Reine Funktion, damit Tastatur, Wisch und Punkte dieselbe Rechnung nutzen.
 */
export function nextArea(index: number, direction: number, count: number = AREA_COUNT): number {
  if (count <= 0) return 0;
  const start = Number.isFinite(index) ? Math.trunc(index) : 0;
  const step = direction > 0 ? 1 : direction < 0 ? -1 : 0;
  return (((start % count) + step) % count + count) % count;
}

export function clampArea(index: number, count: number = AREA_COUNT): number {
  if (count <= 0) return 0;
  const value = Number.isFinite(index) ? Math.trunc(index) : 0;
  return Math.min(count - 1, Math.max(0, value));
}

export function areaAt(index: number): Area {
  return AREAS[clampArea(index)];
}

/** Die Ansage für aria-live: „Bereich 3 von 6: Haushalt". */
export function areaAnnouncement(index: number): string {
  const area = areaAt(index);
  return `Bereich ${clampArea(index) + 1} von ${AREA_COUNT}: ${area.title}`;
}
