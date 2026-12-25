import type { Metadata } from "next";
import BuehneTv from "@/components/buehne/BuehneTv";
import TvPagePresence from "@/components/tv/TvPagePresence";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import type { BuehneReihe } from "@/components/buehne/Buehne";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TV · HausBoard" };

/**
 * Übersicht der Bereiche am Fernseher: dieselben fünf Bereiche wie /tv, dazu
 * „Übersicht“ mit allen Flächen. Für „Übersicht“ gibt es kein Keyart; es zeigt
 * das Kartenmotiv `mehr-v1.svg` (steht in der Liste der fehlenden Keyarts).
 */
const REIHEN: BuehneReihe[] = [
  {
    titel: "Bereiche",
    karten: [
      {
        slug: "heute",
        titel: "Heute",
        hinweis: "Start am TV",
        href: "/tv",
        art: "/art/karten/heute-v1.svg",
        bg: "/art/keyart/heute-v1.png",
      },
      {
        slug: "essen",
        titel: "Essen",
        hinweis: "Was es gibt",
        href: "/tv/essen",
        art: "/art/karten/essen-v1.svg",
        bg: "/art/keyart/essen-v1.svg",
      },
      {
        slug: "haus",
        titel: "Haus",
        hinweis: "Was ansteht",
        href: "/tv/haus",
        art: "/art/karten/haus-v1.svg",
        bg: "/art/keyart/haus-v1.svg",
      },
      {
        slug: "tv",
        titel: "TV",
        hinweis: "Steuern",
        href: "/tv/uebersicht",
        art: "/art/karten/tv-v1.svg",
        bg: "/art/keyart/tv-v1.svg",
      },
      {
        slug: "spiele",
        titel: "Spiele",
        hinweis: "Runde läuft",
        href: "/tv/spiele",
        art: "/art/karten/spiele-v1.svg",
        bg: "/art/keyart/spiele-v1.svg",
      },
      {
        slug: "uebersicht",
        titel: "Übersicht",
        hinweis: "Alle Flächen",
        href: "/tv/uebersicht",
        art: "/art/karten/mehr-v1.svg",
        bg: "/art/karten/mehr-v1.svg",
      },
    ],
  },
];

/** Runde 63: /tv/buehne ist die Übersicht der Bereiche als TV-Bühne. */
export default async function TvBuehnePage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;
  return (
    <>
      <TvPagePresence stage="heute" title="Heute" hint="Bereiche" />
      <BuehneTv bereich="heute" reihen={REIHEN} />
    </>
  );
}
