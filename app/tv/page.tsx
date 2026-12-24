import type { Metadata } from "next";
import { forbidden } from "next/navigation";
import BuehneTv from "@/components/buehne/BuehneTv";
import TvGate from "@/components/tv/TvGate";
import Welcome from "@/components/ui/Welcome";
import { countPairedRemotes } from "@/lib/tv/remoteServer";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import type { BuehneReihe } from "@/components/buehne/Buehne";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TV · HausBoard" };

/** Start am Fernseher: die fünf Bereiche als Karten, jeder mit eigenem Keyart. */
const REIHEN: BuehneReihe[] = [
  {
    titel: "Bereiche",
    karten: [
      {
        slug: "heute",
        titel: "Heute",
        hinweis: "Übersicht",
        href: "/tv/buehne",
        art: "/art/karten/heute-v1.svg",
        bg: "/art/keyart/heute-v1.svg",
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
    ],
  },
];

/**
 * Runde 63: /tv ist die TV-Bühne. Ein frischer Fernseher ohne gekoppeltes
 * Handy sieht weiter zuerst den Kopplungscode (TvGate).
 */
export default async function TvPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv pair />;
  if (!canSeeTv(viewer)) forbidden();
  if (viewer.role === "TV" && viewer.personId.startsWith("tv:") && (await countPairedRemotes()) === 0) {
    return <TvGate />;
  }
  return <BuehneTv bereich="heute" reihen={REIHEN} />;
}
