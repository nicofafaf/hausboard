import Link from "next/link";
import type { ReactNode } from "react";
import type { NavItem } from "@/lib/shell/nav";
import StageClock from "./StageClock";
import { stageIcon } from "./stageIcons";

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
    <nav className="stage__bar" aria-label="Bereiche">
      {nav.map((item) => {
        const isCurrent = item.href === activeHref;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={isCurrent ? "stage__navitem is-active" : "stage__navitem"}
            aria-current={isCurrent ? "page" : undefined}
            aria-label={item.label}
            title={item.label}
          >
            <span className="stage__navicon" aria-hidden>
              {stageIcon(item.href)}
            </span>
            <span className="stage__navlabel">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
