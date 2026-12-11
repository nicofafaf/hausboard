import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import { GUEST_NAV } from "@/lib/shell/nav";

/** Startseite eines Gastes: Begrüßung, Foto und genau drei Wege. */
export default function GuestHome({
  name,
  photo,
}: {
  name: string;
  photo?: string | null;
}) {
  return (
    <DetailPage title="Gast" nav={GUEST_NAV} activeHref="/">
      <section className="guest-home">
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
    </DetailPage>
  );
}
