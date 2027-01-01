import type { ReactNode } from "react";
import AreaSwipe from "@/components/shell/AreaSwipe";
import BottomNav from "@/components/shell/BottomNav";
import { AREA_NAV } from "@/lib/shell/nav";
import { Icon, SekundaerKnopf, type IconName } from "@/components/ui/hb";
import { serverS } from "@/lib/i18n/seite";

export default async function EssenShell({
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
  const { s } = await serverS();
  return (
    <AreaSwipe areas={AREA_NAV.map(({ href, label }) => ({ href, label }))}>
    <div className={action ? "ess__page ess__page--action" : "ess__page"}>
      <header className="ess__head">
        <SekundaerKnopf href={back.href} className="ess__backbtn">
          <Icon name="chevron-left" size={20} /> {s("Zurück")}
        </SekundaerKnopf>
        <div className="ess__headtext">
          <p className="ess__kicker">{s("Essen")}</p>
          <h1 className="ess__title"><Icon name={icon} size={24} /> {title}</h1>
          {sentence ? <p className="ess__sentence">{sentence}</p> : null}
        </div>
        <span className="ess__week">{s("Woche {x}", { x: week })}</span>
      </header>
      <main className="ess__main">{children}</main>
      {action ? <div className="pageaction">{action}</div> : null}
      <BottomNav items={AREA_NAV} activeHref="/essen" />
    </div>
    </AreaSwipe>
  );
}
