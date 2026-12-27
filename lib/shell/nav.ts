/** Die Navigation als reine Daten – Server und Bühne nutzen dieselbe Liste. */
import type { Role } from "@/lib/access";
import type { IconName } from "@/components/ui/hb/Icon";

export interface NavItem {
  href: string;
  label: string;
  /** "more": liegt im Band hinter „Mehr", nicht in der unteren Leiste. */
  group?: "more";
  /** Eigenes Symbol aus der HausBoard-Symbolfamilie. */
  icon: IconName;
}

/**
 * Fünf Ziele unten: Heute, Essen, Haus, Spiele, Mehr.
 * Alles Tägliche ist damit in einem Tipp erreichbar; der Rest liegt im Band.
 */
const HOUSEHOLD_PRIMARY: NavItem[] = [
  { href: "/", label: "Heute", icon: "sun" },
  { href: "/essen", label: "Essen", icon: "plate" },
  { href: "/haus", label: "Haus", icon: "home" },
  { href: "/fernbedienung", label: "TV", icon: "tv" },
  { href: "/bereich/spiele", label: "Spiele", icon: "gamepad" },
];

const HOUSEHOLD_MORE: NavItem[] = [
  { href: "/verbinden", label: "Verbinden", group: "more", icon: "link" },
  { href: "/woche", label: "Woche", group: "more", icon: "week" },
  { href: "/verlauf", label: "Verlauf", group: "more", icon: "book" },
  { href: "/einkauf", label: "Einkauf", group: "more", icon: "list" },
  { href: "/muell", label: "Müll", group: "more", icon: "trash" },
  { href: "/verwalten", label: "Verwalten", group: "more", icon: "settings" },
];

// Der Admin richtet alles an einer Stelle ein: Personen, Räume, Aufgaben,
// Zugang. „Personen“ und „Einrichten“ stehen deshalb nicht mehr daneben.
const ADMIN_MORE: NavItem[] = [
  { href: "/verbinden", label: "Verbinden", group: "more", icon: "link" },
  { href: "/woche", label: "Woche", group: "more", icon: "week" },
  { href: "/verlauf", label: "Verlauf", group: "more", icon: "book" },
  { href: "/einkauf", label: "Einkauf", group: "more", icon: "list" },
  { href: "/muell", label: "Müll", group: "more", icon: "trash" },
  { href: "/verwalten", label: "Verwalten", group: "more", icon: "settings" },
];

/** Familie: dieselben fünf Ziele, ohne Personen (nur Admin). */
export const AREA_NAV: NavItem[] = [...HOUSEHOLD_PRIMARY, ...HOUSEHOLD_MORE];

export const ADMIN_NAV: NavItem[] = [...HOUSEHOLD_PRIMARY, ...ADMIN_MORE];

/** Freunde und Gäste: gemeinsame Bereiche, Termine, Einkauf lesen, Spiele. */
export const FRIEND_NAV: NavItem[] = [
  { href: "/", label: "Heute", icon: "sun" },
  { href: "/haus", label: "Haus", icon: "home" },
  { href: "/fernbedienung", label: "TV", icon: "tv" },
  { href: "/bereich/spiele", label: "Spiele", icon: "gamepad" },
  { href: "/verbinden", label: "Verbinden", group: "more", icon: "link" },
  { href: "/einkauf", label: "Einkauf", group: "more", icon: "list" },
  { href: "/muell", label: "Müll", group: "more", icon: "trash" },
  { href: "/kalender", label: "Tage", group: "more", icon: "calendar" },
  { href: "/essen/kisten", label: "Kisten", group: "more", icon: "box" },
  { href: "/gast-info", label: "Haus-Info", group: "more", icon: "info" },
];

export const GUEST_NAV: NavItem[] = [
  { href: "/", label: "Start", icon: "sun" },
  { href: "/haus", label: "Haus", icon: "home" },
  { href: "/fernbedienung", label: "TV", icon: "tv" },
  { href: "/bereich/spiele", label: "Spiele", icon: "gamepad" },
  { href: "/verbinden", label: "Verbinden", group: "more", icon: "link" },
  { href: "/einkauf", label: "Einkauf", group: "more", icon: "list" },
  { href: "/muell", label: "Müll", group: "more", icon: "trash" },
  { href: "/kalender", label: "Tage", group: "more", icon: "calendar" },
  { href: "/gast-info", label: "Haus-Info", group: "more", icon: "info" },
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
