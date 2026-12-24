import Link from "next/link";
import type { ReactNode } from "react";
import type { NavItem } from "@/lib/shell/nav";
import AreaSwipe from "./AreaSwipe";
import EscapeBack from "./EscapeBack";
import { StageBar, StageHead } from "./StageChrome";
import type { IconName } from "@/components/ui/hb/Icon";

/**
 * Eine Detailseite in der Sprache der Bühne: gleicher Kopf, gleiche Leiste,
 * gleiche Farbe. Der Inhalt scrollt zwischen Kopf und Leiste; der Rückweg
 * steht oben links und heißt immer „Zurück". Genau ein Hauptknopf sitzt
 * unten an derselben Stelle, über der Leiste.
 */
export default function DetailPage({
  title,
  context,
  icon,
  nav,
  activeHref,
  back,
  showBack = true,
  action,
  children,
}: {
  title: string;
  context?: ReactNode;
  icon?: IconName;
  nav: NavItem[];
  activeHref: string;
  back?: { href: string; label?: string };
  /** Runde AU: Seiten, die die Leiste schon erreicht, brauchen keinen Rückweg. */
  showBack?: boolean;
  /** Der eine Hauptknopf der Seite. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <AreaSwipe areas={nav.map(({ href, label }) => ({ href, label }))}>
    <section className={action ? "stage stage--detail stage--detail--action" : "stage stage--detail"} aria-labelledby="stage-title">
      <EscapeBack href={back?.href ?? "/"} />
      <StageHead title={title} context={context} icon={icon} />
      <main className="detail__main">
        {showBack ? (
          <Link className="detail__back" href={back?.href ?? "/"}>
            <span aria-hidden>‹</span> {back?.label ?? "Zurück"}
          </Link>
        ) : null}
        <div className="detail hb-view-enter">{children}</div>
      </main>
      {action ? <div className="pageaction">{action}</div> : null}
      <StageBar nav={nav} activeHref={activeHref} />
    </section>
    </AreaSwipe>
  );
}
