import type { Metadata } from "next";
import Link from "next/link";
import { forbidden } from "next/navigation";
import TvStart from "@/components/buehne/TvStart";
import TvGate from "@/components/tv/TvGate";
import Welcome from "@/components/ui/Welcome";
import { countPairedRemotes } from "@/lib/tv/remoteServer";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import type { BuehneKarte } from "@/components/buehne/Buehne";
import { START_CARDS } from "@/lib/tv/startCards";
import "./tv-start-lobby.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TV · HausBoard" };

/** Start am Fernseher: dieselben fünf Karten, die auch das Handy spiegelt. */
const KARTEN: BuehneKarte[] = START_CARDS;

/**
 * Runde 63: /tv ist die TV-Bühne. Ein frischer Fernseher ohne gekoppeltes
 * Handy sieht weiter zuerst den Kopplungscode (TvGate). Der klare Weg in jede
 * Runde ist „Lobby öffnen“: Code und QR an einer Stelle.
 */
export default async function TvPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv pair />;
  if (!canSeeTv(viewer)) forbidden();
  if (viewer.role === "TV" && viewer.personId.startsWith("tv:") && (await countPairedRemotes()) === 0) {
    return <TvGate />;
  }
  return (
    <>
      <TvStart karten={KARTEN} />
      <Link className="tv-lobby-open" href="/tv/lobby" data-tv-lobby-open>
        Lobby öffnen
      </Link>
    </>
  );
}
