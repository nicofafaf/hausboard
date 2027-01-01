"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/access";
import { navFor, type NavItem } from "@/lib/shell/nav";
import { Icon } from "@/components/ui/hb/Icon";
import { navLabel } from "@/lib/i18n/ui";
import { useSprache } from "@/components/i18n/useSprache";

function itemsFor(role: Role | null): NavItem[] {
  return navFor(role);
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  // Die Spielewelt und die einzelnen Runden liegen weiter unter /spiele/*.
  if (href === "/bereich/spiele") {
    return pathname === "/bereich/spiele" || pathname.startsWith("/spiele");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Auf der Konsole und in ihren Bereichen gibt es keine Tab-Leiste. */
const CONSOLE_PATHS = new Set([
  "/",
  "/haushalt",
  "/bereich/muell",
  "/bereich/spiele",
  "/bereich/charaktere",
  "/bereich/einstellungen",
  "/figur",
  "/einstellungen",
  "/verwalten",
]);

/** Kopf-Navigation; zeigt Gästen ausschließlich Spiele. */
export function NavLinks({ role }: { role: Role | null }) {
  const pathname = usePathname() ?? "/";
  const sprache = useSprache();
  const items = itemsFor(role).filter((item) => item.group !== "more");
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
            <Icon name={link.icon} size={18} />
            {navLabel(sprache, link.label)}
          </Link>
        );
      })}
    </nav>
  );
}
