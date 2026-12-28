import type { ReactNode } from "react";
import TvAreaBar from "./TvAreaBar";
import TvClock from "./TvClock";
import "./tv-ruhe.css";

/**
 * Ruhiger Rahmen für die TV-Seiten Müll und Woche: dieselbe Leiste oben wie
 * unter /tv, Wortzeichen, Datum, Uhr, Serientitel mit Messingstrich und eine
 * feste Bühne. Text ab 28 px, Ziele ab 56 px, Messing-Fokus, kein Scrollen am
 * Fernseher. Am Handy wird die Leiste umbrochen und die Seite scrollt ruhig.
 */
export default function TvRuheShell({
  page,
  title,
  dateLabel,
  meta,
  children,
}: {
  page: "muell" | "woche";
  title: string;
  dateLabel: string;
  meta?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main
      className={`rhp rhp--${page}`}
      data-rhp-root
      data-rhp-page={page}
      aria-label={title}
    >
      <TvAreaBar />
      <header className="rhp__head">
        <p className="rhp__brand">
          <span className="rhp__mark" aria-hidden="true" />
          HAUSBOARD
        </p>
        <div className="rhp__headmeta">
          <p className="rhp__date">{dateLabel}</p>
          <TvClock className="rhp__clock" />
        </div>
      </header>
      <div className="rhp__hero">
        <h1 className="rhp__title">{title}</h1>
        {meta ? <p className="rhp__herometa">{meta}</p> : null}
        <span className="rhp__rule" aria-hidden="true" />
      </div>
      {children}
    </main>
  );
}
