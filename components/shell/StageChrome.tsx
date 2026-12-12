import Link from "next/link";
import type { ReactNode } from "react";
import type { NavItem } from "@/lib/shell/nav";
import BottomNav from "./BottomNav";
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

/** Unten fünf Ziele: Heute, Essen, Haus, Spiele, Mehr. */
export function StageBar({ nav, activeHref }: { nav: NavItem[]; activeHref: string }) {
  return <BottomNav items={nav} activeHref={activeHref} />;
}
