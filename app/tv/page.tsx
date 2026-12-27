import type { Metadata } from "next";
import Link from "next/link";
import { forbidden } from "next/navigation";
import TvStart from "@/components/buehne/TvStart";
import Welcome from "@/components/ui/Welcome";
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
 * /tv ist die TV-Bühne und öffnet wie ein Fernseher im Wohnzimmer: ohne
 * Anmeldung und ohne Kopplungscode. Der klare Weg in jede Runde ist „Lobby
 * öffnen“: Code und QR an einer Stelle. Koppeln liegt unter /tv/koppeln.
 */
export default async function TvPage() {
  const viewer = await getTvPageViewer();
  if (!canSeeTv(viewer)) forbidden();
  return (
    <>
      <TvStart karten={KARTEN} />
      <Link className="tv-lobby-open" href="/tv/lobby" data-tv-lobby-open>
        Lobby öffnen
      </Link>
    </>
  );
}
