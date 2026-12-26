import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Buehne, { type BuehneReihe } from "@/components/buehne/Buehne";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { readGuestControl, remotePaired } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TV · HausBoard" };

/** Eigenes Keyart und eigene Kartenmotive des TV-Bereichs (siehe docs/asset-herkunft.md). */
const BG = "/art/keyart/start/fernbedienung-detail.jpg";

const REIHEN: BuehneReihe[] = [
  {
    titel: "TV",
    karten: [
      {
        slug: "koppeln",
        titel: "Koppeln",
        hinweis: "Mit dem TV",
        href: "/tv/koppeln",
        art: "/art/karten/koppeln-v2.jpg",
        bg: BG,
      },
      {
        slug: "steuern",
        titel: "Steuern",
        hinweis: "Fernbedienung",
        href: "/fernbedienung/steuern",
        art: "/art/karten/steuern-v2.jpg",
        bg: BG,
      },
      {
        slug: "uebersicht",
        titel: "TV-Übersicht",
        hinweis: "Alle Flächen",
        href: "/tv/uebersicht",
        art: "/art/karten/uebersicht-v2.jpg",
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
  // Einmal gekoppelt: beim nächsten Öffnen geht es sofort zur Fernbedienung.
  if (viewer.kind === "family") {
    const identity = { personId: viewer.personId, name: viewer.name, role: viewer.role };
    if (await remotePaired(identity, await readGuestControl())) redirect("/fernbedienung/steuern");
  }
  return <Buehne bereich="tv" reihen={REIHEN} />;
}
