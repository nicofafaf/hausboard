import TvColorKeys from "@/components/tv/TvColorKeys";
import TvAreaBar from "@/components/tv/TvAreaBar";
import TvBackMemory from "@/components/tv/TvBackMemory";
import TvKeys from "@/components/tv/TvKeys";
import TvPresencePing from "@/components/tv/TvPresencePing";
import TvDeviceKopplung from "@/components/tv/TvDeviceKopplung";
import TvNetzHinweis from "@/components/tv/TvNetzHinweis";
import TvControllerNotice from "@/components/tv/TvControllerNotice";
import TvRemoteBridge from "@/components/tv/TvRemoteBridge";
import TvIdleRest from "@/components/tv/TvIdleRest";
import TvConnectHost from "@/components/connect/TvConnectHost";
import TvSpielUebergang from "@/components/tv/TvSpielUebergang";
import TvFokusStart from "@/components/tv/TvFokusStart";
import "./tv-base.css";
import "./tv-aufgabe.css";
import "./tv-wave-i.css";
import "./tv-hb.css";
import "./tv-controller.css";
import "./buehne/haus3d-tv.css";
import "./tv-frame.css";
import "./tv-handy.css";
import { serverS } from "@/lib/i18n/seite";

/**
 * Gemeinsame Tastensteuerung für alle TV-Ansichten unter /tv; jede Seite
 * meldet leise, dass der Fernseher läuft (für den TV-Status im Haus 3D).
 * Welle 1: Der TV-Rahmen ist ein Grid mit Inhalt und Farbtasten-Fußzeile.
 * Die Fußzeile liegt als eigene Zeile unter dem Inhalt, nie darüber.
 * Runde 30: „Nico steuert“ erscheint auf allen TV-Seiten (TvControllerNotice).
 */
export default async function TvLayout({ children }: { children: React.ReactNode }) {
  const { s } = await serverS();
  return (
    <>
      <div className="tv-leinwand">
        <div className="tv-shell tv-route">
          <TvBackMemory />
          <TvFokusStart />
          <TvKeys />
          <TvAreaBar />
          <div className="tv-shell__main">
            {children}
            <TvConnectHost />
            <TvControllerNotice />
          </div>
          <TvColorKeys />
          <TvPresencePing />
          <TvDeviceKopplung />
          <TvNetzHinweis />
        </div>
      </div>
      <TvSpielUebergang />
      <TvRemoteBridge />
      <TvIdleRest />
      <div className="tv-handy-hinweis" role="note" aria-label={s("Hinweis für das Handy")}>
        <p className="tv-handy-hinweis__kicker">HausBoard · TV</p>
        <p className="tv-handy-hinweis__titel">{s("Am Fernseher öffnen")}</p>
        <p className="tv-handy-hinweis__text">
          {s("Die TV-Ansicht ist für den großen Bildschirm gebaut. Steuere sie am Handy über die Fernbedienung, statt sie im kleinen Fenster zu öffnen.")}
        </p>
      </div>
    </>
  );
}
