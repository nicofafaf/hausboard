import Buehne, { type BuehneReihe } from "@/components/buehne/Buehne";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "Spiele · HausBoard" };

/** Hintergrundkunst des Bereichs; alle Karten teilen sich das Keyart `spiele`. */
const BG = "/art/keyart/spiele-v1.svg";

const REIHEN: BuehneReihe[] = [
  {
    titel: "Spiele",
    karten: [
      {
        slug: "familieparty",
        titel: "FamilieParty",
        hinweis: "Runde starten",
        href: "/familieparty",
        art: "/art/karten/familieparty-v1.svg",
        bg: BG,
      },
      {
        slug: "activity",
        titel: "Activity",
        hinweis: "Teams · am TV",
        href: "/activity",
        art: "/art/karten/activity-v1.svg",
        bg: BG,
      },
      {
        slug: "solo",
        titel: "Solo",
        hinweis: "Ohne Raum",
        href: "/spiele/solo",
        art: "/art/karten/spiele-v1.svg",
        bg: BG,
      },
      {
        slug: "partie",
        titel: "Partie",
        hinweis: "Mit Code",
        href: "/spiele/beitreten",
        art: "/art/karten/spiele-v1.svg",
        bg: BG,
      },
      {
        slug: "bestenliste",
        titel: "Bestenliste",
        hinweis: "Rekorde",
        href: "/verlauf",
        art: "/art/karten/personen-v1.svg",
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
