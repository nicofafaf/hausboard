import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import DetailPage from "@/components/shell/DetailPage";
import BetaHinweis from "@/components/store/BetaHinweis";
import KontoLoeschenForm from "@/components/store/KontoLoeschenForm";
import SpracheSchalter from "@/components/store/SpracheSchalter";
import { requireHouseholdPage } from "@/lib/auth";
import { leseSprache, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";
import { navFor } from "@/lib/shell/nav";
import "@/components/store/store.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Konto · HausBoard" };

/** W6 P12: Kontolöschung und Sprache. Selbstbedienung, ohne fremde Dienste. */
export default async function KontoPage() {
  const viewer = await requireHouseholdPage();
  const store = await cookies();
  const sprache = leseSprache(store.get(SPRACHE_COOKIE)?.value);
  const T = (key: string) => t(sprache, key);

  return (
    <DetailPage
      title={T("konto.titel")}
      nav={navFor(viewer.role)}
      activeHref="/konto"
      back={{ href: "/mehr", label: T("konto.abbrechen") }}
    >
      <div className="store store--inline" data-konto>
        <div className="store__inner">
          <p className="store__lead">{T("konto.lead")}</p>
          <BetaHinweis sprache={sprache} />

          <section className="store__karte" aria-label={T("konto.wasWegTitel")}>
            <h2 className="store__h2">{T("konto.wasWegTitel")}</h2>
            <ul className="store__liste">
              {[1, 2, 3, 4, 5].map((nr) => (
                <li key={nr} className="store__punkt" data-konto-punkt={nr}>
                  {T(`konto.weg${nr}`)}
                </li>
              ))}
            </ul>
            <p className="store__hinweis">{T("konto.bleibt")}</p>
          </section>

          <section className="store__karte" aria-label={T("konto.knopf")}>
            <KontoLoeschenForm sprache={sprache} />
          </section>

          <section className="store__karte" aria-label={T("sprache.titel")}>
            <SpracheSchalter sprache={sprache} />
            <p className="store__meta">{T("sprache.hinweis")}</p>
          </section>

          <div className="store__links">
            <Link className="store__btn store__btn--still" href="/datenschutz" data-konto-datenschutz>
              Datenschutz
            </Link>
            <Link className="store__btn store__btn--still" href="/demo" data-konto-demo>
              {T("demo.titel")}
            </Link>
          </div>
        </div>
      </div>
    </DetailPage>
  );
}
