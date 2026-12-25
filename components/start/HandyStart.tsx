import Link from "next/link";
import TvClock from "@/components/tv/TvClock";
import HandyStartNav from "@/components/start/HandyStartNav";
import "./handy-start.css";

/**
 * Start am Handy: derselbe Aufbau wie die neuen TV-Seiten. Vollflächige
 * Keyart heute.jpg, oben Wortzeichen mit Messing-Raute und Uhr, unten links
 * der Titelblock mit Datum, großem „Heute“ in Serifenschrift, Messingstrich,
 * Statussatz und Messingfeld. Darunter direkt die fünf Bereiche als Karten
 * mit denselben Keyarts wie am TV; ganz unten Zurück und Start.
 */

interface HandyArea {
  slug: "heute" | "essen" | "haus" | "tv" | "spiele";
  titel: string;
  href: string;
  art: string;
  aktiv?: boolean;
}

const AREAS: HandyArea[] = [
  { slug: "heute", titel: "Start", href: "/", art: "/art/keyart/start/heute.jpg", aktiv: true },
  { slug: "essen", titel: "Essen", href: "/essen", art: "/art/keyart/start/essen.jpg" },
  { slug: "haus", titel: "Haus", href: "/haus", art: "/art/keyart/start/haus.jpg" },
  { slug: "tv", titel: "TV", href: "/fernbedienung", art: "/art/keyart/start/tv.jpg" },
  { slug: "spiele", titel: "Spiele", href: "/bereich/spiele", art: "/art/keyart/start/spiele.jpg" },
];

const BG = "/art/keyart/start/heute.jpg";

export default function HandyStart({
  dateLabel,
  status,
  field,
  feldHref,
}: {
  dateLabel: string;
  status: string;
  field: string;
  /** Ziel des ruhigen Feldes, etwa /tag für „Dein Tag“. */
  feldHref?: string;
}) {
  return (
    <main className="hstart" data-hstart aria-label="HausBoard Start">
      <div className="hstart__backdrop" aria-hidden="true">
        <img className="hstart__bgimg" src={BG} alt="" decoding="async" />
        <div className="hstart__scrim" />
      </div>

      <header className="hstart__head">
        <p className="hstart__brand">
          <span className="hstart__mark" aria-hidden="true" />
          <span className="hstart__word">HAUSBOARD</span>
        </p>
        <TvClock className="hstart__clock" />
      </header>

      <section className="hstart__hero">
        <p className="hstart__date">{dateLabel}</p>
        <h1 className="hstart__title">Heute</h1>
        <span className="hstart__rule" aria-hidden="true" />
        <p className="hstart__status" role="status">
          {status}
        </p>
        {feldHref ? (
          <Link className="hstart__pill hstart__pill--link" href={feldHref} data-hstart-field>
            {field}
          </Link>
        ) : (
          <p className="hstart__pill" data-hstart-field>
            {field}
          </p>
        )}
      </section>

      <nav className="hstart__stage" aria-label="Bereiche">
        <ul className="hstart__row" role="list">
          {AREAS.map((area) => (
            <li key={area.slug} className={area.aktiv ? "hstart__item is-active" : "hstart__item"}>
              <Link
                href={area.href}
                className={area.aktiv ? "hstart__card is-active" : "hstart__card"}
                data-hstart-card={area.slug}
                data-active={area.aktiv ? "true" : "false"}
                aria-current={area.aktiv ? "page" : undefined}
              >
                <span className="hstart__frame">
                  <img
                    className="hstart__img"
                    src={area.art}
                    width={1392}
                    height={752}
                    alt=""
                    loading="eager"
                    decoding="async"
                  />
                  <span className="hstart__label">{area.titel}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <HandyStartNav />
    </main>
  );
}
