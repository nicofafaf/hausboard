"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavIcon } from "@/components/shell/BottomNav";
import type { NavItem } from "@/lib/shell/nav";

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/bereich/spiele") {
    return pathname === "/bereich/spiele" || pathname.startsWith("/spiele");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Die schmale Leiste links auf dem Rechner: Symbol und Name, mindestens 44 px
 * je Ziel. Sie zeigt alle Bereiche, damit unten keine Leiste nötig ist.
 */
export default function DesktopRail({ items }: { items: NavItem[] }) {
  const pathname = usePathname() ?? "/";
  if (items.length === 0) return null;

  return (
    <nav className="deskrail" aria-label="Bereiche">
      <p className="deskrail__caption">Bereiche</p>
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={active ? "deskrail__item is-active" : "deskrail__item"}
            aria-current={active ? "page" : undefined}
          >
            <NavIcon name={item.href} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
