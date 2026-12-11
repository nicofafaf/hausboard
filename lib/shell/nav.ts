/** Die Bereichsleiste als reine Daten – Server und Bühne nutzen dieselbe Liste. */

export interface NavItem {
  href: string;
  label: string;
}

export const AREA_NAV: NavItem[] = [
  { href: "/", label: "Heute" },
  { href: "/meine", label: "Meine" },
  { href: "/bestaetigen", label: "Bestätigen" },
  { href: "/haus", label: "Haus" },
  { href: "/woche", label: "Woche" },
  { href: "/verlauf", label: "Verlauf" },
  { href: "/bereich/spiele", label: "Spiele" },
  { href: "/einkauf", label: "Einkauf" },
  { href: "/muell", label: "Müll" },
  { href: "/verwaltung", label: "Einrichten" },
];

export const GUEST_NAV: NavItem[] = [{ href: "/bereich/spiele", label: "Spiele" }];

export function navFor(role: string | null): NavItem[] {
  if (role === null) return [];
  if (role === "GUEST") return GUEST_NAV;
  return AREA_NAV;
}
