import Link from "next/link";
import type { ReactNode } from "react";
import CardRow from "./CardRow";
import { buildAreaPage, type AreaPageContent } from "@/lib/shell/page";

/**
 * Die Hülle für jeden Bereich: Kopf, Bühne, Reihe, Fuß – in dieser Reihenfolge.
 * Sie bekommt Inhalte und kennt den Bereich selbst nicht.
 */
export default function AreaPage({
  content,
  stage,
  action,
}: {
  content: AreaPageContent;
  stage: ReactNode;
  /** Hauptaktion als fertiges Formular; ohne sie verlinkt die Hülle das Ziel. */
  action?: ReactNode;
}) {
  const page = buildAreaPage(content);

  return (
    <div className="areapage">
      {page.sections.map((section) => {
        if (section === "kopf") {
          return (
            <header className="areapage__head" key={section}>
              <Link className="areapage__back" href={page.backHref}>
                <span aria-hidden>‹</span> {page.backLabel}
              </Link>
              <h1 className="areapage__title">{page.title}</h1>
              <p className="areapage__sentence">{page.sentence}</p>
            </header>
          );
        }

        if (section === "buehne") {
          return (
            <section className="areapage__stage" aria-label={`${page.title}: das Wichtigste`} key={section}>
              {stage}
            </section>
          );
        }

        if (section === "reihe") {
          return (
            <section className="areapage__row" key={section} aria-label={`${page.title}: weiter`}>
              <CardRow cards={page.cards} label={`${page.title}: Karten`} />
            </section>
          );
        }

        return (
          <footer className="areapage__foot" key={section}>
            {action ?? (
              <Link className="areapage__action" href={page.action.href ?? page.backHref}>
                {page.action.label}
                {page.action.hint ? <small>{page.action.hint}</small> : null}
              </Link>
            )}
          </footer>
        );
      })}
    </div>
  );
}
