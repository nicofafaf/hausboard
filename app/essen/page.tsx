import type { Metadata } from "next";
import Buehne, { type BuehneReihe } from "@/components/buehne/Buehne";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Essen · HausBoard" };

/** Hintergrundkunst des Bereichs; alle Karten teilen sich das Keyart `essen`. */
const BG = "/art/keyart/essen-v1.svg";

const REIHEN: BuehneReihe[] = [
  {
    titel: "Essen",
    karten: [
      {
        slug: "woche",
        titel: "Woche",
        hinweis: "Der Plan",
        href: "/woche",
        art: "/art/karten/woche-v1.svg",
        bg: BG,
      },
      {
        slug: "kisten",
        titel: "Kisten",
        hinweis: "Wochenpacks",
        href: "/essen/kisten",
        art: "/art/karten/kisten-v1.svg",
        bg: BG,
      },
      {
        slug: "einkauf",
        titel: "Einkauf",
        hinweis: "Einkaufsliste",
        href: "/einkauf",
        art: "/art/karten/einkauf-v1.svg",
        bg: BG,
      },
      {
        slug: "budget",
        titel: "Budget",
        hinweis: "Essensbudget",
        href: "/essen/budget",
        art: "/art/karten/essen-v1.svg",
        bg: BG,
      },
      {
        slug: "sammlung",
        titel: "Sammlung",
        hinweis: "Alle Gerichte",
        href: "/essen/sammlung",
        art: "/art/karten/verlauf-v1.svg",
        bg: BG,
      },
    ],
  },
];

/**
 * Essen als Big-Picture-Bühne (Runde 62): Leiste, Kartenreihe, Hintergrundkunst
 * 22 %, Fußzeile. Die Bausteine kommen aus components/buehne.
 */
export default async function EssenPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  return <Buehne bereich="essen" reihen={REIHEN} />;
}
