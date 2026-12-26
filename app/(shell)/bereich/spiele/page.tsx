import Buehne, { type BuehneReihe } from "@/components/buehne/Buehne";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "Spiele · HausBoard" };

/** Eigenes Keyart und eigene Kartenmotive der Spiele-Seite (siehe docs/asset-herkunft.md). */
const BG = "/art/keyart/start/spiele-bereich-detail.jpg";

const REIHEN: BuehneReihe[] = [
  {
    titel: "Spiele",
    karten: [
      {
        slug: "familieparty",
        titel: "FamilieParty",
        hinweis: "Runde starten",
        href: "/familieparty",
        art: "/art/karten/familieparty-v2.jpg",
        bg: BG,
      },
      {
        slug: "activity",
        titel: "Activity",
        hinweis: "Teams · am TV",
        href: "/activity",
        art: "/art/karten/activity-v2.jpg",
        bg: BG,
      },
      {
        slug: "solo",
        titel: "Solo",
        hinweis: "Ohne Raum",
        href: "/spiele/solo",
        art: "/art/karten/solo-v2.jpg",
        bg: BG,
      },
      {
        slug: "partie",
        titel: "Partie",
        hinweis: "Mit Code",
        href: "/spiele/beitreten",
        art: "/art/karten/partie-v2.jpg",
        bg: BG,
      },
      {
        slug: "bestenliste",
        titel: "Bestenliste",
        hinweis: "Rekorde",
        href: "/verlauf",
        art: "/art/karten/bestenliste-v2.jpg",
        bg: BG,
      },
    ],
  },
];

/**
 * Spiele als Big-Picture-Bühne (Runde 62): Leiste, Kartenreihe, Hintergrundkunst
 * 22 %, Fußzeile. Die Bausteine kommen aus components/buehne.
 */
export default async function GamesAreaPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  return <Buehne bereich="spiele" reihen={REIHEN} />;
}
