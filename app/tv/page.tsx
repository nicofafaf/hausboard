import type { Metadata } from "next";
import { forbidden } from "next/navigation";
import TvStart from "@/components/buehne/TvStart";
import TvGate from "@/components/tv/TvGate";
import TvConnectStrip from "@/components/connect/TvConnectStrip";
import Welcome from "@/components/ui/Welcome";
import { countPairedRemotes } from "@/lib/tv/remoteServer";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import type { BuehneKarte } from "@/components/buehne/Buehne";
import { START_CARDS } from "@/lib/tv/startCards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TV · HausBoard" };

/** Start am Fernseher: dieselben fünf Karten, die auch das Handy spiegelt. */
const KARTEN: BuehneKarte[] = START_CARDS;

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
  return (
    <>
      <TvStart karten={KARTEN} />
      <TvConnectStrip context="remote" inMain />
    </>
  );
}
