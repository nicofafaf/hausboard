import type { ReactNode } from "react";
import TvClock from "@/components/tv/TvClock";
import BottomNav from "@/components/shell/BottomNav";
import { AREA_NAV } from "@/lib/shell/nav";
import { heroBild } from "@/lib/bild/hero";
import "./handy-start.css";
import "./handy-page.css";

/**
 * Gemeinsamer Rahmen der neuen Handy-Seiten (Tag, Essen, Haus): derselbe
 * Aufbau wie der Handy-Start (Komponente HandyStart). Vollflächige Keyart,
 * dunkler Verlauf links und unten, oben Wortzeichen mit Messing-Raute und
 * Uhr, darunter kleines Datum in Messing, großer Titel in Serifenschrift,
 * Messingstrich, ein Satz Status und ein ruhiges Feld mit 1-px-Messingkante.
 * Die Kinder stehen zwischen Titelblock und der unteren Leiste (Zurück/Start).
 */
export default function HandyPage({
  seite,
  ariaLabel,
  titel,
  dateLabel,
  status,
  feld,
  bg,
  bgPosition,
  children,
}: {
  seite: "tag" | "essen" | "haus";
  ariaLabel: string;
  titel: string;
  dateLabel: string;
  status: string;
  feld: string;
  bg: string;
  bgPosition?: string;
  children: ReactNode;
}) {
  const bgBild = heroBild(bg);
  return (
    <main className="hstart hpage" data-hpage={seite} aria-label={ariaLabel}>
      <div className="hstart__backdrop" aria-hidden="true">
        <img
          className="hstart__bgimg hpage__bgimg"
          src={bgBild.src}
          srcSet={bgBild.srcSet}
          sizes={bgBild.sizes}
          width={bgBild.width}
          height={bgBild.height}
          alt=""
          decoding="async"
          fetchPriority="high"
          style={bgPosition ? { objectPosition: bgPosition } : undefined}
        />
        <div className="hstart__scrim hpage__scrim" />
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
        <h1 className="hstart__title">{titel}</h1>
        <span className="hstart__rule" aria-hidden="true" />
        <p className="hstart__status" role="status">
          {status}
        </p>
        <p className="hstart__pill" data-hpage-field>
          {feld}
        </p>
      </section>

      {children}

      <BottomNav items={AREA_NAV} activeHref={seite === "essen" ? "/essen" : seite === "haus" ? "/haus" : "/"} />
    </main>
  );
}
