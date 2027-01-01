import Link from "next/link";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import type { NavItem } from "@/lib/shell/nav";
import { leseSprache, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";
import AreaSwipe from "./AreaSwipe";
import EscapeBack from "./EscapeBack";
import { StageBar, StageHead } from "./StageChrome";
import type { IconName } from "@/components/ui/hb/Icon";
import { heroBild } from "@/lib/bild/hero";

/**
 * Eine Detailseite in der Sprache der Bühne: gleicher Kopf, gleiche Leiste,
 * gleiche Farbe. Der Inhalt scrollt zwischen Kopf und Leiste; der Rückweg
 * steht oben links und heißt immer „Zurück". Genau ein Hauptknopf sitzt
 * unten an derselben Stelle, über der Leiste.
 */
export default async function DetailPage({
  title,
  context,
  icon,
  nav,
  activeHref,
  back,
  showBack = true,
  action,
  bg,
  bgPosition,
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
  /** Ruhiges Keyart (16:9) hinter der Seite, 22 % Deckkraft mit dunklem Verlauf. */
  bg?: string;
  /** Bildausschnitt des Keyarts, z. B. "64% center". */
  bgPosition?: string;
  children: ReactNode;
}) {
  // W8 P1: Rückweg und Kopftexte in der gewählten Sprache.
  const sprache = leseSprache((await cookies()).get(SPRACHE_COOKIE)?.value);
  return (
    <AreaSwipe areas={nav.map(({ href, label }) => ({ href, label }))}>
    <section className={action ? "stage stage--detail stage--detail--action" : "stage stage--detail"} aria-labelledby="stage-title">
      {bg ? (
        <div className="stage__art" aria-hidden="true">
          <img
            className="stage__artimg"
            src={heroBild(bg).src}
            srcSet={heroBild(bg).srcSet}
            sizes="(max-width: 899px) 100vw, 40vw"
            width={heroBild(bg).width}
            height={heroBild(bg).height}
            alt=""
            decoding="async"
            fetchPriority="high"
            style={bgPosition ? { objectPosition: bgPosition } : undefined}
          />
          <div className="stage__artscrim" />
        </div>
      ) : null}
      <EscapeBack href={back?.href ?? "/"} />
      <StageHead title={title} context={context} icon={icon} sprache={sprache} />
      <main className="detail__main">
        {showBack ? (
          <Link className="detail__back" href={back?.href ?? "/"}>
            <span aria-hidden>‹</span> {back?.label ?? t(sprache, "nav.zurueck")}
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
