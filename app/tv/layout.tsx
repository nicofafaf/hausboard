import TvColorKeys from "@/components/tv/TvColorKeys";
import TvKeys from "@/components/tv/TvKeys";
import TvPresencePing from "@/components/tv/TvPresencePing";
import TvControllerNotice from "@/components/tv/TvControllerNotice";
import "./tv-base.css";
import "./tv-welle-f.css";
import "./tv-wave-i.css";
import "./tv-hb.css";
import "./tv-controller.css";
import "./buehne/haus3d-tv.css";
import "./tv-frame.css";

/**
 * Gemeinsame Tastensteuerung für alle TV-Ansichten unter /tv; jede Seite
 * meldet leise, dass der Fernseher läuft (für den TV-Status im Haus 3D).
 * Welle 1: Der TV-Rahmen ist ein Grid mit Inhalt und Farbtasten-Fußzeile.
 * Die Fußzeile liegt als eigene Zeile unter dem Inhalt, nie darüber.
 * Runde 30: „Nico steuert“ erscheint auf allen TV-Seiten (TvControllerNotice).
 */
export default function TvLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="tv-shell tv-route">
      <TvKeys />
      <div className="tv-shell__main">
        {children}
        <TvControllerNotice />
      </div>
      <TvColorKeys />
      <TvPresencePing />
    </div>
  );
}
