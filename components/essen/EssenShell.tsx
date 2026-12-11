import Link from "next/link";
import type { ReactNode } from "react";

export default function EssenShell({
  title,
  sentence,
  week,
  back = { href: "/", label: "Heute" },
  children,
}: {
  title: string;
  sentence?: string;
  week: string;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <div className="ess__page">
      <header className="ess__head">
        <Link className="ess__back" href={back.href}>
          <span aria-hidden>‹</span> {back.label}
        </Link>
        <div className="ess__headtext">
          <p className="ess__kicker">Essen</p>
          <h1 className="ess__title">{title}</h1>
          {sentence ? <p className="ess__sentence">{sentence}</p> : null}
        </div>
        <span className="ess__week">Woche {week}</span>
      </header>
      <main className="ess__main">{children}</main>
    </div>
  );
}
