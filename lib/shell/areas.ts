/**
 * Das Bereichsmodell von HausBoard: eine einzige Wahrheit für Handy-Leiste,
 * TV-Leiste oben, Desktop-Leiste links und die Startkarten.
 *
 * Fünf Bereiche in fester Reihenfolge: Heute, Alltag, Küche, Spiele, Haus.
 * „TV“ ist kein Bereich mehr, sondern die Aktion `TV_ACTION` am Handy.
 * Alte Pfade bleiben gültig und ordnen sich dem passenden Bereich zu.
 */
import type { IconName } from "@/components/ui/hb/Icon";

export type AreaId = "heute" | "alltag" | "kueche" | "spiele" | "haus";

export interface AreaSub {
  /** Kurzer Name der Unterseite. */
  label: string;
  /** Pfad der Unterseite in der App. */
  href: string;
}

export interface AreaDef {
  id: AreaId;
  /** Bereichsname in der Leiste. */
  title: string;
  /** Reihenfolge in jeder Leiste, beginnend bei 1. */
  order: number;
  /** Symbol aus der HausBoard-Symbolfamilie. */
  icon: IconName;
  /** Startroute am Handy und am Rechner. */
  href: string;
  /** Startroute am Fernseher. */
  tvHref: string;
  /** Keyart 16:9 für Startkarten. */
  art: string;
  /** Kurzer Hinweis auf der Startkarte. */
  hint: string;
  /** Ruhiger Satz zum Bereich. */
  sentence: string;
  /** Unterseiten am Handy und am Rechner. */
  subs: AreaSub[];
  /** Unterseiten am Fernseher. */
  tvSubs: AreaSub[];
}

export const TV_ACTION = {
  label: "TV steuern",
  href: "/fernbedienung",
  icon: "tv" as IconName,
} as const;

