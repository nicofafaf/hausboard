/** Die Bereichsleiste als reine Daten – Server und Bühne nutzen dieselbe Liste. */

export interface NavItem {
  href: string;
  label: string;
}

export const AREA_NAV: NavItem[] = [
  { href: "/", label: "Heute" },
  { href: "/haus", label: "Haus" },
  { href: "/bereich/haushalt", label: "Woche" },
  { href: "/verlauf", label: "Verlauf" },
  { href: "/bereich/spiele", label: "Spiele" },
  { href: "/bereich/einkauf", label: "Einkauf" },
  { href: "/bereich/muell", label: "Müll" },
  { href: "/bereich/verwaltung", label: "Einrichten" },
];

export const GUEST_NAV: NavItem[] = [{ href: "/bereich/spiele", label: "Spiele" }];

export function navFor(role: string | null): NavItem[] {
  if (role === null) return [];
  if (role === "GUEST") return GUEST_NAV;
  return AREA_NAV;
}
