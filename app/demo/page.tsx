import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import BetaHinweis from "@/components/store/BetaHinweis";
import SpracheSchalter from "@/components/store/SpracheSchalter";
import { DEMO_AUFGABEN, DEMO_EINKAUF, DEMO_PERSONEN, demoFortschritt, demoText } from "@/lib/store/demo";
import { DEMO_FOTOS, DEMO_KOSTEN, DEMO_KOSTEN_SUMME_CENT, demoEuro, demoTextFuer } from "@/lib/store/demoTexte";
import { leseSprache, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";
import "@/components/store/store.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Demo · HausBoard",
  description: "HausBoard ansehen, ohne Familie: Beispieldaten, nichts wird gespeichert.",
};

/** W6 P12 / W8 P2: Demo-Raum. Öffentlich, ohne Datenbank, ohne fremde Dienste. */
export default async function DemoPage() {
  const store = await cookies();
  const sprache = leseSprache(store.get(SPRACHE_COOKIE)?.value);
  const T = (key: string) => t(sprache, key);
  const D = demoTextFuer(sprache);

  return (
    <main className="store" data-demo>
      <div className="store__inner">
        <header className="store__kopf">
          <div>
            <p className="store__marke">HausBoard</p>
            <h1 className="store__titel">{T("demo.titel")}</h1>
            <p className="store__lead">{T("demo.lead")}</p>
          </div>
          <div className="store__links">
            <span className="store__badge">Demo</span>
            <Link className="store__btn store__btn--still" href="/">
              {T("demo.anmelden")}
            </Link>
          </div>
        </header>

        <p className="store__hinweis">{T("demo.hinweis")}</p>
        <SpracheSchalter sprache={sprache} />
        <BetaHinweis sprache={sprache} />

        <section className="store__karte" aria-label={T("demo.heute")}>
          <h2 className="store__h2">{T("demo.heute")}</h2>
          <p className="store__name">{T("demo.offen")}</p>
          <p className="store__meta">{T("demo.spieleabend")}</p>
        </section>

        <section className="store__karte" aria-label={T("demo.aufgabenTitel")}>
          <h2 className="store__h2">{T("demo.aufgabenTitel")}</h2>
          <ul className="store__liste" data-demo-aufgaben>
            {DEMO_AUFGABEN.map((aufgabe) => (
              <li key={aufgabe.id} className="store__zeile" data-demo-aufgabe={aufgabe.id}>
                <span className="store__name">{D(`aufgabe${aufgabe.id[0].toUpperCase()}${aufgabe.id.slice(1)}`)}</span>
                <span className="store__meta">
                  {D(`raum${aufgabe.raumKey[0].toUpperCase()}${aufgabe.raumKey.slice(1)}`)} · {aufgabe.person} · {aufgabe.punkte}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="store__karte" aria-label={T("demo.einkaufTitel")}>
          <h2 className="store__h2">{T("demo.einkaufTitel")}</h2>
          <ul className="store__liste" data-demo-einkauf>
            {DEMO_EINKAUF.map((eintrag) => (
              <li key={eintrag.nameKey} className="store__zeile">
                <span className="store__name">{D(eintrag.nameKey)}</span>
                <span className="store__meta">{eintrag.menge}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="store__karte" aria-label={T("demo.zieleTitel")}>
          <h2 className="store__h2">{T("demo.zieleTitel")}</h2>
          {DEMO_PERSONEN.map((person) => {
            const prozent = demoFortschritt(person);
            return (
              <div key={person.id} className="store__zeile" data-demo-ziel={person.id}>
                <span className="store__name">{person.name}</span>
                <span className="store__meta">{demoText(person, D("von"))}</span>
                <div
                  className={prozent >= 100 ? "store__balken store__balken--voll" : "store__balken"}
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={prozent}
                  aria-label={`${person.name} ${demoText(person, D("von"))}`}
                >
                  <span className="store__balken-fuell" style={{ width: `${prozent}%` }} />
                </div>
              </div>
            );
          })}
        </section>

        <section className="store__karte" aria-label={D("fotosTitel")}>
          <h2 className="store__h2">{D("fotosTitel")}</h2>
          <ul className="store__fotos" data-demo-fotos>
            {DEMO_FOTOS.map((foto) => (
              <li key={foto.id} className="store__foto" data-demo-foto={foto.id}>
                <img src={foto.src} alt={D(foto.altKey)} loading="lazy" decoding="async" />
                <span className="store__foto-name">{foto.person}</span>
                <span className="store__foto-ort">{D(foto.titelKey)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="store__karte" aria-label={D("kostenTitel")}>
          <h2 className="store__h2">{D("kostenTitel")}</h2>
          <div className="store__kosten" data-demo-kosten>
            {DEMO_KOSTEN.map((posten) => (
              <div key={posten.id} className="store__kostenzeile" data-demo-kosten-posten={posten.id}>
                <span className="store__name">{D(posten.nameKey)}</span>
                <span className="store__betrag">{demoEuro(posten.cent, sprache)}</span>
              </div>
            ))}
            <div className="store__kostenzeile store__kostenzeile--summe">
              <span className="store__name">{D("kostenSumme")}</span>
              <span className="store__betrag store__betrag--summe">{demoEuro(DEMO_KOSTEN_SUMME_CENT, sprache)}</span>
            </div>
          </div>
          <p className="store__meta store__meta--links">{D("kostenHinweis")}</p>
        </section>

        <section className="store__karte" aria-label={T("demo.wasTitel")}>
          <h2 className="store__h2">{T("demo.wasTitel")}</h2>
          <ul className="store__liste">
            {[1, 2, 3, 4, 5, 6].map((nr) => (
              <li key={nr} className="store__punkt">
                {T(`demo.was${nr}`)}
              </li>
            ))}
          </ul>
        </section>

        <div className="store__links">
          <Link className="store__btn" href="/">
            {T("demo.anmelden")}
          </Link>
          <Link className="store__btn store__btn--still" href="/datenschutz">
            {D("datenschutz")}
          </Link>
        </div>
      </div>
    </main>
  );
}
