"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/access";
import { navFor } from "@/lib/shell/nav";
import { Icon } from "@/components/ui/hb/Icon";
import { navLabel } from "@/lib/i18n/ui";
import { useSprache } from "@/components/i18n/useSprache";

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/bereich/spiele") {
    return pathname === "/bereich/spiele" || pathname.startsWith("/spiele");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Bereiche als eine Reihe großer Ziele. Am Handy wischt man seitlich, am TV
 * passt die Reihe ins Bild. Keine feste Reiterleiste.
 */
export default function AreaRail({
  role,
  className = "",
}: {
  role: Role | null;
  className?: string;
}) {
  const pathname = usePathname() ?? "/";
  const sprache = useSprache();
  const items = navFor(role).filter((item) => item.group !== "more");
  if (items.length === 0) return null;

  return (
    <nav className={`area-rail ${className}`.trim()} aria-label="Bereiche">
      <div className="area-rail__track">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={active ? "area-rail__item is-active" : "area-rail__item"}
              aria-current={active ? "page" : undefined}
            >
              <Icon name={item.icon} size={18} />
              {navLabel(sprache, item.label)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
