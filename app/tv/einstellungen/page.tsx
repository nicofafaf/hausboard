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
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Einstellungen · TV · HausBoard" };

/**
 * Einstellungen am TV: nur Anzeige. Das Handy wählt, der Fernseher folgt.
 * Keine Knöpfe, große ruhige Zeilen, Text ab 28 px, kein Scrollen.
 */
export default async function TvEinstellungenPage() {
  const { s } = await serverS();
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
    "/tv/spiele": s("Spiele"),
    "/tv/activity": "Activity",
    "/tv/haus": s("Haus"),
    "/tv/essen": s("Essen"),
    "/tv/einstellungen": s("Einstellungen"),
  };
  const letzteWahl = (navZiel && zielNamen[navZiel]) || (isStartCard(focus) ? s(startCard(focus).titel) : s("Heute"));
  const kopplung = pairedCount > 0 ? s("Verbunden") : s("Nicht verbunden");
  const gaeste = guestControl ? s("Dürfen steuern") : s("Gesperrt");

  return (
    <>
      <TvPagePresence stage="uebersicht" title={s("Einstellungen")} hint={s("Nur Anzeige am Fernseher")} />
      <TvKeyart
        page="einstellungen"
        titel={s("Einstellungen")}
        status={s("Nur Anzeige.")}
        feld={s("Handy steuert")}
        bg="/art/keyart/start/tv-detail.jpg"
        klassisch
        ariaLabel={s("Einstellungen am Fernseher")}
      >
        <ul className="tve__list" data-tv-einstellungen>
          <li className="tve__row">
            <span className="tve__label">{s("Handy")}</span>
            <span className="tve__wert">{kopplung}</span>
          </li>
          <li className="tve__row">
            <span className="tve__label">{s("Gäste")}</span>
            <span className="tve__wert">{gaeste}</span>
          </li>
          <li className="tve__row">
            <span className="tve__label">{s("Letzte Wahl")}</span>
            <span className="tve__wert">{letzteWahl}</span>
          </li>
          <li className="tve__row">
            <span className="tve__label">{s("Ruhebildschirm")}</span>
            <span className="tve__wert">{s("Nach 2 Minuten")}</span>
          </li>
        </ul>
      </TvKeyart>
    </>
  );
}
