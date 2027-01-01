"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { AREAS, areaForPath } from "@/lib/shell/areas";
import { bereichName, navLabel } from "@/lib/i18n/ui";
import { useSprache } from "@/components/i18n/useSprache";
import "./tv-area-bar.css";

/**
 * Die TV-Leiste oben: dieselben fünf Bereiche in derselben Reihenfolge wie am
 * Handy unten und am Rechner links. Text ab 28 px, Ziele ab 56 px. Die Aktion
 * „TV steuern“ gibt es nur am Handy, nicht am Fernseher selbst.
 */
export default function TvAreaBar() {
  const pathname = usePathname() ?? "/";
  const sprache = useSprache();
  const activeArea = areaForPath(pathname);
  // Der Start /tv hat seine eigene Kartenreihe; dort keine zweite Leiste.
  const istStart = pathname === "/tv" || pathname.startsWith("/tv/koppeln");

  useEffect(() => {
    if (istStart) return;
    document.body.classList.add("has-tvbar");
    return () => document.body.classList.remove("has-tvbar");
  }, [istStart]);

  if (istStart) return null;

  return (
    <nav className="tvbar" aria-label={navLabel(sprache, "Bereiche")}>
      {[...AREAS]
        .sort((a, b) => a.order - b.order)
        .map((area) => {
          const active = activeArea?.id === area.id;
          return (
            <Link
              key={area.id}
              href={area.tvHref}
              data-area={area.id}
              className={active ? "tvbar__item is-active" : "tvbar__item"}
              aria-current={active ? "page" : undefined}
            >
              <span className="tvbar__label">{bereichName(sprache, area.id)}</span>
            </Link>
          );
        })}
    </nav>
  );
}
