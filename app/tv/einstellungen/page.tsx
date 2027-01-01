import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvKeyart from "@/components/tv/TvKeyart";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { isStartCard, startCard } from "@/lib/tv/startCards";
import {
  countPairedRemotes,
  readGuestControl,
  readRemoteState,
} from "@/lib/tv/remoteServer";
import "@/components/tv/tv-einstellungen.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Einstellungen · TV · HausBoard" };

/**
 * Einstellungen am TV: nur Anzeige. Das Handy wählt, der Fernseher folgt.
 * Keine Knöpfe, große ruhige Zeilen, Text ab 28 px, kein Scrollen.
 */
export default async function TvEinstellungenPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const [guestControl, pairedCount, remote] = await Promise.all([
    readGuestControl(),
    countPairedRemotes(),
    readRemoteState(),
  ]);
  const focus = remote.state.focus;
  const nav = remote.state.nav;
  const navZiel = nav && nav.startsWith("goto:") ? nav.slice(5) : null;
  const zielNamen: Record<string, string> = {
    "/tv/spiele": "Spiele",
    "/tv/activity": "Activity",
    "/tv/haus": "Haus",
    "/tv/essen": "Essen",
    "/tv/einstellungen": "Einstellungen",
  };
  const letzteWahl = (navZiel && zielNamen[navZiel]) || (isStartCard(focus) ? startCard(focus).titel : "Heute");
  const kopplung = pairedCount > 0 ? "Verbunden" : "Nicht verbunden";
  const gaeste = guestControl ? "Dürfen steuern" : "Gesperrt";

  return (
    <>
      <TvPagePresence stage="uebersicht" title="Einstellungen" hint="Nur Anzeige am Fernseher" />
      <TvKeyart
        page="einstellungen"
        titel="Einstellungen"
        status="Nur Anzeige."
        feld="Handy steuert"
        bg="/art/keyart/start/tv-detail.jpg"
        klassisch
        ariaLabel="Einstellungen am Fernseher"
      >
        <ul className="tve__list" data-tv-einstellungen>
          <li className="tve__row">
            <span className="tve__label">Handy</span>
            <span className="tve__wert">{kopplung}</span>
          </li>
          <li className="tve__row">
            <span className="tve__label">Gäste</span>
            <span className="tve__wert">{gaeste}</span>
          </li>
          <li className="tve__row">
            <span className="tve__label">Letzte Wahl</span>
            <span className="tve__wert">{letzteWahl}</span>
          </li>
          <li className="tve__row">
            <span className="tve__label">Ruhebildschirm</span>
            <span className="tve__wert">Nach 2 Minuten</span>
          </li>
        </ul>
      </TvKeyart>
    </>
  );
}