export const AREAS: AreaDef[] = [
  {
    id: "heute",
    title: "Heute",
    order: 1,
    icon: "sun",
    href: "/",
    tvHref: "/tv/buehne",
    art: "/art/keyart/start/heute.jpg",
    hint: "Übersicht",
    sentence: "Was heute im Haus ansteht.",
    subs: [
      { label: "Dein Tag", href: "/tag" },
      { label: "Meine Aufgaben", href: "/meine" },
      { label: "Bestätigen", href: "/bestaetigen" },
    ],
    tvSubs: [{ label: "Bühne", href: "/tv/buehne" }],
  },
  {
    id: "alltag",
    title: "Alltag",
    order: 2,
    icon: "calendar",
    href: "/woche",
    tvHref: "/tv/muell",
    art: "/art/keyart/start/haus.jpg",
    hint: "Woche und Müll",
    sentence: "Woche, Müll, Einkauf, Kalender und Verlauf.",
    subs: [
      { label: "Woche", href: "/woche" },
      { label: "Müll", href: "/muell" },
      { label: "Einkauf", href: "/einkauf" },
      { label: "Kalender", href: "/kalender" },
      { label: "Tage", href: "/tage" },
      { label: "Verlauf", href: "/verlauf" },
      { label: "Sonntag", href: "/sonntag" },
      { label: "Zug", href: "/woche/zug" },
    ],
    tvSubs: [
      { label: "Müllkarte", href: "/tv/muell" },
      { label: "Sonntag", href: "/tv/sonntag" },
      { label: "Erinnerung", href: "/tv/erinnerung" },
      { label: "Zug", href: "/tv/zug" },
    ],
  },
  {
    id: "kueche",
    title: "Küche",
    order: 3,
    icon: "plate",
    href: "/essen",
    tvHref: "/tv/essen",
    art: "/art/keyart/start/essen.jpg",
    hint: "Was es gibt",
    sentence: "Wochenplan, Kisten, Budget, Duell und Sammlung.",
    subs: [
      { label: "Essen", href: "/essen" },
      { label: "Kisten", href: "/essen/kisten" },
      { label: "Budget", href: "/essen/budget" },
      { label: "Duell", href: "/essen/duell" },
      { label: "Sammlung", href: "/essen/sammlung" },
      { label: "Einkauf", href: "/essen/einkauf" },
    ],
    tvSubs: [
      { label: "Duell", href: "/tv/essen/duell" },
      { label: "Sammlung", href: "/tv/essen/sammlung" },
      { label: "Kistenstaffel", href: "/tv/kisten" },
      { label: "Budget", href: "/tv/budget" },
      { label: "Wochenpack", href: "/tv/pack" },
    ],
  },
  {
    id: "spiele",
    title: "Spiele",
    order: 4,
    icon: "gamepad",
    href: "/bereich/spiele",
    tvHref: "/tv/spiele",
    art: "/art/keyart/start/spiele.jpg",
    hint: "Runde läuft",
    sentence: "FamilieParty, Activity, Spielewelt und Solo.",
    subs: [
      { label: "Spiele", href: "/bereich/spiele" },
      { label: "Spielewelt", href: "/spiele/welt" },
      { label: "Solo", href: "/spiele/solo" },
      { label: "Beitreten", href: "/spiele/beitreten" },
      { label: "FamilieParty", href: "/familieparty" },
      { label: "Activity", href: "/activity" },
      { label: "Wo liegt was?", href: "/wo-liegt-was" },
    ],
    tvSubs: [
      { label: "FamilieParty", href: "/tv/familieparty" },
      { label: "Activity", href: "/tv/activity" },
      { label: "Lobby", href: "/tv/lobby" },
    ],
  },
  {
    id: "haus",
    title: "Haus",
    order: 5,
    icon: "home",
    href: "/haus",
    tvHref: "/tv/haus",
    art: "/art/keyart/start/haus.jpg",
    hint: "Räume und Figuren",
    sentence: "Räume, Figuren, Chronik und Einrichten.",
    subs: [
      { label: "Haus", href: "/haus" },
      { label: "Haus 3D", href: "/haus/3d" },
      { label: "Personen", href: "/personen" },
      { label: "Figur", href: "/figur" },
      { label: "Chronik", href: "/chronik" },
      { label: "Verwalten", href: "/verwalten" },
      { label: "Einstellungen", href: "/einstellungen" },
      { label: "Papierkorb", href: "/papierkorb" },
    ],
    tvSubs: [
      { label: "Haus", href: "/tv/haus" },
      { label: "Chronik", href: "/tv/chronik" },
      { label: "Rückblick", href: "/tv/rueckblick" },
      { label: "Übersicht", href: "/tv/uebersicht" },
    ],
  },
];

export const AREA_IDS: AreaId[] = AREAS.map((area) => area.id);
export const AREA_COUNT = AREAS.length;

export function areaFor(id: AreaId): AreaDef {
  return AREAS.find((area) => area.id === id) ?? AREAS[0];
}

function matches(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Ordnet einen Pfad genau einem Bereich zu; unbekannte Pfade ergeben null. */
export function areaForPath(pathname: string): AreaDef | null {
  // Konkrete Pfade zuerst, damit /woche/zug nicht von /woche überdeckt wird.
  const ranked = AREAS.map((area) => {
    const paths = [area.href, area.tvHref, ...area.subs.map((sub) => sub.href), ...area.tvSubs.map((sub) => sub.href)];
    const hit = paths.filter((href) => matches(pathname, href)).sort((a, b) => b.length - a.length)[0];
    return hit ? { area, hit } : null;
  }).filter((entry): entry is { area: AreaDef; hit: string } => entry !== null);
  ranked.sort((a, b) => b.hit.length - a.hit.length);
  return ranked[0]?.area ?? null;
}

/** Alle Ziele eines Bereichs (Start und Unterseiten) für Tests und Prüfungen. */
export function areaPaths(area: AreaDef): string[] {
  return [area.href, area.tvHref, ...area.subs.map((sub) => sub.href), ...area.tvSubs.map((sub) => sub.href)];
}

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

export function areaAt(index: number): AreaDef {
  return AREAS[clampArea(index)] ?? AREAS[0];
}

/** Die Ansage für aria-live: „Bereich 3 von 5: Küche“. */
export function areaAnnouncement(index: number): string {
  const area = areaAt(index);
  return `Bereich ${clampArea(index) + 1} von ${AREA_COUNT}: ${area.title}`;
}
