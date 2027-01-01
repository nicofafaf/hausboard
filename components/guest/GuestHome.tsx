import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import { GUEST_NAV } from "@/lib/shell/nav";
import FigurSvg from "@/components/figur/FigurSvg";
import Begruessung from "@/components/begruessung/Begruessung";
import type { FigurWerte } from "@/lib/figur";

/**
 * Startseite eines Gastes: Begrüßung mit eigener Figur (W3, auch für Gäste),
 * Foto und genau drei Wege. Keine Leitungs-Knöpfe, nur eigene Sachen.
 */
export default function GuestHome({
  name,
  photo,
  figur,
  tagKey,
  personId,
}: {
  name: string;
  photo?: string | null;
  figur?: FigurWerte | null;
  tagKey?: string;
  personId?: string | null;
}) {
  return (
    <DetailPage title="Gast" nav={GUEST_NAV} activeHref="/">
      <section className="guest-home" data-guest-home>
        {figur ? (
          <span className="guest-home__figur" data-guest-figur aria-hidden="true">
            <FigurSvg figur={figur} pose="stehen" />
          </span>
        ) : null}
        {photo ? (
          <img className="guest-home__photo" src={photo} alt={`Foto von ${name}`} />
        ) : null}
        <h1 className="guest-home__title">Willkommen, {name}</h1>
        <ul className="guest-home__links">
          <li>
            <Link href="/haus" className="guest-home__link">
              Haus und Aufgaben
            </Link>
          </li>
          <li>
            <Link href="/einkauf" className="guest-home__link">
              Einkauf lesen
            </Link>
          </li>
          <li>
            <Link href="/bereich/spiele" className="guest-home__link">
              Spiele
            </Link>
          </li>
        </ul>
      </section>
      {tagKey && figur ? (
        <Begruessung
          geraet="handy"
          tagKey={tagKey}
          schluessel={personId ?? null}
          personen={[{ id: personId ?? "gast", name, figur }]}
        />
      ) : null}
    </DetailPage>
  );
}
