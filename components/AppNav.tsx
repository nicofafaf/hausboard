"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/access";

interface NavItem {
  href: string;
  label: string;
}

const FAMILY_NAV: NavItem[] = [
  { href: "/", label: "Heute" },
  { href: "/haus", label: "Haus" },
  { href: "/woche", label: "Woche" },
  { href: "/raeume", label: "Räume" },
  { href: "/verlauf", label: "Verlauf" },
  { href: "/bereich/spiele", label: "Spiele" },
  { href: "/einkauf", label: "Einkauf" },
  { href: "/muell", label: "Müll" },
  { href: "/verwaltung", label: "Pflegen" },
];

const ADULT_NAV_ITEM: NavItem = { href: "/spiele/abend", label: "Abend" };

const GUEST_NAV: NavItem[] = [{ href: "/bereich/spiele", label: "Spiele" }];

function itemsFor(role: Role | null, adult = false): NavItem[] {
  if (role === null) return [];
  if (role === "GUEST") return GUEST_NAV;
  if (!adult) return FAMILY_NAV;
  const items = [...FAMILY_NAV];
  items.splice(items.findIndex((item) => item.href === "/verwaltung"), 0, ADULT_NAV_ITEM);
  return items;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  // „Spiele“ nicht zusätzlich markieren, wenn der eigene Abendbereich offen ist.
  if (href === "/bereich/spiele") {
    // Die Spielewelt und die einzelnen Runden liegen weiter unter /spiele/*.
    if (pathname.startsWith("/spiele/abend")) return false;
    return pathname === "/bereich/spiele" || pathname.startsWith("/spiele");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Auf der Konsole und in ihren Bereichen gibt es keine Tab-Leiste. */
const CONSOLE_PATHS = new Set([
  "/",
  "/heute",
  "/haushalt",
  "/bereich/muell",
  "/bereich/spiele",
  "/bereich/charaktere",
  "/bereich/einstellungen",
  "/figur",
  "/einstellungen",
  "/verwaltung",
]);

/** Kopf-Navigation; zeigt Gästen ausschließlich Spiele. */
export function NavLinks({ role, adult = false }: { role: Role | null; adult?: boolean }) {
  const pathname = usePathname() ?? "/";
  const items = itemsFor(role, adult);
  if (items.length === 0 || CONSOLE_PATHS.has(pathname)) return null;

  return (
    <nav className="nav" aria-label="Ansichten">
      {items.map((link) => {
        const active = isActive(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={active ? "nav__link nav__link--active" : "nav__link"}
            aria-current={active ? "page" : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

const ICONS: Record<string, React.ReactNode> = {
  "/": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 3.6 4.6 9.4V20h4.6v-5.6h5.6V20h4.6V9.4L12 3.6Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  ),
  "/haus": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 3 3.5 7.6 12 12.2l8.5-4.6L12 3Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 12.4 12 17l8.5-4.6M3.5 16.9 12 21.5l8.5-4.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        opacity="0.75"
      />
    </svg>
  ),
  "/woche": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="3.8" y="5.2" width="16.4" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 3.4v3.4M16 3.4v3.4M4 10h16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  "/raeume": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M4 20V6.5L12 3l8 3.5V20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9.5 20v-6h5v6M4 20h16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  ),
  "/verlauf": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="7.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 7.6V12l3.1 2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  "/bereich/spiele": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="4" y="4" width="7" height="7" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13" y="4" width="7" height="7" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="4" y="13" width="7" height="7" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="16.5" cy="16.5" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  ),
};

const TAB_ORDER = ["/", "/haus", "/woche", "/bereich/spiele", "/verlauf"];

/** Untere Tab-Bar fürs Handy; Gäste sehen nur Spiele. */
export function TabBar({ role }: { role: Role | null }) {
  const pathname = usePathname() ?? "/";
  const items =
    role === null
      ? []
      : role === "GUEST"
        ? GUEST_NAV
        : itemsFor(role).filter((item) => TAB_ORDER.includes(item.href));

  if (items.length === 0 || CONSOLE_PATHS.has(pathname)) return null;

  return (
    <nav className="tabbar" aria-label="Hauptnavigation">
      {items.map((link) => {
        const active = isActive(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={active ? "tabbar__item tabbar__item--active" : "tabbar__item"}
            aria-current={active ? "page" : undefined}
          >
            <span className="tabbar__icon">{ICONS[link.href]}</span>
            <span className="tabbar__label">{link.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
