/** Die Navigation als reine Daten – abgeleitet aus dem Bereichsmodell in areas.ts. */
import type { Role } from "@/lib/access";
import type { IconName } from "@/components/ui/hb/Icon";
import { AREAS, TV_ACTION, type AreaId } from "./areas";

export interface NavItem {
  href: string;
  label: string;
  /** "more": liegt im Band hinter „Mehr", nicht in der unteren Leiste. */
  group?: "more";
  /** Eigenes Symbol aus der HausBoard-Symbolfamilie. */
  icon: IconName;
  /** Bereich aus areas.ts; nur die fünf Bereiche stehen in der Leiste. */
  area?: AreaId;
}

export { TV_ACTION };

/** Genau die fünf Bereiche aus areas.ts, in derselben Reihenfolge wie dort. */
export const AREA_ITEMS: NavItem[] = [...AREAS]
  .sort((a, b) => a.order - b.order)
  .map((area) => ({ href: area.href, label: area.title, icon: area.icon, area: area.id }));

const HOUSEHOLD_MORE: NavItem[] = [
  { href: "/verbinden", label: "Verbinden", group: "more", icon: "link" },
  { href: "/woche", label: "Woche", group: "more", icon: "week" },
  { href: "/verlauf", label: "Verlauf", group: "more", icon: "book" },
  { href: "/einkauf", label: "Einkauf", group: "more", icon: "list" },
  { href: "/ausgaben", label: "Ausgaben", group: "more", icon: "book" },
  { href: "/muell", label: "Müll", group: "more", icon: "trash" },
  { href: "/verwalten", label: "Verwalten", group: "more", icon: "settings" },
  { href: "/activity-begriffe", label: "Activity-Begriffe", group: "more", icon: "book" },
];

const ADMIN_MORE: NavItem[] = [...HOUSEHOLD_MORE];

const FRIEND_MORE: NavItem[] = [
  { href: "/verbinden", label: "Verbinden", group: "more", icon: "link" },
  { href: "/einkauf", label: "Einkauf", group: "more", icon: "list" },
  { href: "/muell", label: "Müll", group: "more", icon: "trash" },
  { href: "/kalender", label: "Tage", group: "more", icon: "calendar" },
  { href: "/essen/kisten", label: "Kisten", group: "more", icon: "box" },
  { href: "/gast-info", label: "Haus-Info", group: "more", icon: "info" },
];

const GUEST_MORE: NavItem[] = FRIEND_MORE.filter((item) => item.href !== "/essen/kisten");

/** Familie: die fünf Bereiche plus „Mehr“. */
export const AREA_NAV: NavItem[] = [...AREA_ITEMS, ...HOUSEHOLD_MORE];

export const ADMIN_NAV: NavItem[] = [...AREA_ITEMS, ...ADMIN_MORE];

/** Freunde und Gäste sehen dieselben fünf Bereiche; „Mehr“ ist kleiner. */
export const FRIEND_NAV: NavItem[] = [...AREA_ITEMS, ...FRIEND_MORE];

export const GUEST_NAV: NavItem[] = [...AREA_ITEMS, ...GUEST_MORE];

export function navFor(role: Role | string | null): NavItem[] {
  if (role === null) return [];
  if (role === "TV") return [];
  if (role === "ADMIN") return ADMIN_NAV;
  if (role === "FAMILY") return AREA_NAV;
  if (role === "GUEST") return GUEST_NAV;
  return FRIEND_NAV;
}

/** Die fünf Bereiche in Leistenreihenfolge; jeder genau einmal. */
export function primaryNav(_items?: NavItem[]): NavItem[] {
  return AREA_ITEMS;
}

/** Die Einträge im Band hinter „Mehr“. */
export function moreNav(items: NavItem[]): NavItem[] {
  return items.filter((item) => item.group === "more");
}
