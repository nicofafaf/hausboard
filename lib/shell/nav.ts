/** Die Navigation als reine Daten – Server und Bühne nutzen dieselbe Liste. */
import type { Role } from "@/lib/access";

export interface NavItem {
  href: string;
  label: string;
  /** "more": liegt im Band hinter „Mehr", nicht in der unteren Leiste. */
  group?: "more";
}

/**
 * Fünf Ziele unten: Heute, Essen, Haus, Spiele, Mehr.
 * Alles Tägliche ist damit in einem Tipp erreichbar; der Rest liegt im Band.
 */
const HOUSEHOLD_PRIMARY: NavItem[] = [
  { href: "/", label: "Heute" },
  { href: "/essen", label: "Essen" },
  { href: "/haus", label: "Haus" },
  { href: "/fernbedienung", label: "TV" },
  { href: "/bereich/spiele", label: "Spiele" },
];

const HOUSEHOLD_MORE: NavItem[] = [
  { href: "/woche", label: "Woche", group: "more" },
  { href: "/verlauf", label: "Verlauf", group: "more" },
  { href: "/einkauf", label: "Einkauf", group: "more" },
  { href: "/muell", label: "Müll", group: "more" },
  { href: "/verwaltung", label: "Einrichten", group: "more" },
];

// Der Admin richtet alles an einer Stelle ein: Personen, Räume, Aufgaben,
// Zugang. „Personen“ und „Einrichten“ stehen deshalb nicht mehr daneben.
const ADMIN_MORE: NavItem[] = [
  { href: "/woche", label: "Woche", group: "more" },
  { href: "/verlauf", label: "Verlauf", group: "more" },
  { href: "/einkauf", label: "Einkauf", group: "more" },
  { href: "/muell", label: "Müll", group: "more" },
  { href: "/verwalten", label: "Verwalten", group: "more" },
];

/** Familie: dieselben fünf Ziele, ohne Personen (nur Admin). */
export const AREA_NAV: NavItem[] = [...HOUSEHOLD_PRIMARY, ...HOUSEHOLD_MORE];

export const ADMIN_NAV: NavItem[] = [...HOUSEHOLD_PRIMARY, ...ADMIN_MORE];

/** Freunde und Gäste: gemeinsame Bereiche, Termine, Einkauf lesen, Spiele. */
export const FRIEND_NAV: NavItem[] = [
  { href: "/", label: "Heute" },
  { href: "/haus", label: "Haus" },
  { href: "/fernbedienung", label: "TV" },
  { href: "/bereich/spiele", label: "Spiele" },
  { href: "/einkauf", label: "Einkauf", group: "more" },
  { href: "/muell", label: "Müll", group: "more" },
  { href: "/kalender", label: "Tage", group: "more" },
  { href: "/packs", label: "Packs", group: "more" },
  { href: "/gast-info", label: "Haus-Info", group: "more" },
];

export const GUEST_NAV: NavItem[] = [
  { href: "/", label: "Start" },
  { href: "/haus", label: "Haus" },
  { href: "/fernbedienung", label: "TV" },
  { href: "/bereich/spiele", label: "Spiele" },
  { href: "/einkauf", label: "Einkauf", group: "more" },
  { href: "/muell", label: "Müll", group: "more" },
  { href: "/kalender", label: "Tage", group: "more" },
  { href: "/gast-info", label: "Haus-Info", group: "more" },
];

export function navFor(role: Role | string | null): NavItem[] {
  if (role === null) return [];
  if (role === "TV") return [];
  if (role === "ADMIN") return ADMIN_NAV;
  if (role === "FAMILY") return AREA_NAV;
  if (role === "GUEST") return GUEST_NAV;
  return FRIEND_NAV;
}

/** Nur die vier festen Ziele unten; „Mehr" zeichnet die Leiste selbst. */
export function primaryNav(items: NavItem[]): NavItem[] {
  return items.filter((item) => item.group !== "more");
}

/** Die Einträge im Band hinter „Mehr". */
export function moreNav(items: NavItem[]): NavItem[] {
  return items.filter((item) => item.group === "more");
}
