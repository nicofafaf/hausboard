import { cookies } from "next/headers";
import Buehne, { type BuehneReihe } from "@/components/buehne/Buehne";
import BetaHinweis from "@/components/store/BetaHinweis";
import SpracheSchalter from "@/components/store/SpracheSchalter";
import { requireHouseholdPage } from "@/lib/auth";
import { leseSprache, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";
import "./mehr.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mehr · HausBoard" };

/** Eigenes Keyart und eigene Kartenmotive der Mehr-Seite (siehe docs/asset-herkunft.md). */
const BG = "/art/keyart/start/mehr-detail.jpg";

function mehrReihen(sprache: "de" | "en"): BuehneReihe[] {
  const tr = (key: string) => t(sprache, key);
  const navText = (key: string) => t(sprache, key);
  return [
    {
      titel: tr("nav.more"),
      karten: [
        {
          slug: "woche",
          titel: navText("woche.titel"),
          hinweis: tr("mehr.hinweis.woche"),
          href: "/woche",
          art: "/art/karten/woche-v2.jpg",
          bg: BG,
        },
        {
          slug: "verlauf",
          titel: tr("nav.verlauf"),
          hinweis: tr("mehr.hinweis.verlauf"),
          href: "/verlauf",
          art: "/art/karten/verlauf-v2.jpg",
          bg: BG,
        },
        {
          slug: "einkauf",
          titel: tr("einkauf.titel"),
          hinweis: tr("mehr.hinweis.einkauf"),
          href: "/einkauf",
          art: "/art/karten/einkauf-v2.jpg",
          bg: BG,
        },
        {
          slug: "muell",
          titel: tr("nav.muell"),
          hinweis: tr("mehr.hinweis.muell"),
          href: "/muell",
          art: "/art/karten/muell-v2.jpg",
          bg: BG,
        },
        {
          slug: "verwalten",
          titel: tr("nav.verwalten"),
          hinweis: tr("mehr.hinweis.verwalten"),
          href: "/verwalten",
          art: "/art/karten/verwalten-v2.jpg",
          bg: BG,
        },
        {
          slug: "einstellungen",
          titel: tr("set.titel"),
          hinweis: tr("mehr.hinweis.einstellungen"),
          href: "/einstellungen",
          art: "/art/karten/einstellungen-v2.jpg",
          bg: BG,
        },
        {
          slug: "datenschutz",
          titel: tr("nav.datenschutz"),
          hinweis: tr("mehr.hinweis.datenschutz"),
          href: "/datenschutz",
          art: "/art/karten/einstellungen-v2.jpg",
          bg: BG,
        },
        {
          slug: "demo",
          titel: "Demo",
          hinweis: tr("mehr.hinweis.demo"),
          href: "/demo",
          art: "/art/karten/uebersicht-v2.jpg",
          bg: BG,
        },
        {
          slug: "konto",
          titel: tr("nav.konto"),
          hinweis: tr("mehr.hinweis.konto"),
          href: "/konto",
          art: "/art/karten/steuern-v2.jpg",
          bg: BG,
        },
      ],
    },
  ];
}

/**
 * Mehr als Big-Picture-Bühne (Runde 62): Leiste mit sechs Punkten (fünf
 * Bereiche plus Mehr), Kartenreihe, Hintergrundkunst 22 %, Fußzeile.
 * W6 P12: Karten für Demo und Konto, Beta-Hinweis ruhig in der Fußzeile.
 * W8 P1: Kartentexte in der gewählten Sprache.
 */
export default async function MehrPage() {
  await requireHouseholdPage();
  const store = await cookies();
  const sprache = leseSprache(store.get(SPRACHE_COOKIE)?.value);
  return (
    <Buehne
      bereich="mehr"
      reihen={mehrReihen(sprache)}
      fuss={
        <div className="mehr-fuss">
          <SpracheSchalter sprache={sprache} />
          <BetaHinweis sprache={sprache} />
        </div>
      }
    />
  );
}
