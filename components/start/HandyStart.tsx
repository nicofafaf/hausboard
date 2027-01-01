import Link from "next/link";
import TvClock from "@/components/tv/TvClock";
import HandyStartNav from "@/components/start/HandyStartNav";
import { AREAS, TV_ACTION } from "@/lib/shell/areas";
import { Icon } from "@/components/ui/hb/Icon";
import { heroBild } from "@/lib/bild/hero";
import FigurSvg from "@/components/figur/FigurSvg";
import Begruessung from "@/components/begruessung/Begruessung";
import WochenzielBalken from "@/components/haushalt/WochenzielBalken";
import type { FigurWerte } from "@/lib/figur";
import { mitWerten } from "@/lib/i18n/sprache";
import { bereichName } from "@/lib/i18n/ui";
import type { Sprache } from "@/lib/i18n/texte";

export interface StartTexte {
  titel: string;
  ariaStart: string;
  figur: string;
  figurOeffnen: string;
  spieleabend: string;
  serie1: string;
  serieN: string;
  zuhause: string;
  bereiche: string;
  tvSteuern: string;
  wochenzielVon?: string;
}
import "./handy-start.css";

/**
 * Start am Handy: derselbe Aufbau wie die neuen TV-Seiten. Vollflächige
 * Keyart heute.jpg, oben Wortzeichen mit Messing-Raute und Uhr, unten links
 * der Titelblock mit Datum, großem „Heute“ in Serifenschrift, Messingstrich,
 * Statussatz und Messingfeld. Darunter direkt die fünf Bereiche als Karten
 * mit denselben Keyarts wie am TV; ganz unten Zurück und Start.
 */

/** Die fünf Startkarten kommen aus dem Bereichsmodell in lib/shell/areas.ts. */
const KARTEN = [...AREAS]
  .sort((a, b) => a.order - b.order)
  .map((area, index) => ({
    slug: area.id,
    titel: area.title,
    href: area.href,
    art: area.art,
    aktiv: index === 0,
  }));

const BG = heroBild("/art/keyart/start/heute.jpg");

