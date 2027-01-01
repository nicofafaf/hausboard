import Link from "next/link";
import type { ReactNode } from "react";
import type { NavItem } from "@/lib/shell/nav";
import BottomNav from "./BottomNav";
import StageClock from "./StageClock";
import { Icon, type IconName } from "@/components/ui/hb/Icon";
import { BrandMark, BrandWordmark } from "@/components/brand";
import { navLabel } from "@/lib/i18n/ui";
import type { Sprache } from "@/lib/i18n/texte";

/**
 * Kopf und Leiste der Bühne – dieselben Markup-Klassen für Bühne und
 * Detailseiten. Kein zweiter Stil, nur ein gemeinsamer Rahmen.
 */
export function StageHead({
  title,
  context,
  icon,
  sprache = "de",
}: {
  title: string;
  context?: ReactNode;
  icon?: IconName;
  sprache?: Sprache;
}) {
  return (
    <header className="stage__head">
      <p className="stage__brand" id="stage-title">
        <BrandMark size={20} variant="brass" />
        <span className="stage__wordmark" aria-hidden="true"><BrandWordmark height={15} variant="light" /></span>
        {icon ? <Icon name={icon} size={20} /> : null}
        <span className="stage__brandtitle"><span aria-hidden>·</span> {title}</span>
      </p>
      <div className="stage__context">{context}</div>
      <Link className="stage__connect" href="/verbinden" aria-label={navLabel(sprache, "Verbinden")}>
        <Icon name="link" size={18} />
        <span>{navLabel(sprache, "Verbinden")}</span>
      </Link>
      <StageClock />
    </header>
  );
}

/** Unten fünf Ziele: Heute, Essen, Haus, Spiele, Mehr. */
export function StageBar({ nav, activeHref }: { nav: NavItem[]; activeHref: string }) {
  return <BottomNav items={nav} activeHref={activeHref} />;
}
