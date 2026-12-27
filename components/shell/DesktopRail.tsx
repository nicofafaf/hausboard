"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "@/components/ui/hb/Icon";
import { AREAS, areaForPath } from "@/lib/shell/areas";
import type { NavItem } from "@/lib/shell/nav";

/**
 * Die schmale Leiste links auf dem Rechner: Symbol und Name, mindestens 44 px
 * je Ziel. Sie zeigt genau die fünf Bereiche aus lib/shell/areas.ts und wird
 * aus derselben Liste gespeist wie die Leiste unten und oben am TV.
 */
export default function DesktopRail(_props: { items?: NavItem[] }) {
  const pathname = usePathname() ?? "/";
  const activeArea = areaForPath(pathname);

  useEffect(() => {
    document.body.classList.add("has-deskrail");
    return () => document.body.classList.remove("has-deskrail");
  }, []);

  return (
    <nav className="deskrail deskrail--areas" aria-label="Bereiche links">
      <p className="deskrail__caption">Bereiche</p>
      {[...AREAS]
        .sort((a, b) => a.order - b.order)
        .map((area) => {
          const active = activeArea?.id === area.id;
          return (
            <Link
              key={area.id}
              href={area.href}
              data-area={area.id}
              className={active ? "deskrail__item is-active" : "deskrail__item"}
              aria-current={active ? "page" : undefined}
            >
              <Icon name={area.icon} />
              <span>{area.title}</span>
            </Link>
          );
        })}
    </nav>
  );
}
