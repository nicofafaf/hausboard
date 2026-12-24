import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Buehne, { type BuehneReihe } from "@/components/buehne/Buehne";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TV · HausBoard" };

/** Hintergrundkunst des Bereichs; alle Karten teilen sich das Keyart `tv`. */
const BG = "/art/keyart/tv-v1.svg";

const REIHEN: BuehneReihe[] = [
  {
    titel: "TV",
    karten: [
      {
        slug: "koppeln",
        titel: "Koppeln",
        hinweis: "Mit dem TV",
        href: "/tv/koppeln",
        art: "/art/karten/tv-v1.svg",
        bg: BG,
      },
      {
        slug: "steuern",
        titel: "Steuern",
        hinweis: "Fernbedienung",
        href: "/fernbedienung/steuern",
        art: "/art/karten/tv-v1.svg",
        bg: BG,
      },
      {
        slug: "uebersicht",
        titel: "TV-Übersicht",
        hinweis: "Alle Flächen",
        href: "/tv/uebersicht",
        art: "/art/karten/mehr-v1.svg",
        bg: BG,
      },
    ],
  },
];

/**
 * TV als Big-Picture-Bühne (Runde 62): Leiste, Kartenreihe, Hintergrundkunst
 * 22 %, Fußzeile. Die Fernbedienung selbst liegt seit dieser Runde unter
 * /fernbedienung/steuern; die Karte „Steuern“ führt dorthin.
 */
export default async function FernbedienungPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  if (viewer.kind === "family" && viewer.role === "TV") redirect("/tv");
  return <Buehne bereich="tv" reihen={REIHEN} />;
}
