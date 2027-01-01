import { cookies } from "next/headers";
import Buehne, { type BuehneReihe } from "@/components/buehne/Buehne";
import BetaHinweis from "@/components/store/BetaHinweis";
import SpracheSchalter from "@/components/store/SpracheSchalter";
import { requireHouseholdPage } from "@/lib/auth";
import { leseSprache, SPRACHE_COOKIE } from "@/lib/i18n/sprache";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mehr · HausBoard" };

/** Eigenes Keyart und eigene Kartenmotive der Mehr-Seite (siehe docs/asset-herkunft.md). */
const BG = "/art/keyart/start/mehr-detail.jpg";

const REIHEN: BuehneReihe[] = [
  {
    titel: "Mehr",
    karten: [
      {
        slug: "woche",
        titel: "Woche",
        hinweis: "Der Plan",
        href: "/woche",
        art: "/art/karten/woche-v2.jpg",
        bg: BG,
      },
      {
        slug: "verlauf",
        titel: "Verlauf",
        hinweis: "Erledigt",
        href: "/verlauf",
        art: "/art/karten/verlauf-v2.jpg",
        bg: BG,
      },
      {
        slug: "einkauf",
        titel: "Einkauf",
        hinweis: "Einkaufsliste",
        href: "/einkauf",
        art: "/art/karten/einkauf-v2.jpg",
        bg: BG,
      },
      {
        slug: "muell",
        titel: "Müll",
        hinweis: "Termine",
        href: "/muell",
        art: "/art/karten/muell-v2.jpg",
        bg: BG,
      },
      {
        slug: "verwalten",
        titel: "Verwalten",
        hinweis: "Einrichten",
        href: "/verwalten",
        art: "/art/karten/verwalten-v2.jpg",
        bg: BG,
      },
      {
        slug: "einstellungen",
        titel: "Einstellungen",
        hinweis: "Ton und Kisten",
        href: "/einstellungen",
        art: "/art/karten/einstellungen-v2.jpg",
        bg: BG,
      },
      {
        slug: "datenschutz",
        titel: "Datenschutz",
        hinweis: "Ohne Tracking",
        href: "/datenschutz",
        art: "/art/karten/einstellungen-v2.jpg",
        bg: BG,
      },
      {
        slug: "demo",
        titel: "Demo",
        hinweis: "Zum Anschauen",
        href: "/demo",
        art: "/art/karten/uebersicht-v2.jpg",
        bg: BG,
      },
      {
        slug: "konto",
        titel: "Konto",
        hinweis: "Sprache und Löschen",
        href: "/konto",
        art: "/art/karten/steuern-v2.jpg",
        bg: BG,
      },
    ],
  },
];

/**
 * Mehr als Big-Picture-Bühne (Runde 62): Leiste mit sechs Punkten (fünf
 * Bereiche plus Mehr), Kartenreihe, Hintergrundkunst 22 %, Fußzeile.
 * W6 P12: Karten für Demo und Konto, Beta-Hinweis ruhig in der Fußzeile.
 */
export default async function MehrPage() {
  await requireHouseholdPage();
  const store = await cookies();
  const sprache = leseSprache(store.get(SPRACHE_COOKIE)?.value);
  return (
    <Buehne
      bereich="mehr"
      reihen={REIHEN}
      fuss={
        <div className="mehr-fuss">
          <SpracheSchalter sprache={sprache} />
          <BetaHinweis sprache={sprache} />
        </div>
      }
    />
  );
}