export default function HandyStart({
  dateLabel,
  status,
  field,
  feldHref,
  figur,
  tagKey,
  personId,
  name,
  zuhause,
  serie,
  spieleabend,
  wochenziel,
  texte,
  sprache = "de",
}: {
  dateLabel: string;
  status: string;
  field: string;
  /** Ziel des ruhigen Feldes, etwa /tag für „Dein Tag“. */
  feldHref?: string;
  /** Eigene Figur aus der Figuren-Werkstatt (W3). */
  figur?: FigurWerte;
  /** TagKey für die Begrüßung (einmal pro Gerät und Tag). */
  tagKey?: string;
  personId?: string | null;
  name?: string | null;
  /** W4 P4: wer gerade da ist (aus der bestehenden Anwesenheit). */
  zuhause?: Array<{ id: string; name: string; figur: FigurWerte }>;
  /** W4 P10: Serie in Tagen (0 = keine Anzeige). */
  serie?: number;
  /** W5 P3: heute ist Spieleabend. */
  spieleabend?: boolean;
  /** W5 P6: Wochenziel-Fortschritt (Ziel 0 = kein Ziel, keine Anzeige). */
  wochenziel?: { ziel: number; geschafft: number; prozent: number; text: string; offen: number };
  /** W7 P2: Texte in der gewählten Sprache (Vorgabe Deutsch). */
  texte?: StartTexte;
  /** W8 P1: Bereichsnamen und Leiste in der gewählten Sprache. */
  sprache?: Sprache;
}) {
  return (
    <main className="hstart" data-hstart aria-label={texte?.ariaStart ?? "HausBoard Start"}>
      <div className="hstart__backdrop" aria-hidden="true">
        <img
          className="hstart__bgimg"
          src={BG.src}
          srcSet={BG.srcSet}
          sizes={BG.sizes}
          width={BG.width}
          height={BG.height}
          alt=""
          decoding="async"
          fetchPriority="high"
        />
        <div className="hstart__scrim" />
      </div>

      <header className="hstart__head">
        <p className="hstart__brand">
          <span className="hstart__mark" aria-hidden="true" />
          <span className="hstart__word">HAUSBOARD</span>
        </p>
        <TvClock className="hstart__clock" />
        <Link className="hstart__tvbtn" href={TV_ACTION.href} aria-label={texte?.tvSteuern ?? TV_ACTION.label}>
          <Icon name={TV_ACTION.icon} size={20} />
          <span>{texte?.tvSteuern ?? TV_ACTION.label}</span>
        </Link>
      </header>

      <section className="hstart__hero">
        <p className="hstart__date">{dateLabel}</p>
        <h1 className="hstart__title">{texte?.titel ?? "Heute"}</h1>
        <span className="hstart__rule" aria-hidden="true" />
        <p className="hstart__status" role="status">
          {status}
        </p>
        {spieleabend ? (
          <p className="hstart__spieleabend" data-hstart-spieleabend>
            {texte?.spieleabend ?? "Spieleabend heute"}
          </p>
        ) : null}
        {serie && serie > 0 ? (
          <p className="hstart__serie" data-hstart-serie>
            {serie === 1 ? (texte?.serie1 ?? "Serie: 1 Tag") : texte?.serieN ? mitWerten(texte.serieN, { n: serie }) : `Serie: ${serie} Tage`}
          </p>
        ) : null}
        {wochenziel && wochenziel.ziel > 0 ? (
          <div className="hstart__wochenziel" data-hstart-wochenziel>
            {texte?.wochenzielVon ? (
              <WochenzielBalken ziel={wochenziel.ziel} geschafft={wochenziel.geschafft} vonText={texte.wochenzielVon} />
            ) : (
              <WochenzielBalken ziel={wochenziel.ziel} geschafft={wochenziel.geschafft} />
            )}
          </div>
        ) : null}
        {feldHref ? (
          <Link className="hstart__pill hstart__pill--link" href={feldHref} data-hstart-field>
            {field}
          </Link>
        ) : (
          <p className="hstart__pill" data-hstart-field>
            {field}
          </p>
        )}
        {figur ? (
          <Link className="hstart__figur" href="/figur" data-hstart-figur aria-label={texte?.figurOeffnen ?? "Figur öffnen"}>
            <span className="hstart__figur-bild" aria-hidden="true">
              <FigurSvg figur={figur} pose="stehen" />
            </span>
            <span className="hstart__figur-name">{texte?.figur ?? "Figur"}</span>
          </Link>
        ) : null}
      </section>

      {zuhause && zuhause.length > 0 ? (
        <div className="hstart__zuhause" data-hstart-zuhause aria-label={texte?.zuhause ?? "Zuhause"}>
          <ul className="hstart__zuhause-liste">
            {zuhause.map((person) => (
              <li key={person.id} className="hstart__zuhause-person">
                <span className="hstart__zuhause-figur" aria-hidden="true">
                  <FigurSvg figur={person.figur} pose="stehen" />
                </span>
                <span className="hstart__zuhause-name">{person.name}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <nav className="hstart__stage" aria-label={texte?.bereiche ?? "Bereiche"}>
        <ul className="hstart__row" role="list">
          {KARTEN.map((area) => (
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
                    src={heroBild(area.art).src}
                    srcSet={heroBild(area.art).srcSet}
                    sizes="(max-width: 780px) 50vw, 400px"
                    width={1392}
                    height={752}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="hstart__label">{bereichName(sprache, area.slug)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <HandyStartNav sprache={sprache} />

      {tagKey && figur ? (
        <Begruessung
          geraet="handy"
          tagKey={tagKey}
          schluessel={personId ?? null}
          personen={[{ id: personId ?? "ich", name: name ?? null, figur }]}
          className="begr--start"
        />
      ) : null}
    </main>
  );
}
