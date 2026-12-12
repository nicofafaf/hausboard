/** Die Bereichsleiste als reine Daten – Server und Bühne nutzen dieselbe Liste. */
import type { Role } from "@/lib/access";

export interface NavItem {
  href: string;
  label: string;
}

const HOUSEHOLD_NAV: NavItem[] = [
  { href: "/", label: "Heute" },
  // Tage früh: auf dem Handy ohne Wischen erreichbar.
  { href: "/tage", label: "Tage" },
  { href: "/meine", label: "Meine" },
  { href: "/bestaetigen", label: "Bestätigen" },
  { href: "/haus", label: "Haus" },
  { href: "/woche", label: "Woche" },
  { href: "/verlauf", label: "Verlauf" },
  { href: "/bereich/spiele", label: "Spiele" },
  { href: "/packs", label: "Packs" },
  { href: "/einkauf", label: "Einkauf" },
  { href: "/muell", label: "Müll" },
  { href: "/verwaltung", label: "Einrichten" },
];

export const AREA_NAV: NavItem[] = HOUSEHOLD_NAV;

export const ADMIN_NAV: NavItem[] = [
  ...HOUSEHOLD_NAV,
  { href: "/personen", label: "Personen" },
  { href: "/papierkorb", label: "Papierkorb" },
];

/** Freunde und Gäste: gemeinsame Bereiche, Termine, Einkauf lesen, Spiele. */
export const FRIEND_NAV: NavItem[] = [
  { href: "/", label: "Heute" },
  { href: "/haus", label: "Haus" },
  { href: "/einkauf", label: "Einkauf" },
  { href: "/kalender", label: "Tage" },
  { href: "/muell", label: "Müll" },
  { href: "/bereich/spiele", label: "Spiele" },
  { href: "/packs", label: "Packs" },
  { href: "/gast-info", label: "Haus-Info" },
];

export const GUEST_NAV: NavItem[] = [
  { href: "/", label: "Start" },
  { href: "/haus", label: "Haus" },
  { href: "/einkauf", label: "Einkauf" },
  { href: "/kalender", label: "Tage" },
  { href: "/muell", label: "Müll" },
  { href: "/bereich/spiele", label: "Spiele" },
  { href: "/gast-info", label: "Haus-Info" },
];

export function navFor(role: Role | string | null): NavItem[] {
  if (role === null) return [];
  if (role === "TV") return [];
  if (role === "ADMIN") return ADMIN_NAV;
  if (role === "FAMILY") return HOUSEHOLD_NAV;
  if (role === "GUEST") return GUEST_NAV;
  return FRIEND_NAV;
}
