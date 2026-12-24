import Buehne, { type BuehneReihe } from "@/components/buehne/Buehne";
import { requirePerson } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "Haus · HausBoard" };

/** Hintergrundkunst des Bereichs; alle Karten teilen sich das Keyart `haus`. */
const BG = "/art/keyart/haus-v1.svg";

const REIHEN: BuehneReihe[] = [
  {
    titel: "Haus",
    karten: [
      {
        slug: "haus3d",
        titel: "Haus 3D",
        hinweis: "In 3D",
        href: "/haus/3d",
        art: "/art/karten/haus-v1.svg",
        bg: BG,
      },
      {
        slug: "personen",
        titel: "Personen",
        hinweis: "Wer da ist",
        href: "/personen",
        art: "/art/karten/personen-v1.svg",
        bg: BG,
      },
      {
        slug: "raeume",
        titel: "Räume",
        hinweis: "Raum öffnen",
        href: "/verwalten",
        art: "/art/karten/mehr-v1.svg",
        bg: BG,
      },
      {
        slug: "verlauf",
        titel: "Verlauf",
        hinweis: "Erledigt",
        href: "/verlauf",
        art: "/art/karten/verlauf-v1.svg",
        bg: BG,
      },
    ],
  },
];

/**
 * Haus als Big-Picture-Bühne (Runde 62): Leiste, Kartenreihe, Hintergrundkunst
 * 22 %, Fußzeile. Die Bausteine kommen aus components/buehne.
 */
export default async function HousePage() {
  await requirePerson();
  return <Buehne bereich="haus" reihen={REIHEN} />;
}
