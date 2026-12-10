import Link from "next/link";
import type { ReactNode } from "react";
import type { NavItem } from "@/lib/shell/nav";
import { StageBar, StageHead } from "./StageChrome";

/**
 * Eine Detailseite in der Sprache der Bühne: gleicher Kopf, gleiche Leiste,
 * gleiche Farbe. Der Inhalt scrollt zwischen Kopf und Leiste; der Rückweg
 * steht oben links.
 */
export default function DetailPage({
  title,
  context,
  nav,
  activeHref,
  back,
  children,
}: {
  title: string;
  context?: ReactNode;
  nav: NavItem[];
  activeHref: string;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section className="stage stage--detail" aria-labelledby="stage-title">
      <StageHead title={title} context={context} />
      <main className="detail__main">
        {back ? (
          <Link className="detail__back" href={back.href}>
            <span aria-hidden>‹</span> {back.label}
          </Link>
        ) : null}
        <div className="detail">{children}</div>
      </main>
      <StageBar nav={nav} activeHref={activeHref} />
    </section>
  );
}
