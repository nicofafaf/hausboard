import Link from "next/link";
import type { ReactNode } from "react";
import type { NavItem } from "@/lib/shell/nav";
import StageClock from "./StageClock";

/**
 * Kopf und Leiste der Bühne – dieselben Markup-Klassen für Bühne und
 * Detailseiten. Kein zweiter Stil, nur ein gemeinsamer Rahmen.
 */
export function StageHead({ title, context }: { title: string; context?: ReactNode }) {
  return (
    <header className="stage__head">
      <p className="stage__brand" id="stage-title">
        <span className="stage__mark" aria-hidden />
        HausBoard <span aria-hidden>·</span> {title}
      </p>
      <div className="stage__context">{context}</div>
      <StageClock />
    </header>
  );
}

export function StageBar({ nav, activeHref }: { nav: NavItem[]; activeHref: string }) {
  return (
    <nav className="stage__bar area-rail" aria-label="Bereiche">
      <div className="area-rail__track">
        {nav.map((item) => {
          const isCurrent = item.href === activeHref;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={isCurrent ? "area-rail__item is-active" : "area-rail__item"}
              aria-current={isCurrent ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
