import Link from "next/link";
import type { ReactNode } from "react";
import AreaSwipe from "@/components/shell/AreaSwipe";
import BottomNav from "@/components/shell/BottomNav";
import { AREA_NAV } from "@/lib/shell/nav";
import { Icon, type IconName } from "@/components/ui/hb/Icon";

export default function EssenShell({
  title,
  sentence,
  week,
  icon = "plate",
  back = { href: "/" },
  action,
  children,
}: {
  title: string;
  sentence?: string;
  week: string;
  icon?: IconName;
  back?: { href: string };
  /** Der eine Hauptknopf der Seite. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <AreaSwipe areas={AREA_NAV.map(({ href, label }) => ({ href, label }))}>
    <div className="ess__page">
      <header className="ess__head">
        <Link className="ess__back" href={back.href}>
          <Icon name="chevron-left" size={20} /> Zurück
        </Link>
        <div className="ess__headtext">
          <p className="ess__kicker">Essen</p>
          <h1 className="ess__title"><Icon name={icon} size={24} /> {title}</h1>
          {sentence ? <p className="ess__sentence">{sentence}</p> : null}
        </div>
        <span className="ess__week">Woche {week}</span>
      </header>
      <main className="ess__main">{children}</main>
      {action ? <div className="pageaction">{action}</div> : null}
      <BottomNav items={AREA_NAV} activeHref="/essen" />
    </div>
    </AreaSwipe>
  );
}
