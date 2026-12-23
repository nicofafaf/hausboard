"use client";

import Link from "next/link";
import { muellKindsText, type MuellKarteView } from "@/lib/muell/karte";
import { useTvPageReport } from "@/components/tv/useTvPageReport";
import { TV_EMPTY } from "@/lib/tv/welleF";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import { Icon, Karte } from "@/components/ui/hb";
import "./muell-tv.css";

/**
 * Müllkarte am TV: der nächste Termin riesig (Wochentag, Datum, Art), daneben
 * die folgenden Termine. Text >= 28 px, Ziele >= 44 px, kein Scrollen.
 */
export default function MuellTv({ view }: { view: MuellKarteView }) {
  const next = view.next;
  const title = next
    ? `${next.weekday}, ${next.dateShort} · ${muellKindsText(next)}`
    : view.configured
      ? "Keine kommenden Termine"
      : "Keine Termine gepflegt";
  const hint = next ? "Nächster Termin" : "Trage die Termine am Handy unter Müll nach.";
  const { screenOn } = useTvPageReport("tvmuell", title, hint);

  return (
    <main className="mtv tvframe" aria-label="Müllkarte am TV">
      <TvFace topic="muell" />
      <header className="mtv__top tvframe__head">
        <span className="mtv__brand">HausBoard</span>
        <span className="mtv__label"><Icon name="trash" size={28} variant="filled" /> Müll</span>
        <TvClock />
        <Link className="mtv__back" href="/tv/buehne">
          Zurück
        </Link>
      </header>

      {next ? (
        <div className="mtv__grid">
          <Karte
            as="section"
            className={`mtv__next waste-tone--${next.kinds[0]?.tone ?? "rest"}`}
            aria-labelledby="mtv-next-title"
          >
            <p className="mtv__kicker"><Icon name="trash" size={24} /> Nächster Termin</p>
            <p className="mtv__when">{next.when}</p>
            <h1 className="mtv__weekday" id="mtv-next-title">
              {next.weekday}
            </h1>
            <p className="mtv__date">{next.dateShort}</p>
            <div className="mtv__kinds">
              {next.kinds.map((kind) => (
                <span key={kind.kind} className={`mtv__badge waste-tone--${kind.tone}`}>
                  {kind.label}
                </span>
              ))}
            </div>
          </Karte>

          <Karte as="section" className="mtv__following" aria-labelledby="mtv-following-title">
            <p className="mtv__kicker" id="mtv-following-title">
              Danach
            </p>
            {view.following.length > 0 ? (
              <ul className="mtv__list">
                {view.following.map((termin) => (
                  <li key={termin.date} className="mtv__row">
                    <span className="mtv__rowdate">
                      {termin.weekdayShort} {termin.dateShort}
                    </span>
                    <span className="mtv__rowkinds">
                      {termin.kinds.map((kind) => (
                        <span key={kind.kind} className={`mtv__badge mtv__badge--small waste-tone--${kind.tone}`}>
                          {kind.label}
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mtv__quiet">Keine weiteren Termine eingetragen. Pflege sie am Handy unter Müll.</p>
            )}
          </Karte>
        </div>
      ) : (
        <Karte as="section" className="mtv__empty" aria-labelledby="mtv-empty-title">
          <p className="mtv__kicker"><Icon name="trash" size={26} variant="filled" /> Müll</p>
          <h1 className="mtv__emptytitle" id="mtv-empty-title">
            {view.configured ? "Keine kommenden Termine" : "Keine Termine gepflegt"}
          </h1>
          <p className="mtv__emptyhint">{TV_EMPTY.buehneMuell}</p>
        </Karte>
      )}

      {!screenOn ? (
        <div className="mtv__off" role="status">
          <p className="mtv__offtext">Bildschirm aus</p>
        </div>
      ) : null}
    </main>
  );
}
